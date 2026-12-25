
import {importHTMLFolder,resolveLocalPath} from './static-html-import.js';

const KiB=1024,MiB=KiB*KiB,escapeText=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const utf8=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}),encode=new TextEncoder();
const isHTML=p=>/\.html?$/i.test(p);
const safeSegment=siteOutputReview.segment;

// Same closed file graph as the legacy source project: bounded root-relative file
// identities, no traversal or ambiguous duplicate. File bytes stay in the caller.
function sourceGraph(files){
 if(!files.length||files.length>1000||files.reduce((n,f)=>n+f.size,0)>30*MiB)
  throw Error('请选择完整的本地网站文件夹（最多 1000 个文件、30 MB）。');
 const map=new Map(),known=new Map();let root=null;
 for(const file of files){
  const rel=file.webkitRelativePath?file.webkitRelativePath.split('/'):null;const folder=rel?rel[0]:'single-html';const parts=rel?rel.slice(1):[file.name];
  const name=parts.join('/');
  if(!folder||!safeSegment(folder)||!parts.length||parts.length>24||parts.some(p=>!safeSegment(p))||name.length>=500||root!=null&&root!==folder)
   throw Error('网站文件夹中有无法安全保留的路径。未改动原文件。');
  root=folder;
  for(let i=1;i<=parts.length;i++){
   const s=parts.slice(0,i).join('/'),k=s.normalize('NFC').toLowerCase(),type=i===parts.length?'file':'dir',old=known.get(k);
   if(old&&(old.s!==s||old.type!==type||type==='file'))throw Error('文件夹存在同名、仅大小写不同或相互覆盖的路径。');
   known.set(k,{s,type});
  }
  map.set(name,file);
 }
 const pages=[...map.keys()].filter(isHTML).sort((a,b)=>a.localeCompare(b));
 if(!pages.length||pages.length>20)throw Error('请选择最多包含 20 个 HTML 页面的网站文件夹。');
 return {root,map,known,pages};
}

const nodeOf=html=>{const t=document.createElement('template');t.innerHTML=html;return t.content};
const simpleLocalRaster=raw=>/^(?:\.\/)?[-a-z0-9_. /]+\.(?:png|jpe?g|gif|webp)$/i.test(raw)&&!raw.startsWith('/');
// Record only extremely simple literal tokens; then verify every locator in a
// second, inert DOM parse. Nothing from this parser is used as rendered HTML.
const sourceHeadingTag=tag=>/^h[1-6]$/.test(tag);
const pureSourceTextTag=tag=>['p','a','button','span','li','small','strong','label','figcaption'].includes(tag)||sourceHeadingTag(tag);
function standaloneSourceHeading(el){
 if(el.closest('[hidden],[aria-hidden="true"]'))return false;
 for(let node=el;node;node=node.parentElement){
  if([...node.attributes].some(attr=>/^on/i.test(attr.name)))return false
 }
 return true
}
// Observe the known old native-image wrapper in the already inert original.
// This flag never brings an SVG, URI or styling into the preview.
const nativeRetouchImageWrap=node=>node?.matches("div.object.image")&&node.closest("main.web");
function hasOriginalRetouchMask(img){
 const parent=img.parentElement;if(!nativeRetouchImageWrap(parent))return false;
 const style=parent.style;
 return /^url\(["\']?data:image\/svg\+xml,%3csvg%20/i.test(style.maskImage)&&style.maskMode==='alpha'&&
  style.maskSize==='100% 100%'&&style.maskRepeat==='no-repeat';
}

class EmptyRetouchPage extends Error{
 constructor(base){
  super('此页没有可确认的普通本地图片或纯文字段落。未改动原文件。');
  // This is just an inert DOM marker. Never read or use the script contents.
  const markers=base.querySelectorAll('script[data-studio-export-runtime]');
  const marker=markers.length===1&&markers[0];
  this.hasLegacyRuntime=!!(marker&&marker.namespaceURI==='http://www.w3.org/1999/xhtml'&&
   marker.getAttribute('data-studio-export-runtime')===''&&!marker.hasAttribute('src')&&!marker.hasAttribute('type'));
 }
}
async function legacyHybridPageWarning(graph,path){
 // A report provides context for the message only; it is not a signature
 // and can never enable any source edit, preview, script or output.
 const files=['homepage-studio-export-report.json','homepage-studio-export-report-1.json'].map(k=>graph.map.get(k)).filter(Boolean);
 if(files.length!==1||files[0].size<40||files[0].size>128*KiB)return false;
 let report;
 try{report=JSON.parse(utf8.decode(await files[0].arrayBuffer()))}catch{return false}
 if(!report||report.format!=='homepage-studio-export-report'||report.version!==1||report.mode!=='hybrid'||
    !Array.isArray(report.compiled)||report.compiled.length>2000||
    !Array.isArray(report.warnings)||!report.warnings.length||report.warnings.length>500)return false;
 if(report.compiled.some(r=>!r||!graph.pages.includes(r.path)||typeof r.operation!=='string'||!r.operation||r.operation.length>1000))return false;
 if(report.warnings.some(w=>!w||!graph.pages.includes(w.path)||typeof w.selector!=='string'||w.selector.length>1000||
    !Array.isArray(w.uncompiled)||!w.uncompiled.length||w.uncompiled.length>80||w.uncompiled.some(x=>typeof x!=='string'||x.length>500)))return false;
 return report.warnings.some(w=>w.path===path&&/^\[data-studio-added="[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"\]$/i.test(w.selector)&&
  w.uncompiled.includes('element')&&w.uncompiled.includes('新增对象未通过静态编译'));
}
function locateSource(raw,path,graph){
 if(!/^(\uFEFF|\s)*<!doctype\s+html>/i.test(raw))throw Error('此页没有可确认的 HTML 文档类型。');
 const base=nodeOf(raw);
 if(base.querySelector('base'))throw Error('此页设置了独立资源根地址，不能安全定位本地图文。');
 const charsets=[...base.querySelectorAll('meta[charset]')];
 if(charsets.length!==1||!/^utf-8$/i.test(charsets[0].getAttribute('charset'))||
    base.querySelector('meta[http-equiv="content-type" i]'))
  throw Error('本模式仅接受以 UTF-8 明确保存的网页。');

 const attr='data-wc-retouch-'+crypto.randomUUID().replaceAll('-','');
 const entries=[],adds=[];
 const re=/<(img|p|h[1-6]|a|button|span|li|small|strong|label|figcaption)\b((?:[^"'<>]|"[^"]*"|'[^']*')*)>/gi;
 for(const match of raw.matchAll(re)){
  const tag=match[1].toLowerCase(),input=match[2],at=match.index+match[0].length;
  let start,end,imagePath,value,name;
  if(pureSourceTextTag(tag)){
   if(input.trimEnd().endsWith('/'))continue;
   const found=new RegExp('^([^<]+)</'+tag+'\\s*>','i').exec(raw.slice(at));
   if(!found||!found[1].trim()||found[1].length>4000)continue;
   start=at;end=at+found[1].length;value=nodeOf('<'+tag+'>'+found[1]+'</'+tag+'>').firstChild.textContent;
   if(!value.trim())continue;
  }else{
   // Parse quoted attributes with literal offsets, no duplicate src and no
   // inline handlers, srcset, alternate source, custom elements or lazy proxy.
   const fields=new Map(),attrs=/\s+([a-z][a-z0-9-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/igy;
   let offset=0,ok=true;
   while(offset<input.length&&!/^\s*\/?\s*$/.test(input.slice(offset))){
    attrs.lastIndex=offset;const m=attrs.exec(input);if(!m){ok=false;break}
    const key=m[1].toLowerCase();
    // An older Webcraft export may retain this literal node annotation.
    // It is not an editor locator here: the fresh isolated marker is still required.
    const oldStudioNode=key==='data-studio-node'&&/^[-a-z0-9]{1,90}$/i.test(m[2]??m[3]??'');
    if(fields.has(key)||!oldStudioNode&&!['src','alt','id','class','width','height','title','loading','decoding','style','draggable'].includes(key)){ok=false;break}
    fields.set(key,m);offset=attrs.lastIndex;
   }
   const src=fields.get('src');value=src?.[2]??src?.[3];
   if(!ok||!value||!simpleLocalRaster(value))continue;
   const current=resolveLocalPath(path,value);
   if(!graph.map.has(current))continue;
   imagePath=current;const q=src[0].search(/["']/);if(q<0)continue;
   start=match.index+match[1].length+1+src.index+q+1;end=start+value.length;
   if(raw.slice(start,end)!==value)continue;
  }
  if(entries.length>=500)throw Error('本页可核图文过多，请改用静态转换或原网页工具。');
  const no=entries.length;
  const slash=/\/\s*>$/.exec(match[0]),point=slash?match.index+slash.index:at-1;
  entries.push({no,tag,start,end,value,imagePath});
  adds.push({point,part:' '+attr+'="'+no+'"'});
 }
 let annotated=raw;
 for(const {point,part} of adds.reverse())annotated=annotated.slice(0,point)+part+annotated.slice(point);
 const probe=nodeOf(annotated),targetMap=new Map();
 for(const el of probe.querySelectorAll('['+attr+']')){
  const key=el.getAttribute(attr),candidate=entries[+key];
  if(String(candidate?.no)!==key||targetMap.has(key))throw Error('无法唯一定位本页图文。');
  el.removeAttribute(attr);
  if(candidate.tag!==el.localName||el.namespaceURI!=='http://www.w3.org/1999/xhtml'||
     el.closest('picture,template,script,textarea,noscript,form,iframe,object,svg,[contenteditable]'))continue;
  if(sourceHeadingTag(el.localName)&&!standaloneSourceHeading(el))continue;
   if(el.localName==='img'&&el.getAttribute('src')!==candidate.value||
     pureSourceTextTag(el.localName)&&(el.children.length||el.textContent!==candidate.value))continue;
  if(el.localName==='img'&&hasOriginalRetouchMask(el))candidate.originalMask=true;
  targetMap.set(key,candidate);
 }
 if(!base.isEqualNode(probe))throw Error('网页结构不规则，无法把选择安全对回原文件。');
 if(!targetMap.size)throw new EmptyRetouchPage(base);
 return {path,raw,annotated,attr,targets:targetMap,changes:new Map()};
}
function outputHTML(session){
 const edits=[...session.changes].map(([id,v])=>({...session.targets.get(id),...v})).sort((a,b)=>b.start-a.start);
 let result=session.raw,last=session.raw.length;
 for(const e of edits){
  if(!Number.isInteger(e.start)||e.start<0||e.end<=e.start||e.end>last)throw Error('修改位置无法确认。');
  result=result.slice(0,e.start)+e.literal+result.slice(e.end);last=e.start;
 }
 return encode.encode(result)
}
async function readPng(file){
 if(!file||file.size<33||file.size>8*MiB)throw Error('请选择不超过 8 MB 的 PNG 图片。');
 const bytes=new Uint8Array(await file.arrayBuffer()),info=new DataView(bytes.buffer);
 if(![137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n)||info.getUint32(8)!==13||info.getUint32(12)!==0x49484452)
  throw Error('这不是可读取的 PNG 图片。');
 const w=info.getUint32(16),h=info.getUint32(20);
 if(!w||!h||w>8192||h>8192||w*h>16e6)throw Error('PNG 尺寸超出 1600 万像素的安全范围。');
 const blob=new Blob([bytes],{type:'image/png'}),decoded=await createImageBitmap(blob);
 try{if(decoded.width!==w||decoded.height!==h)throw Error('PNG 尺寸不一致。');}finally{decoded.close();}
 const url=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=no;reader.readAsDataURL(blob)});
 return {bytes,url};
}
function freshImagePath(graph,session,original){
 const base=original.slice(0,original.lastIndexOf('/')+1),leaf=original.split('/').at(-1);
 const name=leaf.replace(/\.[^.]+$/,'').replace(/[^a-z0-9_-]+/gi,'-').slice(0,80)||'image';
 const taken=new Set([...session.changes.values()].flatMap(v=>v.newPath?[v.newPath.toLowerCase()]:[]));
 for(let i=0;i<500;i++){
  const p=base+name+'-edited'+(i?'-'+(i+1):'')+'.png',key=p.normalize('NFC').toLowerCase();
  if(!graph.known.has(key)&&!taken.has(key))return p;
 }
 throw Error('无法为新图片分配无冲突的路径。');
}
function relativeAsset(page,file){
 const start=page.split('/').slice(0,-1),end=file.split('/');
 while(start.length&&start[0]===end[0]){start.shift();end.shift()}
 return '../'.repeat(start.length)+end.map(encodeURIComponent).join('/');
}

export function openSourceRetouch(owner,{modal,dialog,dialogHead,download}){
 const graph=sourceGraph(owner.files);
 dialog(dialogHead('保留原站，只改图文')+
 '<div class="sourceRetouch"><div class="sourceRetouchBar"><label>只修改这一页 <select aria-label="要修改的网页" id="sourceRetouchPage"></select></label>'+
 '<span>静态预览不加载原站脚本、外部资源或交互</span></div>'+
 '<div class="sourceRetouchWork"><div class="sourceRetouchViewport"><iframe id="sourceRetouchFrame" title="本地网页静态预览" sandbox="allow-same-origin" referrerpolicy="no-referrer"></iframe></div>'+
 '<aside><label>可修改的图文 <select aria-label="要修改的图文" id="sourceRetouchTarget"></select></label>'+
 '<label id="sourceRetouchTextLabel" hidden><span id="sourceRetouchTextKind">纯文字段落</span><textarea id="sourceRetouchText" maxlength="4000" rows="7"></textarea></label>'+
 '<button type="button" class="outline" id="sourceRetouchPhoto" hidden>换成 PNG…</button>'+
 '<input type="file" accept=".png,image/png" id="sourceRetouchFile" hidden>'+
 '<button type="button" class="outline" id="sourceRetouchUndo" hidden>取消这一处修改</button>'+
 '<p id="sourceRetouchNotice" role="status">正在检查本地网页…</p></aside></div>'+
 '<footer><button type="button" class="outline" data-a="cancel">关闭</button>'+
 '<button type="button" class="primary" id="sourceRetouchExport" disabled>另存新网站 ZIP</button></footer></div>',true);
 modal.setAttribute('aria-label','保留原站，只改图文');
 modal.classList.add('source-retouch-shell');
 const ui=modal.querySelector('.sourceRetouch'),q=s=>ui.querySelector(s);
 const pagePick=q('#sourceRetouchPage'),targets=q('#sourceRetouchTarget'),frame=q('#sourceRetouchFrame');
 const text=q('#sourceRetouchText'),textLabel=q('#sourceRetouchTextLabel'),textKind=q('#sourceRetouchTextKind'),pic=q('#sourceRetouchPhoto'),file=q('#sourceRetouchFile');
 const output=q('#sourceRetouchExport'),undo=q('#sourceRetouchUndo'),hint=q('#sourceRetouchNotice'),work=q('.sourceRetouchWork');
 const active=()=>modal.open&&modal.contains(ui);
 const state=(message)=>hint.textContent=message;
 const readyNotice='只改所选图文。原网页文件及其它页面保持不变。',maskNotice='预览省略了原裁切，请打开网站副本核对';
 function omittedMask(r,node){
  if(!r?.originalMask||!nativeRetouchImageWrap(node?.parentElement))return false;
  const style=node.ownerDocument.defaultView?.getComputedStyle(node.parentElement);
  return style?.maskImage==='none'&&style.clipPath==='none';
 }
 const viewport=frame.parentElement,fitPreview=()=>{
  const bounds=viewport.getBoundingClientRect(),scale=Math.min(1,bounds.width/1440);
  if(!scale||!bounds.height)return;
  frame.style.width='1440px';frame.style.height=Math.floor(bounds.height/scale)+'px';frame.style.transform='scale('+scale+')';
 };
 const resize=new ResizeObserver(fitPreview);resize.observe(viewport);fitPreview();
 const dispose=()=>{if(!active()){resize.disconnect();modal.removeEventListener('close',dispose)}};modal.addEventListener('close',dispose);
 const option=(box,value,label)=>{const e=document.createElement('option');e.value=value;e.textContent=label;box.append(e)};
 for(const p of graph.pages)option(pagePick,p,p);
 const from=graph.pages.filter(p=>graph.map.get(p).name===owner.requestedHTML);
 if(from.length===1)pagePick.value=from[0];
 let version=0,session=null,selected='',mounted=new Map(),busy=false,checkingImage=false;
 function refresh(){
  const n=session?.changes.size||0;
  output.disabled=busy||checkingImage||n===0;pagePick.disabled=busy||checkingImage||n!==0;pic.disabled=busy||checkingImage;undo.disabled=busy||checkingImage;undo.hidden=!session?.changes.has(selected);
 }
 function selection(key,scroll=false){
  const node=mounted.get(key),r=session?.targets.get(key);
  for(const item of mounted.values())item.style.outline='';
  selected=node&&r?key:'';
  targets.value=selected;
  textLabel.hidden=!(pureSourceTextTag(r?.tag)&&node);pic.hidden=!(r?.tag==='img'&&node);
  if(!busy&&!checkingImage){
   if(omittedMask(r,node))state(maskNotice);
   else if(hint.textContent===maskNotice)state(readyNotice);
  }
  if(!selected){refresh();return}
  node.style.outline='2px solid #b8b8b8';
  if(scroll)node.scrollIntoView({block:'nearest'});
  if(pureSourceTextTag(r.tag)){
   textKind.textContent=sourceHeadingTag(r.tag)?'标题文字':'纯文字段落';
   text.value=session.changes.get(key)?.value??r.value
  }
  refresh();
 }
 const describe=r=>r.tag==='img'?'图片 · '+r.imagePath:(sourceHeadingTag(r.tag)?'标题 · ':'文字 · ')+r.value.replace(/\s+/g,' ').slice(0,44);
 async function load(){
  const now=++version,chosen=pagePick.value;work.classList.remove('legacyHybridEmpty');
  frame.onload=null;frame.removeAttribute('srcdoc');session=null;mounted=new Map();busy=true;checkingImage=false;
  targets.replaceChildren();option(targets,'','点预览图文，或在这里选');targets.disabled=true;selection('');
  state('正在读取并隔离预览…');
  try{
   const file=graph.map.get(chosen);
   if(!file||file.size>2*MiB)throw Error('页面超过 2 MB，或文件不可读。');
   const raw=utf8.decode(await file.arrayBuffer()),next=locateSource(raw,chosen,graph);
   const {previewHTML}=await importHTMLFolder(owner.files,{sourcePreview:{path:chosen,html:next.annotated,marker:next.attr}});
   if(!active()||now!==version)return;
   frame.onload=()=>{
    if(!active()||now!==version||!frame.contentDocument?.querySelector('meta[http-equiv="Content-Security-Policy"]'))return;
    frame.onload=null;
    session=next;busy=false;
    const doc=frame.contentDocument;
    for(const node of doc.querySelectorAll('['+next.attr+']')){
     const key=node.getAttribute(next.attr),target=next.targets.get(key);
     if(!target||node.localName!==target.tag||mounted.has(key))continue;
     mounted.set(key,node);option(targets,key,describe(target));node.style.cursor='pointer';
    }
    if(!mounted.size){session=null;state('预览没有可可靠定位的图文。没有生成副本。');refresh();return}
    targets.disabled=false;
    doc.addEventListener('click',e=>{
     e.preventDefault();
     if(!active()||now!==version)return;
     const node=e.target?.closest?.('['+next.attr+']');
     if(node)selection(node.getAttribute(next.attr));
    },true);
    state(readyNotice);refresh();
   };
   frame.srcdoc=previewHTML;
  }catch(e){
   if(!active()||now!==version)return;
   const oldHybrid=e instanceof EmptyRetouchPage&&e.hasLegacyRuntime&&await legacyHybridPageWarning(graph,chosen);
   if(!active()||now!==version)return;
   busy=false;
   if(oldHybrid){
    work.classList.add('legacyHybridEmpty');
    const heading=document.createElement('strong'),direction=document.createElement('span');
    heading.textContent='这是旧版发布网站';
    direction.textContent='此页依赖旧版 Webcraft 脚本，静态预览不会运行。网站 ZIP 不是工程；若保留了 .hstudio.json，请回旧工作台使用「恢复 JSON 工程备份」。素材目录内的独立图片可直接取用。';
    hint.replaceChildren(heading,direction)
   }else state(e.message||'无法安全打开此页');
   refresh()
  }
 }
 pagePick.onchange=load;targets.onchange=()=>selection(targets.value,true);
 text.oninput=()=>{
  const id=selected,r=session?.targets.get(id),node=mounted.get(id);
  if(!r||!pureSourceTextTag(r.tag)||!node||busy)return;
  const value=text.value; if(value===r.value)session.changes.delete(id); else session.changes.set(id,{value,literal:escapeText(value)});
  node.textContent=value;refresh();
 };
 pic.onclick=()=>file.click();
 file.onchange=async()=>{
  const img=file.files[0],id=selected,prev=session,r=prev?.targets.get(id),node=mounted.get(id);
  file.value='';if(!img||!r||r.tag!=='img'||!node||busy||checkingImage)return;
  checkingImage=true;state('正在检查 PNG…');refresh();
  try{
   const p=await readPng(img);
   if(!active()||session!==prev||busy)return;
   const newPath=prev.changes.get(id)?.newPath??freshImagePath(graph,prev,r.imagePath);
   const literal=relativeAsset(prev.path,newPath);
   prev.changes.set(id,{...p,newPath,literal,originalURL:prev.changes.get(id)?.originalURL??node.getAttribute('src')});
   node.setAttribute('src',p.url);
   state(selected===id&&omittedMask(r,node)?maskNotice:'新图会另存，不替换其它页面共用的原图。');refresh();
  }catch(e){if(active()&&session===prev)state(e.message||'无法读取图片，原图未变。')}
  finally{if(active()&&session===prev){checkingImage=false;refresh()}}
 };
 undo.onclick=()=>{
  const old=session?.changes.get(selected),r=session?.targets.get(selected),node=mounted.get(selected);
  if(!old||!r||!node||busy)return;
  if(r.tag==='img'){if(old.originalURL)node.setAttribute('src',old.originalURL);else node.removeAttribute('src')}
  else node.textContent=r.value;
  session.changes.delete(selected);selection(selected);
 };
 output.onclick=async()=>{
  if(!session?.changes.size||busy||checkingImage)return;
  const current=session;busy=true;refresh();state('正在创建独立网站副本…');
  try{
   const results=Object.create(null),pageBytes=outputHTML(current);
   for(const [path,file] of graph.map)results[path]=path===current.path?pageBytes:new Uint8Array(await file.arrayBuffer());
   for(const v of current.changes.values())if(v.newPath)results[v.newPath]=v.bytes;
   if(Object.values(results).reduce((sum,b)=>sum+b.byteLength,0)>40*MiB)throw Error('另存的网站超过 40 MB。');
   if(!active()||session!==current)return;
    const required=[...current.changes.values()].flatMap(v=>v.newPath?[v.newPath]:[]);
    const review=siteOutputReview.audit(results,{mode:'source',required});
    if(review.blockers.length){state(siteOutputReview.failure(review));return}
   const bytes=fflate.zipSync(results,{level:3});
   download(new Blob([bytes],{type:'application/zip'}),graph.root+'-新副本.zip');
    state('原站副本 ZIP 已生成 · 尚未发布。原文件未变。'+siteOutputReview.feedback(review).join(' '));
  }catch(e){if(active())state(e.message||'未能创建 ZIP，原文件未变。')}
  finally{busy=false;refresh()}
 };
 load();
}
