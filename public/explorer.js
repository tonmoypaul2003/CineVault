import {mountNetwork} from './network.js';

export function genreLink(genre,type='movie'){
 return '#explore/'+new URLSearchParams({genre,type,view:'list'});
}

export function explore(root,query,{api,cards}){
 const params=new URLSearchParams(query);
 let mode=params.get('view')==='list'?'list':'graph',network,items=[],page=1,revision=0;
 let center=params.get('focus');
 root.innerHTML=`<section class="explorer">
  <div class="section-head"><h1>Explorer</h1>
   <div class="segmented"><button data-mode="graph">Graph</button><button data-mode="list">List</button></div>
  </div>
  <form class="filters">
   <label>Type<select name="type"><option value="movie">Movies</option><option value="tv">Series</option></select></label>
   <label>Genre<select name="genre"><option value="">All genres</option></select></label>
   <label>Release month<select name="month"><option value="">Any month</option></select></label>
   <label>Release year<select name="year"><option value="">Any year</option></select></label>
   <button type="reset" class="secondary">Reset</button>
  </form>
  <p class="browse-status muted" role="status"></p>
  <div class="explore-body"></div>
  <button class="secondary more-titles" hidden>Load more titles</button>
 </section>`;
 const el=q=>root.querySelector(q);
 const form=el('form'),{type,genre,month,year}=form.elements;
 const body=el('.explore-body'),status=el('.browse-status'),more=el('.more-titles');
 for(let i=1;i<=12;i++)month.add(new Option(new Date(2000,i-1,1).toLocaleString('en',{month:'long'}),i));
 for(let i=new Date().getFullYear()+5;i>=1888;i--)year.add(new Option(i,i));
 for(const field of [type,month,year])if(params.has(field.name))field.value=params.get(field.name);
 if(params.get('genre'))genre.add(new Option(params.get('genre'),params.get('genre'),true,true));
 function filters(){
  const q=new URLSearchParams(new FormData(form));
  for(const k of [...q.keys()])if(!q.get(k))q.delete(k);
  if(center)q.set('focus',center);
  return q;
 }
 function remember(){
  const q=filters();q.set('view',mode);
  history.replaceState(null,'','#explore/'+q);
 }
 function render(){
  network?.destroy();
  for(const btn of root.querySelectorAll('[data-mode]')){
   const active=mode===btn.dataset.mode;
   btn.classList.toggle('active',active);
   btn.setAttribute('aria-pressed',String(active));
  }
  remember();
  if(!items.length){
   body.innerHTML='<div class="empty">No matching titles. Try a different genre or release date.</div>';
   return;
  }
  if(mode==='list'){body.innerHTML=cards(items);return;}
  body.innerHTML=`<div class="network">
   <div class="network-head"><strong class="network-info"></strong><button data-another>Another title</button></div>
   <div class="network-stage"><div class="network-plane"><svg aria-hidden="true"></svg></div></div>
   <div class="network-foot">
    <p>Click a title to center it. Heavier lines mean more shared genres, keywords or cast.</p>
    <div><button aria-label="Zoom out" data-zoom-out>−</button><button data-fit>Reset view</button><button aria-label="Zoom in" data-zoom-in>+</button></div>
   </div></div>
   <div class="focus-row"><label>Center on<select aria-label="Center on a title"></select></label>
   <button class="primary" data-open-focus>View details</button></div>
   <div class="section-head"><h2>Explore these titles</h2><small>Choose a new center</small></div>
   <div class="focus-cards">${cards(items.slice(0,36))}</div>`;
  const select=el('.focus-row select');
  for(const t of items)select.add(new Option(t.title+(t.date?' ('+t.date.slice(0,4)+')':''),t.id));
  const initial=items.find(t=>t.id===center)||items.find(t=>t.genres.length)||items[0];
  network=mountNetwork(body,items,initial,title=>{
   center=title.id;select.value=center;remember();
  });
  select.onchange=()=>network.focus(items.find(t=>t.id===select.value));
  for(const card of body.querySelectorAll('.focus-cards [data-title]')){
   const title=items.find(t=>t.id===card.dataset.title);
   delete card.dataset.title;
   card.onclick=()=>{network.focus(title);el('.network').scrollIntoView({block:'nearest'});};
  }
 }
 async function load(next=1){
  const request=++revision;
  const q=filters();
  // A title-specific graph can be opened directly before its media type is known.
  if(center&&!params.has('type')&&!items.length)q.delete('type');
  q.set('page',next);
  if(next>1)q.delete('focus');
  const selected=genre.value;
  status.textContent='Finding titles…';
  more.disabled=true;
  if(next===1){items=[];network?.destroy();body.replaceChildren();more.hidden=true;}
  try{
   const data=await api('browse?'+q);
   if(request!==revision||!root.isConnected)return;
   type.value=data.type;
   const options=[...data.genres];
   if(selected&&!options.some(g=>g.toLowerCase()===selected.toLowerCase()))options.push(selected);
   genre.replaceChildren(new Option('All genres',''),...options.map(g=>new Option(g,g)));
   genre.value=options.find(g=>g.toLowerCase()===selected.toLowerCase())||'';
   items=[...new Map([...(next>1?items:[]),...data.items].map(t=>[t.id,t])).values()];
   page=next;
   more.hidden=!data.more;
   status.textContent=[items.length+' '+(items.length===1?'title':'titles'),data.notice,
    !data.live?'Local catalog and fictional samples':'',
    data.live&&month.value&&!year.value?'Month filtered across loaded titles. Choose a year for a full date search.':''
   ].filter(Boolean).join(' · ');
   render();
  }catch(e){
   if(request===revision)status.textContent=e.message==='Endpoint not found.'?'Restart the CineVault server to enable Explorer.':e.message;
  }finally{if(request===revision)more.disabled=false;}
 }
 form.onchange=ev=>{
  if(ev.target===type)genre.value='';
  center=null;load();
 };
 form.onreset=ev=>{
  ev.preventDefault();genre.value=year.value=month.value='';center=null;load();
 };
 for(const btn of root.querySelectorAll('[data-mode]'))btn.onclick=()=>{
  if(mode!==btn.dataset.mode){mode=btn.dataset.mode;render();}
 };
 more.onclick=()=>load(page+1);
 return load();
}
