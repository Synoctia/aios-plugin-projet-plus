/* Une confirmation sans écriture. L'appelant garde ses contrôles de version. */
window.ConfirmationProjetPlus=(()=>{
  'use strict';
  function texte(tag,contenu){
    const el=document.createElement(tag);
    el.textContent=contenu;
    return el;
  }
  function demander({titre,contexte,sujet,actuel,retour,refus=false,confirmation='',libelleActuel='Valeur actuelle'}){
    if(document.getElementById('ap-confirm'))return Promise.resolve(false);
    const d=document.createElement('dialog');
    d.id='ap-confirm';
    d.setAttribute('aria-labelledby','ap-titre');
    d.setAttribute('aria-describedby','ap-effet');
    const head=texte('h2',titre);
    head.id='ap-titre';
    const contenu=document.createElement('div');
    contenu.id='ap-effet';
    contenu.append(texte('p',contexte));
    if(sujet)contenu.append(texte('strong',sujet));
    const details=document.createElement('dl');
    if(actuel)details.append(texte('dt',refus?'Proposition':libelleActuel),texte('dd',actuel));
    if(retour)details.append(texte('dt','Après annulation'),texte('dd',retour));
    contenu.append(details);
    if(refus)contenu.append(texte('p','La fiche restera inchangée. Cette proposition sera classée comme refusée et ne pourra plus être acceptée.'));
    const footer=document.createElement('footer');
    const non=texte('button',confirmation?'Annuler':refus?'Garder en attente':'Conserver la modification');
    const oui=texte('button',confirmation||(refus?'Refuser la proposition':'Confirmer l’annulation'));
    non.type=oui.type='button';
    non.id='ap-conserver';
    oui.id='ap-confirmer';
    non.className='btn';
    oui.className='btn primaire';
    non.autofocus=true;
    non.onclick=()=>d.close();
    oui.onclick=()=>d.close('confirme');
    footer.append(non,oui);
    d.append(head,contenu,footer);
    d.addEventListener('keydown',e=>{if(e.key==='Escape'||e.key==='/')e.stopPropagation();});
    document.getElementById('main').append(d);
    return new Promise(resolve=>{
      d.onclose=()=>{d.remove();resolve(d.returnValue==='confirme');};
      d.showModal();
    });
  }
  const annuler=vue=>demander({titre:'Annuler la dernière modification ?',...vue});
  function proposition(p,action){
    const {op,avant,apres}=p;
    const contexte=op.jalon;
    const sujet=op.type==='terminer-sous-tache'?op.tache+' › '+op.cible:
      ['priorite','deplacer','terminer'].includes(op.type)?op.tache:'';
    if(action==='refuser'){
      return demander({titre:'Refuser cette proposition ?',contexte,sujet,refus:true,
        actuel:avant?avant+' → '+apres:apres});
    }
    return annuler({contexte:op.type==='deplacer'?op.cible:contexte,sujet,actuel:apres,retour:avant||'La tâche ajoutée sera retirée.'});
  }
  // Mémoriser uniquement la description de l'opération avec le dernier état annulable.
  function manuelle(p,op,date){
    const groupes=[...p.jalons,{ligne:null,nom:'Tâches transversales',taches:p.taches}];
    const g=groupes.find(j=>j.taches.some(t=>t.ligne===op.ligne));
    const t=g?.taches.find(t=>t.ligne===op.ligne);
    const j=p.jalons.find(j=>j.ligne===op.ligne);
    const etat=t=>t.fait?'Terminée':t.enCours?'En cours':'À faire';
    const titre=(nom,d)=>nom+' · '+date(d);
    switch(op.type){
      case 'statut':{
        const noms={actif:'Actif',bloque:'Bloqué','en-pause':'En pause',clos:'Clos',abandonne:'Abandonné'};
        const description=(s,v)=>[noms[s],v?.motif,v?.reprise].filter(Boolean).join(' · ');
        return {contexte:p.titre,sujet:'Statut du projet',actuel:description(op.statut,op),retour:description(p.statut,p.suivi)};
      }
      case 'fiche':
        return {contexte:p.titre,sujet:'Échéance du projet',actuel:date(op.echeance),retour:date(p.echeance)};
      case 'jalon':
        return {contexte:p.titre,sujet:j?'Modification du jalon':'Ajout d’un jalon',
          actuel:titre(op.nom.trim(),op.date),retour:j?titre(j.nom,j.date):'Le jalon ajouté sera retiré.'};
      case 'clore':
        return {contexte:j.nom,sujet:'État du jalon',actuel:op.fait?'Clos':'Ouvert',retour:j.fait?'Clos':'Ouvert'};
      case 'cocher':
        return {contexte:g.nom,sujet:t.texte,actuel:etat(op)+(op.clore?' · Jalon clos':''),retour:etat(t)+(op.clore?' · Jalon rouvert':'')};
      case 'ordre':{
        const i=g.taches.indexOf(t)+1;
        return {contexte:g.nom,sujet:t.texte,actuel:'Position '+(i+op.sens),retour:'Position '+i};
      }
      case 'tache':{
        const cible=groupes.find(x=>x.ligne===op.jalon);
        const deplace=g&&g!==cible;
        return {contexte:cible.nom,sujet:deplace?'Déplacement de la tâche':'',
          actuel:(deplace?cible.nom+' · ':'')+op.texte.trim(),
          retour:t?(deplace?g.nom+' · ':'')+t.texte:'La tâche ajoutée sera retirée.'};
      }
    }
  }
  function reperer(el,retour){
    const ligne=el.closest('.task');
    const zone=document.createElement('div');
    zone.className='ap-repere';
    const lien=texte('button','← Retour aux propositions');
    lien.type='button';
    lien.className='link';
    lien.id='sp-retour';
    lien.onclick=retour;
    const badge=texte('span','Modifiée par Smarty');
    zone.append(lien,badge);
    ligne.append(zone);
    ligne.classList.add('ap-cible');
    el.focus({preventScroll:true});
    ligne.scrollIntoView({block:'center'});
    setTimeout(()=>{ligne.classList.remove('ap-cible');badge.remove();},3000);
  }
  return {demander,proposition,annuler,manuelle,reperer};
})();
