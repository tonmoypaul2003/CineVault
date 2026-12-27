export const defaultHall={name:'Auditorium · sample layout',screenWidth:14,aspect:2.39,firstDistance:5.2,rowPitch:1.12,seatPitch:.62,rise:.16,screenBottom:1.4,eyeHeight:1.2};
const groups=(a,b,c)=>[...a,null,null,...b,null,null,...c];
const range=(s,e)=>Array.from({length:e-s+1},(_,i)=>String(s+i).padStart(2,'0'));
export function sampleLayout(){
 const rows=[];for(const label of ['A','B','C','D','E','F','G','H','J','K','L','M','N']){
  let nums=groups(range(1,3),range(4,16),range(17,20));
  if(label==='E')nums=groups([null,null,null],range(4,15),range(16,18));
  if(['F','G','H'].includes(label))nums=groups([null,null,null],range(4,16),range(17,20));
  if(label==='N')nums=[...range(1,11),null,null,...range(12,22)];
  rows.push({label,category:label==='E'?'Semi recliner':'Premium',price:label==='E'?700:600,seats:nums.map(n=>n?{number:n}:null)});
 }
 return {...defaultHall,id:'sample',rows};
}
export function parseRows(text){
 return String(text).trim().split(/\r?\n/).filter(Boolean).map(line=>{
  const [label,category,price,cells,...extra]=line.split('|');if(extra.length||!label?.trim()||!cells||!category?.trim()||!Number.isFinite(Number(price))||Number(price)<0)throw Error('Each row must be: Row | Category | Price | 01 02 _ 03');
  return {label:label.trim(),category:category.trim(),price:Number(price),seats:cells.trim().split(/\s+/).map(t=>t==='_'?null:{number:t.replace(/^!/ ,'')})};
 });
}
export const formatRows=rows=>rows.map(r=>[r.label,r.category,r.price,r.seats.map(s=>s?s.number:'_').join(' ')].join(' | ')).join('\n');
export function validateHall(h){
 const out={...defaultHall,...h};for(const [key,min,max] of [['screenWidth',2,40],['aspect',1,3],['firstDistance',1,40],['rowPitch',.5,4],['seatPitch',.3,2],['rise',0,1],['screenBottom',0,12],['eyeHeight',.7,2]]){out[key]=Number(out[key]);if(!Number.isFinite(out[key])||out[key]<min||out[key]>max)throw Error('Invalid '+key);}
 if(typeof out.name!=='string'||!out.name.trim()||out.name.length>120||!Array.isArray(out.rows)||!out.rows.length||out.rows.length>60)throw Error('Enter a hall name and 1–60 rows.');
 const ids=new Set();for(const r of out.rows){if(!/^[A-Za-z0-9]{1,5}$/.test(r.label)||typeof r.category!=='string'||!r.category.trim()||r.category.length>60||!Number.isFinite(r.price)||r.price<0||r.price>100000||!Array.isArray(r.seats)||r.seats.length>80||!r.seats.length)throw Error('Invalid row.');for(const s of r.seats){if(!s)continue;const id=r.label+'-'+s.number;if(!/^[A-Za-z0-9]{1,6}$/.test(s.number)||ids.has(id))throw Error('Invalid or duplicate seat: '+id);if(s.price!==undefined&&(!Number.isFinite(s.price)||s.price<0||s.price>100000))throw Error('Invalid seat price.');if(s.category!==undefined&&(typeof s.category!=='string'||s.category.length>60))throw Error('Invalid seat category.');ids.add(id);}}
 if(!ids.size)throw Error('Add at least one seat.');// Keep legacy layouts usable without carrying forward reservation or show metadata.
 return {...Object.fromEntries([...Object.keys(defaultHall),'id'].map(key=>[key,out[key]])),
  rows:out.rows.map(({label,category,price,seats})=>({label,category,price,
   seats:seats.map(s=>s?{number:s.number,...(s.price!=null?{price:s.price}:{}),...(s.category?{category:s.category}:{})}:null)}))};
}
const deg=x=>x*180/Math.PI;
export function seatMetrics(h,rowIndex,colIndex){
 const row=h.rows[rowIndex],cell=row.seats[colIndex];if(!cell)return null;
 const width=h.screenWidth,z=h.firstDistance+rowIndex*h.rowPitch,x=(colIndex-(row.seats.length-1)/2)*h.seatPitch,eye=h.eyeHeight+rowIndex*h.rise,screenHeight=width/h.aspect,screenCenter=h.screenBottom+screenHeight/2;
 const horizontal=deg(Math.atan2(width/2-x,z)-Math.atan2(-width/2-x,z)),offAxis=deg(Math.atan2(Math.abs(x),z)),vertical=deg(Math.atan2(screenCenter-eye,Math.hypot(x,z)));
 const score=Math.max(0,Math.min(100,100-Math.abs(horizontal-40)*1.4-offAxis*1.5-Math.max(0,Math.abs(vertical)-15)*1.4));
 return {id:row.label+cell.number,rowIndex,colIndex,x,z,eye,horizontal,offAxis,vertical,score,price:cell.price??row.price,category:cell.category??row.category};
}
export function rankedSeats(h){return h.rows.flatMap((r,i)=>r.seats.map((s,j)=>s?seatMetrics(h,i,j):null)).filter(Boolean).sort((a,b)=>b.score-a.score||a.price-b.price);}
