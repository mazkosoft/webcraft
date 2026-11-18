/**
 * M1-01k — stage a validated M1 native ZIP as a fresh, detached SOURCE
 * workbench document. No IndexedDB/DOM/localStorage side-effects. The original
 * project ID and M1 revision are provenance, not the new editor's authority.
 */
import {openM1NativeRevisionArchive} from './m1-native-revision-archive.js';
import {validateSource} from './source-project.js';
import {packJournal,unpackJournal} from './history-journal.js';
import {normalizeGradientPresets} from './gradient-presets.js';

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

/** Merge imported gradients without overwriting an existing preset's ID. */
export function mergeM1PresetsSafely(current,incoming,{idFactory=()=>crypto.randomUUID()}={}){
 if(typeof idFactory!=='function')throw new Error('M1 渐变预设 ID 生成器无效');
 const merged=normalizeGradientPresets(current);
 const parsed=normalizeGradientPresets(incoming);
 const existing=new Set(merged.map(item=>item.id));
 let imported=0,skipped=(Array.isArray(incoming)?incoming.length:0)-parsed.length,renamed=0;
 for(const item of parsed){
  if(existing.has(item.id)){
   const sameID=merged.find(entry=>entry.id===item.id);
   if(same(sameID,item))continue;
  }
  if(merged.length>=64){skipped++;continue;}
  const copy=structuredClone(item);
  if(existing.has(copy.id)){
   let proposed;
   for(let n=0;n<5;n++){
    const identifier=idFactory();
    if(typeof identifier!=='string'||!/^[a-zA-Z0-9_-]{8,72}$/.test(identifier))continue;
    const candidate='m1-'+identifier;
    if(!existing.has(candidate)){proposed=candidate;break;}
   }
   if(!proposed)throw new Error('无法安全分配不冲突的 M1 预设 ID');
   copy.id=proposed;renamed++;
  }
  existing.add(copy.id);merged.push(copy);imported++;
 }
 return {presets:merged,imported,skipped,renamed};
}

export function stageM1NativeWorkbenchCopy(bytes,{idFactory=()=>crypto.randomUUID()}={}){
 if(!(bytes instanceof Uint8Array)||bytes.length<1||bytes.length>220*1024*1024)
  throw new Error('M1 工程 ZIP 为空或超过 220 MB 上限');
 if(typeof idFactory!=='function')throw new Error('M1 副本 ID 生成器无效');
 // This validates the outer M1 manifest, nested editable ZIP, embedded
 // resource CRCs, identity ledger, receipts and the original-backup relation.
 const opened=openM1NativeRevisionArchive(bytes);
 const source=validateSource(structuredClone(opened.record.project));
 const id=idFactory();
 if(typeof id!=='string'||!/^[a-zA-Z0-9_-]{8,128}$/.test(id)||id===source.id)
  throw new Error('M1 副本必须使用独立的新工程 ID');
 const project=structuredClone(source);
 project.id=id;
 project.name=(source.name.slice(0,92).trim()||'未命名工程')+'（M1 导入副本）';
 // The original HTML and JS files remain byte-identical; scripts do not run
 // when the new document first opens, even if the archive opted into scripts.
 project.runScripts=false;
 project.m1ImportedFrom={
  format:'webcraft-m1-native-revision',
  sourceProjectId:source.id,
  sourceRevision:opened.record.revision,
  archivedOriginal:!!opened.originalArchive
 };
 const journal=packJournal(opened.journal.undo,opened.journal.redo);
 const unpacked=unpackJournal(journal);
 if(!same(unpacked,opened.journal))
  throw new Error('M1 历史存在无法完整恢复的记录；已停止导入，避免静默丢失');
 validateSource(project);
 return {
  project,journal,source:{
   id:source.id,name:source.name,revision:opened.record.revision,
   files:source.files.length,pages:source.files.filter(f=>/\.html?$/i.test(f.path)).length,
   historyUndo:journal.undo.length,historyRedo:journal.redo.length,
   presets:opened.presets.length,originalBackup:!!opened.originalArchive,
   scriptWasEnabled:source.runScripts===true
  },
  presets:structuredClone(opened.presets)
 };
}
