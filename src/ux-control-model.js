import {parseColor,cssColor} from './color-model.js';
/** Presentation helpers. No project data or undo state is stored here. */
export const cornerNames=['top-left','top-right','bottom-right','bottom-left'];
export const cornerKeys=cornerNames.map(name=>'border-'+name+'-radius');
export function scalarRadius(raw){
 const value=String(raw??'').trim();
 const match=/^([+-]?\d*\.?\d+)(px|%|em|rem|vw|vh|vmin|vmax)?$/i.exec(value);
 return match&&Number.isFinite(Number(match[1]))?{value:Number(match[1]),unit:match[2]||'px',complex:false}:{value:null,unit:'',complex:!!value};
}
/** One explicit uniform-radius edit overrides independent corner values in the edited scope.
 * Keep the shorthand for compatibility with existing preset/provenance code. */
export function uniformRadiusEdit(css,value){
 const next={...css,'border-radius':value};
 for(const key of cornerKeys)next[key]=value;
 return next;
}
export function ordinaryTaskActions(s){
 if(!s||s.count!==1||s.shared||s.part||s.stateEditing||s.imageEditing||s.pathMode||s.gradientMode||s.locked||s.component||s.raster||!s.screenBounds)return [];
 if(s.text)return ['text','text-color'];
 if(s.container)return ['appearance',...(s.layout?.enabled?['layout','row','column','grid']:[])];
 return ['paint','appearance'];
}
/** Clamp within the canvas, and prefer a position not covering the selection. */
export function taskbarPosition(area,target,width,height,manual=null,pad=8){
 if(!area||!target||width<=0||height<=0||area.right-area.left<width+2*pad||area.bottom-area.top<height+2*pad)return null;
 const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
 const fit=([x,y])=>({x:clamp(x,area.left+pad,area.right-width-pad),y:clamp(y,area.top+pad,area.bottom-height-pad)});
 if(manual)return fit([manual.x,manual.y]);
 // Canvas handles extend outside the selected object at fixed screen-pixel
 // distances, including the structure grip and Frame split buttons.
 const safe={left:target.left-36,right:target.right+36,top:target.top-40,bottom:target.bottom+36};
 const choices=[[safe.right+4,target.top],[safe.left-width-4,target.top],[target.left,safe.bottom+4],[target.left,safe.top-height-4]];
 const best=choices.map((c,i)=>{const p=fit(c);return {...p,i,overlap:Math.max(0,Math.min(p.x+width,safe.right)-Math.max(p.x,safe.left))*Math.max(0,Math.min(p.y+height,safe.bottom)-Math.max(p.y,safe.top))};}).sort((a,b)=>a.overlap-b.overlap||a.i-b.i)[0];
 // If there is no safe floating position, use the existing toolbar rather
 // than covering a resize, split or structure control.
 return best.overlap>0?null:best;
}

/** A scalar control must never present the first token of a compound CSS value. */
export function cssNumericPresentation(property,raw,defaultUnit='px'){
 const text=String(raw??'').trim(),match=/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)([a-z%]*)$/i.exec(text);
 const n=match?Number(match[1]):NaN;
 if(!Number.isFinite(n))return {value:null,unit:'',complex:!!text};
 if(property==='opacity')return {value:match[2]==='%'?n:n*100,unit:'%',complex:false};
 return {value:n,unit:match[2]||(property==='line-height'?'':defaultUnit),complex:false};
}
/** Retain authored units, including the unitless line-height multiplier. */
export function numericCSSValue(property,value,authored,defaultUnit=''){
 const n=Number(value);if(!Number.isFinite(n)||String(value).trim()==='')throw Error('请输入有效数值');
 if(property==='opacity')return String(n/100);
 const raw=String(authored??'').trim();
 const scalar=cssNumericPresentation(property,raw,defaultUnit);
 const unit=scalar.value===null?defaultUnit:scalar.unit;
 return String(n)+unit;
}

/** An independent alpha edit must not rewrite other CSS or a composite paint. */
export function editSolidFillAlpha(own,computed,percentage){
 if(!Number.isFinite(percentage)||percentage<0||percentage>100)return null;
 if((own['background-image']??computed['background-image']??'none')!=='none')return null;
 const current=parseColor(own['background-color']??computed['background-color']);
 if(!current)return null;
 return {...own,'background-color':cssColor(current.hex,percentage/100)};
}

const rasterTypes={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',avif:'image/avif'};
/** Only local raster files; SVG and arbitrary code stay in their existing import path. */
export function rasterAssetURL(file){
 const extension=String(file?.path??'').split('.').pop().toLowerCase(),type=Object.hasOwn(rasterTypes,extension)?rasterTypes[extension]:null;
 if(!type||typeof file.data!=='string'||!file.data||file.data.length>14*1024*1024||!/^[A-Za-z0-9+/]+={0,2}$/.test(file.data))return null;
 return `data:${type};base64,${file.data}`;
}
