/* Transformations des fiches de projet compatibles avec Interface. Aucune entrée/sortie. */
(function () {
  'use strict';

  function verifier(condition, message = 'La fiche ne correspond plus au projet affiché. Recharge le projet.') {
    if (!condition) throw new Error(message);
  }

  function date(valeur, facultative = true) {
    if (facultative && valeur === '') return '';
    const iso = typeof valeur === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valeur);
    const jour = iso && new Date(valeur + 'T00:00:00Z');
    verifier(jour && Number.isFinite(jour.getTime()) && jour.toISOString().slice(0, 10) === valeur,
      'Indique une date valide au format AAAA-MM-JJ.');
    return valeur;
  }

  function libelle(valeur) {
    verifier(typeof valeur === 'string' && valeur.trim() && !/[\x00-\x1f\x7f\u2028\u2029]/.test(valeur),
      'Saisis un texte non vide sur une seule ligne.');
    const texte = valeur.trim();
    // Interface ignore les exemples non remplis du gabarit.
    verifier(!/^<[^>]*>$|\]\(<[^>]*>\)|^\[<[^>]*>\]/.test(texte), 'Remplace le modèle par un texte précis.');
    return texte;
  }

  function titre(nom, jour) {
    return nom + (jour ? ' · ' + jour : '');
  }

  function slugValide(slug) {
    return typeof slug === 'string' && slug.length <= 180 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
  }

  // Les intitulés de section sont reconnus par préfixe, comme dans Interface.
  function sectionProjet(ligne) {
    const m = /^##\s+(.+?)\s*#*\s*$/.exec(ligne);
    if (!m) return '';
    const nom = m[1].normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    if (nom.startsWith('jalon')) return 'jalons';
    if (nom.startsWith('tache')) return 'taches';
    return 'autre';
  }

  function verifierProjet(texte, projet) {
    verifier(slugValide(projet?.slug), 'Identifiant de projet invalide.');
    verifier(typeof texte === 'string' && Array.isArray(projet.jalons) && Array.isArray(projet.taches));
    const sep = texte.includes('\r\n') ? '\r\n' : '\n';
    const lignes = texte.split(sep);
    verifier(!lignes.some(l => /[\r\n]/.test(l)), 'Les fins de ligne de la fiche sont incohérentes.');
    const fin = lignes.indexOf('---', 1);
    verifier(lignes[0] === '---' && fin > 0);
    const champs = {};
    for (const [cle, valeur] of Object.entries({
      type: 'projet', maj: projet.maj || '', prochaine_etape: projet.prochaine || '', echeance: projet.echeance || ''
    })) {
      const positions = [];
      for (let i = 1; i < fin; i++) {
        const pos = lignes[i].indexOf(':');
        if (pos > 0 && lignes[i].slice(0, pos).trim() === cle) positions.push(i);
      }
      verifier(positions.length <= 1);
      const n = positions[0];
      if (n === undefined) {
        verifier(valeur === '');
        continue;
      }
      verifier(lignes[n].startsWith(cle + ':') && lignes[n].slice(cle.length + 1).trim() === valeur);
      champs[cle] = n;
    }

    function section(cle) {
      const debut = lignes.findIndex((l, i) => i > fin && sectionProjet(l) === cle);
      if (debut < 0) return { debut: -1, limite: -1, dernier: -1 };
      verifier(!lignes.some((l, i) => i > debut && sectionProjet(l) === cle));
      let limite = debut + 1;
      while (limite < lignes.length && !sectionProjet(lignes[limite])) limite++;
      return { debut, limite, dernier: debut };
    }

    const jalons = section('jalons'), libres = section('taches');
    const groupes = new Map([[null, { ligne: libres.debut, taches: projet.taches }]]);
    const taches = new Map();
    function controler(section, item, contenu, sousTache) {
      const n = item?.ligne;
      verifier(Number.isInteger(n) && n > section.dernier && n < section.limite);
      const m = /^( *)- \[([ xX])\] (.+)$/.exec(lignes[n]);
      verifier(m && m[1] === (sousTache ? '  ' : '') && (m[2] !== ' ') === item.fait && m[3].trim() === contenu);
      section.dernier = n;
    }

    function indexer(section, groupe) {
      for (const t of groupe.taches) {
        controler(section, t, t?.texte, section === jalons);
        taches.set(t.ligne, { t, groupe });
      }
    }
    for (const j of projet.jalons) {
      verifier(j && Array.isArray(j.taches));
      // Le pourcentage manuel peut être masqué par le calcul automatique.
      // Conserver sa valeur littérale et sa place même en renommant le jalon.
      const corps = lignes[j.ligne]?.slice(6).trim() || '';
      const [nom, ...details] = corps.split(/\s+·\s+/);
      const dates = details.filter(v => /^\d{4}-\d{2}-\d{2}$/.test(v));
      verifier(nom === j.nom && dates.length <= 1 && dates[0] === (j.date || undefined));
      controler(jalons, j, corps, false);
      groupes.set(j.ligne, j);
      indexer(jalons, j);
    }
    indexer(libres, groupes.get(null));
    // Un ajout dans une autre fenêtre pourrait faire rattacher une tâche au mauvais jalon.
    for (const s of [jalons, libres]) {
      let documentation = false;
      for (let n = s.debut + 1; n < s.limite; n++) {
        // Après la dernière tâche, une sous-section peut contenir des listes
        // libres. Dans Jalons, Interface interprète aussi ces puces comme des jalons.
        if (s === libres && n > s.dernier && /^#{3,6}[ \t]+\S/.test(lignes[n])) documentation = true;
        if (taches.has(n)) {
          n += bloc(lignes, n).length - 1;
          continue;
        }
        const puce = /^\s*[-+*]\s+/.exec(lignes[n]);
        if (puce) {
          if (documentation && !/^\[[ xX]\](?!\()/.test(lignes[n].slice(puce[0].length))) continue;
          // Les exemples restés dans le gabarit ne sont pas des tâches.
          verifier(groupes.has(n) || /^- \[[ xX]\] <[^>]+>\s*$/.test(lignes[n]));
        }
      }
    }
    return { lignes, sep, fin, champs, jalons, libres, groupes, taches };
  }

  // Les notes et sous-tâches hors calcul se déplacent avec leur tâche.
  const retraitNote = ligne => /^ */.exec(ligne)[0] + '  ';
  function bloc(lignes,n) {
    const retrait=retraitNote(lignes[n]);
    let fin=n+1;
    while(lignes[fin]?.startsWith(retrait) && lignes[fin].trim())fin++;
    return lignes.slice(n,fin);
  }
  // Le repère appartient au bloc de la tâche, même en cas d’homonymie.
  // Une coche posée hors de Projets+ prime toujours sur un repère résiduel.
  const marqueEnCours = '<!-- projet-plus:en-cours -->';
  function enCours(lignes, t) {
    return !t.fait && lignes[t.ligne + 1] === retraitNote(lignes[t.ligne]) + marqueEnCours;
  }

  // Ancien repère manuel de la 0.2.1, ignoré en lecture et retiré à la synchronisation.
  const marque = '<!-- atelier-projets:prochaine -->';

  // Les tableaux renvoyés par Interface sont déjà dans l’ordre de la fiche.
  function choix(_texte, projet) {
    const libres = { nom: 'Tâches transversales', ligne: null, taches: projet.taches };
    const ouvertes = [];
    for (const g of [...projet.jalons, libres]) {
      if (g.fait) continue;
      for (const t of g.taches) if (!t.fait) ouvertes.push({ t, g });
    }
    return { cible: ouvertes[0] ?? null, ouvertes };
  }

  function description(texte,n) {
    return bloc(texte.split(/\r?\n/),n).slice(1).map(l=>l.trim()).filter(l=>l!==marque && l!==marqueEnCours).join('\n');
  }

  const statuts = ['actif', 'bloque', 'en-pause', 'clos', 'abandonne'];
  const avecMotif = ['bloque', 'en-pause', 'abandonne'];
  const titreStatut = '## Suivi du statut (Projets+)';
  // Cette section appartient au plugin. Préserver toute annotation libre qui la suit.
  function suivi(texte, statut) {
    const lignes = texte.split(/\r?\n/);
    const i = lignes.indexOf(titreStatut);
    if (i < 0) return { debut: -1 };
    const etat = lignes[i+1]?.match(/^Statut : (bloque|en-pause|abandonne)$/)?.[1];
    const motif = lignes[i+2]?.match(/^Motif : (.+)$/)?.[1];
    const reprise = lignes[i+3]?.match(/^Reprise prévue : (\d{4}-\d{2}-\d{2})$/)?.[1];
    if (!etat || !motif || lignes.lastIndexOf(titreStatut)!==i ||
        (lignes[i+3]?.startsWith('Reprise prévue') && !reprise)) return { invalide:true };
    return { debut:i, taille:reprise?4:3, motif:etat===statut?motif:'', reprise:etat===statut?reprise:'' };
  }
  function modifierStatut(texte, projet, op, jour, fiche) {
    const { lignes, sep, champs, fin } = fiche;
    const avant = suivi(texte, projet.statut);
    verifier(!avant.invalide, 'Vérifie la section de suivi du statut dans la fiche.');
    verifier(statuts.includes(op.statut) && statuts.includes(projet.statut), 'Statut de projet inconnu.');
    const indices = lignes.slice(0,fin).flatMap((l,i)=>/^\s*statut\s*:/.test(l)?[i]:[]);
    verifier(indices.length===1 && lignes[indices[0]].trim()==='statut: '+projet.statut, 'Vérifie le statut dans l’en-tête.');
    verifier(!op.reprise || op.statut==='en-pause', 'La date de reprise concerne uniquement une pause.');
    const section = [];
    if (avecMotif.includes(op.statut)) {
      const motif=libelle(op.motif);
      verifier(motif.length<=400 && !/[<>]/.test(motif), 'Indique un motif de 400 caractères maximum, sans balise.');
      section.push(titreStatut, 'Statut : '+op.statut, 'Motif : '+motif);
      if(op.reprise)section.push('Reprise prévue : '+date(op.reprise,false));
    }
    if(avant.debut>=0) {
      // Retirer aussi le séparateur ajouté devant la section pour ne pas accumuler de lignes vides.
      const vide=!section.length && lignes[avant.debut-1]==='' && lignes[avant.debut+avant.taille]==='' ? 1 : 0;
      lignes.splice(avant.debut-vide,avant.taille+vide,...section);
    }
    else if(section.length) {
      if(lignes.at(-1)!=='')lignes.push('');
      lignes.push(...section,'');
    }
    lignes[indices[0]]='statut: '+op.statut;
    if(lignes.join(sep)===texte)return texte;
    if(champs.maj===undefined)lignes.splice(fin,0,'maj: '+jour);
    else lignes[champs.maj]='maj: '+jour;
    return lignes.join(sep);
  }

  // Même arrondi que le lecteur d’Interface, y compris au retour au taux manuel.
  function incidence(p, op) {
    if(op.type!=='tache')return [];
    const groupes=[...p.jalons,{ligne:null,taches:p.taches}];
    const source=op.ligne==null?null:groupes.find(g=>g.taches.some(t=>t.ligne===op.ligne));
    const cible=groupes.find(g=>g.ligne===op.jalon);
    if(!cible||cible===source)return [];
    const t=source?.taches.find(t=>t.ligne===op.ligne);
    const lignes=p.edition.content.split(/\r?\n/);
    const effets=[];
    const avant=p.jalons.map(j=>j.pct||0);
    const apres=p.jalons.map((j,i)=>{
      if(j!==source&&j!==cible)return avant[i];
      const liste=j.taches.filter(x=>x!==t);
      if(j===cible)liste.push(t||{fait:false});
      const manuel=lignes[j.ligne].split(/\s+·\s+/).slice(1).map(s=>s.trim().match(/^(\d{1,3})\s*%$/)?.[1]).filter(Boolean).at(-1);
      const pct=liste.length?Math.round(100*liste.filter(x=>x.fait).length/liste.length):Math.min(100,Number(manuel||0));
      if(pct!==avant[i]||(!j.taches.length&&manuel))effets.push(j.nom+' · '+avant[i]+' % → '+pct+' %'+
        (!j.taches.length&&manuel?' (calcul sur les tâches)':!liste.length&&manuel?' (taux manuel)':''));
      return pct;
    });
    const moyenne=a=>Math.round(a.reduce((s,n)=>s+n,0)/a.length);
    if(avant.length && moyenne(avant)!==moyenne(apres))effets.push('Projet · '+moyenne(avant)+' % → '+moyenne(apres)+' %');
    if(!avant.length && !source && p.taches.length && p.faites)
      effets.push('Projet · '+p.avancement+' % → '+Math.round(100*p.faites/(p.taches.length+1))+' %');
    return effets;
  }

  function appliquer(texte, projet, op, dateISO) {
    verifier(op && typeof op === 'object', 'Modification invalide.');
    const synchroniser = op.type === 'synchroniser';
    if (!synchroniser) date(dateISO, false);
    // Modifier une copie du plan en parallèle des lignes, sans muter le projet affiché.
    const plan = structuredClone({ jalons: projet?.jalons, taches: projet?.taches });
    const { lignes, sep, fin, champs, jalons, libres, groupes, taches } =
      verifierProjet(texte, { ...projet, ...plan });
    if (op.type==='statut')return modifierStatut(texte,projet,op,dateISO,{lignes,sep,fin,champs});
    // Ajouter uniquement la section demandée à la fin, sans décaler les repères existants.
    function ajouterSection(nom) {
      const sautFinal = lignes.at(-1) === '';
      if (!sautFinal) lignes.push('');
      const debut = lignes.push('## ' + nom) - 1;
      if (sautFinal) lignes.push('');
      return debut;
    }
    const nouveauxChamps = [];
    const n = op.ligne;

    function modifiable(groupe) {
      verifier(groupe, 'Jalon introuvable. Recharge le projet.');
      verifier(!groupe.fait, 'Ce jalon est clos. Rouvre le jalon avant de modifier ses tâches.');
      return groupe;
    }

    function tache() {
      const entree = taches.get(n);
      verifier(entree, 'Tâche introuvable. Recharge le projet.');
      modifiable(entree.groupe);
      return entree;
    }

    function cocher(item) {
      verifier(typeof op.fait === 'boolean', 'État de la case invalide.');
      if (item.fait !== op.fait) lignes[n] = lignes[n].replace(/\[[ xX]\]/, op.fait ? '[x]' : '[ ]');
      item.fait = op.fait;
    }

    function champ(cle, valeur) {
      const i = champs[cle];
      const nouvelle = cle + ':' + (valeur ? ' ' + valeur : '');
      if (i === undefined) {
        if (valeur) nouveauxChamps.push(nouvelle);
      } else if (lignes[i].slice(cle.length + 1).trim() !== valeur) lignes[i] = nouvelle;
    }

    switch (op.type) {
      case 'cocher': {
        const {t,groupe}=tache();
        if(op.clore){
          verifier(op.clore===true && op.fait===true && !t.fait && groupe!==groupes.get(null) &&
            groupe.taches.every(x=>x===t||x.fait),'Seule la dernière tâche ouverte peut clore le jalon.');
          lignes[groupe.ligne]=lignes[groupe.ligne].replace('[ ]','[x]');
          groupe.fait=true;
        }
        const enTravail = op.enCours === true;
        verifier((op.enCours === undefined || typeof op.enCours === 'boolean') && !(enTravail && op.fait),
          'État de tâche invalide.');
        const memeCase = t.fait === op.fait;
        cocher(t);
        const repere = retraitNote(lignes[n]) + marqueEnCours;
        let nombre = 0;
        while (lignes[n + 1 + nombre] === repere) nombre++;
        if (nombre !== Number(enTravail)) {
          lignes.splice(n + 1, nombre, ...(enTravail ? [repere] : []));
          // Démarrer ou suspendre le travail ne redéfinit pas la prochaine action.
          if (memeCase) {
            champ('maj', dateISO);
            lignes.splice(fin, 0, ...nouveauxChamps);
            return lignes.join(sep);
          }
        }
        break;
      }
      case 'priorite': {
        const { t, groupe } = tache();
        verifier(!t.fait, 'Cette tâche est déjà terminée.');
        // Permuter les seuls emplacements ouverts. Les tâches terminées restent
        // à leur place et chaque bloc conserve ses éventuelles notes en retrait.
        const ouvertes = groupe.taches.filter(item => !item.fait);
        verifier(Number.isInteger(op.rang) && op.rang >= 1 && op.rang <= ouvertes.length,
          'Rang invalide parmi les tâches ouvertes.');
        const ordre = ouvertes.slice();
        ordre.splice(ouvertes.indexOf(t), 1);
        ordre.splice(op.rang - 1, 0, t);
        const blocs = new Map(ouvertes.map(item => [item, bloc(lignes, item.ligne)]));
        // Parcourir à rebours pour préserver les numéros de ligne en amont.
        for (let i = ouvertes.length - 1; i >= 0; i--) {
          const ancien = ouvertes[i];
          if (ancien !== ordre[i]) lignes.splice(ancien.ligne, blocs.get(ancien).length, ...blocs.get(ordre[i]));
        }
        let i = 0;
        groupe.taches = groupe.taches.map(item => item.fait ? item : ordre[i++]);
        if (groupe === groupes.get(null)) plan.taches = groupe.taches;
        break;
      }
      case 'ordre': {
        const { t, groupe } = tache();
        verifier(op.sens === 1 || op.sens === -1, 'Sens de déplacement invalide.');
        const i = groupe.taches.indexOf(t);
        const voisin = groupe.taches[i + op.sens];
        verifier(voisin, 'Cette tâche est déjà à la limite du groupe.');
        groupe.taches[i] = voisin;
        groupe.taches[i + op.sens] = t;
        const a = Math.min(n, voisin.ligne), b = Math.max(n, voisin.ligne);
        const premier = bloc(lignes,a), second = bloc(lignes,b);
        lignes.splice(b,second.length,...premier);
        lignes.splice(a,premier.length,...second);
        break;
      }
      case 'tache': {
        const source = n === null ? null : tache();
        const cible = modifiable(groupes.get(op.jalon));
        const corps = libelle(op.texte);
        const caseTache = source ? lignes[n].trimStart().slice(0, 6) : '- [ ] ';
        const nouvelle = (op.jalon === null ? '' : '  ') + caseTache + corps;
        if (source?.groupe === cible) {
          if (corps !== source.t.texte) lignes[n] = nouvelle;
          source.t.texte = corps;
        } else {
          if (op.jalon === null && libres.debut === -1) cible.ligne = ajouterSection('Tâches');
          const fin = cible.taches.at(-1)?.ligne;
          let pos = fin==null ? cible.ligne+1 : fin+bloc(lignes,fin).length;
          const note = [];
          if (source) {
            source.groupe.taches.splice(source.groupe.taches.indexOf(source.t), 1);
            const count = bloc(lignes,n).length;
            const ancien = lignes.splice(n,count);
            if(n<pos)pos-=count;
            for(const l of ancien.slice(1)) {
              // Interface compterait les cases imbriquées comme tâches du jalon.
              if(source.groupe===groupes.get(null)){
                verifier(!/^\s*[-+*]\s+\[[ xX]\]\s/.test(l),
                  'Cette tâche contient des sous-tâches. Sépare-les avant de la déplacer vers un jalon.');
                note.push('  '+l);
              }
              else note.push(op.jalon===null ? l.slice(2) : l);
            }
          }
          lignes.splice(pos,0,nouvelle,...note);
          cible.taches.push({ texte: corps, fait: source?.t.fait ?? false });
        }
        break;
      }
      case 'clore': {
        const j = groupes.get(n);
        verifier(n !== null && j, 'Jalon introuvable. Recharge le projet.');
        verifier(!op.fait || j.taches.every(t => t.fait), 'Termine toutes les tâches avant de clore le jalon.');
        cocher(j);
        break;
      }
      case 'jalon': {
        const nom = libelle(op.nom);
        verifier(!/\s·\s/.test(nom), 'Le séparateur « · » est réservé à la date du jalon.');
        const corps = titre(nom, date(op.date));
        if (n === null) {
          const dernier = jalons.dernier < 0 ? ajouterSection('Jalons') : jalons.dernier;
          lignes.splice(dernier + bloc(lignes, dernier).length, 0, '- [ ] ' + corps);
        } else {
          const j = groupes.get(n);
          verifier(j, 'Jalon introuvable. Recharge le projet.');
          let suffixe = lignes[n].slice(6).trim().slice(j.nom.length);
          if (j.date && j.date !== op.date) {
            suffixe = suffixe.replace(/(\s+·\s+)\d{4}-\d{2}-\d{2}(?=\s+·\s+|$)/,
              (_, separateur) => op.date ? separateur + op.date : '');
          } else if (!j.date && op.date) suffixe += ' · ' + op.date;
          if (corps !== titre(j.nom, j.date)) lignes[n] = lignes[n].slice(0, 6) + nom + suffixe;
        }
        break;
      }
      case 'fiche':
        champ('echeance', date(op.echeance));
        break;
      case 'synchroniser':
        break;
      default:
        throw new Error('Modification inconnue.');
    }
    if (!synchroniser && !nouveauxChamps.length && lignes.join(sep) === texte) return texte;
    const prochaine = choix(null, plan).cible?.t.texte ?? '';
    verifier(!/(?:^| )#|^["']|["']$|^\[.*\]$/.test(prochaine),
      'Renomme la tâche sans commentaire, guillemets ou crochets englobants pour le Bureau.');
    // Si le projet n'a encore aucune tâche, ne pas effacer une indication libre.
    if (prochaine || choix(null, projet).cible || synchroniser) champ('prochaine_etape', prochaine);
    if (!synchroniser) champ('maj', dateISO);
    lignes.splice(fin, 0, ...nouveauxChamps);
    return lignes.filter(l => l.trim() !== marque).join(sep);
  }

  const api = { statuts, avecMotif, suivi, incidence, appliquer, description, enCours, choix, verifierProjet, slugValide, sectionProjet, date };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.ProjetPlusEdition = api;
})();
