/* Le serveur détermine les sources et les droits. Seul le rendu local applique les styles Markdown. */
window.ProjetPlusSmarty = (() => {
  'use strict';
  const $ = id => document.getElementById('smarty-'+id);
  const dialog=$('dialog'), question=$('question'), agents=dialog.querySelectorAll('[data-agent]');
  const names={codex:'Codex',claude:'Claude Code'}, brouillons=new Map();
  let slug, documentLie, drafts;
  let agent, info, thread, timer, request=0, posting=false;

  function button(id){
    return `<button id="${id}" type="button" class="btn petit smarty-open" aria-haspopup="dialog" aria-controls="smarty-dialog">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2ZM8 9h8M8 13h5"/></svg>Discuter avec Smarty</button>`;
  }
  async function local(route,data){
    const params=route==='etat'?{document:documentLie}:{agent};
    const path=data?route:route+'?'+new URLSearchParams({slug,...params});
    const res=await fetch('/local/smarty/'+path,{cache:'no-store',signal:AbortSignal.timeout(20000),...(data?{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,slug})
    }:{})});
    const result=await res.json().catch(()=>null);
    if(!data&&(res.status===404||res.status>=500||!result)){
      throw Error('Smarty est temporairement indisponible. Clique sur « Actualiser » pour réessayer.');
    }
    if(!res.ok||!result||result.error)throw Error(result?.error||'Smarty est indisponible.');
    return result;
  }

  const disponible=id=>info?.agents?.[id]?.disponible===true;
  function diagnostic(){
    const causes=new Map();
    for(const [id,nom] of Object.entries(names)){
      const etat=info.agents?.[id];
      if(!etat||etat.nonPrisEnCharge)continue;
      const motif=typeof etat.motif==='string'?etat.motif.trim():'';
      if(!motif)continue;
      if(!causes.has(motif))causes.set(motif,[]);
      causes.get(motif).push(nom);
    }
    const lignes=[text('strong','Aucun agent disponible.')];
    for(const [motif,noms] of causes){
      lignes.push(text('p',noms.join(' et ')+' · '+motif));
    }
    if(!causes.size)lignes.push(text('p','Vérifie l’installation et la connexion de ton agent.'));
    $('motif').replaceChildren(...lignes);
    $('scroll').scrollTop=0;
  }
  const discussion=$('mode-discussion'), propositions=$('mode-propositions');
  let proposer=false;
  function choisirMode(actions){
    if(actions&&dialog.querySelector('.smarty-mode').hidden)return;
    proposer=actions;
    discussion.setAttribute('aria-pressed',String(!actions));
    propositions.setAttribute('aria-pressed',String(actions));
    $('indication').textContent=actions?'Prépare des modifications à valider une par une.':'Pose une question ou demande une analyse.';
    question.placeholder=actions?'Quels changements veux-tu préparer ?':
      documentLie?'Pose une question sur le projet ou le document…':'Pose une question sur le projet…';
    const debut=$('start');
    debut.querySelector('h3').textContent=actions?'Que veux-tu améliorer ?':'Que veux-tu vérifier ?';
    debut.querySelector('p').textContent=actions?'Choisis un exemple ou décris les changements souhaités.':'Choisis une question ou écris la tienne.';
    debut.querySelector('button').textContent=actions?'Propose un ordre de priorité pour les tâches restantes.':'Quelles sont les prochaines actions pour ce projet ?';
    $('document-question').textContent=actions?
      (documentLie?'Propose des tâches pour vérifier ce document.':'Propose des tâches pour réduire les risques du projet.'):
      (documentLie?'Que faut-il vérifier dans ce document avant de le valider ?':'Quels risques ou blocages faut-il examiner ?');
  }
  discussion.onclick=()=>choisirMode(false);
  propositions.onclick=()=>choisirMode(true);
  function controls(){
    const running=!!thread?.enCours, available=disponible(agent);
    for(const b of agents){
      const id=b.dataset.agent;
      b.disabled=posting||!disponible(id);
      b.setAttribute('aria-pressed',String(available&&id===agent));
      b.title=info&&!disponible(id)?names[id]+' indisponible. '+(info.agents?.[id]?.motif||'Vérifie son installation et sa connexion.'):'';
    }
    $('envoyer').hidden=!thread||running;
    $('envoyer').disabled=!thread||running||posting||!available||!question.value.trim();
    discussion.disabled=propositions.disabled=!thread||running||posting||!available;
    $('arreter').hidden=!running;
    $('arreter').disabled=posting;
    question.disabled=!thread||posting||!available;
    $('effacer').hidden=!thread||running||!(thread.messages.length||thread.erreur);
    $('effacer').disabled=posting;
    $('start').hidden=!thread||!!thread.messages.length||running||!!thread.erreur;
    for(const b of $('start').querySelectorAll('button'))b.disabled=question.disabled;
  }
  function text(tag,value){
    const el=document.createElement(tag);
    el.textContent=value;
    return el;
  }
  function duree(ms){
    const sec=Math.floor(Math.max(0,ms)/1000);
    return sec<60?sec+' s':Math.floor(sec/60)+' min '+String(sec%60).padStart(2,'0')+' s';
  }
  function attente(label='',ms){
    $('attente').hidden=!label;
    if($('etape').textContent!==label)$('etape').textContent=label;
    $('temps').textContent=Number.isFinite(ms)?duree(ms):'';
  }
  function copier(texte){
    const b=text('button','');
    b.type='button';
    b.className='smarty-copy';
    b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/></svg><span>Copier</span>';
    b.title='Copier la réponse originale';
    let reset;
    b.onclick=async()=>{
      clearTimeout(reset);
      let ok=false;
      try{await navigator.clipboard.writeText(texte);ok=true;}
      catch{
        const tmp=text('textarea',texte);
        tmp.className='sr';dialog.append(tmp);
        try{tmp.select();ok=document.execCommand('copy');}catch{}
        finally{tmp.remove();b.focus({preventScroll:true});}
      }
      b.querySelector('span').textContent=ok?'Copié':'Échec';
      $('copie').textContent=ok?'Réponse copiée.':'Copie refusée par le navigateur. Sélectionne le texte pour le copier.';
      reset=setTimeout(()=>{b.querySelector('span').textContent='Copier';$('copie').textContent='';},2200);
    };
    return b;
  }
  function message(m){
    const item=document.createElement('article');
    item.dataset.role=m.role;
    if(m.role==='user'){
      item.append(text('strong',m.interrompu?'Toi · sans réponse':'Toi'),text('p',m.texte));
      return item;
    }
    const meta=document.createElement('header');
    meta.append(text('strong',names[agent]));
    if(m.modele){
      const model=text('span',m.modele+(m.demande?' · demandé':''));
      model.title=m.demande?'Modèle demandé à la CLI, sans confirmation dans sa réponse':'Modèle signalé par la CLI';
      meta.append(model);
    }
    if(Number.isFinite(m.dureeMs)){
      const elapsed=text('span',duree(m.dureeMs));
      elapsed.title='Temps total, contrôle du quota compris';
      meta.append(elapsed);
    }
    meta.append(copier(m.texte));
    const body=document.createElement('div');
    body.className='smarty-md';
    body.append(window.smartyMarkdown(m.texte));
    item.append(meta,body);
    if(m.propositions?.length)item.append(SuiviSmarty.cartes(slug,m.propositions));
    return item;
  }
  function cartes(){
    if(!thread||!SuiviSmarty.actif(slug))return;
    const box=$('scroll'),y=box.scrollTop;
    $('fil').replaceChildren(...thread.messages.map(message));
    box.scrollTop=y;
  }
  function draw(next){
    const scroll=$('scroll');
    const follow=!thread||scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<60;
    if(!thread||JSON.stringify(thread.messages)!==JSON.stringify(next.messages)){
      $('fil').replaceChildren(...next.messages.map(message));
    }
    thread=next;
    $('erreur').textContent=next.erreur||'';
    const stage=next.phase==='reponse'?'prépare la réponse…':'vérifie le quota…';
    attente(next.enCours?names[agent]+' · '+stage:'',next.ecouleMs);
    controls();
    if(follow){
      const last=$('fil').lastElementChild;
      if(last?.dataset.role==='assistant'&&last.offsetHeight>scroll.clientHeight-32){
        scroll.scrollTop+=last.getBoundingClientRect().top-scroll.getBoundingClientRect().top-14;
      }else scroll.scrollTop=scroll.scrollHeight;
    }
    if(next.enCours)timer=setTimeout(()=>run('fil'),1000);
  }
  async function run(action){
    if(posting||!dialog.open||!SuiviSmarty.actif(slug))return;
    const key=++request;
    const perime=()=>key!==request||!dialog.open||!SuiviSmarty.actif(slug);
    clearTimeout(timer);
    const refresh=action==='etat';
    posting=!refresh&&action!=='fil';
    $('refresh').hidden=true;
    if(refresh){
      info=thread=null;
      $('erreur').textContent=$('motif').textContent='';
      $('fil').replaceChildren();
      attente('Vérification des agents disponibles…');
      $('sources').open=false;
      $('sources').hidden=true;
      $('sources').querySelector('ul').replaceChildren();
      $('envoi').textContent='';
      question.value='';
    }
    controls();
    try{
      if(refresh){
        const result=await local('etat');
        if(perime())return;
        info=result;
        // Sélectionner le fil avant de restaurer le brouillon propre à son destinataire.
        const choix=disponible(agent)?agent:Object.keys(names).find(disponible);
        if(!choix){
          attente();
          controls();
          diagnostic();
          $('refresh').hidden=false;
          await SuiviSmarty.rafraichir(slug);
          return;
        }
        if(agent!==choix)choisirMode(false);
        agent=choix;
        question.value=drafts[agent];
        attente('Ouverture du fil de '+names[agent]+'…');
        $('sources').hidden=false;
        $('envoi').textContent='Données envoyées à '+(agent==='codex'?'OpenAI':'Anthropic')+' avec ton message';
        $('sources').querySelector('ul').replaceChildren(...info.sources.map(s=>text('li',s)));
      }
      const payload=posting?{agent,revision:thread.revision}:undefined;
      const envoi=action==='envoyer'||action==='proposer';
      if(envoi)Object.assign(payload,{question:question.value.trim(),document:documentLie});
      const cible=agent, brouillon=drafts, saisie=question.value;
      const appel=local(posting?action:'fil',payload);
      if(action==='proposer')SuiviSmarty.suivre(slug,agent);
      const next=await appel;
      // Une fermeture ne doit ni vider le brouillon d’un autre projet ni rejouer l’envoi.
      if((envoi||action==='effacer')&&brouillon[cible]===saisie)brouillon[cible]='';
      if(perime())return;
      if(refresh||(!next.enCours&&(thread?.enCours||action==='proposer'))){
        await SuiviSmarty.rafraichir(slug);
        if(perime())return;
      }
      posting=false;
      if(envoi||action==='effacer')question.value='';
      if(action==='effacer')choisirMode(false);
      draw(next);
      if(payload&&!question.disabled)question.focus();
    }catch(error){
      if(perime())return;
      $('erreur').textContent=(error instanceof TypeError||error.name==='TimeoutError'?'Connexion à Smarty impossible.':error.message)
        +(posting?' Actualise le fil avant de réessayer.':'');
      thread=null;
      attente();
      $('refresh').hidden=false;
      posting=false;
      controls();
    }
  }
  for(const b of agents)b.onclick=()=>{
    if(posting||!disponible(b.dataset.agent)||agent===b.dataset.agent)return;
    agent=b.dataset.agent;
    choisirMode(false);
    run('etat');
  };
  question.oninput=()=>{drafts[agent]=question.value;controls();};
  for(const b of $('start').querySelectorAll('button'))b.onclick=()=>{
    drafts[agent]=question.value=b.textContent;
    controls();
    question.focus();
  };
  $('form').onsubmit=e=>{
    e.preventDefault();
    if(thread&&!thread.enCours&&!$('envoyer').disabled)run(proposer?'proposer':'envoyer');
  };
  $('arreter').onclick=()=>run('arreter');
  $('refresh').onclick=()=>run('etat');
  const aide=$('info'), bulle=$('infobulle'), confirmation=$('confirm');
  let epinglee=false;
  function expliquer(visible){
    if(!visible)epinglee=false;
    bulle.hidden=!visible;
    aide.setAttribute('aria-expanded',String(visible));
  }
  aide.onpointerenter=e=>{if(e.pointerType==='mouse')expliquer(true);};
  aide.parentElement.onpointerleave=()=>{if(!epinglee&&!aide.matches(':focus-visible'))expliquer(false);};
  aide.onfocus=()=>{if(aide.matches(':focus-visible'))expliquer(true);};
  aide.onclick=()=>{epinglee=!epinglee;expliquer(epinglee);};
  aide.onblur=()=>expliquer(false);
  dialog.addEventListener('pointerdown',e=>{if(!aide.parentElement.contains(e.target))expliquer(false);});
  dialog.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!bulle.hidden){e.preventDefault();expliquer(false);}
  });
  $('effacer').onclick=()=>{
    $('confirm-agent').textContent=names[agent];
    confirmation.showModal();
  };
  $('annuler').onclick=()=>confirmation.close();
  $('confirmer').onclick=()=>{
    if(!confirmation.open)return;
    confirmation.close();
    run('effacer');
  };
  $('taille').onclick=()=>{
    const zone=$('scroll');
    const premiere=[...$('fil').children].find(el=>el.getBoundingClientRect().bottom>zone.getBoundingClientRect().top);
    const offset=()=>premiere?.getBoundingClientRect().top-zone.getBoundingClientRect().top;
    const avant=offset();
    const grand=dialog.classList.toggle('smarty-grand'),b=$('taille');
    const nom=grand?'Réduire':'Agrandir';
    b.querySelector('span').textContent=nom;
    b.title=nom+' la discussion';
    b.setAttribute('aria-label',b.title);
    b.querySelector('path').setAttribute('d',grand?'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5':'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5');
    if(premiere)zone.scrollTop+=offset()-avant;
  };
  $('fermer').onclick=()=>dialog.close();
  dialog.onclose=()=>{
    if(dialog.open)return;
    if(confirmation.open)confirmation.close();
    expliquer(false);
    clearTimeout(timer);
    request++;
    posting=false;
  };
  function open(p,d){
    if(!SuiviSmarty.actif(p?.slug)||dialog.open)return;
    slug=p.slug;
    documentLie=d?.chemin||'';
    if(!brouillons.has(slug))brouillons.set(slug,{codex:'',claude:''});
    drafts=brouillons.get(slug);
    $('context').textContent=[p.titre,d?.nom].filter(Boolean).join(' · ');
    dialog.querySelector('.smarty-mode').hidden=!!p.archive;
    dialog.querySelector('.sp-note').hidden=!!p.archive;
    choisirMode(false);
    $('lecture').hidden=!p.archive&&!p.verrouille;
    posting=false;
    dialog.showModal();
    run('etat');
  }
  return {button,open,cartes};
})();
