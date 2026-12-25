import {newProject,newPage,createNode,uid,cleanStyle,validateProject} from './static-import-model.js';

// A folder is a closed resource root. Never fetch a missing or external reference.
export function resolveLocalPath(base,reference){
 let ref=String(reference||'').trim();
 if(!ref||/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(ref))return null;
 try{ref=decodeURIComponent(ref.split(/[?#]/)[0]);}catch{return null;}
 if(ref==='')return base;
 if(/[\x00-\x1f]/.test(ref))return null;
 const parts=ref.startsWith('/')?[]:base.split('/').slice(0,-1);
 for(const part of ref.replaceAll('\\','/').split('/')){if(!part||part==='.')continue;if(part==='..'){if(!parts.length)return null;parts.pop();}else parts.push(part);}
 return parts.join('/');
}
export function planPages(paths){
 const sorted=[...paths].filter(p=>!p.split('/').some(part=>part.startsWith('.')||['node_modules','__MACOSX'].includes(part))).sort((a,b)=>a.localeCompare(b));
 const entry=sorted.find(p=>/^index\.html?$/i.test(p))||sorted.find(p=>/(^|\/)index\.html?$/i.test(p))||sorted[0];
 const used=new Set();return [entry,...sorted.filter(p=>p!==entry)].filter(Boolean).map((source,index)=>{
  const stem=source.replace(/\.html?$/i,'').replace(/[^a-z0-9_-]+/gi,'-').replace(/^[^a-z0-9]+|-+$/gi,'').toLowerCase()||'page';
  let name=index===0?'index':stem;let suffix=1;while(used.has(name+'.html'))name=stem+'-'+suffix++;
  used.add(name+'.html');return {source,path:name+'.html'};
 });
}
// Template parsing intentionally ignores html/body attributes. Read only their tag tokens;
// quoted '>' and raw-text elements must not be mistaken for a body opening tag.
export function rootAttributeSources(html){
 const result={},tokens=/<!--[\s\S]*?-->|<\/?([a-z][\w:-]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;let token;
 while((token=tokens.exec(html))){const tag=token[1]?.toLowerCase();if(!tag||token[0].startsWith('</'))continue;
  if(['script','style','title','textarea','template','noscript'].includes(tag)){const end=new RegExp(`</${tag}\\s*>`,'gi');end.lastIndex=tokens.lastIndex;const match=end.exec(html);if(match)tokens.lastIndex=end.lastIndex;continue;}
  if((tag==='html'||tag==='body')&&result[tag]===undefined)result[tag]=token[2];
 }return result;
}
const allowed=new Set('div section article main header footer nav aside p span a button b strong em i u s small sub sup br hr h1 h2 h3 h4 h5 h6 ul ol li dl dt dd blockquote pre code figure figcaption img table thead tbody tfoot tr th td col colgroup caption details summary center font label'.split(' '));
const discard=new Set('script iframe frame frameset object embed canvas video audio source track input textarea select noscript template base meta link style head title form'.split(' '));
const safeNativeSVG=new Set('svg defs path linearGradient radialGradient stop'.toLowerCase().split(' '));
// Adapt only the prototype exporter's normalized inline path paint.
// Rebuild from typed tokens; nothing from the imported DOM is mounted as SVG.
const svgInk=v=>typeof v==='string'&&/^(?:#[a-f0-9]{6}|none)$/i.test(v);
const svgNumber=(v,lo,hi)=>typeof v==='string'&&/^-?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i.test(v)&&Number.isFinite(+v)&&+v>=lo&&+v<=hi;
const svgAttr=(el,k,lo,hi)=>{const v=el.getAttribute(k);if(!svgNumber(v,lo,hi))throw Error('向量参数超限');return +v};
async function normalizedPaintImage(node){
 const w=Math.max(1,Math.min(2048,Math.round(node.getBoundingClientRect().width*1.5))),
       h=Math.max(1,Math.min(2048,Math.round(node.getBoundingClientRect().height*1.5)));
 if(w*h>3.5e6)throw Error('向量尺寸超限');
 const list=[...node.querySelectorAll('svg')];
 if(!list.length||list.length>16)throw Error('向量层超限');
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d');
 for(const svg of list){
  if(svg.getAttribute('viewBox')!=='0 0 1000 1000'||[...svg.children].some(t=>!['defs','path'].includes(t.localName)))throw Error('不是受支持的标准化路径');
  const p=svg.querySelector(':scope > path');
  if(!p||svg.querySelectorAll('path').length!==1)throw Error('不是单闭合路径');
  const bins=svg.querySelector(':scope > defs');
  const tokens=p.getAttribute('d')?.match(/[MLCZ]|[-+]?(?:\d*\.)?\d+/g);
  if(!tokens||tokens.join('')!==p.getAttribute('d').replace(/[\s,]/g,''))throw Error('向量命令不支持');
  const commands=[];
  for(let i=0;i<tokens.length;){
   const type=tokens[i++],take=({M:2,L:2,C:6,Z:0})[type];if(take===undefined)throw Error('向量命令不支持');
   commands.push({type,values:tokens.slice(i,i+=take).map(Number)})
  }
  if(commands.at(-1)?.type!=='Z')throw Error('尚不支持转换开放 SVG 路径。');
  const d=globalThis.pathGeometry({commands});
  let fill=p.getAttribute('data-safe-fill'),defs='';
  if(!svgInk(fill)){
   const ref=fill?.match(/^url\(#([a-z][a-z0-9-]{0,75})\)$/i)?.[1];
   if(!ref||!bins||bins.children.length!==1)throw Error('向量填色不支持');
   const g=bins.firstElementChild, type=g.localName;
   if(g.id!==ref||!['linearGradient','radialGradient'].includes(type)||g.children.length<2||g.children.length>10)throw Error('向量渐变不支持');
   const keys=type==='linearGradient'?['x1','x2','y1','y2']:['cx','cy','r'];
   const attrs=keys.map(k=>g.hasAttribute(k)?' '+k+'="'+svgAttr(g,k,-4,5)+'"':'').join('');
   const stops=[...g.children].map(t=>{
    const color=t.getAttribute('stop-color');if(t.localName!=='stop'||!svgInk(color)||color==='none')throw Error('向量色标不支持');
    const alpha=t.hasAttribute('stop-opacity')?svgAttr(t,'stop-opacity',0,1):1;
    return '<stop offset="'+svgAttr(t,'offset',0,1)+'" stop-color="'+color+'" stop-opacity="'+alpha+'"/>'
   }).join('');
   defs='<defs><'+type+' id="local"'+attrs+'>'+stops+'</'+type+'></defs>';fill='url(#local)'
  }
  const ink=p.getAttribute('data-safe-stroke');
  if(!svgInk(ink))throw Error('向量描边不支持');
  const cap=p.getAttribute('stroke-linecap'),join=p.getAttribute('stroke-linejoin'),dash=p.getAttribute('stroke-dasharray')||'';
  if(!['round','square','butt'].includes(cap)||!['round','bevel','miter'].includes(join)||!/^(?:\d{1,5}(?: \d{1,5}){0,7})?$/.test(dash))throw Error('向量描边不支持');
  const pen=svgAttr(p,'stroke-width',0,100);
  const xml='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" preserveAspectRatio="none" width="'+w+'" height="'+h+'">'+defs+
    '<path d="'+d+'" vector-effect="non-scaling-stroke" fill="'+fill+'" stroke="'+ink+'" stroke-width="'+pen*1.5+'" stroke-linecap="'+cap+'" stroke-linejoin="'+join+'" stroke-dasharray="'+dash+'"/></svg>';
  const image=new Image();image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);await image.decode();
  const layer=svg.parentElement!==node?svg.parentElement:null;
  ctx.globalAlpha=layer&&svgNumber(layer.style.opacity,0,1)?Number(layer.style.opacity):1;
  const mode=layer?.style.mixBlendMode;ctx.globalCompositeOperation=['multiply','screen','overlay','soft-light','difference'].includes(mode)?mode:'source-over';
  ctx.drawImage(image,0,0,w,h)
 }
 return {data:canvas.toDataURL('image/png'),width:w,height:h}
}


const blockSelector='div,section,article,main,header,footer,nav,aside,p,h1,h2,h3,h4,h5,h6,ul,ol,li,table,figure,img,svg,hr,details';
const imageType=path=>/\.jpe?g$/i.test(path)?'image/jpeg':/\.gif$/i.test(path)?'image/gif':/\.webp$/i.test(path)?'image/webp':'image/png';
const bounded=(v,min,max)=>Math.min(max,Math.max(min,v));
const number=v=>Number.parseFloat(v)||0;
function textOf(el){return (el.innerText||el.textContent||'').replace(/\r/g,'').trim();}
function readableStyle(value,fallback){try{return cleanStyle(value);}catch{return fallback;}}
function colorHex(value){const rgb=value.match(/^rgba?\(\s*(\d+)[, ]+\s*(\d+)[, ]+\s*(\d+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/);return rgb&&(!rgb[4]||Number(rgb[4])===1)?'#'+rgb.slice(1,4).map(n=>Number(n).toString(16).padStart(2,'0')).join(''):value;}
function fileData(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file);});}
async function fileText(file){
 const bytes=await file.arrayBuffer(),head=new TextDecoder().decode(bytes.slice(0,2048));const charset=head.match(/charset\s*=\s*["']?([a-z0-9_-]+)/i)?.[1]||'utf-8';
 try{return new TextDecoder(charset).decode(bytes);}catch{return new TextDecoder().decode(bytes);}
}
async function rasterSvg(file){
 const doc=new DOMParser().parseFromString(await file.text(),'image/svg+xml');
 if(doc.querySelector('parsererror')||doc.documentElement.localName!=='svg')throw new Error('无效 SVG');
 const safeTags=new Set('svg g defs linearGradient radialGradient stop path rect circle ellipse line polyline polygon text tspan clipPath mask filter feTurbulence feColorMatrix feComponentTransfer feFuncA feBlend feGaussianBlur'.split(' '));
 for(const el of [...doc.querySelectorAll('*')]){
  if(!safeTags.has(el.localName)){el.remove();continue;}
  for(const a of [...el.attributes])if(/^on/i.test(a.name)||/href/i.test(a.name)||(/url\s*\(/i.test(a.value)&&!/^(?:url\(#[a-zA-Z0-9_-]+\))$/.test(a.value))||a.name==='style')el.removeAttribute(a.name);
 }
 const source='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(doc));
 const image=new Image();image.src=source;await image.decode();
 const canvas=document.createElement('canvas');canvas.width=bounded(image.naturalWidth||800,1,2048);canvas.height=bounded(image.naturalHeight||600,1,2048);canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/png');
}

export async function importHTMLFolder(fileList,{width=960,nativeView=0,keepNativeEmptyFrames=false,runScripts=false,sourcePreview=null,onProgress=()=>{}}={}){
 const files=Array.from(fileList);if(!files.length)throw new Error('未选择文件夹');
 if(files.length>1000||files.reduce((sum,f)=>sum+f.size,0)>30*1024*1024)throw new Error('最多选 1000 个文件，合计不超过 30 MB。');
 if(!Number.isFinite(width)||width<240||width>2400)throw new Error('导入宽度需在 240–2400 px 之间');
 const root=files[0].webkitRelativePath?.split('/')[0]||'HTML 网站';
 const map=new Map();for(const f of files){const k=(f.webkitRelativePath||f.name).replaceAll('\\','/').split('/').slice(f.webkitRelativePath?1:0).join('/');if(!k||k.split('/').some(bit=>!bit||bit==='.'||bit==='..')||/[:\u0000-\u001f\u007f]/u.test(k)||map.has(k))throw Error('文件夹中的资源路径或同名文件无法唯一识别');map.set(k,f)}
 const pages=sourcePreview?(map.has(sourcePreview.path)&&/\.html?$/i.test(sourcePreview.path)?[{source:sourcePreview.path,path:sourcePreview.path}]:[]):planPages([...map.keys()].filter(p=>/\.html?$/i.test(p)));if(!pages.length)throw new Error('文件夹中没有 .html 或 .htm 页面。');if(pages.length>20)throw new Error('最多导入 20 个 HTML 页面，请选择更小的站点文件夹。');
 const warnings=new Set(),project=newProject(root+'（HTML 导入）');project.pages=[];
 const assetCache=new Map(),anchors=new Map(),pendingLinks=[];let totalData=0;
 const warn=message=>warnings.add(message);
 async function asset(reference,base){
  let key=reference?.startsWith('data:image/')?reference:resolveLocalPath(base,reference);
  if(!key){warn(`外部或无效图片未导入：${String(reference).slice(0,100)}`);return null;}
  if(assetCache.has(key))return assetCache.get(key);
  const task=(async()=>{
   try{
    let data,type,name;
    if(key.startsWith('data:')){if(!/^data:image\/(png|jpeg|gif|webp);base64,[a-zA-Z0-9+/=]+$/.test(key)||key.length>14e6)throw new Error('不支持的内嵌图片');data=key;type=key.slice(5,key.indexOf(';'));name='内嵌图片';}
    else{const file=map.get(key);if(!file)throw new Error('文件缺失');if(file.size>10*1024*1024)throw new Error('超过 10 MB');name=key.split('/').pop();if(/\.svg$/i.test(key)){type='image/png';data=await rasterSvg(file);}else{if(!/\.(png|jpe?g|gif|webp)$/i.test(key))throw new Error('图片类型不支持');type=imageType(key);data=await fileData(new Blob([file],{type}));}}
    const image=new Image();image.src=data;await image.decode();
    if(project.assets.length>=60||totalData+data.length>18e6)throw new Error('项目素材数量或总大小超限');
    const a={id:uid(),name,type,data,width:image.naturalWidth,height:image.naturalHeight,size:Math.ceil(data.split(',')[1].length*.75)};totalData+=data.length;project.assets.push(a);assetCache.set(data,Promise.resolve(a));return a;
   }catch(error){warn(`图片未导入：${key.slice(0,100)}（${error.message}）`);return null;}
  })();assetCache.set(key,task);return task;
 }
 async function cssText(source,base,seen=new Set()){
  let css=source;const imports=[...css.matchAll(/@import\s+(?:url\(\s*)?["']([^"']+)["']\s*\)?\s*([^;]*);/gi)];
  for(const match of imports){const path=resolveLocalPath(base,match[1]);let replacement='';if(path&&map.has(path)&&!seen.has(path)&&seen.size<8){const next=new Set(seen);next.add(path);replacement=await cssText(await fileText(map.get(path)),path,next);if(match[2].trim())replacement=`@media ${match[2]}{${replacement}}`;}else warn(`CSS 导入未加载：${match[1]}`);css=css.replace(match[0],replacement);}
  const urls=[...css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/gi)];
  for(const match of urls){const ref=(match[1]??match[2]??match[3]).trim();if(ref.startsWith('#'))continue;const a=await asset(ref,base);css=css.replace(match[0],a?`url("${a.data}")`:'none');}
  // Escape only a raw-text closing tag when serializing into srcdoc. CSS combinators stay intact.
  return css.replace(/<\/style/gi,'<\\/style');
 }
 for(const [pageIndex,plan]of pages.entries()){
  onProgress(`正在转换 ${pageIndex+1}/${pages.length}：${plan.source}`);
  const file=map.get(plan.source);if(file.size>2*1024*1024)throw new Error(`${plan.source} 超过 2 MB 页面限制`);
  const html=sourcePreview?sourcePreview.html:await fileText(file),template=document.createElement('template');template.innerHTML=html;
  if(template.content.querySelector('script')&&!runScripts)warn('检测到原站脚本：默认离线静态模式不运行 JS。如为 React / Vue 动态页面，可勾选「启用 JS 运行快照」重新导入。');
  if(template.content.querySelectorAll('*').length>6000)throw new Error(`${plan.source} 元素过多（最多 6000）`);
  const page=newPage(template.content.querySelector('title')?.textContent?.trim().slice(0,100)||plan.source,plan.path);page.width=width;page.title=page.name;page.description=template.content.querySelector('meta[name="description"]')?.getAttribute('content')||'';
  const doc=document.implementation.createHTMLDocument(page.title);
  const blobUrls=[];
  if(!runScripts){
   const csp=doc.createElement('meta');csp.httpEquiv='Content-Security-Policy';csp.content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; connect-src 'none'; object-src 'none'";doc.head.prepend(csp);
  }
  const nativeClass='view'+nativeView,importNative=!sourcePreview&&!runScripts&&template.content.querySelector('main.web.'+nativeClass);
  for(const [tag,attrs]of Object.entries(rootAttributeSources(html))){const holder=document.createElement('template');holder.innerHTML='<div'+attrs+'></div>';const source=holder.content.firstElementChild,target=tag==='body'?doc.body:doc.documentElement;if(!source)continue;for(const name of ['class','id','lang','dir'])if(source.hasAttribute(name))target.setAttribute(name,source.getAttribute(name));if(source.hasAttribute('style'))target.setAttribute('style',await cssText(source.getAttribute('style'),plan.source));if(source.hasAttribute('bgcolor'))target.style.backgroundColor=source.getAttribute('bgcolor');if(source.hasAttribute('background')){const a=await asset(source.getAttribute('background'),plan.source);if(a)target.style.backgroundImage=`url("${a.data}")`;}if([...source.attributes].some(a=>/^on/i.test(a.name)))warn('已移除内联事件和脚本；导入不会运行原网页 JavaScript。');}
  for(const source of template.content.querySelectorAll('style,link[rel~="stylesheet"]')){
   let css='';if(source.localName==='style')css=await cssText(source.textContent,plan.source);else{const ref=resolveLocalPath(plan.source,source.getAttribute('href'));if(ref&&map.has(ref)){if(map.get(ref).size>1024*1024)throw new Error('单个 CSS 文件最多 1 MB');css=await cssText(await fileText(map.get(ref)),ref,new Set([ref]));}else warn(`样式表未加载：${source.getAttribute('href')}`);}
   const style=doc.createElement('style');style.textContent=(source.media?`@media ${source.media}{${css}}`:css).replace(/<\/style/gi,'<\\/style');doc.head.append(style);
  }
  const still=doc.createElement('style');still.textContent='*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}html{scroll-behavior:auto!important}';doc.head.append(still);
  async function copy(source,parent){
   for(const node of source.childNodes){
    if(node.nodeType===3){parent.append(doc.createTextNode(node.textContent));continue;}if(node.nodeType!==1)continue;
    const tag=node.localName;if(importNative&&tag==='main'&&node.matches('main.web:not(.'+nativeClass+')'))continue;if(discard.has(tag)){if(!['style','link','meta','title','head'].includes(tag))warn(`未转换交互或嵌入元素：<${tag}>`);continue;}
    if(tag==='html'||tag==='body'){if(tag==='body'){for(const name of ['class','id'])if(node.hasAttribute(name))parent.setAttribute(name,node.getAttribute(name));if(node.hasAttribute('style'))parent.setAttribute('style',await cssText(node.getAttribute('style'),plan.source));}await copy(node,parent);continue;}
    if(node.namespaceURI==='http://www.w3.org/2000/svg'){
 if(node.closest('.object.path')){
  if(!safeNativeSVG.has(tag.toLowerCase())){warn('不支持的内嵌向量已跳过。');continue}
  const el=doc.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const name of ['id','viewBox','preserveAspectRatio','d','fill','stroke','stroke-width','stroke-linecap','stroke-linejoin','stroke-dasharray','x1','x2','y1','y2','cx','cy','r','offset','stop-color','stop-opacity'])if(node.hasAttribute(name))el.setAttribute(name,node.getAttribute(name));
  if(tag==='svg')el.setAttribute('visibility','hidden');
  if(tag==='path'){el.setAttribute('data-safe-fill',el.getAttribute('fill')||'none');el.setAttribute('fill','none');el.setAttribute('data-safe-stroke',el.getAttribute('stroke')||'none');el.setAttribute('stroke','none');}
  parent.append(el);await copy(node,el);continue
 }
 const safeExtSvg=new Set(['svg','g','defs','lineargradient','radialgradient','stop','path','rect','circle','ellipse','line','polyline','polygon','clippath']);
 if(!safeExtSvg.has(tag.toLowerCase()))continue;
 const el=doc.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const a of node.attributes){
  const nm=a.name.toLowerCase();
  if(/^on/i.test(nm)||/href/i.test(nm)||nm==='style')continue;
  if(['width','height','viewbox','preserveaspectratio','d','fill','fill-rule','clip-rule','fill-opacity','stroke','stroke-width','stroke-linecap','stroke-linejoin','stroke-dasharray','stroke-opacity','opacity','transform','x','y','x1','x2','y1','y2','cx','cy','r','rx','ry','points','offset','stop-color','stop-opacity','class','id'].includes(nm))el.setAttribute(a.name,a.value);
 }
 parent.append(el);await copy(node,el);continue
}
if(!allowed.has(tag)){await copy(node,parent);continue;}
    const el=doc.createElement(tag);
    for(const a of node.attributes){if(/^on/i.test(a.name)){warn('已移除内联事件和脚本；导入不会运行原网页 JavaScript。');continue;}if(['id','class','title','alt','width','height','colspan','rowspan','open','align','dir','lang','color','size','face','hidden'].includes(a.name)||/^(data-|aria-)/.test(a.name))el.setAttribute(a.name,a.value);}
    // Internal resource/link metadata must never be accepted from imported attributes.
    delete el.dataset.assetId;delete el.dataset.originalHref;
    if(node.hasAttribute('style'))el.setAttribute('style',await cssText(node.getAttribute('style'),plan.source));
    if(!sourcePreview&&tag==='a')el.dataset.originalHref=node.getAttribute('href')||'#';
    if(tag==='img'){const a=await asset(node.getAttribute('src'),plan.source);if(a){el.src=a.data;el.dataset.assetId=a.id;}else{el.alt=node.alt||'图片缺失';el.style.minWidth='100px';el.style.minHeight='60px';}if(node.hasAttribute('srcset'))warn('响应式图片 srcset 已使用 src 静态图片替代。');}
    parent.append(el);await copy(node,el);
   }
  }
  let srcdocHtml='';
  if(runScripts&&!sourcePreview){
   // Opt-in SPA / React / Vue Hydration Sandbox: rewrite local folder assets to Blob URLs & allow scripts to render DOM
   const dynDoc=new DOMParser().parseFromString(html,'text/html');
   for(const s of [...dynDoc.querySelectorAll('link[rel~="stylesheet"][href]')]){
    const ref=resolveLocalPath(plan.source,s.getAttribute('href'));
    if(ref&&map.has(ref)){
     const css=await cssText(await fileText(map.get(ref)),ref,new Set([ref]));
     const st=dynDoc.createElement('style');st.textContent=css;s.replaceWith(st);
    }
   }
   for(const s of [...dynDoc.querySelectorAll('script[src]')]){
    const ref=resolveLocalPath(plan.source,s.getAttribute('src'));
    if(ref&&map.has(ref)){
     const u=URL.createObjectURL(new Blob([await map.get(ref).arrayBuffer()],{type:'application/javascript'}));
     blobUrls.push(u);s.setAttribute('src',u);
    }
   }
   for(const im of [...dynDoc.querySelectorAll('img[src]')]){
    const a=await asset(im.getAttribute('src'),plan.source);
    if(a){im.setAttribute('src',a.data);im.dataset.assetId=a.id;}
   }
   srcdocHtml='<!doctype html>'+dynDoc.documentElement.outerHTML;
   warn('已启用本地沙箱运行页面脚本（支持 React / Vue 动态渲染），并仅保留最终静态视觉图层，不携带原站脚本。');
  }else{
   await copy(template.content,doc.body);
   if(sourcePreview)return {previewHTML:'<!doctype html>'+doc.documentElement.outerHTML};
   srcdocHtml='<!doctype html>'+doc.documentElement.outerHTML;
  }
  const frame=document.createElement('iframe');frame.setAttribute('sandbox',runScripts?'allow-scripts allow-same-origin':'allow-same-origin');frame.setAttribute('aria-hidden','true');frame.style.cssText=`position:fixed;left:-20000px;top:0;width:${width}px;height:1200px;border:0;opacity:0;pointer-events:none`;
  try{
   const ready=new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(new Error('静态页面渲染超时')),12000);frame.onload=()=>{clearTimeout(timeout);resolve();};});frame.srcdoc=srcdocHtml;document.body.append(frame);await ready;
   const rendered=frame.contentDocument,view=frame.contentWindow;
   if(runScripts){
    // Wait for React/Vue hydration & DOM settle (debounce 350ms, cap 2.2s)
    await new Promise(resolve=>{
     let settle=setTimeout(done,450),cap=setTimeout(done,2200),obs=null;
     function done(){clearTimeout(settle);clearTimeout(cap);if(obs)obs.disconnect();resolve();}
     try{obs=new MutationObserver(()=>{clearTimeout(settle);settle=setTimeout(done,350);});obs.observe(rendered.body,{childList:true,subtree:true,attributes:true});}catch{done();}
    });
    // Tag hydrated <img> elements with local asset records
    for(const im of [...rendered.querySelectorAll('img[src]')]){
     if(im.dataset.assetId)continue;
     const a=await asset(im.getAttribute('src'),plan.source);
     if(a){im.src=a.data;im.dataset.assetId=a.id;}
    }
    for(const aEl of [...rendered.querySelectorAll('a[href]')])if(!aEl.dataset.originalHref)aEl.dataset.originalHref=aEl.getAttribute('href')||'#';
   }
   await Promise.all([...rendered.images].map(img=>img.decode().catch(()=>{})));
   const bodyStyle=view.getComputedStyle(rendered.body),htmlStyle=view.getComputedStyle(rendered.documentElement);
   page.background=colorHex(readableStyle(bodyStyle.backgroundColor!=='rgba(0, 0, 0, 0)'?bodyStyle.backgroundColor:htmlStyle.backgroundColor,'#ffffff'));if(page.background==='rgba(0, 0, 0, 0)')page.background='#ffffff';
   if(bodyStyle.backgroundImage!=='none'||htmlStyle.backgroundImage!=='none')warn('html/body 背景图片未转换；可在画布添加图片作为背景。');
   function parseBackdropBlur(css){
    const bf=css.backdropFilter||css.webkitBackdropFilter||'';
    const m=bf.match(/blur\(\s*([\d.]+)px\s*\)/i);
    return m?bounded(number(m[1]),0,60):0;
   }
   function styleOf(css){return {color:colorHex(readableStyle(css.color,'#222222')),background:readableStyle(css.backgroundImage!=='none'&&!css.backgroundImage.includes('url(')?css.backgroundImage:colorHex(css.backgroundColor),'transparent'),backdropBlur:parseBackdropBlur(css),fontSize:bounded(number(css.fontSize),1,300),fontFamily:readableStyle(css.fontFamily,'Arial, sans-serif'),fontWeight:css.fontWeight,fontStyle:css.fontStyle,textDecoration:css.textDecoration,lineHeight:css.lineHeight==='normal'?1.2:bounded(number(css.lineHeight)/Math.max(1,number(css.fontSize)),.1,10),letterSpacing:number(css.letterSpacing),borderWidth:number(css.borderTopWidth),borderColor:colorHex(readableStyle(css.borderTopColor,'transparent')),borderRadius:number(css.borderTopLeftRadius),padding:0,textAlign:css.textAlign,shadow:readableStyle(css.boxShadow,'none')};}
   function append(type,el,rect,values={}){
    if(page.nodes.length>=500)throw new Error(`${plan.source} 转换后超过 500 个图层，请拆分页面。`);
    const css=view.getComputedStyle(el),node=createNode(type,{x:bounded(Math.round(rect.x),-5000,12000),y:bounded(Math.round(rect.y),-5000,12000),w:bounded(Math.round(rect.width),1,5000),h:bounded(Math.ceil(rect.height),1,12000),opacity:Number(css.opacity),style:styleOf(css),...values});
    node.name=(el.id||type+' '+textOf(el).slice(0,18)||type).slice(0,100);page.nodes.push(node);if(el.id&&!anchors.has(plan.source+'#'+el.id))anchors.set(plan.source+'#'+el.id,node.id);return node;
   }
   const transparent=v=>v==='rgba(0, 0, 0, 0)'||v==='transparent';
   // Native exported reading sections may contain only positioned text and
   // therefore have no box height. Their geometry is not a drawing layer.
   // This test merely decides to visit an existing allowlisted child; it does
   // not trust an imported ID, mount markup, or approve a script/resource.
   function visibleNativeReadingChildren(el,css,rect){
    if(rect.width<.5||rect.height>=.5||el.localName!=='section'||!el.parentElement?.matches('main:not(.web)')||
       !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(el.getAttribute('data-text-frame')||'')||
       css.position!=='static'||css.contentVisibility!=='visible'||css.contain!=='none'||css.overflowX!=='visible'||css.overflowY!=='visible'||
       css.opacity!=='1'||css.transform!=='none'||css.clipPath!=='none'||css.maskImage!=='none'||css.filter!=='none'||
       !transparent(css.backgroundColor)||css.backgroundImage!=='none'||css.boxShadow!=='none'||
       [...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))return null;
    const children=[...el.children],paper=el.parentElement.getBoundingClientRect();
    if(!children.length||![paper.left,paper.top,paper.right,paper.bottom].every(Number.isFinite))return null;
    const valid=child=>{
     if(!child.matches('div.native,a.native')||child.children.length||!child.textContent.trim()||child.hidden)return false;
     const v=view.getComputedStyle(child),b=child.getBoundingClientRect();
     if(v.position!=='absolute'||v.display==='none'||v.visibility!=='visible'||Number(v.opacity)<=0||
        v.transform!=='none'||v.clipPath!=='none'||v.maskImage!=='none'||
        ![b.left,b.top,b.right,b.bottom,b.width,b.height].every(Number.isFinite)||b.width<.5||b.height<.5||
        b.left<paper.left-.1||b.top<paper.top-.1||b.right>paper.right+.1||b.bottom>paper.bottom+.1)return false;
     if(child.localName==='a'){
      const ref=child.dataset.originalHref?.split('#')[0],target=ref&&resolveLocalPath(plan.source,ref);
      if(!target||!pages.some(p=>p.source===target))return false;
     }
     return true;
    };
    return children.every(valid)?children:null
   }
   async function walk(el){
    const css=view.getComputedStyle(el);if(css.display==='none'||css.visibility==='hidden'||el.hidden)return;
    const rect=el.getBoundingClientRect();if(rect.width<.5||rect.height<.5){
     const children=visibleNativeReadingChildren(el,css,rect);
     if(children)for(const child of children)await walk(child);
     return
    }
    if(css.transform!=='none')warn('变换元素按当前可见边界转换，复杂旋转和透视可能不同。');if(css.position==='fixed'||css.position==='sticky')warn('fixed / sticky 已转换为静态画布位置。');
    for(const pseudo of ['::before','::after']){const content=view.getComputedStyle(el,pseudo).content;if(content&&content!=='none'&&content!=='normal')warn('伪元素装饰未转换；可在编辑器中补充。');}
    if(el.localName==='img'){
     if(el.dataset.assetId)append('image',el,rect,{assetId:el.dataset.assetId,text:el.alt||'导入图片',style:{...styleOf(css),objectFit:css.objectFit||'fill'}});else append('text',el,rect,{text:el.alt||'图片缺失'});return;
    }
    if(el.localName==='svg'&&el.namespaceURI==='http://www.w3.org/2000/svg'){
     try{
      const cloneSvg=el.cloneNode(true);
      cloneSvg.setAttribute('xmlns','http://www.w3.org/2000/svg');
      if(!cloneSvg.getAttribute('width'))cloneSvg.setAttribute('width',String(Math.max(16,Math.round(rect.width))));
      if(!cloneSvg.getAttribute('height'))cloneSvg.setAttribute('height',String(Math.max(16,Math.round(rect.height))));
      const svgText=new XMLSerializer().serializeToString(cloneSvg).replaceAll('currentColor',colorHex(css.color)||'#222222');
      const pngData=await rasterSvg(new Blob([svgText],{type:'image/svg+xml'}));
      if(project.assets.length<60&&totalData+pngData.length<=18e6){
       const a={id:uid(),name:'导入 SVG 图标',type:'image/png',data:pngData,width:Math.round(rect.width),height:Math.round(rect.height),size:Math.ceil(pngData.length*.75)};
       project.assets.push(a);totalData+=pngData.length;
       append('image',el,rect,{assetId:a.id,text:'导入 SVG 图标',style:{...styleOf(css),background:'transparent',borderWidth:0,borderRadius:0,objectFit:'contain'}});
      }
     }catch{warn('部分内嵌 SVG 图标未能转换。');}
     return;
    }
    if(el.matches('.object.path')&&el.querySelector('svg')){
 try{const raw=await normalizedPaintImage(el);if(project.assets.length>=60||totalData+raw.data.length>18e6)throw Error('素材上限');const a={id:uid(),name:'路径外观 · 可替换图像',type:'image/png',...raw};project.assets.push(a);totalData+=a.data.length;
 append('image',el,rect,{assetId:a.id,text:a.name,style:{...styleOf(css),background:'transparent',borderWidth:0,borderRadius:0,objectFit:'fill'}});warn('部分矢量外观作为独立可替换图片导入，不含原始锚点、效果层和蒙版。');
 }catch{warn('有不支持的矢量未转换，请与原网页核对。')}return
}
if(el.localName==='hr'){append('divider',el,rect);return;}
    const hasBlocks=el.querySelector(blockSelector),text=el.matches('.object.text')?Array.from(el.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent).join('').replace(/\r/g,'').trim()||textOf(el):textOf(el);
    if(!hasBlocks&&text){
     const link=el.localName==='a'?el:el.children.length===1&&el.firstElementChild.localName==='a'?el.firstElementChild:null;
     const n=append(link||el.localName==='button'?'button':/^h[1-6]$/.test(el.localName)?'heading':'text',el,rect,{text:text.slice(0,20000),href:'#',wrap:!['pre','nowrap'].includes(css.whiteSpace)});n.style.padding=number(css.paddingTop);for(const side of ['Top','Right','Bottom','Left'])n.style['padding'+side]=number(css['padding'+side]);
     if(link)pendingLinks.push({node:n,source:plan.source,href:link.dataset.originalHref||link.getAttribute('href')||'#'});if(el.children.length&&!link)warn('段落内混合字体与内嵌链接已合并为可编辑纯文本。');if(text.length>20000)warn('超过 20000 字符的文本图层已截断，请拆分长文。');return;
    }
    if(importNative&&el.matches('main.web.'+nativeClass)){
 if(!transparent(css.backgroundColor))page.background=colorHex(readableStyle(css.backgroundColor,'#ffffff'));
 if(css.backgroundImage!=='none')warn('画板背景中的复杂图案或渐变未恢复。');
 for(const child of el.children)await walk(child);return
}
const backgroundImage=css.backgroundImage.match(/url\(["']?(data:image\/[^"')]+)["']?\)/)?.[1];
    // The confirmed three-board format can include an empty transparent navigation frame.
    // Keep its exact measured box as a normal snapshot layer, not a restored component.
    const nativeEmptyFrame=keepNativeEmptyFrames&&el.localName==='div'&&el.matches('.object.frame')&&!el.firstChild&&el.parentElement?.matches('main.web.'+nativeClass);
    if(nativeEmptyFrame||!transparent(css.backgroundColor)||number(css.borderTopWidth)||css.boxShadow!=='none'||(css.backgroundImage!=='none'&&!backgroundImage)||el.id)append('container',el,rect);
    if(backgroundImage){const a=project.assets.find(a=>a.data===backgroundImage);if(a){const bg=append('image',el,rect,{assetId:a.id,text:'导入的背景图片'});bg.style.background='transparent';bg.style.borderWidth=0;warn('CSS 背景图片已转换为独立可编辑图片，平铺/裁切可能不同。');}}
    for(const child of el.childNodes){
     if(child.nodeType===1)await walk(child);
     else if(child.nodeType===3&&child.textContent.trim()){const range=rendered.createRange();range.selectNodeContents(child);const r=range.getBoundingClientRect();if(r.width&&r.height)append('text',el,r,{text:child.textContent.trim(),style:{...styleOf(css),background:'transparent',borderWidth:0,shadow:'none'}});}
    }
   }
   for(const child of rendered.body.children)await walk(child);
   for(const child of rendered.body.childNodes)if(child.nodeType===3&&child.textContent.trim()){const r=rendered.createRange();r.selectNodeContents(child);append('text',rendered.body,r.getBoundingClientRect(),{text:child.textContent.trim()});}
   const nativeMain=rendered.querySelector('main.web.'+nativeClass);page.height=bounded(Math.ceil(nativeMain?Math.max(nativeMain.offsetHeight,...page.nodes.map(n=>n.y+n.h)):Math.max(rendered.documentElement.scrollHeight,rendered.body.scrollHeight,...page.nodes.map(n=>n.y+n.h))),200,6900);
   if(rendered.documentElement.scrollWidth>width)warn('页面内容超出所选宽度；可调整画布宽度或重新指定导入宽度。');if(rendered.documentElement.scrollHeight>12000)warn('页面超出 12000px 的部分需要手动拆分。');
   if(!page.nodes.length)warn(`${plan.source} 没有可转换的静态内容；依赖 JavaScript 的页面需要先提供静态 HTML。`);
   project.pages.push(page);
  }finally{frame.remove();for(const u of blobUrls)try{URL.revokeObjectURL(u);}catch{}}
 }
 for(const {node,source,href}of pendingLinks){
  if(!href||href==='#'){node.href='#';continue;}
  if(/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)){warn('外部链接不会加入静态编辑副本。');continue;}
  const [fileRef,hash]=href.split('#'),path=fileRef?resolveLocalPath(source,fileRef):source;
  const folder=path?path+'/':'';const target=pages.find(p=>p.source===path||p.source===folder+'index.html'||p.source===folder+'index.htm');
  if(target){node.href=target.path;if(hash)warn('同页锚点未保留；跨页链接打开目标页顶部。');if(hash&&target.source===source)node.href='#';}else{node.href='#';if(href!=='#')warn(`无法定位的链接已禁用：${href}`);}
 }
 project.activePageId=project.pages[0].id;
 warn('导入按所选桌面宽度转换为自由画布；不保留原始 DOM、媒体查询、脚本交互和动画。');
 return {project:validateProject(project),report:{pages:project.pages.length,nodes:project.pages.reduce((sum,p)=>sum+p.nodes.length,0),assets:project.assets.length,paths:pages.map(p=>({source:p.source,path:p.path})),warnings:[...warnings]}};
}
