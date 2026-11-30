/**
 * M1-01l — explicit, detached source-workbench → versioned M1 export.
 * The current editor and its legacy IDB records remain the authority.
 * A newly minted M1 project ID and identity ledger intentionally do NOT
 * promise identity continuity with the source or earlier M1 copies.
 */
import {validateSource} from './source-project.js';
import {createSourceIdentityLedger,validateSourceIdentityLedger} from './source-identity-migration.js';
import {buildM1NativeRevisionArchive,openM1NativeRevisionArchive} from './m1-native-revision-archive.js';
import {packJournal,unpackJournal,JOURNAL_LIMIT} from './history-journal.js';
import {normalizeGradientPresets} from './gradient-presets.js';

const clone=value=>structuredClone(value);
const canonical=value=>JSON.stringify(value,(key,item)=>item&&typeof item==='object'&&!Array.isArray(item)?
 Object.fromEntries(Object.entries(item).sort(([a],[b])=>a.localeCompare(b))):item);
const same=(a,b)=>canonical(a)===canonical(b);
const jsonSafe=(value,allowedLegacyRoots,seen=new Set(),depth=0)=>{
 if(depth>60)return false;
 if(value===null||typeof value==='string'||typeof value==='boolean')return true;
 if(typeof value==='number')return Number.isFinite(value);
 if(!value||typeof value!=='object'||seen.has(value))return false;
 if(!Array.isArray(value)&&Object.getPrototypeOf(value)!==Object.prototype&&Object.getPrototypeOf(value)!==null)return false;
 if(Array.isArray(value)&&Object.keys(value).length!==value.length)return false;
 seen.add(value);
 const safe=Object.keys(value).every(key=>{
  const descriptor=Object.getOwnPropertyDescriptor(value,key);
  return !!descriptor&&'value'in descriptor&&
   (key==='parent'&&descriptor.value===undefined&&allowedLegacyRoots.has(value)||jsonSafe(descriptor.value,allowedLegacyRoots,seen,depth+1));
 });
 seen.delete(value);return safe;
};
const projectIdOK=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{8,128}$/.test(id);
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
// Older canvas creation wrote parent:undefined on root snapshots. That's
// the same as no parent, but IndexedDB kept the property and JSON cannot.
// Repair only this exact editor-owned shape; leave other malformed history
// entries subject to the original validation, budgets and roundtrip check.
const own=(value,key)=>object(value)?Object.getOwnPropertyDescriptor(value,key)?.value:undefined;
const addedRoot=/^\[data-studio-added="([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})"\]$/i;
function legacyRootParents(map,accept){
 if(!object(map))return;
 for(const key of Object.keys(map)){
  const id=addedRoot.exec(key)?.[1];
  if(!id)continue;
  const element=own(own(map,key),'element'),parent=object(element)&&Object.getOwnPropertyDescriptor(element,'parent');
  if(parent&&'value'in parent&&parent.value===undefined&&own(element,'id')===id&&own(element,'kind')==='snapshot')
   accept(element);
 }
}
function legacyJournalRootParents(journal,accept){
 for(const list of [journal.undo,journal.redo])for(const item of list){
  const kind=own(item,'kind');
  for(const field of ['before','after']){
   const value=own(item,field);
   if(kind==='patch')legacyRootParents(value,accept);
   if(kind==='m5'){
    const pages=own(value,'patches');
    if(object(pages))for(const page of Object.keys(pages))legacyRootParents(own(pages,page),accept);
   }
  }
 }
}


/**
 * Check that the full *saved* editor journal survives archive packing.
 * packJournal/unpackJournal silently trim invalid entries in the legacy
 * workbench; explicit M1 export must refuse rather than hide those losses.
 */
export function validateM1WorkbenchExportJournal(input){
 if(!object(input)||!Array.isArray(input.undo)||!Array.isArray(input.redo)||
  input.undo.length>JOURNAL_LIMIT||input.redo.length>JOURNAL_LIMIT||
  (input.format!==undefined&&input.format!=='homepage-studio-history')||
  (input.version!==undefined&&input.version!==1))
  throw new Error('M1 导出历史格式不正确或超出 60 条上限');
 const legacy=new WeakSet();
 legacyJournalRootParents(input,element=>legacy.add(element));
 if(!jsonSafe(input.undo,legacy)||!jsonSafe(input.redo,legacy))
  throw new Error('M1 导出历史格式不正确或超出 60 条上限');
 const normalized=clone({undo:input.undo,redo:input.redo});
 legacyJournalRootParents(normalized,element=>{delete element.parent;});
 let packed;
 try{packed=packJournal(normalized.undo,normalized.redo);}
 catch{throw new Error('M1 导出历史无法序列化');}
 const unpacked=unpackJournal(packed);
 if(!same(packed.undo,normalized.undo)||!same(packed.redo,normalized.redo)||
  !same(unpacked.undo,normalized.undo)||!same(unpacked.redo,normalized.redo))
  throw new Error('M1 导出历史存在无效操作或超过预算；请先保留 JSON 备份');
 return {undo:clone(unpacked.undo),redo:clone(unpacked.redo)};
}
export function stageM1NativeWorkbenchExport(projectInput,journalInput,presetsInput,
 {idFactory=()=>crypto.randomUUID()}={}){
 if(typeof idFactory!=='function')throw new Error('M1 新工程 ID 生成器无效');
 const source=validateSource(clone(projectInput));
 const journal=validateM1WorkbenchExportJournal(journalInput);
 if(!Array.isArray(presetsInput)||presetsInput.length>64)
  throw new Error('M1 导出渐变预设格式或容量无效');
 const presets=normalizeGradientPresets(clone(presetsInput));
 if(presets.length!==presetsInput.length||new Set(presets.map(x=>x.id)).size!==presets.length)
  throw new Error('M1 导出渐变预设中有无效或重复项，不能静默丢弃');
 const id=idFactory();
 if(!projectIdOK(id)||id===source.id)
  throw new Error('M1 导出必须获得与当前工作台不同的全新工程 ID');
 const project=clone(source);
 for(const patches of Object.values(project.patches||{}))legacyRootParents(patches,element=>{delete element.parent;});
 project.id=id;
 project.name=(source.name.trim().slice(0,91)||'未命名网页')+'（M1 原生副本）';
 project.runScripts=false;
 project.m1ExportedFrom={sourceProjectId:source.id,sourceName:source.name,
  importedFromM1:source.m1ImportedFrom?clone(source.m1ImportedFrom):null};
 validateSource(project);
 const ledger=createSourceIdentityLedger(project);
 validateSourceIdentityLedger(project,ledger);
 const record={
  format:'webcraft-m1-atomic-snapshot',version:1,id,revision:1,
  project,identityLedger:ledger,
  // Format receipt, not a claim this was written to the experimental IDB.
  // The source document must be saved by the caller before staging.
  receipt:{mode:'initialized',persisted:true,revision:1}
 };
 return {record,journal,presets,source:{
  id:source.id,name:source.name,files:source.files.length,
  pages:source.files.filter(f=>/\.html?$/i.test(f.path)).length,
  undo:journal.undo.length,redo:journal.redo.length,presets:presets.length,
  fromM1:source.m1ImportedFrom?clone(source.m1ImportedFrom):null
 }};
}
export function buildM1WorkbenchExportZip(staged){
 if(!staged?.record||!staged?.journal||!staged?.presets)
  throw new Error('M1 导出没有已校验的工程快照');
 const bytes=buildM1NativeRevisionArchive(staged.record,{
  journal:staged.journal,presets:staged.presets,
  // Original ZIP bytes were not copied to source-workbench in M1-01k.
  legacyOriginalArchive:null
 });
 const opened=openM1NativeRevisionArchive(bytes);
 if(opened.record.id!==staged.record.id||opened.record.revision!==1||
  !same(opened.record.project,staged.record.project)||
  !same(opened.record.identityLedger,staged.record.identityLedger)||
  !same(opened.journal,staged.journal)||!same(opened.presets,staged.presets)||
  opened.originalArchive!==null)
  throw new Error('M1 导出后的 ZIP 校验与新工程或历史不一致');
 return bytes;
}
