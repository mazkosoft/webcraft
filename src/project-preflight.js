/**
 * A conservative offline asset check for imported sites and exported ZIPs.
 * It checks literal local references only; dynamic JS imports and constructed
 * URLs cannot be proven complete without running the original application.
 */
function relativePath(from,raw){
 const source=String(raw||'').trim().replace(/^['"]|['"]$/g,'');
 if(!source||/^(?:#|\/\/|[a-z][\w+.-]*:)/i.test(source)||/[{}<>]/.test(source))return null;
 const value=source.split(/[?#]/,1)[0];if(!value)return null;
 const parts=(value.startsWith('/')?[]:String(from).split('/').slice(0,-1));
 for(const item of value.split('/')){
  if(!item||item==='.')continue;
  if(item==='..'){if(!parts.length)return null;parts.pop();}
  else {try{parts.push(decodeURIComponent(item));}catch{parts.push(item);}}
 }
 return parts.join('/');
}
// DOMParser serializes quotes inside inline style attributes as &quot;.
// Normalize only standard HTML attribute entities before extracting URLs.
const decodeAttributeEntities=value=>String(value).replace(
 /&(?:quot|apos|amp|#(?:34|39|x22|x27));/gi,
 entity=>({'&quot;':'"','&apos;':"'",'&amp;':'&','&#34;':'"','&#39;':"'",'&#x22;':'"','&#x27;':"'"})[entity.toLowerCase()]||entity
);
const attributeRefs=html=>{
 const refs=[];
 // Inspect literal supported tags after masking script bodies and comments.
 for(const tag of html.match(/<(?:img|script|link|source|video|audio|iframe|a|image|use|feimage|object|embed|track|input)\b[^>]*>/gi)||[]){
  const isObject=/^<object\b/i.test(tag);
  for(const match of tag.matchAll(/\b(src|href|poster|srcset|data)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)){
   if(match[1].toLowerCase()==='data'&&!isObject)continue;
   const value=decodeAttributeEntities(match[2]??match[3]),attribute=match[1].toLowerCase();
   if(attribute==='srcset')for(const candidate of value.split(',')){const url=candidate.trim().split(/\s+/,1)[0];if(url)refs.push({url,kind:attribute});}
   else refs.push({url:value,kind:attribute});
  }
 }
 return refs;
};
function cssRefs(css){
 // Generated CSS and imported source comments are not live resource references.
 css=css.replace(/\/\*[\s\S]*?\*\//g,'');
 const refs=[...css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)/gi)].map(match=>({url:match[1]??match[2]??match[3],kind:'css-url'}));
 for(const match of css.matchAll(/@import\s+(?:"([^"]+)"|'([^']+)')/gi))refs.push({url:match[1]??match[2],kind:'css-import'});
 return refs;
}
function scanRecords(files,names,scope){
 const warnings=[],seen=new Set();
 for(const file of files){
  if(!/\.(?:html?|css|svg)$/i.test(file.path)||typeof file.content!=='string')continue;
  const html=/\.html?$/i.test(file.path),svg=/\.svg$/i.test(file.path);
  // Preserve <script src="..."> but don't mistake HTML string literals inside
  // JS for actual page resources (including generated compatibility scripts).
  const sanitized=file.content.replace(/<!--[\s\S]*?-->/g,'')
   .replace(/(<script\b[^>]*>)[\s\S]*?(<\/script\s*>)/gi,'$1$2');
  const refs=html||svg?attributeRefs(sanitized):[];
  if(html||svg){
   for(const match of sanitized.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi))refs.push(...cssRefs(match[1]));
   for(const match of sanitized.matchAll(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi))refs.push(...cssRefs(decodeAttributeEntities(match[1]??match[2])));
  }
  if(/\.(?:css|svg)$/i.test(file.path))refs.push(...cssRefs(sanitized));
  for(const ref of refs){
   const path=relativePath(file.path,ref.url);if(!path||names.has(path))continue;
   // Anchor routes without an extension are often handled by server routing.
   if(ref.kind==='href'&&!/\.[a-z0-9]{1,12}$/i.test(path)&&!ref.url.endsWith('/'))continue;
   const key=file.path+'\0'+path;if(seen.has(key))continue;seen.add(key);
   warnings.push({file:file.path,reference:ref.url,resolved:path,kind:ref.kind,reason:'工程文件清单中没有找到这一相对资源'});
  }
 }
 return {format:'homepage-studio-asset-preflight',version:1,checkedFiles:files.length,warnings,
  ...(scope==='published'?{scope:'published-site'}:{}),
  limitations:['仅检查 HTML/CSS/SVG 中的字面量资源引用；无法确定 JavaScript 动态加载、远程 URL 和服务端路由是否可用。']};
}

/** Validate the original editable source. */
export function scanProjectAssets(project){
 const files=Array.isArray(project?.files)?project.files:[];
 const names=new Set(files.map(file=>file.path)),text=[];
 for(const file of files){
  if(!/\.(?:html?|css|svg)$/i.test(file.path)||typeof file.data!=='string')continue;
  try{text.push({path:file.path,content:new TextDecoder().decode(Uint8Array.from(atob(file.data),c=>c.charCodeAt(0)))});}
  catch{continue;}
 }
 return {...scanRecords(text,names,'source'),checkedFiles:files.length};
}

/** Inspect the actual post-compile website ZIP contents, including inline CSS. */
export function scanPublishedSiteAssets(files){
 if(!files||typeof files!=='object'||Array.isArray(files))throw Error('导出网站文件清单无效');
 const names=new Set(Object.keys(files)),text=[];
 for(const [path,content] of Object.entries(files)){
  if(!/\.(?:html?|css|svg)$/i.test(path))continue;
  if(typeof content==='string')text.push({path,content});
  else if(content instanceof Uint8Array)text.push({path,content:new TextDecoder().decode(content)});
 }
 return {...scanRecords(text,names,'published'),checkedFiles:names.size};
}
