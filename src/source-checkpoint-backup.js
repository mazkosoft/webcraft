/**
 * Portable checkpoint exports use the existing validated Webcraft JSON backup
 * format; the same file-picker import works in a clean browser profile.
 * This module never mutates or reidentifies the checkpoint itself.
 */
import {validateSource} from './source-project.js';
import {validateM1WorkbenchExportJournal} from './m1-native-workbench-export.js';
import {normalizeGradientPresets} from './gradient-presets.js';
import {stageLegacyBackupRestore} from './source-backup-restore.js';

const copy=value=>structuredClone(value);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

export function buildPortableCheckpointBackup(checkpoint,presetsInput=[]){
 if(!checkpoint||typeof checkpoint!=='object'||Array.isArray(checkpoint)||
  typeof checkpoint.id!=='string'||!checkpoint.id||
  typeof checkpoint.label!=='string'||!Number.isFinite(checkpoint.createdAt))
  throw Error('检查点元数据不完整，停止导出');
 const source=validateSource(copy(checkpoint.project));
 const history=validateM1WorkbenchExportJournal(checkpoint.history);
 if(!Array.isArray(presetsInput)||presetsInput.length>64)throw Error('渐变预设超过导出范围');
 const presets=normalizeGradientPresets(copy(presetsInput));
 if(presets.length!==presetsInput.length)throw Error('渐变预设不完整，停止导出');
 const result={format:'homepage-studio-backup',version:1,project:source,
  history:{format:'homepage-studio-history',version:1,undo:history.undo,redo:history.redo},
  presets,checkpoint:{id:checkpoint.id,label:checkpoint.label,createdAt:checkpoint.createdAt}};
 const verified=stageLegacyBackupRestore(result,{idFactory:()=> 'portable-checkpoint-verify-2026'});
 if(!same(verified.project.files,source.files)||!same(verified.project.patches,source.patches)||
  !same(verified.journal.undo,history.undo)||!same(verified.journal.redo,history.redo)||
  !same(verified.presets,presets))
  throw Error('检查点备份往返校验不一致，停止下载');
 return result;
}

export function portableCheckpointFilename(checkpoint,index=0){
 const raw=String(checkpoint?.label||'checkpoint')
  .replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').trim().slice(0,46)||'checkpoint';
 const time=new Date(checkpoint?.createdAt).toISOString().replace(/[:.]/g,'-');
 return (index>0?String(index).padStart(2,'0')+'-':'')+raw+'-'+time+'.hstudio.json';
}
