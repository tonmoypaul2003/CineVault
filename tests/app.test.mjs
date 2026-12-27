import test from 'node:test';
import assert from 'node:assert/strict';
import {computeRating,isReleased,makeGraph,criteria} from '../src/domain.mjs';
import {openStore} from '../src/store.mjs';
import {createServer} from '../src/server.mjs';
const t=(id,date='2020-01-01')=>({id,title:'Sample '+id,date,type:'movie',source:'local',genres:['Drama'],keywords:['memory'],cast:[]});
test('weighted ratings, quick scoring, invalid ranges',()=>{
 const scores=Object.fromEntries(criteria.map(([k])=>[k,8]));
 assert.equal(computeRating('detailed',null,scores),8);
 assert.equal(computeRating('quick',8.75),8.75);
 assert.throws(()=>computeRating('quick',-1));
 assert.throws(()=>computeRating('detailed',null,{}));
});
test('release gating and private SQLite entries',()=>{
 const s=openStore(':memory:');s.putTitle(t('a'));s.putTitle(t('b','2099-01-01'));
 s.saveEntry('a',{mode:'quick',quick:8.7,watchlist:true,review:'Excellent'});
 assert.equal(s.getEntry('a').rating,8.7);assert.equal(s.library().length,1);
 assert.throws(()=>s.saveEntry('b',{mode:'quick',quick:8}),/release/);
 assert.equal(s.saveEntry('b',{watchlist:true}).watchlist,true);
 assert.equal(s.saveEntry('a',{clearRating:true}).rating,null);s.db.close();
});
test('graph similarity and release date',()=>{
 assert.equal(makeGraph(t('a'),[t('a'),t('b')]).edges.length,1);
 assert.equal(isReleased('2099-01-01'),false);assert.equal(isReleased(''),false);
});
test('HTTP integration: homepage, manual title, rating, search, graph, export and protection',async()=>{
 const server=createServer({database:':memory:'});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 const get=async p=>{const res=await fetch(base+p);assert.equal(res.status,200,p);return res.json();};
 const post=async(p,b)=>{const res=await fetch(base+p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});assert.ok(res.ok,p+' '+res.status);return res.json();};
 try{
  assert.equal((await get('/api/home')).mode,'demo');
  const manual=await post('/api/custom',{title:'Local test',type:'movie',date:'2020-01-01',genres:'Drama, Mystery'});
  const i=encodeURIComponent(manual.id);
  assert.equal((await get('/api/title/'+i)).released,true);
  await post('/api/entry/'+i,{mode:'quick',quick:9.2,review:'Test'});
  assert.equal((await get('/api/library'))[0].entry.rating,9.2);
  assert.equal((await get('/api/search?q=Local')).length,1);
  assert.equal((await get('/api/graph/'+i)).center,manual.id);
  assert.equal((await get('/api/export')).library.length,1);
  await post('/api/settings',{region:'BD',genres:['Drama']});assert.deepEqual((await get('/api/settings')).genres,['Drama']);
  const page=await fetch(base+'/');assert.equal(page.status,200);assert.match(await page.text(),/CineVault/);
  const forbidden=await fetch(base+'/api/settings',{method:'POST',headers:{origin:'https://bad.example','Content-Type':'application/json'},body:'{}'});assert.equal(forbidden.status,403);
 }finally{await new Promise(r=>server.close(r));}
});
test('mock TMDB discovery and detail, preserves local credentials',async()=>{
 const movie={id:123,title:'Mock live title',release_date:'2020-01-01',genre_ids:[18],poster_path:'/movie.jpg',overview:'Test'};
 const fake=async(url,options)=>{assert.equal(options.headers.Authorization,'Bearer fake-token');return Response.json(url.pathname.endsWith('/123')?{...movie,genres:[{name:'Drama'}],credits:{cast:[{name:'Actor'}]},keywords:{keywords:[{name:'memory'}]}}:{results:[movie]});};
 const server=createServer({database:':memory:',fetcher:fake});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 try{await fetch(base+'/api/settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:'fake-token'})});const h=await(await fetch(base+'/api/home')).json();assert.equal(h.mode,'live');assert.ok(h.sections.length>=4);const d=await(await fetch(base+'/api/title/tmdb:movie:123')).json();assert.equal(d.title.cast[0],'Actor');const s=await(await fetch(base+'/api/settings')).json();assert.equal(s.configured,true);assert.equal(s.token,undefined);}finally{await new Promise(r=>server.close(r));}
});
test('movie budget, box office reports, forced refresh and history',async()=>{
 let gross=250000000;
 const fake=async url=>Response.json({id:77,title:'Mock finances',release_date:'2020-01-01',budget:100000000,revenue:gross,genres:[{name:'Drama'}]});
 const server=createServer({database:':memory:',fetcher:fake});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 try{
 await fetch(base+'/api/settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:'test'})});
 const read=async (p)=>await(await fetch(base+p)).json();
 const a=await read('/api/title/tmdb:movie:77');assert.equal(a.title.budget,100000000);assert.equal(a.title.revenue,250000000);assert.equal(a.finance.length,1);
 await new Promise(r=>setTimeout(r,5));gross=310000000;
 const b=await read('/api/title/tmdb:movie:77?refresh=1');assert.equal(b.title.revenue,310000000);assert.equal(b.finance.length,2);assert.equal((await read('/api/boxoffice'))[0].revenue,310000000);
 }finally{await new Promise(r=>server.close(r));}
});
import {sampleLayout,parseRows,formatRows,validateHall,seatMetrics,rankedSeats} from '../public/seat-model.js';
test('seating designer validates row layout, ranks every seat and roundtrips text',()=>{
 const hall=validateHall(sampleLayout());assert.deepEqual(parseRows(formatRows(hall.rows)),hall.rows);
 const best=rankedSeats(hall);assert.ok(best.length>0);assert.equal(best.length,hall.rows.flatMap(r=>r.seats).filter(Boolean).length);assert.ok(best[0].score>=best.at(-1).score);
 const a=seatMetrics(hall,0,0);assert.ok(a.horizontal>0);assert.ok(a.offAxis>=0);
 assert.throws(()=>validateHall({...hall,screenWidth:0}));assert.throws(()=>validateHall({...hall,rows:parseRows('A|Premium|600|01 01')}));
});
test('seating templates save, reload and delete via SQLite HTTP API',async()=>{
 const server=createServer({database:':memory:'});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 const post=async b=>{const r=await fetch(base+'/api/seating',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});assert.ok(r.ok);return r.json();};
 const list=async()=>await(await fetch(base+'/api/seating')).json();
 try{const saved=await post({hall:sampleLayout()});assert.notEqual(saved.id,'sample');assert.equal((await list()).length,1);await post({hall:{...saved,name:'Edited hall'}});assert.equal((await list())[0].name,'Edited hall');await post({deleteId:saved.id});assert.equal((await list()).length,0);}finally{await new Promise(r=>server.close(r));}
});
import {defaultRatingSettings,validateRatingSettings} from '../src/domain.mjs';
test('rating settings change scale, preserve normalized quick ratings, reweight detailed and auto date',()=>{
 const s=openStore(':memory:');s.putTitle(t('quick'));s.putTitle(t('detail'));
 const cfg={...defaultRatingSettings,scale:5,style:'stars'};
 s.saveRatingSettings(cfg);const q=s.saveEntry('quick',{mode:'quick',quick:4});assert.equal(q.rating,8);assert.equal(q.watched_date,new Date().toLocaleDateString('sv-SE'));
 const scores=Object.fromEntries(criteria.map(([k])=>[k,k==='story'?5:2.5]));const a=s.saveEntry('detail',{mode:'detailed',scores,watched_date:null});assert.equal(a.scores.story,10);assert.equal(a.rating,6.25);
 const weights=Object.fromEntries(criteria.map(([k])=>[k,k==='story'?100:0]));s.saveRatingSettings({...cfg,scale:100,weights});assert.equal(s.getEntry('quick').rating,8);assert.equal(s.getEntry('detail').rating,10);assert.equal(s.getEntry('detail').watched_date,a.watched_date);assert.throws(()=>validateRatingSettings({...cfg,weights:{...cfg.weights,story:90}}));assert.equal(s.saveEntry('quick',{mode:'quick',quick:75}).rating,7.5);s.db.close();
});
test('legacy seat markings do not affect the preview or recommendations',()=>{
 const hall=sampleLayout();
 hall.rows[0].seats[0].state='occupied';
 const clean=validateHall(hall);
 assert.deepEqual(clean,sampleLayout());
 assert.equal(formatRows(parseRows('A | Premium | 600 | !01 02 _')),'A | Premium | 600 | 01 02 _');
 assert.ok(rankedSeats(hall).some(s=>s.id==='A01'));
});
