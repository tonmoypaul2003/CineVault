import {ratingLabel} from './rating-ui.js';

const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',maximumFractionDigits:2});
export const money=n=>n>0?usd.format(n):'Not reported';
function estimateValue(n){
 const unit=n>=1e7?1e7:1e5;
 return '₹'+(n/unit).toLocaleString('en-IN',{maximumFractionDigits:2})+(unit===1e7?' Cr':' L');
}
export function financials(title,estimate){
 const field=k=>{
  if(title[k]>0)return {label:money(title[k]),amount:title[k],currency:'USD'};
  if(estimate?.currency==='INR'&&estimate[k]>0)return {label:estimateValue(estimate[k]),amount:estimate[k],currency:'INR'};
  return {label:'Not reported'};
 };
 const budget=field('budget'),revenue=field('revenue');
 const comparable=budget.amount&&revenue.amount&&budget.currency===revenue.currency;
 return {budget,revenue,ratio:comparable?(revenue.amount/budget.amount).toFixed(2)+'×':'—'};
}
function figure(field,estimate,esc){
 const link=field.currency==='INR'&&/^https:\/\/www\.sacnilk\.com\/movie\//.test(estimate.url)?
  '<a class="estimate" target="_blank" rel="noreferrer" href="'+esc(estimate.url)+'" title="Checked '+esc(new Date(estimate.observedAt).toLocaleString())+'">Sacnilk estimate ↗</a>':'';
 return '<strong>'+field.label+'</strong>'+link;
}
export function financePanel(title,history,esc){
 const rows=history.map(x=>'<tr><td>'+esc(new Date(x.observed_at).toLocaleString())+'</td><td>'+money(x.budget)+'</td><td>'+money(x.revenue)+'</td></tr>').join('');
 return `<section class="panel" id="finance-panel">
  <div class="panel-head"><div><h2>Budget &amp; box office</h2><p class="muted">TMDB in USD · Sacnilk estimates in INR when available</p></div>
  ${title.source==='tmdb'?'<button class="secondary" id="refresh-finance">↻ Refresh report</button>':''}</div>
  <div class="stat-grid" id="financial-values"></div>
  <p class="muted">Gross is ticket revenue before costs and theater deductions. The ratio requires matching currencies.</p>
  ${rows?'<h3>TMDB report history · USD</h3><div class="report-table"><table><thead><tr><th>Observed at</th><th>Budget</th><th>Gross</th></tr></thead><tbody>'+rows+'</tbody></table></div>':''}
 </section>`;
}
async function supplement(title,api,refresh){
 if(title.source!=='tmdb'||title.type!=='movie'||(title.budget&&title.revenue))return null;
 return api('estimate?id='+encodeURIComponent(title.id)+(refresh?'&refresh=1':''));
}
export async function showFinancials(root,data,api,esc,refresh){
 function draw(estimate){
  const f=financials(data.title,estimate);
  root.innerHTML='<div class="stat">Production budget'+figure(f.budget,estimate,esc)+'</div>'+
   '<div class="stat">Worldwide gross'+figure(f.revenue,estimate,esc)+'</div>'+
   '<div class="stat">Gross / budget<strong>'+f.ratio+'</strong></div>';
 }
 draw(data.estimate);
 const estimate=await supplement(data.title,api,refresh).catch(()=>null);
 if(root.isConnected&&estimate)draw(estimate);
}

export async function renderHistory(root,{api,esc,toast,submitQuery}){
 const records=await api('history');
 if(!root.isConnected)return;
 const dates=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
 root.innerHTML=`<div class="section-head history-heading"><h1>History</h1>
  <button class="danger" id="clear-history" ${records.length?'':'disabled'}>Clear history</button></div>
  <p class="subtitle">Your recent searches and the titles you chose. Clearing history keeps your library, watchlist, ratings and reviews.</p>
  ${records.length?`<div class="panel report-table history-table"><table>
   <thead><tr><th>Title / search</th><th>Budget</th><th>Worldwide gross</th><th>My rating</th><th>Searched</th></tr></thead>
   <tbody>${records.map(({title,query,rating,searched_at})=>{
    const button=title?'<button class="table-link" data-title="'+esc(title.id)+'">'+esc(title.title)+'</button>':'';
    const meta=title?[title.date?.slice(0,4),title.type==='tv'?'Series':'Movie'].filter(Boolean).join(' · '):'';
    return '<tr><td>'+button+(meta?'<span class="history-meta">'+esc(meta)+'</span>':'')+
      '<a href="#search/'+encodeURIComponent(query)+'" class="repeat-search" title="Search again">⌕ '+esc(query)+'</a></td>'+
      '<td></td><td></td><td>'+ratingLabel(rating)+'</td><td>'+esc(dates.format(new Date(searched_at)))+'</td></tr>';
   }).join('')}</tbody></table></div><p class="muted">Dollar amounts are in USD. Sacnilk estimates use Indian rupees. Cr means crore and L means lakh.</p>`:
   '<div class="empty">Search for a movie or series to start your history.</div>'}`;
 root.querySelectorAll('.repeat-search').forEach((link,i)=>link.onclick=event=>{
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  submitQuery(records[i].query);
 });
 root.querySelector('#clear-history').onclick=async()=>{
  if(!confirm('Clear search history? Your ratings, reviews, watched dates and watchlist will stay in your library.'))return;
  try{
   await api('history/clear',{});
   document.querySelector('#search').value='';
   root.replaceChildren();
   toast('Search history cleared. Your library is unchanged.');
   await renderHistory(root,{api,esc,toast,submitQuery});
  }catch(e){toast(e.message);}
 };
 const rows=[...root.querySelectorAll('tbody tr')];
 const jobs=new Map();
 records.forEach(({title,estimate},i)=>{
  const row=rows[i];
  if(title?.type!=='movie'){row.cells[1].textContent=row.cells[2].textContent='—';return;}
  function draw(t,source){
   const f=financials(t,source);
   row.cells[1].innerHTML=figure(f.budget,source,esc);
   row.cells[2].innerHTML=figure(f.revenue,source,esc);
  }
  draw(title,estimate);
  if(title.source!=='tmdb'||(title.budget&&title.revenue))return;
  if(!jobs.has(title.id))jobs.set(title.id,{title,callbacks:[]});
  jobs.get(title.id).callbacks.push(draw);
 });
 // Search responses contain basic metadata. Resolve only the films in history.
 const queue=[...jobs.values()];
 async function worker(){
  while(queue.length&&rows[0]?.isConnected){
   const {title,callbacks}=queue.shift();
   try{
    const film=title.financeObserved?title:(await api('title/'+encodeURIComponent(title.id))).title;
    if(!rows[0].isConnected)return;
    const report=await supplement(film,api,false);
    for(const draw of callbacks)draw(film,report);
   }catch{/* Keep the cached amounts when providers are unavailable. */}
  }
 }
 await Promise.all([worker(),worker()]);
}
