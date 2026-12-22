'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const Mio = 1024 * 1024;
const formats = new Map([
  ['.html', 'html'], ['.htm', 'html'], ['.pdf', 'pdf'],
  ['.png', 'image'], ['.jpg', 'image'], ['.jpeg', 'image'], ['.gif', 'image'], ['.webp', 'image']
]);
const etats = new Map([['clos', 'livre'], ['en-cours', 'en-cours'], ['a-valider', 'a-valider']]);

// Une fiche et une source peuvent porter le même nom. Toujours joindre sur le chemin complet.
function metadonnees(d, h) {
  d.statut = h?.statut || '';
  d.maj = h?.maj || '';
  d.cree = h?.cree || '';
  const etat = etats.get(d.statut);
  d.divergence = Boolean(etat && d.etat && etat !== d.etat);
  if (etat) d.etat = etat;
}

function compter(projet) {
  projet.aValider = projet.livrables.filter(d => d.etat === 'a-valider').length;
}

function carte(espace, projet) {
  for (const d of projet.livrables) {
    if (d.disponible && d.chemin) metadonnees(d, espace.fichiers.get(d.chemin)?.h);
  }
  compter(projet);
  const { jalons, taches, horsCalcul, decisions, livrables, sources, avertissements, ...resume } = projet;
  return {
    ...resume, jalons: jalons.length, horsCalcul: horsCalcul.length,
    taches: jalons.reduce((n, j) => n + j.taches.length, taches.length)
  };
}

// Aperçus statiques uniquement. Le client isole en plus ce texte dans un cadre sandbox avec CSP.
function htmlStatique(buf) {
  const html = new TextDecoder('utf-8', { fatal: true }).decode(buf);
  if (/[\x00-\x08\x0b\x0c\x0e-\x1f]|@import|url\s*\(|image-set\s*\(|\\|\/\*/i.test(html)) return null;
  const balise = /^\/?(?:html|head|body|meta|title|style|main|section|article|aside|nav|header|footer|div|span|time|p|h[1-6]|b|i|u|strong|em|small|sup|sub|br|hr|pre|code|blockquote|dl|dt|dd|ul|ol|li|table|caption|thead|tbody|tfoot|tr|th|td)\b/i;
  const attribut = /\s+(?:lang|dir|class|id|title|datetime|name|content|charset|colspan|rowspan|scope|role|aria-label)\s*=\s*(?:"[^"]*"|'[^']*'|[a-z0-9_-]+)/iy;
  let tags = 0;
  for (let i = html.indexOf('<'); i !== -1; i = html.indexOf('<', i + 1)) {
    const fin = html.indexOf('>', i + 1);
    if (fin < 0) return null;
    const tag = html.slice(i + 1, fin);
    if (/^!doctype\s+html\s*$/i.test(tag)) continue;
    const m = balise.exec(tag);
    if (!m || tag.includes('<')) return null;
    let pos = m[0].length;
    attribut.lastIndex = pos;
    while (attribut.test(tag)) pos = attribut.lastIndex;
    if (!/^\s*\/?$/.test(tag.slice(pos))) return null;
    tags++;
    i = fin;
  }
  return tags ? html : null;
}

function signature(buf, ext) {
  const debut = buf.toString('latin1', 0, 12);
  switch (ext) {
    case '.pdf': return debut.startsWith('%PDF-');
    case '.png': return debut.startsWith('\x89PNG\r\n\x1a\n');
    case '.jpeg': case '.jpg': return debut.startsWith('\xff\xd8\xff');
    case '.gif': return /^GIF8[79]a/.test(debut);
    case '.webp': return /^RIFF[\s\S]{4}WEBP/.test(debut);
    default: return false;
  }
}

function lirePiece({ root, o }, p, limite) {
  // L’inventaire écarte déjà les liens. Contrôler à nouveau au moment de la lecture.
  const t = o.cible(p);
  const abs = path.join(root, p);
  if (t.rel !== p || t.abs !== abs || fs.realpathSync.native(abs) !== abs) return null;
  const fd = fs.openSync(abs, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
  try {
    const av = fs.fstatSync(fd);
    if (!av.isFile() || av.nlink !== 1 || av.size < 1 || av.size > limite ||
        av.ino !== t.st.ino || av.dev !== t.st.dev) return null;
    const buf = Buffer.alloc(av.size);
    for (let pos = 0; pos < av.size;) {
      const lu = fs.readSync(fd, buf, pos, av.size - pos, pos);
      if (!lu) return null;
      pos += lu;
    }
    const apres = fs.fstatSync(fd);
    if (av.size !== apres.size || av.ctimeMs !== apres.ctimeMs) return null;
    return buf;
  } finally { fs.closeSync(fd); }
}

function piece(espace, d, declare, budget, empreinte) {
  const dossier = path.posix.dirname(d.chemin);
  let p = declare;
  if (!p) {
    // Même convention que le Bureau pour une pièce voisine sans champ fichier.
    const base = d.chemin.replace(/\.(?:md|markdown)$/i, '');
    const voisins = [...formats.keys()].map(ext => base + ext).filter(n => espace.fichiers.has(n));
    if (!voisins.length) return true;
    if (voisins.length > 1) { d.format = 'unsupported'; return false; }
    p = voisins[0];
  }
  d.format = 'unsupported';
  if (!p.includes('/')) p = dossier + '/' + p;
  if (/[\\:\x00-\x1f%?#]/.test(p) || p.split('/').some(s => !s || s.startsWith('.')) ||
      ![dossier, 'outbox'].includes(path.posix.dirname(p)) || p === 'outbox/index.html') return false;
  const ext = path.posix.extname(p).toLowerCase();
  const format = formats.get(ext);
  if (!format) return false;
  const fichier = espace.fichiers.get(p);
  if (!fichier) { d.format = 'missing'; return false; }
  const limite = Math.min(format === 'html' ? Mio : 10 * Mio, budget.restant);
  if (fichier.s > limite) return false;
  const buf = lirePiece(espace, p, limite);
  if (!buf) return false;
  budget.restant -= buf.length;
  if (format === 'html') {
    const html = htmlStatique(buf);
    if (html === null) return false;
    d.html = html;
  } else if (!signature(buf, ext)) return false;
  d.format = format;
  d.fichier = p;
  empreinte.update(p).update('\0').update(buf);
  return true;
}

function enrichir(espace, projet) {
  const budget = { restant: 25 * Mio };
  for (const d of [...projet.livrables, ...projet.sources]) {
    Object.assign(d, { fichier: '', format: '', hash: '', commentable: false });
    if (!d.disponible || !d.chemin || espace.fichiers.get(d.chemin)?.k !== 'md') continue;
    try {
      const fiche = espace.o.lire(d.chemin);
      if (fiche.path !== d.chemin || fiche.notUtf8 || typeof fiche.content !== 'string') continue;
      const h = espace.o.lireProjet(fiche.content).header;
      metadonnees(d, h);
      d.discussion = Boolean(projet.smarty && /^(?:domaines|savoir)\//.test(d.chemin) && h.projet === projet.slug && ["livrable","source"].includes(h.type));
      d.commentable = Boolean(projet.edition &&
        fiche.editable && h.projet === projet.slug &&
        (h.type === 'livrable' || h.type === 'source'));
      const empreinte = createHash('sha256').update(d.chemin).update('\0').update(fiche.content).update('\0');
      if (piece(espace, d, h.fichier, budget, empreinte)) d.hash = empreinte.digest('hex');
    } catch {
      // Ne pas divulguer d’erreur système ni invalider les autres fiches du projet.
      d.format = 'unsupported';
    }
  }
  compter(projet);
  return projet;
}

module.exports = { carte, enrichir };
