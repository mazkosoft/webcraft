import {parseColor,cssColor} from './color-model.js';
import {validateCSSMap} from './structural-model.js';
import {validateVector} from './drawing.js';

// A sampled color is inert data, not an arbitrary CSS declaration. The source
// element/iframe never chooses which target patch will be modified.
export function stageSampledLayerColor(patch={},sample={},options={}){
 const parsed=typeof sample?.color==='string'?parseColor(sample.color):null;
 const opacity=sample?.opacity===undefined?1:sample.opacity;
 if(!parsed||typeof opacity!=='number'||!Number.isFinite(opacity)||opacity<0||opacity>1)
  throw Error('取色结果不是受支持的 sRGB 实色');
 const alpha=Math.round(parsed.a*opacity*1000)/1000;
 const {channel='auto',tag='',namespace='',pathIndex=0}=options;
 if(!['auto','fill','stroke','text','background'].includes(channel))
  throw Error('无效取色目标');
 const vector=patch.element?.kind==='vector'&&patch.element.vector;
 const svg=namespace==='http://www.w3.org/2000/svg';
 const text=['p','span','a','label','button','h1','h2','h3','h4','h5','h6','strong','em','small','li','#text'].includes(tag);
 const actual=channel==='auto'?vector||svg?'fill':text?'text':'background':channel;
 if((actual==='fill'||actual==='stroke')&&!vector&&!svg)throw Error('该取色目标仅支持 SVG 图形');
 const next=structuredClone(patch);
 if(vector&&(actual==='fill'||actual==='stroke')){
  const paths=next.element.vector.paths;
  if(!Number.isInteger(pathIndex)||pathIndex<0||pathIndex>=paths.length)
   throw Error('无法定位目标 SVG 路径');
  const p=paths[pathIndex];
  p[actual]=parsed.hex;
  p[actual==='fill'?'fillOpacity':'strokeOpacity']=alpha;
  if(actual==='fill'){p.gradient=null;if(next.design)delete next.design.gradient;}
  else {p.strokeGradient=null;if(next.design)delete next.design.strokeGradient;}
  validateVector(next.element.vector);
 }else{
  const key=actual==='fill'?'fill':actual==='stroke'?'stroke':actual==='text'?'color':'background-color';
  (next.css??={})[key]=cssColor(parsed.hex,alpha);
  if(key==='background-color'){
   next.css['background-image']='none';
   if(next.design){delete next.design.gradient;delete next.design.background;}
   delete next['background-color'];
  }
  if(key==='color')delete next.color;
  if(key==='fill'&&next.design)delete next.design.gradient;
  if(key==='stroke'&&next.design)delete next.design.strokeGradient;
  validateCSSMap(next.css);
 }
 return {patch:next,channel:actual,color:parsed.hex,alpha};
}
