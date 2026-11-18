/**
 * Conservative, pure admission check for turning an editor-added free layer
 * into a stand-alone HTML element during site export.
 *
 * New layers are normally portable editor patches, not source DOM nodes.
 * Only trivial root-level text and parametric vector shapes can be baked
 * without reproducing the entire runtime/layout engine.
 */
const addedSelector=/^\[data-studio-added="([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})"\]$/i;
const allowedPatch=new Set(['element','design','binding','text','css','attributes','color','background-color']);
const allowedDesign=new Set(['name','label','locked','smart','z','width','height','fontSize','opacity','hidden','deleted']);
const allowedText=new Set(['kind','id','text','x','y','w','h']);
const allowedVector=new Set(['kind','id','vector','shape','svg','x','y','w','h']);
const simpleShapes=new Set(['rect','rounded','ellipse','line','polygon']);
const numeric=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;

export function planStaticAddedElement(selector,patch){
 const match=addedSelector.exec(selector),e=patch?.element,d=patch?.design||{};
 if(!match||!e||e.id!==match[1]||!patch||typeof patch!=='object')return null;
 if(Object.keys(patch).some(key=>!allowedPatch.has(key)))return null;
 if(patch.binding&&(patch.binding.tag!=='div'||patch.binding.namespace!=='http://www.w3.org/1999/xhtml'))return null;
 if(Object.keys(d).some(key=>!allowedDesign.has(key)))return null;
 if(!numeric(e.x,-100000,100000)||!numeric(e.y,-100000,100000)
   ||!numeric(e.w,1,100000)||!numeric(e.h,1,100000))return null;
 if(d.z!==undefined&&!numeric(d.z,-1000000,1000000))return null;
 if(d.width!==undefined&&!numeric(d.width,1,100000))return null;
 if(d.height!==undefined&&!numeric(d.height,1,100000))return null;
 if(d.fontSize!==undefined&&!numeric(d.fontSize,1,1000))return null;
 if(d.opacity!==undefined&&!numeric(d.opacity,0,1))return null;
 if(e.kind==='text'){
  if(Object.keys(e).some(key=>!allowedText.has(key))
    ||typeof e.text!=='string'||e.text.length>20000)return null;
 }else if(e.kind==='vector'){
  if(Object.keys(e).some(key=>!allowedVector.has(key))
    ||!simpleShapes.has(e.shape?.kind)
    ||typeof e.svg!=='string'||e.svg.length>500000
    ||!e.vector||!Array.isArray(e.vector.paths)||e.vector.paths.length!==1)return null;
 }else return null;
 // Other patches can still contain unsupported local CSS. They are baked by
 // the existing conservative CSS compiler, or kept as an explicit residual.
 return {id:e.id,kind:e.kind,x:e.x,y:e.y,w:e.w,h:e.h,
  text:e.kind==='text'?e.text:undefined,svg:e.kind==='vector'?e.svg:undefined,z:d.z};
}
