import {applyDOMOrder} from './layout-structure.js';
import {stateCSS,validateBehavior,runVisibilityActions} from './interaction-model.js';
import {planStaticAddedElement} from './static-added-export.js';
import {planResponsiveLayout,siteSnapshotClasses} from './native-responsive-layout.js';
import {parsePath} from './drawing.js';
import {planStaticAppearance} from './native-appearance-export.js';
import {nativeNestedTranslation} from './native-nested-position.js';
export {planStaticAppearance} from './native-appearance-export.js';
/**
 * Source-faithful export compiler.
 * Visual changes that can be described as persistent HTML attributes or inline CSS
 * are baked into the document. Unsupported operations are returned as residual
 * patches for the original runtime, never silently ignored.
 */
const clone=value=>structuredClone(value);
const passiveDesign=new Set(['name','label','locked','smart','framePartition']);
const staticDesign={width:'width',height:'height',fontSize:'font-size',opacity:'opacity',background:'background-image'};

export function nativePatchPlan(patch={}){
 const native={},residual={},uncompiled=[];
 for(const [key,value] of Object.entries(patch)){
  if(['text','src','color','background-color','attributes','svgAttrs','css','states','behavior'].includes(key))native[key]=clone(value);
  else if(key==='design'){
   const baked={},left={};
   for(const [name,v] of Object.entries(value||{})){
    if(name in staticDesign||name==='deleted'||name==='hidden'&&v===true)baked[name]=v;
    else if(!passiveDesign.has(name)){left[name]=clone(v);uncompiled.push('design.'+name);}
   }
   if(Object.keys(baked).length)native.design=baked;
   if(Object.keys(left).length)residual.design=left;
  }else if(['componentRef','componentStyleSource'].includes(key)){
   // M5 editor-only provenance is already materialized into the validated
   // standalone element; never publish an editor master ID to public HTML.
  }else if(key==='binding')residual.binding=clone(value);
  else {residual[key]=clone(value);uncompiled.push(key);}
 }
 // Binding must follow whichever portion still needs the runtime.
 if(!Object.keys(residual).some(k=>k!=='binding'))delete residual.binding;
 return {native,residual,uncompiled};
}

const escapedJson=object=>JSON.stringify(object).replace(/</g,'\\u003c');

function mountNativeBehaviors(records,apply){
 const displayOverrides=new WeakMap();
 const lookup=id=>document.querySelector('[data-webcraft-interaction-node="'+id+'"]');
 for(const {source,event,steps} of records){
  const node=lookup(source);if(!node)continue;
  const actions=steps.map(step=>({step,target:lookup(step.target)}));
  node.addEventListener(event,event=>apply(node,event,actions,'data-webcraft-interaction-hidden',undefined,undefined,displayOverrides));
 }
}

function appendNativeBehaviors(doc,pending,{path,residuals,applied,warnings}){
 const records=[],labels=new Map();let index=0;
 function label(node){
  if(labels.has(node))return labels.get(node);
  let key;do{key='wc'+(++index);}while(doc.querySelector('[data-webcraft-interaction-node="'+key+'"]'));
  node.setAttribute('data-webcraft-interaction-node',key);labels.set(node,key);return key;
 }
 for(const {selector,node,behavior,binding} of pending){
  try{
   validateBehavior(behavior);
   if(!node.isConnected||!node.matches('button, a[href], input[type=button], input[type=submit], input[type=reset]'))throw Error('请选择原生按钮或链接，保证键盘可触发');
   const joined=[behavior,...(behavior.steps||[])].map(step=>({step,target:selectorNode(doc,step.target)}));
   if(joined.some(({target})=>!target||target===node||node.contains(target)||target.contains(node)||target.closest('head')||target===doc.documentElement||target===doc.body))throw Error('行为目标无法静态定位或会隐藏触发对象');
   records.push({source:label(node),event:behavior.event,steps:joined.map(({step,target})=>({action:step.action,condition:step.condition,target:label(target)}))});
   applied.push(selector+' · 原生网页交互');
  }catch(error){
   const rest=(residuals[selector]??={});rest.behavior=behavior;if(binding&&!rest.binding)rest.binding=binding;
   const warning=warnings.find(item=>item.selector===selector);
   const reason='无法静态编译交互：'+error.message;
   if(warning)warning.uncompiled.push(reason);else warnings.push({path,selector,uncompiled:[reason]});
  }
 }
 if(!records.length)return;
 const style=doc.createElement('style');style.textContent='[data-webcraft-interaction-hidden="true"]:is(#__webcraft_visibility_a,[data-webcraft-interaction-hidden="true"]):is(#__webcraft_visibility_b,[data-webcraft-interaction-hidden="true"]){display:none!important}';(doc.head||doc.documentElement).append(style);
 const script=doc.createElement('script');script.dataset.webcraftInteractions='';
 script.textContent='('+mountNativeBehaviors.toString()+')('+escapedJson(records)+','+runVisibilityActions.toString()+')';
 (doc.body||doc.documentElement).append(script);
}
const selectorNode=(doc,selector)=>{
 try{const matches=doc.querySelectorAll(selector);return matches.length===1?matches[0]:null;}catch{return null;}
};
/** Text-node selectors use the same source-hash and child index contract as the canvas. */
function selectorTextNode(doc,key){
 try{
  if(!key.startsWith('@text/'))return null;
  const split=key.lastIndexOf('/');if(split<6)return null;
  const [offset,source]=key.slice(split+1).split('~');
  if(!/^(0|[1-9]\d*)$/.test(offset)||source&&source!==doc.documentElement.getAttribute('data-studio-source'))return null;
  const parent=selectorNode(doc,decodeURIComponent(key.slice(6,split)));
  const node=parent?.childNodes?.[Number(offset)];
  return node?.nodeType===3&&node.parentElement===parent?node:null;
 }catch{return null;}
}
const stylesheetSafe=(name,value)=>{
 if(!/^(?:--[a-z\d_-]+|-?[a-z][a-z\d-]*)$/i.test(name)||typeof value!=='string'||/[\x00-\x1f{};]/.test(value))return false;
 return true;
};
// Only compile dimension-independent declarations. Gradient geometry and
// breakpoint replacements still require the existing runtime; never bake
// part of an appearance record when its remaining cascade is unresolved.
function bakeStaticAppearance(doc,node,items,variants,sequence){
 const plan=planStaticAppearance(items,variants);
 if(!plan||node.namespaceURI!=='http://www.w3.org/1999/xhtml')return null;
 if(!plan.length)return [];
 const attr='data-webcraft-native-decoration';
 if(node.getAttribute(attr)!==null)return null;
 let id;
 do{id='decoration-'+(++sequence.value);}while(doc.querySelectorAll('['+attr+'="'+id+'"]').length);
 node.setAttribute(attr,id);
 const owner='['+attr+'="'+id+'"]';
 // Match the canvas override's two-ID specificity without targeting other owners.
 const scoped=':is(#__studio_appearance_a,'+owner+'):is(#__studio_appearance_b,'+owner+')';
 return plan.map(({part,css})=>scoped+'::'+part+'{'+css+'}');
}
const style=(element,key,value,priority='important')=>{
 if(!stylesheetSafe(key,value))return false;
 element.style.setProperty(key,value,priority);return true;
};
const nativeAttr=(element,name,value)=>{
 if(!/^[a-zA-Z_:][a-zA-Z0-9:_.-]*$/.test(name)||/^on/i.test(name))return false;
 if(value===null)element.removeAttribute(name);else element.setAttribute(name,value);
 return true;
};
// The vector is generated by vectorSVG before reaching this compiler. Recheck
// the serialized SVG anyway: imported/custom SVG with executable content must
// never be silently promoted into a script-free static page.
function safeStaticShape(doc,source){
 if(typeof source!=='string'||source.length>500000)return null;
 const xml=new DOMParser().parseFromString(source,'image/svg+xml');
 const svg=xml.documentElement;
 if(svg.localName!=='svg'||svg.namespaceURI!=='http://www.w3.org/2000/svg'||xml.querySelector('parsererror'))return null;
 const rootAttrs=new Set(['xmlns','viewBox','preserveAspectRatio','style']);
 const pathAttrs=new Set(['data-vector-path','data-vector-fill-layer','data-vector-stroke-layer','pointer-events','d','fill','stroke','stroke-dasharray','stroke-dashoffset','stroke-width','opacity','fill-rule','stroke-linecap','stroke-linejoin','fill-opacity','stroke-opacity','transform']);
 const linearAttrs=new Set(['id','x1','y1','x2','y2']),radialAttrs=new Set(['id','cx','cy','r']);
 const stopAttrs=new Set(['offset','stop-color','stop-opacity']);
 const list=[svg,...svg.querySelectorAll('*')],tags=new Map([['svg',0],['defs',0],['linearGradient',0],['radialGradient',0],['stop',0],['path',0]]);
 if(list.length>2200)return null;
 const number=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
 const numeric=(s,min=-1e6,max=1e6)=>number.test(s)&&Number.isFinite(Number(s))&&Number(s)>=min&&Number(s)<=max;
 const tuple=(s,n,min=-1e6,max=1e6)=>{const a=s.trim().split(/[\s,]+/);return a.length===n&&a.every(value=>numeric(value,min,max));};
 const gradients=new Set(),references=[],pathIndices=new Set();
 for(const node of list){
  const tag=node.localName,parent=node.parentElement?.localName;
  if(node.namespaceURI!=='http://www.w3.org/2000/svg'||!tags.has(tag))return null;
  tags.set(tag,tags.get(tag)+1);
  if(node!==svg&&!(tag==='defs'&&parent==='svg'||['linearGradient','radialGradient'].includes(tag)&&parent==='defs'||tag==='stop'&&['linearGradient','radialGradient'].includes(parent)||tag==='path'&&parent==='svg'))return null;
  if(tag==='defs'&&tags.get(tag)>1||tag==='path'&&tags.get(tag)>1800||tag==='linearGradient'&&tags.get(tag)>1200||tag==='radialGradient'&&tags.get(tag)>1200)return null;
  const allowed=node===svg?rootAttrs:tag==='path'?pathAttrs:tag==='linearGradient'?linearAttrs:tag==='radialGradient'?radialAttrs:tag==='stop'?stopAttrs:new Set();
  for(const attr of node.attributes){
   const key=attr.name,value=attr.value;
   if(!allowed.has(key)||/[<>\x00-\x1f]/.test(value)||value.length>100000)return null;
   if(key==='style'&&value.replace(/\s/g,'')!=='width:100%;height:100%;display:block;overflow:visible')return null;
   if(key==='xmlns'&&value!=='http://www.w3.org/2000/svg')return null;
   if(key==='viewBox'&&(!tuple(value,4)||Number(value.trim().split(/[\s,]+/)[2])<=0||Number(value.trim().split(/[\s,]+/)[3])<=0))return null;
   if(key==='preserveAspectRatio'&&value!=='none')return null;
   if(key==='id'&&!/^[a-zA-Z][a-zA-Z0-9_.-]{0,127}$/.test(value))return null;
   if(['x1','y1','x2','y2','cx','cy'].includes(key)&&!numeric(value,-4,4)||key==='r'&&!numeric(value,.001,4))return null;
   if(['offset','stop-opacity','opacity','fill-opacity','stroke-opacity'].includes(key)&&!numeric(value,0,1))return null;
   if(key==='stroke-width'&&!numeric(value,0,10000)||key==='stroke-dashoffset'&&!numeric(value,-100000,100000))return null;
   if(key==='stroke-dasharray'&&value!=='none'&&(!value.trim()||value.trim().split(/[\s,]+/).length>16||!value.trim().split(/[\s,]+/).every(n=>numeric(n,0,10000))))return null;
   if(key==='data-vector-path'&&(!/^(?:0|[1-9]\d{0,2})$/.test(value)||pathIndices.has(value)))return null;
   if(['data-vector-fill-layer','data-vector-stroke-layer'].includes(key)&&!/^(?:0|[1-9]\d{0,2})-[0-3]$/.test(value))return null;
   if(key==='pointer-events'&&value!=='none')return null;
   if(key==='d'&&(value.length>100000||!/^[MmLlHhVvCcQqSsTtAaZz0-9+.,eE\s-]+$/.test(value)))return null;
   if(key==='transform'&&(!/^matrix\(([^)]+)\)$/.test(value)||!tuple(value.slice(7,-1),6)))return null;
   if(key==='stop-color'&&!/^#[0-9a-f]{6}$/i.test(value))return null;
   if(key==='fill-rule'&&!['evenodd','nonzero'].includes(value)||key==='stroke-linecap'&&!['butt','round','square'].includes(value)||key==='stroke-linejoin'&&!['miter','round','bevel'].includes(value))return null;
   if(['fill','stroke'].includes(key)){
    const match=/^url\(#([a-zA-Z][a-zA-Z0-9_.-]{0,127})\)$/.exec(value);
    if(match)references.push(match[1]);
    else if(!/^(?:none|currentColor|[a-z]+|#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([\d\s.,%/+\-]+\))$/i.test(value))return null;
   }
  }
  if(tag==='path'){
   if(!node.hasAttribute('d'))return null;
   const extra=node.hasAttribute('data-vector-fill-layer')||node.hasAttribute('data-vector-stroke-layer');
   if(extra===node.hasAttribute('data-vector-path')||node.hasAttribute('data-vector-fill-layer')&&node.hasAttribute('data-vector-stroke-layer'))return null;
   if(extra&&node.getAttribute('pointer-events')!=='none')return null;
   if(!extra)pathIndices.add(node.getAttribute('data-vector-path'));
   try{parsePath(node.getAttribute('d'));}catch{return null;}
  }
  if(['linearGradient','radialGradient'].includes(tag)){
   const gid=node.getAttribute('id');
   if(!gid||gradients.has(gid)||node.children.length<2||node.children.length>16)return null;
   gradients.add(gid);
  }
  if(tag==='stop'&&(!node.hasAttribute('offset')||!node.hasAttribute('stop-color')||!node.hasAttribute('stop-opacity')))return null;
 }
 if(!tags.get('path')||references.some(id=>!gradients.has(id)))return null;
 return doc.importNode(svg,true);
}
function staticSnapshotNode(doc,model,embeddedStates){
 if(Object.hasOwn(model,'text'))return doc.createTextNode(model.text);
 const node=doc.createElement(model.tag);
 if(model.states)embeddedStates.set(node,model.states);
 if(model.attrs?.class&&siteSnapshotClasses(model.attrs.class))node.setAttribute('class',model.attrs.class);
 if(model.tag==='a'&&model.attrs?.href)node.setAttribute('href',model.attrs.href);
 if(model.tag==='button')node.setAttribute('type','button');
 if(model.tag==='img'){
  node.setAttribute('src',model.attrs.src);node.setAttribute('alt',model.attrs.alt??'');
 }
 for(const [key,value] of Object.entries(model.styles))
  if(!style(node,key,value,''))return null;
 for(const child of model.children){
  const built=staticSnapshotNode(doc,child,embeddedStates);
  if(!built)return null;
  node.append(built);
 }
 return node;
}
function addStaticVectorImage(doc,svg,plan){
 const ns='http://www.w3.org/2000/svg',build=tag=>doc.createElementNS(ns,tag);
 const contours=[...svg.querySelectorAll(':scope > path[data-vector-path]')];
 if(!contours.length)return false;
 const clip=build('clipPath'),id='clip-'+plan.id;
 clip.setAttribute('id',id);clip.setAttribute('clipPathUnits','userSpaceOnUse');
 for(const contour of contours){
  const shape=build('path');
  for(const key of ['d','transform','fill-rule'])if(contour.hasAttribute(key))shape.setAttribute(key,contour.getAttribute(key));
  shape.setAttribute('clip-rule',contour.getAttribute('fill-rule')||'nonzero');
  clip.append(shape);
  contour.setAttribute('fill','none');
 }
 let defs=svg.querySelector(':scope > defs');if(!defs){defs=build('defs');svg.prepend(defs);}
 defs.append(clip);
 const image=build('image'),{src,x,y,w,h}=plan.maskImage;
 for(const [key,value]of Object.entries({href:src,x,y,width:w,height:h,preserveAspectRatio:'none','data-vector-image':'true','clip-path':'url(#'+id+')'}))image.setAttribute(key,String(value));
 defs.after(image);
 return true;
}
function staticAddedNode(doc,plan,embeddedStates){
 const node=plan.kind==='snapshot'?staticSnapshotNode(doc,plan.snapshot,embeddedStates):
  doc.createElement(plan.kind==='image'?'img':'div');
 if(!node)return null;
 node.setAttribute('data-studio-added',plan.id);
 for(const [key,value] of Object.entries({position:'absolute',left:plan.x+'px',top:plan.y+'px',width:plan.w+'px',height:plan.h+'px',margin:'0', 'box-sizing':'border-box'}))
  if(!style(node,key,value))return null;
 if(plan.z!==undefined&&!style(node,'z-index',String(plan.z)))return null;
 // Match the canvas runtime's independent CSS transform longhands, rather
 // than composing a transform: matrix() that would shift the transform origin
 // or interfere with an existing authored transform declaration.
 if(plan.translateX!==undefined||plan.translateY!==undefined)
  if(!style(node,'translate',(plan.translateX??0)+'px '+(plan.translateY??0)+'px'))return null;
 if(plan.rotation!==undefined&&!style(node,'rotate',plan.rotation+'deg'))return null;
 if(plan.scaleX!==undefined||plan.scaleY!==undefined)
  if(!style(node,'scale',(plan.scaleX??1)+' '+(plan.scaleY??1)))return null;
 if(plan.kind==='text'){
  node.textContent=plan.text||'文本';
  if(!style(node,'font','24px/1.4 system-ui')||!style(node,'white-space','pre-wrap'))return null;
 }else if(plan.kind==='snapshot'){
  // The recursively validated passive HTML subtree was fully embedded above.
 }else if(plan.kind==='image'){
  if(!plan.src)return null;
  node.setAttribute('src',plan.src);
  node.setAttribute('alt','');
 }else {
  const svg=safeStaticShape(doc,plan.svg);
  if(!svg||plan.maskImage&&!addStaticVectorImage(doc,svg,plan))return null;
  node.append(svg);
 }
 return node;
}
/**
 * Render a source page using DOMParser (browser built-in). Only modified HTML
 * pages are parsed; binary assets and unrelated HTML files remain byte-identical.
 * `runtimeScript` is generated by source-project.js and only receives residuals.
 */
const responsiveCascadeLonghands=new Set(['width','height','min-width','max-width','min-height','max-height','flex-direction','left','top','right','bottom','translate']);
function bakeResponsiveLayout(node,rules,owner){
 // Existing inline declarations keep their exact fallback and priority.
 // For supported longhands with no inline declaration, use the same
 // important inline priority as the canvas's local edit. revert-layer in
 // an element-attached important value restores the original stylesheet
 // cascade (including author-important rules) outside the selected band.
 const keys=[...new Set(rules.flatMap(rule=>rule.declarations.map(([key])=>key)))];
 const original=keys.map(key=>{
  const value=node.style.getPropertyValue(key);
  if(value)return [key,value,node.style.getPropertyPriority(key)];
  const portable=responsiveCascadeLonghands.has(key)&&typeof CSS!=='undefined'&&CSS.supports(key,'revert-layer');
  return [key,portable?'revert-layer':'',portable?'important':''];
 });
 if(original.some(([key,value])=>!value||!stylesheetSafe(key,value)||/[<>{};\x00-\x1f]/.test(value)))return null;
 const vars=new Map(keys.map((key,i)=>[key,'--wc-responsive-'+owner+'-'+i]));
 const stylesheet=rules.map(({media,declarations})=>{
  const body=declarations.map(([key,value])=>vars.get(key)+':'+value+' !important;').join('');
  return '@media '+media+'{[data-studio-native-responsive="'+owner+'"]{'+body+'}}';
 }).join('\n');
 for(const [key,value,priority] of original)
  if(!style(node,key,'var('+vars.get(key)+', '+value+')',priority))return null;
 node.setAttribute('data-studio-native-responsive',String(owner));
 return stylesheet;
}
/**
 * Source patch insertion order is not DOM order after a reparent operation.
 * Compile source-owned parents before their descendants so a moved older
 * container can live under a newer container in strict static output.
 */
export function nativePatchDependencyOrder(patches){
 const entries=Object.entries(patches||{}),lookup=new Map(entries),ordered=[],visited=new Set(),active=new Set();
 const visit=key=>{
  if(visited.has(key))return;
  if(active.has(key))throw Error('HTML 容器存在循环父子关系，已拒绝静态导出');
  active.add(key);
  const parent=lookup.get(key)?.element?.parent||lookup.get(key)?.domParent?.parent;
  if(parent&&lookup.has(parent))visit(parent);
  const snapshotRoot=/^\[data-studio-added="[0-9a-f-]{36}"\](?=\s*>)/i.exec(key)?.[0];
  if(snapshotRoot&&lookup.get(snapshotRoot)?.element?.kind==='snapshot')visit(snapshotRoot);
  active.delete(key);visited.add(key);ordered.push([key,lookup.get(key)]);
 };
 for(const [key]of entries)visit(key);
 return ordered;
}
export function compileNativePage(html,patches,{runtimeScript=null,strict=false,path='index.html',assets=null}={}){
 if(typeof DOMParser==='undefined')throw new Error('静态编译需要浏览器 DOMParser；请在编辑器中导出');
 const doc=new DOMParser().parseFromString(html,'text/html');
 for(const old of doc.querySelectorAll('script[data-studio-project-patches],script[data-studio-export-runtime]'))old.remove();
 const residuals={},applied=[],warnings=[],stateRules=[],responsiveRules=[],pendingBehaviors=[],appearanceRules=[],appearanceSequence={value:0};
 const embeddedStates=new Map();
 const compiledSnapshotChildren=new WeakSet();
 const authoredOrderNodes=new Map();
 for(const patch of Object.values(patches))for(const key of patch.domOrder||[])
  if(!authoredOrderNodes.has(key))authoredOrderNodes.set(key,selectorNode(doc,key));
 for(const [selector,patch] of nativePatchDependencyOrder(patches)){
  const {native,residual,uncompiled}=nativePatchPlan(patch);
  const isText=selector.startsWith('@text/');
  let node=isText?selectorTextNode(doc,selector):selectorNode(doc,selector);
  let staticCreated=false;
  if(!node&&!isText){
   const plan=planStaticAddedElement(selector,patch,{path,assets});
   if(plan&&doc.body){
    const parent=plan.parent?selectorNode(doc,plan.parent):doc.body;
    const validParent=parent&&parent.namespaceURI==='http://www.w3.org/1999/xhtml'&&
     !['img','input','video','canvas','iframe','script','style'].includes(parent.localName);
    const candidate=validParent?staticAddedNode(doc,plan,embeddedStates):null;
    if(candidate){
     parent.append(candidate);node=candidate;staticCreated=true;
     if(plan.kind==='snapshot')for(const child of node.querySelectorAll('*'))compiledSnapshotChildren.add(child);
     applied.push(selector+' · 原生静态新增'+(plan.kind==='text'?'文字':plan.kind==='image'?'图片':plan.kind==='snapshot'?'布局结构':'矢量图形'));
    }
   }
  }
  const remaining=clone(residual),notDone=[...uncompiled];
  if(staticCreated){
   delete remaining.element;
   if(remaining.design){
    for(const key of ['z','x','y','rotation','scaleX','scaleY'])delete remaining.design[key];
    if(!Object.keys(remaining.design).length)delete remaining.design;
   }
   for(const label of ['element','design.z','design.x','design.y','design.rotation','design.scaleX','design.scaleY']){
    const i=notDone.indexOf(label);if(i>=0)notDone.splice(i,1);
   }
   if(!Object.keys(remaining).some(key=>key!=='binding'))delete remaining.binding;
  }
  const fallback=(key,reason)=>{remaining[key]=clone(patch[key]);notDone.push(reason||key);};
  const tag=isText?'#text':node?.localName?.toLowerCase();
  const validBinding=!patch.binding||node&&(patch.binding.tag===tag&&patch.binding.namespace===(isText?node.parentElement.namespaceURI:node.namespaceURI));
  if(!node||!validBinding){Object.assign(remaining,clone(patch));notDone.push(!node?'无法唯一定位对象':'绑定标签不匹配');}
  else if(isText){
   if(Object.hasOwn(native,'text')){node.nodeValue=native.text;applied.push(selector+' · 文本节点');}
   for(const key of Object.keys(native))if(key!=='text')fallback(key,'文本节点不支持静态 '+key);
  }
  else {
   if(patch.domParent){
    const parentKey=patch.domParent.parent;
    const imported=/^#[a-zA-Z_][a-zA-Z0-9_-]*$/.test(selector)||
     /^\[data-studio-node="[a-zA-Z0-9-]{1,90}"\]$/.test(selector);
    const parent=parentKey==='body'?doc.body:selectorNode(doc,parentKey);
    const allowedSource=new Set(['section','article','main','div','header','footer','nav','aside','p','h1','h2','h3','h4','h5','h6','img','figure','figcaption','span','ul','ol','li','a','button']);
    const allowedTarget=new Set(['body','section','article','main','div','header','footer','nav','aside']);
    if(imported&&!staticCreated&&allowedSource.has(node.localName)&&parent&&
       allowedTarget.has(parent.localName)&&parent!==node&&!node.contains(parent)&&node.parentNode!==parent){
     parent.append(node);
     delete remaining.domParent;
     const i=notDone.indexOf('domParent');if(i>=0)notDone.splice(i,1);
     applied.push(selector+' · 原生 HTML 父子关系');
    }else if(imported&&!staticCreated&&allowedSource.has(node.localName)&&parent===node.parentNode&&allowedTarget.has(parent.localName)){
     delete remaining.domParent;
     const i=notDone.indexOf('domParent');if(i>=0)notDone.splice(i,1);
    }else fallback('domParent','无法安全编译 HTML 父子关系');
   }
   const stateProperties=new Set(Object.values(native.states||embeddedStates.get(node)||{}).flatMap(css=>Object.keys(css||{})));
   const nativeStyle=(key,value)=>style(node,key,value,stateProperties.has(key)?'':'important');
   let variantInput=patch.variants;
   if(compiledSnapshotChildren.has(node)&&!Object.hasOwn(patch.css||{},'translate')&&
      !Object.values(patch.variants||{}).some(variant=>variant.css?.translate!==undefined)){
    const design=remaining.design;
    const base=node.style.getPropertyValue('translate')||'none';
    const translate=design&&nativeNestedTranslation(design,base);
    if(Object.values(patch.variants||{}).some(variant=>variant.design?.x!==undefined||variant.design?.y!==undefined)){
     const normal=Object.entries(patch.variants).map(([breakpoint,variant])=>{
      const {design:local,...rest}=variant;
      if(!local)return [breakpoint,variant];
      if(Object.keys(local).some(name=>!['x','y'].includes(name)))return null;
      const computed=nativeNestedTranslation({...design,...local},base);
      return computed&&[breakpoint,{...rest,css:{...rest.css,translate:computed}}];
     });
     if(normal.every(Boolean)){
      variantInput=Object.fromEntries(normal);
      if(!translate&&!node.style.getPropertyValue('translate'))nativeStyle('translate',base);
     }
    }
    if(translate&&nativeStyle('translate',translate)){
     for(const key of ['x','y'])delete design[key];
     if(!Object.keys(design).length)delete remaining.design;
     for(let index=notDone.length-1;index>=0;index--)if(['design.x','design.y'].includes(notDone[index]))notDone.splice(index,1);
     applied.push(selector+' · 原生 CSS 子层位移');
    }
   }
   if(Object.hasOwn(native,'text')){
    if(node.children.length===0){node.textContent=native.text;applied.push(selector+' · 文字');}
    else fallback('text','含子元素的文字无法静态替换');
   }
   if(Object.hasOwn(native,'src')){
    if(tag==='img'||tag==='image'){
     node.setAttribute(tag==='image'?'href':'src',native.src);if(tag==='img')node.removeAttribute('srcset');
     applied.push(selector+' · 图片地址');
    }else fallback('src','不是图片对象');
   }
   for(const key of ['color','background-color'])if(Object.hasOwn(native,key)){
    if(nativeStyle(key,native[key]))applied.push(selector+' · '+key);
    else fallback(key,'无法安全写入颜色 '+key);
   }
   for(const key of ['attributes','svgAttrs'])if(native[key]){
    const failed={};for(const [name,value] of Object.entries(native[key])){
     if(nativeAttr(node,name,value))applied.push(selector+' · '+name);
     else failed[name]=value;
    }if(Object.keys(failed).length){remaining[key]={...remaining[key],...failed};notDone.push(key+' 存在不支持的属性');}
   }
   if(native.css){const failed={};for(const [name,value] of Object.entries(native.css)){
    if(nativeStyle(name,value))applied.push(selector+' · '+name);
    else failed[name]=value;
   }if(Object.keys(failed).length){remaining.css={...remaining.css,...failed};notDone.push('CSS 表达式不能安全写入');}}
   if(Object.hasOwn(patch,'appearance')){
    const rules=bakeStaticAppearance(doc,node,patch.appearance,patch.variants,appearanceSequence);
    if(rules!==null){
     appearanceRules.push(...rules);
     delete remaining.appearance;
     const i=notDone.indexOf('appearance');if(i>=0)notDone.splice(i,1);
     applied.push(selector+' · 原生 CSS 装饰');
    }
   }
   if(native.behavior)pendingBehaviors.push({selector,node,behavior:native.behavior,binding:patch.binding});
   if(native.states){embeddedStates.delete(node);const owner='native-'+stateRules.length;node.setAttribute('data-studio-state-owner',owner);stateRules.push(stateCSS(owner,native.states));applied.push(selector+' · 状态样式');}
   if(native.design){for(const [name,value] of Object.entries(native.design)){
    if(name==='hidden'||name==='deleted'){
     if(value===true){node.style.setProperty('display','none','important');applied.push(selector+' · 隐藏');}
     else if(value===false&&name==='hidden'){node.removeAttribute('hidden');applied.push(selector+' · 取消隐藏');}
    }else if(name in staticDesign){
     const css=staticDesign[name],stringValue=['width','height','fontSize'].includes(name)?value+'px':String(value);
     if(nativeStyle(css,stringValue)){
      // Match the editor runtime's dimension constraints, not only width/height.
      if(name==='width'){
       if(native.css?.['min-width']===undefined)style(node,'min-width','0px');
       if(native.css?.['max-width']===undefined)style(node,'max-width','none');
       style(node,'flex-shrink','0');
      }
      if(name==='height'){
       if(native.css?.['min-height']===undefined)style(node,'min-height','0px');
       if(native.css?.['max-height']===undefined)style(node,'max-height','none');
      }
      applied.push(selector+' · '+css);
     }
     else {remaining.design??={};remaining.design[name]=value;notDone.push('design.'+name);}
    }
   }}
   if(patch.variants){
    const responsive=planResponsiveLayout(variantInput);
    const css=responsive&&bakeResponsiveLayout(node,responsive,responsiveRules.length);
    if(css){
     responsiveRules.push(css);
     delete remaining.variants;
     const i=notDone.indexOf('variants');if(i>=0)notDone.splice(i,1);
     applied.push(selector+' · 原生 CSS 响应式断点');
    }
   }
  }
  if(Object.keys(remaining).some(k=>k!=='binding')){
   if(patch.binding)remaining.binding=clone(patch.binding);
   residuals[selector]=remaining;
   warnings.push({path,selector,uncompiled:[...new Set(notDone)]});
  }
 }
 // Parents, including newly created ones, and their children are all present.
 for(const edge of ['start','end']){
  const regions=Object.entries(patches).filter(([,patch])=>patch.element?.flowEdge===edge)
   .map(([key])=>selectorNode(doc,key)).filter(node=>node?.parentNode===doc.body);
  if(regions.length)applyDOMOrder(doc.body,regions,edge);
 }
 for(const [key,patch] of Object.entries(patches)){
  if(!patch.domOrder)continue;
  const parent=selectorNode(doc,key);
  if(!parent||patch.binding&&(patch.binding.tag!==parent.localName||patch.binding.namespace!==parent.namespaceURI))continue;
  const ordered=patch.domOrder.map(child=>selectorNode(doc,child));
  if(ordered.some((node,index)=>!node&&!authoredOrderNodes.get(patch.domOrder[index])))continue;
  const direct=ordered.filter(node=>node?.parentNode===parent);
  if(!applyDOMOrder(parent,direct))continue;
  if(residuals[key]){
   delete residuals[key].domOrder;
   if(!Object.keys(residuals[key]).some(field=>field!=='binding'))delete residuals[key];
  }
  const warning=warnings.find(item=>item.selector===key);
  if(warning){
   warning.uncompiled=warning.uncompiled.filter(field=>field!=='domOrder');
   if(!warning.uncompiled.length)warnings.splice(warnings.indexOf(warning),1);
  }
  applied.push(key+' · 原生 HTML 子项顺序');
 }
 if(pendingBehaviors.length)appendNativeBehaviors(doc,pendingBehaviors,{path,residuals,applied,warnings});
 for(const [node,states] of embeddedStates){
  if(!doc.documentElement.contains(node))continue;
  const owner='native-'+stateRules.length;
  node.setAttribute('data-studio-state-owner',owner);
  stateRules.push(stateCSS(owner,states));
 }
 if(stateRules.length){const sheet=doc.createElement('style');sheet.setAttribute('data-studio-native-states','');sheet.textContent=stateRules.join('\n');(doc.head||doc.documentElement).append(sheet);}
 if(responsiveRules.length){const sheet=doc.createElement('style');sheet.setAttribute('data-studio-native-responsive','');sheet.textContent=responsiveRules.join('\n');(doc.head||doc.documentElement).append(sheet);}
 if(appearanceRules.length){const sheet=doc.createElement('style');sheet.setAttribute('data-webcraft-native-decorations','');sheet.textContent=appearanceRules.join('\n');(doc.head||doc.documentElement).append(sheet);}
 if(strict&&warnings.length)throw new Error('纯静态导出被阻止：'+warnings.slice(0,5).map(w=>w.selector+'（'+w.uncompiled.join('、')+'）').join('；')+(warnings.length>5?'……':''));
 if(Object.keys(residuals).length){
  if(typeof runtimeScript!=='function')throw new Error('高级效果需要运行时编译器');
  const manifest=doc.createElement('script');manifest.setAttribute('type','application/json');manifest.setAttribute('data-studio-project-patches','');
  manifest.textContent=escapedJson({format:'homepage-studio-patches',version:1,patches:residuals});
  const runtime=doc.createElement('script');runtime.setAttribute('data-studio-export-runtime','');runtime.textContent=runtimeScript(residuals);
  (doc.body||doc.documentElement).append(manifest,runtime);
 }
 const doctype=/<!doctype[^>]*>/i.exec(html)?.[0]||'<!doctype html>';
 return {html:doctype+'\n'+doc.documentElement.outerHTML,residuals,applied,warnings};
}
