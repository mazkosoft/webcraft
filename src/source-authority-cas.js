/**
 * M1 production-source authority bridge (opt-in on confirmed new M1/JSON backup forks).
 *
 * One record in the EXISTING source IndexedDB object store is canonical.
 * Legacy project/history rows and the current pointer are updated in exactly
 * the same transaction. No cross-database transaction is claimed.
 *
 * Old projects without an authority row are unchanged. A stale editor tab or
 * a legacy writer that mutates the mirror rows is detected before any write.
 */
import {validateSource} from './source-project.js';
import {packJournal,unpackJournal,JOURNAL_LIMIT,JOURNAL_BUDGET} from './history-journal.js';

export const SOURCE_AUTHORITY_FORMAT='webcraft-source-m1-authority';
export const sourceAuthorityKey=id=>'m1-source-authority:'+id;
export const sourceAuthorityGuardKey=id=>'m1-source-authority-guard:'+id;
const clone=x=>structuredClone(x),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
function journalSnapshot(input){
 if(!object(input)||!Array.isArray(input.undo)||!Array.isArray(input.redo)||
  input.undo.length>JOURNAL_LIMIT||input.redo.length>JOURNAL_LIMIT)
  throw Error('M1 撤销日志数量或结构无效');
 const source={undo:input.undo,redo:input.redo};
 const packed=packJournal(source.undo,source.redo);
 if(!same(packed.undo,source.undo)||!same(packed.redo,source.redo)||
  JSON.stringify(packed).length>JOURNAL_BUDGET||
  !same(unpackJournal(packed),source))
  throw Error('M1 撤销历史无法安全完整保存（禁止隐式截断）');
 return packed;
}
function stage(project,journal,revision=1){
 const validated=validateSource(clone(project));
 const origin=validated.m1ImportedFrom,backup=validated.restoredFromBackup;
 const nativeOrigin=origin?.format==='webcraft-m1-native-revision'&&
  typeof origin.sourceProjectId==='string'&&origin.sourceProjectId.length>0&&
  Number.isSafeInteger(origin.sourceRevision);
 const jsonBackup=backup&&['homepage-studio-backup','raw-source-project'].includes(backup.format)&&
  typeof backup.sourceProjectId==='string'&&backup.sourceProjectId.length>0;
 if(!nativeOrigin&&!jsonBackup)
  throw Error('仅支持有明确来源的 M1 正式工程副本或安全恢复的 JSON 备份副本');
 if(!Number.isSafeInteger(revision)||revision<1||revision>=Number.MAX_SAFE_INTEGER)
  throw Error('M1 工作台修订号无效');
 return {format:SOURCE_AUTHORITY_FORMAT,version:1,id:validated.id,revision,
  token:crypto.randomUUID(),project:validated,journal:journalSnapshot(journal),
  savedAt:new Date().toISOString()};
}
function valid(row){
 return object(row)&&row.format===SOURCE_AUTHORITY_FORMAT&&row.version===1&&
  row.id===row.project?.id&&Number.isSafeInteger(row.revision)&&row.revision>0&&
  typeof row.token==='string'&&/^[0-9a-f-]{36}$/i.test(row.token)&&
  typeof row.savedAt==='string'&&row.journal?.format==='homepage-studio-history'&&
  !!validateSource(clone(row.project))&&!!journalSnapshot(row.journal);
}
function transaction(db,mode,handler){
 return new Promise((resolve,reject)=>{
  let tx,output,problem;
  try{tx=db.transaction('draft',mode);}catch(error){reject(error);return;}
  const fail=e=>{problem??=e;try{tx.abort();}catch{}};
  tx.oncomplete=()=>resolve(clone(output));
  tx.onerror=()=>{problem??=tx.error;};
  tx.onabort=()=>reject(problem||tx.error||Error('M1 工作台事务已回滚'));
  try{handler(tx.objectStore('draft'),value=>{output=value;},fail,tx);}catch(error){fail(error);}
 });
}
function getAll(store,keys,callback,fail){
 const result={};let pending=keys.length,done=false;
 for(const key of keys){
  const req=store.get(key);
  req.onsuccess=()=>{
   if(done)return;result[key]=req.result;
   if(!--pending){done=true;try{callback(result);}catch(e){fail(e);}}
  };
  req.onerror=()=>fail(req.error||Error('M1 工程数据库读取失败'));
 }
}
function writeMirrors(store,record,projects){
 store.put(record.project,'project:'+record.id);
 store.put(record.journal,'history:'+record.id);
 store.put(record,sourceAuthorityKey(record.id));
 // Persistent claim survives accidental deletion of the canonical row.
 store.put({format:'webcraft-source-m1-authority-required',id:record.id},sourceAuthorityGuardKey(record.id));
 store.put({...projects,[record.id]:{name:record.project.name,updatedAt:Date.now()}},'projects');
 store.put(record.id,'current');
}
/** Atomic admission of a newly confirmed M1 native or JSON-backup source copy. */
export async function createM1SourceAuthorityCopy(db,project,journal,{abortAfterPutForTest=false}={}){
 const staged=stage(project,journal,1),id=staged.id;
 return transaction(db,'readwrite',(store,finish,fail,tx)=>{
  const keys=['project:'+id,sourceAuthorityKey(id),sourceAuthorityGuardKey(id),'projects'];
  getAll(store,keys,rows=>{
   if(rows['project:'+id]!==undefined||rows[sourceAuthorityKey(id)]!==undefined||
    rows[sourceAuthorityGuardKey(id)]!==undefined||
    Object.hasOwn(rows.projects||{},id))
    throw Error('M1 工程 ID 已存在：禁止覆盖用户已有文件');
   writeMirrors(store,staged,rows.projects||{});
   if(abortAfterPutForTest){tx.abort();return;}
   finish(staged);
  },fail);
 });
}
/** Legacy workbench writes must check BOTH authority keys in the same
 * readwrite transaction as their mirrors. A separate preflight read races
 * with another tab's CAS creation or a lost authority row.
 * No migration, repair or deletion is attempted here.
 */
export async function saveLegacySourceWithoutM1Authority(db,project,journal){
 if(!object(project)||typeof project.id!=='string'||!project.id)
  throw Error('旧工作台保存缺少有效工程 ID');
 const id=project.id;
 return transaction(db,'readwrite',(store,finish,fail)=>{
  getAll(store,[sourceAuthorityKey(id),sourceAuthorityGuardKey(id),'projects'],rows=>{
   if(rows[sourceAuthorityKey(id)]!==undefined||
    rows[sourceAuthorityGuardKey(id)]!==undefined)
    throw Error('M1 权威工程已存在或其保护标记仍在；禁止旧版保存路径覆盖');
   store.put(id,'current');
   store.put(project,'project:'+id);
   if(journal)store.put(journal,'history:'+id);
   store.put({...rows.projects,[id]:{name:project.name,updatedAt:Date.now()}},'projects');
   finish(true);
  },fail);
 });
}
/** Read canonical record and mirrored source/history in a single snapshot. */
export async function readM1SourceAuthorityCopy(db,id){
 if(typeof id!=='string'||!id)throw Error('需要工程 ID');
 return transaction(db,'readonly',(store,finish,fail)=>{
  const keys=[sourceAuthorityKey(id),sourceAuthorityGuardKey(id),'project:'+id,'history:'+id];
  getAll(store,keys,rows=>{
   const row=rows[sourceAuthorityKey(id)];
   if(row===undefined){
    if(rows[sourceAuthorityGuardKey(id)]!==undefined)
     throw Error('M1 工作台权威记录丢失，保留身份保护标记并拒绝旧版保存路径');
    finish(null);return;
   }
   if(!valid(row))throw Error('M1 正式工作台权威记录损坏');
   if(!same(row.project,rows['project:'+id])||
    !same(row.journal,rows['history:'+id]))
    throw Error('M1 工程/历史与权威快照已分叉，拒绝无提示覆盖');
   finish(row);
  },fail);
 });
}
/** One readonly transaction for production export/sync previews.
 * Legacy source projects have no canonical row and retain their old export path.
 * Authoritative M1 copies must prove that both compatibility mirrors are exact.
 * Returning the canonical payload (rather than a mirror) prevents a second
 * writable "source of truth" from leaking into a native ZIP.
 */
export async function readM1SourceExportSnapshot(db,id){
 if(typeof id!=='string'||!id)throw Error('导出必须指定当前工程 ID');
 return transaction(db,'readonly',(store,finish,fail)=>{
  const keys=['current','project:'+id,'history:'+id,sourceAuthorityKey(id),sourceAuthorityGuardKey(id)];
  getAll(store,keys,rows=>{
   const project=rows['project:'+id];
   if(rows.current!==id||!project||project.id!==id)
    throw Error('当前工程在导出/同步审核期间切换，拒绝读取过期工程');
   const authority=rows[sourceAuthorityKey(id)];
   if(authority===undefined&&rows[sourceAuthorityGuardKey(id)]!==undefined)
    throw Error('M1 工作台权威记录丢失，拒绝从兼容镜像导出或同步');
   const journal=rows['history:'+id];
   if(authority!==undefined){
    if(!valid(authority)||authority.id!==id)
     throw Error('M1 工作台权威快照无效，不能从兼容镜像导出');
    if(!same(project,authority.project)||!same(journal,authority.journal))
     throw Error('M1 工作台工程/历史与权威快照不一致，拒绝使用过期镜像导出或同步');
    finish({project:authority.project,journal:authority.journal,
     authority:{revision:authority.revision,token:authority.token,savedAt:authority.savedAt}});
    return;
   }
   finish({project,journal:journal??{undo:[],redo:[]},authority:null});
  },fail);
 });
}

/**
 * C3 rescue route: inspect the canonical authority even when an older editor
 * overwrote one of its compatibility mirror rows. Read-only and fail closed:
 * this does NOT reset, repair or overwrite either mirror.
 */
export async function readM1SourceAuthorityForRecovery(db,id){
 if(typeof id!=='string'||!id)throw Error('M1 恢复必须指定正式工程 ID');
 return transaction(db,'readonly',(store,finish,fail)=>{
  getAll(store,[sourceAuthorityKey(id),sourceAuthorityGuardKey(id),'project:'+id,'history:'+id],rows=>{
   const authority=rows[sourceAuthorityKey(id)];
   if(authority===undefined){
    if(rows[sourceAuthorityGuardKey(id)]!==undefined)
     throw Error('M1 权威记录丢失且仍有保护标记，不能自动降级恢复');
    finish(null);return;
   }
   if(!valid(authority)||authority.id!==id)
    throw Error('M1 权威快照本身无效，不能将其作为可信恢复来源');
   const mirrorProject=rows['project:'+id],mirrorJournal=rows['history:'+id];
   finish({
    record:authority,
    mirrorStatus:mirrorProject===undefined||mirrorJournal===undefined?'missing':
     same(mirrorProject,authority.project)&&same(mirrorJournal,authority.journal)?'consistent':'diverged',
    // The status concerns only the legacy mirrors. Canonical authority is
    // never modified; a divergent legacy row may contain newer unsaved work.
    canExport:true
   });
  },fail);
 });
}
/** All CAS, integrity checks and writes occur in ONE IDB readwrite transaction. */
export async function saveM1SourceAuthorityCopy(db,project,journal,expectedToken,
 {abortAfterPutForTest=false}={}){
 const next=stage(project,journal);
 if(typeof expectedToken!=='string'||!expectedToken)
  throw Error('没有读取过 M1 工作台权威修订，拒绝无条件覆盖');
 const id=next.id;
 return transaction(db,'readwrite',(store,finish,fail,tx)=>{
  const keys=[sourceAuthorityKey(id),'project:'+id,'history:'+id,'projects'];
  getAll(store,keys,rows=>{
   const current=rows[sourceAuthorityKey(id)];
   if(!valid(current))throw Error('M1 工作台权威记录已丢失或损坏');
   if(current.token!==expectedToken)throw Error('另一个窗口已保存更新的工程修订；本窗口停止覆盖，请导出备份后重新打开');
   if(!same(current.project,rows['project:'+id])||
    !same(current.journal,rows['history:'+id]))
    throw Error('其他编辑器修改了工程或撤销历史；为避免数据丢失已拒绝覆盖');
   if(current.revision>=Number.MAX_SAFE_INTEGER-1)
    throw Error('M1 工作台修订号已达到上限');
   next.revision=current.revision+1;
   writeMirrors(store,next,rows.projects||{});
   if(abortAfterPutForTest){tx.abort();return;}
   finish(next);
  },fail);
 });
}

/**
 * Validate an already-saved checkpoint. Never silently drop malformed undo
 * records or convert a damaged project into a partially restorable document.
 */
function checkedCheckpoint(entry,id){
 if(!object(entry)||typeof entry.id!=='string'||!entry.id||
  typeof entry.label!=='string'||!Number.isFinite(entry.createdAt)||
  entry.project?.id!==id)throw Error('检查点记录无效，拒绝恢复');
 const project=validateSource(clone(entry.project));
 const history=journalSnapshot(entry.history);
 return {id:entry.id,label:entry.label,createdAt:entry.createdAt,project,history};
}
function checkpointRows(rows,id,strict=true){
 const raw=rows['checkpoints:'+id];
 if(raw===undefined)return [];
 if(!Array.isArray(raw)||raw.length>6)throw Error('检查点列表格式已损坏');
 return strict?raw.map(item=>checkedCheckpoint(item,id)):raw;
}
/** Compare live tab and all authoritative mirrors before checkpoint writes. */
function inspectCheckpointCurrent(rows,project,journal,expectedToken){
 const id=project.id,authority=rows[sourceAuthorityKey(id)];
 if(rows.current!==id||!same(rows['project:'+id],project)||
  !same(rows['history:'+id],journal))
  throw Error('当前工程已经变化，请重新打开后再操作检查点');
 if(authority!==undefined){
  if(!valid(authority)||authority.id!==id||
   !same(authority.project,project)||!same(authority.journal,journal))
   throw Error('M1 工程权威记录不一致，检查点操作已停止');
  if(typeof expectedToken!=='string'||authority.token!==expectedToken)
   throw Error('另一窗口已保存新的工程修订，拒绝覆盖');
 }else if(rows[sourceAuthorityGuardKey(id)]!==undefined||expectedToken)
  throw Error('M1 工程权威记录缺失，检查点操作已停止');
 return authority;
}
function snapshotForCheckpoint(project,journal){
 const validated=validateSource(clone(project)),history=journalSnapshot(journal);
 return {project:validated,journal:history};
}
/** Explicit checkpoint creation; the current project, history and authority
 * must match the requesting tab inside this very same IDB transaction. */
export async function createSourceCheckpoint(db,project,journal,expectedToken,label){
 const snapshot=snapshotForCheckpoint(project,journal),id=snapshot.project.id;
 const name=String(label||'手动检查点').trim().slice(0,80)||'手动检查点';
 return transaction(db,'readwrite',(store,finish,fail)=>{
  const keys=['current','project:'+id,'history:'+id,sourceAuthorityKey(id),
   sourceAuthorityGuardKey(id),'checkpoints:'+id];
  getAll(store,keys,rows=>{
   inspectCheckpointCurrent(rows,snapshot.project,snapshot.journal,expectedToken);
   const existing=checkpointRows(rows,id);
   const checkpoint={id:crypto.randomUUID(),label:name,createdAt:Date.now(),
    project:snapshot.project,history:snapshot.journal};
   const updated=[checkpoint,...existing].slice(0,6);
   store.put(updated,'checkpoints:'+id);
   finish({checkpoint:{id:checkpoint.id,label:name,createdAt:checkpoint.createdAt},count:updated.length});
  },fail);
 });
}
/** Restore the selected checkpoint and create a before-restore checkpoint
 * in one transaction with project/history/current pointer and M1 CAS revision.
 * On any error or quota failure NONE of these writes may survive. */
export async function restoreSourceCheckpoint(db,project,journal,expectedToken,checkpointId,
 {abortAfterPutForTest=false}={}){
 const current=snapshotForCheckpoint(project,journal),id=current.project.id;
 if(typeof checkpointId!=='string'||!checkpointId)throw Error('请选择有效检查点');
 return transaction(db,'readwrite',(store,finish,fail,tx)=>{
  const keys=['current','project:'+id,'history:'+id,'projects',sourceAuthorityKey(id),
   sourceAuthorityGuardKey(id),'checkpoints:'+id];
  getAll(store,keys,rows=>{
   const authority=inspectCheckpointCurrent(rows,current.project,current.journal,expectedToken);
   const entries=checkpointRows(rows,id);
   const target=entries.find(item=>item.id===checkpointId);
   if(!target)throw Error('目标检查点已不存在，请重新打开列表');
   const checkpoint={id:crypto.randomUUID(),label:'恢复前备份 · '+new Date().toLocaleString('zh-CN'),
    createdAt:Date.now(),project:current.project,history:current.journal};
   // Validate the entire target before recording even the before-restore checkpoint.
   const restored=snapshotForCheckpoint(target.project,target.history);
   if(restored.project.id!==id)throw Error('检查点所属工程不匹配');
   const updated=[checkpoint,...entries].slice(0,6);
   store.put(updated,'checkpoints:'+id);
   let nextToken=null,revision=null;
   if(authority){
    if(authority.revision>=Number.MAX_SAFE_INTEGER-1)throw Error('M1 修订号已达上限');
    const next=stage(restored.project,restored.journal,authority.revision+1);
    writeMirrors(store,next,rows.projects||{});
    nextToken=next.token;revision=next.revision;
   }else{
    store.put(restored.project,'project:'+id);
    store.put(restored.journal,'history:'+id);
    store.put({...rows.projects,[id]:{name:restored.project.name,updatedAt:Date.now()}},'projects');
    store.put(id,'current');
   }
   if(abortAfterPutForTest){tx.abort();return;}
   finish({project:restored.project,journal:restored.journal,
    authority:nextToken?{id,token:nextToken,revision}:null,
    beforeRestoreId:checkpoint.id,restoredCheckpointId:target.id});
  },fail);
 });
}

/** Read portable checkpoint snapshots from the same verified production IDB
 * transaction. Refuse corrupted/stale project, history, authority or rows. */
export async function readSourceCheckpointsForExport(db,project,journal,expectedToken){
 const snapshot=snapshotForCheckpoint(project,journal),id=snapshot.project.id;
 return transaction(db,'readonly',(store,finish,fail)=>{
  getAll(store,['current','project:'+id,'history:'+id,sourceAuthorityKey(id),
   sourceAuthorityGuardKey(id),'checkpoints:'+id],rows=>{
   inspectCheckpointCurrent(rows,snapshot.project,snapshot.journal,expectedToken);
   finish(checkpointRows(rows,id));
  },fail);
 });
}
