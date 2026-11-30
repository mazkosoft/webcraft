/**
 * Conservative, pure admission check for turning an editor-added free layer
 * into a stand-alone HTML element during site export.
 *
 * New layers are normally portable editor patches, not source DOM nodes.
 * Only trivial root-level text, raster images and parametric vector shapes can be baked
 * without reproducing the entire runtime/layout engine.
 */
import {planResponsiveLayout,safeLayoutSnapshot,snapshotImageSources} from './native-responsive-layout.js';
import {validateVector,vectorSVG} from './drawing.js';
import {imageFillGeometry,validateImageFill} from './image-fill.js';
import {parametricVector} from './parametric.js';
import {validateVisualStates,validateBehavior} from './interaction-model.js';
import {planStaticAppearance} from './native-appearance-export.js';
const addedSelector=/^\[data-studio-added="([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})"\]$/i;
const allowedPatch=new Set(['element','design','binding','text','css','attributes','color','background-color','variants','states','behavior','domOrder','componentRef','componentStyleSource','appearance']);
const allowedDesign=new Set(['name','label','locked','smart','framePartition','z','width','height','fontSize','opacity','hidden','deleted','x','y','rotation','scaleX','scaleY']);
const allowedText=new Set(['kind','id','text','x','y','w','h']);
const allowedVector=new Set(['kind','id','vector','shape','svg','imageFill','x','y','w','h']);
const maskSizeCSS=/^(?:(?:min-|max-)?(?:width|height|inline-size|block-size)|box-sizing|aspect-ratio|display|padding(?:-|$)|border(?:-|$))/;
const allowedImage=new Set(['kind','id','src','x','y','w','h','naturalWidth','naturalHeight','parent','anchor']);
const allowedSnapshot=new Set(['kind','id','snapshot','parent','x','y','w','h','flowEdge']);
const safeImageExtension=/\.(?:png|jpe?g|gif|webp|avif|svg)$/i;
function portableImageURL(src,page,assets){
 if(typeof src!=='string'||src.length>520||!assets||!assets.size||
  /[\\?#:\x00-\x1f]/.test(src)||src.startsWith('/'))return null;
 const parts=page.split('/').slice(0,-1);
 for(const segment of src.split('/')){
  if(segment==='..'){
   if(!parts.length)return null;
   parts.pop();
  }else if(segment==='.'||segment===''||segment==='node_modules'||segment==='__MACOSX')return null;
  else parts.push(segment);
 }
 const asset=parts.join('/');
 if(!safeImageExtension.test(asset)||!assets.has(asset))return null;
 // A preserved SVG is validated in validateSource and must be an editor-owned resource.
 if(/\.svg$/i.test(asset)&&!/^assets\/studio-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\.svg$/i.test(asset))return null;
 // Normalize URLs without altering the editor's own binary project paths.
 return src.split('/').map(s=>s==='..'?s:encodeURIComponent(s)).join('/');
}
const simpleShapes=new Set(['rect','rounded','ellipse','line','polygon']);
const numeric=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;

export function planStaticAddedElement(selector,patch,{path='index.html',assets=null}={}){
 let snapshot,svg,maskImage;
 const match=addedSelector.exec(selector),e=patch?.element,d=patch?.design||{};
 if(!match||!e||e.id!==match[1]||!patch||typeof patch!=='object')return null;
 if(Object.keys(patch).some(key=>!allowedPatch.has(key)))return null;
 if(patch.variants&&!planResponsiveLayout(patch.variants))return null;
 // Only normal HTML content regions can carry the editor's native
 // decorations. Use the same exact planner as the existing DOM compiler.
 if(Object.hasOwn(patch,'appearance')&&(
  e.kind!=='snapshot'||!['div','section','article','main','aside','header','footer','nav','figure','a','button','span','label'].includes(e.snapshot?.tag)||
  planStaticAppearance(patch.appearance,patch.variants)===null))return null;
 if(patch.domOrder!==undefined&&(!Array.isArray(patch.domOrder)||patch.domOrder.some(key=>typeof key!=='string')||new Set(patch.domOrder).size!==patch.domOrder.length))return null;
 if(patch.behavior!==undefined){try{validateBehavior(patch.behavior);}catch{return null;}}
 if(patch.states!==undefined){try{validateVisualStates(patch.states);}catch{return null;}}
 if(patch.binding&&(patch.binding.tag!==(e.kind==='image'?'img':e.kind==='snapshot'?e.snapshot?.tag:'div')||patch.binding.namespace!=='http://www.w3.org/1999/xhtml'))return null;
 if(Object.keys(d).some(key=>!allowedDesign.has(key)))return null;
 if(!numeric(e.x,-100000,100000)||!numeric(e.y,-100000,100000)
   ||!numeric(e.w,1,100000)||!numeric(e.h,1,100000))return null;
 if(d.z!==undefined&&!numeric(d.z,-1000000,1000000))return null;
 if(d.x!==undefined&&!numeric(d.x,-100000,100000))return null;
 if(d.y!==undefined&&!numeric(d.y,-100000,100000))return null;
 if(d.rotation!==undefined&&!numeric(d.rotation,-100000,100000))return null;
 if(d.scaleX!==undefined&&(typeof d.scaleX!=='number'||!numeric(Math.abs(d.scaleX),.01,100)))return null;
 if(d.scaleY!==undefined&&(typeof d.scaleY!=='number'||!numeric(Math.abs(d.scaleY),.01,100)))return null;
 // The canvas applies design transforms after local CSS. Promoting a patch
 // that separately overrides those CSS longhands would silently change the
 // computed cascade, so retain the tested runtime fallback for such objects.
 if(['translate','rotate','scale'].some(key=>Object.hasOwn(patch.css||{},key)))return null;
 if(d.width!==undefined&&!numeric(d.width,1,100000))return null;
 if(d.height!==undefined&&!numeric(d.height,1,100000))return null;
 if(d.fontSize!==undefined&&!numeric(d.fontSize,1,1000))return null;
 if(d.opacity!==undefined&&!numeric(d.opacity,0,1))return null;
 if(e.kind==='text'){
  if(Object.keys(e).some(key=>!allowedText.has(key))
    ||typeof e.text!=='string'||e.text.length>20000)return null;
 }else if(e.kind==='snapshot'){
  if(Object.keys(e).some(key=>!allowedSnapshot.has(key))||!safeLayoutSnapshot(e.snapshot)||
   e.parent!==undefined&&(typeof e.parent!=='string'||e.parent.length>3000||e.parent===selector||e.parent.startsWith('@text/')))return null;
  snapshot=structuredClone(e.snapshot);
  for(const attrs of snapshotImageSources(snapshot)){
   const src=portableImageURL(attrs.src,path,assets);if(!src)return null;
   attrs.src=src;
  }
 }else if(e.kind==='image'){
  if(Object.keys(e).some(key=>!allowedImage.has(key)))return null;
  if(e.parent!==undefined&&(typeof e.parent!=='string'||!e.parent||e.parent.length>3000||
   e.parent===selector||e.parent.startsWith('@text/')))return null;
  // An active anchor needs layout-aware remapping. In document flow it
  // is deliberately dormant, and the native parent supplies positioning.
  if(e.anchor!==undefined&&(!e.parent||patch.css?.position!=='static'||patch.variants||
   !numeric(e.anchor?.x,-100000,100000)||!numeric(e.anchor?.y,-100000,100000)))return null;
  if(e.naturalWidth!==undefined&&!numeric(e.naturalWidth,1,100000))return null;
  if(e.naturalHeight!==undefined&&!numeric(e.naturalHeight,1,100000))return null;
  if(!portableImageURL(e.src,path,assets))return null;
 }else if(e.kind==='vector'){
  if(Object.keys(e).some(key=>!allowedVector.has(key))
    ||e.shape!==undefined&&!simpleShapes.has(e.shape?.kind)
    ||typeof e.svg!=='string'||e.svg.length>500000
    ||!e.vector||!Array.isArray(e.vector.paths))return null;
  try{
   validateVector(e.vector);
   svg=e.svg;
   if(e.imageFill!==undefined){
    // Fixed art can use native clipping. Responsive mask sizing still needs
    // the explicit runtime path; do not misrepresent those exports.
    if(patch.variants||Object.keys(patch.css||{}).some(key=>maskSizeCSS.test(key)))return null;
    const fill=validateImageFill(e.imageFill);
    if(!/\.(?:png|jpe?g|gif|webp|avif)$/i.test(fill.src)||fill.src.split('/').includes('..'))return null;
    const src=portableImageURL('../'.repeat(path.split('/').length-1)+fill.src,path,assets);
    if(!src)return null;
    const w=d.width??e.w,h=d.height??e.h,vector=e.shape?parametricVector(e,w,h):e.vector;
    const geometry=imageFillGeometry(fill,vector.viewBox,[w,h]);
    if(!Object.values(geometry).every(v=>Number.isFinite(v)&&Math.abs(v)<=1e6)||geometry.w<=0||geometry.h<=0)return null;
    maskImage={src,...geometry};
    svg=vectorSVG({id:e.id,vector});
   }
  }catch{return null;}
 }else return null;
 // Other patches can still contain unsupported local CSS. They are baked by
 // the existing conservative CSS compiler, or kept as an explicit residual.
 return {id:e.id,kind:e.kind,x:e.x,y:e.y,w:e.w,h:e.h,
  text:e.kind==='text'?e.text:undefined,svg,z:d.z,
  translateX:d.x,translateY:d.y,rotation:d.rotation,scaleX:d.scaleX,scaleY:d.scaleY,
  src:e.kind==='image'?portableImageURL(e.src,path,assets):undefined,
  snapshot,...(maskImage?{maskImage}:{}),
  parent:['snapshot','image'].includes(e.kind)?e.parent:undefined};
}
