// Keep public INR estimates separate from reported USD amounts and their history.
const key=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const plain=html=>html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')
 .replace(/<[^>]*>/g,' ').replace(/&amp;/gi,'&').replace(/&nbsp;|&#160;/gi,' ')
 .replace(/&#8377;|&#x20b9;/gi,'₹').replace(/&#39;|&apos;/gi,"'").replace(/\s+/g,' ').trim();

export function parseReport(html,title){
 const name=plain(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]||'');
 const match=name.match(/^(.+?)\s+\((\d{4})\) Box Office Collection.*\|\s*Sacnilk$/i);
 const heading=plain(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]||'');
 if(!match||!key(title.title)||key(match[1])!==key(title.title)||key(heading)!==key(title.title)||match[2]!==title.date.slice(0,4))return null;
 const text=plain(html);
 const summary=text.match(/Quick Stats (.{1,450}?)(?: Tags | Release Status:| Box office so far )/i)?.[1]||'';
 const report=text.match(/Box office so far Worldwide gross (?:·\s*\d+\s+days?\s*)?₹([\d,.]+)\s*(Cr|L)\b/i);
 const amount=m=>{
  if(!m)return null;
  const n=Number(m[1].replaceAll(',',''))*(m[2].toLowerCase()==='cr'?1e7:1e5);
  return n>0&&Number.isSafeInteger(Math.round(n))?Math.round(n):null;
 };
 const budget=amount(summary.match(/\bBudget:\s*₹([\d,.]+)\s*(Cr|L)\b/i));
 const gross=amount(report);
 const total=amount(summary.match(/Total Gross:\s*₹([\d,.]+)\s*(Cr|L)\b/i));
 // Some international titles display only the local gross in both fields.
 const domestic=amount(text.match(/\bIndia gross\s*₹([\d,.]+)\s*(Cr|L)\b/i));
 const revenue=gross&&gross===total&&domestic&&gross>domestic?gross:null;
 return budget||revenue?{budget,revenue,currency:'INR'}:null;
}

export function createEstimates(store,fetcher){
 const cacheKey=t=>'sacnilk:'+t.id+':'+t.date.slice(0,4)+':'+key(t.title);
 const eligible=t=>t?.source==='tmdb'&&t.type==='movie'&&t.date&&(!t.budget||!t.revenue);
 function saved(t){
  if(!eligible(t))return null;
  const value=store.getCache(cacheKey(t))?.data;
  return value&&((!t.budget&&value.budget)||(!t.revenue&&value.revenue))?value:null;
 }
 async function lookup(t,force=false){
  if(!eligible(t))return null;
  const name=t.title.replace(/[^\p{L}\p{N}]+/gu,'_').replace(/^_|_$/g,'');
  if(!name)return null;
  const id=cacheKey(t),prior=store.getCache(id);
  if(!force&&prior&&Date.now()-prior.updated<1800000)return saved(t);
  const url=new URL('https://www.sacnilk.com/movie/'+encodeURIComponent(name)+'_'+t.date.slice(0,4));
  try{
   const res=await fetcher(url,{headers:{Accept:'text/html'},redirect:'error',signal:AbortSignal.timeout(4000)});
   if(!res.ok&&res.status!==404)throw Error('Report unavailable');
   const data=res.ok&&res.headers.get('content-type')?.includes('text/html')?parseReport(await res.text(),t):null;
   if(data||!prior?.data)store.putCache(id,data?{...data,url:url.href,observedAt:new Date().toISOString()}:null);
  }catch{if(!prior)store.putCache(id,null);}
  return saved(t);
 }
 return {lookup,saved};
}
