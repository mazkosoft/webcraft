/**
 * M1-01f experimental IndexedDB revision store.
 *
 * ISOLATED from the production "homepage-studio" database: old source
 * projects, freeform projects, active document pointers and undo journals
 * are untouched. Project + identity ledger live in ONE record in ONE
 * IndexedDB readwrite transaction. This prototype must not be enabled
 * as the editor's autosave without ADR-01/ADR-02 and migration signoff.
 */
import {validateSource} from './source-project.js';
import {validateSourceIdentityLedger} from './source-identity-migration.js';
import {executeTrustedReviewedHandoff} from './source-reviewed-transaction.js';

const STORE='documents';
const DATABASE_PREFIX='webcraft-m1-atomic-v1';
const clone=value=>structuredClone(value);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const isRevision=n=>Number.isSafeInteger(n)&&n>=1;
const checkName=name=>{
 if(typeof name!=='string'||!name.startsWith(DATABASE_PREFIX)||name.length>130)
  throw new Error('M1 experimental database name is invalid');
 return name;
};
const validatePair=(project,identityLedger)=>{
 const snapshot=validateSource(clone(project));
 const registry=validateSourceIdentityLedger(snapshot,identityLedger);
 return {project:snapshot,identityLedger:registry};
};
const allowedEditorKinds=new Set(['file','patch','precision','styles']);
export const validateM1RevisionSnapshot=entry=>{
 if(!entry)return null;
 const receipt=entry.receipt;
 const editorReceipt=receipt?.mode==='editor-command'&&
  Object.keys(receipt).sort().join('|')==='direction|fromRevision|kind|mode|path|persisted|revision'&&
  ['apply','undo','redo'].includes(receipt.direction)&&
  allowedEditorKinds.has(receipt.kind)&&typeof receipt.path==='string'&&receipt.path.length>0&&
  entry.project?.files?.some(file=>file.path===receipt.path&&
   (receipt.kind==='file'?/\.css$/i.test(file.path):/\.html?$/i.test(file.path)));
 const rebindReceipt=receipt?.mode==='reviewed-dom-rebind'&&
  Object.keys(receipt).sort().join('|')==='direction|fromRevision|mapped|mode|page|persisted|revision'&&
  ['apply','undo','redo'].includes(receipt.direction)&&
  typeof receipt.page==='string'&&/\.html?$/i.test(receipt.page)&&
  entry.project?.files?.some(f=>f.path===receipt.page)&&
  Number.isSafeInteger(receipt.mapped)&&receipt.mapped>=1&&receipt.mapped<=500;
 const renameReceipt=receipt?.mode==='path-rename'&&
  Object.keys(receipt).sort().join('|')==='direction|from|fromRevision|mode|persisted|references|revision|to'&&
  ['apply','undo','redo'].includes(receipt.direction)&&
  typeof receipt.from==='string'&&typeof receipt.to==='string'&&receipt.from!==receipt.to&&
  Number.isSafeInteger(receipt.references)&&receipt.references>=0&&receipt.references<=500;
 const syncReceipt=receipt?.mode==='workbench-sync'&&
  Object.keys(receipt).sort().join('|')==='applied|fromRevision|mode|persisted|revision|sourceCopyId'&&
  Number.isSafeInteger(receipt.applied)&&receipt.applied>0&&receipt.applied<=60&&
  typeof receipt.sourceCopyId==='string'&&/^[a-zA-Z0-9_-]{8,128}$/.test(receipt.sourceCopyId)&&
  receipt.sourceCopyId!==entry.id;
 if(entry.format!=='webcraft-m1-atomic-snapshot'||entry.version!==1||
  !isRevision(entry.revision)||entry.id!==entry.project?.id||
  entry.identityLedger?.projectId!==entry.id||
  receipt?.persisted!==true||receipt.revision!==entry.revision||
  (entry.revision===1?receipt.mode!=='initialized':
   receipt.fromRevision!==entry.revision-1||
   (receipt.mode!=='reviewed-html-update'&&!editorReceipt&&!syncReceipt&&!renameReceipt&&!rebindReceipt)))
  throw new Error('M1 stored document record is corrupt');
 validatePair(entry.project,entry.identityLedger);
 return clone(entry);
};
const txPromise=(db,mode,body)=>new Promise((resolve,reject)=>{
 let result,reason=null;
 let tx;
 try{tx=db.transaction(STORE,mode);}catch(error){reject(error);return;}
 const fail=error=>{
  reason=reason||error;
  try{tx.abort();}catch{}
 };
 tx.oncomplete=()=>resolve(clone(result));
 tx.onabort=()=>reject(reason||tx.error||new Error('M1 IndexedDB transaction aborted'));
 tx.onerror=()=>{if(!reason)reason=tx.error;};
 try{body(tx.objectStore(STORE),value=>{result=value;},fail,tx);}
 catch(error){fail(error);}
});
function openDatabase(name){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(name,1);
  request.onupgradeneeded=()=>{
   const db=request.result;
   if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:'id'});
  };
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error||new Error('Cannot open M1 database'));
  request.onblocked=()=>reject(new Error('M1 database upgrade blocked'));
 });
}

/**
 * Open an isolated experimental store. Each method waits for the IndexedDB
 * transaction's COMPLETE event: put() request success alone is not durable.
 */
export async function openM1AtomicRevisionStore({dbName=DATABASE_PREFIX}={}){
 const db=await openDatabase(checkName(dbName));
 let closed=false;
 const ensureOpen=()=>{if(closed)throw new Error('M1 store is closed');};
 const read=async projectId=>{
  ensureOpen();
  if(typeof projectId!=='string'||!projectId)throw new Error('Invalid project ID');
  const entry=await txPromise(db,'readonly',(store,resolve,fail)=>{
   const request=store.get(projectId);
   request.onsuccess=()=>resolve(request.result??null);
   request.onerror=()=>fail(request.error||new Error('M1 read failed'));
  });
  return validateM1RevisionSnapshot(entry);
 };
 const initialize=async(project,identityLedger)=>{
  ensureOpen();
  const validated=validatePair(project,identityLedger);
  return txPromise(db,'readwrite',(store,resolve,fail)=>{
   const req=store.get(validated.project.id);
   req.onsuccess=()=>{
    if(req.result){fail(new Error('M1 project already initialized'));return;}
    const snapshot={format:'webcraft-m1-atomic-snapshot',version:1,
     id:validated.project.id,revision:1,
     project:validated.project,identityLedger:validated.identityLedger,
     receipt:{mode:'initialized',persisted:true,revision:1}};
    store.put(snapshot);
    resolve(snapshot);
   };
   req.onerror=()=>fail(req.error||new Error('M1 initialize read failed'));
  });
 };
 /**
  * Explicit M1 archive import into a NEW slot only. Unlike initialize(),
  * preserves a verified historical revision and receipt. Never overwrites
  * an existing document or changes the production active project pointer.
  */
 const importValidatedSnapshot=async input=>{
  ensureOpen();
  const snapshot=validateM1RevisionSnapshot(input);
  return txPromise(db,'readwrite',(store,resolve,fail)=>{
   const req=store.get(snapshot.id);
   req.onsuccess=()=>{
    if(req.result){fail(new Error('M1 import would overwrite an existing project'));return;}
    store.put(snapshot);
    resolve(snapshot);
   };
   req.onerror=()=>fail(req.error||new Error('M1 import conflict check failed'));
  });
 };
 const commitPrepared=async(projectId,expectedRevision,prepared,{abortAfterPutForTest=false}={})=>{
  ensureOpen();
  if(typeof projectId!=='string'||!projectId||!isRevision(expectedRevision)||
   !prepared||typeof prepared.commit!=='function')
   throw new Error('Invalid M1 revision or prepared transaction');
  if(typeof abortAfterPutForTest!=='boolean')throw new Error('Invalid test failure flag');
  return txPromise(db,'readwrite',(store,resolve,fail,tx)=>{
   const req=store.get(projectId);
   req.onsuccess=()=>{
    try{
     const current=validateM1RevisionSnapshot(req.result);
     if(!current)throw new Error('M1 project not initialized');
     if(current.revision!==expectedRevision)throw new Error('M1 revision conflict');
     if(current.revision>=Number.MAX_SAFE_INTEGER)throw new Error('M1 revision exhausted');

     // Prepared.commit runs BEFORE any write and verifies its captured
     // baseline against the latest project and ledger in this transaction.
     const handoff=executeTrustedReviewedHandoff(prepared,current.project,current.identityLedger);
     if(!handoff||handoff.receipt?.mode!=='detached-memory-only'||
      handoff.receipt.persisted!==false||handoff.receipt.projectId!==projectId||
      !Array.isArray(handoff.receipt.changedPages)||!handoff.receipt.changedPages.length)
      throw new Error('Invalid M1 reviewed handoff');
     const next=validatePair(handoff.project,handoff.identityLedger);
     if(!equal(current.identityLedger,next.identityLedger))
      throw new Error('M1 identity ledger must not change in HTML-only transaction');
     if(equal(current.project,next.project))throw new Error('M1 reviewed update cannot be empty');
     const revision=current.revision+1;
     const snapshot={
      format:'webcraft-m1-atomic-snapshot',version:1,id:projectId,revision,
      project:next.project,identityLedger:next.identityLedger,
      receipt:{mode:'reviewed-html-update',persisted:true,revision,
       fromRevision:current.revision,
       changedPages:clone(handoff.receipt.changedPages),
       reviewedSelectors:clone(handoff.receipt.reviewedSelectors||[])}
     };
     store.put(snapshot);
     // Fault injection deliberately aborts AFTER scheduling the write to
     // prove the transaction rolls back the ENTIRE combined record.
     if(abortAfterPutForTest){tx.abort();return;}
     resolve(snapshot);
    }catch(error){fail(error);}
   };
   req.onerror=()=>fail(req.error||new Error('M1 revision read failed'));
  });
 };
 const close=()=>{if(!closed){closed=true;db.close();}};
 return {dbName,read,initialize,importValidatedSnapshot,commitPrepared,close};
}

/** Explicit removal for isolated test databases ONLY. */
export function deleteM1AtomicTestDatabase(dbName){
 if(!checkName(dbName).startsWith(DATABASE_PREFIX+'-test-'))
  throw new Error('Only temporary M1 test databases can be removed');
 return new Promise((resolve,reject)=>{
  const req=indexedDB.deleteDatabase(dbName);
  req.onsuccess=()=>resolve();
  req.onerror=()=>reject(req.error||new Error('Cannot delete M1 test database'));
  req.onblocked=()=>reject(new Error('M1 test database deletion is blocked'));
 });
}
