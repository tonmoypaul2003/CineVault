const today=new Date();
const date=(offset)=>{const d=new Date(today);d.setDate(d.getDate()+offset);return d.toLocaleDateString('sv-SE')};
const rows=[
['silent-orbit','Silent Orbit','movie',-12,['Science Fiction','Thriller'],['space','isolation','mystery'],'A lone researcher receives a signal from an abandoned orbital station.',0],
['blue-hour','The Blue Hour','movie',-35,['Drama','Mystery'],['memory','mystery'],'Two strangers find their lives connected by a missing photograph.',1],
['afterlight','Afterlight','tv',-7,['Science Fiction','Drama'],['space','memory'],'A fractured colony searches for a new home among the stars.',2],
['paper-cities','Paper Cities','movie',-4,['Drama','Romance'],['memory','city'],'An illustrator returns to a city she once knew.',3],
['ember-road','Ember Road','movie',19,['Action','Thriller'],['survival','mystery'],'A courier crosses a dangerous mountain route with an impossible deadline.',4],
['night-signal','Night Signal','tv',31,['Mystery','Thriller'],['isolation','mystery'],'An unusual radio broadcast changes the routines of a small town.',5],
['north-of-zero','North of Zero','movie',-71,['Science Fiction','Adventure'],['space','survival'],'A rescue crew follows a trail beyond the known chart.',6],
['echo-garden','Echo Garden','movie',-90,['Science Fiction','Drama'],['memory','isolation'],'A botanist discovers a garden that stores memories.',7],
['glass-tide','Glass Tide','tv',-21,['Drama','Mystery'],['city','mystery'],'A coastal town struggles with an unexpected disappearance.',8],
['orbit-nine','Orbit Nine','movie',48,['Science Fiction','Adventure'],['space','survival'],'A daring expedition reaches a mysterious ninth world.',9],
['small-wonders','Small Wonders','movie',-50,['Comedy','Drama'],['city','memory'],'A neighborhood of unlikely friends restores a forgotten cinema.',10],
['last-light','Last Light','tv',63,['Drama','Thriller'],['survival','isolation'],'An isolated community faces its longest winter.',11]
];
export const demoTitles=rows.map(([id,title,type,offset,genres,keywords,overview,art])=>({id:'demo:'+id,title,type,date:date(offset),genres,keywords,overview,art,cast:[],source:'demo',poster:null,backdrop:null}));
