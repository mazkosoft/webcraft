import {validateCSSMap} from './structural-model.js';
import {validateAppearance} from './appearance-model.js';
import {validateGradient,validateVector} from './drawing.js';

// Only visual paint/type/effects travel. Never copy geometry, DOM ownership,
// asset paths, scripts, responsive constraints, interaction or layer identity.
export const transferableStyleKeys=new Set([
 'opacity','color','background-color','background-image','font-family',
 'font-size','font-weight','font-style','line-height','letter-spacing',
 'text-align','text-decoration','border-width','border-style','border-color',
 'border-radius','border-top-left-radius','border-top-right-radius','border-bottom-right-radius','border-bottom-left-radius','box-shadow','filter','mix-blend-mode','fill','stroke','stroke-width',
 'background-clip','-webkit-background-clip','-webkit-text-fill-color','-webkit-text-stroke'
]);
const vectorPaintKeys=['fill','stroke','strokeWidth','opacity','gradient','strokeGradient','fillOpacity','strokeOpacity','lineCap','lineJoin','dash','dashOffset','fillLayers','strokeLayers'];
const validOpacity=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=1;
const pickVectorPaint=path=>Object.fromEntries(vectorPaintKeys.map(key=>[key,structuredClone(path[key])]));
// Pseudo-element appearances can contain their own width, position, transform,
// label and visibility. Those are destination-owned structure, not style paint.
function captureAppearancePaint(value){
 if(value===undefined)return undefined;
 validateAppearance(value);
 const result={};
 for(const [part,item] of Object.entries(value)){
  if(!item)continue;
  const css=Object.fromEntries(Object.entries(item.css||{}).filter(([key])=>transferableStyleKeys.has(key)));
  if(Object.keys(css).length||item.gradient!==undefined)result[part]={
   ...(Object.keys(css).length?{css}:{}),
   ...(item.gradient!==undefined?{gradient:structuredClone(item.gradient)}:{})
  };
 }
 return Object.keys(result).length?structuredClone(result):undefined;
}
function validateAppearancePaint(value){
 validateAppearance(value);
 for(const item of Object.values(value)){
  if(!item||Object.keys(item).some(k=>!['css','gradient'].includes(k))||
    Object.keys(item.css||{}).some(k=>!transferableStyleKeys.has(k)))
   throw Error('外观样式剪贴板包含位置、尺寸或不支持的字段');
 }
}
export function captureLayerStyle(patch={}){
 const css={};
 for(const [key,value] of Object.entries(patch.css||{}))
  if(transferableStyleKeys.has(key))css[key]=value;
 validateCSSMap(css);
 const appearance=captureAppearancePaint(patch.appearance);
 const gradient=patch.design?.gradient===undefined?undefined:structuredClone(patch.design.gradient);
 if(gradient!==undefined&&gradient!==null)validateGradient(gradient);
 const strokeGradient=patch.design?.strokeGradient===undefined?undefined:structuredClone(patch.design.strokeGradient);
 if(strokeGradient!==undefined&&strokeGradient!==null)validateGradient(strokeGradient);
 const opacity=patch.design?.opacity;
 if(opacity!==undefined&&!validOpacity(opacity))throw Error('图层透明度无效');
 // The editor's design opacity overrides CSS. Do not copy contradictory
 // opacity declarations that would clear the design field on commit.
 if(opacity!==undefined)delete css.opacity;
 // Transfer only editable SVG path paints, not anchors, path commands,
 // transforms, viewBox, image masks or any source-owned identity.
 const vectorPaint=patch.element?.kind==='vector'&&patch.element.vector?
  validateVector(patch.element.vector).paths.map(pickVectorPaint):undefined;
 return structuredClone({css,appearance,gradient,strokeGradient,opacity,vectorPaint});
}
export function applyLayerStyle(patch={},clipboard){
 if(!clipboard||typeof clipboard!=='object'||Array.isArray(clipboard))throw Error('样式剪贴板无效');
 if(!clipboard.css||typeof clipboard.css!=='object'||Array.isArray(clipboard.css)||
  Object.keys(clipboard.css).some(key=>!transferableStyleKeys.has(key)))
  throw Error('样式剪贴板包含不支持的属性');
 validateCSSMap(clipboard.css);
 if(clipboard.appearance!==undefined)validateAppearancePaint(clipboard.appearance);
 if(clipboard.gradient!==undefined&&clipboard.gradient!==null)validateGradient(clipboard.gradient);
 if(clipboard.strokeGradient!==undefined&&clipboard.strokeGradient!==null)validateGradient(clipboard.strokeGradient);
 if(clipboard.opacity!==undefined&&!validOpacity(clipboard.opacity))throw Error('图层透明度无效');
 const next=structuredClone(patch);
 next.css={...next.css,...structuredClone(clipboard.css)};
 if(clipboard.appearance!==undefined){
  next.appearance={...next.appearance};
  for(const [part,item] of Object.entries(clipboard.appearance)){
   const existing=next.appearance[part]||{};
   next.appearance[part]={
    ...existing,
    ...(item.css?{css:{...existing.css,...structuredClone(item.css)}}:{}),
    ...(item.gradient!==undefined?{gradient:structuredClone(item.gradient)}:{})
   };
  }
  validateAppearance(next.appearance);
 }
 if(clipboard.gradient!==undefined)(next.design??={}).gradient=structuredClone(clipboard.gradient);
 if(clipboard.strokeGradient!==undefined)(next.design??={}).strokeGradient=structuredClone(clipboard.strokeGradient);
 if(clipboard.opacity!==undefined){(next.design??={}).opacity=clipboard.opacity;delete next.css.opacity;}
 else if(Object.hasOwn(clipboard.css,'opacity')&&next.design)delete next.design.opacity;
 if(clipboard.vectorPaint!==undefined){
  const target=next.element?.vector?.paths,paints=clipboard.vectorPaint;
  if(next.element?.kind!=='vector'||!Array.isArray(target)||!Array.isArray(paints)||
   target.length!==paints.length||!paints.length)throw Error('矢量图层不兼容：仅支持相同路径数的可编辑 SVG');
  for(let i=0;i<paints.length;i++){
   const paint=paints[i];
   if(!paint||typeof paint!=='object'||Array.isArray(paint)||
    Object.keys(paint).some(key=>!vectorPaintKeys.includes(key)))throw Error('矢量样式包含非法字段');
   next.element.vector.paths[i]={...target[i],...structuredClone(paint)};
  }
  validateVector(next.element.vector);
 }
 return next;
}
