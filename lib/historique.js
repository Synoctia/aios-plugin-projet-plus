'use strict';
// Fil issu de Projets 1.0.0 (Thomas Richard, MIT). Adaptation Synoctia :
// journal lié explicitement, Git en lecture seule et encodage NUL des chemins.
const LOG = 'journal/log.md';

function journal({ o, fichiers }, slug) {
  if (!fichiers.has(LOG)) throw new Error('Journal absent');
  const doc = o.lire(LOG);
  if (doc.notUtf8 || typeof doc.content !== 'string') throw new Error('Journal indisponible');
  const lignes = [];
  for (const ligne of doc.content.split(/\r?\n/)) {
    const m = /^-\s+(\d{4}-\d{2}-\d{2})\s+·\s+([^|]+)\|\s*(.+)$/.exec(ligne.trim());
    if (!m) continue;
    // « processus installation » n'est pas une intervention sur le projet « processus ».
    const action = m[2].trim();
    if (action !== slug && action !== 'projet ' + slug && action !== 'projets/' + slug + '.md') continue;
    lignes.push({ source: 'journal', date: m[1], message: m[3].trim() });
  }
  return lignes.slice(-40);
}

function commits(sortie, chemins) {
  const lignes = [];
  for (const bloc of sortie.split('\x1e').slice(1)) {
    const [sha, date, auteur, message, ...reste] = bloc.split('\0');
    if (!/^[\da-f]{40,64}$/.test(sha) || !date || !message) continue;
    const fichiers = reste.map(s => s.replace(/^\r?\n/, '')).filter(p => chemins.has(p));
    if (fichiers.length) lignes.push({ source: 'git', date, auteur, hash: sha.slice(0, 9), message, fichiers });
  }
  return lignes;
}

async function historique(espace, projet, rel) {
  const { o, root, fichiers } = espace;
  const fil = [], avertissements = [];
  try {
    fil.push(...journal(espace, projet.slug));
  } catch {
    avertissements.push('Journal absent ou illisible.');
  }

  const chemins = new Set([rel]);
  for (const doc of [...projet.livrables, ...projet.sources]) {
    if (doc.disponible && doc.chemin) chemins.add(doc.chemin);
  }
  const commandes = async (...args) => {
    try {
      return await o.git(root, ['--no-optional-locks', '--literal-pathspecs', ...args], 5000);
    } catch { return null; }
  };
  // Un dépôt parent ne doit pas servir de dépôt du workspace.
  const test = await commandes('rev-parse', '--show-prefix', '--is-inside-work-tree');
  const git = test?.trim() === 'true';
  if (!git) {
    avertissements.push('Historique Git indisponible dans cet espace.');
  } else {
    const [log, etat] = await Promise.all([
      commandes('log', '-n', '40', '--format=%x1e%H%x00%aI%x00%an%x00%s%x00',
        '--name-only', '--no-renames', '--no-ext-diff', '--no-notes', '--no-show-signature',
        '-z', '--', ...chemins),
      commandes('status', '--porcelain=v1', '-z', '--no-renames', '--', ...chemins)
    ]);
    if (typeof log === 'string') fil.push(...commits(log, chemins));
    else avertissements.push('Aucun historique Git lisible pour ce projet.');

    if (typeof etat !== 'string') avertissements.push('État des changements locaux indisponible.');
    else {
      const modifies = etat.split('\0').map(s => s.slice(3)).filter(p => chemins.has(p));
      if (modifies.length) {
        const dernier = Math.max(...modifies.map(p => fichiers.get(p)?.m || 0));
        fil.push({ source: 'local', date: new Date(dernier || Date.now()).toISOString(),
          message: 'Modifications locales non enregistrées dans Git', fichiers: modifies });
      }
    }
  }

  // Les entrées du journal n'ont pas d'heure. Garder leur ordre au sein du jour.
  fil.sort((a, b) => b.date.slice(0, 10).localeCompare(a.date.slice(0, 10)) ||
    Number(a.date.length === 10) - Number(b.date.length === 10) || Date.parse(b.date) - Date.parse(a.date));
  return { git, fil, avertissements };
}

module.exports = { historique };
