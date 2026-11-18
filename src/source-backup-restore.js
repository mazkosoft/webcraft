/**
 * Stage a legacy JSON backup as an independent, editable production document.
 * Parsing and verification are side-effect free: commit is a separate,
 * explicit atomic transaction in source-ui.js.
 */
import {validateSource} from './source-project.js';
import {packJournal} from './history-journal.js';
import {validateM1WorkbenchExportJournal} from './m1-native-workbench-export.js';
import {normalizeGradientPresets} from './gradient-presets.js';

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const projectIdOK=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{8,128}$/.test(id);

export function stageLegacyBackupRestore(input,{idFactory=()=>crypto.randomUUID()}={}){
 if(!input||typeof input!=='object'||Array.isArray(input))
  throw Error('备份必须是有效的 JSON 工程对象');
 const wrapped=input.format==='homepage-studio-backup';
 if(wrapped&&(input.version!==1||!input.project))
  throw Error('不支持此版本的工作台 JSON 备份');
 if(input.format&&!wrapped)throw Error('不支持的备份格式；请使用工作台 JSON 或 M1 工程 ZIP');
 const original=validateSource(structuredClone(wrapped?input.project:input));
 if(wrapped&&!Object.hasOwn(input,'history'))
  throw Error('备份缺少撤销历史数据，请保留原文件，避免隐式丢失');
 const journalData=wrapped&&input.history!==undefined?
  validateM1WorkbenchExportJournal(input.history):{undo:[],redo:[]};
 const journal=packJournal(journalData.undo,journalData.redo);
 const unpacked=validateM1WorkbenchExportJournal(journal);
 if(!same(unpacked.undo,journalData.undo)||!same(unpacked.redo,journalData.redo))
  throw Error('备份撤销历史不能完整恢复，已取消导入');
 const incoming=wrapped?(input.presets??[]):[];
 if(!Array.isArray(incoming)||incoming.length>64)
  throw Error('备份渐变预设超出安全范围');
 const presets=normalizeGradientPresets(structuredClone(incoming));
 if(presets.length!==incoming.length)
  throw Error('备份包含无效或重复预设，已停止导入以避免静默丢失');
 const id=idFactory();
 if(!projectIdOK(id)||id===original.id)throw Error('恢复副本必须使用新的工程 ID');
 const project=structuredClone(original);
 project.id=id;
 project.name=(original.name.trim().slice(0,90)||'未命名工程')+'（备份恢复副本）';
 project.runScripts=false;
 project.restoredFromBackup={
  format:wrapped?'homepage-studio-backup':'raw-source-project',
  sourceProjectId:original.id
 };
 validateSource(project);
 return {project,journal,presets,source:{
  name:original.name,id:original.id,wrapped,
  pages:original.files.filter(f=>/\.html?$/i.test(f.path)).length,
  files:original.files.length,undo:journal.undo.length,
  redo:journal.redo.length,presets:presets.length
 }};
}
