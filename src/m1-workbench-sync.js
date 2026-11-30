/**
 * Explicit, reviewable M1 sync bridge: re-apply the REAL source workbench
 * commands from a fresh native copy to its originating M1 experiment.
 *
 * No automatic identity transfer is inferred from selectors or DOM positions:
 * every command must be in the pre-existing safe source history subset.
 * Any unknown, structural, HTML/SVG/JS or binding changes refuse the sync.
 */
import {validateSource} from './source-project.js';
import {validateSourceIdentityLedger} from './source-identity-migration.js';
import {stageM1EditorHistoryAction} from './m1-source-command-bridge.js';
import {compareWorkbenchProjection} from './source-bindings.js';
import {validateM1WorkbenchExportJournal} from './m1-native-workbench-export.js';

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),clone=x=>structuredClone(x);
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const allowedKinds=new Set(['file','patch','precision','styles']);

export function stageM1WorkbenchSync(current,copyProjectInput,copyJournalInput){
 if(!record(current)||!record(current.record)||!record(current.journal))
  throw new Error('M1 同步需要完整、已校验的来源修订');
 const original=validateSource(clone(current.record.project));
 const ledger=validateSourceIdentityLedger(original,current.record.identityLedger);
 const candidate=validateSource(clone(copyProjectInput));
 const history=validateM1WorkbenchExportJournal(copyJournalInput);
 const origin=candidate.m1ImportedFrom;
 if(!record(origin)||origin.format!=='webcraft-m1-native-revision'||
  origin.sourceProjectId!==original.id||
  origin.sourceRevision!==current.record.revision||
  candidate.id===original.id)
  throw new Error('M1 副本来源身份或修订号不匹配；无法安全同步');
 if(candidate.runScripts!==false)throw new Error('M1 试验同步必须保持原站脚本关闭');
 const baseline=current.journal;
 if(baseline.redo.length||history.redo.length)
  throw new Error('M1 同步暂不允许未清空的重做历史，请先导出 ZIP 备份');
 if(history.undo.length<=baseline.undo.length||!same(history.undo.slice(0,baseline.undo.length),baseline.undo))
  throw new Error('M1 历史缺少连续新增的工作台操作；拒绝覆盖已有存档');
 const pending=history.undo.slice(baseline.undo.length);
 if(pending.length>60)throw new Error('M1 新增编辑历史过长');
 const changes=pending.map(change=>{
  if(!record(change)||!allowedKinds.has(change.kind))throw new Error('M1 编辑包含不受支持的命令');
  if(change.kind==='file'&&!/\.css$/i.test(change.path))
   throw new Error('M1 HTML、脚本、矢量源文件不能未经重新绑定审核直接同步');
  return clone(change);
 });
 let state={project:original,identityLedger:ledger,journal:clone(baseline)};
 for(const change of changes){
  const next=stageM1EditorHistoryAction(state.project,state.identityLedger,state.journal,
   {type:'apply',change});
  state={project:next.project,identityLedger:next.identityLedger,journal:next.journal};
 }
 if(!same(state.journal,history))
  throw new Error('M1 回放生成的操作历史与工作台保存历史不一致');

 // The source editor copy owns a *different* project id/name and provenance
 // metadata by design. Remove only those known intentional copy differences.
 // Everything else must match the conservatively replayed M1 source model,
 // otherwise data/asset/anonymous node mutations would be silently discarded.
 const comparison=clone(candidate);
 comparison.id=original.id;
 comparison.name=original.name;
 comparison.runScripts=original.runScripts;
 if(Object.hasOwn(original,'m1ImportedFrom'))
  comparison.m1ImportedFrom=clone(original.m1ImportedFrom);
 else delete comparison.m1ImportedFrom;
 // The live HTML workbench automatically assigns deterministic data-studio
 // anchors and caches the source DOM on first open. Re-run precisely that
 // canonicalization on a DETACHED copy of the replayed source to verify it;
 // the original ledger and patch selectors are NOT changed or transferred.
 const {expected:expectedWorkbench,candidate:local}=compareWorkbenchProjection(state.project,comparison,validateSource);
 if(!same(local,expectedWorkbench)){
  const differing=[...new Set([...Object.keys(local),...Object.keys(expectedWorkbench)])]
   .filter(key=>!same(local[key],expectedWorkbench[key]));
  throw new Error('M1 副本含无法证明安全的资源、页面、HTML/SVG 或对象身份变更（字段：'+differing.join(',')+'）；请先另存原生 ZIP');
 }
 if(same(state.project,original))
  throw new Error('M1 历史有新命令但最终项目内容没有变化，不能创建无效修订');
 return {
  sourceId:original.id,sourceRevision:current.record.revision,copyId:candidate.id,
  project:state.project,identityLedger:state.identityLedger,journal:state.journal,
  applied:changes.length,kinds:changes.map(x=>x.kind),originalChanged:false,
  requiresExplicitConfirmation:true
 };
}
