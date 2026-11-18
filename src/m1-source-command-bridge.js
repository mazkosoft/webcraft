/**
 * M1-01j: fail-closed bridge for the *real* source workbench command shapes.
 * Pure detached staging; never touches a live editor, preview DOM or database.
 *
 * Only same-selector patch, non-structural precision, CSS file and CSS-only
 * styles history actions can be applied here. HTML edits require the separate
 * reviewed-DOM workflow; new/removed DOM selectors or asset paths are rejected.
 */
import {validateSource} from './source-project.js';
import {validateSourceIdentityLedger} from './source-identity-migration.js';
import {applySourceHistoryChange} from './source-history-operations.js';
import {packJournal,JOURNAL_LIMIT} from './history-journal.js';

const clone=x=>structuredClone(x),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const kinds=new Set(['file','patch','precision','styles']);
const allowedKeys=new Set(['kind','path','before','after','label','at']);

function normalizedCommand(value,project){
 if(!obj(value)||Object.keys(value).some(k=>!allowedKeys.has(k))||
  !kinds.has(value.kind)||typeof value.path!=='string'||!value.path||
  !own(value,'before')||!own(value,'after')||
  (value.label!==undefined&&(typeof value.label!=='string'||value.label.length>120))||
  (value.at!==undefined&&(!Number.isSafeInteger(value.at)||value.at<0)))
  throw new Error('M1 unsupported source editor command shape');
 if(!project.files.some(f=>f.path===value.path&&/\.html?$/i.test(f.path))&&
  !project.files.some(f=>f.path===value.path&&/\.css$/i.test(f.path)))
  throw new Error('M1 command targets an unknown HTML/CSS source path');
 const change=clone(value);
 if(change.kind==='file'){
  if(!/\.css$/i.test(change.path))throw new Error('M1 HTML/source changes need reviewed rebinding');
  if(typeof change.before!=='string'||typeof change.after!=='string')
   throw new Error('M1 CSS history contents invalid');
 }else if(change.kind==='patch'){
  if(!/\.html?$/i.test(change.path)||!obj(change.before)||!obj(change.after))
   throw new Error('M1 patch command needs an HTML page and object snapshots');
  const actual=Object.keys(project.patches?.[change.path]||{}).sort();
  if(!same(Object.keys(change.before).sort(),actual)||
   !same(Object.keys(change.after).sort(),actual))
   throw new Error('M1 patch command cannot add, retire or rename identity selectors');
 }else if(change.kind==='precision'){
  if(!/\.html?$/i.test(change.path)||change.path!==project.entry||
   !obj(change.before)||!obj(change.after))
   throw new Error('M1 precision command cannot move pages or change the entry');
 }else{
  if(!obj(change.before)||!obj(change.after)||
   Object.keys(change.before).sort().join('|')!=='files'||
   Object.keys(change.after).sort().join('|')!=='files'||
   !Array.isArray(change.before.files)||!Array.isArray(change.after.files))
   throw new Error('M1 styles action must contain CSS files only');
  const inspect=files=>{
   const paths=new Set();
   for(const item of files){
    if(!obj(item)||Object.keys(item).sort().join('|')!=='data|path'||
     typeof item.path!=='string'||!/\.css$/i.test(item.path)||typeof item.data!=='string'||
     !project.files.some(f=>f.path===item.path)||paths.has(item.path))
     throw new Error('M1 styles action may only change existing distinct CSS files');
    paths.add(item.path);
   }
   if(!paths.size)return null;
   return [...paths].sort();
  };
  const before=inspect(change.before.files),after=inspect(change.after.files);
  if(!before||!after||!same(before,after))
   throw new Error('M1 styles action file lists differ');
 }
 return change;
}
function stateBefore(project,change){
 if(change.kind==='file')return project.files.find(f=>f.path===change.path)?.data;
 if(change.kind==='patch')return project.patches?.[change.path]||{};
 if(change.kind==='precision')return project.editorPrecision||{};
 return {files:change.before.files.map(f=>({path:f.path,
  data:project.files.find(item=>item.path===f.path)?.data}))};
}
function stateAfter(project,change){
 if(change.kind==='file')return project.files.find(f=>f.path===change.path)?.data;
 if(change.kind==='patch')return project.patches?.[change.path]||{};
 if(change.kind==='precision')return project.editorPrecision||{};
 return {files:change.after.files.map(f=>({path:f.path,
  data:project.files.find(item=>item.path===f.path)?.data}))};
}
export function stageM1EditorHistoryAction(projectInput,ledgerInput,journalInput,action){
 const project=validateSource(clone(projectInput));
 const ledger=validateSourceIdentityLedger(project,clone(ledgerInput));
 const undo=clone(journalInput?.undo),redo=clone(journalInput?.redo);
 if(!Array.isArray(undo)||!Array.isArray(redo)||
  undo.length>JOURNAL_LIMIT||redo.length>JOURNAL_LIMIT)
  throw new Error('M1 complete editor journal is invalid');
 if(!obj(action)||!['apply','undo','redo'].includes(action.type)||
  Object.keys(action).some(k=>!['type','change'].includes(k)))
  throw new Error('M1 command action invalid');
 const type=action.type;
 let change;
 if(type==='apply'){
  change=normalizedCommand(action.change,project);
  if(!same(stateBefore(project,change),change.before))
   throw new Error('M1 stale editor command before-state mismatch');
  if(same(change.before,change.after))throw new Error('M1 editor command cannot be a no-op');
 }else{
  if(own(action,'change'))throw new Error('M1 undo/redo must use persisted journal');
  const entry=(type==='undo'?undo:redo).at(-1);
  if(!entry)throw new Error('M1 editor '+type+' stack is empty');
  change=normalizedCommand(entry,project);
  const reference=type==='undo'?change.after:change.before;
  if(!same(stateBefore(project,change),reference))
   throw new Error('M1 undo/redo state conflicts with current project');
 }
 const after=clone(project);
 const forward=type!=='undo';
 applySourceHistoryChange(after,change,{forward});
 const target=forward?change.after:change.before;
 if(!same(stateAfter(after,change),target))
  throw new Error('M1 applied command result differs from expected');
 if(same(after,project))throw new Error('M1 editor history action had no effect');
 validateSource(after);
 validateSourceIdentityLedger(after,ledger);
 if(type==='apply'){undo.push(change);redo.length=0;}
 else if(type==='undo'){undo.pop();redo.push(change);}
 else {redo.pop();undo.push(change);}
 if(undo.length>JOURNAL_LIMIT||redo.length>JOURNAL_LIMIT)
  throw new Error('M1 editor history stack limit exceeded');
 const packed=packJournal(undo,redo);
 if(!same(packed.undo,undo)||!same(packed.redo,redo))
  throw new Error('M1 editor history budget would silently truncate commands');
 return {project:after,identityLedger:ledger,journal:{undo:packed.undo,redo:packed.redo},
  receipt:{kind:change.kind,path:change.path,direction:type}};
}
