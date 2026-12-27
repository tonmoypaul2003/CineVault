import {mountSeries,mountExtras} from './series.js';
import {mountAvailability,browseFlix} from './dhakaflix.js';
import {mountSpotlight,scenery} from './spotlight.js';
import {mountResults} from './result-controls.js';
import {financePanel,showFinancials,renderHistory} from './history.js';
import {explore,genreLink} from './explorer.js';
import {statistics} from './statistics.js';
import {setRatingConfig,ratingLabel,ratingPanel,bindRating,ratingSettingsPanel,bindRatingSettings} from './rating-ui.js';
import {renderSeating} from './seating.js';
import {themes,setAmbientLight,applyAppearance,appearanceDefaults,defaultAmbientIntensity} from './themes.js';
import {mountSidebar} from './sidebar.js';
mountSidebar();
const content=document.querySelector('#content'),toastEl=document.querySelector('#toast');
const genres=['Action','Adventure','Animation','Comedy','Crime','Documentary','Drama','Family','Fantasy','History','Horror','Music','Mystery','Romance','Science Fiction','Thriller','War','Western','Sci-Fi & Fantasy'];
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const enc=encodeURIComponent;
const today=()=>new Date().toLocaleDateString('sv-SE');
const released=t=>!!t.date&&t.date<=today();
const year=t=>t.date?.slice(0,4)||'TBA';
const kind=t=>t.type==='tv'?'Series':'Movie';
const dateText=d=>d?new Date(d+'T00:00:00').toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'}):'To be announced';
const art=['#987b4f','#657e94','#6f5a9a','#a66c60','#a86038','#457c72','#697b91','#47765a','#715981','#396f91','#876755','#7f5971'];
async function api(path,body){const r=await fetch('/api/'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await r.json();if(!r.ok)throw Error(data.error||'Request failed');return data;}
let toastTimer;function toast(message){toastEl.textContent=message;toastEl.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastEl.classList.remove('show'),3500);}
function go(view){if(location.hash==='#'+view)render();else location.hash=view;}
const heading=(name,desc='')=>'<h1>'+esc(name)+'</h1>'+(desc?'<p class="subtitle">'+esc(desc)+'</p>':'');
function poster(t,rating){return '<div class="poster '+(!t.poster?'fallback':'')+'" style="--art:'+art[(t.art??t.title.length)%art.length]+'">'+(t.poster?'<img loading="lazy" src="'+esc(t.poster)+'" alt="'+esc(t.title)+' poster">':'<strong>'+esc(t.title)+'</strong><span class="poster-label">'+esc(kind(t))+'</span>')+(rating!=null?'<span class="badge">★ '+ratingLabel(rating)+'</span>':!released(t)?'<span class="badge">Upcoming</span>':'')+'</div>';}
function cards(items){return items.length?'<div class="cards">'+items.map(x=>{const t=x.title&&typeof x.title==='object'?x.title:x;return '<button class="card" data-title="'+esc(t.id)+'">'+poster(t,x.entry?.rating)+'<span class="card-title">'+esc(t.title)+'</span><span class="card-meta">'+esc(year(t))+' · '+kind(t)+'</span></button>';}).join('')+'</div>':'<div class="empty">Nothing to show yet.</div>';}
function section(name,items){return '<section class="section"><div class="section-head"><h2>'+esc(name)+'</h2><small>'+items.length+' titles</small></div>'+cards(items)+'</section>';}
function set(html){content.innerHTML=html;}
async function home(){
 const request=serial,data=await api('home');
 if(request!==serial)return;
 set('<section id="spotlight"></section>'+(data.notice?'<div class="notice"><span>'+esc(data.notice)+'</span><button class="secondary" data-view="settings">Settings</button></div>':'')+
   '<div id="discover-results"></div>');
 const sections=data.sections.filter(s=>s.items.length);
 const titles=[...new Map(sections.flatMap(s=>s.items).map(title=>[title.id,title])).values()];
 mountResults(content.querySelector('#discover-results'),titles,cards,{
  defaultOrder:'Featured',emptyText:'No Discover titles available.',
  renderDefault:()=>sections.map(s=>section(s.title,s.items.slice(0,12))).join('')
 });
 mountSpotlight(content.querySelector('#spotlight'),data,esc);
}
async function library(which){let items=await api('library');let title='My library',desc='Your private collection of films and series.';if(which==='watchlist'){items=items.filter(x=>x.entry.watchlist);title='Watchlist';desc='Everything you plan to watch.';}if(which==='rankings'){items=items.filter(x=>x.entry.rating!==null).sort((a,b)=>b.entry.rating-a.entry.rating);title='Rankings';desc='Your highest-rated titles, ordered by your score.';}set(heading(title,desc)+'<div class="section-head"><span class="muted">'+items.length+' titles</span><a class="secondary" href="/api/export" download>Export JSON</a></div>'+cards(items));}
function creditLinks(title,role){
 const names=(role==='actor'?title.cast:title.director)||[];
 const people=(role==='actor'?title.actorPeople:title.directorPeople)||[];
 return names.map((name,index)=>{
  const person=people[index];
  const href=person?.name===name&&person.id
   ? '#filmography/'+new URLSearchParams({id:person.id,role,name})
   : '#search/'+enc(role+': '+name);
  return '<a class="credit-link" href="'+esc(href)+'">'+esc(name)+'</a>';
 }).join(', ');
}
async function filmography(query){
 const request=serial,params=new URLSearchParams(query);
 const role=params.get('role'),id=params.get('id');
 const movies=await api('filmography?'+new URLSearchParams({role,id}));
 if(request!==serial)return;
 const label=role==='director'?'Directing':'Acting';
 set(heading(params.get('name')||'Filmography',label)+'<div id="credit-results"></div>');
 mountResults(content.querySelector('#credit-results'),movies,cards,{defaultOrder:'Credit order',emptyText:'No movie credits listed for this role.'});
}
async function details(id,refresh=false){const request=serial,d=await api('title/'+enc(id)+(refresh?'?refresh=1':'')),t=d.title,e=d.entry||{},sample=t.source==='demo';if(request!==serial)return;set('<button class="secondary" data-view="home">← Discover</button><div class="detail">'+poster(t,e.rating)+'<div><div class="eyebrow">'+kind(t)+' · '+esc(t.source==='demo'?'Sample title':t.source==='tmdb'?'TMDB':'Local title')+'</div><h1>'+esc(t.title)+'</h1><div class="meta-row"><span>'+dateText(t.date)+'</span>'+(t.runtime?'<span>'+t.runtime+' min</span>':'')+(t.seasons?'<span>'+t.seasons+' seasons</span>':'')+(t.status?'<span>'+esc(t.status)+'</span>':'')+'</div><div class="genres">'+(t.genres||[]).map(g=>'<a class="chip" href="'+esc(genreLink(g,t.type))+'">'+esc(g)+'</a>').join('')+'</div><p>'+esc(t.overview||'No synopsis available.')+'</p>'+(t.director?.length?'<p><strong>Director / creator:</strong> '+creditLinks(t,'director')+'</p>':'')+(t.cast?.length?'<p><strong>Cast:</strong> '+creditLinks(t,'actor')+'</p>':'')+'<div class="actions"><button class="primary" id="watch-btn" '+(sample?'disabled':'')+'>'+(e.watchlist?'✓ In watchlist':'＋ Watchlist')+'</button><button class="secondary" data-graph="'+esc(t.id)+'">◎ Explorer</button></div></div></div>'+(!sample?'<details id="extras" class="panel"></details>'+(t.type==='tv'?'<section class="panel" id="series"></section>':''):'')+(t.type==='movie'&&!sample?'<section id="dhakaflix" class="panel"></section>'+financePanel(t,d.finance,esc):'')+(sample?'<div class="notice">This is a fictional sample title. Connect TMDB or add a real title to save ratings.</div>':'')+(!d.released?'<div class="panel"><h2>Not yet released</h2><p class="muted">Release date: '+dateText(t.date)+'. Rating unlocks after release.</p></div>':ratingPanel(e,sample,t.type)));
 setAmbientLight(t.poster||t.backdrop,art[(t.art??t.title.length)%art.length]);
 if(!sample)mountExtras(content.querySelector('#extras'),t,api,esc);
 if(!sample&&t.type==='tv')mountSeries(content.querySelector('#series'),t,e,api,esc,toast,d.released);
 const availability=content.querySelector('#dhakaflix');
 if(availability)mountAvailability(availability,t,api,esc,toast);
 const values=document.querySelector('#financial-values');
 if(values)showFinancials(values,d,api,esc,refresh);
 document.querySelector('#refresh-finance')?.addEventListener('click',async()=>{toast('Refreshing reported figures…');try{await details(id,true);toast('Report checked');}catch(err){toast(err.message);}});
 document.querySelector('#watch-btn')?.addEventListener('click',async()=>{try{await api('entry/'+enc(id),{watchlist:!e.watchlist});toast(e.watchlist?'Removed from watchlist':'Added to watchlist');details(id);}catch(err){toast(err.message);}});
 if(d.released&&t.type!=='tv')bindRating(t,e,sample,api,toast,()=>details(id));
}
function openExplorer(query){
 const root=document.createElement('div');
 content.replaceChildren(root);
 return explore(root,query,{api,cards});
}
async function historyView(){
 const root=document.createElement('div');
 content.replaceChildren(root);
 return renderHistory(root,{api,esc,toast,submitQuery});
}
const lightingPresets=[['Subtle',15],['Original',defaultAmbientIntensity],['Vivid',75]];
let lightingSave=Promise.resolve();
function appearancePanel(theme){
 return '<section class="panel appearance"><div><h2>Appearance</h2><p class="muted">Choose a theme for CineVault.</p></div>'+
  '<div class="theme-choices">'+themes.map(({id,name,description})=>'<button data-theme-choice="'+id+'" aria-pressed="'+(id===theme)+'"><i aria-hidden="true"></i><strong>'+name+'</strong><small>'+description+'</small></button>').join('')+'</div>'+
  `<div class="lighting-desk">
    <div class="screening-room" aria-hidden="true"><div class="preview-screen">${scenery(0)}</div></div>
    <div class="lighting-controls">
      <div class="lamp-heading"><label for="ambient-switch">Ambient light</label><input id="ambient-switch" role="switch" type="checkbox"><small id="glass-permanent">Always on</small></div>
      <label class="material-color-row" for="material-color">Ambient color <span id="color-code"></span><input type="color" id="material-color"></label>
      <div class="lamp-level"><label for="ambient-intensity">Intensity</label><output for="ambient-intensity" id="ambient-value"></output></div>
      <input type="range" id="ambient-intensity" min="0" max="100" step="1">
      <div class="light-presets" role="group" aria-label="Intensity presets">${lightingPresets.map(([name,value])=>'<button type="button" data-intensity="'+value+'">'+name+'</button>').join('')}</div>
    </div>
  </div></section>`;
}
function bindAppearance(settings){
 const root=document.querySelector('.appearance');
 const slider=root.querySelector('#ambient-intensity'),value=root.querySelector('#ambient-value');
 const toggle=root.querySelector('#ambient-switch'),color=root.querySelector('#material-color');
 const buttons=[...root.querySelectorAll('[data-theme-choice]')],presets=[...root.querySelectorAll('[data-intensity]')];
 const state={...appearanceDefaults,...settings},saved={...state};
 function paint(){
  const {theme,enabled,percent}=applyAppearance(state);
  buttons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.themeChoice===theme)));
  toggle.checked=enabled;
  toggle.disabled=theme==='glass';
  slider.min=theme==='glass'?1:0;
  slider.disabled=!enabled;
  slider.value=percent;
  value.value=percent+'%';
  slider.setAttribute('aria-valuetext',value.value);
  color.value=state.materialColor;
  root.querySelector('#color-code').textContent=color.value.toUpperCase();
  presets.forEach(button=>{
   button.disabled=!enabled;
   button.setAttribute('aria-pressed',String(Number(button.dataset.intensity)===percent));
  });
  setAmbientLight(null,'#6277bd','#edb895');
 }
 function preview(key,next){
  state[key]=next;
  paint();
 }
 function commit(key,next){
  preview(key,next);
  lightingSave=lightingSave.then(async()=>{
   try{await api('settings',{[key]:next});saved[key]=next;}
   catch(e){if(root.isConnected && state[key]===next)preview(key,saved[key]);toast(e.message);}
  });
 }
 for(const button of buttons)button.onclick=()=>commit('theme',button.dataset.themeChoice);
 toggle.onchange=()=>commit(state.theme+'Ambient',toggle.checked);
 slider.oninput=()=>preview(state.theme+'Intensity',slider.valueAsNumber);
 slider.onchange=()=>commit(state.theme+'Intensity',slider.valueAsNumber);
 for(const button of presets)button.onclick=()=>commit(state.theme+'Intensity',Number(button.dataset.intensity));
 color.oninput=()=>preview('materialColor',color.value);
 color.onchange=()=>commit('materialColor',color.value);
 paint();
}
async function stats(){
 const root=document.createElement('div');
 content.replaceChildren(root);
 const library=await api('library');
 if(root.isConnected)statistics(root,library,{esc,cards});
}
async function settings(s){setRatingConfig(s.ratingSettings);set(heading('Settings','Manage your data sources and discovery preferences.')+appearancePanel(s.theme||'classic')+'<div class="settings-grid"><div class="panel"><h2>TMDB connection</h2><p class="muted">'+(s.configured?'A token is stored locally.':'No token configured. Get a free personal API read access token from TMDB.')+'</p><a class="chip" href="https://www.themoviedb.org/settings/api" target="_blank" rel="noreferrer">TMDB API settings</a><div class="field"><label for="token">API read access token (Bearer)</label><input id="token" type="password" placeholder="'+(s.configured?'Leave blank to keep existing token':'Paste your token')+'"></div><div class="field"><label for="region">Movie release region</label><input id="region" maxlength="2" value="'+esc(s.region)+'"></div><div class="actions"><button class="primary" id="save-settings">Save settings</button>'+(s.configured?'<button class="danger" id="disconnect">Disconnect</button>':'')+'</div></div><div class="panel"><h2>Preferred genres</h2><p class="muted">Used to suggest titles on Discover.</p><div class="genre-options">'+genres.map(g=>'<label><input type="checkbox" name="genre" value="'+esc(g)+'" '+(s.genres.includes(g)?'checked':'')+'>'+esc(g)+'</label>').join('')+'</div></div></div>'+ratingSettingsPanel());bindAppearance(s);bindRatingSettings(api,toast);document.querySelector('#save-settings').onclick=async()=>{const token=document.querySelector('#token').value,region=document.querySelector('#region').value.toUpperCase(),selected=[...document.querySelectorAll('[name=genre]:checked')].map(el=>el.value);try{await api('settings',{...(token?{token}:{}),region,genres:selected});toast('Settings saved');go('home');}catch(e){toast(e.message);}};document.querySelector('#disconnect')?.addEventListener('click',async()=>{await api('settings',{token:''});toast('TMDB disconnected');render();});}
function custom(){set(heading('Add a title','Create a manual entry when a title is not available online.')+'<form id="custom-form" class="panel form-width"><div class="field"><label>Title</label><input name="title" required maxlength="180"></div><div class="field"><label>Type</label><select name="type"><option value="movie">Movie</option><option value="tv">Series</option></select></div><div class="field"><label>Release date</label><input name="date" type="date"></div><div class="field"><label>Genres (comma-separated)</label><input name="genres" placeholder="Drama, Mystery"></div><div class="field"><label>Synopsis</label><textarea name="overview" rows="4"></textarea></div><button class="primary">Add to watchlist</button></form>');document.querySelector('#custom-form').onsubmit=async ev=>{ev.preventDefault();try{const t=await api('custom',Object.fromEntries(new FormData(ev.target)));toast('Title added');go('title/'+enc(t.id));}catch(e){toast(e.message);}};}
let submittedQuery;
function submitQuery(q){
 submittedQuery=q;
 go('search/'+enc(q));
}
async function search(q){
 const record=submittedQuery===q;
 submittedQuery=undefined;
 const request=serial,list=await (record?api('search',{q}):api('search?q='+enc(q)));
 if(request!==serial)return;
 set(heading('Search results','Showing matches for “'+q+'”')+'<div id="search-results"></div>');
 const results=content.querySelector('#search-results');
 mountResults(results,list,cards,{defaultOrder:'Relevance',emptyText:'No matching titles found.'});
 const key=value=>value.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 const exact=list.filter(t=>key(t.title)===key(q));
 const film=exact.length===1?exact[0]:list.length===1?list[0]:null;
 if(film?.type==='movie'&&film.source!=='demo'&&film.date){
  const panel=document.createElement('section');
  panel.className='panel';
  results.before(panel);
  mountAvailability(panel,film,api,esc,toast);
 }
 results.addEventListener('click',async ev=>{
  const card=ev.target.closest('[data-title]');
  if(!card)return;
  ev.stopPropagation();
  const id=card.dataset.title;
  try{await api('history',{q,id});}catch(e){toast(e.message);}
  if(request===serial)go('title/'+enc(id));
 });
}
let serial=0;async function render(){const seq=++serial,route=location.hash.slice(1)||'home',split=route.indexOf('/'),view=split<0?route:route.slice(0,split),arg=split<0?'':decodeURIComponent(route.slice(split+1));document.querySelectorAll('.sidebar [data-view]').forEach(el=>el.classList.toggle('active',el.dataset.view===(view==='graph'?'explore':view)));document.querySelector('#breadcrumb').textContent=({home:'Discover',flix:'DhakaFlix',library:'My library',title:'Title details',graph:'Explorer',custom:'Add title',explore:'Explorer',history:'History',boxoffice:'History',seating:'Seat planner'}[view]||view.charAt(0).toUpperCase()+view.slice(1));setAmbientLight();set('<div class="loading">Loading…</div>');try{await lightingSave;const cfg=await api('settings');if(seq!==serial)return;applyAppearance({...appearanceDefaults,...cfg});setRatingConfig(cfg.ratingSettings);if(view==='home')await home();else if(view==='flix'){set('<div id="flix"></div>');browseFlix(content.firstElementChild,api,esc,toast);}else if(['library','watchlist','rankings'].includes(view))await library(view);else if(view==='title')await details(arg);else if(view==='filmography')await filmography(route.slice(split+1));else if(view==='graph')await openExplorer(new URLSearchParams({focus:arg}));else if(view==='explore')await openExplorer(split<0?'':route.slice(split+1));else if(view==='seating')await renderSeating(content,api,toast);else if(view==='history'||view==='boxoffice')await historyView();else if(view==='stats')await stats();else if(view==='settings')await settings(cfg);else if(view==='custom')custom();else if(view==='search')await search(arg);else go('home');}catch(e){if(seq===serial)set('<div class="panel"><h2>Unable to load</h2><p class="muted">'+esc(e.message)+'</p><button class="secondary" data-view="home">Back to Discover</button></div>');}window.scrollTo(0,0);}
document.addEventListener('click',ev=>{const el=ev.target.closest('[data-view],[data-title],[data-graph]');if(!el)return;if(el.dataset.view)go(el.dataset.view);else if(el.dataset.graph)go('graph/'+enc(el.dataset.graph));else if(el.dataset.title)go('title/'+enc(el.dataset.title));});
document.querySelector('#search-form').onsubmit=ev=>{ev.preventDefault();const q=document.querySelector('#search').value.trim();if(q)submitQuery(q);};
window.addEventListener('hashchange',render);render();
