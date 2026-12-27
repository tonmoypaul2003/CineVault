import assert from 'node:assert/strict';
import test from 'node:test';
import {openStore} from '../src/store.mjs';
import {createCatalog} from '../src/catalog.mjs';

test('year-qualified title, director, actor and TMDB link reach the same film', async t=>{
 const store=openStore(':memory:');
 t.after(()=>store.db.close());
 store.setSetting('tmdbToken','fixture');
 const film={id:263471,title:'I',release_date:'2015-01-14',media_type:'movie'};
 const other={...film,id:9,title:'Different'};
 const calls=[];
 const catalog=createCatalog(store,async url=>{
  calls.push(url);
  const path=url.pathname.slice(2);
  if(path==='/search/movie')return Response.json({results:[film]});
  if(path==='/search/person'||path==='/search/multi'){
   return Response.json({results:url.searchParams.get('query')==='I'?[]:[{id:42,media_type:'person',name:url.searchParams.get('query')}]});
  }
  if(path==='/person/42/combined_credits')return Response.json({cast:[other],crew:[{...film,job:'Director'}]});
  if(path==='/movie/263471')return Response.json(film);
  return Response.json({results:[]});
 });
 assert.equal((await catalog.search('I (2015)'))[0].id,'tmdb:movie:263471');
 assert.ok(calls.some(url=>url.searchParams.get('query')==='I'&&url.searchParams.get('primary_release_year')==='2015'));
 assert.equal((await catalog.search('director: Shankar'))[0].id,'tmdb:movie:263471');
 assert.deepEqual((await catalog.search('actor: Shankar')).map(t=>t.id),['tmdb:movie:9']);
 assert.equal((await catalog.search('Shankar')).length,2);
 assert.equal((await catalog.search('https://www.themoviedb.org/movie/263471'))[0].id,'tmdb:movie:263471');
});

