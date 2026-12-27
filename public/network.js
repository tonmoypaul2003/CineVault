import {makeGraph} from './graph-model.js';

const clamp=(x,min,max)=>Math.max(min,Math.min(x,max));

// Arrange the title boxes around a fixed center. Start with a spiral and
// relax links and overlapping rectangles before animating to the result.
export function layout(nodes,links,width,height){
 const cx=width/2,cy=height/2;
 nodes.forEach((n,i)=>{
  const angle=i*2.4-.65,r=i ? .39+.61*Math.sqrt(i/nodes.length) : 0;
  n.x=n.anchorX=cx+Math.cos(angle)*r*(cx-n.w/2);
  n.y=n.anchorY=cy+Math.sin(angle)*r*(cy-16);
 });
 for(let step=0;step<140;step++){
  if(step<80){
   for(const {a,b,weight} of links){
    if(a===nodes[0])continue;
    const dx=(b.x-a.x)*weight*.012,dy=(b.y-a.y)*weight*.012;
    a.x+=dx;a.y+=dy;b.x-=dx;b.y-=dy;
   }
   for(const n of nodes){n.x+=(n.anchorX-n.x)*.08;n.y+=(n.anchorY-n.y)*.08;}
  }
  for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){
   const a=nodes[i],b=nodes[j],dx=b.x-a.x,dy=b.y-a.y;
   const px=(a.w+b.w)/2+10-Math.abs(dx),py=41-Math.abs(dy);
   if(px<=0||py<=0)continue;
   const horizontal=px<py*1.35;
   const axis=horizontal?'x':'y',push=horizontal?(dx<0?-px:px):(dy<0?-py:py);
   if(i)a[axis]-=push/2;
   b[axis]+=i?push/2:push;
  }
  for(const n of nodes){
   n.x=clamp(n.x,6+n.w/2,width-6-n.w/2);
   n.y=clamp(n.y,19,height-19);
  }
 }
 // Expand a tight cluster to use the paper and leave the center anchored.
 if(nodes.length>4){
  const spread=Math.min(1.6,...nodes.slice(1).map(n=>(cx-n.w/2-10)/Math.max(1,Math.abs(n.x-cx))));
  const rise=Math.min(1.4,...nodes.slice(1).map(n=>(cy-22)/Math.max(1,Math.abs(n.y-cy))));
  for(const n of nodes){
   n.x=cx+(n.x-cx)*Math.max(1,spread);
   n.y=cy+(n.y-cy)*Math.max(1,rise);
  }
 }
 // A long title trapped between the center and a boundary can still overlap.
 // Move just that box to the closest free position along a neighbor's edge.
 const placed=[];
 for(const n of nodes){
  const clear=(x,y)=>placed.every(p=>Math.abs(p.x-x)>=(p.w+n.w)/2+3||Math.abs(p.y-y)>=31);
  if(!clear(n.x,n.y)){
   const xs=[n.x,n.w/2+5,width-n.w/2-5],ys=[n.y,18,height-18];
   for(const p of placed){
    const gap=(n.w+p.w)/2+4;
    xs.push(p.x-gap,p.x+gap);ys.push(p.y-32,p.y+32);
   }
   let best=Infinity;
   const {x:x0,y:y0}=n;
   for(const x of xs)for(const y of ys){
    if(x<n.w/2+4||x>width-n.w/2-4||y<18||y>height-18)continue;
    const distance=Math.hypot(x-x0,y-y0);
    if(distance<best&&clear(x,y)){best=distance;n.x=x;n.y=y;}
   }
  }
  placed.push(n);
 }
}

export function mountNetwork(root,items,initial,onFocus){
 const stage=root.querySelector('.network-stage'),plane=root.querySelector('.network-plane');
 const lines=plane.querySelector('svg');
 const info=root.querySelector('.network-info');
 let focus=initial,nodes=[],edges=[],animation,drag,zoom=1,panX=0,panY=0;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 function transform(){
  plane.style.transform='translate('+panX+'px,'+panY+'px) scale('+zoom+')';
 }
 function fit(){zoom=1;panX=panY=0;transform();}
 function scale(factor,x=stage.clientWidth/2,y=stage.clientHeight/2){
  const next=clamp(zoom*factor,.55,3.5);
  panX=x-(x-panX)*next/zoom;panY=y-(y-panY)*next/zoom;
  zoom=next;transform();
 }
 function paint(){
  for(const n of nodes)n.button.style.transform='translate('+(n.left-n.w/2)+'px,'+(n.top-14)+'px)';
  for(const {a,b,line} of edges){
   line.setAttribute('x1',a.left);line.setAttribute('y1',a.top);
   line.setAttribute('x2',b.left);line.setAttribute('y2',b.top);
  }
 }
 function highlight(n){
  if(drag)return;
  const neighbors=new Set([n]);
  for(const e of edges){
   const hit=e.a===n||e.b===n;
   if(hit){neighbors.add(e.a);neighbors.add(e.b);}
   e.line.style.stroke=hit?'var(--accent)':'';
   e.line.style.opacity=n&&!hit?'.09':'';
  }
  for(const item of nodes)item.button.classList.toggle('dim',!!n&&!neighbors.has(item));
 }
 function draw(title,animate=true){
  cancelAnimationFrame(animation);
  const width=stage.clientWidth,height=stage.clientHeight;
  if(!width)return;
  const previous=new Map(nodes.map(n=>[n.t.id,{x:n.left*zoom+panX,y:n.top*zoom+panY}]));
  const origin=previous.get(title.id)||{x:width/2,y:height/2};
  focus=title;
  fit();
  const graph=makeGraph(title,items,width<420?8:width<700?12:18);
  lines.replaceChildren();
  plane.replaceChildren(lines);
  nodes=graph.nodes.map((t,i)=>{
   const button=document.createElement('button');
   button.className='film-node'+(i?'':' central');
   button.textContent=t.title;
   button.title=t.title+(t.date?' ('+t.date.slice(0,4)+')':'');
   button.setAttribute('aria-label',(i?'Center on ':'View ')+button.title);
   plane.append(button);
   const start=previous.get(t.id)||origin;
   const node={t,button,w:button.offsetWidth,start};
   button.onmouseenter=button.onfocus=()=>highlight(node);
   button.onmouseleave=button.onblur=()=>highlight(null);
   button.onclick=event=>{
    if(event.detail&&dragged)return;
    if(!i){root.querySelector('[data-open-focus]').click();return;}
    const keyboard=event.detail===0;
    draw(t);
    if(keyboard)nodes[0].button.focus({preventScroll:true});
   };
   return node;
  });
  const index=new Map(nodes.map(n=>[n.t.id,n]));
  edges=graph.edges.map(({source,target,weight})=>{
   const line=document.createElementNS('http://www.w3.org/2000/svg','line');
   line.setAttribute('stroke-width',.55+weight*4);
   line.setAttribute('opacity',.22+weight*.72);
   lines.append(line);
   return {line,a:index.get(source),b:index.get(target),weight};
  });
  layout(nodes,edges,width,height);
  info.textContent=title.title+' · '+(nodes.length-1)+' connected '+(nodes.length===2?'title':'titles');
  root.querySelector('[data-open-focus]').dataset.title=title.id;
  root.querySelector('[data-another]').disabled=items.length<2;
  onFocus(title);
  const start=performance.now();
  function frame(now){
   if(!stage.isConnected)return;
   const progress=reduced.matches||!animate?1:Math.min(1,(now-start)/480);
   const t=1-(1-progress)**3;
   for(const n of nodes){
    n.left=n.start.x+(n.x-n.start.x)*t;
    n.top=n.start.y+(n.y-n.start.y)*t;
   }
   lines.style.opacity=.18+t*.82;
   paint();
   if(progress<1)animation=requestAnimationFrame(frame);
  }
  frame(start);
 }
 let dragged=false;
 stage.onpointerdown=event=>{
  if(event.button!==0)return;
  dragged=false;
  const node=nodes.find(n=>n.button===event.target);
  drag={node,x:event.clientX,y:event.clientY,px:node?node.left:panX,py:node?node.top:panY};
  event.target.setPointerCapture(event.pointerId);
 };
 stage.onpointermove=event=>{
  if(!drag)return;
  const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
  if(!dragged&&Math.hypot(dx,dy)<4)return;
  dragged=true;
  cancelAnimationFrame(animation);
  lines.style.opacity=1;
  if(drag.node){
   drag.node.left=drag.px+dx/zoom;drag.node.top=drag.py+dy/zoom;
   paint();
  }else{panX=drag.px+dx;panY=drag.py+dy;transform();}
 };
 stage.onpointerup=stage.onpointercancel=()=>{drag=null;highlight(null);};
 stage.onwheel=event=>{
  event.preventDefault();
  const rect=stage.getBoundingClientRect();
  scale(Math.exp(-event.deltaY*.0014),event.clientX-rect.left,event.clientY-rect.top);
 };
 root.querySelector('[data-zoom-in]').onclick=()=>scale(1.25);
 root.querySelector('[data-zoom-out]').onclick=()=>scale(.8);
 root.querySelector('[data-fit]').onclick=()=>draw(focus);
 root.querySelector('[data-another]').onclick=()=>draw(items[(items.indexOf(focus)+1)%items.length]);
 let size=stage.clientWidth,height=stage.clientHeight;
 const observer=new ResizeObserver(()=>{
  if(!stage.isConnected){observer.disconnect();return;}
  if(stage.clientWidth!==size||stage.clientHeight!==height){
   size=stage.clientWidth;height=stage.clientHeight;draw(focus,false);
  }
 });
 observer.observe(stage);
 draw(initial);
 return {focus:draw,destroy(){observer.disconnect();cancelAnimationFrame(animation);}};
}
