import {applySourcePathRenameHistory} from './source-rename-history.js';
import {applyM1RebindHistoryProject} from './m1-reviewed-dom-rebind.js';
import {applyM5History} from './m5-project-ops.js';

/** Apply an editor action as one reversible document operation.
 * Returns effects for the UI to perform after the source model is valid.
 * Never changes the active entry point when editing a different HTML file.
 */
export function applySourceHistoryChange(project,change,{forward=false}={}){
 if(!project||!change||!['styles','file','precision','patch','rename','rebind','m5'].includes(change.kind))throw Error('无法识别的历史操作');
 if(change.kind==='m5')return applyM5History(project,change,{forward});
 if(change.kind==='rename')return applySourcePathRenameHistory(project,change,{forward});
 if(change.kind==='rebind')return applyM1RebindHistoryProject(project,change,{forward});
 const value=structuredClone(forward?change.after:change.before);
 if(change.kind==='file'){
  const file=project.files.find(item=>item.path===change.path);
  if(!file||typeof value!=='string')throw Error('历史文件不存在或内容无效：'+change.path);
  file.data=value;
  return {kind:'file',path:change.path,refresh:true};
 }
 if(change.kind==='precision'){
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('参考线历史记录无效');
  project.editorPrecision=value;
  return {kind:'precision',path:change.path,refreshPrecision:true};
 }
 if(change.kind==='patch'){
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('对象历史记录无效');
  project.patches??={};project.patches[change.path]=value;
  return {kind:'patch',path:change.path,refreshPatches:true};
 }
 if(!value||typeof value!=='object'||!Array.isArray(value.files))throw Error('样式历史记录无效');
 if(change.reloadPreview===true){
  const opposite=forward?change.before:change.after;
  if(!Array.isArray(opposite?.files)||value.files.some(file=>!file?.path||typeof file.data!=='string'))throw Error('主题文件历史记录无效');
  const touched=new Set([...opposite.files,...value.files].map(file=>file.path));
  const wanted=new Map(value.files.map(file=>[file.path,file]));
  project.files=project.files.flatMap(file=>{
   if(!touched.has(file.path))return [file];
   const next=wanted.get(file.path);wanted.delete(file.path);return next?[next]:[];
  }).concat([...wanted.values()]);
  project.editorBindings??={};
  for(const path of touched)if(/\.html?$/i.test(path)){
   if(value.bindings?.[path])project.editorBindings[path]=value.bindings[path];
   else delete project.editorBindings[path];
  }
  if(value.pagePatches){
   project.patches??={};
   for(const [path,patches] of Object.entries(value.pagePatches))project.patches[path]=patches;
  }
  return {kind:'styles',path:change.path,refresh:true,refreshFiles:true};
 }
 const files=value.files.map(file=>{
  const target=project.files.find(item=>item.path===file.path);
  if(!target||typeof file.data!=='string')throw Error('样式文件不存在或历史无效：'+file.path);
  return {target,path:file.path,data:file.data};
 });
 if(value.pagePatches&& (typeof value.pagePatches!=='object'||Array.isArray(value.pagePatches)))throw Error('页面样式记录无效');
 project.patches??={};project.editorBindings??={};
 if(value.pagePatches)for(const [path,patches] of Object.entries(value.pagePatches))project.patches[path]=structuredClone(patches);
 for(const {target,path,data} of files){
  target.data=data;
  if(/\.html?$/i.test(path)){
   if(value.bindings?.[path])project.editorBindings[path]=structuredClone(value.bindings[path]);
   else delete project.editorBindings[path];
  }
 }
 return {kind:'styles',path:change.path,refreshStyles:true,refreshPatches:!!value.pagePatches};
}
