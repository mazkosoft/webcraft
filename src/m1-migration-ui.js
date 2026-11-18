/**
 * M1-01i isolated migration UI. No production app.js, autosave or project
 * pointer. A preview has no persistence; opt-in commits a complete revision.
 * Export ALWAYS uses a freshly read, validated persisted record.
 */
import {previewLegacySourceMigration,openM1NativeRevisionArchive,buildM1NativeRevisionArchive} from './m1-native-revision-archive.js';
import {openM1CompleteRevisionStore,makeM1CompleteSnapshot,COMPLETE_DB_PREFIX} from './m1-complete-revision-store.js';
import {readStoredZip} from './zip.js';
import {bindM1ReviewedHTMLUI} from './m1-reviewed-html-ui.js';
import {bindM1SafePathRenameUI} from './m1-safe-path-rename-ui.js';
import {bindM1InPlaceRenameUI} from './m1-inplace-rename-ui.js';

const DB_NAME=COMPLETE_DB_PREFIX+'-migration-ui';
const MAX_ZIP=220*1024*1024,MAX_JSON=12*1024*1024;
const $=id=>document.getElementById(id);
const fileControl=$('migration-file'),confirmControl=$('confirm'),idControl=$('confirm-id');
const migrateButton=$('migrate'),exportButton=$('export');
const savedSelect=$('saved-projects'),restoreButton=$('restore');
let selected=null,busy=false,htmlReview=null,renameUI=null,inplaceUI=null;
const MAX_EDITOR_BYTES=512*1024;
const utf8=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
const cssSelect=$('editor-file'),cssCode=$('editor-code');
function cssFile(){return selected?.project.files.find(file=>file.path===cssSelect.value&&/\.css$/i.test(file.path));}
function decodeCSS(data){return decoder.decode(Uint8Array.from(atob(data),c=>c.charCodeAt(0)));}
function encodeCSS(value){
 const bytes=utf8.encode(value);
 if(bytes.length>MAX_EDITOR_BYTES)throw new Error('M1 CSS 编辑器单文件最大 512 KiB');
 let raw='';
 for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
 return btoa(raw);
}
function cssDirty(){
 const file=cssFile();
 if(!file)return false;
 try{return encodeCSS(cssCode.value)!==file.data;}catch{return true;}
}
function showCSSEditor(preferred=''){
 const available=selected?.committed?selected.project.files.filter(f=>/\.css$/i.test(f.path)):[];
 $('editor-panel').hidden=!selected?.committed;
 cssSelect.replaceChildren();
 for(const file of available){
  const option=document.createElement('option');option.value=file.path;option.textContent=file.path;
  cssSelect.append(option);
 }
 cssSelect.value=available.some(f=>f.path===preferred)?preferred:available[0]?.path||'';
 cssSelect.dataset.path=cssSelect.value;
 const file=cssFile();
 try{
  if(file&&file.data.length*3/4<=MAX_EDITOR_BYTES){
   cssCode.value=decodeCSS(file.data);
   cssCode.disabled=false;
   $('editor-note').textContent='已加载 '+file.path+'。保存只改 CSS 文件，新的修订会与历史一起原子保存。';
  }else{
   cssCode.value='';cssCode.disabled=true;
   $('editor-note').textContent=file?'此 CSS 文件超出 512 KiB 实验编辑上限；仍可作为原件导出。':'此工程没有现有 CSS 文件；实验命令编辑器不可用。';
  }
 }catch(error){cssCode.value='';cssCode.disabled=true;$('editor-note').textContent='CSS 不是有效 UTF-8：'+error.message;}
 refreshActions();
}
function status(message,kind=''){
 const el=$('status');el.textContent=message;el.className=kind;
}
function refreshActions(){
 const authorized=!!selected&&!busy&&!selected.committed&&
  confirmControl.checked&&idControl.value===selected.project.id;
 migrateButton.disabled=!authorized;
 exportButton.disabled=!selected||!selected.committed||busy||cssDirty()||!!htmlReview?.isDirty();
 restoreButton.disabled=busy||!savedSelect.value;
 fileControl.disabled=busy;
 $('reset').disabled=busy;
 $('refresh-saved').disabled=busy;
 savedSelect.disabled=busy;
 confirmControl.disabled=busy;
 idControl.disabled=busy;
 const allow=!!selected?.committed&&!busy;
 cssSelect.disabled=!allow||!cssSelect.options.length;
 cssCode.readOnly=busy;
 const clean=allow&&!cssDirty()&&!htmlReview?.isDirty();
 $('editor-apply').disabled=!allow||cssCode.disabled||!cssFile()||!cssDirty()||!!htmlReview?.isDirty();
 $('editor-undo').disabled=!clean||!['file','styles'].includes(selected.journal.undo.at(-1)?.kind)||
  !/\.css$/i.test(selected.journal.undo.at(-1)?.path||'');
 $('editor-redo').disabled=!clean||!['file','styles'].includes(selected.journal.redo.at(-1)?.kind)||
  !/\.css$/i.test(selected.journal.redo.at(-1)?.path||'');
}
function clearPreview(message='已清空当前预览。此前明确迁入的实验库记录不会被删除。'){
 selected=null;confirmControl.checked=false;idControl.value='';
 $('preview').hidden=true;
 fileControl.value='';
 $('selection-name').textContent='尚未选择文件';
 $('followup').textContent='旧 ZIP / JSON 原件不会被修改。可在下方查看已迁移工程。';
 status(message);showCSSEditor();htmlReview?.show();renameUI?.show();inplaceUI?.show();refreshActions();
}
function displayPreview(item){
 const {project,revision,journal,presets,sourceType,originalArchive}=item;
 const pages=project.files.filter(f=>f.path.toLowerCase().endsWith('.html')).length;
 const patches=Object.values(project.patches||{}).reduce((n,p)=>n+Object.keys(p||{}).length,0);
 const fields={
  'project-name':project.name||'未命名工程','project-id':project.id,
  'project-type':sourceType,'project-revision':String(revision),
  'project-files':pages+' 页 / '+project.files.length+' 文件',
  'project-patches':String(patches),
  'project-history':journal.undo.length+' / '+journal.redo.length+'（预设 '+presets.length+'）',
  'project-original':originalArchive?'有（完整原件已包含）':'无（JSON 或原包未附带）'
 };
 for(const [id,value]of Object.entries(fields))$(id).textContent=value;
 $('preview').hidden=false;
 $('selection-name').textContent=item.filename;
 status(item.committed?'完整修订记录已从隔离数据库恢复。':'文件校验通过；尚未迁入，尚未写入任何工程记录。',
  item.committed?'ok':'pending');
 $('followup').textContent=item.committed?
  '现在可从数据库完整修订记录重新导出。恢复操作没有修改正式编辑器。':
  '如需迁入，勾选并输入完整工程 ID。工程、历史、预设和原 ZIP 将一起原子保存，不会覆盖同 ID 工程。';
 showCSSEditor();htmlReview?.show();renameUI?.show();inplaceUI?.show();refreshActions();
}
async function inspect(file){
 if(busy)return;
 clearPreview('正在读取并校验工程文件…');
 if(!file)return;
 busy=true;refreshActions();
 try{
  if(!/\.(zip|json)$/i.test(file.name))throw new Error('请选择 .zip 或 .json 格式的 Webcraft 工程');
  if(file.size<1||file.size>(/\.json$/i.test(file.name)?MAX_JSON:MAX_ZIP))
   throw new Error('文件为空或超过允许大小（JSON 12 MB、ZIP 220 MB）');
  let info,sourceType;
  if(/\.json$/i.test(file.name)){
   info={kind:'legacy',preview:previewLegacySourceMigration(JSON.parse(await file.text()))};
   sourceType='旧 HTML 工作台 JSON';
  }else{
   const bytes=new Uint8Array(await file.arrayBuffer());
   const entries=readStoredZip(bytes,{maxFiles:1200,maxTotalBytes:MAX_ZIP});
   if(entries.has('webcraft-m1-revision.json')){
    info={kind:'native',preview:openM1NativeRevisionArchive(bytes)};
    sourceType='M1 版本化原生 ZIP（只读打开）';
   }else if(entries.has('webcraft-project.json')){
    info={kind:'legacy',preview:previewLegacySourceMigration(bytes)};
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
  $('followup').textContent='没有进行迁移或写入；请检查是否为 Webcraft 可编辑工程。';
 }finally{busy=false;refreshActions();}
}
const openStore=()=>openM1CompleteRevisionStore({dbName:DB_NAME});
function previewAsComplete(item){
 const record=item.kind==='native'?item.preview.record:{
  format:'webcraft-m1-atomic-snapshot',version:1,id:item.project.id,revision:1,
  project:item.project,identityLedger:item.identityLedger,
  receipt:{mode:'initialized',persisted:true,revision:1}
 };
 return makeM1CompleteSnapshot(record,{
  journal:item.journal,presets:item.presets,originalArchive:item.originalArchive
 });
}
async function persist(){
 if(!selected||selected.committed||busy||!confirmControl.checked||idControl.value!==selected.project.id)return;
 busy=true;refreshActions();
 let store;
 try{
  const working=selected,complete=previewAsComplete(working);
  store=await openStore();
  const saved=await store.importSnapshot(complete);
  if(saved.record.revision!==working.revision)throw new Error('迁入修订号与预览不一致');
  working.committed=true;
  showCSSEditor();htmlReview?.show();renameUI?.show();inplaceUI?.show();
  status('已原子保存完整工程修订 '+saved.record.revision+'：身份、历史、预设与原件均在同一记录内。','ok');
  $('followup').textContent='可以立即导出，或者关闭网页再到「从实验库恢复」中恢复并重新导出。正式工程不受影响。';
 }catch(error){
  status('迁入未完成：'+(error?.message||String(error)),'error');
  $('followup').textContent='失败不会覆盖旧记录或正式工程。请保存原始 ZIP。';
 }finally{store?.close();busy=false;refreshActions();}
}
function downloadBytes(bytes,name){
 const url=URL.createObjectURL(new Blob([bytes],{type:'application/zip'}));
 const a=document.createElement('a');a.href=url;a.download=name;a.hidden=true;
 document.body.append(a);
 try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),12000);}
}
async function exportNative(){
 if(!selected||!selected.committed||busy||cssDirty()||htmlReview?.isDirty())return;
 busy=true;refreshActions();
 let store;
 try{
  const working=selected;
  store=await openStore();
  const complete=await store.read(working.project.id);
  if(!complete||complete.record.revision!==working.revision)
   throw new Error('数据库修订号已变化或工程不存在，拒绝以旧预览导出');
  // No in-memory journal/preset/original backup is used for export.
  const bytes=buildM1NativeRevisionArchive(complete.record,{
   journal:complete.journal,presets:complete.presets,legacyOriginalArchive:complete.originalArchive
  });
  const stem=(working.project.name||working.project.id).replace(/[^a-zA-Z0-9\u4e00-\u9fff_-]/g,'_').slice(0,70)||'webcraft-project';
  downloadBytes(bytes,stem+'-m1-r'+complete.record.revision+'.zip');
  status('已从持久修订 '+complete.record.revision+' 生成原生 ZIP 下载请求（'+bytes.length+' 字节）。','ok');
  $('followup').textContent='请在浏览器下载列表中保存 ZIP，也可重新选择该 ZIP 检查完整性。';
 }catch(error){status('无法导出：'+(error?.message||String(error)),'error');}
 finally{store?.close();busy=false;refreshActions();}
}
async function refreshSaved(){
 if(busy)return;
 busy=true;refreshActions();
 let store;
 try{
  store=await openStore();
  const ids=await store.listIds();
  savedSelect.replaceChildren();
  const empty=document.createElement('option');empty.value='';empty.textContent=ids.length?'选择已迁移的工程 ID':'暂无已迁移工程';
  savedSelect.append(empty);
  for(const id of ids){const opt=document.createElement('option');opt.value=id;opt.textContent=id;savedSelect.append(opt);}
  $('saved-note').textContent=ids.length?
   '找到 '+ids.length+' 个 v2 完整修订存档。选择后点击「恢复选中工程」；此操作只读取，不覆盖。':
   '新 v2 实验库暂无工程。M1-01h 的旧 v1 实验记录未被删除，也不会在此自动改写。';
 }catch(error){$('saved-note').textContent='无法读取存档列表：'+(error?.message||String(error));}
 finally{store?.close();busy=false;refreshActions();}
}
async function restoreSaved(){
 if(busy||!savedSelect.value)return;
 if((cssDirty()||htmlReview?.isDirty())&&!confirm('恢复工程会放弃尚未保存的 CSS 或 HTML 草稿。继续？'))return;
 busy=true;refreshActions();
 let store;
 try{
  const id=savedSelect.value;
  store=await openStore();
  const saved=await store.read(id);
  if(!saved)throw new Error('实验库存档不存在；请刷新列表');
  selected={
   kind:'stored',filename:'实验库存档 '+id,sourceType:'M1 v2 完整修订存档（只读恢复）',
   project:structuredClone(saved.record.project),identityLedger:structuredClone(saved.record.identityLedger),
   revision:saved.record.revision,journal:structuredClone(saved.journal),
   presets:structuredClone(saved.presets),
   originalArchive:saved.originalArchive?new Uint8Array(saved.originalArchive):null,committed:true
  };
  confirmControl.checked=false;idControl.value='';
  displayPreview(selected);
  $('saved-note').textContent='恢复成功：修订 '+saved.record.revision+'，历史 '+saved.journal.undo.length+
   ' 项，预设 '+saved.presets.length+' 项。可立即导出原生 ZIP。';
 }catch(error){status('恢复失败：'+(error?.message||String(error)),'error');}
 finally{store?.close();busy=false;refreshActions();}
}
async function applyEditorAction(type){
 if(!selected?.committed||busy||htmlReview?.isDirty())return;
 const chosenPath=cssSelect.value;
 if(type==='apply'&&(!cssFile()||cssCode.disabled||!cssDirty()))return;
 if(type!=='apply'&&cssDirty()){
  $('editor-note').textContent='CSS 修改尚未保存；先保存或恢复原文，才能撤销或重做。';
  return;
 }
 const working=selected;
 let action={type};
 try{
  if(type==='apply'){
   action={type,change:{kind:'file',path:chosenPath,
    before:cssFile().data,after:encodeCSS(cssCode.value),
    label:'M1 CSS 源文件修改：'+chosenPath,at:Date.now()}};
  }
 }catch(error){$('editor-note').textContent='CSS 编码失败：'+error.message;return;}
 busy=true;refreshActions();
 let store;
 try{
  store=await openStore();
  const saved=await store.commitEditorAction(working.project.id,working.revision,action);
  Object.assign(working,{
   project:structuredClone(saved.record.project),
   identityLedger:structuredClone(saved.record.identityLedger),
   journal:structuredClone(saved.journal),
   revision:saved.record.revision,
   presets:structuredClone(saved.presets),
   originalArchive:saved.originalArchive?new Uint8Array(saved.originalArchive):null
  });
  displayPreview(working);
  showCSSEditor(type==='apply'?chosenPath:saved.record.receipt.path);
  const phrase=type==='apply'?'CSS 已保存':type==='undo'?'撤销已保存':'重做已保存';
  status(phrase+'，现为修订 '+saved.record.revision+'。工程与历史在同一事务中更新。','ok');
  $('editor-note').textContent=phrase+'；可以关闭页面重新恢复，或直接导出 ZIP。';
 }catch(error){
  status('M1 实验编辑失败：'+(error?.message||String(error)),'error');
  $('editor-note').textContent='没有提交任何新修订。若另一窗口修改了工程，请先恢复最新修订，再重新执行操作。';
 }finally{store?.close();busy=false;refreshActions();}
}
cssSelect.addEventListener('change',event=>{
 if(!selected?.committed)return;
 const old=cssSelect.dataset.path;
 if(old&&old!==cssSelect.value){
  const file=selected.project.files.find(f=>f.path===old);
  let dirty=false;
  try{dirty=!!file&&!cssCode.disabled&&encodeCSS(cssCode.value)!==file.data;}catch{dirty=true;}
  if(dirty&&!confirm('未保存的 CSS 修改会被放弃。继续切换文件？')){
   cssSelect.value=old;return;
  }
 }
 const file=cssFile();
 cssSelect.dataset.path=cssSelect.value;
 try{cssCode.value=file?decodeCSS(file.data):'';cssCode.disabled=!file||file.data.length*3/4>MAX_EDITOR_BYTES;}
 catch{cssCode.value='';cssCode.disabled=true;}
 refreshActions();
});
cssCode.addEventListener('input',()=>{
 if(cssDirty())$('editor-note').textContent='CSS 有未保存更改；必须先保存为新修订，才能导出 ZIP 或撤销。';
 else if(cssFile())$('editor-note').textContent='当前 CSS 与已保存修订相同。';
 refreshActions();
});
$('editor-apply').addEventListener('click',()=>applyEditorAction('apply'));
$('editor-undo').addEventListener('click',()=>applyEditorAction('undo'));
$('editor-redo').addEventListener('click',()=>applyEditorAction('redo'));
fileControl.addEventListener('change',()=>{
 if((cssDirty()||htmlReview?.isDirty())&&!confirm('切换工程会放弃未保存 CSS 或 HTML 草稿。继续？')){fileControl.value='';return;}
 inspect(fileControl.files?.[0]);
});
$('reset').addEventListener('click',()=>{
 if((cssDirty()||htmlReview?.isDirty())&&!confirm('放弃尚未保存的 CSS 或 HTML 草稿并清空当前预览？'))return;
 clearPreview();
});
confirmControl.addEventListener('change',refreshActions);
idControl.addEventListener('input',refreshActions);
migrateButton.addEventListener('click',persist);
exportButton.addEventListener('click',exportNative);
$('refresh-saved').addEventListener('click',refreshSaved);
savedSelect.addEventListener('change',refreshActions);
restoreButton.addEventListener('click',restoreSaved);
htmlReview=bindM1ReviewedHTMLUI({
 getSelected:()=>selected,
 openStore,
 isBusy:()=>busy,
 setBusy:value=>{busy=value;refreshActions();},
 isCSSDirty:cssDirty,
 status,
 refreshActions,
 onCommitted:(saved,preferred)=>{
  if(!selected||selected.project.id!==saved.id)throw new Error('M1 HTML selection changed');
  Object.assign(selected,{
   project:structuredClone(saved.record.project),
   identityLedger:structuredClone(saved.record.identityLedger),
   journal:structuredClone(saved.journal),
   revision:saved.record.revision,
   presets:structuredClone(saved.presets),
   originalArchive:saved.originalArchive?new Uint8Array(saved.originalArchive):null
  });
  displayPreview(selected);
  htmlReview.show(preferred);
  $('followup').textContent='HTML 审核后的工程修订已持久化，可以关闭页面恢复或导出 M1 ZIP。';
 }
});
renameUI=bindM1SafePathRenameUI({
 getSelected:()=>selected,
 isBusy:()=>busy,
 setBusy:value=>{busy=value;refreshActions();},
 isCSSDirty:cssDirty,
 isHTMLDirty:()=>!!htmlReview?.isDirty(),
 status,refreshActions
});
renameUI.show();
inplaceUI=bindM1InPlaceRenameUI({
 getSelected:()=>selected,
 openStore,
 isBusy:()=>busy,
 setBusy:value=>{busy=value;refreshActions();},
 isCSSDirty:cssDirty,
 isHTMLDirty:()=>!!htmlReview?.isDirty(),
 status,refreshActions,
 onCommitted:saved=>{
  if(!selected||selected.project.id!==saved.id)throw Error('M1 更名来源选择已变化');
  Object.assign(selected,{
   project:structuredClone(saved.record.project),
   identityLedger:structuredClone(saved.record.identityLedger),
   journal:structuredClone(saved.journal),
   revision:saved.record.revision,
   presets:structuredClone(saved.presets),
   originalArchive:saved.originalArchive?new Uint8Array(saved.originalArchive):null
  });
  displayPreview(selected);
  $('followup').textContent='可关闭页面恢复同一工程的新修订，或直接导出包含可逆更名历史的原生 ZIP。';
 }
});
inplaceUI.show();
refreshActions();
// Only touch the v2 database automatically if it was already created by
// explicit user action; on a fresh visit, even inspecting an import does not
// create an empty experimental database.
if(typeof indexedDB.databases==='function'){
 indexedDB.databases().then(rows=>{
  if(rows.some(row=>row.name===DB_NAME))return refreshSaved();
 }).catch(()=>{});
}
