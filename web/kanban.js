'use strict';
/* Une carte représente une tâche comptée par Interface, dans la version affichée de la fiche. */
window.ProjetPlusKanban=({esc,icon,move})=>{
  const columns=[['todo','À faire'],['doing','En cours'],['done','Terminé']];
  const state=t=>t.fait?'done':t.enCours?'doing':'todo';

  function card(t,group,index,can,next){
    const status=state(t),editable=can&&!group.fait;
    const name=esc(group.nom),title=esc(t.texte);
    const options=columns.map(([key,label])=>
      `<option value="${key}"${key===status?' selected':''}>${label}</option>`).join('');
    return `<li class="kb-card" data-line="${t.ligne}" draggable="${editable}">
      <div class="kb-meta">
        <button type="button" data-step="${index}" title="Voir la liste · ${name}">${name}${group.fait?' · Jalon clos':''}</button>
        ${editable?'<span class="kb-grip" aria-hidden="true"></span>':''}
      </div>
      <button type="button" data-task="${t.ligne}" aria-haspopup="dialog" class="kb-title">${title}</button>
      ${next===t?'<small class="tag">Prochaine action</small>':''}
      ${editable?`<div class="kb-actions">
        <select aria-label="État de la tâche · ${title} · ${name}">${options}</select>
        <button type="button" data-action="edit-task" aria-haspopup="dialog" title="Modifier ou déplacer la tâche" aria-label="Modifier ou déplacer · ${title}">${icon('pen')}</button>
      </div>`:''}
    </li>`;
  }

  function board(p,can,next){
    const items=new Map(columns.map(([key])=>[key,[]]));
    function add(group,index){
      for(const t of group.taches)items.get(state(t)).push(card(t,group,index,can,next));
    }
    p.jalons.forEach(add);
    add({nom:'Transversale',taches:p.taches},-1);
    return `<div class="kb-board">${columns.map(([key,label])=>{
      const list=items.get(key);
      return `<section class="kb-column" data-column="${key}" aria-labelledby="kb-${key}">
        <h3 id="kb-${key}"><span class="kb-dot"></span>${label} <span class="kb-count">${list.length}</span></h3>
        ${list.length?`<ul>${list.join('')}</ul>`:'<div class="kb-empty">Aucune tâche</div>'}
      </section>`;
    }).join('')}</div>`;
  }

  // La source est toujours une carte locale encore affichée. Ignorer les dépôts externes.
  function bind(root){
    let source=null,target=null;
    const highlight=column=>{
      if(column===target)return;
      target?.classList.remove('kb-target');
      target=column;
      target?.classList.add('kb-target');
    };
    function clear(){
      highlight(null);
      source?.classList.remove('kb-drag');
      source=null;
    }
    root.addEventListener('change',e=>{
      const select=e.target.closest('.kb-card select');
      if(!select)return;
      const to=select.value;
      // Conserver l’état enregistré pendant la confirmation, y compris si elle est annulée.
      select.value=select.closest('[data-column]').dataset.column;
      move(Number(select.closest('[data-line]').dataset.line),to);
    });
    root.addEventListener('dragstart',e=>{
      clear();
      const el=e.target.closest('.kb-card[draggable="true"]');
      if(!el||!e.dataTransfer)return;
      source=el;
      e.dataTransfer.effectAllowed='move';
      e.dataTransfer.setData('application/x-projet-plus-task',el.dataset.line);
      el.classList.add('kb-drag');
    });
    root.addEventListener('dragover',e=>{
      if(!source||!root.contains(source))return;
      const column=e.target.closest('[data-column]');
      highlight(column&&!column.contains(source)?column:null);
      if(target){
        e.preventDefault();
        e.dataTransfer.dropEffect='move';
      }
    });
    root.addEventListener('dragleave',e=>{
      if(target&&!target.contains(e.relatedTarget))highlight(null);
    });
    root.addEventListener('dragend',clear);
    root.addEventListener('drop',e=>{
      if(!source)return;
      e.preventDefault();
      const el=source,column=e.target.closest('[data-column]');
      clear();
      if(column&&root.contains(el)&&!column.contains(el))move(Number(el.dataset.line),column.dataset.column);
    });
  }
  return {board,bind,state};
};
