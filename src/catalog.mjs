import {searchCatalog} from './search.mjs';
import {demoTitles} from './demo.mjs';
import {isReleased} from './domain.mjs';
const genres={28:'Action',12:'Adventure',16:'Animation',35:'Comedy',80:'Crime',99:'Documentary',18:'Drama',10751:'Family',14:'Fantasy',36:'History',27:'Horror',10402:'Music',9648:'Mystery',10749:'Romance',878:'Science Fiction',53:'Thriller',10752:'War',37:'Western',10759:'Action & Adventure',10762:'Kids',10763:'News',10764:'Reality',10765:'Sci-Fi & Fantasy',10766:'Soap',10767:'Talk',10768:'War & Politics',10770:'TV Movie'};
export function normalize(raw,type){
  const image=(p,size)=>p&&/^\/[a-zA-Z0-9_.-]+$/.test(p)?'https://image.tmdb.org/t/p/'+size+p:null;
  const people = entries => entries.map(({id,name})=>({id,name}));
  const directorPeople = people((raw.credits?.crew || []).filter(c=>c.job==='Director'));
  const actorPeople = people((raw.credits?.cast || []).slice(0,10));
  return {...(raw.credits?{directorPeople,actorPeople}:{}),id:'tmdb:'+type+':'+raw.id,source:'tmdb',type,title:raw.title||raw.name,language:raw.original_language,originalTitle:raw.original_title||raw.original_name,date:raw.release_date||raw.first_air_date||'',overview:raw.overview||'',genres:raw.genres?.map(g=>g.name)||raw.genre_ids?.map(id=>genres[id]).filter(Boolean)||[],keywords:(raw.keywords?.keywords||raw.keywords?.results||[]).map(k=>k.name),cast:raw.credits?.cast?.slice(0,10).map(c=>c.name)||[],director:raw.credits?.crew?.filter(c=>c.job==='Director').map(c=>c.name)||raw.created_by?.map(c=>c.name)||[],poster:image(raw.poster_path,'w500'),backdrop:image(raw.backdrop_path,'w1280'),runtime:raw.runtime||raw.episode_run_time?.[0]||null,seasons:raw.number_of_seasons||null,status:raw.status||null,externalRating:raw.vote_average||null,budget:type==="movie"&&Number.isFinite(raw.budget)&&raw.budget>0?raw.budget:null,revenue:type==="movie"&&Number.isFinite(raw.revenue)&&raw.revenue>0?raw.revenue:null};
}
export function createCatalog(store,fetcher=fetch){
  const token=()=>store.getSetting('tmdbToken','');
  async function request(path,params={},force=false){
    const url=new URL('https://api.themoviedb.org/3/'+path);for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
    const key=url.pathname+url.search;const cached=store.getCache(key);if(!force&&cached&&Date.now()-cached.updated<1800000)return cached.data;
    if(!token())throw Error('TMDB API read token is not configured.');
    try {
      const response=await fetcher(url,{headers:{Authorization:'Bearer '+token(),Accept:'application/json'},signal:AbortSignal.timeout(12000)});
      if(!response.ok)throw Error('TMDB returned HTTP '+response.status+'.');
      const data=await response.json();store.putCache(key,data);return data;
    }catch(e){if(cached)return cached.data;throw e;}
  }
  function cacheTitles(list,type){return list.filter(x=>x.id&&(x.title||x.name)).map(x=>{
    const media=x.media_type||type;if(!['movie','tv'].includes(media))return null;
    const basic=normalize(x,media),existing=store.getTitle(basic.id);
    return store.putTitle(existing?{...existing,...basic,cast:existing.cast,keywords:existing.keywords,director:existing.director,runtime:existing.runtime,seasons:existing.seasons,status:existing.status,budget:existing.budget??null,revenue:existing.revenue??null,financeObserved:existing.financeObserved}:basic);
  }).filter(Boolean);}
  async function home(){
    const preferences=[...new Set([...store.getSetting("genres",[]),...store.library().filter(x=>x.entry.watchlist||(x.entry.rating??0)>=8).flatMap(x=>x.title.genres||[])])];
    if(!token())return {mode:'demo',notice:'Fictional previews. Connect TMDB in Settings for trending movies and live discovery.',sections:[
      {title:'Recently released',items:demoTitles.filter(t=>isReleased(t.date))},{title:'Coming soon',items:demoTitles.filter(t=>!isReleased(t.date))},{title:'Series',items:demoTitles.filter(t=>t.type==='tv')},{title:'For you',items:demoTitles.filter(t=>preferences.some(g=>t.genres.includes(g)))}
    ]};
    const region=store.getSetting('region','BD');
    const now=new Date().toLocaleDateString('sv-SE');
    const specs=[['Trending now','trending/movie/week',{},'movie'],['New movies','movie/now_playing',{region},'movie'],['Upcoming movies','movie/upcoming',{region},'movie'],['Currently airing','tv/on_the_air',{},'tv'],['Upcoming series','discover/tv',{'first_air_date.gte':now,sort_by:'first_air_date.asc'},'tv']];
    if(preferences.length){const ids=Object.entries(genres).filter(([,name])=>preferences.includes(name)).map(([id])=>id);if(ids.length)specs.push(['For you','discover/movie',{with_genres:ids.join('|'),sort_by:'popularity.desc'},'movie']);}
    const results=await Promise.allSettled(specs.map(async ([title,path,p,type])=>({title,items:cacheTitles((await request(path,p)).results||[],type)})));
    const sections=results.filter(x=>x.status==='fulfilled').map(x=>x.value);return {mode:'live',sections,notice:sections.length!==specs.length?'Some feeds are unavailable. Check the token or connectivity.':''};
  }
  function search(q){
    return searchCatalog(q,{local:[...demoTitles,...store.allTitles()],connected:!!token(),request,detail,cacheTitles});
  }
  async function detail(id,force=false){if(id.startsWith('demo:'))return demoTitles.find(t=>t.id===id)||null;const existing=store.getTitle(id);const match=/^tmdb:(movie|tv):(\d+)$/.exec(id);if(!match||!token())return existing;
    try{const path=match[1]+'/'+match[2],params={append_to_response:'credits,keywords'};const t=normalize(await request(path,params,force),match[1]);const observed=store.getCache('/3/'+path+'?append_to_response=credits%2Ckeywords')?.updated;if(t.type==='movie'){t.financeObserved=observed?new Date(observed).toISOString():null;}store.putTitle(t);if(t.financeObserved)store.recordFinance(t.id,t.budget,t.revenue,t.financeObserved);return t;}catch{return existing;}}
  async function related(id){const center=await detail(id);if(!center)return null;const match=/^tmdb:(movie|tv):(\d+)$/.exec(id);if(match&&token())try{cacheTitles((await request(match[1]+'/'+match[2]+'/recommendations')).results||[],match[1]);}catch{}
    return {center,titles:center.source==='demo'?demoTitles:store.allTitles()};}
  async function browse({genre='',year='',month='',type='',focus='',page='1'}={}){
    if(year&&!/^[1-9]\d{3}$/.test(year))throw Error('Choose a four-digit year.');
    if(month&&!/^(0?[1-9]|1[0-2])$/.test(month))throw Error('Choose a month from 1 to 12.');
    if(!/^([1-9]\d{0,2})$/.test(page)||+page>500)throw Error('Invalid page.');
    const center=focus?(await related(focus))?.center:null;
    type=type||center?.type||'movie';
    if(!['movie','tv'].includes(type))throw Error('Invalid title type.');
    const names=Object.entries(genres).filter(([id])=>type==='tv'?![28,12,14,36,10402,878,10752,53,10770].includes(+id):+id<10759||+id===10770);
    const key=g=>g.trim().toLowerCase();
    const genreId=names.find(([,name])=>key(name)===key(genre))?.[0];
    const live=!!token();
    let remote=[],more=false,notice='';
    if(live&&(!genre||genreId)){
      const params={page,sort_by:'popularity.desc',include_adult:'false'};
      if(genreId)params.with_genres=genreId;
      if(year){
        const field=type==='tv'?'first_air_date':'primary_release_date';
        const start=month?month.padStart(2,'0'):'01',end=month?start:'12';
        params[field+'.gte']=year+'-'+start+'-01';
        params[field+'.lte']=year+'-'+end+'-'+new Date(Date.UTC(+year,+end,0)).getUTCDate();
      }
      try{
        const data=await request('discover/'+type,params);
        remote=cacheTitles(data.results||[],type);
        more=+page<Math.min(500,data.total_pages||1);
      }catch{notice='Discovery is offline. Showing saved and cached titles.';}
    }else if(live&&genre)notice='Custom genre · Saved and cached titles';
    const local=store.allTitles().filter(t=>t.type===type);
    const samples=live&&center?.source!=='demo'?[]:demoTitles.filter(t=>t.type===type);
    const available=new Map(names.map(([,g])=>[key(g),g]));
    for(const t of [...local,...samples])for(const g of t.genres)if(!available.has(key(g)))available.set(key(g),g);
    const match=t=>t.type===type&&(!genre||t.genres.some(g=>key(g)===key(genre)))&&
      (!year||t.date?.slice(0,4)===year)&&(!month||+t.date?.slice(5,7)===+month);
    const candidates=[...remote,...local,...samples];
    const items=[...new Map(candidates.filter(match).map(t=>[t.id,t])).values()];
    return {items,type,genres:[...available.values()].sort(),more,notice,live};
  }
  async function filmography(personId,role){
    if(!/^[1-9]\d*$/.test(personId)||!['director','actor'].includes(role))throw Error('Invalid filmography link.');
    const credits=await request('person/'+personId+'/movie_credits');
    const movies=role==='actor'?credits.cast:credits.crew.filter(c=>c.job==='Director');
    const unique=[...new Map(movies.map(m=>[m.id,m])).values()];
    return cacheTitles(unique,'movie').sort((a,b)=>b.date.localeCompare(a.date)||a.title.localeCompare(b.title));
  }
  return {home,search,detail,related,browse,filmography,request,configured:()=>!!token()};
}
