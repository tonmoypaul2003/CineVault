import {currentRatingConfig,ratingLabel} from './rating-ui.js';
import {genreLink} from './explorer.js';

export function summarize(library){
 const rated=library.filter(x=>x.entry.rating!=null);
 const genres=new Map(),years=new Map(),bins=Array(10).fill(0);
 let sum=0,series=0;
 for(const {title,entry} of library){
  if(entry.watched_date){
   const [year,month]=entry.watched_date.split('-');
   if(!years.has(year))years.set(year,Array(12).fill(0));
   years.get(year)[+month-1]++;
  }
  if(entry.rating==null)continue;
  if(title.type==='tv')series++;
  sum+=entry.rating;
  bins[Math.max(0,Math.ceil(entry.rating)-1)]++;
  for(const name of new Set(title.genres)){
   const key=name.toLowerCase();
   const g=genres.get(key)||{name,count:0,sum:0,type:title.type};
   if(title.type==='movie')g.type='movie';
   g.count++;g.sum+=entry.rating;genres.set(key,g);
  }
 }
 return {rated,series,movies:rated.length-series,watchlist:library.filter(x=>x.entry.watchlist).length,
  average:rated.length?sum/rated.length:null,bins,years,
  genres:[...genres.values()].sort((a,b)=>b.count-a.count||b.sum-a.sum)};
}

const colors=['#e7b36a','#76c9bb','#a59bea','#eb947a','#84b9ed','#cf8dbd'];
const months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
function columns(counts,labels,description){
 const max=Math.max(1,...counts);
 return '<div class="stat-columns">'+counts.map((count,i)=>{
  const tooltip=description(i)+' · '+count+(count===1?' title':' titles');
  return `<div class="stat-column" title="${tooltip}" aria-label="${tooltip}">
   <div><i style="height:${100*count/max}%">${count?'<b>'+count+'</b>':''}</i></div><span>${labels[i]}</span>
  </div>`;
 }).join('')+'</div>';
}

export function statistics(root,library,{esc,cards}){
 const {rated,series,movies,watchlist,average,bins,years,genres}=summarize(library);
 const scale=currentRatingConfig().scale;
 const split=rated.length?movies/rated.length*100:0;
 const labels=bins.map((_,i)=>(i+1)*scale/10);
 const list=genres.map((g,i)=>`<a class="genre-row" href="${esc(genreLink(g.name,g.type))}">
   <span>${esc(g.name)}</span>
   <span class="genre-meter"><i style="background:${colors[i%colors.length]};width:${100*g.count/genres[0].count}%"></i></span>
   <strong>${g.count}</strong><span>${ratingLabel(g.sum/g.count)}</span></a>`).join('');
 root.innerHTML=`<section class="statistics">
  <div class="section-head"><h1>Statistics</h1><button class="secondary" data-view="library">My library</button></div>
  <div class="stats-overview">
   <div class="collection-chart">
    <div class="rating-ring" style="--split:${split}%;--remainder:${rated.length?colors[2]:'var(--border)'}">
     <div><strong>${rated.length}</strong><span>Rated titles</span></div>
    </div>
    <div class="rating-key">
     <div><i></i>Movies <strong>${movies}</strong></div>
     <div><i></i>Series <strong>${series}</strong></div>
     <div>Watchlist <strong>${watchlist}</strong></div>
    </div>
   </div>
   <div class="activity">
    <div class="section-head"><h2>Watched by month</h2>
    <select aria-label="Viewing year">${[...years.keys()].sort().reverse().map(y=>'<option>'+esc(y)+'</option>').join('')}</select></div>
    <div class="activity-chart"></div>
   </div>
  </div>
  <div class="stats-breakdown">
   <div class="genre-stats">
    <h2>Genres you rate</h2>
    ${list?'<div class="genre-row legend"><span>Genre</span><span></span><span>Titles</span><span>Average</span></div>'+list:'<p class="muted">Rate a title with genres to see the breakdown.</p>'}
   </div>
   <div class="score-stats">
    <h2>Rating distribution</h2>
    ${rated.length?`<p><strong>${ratingLabel(average)}</strong> average rating</p>
    ${columns(bins,labels,i=>(i?'Over '+labels[i-1]:'0')+' to '+labels[i])}
    <p class="muted">Each column counts ratings up to the score shown.</p>`:
    '<p class="muted">Save a rating to start tracking your scores.</p><button class="primary" data-view="home">Discover movies</button>'}
   </div>
  </div>
  ${rated.length?'<div class="section-head"><h2>Highest rated</h2><button class="table-link" data-view="rankings">All rankings</button></div>'+cards([...rated].sort((a,b)=>b.entry.rating-a.entry.rating).slice(0,6)):''}
 </section>`;
 const select=root.querySelector('.activity select');
 select.hidden=!years.size;
 function draw(){
  const counts=years.get(select.value);
  root.querySelector('.activity-chart').innerHTML=counts?
   columns(counts,months,i=>months[i]+' '+select.value):
   '<p class="muted">Add a watched date to see your monthly viewing history.</p>';
 }
 select.onchange=draw;
 draw();
}
