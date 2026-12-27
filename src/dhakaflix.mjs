import {randomUUID} from 'node:crypto';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {pipeline} from 'node:stream/promises';
import {Readable} from 'node:stream';

const portal='http://172.16.50.4/';
const allowed=/^http:\/\/172\.16\.50\.(7|10|12|14)\/DHAKA-FLIX-\1\//;
const normalize=s=>s.normalize('NFKD').toLowerCase().replace(/&/g,'and').replace(/[^\p{L}\p{N}]/gu,'');
const video=/\.(mkv|mp4|avi|m4v|webm|mov|ts|m2ts|wmv|flv|mpg|mpeg|3gp|vob)$/i;
function links(html,parent){
 const result=new Map();
 for(const [,href] of html.matchAll(/<a\b[^>]*?\bhref\s*=\s*["']([^"']+)["']/gi)){
  try{
   const url=new URL(href.replaceAll('&amp;','&'),parent);
   if(!allowed.test(url.href)||url.search||url.hash)continue;
   const dir=url.pathname.endsWith('/');
   if(/(?:^|\/)(?:games?|software|apps?|applications?)(?:\/|$)/i.test(decodeURIComponent(url.pathname)))continue;
   if(parent===portal){
    if(!dir||/(?:games?|software|apps?|applications?)\b/i.test(decodeURIComponent(url.pathname))||!/(?:movies|hindi%20dubbed|series|documentary|wrestling|awards|tutorial|films)/i.test(url.pathname))continue;
   }else if(!url.href.startsWith(parent)||url.href.slice(parent.length).replace(/\/$/,'').includes('/'))continue;
   const name=decodeURIComponent(url.pathname.split('/').at(dir?-2:-1));
   if(!name||/[\\/\x00-\x1f]/.test(name)||name==='..')continue;
   result.set(url.href,{url:url.href,name,dir});
  }catch{/* Ignore invalid links. */}
 }
 return [...result.values()];
}

export function createDhakaFlix(fetcher=fetch){
 const cache=new Map(),tickets=new Map();
 let active=0;
 const waiting=[];
 async function read(url){
  if(active>=5)await new Promise(resolve=>waiting.push(resolve));
  active++;
  try{
   const response=await fetcher(url,{redirect:'error',signal:AbortSignal.timeout(8500)});
   if(!response.ok||!response.headers.get('content-type')?.includes('text/html')){
    await response.body?.cancel();
    throw Error('Listing unavailable');
   }
   const chunks=[];
   let size=0;
   for await(const chunk of response.body){
    size+=chunk.length;
    if(size>5000000)throw Error('Listing too large');
    chunks.push(chunk);
   }
   const entries=links(Buffer.concat(chunks).toString(),url);
   if(!entries.length)throw Error('No readable directory links');
   return entries;
  }finally{active--;waiting.shift()?.();}
 }
 function listing(url,refresh){
  const prior=cache.get(url);
  if(prior&&(prior.pending||(!refresh&&prior.until>Date.now())))return prior.promise;
  if(cache.size>=150)cache.delete(cache.keys().next().value);
  const item={pending:true,until:Date.now()+900000};
  item.promise=read(url).catch(error=>{cache.delete(url);throw error;}).finally(()=>item.pending=false);
  cache.set(url,item);
  return item.promise;
 }
 async function find(movie,refresh=false,season=1){
  const year=movie?.date?.slice(0,4);
  const tv=movie?.type==='tv';
  if((!tv&&movie?.type!=='movie')||movie.source==='demo'||!/^\d{4}$/.test(year))throw Error('Select a movie or series with a release year.');
  const names=[movie.title,movie.originalTitle].filter(Boolean).map(normalize).filter(Boolean);
  const language=movie.language&&/^[a-z]{2}$/.test(movie.language)?
   new Intl.DisplayNames(['en'],{type:'language'}).of(movie.language):null;
  const files=new Map();
  let failed=0,checked=0;
  async function attempt(url){
   try{return await listing(url,refresh);}catch{failed++;return [];}
  }
  const roots=(await attempt(portal)).filter(r=>tv?/series|documentary/i.test(r.name):/movies|dubbed|films|documentary/i.test(r.name));
  if(!roots.length)throw Error('DhakaFlix is unreachable. Check your ISP connection.');
  function add(file,folder,episode){
   if(!video.test(file.name)||(!episode&&/(?:^|[\s._-])(sample|trailer|extras?)(?:[\s._-]|$)/i.test(file.name)))return;
   const label=file.name+' '+folder;
   files.set(file.url,{...file,episode,quality:label.match(/\b(?:2160|1080|720|576|480|360)p\b/i)?.[0]||'Video',
    tags:['3D','Dual Audio','HEVC','x265','x264','BluRay'].filter(x=>label.toLowerCase().includes(x.toLowerCase()))});
  }
  async function scan(root,depth=0){
   const entries=await attempt(root.url);
   if(entries.length)checked++;
   const tasks=[];
   for(const entry of entries){
    const {name,dir,url}=entry;
    const years=name.match(/^\(?(\d{4})(?:\s*[-–]\s*(\d{4}))?\)?(?:\s+\d{3,4}p)?$/i);
    const foreign=root.url.includes('Foreign%20Language')&&language&&
     (name.startsWith(language+' ')||(language==='Persian'&&name.startsWith('Iranian '))||(language==='Portuguese'&&name.startsWith('Brazilian ')));
    if(!depth&&dir&&(foreign||(years&&year>=years[1]&&year<=(years[2]||years[1])))){
     tasks.push(scan(entry,1));continue;
    }
    const marker=name.match(/(?:^|[\s._\[(\-])((?:19|20)\d{2})(?=[\s._\])\-]|$)/g);
    if(!marker?.some(m=>m.includes(year))||(!dir&&!video.test(name)))continue;
    const prefix=name.slice(0,name.lastIndexOf(year)).replace(/[\s._\[(\-]+$/,'');
    const title=root.url.includes('Top-250')?prefix.replace(/^\d+\.\s*/,''):prefix;
    if(!names.includes(normalize(title))||!normalize(title))continue;
    if(dir)tasks.push(attempt(url).then(items=>items.filter(x=>!x.dir).forEach(x=>add(x,name))));
    else add(entry,'');
   }
   await Promise.all(tasks);
  }
  const seasons=new Set();
  async function show(folder){
   const entries=await attempt(folder.url);
   function collect(items,folderSeason){
    for(const file of items){
     if(file.dir||!video.test(file.name))continue;
     const code=file.name.match(/(?:^|[^a-z0-9])s(\d{1,3})[\s._-]*e(\d{1,4})(?!\d)/i)||
      file.name.match(/\b(\d{1,3})x(\d{1,4})\b/i);
     const n=code?+code[1]:folderSeason;
     const ep=code?+code[2]:Number(file.name.match(/(?:\bep(?:isode)?[ ._-]*|\be|^)(\d{1,4})(?!\d)/i)?.[1]);
     if(!n||!ep)continue;
     seasons.add(n);
     if(n===season)add(file,folder.name,ep);
    }
   }
   collect(entries,1);
   await Promise.all(entries.filter(x=>x.dir).map(async item=>{
    const n=Number(item.name.match(/\bs(?:eason)?[ ._-]*(\d{1,3})\b/i)?.[1]);
    if(!n)return;
    seasons.add(n);
    if(n===season)collect(await attempt(item.url),n);
   }));
  }
  async function seriesRoot(root,nested=false){
   const entries=await attempt(root.url);
   if(entries.length)checked++;
   await Promise.all(entries.filter(x=>x.dir).map(async item=>{
    const range=item.name.match(/([0-9A-Z])\s*[—–-]\s*([0-9A-Z])$/i);
    if(!nested&&range&&names.some(name=>name[0]>=range[1].toLowerCase()&&name[0]<=range[2].toLowerCase()))return seriesRoot(item,true);
    const m=item.name.match(/^(.+?)\s*[\[(](?:[^\d)]*?)(\d{4})/);
    if(m&&m[2]===year&&names.includes(normalize(m[1])))await show(item);
   }));
  }
  if(tv)await Promise.all(roots.map(root=>seriesRoot(root)));
  else await Promise.all(roots.slice(0,16).map(root=>scan(root)));
  if(!checked)throw Error('DhakaFlix folders are unavailable.');
  const versions=[...files.values()].sort((a,b)=>Number(a.tags.includes('3D'))-Number(b.tags.includes('3D'))||(parseInt(b.quality)||0)-(parseInt(a.quality)||0)).map(issue);
  return {versions,partial:failed>0,...(tv?{seasons:[...seasons].sort((a,b)=>a-b)}:{})};
 }
 function resolve(id){
  const ticket=tickets.get(id);
  if(!ticket||ticket.expires<Date.now())throw Error('Refresh DhakaFlix to get a new link.');
  return ticket;
 }
 const folders=new Map();
 function issue(file){
  const id=randomUUID();
  if(tickets.size>=2000)tickets.delete(tickets.keys().next().value);
  tickets.set(id,{...file,expires:Date.now()+3600000});
  return {id,episode:file.episode,name:file.name,quality:file.quality,tags:file.tags};
 }
 async function browse(id,refresh=false){
  const url=id?folders.get(id):portal;
  if(!url)throw Error('Folder expired. Reopen DhakaFlix.');
  const items=await listing(url,refresh);
  const dirs=[],versions=[];
  for(const item of items){
   if(item.dir){
    const key=randomUUID();
    if(folders.size>=30000)folders.delete(folders.keys().next().value);
    folders.set(key,item.url);
    dirs.push({id:key,name:item.name});
   }else if(video.test(item.name)){
    versions.push(issue({...item,quality:item.name.match(/\d{3,4}p\b/i)?.[0]||'Video',tags:[]}));
   }
  }
  return {dirs,versions};
 }
 return {find,resolve,browse};
}

export async function launchVlc(url){
 const executable=[process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.ProgramW6432]
  .filter(Boolean).map(base=>join(base,'VideoLAN','VLC','vlc.exe')).find(existsSync);
 if(!executable)throw Error('Install VLC in its standard Windows location to stream.');
 await new Promise((resolve,reject)=>{
  const player=spawn(executable,[url],{shell:false,detached:true,stdio:'ignore',windowsHide:false});
  player.once('error',()=>reject(Error('Unable to open VLC.')));
  player.once('spawn',()=>{player.unref();resolve();});
 });
}

export async function downloadVideo(file,res,fetcher){
 const controller=new AbortController();
 res.once('close',()=>controller.abort());
 const timer=setTimeout(()=>controller.abort(),20000);
 try{
  const response=await fetcher(file.url,{redirect:'error',signal:controller.signal});
  clearTimeout(timer);
  if(response.status!==200||/text\/|json/i.test(response.headers.get('content-type')||'')){
   await response.body?.cancel();
   throw Error('Video unavailable. Refresh DhakaFlix.');
  }
  const length=response.headers.get('content-length');
  if(length&&!response.headers.has('content-encoding'))res.setHeader('Content-Length',length);
  res.setHeader('Content-Type','application/octet-stream');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Disposition',"attachment; filename*=UTF-8''"+encodeURIComponent(file.name).replace(/'/g,'%27'));
  await pipeline(Readable.fromWeb(response.body),res);
 }finally{clearTimeout(timer);}
}
