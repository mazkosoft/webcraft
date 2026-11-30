import {cleanStyle} from './model.js';
export const breakpointFor=width=>width<=480?'mobile':width<=991?'tablet':'desktop';
export const mediaFor={mobile:'(max-width:480px)',tablet:'(min-width:481px) and (max-width:991px)',desktop:'(min-width:992px)'};
export function effectivePatch(p,width=1440){const q=structuredClone(p),v=q.variants?.[breakpointFor(width)];if(v){q.design={...q.design,...v.design};q.css={...q.css,...v.css};if(v.attributes)q.attributes={...q.attributes,...v.attributes};if(v.svgAttrs)q.svgAttrs={...q.svgAttrs,...v.svgAttrs};if(v.appearance)q.appearance={...q.appearance,...v.appearance};Object.assign(q,v.properties||{});if(v.vector&&q.element)q.element.vector=structuredClone(v.vector);if(Object.hasOwn(v,'imageFill')&&q.element)q.element.imageFill=structuredClone(v.imageFill);if(v.shape&&q.element)q.element.shape={...q.element.shape,...v.shape};}return q;}
export function mergeEditedCSS(authored={},effective={},edited={}){
 const merged={...authored};
 for(const property of new Set([...Object.keys(effective),...Object.keys(edited)])){
  if(effective[property]===edited[property])continue;
  if(edited[property]===undefined)delete merged[property];else merged[property]=edited[property];
 }
 return merged;
}
function restoreUntouchedVariant(patch,base,variant){
 const restore=(target,original,overrides)=>{
  if(!target||!overrides)return;
  for(const [key,value] of Object.entries(overrides)){
   if(!Object.hasOwn(target,key)||JSON.stringify(target[key])!==JSON.stringify(value))continue;
   if(Object.hasOwn(original||{},key))target[key]=structuredClone(original[key]);else delete target[key];
  }
 };
 for(const group of ['css','design','attributes','svgAttrs','appearance']){
  restore(patch[group],base[group],variant[group]);
  if(!base[group]&&patch[group]&&!Object.keys(patch[group]).length)delete patch[group];
 }
 restore(patch,base,variant.properties);
 if(patch.element){
  restore(patch.element.shape,base.element?.shape,variant.shape);
  restore(patch.element,base.element,Object.fromEntries(['vector','imageFill'].filter(key=>Object.hasOwn(variant,key)).map(key=>[key,variant[key]])));
 }
}
export function mergeBreakpointEdit(base,next,width,local,{effective=false}={}){
 if(!local){
  const result=structuredClone(next),band=breakpointFor(width);
  for(const [key,patch] of Object.entries(result)){
   const previous=base[key];if(!previous?.variants)continue;
   if(effective&&previous.variants[band])restoreUntouchedVariant(patch,previous,previous.variants[band]);
   patch.variants=structuredClone(previous.variants);
  }
  return result;
 }
 const result=structuredClone(base),bp=breakpointFor(width);for(const key of Object.keys(result))if(!(key in next))delete result[key];
 for(const [key,edited]of Object.entries(next)){const original=result[key]??={};if(!effective&&JSON.stringify(edited)===JSON.stringify(original))continue;const visible=effectivePatch(original,width),target={...edited};delete target.design;delete target.variants;delete target.css;delete target.appearance;delete target.svgAttrs;delete target.attributes;result[key]={...original,...target};if(visible.design?.label!==undefined&&!('label' in (edited.design||{})))delete result[key].design.label;const changed={};for(const [field,value]of Object.entries(edited.design||{}))if(JSON.stringify(value)!==JSON.stringify(visible.design?.[field]))changed[field]=structuredClone(value);
  for(const field of ['smart','locked','name','z','label'])if(field in changed){(result[key].design??={})[field]=changed[field];delete changed[field];}
  const variants=result[key].variants??={},variant=variants[bp]??={};for(const field of Object.keys(variant.design||{}))if(!(field in (edited.design||{})))delete variant.design[field];for(const property of Object.keys(variant.css||{}))if(!(property in (edited.css||{})))delete variant.css[property];const cssChanged={};for(const [property,value]of Object.entries(edited.css||{}))if(value!==visible.css?.[property])cssChanged[property]=value;if(Object.keys(cssChanged).length)variant.css={...variant.css,...cssChanged};if(Object.keys(changed).length)variant.design={...variant.design,...changed};
  for(const name of Object.keys(variant.svgAttrs||{}))if(!(name in (edited.svgAttrs||{})))delete variant.svgAttrs[name];for(const name of Object.keys(variant.attributes||{}))if(!(name in (edited.attributes||{})))delete variant.attributes[name];for(const [name,value]of Object.entries(edited.attributes||{}))if(value!==visible.attributes?.[name])(variant.attributes??={})[name]=value;
  for(const [name,value]of Object.entries(edited.svgAttrs||{}))if(value!==visible.svgAttrs?.[name])(variant.svgAttrs??={})[name]=value;
  for(const part of ['before','after'])if(JSON.stringify(edited.appearance?.[part])!==JSON.stringify(visible.appearance?.[part]))(variant.appearance??={})[part]=structuredClone(edited.appearance?.[part]??null);
  for(const prop of ['color','background-color'])if(edited[prop]!==effective[prop]){(variant.properties??={})[prop]=edited[prop];if(original[prop]===undefined)delete result[key][prop];else result[key][prop]=original[prop];}
  if(edited.element?.vector&&original.element?.vector&&JSON.stringify(edited.element.vector)!==JSON.stringify(visible.element.vector)){variant.vector=structuredClone(edited.element.vector);result[key].element.vector=structuredClone(original.element.vector);}
  if(edited.element&&original.element&&JSON.stringify(edited.element.imageFill)!==JSON.stringify(visible.element?.imageFill)){variant.imageFill=structuredClone(edited.element.imageFill??null);result[key].element.imageFill=structuredClone(original.element.imageFill??null);}
  if(edited.element?.shape&&original.element?.shape&&JSON.stringify(edited.element.shape)!==JSON.stringify(visible.element.shape)){variant.shape=structuredClone(edited.element.shape);result[key].element.shape=structuredClone(original.element.shape);}
  // Do not manufacture no-op breakpoint overrides on untouched objects:
  // those are semantically empty but block strict static publication.
  for(const name of ['css','design','attributes','svgAttrs','appearance','properties'])
   if(variant[name]&&typeof variant[name]==='object'&&!Object.keys(variant[name]).length)delete variant[name];
  if(!Object.keys(variant).length)delete variants[bp];
  if(!Object.keys(variants).length)delete result[key].variants;
 }return result;
}
export function validateMotion(m){
 if(m==null)return null;if(!m||!['load','hover','click','scroll'].includes(m.trigger)||!Number.isFinite(m.duration)||m.duration<1||m.duration>600000||!Number.isFinite(m.delay)||m.delay<0||m.delay>600000||!['linear','ease','ease-in','ease-out','ease-in-out'].includes(m.easing)||!['normal','alternate'].includes(m.direction)||!(m.iterations==='infinite'||Number.isInteger(m.iterations)&&m.iterations>=1&&m.iterations<=1000)||!Array.isArray(m.frames)||m.frames.length<2||m.frames.length>60)throw new Error('动画参数无效');
 return {...m,frames:m.frames.map(f=>{if(!Number.isFinite(f.offset)||f.offset<0||f.offset>1)throw new Error('关键帧位置无效');const q={offset:f.offset};for(const [key,value]of Object.entries(f)){if(key==='offset')continue;if(!['transform','opacity','color','backgroundColor','translate','rotate','scale'].includes(key))throw new Error('不支持的动画属性');if(key==='opacity'){if(!Number.isFinite(Number(value))||Number(value)<0||Number(value)>1)throw new Error('透明度无效');q.opacity=Number(value);}else q[key]=cleanStyle(value);}return q;}).sort((a,b)=>a.offset-b.offset)};
}
