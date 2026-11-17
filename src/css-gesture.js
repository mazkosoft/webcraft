import {dragLength} from './css-artboard-model.js';
import {gradientPaint} from './gradient-data.js';
const different=(a,b)=>JSON.stringify(a)!==JSON.stringify(b);
const sum=(value,delta,unit='px')=>!delta?value:'calc('+value+' '+(delta<0?'-':'+')+' '+Math.round(Math.abs(delta)*1000)/1000+unit+')';
function components(value,fallback){
 const out=[];let depth=0,start=0;value=String(value||'none');
 for(let i=0;i<=value.length;i++){const ch=value[i];if(ch==='(')depth++;if(ch===')')depth--;if(i===value.length||/\s/.test(ch)&&!depth){if(i>start)out.push(value.slice(start,i));start=i+1;}}
 return value==='none'?fallback:out;
}
/** Translate existing canvas gestures into source declarations, without persisting local patches. */
export function cssFromGesture({css,used={},patch={},before={},part=null,override=false}){
 if(different(patch.element,before.element)||different(patch.text,before.text))throw Error('内容和结构请在网页标签编辑；当前窗口修改CSS外观');
 const meaningful=n=>Math.abs(n)>1e-5;const out={...css},current=part?patch.appearance?.[part]||{}:patch,previous=part?before.appearance?.[part]||{}:before;
 for(const [key,value]of Object.entries(current.css||{}))if(different(value,previous.css?.[key])){
  if(['width','height'].includes(key)&&Number.isFinite(parseFloat(value))){const size=parseFloat(used[key]);if(meaningful(parseFloat(value)-size))out[key]=dragLength(css[key]??used[key],size,parseFloat(value)-size,{override});}
  else out[key]=value;
 }
 const attrs=current.svgAttrs||{};for(const [key,value]of Object.entries(attrs))if(different(value,previous.svgAttrs?.[key])){
  if(['points','x1','y1','x2','y2'].includes(key))throw Error('此SVG几何没有对应CSS属性，请在网页标签用原SVG工具编辑');
  if(key==='d'){out.d='path('+JSON.stringify(value)+')';continue;}
  if(/^(?:x|y|cx|cy|r|rx|ry|width|height)$/.test(key))out[key]=value+(Number.isFinite(Number(value))?'px':'');
 }
 const design=part?{}:current.design||{},old=previous.design||{};
 for(const axis of ['width','height'])if(design[axis]!==undefined&&design[axis]!==old[axis]){const size=parseFloat(used[axis]);const delta=design[axis]-(old[axis]??size);if(meaningful(delta))out[axis]=dragLength(css[axis]??used[axis],size,delta,{override});}
 if(design.x!==undefined||design.y!==undefined){const x=(design.x??old.x??0)-(old.x??0),y=(design.y??old.y??0)-(old.y??0),dx=meaningful(x)?x:0,dy=meaningful(y)?y:0;const xy=components(css.translate||used.translate,['0px','0px']);if(xy.length>2)throw Error('三维位移请使用属性面板调整');if(dx||dy)out.translate=sum(xy[0]||'0px',dx)+' '+sum(xy[1]||'0px',dy);}
 if(design.rotation!==undefined&&meaningful(design.rotation-(old.rotation??0))){const angle=css.rotate||used.rotate||'none';if(components(angle,['0deg']).length>1)throw Error('三维旋转请使用属性面板调整');out.rotate=sum(angle==='none'?'0deg':angle,design.rotation-(old.rotation??0),'deg');}
 if(['scaleX','scaleY'].some(k=>design[k]!==undefined&&meaningful(design[k]/(old[k]??1)-1))){const xy=components(css.scale||used.scale,['1','1']);out.scale=xy.map((value,i)=>'calc('+value+' * '+((design[i?'scaleY':'scaleX']??1)/(old[i?'scaleY':'scaleX']??1))+')').join(' ');if(xy.length===1)out.scale+=' calc('+xy[0]+' * '+((design.scaleY??1)/(old.scaleY??1))+')';}
 const gradient=current.gradient||design.gradient;if(gradient&&different(gradient,previous.gradient||old.gradient))out['background-image']=gradientPaint(gradient,parseFloat(used.width)||200,parseFloat(used.height)||100);
 return out;
}
