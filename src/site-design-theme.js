import {resolveLocalPath} from './html-import.js';
import {sourceHash} from './source-bindings.js';

export const siteThemeMarker='/* Webcraft: shared site design */';
export const siteThemeTokens={
 '--site-accent':['强调色','color','#739cc7'],
 '--site-surface':['页面背景','color','#ffffff'],
 '--site-text':['文字颜色','color','#252525'],
 '--site-font':['网站字体','font-family','Arial, sans-serif'],
 '--site-title-size':['标题字号','font-size','clamp(2rem, 4vw, 3rem)'],
 '--site-body-size':['正文字号','font-size','1rem'],
 '--site-leading':['正文行高','line-height','1.6'],
 '--site-radius':['圆角','border-radius','8px'],
 '--site-space':['基础间距','gap','24px'],
 '--site-border':['边线颜色','border-color','#737373'],
 '--site-shadow':['阴影','box-shadow','0 6px 18px rgb(0 0 0 / 18%)']
};
export const siteThemeDefaults=Object.fromEntries(Object.entries(siteThemeTokens).map(([key,entry])=>[key,entry[2]]));

const themeName=/^webcraft-theme(?:-\d+)?\.css$/i;
const encode=value=>{
 const bytes=new TextEncoder().encode(value);
 let result='';
 for(let offset=0;offset<bytes.length;offset+=32768)result+=String.fromCharCode(...bytes.subarray(offset,offset+32768));
 return btoa(result);
};
const decode=file=>new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(Uint8Array.from(atob(file.data),c=>c.charCodeAt(0)));
const isTheme=file=>themeName.test(file.path)&&atob(file.data.slice(0,48)).startsWith(siteThemeMarker);

function appendLink(html,path,key){
 const tags=/<!--[\s\S]*?-->|<(\/?)([a-z][\w:-]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;
 const attribute=(source,name)=>new RegExp('\\s'+name+'\\s*=\\s*(?:"([^"]*)"|\\x27([^\\x27]*)\\x27|([^\\s>]+))','i').exec(source)?.slice(1).find(value=>value!==undefined);
 const skip=new Set(['script','style','title','textarea','template','noscript','xmp','iframe','plaintext']);
 let token,headEnd=null,bodyStart=null,rootEnd=null,hasLink=false;
 while((token=tags.exec(html))){
  const tag=token[2]?.toLowerCase();if(!tag)continue;
  const closing=token[1]==='/';
  if(!closing&&skip.has(tag)){
   if(tag==='plaintext')break;
   const end=new RegExp('</'+tag+'\\s*>','gi');end.lastIndex=tags.lastIndex;
   const close=end.exec(html);if(!close)break;
   tags.lastIndex=end.lastIndex;continue;
  }
  if(!closing&&tag==='html')rootEnd=tags.lastIndex;
  if(closing&&tag==='head'&&headEnd===null)headEnd=token.index;
  if(!closing&&tag==='body'&&bodyStart===null)bodyStart=token.index;
  if(!closing&&tag==='base'&&attribute(token[3],'href')!==undefined)return null;
  if(!closing&&tag==='link'&&attribute(token[3],'rel')?.toLowerCase().split(/\s+/).includes('stylesheet')&&
     !/\s(?:disabled|media|title)(?:[\s=]|$)/i.test(token[3])&&resolveLocalPath(path,attribute(token[3],'href'))===key)hasLink=true;
 }
 if(hasLink)return html;
 const pos=headEnd??bodyStart??rootEnd??(/^\uFEFF?(?:\s*<!doctype\b[^>]*>)?/i.exec(html)?.[0].length||0);
 const href='../'.repeat(path.split('/').length-1)+key;
 return html.slice(0,pos)+'<link rel="stylesheet" href="'+href+'">'+html.slice(pos);
}

export function planSiteTheme(project,paths){
 const existing=project.files.find(isTheme),used=new Set(project.files.map(file=>file.path.toLowerCase()));
 let key=existing?.path||'webcraft-theme.css';
 for(let n=2;!existing&&used.has(key.toLowerCase());n++)key='webcraft-theme-'+n+'.css';
 const before=[],after=[],linked=[],excluded=[],beforeBindings={},afterBindings={};
 for(const path of new Set(paths)){
  const file=project.files.find(candidate=>candidate.path===path);
  if(!file||!/\.html?$/i.test(path)){excluded.push(path);continue;}
  try{
   const html=decode(file),updated=appendLink(html,path,key);
   if(updated===null){excluded.push(path);continue;}
   linked.push(path);
   if(updated===html)continue;
   before.push({...file});after.push({...file,data:encode(updated)});
   const binding=project.editorBindings?.[path];
   if(!binding)continue;
   beforeBindings[path]=structuredClone(binding);
   if(binding.hash===sourceHash(html)){
    const next=appendLink(binding.html,path,key);
    if(next!==null)afterBindings[path]={...binding,html:next,hash:sourceHash(updated)};
   }
  }catch{excluded.push(path);}
 }
 if(!existing&&linked.length){
  const declarations=Object.entries(siteThemeDefaults).map(([name,value])=>'  '+name+': '+value+';');
  after.push({path:key,data:encode(siteThemeMarker+'\n:root {\n'+declarations.join('\n')+'\n}\n')});
 }
 return {key,before,after,linked,excluded,beforeBindings,afterBindings};
}
export const managedSiteTheme=project=>project.files.find(isTheme)?.path??null;
