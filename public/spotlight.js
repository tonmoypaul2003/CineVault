import {setAmbientLight} from './themes.js';

export function spotlightSelection(data){
 const trending=data.sections.find(s=>s.title==='Trending now');
 const movies=list=>[...new Map(list.filter(t=>t.type==='movie').map(t=>[t.id,t])).values()].slice(0,6);
 const top=movies(trending?.items||[]);
 if(top.length)return {slides:top,label:'Trending this week'};
 return {slides:movies(data.sections.flatMap(s=>s.items)),label:data.mode==='demo'?'Fictional preview':'Featured movies'};
}

// Original decorative scenery for entries without artwork.
const palettes=[['#101936','#6277bd','#edb895'],['#0e1d35','#245575','#81d1cf'],['#231430','#8f4e71','#ffc590'],['#100f26','#353871','#aaa2ff'],['#10232a','#3a7469','#daf1b6'],['#291932','#a25045','#ffcf7b']];
export function scenery(i){
 const [sky,glow,sun]=palettes[i%palettes.length];
 const id='scenery'+i,x=820+i%3*90,y=145+(i%2)*35;
 const stars=Array.from({length:86},(_,j)=>'<circle cx="'+(j*167%1200)+'" cy="'+(j*j*117%243)+'" r="'+(j%4===0?1.35:.75)+'"/>').join('');
 const ridges=[0,1,2,3].map(n=>{
  const points=Array.from({length:41},(_,k)=>k*30+','+(270+39*n+Math.round((48-n*6)*Math.sin(k*.34+i+n)+21*Math.cos(k*1.83+n)))).join(' ');
  return '<polygon points="0,480 '+points+' 1200,480" fill="'+sky+'" opacity="'+(.32+.18*n)+'"/>';
 }).join('');
 return `<svg class="scene" aria-hidden="true" viewBox="0 0 1200 480" preserveAspectRatio="xMaxYMid slice">
  <defs><radialGradient id="${id}" cx="${x/12}%" cy="52%" r="64%"><stop stop-color="${sun}"/><stop offset=".42" stop-color="${glow}"/><stop offset="1" stop-color="${sky}"/></radialGradient></defs>
  <rect width="1200" height="480" fill="url(#${id})"/>
  <g fill="white" opacity=".56">${stars}</g>
  <circle cx="${x}" cy="${y}" r="96" fill="${sun}" opacity=".1"/>
  <circle cx="${x}" cy="${y}" r="72" fill="${sun}"/>
  <ellipse cx="${x}" cy="${y}" rx="175" ry="17" stroke="${sun}" stroke-width="3" fill="none" transform="rotate(-22 ${x} ${y})" opacity=".67"/>
  ${ridges}</svg>`;
}

export function mountSpotlight(root,data,esc){
 const {slides,label}=spotlightSelection(data);
 if(!slides.length){root.innerHTML='<h1>Discover</h1><p class="muted">No movies to feature right now. Check your TMDB connection in Settings.</p>';return;}
 root.setAttribute('aria-label','Movie spotlight');
 root.setAttribute('aria-roledescription','carousel');
 root.className='spotlight';
 root.innerHTML=slides.map((t,i)=>`<article class="feature" aria-label="${i+1} of ${slides.length}" aria-hidden="${i!==0}" ${i?'inert':''}>
   ${scenery(i)}
   ${t.backdrop?'<img class="feature-art" alt="" src="'+esc(t.backdrop)+'" fetchpriority="'+(i?'low':'high')+'">':''}
   <div class="feature-copy">
    <div class="feature-kicker"><strong>Spotlight</strong><span>${label}</span></div>
    <h1>${esc(t.title)}</h1>
    <div class="feature-tags">${[t.date?.slice(0,4),...t.genres.slice(0,3)].filter(Boolean).map(g=>'<span>'+esc(g)+'</span>').join('')}</div>
    <p>${esc(t.overview||'')}</p>
    <div class="actions"><button class="primary" data-title="${esc(t.id)}">View details</button><button class="secondary" data-graph="${esc(t.id)}">◎ Explorer</button></div>
   </div>
  </article>`).join('')+(slides.length>1?`<div class="slide-controls">
    <button aria-label="Previous movie" data-prev>‹</button>
    <div class="slide-dots">${slides.map((t,i)=>'<button aria-label="Show '+esc(t.title)+'" aria-pressed="'+(i===0)+'"></button>').join('')}</div>
    <button aria-label="Next movie" data-next>›</button>
    <button data-play></button>
   </div>`:'');
 for(const img of root.querySelectorAll('img'))img.onerror=()=>img.remove();
 function light(i){
  const [,glow,sun]=palettes[i%palettes.length];
  setAmbientLight(slides[i].backdrop||slides[i].poster,glow,sun);
 }
 light(0);
 if(slides.length<2)return;
 const panels=[...root.querySelectorAll('.feature')],dots=[...root.querySelectorAll('.slide-dots button')];
 const play=root.querySelector('[data-play]');
 let index=0,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,timer;
 function schedule(){
  clearTimeout(timer);
  play.textContent=paused?'▶':'Ⅱ';
  play.setAttribute('aria-label',paused?'Play slideshow':'Pause slideshow');
  if(!paused)timer=setTimeout(()=>{
   if(!root.isConnected)return;
   if(document.hidden||root.querySelector('.feature:focus-within'))schedule();
   else show(index+1);
  },7000);
 }
 function show(i){
  index=(i+slides.length)%slides.length;
  light(index);
  panels.forEach((panel,j)=>{
   panel.inert=j!==index;
   panel.setAttribute('aria-hidden',String(j!==index));
   dots[j].setAttribute('aria-pressed',String(j===index));
  });
  schedule();
 }
 dots.forEach((dot,i)=>dot.onclick=()=>show(i));
 root.querySelector('[data-next]').onclick=()=>show(index+1);
 root.querySelector('[data-prev]').onclick=()=>show(index-1);
 play.onclick=()=>{paused=!paused;schedule();};
 schedule();
}
