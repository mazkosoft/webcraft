
'use strict';
// Adapts Lab98 M6 published-file and literal-resource checks. Neither the
// workspace model nor the original HTML is the deliverable; this API accepts
// only the final file map, does not mutate it, and never executes or fetches it.
globalThis.siteOutputReview=(()=>{
const limit=5*1024*1024,maxBytes=120*1024*1024;
const html=/\.html?$/i,textFile=/\.(?:html?|[mc]?js|css|scss|sass|json|txt|md|svg|xml|webmanifest|map|ya?ml|toml|ini)$/i;
const editorFile=/(?:^|\/)(?:webcraft-project\.json|homepage-studio-backup[^/]*|homepage-studio-history[^/]*|[^/]+\.(?:wcp|wcr|hstudio|m5)(?:\.json)?|[^/]*(?:webcraft-recovery|webcraft-editor-history)[^/]*)$/i;
const privateFile=/(?:^|\/)(?:\.env(?:\.[^/]*)?|\.npmrc|\.ssh(?:\/|$)|id_rsa(?:\.pub)?|id_ed25519(?:\.pub)?|credentials(?:\.[a-z0-9]+)?|secrets?(?:\.[a-z0-9]+)?|[^/]+\.pem|[^/]+\.key)(?:$|\/)/i;
const privateText=/-----BEGIN (?:RSA |EC |OPENSSH |ENCRYPTED )?PRIVATE KEY-----|\bgh[pousr]_[a-z0-9_]{35,}\b|\b(?:sk_live|rk_live)_[a-z0-9]{20,}\b/i;
const editorModel=/^(?:webcraft-portable-project|homepage-studio-(?:backup|history|source-authority))(?:-[\w-]+)?$/i;
const nativeModel=/^webcraft-study(?:-[a-z0-9-]+)?-\d+$/i;
const segment=p=>typeof p==='string'&&p.length>0&&p.length<=180&&!p.startsWith('.')&&!/[. ]$/.test(p)&&!/[\u0000-\u001f\u007f\\:*?"<>|#\/]/u.test(p)&&!/^(?:node_modules|__macosx|(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$))$/i.test(p)&&!/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])\./i.test(p);
const pathSafe=p=>typeof p==='string'&&p.length<500&&p.split('/').length<=24&&p.split('/').every(segment);
const folded=p=>p.normalize('NFC').toLowerCase();
const enc=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
function decoded(s){
 return s.replace(/&(?:amp|quot|apos|lt|gt|#\d{1,7}|#x[0-9a-f]{1,6});/gi,entity=>{
  const b=entity.toLowerCase().slice(1,-1),known={quot:'"',apos:"'",amp:'&',lt:'<',gt:'>'};
  if(Object.hasOwn(known,b))return known[b];
  const n=b[1]==='x'?parseInt(b.slice(2),16):Number(b.slice(1));
  return n>0&&n<=0x10ffff?String.fromCodePoint(n):entity
 });
}
const external=url=>/^(?:https?:\/\/|\/\/|file:)/i.test(url);
function resolvedPath(from,raw){
 const url=raw.trim();if(!url||/^(?:#|\/\/|[a-z][a-z0-9+.-]*:)/i.test(url)||/[{}<>]/.test(url))return null;
 const value=url.split(/[?#]/,1)[0];if(!value)return null;
 let p;try{p=decodeURIComponent(value)}catch{return null}
 if(/[\u0000-\u001f\u007f\\]/u.test(p))return null;
 const parts=p.startsWith('/')?[]:from.split('/').slice(0,-1);
 for(const piece of p.split('/')){
  if(!piece||piece==='.')continue;
  if(piece==='..'){if(!parts.length)return null;parts.pop()}
  else parts.push(piece)
 }
 return {path:parts.join('/'),directory:p.endsWith('/')||!parts.length}
}
function cssRefs(css,data){
 const raw=css.replace(/\/\*[\s\S]*?\*\//g,'');
 for(const r of raw.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)|@import\s+(?:"([^"]*)"|'([^']*)')/gi))
  data.refs.push({url:r.slice(1).find(v=>v!==undefined)||'',kind:'resource'});
}
function headerAttrs(raw){
 const vals=Object.create(null);
 for(const m of raw.matchAll(/([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g)){
  const key=m[1].toLowerCase();if(!Object.hasOwn(vals,key))vals[key]=decoded(m[2]??m[3]??m[4]??'')
 }
 return vals
}
function literalRefs(source,markup){
 const out={refs:[],script:false,base:false,extBase:false,editor:false};if(!markup){cssRefs(source,out);return out}
 const tagRe=/<!--[\s\S]*?(?:-->|$)|<(\/?)([a-z][\w:-]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;
 for(let m; (m=tagRe.exec(source));){
  if(!m[2]||m[1])continue;
  const tag=m[2].toLowerCase(),a=headerAttrs(m[3]),push=(url,kind='resource')=>{if(url)out.refs.push({url,kind})};
  if(Object.hasOwn(a,'data-studio-project-patches'))out.editor=true;
  if(tag==='base'&&a.href){out.base=true;out.extBase||=external(a.href.trim())}
  if(a.style)cssRefs(a.style,out);
  if(tag==='a'||tag==='area')push(a.href,'navigation');
  else if(tag==='link'&&/(?:^|\s)(?:stylesheet|icon|mask-icon|apple-touch-icon|preload|modulepreload|manifest)(?:\s|$)/i.test(a.rel||''))push(a.href);
  else if(tag==='image'||tag==='use'||tag==='feimage')push(a.href||a['xlink:href']);
  else if(tag==='object')push(a.data);
  if(/^(?:img|script|source|video|audio|iframe|frame|embed|track|input)$/i.test(tag))push(a.src);
  if(tag==='video')push(a.poster);
  if((tag==='img'||tag==='source')&&a.srcset&&!/data:/i.test(a.srcset))for(const entry of a.srcset.split(','))push(entry.trim().split(/\s+/,1)[0]);
  if(tag==='script')out.script||=!!a.src||!/^application\/(?:ld\+)?json$/i.test(a.type||'');
  if(/^(script|style|textarea|title|template|noscript)$/.test(tag)){
   const end=new RegExp('</'+tag+'\\s*>','ig');end.lastIndex=tagRe.lastIndex;const e=end.exec(source);
   if(tag==='style')cssRefs(source.slice(tagRe.lastIndex,e?.index??source.length),out);
   tagRe.lastIndex=e?end.lastIndex:source.length
  }
 }
 return out
}
function knownEditorJson(raw){
 if(!/^\s*\{/.test(raw)||!/webcraft-study|webcraft-portable-project|homepage-studio-(?:backup|history|source-authority)/i.test(raw))return false;
 try{const v=JSON.parse(raw);return (nativeModel.test(v?.schema||'')&&Array.isArray(v?.pages))||editorModel.test(v?.format||v?.schema||'')}
 catch{return false}
}
function audit(files,{mode='native',entry,required=[]}={}){
 const blockers=new Set(),notes=new Set(),records=new Map(),keys=new Map(),deps=[];
 const note=(v)=>notes.add(v);
 const block=(v)=>blockers.add(v);
 const result=(direct=[])=>({mode,entry:entry??null,blockers:[...blockers],notes:[...notes],direct});
 if(!files||typeof files!=='object'||Array.isArray(files))return block('unverified'),result();
 const names=Object.keys(files);
 if(!names.length||names.length>5000)return block('unverified'),result();
 if(entry===undefined)entry=mode==='native'?'index.html':['index.html','index.htm'].find(p=>Object.hasOwn(files,p))??null;
 if(entry!==null&&(typeof entry!=='string'||!pathSafe(entry)||!html.test(entry)||!Object.hasOwn(files,entry)))block('missing-entry');
 if(entry===null){if(mode==='native')block('missing-entry');else note('no-entry')}
 let total=0;
 for(const p of names){
  if(privateFile.test(p))block('credential');
  if(editorFile.test(p))block('editor');
  if(!pathSafe(p)){block('unsafe-path');continue}
  const splits=p.split('/');
  for(let i=1;i<=splits.length;i++){
   const exact=splits.slice(0,i).join('/'),k=folded(exact),leaf=i===splits.length,old=keys.get(k);
   if(old&&(old.exact!==exact||old.leaf!==leaf||leaf))block('unsafe-path');
   else keys.set(k,{exact,leaf})
  }
  const b=typeof files[p]==='string'?enc.encode(files[p]):files[p];
  if(!(b instanceof Uint8Array)){block('unverified');continue}
  total+=b.byteLength;if(total>maxBytes)return block('unverified'),result();
  if(!textFile.test(p))continue;
  if(b.byteLength>limit){note('limited');continue}
  let raw;try{raw=decoder.decode(b)}catch{note('limited');continue}
  if(privateText.test(raw))block('credential');
  if(/\.json$/i.test(p)&&knownEditorJson(raw))block('editor');
  if(/\.css$/i.test(p)||html.test(p)||/\.svg$/i.test(p)){
   const scan=literalRefs(raw,html.test(p)||/\.svg$/i.test(p));
   if(scan.editor)block('editor');
   if(mode==='source'&&scan.script)note('original-script');
   if(scan.extBase)note('external-resource');
   if(scan.base)note('limited');
   deps.push([p,scan])
  }
 }
 for(const p of required)if(!pathSafe(p)||!Object.hasOwn(files,p)||!(files[p] instanceof Uint8Array)||!files[p].byteLength)block('replacement');
 if(blockers.size)return result();
 for(const [from,scan] of deps){
  if(html.test(from))records.set(from,new Set());
  for(const ref of scan.refs){
   if(external(ref.url.trim())){if(ref.kind!=='navigation')note('external-resource');continue}
   if(scan.base)continue;
   const hit=resolvedPath(from,ref.url);if(!hit)continue;
   const key=hit.directory?[hit.path,hit.path?hit.path+'/index.html':'index.html',hit.path?hit.path+'/index.htm':'index.htm'].find(q=>Object.hasOwn(files,q)):hit.path;
   if(key!=null&&Object.hasOwn(files,key)){
    if(ref.kind==='navigation'&&html.test(key))records.get(from)?.add(key);
    continue
   }
   if(ref.kind==='navigation'&&!hit.directory&&!/\.[a-z0-9]{1,12}$/i.test(hit.path))continue;
   if(mode==='native')block('missing-asset');else note('original-missing')
  }
 }
 const seen=new Set(entry?[entry]:[]);for(const path of seen)for(const target of records.get(path)||[])seen.add(target);
 const direct=entry&&!notes.has('limited')?Array.from(records.keys()).filter(p=>!seen.has(p)):[];
 return result(direct)
}
function failure(review,folder=false){
 const name=review.mode==='source'?'原站副本 ZIP':folder?'网站文件夹':'网站 ZIP';
 const msg={
  credential:'成品包含疑似凭证材料。请移除这些材料后再导出；不要把它们交给访客。',
  editor:'成品包含编辑资料。请改用「工程副本」带走它，检查后重新导出网站。',
  'unsafe-path':'有不安全或相互冲突的文件路径。请核对文件名与目录后重新导出。',
  'missing-entry':'缺少已声明的首页。请检查网站入口后再导出。',
  'missing-asset':'成品缺少可确认的本地文件。请检查页面链接或图片后重新导出。',
  replacement:'新替换的图片未完整加入本次副本。请重新选择图片后再试。',
  unverified:'未能完整核对本次网站文件。请检查项目后再试。'
 };
 const k=['credential','editor','unsafe-path','missing-entry','replacement','missing-asset','unverified'].find(x=>review.blockers.includes(x));
 return (folder?'未写入':'未生成')+name+'。'+(msg[k]||msg.unverified)
}
function feedback(r){
 const out=[];
 if(r.direct.length){
  const refs=r.direct.filter(p=>pathSafe(p)&&!editorFile.test(p)&&!privateFile.test(p)).slice(0,3);
  out.push('有 '+r.direct.length+' 页已在包内，没有找到从首页通往这些页面的链接。'+(refs.length?'若有意使用直链，交接整个网站包并附上入口：'+refs.join('、')+'。':'若有意使用直链，请随整个网站包说明入口。'));
 }
 if(r.notes.includes('no-entry'))out.push('原站未声明可确认的首页。改稿所在页面不会自动成为首页。');
 if(r.notes.includes('original-script'))out.push('原站脚本原样保留，编辑预览不运行。');
 if(r.notes.includes('external-resource'))out.push(r.mode==='source'?'外部资源原样引用，断网可能不可用。':'有站外资源引用，断网可能不可用。');
 if(r.notes.includes('original-missing'))out.push('原站有未随包找到的本地引用，未擅自修改，请交接前核对。');
 if(r.notes.includes('limited'))out.push('部分文件或引用超出自动核查范围，请人工核对。');
 return out.length?out:['未检出明确问题；仍请检查实际网页。']
}
return Object.freeze({audit,failure,feedback,segment})
})();
