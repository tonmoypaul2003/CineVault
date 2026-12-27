export const criteria = [
  ['story','Story & screenplay',25],['acting','Acting',15],['direction','Direction',20],
  ['cinematography','Cinematography',10],['sound','Music & sound',10],
  ['impact','Emotional impact',10],['rewatch','Rewatchability',10]
];
export const isReleased = (date, today = new Date().toLocaleDateString('sv-SE')) =>
  typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today;
export const defaultRatingSettings = {scale:10,style:'slider',defaultMode:'quick',weights:Object.fromEntries(criteria.map(([k,,w])=>[k,w]))};
export function validateRatingSettings(input=defaultRatingSettings){
  const config={...defaultRatingSettings,...input};
  if(![5,10,100].includes(config.scale)||!['slider','stars'].includes(config.style)||!['quick','detailed'].includes(config.defaultMode))throw Error('Choose a supported rating scale and style.');
  const weights={}; for(const [k] of criteria){const w=config.weights?.[k];if(typeof w!=='number'||!Number.isFinite(w)||w<0||w>100)throw Error('Weights must be between 0 and 100.');weights[k]=w;}
  if(Math.abs(Object.values(weights).reduce((a,b)=>a+b,0)-100)>0.001)throw Error('Rating weights must total 100%.');
  return {...config,weights};
}
export function normalizeRating(value,scale=10){
  if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>scale)throw Error('Rating must be between 0 and '+scale+'.');
  return Math.round(value*10/scale*10000)/10000;
}
export function computeRating(mode, quick, scores, settings=defaultRatingSettings) {
  const config=validateRatingSettings(settings);
  if(mode==='quick')return normalizeRating(quick,config.scale);
  if(mode!=='detailed')throw Error('Invalid rating mode.');
  let sum=0;for(const [key] of criteria)sum+=normalizeRating(scores?.[key],config.scale)*config.weights[key]/100;
  return Math.round(sum*10000)/10000;
}
export {similarity,makeGraph} from '../public/graph-model.js';
