import {renderVersions} from './dhakaflix.js';
import {attachScores} from './tv-ratings.js';
import {ratingLabel} from './rating-ui.js';

export function mountSeries(root,title,entry,api,esc,toast,released){
 const id=encodeURIComponent(title.id); 
 let level='episode',detail=false,loading=false;
 let season=1,episode=1,revision=0,scores=[],episodes=[],files,problem='';
 const $=q=>root.querySelector(q);
 root.innerHTML=`<div class="panel-head"><h2>Seasons & episodes</h2><small data-save-state class="muted">Auto-save</small><button class="secondary" data-refresh>Refresh</button></div>
 <div class="tv-select"><label>Season<select id="tv-season"></select></label><label>Episode<select id="tv-episode"></select></label></div>
 <div id="tv-scores"></div><details data-notes></details><h3>DhakaFlix · Selected episode</h3><div id="tv-files"></div>`;
 const controls=attachScores(root,title,entry,api,esc,toast,groups=>{
  if(groups)scores=groups;
  if(!loading){
   selectors();
   const panel=$('#tv-scores');
   if(panel.contains(document.activeElement)&&document.activeElement.matches('input')){
    const preview=document.createElement('div');
    paint(preview);
    for(const selector of ['.tv-tabs','.tv-tools'])panel.querySelector(selector).replaceWith(preview.querySelector(selector));
   }else paint();
  }
 });
 if(!released){$('[data-notes]').hidden=true;$('[data-save-state]').hidden=true;}
 function paint(target=$('#tv-scores')){
  if(loading||!released)return;
  controls.draw(target,scores,season,episode,level,detail,(next,expanded)=>{
   level=next;
   detail=expanded??(next==='season'&&!!scores.find(g=>g.season===season)?.scores);
   paint();
  },(kind,n)=>{
   if(kind==='S'){season=n;episode=1;level='season';load();}
   else{episode=n;level='episode';draw();}
  });
 }
 function select(el,nums,current,label,max,change){
  const options=[...new Set([...nums,current])].sort((a,b)=>a-b);
  el.innerHTML=options.map(n=>'<option value="'+n+'">'+esc(label(n))+'</option>').join('')+'<option value="other">Enter number…</option>';
  el.value=String(current);
  el.onchange=()=>{
   const n=el.value==='other'?Number(prompt('Enter a number from 1 to '+max)):Number(el.value);
   if(!Number.isInteger(n)||n<1||n>max){el.value=String(current);return;}
   change(n);
  };
 }
 function selectors(){
  const group=scores.find(s=>s.season===season);
  const seasonNums=Array.from({length:Math.min(title.seasons||0,999)},(_,i)=>i+1);
  select($('#tv-season'),[...seasonNums,...(files?.seasons||[]),...scores.map(x=>x.season)],season,n=>'Season '+n+' · '+ratingLabel(scores.find(s=>s.season===n)?.rating),999,n=>{season=n;episode=1;level='season';load();});
  const eps=[...episodes.map(x=>x.number),...(files?.versions||[]).map(x=>x.episode),...Object.keys(group?.episodes||{}).map(Number)];
  select($('#tv-episode'),eps,episode,n=>'E'+n+' · '+(episodes.find(x=>x.number===n)?.name||'Episode '+n)+' · '+ratingLabel(group?.episodes[n]),9999,n=>{episode=n;level='episode';draw();});
 }
 function draw(){selectors();paint();showFiles();}
 function showFiles(){
  const panel=$('#tv-files');
  if(problem)panel.textContent=problem;
  else if(!files)panel.textContent='Checking DhakaFlix…';
  else renderVersions(panel,{...files,versions:files.versions.filter(x=>x.episode===episode)},api,esc,toast);
 }
 async function load(refresh=false){
  const rev=++revision,query='?id='+id+'&season='+season;
  loading=true;files=null;episodes=[];problem='';
  $('#tv-scores').textContent='Loading season…';
  $('#tv-files').replaceChildren();
  $('#tv-episode').disabled=true;
  const lookup=api('dhakaflix'+query+(refresh?'&refresh=1':'')).catch(e=>({error:e.message}));
  await controls.settled();
  const data=await api('series'+query).catch(e=>{toast(e.message);return {episodes:[],seasons:scores};});
  if(rev!==revision||!root.isConnected)return;
  loading=false;episodes=data.episodes;scores=data.seasons;
  detail=!!scores.find(g=>g.season===season)?.scores;
  $('#tv-scores').replaceChildren();
  $('#tv-episode').disabled=false;
  draw();
  const result=await lookup;
  if(rev!==revision||!root.isConnected)return;
  if(result.error)problem=result.error;
  else files=result;
  selectors();showFiles();
 }
 $('[data-refresh]').onclick=()=>load(true);
 load();
}

export function mountExtras(root,title,api,esc){
 const link=(url,label)=>'<a class="chip" target="_blank" rel="noreferrer" href="'+esc(url)+'">'+esc(label)+' ↗</a>';
 const search=(q,spotify=false)=>link((spotify?'https://open.spotify.com/search/':'https://www.youtube.com/results?search_query=')+encodeURIComponent(q),spotify?'Search Spotify':'Search YouTube');
 const query=title.title+' '+(title.date?.slice(0,4)||'');
 root.innerHTML='<summary>Trailers & soundtracks</summary><div></div>';
 root.ontoggle=async()=>{
  if(!root.open)return;
  root.ontoggle=null;
  const panel=root.querySelector('div');
  panel.textContent='Checking releases…';
  const data=await api('extras?id='+encodeURIComponent(title.id)).catch(()=>({albums:[],trailers:[],partial:true}));
  panel.innerHTML='<h3>Trailers</h3><div class="actions">'+data.trailers.map(v=>link(v.url,'▶ '+v.title)).join('')+search(query+' official trailer')+'</div>'+
   '<h3>Soundtrack releases · possible matches</h3>'+data.albums.map(a=>'<div class="flix-row"><div><strong>'+esc(a.name)+'</strong><small>'+esc(a.artist)+' · '+esc(a.date)+'</small></div><div class="actions">'+
    link(a.url,'Album links')+(a.spotify?link(a.spotify,'▶ Spotify'):search(a.name+' '+a.artist,true))+(a.youtube?link(a.youtube,'▶ YouTube'):search(a.name+' '+a.artist))+'</div></div>').join('')+
   (!data.albums.length?'<div class="actions">'+search(query+' soundtrack',true)+search(query+' soundtrack')+'</div>':'')+
   (data.partial?'<p class="muted">Some release information is unavailable.</p>':'');
 };
}
