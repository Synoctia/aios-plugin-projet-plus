'use strict';
// Adaptation des lectures de Projets 1.0.0, Thomas Richard, MIT.
// Tous les chemins proviennent de l'inventaire officiel du workspace.
// Interface utilise « / » dans les liens et l’inventaire, y compris sous Windows.
// La racine absolue conserve son format natif pour les accès au disque.
const chemin = require('node:path').posix;
const nomReserveWindows = nom => /^(?:con|prn|aux|nul|conin\$|conout\$|(?:com|lpt)[1-9¹²³]) *(?:\.|$)/i.test(nom);

function inventaire(o) {
  const { root, files, error, truncated } = o.fichiers();
  if (error || !root) throw new Error('Dossier indisponible');
  const projets = new Map(), fichiers = new Map();
  for (const f of files) {
    if (f.g) continue;
    if (process.platform === 'win32' && f.p.split('/').some(n =>
      !n || /[\\:]|[. ]$/.test(n) || nomReserveWindows(n))) continue;
    fichiers.set(f.p, f);
    if (f.k !== 'md' || f.h?.type !== 'projet') continue;
    const match = /^projets\/([^./\\][^/\\]*)\.md$/i.exec(f.p);
    if (match && match[1] !== '_index') projets.set(match[1], f);
  }
  const { statuts, fin } = o.statutsProjet(root);
  return { o, root, projets, fichiers, statuts, fin,
    avertissements: truncated ? ['Inventaire incomplet, limite de fichiers atteinte.'] : [] };
}

// Les cases hors format restent visibles, sans entrer dans les totaux d’Interface.
function casesSupplementaires(texte, projet, taches) {
  const connues = new Set([...projet.jalons, ...taches].map(item => item.ligne));
  const reste = [];
  let section = '', bloc = '';
  const lignes=texte.split(/\r?\n/);
  for (const [ligne, brut] of lignes.entries()) {
    const delim = /^ {0,3}(`{3,}|~{3,})/.exec(brut);
    if (delim) {
      if (!bloc) bloc = delim[1];
      else if (delim[1].startsWith(bloc)) bloc = '';
      continue;
    }
    if (bloc) continue;
    const titre = /^#{2,6}\s+(.+)$/.exec(brut);
    if (titre) section = titre[1].trim();
    if (connues.has(ligne)) continue;
    const caseLibre = /^\s*[-+*]\s+\[([ xX])\]\s+(.+)$/.exec(brut);
    if (caseLibre) {
      const item={ ligne, section, texte:caseLibre[2].trim(), fait:caseLibre[1]!==' ' };
      if(/^\s/.test(brut)){
        let parent=ligne-1;
        while(parent>=0 && /^\s+\S/.test(lignes[parent]))parent--;
        if(projet.taches.some(t=>t.ligne===parent))item.parent=parent;
      }
      reste.push(item);
    }
  }
  return reste;
}

function resume({ o, statuts }, slug, f) {
  const cible = o.cible(f.p);
  const doc = o.lire(cible.rel);
  if (doc.notUtf8 || typeof doc.content !== 'string') throw new Error('Fiche illisible');
  const d = o.lireProjet(doc.content), h = d.header;
  if (h.type !== 'projet') throw new Error('Fiche modifiée');
  const taches = [...d.taches, ...d.jalons.flatMap(j => j.taches)];
  const reste = casesSupplementaires(doc.content, d, taches);
  const avertissements = [];
  if (!statuts.includes(h.statut)) avertissements.push('Statut absent ou inconnu.');
  const carte = {
    slug, titre: d.titre || f.t || slug, statut: h.statut || '', domaine: h.domaine || '',
    resume: h.resume || '', prochaine: h.prochaine_etape || '', echeance: h.echeance || '', maj: h.maj || '',
    avancement: d.avancement, jalons: d.jalons.length, taches: taches.length,
    faites: taches.filter(t => t.fait).length, horsCalcul: reste.length,
    aValider: d.livrables.filter(l => l.etat === 'a-valider').length
  };
  return { carte, d, reste, avertissements, content:doc.content };
}

function documentLie({ o, fichiers }, rel, item, budget) {
  const { ligne, nom, etat, note, cible } = item;
  const absent = { ligne, nom, etat, note, genre: 'absent', disponible: false };
  if (!cible) return { ...absent, genre: 'texte' };
  try {
    if (/^https?:\/\//i.test(cible)) {
      const url = new URL(cible);
      if (url.username || url.password) return absent;
      return { ...absent, genre: 'lien', url: url.href, disponible: true };
    }
    const decoded = decodeURIComponent(cible.split('#')[0].replace(/^<|>$/g, ''));
    if (!decoded || /^[\/]/.test(decoded) || /[\\:\x00-\x1f]/.test(decoded)) return absent;
    // Autoriser seulement un document métier référencé, jamais un fichier de service.
    const options = [chemin.join(chemin.dirname(rel), decoded), chemin.normalize(decoded)]
      .filter(p => /^(?:domaines|savoir|outbox|inbox|projets)\//.test(p) && !p.split('/').some(s => s.startsWith('.')));
    if (!options.length) return absent;
    const p = options.find(s => fichiers.has(s));
    if (!p) return { ...absent, chemin: options[0] };
    const t = o.cible(p);
    const lien = o.lien(rel, encodeURI(chemin.relative(chemin.dirname(rel), p)).replace(/#/g, '%23'));
    if (t.rel !== p || lien.chemin !== p || lien.genre === 'absent') return absent;
    const resultat = { ...absent, genre: lien.genre, chemin: p, disponible: true };
    if (budget.restant && /\.(md|markdown|txt)$/i.test(p) && fichiers.get(p).s <= 65536) {
      const fichier = o.lire(p);
      if (!fichier.notUtf8 && typeof fichier.content === 'string') {
        const corps = fichier.content.replace(/^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/, '').trim();
        resultat.apercu = corps.slice(0, Math.min(8000, budget.restant));
        budget.restant -= resultat.apercu.length;
        if (resultat.apercu.length < corps.length) resultat.apercu += '…';
      }
    }
    return resultat;
  } catch {
    return absent;
  }
}

function detail(espace, slug, fiche, apercus) {
  const { carte, d, reste, avertissements, content } = resume(espace, slug, fiche);
  const budget = { restant: apercus ? 64000 : 0 };
  const enrichir = item => documentLie(espace, fiche.p, item, budget);
  const { suivi, enCours } = require('../web/edition');
  const lignes = content.split(/\r?\n/);
  const etat = t => ({ ...t, enCours: enCours(lignes, t) });
  return {
    suivi: suivi(content,carte.statut),
    ...carte, jalons: d.jalons.map(j => ({ ...j, taches: j.taches.map(etat) })),
    taches: d.taches.map(etat), decisions: d.decisions,
    sources: d.sources.map(enrichir), livrables: d.livrables.map(enrichir),
    horsCalcul: reste, avertissements
  };
}

function estArchive(statut, fin=[]) {
  return statut==='clos'||statut==='abandonne'||fin.includes(statut);
}

module.exports = { nomReserveWindows, estArchive, inventaire, resume, detail, casesSupplementaires };
