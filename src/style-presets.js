import {captureLayerStyle,applyLayerStyle} from './style-clipboard.js';
import {shapeVector} from './drawing.js';

// Browser-local, independently portable artwork styles. No DOM, source asset,
// layout coordinates, event handlers or page-specific object IDs are stored.
export const stylePresetKey='studio-layer-style-presets-v1';
export const stylePresetLimit=32;
const entryKeys=new Set(['id','name','style']);
const styleKeys=new Set(['css','appearance','gradient','strokeGradient','opacity','vectorPaint']);
const nameValid=s=>typeof s==='string'&&!!s.trim()&&s.trim().length<=60&&
 !/[\x00-\x1f<>]/.test(s);
const idValid=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(s);

export function validatePresetStyle(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||
    Object.keys(value).some(k=>!styleKeys.has(k))||
    JSON.stringify(value).length>60000)throw Error('样式预设包含非法字段或内容过大');
 const style=structuredClone(value);
 let target={};
 if(style.vectorPaint!==undefined){
  if(!Array.isArray(style.vectorPaint)||!style.vectorPaint.length||style.vectorPaint.length>100)
   throw Error('矢量样式预设路径数无效');
  const base=shapeVector('rect');
  base.paths=style.vectorPaint.map(()=>structuredClone(base.paths[0]));
  target={element:{kind:'vector',vector:base}};
 }
 applyLayerStyle(target,style);
 const hasVisual=!!Object.keys(style.css||{}).length||style.vectorPaint!==undefined||
  style.appearance!==undefined||style.gradient!==undefined||
  style.strokeGradient!==undefined||style.opacity!==undefined;
 if(!hasVisual)throw Error('没有可保存的外观样式');
 return style;
}
export function normalizeStylePresets(input){
 if(!Array.isArray(input)||input.length>stylePresetLimit)throw Error('样式预设数量超出上限');
 const ids=new Set(),out=[];
 for(const raw of input){
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||
    Object.keys(raw).some(key=>!entryKeys.has(key))||
    !idValid(raw.id)||!nameValid(raw.name)||ids.has(raw.id))
   throw Error('样式预设标识、名称或字段无效');
  ids.add(raw.id);
  out.push({id:raw.id,name:raw.name.trim(),style:validatePresetStyle(raw.style)});
 }
 return out;
}
export function createStylePreset(patch,name,id=crypto.randomUUID()){
 if(!nameValid(name)||!idValid(id))throw Error('请输入 1–60 字符的有效预设名称');
 return normalizeStylePresets([{id,name:name.trim(),style:captureLayerStyle(patch)}])[0];
}
export function addStylePreset(current,preset){
 const list=normalizeStylePresets(current);
 const [item]=normalizeStylePresets([preset]);
 if(list.length>=stylePresetLimit)throw Error('最多保存 32 个图层样式预设');
 if(list.some(p=>p.id===item.id))throw Error('样式预设标识已存在');
 if(list.some(p=>p.name.toLocaleLowerCase()===item.name.toLocaleLowerCase()))
  throw Error('已有同名样式预设，请使用新名称');
 return [...list,item];
}
export function deleteStylePreset(current,id){
 const list=normalizeStylePresets(current);
 if(!list.some(item=>item.id===id))throw Error('样式预设不存在');
 return list.filter(item=>item.id!==id);
}
export function mergeStylePresets(current,incoming,idFactory=()=>crypto.randomUUID()){
 const result=normalizeStylePresets(current);
 for(const preset of normalizeStylePresets(incoming)){
  const existing=result.find(p=>p.id===preset.id);
  if(existing&&JSON.stringify(existing.style)===JSON.stringify(preset.style)&&existing.name===preset.name)continue;
  if(result.length>=stylePresetLimit)throw Error('合并后图层样式预设超过 32 项，未导入');
  const item=structuredClone(preset);
  if(existing){
   item.id=idFactory();
   if(!idValid(item.id)||result.some(p=>p.id===item.id))throw Error('无法为冲突预设生成安全 ID');
  }
  if(result.some(p=>p.name.toLocaleLowerCase()===item.name.toLocaleLowerCase())){
   const base=item.name.slice(0,48);
   let i=1;
   do{item.name=base+' (导入 '+i+++')';}while(result.some(p=>p.name.toLocaleLowerCase()===item.name.toLocaleLowerCase())&&i<=stylePresetLimit);
  }
  result.push(item);
 }
 return normalizeStylePresets(result);
}
