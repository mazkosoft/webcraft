import {guidedTemplates,guidedPalettes} from './guided-templates.js';
import {normalizeSiteGuide,siteGuideSteps} from './guided-site-model.js';

export const styleLessons=Object.freeze(['draw','paint','save','original','layers','sync','drop','live']);
export const nextStyleLesson=trail=>styleLessons.find(item=>!trail.includes(item))||null;
export const creationSteps=Object.freeze(['region','split','proportion','gap','content']);
export const initialGuideColumns='minmax(0, 1fr) minmax(0, 1fr)';
export const initialGuideGap='24px';
const anchors=['region','left','right','content'];
const keyPattern=/^\[data-studio-added="[a-z\d-]{1,90}"\]$/i;

export function createGuideProgress(page){
 return {version:1,page,index:0,mode:'active',skipped:[]};
}
export function normalizeCreationProgress(value,pages){
 if(!value||typeof value!=='object'||Array.isArray(value)||value.version!==1||typeof value.page!=='string'||value.page.length>1024||value.page.includes(String.fromCharCode(0))||!['.htm','.html'].some(extension=>value.page.toLowerCase().endsWith(extension))||
  !Number.isInteger(value.index)||value.index<0||value.index>creationSteps.length||!['active','paused','free'].includes(value.mode)||
  !Array.isArray(value.skipped)||new Set(value.skipped).size!==value.skipped.length||value.skipped.some(step=>!creationSteps.includes(step))||
  anchors.some(key=>value[key]!==undefined&&!keyPattern.test(value[key])))throw Error('引导创作记录格式无效');
 const normalized={...createGuideProgress(value.page),index:value.index,mode:pages.includes(value.page)?value.mode:'paused',skipped:[...value.skipped]};
 for(const field of anchors)if(value[field])normalized[field]=value[field];
 if(typeof value.template==='string'&&Object.hasOwn(guidedTemplates,value.template)&&value.template!=='blank')normalized.template=value.template;
 if(normalized.template&&typeof value.palette==='string'&&Object.hasOwn(guidedPalettes,value.palette))normalized.palette=value.palette;
 if(value.diy&&typeof value.diy==='object'&&!Array.isArray(value.diy))normalized.diy=Object.fromEntries(siteGuideSteps.filter(key=>typeof value.diy[key]==='string'&&value.diy[key].trim()).map(key=>[key,value.diy[key].trim().slice(0,260)]));
 if(value.site!==undefined)normalized.site=normalizeSiteGuide(value.site);
 if(normalized.site&&value.phase==='site')normalized.phase='site';
 if(value.phase==='styles'){
  normalized.phase='styles';
  if(Array.isArray(value.styleTrail))normalized.styleTrail=styleLessons.filter(step=>value.styleTrail.includes(step));
 }
 return normalized;
}
export function guideFacts(state,patches,measuredGap=null){
 const patch=key=>patches[key];
 const flow=key=>{const p=patch(key);return p?.element?.kind==='snapshot'&&!p.design?.deleted&&!p.design?.hidden&&['relative','static'].includes(p.css?.position);};
 const region=flow(state.region),css=patch(state.region)?.css||{};
 const split=region&&css.display==='grid'&&flow(state.left)&&flow(state.right)&&state.left!==state.right&&[state.left,state.right].every(key=>patch(key).element.parent===state.region);
 const columns=String(css['grid-template-columns']||'');
 const trackPattern=/minmax\(\s*0(?:px)?\s*,\s*((?:\d+\.?\d*|\.\d+))fr\s*\)|((?:\d+\.?\d*|\.\d+))fr/gi;
 const repeat=columns.match(/^\s*repeat\(\s*2\s*,\s*(minmax\(\s*0(?:px)?\s*,\s*(?:\d+\.?\d*|\.\d+)fr\s*\)|(?:\d+\.?\d*|\.\d+)fr)\s*\)\s*$/i);
 const expanded=repeat?`${repeat[1]} ${repeat[1]}`:columns;
 const lengths=[...expanded.matchAll(trackPattern)].map(match=>Number(match[1]||match[2]));
 const validTrackPair=/^\s*(?:minmax\(\s*0(?:px)?\s*,\s*(?:\d+\.?\d*|\.\d+)fr\s*\)|(?:\d+\.?\d*|\.\d+)fr)\s+(?:minmax\(\s*0(?:px)?\s*,\s*(?:\d+\.?\d*|\.\d+)fr\s*\)|(?:\d+\.?\d*|\.\d+)fr)\s*$/i.test(expanded);
 // Resizing a mobile stacked grid changes its rows, not desktop columns.
 const rowSource=String(css['grid-template-rows']||'').replace(/minmax\(\s*0(?:px)?\s*,\s*([^)]+)\)/gi,'$1').trim();
 const rowPair=rowSource.match(/^([0-9.]+)(fr|px)\s+([0-9.]+)(fr|px)$/i);
 const rowProportion=!!rowPair&&Math.abs(Number(rowPair[1])-Number(rowPair[3]))>.001;
 const proportion=split&&(validTrackPair&&lengths.length===2&&Math.abs(lengths[0]-lengths[1])>.001||rowProportion);
 const shorthand=String(css.gap||'').trim().split(/\s+/);
 const validShorthand=shorthand.length<=2;
 const effectiveGaps=measuredGap?[measuredGap.column,measuredGap.row]:[
  css['column-gap']??(validShorthand?(shorthand[1]??shorthand[0]):null),
  css['row-gap']??(validShorthand?shorthand[0]:null)
 ];
 const gap=split&&effectiveGaps.some(value=>{
  const match=String(value??'').trim().match(/^((?:\d+\.?\d*|\.\d+))\s*(px)?$/i);
  // CSS permits unitless zero, but nonzero lengths require an explicit px unit here.
  return match&&(match[2]||Number(match[1])===0)?Math.abs(Number(match[1])-24)>.001:false;
 });
 const content=split&&flow(state.content)&&/^h[1-6]$/.test(patch(state.content).element.snapshot?.tag||'')&&patch(state.content).element.parent===state.left;
 return [region,split,proportion,gap,content];
}
export function reconcileGuide(state,patches,measuredGap){
 const facts=guideFacts(state,patches,measuredGap),index=creationSteps.findIndex((step,i)=>!facts[i]&&!state.skipped.includes(step));
 return {...state,index:index<0?creationSteps.length:index};
}
