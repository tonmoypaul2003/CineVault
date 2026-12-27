import test from 'node:test';
import assert from 'node:assert/strict';
import {formatInsights,ratingPanel,setRatingConfig} from '../public/rating-ui.js';
import {defaultRatingSettings} from '../src/domain.mjs';
import {openStore} from '../src/store.mjs';

test('movie insights use saved review and numeric scores on the configured scale',t=>{
 const store=openStore(':memory:');
 t.after(()=>{store.db.close();setRatingConfig(defaultRatingSettings);});
 store.putTitle({id:'a',type:'movie',title:'Movie A',date:'2020-01-01',source:'local'});
 const config={...defaultRatingSettings,style:'stars',scale:5};
 store.saveRatingSettings(config);
 setRatingConfig(config);
 const review='প্রথম দৃশ্য\n\nGreat cast & <music>.';
 store.saveEntry('a',{mode:'detailed',review,scores:{
  story:5,acting:4,direction:4.5,cinematography:3,sound:3.5,impact:4,rewatch:0
 }});
 const entry=store.getEntry('a');
 assert.equal(formatInsights('Movie A',entry),[
  'Movie A','',review,'','Detailed ratings',
  'Story & screenplay — 5/5','Acting — 4/5','Direction — 4.5/5','Cinematography — 3/5',
  'Music & sound — 3.5/5','Emotional impact — 4/5','Rewatchability — 0/5',
  '','Overall rating — 3.8/5'
 ].join('\n'));
 setRatingConfig({...config,scale:100});
 const text=formatInsights('Movie A',entry);
 assert.match(text,/Acting — 80\/100/);
 assert.ok(text.endsWith('Overall rating — 76/100'));
 assert.deepEqual(store.getEntry('a'),entry);
});

test('quick insights omit absent text and detailed scores, including a zero rating',()=>{
 const entry={rating:0,mode:'quick',review:'   ',scores:null};
 assert.equal(formatInsights('Movie B',entry),'Movie B\n\nOverall rating — 0/10');
 assert.equal(formatInsights('Movie B',{...entry,rating:8.75,review:'Great pacing.'}),
  'Movie B\n\nGreat pacing.\n\nOverall rating — 8.75/10');
 assert.match(ratingPanel(entry,false,'movie'),/Export insights/);
});

test('export is available only on rated non-sample movies',()=>{
 const unrated={rating:null,review:'No score yet'};
 assert.equal(formatInsights('Movie C',unrated),'');
 assert.doesNotMatch(ratingPanel(unrated,false,'movie'),/Export insights/);
 assert.doesNotMatch(ratingPanel({rating:7},true,'movie'),/Export insights/);
 assert.doesNotMatch(ratingPanel({rating:7},false,'tv'),/Export insights/);
});
