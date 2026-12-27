export function similarity(a,b) {
  const set=x=>new Set((x||[]).map(y=>String(y).toLowerCase()));
  const j=(aa,bb)=>{const a=set(aa),b=set(bb),all=new Set([...a,...b]);return all.size?[...a].filter(x=>b.has(x)).length/all.size:0};
  return 0.65*j(a.genres,b.genres)+0.25*j(a.keywords,b.keywords)+0.10*j(a.cast,b.cast);
}
export function makeGraph(center, titles, max=18){
  const neighbors=titles.filter(t=>t.id!==center.id).map(t=>({t,score:similarity(center,t)}))
    .filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,max);
  const nodes=[center,...neighbors.map(x=>x.t)];
  const edges=neighbors.map(x=>({source:center.id,target:x.t.id,weight:x.score}));
  // Keep the strongest peer connections without drawing an unreadable complete graph.
  const peers=[];
  for(let i=1;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){
    const weight=similarity(nodes[i],nodes[j]);
    if(weight>0)peers.push({source:nodes[i].id,target:nodes[j].id,weight});
  }
  const degree=new Map(nodes.map(n=>[n.id,0]));
  for(const edge of peers.sort((a,b)=>b.weight-a.weight)){
    if(degree.get(edge.source)>=3||degree.get(edge.target)>=3)continue;
    edges.push(edge);
    for(const id of [edge.source,edge.target])degree.set(id,degree.get(id)+1);
  }
  return {center:center.id,nodes,edges};
}
