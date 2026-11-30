import {validateAppearance} from './appearance-model.js';
import {gradientPaint} from './gradient-data.js';
const stylesheetSafe=(name,value)=>/^(?:--[a-z\d_-]+|-?[a-z][a-z\d-]*)$/i.test(name)&&typeof value==='string'&&!/[\x00-\x1f{};]/.test(value);
// Shared admission check: no partial static representation of a decoration.
export function planStaticAppearance(items,variants={}){
 try{validateAppearance(items);}catch{return null;}
 if(Object.values(variants||{}).some(v=>v&&Object.hasOwn(v,'appearance')))return null;
 const result=[];
 for(const [part,item] of Object.entries(items)){
  if(!item)continue;
  const css={...item.css};
  if(item.gradient!=null){
   // The normalized radial geometry and exact nondegenerate horizontal or
   // vertical linear axes produce CSS independent of the rendered box size.
   // A diagonal may change with aspect ratio; leave it to the runtime.
   const g=item.gradient,dx=g.end.x-g.start.x,dy=g.end.y-g.start.y;
   if(g.type!=='radial'&&!((dx===0&&dy!==0)||(dy===0&&dx!==0)))return null;
   css['background-image']=gradientPaint(g,200,100);
  }
  if(item.hidden)css.display='none';
  const declarations=[];
  for(const [key,value] of Object.entries(css)){
   if(!value.trim()||!stylesheetSafe(key,value)||/[<>\\]/.test(value)||/!\s*important/i.test(value)||value.includes('/*')||value.includes('*/'))return null;
   if(typeof CSS!=='undefined'&&typeof CSS.supports==='function'&&!CSS.supports(key,value))return null;
   declarations.push(key+':'+value+' !important;');
  }
  if(declarations.length)result.push({part,css:declarations.join('')});
 }
 return result;
}
