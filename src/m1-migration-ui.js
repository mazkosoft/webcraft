/**
 * M1-01h experimental GUI. Deliberately separate from production app.js,
 * homepage-studio IndexedDB, project switcher, autosave and undo stack.
 * A successful preview never writes. Only an explicitly confirmed action
 * initializes/imports into a dedicated M1 database.
 */
import {previewLegacySourceMigration,openM1NativeRevisionArchive,buildM1NativeRevisionArchive} from './m1-native-revision-archive.js';
import {openM1AtomicRevisionStore} from './m1-atomic-revision-store.js';
import {readStoredZip} from './zip.js';

const DB_NAME='webcraft-m1-atomic-v1-migration-ui';
const MAX_ZIP=220*1024*1024;
const MAX_JSON=12*1024*1024;
const $=id=>document.getElementById(id);
const fileControl=$('migration-file'),confirmControl=$('confirm'),idControl=$('confirm-id');
const migrateButton=$('migrate'),exportButton=$('export');
let selected=null,busy=false;

function status(message,kind=''){
 const node=$('status');
 node.textContent=message;
 node.className=kind;
}
function refreshActions(){
 const authorized=!!selected&&!busy&&confirmControl.checked&&idControl.value===selected.project.id;
 migrateButton.disabled=!authorized||selected.committed;
 exportButton.disabled=!selected||!selected.committed||busy;
 fileControl.disabled=busy;
 $('reset').disabled=busy;
}
function clearPreview(message='已清空预览。实验库中此前确认迁入的工程不会因此被删除。'){
 selected=null;
 confirmControl.checked=false;
 idControl.value='';
 $('preview').hidden=true;
 fileControl.value='';
 $('selection-name').textContent='尚未选择文件';
 $('followup').textContent='选择工程后可先检查，无需写入实验数据库。';
 status(message);
 refreshActions();
}
function displayPreview(item){
 const {project,revision,journal,presets,sourceType,originalArchive}=item;
 const fileCount=project.files.length;
 const pages=project.files.filter(f=>f.path.toLowerCase().endsWith('.html')).length;
 const patches=Object.values(project.patches||{}).reduce((count,page)=>count+Object.keys(page||{}).length,0);
 const fields={
  'project-name':project.name||'未命名工程',
  'project-id':project.id,
  'project-type':sourceType,
  'project-revision':String(revision),
  'project-files':pages+' 页 / '+fileCount+' 文件',
  'project-patches':String(patches),
  'project-history':journal.undo.length+' / '+journal.redo.length+'（预设 '+presets.length+'）',
  'project-original':originalArchive?'有（可作为字节副本保留）':'无（JSON 或原包未附带）'
 };
 for(const [id,value] of Object.entries(fields))$(id).textContent=value;
 $('preview').hidden=false;
 $('selection-name').textContent=item.filename;
 $('followup').textContent='只读检查已通过。输入完整工程 ID 并勾选确认，才会向独立实验库写入。旧工程和正式编辑器完全不变。';
 status('文件校验通过；尚未迁入，尚未修改任何工程数据库。','pending');
 refreshActions();
}
async function inspect(file){
 clearPreview('正在读取并校验工程文件…');
 if(!file)return;
 busy=true;refreshActions();
 try{
  if(!/\.(zip|json)$/i.test(file.name))throw new Error('请选择 .zip 或 .json 格式的 Webcraft 工程');
  if(file.size<1||file.size>(/\.json$/i.test(file.name)?MAX_JSON:MAX_ZIP))
   throw new Error('文件为空或超过允许大小（JSON 12 MB、ZIP 220 MB）');
  let info,sourceType;
  if(/\.json$/i.test(file.name)){
   const legacy=previewLegacySourceMigration(JSON.parse(await file.text()));
   info={kind:'legacy',preview:legacy};
   sourceType='旧 HTML 工作台 JSON';
  }else{
   const bytes=new Uint8Array(await file.arrayBuffer());
   const entries=readStoredZip(bytes,{maxFiles:1200,maxTotalBytes:MAX_ZIP});
   if(entries.has('webcraft-m1-revision.json')){
    const opened=openM1NativeRevisionArchive(bytes);
    info={kind:'native',preview:opened};
    sourceType='M1 版本化原生 ZIP（只读打开）';
   }else if(entries.has('webcraft-project.json')){
    const legacy=previewLegacySourceMigration(bytes);
    info={kind:'legacy',preview:legacy};
    sourceType='旧版可编辑工程 ZIP';
   }else throw new Error('不是受支持的可编辑工程 ZIP：缺少 Webcraft 工程清单。普通发布 ZIP 不能直接迁移');
  }
  const view=info.kind==='native'?info.preview.record:info.preview;
  selected={...info,filename:file.name,project:structuredClone(view.project),
   revision:info.kind==='native'?view.revision:1,
   identityLedger:structuredClone(view.identityLedger),
   journal:structuredClone(info.preview.journal),
   presets:structuredClone(info.preview.presets),
   originalArchive:info.preview.originalArchive?new Uint8Array(info.preview.originalArchive):null,
   sourceType,committed:false};
  confirmControl.checked=false;idControl.value='';
  displayPreview(selected);
 }catch(error){
  $('selection-name').textContent=file.name;
  status('校验失败：'+(error?.message||String(error)),'error');
  $('followup').textContent='原文件未改变；没有执行迁移或数据库写入。请确认这是 Webcraft 可编辑工程，而不是网站发布 ZIP。';
 }finally{busy=false;refreshActions();}
}
async function openStore(){return openM1AtomicRevisionStore({dbName:DB_NAME});}
async function persist(){
 if(!selected||selected.committed||busy||!confirmControl.checked||idControl.value!==selected.project.id)return;
 busy=true;refreshActions();
 let store;
 try{
  // Re-read precisely the previewed object, never a new file selected mid-flight.
  const working=selected;
  store=await openStore();
  if(await store.read(working.project.id))
   throw new Error('实验库中已存在同 ID 工程。为避免覆盖，已拒绝再次迁入。原工程仍可导出或另行备份');
  const saved=working.kind==='native'?
   await store.importValidatedSnapshot(working.preview.record):
   await store.initialize(working.preview.project,working.preview.identityLedger);
  if(saved.revision!==working.revision)throw new Error('迁入后修订号与预览不符');
  working.committed=true;
  status('已确认迁入隔离实验库：revision '+saved.revision+'。没有覆盖现有项目。','ok');
  $('followup').textContent='现在可导出新版原生 ZIP，并重新选择它执行只读校验。注意：此工具尚不能在正式编辑器中继续修改。';
 }catch(error){
  status('迁入未完成：'+(error?.message||String(error)),'error');
 }finally{
  store?.close();busy=false;refreshActions();
 }
}
function downloadBytes(bytes,name){
 const blob=new Blob([bytes],{type:'application/zip'});
 const url=URL.createObjectURL(blob);
 const a=document.createElement('a');
 a.href=url;a.download=name;a.hidden=true;
 document.body.append(a);
 try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),12000);}
}
async function exportNative(){
 if(!selected||!selected.committed||busy)return;
 busy=true;refreshActions();
 let store;
 try{
  const working=selected;
  store=await openStore();
  const current=await store.read(working.project.id);
  if(!current||current.revision!==working.revision)
   throw new Error('工程修订号已变化或不存在。为避免用过期历史记录导出，已取消生成');
  const bytes=buildM1NativeRevisionArchive(current,{
   legacyOriginalArchive:working.originalArchive,
   journal:working.journal,presets:working.presets
  });
  const stem=working.filename.replace(/\.(json|zip)$/i,'').replace(/[^a-zA-Z0-9\u4e00-\u9fff_-]/g,'_').slice(0,70)||'webcraft-project';
  downloadBytes(bytes,stem+'-m1-r'+current.revision+'.zip');
  status('已生成新版原生 ZIP 下载请求（'+bytes.length+' 字节）。请检查浏览器下载列表并保留旧原件。','ok');
  $('followup').textContent='下载后可以再次选择这份 M1 ZIP 验证结构、身份与修订号。不会自动在正式编辑器中打开。';
 }catch(error){status('无法导出：'+(error?.message||String(error)),'error');}
 finally{store?.close();busy=false;refreshActions();}
}
fileControl.addEventListener('change',()=>inspect(fileControl.files?.[0]));
$('reset').addEventListener('click',()=>clearPreview());
confirmControl.addEventListener('change',refreshActions);
idControl.addEventListener('input',refreshActions);
migrateButton.addEventListener('click',persist);
exportButton.addEventListener('click',exportNative);
refreshActions();
