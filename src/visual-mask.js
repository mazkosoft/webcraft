import {validateVector,vectorSVG} from './drawing.js';
import {parametricVector} from './parametric.js';

export function validateVisualMask(mask){
 if(!mask||typeof mask!=='object'||Array.isArray(mask)||
    Object.keys(mask).some(key=>!['mode','vector','enabled','inverted','source','position'].includes(key))||
    !['clip','alpha','luminance'].includes(mask.mode)||typeof mask.enabled!=='boolean'||typeof mask.inverted!=='boolean'||
    mask.source!==undefined&&(typeof mask.source!=='string'||!/^\[data-studio-added="[-a-z0-9]{1,90}"\]$/i.test(mask.source))||
    mask.position!==undefined&&(!Array.isArray(mask.position)||mask.position.length!==2||mask.position.some(value=>!Number.isFinite(value)||Math.abs(value)>10000)))
  throw Error('蒙版设置无效');
 validateVector(mask.vector);
 return mask;
}

export function maskVectorFromPatch(patch){
 const element=patch?.element;
 if(!element?.vector)return null;
 const vector=element.shape?parametricVector(element,patch.design?.width||element.w,patch.design?.height||element.h):element.vector;
 const gradient=patch.design?.gradient,strokeGradient=patch.design?.strokeGradient;
 if(!gradient&&!strokeGradient)return vector;
 return {...vector,paths:vector.paths.map(path=>({...path,gradient:gradient||path.gradient,
  strokeGradient:strokeGradient||path.strokeGradient}))};
}

export function resolveVisualMask(mask,patches){
 if(!mask.source)return mask;
 const source=patches[mask.source];
 const vector=source?.design?.deleted?null:maskVectorFromPatch(source);
 return vector?{...mask,vector}:mask;
}

export function visualMaskImage(mask){
 const {vector,mode,inverted}=validateVisualMask(mask);
 const pathSource=mode==='clip'?{...vector,paths:vector.paths.map(path=>({...path,
  fill:'#ffffff',stroke:'none',gradient:null,strokeGradient:null,fillLayers:[],strokeLayers:[],
  opacity:1,fillOpacity:1}))}:vector;
 let svg=vectorSVG({id:'mask',vector:pathSource});
 const start=svg.indexOf('>')+1;
 if(inverted){
  const conversion=mode==='luminance'?'<feColorMatrix type="luminanceToAlpha"/>':'';
  const [x,y,width,height]=vector.viewBox;
  const filter='<defs><filter id="inverse" filterUnits="userSpaceOnUse" x="'+x+'" y="'+y+'" width="'+width+'" height="'+height+'" color-interpolation-filters="sRGB">'+conversion+
   '<feComponentTransfer><feFuncA type="table" tableValues="1 0"/></feComponentTransfer></filter></defs>';
  svg=svg.slice(0,start)+filter+'<g filter="url(#inverse)">'+svg.slice(start,-6)+'</g></svg>';
 }
 return 'data:image/svg+xml,'+encodeURIComponent(svg);
}

export function visualMaskCSS(mask){
 if(!mask?.enabled)return {};
 return {'mask-image':'url("'+visualMaskImage(mask)+'")',
  'mask-mode':mask.mode==='luminance'&&!mask.inverted?'luminance':'alpha',
  'mask-size':'100% 100%','mask-position':mask.position?.map(value=>value+'px').join(' ')||'center','mask-repeat':'no-repeat'};
}
