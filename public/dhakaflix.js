export function mountAvailability(root,film,api,esc,toast){
 root.innerHTML='<div class="panel-head"><div><div class="eyebrow">DhakaFlix · ISP library</div><h2>'+esc(film.title)+'</h2></div><button class="secondary">Refresh</button></div><div class="flix-results" role="status"></div>';
 const refresh=root.querySelector('button'),results=root.querySelector('.flix-results');
 async function check(force=false){
  refresh.disabled=true;
  results.textContent='Checking movie folders…';
  try{
   const data=await api('dhakaflix?id='+encodeURIComponent(film.id)+(force?'&refresh=1':''));
   if(!root.isConnected)return;
   renderVersions(results,data,api,esc,toast);
  }catch(e){results.textContent=e.message;}
  finally{refresh.disabled=false;}
 }
 refresh.onclick=()=>check(true);
 check();
}


export function renderVersions(results,data,api,esc,toast){
   const rows=data.versions.map(file=>`<div class="flix-row">
    <div><strong>${esc(file.quality)}</strong> ${file.tags.map(tag=>'<span class="chip">'+esc(tag)+'</span>').join(' ')}
    <small>${esc(file.name)}</small></div>
    <div class="flix-actions"><a download class="secondary" href="/api/dhakaflix/download?id=${encodeURIComponent(file.id)}">↓ Download</a>
    <button class="primary" data-play-file="${esc(file.id)}">▶ Stream in VLC</button></div>
   </div>`).join('');
   results.innerHTML=(rows||'<p class="muted">No matching video found in the folders checked.</p>')+
    (data.partial?'<p class="muted">Some folders were unavailable. Refresh to try again.</p>':'');
   for(const button of results.querySelectorAll('button'))button.onclick=async()=>{
    button.disabled=true;
    try{
     await api('dhakaflix/stream',{id:button.dataset.playFile});
     toast('Opened in VLC');
    }catch(e){toast(e.message);}
    finally{button.disabled=false;}
   };
}


export function browseFlix(root,api,esc,toast){
 const stack=[{name:'DhakaFlix'}];
 let revision=0;
 async function open(refresh=false){
  const current=stack.at(-1),rev=++revision;
  root.innerHTML='<div class="panel-head"><h1>DhakaFlix</h1><button class="secondary">Refresh</button></div><div class="actions">'+stack.map((item,i)=>'<button class="chip" data-dir="'+i+'">'+esc(item.name)+'</button>').join('')+'</div><div class="panel"><input id="filter-files" placeholder="Filter this folder" aria-label="Filter this folder"><div id="listing">Loading…</div></div>';
  root.querySelector('.secondary').onclick=()=>open(true);
  for(const btn of root.querySelectorAll('[data-dir]'))btn.onclick=()=>{stack.length=Number(btn.dataset.dir)+1;open();};
  const list=root.querySelector('#listing'),filter=root.querySelector('input');
  try{
   const data=await api('dhakaflix/browse?folder='+(current.id||'')+(refresh?'&refresh=1':''));
   if(rev!==revision||!root.isConnected)return;
   function draw(){
    const match=x=>x.name.toLowerCase().includes(filter.value.toLowerCase());
    const dirs=data.dirs.filter(match),versions=data.versions.filter(match);
    list.innerHTML='<div class="folder-grid">'+dirs.map((x,i)=>'<button class="secondary" data-folder="'+i+'">▸ '+esc(x.name)+'</button>').join('')+'</div><div class="videos"></div>';
    for(const btn of list.querySelectorAll('[data-folder]'))btn.onclick=()=>{stack.push(dirs[Number(btn.dataset.folder)]);open();window.scrollTo(0,0);};
    if(versions.length)renderVersions(list.querySelector('.videos'),{versions},api,esc,toast);
    else if(!dirs.length)list.textContent='No matching folders or videos.';
   }
   filter.oninput=draw;draw();
  }catch(e){list.textContent=e.message;}
 }
 open();
}
