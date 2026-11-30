/**
 * M1-01m. Read-only, fail-closed analysis of the actual source workbench
 * project and persisted history. Never writes to IndexedDB or the editor DOM.
 * The result is a diagnostic, NOT a claim that arbitrary DOM/SVG identities
 * or rendering output can be automatically verified.
 */
import {validateSource,sourcePages} from './source-project.js';
import {applySourceHistoryChange} from './source-history-operations.js';
import {readSourceRenameState,validateSourceRenameChange} from './source-rename-history.js';
import {readM1RebindHistoryState,validateM1RebindHistoryChange} from './m1-reviewed-dom-rebind.js';
import {packJournal,unpackJournal,JOURNAL_LIMIT,JOURNAL_BUDGET} from './history-journal.js';
import {normalizePrecision} from './precision-geometry.js';

const same=(a,b)=>JSON.stringify(a,(key,value)=>
 value&&typeof value==='object'&&!Array.isArray(value)?
 Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b))):value)===
 JSON.stringify(b,(key,value)=>
 value&&typeof value==='object'&&!Array.isArray(value)?
 Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b))):value);
const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const safeLabel=x=>String(x??'').slice(0,140).replace(/[\u0000-\u001f\u007f]/g,' ');
const maxSourceBytes=25*1024*1024;
const equivalentProject=(a,b)=>{
 const clean=input=>{
  const out=structuredClone(input);
  // applySourceHistoryChange creates an empty editorBindings record on styles
  // replay even when the original document never needed binding metadata.
  if(obj(out.editorBindings)&&Object.keys(out.editorBindings).length===0)delete out.editorBindings;
  return out;
 };
 return same(clean(a),clean(b));
};

function validateHistory(journal){
 if(!obj(journal)||!Array.isArray(journal.undo)||!Array.isArray(journal.redo)||
  journal.undo.length>JOURNAL_LIMIT||journal.redo.length>JOURNAL_LIMIT||
  (journal.format!==undefined&&journal.format!=='homepage-studio-history')||
  (journal.version!==undefined&&journal.version!==1))
  throw new Error('撤销/重做的版本、结构或条数不正确');
 const packed=packJournal(journal.undo,journal.redo);
 const expanded=unpackJournal(packed);
 if(!same(journal.undo,packed.undo)||!same(journal.redo,packed.redo)||
  !same(expanded.undo,journal.undo)||!same(expanded.redo,journal.redo))
  throw new Error('历史日志包含未知操作、不可还原数据或超过保存预算');
 return expanded;
}

function currentState(project,change){
 if(!obj(change)||!['file','patch','precision','styles','rename','rebind'].includes(change.kind)||
  typeof change.path!=='string'||!own(change,'before')||!own(change,'after'))
  throw new Error('无法识别的命令或缺失前后状态');
 if(change.kind==='file'){
  const file=project.files.find(f=>f.path===change.path);
  if(!file)throw new Error('命令对应的源文件不存在');
  return file.data;
 }
 if(change.kind==='patch'){
  if(!sourcePages(project).includes(change.path))throw new Error('对象补丁对应的页面不存在');
  return project.patches[change.path]||{};
 }
 if(change.kind==='precision'){
  if(!sourcePages(project).includes(change.path))throw new Error('精度/参考线命令对应的页面不存在');
  return project.editorPrecision??normalizePrecision();
 }
 if(!obj(change.before)||!obj(change.after)||
  !Array.isArray(change.before.files)||!Array.isArray(change.after.files))
  throw new Error('样式命令没有源文件快照');
 return null;
}
function styleState(project,value,change){
 if(!obj(value)||!Array.isArray(value.files))throw Error('样式命令文件清单格式无效');
 const seen=new Set(),files=[];
 for(const file of value.files){
  if(!obj(file)||typeof file.path!=='string'||typeof file.data!=='string'||seen.has(file.path))
   throw Error('样式历史的文件重复或格式错误');
  const current=project.files.find(f=>f.path===file.path);
  if(!current)throw Error('样式历史指向不存在的文件');
  seen.add(file.path);files.push({path:file.path,data:current.data});
 }
 const snapshot={files};
 const touched=change.reloadPreview===true?new Set([...change.before.files,...change.after.files].map(file=>file.path)):null;
 if(touched&&project.files.some(file=>touched.has(file.path)&&!seen.has(file.path)))throw Error('主题历史预期移除的文件仍存在');
 if(own(value,'pagePatches')){
  if(!obj(value.pagePatches))throw Error('样式历史补丁快照无效');
  snapshot.pagePatches={};
  for(const page of Object.keys(value.pagePatches)){
   if(!sourcePages(project).includes(page))throw Error('样式历史指向不存在的补丁页面');
   snapshot.pagePatches[page]=project.patches[page]||{};
  }
 }
 if(own(value,'bindings')){
  if(!obj(value.bindings))throw Error('样式历史绑定快照无效');
  // css-source.js records the entire editorBindings dictionary, not
  // just the HTML file changed by a single shared-style operation.
  snapshot.bindings=project.editorBindings||{};
  if(touched)snapshot.bindings=Object.fromEntries(Object.entries(snapshot.bindings).filter(([path])=>touched.has(path)));
 }
 return snapshot;
}
function checkedState(project,change,expected){
 if(change.kind==='rebind'){
  validateM1RebindHistoryChange(change);
  return same(readM1RebindHistoryState(project,change),expected);
 }
 if(change.kind==='rename'){
  validateSourceRenameChange(change);
  return same(readSourceRenameState(project,change,{forward:expected===change.before}),expected);
 }
 const actual=change.kind==='styles'?styleState(project,expected,change):currentState(project,change);
 return same(actual,expected);
}
function replayOne(project,change,forward){
 if(!obj(change)||!own(change,'before')||!own(change,'after'))
  throw new Error('历史操作缺少前状态或后状态');
 const before=forward?change.before:change.after;
 const after=forward?change.after:change.before;
 if(!checkedState(project,change,before))throw Error('操作前的存储状态与历史不匹配');
 applySourceHistoryChange(project,change,{forward});
 if(!checkedState(project,change,after))throw Error('操作后的存储状态与历史不匹配');
 // Source validation also verifies referenced asset files, added SVG shapes
 // and patches. A DOM preview is NOT rendered by this replay.
 validateSource(project);
}
function report(status,project,history,issues,checked){
 return {
  format:'webcraft-m1-command-snapshot-audit',version:1,status,
  projectId:typeof project?.id==='string'?project.id:null,
  files:project?.files?.length||0,
  pages:project?.files?.filter(f=>/\.html?$/i.test(f.path)).length||0,
  patches:obj(project?.patches)?Object.values(project.patches).reduce((n,p)=>n+Object.keys(p||{}).length,0):0,
  undo:Array.isArray(history?.undo)?history.undo.length:0,
  redo:Array.isArray(history?.redo)?history.redo.length:0,
  checked,issues
 };
}
/**
 * Bounded time/memory: checks all retained undo/redo history for projects
 * whose serialized size is at most 25 MiB. Never "fixes" a mismatch.
 */
export function auditM1SourceCommandSnapshot(projectInput,journalInput){
 const issues=[],checked={undo:0,redo:0,roundtrips:0};
 const fail=(code,detail)=>{issues.push({severity:'error',code,detail:safeLabel(detail)});};
 let project,history;
 try{
  project=validateSource(structuredClone(projectInput));
  history=validateHistory(structuredClone(journalInput));
 }catch(e){
  fail('invalid-snapshot',e?.message);
  return report('fail',projectInput,journalInput,issues,checked);
 }
 let projectJSON,historyJSON;
 try{
  projectJSON=JSON.stringify(project);historyJSON=JSON.stringify(history);
 }catch(e){fail('invalid-json',e?.message);return report('fail',project,history,issues,checked);}
 if(projectJSON.length>maxSourceBytes||historyJSON.length>JOURNAL_BUDGET){
  issues.push({severity:'warning',code:'audit-budget',
   detail:'工程或历史超出只读逐步回放预算，未判定历史一致性；不会修改项目'});
  return report('inconclusive',project,history,issues,checked);
 }
 try{
  // Start with the saved HEAD and undo from newest to oldest.
  const cursor=structuredClone(project);
  for(let i=history.undo.length-1;i>=0;i--){
   const change=history.undo[i];
   try{replayOne(cursor,change,false);checked.undo++;}
   catch(e){throw Error('撤销栈 '+(i+1)+'（'+safeLabel(change?.kind)+' / '+safeLabel(change?.path)+'）'+e.message);}
  }
  // Applying those exact actions again must reproduce the original HEAD.
  for(let i=0;i<history.undo.length;i++){
   const change=history.undo[i];
   try{replayOne(cursor,change,true);checked.roundtrips++;}
   catch(e){throw Error('撤销回放 '+(i+1)+'（'+safeLabel(change?.kind)+' / '+safeLabel(change?.path)+'）'+e.message);}
  }
  if(!equivalentProject(cursor,project))throw Error('撤销全栈回放未能还原原工程快照');
  // The redo stack is ordered in stack-pop order: last element first.
  for(let i=history.redo.length-1;i>=0;i--){
   const change=history.redo[i];
   try{replayOne(cursor,change,true);checked.redo++;}
   catch(e){throw Error('重做栈 '+(i+1)+'（'+safeLabel(change?.kind)+' / '+safeLabel(change?.path)+'）'+e.message);}
  }
  for(let i=0;i<history.redo.length;i++){
   const change=history.redo[i];
   try{replayOne(cursor,change,false);checked.roundtrips++;}
   catch(e){throw Error('重做回放 '+(i+1)+'（'+safeLabel(change?.kind)+' / '+safeLabel(change?.path)+'）'+e.message);}
  }
  if(!equivalentProject(cursor,project))throw Error('重做全栈回放未能还原原工程快照');
 }catch(e){fail('history-divergence',e?.message);return report('fail',project,history,issues,checked);}
 return report('pass',project,history,issues,checked);
}
/**
 * Compare one local, unsaved editor snapshot to a committed IDB snapshot.
 * "dirty" is informational and is not overwritten by a diagnostic action.
 */
export function compareM1LiveAndPersisted(liveProject,liveJournal,persistedProject,persistedJournal,
 {pendingCode=false,pendingCommands=false}={}){
 const projectEqual=same(liveProject,persistedProject);
 const historyEqual=same(
  {undo:liveJournal?.undo||[],redo:liveJournal?.redo||[]},
  {undo:persistedJournal?.undo||[],redo:persistedJournal?.redo||[]});
 return {sameProject:projectEqual,sameHistory:historyEqual,
  pendingCode:!!pendingCode,pendingCommands:!!pendingCommands,
  inSync:projectEqual&&historyEqual&&!pendingCode&&!pendingCommands,
  note:projectEqual&&historyEqual&&!pendingCode&&!pendingCommands?
  '内存工作区与已保存快照一致':'内存或未应用操作与磁盘快照不同；这可能是待保存修改，检查不修改任何内容'};
}
