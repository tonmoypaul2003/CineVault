import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {computeRating,isReleased,normalizeRating,validateRatingSettings,defaultRatingSettings,criteria} from './domain.mjs';
export function openStore(path) {
  if(path!==':memory:')mkdirSync(dirname(path),{recursive:true});
  const db=new DatabaseSync(path);
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS titles(id TEXT PRIMARY KEY, payload TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS entries(id TEXT PRIMARY KEY REFERENCES titles(id), rating REAL, mode TEXT, scores TEXT, review TEXT NOT NULL DEFAULT '', watchlist INTEGER NOT NULL DEFAULT 0, watched_date TEXT, updated TEXT);
    CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS cache(key TEXT PRIMARY KEY,value TEXT NOT NULL,updated INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS financial_reports(id TEXT NOT NULL REFERENCES titles(id), observed_at TEXT NOT NULL,budget REAL,revenue REAL,PRIMARY KEY(id,observed_at));
    CREATE TABLE IF NOT EXISTS search_history(
      query TEXT COLLATE NOCASE NOT NULL, title_id TEXT NOT NULL DEFAULT '',
      searched_at TEXT NOT NULL, PRIMARY KEY(query,title_id)
    );
    CREATE TABLE IF NOT EXISTS tv_scores(id TEXT REFERENCES titles(id),season INTEGER, episode INTEGER, score REAL NOT NULL, PRIMARY KEY(id,season,episode));
    CREATE TABLE IF NOT EXISTS season_details(id TEXT REFERENCES titles(id),season INTEGER,scores TEXT NOT NULL,PRIMARY KEY(id,season));
    PRAGMA user_version=5;`);
  const getTitle=id=>{const row=db.prepare('SELECT payload FROM titles WHERE id=?').get(id);return row?JSON.parse(row.payload):null};
  const putTitle=t=>{db.prepare('INSERT INTO titles VALUES(?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload').run(t.id,JSON.stringify(t));return t};
  const getEntry=id=>{const row=db.prepare('SELECT * FROM entries WHERE id=?').get(id);return row?{...row,watchlist:!!row.watchlist,scores:row.scores?JSON.parse(row.scores):null}:null};
  function seasons(id){
    const groups=new Map();
    for(const {season,episode,score} of db.prepare('SELECT * FROM tv_scores WHERE id=? ORDER BY season,episode').all(id)){
      if(!groups.has(season))groups.set(season,{season,direct:null,episodes:{}});
      const group=groups.get(season);
      if(episode===0)group.direct=score;
      else group.episodes[episode]=score;
    }
    for(const row of db.prepare('SELECT season,scores FROM season_details WHERE id=?').all(id)){
      if(!groups.has(row.season))groups.set(row.season,{season:row.season,direct:null,episodes:{}});
      groups.get(row.season).scores=JSON.parse(row.scores);
    }
    return [...groups.values()].sort((a,b)=>a.season-b.season).map(group=>({...group,rating:group.direct??mean(Object.values(group.episodes))}));
  }
  function mean(values){return values.length?values.reduce((a,b)=>a+b,0)/values.length:null;}
  function resetScores(id,season,scope){
    const title=getTitle(id);
    if(title?.type!=='tv'||title.source==='demo'||!['series','season'].includes(scope)||!Number.isInteger(season)||season<1||season>999)throw Error('Invalid rating scope.');
    const whole=scope==='series';
    const where=whole?'WHERE id=?':'WHERE id=? AND season=?';
    const args=whole?[id]:[id,season];
    db.exec('BEGIN');
    try{
      db.prepare('DELETE FROM season_details '+where).run(...args);
      db.prepare('DELETE FROM tv_scores '+where).run(...args);
      const entry=saveEntry(id,{clearRating:whole});
      db.exec('COMMIT');
      return {entry,seasons:seasons(id)};
    }catch(error){db.exec('ROLLBACK');throw error;}
  }
  function savePart(id,{season,episode,score,scores}){
    const t=getTitle(id);
    if(t?.type!=='tv'||!isReleased(t.date)||!Number.isInteger(season)||season<1||season>999||
       !Number.isInteger(episode)||episode<0||episode>9999)throw Error('Choose a released series and valid season or episode.');
    db.exec('BEGIN');
    try{
      if(scores!==undefined){
        if(episode!==0||!scores||typeof scores!=='object')throw Error('Detailed scoring is season-only.');
        const config=getRatingSettings(),normalized={};
        for(const [k] of criteria)if(Object.hasOwn(scores,k))normalized[k]=normalizeRating(scores[k],config.scale);
        if(!Object.keys(normalized).length)throw Error('Enter a season score.');
        db.prepare('INSERT OR REPLACE INTO season_details VALUES(?,?,?)').run(id,season,JSON.stringify(normalized));
        if(Object.keys(normalized).length===criteria.length){
          const value=computeRating('detailed',null,normalized,{...config,scale:10});
          db.prepare('INSERT OR REPLACE INTO tv_scores VALUES(?,?,0,?)').run(id,season,value);
        }
      }else{
      if(episode===0)db.prepare('DELETE FROM season_details WHERE id=? AND season=?').run(id,season);
      if(score===null)db.prepare('DELETE FROM tv_scores WHERE id=? AND season=? AND episode=?').run(id,season,episode);
      else db.prepare('INSERT OR REPLACE INTO tv_scores VALUES(?,?,?,?)').run(id,season,episode,normalizeRating(score,getRatingSettings().scale));
      }
      const entry=saveEntry(id,{});
      db.exec('COMMIT');
      return {entry,seasons:seasons(id)};
    }catch(error){db.exec('ROLLBACK');throw error;}
  }
  function saveEntry(id,patch){
    const title=getTitle(id);if(!title)throw Error('Title not found.');
    if(title.source==='demo')throw Error('Sample titles are not saved to your real library. Connect TMDB or add a custom title.');
    const prev=getEntry(id)||{rating:null,mode:null,scores:null,review:'',watchlist:false,watched_date:null};
    const next={...prev};
    if('watchlist' in patch)next.watchlist=!!patch.watchlist;
    if('review' in patch)next.review=String(patch.review||'').slice(0,10000);
    if('watched_date' in patch){if(patch.watched_date!==null&&!isReleased(patch.watched_date))throw Error('Invalid viewing date.');next.watched_date=patch.watched_date;}
    if(patch.clearRating){next.rating=null;next.mode=null;next.scores=null;}
    if(title.type==='tv'&&patch.mode==='detailed')throw Error('Use detailed ratings on a season.');
    if(patch.mode){if(!isReleased(title.date))throw Error('Ratings unlock after release.');const config=getRatingSettings();next.rating=computeRating(patch.mode,patch.quick,patch.scores,config);next.mode=patch.mode;next.scores=patch.mode==='detailed'?Object.fromEntries(criteria.map(([k])=>[k,normalizeRating(patch.scores[k],config.scale)])):null;if(!next.watched_date)next.watched_date=new Date().toLocaleDateString('sv-SE');}
    if(title.type==='tv'&&!next.mode){
      next.rating=mean(seasons(id).map(s=>s.rating).filter(n=>n!=null));
      if(next.rating!==null&&!next.watched_date)next.watched_date=new Date().toLocaleDateString('sv-SE');
    }
    db.prepare(`INSERT INTO entries(id,rating,mode,scores,review,watchlist,watched_date,updated) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET rating=excluded.rating,mode=excluded.mode,scores=excluded.scores,review=excluded.review,watchlist=excluded.watchlist,watched_date=excluded.watched_date,updated=excluded.updated`).run(id,next.rating,next.mode,next.scores?JSON.stringify(next.scores):null,next.review,+next.watchlist,next.watched_date,new Date().toISOString());
    return getEntry(id);
  }
  const getSetting=(key,fallback=null)=>{const r=db.prepare('SELECT value FROM settings WHERE key=?').get(key);return r?JSON.parse(r.value):fallback};
  const setSetting=(key,value)=>db.prepare('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key,JSON.stringify(value));
  function getRatingSettings(){return validateRatingSettings(getSetting('ratingSettings',defaultRatingSettings));}
  function saveRatingSettings(input){const config=validateRatingSettings(input);db.exec('BEGIN');try{setSetting('ratingSettings',config);for(const row of db.prepare("SELECT id,scores FROM entries WHERE mode='detailed' AND rating IS NOT NULL").all()){const score=JSON.parse(row.scores);const normalized=computeRating('detailed',null,score,{...config,scale:10});db.prepare('UPDATE entries SET rating=? WHERE id=?').run(normalized,row.id);}
    const changed=new Set();
    for(const {id,season,scores} of db.prepare('SELECT * FROM season_details').all()){
      const values=JSON.parse(scores);
      if(Object.keys(values).length!==criteria.length)continue;
      const rating=computeRating('detailed',null,values,{...config,scale:10});
      db.prepare('UPDATE tv_scores SET score=? WHERE id=? AND season=? AND episode=0').run(rating,id,season);
      changed.add(id);
    }
    for(const id of changed){
      const rating=mean(seasons(id).map(s=>s.rating).filter(n=>n!=null));
      db.prepare('UPDATE entries SET rating=? WHERE id=? AND mode IS NULL').run(rating,id);
    }
    db.exec('COMMIT');return config;}catch(e){db.exec('ROLLBACK');throw e;}}
  const getCache=key=>{const r=db.prepare('SELECT * FROM cache WHERE key=?').get(key);return r?{data:JSON.parse(r.value),updated:r.updated}:null};
  const putCache=(key,value)=>db.prepare('INSERT INTO cache VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated=excluded.updated').run(key,JSON.stringify(value),Date.now());
  const allTitles=()=>db.prepare('SELECT payload FROM titles').all().map(r=>JSON.parse(r.payload));
  const library=()=>db.prepare('SELECT id FROM entries ORDER BY updated DESC').all().map(r=>({title:getTitle(r.id),entry:getEntry(r.id),...(getTitle(r.id).type==='tv'?{seasons:seasons(r.id)}:{})})).filter(x=>x.entry.rating!==null||x.entry.watchlist||x.entry.review||x.entry.watched_date||x.seasons?.length);
  function financialHistory(id){return db.prepare("SELECT observed_at,budget,revenue FROM financial_reports WHERE id=? ORDER BY observed_at DESC").all(id);} 
  function recordFinance(id,budget,revenue,observedAt){if(budget==null&&revenue==null)return;const latest=financialHistory(id)[0];if(latest&&latest.budget===budget&&latest.revenue===revenue)return;db.prepare("INSERT OR IGNORE INTO financial_reports VALUES(?,?,?,?)").run(id,observedAt,budget,revenue);}
  function rememberSearch(query,id=''){
    if(!query)return;
    if(id)db.prepare("DELETE FROM search_history WHERE query=? AND title_id=''").run(query);
    else if(db.prepare('SELECT 1 FROM search_history WHERE query=?').get(query)){
      db.prepare('UPDATE search_history SET searched_at=? WHERE rowid=(SELECT rowid FROM search_history WHERE query=? ORDER BY searched_at DESC,rowid DESC LIMIT 1)').run(new Date().toISOString(),query);
      return;
    }
    db.prepare('INSERT OR REPLACE INTO search_history(query,title_id,searched_at) VALUES(?,?,?)').run(query,id,new Date().toISOString());
  }
  function history(){
    return db.prepare(`SELECT h.query, h.searched_at, h.title_id, t.payload, e.rating
      FROM search_history h LEFT JOIN titles t ON t.id=h.title_id
      LEFT JOIN entries e ON e.id=h.title_id ORDER BY h.searched_at DESC,h.rowid DESC`).all()
      .map(({payload,...row})=>({...row,title:payload?JSON.parse(payload):null}));
  }
  function clearHistory(){
    db.exec("BEGIN; DELETE FROM search_history; DELETE FROM cache WHERE key LIKE '/3/search/%'; COMMIT;");
  }
  return {db,seasons,resetScores,savePart,rememberSearch,history,clearHistory,getRatingSettings,saveRatingSettings,financialHistory,recordFinance,getTitle,putTitle,getEntry,saveEntry,getSetting,setSetting,getCache,putCache,allTitles,library};
}
