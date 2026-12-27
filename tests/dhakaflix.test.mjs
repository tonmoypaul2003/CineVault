import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from '../src/server.mjs';
import {createDhakaFlix} from '../src/dhakaflix.mjs';

const base='http://172.16.50.7/DHAKA-FLIX-7/English%20Movies/';
const link=href=>'<a href="'+href+'">entry</a>';
const film={title:'Movie: A',date:'2015-10-04',type:'movie'};
const html=body=>new Response(body,{headers:{'content-type':'text/html'}});
function provider(log){
 return async(url,options)=>{
  assert.equal(options.redirect,'error');
  log.push(url);
  if(url==='http://172.16.50.4/')return html(link(base)+link('http://example.org/Movies/'));
  if(url===base)return html(link('%282015%29/')+link('2016/'));
  if(url===base+'%282015%29/')return html(link('Movie-A%20(2015)%20720p/')+link('Movie-A%20(2015)%201080p/')+link('Movie-A%202%20(2015)/')+link('Movie-A%20(2016)/'));
  if(url.endsWith('p/'))return html(link('movie%20%5BDual%20Audio%5D.mkv')+link('sample.mp4')+link('extra.exe')+link('../bad.mp4')+link('https://example.org/bad.mkv'));
  if(url.endsWith('.mkv'))return new Response(new Uint8Array([4,3,2,1]),{headers:{'content-type':'video/x-matroska'}});
  throw Error('Unexpected request');
 };
}
test('directory matching, caching, safe download and VLC dispatch',async t=>{
 const log=[],launched=[];
 const server=createServer({database:':memory:',fetcher:provider(log),play:url=>launched.push(url)});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>server.close());
 const origin='http://127.0.0.1:'+server.address().port;
 const api=(path,data)=>fetch(origin+'/api/'+path,data?{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(data)}:{});
 const {id}=await (await api('custom',film)).json();
 const path='dhakaflix?id='+id;
 const {versions,partial}=await (await api(path)).json();
 assert.equal(partial,false);
 assert.deepEqual(versions.map(x=>x.quality),['1080p','720p']);
 assert.deepEqual(versions[0].tags,['Dual Audio']);
 await api(path);
 assert.equal(log.length,5);
 assert.equal(launched.length,0);
 assert.equal((await api('dhakaflix/stream',{id:'http://evil.invalid/'})).status,400);
 assert.equal((await api('dhakaflix/download?id=unknown')).status,400);
 const token=versions[0].id;
 assert.equal((await api('dhakaflix/stream',{id:token})).status,200);
 assert.deepEqual(launched,[base+'%282015%29/Movie-A%20(2015)%201080p/movie%20%5BDual%20Audio%5D.mkv']);
 const response=await api('dhakaflix/download?id='+token);
 assert.match(response.headers.get('content-disposition'),/^attachment/);
 assert.deepEqual([...new Uint8Array(await response.arrayBuffer())],[4,3,2,1]);
});
test('offline provider and unsupported titles have distinct errors',async()=>{
 const flix=createDhakaFlix(async()=>{throw Error('offline');});
 await assert.rejects(flix.find(film),/unreachable/);
 await assert.rejects(flix.find({...film,type:'unknown'}),/release year/);
});
