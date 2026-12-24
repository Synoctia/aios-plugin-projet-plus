/* Relation facultative. Le carnet garde l’unique copie du lien. */
window.ProjetPlusClients=(()=>{
  'use strict';
  // Clients+ peut étendre le carnet MIT ou fournir seul le même contrat.
  const providers=['clients','clients-plus'];
  const installed=id=>Array.isArray(window.SM4RT_PAGES_PLUGINS)&&
    window.SM4RT_PAGES_PLUGINS.some(page=>page?.id===id);
  async function read(provider){
    if(!providers.includes(provider)||!installed(provider))return null;
    try{
      const response=await fetch('/local/'+provider+'/resume',{
        cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)
      });
      if(!response.ok)return null;
      const {domain,epoch,clients}=await response.json();
      const ids=new Set();
      if(typeof epoch!=='string'||!epoch||!Array.isArray(clients))return null;
      for(const c of clients){
        if(!c||typeof c.id!=='string'||!c.id||ids.has(c.id)||typeof c.name!=='string'||!c.name||
          !Number.isSafeInteger(c.rev)||typeof c.archived!=='boolean'||!Array.isArray(c.projects))return null;
        ids.add(c.id);
      }
      return {provider,domain,epoch,clients};
    }catch{return null;}
  }
  async function directory(source){
    if(source)return read(source);
    for(const id of providers){
      if(!installed(id))continue;
      const data=await read(id);
      if(data)return data;
    }
    return null;
  }

  let sequence=0;
  async function show(project){
    const title=document.getElementById('project-title');
    const ticket=++sequence;
    if(!title)return;
    const data=await directory();
    if(ticket!==sequence||!title.isConnected)return;
    document.getElementById('client-lie')?.remove();
    const matches=data?.clients.filter(c=>c.projects.some(p=>p?.slug===project.slug));
    if(matches?.length!==1)return;
    const client=matches[0];
    const ref=client.projects.find(p=>p?.slug===project.slug);
    const valid=ref.valid===true&&ref.title===project.titre;
    const link=document.createElement('a');
    link.id='client-lie';
    link.className='btn petit';
    link.href='/plugins/'+data.provider+'/?client='+encodeURIComponent(client.id);
    link.target='_blank';
    link.rel='noopener';
    link.textContent=(valid?'Client · ':'Vérifier le lien · ')+client.name+(client.archived?' · Archivé':'')+' ↗';
    title.after(link);
  }

  function options(select,choices,id){
    const names=new Set(),duplicates=new Set();
    for(const c of choices){
      if(names.has(c.name))duplicates.add(c.name);
      names.add(c.name);
    }
    for(const c of choices){
      const suffix=duplicates.has(c.name)?' · '+(c.contact||c.id.slice(-6)):'';
      select.add(new Option(c.name+suffix,c.id,false,c.id===id));
    }
  }

  async function confirm(provider,choice){
    const data=await read(provider);
    const current=data?.clients.find(c=>c.id===choice.id);
    if(!current||current.archived||current.rev!==choice.rev||current.name!==choice.name)
      throw Error('Client modifié ou indisponible. Rouvre le formulaire ou choisis « Aucun client ».');
    return {provider,id:current.id,rev:current.rev,epoch:data.epoch};
  }
  async function attach({provider,...client},project){
    try{
      const response=await fetch('/local/'+provider+'/lier',{
        method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',
        signal:AbortSignal.timeout(20000),body:JSON.stringify({...client,slug:project.slug,hash:project.hash})
      });
      if(!response.ok||(await response.json()).ok!==true)return false;
    }catch{return false;}
    try{
      // Simple signal local. Aucune coordonnée ni fiche ne transite entre onglets.
      if(window.BroadcastChannel){
        const updates=new BroadcastChannel('sm4rt-clients');
        updates.postMessage('projet-lie');
        updates.close();
      }
    }catch{} // Le retour au premier plan actualise aussi la fiche.
    return true;
  }
  return {directory,show,options,confirm,attach};
})();
