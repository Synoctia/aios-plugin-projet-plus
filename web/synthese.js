'use strict';
// Synthèse en lecture seule. La liste contient déjà tout ce dont une ligne a besoin.
window.ProjetPlusSynthese=({esc,icon,state,href,nomDomaine,time,today,date,percent,relativeDate})=>{
  const byDate=p=>Number.isFinite(time(p.echeance))?time(p.echeance):Infinity;
  function order(a,b){
    return Number(a.statut==='en-pause')-Number(b.statut==='en-pause')||
      byDate(a)-byDate(b)||a.titre.localeCompare(b.titre,'fr');
  }
  function due(p,now){
    const stamp=byDate(p);
    if(!Number.isFinite(stamp))return '<span class="pp-due muted">Sans échéance</span>';
    const days=(stamp-now)/86400000;
    const hint=days<=3?relativeDate(p.echeance):'';
    const cls=days<0?'late':days===0?'today':'';
    return `<span class="pp-due ${cls}"><time datetime="${p.echeance}">${date(p.echeance)}</time>${hint?`<small>${hint}</small>`:''}</span>`;
  }
  function progress(p){
    const n=p.avancement;
    if(!Number.isFinite(n))return '<span class="pp-rate muted">Non renseigné</span>';
    const source=p.jalons?'des jalons':'des tâches';
    return `<span class="pp-rate" title="Avancement ${source}"><span class="sr">Avancement ${source} </span>
      <span class="pp-track"><span style="width:${Math.min(100,Math.max(0,n))}%"></span></span>${percent(n)}</span>`;
  }
  function row(p,now){
    return `<a class="pp-row" href="${esc(href(p.slug))}" data-slug="${esc(p.slug)}">
      <span class="pp-name"><strong>${esc(p.titre)}</strong><small>${esc(nomDomaine(p.domaine))}</small></span>
      ${state(p.statut)}${progress(p)}
      <span class="pp-next"><span class="sr">Prochaine action </span>${esc(p.action||p.prochaine||'Aucune tâche restante')}</span>
      ${due(p,now)}${icon('right')}</a>`;
  }
  function stats(list){
    const groups=[['actif','actif'],['bloque','bloqué'],['en-pause','en pause']];
    return groups.map(([key,text])=>{
      const n=list.filter(p=>p.statut===key).length;
      return n?`<span class="state" data-status="${key}"><i></i>${n} ${text}${n>1&&key!=='en-pause'?'s':''}</span>`:'';
    }).join('');
  }
  return (list,message)=>{
    const now=time(today());
    const rows=[...list].sort(order).map(p=>row(p,now)).join('');
    return `<section class="panneau trait pp-summary" aria-labelledby="pp-title">
      <div class="pp-title"><h2 id="pp-title" tabindex="-1">Tous les projets</h2><span class="pp-total">${list.length}</span>
        <div class="pp-stats">${stats(list)}</div></div>
      ${rows?`<div class="pp-row pp-labels" aria-hidden="true"><span>Projet</span><span>Statut</span><span>Avancement</span><span>Prochaine action</span><span>Échéance</span></div>${rows}`:
        `<p class="pp-empty">${esc(message)}</p>`}</section>`;
  };
};
