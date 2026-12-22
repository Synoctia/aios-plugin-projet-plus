/* Revue d’une proposition à la fois. Seuls les contrôles de Projets+ autorisent l’écriture. */
window.CartesSmarty = (() => {
  'use strict';
  const actions={terminer:'Terminer une tâche','terminer-sous-tache':'Terminer une sous-tâche',debloquer:'Lever le blocage',ajouter:'Ajouter une tâche',modifier:'Modifier une tâche',deplacer:'Déplacer une tâche',priorite:'Changer la priorité'};
  const etats={'en-attente':'À examiner',appliquee:'Appliquée',refusee:'Refusée',annulee:'Annulée'};
  const traces={
    terminer:'M4 12l5 5L20 6','terminer-sous-tache':'M4 12l5 5L20 6',
    debloquer:'M4 10h16v11H4zM8 10V6a4 4 0 0 1 8 0M12 14v3',
    ajouter:'M12 4v16M4 12h16',
    modifier:'M4 16 16 4a2.83 2.83 0 0 1 4 4L8 20l-5 1zM14 6l4 4',
    deplacer:'M4 5h4a4 4 0 0 1 4 4v6a3 3 0 0 0 3 3h6m-4-4 4 4-4 4',
    priorite:'M7 20V4m-4 4 4-4 4 4m6-4v16m-4-4 4 4 4-4',
    agrandir:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
    reduire:'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5'
  };
  function icone(nom){
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',traces[nom]);
    svg.append(path);
    return svg;
  }
  function element(tag,classe,texte){
    const e=document.createElement(tag);
    if(classe)e.className=classe;
    if(texte!=null)e.textContent=texte;
    return e;
  }
  function bouton(id,texte,action,style=''){
    const b=element('button','btn petit '+style,texte);
    b.type='button';
    b.dataset.sp=id;
    b.onclick=action;
    return b;
  }
  function champ(form,nom,titre,valeur,options){
    const label=element('label','sp-champ',titre);
    const input=element(options?'select':'input');
    input.name=nom;
    input.required=true;
    if(!options)input.maxLength=240;
    if(options)for(const [v,t] of options){
      const o=element('option','',t);
      o.value=v;
      input.append(o);
    }
    input.value=valeur;
    label.append(input);
    form.append(label);
    return input;
  }
  function changements(op,vue,montrerSuite){
    const bloc=element('div','sp-diff');
    function ligne(label,texte,classe){
      const row=element('div',classe);
      row.append(element('span','sp-legende',label),element('span','',texte));
      bloc.append(row);
    }
    if(vue.avant)ligne('Avant',vue.avant,'sp-avant');
    ligne(vue.avant?'Après':'Nouvelle tâche',vue.apres||op.texte,'sp-apres');
    if(montrerSuite && vue.prochaine!==vue.actuelle && vue.prochaine!=null){
      ligne('Prochaine action',vue.prochaine||'Aucune tâche ouverte','sp-suite');
    }
    if(montrerSuite&&vue.impact?.length)ligne('Avancement',vue.impact.join(' · '),'sp-impact');
    return bloc;
  }
  const agent=id=>id==='codex'?'Codex':'Claude Code';
  // Indice local de recoupement, jamais une décision automatique.
  function mots(texte){
    return new Set(texte.normalize('NFD').toLowerCase().replace(/\p{M}/gu,'')
      .replace(/\bvalid(er|ation)\b/g,'valider').split(/[^a-z]+/)
      .filter(m=>m.length>=4&&!['faire','avant','apres','dans','pour','avec','sans','cette','entre','sous','lors'].includes(m)
        &&!['janvier','fevrier','mars','avril','juin','juillet','aout','septembre','octobre','novembre','decembre'].includes(m)));
  }
  function recoupements(p,op,cb){
    if(!['ajouter','modifier'].includes(op.type))return [];
    const source=mots(op.texte);
    const communs=autres=>[...autres].filter(m=>source.has(m)).length;
    const indices=new Set();
    for(const autre of cb.attente()){
      if(autre.id===p.id||!autre.op.texte)continue;
      const cible=mots(autre.op.texte),n=communs(cible);
      if(n>=3&&n>=Math.min(source.size,cible.size)*0.6)
        indices.add('Proposition similaire · '+agent(autre.agent));
    }
    if(source.has('valider'))for(const nom of cb.livrables()){
      const titre=mots(nom);
      if(titre.size&&communs(titre)===titre.size)indices.add('Déjà à valider · '+nom);
    }
    return [...indices];
  }
  function carte(p,cb,numero){
    const section=element('section','sp-carte');
    section.dataset.proposition=p.id;
    section.dataset.statut=p.statut;
    section.dataset.type=p.op.type;
    section.tabIndex=-1;
    const attente=p.statut==='en-attente';
    const erreur=element('div','sp-erreur');
    erreur.setAttribute('role','alert');
    const statutProjet=p.op.type==='debloquer';
    const fin=['terminer','terminer-sous-tache'].includes(p.op.type);
    const cle='projet-plus:brouillon:'+p.projet+':'+p.agent+':'+p.id;
    function effacer(){try{sessionStorage.removeItem(cle);}catch{}}
    function lire(){
      if(!attente||statutProjet||fin){effacer();return;}
      try{
        const b=JSON.parse(sessionStorage.getItem(cle));
        if(b&&b.champs&&typeof b.champs==='object')return b;
      }catch{}
    }
    function memoriser(champs,apercu=false){
      try{
        sessionStorage.setItem(cle,JSON.stringify({champs,apercu,base:p.base}));
        return 'Brouillon enregistré dans cet onglet';
      }catch{return 'Stockage indisponible. Garde cette fenêtre ouverte.';}
    }
    let occupe=false;

    async function executer(fn){
      if(occupe)return;
      occupe=true;
      erreur.textContent='';
      section.setAttribute('aria-busy','true');
      const controles=section.querySelectorAll('button:enabled,input:enabled,select:enabled');
      for(const c of controles)c.disabled=true;
      try{await fn();}
      catch(e){
        erreur.textContent=e?.message||'Action indisponible. Relis le projet.';
        erreur.scrollIntoView({block:'nearest'});
      }finally{
        section.removeAttribute('aria-busy');
        for(const c of controles)c.disabled=false;
        occupe=false;
      }
    }
    function afficher(op,vue,edition=false,storedForm=null){
      const entete=element('div','sp-entete');
      const titre=actions[op.type];
      const statut=edition?'Aperçu de la modification':attente&&p.blocage?'À revoir':etats[p.statut];
      const libelle=element('strong','sp-titre',titre);
      const symbole=element('span','sp-icone');
      symbole.append(icone(op.type));
      libelle.prepend(symbole);
      libelle.append(element('span','sp-numero',numero));
      entete.append(libelle,element('span',edition?'sp-etat sp-apercu':'sp-etat',statut));
      const info=element('div','sp-contexte',statutProjet?'Statut du projet':op.jalon);
      if(op.type==='terminer-sous-tache')info.textContent+=' › '+op.tache;
      const zone=element('div','sp-contenu');
      const boutons=element('div','sp-boutons');
      erreur.textContent='';
      section.replaceChildren(entete,info);
      if(fin)section.append(element('strong','sp-tache',op.cible||op.tache));
      if(attente){
        const indices=recoupements(p,op,cb);
        if(indices.length){
          const notes=element('div','sp-indices');
          for(const texte of indices)notes.append(element('span','sp-indice',texte));
          section.append(notes);
        }
      }
      if(op.type==='priorite'||op.type==='deplacer')section.append(element('strong','sp-tache',op.tache));
      const raison=element('p','sp-raison',p.raison);
      raison.prepend(element('strong','','Pourquoi cette modification ? '));
      section.append(zone,raison);
      if(attente&&p.blocage)section.append(element('div','sp-blocage',p.blocage));
      section.append(erreur,boutons);
      section.setAttribute('aria-label','Proposition '+numero+' · '+titre+' · '+(op.type==='terminer-sous-tache'?op.cible:op.tache||op.texte));
      const decision=(id,texte,style='')=>{
        const b=bouton(id,texte,()=>executer(()=>cb.decider(p,id,op)),style);
        if(id!=='refuser'&&!cb.modifiable()){
          b.disabled=true;
          b.title='Le projet est en lecture seule.';
        }
        return b;
      };
      zone.append(changements(op,vue,attente||p.statut==='appliquee'));
      if(edition)zone.append(element('small','sp-draft',memoriser(differences(op),true)));
      if(attente&&!cb.archive()){
        if(!p.blocage){
          boutons.append(decision('accepter',statutProjet?'Examiner le déblocage':edition?'Appliquer la modification':'Accepter','primaire'));
          if(!statutProjet&&!fin)boutons.append(bouton('modifier','Modifier',()=>modifier()));
        }
        if(edition)boutons.append(bouton('retour','Revenir à la proposition',retour,'discret'));
        else boutons.append(decision('refuser','Refuser'));
      }else if(p.statut==='appliquee'){
        if(!statutProjet)boutons.append(bouton('voir','Voir la tâche',()=>executer(()=>cb.voir(p))));
        if(!cb.archive()&&p.annulable)boutons.append(decision('annuler','Annuler la modification'));
      }
      if(storedForm)modifier(storedForm);
      function retour(){
        effacer();
        afficher(p.op,p);
        section.querySelector('[data-sp="modifier"]')?.focus();
      }
      function modifier(stored){
        erreur.textContent='';
        const form=element('form','sp-form');
        const champs=[];
        const groupes=p.jalons.map(j=>[j.nom,j.nom]);
        if(op.type==='ajouter'||op.type==='modifier')
          champs.push(champ(form,'texte','Intitulé de la tâche',op.texte));
        if(op.type==='ajouter')champs.push(champ(form,'jalon','Jalon',op.jalon,groupes));
        if(op.type==='deplacer')champs.push(champ(form,'cible','Déplacer vers',op.cible,groupes.filter(([nom])=>nom!==op.jalon)));
        if(op.type==='priorite'){
          const ouvertes=p.jalons.find(j=>j.nom===op.jalon)?.ouvertes||[];
          const positions=ouvertes.map((t,i)=>[i+1,(i+1)+' · '+t]).filter((_,i)=>ouvertes[i]!==op.tache);
          champs.push(champ(form,'rang','Position parmi les tâches ouvertes',op.rang,positions));
        }
        const note=element('small','sp-draft');
        const valeurs=()=>Object.fromEntries(champs.map(c=>[c.name,c.value]));
        for(const c of champs){
          if(stored&&Object.hasOwn(stored.champs,c.name))c.value=stored.champs[c.name];
          c.oninput=()=>{note.textContent=memoriser(valeurs());};
        }
        if(stored)note.textContent=stored.base===p.base?'Brouillon enregistré dans cet onglet':'La fiche a changé. Vérifie le brouillon avant de le prévisualiser.';
        form.append(note);
        const controles=element('div','sp-boutons');
        const apercu=bouton('apercu','Prévisualiser',null,'primaire');
        apercu.type='submit';
        controles.append(apercu,bouton('retour','Annuler',()=>{
          effacer();
          afficher(op,vue,edition);
          section.querySelector('[data-sp="modifier"]').focus();
        }));
        form.append(controles);
        form.onsubmit=e=>{
          e.preventDefault();
          const proposition={...op};
          for(const c of champs)proposition[c.name]=c.name==='rang'?Number(c.value):c.value.trim();
          executer(async()=>{
            const projection=await cb.apercu(p,proposition);
            afficher(proposition,projection,true);
            section.focus();
            section.scrollIntoView({block:'nearest'});
          });
        };
        boutons.replaceChildren();
        zone.replaceChildren(form);
        champs[0].focus();
      }
    }
    function differences(op){
      return Object.fromEntries(['texte','jalon','cible','rang'].filter(k=>op[k]!==p.op[k]).map(k=>[k,op[k]]));
    }
    const stored=cb.archive()?null:lire();
    if(stored&&!p.blocage){
      // La prévisualisation est toujours recalculée par le serveur avec l’empreinte affichée.
      const op={...p.op};
      for(const k of ['texte','jalon','cible','rang'])if(Object.hasOwn(stored.champs,k))op[k]=stored.champs[k];
      if(stored.apercu&&stored.base===p.base){
        afficher(p.op,p);
        executer(async()=>{
          try{
            const projection=await cb.apercu(p,op);
            if(section.isConnected)afficher(op,projection,true);
          }catch(e){if(section.isConnected)afficher(p.op,p,false,stored);throw e;}
        });
      }else afficher(p.op,p,false,stored);
    }else afficher(p.op,p);
    return section;
  }

  function bilan(liste,callbacks){
    if(!liste.length||liste.some(p=>p.statut==='en-attente'))return null;
    const ensemble=callbacks.bilan(liste);
    if(ensemble.some(p=>p.statut==='en-attente'))return null;
    const resume=element('div','sp-bilan');
    resume.setAttribute('role','status');
    const totaux=['appliquee','refusee','annulee'].map(statut=>{
      const n=ensemble.filter(p=>p.statut===statut).length;
      return n+' '+etats[statut].toLowerCase()+(n>1?'s':'');
    });
    resume.append(element('strong','','Toutes les propositions ont été traitées.'),element('span','',totaux.join(' · ')));
    return resume;
  }
  function cartes(liste,callbacks,revue=false){
    const groupe=element('div','sp-cartes');
    if(!revue){
      const resume=bilan(liste,callbacks);
      if(resume)groupe.append(resume);
    }
    liste.forEach((p,i)=>groupe.append(carte(p,callbacks,(i+1)+'/'+liste.length)));
    return groupe;
  }
  function comparaison(liste,callbacks){
    const groupe=element('div','sp-groupes');
    const agents=new Map();
    for(const p of liste){
      if(!agents.has(p.agent))agents.set(p.agent,new Map());
      const lots=agents.get(p.agent);
      if(!lots.has(p.lot))lots.set(p.lot,[]);
      lots.get(p.lot).push(p);
    }
    if(agents.size>1)groupe.classList.add('sp-duo');
    for(const [id,lots] of agents){
      const colonne=element('section','sp-agent');
      colonne.dataset.auteur=id;
      const n=[...lots.values()].reduce((s,lot)=>s+lot.length,0);
      const titre=element('h3','',agent(id));
      titre.append(element('small','',n+' proposition'+(n>1?'s':'')));
      colonne.append(titre);
      for(const lot of lots.values()){
        const p=lot[0],date=new Date(p.cree);
        const origine=element('div','sp-demande');
        if(Number.isFinite(date.getTime()))origine.append(element('span','',date.toLocaleString('fr-FR',
          {day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})));
        origine.append(bouton('origine','Discussion d’origine',()=>callbacks.origine(p),'discret'));
        colonne.append(origine,cartes(lot,callbacks,true));
      }
      groupe.append(colonne);
    }
    return groupe;
  }
  let revue,selection;
  function creerDialogue(){
    const d=element('dialog');
    d.id='smarty-propositions';
    d.setAttribute('aria-labelledby','sp-titre');
    d.addEventListener('keydown',e=>{if(e.key==='Escape'||e.key==='/')e.stopPropagation();});
    const bandeau=element('div','reader-head'),titre=element('h2','','Propositions de Smarty');
    titre.id='sp-titre';
    const intro=element('div');
    intro.append(titre,element('small','sp-total'));
    const commandes=element('div','sp-commandes');
    const taille=bouton('taille','',()=>{
      const zone=d.querySelector('.sp-scroll');
      const cible=Array.from(zone.querySelectorAll('.sp-carte')).find(c=>c.getBoundingClientRect().bottom>zone.getBoundingClientRect().top);
      d.classList.toggle('sp-grand');
      libelleTaille();
      if(zone.scrollTop>95)cible?.scrollIntoView({block:'start'});
    });
    function libelleTaille(){
      const grand=d.classList.contains('sp-grand');
      const texte=grand?'Réduire':'Agrandir';
      taille.title=texte+' les propositions';
      taille.setAttribute('aria-label',taille.title);
      taille.replaceChildren(icone(grand?'reduire':'agrandir'),element('span','',texte));
    }
    libelleTaille();
    commandes.append(taille,bouton('fermer','Fermer',fermer));
    bandeau.append(intro,commandes);
    d.append(bandeau,element('div','sp-scroll'));
    document.getElementById('main').append(d);
    return d;
  }
  function ouvrir(liste,callbacks){
    revue??=creerDialogue();
    const zone=revue.querySelector('.sp-scroll');
    const y=revue.open?zone.scrollTop:0;
    const focus=document.activeElement?.closest('#smarty-propositions [data-proposition]')?.dataset.proposition;
    const n=liste.filter(p=>p.statut==='en-attente').length;
    revue.querySelector('.sp-total').textContent=callbacks.titre()+' · '+n+' à examiner'+
      (callbacks.modifiable()?'':' · Projet en lecture seule');
    revue.querySelector('.sp-locked')?.remove();
    if(!callbacks.modifiable()){
      const banner=document.getElementById('smarty-lecture').cloneNode(true);
      banner.removeAttribute('id');
      if(callbacks.archive())banner.querySelector('[data-unlock]').remove();
      banner.hidden=false;
      zone.before(banner);
    }
    revue.querySelector('.sp-bilan')?.remove();
    const resume=bilan(liste,callbacks);
    if(resume)zone.before(resume);
    const visibles=new Set(liste.map(p=>p.id));
    const ensemble=callbacks.bilan(liste).filter(p=>resume||visibles.has(p.id));
    // Conserver les cartes en place pendant la revue, même après une décision.
    if(!revue.open)selection=new Set(liste.filter(p=>p.statut==='en-attente').map(p=>p.id));
    const groupe=comparaison(ensemble.filter(p=>resume||selection.has(p.id)),callbacks);
    if(!resume){
      const precedentes=ensemble.filter(p=>!selection.has(p.id));
      if(precedentes.length){
        const historique=element('details','sp-historique');
        historique.open=!!zone.querySelector('.sp-historique[open]');
        historique.append(element('summary','','Déjà traitées · '+precedentes.length),comparaison(precedentes,callbacks));
        groupe.append(historique);
      }
    }
    if(!liste.length)groupe.append(element('p','','Aucune proposition à examiner.'));
    zone.replaceChildren(groupe);
    if(!revue.open)revue.showModal();
    if(focus)Array.from(groupe.querySelectorAll('.sp-carte')).find(c=>c.dataset.proposition===focus)?.focus({preventScroll:true});
    zone.scrollTop=y;
  }
  function fermer(){if(revue?.open)revue.close();}
  return {cartes,ouvrir,fermer};
})();
