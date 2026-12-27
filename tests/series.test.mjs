import test from 'node:test';
import assert from 'node:assert/strict';
import {openStore} from '../src/store.mjs';
import {createDhakaFlix} from '../src/dhakaflix.mjs';
import {extras} from '../src/extras.mjs';
const show={id:'tmdb:tv:1',title:'Sample',source:'tmdb',date:'2010-01-01',type:'tv'};
test('series aggregates include zero, weight seasons equally and preserve overrides',t=>{
 const s=openStore(':memory:');
 t.after(()=>s.db.close());
 s.putTitle(show);
 const part=(season,episode,score)=>s.savePart(show.id,{season,episode,score}).entry.rating;
 assert.equal(part(1,1,0),0);
 assert.equal(part(1,2,8),4);
 assert.equal(part(2,1,10),7);
 assert.equal(part(1,0,6),8);
 assert.equal(part(1,2,4),8);
 s.saveEntry(show.id,{mode:'quick',quick:9,review:'Keep'});
 assert.equal(part(1,0,null),9);
 assert.equal(s.saveEntry(show.id,{clearRating:true}).rating,6);
 assert.equal(s.library()[0].seasons.length,2);
 assert.equal(part(2,1,null),2);
 assert.throws(()=>part(1,2,11));
 assert.equal(s.getEntry(show.id).rating,2);
 assert.equal(s.getEntry(show.id).review,'Keep');
 assert.equal(part(1,2,null),0);
 assert.equal(part(1,1,null),null);
});
test('DhakaFlix catalog excludes apps and games and finds season files',async()=>{
 const root='http://172.16.50.12/DHAKA-FLIX-12/';
 const data=[[root+'TV-WEB-Series/',root+'Games/',root+'Software/',root+'Documentary/'],['TV Series A — L/','TV Series S — Z/','Game of Thrones (TV Series 2011–2019)/'],['Sample (TV Series 2010– )/'],['Season 1/','Season 2/'],['Sample S02E03 1080p.mkv','Sample S01E03.mp4','Sample S02E03.srt']];
 const flix=createDhakaFlix(async url=>{
  const path=decodeURIComponent(url);
  const index=path.endsWith('Season 2/')?4:path.includes('Sample')?3:path.includes('S — Z')?2:path.includes('TV-WEB')?1:path.includes('Documentary')?2:0;
  return new Response(data[index].map(x=>'<a href="'+x+'">item</a>').join(''),{headers:{'content-type':'text/html'}});
 });
 const dirs=(await flix.browse()).dirs;
 assert.ok((await flix.browse(dirs[0].id)).dirs.some(d=>d.name.startsWith('Game of Thrones')));
 assert.deepEqual(dirs.map(x=>x.name),['TV-WEB-Series','Documentary']);
 const result=await flix.find(show,false,2);
 assert.deepEqual(result.seasons,[1,2]);
 assert.ok(result.versions.length);
 assert.ok(result.versions.every(v=>v.episode===3&&v.quality==='1080p'));
});
test('extras restrict trailers to YouTube and filter future albums',async()=>{
 const catalog={configured:()=>true,request:async()=>({results:[{site:'YouTube',type:'Trailer',key:'12345678901',name:'Official'},{site:'YouTube',type:'Clip',key:'abcdefghijk'}]})};
 const store={getCache:()=>null,putCache:()=>{}};
 const result=await extras(show,catalog,store,async url=>String(url).includes('itunes.apple')?Response.json({results:['2011','2999'].map(year=>({collectionId:1,collectionName:'Sample Soundtrack '+year,releaseDate:year+'-01-01'}))}):new Response('https://open.spotify.com/album/1234567890123456789012 https://music.youtube.com/playlist?list=PL123'));
 assert.equal(result.trailers.length,1);
 assert.equal(result.albums.length,1);
 assert.ok(result.albums[0].spotify&&result.albums[0].youtube);
});


import {ratingStats} from '../public/tv-ratings.js';
test('detailed season drafts, weighting, restoration and TV scope',t=>{
 const s=openStore(':memory:');
 t.after(()=>s.db.close());
 s.putTitle(show);
 const rate=(episode,patch)=>s.savePart(show.id,{season:1,episode,...patch});
 const scores={story:10,acting:8,direction:8,cinematography:8,sound:8,impact:8,rewatch:8};
 assert.throws(()=>rate(1,{scores}),/season/);
 assert.throws(()=>s.saveEntry(show.id,{mode:'detailed',scores}),/season/);
 assert.equal(rate(1,{score:6}).entry.rating,6);
 assert.equal(rate(0,{scores:{story:10}}).entry.rating,6);
 assert.equal(s.seasons(show.id)[0].scores.story,10);
 assert.equal(rate(0,{scores}).entry.rating,8.5);
 assert.equal(rate(2,{score:0}).entry.rating,8.5);
 const weights={story:100,acting:0,direction:0,cinematography:0,sound:0,impact:0,rewatch:0};
 s.saveRatingSettings({...s.getRatingSettings(),scale:5,weights});
 assert.equal(s.getEntry(show.id).rating,10);
 assert.equal(s.library()[0].seasons[0].scores.acting,8);
 const html=ratingStats(s.seasons(show.id),1);
 assert.match(html,/2 rated · Mean 3/);
 assert.match(html,/1 rated · Mean 10/);
 assert.equal(rate(0,{score:null}).entry.rating,3);
 assert.equal(rate(0,{score:4}).entry.rating,8);
});

test('clearing scores respects the chosen scope and leaves personal metadata intact',t=>{
 const s=openStore(':memory:');
 t.after(()=>s.db.close());
 s.putTitle(show);
 const id=show.id;
 s.saveEntry(id,{watchlist:true,review:'Keep',watched_date:'2020-01-01'});
 s.savePart(id,{season:1,episode:1,score:7});
 s.savePart(id,{season:1,episode:0,scores:{acting:5}});
 s.savePart(id,{season:2,episode:2,score:9});
 assert.throws(()=>s.resetScores(id,1,'invalid'));
 assert.equal(s.resetScores(id,1,'season').entry.rating,9);
 assert.deepEqual(s.seasons(id).map(g=>g.season),[2]);
 const result=s.resetScores(id,2,'series');
 assert.deepEqual(result.seasons,[]);
 assert.equal(result.entry.rating,null);
 assert.equal(result.entry.review,'Keep');
 assert.equal(result.entry.watchlist,true);
 assert.equal(result.entry.watched_date,'2020-01-01');
});
