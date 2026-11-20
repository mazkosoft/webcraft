/**
 * M6 explicit local site delivery using the browser's user-granted
 * File System Access API. Never store directory capabilities in a project,
 * never auto-run on save, and never traverse outside the chosen directory.
 */
import {requirePublishSafety} from './m6-publish-safety.js';

const max=120*1024*1024;
const portablePath=path=>typeof path==='string'&&path.length<500&&
 !/[\\?#:\x00-\x1f]/.test(path)&&
 path.split('/').every(s=>s&&s!=='.'&&s!=='..'&&!s.startsWith('.')&&s!=='node_modules');
const bytes=value=>typeof value==='string'?new TextEncoder().encode(value):value;
export function siteFolderAvailable(scope=globalThis){
 return typeof scope?.showDirectoryPicker==='function'&&scope?.isSecureContext===true;
}
export function planSiteFolderWrites(files,{entry='index.html'}={}){
 const safety=requirePublishSafety(files,{entry}),entries=[],seen=new Set();
 let total=0;
 for(const [path,value]of Object.entries(files)){
  if(!portablePath(path)||seen.has(path.toLowerCase()))throw Error('发布路径不安全或大小写冲突：'+path);
  const data=bytes(value);
  if(!(data instanceof Uint8Array))throw Error('发布文件内容不受支持：'+path);
  total+=data.byteLength;if(total>max)throw Error('公开文件夹总大小超过 120 MB');
  seen.add(path.toLowerCase());
  entries.push({path,parts:path.split('/'),size:data.byteLength,data});
 }
 return {entries,size:total,safety};
}
async function destination(handle,parts,{create}={}){
 let dir=handle;
 for(const name of parts.slice(0,-1))dir=await dir.getDirectoryHandle(name,{create});
 return {dir,file:parts.at(-1)};
}
export async function inspectSiteFolder(handle,plan){
 if(handle?.kind!=='directory'||!Array.isArray(plan?.entries))throw Error('未选择可访问的发布文件夹');
 const existing=[];
 for(const entry of plan.entries){
  try{
   const {dir,file}=await destination(handle,entry.parts,{create:false});
   await dir.getFileHandle(file,{create:false});
   existing.push(entry.path);
  }catch(error){
   if(error?.name==='NotFoundError')continue;
   if(error?.name==='TypeMismatchError'||error?.name==='SecurityError'||error?.name==='NotAllowedError')
    throw Error('发布目录中的目标路径不可安全写入：'+entry.path);
   throw error;
  }
 }
 return {existing,writes:plan.entries.length};
}
export async function writeSiteFolder(handle,plan,{confirmOverwrite=()=>false,onProgress=()=>{}}={}){
 const inspection=await inspectSiteFolder(handle,plan);
 if(inspection.existing.length&&!await confirmOverwrite(inspection.existing))
  return {written:0,cancelled:true,existing:inspection.existing.length};
 let written=0;
 // Writable stream close() is the commit point for an individual file; the
 // overall operation is NOT atomic. Partial failure is reported accurately.
 try{
  for(const entry of plan.entries){
   const {dir,file}=await destination(handle,entry.parts,{create:true});
   const target=await dir.getFileHandle(file,{create:true});
   const stream=await target.createWritable();
   try{await stream.write(entry.data);await stream.close();}
   catch(error){try{await stream.abort();}catch{}throw error;}
   written++;onProgress({written,total:plan.entries.length,path:entry.path});
  }
  return {written,cancelled:false,existing:inspection.existing.length,
   warning:'本次只写入当前网站输出文件，不会自动删除上次发布遗留的其他文件。'};
 }catch(error){
  throw Error('写入第 '+(written+1)+' 个文件时失败，已有 '+written+
   ' 个文件可能更新成功；请检查文件夹并重新执行发布：'+error.message);
 }
}
