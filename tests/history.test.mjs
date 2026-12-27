import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {openStore} from '../src/store.mjs';
import {createServer} from '../src/server.mjs';
import {parseReport} from '../src/sacnilk.mjs';
import {financials} from '../public/history.js';
import {spotlightSelection} from '../public/spotlight.js';
import {themes,currentTheme} from '../public/themes.js';

test('all appearance choices round-trip through settings and unknown choices preserve the selection',async t=>{
 const server=createServer({database:':memory:'});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>server.close());
 const url='http://127.0.0.1:'+server.address().port+'/api/settings';
 const save=theme=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({theme})});
 const current=async()=>(await (await fetch(url)).json()).theme;
 assert.equal(await current(),'classic');
 for(const {id} of themes){
  assert.ok((await save(id)).ok);
  assert.equal(await current(),id);
 }
 assert.equal((await save('unknown')).status,400);
 assert.equal(await current(),themes.at(-1).id);
});

test('clear history preserves every library field and appearance',async t=>{
 const server=createServer({database:':memory:'});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>server.close());
 async function api(path,body){
  const response=await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,body?{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  }:{});
  const data=await response.json();
  assert.ok(response.ok,data.error);
  return data;
 }
 await api('settings',{theme:'glass'});
 const {id}=await api('custom',{title:'Movie A',type:'movie',date:'2020-01-01'});
 await api('entry/'+id,{mode:'quick',quick:0});
 await api('search?q=Movie');
 assert.deepEqual(await api('history'),[]);
 await api('search',{q:'Movie A'});
 assert.equal((await api('history'))[0].rating,0);
 const scores={story:9,acting:7,direction:8,cinematography:6,sound:7,impact:8,rewatch:0};
 const saved=await api('entry/'+id,{mode:'detailed',scores,watchlist:true,review:'Private',watched_date:'2021-04-11'});
 await api('history',{q:'Movie A',id});
 const rows=await api('history');
 assert.equal(rows.length,1);
 assert.equal(rows[0].rating,saved.rating);
 assert.equal(rows[0].title.id,id);
 assert.ok(!JSON.stringify(rows).includes('Private'));
 const before=await api('library');
 assert.deepEqual(before[0].entry,saved);
 await api('history/clear',{});
 assert.deepEqual(await api('history'),[]);
 assert.deepEqual(await api('library'),before);
 assert.equal((await api('settings')).theme,'glass');
});

test('ambient settings preserve intensity, per-theme switches and custom Material color',async t=>{
 const server=createServer({database:':memory:'});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>server.close());
 const url='http://127.0.0.1:'+server.address().port+'/api/settings';
 const save=body=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const intensity=async()=>(await (await fetch(url)).json()).ambientIntensity;
 assert.equal(await intensity(),37);
 for(const percent of [0,100,48]){
  assert.ok((await save({ambientIntensity:percent})).ok);
  assert.equal(await intensity(),percent);
 }
 assert.equal(currentTheme('velvet'),'material');
 assert.equal(currentTheme('silver'),'material');
 assert.ok((await save({theme:'material',materialColor:'#0fe7ab',materialAmbient:false,classicAmbient:true})).ok);
 for(const invalid of [{theme:'velvet'},{materialColor:'red'},{materialAmbient:'off'},{classicAmbient:0}]){
  assert.equal((await save(invalid)).status,400);
 }
 const settings=await (await fetch(url)).json();
 assert.equal(settings.materialColor,'#0fe7ab');
 assert.equal(settings.materialAmbient,false);
 assert.equal(settings.classicAmbient,true);
 for(const value of [-1,101,0.5,'20',null])assert.equal((await save({ambientIntensity:value})).status,400);
 assert.equal(await intensity(),37);
 assert.equal(settings.classicIntensity,48);
});

test('existing light level carries forward until each theme is adjusted',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'cinevault-light-'));
 const database=join(dir,'settings.sqlite');
 const store=openStore(database);
 store.setSetting('ambientIntensity',63);
 store.db.close();
 const server=createServer({database});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(async()=>{
  await new Promise(resolve=>server.close(resolve));
  rmSync(dir,{recursive:true,force:true});
 });
 const url='http://127.0.0.1:'+server.address().port+'/api/settings';
 const save=body=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 async function levels(){
  const s=await (await fetch(url)).json();
  return [s.classicIntensity,s.glassIntensity,s.materialIntensity];
 }
 assert.deepEqual(await levels(),[63,63,63]);
 assert.ok((await save({theme:'material',materialIntensity:87})).ok);
 assert.ok((await save({theme:'glass',ambientIntensity:12})).ok);
 assert.ok((await save({classicIntensity:0})).ok);
 assert.equal((await save({glassIntensity:0})).status,400);
 assert.deepEqual(await levels(),[0,12,87]);
});

test('Sacnilk requires a matching title and year and excludes domestic-only figures',()=>{
 const html='<title>Movie A (2020) Box Office Collection | Sacnilk</title><h1>Movie A</h1> Quick Stats Budget: ₹4 Cr Total Gross: ₹12 Cr Tags Box office so far Worldwide gross ₹12 Cr India gross ₹9 Cr';
 const film={title:'Movie A',date:'2020-01-01'};
 const report=parseReport(html,film);
 assert.deepEqual(report,{currency:'INR',budget:40000000,revenue:120000000});
 assert.equal(parseReport(html.replace('₹9','₹12'),film).revenue,null);
 assert.equal(parseReport(html.replace('2020','2021'),film),null);
 assert.equal(parseReport(html.replace('Movie A','Movie B'),film),null);
 const mixed=financials({budget:123},report);
 assert.equal(mixed.budget.amount,123);
 assert.equal(mixed.ratio,'—');
 assert.equal(financials({},report).ratio,'3.00×');
});

test('Spotlight prioritizes six distinct trending movies in feed order',()=>{
 const items=Array.from({length:8},(_,id)=>({id,type:'movie'}));
 const {slides}=spotlightSelection({sections:[{title:'Other',items:items.slice(4)},{title:'Trending now',items:[{type:'tv'},items[0],...items]}]});
 assert.deepEqual(slides,items.slice(0,6));
});
