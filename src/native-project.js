/**
 * Portable, ZIP-compatible Webcraft project archive (draft container format).
 * Intentionally uses a .zip extension while the final native extension is undecided.
 * Source files are authoritative for editing; site/ is an independently deployable snapshot.
 */
import {sourceFiles,validateSource,sourcePath} from './source-project.js';
import {zipBytes,readStoredZip,crc32} from './zip.js';
import {packJournal,unpackJournal} from './history-journal.js';

const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
export const PORTABLE_PROJECT_FORMAT='webcraft-portable-project';
export const PORTABLE_PROJECT_VERSION=1;
const maxArchiveBytes=220*1024*1024;
const base64Bytes=value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
const base64=bytes=>{let output='';for(let i=0;i<bytes.length;i+=32768)output+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(output);};
const json=value=>enc.encode(JSON.stringify(value,null,2));
const filename=path=>'source/'+path;

/**
 * Reject hidden/unlisted data in portable v1 containers.
 * CRC validation is insufficient if a modified ZIP adds another file or
 * removes an item from siteSnapshot while leaving all listed CRCs correct.
 * This checks the complete archive inventory without altering user bytes.
 */
function assertPortableInventory(manifest,archive){
 const sources=new Set(),published=new Set();
 for(const entry of manifest.files){
  if(!entry||!sourcePath(entry.path)||sources.has(filename(entry.path))||
   !Number.isSafeInteger(entry.crc32)||entry.crc32<0||entry.crc32>0xffffffff)
   throw new Error('原生工程的源文件清单无效或重复');
  sources.add(filename(entry.path));
 }
 if(!Array.isArray(manifest.siteSnapshot)||!manifest.siteSnapshot.length||
  manifest.siteSnapshot.length>1200)
  throw new Error('原生工程的发布文件清单缺失或超出安全上限');
 for(const entry of manifest.siteSnapshot){
  if(!entry||!sourcePath(entry.path)||published.has('site/'+entry.path)||
   !Number.isSafeInteger(entry.crc32)||entry.crc32<0||entry.crc32>0xffffffff)
   throw new Error('原生工程的发布文件清单无效或重复');
  published.add('site/'+entry.path);
 }
 const expected=new Set(['webcraft-project.json',...sources,...published]);
 for(const path of archive.keys())if(!expected.has(path))
  throw new Error('工程 ZIP 存在未登记的文件，已停止导入：'+path);
 for(const path of expected)if(!archive.has(path))
  throw new Error('工程 ZIP 清单声明的文件缺失：'+path);
}

export function buildPortableProject(project,{history,redo,presets=[]}={}){
 const valid=validateSource(structuredClone(project));
 const archive={},files=valid.files.map(item=>({path:item.path,crc32:crc32(base64Bytes(item.data))}));
 for(const file of valid.files)archive[filename(file.path)]=base64Bytes(file.data);
 const pages=sourceFiles(valid,{mode:'hybrid'});
 for(const [path,content]of Object.entries(pages))archive['site/'+path]=typeof content==='string'?enc.encode(content):content;
 const journal=packJournal(history||[],redo||[]);
 const metadata={...valid,files:undefined};delete metadata.files;
 const snapshot=Object.entries(pages).map(([path,content])=>({path,crc32:crc32(archive['site/'+path])}));
 archive['webcraft-project.json']=json({format:PORTABLE_PROJECT_FORMAT,version:PORTABLE_PROJECT_VERSION,project:metadata,files,siteSnapshot:snapshot,history:journal,presets});
 const result=zipBytes(archive);
 if(result.byteLength>maxArchiveBytes)throw new Error('项目资源和发布副本超过 220 MB；请先精简资源并保留已有备份。');
 return result;
}

export function openPortableProject(bytes){
 const files=readStoredZip(bytes,{maxFiles:1200,maxTotalBytes:maxArchiveBytes});
 const manifestBytes=files.get('webcraft-project.json');
 if(!manifestBytes)throw new Error('这不是 Webcraft 可编辑工程 ZIP：找不到 webcraft-project.json。');
 if(manifestBytes.length>12*1024*1024)throw new Error('工程元数据超过允许大小');
 let manifest;try{manifest=JSON.parse(dec.decode(manifestBytes));}catch{throw new Error('工程元数据不是有效的 UTF-8 JSON');}
 if(manifest.format!==PORTABLE_PROJECT_FORMAT||manifest.version!==PORTABLE_PROJECT_VERSION)throw new Error('工程版本不受支持，请保留原文件并使用相应版本打开');
 if(!manifest.project||!Array.isArray(manifest.files)||manifest.files.length<1||manifest.files.length>1000)throw new Error('工程文件清单无效');
 assertPortableInventory(manifest,files);
 const seen=new Set(),restored=[];
 for(const item of manifest.files){
  if(!item||typeof item.path!=='string'||seen.has(item.path))throw new Error('工程包含重复或无效路径');
  seen.add(item.path);
  const bytes=files.get(filename(item.path));
  if(!bytes||crc32(bytes)!==item.crc32)throw new Error('源文件丢失或已改变：'+item.path);
  restored.push({path:item.path,data:base64(bytes)});
 }
 const project=validateSource({...structuredClone(manifest.project),files:restored});
 const modifiedSnapshot=[];
 for(const item of manifest.siteSnapshot||[]){
  const output=files.get('site/'+item.path);
  if(!output||crc32(output)!==item.crc32)modifiedSnapshot.push(item.path);
 }
 // External edits to deployable site/ files are *not* applied to editable source/ silently.
 if(modifiedSnapshot.length)throw new Error('发布文件已被外部修改（'+modifiedSnapshot.slice(0,3).join('、')+'）。不能自动合并到原生工程，请单独导入外部网页。');
 const journal=unpackJournal(manifest.history);
 return {project,journal,presets:Array.isArray(manifest.presets)?manifest.presets:[],siteFiles:manifest.siteSnapshot?.length||0};
}
