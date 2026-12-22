'use strict';
// Les libellés de référence viennent de la fiche. Les modèles ne fournissent
// jamais des numéros de ligne, du Markdown à insérer ni un chemin à écrire.
const { appliquer, incidence, enCours, verifierProjet, slugValide, sectionProjet } = require('../web/edition');
const { casesSupplementaires } = require('./projets');
const LIBRES = 'Tâches transversales';
const CLES = ['type', 'jalon', 'tache', 'texte', 'cible', 'rang'];

function verifier(ok, message = 'Proposition de tâche invalide.') {
  if (!ok) throw new Error(message);
}

function normaliser(texte) {
  return texte.normalize('NFKD').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

function groupes(p) {
  verifier(slugValide(p?.slug) && Array.isArray(p.jalons) && Array.isArray(p.taches),
    'Structure de projet incompatible.');
  return [...p.jalons, { nom: LIBRES, ligne: null, fait: false, taches: p.taches }];
}

function catalogue(p) {
  return groupes(p).filter(j => !j.fait)
    .map(j => ({ nom: j.nom, ouvertes: j.taches.filter(t => !t.fait).map(t => t.texte) }));
}

// Seules les cases directement sous une tâche transversale sont éligibles.
// Les exemples de code, notes, cases isolées et niveaux plus profonds restent intacts.
function enfants(p) {
  const contenu = p.edition.content;
  const lignes = contenu.split(/\r?\n/);
  const taches = [...p.taches, ...p.jalons.flatMap(j => j.taches)];
  return casesSupplementaires(contenu, p, taches)
    .filter(x => x.parent != null && /^  - \[[ xX]\] /.test(lignes[x.ligne]));
}

function sousTachesOuvertes(p) {
  return enfants(p).filter(x => !x.fait).map(x => ({
    tache:p.taches.find(t => t.ligne === x.parent).texte, cible:x.texte
  }));
}

function unique(items, champ, valeur, message) {
  const cle = normaliser(valeur);
  const matches = items.filter(item => normaliser(item[champ]) === cle);
  verifier(cle && matches.length === 1 && matches[0][champ] === valeur, message);
  return matches[0];
}

function validerForme(op) {
  verifier(op && typeof op === 'object' && !Array.isArray(op) &&
    Object.keys(op).length === CLES.length && CLES.every(k => Object.hasOwn(op, k)));
  for (const k of CLES.slice(0, -1)) {
    const s = op[k];
    verifier(typeof s === 'string' && s === s.trim() && !/[\p{C}\u2028\u2029]/u.test(s));
  }
  verifier(['ajouter', 'modifier', 'deplacer', 'priorite', 'terminer', 'terminer-sous-tache'].includes(op.type));
  verifier(op.jalon && (op.type === 'ajouter') === !op.tache &&
    (op.type === 'deplacer' || op.type === 'terminer-sous-tache') === !!op.cible &&
    (op.type === 'ajouter' || op.type === 'modifier') === !!op.texte);
  verifier(op.type === 'priorite' ? Number.isSafeInteger(op.rang) && op.rang > 0 : op.rang === 0);
  // Toute nouvelle tâche peut devenir la prochaine étape dans l'en-tête.
  if (op.texte) verifier(op.texte.length <= 240 && normaliser(op.texte) &&
    !/[<>\[\]#`\\]|^[-+?!&*'":{}|%@]|['"]$|:\s|:$|\*\*/u.test(op.texte),
    'Utilise un libellé simple de 240 caractères au plus, sans balisage.');
}

function preparer(p, op, jour) {
  validerForme(op);
  const liste = groupes(p);
  verifier(typeof p.edition?.content === 'string', 'La fiche est en lecture seule.');
  function jalon(nom) {
    const j = unique(liste, 'nom', nom, 'Jalon absent, renommé ou ambigu. Relis le projet.');
    verifier(!j.fait, 'Ce jalon est clos.');
    return j;
  }
  const origine = jalon(op.jalon);
  const cible = op.type === 'deplacer' ? jalon(op.cible) : origine;
  const t = op.tache ? unique(origine.taches, 'texte', op.tache,
    'Tâche absente, modifiée ou ambiguë. Relis le projet.') : null;
  if (op.type === 'terminer-sous-tache') {
    verifier(origine.ligne === null, 'Sous-tâche indisponible.');
    const enfant = unique(enfants(p).filter(x => x.parent === t.ligne), 'texte', op.cible,
      'Sous-tâche absente, modifiée ou ambiguë.');
    verifier(!enfant.fait, 'Cette sous-tâche est déjà terminée.');
    const { lignes, sep, champs, fin } = verifierProjet(p.edition.content, p);
    lignes[enfant.ligne] = lignes[enfant.ligne].replace('[ ]', '[x]');
    if (champs.maj === undefined) lignes.splice(fin, 0, 'maj: ' + jour);
    else lignes[champs.maj] = 'maj: ' + jour;
    return {content:lignes.join(sep), avant:'À faire', apres:'Terminée', prochaine:p.prochaine,
      impact:['Hors calcul · La tâche parente garde son état.']};
  }
  verifier(!t?.fait, 'Cette tâche est déjà terminée.');
  if (op.type === 'terminer') {
    const content = appliquer(p.edition.content, p, {type:'cocher', ligne:t.ligne, fait:true}, jour);
    const prochaine = /^prochaine_etape:[ \t]*(.*)$/m.exec(content)?.[1].trim() || '';
    const impact = [];
    if (origine.ligne === null && enfants(p).some(x => x.parent === t.ligne && !x.fait))
      impact.push('Les sous-tâches ouvertes restent à faire.');
    if (origine.ligne !== null && origine.taches.every(x => x === t || x.fait))
      impact.push('Le jalon restera à clore.');
    const avant = enCours(p.edition.content.split(/\r?\n/), t) ? 'En cours' : 'À faire';
    return {content, avant, apres:'Terminée', prochaine, impact};
  }
  const texte = op.texte || op.tache;
  let avant = op.tache, apres = texte;
  let edition = { type: 'tache', ligne: t?.ligne ?? null, jalon: cible.ligne, texte };
  if (op.type === 'priorite') {
    const ouvertes = origine.taches.filter(x => !x.fait);
    const rang = ouvertes.indexOf(t) + 1;
    verifier(op.rang <= ouvertes.length, 'Ce rang dépasse le nombre de tâches ouvertes.');
    verifier(op.rang !== rang, 'La tâche est déjà à cette priorité.');
    avant = 'Priorité ' + rang + ' sur ' + ouvertes.length;
    apres = 'Priorité ' + op.rang + ' sur ' + ouvertes.length;
    edition = { type: 'priorite', ligne: t.ligne, rang: op.rang };
  } else {
    if (op.type === 'deplacer') {
      verifier(cible !== origine, 'La tâche est déjà dans ce jalon.');
      avant = origine.nom;
      apres = cible.nom;
    }
    const cle = normaliser(texte);
    verifier(op.texte !== op.tache, 'Le libellé est inchangé.');
    verifier(!liste.some(j => j.taches.some(x => x !== t && normaliser(x.texte) === cle)),
      'Une tâche portant ce libellé existe déjà dans le projet.');
  }
  const content = appliquer(p.edition.content, p, edition, jour);
  verifier(content !== p.edition.content, 'Cette proposition ne change rien au projet.');
  const lignes = content.split(/\r?\n/);
  const prochaine = lignes.find(l => l.startsWith('prochaine_etape:')).slice('prochaine_etape:'.length).trim();
  // Retrouver la ligne après déplacement des blocs et retrait des anciens repères.
  const libres = cible.ligne === null;
  const debut = lignes.findIndex(l => sectionProjet(l) === (libres ? 'taches' : 'jalons'));
  let dansCible = libres, ligne = -1;
  for (let i = debut + 1; i < lignes.length && !/^##\s/.test(lignes[i]); i++) {
    if (!libres && /^- \[[ xX]\] /.test(lignes[i])) {
      dansCible = lignes[i].slice(6).trim().split(/\s+·\s+/)[0] === cible.nom;
    } else if (dansCible && lignes[i].trimEnd() === (libres ? '' : '  ') + '- [ ] ' + texte) {
      ligne = i;
      break;
    }
  }
  verifier(ligne >= 0, 'Impossible de retrouver la tâche dans son jalon.');
  return { content, avant, apres, prochaine, ligne, impact:incidence(p,edition) };
}
module.exports = { catalogue, preparer, normaliser, sousTachesOuvertes };
