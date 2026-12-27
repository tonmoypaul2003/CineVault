const key=s=>s.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
export async function extras(t,catalog,store,fetcher){
 const match=t.id.match(/^tmdb:(movie|tv):(\d+)$/);
 async function trailers(){
  if(!match||!catalog.configured())return [];
  const data=await catalog.request(match[1]+'/'+match[2]+'/videos');
  return data.results.filter(v=>v.site==='YouTube'&&v.type==='Trailer'&&/^[\w-]{11}$/.test(v.key))
   .sort((a,b)=>Number(b.official)-Number(a.official)).slice(0,6)
   .map(v=>({title:v.name,url:'https://www.youtube.com/watch?v='+v.key}));
 }
 async function albums(){
  if(!match)return [];
  const k='soundtrack:'+t.id,prior=store.getCache(k);
  if(prior&&Date.now()-prior.updated<86400000)return prior.data;
  const url=new URL('https://itunes.apple.com/search');
  url.search=new URLSearchParams({entity:'album',limit:25,term:t.title+' soundtrack'});
  const response=await fetcher(url,{signal:AbortSignal.timeout(6000)});
  if(!response.ok)throw Error('Album search unavailable');
  const {results}=await response.json();
  const seen=new Set(),items=[];
  for(const a of results){
   const name=a.collectionName||'',date=a.releaseDate?.slice(0,10);
   if(!date||date>new Date().toISOString().slice(0,10)||!Number.isSafeInteger(a.collectionId)||
      !key(name).startsWith(key(t.title))||!/(soundtrack|original score|music from|motion picture|television score)/i.test(name)||
      seen.has(key(name))||Number(date.slice(0,4))<Number(t.date?.slice(0,4))-1)continue;
   seen.add(key(name));
   items.push({name,artist:a.artistName,date,url:'https://album.link/i/'+a.collectionId});
   if(items.length===4)break;
  }
  await Promise.all(items.map(async album=>{
   try{
    const page=await fetcher(album.url,{signal:AbortSignal.timeout(4200)});
    if(!page.ok)return;
    const html=(await page.text()).replaceAll('\\u0026','&');
    album.spotify=html.match(/https:\/\/open\.spotify\.com\/album\/[a-zA-Z0-9]{22}/)?.[0];
    album.youtube=html.match(/https:\/\/(?:music\.|www\.)?youtube\.com\/playlist\?list=[\w-]+/)?.[0];
   }catch{/* Album metadata remains available. */}
  }));
  store.putCache(k,items);
  return items;
 }
 const [videos,music]=await Promise.allSettled([trailers(),albums()]);
 return {trailers:videos.value||[],albums:music.value||[],partial:!!(videos.reason||music.reason)};
}
