// Atomic M5 changes across master definitions and every dependent HTML page.
// Large source binary files are never snapshotted for ordinary component edits.
import {validateSource,sourcePath,sourcePages} from './source-project.js';
import {newNavigationMaster,instantiateComponent,syncComponentMaster,
 updateNavigationMaster,createMasterFromPatch,detachComponent,setComponentOverride,
 validateComponents,validateProjectStyles} from './m5-component-model.js';
import {validatePresetStyle} from './style-presets.js';

const clone=structuredClone;
const id=()=>crypto.randomUUID();
const fail=msg=>{throw Error('M5 操作：'+msg);};
const selector=id=>'[data-studio-added="'+id+'"]';
const bodyHTML=name=>'<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+
 name.replace(/[&<>"]/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[s]))+
 '</title><style>html,body{margin:0;min-height:100%;font-family:system-ui,sans-serif}*{box-sizing:border-box}</style></head><body></body></html>';
const base64=string=>{
 const bytes=new TextEncoder().encode(string);
 let str='';for(let i=0;i<bytes.length;i+=32768)str+=String.fromCharCode(...bytes.subarray(i,i+32768));
 return btoa(str);
};
export function m5Snapshot(project,files=[]){
 return {components:clone(project.components||[]),componentStyles:clone(project.componentStyles||[]),
  patches:clone(project.patches||{}),editorBindings:clone(project.editorBindings||{}),
  bindingDiagnostics:clone(project.bindingDiagnostics||{}),entry:project.entry,
  pageOrder:project.pageOrder===undefined?null:clone(project.pageOrder),files:clone(files)};
}
/** One history entry spans all page instances and master metadata, while only
 * newly added resource/page file bytes are captured, never an existing library. */
export function stageM5(project,mutate){
 const original=m5Snapshot(project),fieldPresence=new Set(Object.keys(project)),
  originalFiles=project.files.map(f=>({...f})),
  paths=new Set(originalFiles.map(f=>f.path));
 let output;
 try{
  output=mutate(project);
  validateSource(project);
  const afterPaths=new Set(project.files.map(f=>f.path));
  if(project.files.some(f=>paths.has(f.path)&&f.data!==originalFiles.find(old=>old.path===f.path)?.data))
   fail('M5 禁止在组件事务中直接改写已有源文件字节');
  const removed=originalFiles.filter(f=>!afterPaths.has(f.path)).map(f=>clone(f));
  const added=project.files.filter(f=>!paths.has(f.path)).map(f=>clone(f));
  if(removed.length+added.length>40||
     [...removed,...added].reduce((size,f)=>size+f.data.length,0)>10e6)
   fail('本次导入或页面更名超出历史安全上限');
  const before={...original,files:removed};
  const after=m5Snapshot(project,added);
  return {before,after,output};
 }catch(error){
  project.components=original.components;project.componentStyles=original.componentStyles;
  project.patches=original.patches;project.editorBindings=original.editorBindings;
  project.bindingDiagnostics=original.bindingDiagnostics;project.entry=original.entry;
  if(original.pageOrder===null)delete project.pageOrder;else project.pageOrder=clone(original.pageOrder);
  project.files=originalFiles.map(f=>({...f}));
  for(const field of ['components','componentStyles','editorBindings','bindingDiagnostics','pageOrder'])
   if(!fieldPresence.has(field))delete project[field];
  throw error;
 }
}
export function applyM5History(project,change,{forward=false}={}){
 const current=forward?change.after:change.before,other=forward?change.before:change.after;
 if(!current||!Array.isArray(current.components)||!Array.isArray(current.componentStyles)||
   !current.patches||typeof current.patches!=='object'||!current.editorBindings||typeof current.editorBindings!=='object'||!sourcePath(current.entry)||
   !Array.isArray(current.files)||!Array.isArray(other.files))
  fail('组件历史快照损坏');
 const previous=m5Snapshot(project);
 const fileSet=new Set([...current.files.map(f=>f.path),...other.files.map(f=>f.path)]);
 const removed=project.files.filter(f=>fileSet.has(f.path)),beforeAll=clone(project.files);
 try{
  project.files=project.files.filter(f=>!fileSet.has(f.path)).concat(clone(current.files));
  project.components=clone(current.components);
  project.componentStyles=clone(current.componentStyles);
  project.patches=clone(current.patches);
  project.editorBindings=clone(current.editorBindings);
  project.bindingDiagnostics=clone(current.bindingDiagnostics||{});
  project.entry=current.entry;
  if(current.pageOrder===undefined||current.pageOrder===null)delete project.pageOrder;
  else project.pageOrder=clone(current.pageOrder);
  validateSource(project);
  return {kind:'m5',path:project.entry,refresh:true,refreshPatches:true,refreshPages:true};
 }catch(error){
  project.components=previous.components;project.componentStyles=previous.componentStyles;
  project.patches=previous.patches;project.editorBindings=previous.editorBindings;
  project.bindingDiagnostics=previous.bindingDiagnostics;project.entry=previous.entry;project.files=beforeAll;
  if(previous.pageOrder===null)delete project.pageOrder;else project.pageOrder=clone(previous.pageOrder);
  throw error;
 }
}
export function addNavigationMaster(project,{name='共享导航',license='原创'}={}){
 const master=newNavigationMaster({id:id(),name,license});
 project.components=[...(project.components||[]),master];
 return master;
}
export function promoteSelectedMaster(project,page,key,{name,license='原创',category='图形'}={}){
 const patch=project.patches?.[page]?.[key];
 if(!patch||patch.componentRef)fail('请选择普通独立图层，不可将关联实例作为另一个主件');
 const master=createMasterFromPatch(patch,{id:id(),name,category,license});
 project.components=[...(project.components||[]),master];
 // Opt-in: promoting an object creates the master and links that same object.
 patch.componentRef={masterId:master.id,overrides:{}};
 return master;
}
export function addInstance(project,page,masterId,{x=40,y=35,linked=true}={}){
 if(!project.files.some(f=>f.path===page&&/\.html?$/i.test(page)))
  fail('目标网页不存在');
 const master=(project.components||[]).find(m=>m.id===masterId);
 if(!master)fail('主组件不存在');
 const patch=instantiateComponent(master,{id:id(),x,y});
 if(!linked)delete patch.componentRef;
 (project.patches[page]??={})[selector(patch.element.id)]=patch;
 return {masterId,key:selector(patch.element.id),page};
}
export function editNavigationMaster(project,masterId,changes){
 const index=(project.components||[]).findIndex(m=>m.id===masterId);
 if(index<0)fail('主件不存在');
 const previous=structuredClone(project.components[index]);
 project.components[index]=updateNavigationMaster(project.components[index],changes);
 return syncComponentMaster(project,masterId,previous);
}
export function renameComponentMaster(project,masterId,name){
 const item=(project.components||[]).find(x=>x.id===masterId);
 if(!item)fail('主件不存在');
 item.name=name;
 validateComponents(project.components);
}
export function applyInstanceOverride(project,page,key,change){
 const patch=project.patches?.[page]?.[key];
 if(!patch?.componentRef)fail('请选择关联组件实例');
 project.patches[page][key]=setComponentOverride(patch,change);
}
export function detachInstance(project,page,key){
 const patch=project.patches?.[page]?.[key];
 project.patches[page][key]=detachComponent(patch);
}
export function updateMasterFromInstance(project,page,key){
 const patch=project.patches?.[page]?.[key],masterId=patch?.componentRef?.masterId;
 if(!masterId)fail('请先选择关联实例');
 const index=project.components.findIndex(m=>m.id===masterId);
 if(index<0)fail('找不到主件');
 if(project.components[index].nav)fail('导航主件请使用导航链接编辑器');
 const fresh=createMasterFromPatch({...patch,componentRef:undefined},{id:masterId,
  name:project.components[index].name,category:project.components[index].category,
  license:project.components[index].license});
 const previous=structuredClone(project.components[index]);
 project.components[index]=fresh;
 return syncComponentMaster(project,masterId,previous);
}
/** Creates a fully detached copy of the current root-level HTML page.
 * All editor-owned object identities are regenerated; source/native selectors
 * stay valid because the original HTML bytes are copied verbatim. Relative
 * links remain rooted in the same directory, so cross-directory cloning is
 * intentionally disallowed rather than silently breaking resource paths. */
export function duplicateHTMLPage(project,targetPath){
 const sourcePath=project.entry;
 if(typeof sourcePath!=='string'||sourcePath.includes('/')||
  typeof targetPath!=='string'||targetPath.includes('/'))
  fail('完整页面独立复制仅支持同一根目录下的 HTML 页面');
 const source=project.files.find(f=>f.path===sourcePath);
 if(!source||!/\.html?$/i.test(sourcePath))fail('来源页面不存在');
 const oldPatches=project.patches[sourcePath]||{},mapping=new Map();
 for(const [key,patch] of Object.entries(oldPatches)){
  if(patch.element){
   const oldId=patch.element.id;
   const freshId=id();
   mapping.set(key,selector(freshId));
   if(typeof oldId!=='string')fail('来源页面存在无效对象标识');
  }
 }
 const duplicated={};
 for(const [key,original]of Object.entries(oldPatches)){
  const patch=clone(original),nextKey=mapping.get(key)||key;
  if(Object.hasOwn(duplicated,nextKey))fail('复制后的对象标识发生冲突');
  if(patch.element){
   patch.element.id=nextKey.slice('[data-studio-added="'.length,-2);
   // An independent page owns all its objects, even if the original page
   // contained master-linked instances.
   delete patch.componentRef;
   delete patch.element.svg;
   delete patch.element.previewSrc;
   for(const field of ['parent','source'])
    if(patch.element[field]&&mapping.has(patch.element[field]))
     patch.element[field]=mapping.get(patch.element[field]);
   if(Array.isArray(patch.element.members))
    patch.element.members=patch.element.members.map(value=>mapping.get(value)||value);
  }
  if(patch.domParent?.parent&&mapping.has(patch.domParent.parent))
   patch.domParent.parent=mapping.get(patch.domParent.parent);
  duplicated[nextKey]=patch;
 }
 project.files.push({path:targetPath,data:source.data});
 project.patches[targetPath]=duplicated;
 if(project.editorBindings?.[sourcePath])
  project.editorBindings[targetPath]=clone(project.editorBindings[sourcePath]);
 return {source:sourcePath,path:targetPath,copiedObjects:mapping.size,detached:true};
}
export function addHTMLPage(project,{name,slug,mode='blank',masterId}){
 if(typeof name!=='string'||!name.trim()||name.trim().length>100||/[<>\x00-\x1f]/.test(name))
  fail('页面名称无效');
 if(typeof slug!=='string'||!/^[a-z0-9][a-z0-9_-]{0,47}$/i.test(slug))fail('页面路径请使用英文、数字或短横线');
 const path=slug+'.html';
 const previousPageOrder=sourcePages(project);
 if(!sourcePath(path)||project.files.some(f=>f.path.toLocaleLowerCase()===path.toLocaleLowerCase()))
  fail('页面路径已存在，不能覆盖');
 if(!['blank','shared','independent','duplicate'].includes(mode))fail('未知的页面模板模式');
 if(!['blank','duplicate'].includes(mode)&&!masterId)fail('选择要在新页面放置的主组件');
 if(mode==='duplicate'){
  const result=duplicateHTMLPage(project,path);
  project.pageOrder=[...previousPageOrder,path];
  project.entry=path;
  return {path,mode,instance:null,...result};
 }
 project.files.push({path,data:base64(bodyHTML(name.trim()))});
 project.patches[path]={};
 project.pageOrder=[...previousPageOrder,path];
 const result=mode==='blank'?null:addInstance(project,path,masterId,{x:0,y:0,linked:mode==='shared'});
 project.entry=path;
 return {path,mode,instance:result};
}

/** Explicit, reversible page ordering. No URLs or source HTML are rewritten. */
export function moveHTMLPage(project,path,direction){
 if(![-1,1].includes(direction))fail('页面排序方向无效');
 const order=sourcePages(project),index=order.indexOf(path),target=index+direction;
 if(index<0||target<0||target>=order.length)fail('页面已处于边界或路径不存在');
 [order[index],order[target]]=[order[target],order[index]];
 project.pageOrder=order;
 return {pageOrder:order,path};
}
const linkRebase=(input,from,to)=>{
 if(typeof input!=='string')return input;
 const m=/^(\/|\.\/)?([^?#]+)([?#][^\s]*)?$/.exec(input);
 return m&&m[2]===from?(m[1]||'')+to+(m[3]||''):input;
};
const rewriteSnapshotLinks=(node,from,to)=>{
 if(!node||typeof node!=='object')return;
 if(typeof node.attrs?.href==='string')
  node.attrs.href=linkRebase(node.attrs.href,from,to);
 for(const child of node.children||[])rewriteSnapshotLinks(child,from,to);
};
/** Safe same-directory page rename. M5-owned navigation link dependencies are
 * retargeted. Arbitrary author HTML/JS source references require the existing
 * reviewed M1 rename flow, not a blind text substitution. */
export function renameHTMLPage(project,from,newSlug){
 if(typeof from!=='string'||from.includes('/')||!/^[-a-z0-9]+\.html?$/i.test(from)||
  typeof newSlug!=='string'||!/^[a-z0-9][a-z0-9_-]{0,47}$/i.test(newSlug))
  fail('仅支持根目录 HTML 页面的安全更名');
 const to=newSlug+'.html';
 const source=project.files.find(file=>file.path===from);
 if(!source||project.files.some(file=>file.path.toLowerCase()===to.toLowerCase()))
  fail('原页面不存在或新文件名已被占用');
 if(from===to)fail('新旧页面名称相同');
 // Every original source text is checked for known literal path references.
 // Master navigation and editor patches live in the M5 model and are rebased
 // separately below. Source JavaScript must not be silently rewritten.
 for(const file of project.files){
  if(file.path===from||!/\.(?:html?|css|[mc]?js|svg|json)$/i.test(file.path))continue;
  if(file.data.length>8e6)fail('页面更名遇到超出审核上限的源码文件');
  const decoded=new TextDecoder('utf-8',{fatal:true}).decode(
   Uint8Array.from(atob(file.data),ch=>ch.charCodeAt(0)));
  if(decoded.includes(from)||decoded.includes(encodeURIComponent(from)))
   fail('原始源码文件 '+file.path+' 直接引用旧路径，请先使用安全文件更名审核工具');
 }
 const originalOrder=sourcePages(project);
 source.path=to;
 const remapKey=(map)=>{
  if(!map||!Object.hasOwn(map,from))return;
  if(Object.hasOwn(map,to))fail('目标页面已有源数据');
  map[to]=map[from];delete map[from];
 };
 for(const map of [project.patches,project.editorBindings,project.bindingDiagnostics])
  remapKey(map);
 for(const master of project.components||[]){
  const oldMaster=clone(master);
  if(master.nav){
   master.nav.links=master.nav.links.map(link=>({
    ...link,href:linkRebase(link.href,from,to)
   }));
   master.template.element.snapshot=
    updateNavigationMaster(oldMaster,{links:master.nav.links}).template.element.snapshot;
  }else if(master.template.element.kind==='snapshot')
   rewriteSnapshotLinks(master.template.element.snapshot,from,to);
  syncComponentMaster(project,master.id,oldMaster);
 }
 // Detached instances must not rejoin master links, but links referencing a
 // renamed page still need to work in the exported website.
 for(const page of Object.values(project.patches||{}))
  for(const patch of Object.values(page)){
   if(patch.element?.kind==='snapshot')
    rewriteSnapshotLinks(patch.element.snapshot,from,to);
   if(patch.attributes?.href)
    patch.attributes.href=linkRebase(patch.attributes.href,from,to);
  }
 project.pageOrder=originalOrder.map(path=>path===from?to:path);
 if(project.entry===from)project.entry=to;
 return {from,to,updatedNavigation:true,pageOrder:clone(project.pageOrder)};
}

export function saveProjectStyle(project,{name,category='外观',license='原创',style}){
 const entry={id:id(),name,category,license,style:validatePresetStyle(style)};
 project.componentStyles=[...(project.componentStyles||[]),entry];
 validateProjectStyles(project.componentStyles);
 return entry;
}
export function applyProjectStyle(project,page,key,styleId,applyLayerStyle){
 const style=(project.componentStyles||[]).find(item=>item.id===styleId);
 if(!style)fail('工程样式不存在');
 const patch=project.patches?.[page]?.[key];
 if(!patch)fail('请先选择一个可编辑图层');
 const updated=applyLayerStyle(patch,style.style);
 updated.componentStyleSource=styleId; // provenance only, never live-coupled
 project.patches[page][key]=updated;
 return updated;
}
