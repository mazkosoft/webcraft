// Atomic M5 changes across master definitions and every dependent HTML page.
// Large source binary files are never snapshotted for ordinary component edits.
import {validateSource,sourcePath} from './source-project.js';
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
  patches:clone(project.patches||{}),editorBindings:clone(project.editorBindings||{}),entry:project.entry,files:clone(files)};
}
/** One history entry spans all page instances and master metadata, while only
 * newly added resource/page file bytes are captured, never an existing library. */
export function stageM5(project,mutate){
 const original=m5Snapshot(project),paths=new Set(project.files.map(f=>f.path));
 let output;
 try{
  output=mutate(project);
  validateSource(project);
  const added=project.files.filter(f=>!paths.has(f.path)).map(f=>clone(f));
  if(added.length>40||added.reduce((size,f)=>size+f.data.length,0)>10e6)
   fail('本次导入新资源超出历史安全上限');
  const before={...original,files:[]};
  const after=m5Snapshot(project,added);
  return {before,after,output};
 }catch(error){
  project.components=original.components;project.componentStyles=original.componentStyles;
  project.patches=original.patches;project.editorBindings=original.editorBindings;project.entry=original.entry;
  project.files=project.files.filter(f=>paths.has(f.path));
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
  project.entry=current.entry;
  validateSource(project);
  return {kind:'m5',path:project.entry,refresh:true,refreshPatches:true,refreshPages:true};
 }catch(error){
  project.components=previous.components;project.componentStyles=previous.componentStyles;
  project.patches=previous.patches;project.editorBindings=previous.editorBindings;project.entry=previous.entry;project.files=beforeAll;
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
export function addHTMLPage(project,{name,slug,mode='blank',masterId}){
 if(typeof name!=='string'||!name.trim()||name.trim().length>100||/[<>\x00-\x1f]/.test(name))
  fail('页面名称无效');
 if(typeof slug!=='string'||!/^[a-z0-9][a-z0-9_-]{0,47}$/i.test(slug))fail('页面路径请使用英文、数字或短横线');
 const path=slug+'.html';
 if(!sourcePath(path)||project.files.some(f=>f.path.toLocaleLowerCase()===path.toLocaleLowerCase()))
  fail('页面路径已存在，不能覆盖');
 if(!['blank','shared','independent'].includes(mode))fail('未知的页面模板模式');
 if(mode!=='blank'&&!masterId)fail('选择要在新页面放置的主组件');
 project.files.push({path,data:base64(bodyHTML(name.trim()))});
 project.patches[path]={};
 const result=mode==='blank'?null:addInstance(project,path,masterId,{x:0,y:0,linked:mode==='shared'});
 project.entry=path;
 return {path,mode,instance:result};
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
