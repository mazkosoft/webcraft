/**
 * M1-01i: isolated version-2 COMPLETE revision store.
 *
 * Never opens the production "homepage-studio" database, or the M1-01h v1
 * experiment. Project, identity, revision receipt, undo/redo, presets and
 * original ZIP backup are one IndexedDB record, one atomic transaction.
 * This is NOT an automatic migration or a production autosave backend.
 */
import {validateM1RevisionSnapshot} from './m1-atomic-revision-store.js';
import {executeTrustedReviewedHandoff} from './source-reviewed-transaction.js';
import {openPortableProject} from './native-project.js';
import {packJournal,unpackJournal,JOURNAL_LIMIT,JOURNAL_BUDGET} from './history-journal.js';
import {stageM1EditorHistoryAction} from './m1-source-command-bridge.js';
import {stageM1WorkbenchSync} from './m1-workbench-sync.js';
import {stageM1InPlacePathRename} from './m1-inplace-path-rename.js';
import {stageM1ReviewedDOMRebind,stageM1ReviewedDOMRebindHistory,validateM1RebindHistoryChange} from './m1-reviewed-dom-rebind.js';

export const COMPLETE_FORMAT='webcraft-m1-complete-snapshot';
export const COMPLETE_VERSION=2;
export const COMPLETE_DB_PREFIX='webcraft-m1-complete-v2';
const STORE='documents',clone=x=>structuredClone(x);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const exact=(value,keys)=>object(value)&&Object.keys(value).sort().join('|')===keys.slice().sort().join('|');
// Avoid silently dropping unsupported preset/history values during JSON packaging.
const jsonSafe=(value,seen=new Set(),depth=0)=>{
 if(depth>50)return false;
 if(value===null||typeof value==='string'||typeof value==='boolean')return true;
 if(typeof value==='number')return Number.isFinite(value);
 if(!value||typeof value!=='object'||seen.has(value))return false;
 if(!Array.isArray(value)&&Object.getPrototypeOf(value)!==Object.prototype&&Object.getPrototypeOf(value)!==null)return false;
 seen.add(value);
 const names=Object.keys(value);
 const valid=Array.isArray(value)&&names.length!==value.length?false:names.every(key=>{
  if(!Array.isArray(value)&&(key==='__proto__'||key==='constructor'||key==='prototype'))return false;
  const descriptor=Object.getOwnPropertyDescriptor(value,key);
  return !!descriptor&&'value'in descriptor&&jsonSafe(descriptor.value,seen,depth+1);
 });
 seen.delete(value);
 return valid;
};
const dbNameOK=name=>typeof name==='string'&&
 (name===COMPLETE_DB_PREFIX+'-migration-ui'||/^webcraft-m1-complete-v2-test-[a-zA-Z0-9_-]{1,80}$/.test(name));
function checkDB(name){if(!dbNameOK(name))throw new Error('M1 complete storage requires an approved isolated database name');return name;}

function checkJournal(input){
 if(!exact(input,['undo','redo'])||!Array.isArray(input.undo)||!Array.isArray(input.redo)||
  input.undo.length>JOURNAL_LIMIT||input.redo.length>JOURNAL_LIMIT||!jsonSafe(input))
  throw new Error('M1 revision journal format or entry limit invalid');
 const content=JSON.stringify(input);
 if(typeof content!=='string'||content.length>JOURNAL_BUDGET)
  throw new Error('M1 revision journal exceeds the safe history budget');
 const parsed=unpackJournal({format:'homepage-studio-history',version:1,undo:input.undo,redo:input.redo});
 for(const item of [...input.undo,...input.redo])if(item?.kind==='rebind')
  validateM1RebindHistoryChange(item);
 if(!equal(parsed,input))throw new Error('M1 journal contains invalid or unsupported operations');
 return clone(input);
}
function checkPresets(input){
 if(!Array.isArray(input)||input.length>200||!jsonSafe(input))throw new Error('M1 revision presets invalid');
 let json;
 try{json=JSON.stringify(input);}catch{throw new Error('M1 presets cannot be serialized');}
 if(!json||json.length>2*1024*1024)throw new Error('M1 presets exceed the 2 MB limit');
 const clean=JSON.parse(json);
 if(!equal(clean,input))throw new Error('M1 presets are not JSON-compatible');
 return clone(clean);
}
function checkOriginal(bytes,projectId){
 if(bytes===null)return null;
 if(!(bytes instanceof Uint8Array)||bytes.byteLength>220*1024*1024)
  throw new Error('M1 original backup is not a valid ZIP byte array');
 const original=openPortableProject(bytes);
 if(original.project.id!==projectId)throw new Error('M1 original ZIP belongs to a different project');
 return new Uint8Array(bytes);
}
export function validateM1CompleteSnapshot(input){
 if(!exact(input,['format','version','id','record','journal','presets','originalArchive','savedAt'])||
  input.format!==COMPLETE_FORMAT||input.version!==COMPLETE_VERSION||
  typeof input.savedAt!=='string'||!/^\d{4}-\d\d-\d\dT/.test(input.savedAt))
  throw new Error('M1 complete snapshot format invalid');
 const record=validateM1RevisionSnapshot(input.record);
 if(!record||record.id!==input.id)throw new Error('M1 complete snapshot project ID mismatch');
 return {format:COMPLETE_FORMAT,version:COMPLETE_VERSION,id:record.id,
  record,journal:checkJournal(input.journal),presets:checkPresets(input.presets),
  originalArchive:checkOriginal(input.originalArchive,record.id),savedAt:input.savedAt};
}
export function makeM1CompleteSnapshot(record,{journal={undo:[],redo:[]},presets=[],originalArchive=null}={}){
 const source=validateM1RevisionSnapshot(record);
 if(!source)throw new Error('M1 revision cannot be empty');
 return validateM1CompleteSnapshot({
  format:COMPLETE_FORMAT,version:COMPLETE_VERSION,id:source.id,record:source,
  journal,presets,originalArchive,savedAt:new Date().toISOString()
 });
}

function transact(db,mode,body){
 return new Promise((resolve,reject)=>{
  let tx,result,problem;
  try{tx=db.transaction(STORE,mode);}catch(error){reject(error);return;}
  const fail=error=>{problem=problem||error;try{tx.abort();}catch{}};
  tx.oncomplete=()=>resolve(clone(result));
  tx.onabort=()=>reject(problem||tx.error||new Error('M1 complete transaction rolled back'));
  tx.onerror=()=>{problem??=tx.error;};
  try{body(tx.objectStore(STORE),value=>{result=value;},fail,tx);}catch(error){fail(error);}
 });
}
function connect(name){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(name,1);
  req.onupgradeneeded=()=>{
   const db=req.result;
   if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:'id'});
  };
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error||new Error('M1 complete database cannot open'));
  req.onblocked=()=>reject(new Error('M1 complete database is blocked'));
 });
}
export async function openM1CompleteRevisionStore({dbName=COMPLETE_DB_PREFIX+'-migration-ui'}={}){
 const db=await connect(checkDB(dbName));
 let closed=false;
 const ready=()=>{if(closed)throw new Error('M1 complete database is closed');};
 const read=async id=>{
  ready();
  if(typeof id!=='string'||!id)throw new Error('M1 project ID required');
  const row=await transact(db,'readonly',(store,finish,fail)=>{
   const req=store.get(id);
   req.onsuccess=()=>finish(req.result??null);
   req.onerror=()=>fail(req.error||new Error('M1 complete read failed'));
  });
  return row===null?null:validateM1CompleteSnapshot(row);
 };
 const listIds=async()=>{
  ready();
  const ids=await transact(db,'readonly',(store,finish,fail)=>{
   const req=store.getAllKeys();
   req.onsuccess=()=>finish(req.result);
   req.onerror=()=>fail(req.error||new Error('M1 complete project list failed'));
  });
  return ids.filter(x=>typeof x==='string').sort();
 };
 const importSnapshot=async(input,{abortAfterPutForTest=false}={})=>{
  ready();
  if(typeof abortAfterPutForTest!=='boolean')throw new Error('M1 invalid failure flag');
  const incoming=validateM1CompleteSnapshot(input);
  return transact(db,'readwrite',(store,finish,fail,tx)=>{
   const req=store.get(incoming.id);
   req.onsuccess=()=>{
    if(req.result){fail(new Error('M1 complete import cannot overwrite an existing project'));return;}
    store.put(incoming);
    if(abortAfterPutForTest){tx.abort();return;}
    finish(incoming);
   };
   req.onerror=()=>fail(req.error||new Error('M1 complete import conflict check failed'));
  });
 };
 const commitReviewed=async(id,expectedRevision,prepared,{abortAfterPutForTest=false}={})=>{
  ready();
  if(typeof id!=='string'||!id||!Number.isSafeInteger(expectedRevision)||expectedRevision<1||
   !prepared||typeof abortAfterPutForTest!=='boolean')
   throw new Error('M1 complete commit input invalid');
  return transact(db,'readwrite',(store,finish,fail,tx)=>{
   const req=store.get(id);
   req.onsuccess=()=>{
    try{
     const current=req.result?validateM1CompleteSnapshot(req.result):null;
     if(!current)throw new Error('M1 complete project not found');
     if(current.record.revision!==expectedRevision)throw new Error('M1 complete revision conflict');
     if(expectedRevision===Number.MAX_SAFE_INTEGER)throw new Error('M1 revision exhausted');
     const handoff=executeTrustedReviewedHandoff(prepared,current.record.project,current.record.identityLedger);
     if(handoff.receipt?.mode!=='detached-memory-only'||handoff.receipt.persisted!==false||
      handoff.receipt.projectId!==id||!Array.isArray(handoff.receipt.changedPages)||!handoff.receipt.changedPages.length)
      throw new Error('M1 complete reviewed handoff invalid');
     if(!equal(current.record.identityLedger,handoff.identityLedger))
      throw new Error('M1 complete identity ledger changed');
     const changed=handoff.receipt.changedPages.map(path=>{
      const before=current.record.project.files.find(f=>f.path===path);
      const after=handoff.project.files.find(f=>f.path===path);
      if(!before||!after||before.data===after.data)throw new Error('M1 reviewed source change missing');
      return {kind:'file',path,before:before.data,after:after.data,label:'M1 审核后的 HTML 源码更新'};
     });
     const journal=packJournal([...current.journal.undo,...changed],[]);
     if(!equal(journal.undo.slice(-changed.length),changed))
      throw new Error('M1 history budget cannot retain all newly reviewed changes');
     const revision=expectedRevision+1;
     const nextRecord={format:'webcraft-m1-atomic-snapshot',version:1,
      id,revision,project:handoff.project,identityLedger:handoff.identityLedger,
      receipt:{mode:'reviewed-html-update',persisted:true,revision,fromRevision:expectedRevision,
       changedPages:clone(handoff.receipt.changedPages),
       reviewedSelectors:clone(handoff.receipt.reviewedSelectors||[])}};
     const next=makeM1CompleteSnapshot(nextRecord,{journal:{undo:journal.undo,redo:journal.redo},
      presets:current.presets,originalArchive:current.originalArchive});
     store.put(next);
     if(abortAfterPutForTest){tx.abort();return;}
     finish(next);
    }catch(error){fail(error);}
   };
   req.onerror=()=>fail(req.error||new Error('M1 complete revision lookup failed'));
  });
 };
 /**
  * M1-01j explicit editor action bridge. Uses the same reversible change
  * semantics as source-ui.js, but only in the isolated M1 experiment DB.
  * HTML source rebinding and structural/asset mutations remain review-gated.
  */
 const commitEditorAction=async(id,expectedRevision,action,{abortAfterPutForTest=false}={})=>{
  ready();
  if(typeof id!=='string'||!id||!Number.isSafeInteger(expectedRevision)||expectedRevision<1||
   !action||typeof abortAfterPutForTest!=='boolean')
   throw new Error('M1 editor command input invalid');
  return transact(db,'readwrite',(store,finish,fail,tx)=>{
   const req=store.get(id);
   req.onsuccess=()=>{
    try{
     const current=req.result?validateM1CompleteSnapshot(req.result):null;
     if(!current)throw new Error('M1 editor document not found');
     if(current.record.revision!==expectedRevision)throw new Error('M1 editor revision conflict');
     if(expectedRevision>=Number.MAX_SAFE_INTEGER)throw new Error('M1 editor revision exhausted');
     const staged=stageM1EditorHistoryAction(
      current.record.project,current.record.identityLedger,current.journal,action);
     const revision=expectedRevision+1;
     const receipt={mode:'editor-command',persisted:true,revision,fromRevision:expectedRevision,
      kind:staged.receipt.kind,path:staged.receipt.path,direction:staged.receipt.direction};
     const record={format:'webcraft-m1-atomic-snapshot',version:1,id,revision,
      project:staged.project,identityLedger:staged.identityLedger,receipt};
     const next=makeM1CompleteSnapshot(record,{journal:staged.journal,
      presets:current.presets,originalArchive:current.originalArchive});
     store.put(next);
     if(abortAfterPutForTest){tx.abort();return;}
     finish(next);
    }catch(error){fail(error);}
   };
   req.onerror=()=>fail(req.error||new Error('M1 editor revision lookup failed'));
  });
 };
 /**
  * Opt-in CAS sync from a verified fresh source-workbench copy back into its
  * originating isolated M1 slot. Existing selector identities must remain
  * unchanged; only replayable safe CSS / patch / precision commands qualify.
  */
 const commitWorkbenchCopy=async(id,expectedRevision,copyProject,copyJournal,{abortAfterPutForTest=false}={})=>{
  ready();
  if(typeof id!=='string'||!id||!Number.isSafeInteger(expectedRevision)||expectedRevision<1||
   !copyProject||!copyJournal||typeof abortAfterPutForTest!=='boolean')
   throw new Error('M1 workbench sync input invalid');
  return transact(db,'readwrite',(store,finish,fail,tx)=>{
   const req=store.get(id);
   req.onsuccess=()=>{
    try{
     const current=req.result?validateM1CompleteSnapshot(req.result):null;
     if(!current)throw new Error('M1 source revision no longer exists');
     if(current.record.revision!==expectedRevision)throw new Error('M1 workbench source revision conflict');
     if(expectedRevision>=Number.MAX_SAFE_INTEGER)throw new Error('M1 workbench revision exhausted');
     const staged=stageM1WorkbenchSync(current,copyProject,copyJournal);
     const revision=expectedRevision+1;
     const record={
      format:'webcraft-m1-atomic-snapshot',version:1,id,revision,
      project:staged.project,identityLedger:staged.identityLedger,
      receipt:{mode:'workbench-sync',persisted:true,revision,fromRevision:expectedRevision,
       sourceCopyId:staged.copyId,applied:staged.applied}
     };
     const next=makeM1CompleteSnapshot(record,{
      journal:staged.journal,presets:current.presets,originalArchive:current.originalArchive
     });
     store.put(next);
     if(abortAfterPutForTest){tx.abort();return;}
     finish(next);
    }catch(error){fail(error);}
   };
   req.onerror=()=>fail(req.error||new Error('M1 workbench sync read failed'));
  });
 };
 /**
  * B3: single-ID, CAS-guarded and reversible path move. The submitted plan
  * is re-derived from the authoritative stored project INSIDE the transaction;
  * callers may only supply a path and exact source ID confirmation.
  */
 const commitPathRename=async(id,expectedRevision,action,{abortAfterPutForTest=false}={})=>{
  ready();
  if(typeof id!=='string'||!id||!Number.isSafeInteger(expectedRevision)||expectedRevision<1||
   !action||!['apply','undo','redo'].includes(action.type)||action.confirmationId!==id||
   Object.keys(action).some(k=>!['type','confirmationId','from','to'].includes(k))||
   typeof abortAfterPutForTest!=='boolean')
   throw Error('M1 path rename input invalid or project ID not explicitly confirmed');
  return transact(db,'readwrite',(store,finish,fail,tx)=>{
   const req=store.get(id);
   req.onsuccess=()=>{
    try{
     const current=req.result?validateM1CompleteSnapshot(req.result):null;
     if(!current)throw Error('M1 source project not found');
     if(current.record.revision!==expectedRevision)throw Error('M1 path rename revision conflict');
     if(expectedRevision>=Number.MAX_SAFE_INTEGER)throw Error('M1 revision exhausted');
     const staged=stageM1InPlacePathRename(
      current.record.project,current.record.identityLedger,current.journal,action);
     const revision=expectedRevision+1;
     const record={
      format:'webcraft-m1-atomic-snapshot',version:1,id,revision,
      project:staged.project,identityLedger:staged.identityLedger,
      receipt:{mode:'path-rename',persisted:true,revision,fromRevision:expectedRevision,
       direction:action.type,
       from:staged.receipt.from,to:staged.receipt.to,
       references:staged.receipt.references}
     };
     const next=makeM1CompleteSnapshot(record,{
      journal:staged.journal,presets:current.presets,originalArchive:current.originalArchive
     });
     store.put(next);
     if(abortAfterPutForTest){tx.abort();return;}
     finish(next);
    }catch(error){fail(error);}
   };
   req.onerror=()=>fail(req.error||Error('M1 path rename lookup failed'));
  });
 };
 /**
  * D1: exact-ID + exact-revision, reviewed HTML/SVG selector remapping.
  * Re-analyzes old and proposed DOM *inside* the same isolated IDB commit.
  * Project, node UUID ledger, one reversible journal entry, presets and the
  * original ZIP backup are one atomic versioned record.
  */
 const commitReviewedRebind=async(id,expectedRevision,action,{abortAfterPutForTest=false}={})=>{
  ready();
  if(typeof id!=='string'||!id||!Number.isSafeInteger(expectedRevision)||expectedRevision<1||
   !object(action)||action.confirmationId!==id||
   !['apply','undo','redo'].includes(action.type)||typeof abortAfterPutForTest!=='boolean')
   throw Error('M1 DOM/SVG 重绑定需要来源工程 ID、修订和明确操作方向');
  if(action.type==='apply'&&
   (typeof action.page!=='string'||typeof action.html!=='string'||!object(action.decisions)||
    !['confirmationId|decisions|html|page|type',
     'confirmationId|decisions|html|page|relations|type'].includes(Object.keys(action).sort().join('|'))))
   throw Error('M1 DOM/SVG 申请内容与逐项审核无效');
  if(action.type!=='apply'&&Object.keys(action).sort().join('|')!=='confirmationId|type')
   throw Error('DOM/SVG 撤销/重做必须从已保存的历史获取，不能外部指定内容');
  return transact(db,'readwrite',(store,finish,fail,tx)=>{
   const req=store.get(id);
   req.onsuccess=()=>{
    try{
     const current=req.result?validateM1CompleteSnapshot(req.result):null;
     if(!current)throw Error('M1 重绑定来源工程不存在');
     if(current.record.revision!==expectedRevision)throw Error('M1 重绑定修订冲突');
     if(expectedRevision>=Number.MAX_SAFE_INTEGER)throw Error('M1 修订号耗尽');
     const staged=action.type==='apply'?
      stageM1ReviewedDOMRebind(current.record.project,current.record.identityLedger,
       current.journal,{path:action.page,html:action.html,decisions:action.decisions,
        relationApprovals:action.relations??{}}):
      stageM1ReviewedDOMRebindHistory(current.record.project,current.record.identityLedger,
       current.journal,action.type);
     const change=staged.change,revision=expectedRevision+1;
     const record={format:'webcraft-m1-atomic-snapshot',version:1,
      id,revision,project:staged.project,identityLedger:staged.identityLedger,
      receipt:{mode:'reviewed-dom-rebind',persisted:true,revision,fromRevision:expectedRevision,
       page:change.path,mapped:change.mapping.length,direction:action.type}};
     const next=makeM1CompleteSnapshot(record,{
      journal:staged.journal,presets:current.presets,originalArchive:current.originalArchive
     });
     store.put(next);
     if(abortAfterPutForTest){tx.abort();return;}
     finish(next);
    }catch(error){fail(error);}
   };
   req.onerror=()=>fail(req.error||Error('M1 重绑定读取失败'));
  });
 };
 const close=()=>{if(!closed){closed=true;db.close();}};
 return {dbName,read,listIds,importSnapshot,commitReviewed,commitReviewedRebind,commitEditorAction,commitWorkbenchCopy,commitPathRename,close};
}
export function deleteM1CompleteTestDatabase(dbName){
 if(!/^webcraft-m1-complete-v2-test-[a-zA-Z0-9_-]{1,80}$/.test(dbName))
  throw new Error('Only M1 complete temporary test databases may be deleted');
 return new Promise((resolve,reject)=>{
  const req=indexedDB.deleteDatabase(dbName);
  req.onsuccess=()=>resolve();
  req.onerror=()=>reject(req.error||new Error('M1 complete test database deletion failed'));
  req.onblocked=()=>reject(new Error('M1 complete test database deletion blocked'));
 });
}
