/**
 * M1 B3: compact, reversible in-place path rename for the isolated v2 store.
 *
 * A renamed asset is not copied into the journal. Only source files whose
 * static reference bytes changed, the HTML entry and affected binding caches
 * are captured. The original M1 project ID, history and identity UUIDs remain.
 * Unsafe rebindings are refused; the B2 fresh-copy workflow stays available.
 */
import {validateSource} from './source-project.js';
import {validateSourceIdentityLedger} from './source-identity-migration.js';
import {planM1SafePathRename} from './m1-safe-path-rename.js';
import {packJournal,JOURNAL_LIMIT} from './history-journal.js';
import {applySourceHistoryChange} from './source-history-operations.js';
import {validateSourceRenameChange,readSourceRenameState} from './source-rename-history.js';

const clone=x=>structuredClone(x);
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const canonical=x=>JSON.stringify(x,(k,v)=>obj(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v);
const same=(a,b)=>canonical(a)===canonical(b);
const own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
const checkJournal=input=>{
 if(!obj(input)||!Array.isArray(input.undo)||!Array.isArray(input.redo)||
  input.undo.length>JOURNAL_LIMIT||input.redo.length>JOURNAL_LIMIT)
  throw Error('更名历史格式无效');
 const packed=packJournal(input.undo,input.redo);
 if(!same(input.undo,packed.undo)||!same(input.redo,packed.redo))
  throw Error('旧工程历史超出可保留的预算；禁止静默截断历史');
 return clone(input);
};
const preserveLedger=(original,after,ledger,from,to)=>{
 const next=clone(ledger);
 if(/\.html?$/i.test(from)){
  if(!own(next.pages,from)||own(next.pages,to))
   throw Error('HTML 页身份映射缺少旧页面或目标页面已占用');
  next.pages[to]=next.pages[from];delete next.pages[from];
 }
 return validateSourceIdentityLedger(after,next);
};
function snapshot(project,paths,metadataKeys){
 const files=paths.map(path=>{
  const file=project.files.find(x=>x.path===path);
  if(!file)throw Error('无法找到更名后应存在的源文件：'+path);
  return {path,data:file.data};
 });
 const bindings={},diagnostics={};
 for(const key of metadataKeys){
  bindings[key]=clone(project.editorBindings?.[key]??null);
  diagnostics[key]=clone(project.bindingDiagnostics?.[key]??null);
 }
 return {entry:project.entry,files,bindings,diagnostics};
}
function stageApply(project,ledger,journal,{from,to,confirmationId}){
 if(confirmationId!==project.id)throw Error('必须明确输入原工程完整 ID 确认本次更名');
 if(journal.undo.length>=JOURNAL_LIMIT||journal.redo.length)
  throw Error('不能在重做栈不为空或历史条数已满时改名，请先处理重做历史');
 if(project.runScripts!==false)
  throw Error('安全更名仅支持已禁用外部脚本的 M1 项目');
 const planned=planM1SafePathRename(project,{
  from,to,newProjectId:'m1-b3-preview-identity-copy'
 });
 const after=clone(planned.record.project);
 after.id=project.id;
 after.name=project.name;
 after.runScripts=project.runScripts;
 delete after.m1PathRenamedFrom;
 // Changed HTML source byte streams must not carry patched DOM/SVG identities
 // without a separate review. Purely renamed pages with identical HTML bytes
 // may retain their explicit page ID and node ledger.
 for(const page of planned.changedFiles.filter(path=>/\.html?$/i.test(path)))
  if(Object.keys(project.patches[page]||{}).length)
   throw Error('HTML 引用已修改且页面含已登记 DOM/SVG 对象，必须先进行人工审核：'+page);
 validateSource(after);
 const afterLedger=preserveLedger(project,after,ledger,from,to);
 const beforePaths=planned.changedFiles.map(path=>path);
 const afterPaths=planned.changedFiles.map(path=>path===from?to:path);
 const affectedHTML=new Set([
  ...planned.changedFiles.filter(path=>/\.html?$/i.test(path)),
  ...(/\.html?$/i.test(from)?[from]:[])
 ]);
 const beforeKeys=[...affectedHTML];
 const afterKeys=beforeKeys.map(path=>path===from?to:path);
 const change={
  kind:'rename',path:from,to,label:'M1 审核后更名：'+from,
  before:snapshot(project,beforePaths,beforeKeys),
  after:snapshot(after,afterPaths,afterKeys)
 };
 validateSourceRenameChange(change);
 const replayed=clone(project);
 applySourceHistoryChange(replayed,change,{forward:true});
 if(!same(replayed,after))
  throw Error('新路径与源文件引用或 HTML 元数据的重放结果不一致');
 const packed=packJournal([...journal.undo,change],[]);
 if(!same(packed.undo,[...journal.undo,change])||packed.redo.length)
  throw Error('历史预算不足以保存更名撤销记录；原工程未更改');
 return {project:after,identityLedger:afterLedger,
  journal:{undo:packed.undo,redo:[]},references:clone(planned.references),
  changedFiles:clone(planned.changedFiles),
  receipt:{direction:'apply',from,to,references:planned.references.length}};
}
function stageReplay(project,ledger,journal,type){
 const stack=type==='undo'?journal.undo:journal.redo;
 const change=validateSourceRenameChange(stack.at(-1));
 const expected=readSourceRenameState(project,change,{forward:type==='redo'});
 const wanted=type==='undo'?change.after:change.before;
 if(!same(expected,wanted))throw Error('工程状态与更名操作的持久快照不匹配');
 const after=clone(project);
 applySourceHistoryChange(after,change,{forward:type==='redo'});
 validateSource(after);
 const oldPage=type==='undo'?change.to:change.path;
 const newPage=type==='undo'?change.path:change.to;
 const afterLedger=preserveLedger(project,after,ledger,oldPage,newPage);
 const undo=clone(journal.undo),redo=clone(journal.redo);
 if(type==='undo'){undo.pop();redo.push(change);}
 else{redo.pop();undo.push(change);}
 const packed=packJournal(undo,redo);
 if(!same(packed.undo,undo)||!same(packed.redo,redo))
  throw Error('历史预算不足以完成更名撤销/重做');
 return {project:after,identityLedger:afterLedger,journal:{undo,redo},
  references:[],changedFiles:[],receipt:{direction:type,from:change.path,to:change.to,
   references:Math.min(500,change.before.files.length)}};
}
export function stageM1InPlacePathRename(projectInput,ledgerInput,journalInput,action){
 const project=validateSource(clone(projectInput));
 const ledger=validateSourceIdentityLedger(project,ledgerInput);
 const journal=checkJournal(journalInput);
 if(!obj(action)||!['apply','undo','redo'].includes(action.type)||
  Object.keys(action).some(k=>!['type','from','to','confirmationId'].includes(k)))
  throw Error('路径更名操作格式无效');
 if(action.type==='apply'){
  if(typeof action.from!=='string'||typeof action.to!=='string')
   throw Error('请选择实际源文件和新路径');
  return stageApply(project,ledger,journal,action);
 }
 if(own(action,'from')||own(action,'to'))throw Error('撤销/重做仅使用持久历史，不接受新路径参数');
 return stageReplay(project,ledger,journal,action.type);
}
