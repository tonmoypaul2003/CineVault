import {base,currentRatingConfig,ratingLabel,scaledRating} from './rating-ui.js';

const value=n=>n==null?'':Number(scaledRating(n).toFixed(4));
const mean=a=>a.length?a.reduce((sum,n)=>sum+n,0)/a.length:null;

export function ratingStats(groups,season){
 const seasons=groups.filter(g=>g.rating!=null).map(g=>[g.season,g.rating]);
 const episodes=Object.entries(groups.find(g=>g.season===season)?.episodes||{});
 function bars(label,items,prefix){
  const avg=mean(items.map(([,score])=>score));
  return '<div class="tv-chart"><small>'+label+' · '+items.length+' rated'+(avg==null?'':' · Mean '+ratingLabel(avg))+'</small><div>'+
   items.map(([n,score])=>`<button data-jump="${prefix}" data-num="${n}" aria-label="${prefix}${n} · ${ratingLabel(score)}"><b>${value(score)}</b><i style="height:${2+score*4}px"></i>${prefix}${n}</button>`).join('')+'</div></div>';
 }
 return bars('Seasons',seasons,'S')+bars('Season '+season+' episodes',episodes,'E');
}

export function attachScores(root,title,entry,api,esc,toast,update){
 const config=currentRatingConfig(),scale=config.scale;
 let pending=Promise.resolve(),count=0,failed=false;
 const status=root.querySelector('[data-save-state]');
 const notes=root.querySelector('[data-notes]');
 notes.innerHTML='<summary>Review & watched date</summary><div class="field"><textarea aria-label="Private series review" rows="3" placeholder="Private review">'+esc(entry.review||'')+'</textarea><input type="date" aria-label="Date watched" max="'+new Date().toLocaleDateString('sv-SE')+'" value="'+esc(entry.watched_date||'')+'"></div>';
 const endpoint='entry/'+encodeURIComponent(title.id);
 notes.querySelector('textarea').onchange=e=>save(endpoint,{review:e.target.value});
 notes.querySelector('input').onchange=e=>save(endpoint,{watched_date:e.target.value||null});
 function save(path,body){
  if(!count)failed=false;
  count++;status.textContent='Saving…';
  pending=pending.then(async()=>{
   const data=await api(path,body);
   const result=data.entry||data;
   Object.assign(entry,result);
   if(!root.isConnected)return;
   if(document.activeElement!==notes.querySelector('input'))notes.querySelector('input').value=result.watched_date||'';
   const poster=document.querySelector('.detail .poster');
   if(poster){
    poster.querySelector('.badge')?.remove();
    if(entry.rating!=null){
     const badge=document.createElement('span');
     badge.className='badge';badge.textContent='★ '+ratingLabel(entry.rating);poster.append(badge);
    }
   }
   update(data.seasons);
  }).catch(e=>{failed=true;toast(e.message);}).finally(()=>{
   if(!--count)status.textContent=failed?'Save failed · retry':'✓ Saved';
  });
 }
 function draw(panel,groups,season,episode,level,detail,onLevel,jump){
  const group=groups.find(s=>s.season===season);
  const details=group?.scores||{};
  const num=level==='episode'?episode:0;
  const series=level==='series',seasonMode=level==='season';
  const selected=series?entry.rating:seasonMode?group?.rating:group?.episodes[episode];
  const override=series?entry.mode:seasonMode?group?.direct!=null||group?.scores:selected!=null;
  const tabs=[['episode','E'+episode,group?.episodes[episode]],['season','S'+season,group?.rating],['series','Series',entry.rating]];
  const part={id:title.id,season,episode:num};
  function control(key,label,n){
   const val=value(n);
   const stars=config.style==='stars';
   const total=scale===5?5:10;
   const track=stars?'<div class="tv-stars">'+Array.from({length:total},(_,i)=>'<button aria-label="'+label+' '+(i+1)*scale/total+'" data-star="'+(i+1)*scale/total+'" class="'+(n!=null&&n>=10*(i+1)/total?'lit':'')+'">★</button>').join('')+'</div>':
    `<input type="range" aria-label="${label} slider" min="0" max="${scale}" step="${scale/100}" value="${val===''?0:val}">`;
   return `<div class="tv-line" data-key="${key}"><span>${label}</span>${track}<input aria-label="${label} score" type="number" min="0" max="${scale}" step="any" placeholder="—" value="${val}"></div>`;
  }
  const detailed=seasonMode&&detail;
  const note=series?(entry.mode?'Direct score':'Mean of rated seasons'):seasonMode?(detailed?Object.keys(details).length+' / '+base.length+' criteria · Weighted score':group?.direct!=null?'Direct score':'Mean of rated episodes'):'Episode '+episode;
  panel.innerHTML='<div class="tv-tabs">'+tabs.map(([key,label,n])=>`<button data-level="${key}" aria-pressed="${key===level}">${label} <strong>${ratingLabel(n)}</strong></button>`).join('')+'</div>'+
   '<div class="tv-tools"><small>'+note+' · out of '+scale+'</small>'+
   (seasonMode?'<button class="chip" data-toggle>'+(detailed?'Quick rating':'Detailed rating')+'</button>':'')+
   (override?'<button class="chip" data-clear>Clear rating</button>':selected!=null?'<button class="chip" data-reset>Clear '+(series?'series':'season')+' ratings…</button>':'')+'</div>'+
   (detailed?base.map(([key,label])=>control(key,label+' · '+config.weights[key]+'%',details[key])).join(''):control('score',series?'Series':seasonMode?'Season '+season:'Episode '+episode,selected))+
   (series?ratingStats(groups,season):'');
  for(const btn of panel.querySelectorAll('[data-level]'))btn.onclick=()=>onLevel(btn.dataset.level);
  for(const btn of panel.querySelectorAll('[data-jump]'))btn.onclick=()=>jump(btn.dataset.jump,+btn.dataset.num);
  const toggle=panel.querySelector('[data-toggle]');
  if(toggle)toggle.onclick=()=>onLevel('season',!detail);
  const clear=panel.querySelector('[data-clear]');
  if(clear)clear.onclick=()=>{
   const message=series?'Clear your direct series rating and use the season average? Season and episode ratings will stay.':
    seasonMode?'Clear the direct rating and any detailed scores for season '+season+'? Episode ratings will stay.':
    'Clear the rating for season '+season+', episode '+episode+'?';
   if(!confirm(message))return;
   if(series)save(endpoint,{clearRating:true});
   else save('series',{...part,score:null});
  };
  const reset=panel.querySelector('[data-reset]');
  if(reset)reset.onclick=()=>{
   const scope=series?'all seasons of this series':'season '+season;
   if(confirm('Delete every season and episode score in '+scope+'? This cannot be undone. Your review, watched date and watchlist will stay.'))
    save('series',{id:title.id,season,reset:series?'series':'season'});
  };
  const draft=Object.fromEntries(Object.entries(details).map(([k,v])=>[k,value(v)]));
  for(const row of panel.querySelectorAll('[data-key]')){
   const number=row.querySelector('[type=number]'),slider=row.querySelector('[type=range]');
   function commit(n){
    if(!Number.isFinite(n)||n<0||n>scale){toast('Enter a score from 0 to '+scale);return;}
    if(detailed){
     draft[row.dataset.key]=n;
     save('series',{...part,scores:{...draft}});
    }else if(series)save(endpoint,{mode:'quick',quick:n});
    else save('series',{...part,score:n});
   }
   number.onchange=()=>{
    if(slider&&number.validity.valid&&number.value!=='')slider.value=number.value;
    commit(number.valueAsNumber);
   };
   number.onkeydown=e=>{if(e.key==='Enter')number.blur();};
   if(slider){
    slider.oninput=()=>number.value=slider.value;
    slider.onchange=()=>commit(slider.valueAsNumber);
   }
   for(const btn of row.querySelectorAll('[data-star]'))btn.onclick=()=>commit(+btn.dataset.star);
  }
 }
 return {draw,settled:()=>pending};
}
