/**
 * M1 C2 — Conservative, READ-ONLY dual-database reconciliation.
 *
 * The formal source authority and isolated M1 origin are two different IDBs.
 * No browser primitive can atomically snapshot both databases at once.
 * Read each twice and fail closed if either CAS token/revision changed.
 * Never copy bytes, repair history, merge selectors or write a database here.
 */
import {validateSource} from './source-project.js';
import {validateM1CompleteSnapshot} from './m1-complete-revision-store.js';
import {compareWorkbenchProjection} from './source-bindings.js';
import {stageM1WorkbenchSync} from './m1-workbench-sync.js';
import {unpackJournal,packJournal,JOURNAL_LIMIT} from './history-journal.js';

const copy=value=>structuredClone(value);
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const stable=value=>JSON.stringify(value,(k,v)=>object(v)?
 Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v);
const equal=(a,b)=>stable(a)===stable(b);
const result=(status,details,extra={})=>({
 format:'webcraft-m1-dual-store-reconciliation',version:1,status,
 details,canDownloadOrigin:false,canSyncSafely:false,
 ...extra
});
const originIdentity=project=>project?.m1ImportedFrom;

export function sourceProjection(native,authority){
 const candidate=copy(authority);
 candidate.id=native.id;candidate.name=native.name;
 candidate.runScripts=native.runScripts;
 if(Object.hasOwn(native,'m1ImportedFrom'))candidate.m1ImportedFrom=copy(native.m1ImportedFrom);
 else delete candidate.m1ImportedFrom;
 const {expected,candidate:local}=compareWorkbenchProjection(native,candidate,validateSource);
 return equal(local,expected);
}
function state(original,copyHistory,sourceProject){
 const originHistory=original.journal;
 const importedUndo=originHistory.undo,importedRedo=originHistory.redo;
 const prefix=copyHistory.undo.slice(0,importedUndo.length);
 const historyContinuous=copyHistory.undo.length>=importedUndo.length&&
  equal(prefix,importedUndo)&&
  (copyHistory.undo.length===importedUndo.length?
   equal(copyHistory.redo,importedRedo):!copyHistory.redo.length&&!importedRedo.length);
 const extraActions=historyContinuous?copyHistory.undo.length-importedUndo.length:null;
 return {historyContinuous,extraActions,files:sourceProject.files.length,
  sourceRevision:originIdentity(sourceProject).sourceRevision,
  originRevision:original.record.revision,
  originUndo:importedUndo.length,localUndo:copyHistory.undo.length,
  localRedo:copyHistory.redo.length,
  originBackup:!!original.originalArchive};
}
export function analyzeM1DualStore(authorityInput,originInput){
 if(!object(authorityInput)||!object(authorityInput.project)||
  !object(authorityInput.journal))
  return result('source-invalid','正式工作台的 M1 权威记录无法读取，禁止自动修复');
 let origin,project,history,details;
 try{
  project=validateSource(copy(authorityInput.project));
  const input=copy(authorityInput.journal);
  if(!Array.isArray(input.undo)||!Array.isArray(input.redo)||
   input.undo.length>JOURNAL_LIMIT||input.redo.length>JOURNAL_LIMIT)
   throw Error('历史日志超过当前容量或结构无效');
  const packed=packJournal(input.undo,input.redo);
  if(!equal(packed.undo,input.undo)||!equal(packed.redo,input.redo))
   throw Error('历史日志不可完整保存，拒绝静默截断');
  history=unpackJournal(packed);
 }catch(error){return result('source-invalid','工作台项目或历史损坏：'+error.message);}
 const source=originIdentity(project);
 if(source?.format!=='webcraft-m1-native-revision'||typeof source.sourceProjectId!=='string'||
  !Number.isSafeInteger(source.sourceRevision)||source.sourceRevision<1||
  !Number.isSafeInteger(authorityInput.revision)||authorityInput.revision<1||
  authorityInput.id!==project.id)
  return result('source-invalid','工作台来源身份或本地修订信息无效');
 if(originInput===null)
  return result('origin-missing','本浏览器的隔离 M1 库没有找到该来源存档；原副本不受影响',{
   sourceId:source.sourceProjectId,sourceRevision:source.sourceRevision,
   localRevision:authorityInput.revision
  });
 try{
  origin=validateM1CompleteSnapshot(originInput);
  if(origin.id!==source.sourceProjectId)
   return result('identity-mismatch','来源 M1 工程 ID 与副本记录不一致');
  details=state(origin,history,project);
 }catch(error){return result('origin-invalid','来源 M1 完整存档不符合校验：'+error.message);}
 const common={sourceId:source.sourceProjectId,copyId:project.id,
  localRevision:authorityInput.revision,...details,
  canDownloadOrigin:true};
 if(details.sourceRevision>details.originRevision)
  return result('origin-older','工作台标记的来源修订高于当前本机 M1 存档；不可信，需人工核对',common);
 // The origin may have advanced since this copy was made; its latest
 // journal is no longer a valid baseline for the older source copy.
 // Never claim the older copy is clean or compatible without that baseline.
 if(details.sourceRevision<details.originRevision)
  return result('origin-advanced-review',
   '来源已有新修订，旧副本是否同时编辑无法从最新版历史证明；禁止自动合并，建议保留双方备份',
   {...common,localChanged:null});
 if(!details.historyContinuous)
  return result('history-diverged','工作台历史不是当前来源 M1 历史的连续前缀；不自动同步',{...common,historyContinuous:false});
 const localChange=details.extraActions>0;
 if(!localChange){
  try{
   if(!sourceProjection(origin.record.project,project))
    return result('untracked-change','工作台工程字节/绑定数据与来源投影不同，但没有对应历史命令；需要人工检查',
     {...common,localChanged:true});
  }catch(error){
   return result('untracked-change','无法证明工作台源码与来源投影一致：'+error.message,
    {...common,localChanged:true});
  }
  return result('aligned','来源修订、已保存命令历史和工作台投影一致；无需覆盖任何数据',
   {...common,localChanged:false});
 }
 try{
  const staged=stageM1WorkbenchSync(origin,project,history);
  if(staged.applied!==details.extraActions)
   return result('local-review-needed','工作台新增命令数量无法完整证明', {...common,localChanged:true});
  return result('local-safe-pending','工作台有可回放的安全编辑；仅可经现有明确审核与 CAS 写回来源',
   {...common,localChanged:true,canSyncSafely:true});
 }catch(error){
  return result('local-review-needed','工作台有本地编辑，但不能自动证明同一身份安全：'+error.message,
   {...common,localChanged:true});
 }
}
/** Source and origin are re-read: fail closed on any changes between reads. */
export async function reconcileM1DualStore({readSource,readOrigin}={}){
 if(typeof readSource!=='function'||typeof readOrigin!=='function')
  throw Error('双库存档检查缺少受信任的读取函数');
 const first=await readSource();
 if(!first)return result('source-missing','当前正式工作台未找到受保护的 M1 权威记录');
 const source=originIdentity(first.project);
 if(source?.format!=='webcraft-m1-native-revision')
  return result('source-invalid','当前工程不是具有已确认来源的 M1 正式工作台副本');
 const id=source.sourceProjectId;
 if(typeof id!=='string'||!id)return result('source-invalid','M1 来源工程 ID 无效');
 const original=await readOrigin(id);
 const again=await readSource();
 if(!again||again.token!==first.token||again.revision!==first.revision||
  again.savedAt!==first.savedAt||again.id!==first.id)
  return result('unstable','对账期间正式工作台存档发生改变，请重新检查');
 const latest=await readOrigin(id);
 // Large original ZIPs can be hundreds of MB. Compare CAS revision and
 // savedAt, not a serialized copy of those archived bytes.
 if((original===null)!==(latest===null)||
  (original!==null&&(latest?.record?.revision!==original.record.revision||
   latest?.savedAt!==original.savedAt||latest?.id!==original.id)))
  return result('unstable','对账期间隔离 M1 来源修订发生改变，请重新检查');
 return analyzeM1DualStore(first,original);
}
