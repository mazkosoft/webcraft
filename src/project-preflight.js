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
const attributeRefs=html=>{
 const refs=[];
 // Parse actual element tags rather than scanning JavaScript string literals.
 for(const tag of html.match(/<(?:img|script|link|source|video|audio|iframe|a|image)\b[^>]*>/gi)||[]){
  for(const match of tag.matchAll(/\b(src|href|poster|srcset)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)){
   const value=match[2]??match[3],attribute=match[1].toLowerCase();
   if(attribute==='srcset')for(const candidate of value.split(',')){const url=candidate.trim().split(/\s+/,1)[0];if(url)refs.push({url,kind:attribute});}
   else refs.push({url:value,kind:attribute});
  }
 }
 return refs;
};
function cssRefs(css){
 const refs=[...css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)/gi)].map(match=>({url:match[1]??match[2]??match[3],kind:'css-url'}));
 for(const match of css.matchAll(/@import\s+(?:"([^"]+)"|'([^']+)')/gi))refs.push({url:match[1]??match[2],kind:'css-import'});
 return refs;
}
export function scanProjectAssets(project){
 const files=Array.isArray(project?.files)?project.files:[],names=new Set(files.map(file=>file.path)),warnings=[],seen=new Set();
 for(const file of files){
  if(!/\.(?:html?|css|svg)$/i.test(file.path)||typeof file.data!=='string')continue;
  let content;try{content=new TextDecoder().decode(Uint8Array.from(atob(file.data),char=>char.charCodeAt(0)));}catch{continue;}
  const html=/\.html?$/i.test(file.path),sanitized=content.replace(/<!--[\s\S]*?-->/g,'');
  const refs=html?attributeRefs(sanitized):[];
  if(html){
   for(const match of sanitized.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi))refs.push(...cssRefs(match[1]));
   for(const match of sanitized.matchAll(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi))refs.push(...cssRefs(match[1]??match[2]));
  }else if(/\.(?:css|svg)$/i.test(file.path))refs.push(...cssRefs(sanitized));
  for(const ref of refs){
   const path=relativePath(file.path,ref.url);if(!path||names.has(path))continue;
   // Anchor routes without an extension are often handled by server routing.
   if(ref.kind==='href'&&!/\.[a-z0-9]{1,12}$/i.test(path)&&!ref.url.endsWith('/'))continue;
   const key=file.path+'\0'+path;if(seen.has(key))continue;seen.add(key);
   warnings.push({file:file.path,reference:ref.url,resolved:path,kind:ref.kind,reason:'导入文件中没有找到这一相对资源'});
  }
 }
 return {format:'homepage-studio-asset-preflight',version:1,checkedFiles:files.length,warnings,
  limitations:['仅检查 HTML/CSS/SVG 中的字面量资源引用；无法确定 JavaScript 动态加载、远程 URL 和服务端路由是否可用。']};
}
