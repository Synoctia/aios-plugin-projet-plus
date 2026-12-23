'use strict';
/* Les commentaires restent dans le Bureau. Seule l’Outbox valide et déplace les pièces. */
window.ProjetPlusRevue = function({esc,date,preview,label,writable,show,lock,reload,update,finish}){
  const $=id=>document.getElementById(id);
  const dialog=$('reader'), body=$('reader-body');
  const prefix='Correction demandée · ';
  const isCorrection=c=>c.texte.startsWith(prefix);
  const status=d=>d.statut==='clos'?'Validé':d.etat?label(d.etat):d.statut==='lue'?'Source lue':'';
  async function local(path,{data,signal}={}){
    const res=await fetch('/local/'+path,{cache:'no-store',signal,...(data?{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)
    }:{})});
    const result=await res.json();
    if(!res.ok||!result||result.error||data&&!result.ok)throw Error(result?.error||'Service indisponible.');
    return result;
  }
  async function attach(p,signal){
    const [notes,outbox]=await Promise.all([
      local('commentaires',{signal}).catch(()=>null),
      p.edition?local('outbox',{signal}).catch(()=>null):null
    ]);
    p.notesUnavailable=!Array.isArray(notes?.commentaires);
    p.outboxUnavailable=!Array.isArray(outbox?.entrees);
    for(const d of [...p.livrables,...p.sources]){
      d.notes=!p.notesUnavailable&&d.chemin?notes.commentaires.filter(c=>c.fiche===d.chemin):[];
      d.inOutbox=!p.outboxUnavailable&&outbox.entrees.some(item=>item.p===d.chemin&&item.projet===p.slug);
    }
  }
  const eligible=(p,d)=>writable(p)&&d.commentable&&p.livrables.includes(d);
  // Le serveur vérifie que la fiche Markdown est modifiable et appartient au projet.
  const canEdit=(p,d)=>eligible(p,d)&&d.disponible&&/\.(md|markdown)$/i.test(d.chemin)&&
    typeof window.SM4RTCalque?.ouvrir==='function';
  const canValidate=(p,d)=>eligible(p,d)&&d.hash&&d.statut==='a-valider'&&d.inOutbox;
  const btn=(key,text,primary=false)=>`<button type="button" class="btn${primary?' primaire':''}" data-review="${key}">${text}</button>`;
  const file=path=>path?`<code>${esc(path)}</code>`:'';
  const notice=text=>`<p class="review-notice">${esc(text)}</p>`;
  function documentView(d){
    if(d.url)return notice('Lien externe, contenu non chargé.')+file(d.url);
    if(d.genre==='absent'||d.format==='missing')return notice('Pièce absente ou inaccessible.')+file(d.chemin);
    if(d.format==='html'&&d.html)return `<iframe title="${esc(d.nom)}" sandbox="" referrerpolicy="no-referrer"></iframe>`;
    const raw='/local/files/raw?path='+encodeURIComponent(d.fichier);
    if(d.format==='image')return `<img alt="${esc(d.nom)}" src="${esc(raw)}">`;
    if(d.format==='pdf')return `<a class="link" target="_blank" rel="noopener noreferrer" href="${esc(raw)}">Ouvrir le PDF dans un nouvel onglet ↗</a>
      <iframe title="${esc(d.nom)}" src="${esc(raw)}"></iframe>`;
    if(d.format==='unsupported')return notice('Aperçu indisponible pour cette pièce. Consulte sa fiche dans Fichiers.');
    if(d.apercu)return `<article class="doc-text">${preview(d.apercu)}${file(d.chemin)}</article>`;
    return notice(d.note||'Aucun aperçu disponible.')+file(d.chemin);
  }
  function filesView(d){
    return `<article class="doc-text"><h3>${d.url?'Lien externe':'Fiche du document'}</h3>
      ${file(d.chemin||d.url)||'Aucun fichier associé.'}
      ${d.fichier?'<h3>Fichier du livrable</h3>'+file(d.fichier):''}
      ${d.format==='missing'?notice('Le fichier indiqué est introuvable.'):''}
      ${d.maj?`<p>Mise à jour le ${date(d.maj)}</p>`:''}
      ${d.note&&!d.divergence?`<p>${esc(d.note)}</p>`:''}
      ${d.apercu?`<h3>Contenu de la fiche Markdown</h3><pre>${esc(d.apercu)}</pre>`:''}</article>`;
  }
  function commentsView(p,d){
    if(!d.chemin)return notice('Aucune fiche locale à commenter.');
    if(p.notesUnavailable)return notice('Commentaires indisponibles. Ferme cette fenêtre et relis le projet.');
    return `<div class="doc-notes">${[...d.notes].reverse().map(c=>{
      const correction=isCorrection(c);
      return `<article><b>${correction?'Correction demandée':'Commentaire'}</b>
        <small>${esc(c.cree)} · ${c.envoye?'Envoyé':'En attente'}</small>
        ${c.citation?`<blockquote>${esc(c.citation)}</blockquote>`:''}
        <p>${esc(correction?c.texte.slice(prefix.length):c.texte)}</p></article>`;
    }).join('')||notice('Aucun commentaire en attente sur cette fiche.')}</div>`;
  }
  function actions(p,d,mode){
    const smarty=d.discussion&&window.ProjetPlusSmarty?window.ProjetPlusSmarty.button('smarty-rapport'):'';
    if(!eligible(p,d))return smarty;
    if(mode==='validate')return `<div class="review-confirm"><strong>Valider « ${esc(d.nom)} » dans l’Outbox ?</strong>
      <small>La fiche sera clôturée. Tout fichier associé en attente sera rangé avec elle.${d.notes.length?' Les commentaires seront conservés.':''}</small></div>
      ${btn('cancel','Annuler')}${btn('confirm','Confirmer la validation',true)}`;
    if(mode==='comment'||mode==='correct'){
      const fix=mode==='correct';
      return `<label for="review-text">${fix?'Que faut-il corriger ?':'Ton commentaire'}
        <textarea id="review-text" maxlength="${fix?4000-prefix.length:4000}" rows="3"></textarea>
        <small>Enregistré dans le Bureau, sans envoi à un agent ni changement de statut.</small></label>
        ${btn('cancel','Annuler')}${btn('submit',fix?'Enregistrer la demande':'Ajouter le commentaire',true)}`;
    }
    const warn=d.statut==='a-valider'&&!canValidate(p,d)?
      `<small>${p.outboxUnavailable?'Outbox indisponible.':!d.inOutbox?'Livrable absent de l’Outbox.':'Pièce à vérifier.'} Relis le projet avant de valider.</small>`:'';

    return warn+smarty+(canEdit(p,d)?btn('edit','Modifier la fiche'):'')+
      (p.notesUnavailable?'':btn('comment','Commenter')+btn('correct','Demander une correction'))+
      (canValidate(p,d)?btn('validate','Valider le livrable',true):'');
  }
  function clear(){
    dialog.classList.remove('review-dialog');
    body.onclick=null;
    dialog.oncancel=null;
    $('close').disabled=false;
  }
  function editSheet(path){
    return new Promise(resolve=>{
      let observer;
      window.SM4RTCalque.ouvrir(path,()=>{observer?.disconnect();resolve();});
      // Interface 1.2.1 ouvre d’abord en lecture. Activer une seule fois son
      // bouton natif, si présent. Sans ce bouton, le calque reste utilisable.
      document.querySelector('#calque iframe')?.addEventListener('load',event=>{
        const frame=event.currentTarget;
        const doc=frame.contentDocument;
        if(!doc||new URL(doc.URL).searchParams.get('f')!==path)return;
        const edit=doc.getElementById('edit');
        if(!edit)return;
        function start(){
          if(edit.hidden)return;
          observer?.disconnect();
          edit.click();
        }
        observer=new MutationObserver(start);
        observer.observe(edit,{attributes:true,attributeFilter:['hidden']});
        start();
      },{once:true});
    });
  }
  function open(p,d,{tab='document',blocked=false,message='',offset=0}={}){
    let mode='', saving=false;
    show(d.nom,'');
    dialog.classList.add('review-dialog');
    dialog.oncancel=e=>{if(saving)e.preventDefault();};
    function draw(focus=false){
      const obsolete=d.statut==='clos'&&/à valider/i.test(d.html||d.apercu||'');
      const info=obsolete?'Livrable déjà validé. La mention « À valider » figure encore dans le document d’origine.':
        d.divergence?'Le statut affiché vient du livrable. La fiche projet indique encore un autre statut.':'';
      const tabs={document:'Document',fiche:'Fichiers',comments:'Commentaires'+(d.notes.length?' · '+d.notes.length:'')};
      const state=status(d);
      const content=tab==='document'?documentView(d):tab==='fiche'?filesView(d):commentsView(p,d);
      const buttons=blocked?'':actions(p,d,mode);
      body.innerHTML=`<div class="doc-bar"><nav aria-label="Consultation du livrable">${Object.entries(tabs).map(([id,name])=>
        `<button type="button" data-doc-tab="${id}" aria-pressed="${tab===id}" ${mode?'disabled':''}>${name}</button>`).join('')}</nav>
        ${state?`<strong class="doc-state" data-state="${esc(d.statut)}">${esc(state)}</strong>`:''}</div>
        ${info?notice(info):''}
        <div class="doc-page" tabindex="0">${content}</div>
        <div role="status" id="review-result">${esc(message)}</div>
        ${buttons?`<footer class="doc-actions">${buttons}</footer>`:''}`;
      const frame=body.querySelector('iframe[sandbox]');
      if(frame){
        // HTML statique contrôlé côté serveur. Aucune permission de script, navigation externe ou réseau.
        frame.srcdoc=`<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">`+d.html;
      }
      const img=body.querySelector('.doc-page img');
      if(img)img.onerror=()=>{img.replaceWith(document.createTextNode('Image indisponible.'));};
      else if(focus)body.querySelector('[aria-pressed=true]')?.focus();
    }
    // Ne pas recharger le document lorsque le lecteur commence ou annule une saisie.
    function prompt(next){
      mode=next;
      message='';
      $('review-result').textContent='';
      for(const b of body.querySelectorAll('[data-doc-tab]'))b.disabled=!!mode;
      body.querySelector('.doc-actions').innerHTML=actions(p,d,mode);
      ($('review-text')||body.querySelector('[data-review=cancel]')||body.querySelector('[aria-pressed=true]')).focus();
    }
    async function edit(){
      if(mode||!canEdit(p,d))return;
      const path=d.chemin, slug=p.slug;
      const position=body.querySelector('.doc-page').scrollTop;
      const y=window.scrollY;
      saving=true;
      lock(true);
      $('status').hidden=true;
      $('review-result').textContent='Ouverture de la fiche…';
      body.inert=true;
      $('close').disabled=true;
      try{
        const before=await reload(slug);
        const item=before.livrables.find(x=>x.chemin===path);
        if(!item||!canEdit(before,item)){
          update(before);
          p=before;
          if(item)d=item;
          blocked=true;
          message='Édition indisponible. Vérifie le projet et la fiche.';
          draw();
          return;
        }
        // Un dialogue modal rendrait le calque natif inaccessible.
        dialog.close();
        $('main').inert=true;
        await editSheet(path);
        const fresh=await reload(slug);
        const target=fresh.livrables.find(x=>x.chemin===path);
        update(fresh);
        p=fresh;
        if(target)d=target;
        else{
          blocked=true;
          message='Cette fiche ne figure plus dans les livrables du projet.';
        }
      }catch{
        blocked=true;
        message='Fiche indisponible. Ferme cette fenêtre et relis le projet avant de continuer.';
        if(dialog.open)draw();
      }finally{
        $('main').inert=false;
        body.inert=false;
        $('close').disabled=false;
        saving=false;
        if(!dialog.open){
          open(p,d,{tab,blocked,message,offset:position});
          window.scrollTo({top:y,behavior:'instant'});
          body.querySelector('[data-review=edit]')?.focus({preventScroll:true});
        }
        finish();
      }
    }
    async function submit(){
      const validate=mode==='validate', correction=mode==='correct';
      if(blocked||saving||!eligible(p,d)||validate&&!canValidate(p,d))return;
      const text=$('review-text')?.value.trim();
      if(!validate&&!text){
        $('review-result').textContent='Précise ta demande avant de l’enregistrer.';
        $('review-text').focus();
        return;
      }
      const draft=$('review-text')?.value;
      saving=true;
      lock(true);
      body.inert=true;
      $('close').disabled=true;
      $('review-result').textContent='Vérification en cours…';
      let sent=false, accepted=false;
      try{
        const before=await reload(p.slug);
        const item=before.livrables.find(x=>x.chemin===d.chemin);
        if(!item||before.edition?.hash!==p.edition?.hash||!eligible(before,item)||item.hash!==d.hash||item.statut!==d.statut||
           (validate&&!canValidate(before,item))){
          update(before);
          if(item){p=before;d=item;}
          else blocked=true;
          message='Le livrable a changé. Aucune écriture effectuée. Vérifie la nouvelle version.';
          if(draft)message+=' Ton texte à recopier · '+draft;
        }else{
          sent=true;
          const result=await local('projet-plus/document',{data:{
            slug:p.slug,base:before.edition.hash,fiche:d.chemin,hash:item.hash,
            action:validate?'valider':'commenter',texte:validate?'':(correction?prefix:'')+text
          }});
          accepted=!validate||result.chemins?.includes(d.chemin);
          message=validate?(!accepted?'Aucune validation enregistrée.':
            result.restes?.length?'Validé. Un fichier reste dans l’Outbox.':
            !result.index?.ok?'Validé. Vérifie les index du Bureau.':'Livrable validé dans l’Outbox.'):
            correction?'Demande de correction enregistrée dans le Bureau.':'Commentaire enregistré dans le Bureau.';
          const fresh=await reload(p.slug);
          update(fresh);
          const target=fresh.livrables.find(x=>x.chemin===d.chemin);
          if(!target||(!validate&&fresh.notesUnavailable)||validate&&accepted&&target.statut==='a-valider')throw Error();
          p=fresh;d=target;
          tab=validate?'document':'comments';
        }
        mode='';
        draw(true);
      }catch(e){
        if(sent){
          blocked=true;
          mode='';
          message=(accepted?'Action enregistrée. ':'Résultat incertain. ')+'Ferme la fenêtre et relis le projet avant de continuer.';
          if(!accepted&&draft)message+=' Ton texte à recopier · '+draft;
          draw();
        }else $('review-result').textContent='Vérification impossible. Rien n’a été envoyé. Réessaie.';
      }finally{
        body.inert=false;
        $('close').disabled=false;
        saving=false;
        finish();
        if(!mode)body.querySelector('[aria-pressed=true]')?.focus();
      }
    }
    body.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||saving)return;
      const {docTab,review}=b.dataset;
      if(docTab&&!mode){tab=docTab;message='';draw(true);return;}
      if(!blocked&&!mode&&b.id==='smarty-rapport')return window.ProjetPlusSmarty.open(p,d);
      if(blocked||!review)return;
      if(review==='edit')return edit();
      if(review==='confirm'||review==='submit')return submit();
      prompt(review==='cancel'?'':review);
    };
    draw();
    if(offset)body.querySelector('.doc-page').scrollTop=offset;
  }
  return {open,clear,attach,status,isCorrection};
};
