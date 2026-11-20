// M4: Non-destructive, ordered SVG drop-shadow layers.
// Stored in standard CSS filter syntax, not in an editor-private schema.
const maxLayers=8;
const colorPattern=/^(?:#[a-f0-9]{3,4}(?:[a-f0-9]{3,4})?|rgba?\(\s*[\d.%,/\s+-]+\)|transparent|black|white)$/i;
const range=(name,value,min,max)=>{
 const number=typeof value==='number'?value:Number(value);
 if(!Number.isFinite(number)||number<min||number>max)throw Error(name+'超出允许范围');
 return Math.round(number*100)/100;
};
export const defaultShadow=()=>({x:0,y:8,blur:24,color:'rgba(0, 0, 0, 0.25)'});
const normalizeColor=color=>{
 if(typeof color!=='string'||color.length>100||!colorPattern.test(color)||/[<>\\]/.test(color))
  throw Error('阴影颜色只支持安全的十六进制或 RGB/RGBA 值');
 return color.trim();
};
export function normalizeShadow(value){
 if(!value||typeof value!=='object'||Array.isArray(value))
  throw Error('无效的阴影层');
 const {x,y,blur,color}=value;
 return {x:range('水平偏移',x,-1000,1000),y:range('垂直偏移',y,-1000,1000),
  blur:range('模糊',blur,0,1000),color:normalizeColor(color)};
}
// Return CSS tokens without splitting nested rgba() at whitespace.
function tokens(text){
 const result=[];let depth=0,chunk='';
 for(const char of text){
  if(char==='(')depth++;
  if(char===')'){depth--;if(depth<0)throw Error('阴影括号无效');}
  if(/\s/.test(char)&&depth===0){if(chunk){result.push(chunk);chunk='';}continue;}
  chunk+=char;
 }
 if(depth!==0)throw Error('阴影括号无效');
 if(chunk)result.push(chunk);
 return result;
}
const length=s=>{
 if(!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:px)?$/i.test(s))throw Error('投影尺寸只能使用像素');
 return Number.parseFloat(s);
};
function parseSingle(text){
 const items=tokens(text);
 if(items.length<2||items.length>4)throw Error('不是可编辑的 SVG 投影');
 let color='black';
 if(items.length>=3&&colorPattern.test(items[0]))color=items.shift();
 else if(items.length>=3&&colorPattern.test(items.at(-1)))color=items.pop();
 if(items.length<2||items.length>3)throw Error('不支持的 SVG 阴影参数');
 return normalizeShadow({x:length(items[0]),y:length(items[1]),
  blur:items.length===3?length(items[2]):0,color});
}
// When editable is false, UI may display the original CSS but must not
// replace it via a shadow-stack operation.
export function parseShadowFilter(value='none'){
 if(value===undefined||value===null||String(value).trim()===''||String(value).trim()==='none')
  return {editable:true,layers:[]};
 if(typeof value!=='string'||value.length>8192)
  return {editable:false,layers:[],reason:'原有滤镜不属于可编辑的多重投影'};
 const layers=[];let i=0;
 try{
  while(i<value.length){
   while(/\s/.test(value[i]||''))i++;
   if(i>=value.length)break;
   const prefix=value.slice(i).match(/^drop-shadow\s*\(/i);
   if(!prefix)throw Error('包含非投影滤镜');
   i+=prefix[0].length;
   let depth=1,inside='';
   while(i<value.length&&depth>0){
    const char=value[i++];
    if(char==='(')depth++;
    if(char===')')depth--;
    if(depth>0)inside+=char;
   }
   if(depth!==0)throw Error('投影括号未闭合');
   layers.push(parseSingle(inside));
   if(layers.length>maxLayers)throw Error('投影最多 8 层');
  }
  if(!layers.length)throw Error('未找到投影');
  return {editable:true,layers};
 }catch(error){return {editable:false,layers:[],reason:'原有滤镜包含无法安全拆分的效果（'+error.message+'），请通过自定滤镜编辑'};}
}
export function serializeShadowFilter(layers){
 if(!Array.isArray(layers)||layers.length>maxLayers)throw Error('投影最多 8 层');
 if(!layers.length)return 'none';
 return layers.map(layer=>{
  const {x,y,blur,color}=normalizeShadow(layer);
  return 'drop-shadow('+x+'px '+y+'px '+blur+'px '+color+')';
 }).join(' ');
}
export function editShadowStack(css,action,{fallback='none'}={}){
 if(!css||typeof css!=='object'||Array.isArray(css))throw Error('样式参数无效');
 const parsed=parseShadowFilter(css.filter??fallback);
 if(!parsed.editable)throw Error(parsed.reason);
 const layers=parsed.layers.map(layer=>({...layer}));
 if(!action||typeof action!=='object')throw Error('投影操作无效');
 const index=Number(action.index);
 if(action.type==='add'){
  if(layers.length>=maxLayers)throw Error('最多添加 8 层投影');
  layers.push(defaultShadow());
 }else{
  if(!Number.isInteger(index)||index<0||index>=layers.length)throw Error('投影索引失效');
  if(action.type==='remove')layers.splice(index,1);
  else if(action.type==='move'){
   const delta=Number(action.delta);
   if(![-1,1].includes(delta)||index+delta<0||index+delta>=layers.length)
    throw Error('投影已经到达最前或最后');
   [layers[index],layers[index+delta]]=[layers[index+delta],layers[index]];
  }else if(action.type==='edit'){
   if(!['x','y','blur','color'].includes(action.field))throw Error('不支持的投影属性');
   layers[index][action.field]=action.value;
  }else throw Error('未知的投影操作');
 }
 const filter=serializeShadowFilter(layers);
 return {...css,filter};
}
