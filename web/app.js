/* Projets+ · Synoctia. Adaptation de Projets 1.0.0
   (Thomas Richard, MIT). Voir LICENSE. Aucun stockage navigateur des fiches. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = text => String(text ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
  const words = {actif:'Actif', 'en-pause':'En pause', bloque:'Bloqué', clos:'Clos',
    abandonne:'Abandonné', 'a-valider':'À valider', livre:'Livré', 'a-venir':'À venir', 'en-cours':'En cours'};
  const label = key => Object.hasOwn(words,key) ? words[key] : key || 'Non renseigné';
  const icons = {
    board:'M3 4h4v11H3zM10 4h4v16h-4zM17 4h4v7h-4z',
    pen:'M4 20l5-1 12-12-5-5L4 14zM14 4l5 5',
    plus:'M12 5v14M5 12h14', up:'M5 12l7-7 7 7m-7-7v14',
    lower:'M5 12l7 7 7-7m-7 7V5',
    arrow:'M4 12h16m-6-6 6 6-6 6',
    date:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 3v4m8-4v4',
    timeline:'M2 12h5m10 0h5M7 12l5-5 5 5-5 5zM2 9v6m20-6v6',
    tasks:'M3 6l2 2 3-4m3 2h10M3 13l2 2 3-4m3 2h10M3 20h5m3 0h10',
    doc:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4',
    history:'M3 4v6h6M3 10a9 9 0 1 1 1.8 7M12 7v5l3 2',
    decision:'M12 21V10M6 4v4l6 5 6-5V4m-3 3 3-3 3 3M3 4h6',
    down:'M6 9l6 6 6-6', right:'M9 6l6 6-6 6',
    ok:'M5 12l5 5L20 7', info:'M12 16v-5m0-4v.2M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
    link:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2'
  };
  const icon = key => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[key]}"/></svg>`;
  const empty = text => `<p class="empty">${esc(text)}</p>`;
  const notices = list => (list || []).map(s => `<p class="notice">${icon('info')}<span>${esc(s)}</span></p>`).join('');
  const heading = (key,title,aside='') => `<div class="section-title"><h3>${icon(key)}${title}</h3>${aside}</div>`;
  const pad = x => String(x).padStart(2,'0');
  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  };
  const time = s => {
    if (!/^\d{4}-\d\d-\d\d$/.test(s)) return NaN;
    const d = new Date(s+'T00:00:00Z');
    return Number.isFinite(+d) && d.toISOString().slice(0,10) === s ? +d : NaN;
  };
  const date = (d, year=true) => !Number.isFinite(time(d)) ? 'Sans date' :
    new Date(time(d)).toLocaleDateString('fr-FR',{day:'numeric', month:'short', year:year?'numeric':undefined, timeZone:'UTC'});
  const percent = n => Number.isFinite(n) ? n+' %' : 'Non renseigné';
  const rank = s => ['actif','bloque','en-pause','clos','abandonne'].indexOf(s);
  function state(s) {
    return `<span class="state" data-status="${esc(s)}"><i></i>${esc(label(s))}</span>`;
  }

  let projects = [], documents = [], current, controller, loading, observer;
  const crm=window.ProjetPlusClients;
  window.addEventListener('focus',()=>{if(current)crm.show(current);});
  const slugInUrl = () => new URLSearchParams(location.search).get('slug');
  const href = slug => '?slug='+encodeURIComponent(slug);
  async function get(suffix, signal) {
    const r = await fetch('/local/projet-plus'+suffix, {cache:'no-store',signal});
    const result = await r.json().catch(() => null);
    if (!r.ok || !result || result.error) throw new Error(result?.error || `Lecture impossible (HTTP ${r.status}).`);
    if(suffix.startsWith('/lire?')){
      await revue.attach(result,signal);
      if(!signal?.aborted)await SuiviSmarty.charger(result.smarty?result.slug:null,signal);
    }
    return result;
  }
  let domaines=[],fin=[];
  const archive=p=>!!p&&(p.archive??fin.includes(p.statut));
  function nomDomaine(id){
    if(id==='numerique')return 'Numérique';
    if(id==='operations')return 'Opérations';
    return id?id[0].toUpperCase()+id.slice(1).replaceAll('-',' '):'';
  }
  const query=$('query'), statusFilter=$('filter-status'), domainFilter=$('filter-domain');
  const normaliser=texte=>texte.toLocaleLowerCase('fr').normalize('NFD')
    .replace(/\p{M}/gu,'').replace(/œ/g,'oe').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  function optionsFiltre(select,titre,champ,nom){
    const avant=select.value;
    const valeurs=[...new Set(projects.map(p=>p[champ]).filter(Boolean))];
    valeurs.sort((a,b)=>nom(a).localeCompare(nom(b),'fr'));
    select.replaceChildren(new Option(titre,''),...valeurs.map(id=>new Option(nom(id),id)));
    if(valeurs.includes(avant))select.value=avant;
  }
  function filtres(){
    $('project-search').hidden=!projects.length;
    optionsFiltre(statusFilter,'Tous les statuts','statut',label);
    optionsFiltre(domainFilter,'Tous les domaines','domaine',nomDomaine);
  }
  function effacerRecherche(){
    query.value=statusFilter.value=domainFilter.value='';
  }
  const summary=window.ProjetPlusSynthese({esc,icon,state,href,nomDomaine,time,today,date,percent,relativeDate});
  let portfolio=false;
  function layout(home){
    portfolio=home;
    $('main').classList.toggle('portfolio',home);
    $('view').hidden=home;
    $('all-projects').hidden=home;
    query.placeholder=home?'Rechercher un projet…':'Rechercher…';
    if(home)$('reload').before($('project-search'));
    else $('picker').before($('project-search'));
  }
  function navigation(){
    const mots=normaliser(query.value).split(' ').filter(Boolean);
    const nb=Number(!!statusFilter.value)+Number(!!domainFilter.value);
    const filtre=!!(nb||query.value);
    const visibles=projects.filter(p=>{
      if(statusFilter.value&&statusFilter.value!==p.statut)return false;
      if(domainFilter.value&&domainFilter.value!==p.domaine)return false;
      if(!mots.length)return true;
      const texte=normaliser([p.titre,p.resume,p.prochaine,p.action,nomDomaine(p.domaine),label(p.statut)].join(' '));
      return mots.every(m=>texte.includes(m));
    });
    const actifs=visibles.filter(p=>!archive(p)),archives=visibles.filter(archive);
    const ouvert=filtre||!actifs.length||archivesOuvertes;
    $('filters-toggle').querySelector('span').textContent=nb?'Filtres · '+nb:'Filtres';
    $('search-summary').hidden=!filtre;
    $('results').textContent=!visibles.length?'Aucun résultat':visibles.length+(visibles.length===1?' résultat':' résultats');
    $('count').textContent=actifs.length;
    $('new-project').hidden=!domaines.length;
    $('picker').disabled=!visibles.length;
    const groupe=(titre,liste)=>liste.length?`<optgroup label="${titre}">${liste.map(p=>
      `<option value="${esc(p.slug)}">${esc(p.titre)} · ${esc(label(p.statut))}</option>`).join('')}</optgroup>`:'';
    $('picker').innerHTML='<option value="" disabled>'+(visibles.length?'Choisir un projet':'Aucun résultat')+'</option>'+
      groupe('En cours',actifs)+groupe('Archives',archives);
    const liens=liste=>liste.map(p=>`<a class="choice" data-slug="${esc(p.slug)}" href="${esc(href(p.slug))}">
      <strong>${esc(p.titre)}</strong><span>${state(p.statut)}${icon('right')}</span></a>`).join('');
    const message=filtre?'Aucun projet en cours ne correspond à ta recherche.':
      !projects.length&&domaines.length?'Crée ton premier projet avec « Nouveau ».':'Aucun projet en cours.';
    $('list').innerHTML=(portfolio?summary(actifs,message):liens(actifs))+(archives.length?
      `<details id="archives" ${ouvert?'open':''}><summary>Archives · ${archives.length}</summary>${liens(archives)}</details>`:'');
  }
  let archivesOuvertes=false;
  function marquer(slug,defiler=true){
    $('picker').value=slug;
    if($('picker').selectedIndex<0)$('picker').value='';
    for(const a of $('list').querySelectorAll('[data-slug]')){
      if(a.dataset.slug===slug){
        a.setAttribute('aria-current','page');
        const section=a.closest('details');
        if(section)section.open=true;
        if(!defiler)continue;
        const panneau=$('projects'), zone=panneau.getBoundingClientRect(), ligne=a.getBoundingClientRect();
        if(ligne.bottom>zone.bottom)panneau.scrollTop+=ligne.bottom-zone.bottom+8;
        else if(ligne.top<zone.top)panneau.scrollTop-=zone.top-ligne.top+8;
      }else a.removeAttribute('aria-current');
    }
  }
  function rechercher(){
    navigation();
    if(!portfolio)marquer(current?.slug||slugInUrl(),false);
    $('projects').scrollTop=0;
  }
  query.oninput=statusFilter.onchange=domainFilter.onchange=rechercher;
  $('filters-toggle').onclick=()=>{
    const zone=$('filters');
    zone.hidden=!zone.hidden;
    $('filters-toggle').setAttribute('aria-expanded',String(!zone.hidden));
  };
  $('clear-search').onclick=()=>{effacerRecherche();rechercher();query.focus();};
  $('list').addEventListener('toggle',e=>{
    if(e.target===$('archives')&&$('search-summary').hidden)archivesOuvertes=e.target.open;
  },true);
  query.onkeydown=e=>{
    if(e.key==='Enter'){
      e.preventDefault();
      const premier=$('list').querySelector('[data-slug]');
      if(premier)choose(premier.dataset.slug);
    }
  };
  function errorMessage(err) {
    return `<div class="panel fault" role="alert"><h2>Lecture indisponible</h2>${empty(err.message)}
      <button type="button" class="btn" data-retry>Réessayer</button></div>`;
  }
  async function load(focus=false) {
    if (busy) return;
    feedback('');
    $('new-project').disabled=true;
    $('projects').inert=true;
    $('view').inert = true;
    $('mode').disabled=true;
    $('undo').hidden = true;
    controller?.abort();
    feedRequest?.abort();
    observer?.disconnect();
    loading?.abort();
    loading = new AbortController();
    const {signal} = loading;
    $('view').setAttribute('aria-busy','true');
    try {
      const result = await get('',signal);
      if (signal.aborted) return;
      if (!Array.isArray(result.projets)) throw new Error('Liste de projets indisponible.');
      const version = $('plugin-version');
      version.textContent = result.version ? 'v'+result.version : '';
      version.hidden = !result.version;
      $('issues').innerHTML = notices(result.avertissements);
      $('issues').hidden = !$('issues').childElementCount;
      domaines=result.domaines||[];
      fin=result.fin||['clos','abandonne'];
      projects = result.projets.sort((a,b) => rank(a.statut)-rank(b.statut) || String(b.maj||'').localeCompare(a.maj||'') || a.titre.localeCompare(b.titre,'fr'));
      const slug=slugInUrl();
      layout(!slug);
      filtres();
      navigation();
      $('projects').inert=false;
      if(slug)return await select(slug,focus);
      current=null;
      documents=[];
      $('view').inert=false;
      $('view').replaceChildren();
      $('view').setAttribute('aria-busy','false');
      $('mode').hidden=true;
      document.title='Tous les projets · Projets+';
      $('announcement').textContent='Tous les projets';
      if(focus){
        $('pp-title').focus({preventScroll:true});
        window.scrollTo({top:0,behavior:'instant'});
      }
    } catch (e) {
      if (!signal.aborted) {
        current = null;
        layout(false);
        $('list').replaceChildren();
        $('view').inert = false;
        $('view').innerHTML = errorMessage(e);
        $('view').setAttribute('aria-busy','false');
      }
    }
    finally{
      if(!signal.aborted){
        $('projects').inert=false;
        $('new-project').disabled=false;
      }
    }
  }
  async function select(slug, focus=false) {
    if (busy) return;
    feedback('');
    $('new-project').disabled=true;
    $('mode').disabled=true;
    $('mode').hidden=false;
    $('mode').classList.remove('editing');
    $('mode').setAttribute('aria-checked','false');
    $('mode').title='';
    $('mode').textContent = 'Lecture';
    $('undo').hidden = true;
    $('view').inert = false;
    CartesSmarty.fermer();
    if ($('smarty-dialog').open) $('smarty-dialog').close();
    if ($('editor').open) $('editor').close();
    if ($('conflict').open) $('conflict').close();
    controller?.abort();
    controller = new AbortController();
    const {signal} = controller;
    observer?.disconnect();
    current = null;
    documents = [];
    if ($('reader').open) $('reader').close();
    if(portfolio){
      layout(false);
      navigation();
    }
    marquer(slug);
    $('view').setAttribute('aria-busy','true');
    $('view').innerHTML = empty('Lecture du projet…');
    try {
      if (!projects.some(p=>p.slug===slug)) throw new Error('Projet introuvable. Choisis un projet dans la liste.');
      const p = await get('/lire'+href(slug),signal);
      if (signal.aborted) return;
      current = p;
      active = firstStep(p);
      previousStep = active>=0 ? active : fallbackStep(p);
      tab = readTab();
      showDates = false;
      last=annulations.get(p.slug);
      if(last?.hash!==p.edition?.hash)oublier(p.slug);
      render(p);
      document.title = p.titre+' · Projets+';
      $('announcement').textContent = p.titre+' · '+label(p.statut);
      if (focus) {
        $('project-title').focus({preventScroll:true});
        window.scrollTo({top:0,behavior:'instant'});
      }
      $('view').setAttribute('aria-busy','false');
    } catch (e) {
      if (signal.aborted) return;
      $('view').innerHTML = errorMessage(e);
      $('view').setAttribute('aria-busy','false');
    }finally{if(!signal.aborted)$('new-project').disabled=false;}
  }

  // Dates civiles et jalons non datés distincts, sur le modèle de la frise de Projets v1.
  function timeline(milestones) {
    const dated = new Map(), loose = [];
    for (const m of milestones) {
      if (!Number.isFinite(time(m.date))) loose.push(m);
      else {
        if (!dated.has(m.date)) dated.set(m.date,[]);
        dated.get(m.date).push(m);
      }
    }
    const dates = [...dated.keys()].sort();
    const first = time(dates[0]), span = time(dates.at(-1))-first;
    const pos = d => span ? 100*(time(d)-first)/span : 50;
    const now = today();
    const mark = m => `<button type="button" data-jump="${m.ligne}" aria-pressed="${milestones[active]===m}" class="milestone ${m.fait?'done':m.pct?'partial':''}">
      <span class="milestone-title">${esc(m.nom)}</span><span class="milestone-state">${m.fait?'Terminé':plan(current)?.cible?.g===m?'En cours':m.pct?percent(m.pct):'À venir'}</span></button>`;
    const nodes = dates.map(d => {
      const group = dated.get(d);
      const mode = group.every(m=>m.fait)?'done':group.some(m=>m.fait||m.pct)?'partial':'';
      return `<div class="stop ${mode}" style="--pos:${pos(d)}%">
        <span class="pin">${mode==='done'?icon('ok'):''}</span>
        <div class="stop-label"><time datetime="${d}">${date(d)}</time>${group.map(mark).join('')}</div>
      </div>`;
    }).join('');
    const marker = span && now >= dates[0] && now <= dates.at(-1)
      ? `<span class="now" style="--pos:${pos(now)}%">Aujourd’hui</span>` : '';
    const track = nodes ? `<div class="time-track ${span?'':'single'}" id="track"><div class="axis">${marker}${nodes}</div></div>` : '';
    return `<section class="panel roadmap">${heading('timeline','Jalons',`<span class="counter">${milestones.filter(m=>m.fait).length} / ${milestones.length} terminés</span>`)}
      ${track}${loose.length ? `<div class="loose"><h4>Sans date</h4>${loose.map(mark).join('')}</div>` : ''}
      ${!milestones.length?empty('Aucun jalon renseigné.'):''}</section>`;
  }
  // Répartir les libellés sur plusieurs rangées si les dates sont proches.
  function alignTimeline() {
    const track = $('track');
    if (!track) return;
    let last = -1;
    function resize() {
      const width = track.clientWidth;
      if (width === last || !width || !track.isConnected) return;
      last = width;
      const stops = [...track.querySelectorAll('.stop')];
      const axis = track.querySelector('.axis');
      const rows = [];
      for (const stop of stops) {
        const box = stop.querySelector('.stop-label');
        const center = axis.offsetLeft + stop.offsetLeft;
        const x = Math.max(0,Math.min(width-box.offsetWidth,center-box.offsetWidth/2));
        let row = rows.find(r => r.right+10 < x);
        if (!row) rows.push(row={height:0,right:0,items:[]});
        row.right = x+box.offsetWidth;
        row.height = Math.max(row.height,box.offsetHeight);
        row.items.push([stop,x-center]);
      }
      let y=20;
      for (const row of rows) {
        for (const [stop,x] of row.items) {
          stop.style.setProperty('--shift',x+'px');
          stop.style.setProperty('--drop',y+'px');
        }
        y+=row.height+12;
      }
      track.style.height = (y+19)+'px';
    }
    observer = new ResizeObserver(resize);
    observer.observe(track);
    resize();
    document.fonts.ready.then(()=>{last=-1;resize();});
  }

  const allTasks=p=>[...p.taches,...p.jalons.flatMap(j=>j.taches)];
  const decisionTask=t=>/^(?:obtenir (?:la |une )?décision|décider|arbitrer|trancher)\b/i.test(t.texte);
  function closureReview(p){
    const checks=[];
    const add=(name,items)=>{if(items.length)checks.push(name+' ('+items.length+') · '+items.join(' • '));};
    const todo=allTasks(p).filter(t=>!t.fait);
    add('Jalons ouverts',p.jalons.filter(j=>!j.fait).map(j=>j.nom));
    add('Tâches ouvertes',todo.filter(t=>!decisionTask(t)).map(t=>t.texte));
    add('Décisions attendues',todo.filter(decisionTask).map(t=>t.texte));
    add('Hors calcul',p.horsCalcul.filter(t=>!t.fait).map(t=>t.texte));
    add('Livrables à vérifier',p.livrables.filter(d=>d.etat!=='livre'||d.genre==='absent'||d.notes?.some(c=>!c.envoye)).map(d=>d.nom));
    if(p.notesUnavailable)checks.push('Commentaires indisponibles. Vérifie les livrables dans l’Outbox.');
    if(p.statut==='bloque')checks.push('Blocage · '+(p.suivi?.motif||'Motif non renseigné'));
    return checks;
  }
  function statusPanel(p,can){
    const s=p.statut, info=p.suivi||{};
    const cause=new Map([['bloque','Projet bloqué'],['en-pause','Projet en pause']]).get(s);
    if(archive(p)){
      const motif=info.motif?'<p>'+esc(info.motif)+'</p>':'';
      return '<div class="project-note" data-state="abandonne"><div><strong>Projet archivé</strong>'+motif+'</div>'+
        (restaurable(p)?action('resume-project','Restaurer le projet'):
          compatible(p)&&p.verrouille?action('unlock-archive','Retirer le verrou'):'')+'</div>';
    }
    let html='';
    if(cause){
      const reprise=info.reprise?' · Reprise prévue le '+date(info.reprise):'';
      html+='<div class="project-note" data-state="'+esc(s)+'"><div><strong>'+esc(cause)+reprise+'</strong><p>'+
        esc(info.invalide?'Section de suivi à vérifier dans la fiche.':info.motif||'Motif non renseigné')+'</p></div>'+
        (can?action('status','Modifier le motif')+action('resume-project',s==='bloque'?'Lever le blocage':'Reprendre le projet'):'')+'</div>';
    }
    const all=allTasks(p),remaining=all.filter(t=>!t.fait).length;
    if(!['clos','abandonne'].includes(s)&&(p.jalons.length?p.jalons.every(j=>j.fait):all.length&&!remaining)){
      const message=p.jalons.length?'Tous les jalons sont terminés.':'Toutes les tâches sont terminées.';
      const left=p.taches.filter(t=>!t.fait).length===remaining?
        (remaining===1?'1 tâche transversale reste ouverte.':remaining+' tâches transversales restent ouvertes.'):
        'Vérifie les tâches ouvertes dans les jalons clos.';
      const review=closureReview(p);
      html+='<div class="project-note"><div><strong>'+message+'</strong> '+
        (remaining?left:review.length?'Des points restent à vérifier avant la clôture.':'La clôture du projet peut être confirmée.')+'</div>'+
        (remaining?action('remaining',remaining===1?'Voir la tâche restante':'Voir les tâches restantes'):
          can?action('close-project','Examiner la clôture'):'')+'</div>';
    }
    return html;
  }
  function editorStatus(){
    const select=$('fields').querySelector('[name=statut]');
    const motif=$('fields').querySelector('[name=motif]');
    const reprise=$('fields').querySelector('[name=reprise]');
    const review=$('closure-review');
    const drafts=new Map();
    let previous;
    function update(){
      if(previous)drafts.set(previous,motif.value);
      const s=select.value;
      motif.value=drafts.get(s)??(current.statut===s?current.suivi?.motif||'':'');
      previous=s;
      const required=ProjetPlusEdition.avecMotif.includes(s);
      motif.closest('label').hidden=motif.disabled=!required;
      motif.required=required;
      reprise.closest('label').hidden=reprise.disabled=s!=='en-pause';
      review.hidden=!fin.includes(s)&&!archive(current);
      review.innerHTML='';
      if(s==='clos'){
        const checks=closureReview(current);
        review.innerHTML='<strong>Avant de clore le projet</strong>'+
          (checks.length?'<ul>'+checks.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>'+
            '<label class="inline-choice"><input type="checkbox" required> Je confirme la clôture malgré ces points.</label>':
          '<p>Aucun point en attente détecté.</p>')+
          '<p>Le projet rejoindra les archives. Ses tâches et ses livrables garderont leur état.</p>';
      }else if(s==='abandonne'){
        review.textContent='Le projet restera consultable dans les archives, avec ses tâches ouvertes et le motif de son arrêt.';
      }else if(archive(current)){
        review.textContent='Le projet reviendra dans la liste des projets en cours. Ses tâches garderont leur état.';
      }
      $('apply').textContent=s===current.statut?'Enregistrer':s==='clos'?'Clore et archiver':
        s==='abandonne'?'Abandonner et archiver':archive(current)?'Restaurer le projet':
        s==='actif'&&current.statut==='bloque'?'Lever le blocage':'Enregistrer';
    }
    select.onchange=update;
    update();
  }

  function progress(p) {
    const n=p.avancement;
    const base=p.jalons.length?'Avancement des jalons':'Avancement des tâches';
    return `<button type="button" class="progress" data-progress aria-label="Détail du calcul de l’avancement">
      <span class="ring"><svg viewBox="0 0 92 92" aria-hidden="true"><circle cx="46" cy="46" r="40"/>
      <circle cx="46" cy="46" r="40" pathLength="100" stroke-dasharray="${Number(n)||0} 100"/></svg>
      <strong>${n==null?'—':percent(n)}</strong></span>
      <span class="progress-text"><b>${base} ${icon('info')}</b>${n==null?'Non renseigné':p.faites+' / '+allTasks(p).length+(allTasks(p).length===1?' tâche réalisée':' tâches réalisées')}</span></button>`;
  }
  const tabs={overview:'Vue d’ensemble', tasks:'Jalons et tâches', decisions:'Décisions', docs:'Documents', history:'Historique'};
  const readTab=()=>{
    const key=new URLSearchParams(location.search).get('vue');
    return Object.hasOwn(tabs,key)?key:'overview';
  };
  let tab='overview',active=-1,previousStep=-1,busy=false,last=null,showDates=false,editing=null,feedRequest;
  const annulations=new Map();
  function oublier(slug){annulations.delete(slug);last=null;}
  const compatible=p=>!!p?.edition?.hash&&!!window.ProjetPlusEdition;
  const writable=p=>compatible(p)&&!archive(p)&&p.verrouille===false;
  const unlockable=p=>compatible(p)&&!archive(p)&&p.verrouille===true;
  function statusButton(p){
    const locked=unlockable(p);
    if(!locked&&!writable(p))return state(p.statut);
    const title=locked?'Activer l’édition pour modifier le statut ou archiver le projet':'Modifier le statut du projet';
    return `<button type="button" class="edit-state" data-action="status" aria-haspopup="dialog" title="${title}" aria-label="${esc(label(p.statut))} · ${title}">${state(p.statut)}${icon('down')}</button>`;
  }
  const restaurable=p=>compatible(p)&&archive(p)&&p.verrouille===false;
  const archivageAnnulable=p=>restaurable(p)&&last?.archivage&&last.hash===p.edition.hash;
  const plan=p=>window.ProjetPlusEdition?.choix(null,p);
  function fallbackStep(p){
    const i=p.jalons.findIndex(j=>!j.fait);
    return i>=0?i:p.jalons.length?0:-1;
  }
  function firstStep(p){
    const target=plan(p)?.cible;
    return target?p.jalons.indexOf(target.g):fallbackStep(p);
  }
  function selectStep(index){
    if(index>=0)previousStep=index;
    else if(active>=0)previousStep=active;
    active=index;
  }
  const recent=p=>[...p.decisions].reverse().sort((a,b)=>b.date.localeCompare(a.date));
  const group=p=>p.jalons[active] || {nom:'Tâches transversales',ligne:null,taches:p.taches};
  const action=(id,label,pic='',tip='',disabled=false)=>
    `<button type="button" class="btn petit act" data-action="${id}" ${tip?`title="${esc(tip)}" aria-label="${esc(tip)}"`:''} ${disabled?'disabled':''}>${pic?icon(pic):''}${esc(label)}</button>`;
  // Comparer des dates civiles, sans décalage d’heure autour du changement de saison.
  function relativeDate(iso){
    const days=(time(iso)-time(today()))/86400000;
    if(!Number.isFinite(days))return '';
    if(days<0)return `Retard de ${-days} jour${days===-1?'':'s'}`;
    return days===0?'Aujourd’hui':days===1?'Demain':`Dans ${days} jours`;
  }
  function steps(p){
    const running=archive(p)?null:plan(p)?.cible?.g;
    const cards=p.jalons.map((j,i)=>{
      const ongoing=j===running;
      const state=j.fait?'Terminé':ongoing?'En cours':j.pct===100?'À clore':j.pct?percent(j.pct):'À venir';
      const done=j.taches.filter(t=>t.fait).length;
      const relative=j.fait||archive(p)?'':relativeDate(j.date);
      const classes=['step',j.fait?'complete':'',ongoing?'current':''].filter(Boolean).join(' ');
      return `<button type="button" data-step="${i}" aria-pressed="${active===i}" class="${classes}" ${ongoing?'aria-current="step"':''}>
        <span class="step-dates"><span class="when">${date(j.date,false)}</span>
        ${relative?`<span class="relative ${time(j.date)<time(today())?'warning':''}">${relative}</span>`:''}</span>
        <strong>${esc(j.nom)}</strong>
        <span class="step-progress"><span class="step-state">${j.fait?icon('ok'):''}${state}</span>
        ${j.taches.length?`<span class="step-count" aria-label="${done} tâches terminées sur ${j.taches.length}">${done}/${j.taches.length}</span>`:''}</span>
        <span class="bar" title="${percent(j.pct)}"><i style="width:${Number(j.pct)||0}%"></i></span>
      </button>`;
    }).join('');
    const count=p.jalons.filter(j=>j.fait).length;
    return `<section class="panel stages">
      ${heading('timeline','Jalons',`<span class="counter">${count} / ${p.jalons.length} terminés</span>`)}
      <div class="step-actions">${p.jalons.length?action('dates',showDates?'Par étape':'Chronologie','date'):''}
      ${writable(p)&&tab==='tasks'?action('edit-project','Échéance du projet','date')+action('add-step','Jalon','plus','Ajouter un jalon'):''}</div>
      ${!cards?empty('Aucun jalon renseigné.'):showDates?timeline(p.jalons):`<div class="step-grid">${cards}</div>`}</section>`;
  }
  function nextAction(p){
    const target=plan(p)?.cible;
    const text=target?.t.texte||p.prochaine||'Aucune tâche restante';
    const title=`<strong>${esc(text)}</strong>`;
    return `<div class="next"><h4>Prochaine action</h4>${icon('arrow')}
      ${target?`<button type="button" class="next-task" data-task="${target.t.ligne}" title="Voir la tâche · ${esc(target.g.nom)}" aria-haspopup="dialog">${title}${icon('right')}</button>`:title}</div>`;
  }
  const kanban=window.ProjetPlusKanban?.({esc,icon,move:moveCard});
  const boardVisible=()=>!!kanban&&tab==='tasks'&&new URLSearchParams(location.search).get('mode')==='kanban';
  function taskView(p){
    if(!kanban)return steps(p)+tasks(p);
    const board=boardVisible();
    const mode=board?'kanban':'liste';
    const control=(key,pic,text)=>`<button type="button" data-display="${key}" aria-pressed="${mode===key}">${icon(pic)}${text}</button>`;
    const toolbar=`<div class="kb-toolbar">
      <div class="task-views" role="group" aria-label="Affichage des tâches">
        ${control('liste','tasks','Liste')}${control('kanban','board','Kanban')}
      </div>
      ${board&&writable(p)?action('add-task','Ajouter une tâche','plus'):''}
    </div>`;
    if(!board)return toolbar+steps(p)+tasks(p);
    const extra=p.horsCalcul.length;
    return toolbar+kanban.board(p,writable(p),archive(p)?null:plan(p)?.cible?.t)+
      (extra?`<small>${extra} ${extra===1?'case hors calcul visible':'cases hors calcul visibles'} dans la vue Liste.</small>`:'');
  }
  function displayTasks(mode){
    const url=new URL(location.href);
    if(mode==='kanban')url.searchParams.set('mode','kanban');
    else url.searchParams.delete('mode');
    history.replaceState(null,'',url);
    render(current);
    $('view').querySelector('[data-display][aria-pressed=true]').focus({preventScroll:true});
  }
  function taskGroup(line){
    return current.jalons.find(g=>g.taches.some(t=>t.ligne===line))||
      {ligne:null,nom:'Tâches transversales',taches:current.taches};
  }
  function moveCard(line,to){
    if(!current||busy||!boardVisible()||!writable(current)||$('editor').open)return;
    const g=taskGroup(line),t=g.taches.find(item=>item.ligne===line);
    if(!t||g.fait||kanban.state(t)===to||!['todo','doing','done'].includes(to))return;
    const op={type:'cocher',ligne:line,fait:to==='done',enCours:to==='doing'};
    // Seule la modification de la case appelle la confirmation de la liste.
    if(t.fait!==op.fait)return openEditor({...op,texte:t.texte});
    save(op);
  }
  function taskDetails(line){
    const g=taskGroup(line),t=g.taches.find(item=>item.ligne===line);
    if(!t)return;
    const note=t.detail || (current.edition && window.ProjetPlusEdition?.description(current.edition.content,line));
    const status=t.fait?'Terminée':t.enCours?'En cours':'À faire';
    const info=(key,value)=>`<dt>${key}</dt><dd>${esc(value)}</dd>`;
    show('Détail de la tâche',`<strong class="task-title">${esc(t.texte)}</strong>
      <dl class="task-data">${info('État',status)}${info('Projet',current.titre)}
      ${info(g.ligne==null?'Liste':'Jalon',g.nom)}${g.date?info('Date du jalon',date(g.date)):''}
      ${current.echeance?info('Échéance du projet',date(current.echeance)):''}</dl>
      ${note?`<p class="task-note">${esc(note)}</p>`:empty('Aucun détail supplémentaire dans la fiche.')}`);
  }
  function tasks(p){
    const c=plan(p);
    const g=group(p), can=writable(p), full=tab==='tasks';
    const done=g.taches.filter(t=>t.fait), todo=g.taches.filter(t=>!t.fait);
    const all=p.taches.length+p.jalons.reduce((s,j)=>s+j.taches.length,0);
    const extra=p.horsCalcul.filter(t=>t.parent==null);
    const row=t=>{
      const i=g.taches.indexOf(t);
      const editable=can&&!g.fait;
      const control=editable?`<input type="checkbox" ${t.fait?'checked':''} data-check="${t.ligne}" aria-label="${t.fait?'Rouvrir':'Valider'} la tâche · ${esc(t.texte)}" aria-haspopup="dialog">`:
        `<span class="mark">${t.fait?icon('ok'):''}</span><span class="sr">${t.fait?'Terminée':t.enCours?'En cours':'À faire'}</span>`;
      return `<li class="task ${t.fait?'checked':''}" data-line="${t.ligne}">
        <div class="task-main">${control}<button type="button" class="task-text" data-task="${t.ligne}" aria-haspopup="dialog" title="Voir la tâche">${esc(t.texte)}${t.enCours?'<span class="task-progress">En cours</span>':''}${!archive(p)&&c?.cible?.t===t?'<small class="tag">Prochaine action</small>':''}</button></div>
        ${editable&&full?`<div class="row-actions">
          ${action('up','','up','Monter la tâche',i===0)+action('down','','lower','Descendre la tâche',i===g.taches.length-1)}
          ${action('edit-task','','pen','Modifier ou déplacer la tâche')}</div>`:''}
        ${p.horsCalcul.filter(x=>x.parent===t.ligne).map(x=>`<div class="nested-item">${x.fait?'✓':'○'} ${esc(x.texte)} <small>Hors calcul · ${x.fait?'Terminée':'À faire'}</small></div>`).join('')}</li>`;
    };
    const list=items=>`<ul>${items.map(row).join('')}</ul>`;
    const complete=g.taches.length>0&&todo.length===0;
    const independent=active===-1;
    return `<section class="panel tasks">
      ${heading('tasks','Tâches',`<span class="counter">${p.faites} / ${all} faites</span>`)}
      <div class="group-name"><strong>${esc(g.nom)}</strong>
      <span class="counter">${done.length} / ${g.taches.length}${!independent&&g.date?' · '+date(g.date):''}</span></div>
      ${full&&can&&!independent?`<div class="group-controls">
        ${action('edit-step','Modifier le jalon','pen')}
        ${action('close-step',g.fait?'Rouvrir le jalon':'Clore le jalon',g.fait?'':'ok',todo.length?'Termine les tâches avant la clôture':'',!!todo.length&&!g.fait)}</div>`:''}
      ${g.fait?empty('Jalon clos.'+(can?' Rouvre ce jalon pour modifier ses tâches.':'')):
        complete&&!independent?empty('Toutes les tâches sont terminées. Ce jalon reste ouvert.'):''}
      ${!g.taches.length?empty('Aucune tâche pour le moment.'):full?list(g.taches):
        list(todo)+(done.length?`<details id="completed"><summary>Terminées · ${done.length}</summary>${list(done)}</details>`:'')}
      <div class="group-controls bottom">
      ${full&&can&&!g.fait?action('add-task','Ajouter une tâche','plus'):''}
      ${!full?action('manage',can?'Gérer les tâches':'Toutes les tâches','right'):''}
      ${independent&&p.jalons[previousStep]?`<button class="link" data-action="back-step" title="${esc(p.jalons[previousStep].nom)}">← Retour au jalon</button>`:''}
      ${!independent&&(p.taches.length||can)?`<button class="link" data-step="-1">Transversales · ${p.taches.length}</button>`:''}</div>
      ${extra.length?`<div class="exception"><h4>Hors calcul · ${extra.length}</h4>
        ${extra.map(t=>`<p>${esc(t.texte)}<small>${esc(t.section)} · ligne ${Number(t.ligne)+1}</small></p>`).join('')}
        <small>Cases non comptées par SM4RT.</small></div>`:''}</section>`;
  }

  const revue = window.ProjetPlusRevue({esc,date,preview,label,writable,show,lock,
    reload:slug=>get('/lire'+href(slug)),
    update(p){
      if(current?.slug!==p.slug)return;
      if(p.edition?.hash!==current.edition?.hash){
        oublier(p.slug);
        active=firstStep(p);
        previousStep=active>=0?active:fallbackStep(p);
      }
      current=p;
      render(p);
    },
    finish(){
      lock(false);
      feedback('');
      if(pendingNavigation){pendingNavigation=false;navigate();}
    }
  });
  const docDate=d=>d.maj||d.cree||'';
  // Toute la ligne ouvre la pièce. Les pastilles n’ont aucune action propre.
  const docBadge=(type,text)=>text?`<span class="doc-badge" data-status="${esc(type)}">${esc(text)}</span>`:'';
  function docButton(d,mode='list'){
    const missing=d.genre==='absent'||d.format==='missing';
    const format=d.url?'Lien externe':d.genre==='texte'?'Note':d.format==='unsupported'?'Aperçu indisponible':
      d.format?d.format.toUpperCase():d.apercu!=null?'Texte':'Chemin';
    const waiting=(d.notes||[]).filter(n=>!n.envoye);
    const fixes=waiting.filter(revue.isCorrection).length;
    const comments=waiting.length-fixes;
    const meta=[];
    if(missing)meta.push(docBadge('missing','Pièce absente'));
    if(fixes)meta.push(docBadge('correction',fixes===1?'Correction demandée':fixes+' corrections demandées'));
    // Une correction est un commentaire du Bureau. Elle ne modifie pas le statut de la fiche.
    if(!missing&&(!fixes||d.etat!=='a-valider'))meta.push(docBadge(d.etat,revue.status(d)));
    if(mode==='recent')meta.push(esc(date(docDate(d),false)));
    if(mode==='list'&&!missing)meta.push('<span>'+esc(format)+'</span>');
    if(comments&&mode!=='recent')meta.push(comments+' commentaire'+(comments>1?'s':'')+' en attente');
    const info=meta.filter(Boolean).join('');
    return `<button type="button" class="document" data-doc="${documents.indexOf(d)}" aria-haspopup="dialog">${icon(d.url?'link':'doc')}
    <span>${esc(d.nom)}${info?`<small class="doc-meta">${info}</small>`:''}
    ${mode==='list'&&d.note&&!d.divergence?`<small>${esc(d.note)}</small>`:''}</span>${icon('right')}</button>`;
  }
  function documentsView(p){
    const group=(title,rows)=>rows.length?`<h4>${title}</h4>${rows.map(d=>docButton(d)).join('')}`:'';
    const priority=d=>d.etat==='a-valider'?0:d.etat==='en-cours'?1:2;
    return `<section class="panel docs">${heading('doc','Documents')}
      ${group('Livrables',[...p.livrables].sort((a,b)=>priority(a)-priority(b)))}
      ${group('Sources',p.sources)}${documents.length?'':empty('Aucun document associé.')}</section>`;
  }
  function priorityView(p){
    const header=(key,title,n)=>`<div class="review-heading"><h2>${icon(key)}${title}</h2>${n?`<span>${n}</span>`:''}</div>`;
    const important=documents.filter(d=>d.etat==='a-valider'||d.genre==='absent'||d.format==='missing'||d.notes?.some(c=>!c.envoye));
    const choices=[];
    for(const g of [...p.jalons,{taches:p.taches}])for(const t of g.taches){
      if(!t.fait&&decisionTask(t)){
        choices.push(`<button type="button" class="document" data-task="${t.ligne}" aria-haspopup="dialog">${icon('decision')}
          <span>${esc(t.texte)}<small class="doc-meta">${docBadge('decision','Décision à prendre')}${g.date?'Jalon du '+date(g.date,false):''}</small></span>${icon('right')}</button>`);
      }
    }
    const sp=p.smarty?SuiviSmarty.resume():{n:0};
    const n=important.length+choices.length+sp.n;
    const latest=documents.filter(d=>d.disponible&&Number.isFinite(time(docDate(d))))
      .sort((a,b)=>docDate(b).localeCompare(docDate(a))).slice(0,3);
    return `<aside class="panel review-panel">
      <section>${header('tasks','À examiner',n)}
        ${sp.n?`<button type="button" id="sp-examiner" class="document" aria-haspopup="dialog">${icon('tasks')}<span>${esc(sp.titre)}<small class="doc-meta">${esc(sp.detail)}</small></span>${icon('right')}</button>`:''}
        ${important.map(d=>docButton(d,'action')).join('')}${choices.join('')}
        ${p.notesUnavailable?empty('Commentaires indisponibles. Relis le projet.') : !n?empty('Rien en attente.') : ''}
      </section>
      <section>${header('doc','Documents récents')}
        ${latest.map(d=>docButton(d,'recent')).join('')||empty('Aucun document daté.')}
        <button class="link" data-open="docs">Tous les documents · ${documents.length} ${icon('right')}</button>
      </section>
      <section>${header('decision','Dernières décisions')}
        ${recent(p).slice(0,2).map(d=>`<article><time>${date(d.date)}</time><p>${esc(d.texte)}</p>
          ${d.pourquoi?`<small>${esc(d.pourquoi)}</small>`:''}</article>`).join('')||empty('Aucune décision consignée.')}
        <button class="link" data-open="decisions">Toutes les décisions · ${p.decisions.length} ${icon('right')}</button>
      </section></aside>`;
  }
  function decisions(p) {
    return `<section class="panel decisions">${heading('decision','Décisions')}
      ${recent(p).map(d=>`<article><time>${date(d.date)}</time><p>${esc(d.texte)}</p>
      ${d.pourquoi?`<small>Motif · ${esc(d.pourquoi)}</small>`:''}${d.ecarte?`<small>Écarté · ${esc(d.ecarte)}</small>`:''}</article>`).join('') || empty('Aucune décision consignée.')}</section>`;
  }
  function render(p){
    feedRequest?.abort();
    observer?.disconnect();
    documents=[...p.livrables,...p.sources];
    const can=writable(p);
    const lecture=$('smarty-lecture');
    lecture.querySelector('span').textContent=archive(p)?
      'Projet archivé. Tu peux discuter avec Smarty. Restaure le projet pour traiter les propositions.':
      'Projet en lecture seule. Tu peux préparer des propositions.';
    lecture.querySelector('[data-unlock]').hidden=archive(p);
    $('mode').textContent=can?'Édition activée':'Lecture seule';
    $('mode').classList.toggle('editing',can);
    $('mode').disabled=busy||archive(p)||!compatible(p);
    $('mode').setAttribute('aria-checked',String(can));
    $('mode').title=archive(p)?'Restaure le projet pour le modifier.':!compatible(p)?'Cette fiche est en lecture seule':can?'Verrouiller ce projet dans Projets+':'Activer l’édition de ce projet dans Projets+';
    $('undo').textContent=archive(p)?'↶ Annuler l’archivage':'↶ Annuler';
    $('undo').hidden=!archivageAnnulable(p)&&!(can&&(last?.hash===p.edition.hash||SuiviSmarty.derniere()?.base===p.edition.hash));
    const entry=projects.find(x=>x.slug===p.slug);
    const actionTexte=plan(p)?.cible?.t.texte||p.prochaine;
    if(entry&&(entry.statut!==p.statut||entry.prochaine!==p.prochaine||entry.action!==actionTexte)){
      const nouveauStatut=entry.statut!==p.statut;
      entry.statut=p.statut;
      entry.prochaine=p.prochaine;
      entry.action=actionTexte;
      if(nouveauStatut){
        projects.sort((a,b)=>rank(a.statut)-rank(b.statut)||a.titre.localeCompare(b.titre,'fr'));
        filtres();
      }
      navigation();
      marquer(p.slug);
    }
    const tabsBar=Object.entries(tabs).map(([id,title])=>
      `<button type="button" data-tab="${id}" aria-pressed="${tab===id}">${title}</button>`).join('');
    const content={
      overview:()=>steps(p)+`<div class="columns">${tasks(p)}${priorityView(p)}</div>`,
      tasks:()=>taskView(p),decisions:()=>decisions(p),docs:()=>documentsView(p),
      history:()=>`<section class="panel history">${heading('history','Historique du projet')}<div id="feed">${empty('Lecture du fil…')}</div></section>`
    };
    $('view').innerHTML=`<section class="panel hero">
      <div class="summary">
        <div class="meta">${statusButton(p)}<span>${esc(nomDomaine(p.domaine))}</span>
        <span class="deadline">${icon('date')}${p.echeance?'Échéance · '+date(p.echeance):'Sans échéance'}</span>
        ${p.smarty&&window.ProjetPlusSmarty?window.ProjetPlusSmarty.button('ouvrir-smarty'):''}</div>
        <h2 tabindex="-1" id="project-title">${esc(p.titre)}</h2>
        ${p.resume?.trim()&&p.resume!==p.titre?`<p id="project-summary">${esc(p.resume.trim())}</p>`:''}
        ${statusPanel(p,can)}
        ${archive(p)?'':nextAction(p)}
      </div>${progress(p)}</section>
      <nav class="tabs" aria-label="Vues du projet">${tabsBar}</nav>
      ${notices(p.avertissements)}${content[tab]() }`;
    crm.show(p);
    if($('track'))alignTimeline();
    if(tab==='history') loadHistory(p.slug);
  }
  async function loadHistory(slug){
    feedRequest=new AbortController();
    const {signal}=feedRequest;
    try{
      const data=await get('/historique'+href(slug),signal);
      if(!signal.aborted&&$('feed'))historyView(data);
    } catch(e){if(!signal.aborted&&$('feed'))$('feed').innerHTML=notices([e.message]);}
  }
  function historyView(h) {
    const source = {git:'Commit Git',journal:'Journal',local:'Local'};
    $('feed').innerHTML = notices(h.avertissements) + (h.fil.map(e=>{
      const stamp = e.source==='local'?'État actuel':date(e.date.slice(0,10))+(e.date.includes('T')?' · '+e.date.slice(11,16):'');
      const info = [e.hash,e.auteur,...(e.fichiers||[])].filter(Boolean);
      return `<article class="event" data-kind="${esc(e.source)}"><time>${esc(stamp)}</time>
        <span class="origin">${esc(source[e.source])}</span><div>${esc(e.message)}
        ${info.length?`<details><summary>Détails${e.hash?' · '+esc(e.hash):''}</summary><small>${info.map(esc).join(' · ')}</small></details>`:''}</div></article>`;
    }).join('') || empty('Aucun événement disponible.'));
  }
  function show(title,html) {
    $('reader-title').textContent=title;
    $('reader-body').innerHTML=html;
    $('reader').showModal();
    $('reader-body').scrollTop=0;
  }
  function explanation(p) {
    const list=p.jalons.map(j=>`<li>${esc(j.nom)} · <b>${percent(j.pct||0)}</b>
      ${j.auto&&!j.fait?`<small>${j.taches.filter(t=>t.fait).length} sur ${j.taches.length} sous-tâches terminées</small>`:''}</li>`);
    const text = list.length ? 'SM4RT donne le même poids à chaque jalon et arrondit la moyenne. Les tâches indépendantes ne changent pas ce résultat.' :
      p.taches.length ? `Sans jalon, SM4RT calcule la proportion de tâches terminées. Ici, ${p.faites} sur ${p.taches.length}.` :
      'Aucun jalon ni tâche reconnue pour calculer l’avancement.';
    show('Avancement · '+percent(p.avancement), `<p>${text}</p><ul>${list.join('')}</ul>`);
  }
  // Texte et emphase uniquement. Le HTML des fichiers et les liens ne sont jamais activés.
  function preview(body) {
    return body.split('\n').map(line=>{
      const title=/^(#{1,4})\s+/.exec(line);
      const tag=title?'h3':'p';
      const text=esc(line.replace(/^#{1,4}\s+/,'').replace(/^[-*] /,'• ')).replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>');
      return text?`<${tag}>${text}</${tag}>`:'';
    }).join('');
  }
  function read(d) {
    if(current.livrables.includes(d)||d.chemin&&d.disponible)return revue.open(current,d);
    const msg = d.url?'Lien externe, contenu non chargé.':d.genre==='absent'?'Pièce absente ou inaccessible.':
      d.genre==='texte'?'':d.apercu==null?'Aperçu indisponible pour ce fichier.':d.apercu===''?'Document vide.':'';
    show(d.nom,`${d.url||d.chemin?`<code>${esc(d.url||d.chemin)}</code>`:''}
      ${d.etat?`<strong>${esc(label(d.etat))}</strong>`:''}${d.note?`<p>${esc(d.note)}</p>`:''}
      ${msg?empty(msg):preview(d.apercu || '')}`);
  }
  function feedback(message,error=false){
    clearTimeout(feedback.timer);
    if(message&&!error&&message!=='Enregistrement…')feedback.timer=setTimeout(()=>feedback(''),4500);
    $('status').textContent=message;
    $('status').hidden=!message;
    $('status').classList.toggle('failed',error);
  }
  function choose(slug) {
    if(busy)return;
    if(slugInUrl()!==slug||tab!=='overview')history.pushState(null,'',href(slug));
    select(slug,true);
  }
  function switchTab(id){
    if(!Object.hasOwn(tabs,id))return;
    if(id!==tab)history.pushState(null,'',href(current.slug)+(id==='overview'?'':'&vue='+id));
    tab=id;
    showDates=false;
    render(current);
    const b=$('view').querySelector(`[data-tab="${tab}"]`);
    b.focus({preventScroll:true});
    if(b.getBoundingClientRect().top<0)b.scrollIntoView({block:'start'});
  }
  function field(name,title,value='',type='text'){
    return `<label>${title}<input type="${type}" name="${name}" value="${esc(value)}" ${type==='text'?'required maxlength="500"':'min="0001-01-01" max="9999-12-31"'}></label>`;
  }
  async function nouveau(id='',source=''){
    if(busy||$('editor').open)return;
    if(!domaines.length){
      if(id)feedback('Création de projet indisponible. Vérifie les domaines et l’activation de Projets+.',true);
      return;
    }
    const url=location.href;
    const data=await crm.directory(source);
    if(busy||$('editor').open||url!==location.href)return;
    const choices=data?.clients.filter(c=>!c.archived)||[];
    if(id&&!choices.some(c=>c.id===id)){
      feedback('Fiche client introuvable, archivée ou indisponible. Aucun projet créé.',true);
      return;
    }
    editing={type:'creation',choices,provider:data?.provider};
    $('editor-title').textContent='Nouveau projet';
    $('fields').innerHTML=`
      <label>Nom du projet<input name="titre" required maxlength="120" autofocus placeholder="Ex. Refonte du site"></label>
      ${choices.length?'<label>Client (facultatif)<select name="client"><option value="">Aucun client</option></select></label>':''}
      <div>
        <label>Domaine d’activité<select name="domaine" required aria-describedby="domain-help">
          ${domaines.length===1?'':'<option value="">Choisir un domaine</option>'}
          ${domaines.map(d=>`<option value="${esc(d)}">${esc(nomDomaine(d))}</option>`).join('')}
        </select></label>
        <small id="domain-help">Permet à ton AIOS de classer ce projet dans ton organisation.</small>
      </div>
      <label>Objectif (facultatif)<input name="resume" maxlength="300"></label>
      <label>Première tâche<input name="premiere" required maxlength="240" placeholder="Ex. Réunir les contenus existants"></label>
      ${field('echeance','Échéance (facultative)','','date')}`;
    $('form-error').hidden=true;
    const form=$('edit-form').elements;
    if(choices.length)crm.options(form.client,choices,id);
    if(id&&domaines.includes(data.domain))form.domaine.value=data.domain;
    $('apply').textContent='Créer le projet';
    $('editor').showModal();
  }
  async function creer(fields){
    if(busy)return;
    lock(true);
    const choice=editing.choices.find(c=>c.id===fields.client);
    delete fields.client;
    let projet,unlinked=false;
    try{
      const client=choice?await crm.confirm(editing.provider,choice):null;
      if(pendingNavigation)throw Error('Création interrompue.');
      const response=await fetch('/local/projet-plus/creer',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(fields),signal:AbortSignal.timeout(35000)});
      const data=await response.json();
      if(!response.ok||!data.ok||!ProjetPlusEdition.slugValide(data.slug))
        throw Error(data.error||'Création à vérifier. Relis la liste des projets.');
      projet=data;
      if(client)unlinked=!await crm.attach(client,projet);
    }catch(e){
      feedback('');
      $('form-error').hidden=false;
      $('form-error').textContent=e.name==='Error'?e.message:'Création à vérifier. Relis la liste avant de réessayer.';
    }finally{lock(false);}
    if(pendingNavigation){pendingNavigation=false;navigate();return;}
    if(!projet)return;
    $('editor').close();
    effacerRecherche();
    history.pushState(null,'',href(projet.slug));
    await load();
    if(current?.slug!==projet.slug)return;
    $('project-title').focus({preventScroll:true});
    window.scrollTo({top:0,behavior:'instant'});
    if(unlinked){
      feedback('Projet créé. Vérifie le lien dans la fiche client et associe ce projet existant si nécessaire.',true);
      return;
    }
    feedback(projet.indexe?'Projet créé.':'Projet créé. Actualisation des index à vérifier dans SM4RT.',!projet.indexe);
  }
  function openEditor(op){
    const g=op.type==='cocher'?taskGroup(op.ligne):group(current);
    const options=current.jalons.map(j=>`<option value="${j.ligne}" ${j.ligne===op.jalon?'selected':''} ${j.fait?'disabled':''}>${esc(j.nom)}${j.fait?' · Clos':''}</option>`).join('');
    const check=op.type==='cocher';
    const lastTask=check&&op.fait&&g.ligne!=null&&g.taches.filter(t=>!t.fait).length===1;
    const edit=window.ProjetPlusEdition;
    const form={
      statut:['Statut du projet',`<strong>${esc(current.titre)}</strong>
        <label>Statut<select name="statut">${edit.statuts.map(s=>`<option value="${s}" ${op.statut===s?'selected':''}>${esc(label(s))}${fin.includes(s)?' · Archives':''}</option>`).join('')}</select></label>
        <label>Motif<input name="motif" maxlength="400" placeholder="Indique la raison de ce statut"></label>
        <label>Reprise prévue (facultatif)<input type="date" name="reprise" value="${esc(current.suivi?.reprise||'')}"></label>
        <div id="closure-review" class="impact" hidden></div>`],
      cocher:[op.fait?'Valider cette tâche ?':'Rouvrir cette tâche ?',
        `<div><strong class="task-title">${esc(op.texte)}</strong><small>${esc(g.nom)}</small></div>
        <p>${op.fait?'Elle sera enregistrée comme terminée.':op.enCours?'Elle repassera dans « En cours ».':'Elle sera de nouveau dans les tâches à faire.'}</p>
        ${lastTask?`<label class="inline-choice"><input type="checkbox" checked name="clore"> Clore également le jalon « ${esc(g.nom)} »</label>`:''}`],
      fiche:['Modifier l’échéance',field('echeance','Échéance du projet',op.echeance,'date')],
      tache:[op.ligne==null?'Ajouter une tâche':'Modifier ou déplacer la tâche',field('texte','Tâche',op.texte)+
        `<label>Rattachement<select name="jalon">${options}<option value="" ${op.jalon==null?'selected':''}>Tâches transversales</option></select></label><div id="impact" class="impact" hidden></div>`],
      jalon:[op.ligne==null?'Ajouter un jalon':'Modifier le jalon',field('nom','Nom du jalon',op.nom)+field('date','Date du jalon (facultative)',op.date,'date')],
      clore:[op.fait?'Clore ce jalon ?':'Rouvrir ce jalon ?',`<strong>${esc(g.nom)}</strong><p>${op.fait?'Ses tâches seront consultables. Pour les modifier, il faudra rouvrir le jalon.':'Ses tâches pourront être modifiées. Les cases actuelles seront conservées.'}</p>`]
    }[op.type];
    editing=op;
    $('editor-title').textContent=form[0];
    $('fields').innerHTML=form[1];
    $('form-error').hidden=true;
    $('apply').textContent=check?(op.fait?'Valider la tâche':'Rouvrir la tâche'):op.type==='clore'?(op.fait?'Clore':'Rouvrir'):'Enregistrer';
    if(op.type==='statut')editorStatus();
    if(op.type==='tache'){
      const select=$('fields').querySelector('select');
      select.onchange=()=>{
        const lines=edit.incidence(current,{...op,jalon:select.value===''?null:Number(select.value)});
        $('impact').hidden=!lines.length;
        $('impact').textContent=['Effet sur l’avancement',...lines].join('\n');
      };
      select.onchange();
    }
    $('editor').showModal();
    if(check)$('cancel').focus();
  }
  function lock(value){
    busy=value;
    $('view').setAttribute('aria-busy',String(value));
    for(const id of ['view','projects','edit-form'])$(id).inert=value;
    $('mode').disabled=value||archive(current)||!compatible(current);
    for(const id of ['undo','reload'])$(id).disabled=value;
    if(value)feedback('Enregistrement…');
  }
  function delta(before,after){
    const a=before.split(/\r?\n/),b=after.split(/\r?\n/);
    let from=0,endA=a.length,endB=b.length;
    while(from<endA&&from<endB&&a[from]===b[from])from++;
    while(endA>from&&endB>from&&a[endA-1]===b[endB-1]){endA--;endB--;}
    // La date de mise à jour et l’action modifiée peuvent être très éloignées.
    const excerpt=(lines,end)=>{
      const part=lines.slice(from,end);
      if(part.length<=10)return part.join('\n');
      return [...part.slice(0,4),'…',...part.slice(-6)].join('\n');
    };
    return [excerpt(a,endA),excerpt(b,endB)];
  }
  async function conflict(original,proposal,afterSave=false){
    oublier(current.slug);
    $('undo').hidden=true;
    if($('editor').open)$('editor').close();
    const [removed,added]=delta(original,proposal);
    let disk;
    try{disk=(await get('/lire'+href(current.slug))).edition?.content;}catch{}
    const block=(title,text)=>`<h4>${title}</h4><pre>${esc(text||'Ligne retirée')}</pre>`;
    $('comparison').innerHTML=`<p>${afterSave?'La fiche a de nouveau changé après l’enregistrement.':'Une autre modification a été détectée. Ton changement n’a pas été enregistré.'} Aucun écrasement forcé.</p>`+
      (disk!=null?block('Changements sur le disque',delta(original,disk)[1]):empty('Impossible de relire la fiche.'))+
      block('Ta modification',added||'Retrait de '+removed)+
      '<p>Copie le texte à conserver avant de relire et de reprendre ta modification.</p>';
    $('conflict').showModal();
    feedback('Conflit de versions. Relis le projet.',true);
  }
  async function save(op){
    if(busy)return;
    const restauration=op.type==='statut'&&op.statut==='actif'&&restaurable(current);
    if(!writable(current)&&!restauration&&!(op.type==='undo'&&archivageAnnulable(current)))return;
    const p=current,base=p.edition.hash,old=p.edition.content;
    const undo=op.type==='undo';
    if(undo&&(last?.slug!==p.slug||last.hash!==base))return;
    // Le numéro de ligne peut changer si un champ d’en-tête est créé. Une
    // transition d’état conserve l’ordre et le nombre de tâches.
    const cardIndex=boardVisible()&&op.type==='cocher'?allTasks(p).findIndex(t=>t.ligne===op.ligne):-1;
    let sent=false,accepted=false;
    try{
      const jour=today();
      const content=undo?last.text:window.ProjetPlusEdition.appliquer(old,p,op,jour);
      if(old===content){
        if($('editor').open)$('editor').close();
        return feedback('Aucun changement.');
      }
      const bilan=undo?null:ConfirmationProjetPlus.manuelle(p,op,date);
      lock(true);
      sent=true;
      const empreinte=await crypto.subtle.digest('SHA-1',new TextEncoder().encode(content));
      const hash=Array.from(new Uint8Array(empreinte),n=>n.toString(16).padStart(2,'0')).join('');
      const response=await fetch('/local/projet-plus/enregistrer',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({slug:p.slug,base,op,date:jour,hash}),cache:'no-store'});
      const data=await response.json();
      if(response.status===423){
        p.verrouille=true;
        if($('editor').open)$('editor').close();
        render(p);
        return feedback('Projet verrouillé dans un autre onglet. Aucune modification enregistrée.',true);
      }
      if(response.status===409)return await conflict(old,content);
      if(!response.ok||!data.ok||data.path!=='projets/'+p.slug+'.md'||data.hash!==hash)throw new Error(data.error||'Échec de l’enregistrement.');
      accepted=true;
      if($('editor').open)$('editor').close();
      const fresh=await get('/lire'+href(current.slug));
      if(fresh.edition?.hash!==data.hash||fresh.edition?.content!==content)return await conflict(old,content,true);
      const oldStep=active,oldPrevious=previousStep;
      if(undo){active=last.active;previousStep=last.previousStep;}
      if(op.type==='tache')selectStep(p.jalons.findIndex(j=>j.ligne===op.jalon));
      if(op.type==='jalon'&&op.ligne===null)selectStep(fresh.jalons.length-1);
      last=undo?null:{slug:p.slug,archivage:!archive(p)&&archive(fresh),bilan,hash:data.hash,text:old,active:oldStep,previousStep:oldPrevious};
      if(last)annulations.set(p.slug,last);else oublier(p.slug);
      current=fresh;
      const expanded=$('completed')?.open;
      if(op.type==='jalon')showDates=false;
      render(fresh);
      if(expanded&&$('completed'))$('completed').open=true;
      let message=undo?'Dernière modification annulée.':'Enregistré · '+percent(fresh.avancement)+' du projet';
      if(cardIndex>=0)message=op.fait?'Tâche terminée.' : op.enCours?'Tâche en cours.':'Tâche remise à faire.';
      if(op.type==='statut')message=archive(fresh)?'Projet archivé · '+label(fresh.statut):
        archive(p)?'Projet restauré · '+label(fresh.statut):'Statut enregistré · '+label(fresh.statut);
      if(op.type==='fiche')message='Échéance du projet enregistrée.';
      if(op.type==='tache'&&active!==oldStep)message='Tâche enregistrée dans « '+group(fresh).nom+' ».';
      if(op.type==='jalon'&&fresh.echeance&&op.date>fresh.echeance)message='Jalon enregistré après l’échéance du projet.';
      if(!data.index?.ok)feedback('Fiche enregistrée. Actualisation des index à vérifier dans SM4RT.',true);
      else feedback(message);
    }catch(e){
      if($('editor').open&&!sent){
        $('form-error').hidden=false;
        $('form-error').textContent=e.message;
      }else{
        if($('editor').open)$('editor').close();
        if(sent){oublier(p.slug);$('undo').hidden=true;}
        feedback((accepted?'Fiche enregistrée. Relecture impossible. ':sent?'Enregistrement à vérifier. Relis la fiche. ':'')+e.message,true);
      }
    }finally{
      if(sent){
        lock(false);
        if(pendingNavigation){pendingNavigation=false;navigate();}
        else if(cardIndex>=0&&boardVisible()&&!$('conflict').open){
          const line=allTasks(current)[cardIndex]?.ligne;
          const card=$('view').querySelector(`.kb-card[data-line="${line}"]`);
          (card?.querySelector('select')||card?.querySelector('.kb-title'))?.focus();
        }
      }
    }
  }
  async function restaurer(p){
    const ok=await ConfirmationProjetPlus.demander({titre:'Restaurer le projet ?',contexte:p.titre,
      sujet:'Le projet redeviendra actif et modifiable. Ses tâches et ses jalons garderont leur état.',
      confirmation:'Restaurer le projet'});
    if(ok&&p===current)await save({type:'statut',statut:'actif'});
  }
  async function retirerVerrou(p){
    const ok=await ConfirmationProjetPlus.demander({titre:'Retirer le verrou manuel ?',contexte:p.titre,
      sujet:'Le projet restera archivé en lecture seule. Tu pourras ensuite le restaurer.',
      confirmation:'Retirer le verrou'});
    if(ok&&p===current&&p.verrouille)await toggleMode(true);
  }
  async function editStatus(p){
    if(unlockable(p)){
      const ok=await ConfirmationProjetPlus.demander({titre:'Activer l’édition ?',contexte:p.titre,
        sujet:'Ce projet est en lecture seule. Active l’édition pour changer son statut ou l’archiver.',
        confirmation:'Activer l’édition'});
      if(!ok||p!==current||busy||!unlockable(p))return;
      await toggleMode();
    }
    if(p===current&&!busy&&writable(p))openEditor({type:'statut',statut:p.statut});
  }
  function handleAction(id,b){
    const line=Number(b.closest('[data-line]')?.dataset.line);
    const g=boardVisible()?taskGroup(line):group(current);
    const task=g.taches.find(t=>t.ligne===line);
    if(id==='remaining'){
      if(boardVisible())displayTasks('liste');
      selectStep(current.jalons.findIndex(j=>j.taches.some(t=>!t.fait)));
      switchTab('tasks');
      $('view').querySelector('.tasks').scrollIntoView({block:'center'});
      return;
    }
    if(id==='manage')return switchTab('tasks');
    if(id==='dates'){showDates=!showDates;return render(current);}
    if(archive(current)){
      if(id==='resume-project'&&restaurable(current))return restaurer(current);
      if(id==='unlock-archive'&&current.verrouille)return retirerVerrou(current);
      return;
    }
    if(id==='status')return editStatus(current);
    if(!writable(current))return;
    switch(id){
      case 'resume-project':return openEditor({type:'statut',statut:'actif'});
      case 'close-project':return openEditor({type:'statut',statut:'clos'});
      case 'add-task':
      case 'edit-task':return openEditor({type:'tache',ligne:task?.ligne??null,texte:task?.texte||'',jalon:g.ligne});
      case 'add-step':return openEditor({type:'jalon',ligne:null,nom:'',date:''});
      case 'edit-step':return openEditor({type:'jalon',ligne:g.ligne,nom:g.nom,date:g.date});
      case 'close-step':return openEditor({type:'clore',ligne:g.ligne,fait:!g.fait});
      case 'edit-project':return openEditor({type:'fiche',echeance:current.echeance});
      case 'up':
      case 'down':return save({type:'ordre',ligne:line,sens:id==='up'?-1:1});
    }
  }
  $('edit-form').addEventListener('submit',e=>{
    e.preventDefault();
    const fields=Object.fromEntries(new FormData(e.target));
    if(editing.type==='creation')return creer(fields);
    if('clore' in fields)fields.clore=true;
    if('jalon' in fields)fields.jalon=fields.jalon===''?null:Number(fields.jalon);
    save({...editing,...fields});
  });
  $('undo').onclick=async()=>{
    if(busy||(!writable(current)&&!archivageAnnulable(current)))return;
    if(last?.hash!==current.edition.hash)return SuiviSmarty.annuler();
    const cible=last;
    if(await ConfirmationProjetPlus.annuler(cible.bilan)&&cible===last)await save({type:'undo'});
  };
  $('cancel').onclick=()=>$('editor').close();
  $('reread').onclick=()=>{$('conflict').close();select(current.slug)};
  $('conflict').oncancel=e=>{e.preventDefault();$('reread').click();};
  $('editor').oncancel=e=>{if(busy)e.preventDefault()};
  for(const dialog of document.querySelectorAll('dialog'))dialog.addEventListener('keydown',e=>{if(e.key==='Escape'||e.key==='/')e.stopPropagation()});
  $('close').onclick=()=>$('reader').close();
  $('reader').onclose=()=>{
    if($('reader').open)return;
    revue.clear();
    $('reader-body').replaceChildren();
  };
  $('all-projects').onclick=e=>{
    if(e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    if(busy)return;
    history.pushState(null,'',location.pathname);
    navigate();
  };
  $('list').addEventListener('click',e=>{
    const a=e.target.closest('a[data-slug]');
    if(!a||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();choose(a.dataset.slug);
  });
  $('picker').onchange=e=>choose(e.target.value);
  $('mode').onclick=()=>toggleMode();
  async function toggleMode(retrait=false){
    if(busy||!compatible(current)||(archive(current)&&!(retrait&&current.verrouille)))return;
    const p=current,verrouille=!p.verrouille;
    lock(true);
    try{
      const response=await fetch('/local/projet-plus/mode',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({slug:p.slug,base:p.edition.hash,verrouille})});
      const result=await response.json();
      if(!response.ok||result.verrouille!==verrouille)throw Error(result.error||'Relis le projet pour vérifier son mode.');
      p.verrouille=verrouille;
      render(p);
      feedback(archive(p)?'Verrou retiré. Le projet reste archivé.':verrouille?'Projet verrouillé dans Projets+.':'Édition activée pour ce projet.');
    }catch(e){feedback(e.message,true);}
    finally{
      lock(false);
      if(pendingNavigation){pendingNavigation=false;navigate();}
    }
  };
  $('new-project').onclick=()=>nouveau();
  $('reload').onclick=()=>load();
  let pendingNavigation=false;
  function navigate(){
    $('ap-confirm')?.close();
    $('smarty-confirm')?.close();
    $('smarty-origine')?.close();
    CartesSmarty.fermer();
    if($('smarty-dialog').open)$('smarty-dialog').close();
    if(busy){pendingNavigation=true;return;}
    const slug=slugInUrl();
    if(!slug){
      $('editor').close();
      $('reader').close();
      $('conflict').close();
      return load(true);
    }
    if(current?.slug===slug){
      if($('editor').open)$('editor').close();
      if($('reader').open)$('reader').close();
      tab=readTab();showDates=false;render(current);
    }else select(slug);
  }
  window.addEventListener('popstate',navigate);
  $('view').addEventListener('change',e=>{
    const box=e.target.closest('[data-check]');
    if(!box)return;
    const t=group(current).taches.find(item=>item.ligne===Number(box.dataset.check));
    box.checked=t?.fait??!box.checked;
    if(!t||busy||!writable(current)||$('editor').open)return;
    openEditor({type:'cocher',ligne:t.ligne,fait:!t.fait,texte:t.texte});
  });
  $('view').addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b||busy)return;
    if(b.hasAttribute('data-retry'))return load();
    if(!current)return;
    const d=b.dataset;
    if(d.display)return displayTasks(d.display);
    if(b.id==='sp-examiner'&&current.smarty)return SuiviSmarty.revue();
    if(b.id==='ouvrir-smarty'&&current.smarty)return window.ProjetPlusSmarty.open(current);
    if(d.tab||d.open)return switchTab(d.tab||d.open);
    if('step' in d||'jump' in d||d.action==='back-step'){
      const index=d.action==='back-step'?previousStep:'step' in d?Number(d.step):current.jalons.findIndex(j=>j.ligne===Number(d.jump));
      selectStep(index);
      showDates=false;
      if(boardVisible())displayTasks('liste');
      else render(current);
      const target=$('view').querySelector('.tasks');
      if(target.getBoundingClientRect().top>innerHeight-130)target.scrollIntoView({block:'start'});
      return;
    }
    if('task' in d)return taskDetails(Number(d.task));
    if(d.action)return handleAction(d.action,b);
    if('progress' in d)return explanation(current);
    if('doc' in d&&documents[d.doc])read(documents[d.doc]);
  });
  kanban?.bind($('view'));
  SuiviSmarty.init({
    async deverrouiller(){
      const p=current;
      if(!compatible(p)||archive(p)||!p.verrouille||busy)return;
      if(!await ConfirmationProjetPlus.demander({titre:'Activer l’édition ?',contexte:p.titre,
        sujet:'Le projet sera modifiable dans Projets+ et Smarty. Aucune proposition ne sera appliquée.',confirmation:'Activer l’édition'}))return;
      if(p!==current||!p.verrouille||busy)return;
      await toggleMode();
      if(p!==current)return;
      if(p.verrouille)throw Error('Déverrouillage impossible. Relis le projet.');
      $('smarty-lecture').hidden=true;
      await SuiviSmarty.rafraichir(p.slug);
    },
    slug:()=>current?.slug,titre:()=>current?.titre,
    autorise:()=>!busy&&!!current?.smarty,modifiable:()=>writable(current),archive:()=>archive(current),
    livrables:()=>current.livrables.filter(d=>d.etat==='a-valider').map(d=>d.nom),
    info:feedback,
    verrou(v){lock(v);if(!v&&pendingNavigation){pendingNavigation=false;navigate();}},
    async relire(base){
      const p=await get('/lire'+href(current.slug));
      if(!p.edition||p.edition.hash!==base)throw Error('Fiche modifiée à nouveau. Relis le projet.');
      oublier(p.slug);
      current=p;
      render(p);
    },
    compteur(){
      if(current?.smarty&&tab==='overview'){
        const panel=$('view').querySelector('.review-panel');
        if(panel)panel.outerHTML=priorityView(current);
      }
    },
    voir(op,retour){
      const nom=op.type==='deplacer'?op.cible:op.jalon;
      const i=current.jalons.findIndex(j=>j.nom===nom);
      const groupe=i>=0?current.jalons[i]:nom==='Tâches transversales'?current:null;
      const rows=groupe?.taches.filter(t=>t.texte===(op.texte||op.tache));
      if(rows?.length!==1)throw Error('Cette tâche a changé depuis. Relis le projet.');
      CartesSmarty.fermer();
      if($('smarty-dialog').open)$('smarty-dialog').close();
      if($('reader').open)$('reader').close();
      selectStep(i);
      if(boardVisible())displayTasks('liste');
      else switchTab('tasks');
      const el=$('view').querySelector('.task-text[data-task="'+rows[0].ligne+'"]');
      if(el){const details=el.closest('details');if(details)details.open=true;ConfirmationProjetPlus.reperer(el,retour);}
    }
  });
  const initial=new URL(location.href);
  load().then(()=>{
    const q=initial.searchParams;
    if(initial.href!==location.href||q.get('nouveau')!=='1'||!q.has('client'))return;
    history.replaceState(null,'',location.pathname);
    if(!q.get('client'))return feedback('Identifiant client manquant.',true);
    nouveau(q.get('client'),q.get('carnet')||'');
  });
})();
