'use strict';
// Sous-ensemble Markdown local. Le texte des agents ne fournit jamais une balise,
// une URL ou un attribut au navigateur.
window.smartyMarkdown = (() => {
  const item = /^(?:[-*+]\s+|(\d{1,9})[.)]\s+)(.+)$/;
  const titre = /^(#{1,6})\s+(.+)$/;

  function bloc(parent, tag, texte) {
    const node = document.createElement(tag);
    parent.append(node);
    if (texte !== undefined) node.textContent = texte;
    return node;
  }

  function ligne(parent, texte) {
    const marques = /`([^`]+)`|\*\*([^*]+)\*\*|__([^_]+)__/g;
    let debut = 0;
    for (const m of texte.matchAll(marques)) {
      if (m.index > debut) parent.append(texte.slice(debut, m.index));
      if (m[1]) bloc(parent, 'code', m[1]);
      else bloc(parent, 'strong', m[2] || m[3]);
      debut = m.index + m[0].length;
    }
    if (debut < texte.length) parent.append(texte.slice(debut));
  }

  // Seules les barres non échappées et hors code séparent les cellules.
  function cellules(s) {
    if (!s.includes('|')) return null;
    const valeurs = [];
    let debut = 0;
    for (const m of s.matchAll(/\\[\\|]|`[^`]+`|\|/g)) {
      if (m[0] !== '|') continue;
      if (m.index > 0) valeurs.push(s.slice(debut, m.index));
      debut = m.index + 1;
    }
    if (!debut) return null;
    if (debut < s.length) valeurs.push(s.slice(debut));
    return valeurs.map(v => v.trim().replace(/\\\|/g, '|'));
  }

  function tableau(parent, lignes, i) {
    const separateurs = cellules(lignes[i + 1]?.trim() || '');
    if (!separateurs?.length || !separateurs.every(v => /^:?-+:?$/.test(v))) return i;
    const titres = cellules(lignes[i].trim());
    if (titres?.length !== separateurs.length) return i;
    const alignements = separateurs.map(v => v.endsWith(':')
      ? (v.startsWith(':') ? 'center' : 'right') : (v.startsWith(':') ? 'left' : ''));
    function rangee(section, tag, valeurs) {
      const tr = bloc(section, 'tr');
      valeurs.forEach((v, j) => {
        const cell = bloc(tr, tag);
        if (tag === 'th') cell.scope = 'col';
        if (alignements[j]) cell.style.textAlign = alignements[j];
        ligne(cell, v);
      });
    }
    const cadre = bloc(parent, 'div');
    cadre.className = 'smarty-tableau';
    const table = bloc(cadre, 'table');
    rangee(bloc(table, 'thead'), 'th', titres);
    const corps = bloc(table, 'tbody');
    i++;
    while (i + 1 < lignes.length) {
      const s = lignes[i + 1].trim();
      if (titre.test(s) || item.test(s) || s.startsWith('```')) break;
      const valeurs = cellules(s);
      // Une ligne ambiguë reste lisible hors du tableau, sans tronquer son texte.
      if (valeurs?.length !== titres.length) break;
      rangee(corps, 'td', valeurs);
      i++;
    }
    return i;
  }

  // Les premières réponses de Smarty étaient en texte brut. Un intitulé
  // court avant une liste ou un intertitre connu en tête de paragraphe suffit.
  function intertitre(lignes, i) {
    const s = lignes[i].trim();
    if (i && lignes[i - 1].trim()) return false;
    if (s.length > 90 || !/^[A-ZÀ-Þ]/.test(s) || /[.!?;]$/.test(s)) return false;
    if (item.test(lignes[i + 1]?.trim() || '')) return true;
    return i + 1 < lignes.length &&
      /^(?:Contrôle réalisé|Décision de lancement|Pourquoi|Lien avec le délai)$/.test(s);
  }

  return function smartyMarkdown(texte) {
    const fragment = document.createDocumentFragment();
    const lignes = texte.split(/\r\n?|\n/);
    let paragraphe, liste, type;
    for (let i = 0; i < lignes.length; i++) {
      const s = lignes[i].trim();
      const entree = s.match(item);
      if (entree) {
        const tag = entree[1] ? 'ol' : 'ul';
        if (!liste || tag !== type) {
          liste = bloc(fragment, tag);
          type = tag;
          if (tag === 'ol') liste.start = Number(entree[1]);
        }
        ligne(bloc(liste, 'li'), entree[2]);
        paragraphe = null;
        continue;
      }
      liste = null;
      const entete = s.match(titre);
      if (!entete && !s.startsWith('```') && s.includes('|')) {
        const fin = tableau(fragment, lignes, i);
        if (fin > i) {
          paragraphe = null;
          i = fin;
          continue;
        }
      }
      if (s.startsWith('```')) {
        const debut = ++i;
        while (i < lignes.length && lignes[i].trim() !== '```') i++;
        bloc(bloc(fragment, 'pre'), 'code', lignes.slice(debut, i).join('\n'));
      } else if (entete) {
        ligne(bloc(fragment, entete[1].length <= 2 ? 'h3' : 'h4'), entete[2]);
      } else if (intertitre(lignes, i)) {
        ligne(bloc(fragment, 'h3'), s);
      } else if (s) {
        if (!paragraphe) paragraphe = bloc(fragment, 'p');
        else bloc(paragraphe, 'br');
        ligne(paragraphe, s);
        continue;
      }
      paragraphe = null;
    }
    return fragment;
  };
})();
