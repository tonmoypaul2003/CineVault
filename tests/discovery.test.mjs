import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from '../src/server.mjs';
import {makeGraph} from '../public/graph-model.js';
import {layout} from '../public/network.js';
import {summarize} from '../public/statistics.js';
import {genreLink} from '../public/explorer.js';

async function client(t,fetcher){
 const server=createServer({database:':memory:',fetcher});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 t.after(()=>new Promise(r=>server.close(r)));
 return async(path,body,status=200)=>{
  const res=await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,body?
   {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
  assert.equal(res.status,status,path);
  return res.json();
 };
}

test('genre links and release filters work for local films, custom names and series',async t=>{
 const api=await client(t);
 const genre='Action & Mystery + Suspense';
 const create=(title,date,type='movie')=>api('custom',{type,title,date,genres:genre},201);
 const a=await create('First','2024-02-29');
 await create('Second','2024-03-01');
 await create('Third','2023-02-14');
 await create('Fourth','2024-02-14','tv');
 await create('No date','');
 const query=genreLink(genre).split('/')[1];
 const browse=async extra=>(await api('browse?'+query+extra)).items.map(m=>m.title).sort();
 assert.deepEqual(await browse('&month=2&year=2024'),['First']);
 assert.deepEqual(await browse('&month=02'),['First','Third']);
 assert.deepEqual(await browse('&year=2024'),['First','Second']);
 assert.equal((await api('browse?focus='+a.id)).type,'movie');
 assert.deepEqual((await api('browse?type=tv&year=2024')).items.map(m=>m.title),['Fourth']);
 assert.deepEqual(await browse('&month=12'),[]);
 for(const bad of ['month=0','month=13','year=9','type=all','page=501'])await api('browse?'+bad,null,400);
});

test('TMDB discovery requests exact date ranges and genre IDs, preserves pagination and local results',async t=>{
 const calls=[];
 const api=await client(t,async url=>{
  calls.push(url);
  if(url.pathname.endsWith('/tv'))return Response.json({results:[{id:7,name:'Show',genre_ids:[10765],first_air_date:'2024-02-23'}]});
  return Response.json({total_pages:2,results:[
   {id:45,title:'Leap day',genre_ids:[18],release_date:'2024-02-29'},
   {id:46,title:'Later',genre_ids:[18],release_date:'2024-03-01'}]});
 });
 await api('settings',{token:'test'});
 await api('custom',{type:'movie',title:'Local',date:'2024-02-12',genres:'drama'},201);
 const query='browse?genre=Drama&month=2&year=2024';
 const first=await api(query);
 assert.equal(first.more,true);
 assert.deepEqual(first.items.map(t=>t.title),['Leap day','Local']);
 assert.equal(calls[0].searchParams.get('primary_release_date.gte'),'2024-02-01');
 assert.equal(calls[0].searchParams.get('primary_release_date.lte'),'2024-02-29');
 assert.equal(calls[0].searchParams.get('with_genres'),'18');
 assert.equal((await api(query+'&page=2')).more,false);
 assert.equal(calls[1].searchParams.get('page'),'2');
 const tv=await api('browse?type=tv&genre=Sci-Fi+%26+Fantasy&year=2024');
 assert.equal(tv.items[0].title,'Show');
 assert.equal(calls[2].searchParams.get('first_air_date.lte'),'2024-12-31');
 assert.equal(calls[2].searchParams.get('with_genres'),'10765');
});

test('graph uses real shared metadata, bounds peer links and centers the chosen title',()=>{
 const titles=Array.from({length:26},(_,id)=>({id,genres:['Drama'],keywords:[String(id%4)]}));
 titles.push({id:'other',genres:['Western']});
 const graph=makeGraph(titles[3],titles);
 assert.equal(graph.center,3);
 assert.equal(graph.nodes.length,19);
 assert.equal(graph.nodes.some(n=>n.id==='other'),false);
 assert.equal(graph.edges.filter(e=>e.source===3).length,18);
 for(const n of graph.nodes.slice(1))assert.ok(graph.edges.filter(e=>[e.source,e.target].includes(n.id)).length<=4);
 for(const width of [280,540,930]){
  const nodes=graph.nodes.slice(0,width<420?9:width<610?13:19).map(t=>({id:t.id,w:Math.min(width*.43,80+t.id*5)}));
  const byId=new Map(nodes.map(n=>[n.id,n]));
  const edges=graph.edges.map(e=>({a:byId.get(e.source),b:byId.get(e.target),weight:e.weight})).filter(e=>e.a&&e.b);
  layout(nodes,edges,width,440);
  assert.equal(nodes[0].x,width/2);
  assert.equal(nodes[0].y,220);
  for(const [i,n] of nodes.entries()){
   assert.ok(n.x>=n.w/2&&n.x+n.w/2<=width&&n.y>=14&&n.y<=426);
   for(const p of nodes.slice(i+1))assert.ok(Math.abs(n.x-p.x)>=(n.w+p.w)/2||Math.abs(n.y-p.y)>=28,'overlapping labels at '+width);
  }
 }
});

test('statistics separate viewing history, ratings, genre counts and watchlist',()=>{
 const item=(rating,type,watched_date,watchlist=false)=>({title:{type,genres:['Drama']},entry:{rating,watched_date,watchlist}});
 const data=summarize([item(0,'movie','2024-12-31'),item(10,'tv','2025-01-01'),item(null,'movie','2025-01-01',true)]);
 assert.equal(data.watchlist,1);
 assert.equal(data.average,5);
 assert.equal(data.movies,1);
 assert.equal(data.series,1);
 assert.equal(data.bins[0],1);
 assert.equal(data.bins[9],1);
 assert.equal(data.genres[0].count,2);
 assert.equal(data.years.get('2025')[0],2);
 assert.equal(data.years.get('2024')[11],1);
 assert.equal(summarize([]).average,null);
});
import {selectTitles} from '../public/result-controls.js';

test('result controls combine filters, keep default order and put undated titles last', () => {
 const titles=[
  {title:'Z',date:'2024-05-01',genres:['Drama','Romance']},
  {title:'B',date:'',genres:[]},
  {title:'A',date:'2023-06-01',genres:['Action','Drama']},
  {title:'C',date:'2024-01-01',genres:['Comedy']}
 ];
 const names=options=>selectTitles(titles,options).map(t=>t.title);
 assert.deepEqual(names({year:'2024',genre:'Romance'}),['Z']);
 assert.deepEqual(names({year:'2023',genre:'Comedy'}),[]);
 assert.deepEqual(names({order:'new'}),['Z','C','A','B']);
 assert.deepEqual(names({order:'old'}),['A','C','Z','B']);
 assert.deepEqual(names({order:'title'}),['A','B','C','Z']);
 assert.deepEqual(names({order:'genre'}),['A','C','Z','B']);
 assert.deepEqual(names({}),['Z','B','A','C']);
});
