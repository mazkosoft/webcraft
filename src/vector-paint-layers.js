import {validateGradient,safePaint} from './drawing.js';

// Per-path overlays: paint data only. Never duplicate anchors, IDs or transforms.
export function validatePaintLayers(value,kind){
 if(value==null)return [];
 if(!Array.isArray(value)||value.length>4)throw Error('叠加'+kind+'最多 4 层');
 return value.map(layer=>{
  if(!layer||typeof layer!=='object'||Array.isArray(layer)||
   Object.keys(layer).some(key=>!['color','opacity','gradient','width'].includes(key)))
   throw Error('无效叠加'+kind+'数据');
  const color=safePaint(layer.color),opacity=layer.opacity;
  if(color==='none'||typeof opacity!=='number'||!Number.isFinite(opacity)||opacity<0||opacity>1)
   throw Error('叠加'+kind+'颜色或透明度无效');
  if(kind==='fill'&&layer.width!==undefined||kind==='stroke'&&layer.gradient!==undefined)
   throw Error('叠加'+kind+'不支持该属性');
  let width;
  if(kind==='stroke'){
   width=layer.width;
   if(typeof width!=='number'||!Number.isFinite(width)||width<0||width>10000)
    throw Error('叠加描边宽度无效');
  }
  return {color,opacity,...(kind==='fill'?{gradient:validateGradient(layer.gradient)}:{width})};
 });
}
export function editPaintLayers(path,kind,operation){
 if(!path||!['fill','stroke'].includes(kind)||!operation||typeof operation!=='object')
  throw Error('叠加外观操作无效');
 const key=kind==='fill'?'fillLayers':'strokeLayers';
 const layers=validatePaintLayers(path[key],kind),index=Number(operation.index);
 if(operation.type==='add'){
  if(layers.length>=4)throw Error('最多添加 4 层叠加'+kind);
  layers.push(kind==='fill'?{color:'#80caff',opacity:.55,gradient:null}:{color:'#ffffff',opacity:1,width:3});
 }else{
  if(!Number.isInteger(index)||index<0||index>=layers.length)throw Error('叠加外观图层索引无效');
  if(operation.type==='remove')layers.splice(index,1);
  else if(operation.type==='move'){
   if(![-1,1].includes(operation.delta)||index+operation.delta<0||index+operation.delta>=layers.length)
    throw Error('叠加外观已到列表边界');
   [layers[index],layers[index+operation.delta]]=[layers[index+operation.delta],layers[index]];
  }else if(operation.type==='edit'){
   if(!['color','opacity',...(kind==='stroke'?['width']:[])].includes(operation.field))
    throw Error('不支持的叠加外观字段');
   layers[index]={...layers[index],[operation.field]:operation.value};
  }else throw Error('不支持的叠加外观操作');
 }
 const result=validatePaintLayers(layers,kind);
 return {...path,[key]:result};
}
