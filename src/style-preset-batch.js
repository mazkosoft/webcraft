import {applyLayerStyle} from './style-clipboard.js';

// Apply a validated preset to a selection in memory. The caller commits only
// after every target and the full project pass validation. No partial changes.
export function stageStylePresetBatch(patches,keys,style,{isLocked=()=>false}={}){
 if(!patches||typeof patches!=='object'||Array.isArray(patches)||
    !Array.isArray(keys)||keys.length<2||keys.length>100)
  throw Error('批量样式应用需要选择 2–100 个图层');
 if(typeof isLocked!=='function')throw Error('锁定检查无效');
 const unique=new Set(keys);
 if(unique.size!==keys.length)throw Error('不能重复选择同一图层');
 const next=structuredClone(patches);
 for(const key of keys){
  if(typeof key!=='string'||!key||key.length>3000||
    !Object.hasOwn(patches,key)||!patches[key]||
    key.startsWith('@text/'))throw Error('批量目标中存在无效或不支持的图层');
  const target=patches[key];
  if(target.design?.locked||target.design?.deleted||isLocked(key)||
    target.element?.kind==='group')
   throw Error('选中的图层已锁定、删除或属于不可应用的组：'+key.slice(0,80));
  try{next[key]=applyLayerStyle(target,style);}
  catch(error){throw Error('图层 '+key.slice(0,80)+' 不兼容：'+error.message);}
 }
 return next;
}
