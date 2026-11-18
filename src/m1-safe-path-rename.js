/**
 * M1 batch B2: deterministic, conservative same-folder source-path rename.
 *
 * This does NOT mutate an existing M1 revision/identity ledger. Every rename
 * generates a new native project ID, fresh ledger and empty undo history;
 * users must explicitly review and export a separate archive. The original
 * project + historical ZIP remain untouched.
 *
 * Rewrites literal HTML/SVG URL attributes and CSS url()/@import references.
 * Unknown dynamic JavaScript references and ambiguous textual refs FAIL.
 */
import {sourcePath,validateSource} from './source-project.js';
import {createSourceIdentityLedger} from './source-identity-migration.js';
import {scanProjectAssets} from './project-preflight.js';
import {buildM1NativeRevisionArchive,openM1NativeRevisionArchive} from './m1-native-revision-archive.js';

const clone=x=>structuredClone(x),encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
const canonical=value=>JSON.stringify(value,(key,item)=>item&&typeof item==='object'&&!Array.isArray(item)?Object.fromEntries(Object.entries(item).sort(([a],[b])=>a.localeCompare(b))):item);
const same=(a,b)=>canonical(a)===canonical(b);
const ext=path=>/\.([^.\/]+)$/.exec(path)?.[1]?.toLowerCase()||'';
const dirname=path=>path.split('/').slice(0,-1).join('/');
const basename=path=>path.slice(path.lastIndexOf('/')+1);
const textFile=path=>/\.(?:html?|css|svg|js|mjs|cjs|json|jsonld|xml|webmanifest|txt)$/i.test(path);
const scanFile=path=>/\.(?:html?|css|svg)$/i.test(path);
const htmlFile=path=>/\.html?$/i.test(path);
const MAX_TEXT=2*1024*1024;
function decode(data){
 const bytes=Uint8Array.from(atob(data),x=>x.charCodeAt(0));
 if(bytes.length>MAX_TEXT)throw Error('重命名审核拒绝超过 2 MB 的文本依赖文件');
 return decoder.decode(bytes);
}
function encode(value){
 const bytes=encoder.encode(value);
 if(bytes.length>MAX_TEXT)throw Error('修改后的文本文件超过 2 MB');
 let raw='';
 for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
 return btoa(raw);
}
function resolveReference(owner,raw){
 const input=String(raw).trim();
 if(!input||/^(?:#|\/\/|[a-z][a-z0-9+.-]*:)/i.test(input)||/[{}<>\\]/.test(input))return null;
 const end=input.search(/[?#]/),path=end<0?input:input.slice(0,end);
 if(!path||/%2f|%5c/i.test(path))return null;
 const result=path.startsWith('/')?[]:owner.split('/').slice(0,-1);
 for(const item of path.split('/')){
  if(!item||item==='.')continue;
  let decoded;
  try{decoded=decodeURIComponent(item);}catch{return null;}
  if(decoded==='..'){if(!result.length)return null;result.pop();}
  else if(decoded!=='.'&&!/[\x00-\x1f/?#\\]/.test(decoded))result.push(decoded);
  else if(decoded!=='.')return null;
 }
 return result.join('/');
}
function renamedURL(owner,url,from,to){
 if(resolveReference(owner,url)!==from)return url;
 const index=url.search(/[?#]/),path=index<0?url:url.slice(0,index),suffix=index<0?'':url.slice(index);
 const slash=path.lastIndexOf('/');
 const candidate=path.slice(0,slash+1)+encodeURIComponent(basename(to))+suffix;
 if(resolveReference(owner,candidate)!==to)
  throw Error('路径别名无法保持引用指向：'+owner);
 return candidate;
}
function rewriteCSS(text,owner,from,to,refs){
 // A URL with a preceding query or fragment keeps its original suffix.
 let result=text.replace(/url\(\s*(?:("([^"]*)")|('([^']*)')|([^\s)]+))\s*\)/gi,(all,double,d,quoted,s,bare)=>{
  const value=d??s??bare,next=renamedURL(owner,value,from,to);
  if(next===value)return all;
  refs.push({file:owner,kind:'css-url',before:value,after:next});
  const wrapper=double?'"':quoted?"'":'';
  return 'url('+wrapper+next+wrapper+')';
 });
 // CSS @import string without url() is another literal dependency.
 result=result.replace(/@import\s+("([^"]+)"|'([^']+)')/gi,(all,quoted,d,s)=>{
  const value=d??s,next=renamedURL(owner,value,from,to);
  if(value===next)return all;
  refs.push({file:owner,kind:'css-import',before:value,after:next});
  return '@import '+quoted[0]+next+quoted[0];
 });
 return result;
}
function rewriteTag(tag,owner,from,to,refs){
 return tag.replace(/\b(srcset|src|href|xlink:href|poster|style)\s*=\s*("([^"]*)"|'([^']*)')/gi,(all,key,quoted,d,s)=>{
  const value=d??s,kind=key.toLowerCase();
  let next=value;
  if(kind==='style')next=rewriteCSS(value,owner,from,to,refs);
  else if(kind==='srcset'){
   next=value.split(',').map(part=>{
    const match=/^(\s*)(\S+)([\s\S]*)$/.exec(part);
    if(!match)return part;
    const nextURL=renamedURL(owner,match[2],from,to);
    if(nextURL!==match[2])refs.push({file:owner,kind:'srcset',before:match[2],after:nextURL});
    return match[1]+nextURL+match[3];
   }).join(',');
  }else next=renamedURL(owner,value,from,to);
  if(next!==value&&kind!=='style')refs.push({file:owner,kind,before:value,after:next});
  if(next===value)return all;
  return key+'='+quoted[0]+next+quoted[0];
 });
}
function rewriteHTML(content,owner,from,to,refs){
 if(/<base\b/i.test(content))throw Error('含 <base> 的 HTML 路径解析不可静默修改');
 // JavaScript can construct paths dynamically. Never mutate a raw script.
 for(const match of content.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))
  if(match[1].includes(basename(from)))throw Error('HTML 内联脚本可能动态引用旧路径');
 let out='',cursor=0;
 for(let i=0;i<content.length;i++){
  if(content[i]!=='<'||!/[a-z]/i.test(content[i+1]||''))continue;
  let quote='',end=i+1;
  for(;end<content.length;end++){
   const c=content[end];
   if(quote){if(c===quote)quote='';}
   else if(c==='"'||c==="'")quote=c;
   else if(c==='>')break;
  }
  if(end>=content.length)throw Error('HTML 标签未闭合，无法安全审核');
  const tag=content.slice(i,end+1);
  out+=content.slice(cursor,i)+rewriteTag(tag,owner,from,to,refs);
  cursor=end+1;i=end;
 }
 out+=content.slice(cursor);
 out=out.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi,
  (all,start,css,end)=>start+rewriteCSS(css,owner,from,to,refs)+end);
 return out;
}
function rewriteSVG(content,owner,from,to,refs){
 // SVG includes CSS url references in paint properties and inline style.
 return rewriteHTML(content,owner,from,to,refs);
}
function checkUnmatched(text,owner,old){
 // Refuse unknown URLs in metadata, script/template, JSON, unhandled SVG,
 // or CSS expressions rather than emitting a superficially valid broken site.
 const name=basename(old);
 const decoded=text.replace(/(?:%[0-9a-f]{2})+/gi,token=>{try{return decodeURIComponent(token);}catch{return token;}});
 if(decoded.includes(old)||decoded.includes(name))
  throw Error('存在未被安全转换的旧路径文本：'+owner);
}
export function planM1SafePathRename(input,{from,to,newProjectId}={}){
 const before=validateSource(clone(input));
 if(typeof from!=='string'||typeof to!=='string'||!sourcePath(to)||!sourcePath(from)||
  from===to||dirname(from)!==dirname(to)||ext(from)!==ext(to)||
  !before.files.some(f=>f.path===from)||
  before.files.some(f=>f.path.toLowerCase()===to.toLowerCase()))
  throw Error('仅支持同目录、同扩展名且不覆盖已有文件的路径更名');
 if(typeof newProjectId!=='string'||! /^[a-zA-Z0-9_-]{8,128}$/.test(newProjectId)||
  newProjectId===before.id)throw Error('新工程必须有独立有效的项目 ID');
 const after=clone(before),refs=[],changedFiles=[];
 // Rewrite first, using ORIGINAL owner path so resolution is deterministic.
 for(const f of after.files){
  if(!textFile(f.path))continue;
  const raw=decode(f.data);
  if(!scanFile(f.path)){
   checkUnmatched(raw,f.path,from);
   continue;
  }
  const altered=htmlFile(f.path)?rewriteHTML(raw,f.path,from,to,refs):
   /\.css$/i.test(f.path)?rewriteCSS(raw,f.path,from,to,refs):
   rewriteSVG(raw,f.path,from,to,refs);
  checkUnmatched(altered,f.path,from);
  if(altered!==raw){f.data=encode(altered);changedFiles.push(f.path);}
 }
 const original=after.files.find(f=>f.path===from);original.path=to;
 if(after.entry===from)after.entry=to;
 if(htmlFile(from)){
  for(const field of ['patches','editorBindings','bindingDiagnostics']){
   const map=after[field];
   if(map&&Object.hasOwn(map,from)){
    map[to]=map[from];delete map[from];
   }
  }
 }
 // Cached DOM projection is no longer trusted on rewritten HTML pages,
 // but original patches and actual source bytes remain in the fresh project.
 for(const p of changedFiles.filter(htmlFile)){
  if(after.editorBindings)delete after.editorBindings[p===from?to:p];
  if(after.bindingDiagnostics)delete after.bindingDiagnostics[p===from?to:p];
 }
 after.id=newProjectId;after.name=(before.name.slice(0,85)||'网页')+'（路径更名副本）';
 after.runScripts=false;
 after.m1PathRenamedFrom={sourceProjectId:before.id,from,to};
 validateSource(after);
 const missingBefore=new Set(scanProjectAssets(before).warnings.map(w=>w.file+'|'+w.resolved));
 const introduced=scanProjectAssets(after).warnings.filter(w=>!missingBefore.has(w.file+'|'+w.resolved));
 if(introduced.length)throw Error('路径更名将导致缺失的项目内引用；禁止生成新工程');
 const ledger=createSourceIdentityLedger(after);
 // This must be a DIFFERENT project / identity, not a fake CAS rename of an
 // older project's non-migrated undo log.
 const record={format:'webcraft-m1-atomic-snapshot',version:1,id:after.id,revision:1,
  project:after,identityLedger:ledger,
  receipt:{mode:'initialized',persisted:true,revision:1}};
 return {record,journal:{undo:[],redo:[]},presets:[],changedFiles,references:refs,
  from,to,sourceId:before.id,sourceHistoryReset:true,sourcePreserved:true};
}
export function exportM1SafeRenamedCopy(plan,{presets=[]}={}){
 if(!plan?.record||!plan?.sourcePreserved)throw Error('没有经过验证的路径更名方案');
 const bytes=buildM1NativeRevisionArchive(plan.record,{
  journal:{undo:[],redo:[]},presets,legacyOriginalArchive:null
 });
 const reopened=openM1NativeRevisionArchive(bytes);
 if(reopened.record.id!==plan.record.id||!same(reopened.record.project,plan.record.project)||
  reopened.originalArchive!==null||reopened.journal.undo.length||reopened.journal.redo.length)
  throw Error('路径更名 ZIP 自检失败：'+JSON.stringify({id:reopened.record.id===plan.record.id,project:same(reopened.record.project,plan.record.project),original:reopened.originalArchive===null,history:reopened.journal.undo.length+'/'+reopened.journal.redo.length,changed:Object.keys(reopened.record.project).filter(k=>!same(reopened.record.project[k],plan.record.project[k]))}));
 return bytes;
}
