export const base=[['story','Story & screenplay',25],['acting','Acting',15],['direction','Direction',20],['cinematography','Cinematography',10],['sound','Music & sound',10],['impact','Emotional impact',10],['rewatch','Rewatchability',10]];
let config={scale:10,style:'slider',defaultMode:'quick',weights:Object.fromEntries(base.map(([k,,w])=>[k,w]))};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>new Date().toLocaleDateString('sv-SE');
const fmt=x=>Number(x.toFixed(2)).toString();
export function setRatingConfig(value){if(value)config=value;}
export const currentRatingConfig=()=>config;
export const scaledRating=n=>n==null?null:n*config.scale/10;
export const ratingLabel=n=>n==null?'—':fmt(scaledRating(n))+'/'+config.scale;

export function formatInsights(title,entry){
 if(entry.rating==null)return '';
 const sections=[title];
 if(entry.review?.trim())sections.push(entry.review.trim());
 if(entry.mode==='detailed'){
  const rows=base.filter(([key])=>entry.scores?.[key]!=null)
   .map(([key,label])=>label+' — '+ratingLabel(entry.scores[key]));
  if(rows.length)sections.push(['Detailed ratings',...rows].join('\n'));
 }
 sections.push('Overall rating — '+ratingLabel(entry.rating));
 return sections.join('\n\n');
}

function showInsights(button,title,entry){
 const dialog=document.createElement('dialog');
 dialog.className='insights-dialog';
 dialog.setAttribute('aria-labelledby','insights-heading');
 dialog.innerHTML='<div class="eyebrow">CineVault · Saved rating</div>'+
  '<h2 id="insights-heading">Export insights</h2>'+
  '<p class="muted">Only saved changes appear here. Check your review before sharing.</p>'+
  '<textarea readonly spellcheck="false" aria-label="Movie insights"></textarea>'+
  '<div class="actions"><button type="button" class="primary">Copy to clipboard</button>'+
  '<button type="button" class="secondary">Close</button></div>'+
  '<div role="status"></div>';
 const preview=dialog.querySelector('textarea');
 const copy=dialog.querySelector('.primary');
 const status=dialog.querySelector('[role="status"]');
 preview.value=formatInsights(title,entry);
 preview.rows=Math.min(17,Math.max(5,preview.value.split('\n').length+1));
 copy.onclick=async()=>{
  try{
   await navigator.clipboard.writeText(preview.value);
   status.textContent='Copied to clipboard.';
  }catch{
   if(!dialog.open)return;
   preview.focus();
   preview.select();
   status.textContent='Text selected. Press Ctrl+C or use Copy on your device.';
  }
 };
 dialog.querySelector('.secondary').onclick=()=>dialog.close();
 dialog.onclose=()=>dialog.remove();
 button.after(dialog);
 dialog.showModal();
}

export function ratingPanel(e,sample,type){
 if(type==='tv')return '';
 const exportButton=type==='movie'&&!sample&&e.rating!=null
  ?'<button type="button" class="secondary" id="export-insights" aria-haspopup="dialog">Export insights</button>':'';
 return '<div class="panel"><div class="panel-head"><div><h2>Your rating</h2><p class="muted">Your personal score · <a href="#settings" class="table-link">Rating settings</a></p></div><div class="rating-value" id="rating-display">'+(e.rating!=null?fmt(scaledRating(e.rating)):'—')+' <small>/ '+config.scale+'</small></div></div><div class="segmented"><button id="mode-quick">Quick rating</button><button id="mode-detailed">Detailed rating</button></div><div id="rating-fields"></div><div class="field"><label for="review">Private review</label><textarea id="review" rows="4" placeholder="Your thoughts…">'+esc(e.review||'')+'</textarea></div><div class="field"><label for="watched">Date watched (defaults to today)</label><input id="watched" type="date" max="'+today()+'" value="'+esc(e.watched_date||'')+'"></div><div class="actions"><button class="primary" id="save-rating" '+(sample?'disabled':'')+'>Save rating</button>'+exportButton+(e.rating!=null&&(type!=='tv'||e.mode)?'<button class="danger" id="clear-rating">'+(type==='tv'?'Use season mean':'Clear rating')+'</button>':'')+'</div></div>';}
function inputControl(key,label,weight,value){const scale=config.scale,count=scale===5?5:10;let stars='';if(config.style==='stars'){for(let i=1;i<=count;i++)stars+='<button type="button" data-star="'+key+'" data-index="'+i+'" aria-label="Set '+esc(label)+' to '+fmt(i*scale/count)+' of '+scale+'" style="--star-fill:'+Math.max(0,Math.min(100,(value/scale*count-(i-1))*100))+'%">★</button>';}
 return '<div class="rating-control"><div class="range-row"><label for="num-'+key+'">'+esc(label)+'</label>'+(weight!=null?'<span class="weight">'+weight+'%</span>':'')+'</div><div class="rating-control-row">'+(config.style==='stars'?'<div class="star-control" data-stars="'+key+'">'+stars+'</div>':'<input data-slider="'+key+'" aria-label="'+esc(label)+' slider" type="range" min="0" max="'+scale+'" step="'+(scale/100)+'" value="'+value+'">')+'<div class="rating-number"><input id="num-'+key+'" data-number="'+key+'" type="number" min="0" max="'+scale+'" step=".01" value="'+fmt(value)+'" aria-label="'+esc(label)+' numeric score"><span>/ '+scale+'</span></div></div></div>';}
export function bindRating(title,e,sample,api,toast,onSaved){
 const id=title.id;
 const exportButton=document.querySelector('#export-insights');
 if(exportButton)exportButton.onclick=()=>showInsights(exportButton,title.title,e);
 let mode=e.mode||(title.type==='tv'?'quick':config.defaultMode),quick=scaledRating(e.rating)??config.scale*.7,scores=Object.fromEntries(base.map(([k])=>[k,scaledRating(e.scores?.[k])??config.scale*.7]));const fields=document.querySelector('#rating-fields');const value=k=>k==='quick'?quick:scores[k];const assign=(k,v)=>{if(k==='quick')quick=v;else scores[k]=v;};
 function update(){let r=mode==='quick'?quick:base.reduce((a,[k])=>a+scores[k]*config.weights[k]/100,0);document.querySelector('#rating-display').innerHTML=fmt(r)+' <small>/ '+config.scale+'</small>';}
 function sync(k,skip){const slider=fields.querySelector('[data-slider="'+k+'"]'),number=fields.querySelector('[data-number="'+k+'"]');if(slider)slider.value=value(k);if(number&&skip!==number)number.value=fmt(value(k));const stars=fields.querySelectorAll('[data-star="'+k+'"]'),count=stars.length;stars.forEach((b,i)=>b.style.setProperty('--star-fill',Math.max(0,Math.min(100,(value(k)/config.scale*count-i)*100))+'%'));update();}
 function draw(){document.querySelector('#mode-quick').classList.toggle('active',mode==='quick');document.querySelector('#mode-detailed').classList.toggle('active',mode==='detailed');fields.innerHTML=mode==='quick'?inputControl('quick','Overall score',null,quick):'<div class="rating-grid">'+base.map(([k,label])=>inputControl(k,label,config.weights[k],scores[k])).join('')+'</div>';
 fields.querySelectorAll('[data-slider]').forEach(el=>el.oninput=()=>{assign(el.dataset.slider,+el.value);sync(el.dataset.slider);});fields.querySelectorAll('[data-number]').forEach(el=>{el.oninput=()=>{if(el.value!==''&&Number.isFinite(el.valueAsNumber)&&el.valueAsNumber>=0&&el.valueAsNumber<=config.scale){assign(el.dataset.number,el.valueAsNumber);sync(el.dataset.number,el);}};el.onchange=()=>{if(el.value===''){el.value=fmt(value(el.dataset.number));return;}assign(el.dataset.number,Math.max(0,Math.min(config.scale,el.valueAsNumber||0)));sync(el.dataset.number);};});fields.querySelectorAll('[data-star]').forEach(el=>el.onclick=ev=>{const count=config.scale===5?5:10;const rect=el.getBoundingClientRect(),half=ev.detail&&ev.clientX<rect.left+rect.width/2?.5:0;assign(el.dataset.star,(+el.dataset.index-half)*config.scale/count);sync(el.dataset.star);});update();}
 document.querySelector('#mode-quick').onclick=()=>{mode='quick';draw();};document.querySelector('#mode-detailed').onclick=()=>{mode='detailed';draw();};draw();
 document.querySelector('#save-rating').onclick=async()=>{if(sample)return;try{const invalid=[...fields.querySelectorAll('[data-number]')].some(el=>!el.value||!el.validity.valid);if(invalid)throw Error('Enter valid numeric ratings.');await api('entry/'+encodeURIComponent(id),{mode,quick,scores,review:document.querySelector('#review').value,watched_date:document.querySelector('#watched').value||null});toast('Rating saved locally');onSaved();}catch(err){toast(err.message);}};
 document.querySelector('#clear-rating')?.addEventListener('click',async()=>{try{await api('entry/'+encodeURIComponent(id),{clearRating:true});toast(title.type==='tv'?'Using season mean':'Rating removed');onSaved();}catch(err){toast(err.message);}});
}
export function ratingSettingsPanel(){return '<section class="panel rating-settings"><div class="panel-head"><div><h2>Personal rating system</h2><p class="muted">Set your scale, interaction style and detailed scoring weights. Existing detailed ratings update from their saved criterion scores.</p></div></div><div class="geometry-grid"><div class="field"><label for="rating-scale">Scale</label><select id="rating-scale">'+[5,10,100].map(n=>'<option value="'+n+'" '+(config.scale===n?'selected':'')+'>Out of '+n+'</option>').join('')+'</select></div><div class="field"><label for="rating-style">Input style</label><select id="rating-style"><option value="slider" '+(config.style==='slider'?'selected':'')+'>Slider + number</option><option value="stars" '+(config.style==='stars'?'selected':'')+'>Stars + number</option></select></div><div class="field"><label for="rating-default">Default mode</label><select id="rating-default"><option value="quick" '+(config.defaultMode==='quick'?'selected':'')+'>Quick rating</option><option value="detailed" '+(config.defaultMode==='detailed'?'selected':'')+'>Detailed rating</option></select></div></div><h3>Detailed rating weights</h3><div class="weights-grid">'+base.map(([k,label])=>'<div class="field"><label for="weight-'+k+'">'+esc(label)+'</label><div class="rating-number"><input id="weight-'+k+'" data-weight="'+k+'" type="number" min="0" max="100" step=".1" value="'+config.weights[k]+'"><span>%</span></div></div>').join('')+'</div><div class="actions"><button class="primary" id="save-rating-settings">Save rating settings</button><button class="secondary" id="reset-weights">Reset weights</button><span id="weight-total" class="muted"></span></div></section>';}
export function bindRatingSettings(api,toast){const weights=()=>Object.fromEntries([...document.querySelectorAll('[data-weight]')].map(el=>[el.dataset.weight,el.valueAsNumber]));const total=()=>{const sum=Object.values(weights()).reduce((a,b)=>a+b,0);const el=document.querySelector('#weight-total');el.textContent='Total: '+(Number.isFinite(sum)?fmt(sum):'—')+'% / 100%';el.classList.toggle('invalid-weight',!Number.isFinite(sum)||Math.abs(sum-100)>.001);};document.querySelectorAll('[data-weight]').forEach(el=>el.oninput=total);document.querySelector('#reset-weights').onclick=()=>{base.forEach(([k,,w])=>document.querySelector('#weight-'+k).value=w);total();};document.querySelector('#save-rating-settings').onclick=async()=>{try{const setting={scale:+document.querySelector('#rating-scale').value,style:document.querySelector('#rating-style').value,defaultMode:document.querySelector('#rating-default').value,weights:weights()};setRatingConfig(await api('rating-settings',setting));toast('Rating settings saved. Existing scores updated.');}catch(e){toast(e.message);}};total();}
