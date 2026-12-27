import {themes,currentTheme,appearanceDefaults,defaultAmbientIntensity} from '../public/themes.js';
import {extras} from './extras.mjs';
import {createDhakaFlix,launchVlc,downloadVideo} from './dhakaflix.mjs';
import http from 'node:http';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,extname,join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {openStore} from './store.mjs';
import {createEstimates} from './sacnilk.mjs';
import {demoTitles} from './demo.mjs';
import {createCatalog} from './catalog.mjs';
import {makeGraph,isReleased} from './domain.mjs';
import {validateHall} from '../public/seat-model.js';
const root=fileURLToPath(new URL('../public/',import.meta.url));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.ico':'image/x-icon','.svg':'image/svg+xml'};
function send(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
async function body(req){let raw='';for await(const part of req){raw+=part;if(raw.length>1000000)throw Error('Request too large');}return JSON.parse(raw||'{}');}
const intensityKeys=themes.map(theme=>theme.id+'Intensity');
function readAppearance(store){
 const settings=Object.fromEntries(Object.entries(appearanceDefaults).map(([key,value])=>[key,store.getSetting(key,value)]));
 settings.theme=currentTheme(settings.theme);
 const previous=store.getSetting('ambientIntensity',defaultAmbientIntensity);
 for(const key of intensityKeys){
  settings[key]=store.getSetting(key,key==='glassIntensity'?Math.max(1,previous):previous);
 }
 settings.ambientIntensity=settings[settings.theme+'Intensity'];
 return settings;
}

function validateAppearance(b){
 if(b.theme!==undefined && !themes.some(theme=>theme.id===b.theme))throw Error('Choose a listed appearance theme.');
 for(const key of ['ambientIntensity',...intensityKeys]){
  const min=key==='glassIntensity'?1:0;
  if(b[key]!==undefined && (!Number.isInteger(b[key])||b[key]<min||b[key]>100))throw Error('Choose a whole percentage from '+min+' to 100.');
 }
 for(const key of ['classicAmbient','materialAmbient']){
  if(b[key]!==undefined && typeof b[key]!=='boolean')throw Error('Choose on or off for ambient lighting.');
 }
 if(b.materialColor!==undefined && (typeof b.materialColor!=='string'||!/^#[0-9a-f]{6}$/i.test(b.materialColor)))throw Error('Choose a six-digit hex color.');
}

function saveAppearance(store,b){
 // Older clients send one intensity for the active theme.
 if(b.ambientIntensity!==undefined){
  const theme=currentTheme(b.theme??store.getSetting('theme','classic'));
  b[theme+'Intensity']??=Math.max(theme==='glass'?1:0,b.ambientIntensity);
 }
 for(const key of [...Object.keys(appearanceDefaults),...intensityKeys]){
  if(b[key]!==undefined)store.setSetting(key,b[key]);
 }
}

export function createServer({database=fileURLToPath(new URL('../data/cinevault.sqlite',import.meta.url)),fetcher=fetch,play=launchVlc}={}){
 const flix=createDhakaFlix(fetcher);
 const store=openStore(database),catalog=createCatalog(store,fetcher),estimates=createEstimates(store,fetcher);
 const localTitle=id=>demoTitles.find(t=>t.id===id)||store.getTitle(id);
 const cleanQuery=q=>typeof q==='string'?q.trim().slice(0,150):'';
 let historyGeneration=0;
 const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https://image.tmdb.org data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'");
  try{
   const url=new URL(req.url,'http://localhost'),p=url.pathname,m=req.method;
   if(!/^((127\.0\.0\.1|localhost)(:\d+)?|\[::1\](:\d+)?)$/.test(req.headers.host||''))return send(res,403,{error:'Local access only.'});
   if(m!=='GET'&&req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)return send(res,403,{error:'Invalid origin.'});
   if(p==='/api/extras'&&m==='GET'){
    const title=localTitle(url.searchParams.get('id')||'');
    if(!title)throw Error('Unknown title.');
    return send(res,200,await extras(title,catalog,store,fetcher));
   }
   if(p==='/api/series'&&(m==='GET'||m==='POST')){
    const b=m==='POST'?await body(req):null;
    const id=b?b.id:url.searchParams.get('id'),title=localTitle(id);
    const season=b?b.season:Number(url.searchParams.get('season'));
    if(title?.type!=='tv'||title.source==='demo'||!Number.isInteger(season)||season<1||season>999)throw Error('Choose a valid series and season.');
    if(b?.reset)return send(res,200,store.resetScores(id,season,b.reset));
    const tmdb=id.match(/^tmdb:tv:(\d+)$/);
    let episodes=[];
    if(tmdb&&catalog.configured()){
     try{
      const data=await catalog.request('tv/'+tmdb[1]+'/season/'+season);
      episodes=data.episodes.map(e=>({number:e.episode_number,name:e.name,date:e.air_date}));
     }catch{/* Local ratings and ISP episodes still work offline. */}
    }
    if(b){
     if(b.score!==null&&episodes.length&&!episodes.some(e=>(!b.episode||e.number===b.episode)&&isReleased(e.date)))throw Error('Choose an aired episode or season.');
     return send(res,200,store.savePart(id,b));
    }
    return send(res,200,{episodes,seasons:store.seasons(id)});
   }
   if(p==='/api/dhakaflix/browse'&&m==='GET')return send(res,200,await flix.browse(url.searchParams.get('folder'),url.searchParams.has('refresh')));
   if(p==='/api/dhakaflix'&&m==='GET'){
    const film=localTitle(url.searchParams.get('id')||'');
    return send(res,200,await flix.find(film,url.searchParams.get('refresh')==='1',Number(url.searchParams.get('season')||1)));
   }
   if(p==='/api/dhakaflix/stream'&&m==='POST'){
    if(req.headers.origin!=='http://'+req.headers.host||req.headers['content-type']!=='application/json')return send(res,403,{error:'Open CineVault locally to stream.'});
    const file=flix.resolve((await body(req)).id);
    await play(file.url);
    return send(res,200,{ok:true});
   }
   if(p==='/api/dhakaflix/download'&&m==='GET'){
    await downloadVideo(flix.resolve(url.searchParams.get('id')),res,fetcher);
    return;
   }
   if(p==='/api/health'&&m==='GET')return send(res,200,{app:'CineVault',version:'0.9.0'});
   if(p==='/api/seating'&&m==='GET')return send(res,200,store.getSetting('seatLayouts',[]).map(validateHall));
   if(p==='/api/seating'&&m==='POST'){const b=await body(req);const layouts=store.getSetting('seatLayouts',[]).map(validateHall);if(b.deleteId){store.setSetting('seatLayouts',layouts.filter(h=>h.id!==b.deleteId));return send(res,200,{ok:true});}const hall=validateHall(b.hall);const id=typeof hall.id==='string'&&layouts.some(h=>h.id===hall.id)?hall.id:randomUUID();const updated={...hall,id};store.setSetting('seatLayouts',[...layouts.filter(h=>h.id!==id),updated]);return send(res,200,updated);}
   if(p==='/api/boxoffice'&&m==='GET')return send(res,200,store.allTitles().filter(t=>t.type==='movie'&&(t.budget!=null||t.revenue!=null)).sort((a,b)=>(b.revenue??0)-(a.revenue??0)));
   if(p==='/api/filmography'&&m==='GET')return send(res,200,await catalog.filmography(url.searchParams.get('id')||'',url.searchParams.get('role')));
   if(p==='/api/browse'&&m==='GET')return send(res,200,await catalog.browse(Object.fromEntries(url.searchParams)));
   if(p==='/api/home'&&m==='GET')return send(res,200,await catalog.home());
   if(p==='/api/search'&&(m==='GET'||m==='POST')){
    const generation=historyGeneration;
    const q=cleanQuery(m==='POST'?(await body(req)).q:url.searchParams.get('q'));
    const results=q?await catalog.search(q):[];
    if(m==='POST'&&q&&generation===historyGeneration){
     const exact=results.filter(t=>t.title.toLowerCase()===q.toLowerCase());
     const match=exact.length===1?exact[0]:results.length===1?results[0]:null;
     store.rememberSearch(q,match?.id);
    }
    return send(res,200,results);
   }
   if(p==='/api/history'&&m==='POST'){
    const b=await body(req),q=cleanQuery(b.q);
    if(!q||typeof b.id!=='string'||!localTitle(b.id))throw Error('Unknown search result.');
    store.rememberSearch(q,b.id);
    return send(res,200,{ok:true});
   }
   if(p==='/api/history'&&m==='GET'){
    const records=store.history().map(({query,title_id,title,searched_at,rating})=>{
     const t=title||demoTitles.find(x=>x.id===title_id)||null;
     return {query,searched_at,rating,title:t&&{id:t.id,title:t.title,type:t.type,date:t.date,budget:t.budget,revenue:t.revenue,source:t.source,financeObserved:t.financeObserved},estimate:estimates.saved(t)};
    });
    return send(res,200,records);
   }
   if(p==='/api/history/clear'&&m==='POST'){
    historyGeneration++;
    store.clearHistory();
    return send(res,200,{ok:true});
   }
   if(p==='/api/estimate'&&m==='GET'){
    const t=store.getTitle(url.searchParams.get('id'));
    const result=catalog.configured()?await estimates.lookup(t,url.searchParams.get('refresh')==='1'):estimates.saved(t);
    return send(res,200,result);
   }
   if(p==='/api/library'&&m==='GET')return send(res,200,store.library());
   if(p==='/api/settings'&&m==='GET')return send(res,200,{...readAppearance(store),configured:catalog.configured(),region:store.getSetting('region','BD'),genres:store.getSetting('genres',[]),ratingSettings:store.getRatingSettings()});
   if(p==='/api/rating-settings'&&m==='GET')return send(res,200,store.getRatingSettings());
   if(p==='/api/rating-settings'&&m==='POST')return send(res,200,store.saveRatingSettings(await body(req)));
   if(p==='/api/settings'&&m==='POST'){const b=await body(req);validateAppearance(b);if(b.token!==undefined){if(typeof b.token!=='string'||b.token.length>4096)throw Error('Invalid token.');store.setSetting('tmdbToken',b.token.trim());}if(b.region!==undefined){if(!/^[A-Z]{2}$/.test(b.region))throw Error('Use a two-letter country code.');store.setSetting('region',b.region);}if(b.genres!==undefined){if(!Array.isArray(b.genres)||b.genres.length>40||b.genres.some(x=>typeof x!=='string'||x.length>60))throw Error('Invalid genres.');store.setSetting('genres',b.genres);}saveAppearance(store,b);return send(res,200,{ok:true});}
   if(p==='/api/custom'&&m==='POST'){const b=await body(req);if(!b.title?.trim()||!['movie','tv'].includes(b.type))throw Error('Title and type are required.');if(b.date&&!/^\d{4}-\d{2}-\d{2}$/.test(b.date))throw Error('Invalid date.');const t={id:'local:'+randomUUID(),title:b.title.trim().slice(0,180),type:b.type,date:b.date||'',overview:String(b.overview||'').slice(0,5000),genres:String(b.genres||'').split(',').map(x=>x.trim()).filter(Boolean),keywords:[],cast:[],source:'local',poster:null};store.putTitle(t);store.saveEntry(t.id,{watchlist:true});return send(res,201,t);}
   const match=/^\/api\/(title|entry|graph)\/(.+)$/.exec(p);
   if(match){const id=decodeURIComponent(match[2]);if(match[1]==='title'&&m==='GET'){const t=await catalog.detail(id,url.searchParams.get("refresh")==="1");return t?send(res,200,{title:t,entry:store.getEntry(id),released:isReleased(t.date),finance:store.financialHistory(id),estimate:estimates.saved(t)}):send(res,404,{error:'Title not found.'});}if(match[1]==='entry'&&m==='POST')return send(res,200,store.saveEntry(id,await body(req)));if(match[1]==='graph'&&m==='GET'){const rel=await catalog.related(id);return rel?send(res,200,makeGraph(rel.center,rel.titles)):send(res,404,{error:'Title not found.'});}}
   if(p==='/api/export'&&m==='GET'){res.setHeader('Content-Disposition','attachment; filename="cinevault-library.json"');return send(res,200,{version:1,library:store.library()});}
   if(p.startsWith('/api/'))return send(res,404,{error:'Endpoint not found.'});
   if(m!=='GET')return send(res,405,{error:'Method not allowed.'});
   const path=resolve(root,'.'+(p==='/'?'/index.html':p));
   if(!path.startsWith(resolve(root)+ (process.platform==='win32'?'\\':'/'))||!existsSync(path))return send(res,404,{error:'Not found.'});
   res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream'});res.end(readFileSync(path));
  }catch(e){if(res.headersSent||res.destroyed)return res.destroy();send(res,400,{error:e.message||'Request failed.'});}
 });
 server.on('close',()=>store.db.close());return server;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const port=Number(process.env.PORT||48765);const server=createServer();server.listen(port,'127.0.0.1',()=>console.log('CineVault ready: http://127.0.0.1:'+port));server.on('error',e=>{console.error(e.message);process.exitCode=1;});
}
