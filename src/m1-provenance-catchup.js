/**
 * M1 C4: repair ONLY the sourceRevision provenance after a known completed
 * source→native CAS write-back whose local marker update was interrupted.
 *
 * Never alters native files, selectors, history, IDs or the origin itself.
 * Evidence requires exact source-copy receipt, adjacent revision, identical
 * saved history and identical live-source projection of the native project.
 * The caller must separately confirm and use source-authority CAS to persist.
 */
import {validateSource} from './source-project.js';
import {validateM1CompleteSnapshot} from './m1-complete-revision-store.js';
import {validateM1WorkbenchExportJournal} from './m1-native-workbench-export.js';
import {sourceProjection} from './m1-dual-store-reconcile.js';

const clone=x=>structuredClone(x);
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const canonical=value=>JSON.stringify(value,(key,item)=>object(item)?
 Object.fromEntries(Object.entries(item).sort(([a],[b])=>a.localeCompare(b))):item);
const same=(a,b)=>canonical(a)===canonical(b);

export function stageM1ProvenanceCatchUp(sourceInput,originInput){
 if(!object(sourceInput)||!object(sourceInput.project)||!object(sourceInput.journal)||
  typeof sourceInput.token!=='string'||!sourceInput.token||
  !Number.isSafeInteger(sourceInput.revision)||sourceInput.revision<1)
  throw Error('补登记需要已验证的正式工作台权威记录和本地 CAS 标记');
 const source=validateSource(clone(sourceInput.project));
 const provenance=source.m1ImportedFrom;
 if(provenance?.format!=='webcraft-m1-native-revision'||
  !Number.isSafeInteger(provenance.sourceRevision)||provenance.sourceRevision<1||
  typeof provenance.sourceProjectId!=='string'||source.id!==sourceInput.id)
  throw Error('当前正式工程不具有可验证的 M1 来源身份');
 const origin=validateM1CompleteSnapshot(originInput);
 const receipt=origin.record.receipt;
 if(origin.id!==provenance.sourceProjectId||
  origin.record.revision!==provenance.sourceRevision+1||
  receipt?.mode!=='workbench-sync'||receipt.persisted!==true||
  receipt.sourceCopyId!==source.id||
  receipt.fromRevision!==provenance.sourceRevision||
  receipt.revision!==origin.record.revision||receipt.applied<1)
  throw Error('来源最新修订并非该工作台副本的紧邻安全写回，拒绝推测中断状态');
 const localHistory=validateM1WorkbenchExportJournal(sourceInput.journal);
 if(!same(localHistory,origin.journal))
  throw Error('工作台与来源 M1 历史不完全一致，不能只补修订标记');
 if(!sourceProjection(origin.record.project,source))
  throw Error('工作台源文件/对象补丁与已写回的 M1 项目不一致，不能补来源标记');
 const project=clone(source);
 project.m1ImportedFrom.sourceRevision=origin.record.revision;
 validateSource(project);
 const journal=clone(sourceInput.journal);
 return {
  sourceId:origin.id,copyId:source.id,
  fromRevision:provenance.sourceRevision,toRevision:origin.record.revision,
  localRevision:sourceInput.revision,expectedToken:sourceInput.token,
  project,journal,history:origin.journal.undo.length,
  requiresExplicitConfirmation:true,
  nativeWasModified:false,sourceFilesWereModified:false
 };
}
