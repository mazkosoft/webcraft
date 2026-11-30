/** Source ranges are authoritative; browser CSSOM is used separately for rendering. */
import {sourceHash} from './source-bindings.js';
const decode=f=>new TextDecoder().decode(Uint8Array.from(atob(f.data),c=>c.charCodeAt(0)));
const encode=text=>{const bytes=new TextEncoder().encode(text);let out='';for(let i=0;i<bytes.length;i+=32768)out+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(out);};
export function normalizeSelector(value){let result='',plain='',quote='';const flush=()=>{result+=plain.replace(/\s+/g,' ').replace(/\s*([,>+~])\s*/g,'$1');plain='';};for(let i=0;i<value.length;i++){const c=value[i];if(quote){result+=c;if(c==='\\')result+=value[++i]||'';else if(c===quote)quote='';}else if(c==='"'||c==="'"){flush();quote=c;result+=c;}else plain+=c;}flush();return result.trim();}
export function selectorInfo(value,force=false){let quote='',bracket=0,paren=0,query='',preview='',part=null,hasState=false;const branches=[];const finish=()=>{branches.push({query:query.trim(),preview:preview.trim(),part});query=preview='';part=null;};for(let i=0;i<value.length;i++){const c=value[i];if(c==='\\'){const pair=c+(value[++i]||'');query+=pair;preview+=pair;continue;}if(quote){query+=c;preview+=c;if(c===quote)quote='';continue;}if(c==='"'||c==="'"){quote=c;query+=c;preview+=c;continue;}if(c==='[')bracket++;if(c===']')bracket--;if(c==='(')paren++;if(c===')')paren--;if(!bracket&&c===','&&!paren){finish();continue;}if(!bracket&&c===':'){const pseudo=/^::(before|after)\b/i.exec(value.slice(i));if(pseudo){part=pseudo[1].toLowerCase();preview+=pseudo[0];i+=pseudo[0].length-1;continue;}const state=/^:(hover|focus-visible|focus-within|focus|active)\b/i.exec(value.slice(i));if(state){hasState=true;const token=force?':is(*,.__studio_preview_state)':state[0];query+=token;preview+=token;i+=state[0].length-1;continue;}}query+=c;preview+=c;}finish();return {query:branches.map(b=>b.query).join(','),preview:branches.map(b=>b.preview).join(','),branches,hasState};}
const uncomment=s=>s.replace(/\/\*[\s\S]*?\*\//g,'');
function skip(text,i,end){while(i<end){if(/\s/.test(text[i]))i++;else if(text.startsWith('/*',i)){const n=text.indexOf('*/',i+2);i=n<0?end:n+2;}else break;}return i;}
function next(text,start,end,delimiters){let quote='',paren=0,bracket=0,curly=0;for(let i=start;i<end;i++){const c=text[i];if(c==='\\'){i++;continue;}if(quote){if(c===quote)quote='';continue;}if(c==='"'||c==="'"){quote=c;continue;}if(text.startsWith('/*',i)){const n=text.indexOf('*/',i+2);i=n<0?end:n+1;continue;}if(c==='(')paren++;else if(c===')')paren--;else if(c==='[')bracket++;else if(c===']')bracket--;if(paren||bracket)continue;if(c==='{'&&!delimiters.includes('{'))curly++;else if(c==='}'&&curly)curly--;else if(!curly&&delimiters.includes(c))return i;}return end;}
function closeBrace(text,open,end){let depth=1,quote='';for(let i=open+1;i<end;i++){const c=text[i];if(c==='\\'){i++;continue;}if(quote){if(c===quote)quote='';continue;}if(c==='"'||c==="'"){quote=c;continue;}if(text.startsWith('/*',i)){const n=text.indexOf('*/',i+2);i=n<0?end:n+1;continue;}if(c==='{')depth++;else if(c==='}'&&!--depth)return i;}return end;}
function declaration(text,start,end){const colon=next(text,start,end,':');if(colon===end)return null;const name=uncomment(text.slice(start,colon)).trim();if(!/^(?:--[^\s:;{}]+|-?[a-z][\w-]*)$/i.test(name))return null;let value=text.slice(colon+1,end).trim(),important=/!\s*important\s*$/i.test(uncomment(value));if(important)value=value.replace(/!\s*important((?:\s|\/\*[\s\S]*?\*\/)*)$/i,'$1').trim();return {name:name.startsWith('--')?name:name.toLowerCase(),value,important,start,end:end+(text[end]===';'?1:0)};}
export function parseCSS(text,source={key:'style'}){
 const records=[],ordinals=new Map();
 function walk(start,end,conditions=[],parent=null,path='',mode='rules'){
  let i=start,index=0,seenChild=false;const own=[],children=[];
  while((i=skip(text,i,end))<end){let token=next(text,i,end,';{'),prelude=uncomment(text.slice(i,token)).trim();if(token===end||text[token]===';'){const d=declaration(text,i,token);if(d)own.push({...d,afterChild:seenChild});i=token+1;continue;}
   if(/^--[^\s:]+\s*:/.test(prelude)){token=next(text,i,end,';');const d=declaration(text,i,token);if(d)own.push({...d,afterChild:seenChild});i=token+1;continue;}
   const entryStart=i,close=closeBrace(text,token,end),address=path?path+'.'+index:String(index);index++;seenChild=true;const at=/^@([\w-]+)/.exec(prelude),name=at?.[1].toLowerCase();
   if(at){if(['media','supports','layer','container','scope','starting-style','document'].includes(name))children.push(()=>walk(token+1,close,[...conditions,prelude],parent,address));else if(/^(?:-webkit-)?keyframes$/.test(name))children.push(()=>walk(token+1,close,[...conditions,prelude],null,address,'keyframes'));else if(['font-face','page','property','counter-style'].includes(name))children.push(()=>record(prelude,token,close,address,conditions,null,'descriptor',entryStart));}
   else children.push(()=>record(prelude,token,close,address,conditions,parent,mode==='keyframes'?'keyframe':'style',entryStart));
   i=close+1;
  }
  for(const child of children)child();return own;
 }
 function record(selector,open,end,address,conditions,parent,kind,start){
  const effectiveSelector=parent?(selector.includes('&')?selector.replace(/&/g,':is('+parent+')'):':is('+parent+') '+selector):selector;
  const record={id:source.key+'#'+address,key:source.key,path:source.path||source.key,block:source.block,selector,effectiveSelector,kind,conditions:[...(source.media?['@media '+source.media]:[]),...conditions],start,bodyStart:open+1,bodyEnd:end,css:{},priorities:{},declarations:[],readOnly:false};records.push(record);const key=kind+'|'+normalizeSelector(kind==='keyframe'?selector.replace(/\bfrom\b/gi,'0%').replace(/\bto\b/gi,'100%'):selector);record.ordinal=ordinals.get(key)||0;ordinals.set(key,record.ordinal+1);
  const own=walk(open+1,end,conditions,kind==='style'?effectiveSelector:null,address);record.declarations=own;record.readOnly=own.some(d=>d.afterChild);for(const d of own){record.css[d.name]=d.value;record.priorities[d.name]=d.important;}
  record.declarationText=own.map(d=>text.slice(d.start,d.end)).join('\n');record.insertAt=next(text,open+1,end,'{')===end?end:(()=>{let at=end;for(const child of records)if(child!==record&&child.id.startsWith(record.id+'.'))at=Math.min(at,child.start);return at;})();
  
 }
 walk(0,text.length);return records;
}
export function htmlStyles(html,path){const blocks=[],raw=/<!--[\s\S]*?-->|<(script|style|textarea|title|xmp|template|iframe)\b((?:"[^"]*"|'[^']*'|[^'">])*)>([\s\S]*?)<\/\1\s*>/gi;let m;while((m=raw.exec(html))){if(m[1]?.toLowerCase()!=='style')continue;const start=m.index+m[1].length+m[2].length+2,end=start+m[3].length,media=/\bmedia\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(m[2]);blocks.push({key:path+'@style:'+blocks.length,path,block:blocks.length,start,end,text:m[3],media:media?.[1]??media?.[2]??media?.[3]??''});}return blocks;}
const fileCache=new Map();let cacheBytes=0;
export function stylePayload(project){const result=[];for(const f of project.files){if(!/\.(css|html?)$/i.test(f.path))continue;const cached=fileCache.get(f.path);if(cached?.data===f.data){result.push(...cached.sheets);continue;}const start=result.length;if(/\.css$/i.test(f.path))result.push({key:f.path,path:f.path,text:decode(f),kind:'external'});else if(/\.html?$/i.test(f.path))result.push(...htmlStyles(decode(f),f.path).map(s=>({...s,kind:'inline'})));const sheets=result.slice(start).map(s=>({...s,rules:parseCSS(s.text,s)}));result.splice(start,result.length-start,...sheets);if(cached){cacheBytes-=cached.data.length;fileCache.delete(f.path);}if(f.data.length<4e6){fileCache.set(f.path,{data:f.data,sheets});cacheBytes+=f.data.length;}while(fileCache.size>256||cacheBytes>16e6){const first=fileCache.keys().next().value;cacheBytes-=fileCache.get(first).data.length;fileCache.delete(first);}}return result;}
export const styleCatalog=project=>stylePayload(project).flatMap(s=>s.rules);
/** Static file references, deliberately separate from live object match counts. */
export function stylePageIndex(project,sheets=stylePayload(project)){
 const local=(value,from)=>{try{const url=new URL(value,'https://studio.local/'+from);return url.origin==='https://studio.local'?decodeURIComponent(url.pathname).slice(1):null;}catch{return null;}};
 function imports(text,from){const result=[];let quote='',depth=0;for(let i=0;i<text.length;i++){const c=text[i];if(c==='\\'){i++;continue;}if(quote){if(c===quote)quote='';continue;}if(c==='"'||c==="'"){quote=c;continue;}if(text.startsWith('/*',i)){const n=text.indexOf('*/',i+2);i=n<0?text.length:n+1;continue;}if(c==='{')depth++;if(c==='}')depth--;if(!depth&&/^@import\b/i.test(text.slice(i))){const match=/^@import\s+(?:url\(\s*(?:"([^"]+)"|'([^']+)'|([^\s)]+))\s*\)|"([^"]+)"|'([^']+)')/i.exec(text.slice(i));if(match){const path=local(match.slice(1).find(Boolean),from);if(path)result.push(path);i+=match[0].length-1;}}}return result;}
 const external=sheets.filter(sheet=>sheet.kind==='external');
 const graph=new Map(external.map(sheet=>[sheet.path,imports(sheet.text,sheet.path)]));
 const pages=new Map(sheets.map(sheet=>[sheet.key,sheet.kind==='inline'?[sheet.path]:[]]));
 for(const file of project.files){
  if(!/\.html?$/i.test(file.path))continue;
  const html=decode(file),references=htmlStyles(html,file.path).flatMap(s=>imports(s.text,file.path));
  const clean=html.replace(/<!--[\s\S]*?-->|<(script|style|textarea|title|xmp|template|iframe)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'');
  for(const match of clean.matchAll(/<link\b((?:"[^"]*"|'[^']*'|[^'">])*)>/gi)){const attrs=match[1],get=name=>{const m=new RegExp('\\b'+name+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))','i').exec(attrs);return m?.[1]??m?.[2]??m?.[3]??'';};if(get('rel').toLowerCase().split(/\s+/).includes('stylesheet'))references.push(local(get('href'),file.path));}
  const reached=new Set(),queue=[...references];
  while(queue.length){
   const path=queue.pop();if(!graph.has(path)||reached.has(path))continue;
   reached.add(path);pages.get(path).push(file.path);queue.push(...graph.get(path));
  }
 }
 return pages;
}
export const stylePages=(project,key)=>stylePageIndex(project).get(key)||[];
export function editRule(project,id,changes,priorityChanges={}){
 const sheet=stylePayload(project).find(s=>s.rules.some(r=>r.id===id)),rule=sheet?.rules.find(r=>r.id===id);if(!rule)throw Error('原样式规则已改变，请重新选择');if(rule.readOnly)throw Error('此规则在嵌套规则后还有声明，请通过源码编辑以保持顺序');
 const edits=[],append=[];for(const [name,value]of Object.entries(changes)){if(!/^(?:--[^\s:;{}]+|-?[a-z][\w-]*)$/i.test(name))throw Error('CSS属性名无效');for(const d of rule.declarations)if(d.name===name)edits.push({start:d.start,end:d.end,text:''});if(value!==null){const important=priorityChanges[name]??rule.priorities[name]??false;append.push(name+': '+value+(important?' !important':'')+';');}}
 const insertAt=rule.insertAt,last=rule.declarations.filter(d=>!(d.name in changes)&&d.end<=insertAt).at(-1),separator=last&&sheet.text[last.end-1]!==';'?';':'';edits.push({start:insertAt,end:insertAt,text:append.length?separator+'\n  '+append.join('\n  ')+'\n':''});let text=sheet.text;for(const edit of edits.sort((a,b)=>b.start-a.start||b.end-a.end))text=text.slice(0,edit.start)+edit.text+text.slice(edit.end);
 return writeStyle(project,sheet,text);
}
function writeStyle(project,sheet,text){ const file=project.files.find(f=>f.path===sheet.path),before={files:[{...file}],bindings:structuredClone(project.editorBindings||{})};let raw=decode(file);if(sheet.kind==='external')raw=text;else{raw=sheet.create?(/<\/head\s*>/i.test(raw)?raw.replace(/<\/head\s*>/i,()=>'<style>'+text+'</style></head>'):'<style>'+text+'</style>'+raw):raw.slice(0,sheet.start)+text+raw.slice(sheet.end);const binding=project.editorBindings?.[sheet.path];if(binding){const block=htmlStyles(binding.html,sheet.path)[sheet.block];if(sheet.create)binding.html=/<\/head\s*>/i.test(binding.html)?binding.html.replace(/<\/head\s*>/i,()=>'<style>'+text+'</style></head>'):'<style>'+text+'</style>'+binding.html;else if(block)binding.html=binding.html.slice(0,block.start)+text+binding.html.slice(block.end);binding.hash=sourceHash(raw);}}
 file.data=encode(raw);return {paths:[sheet.path],before,after:{files:[{...file}],bindings:structuredClone(project.editorBindings||{})}};
}
export function appendRule(project,key,selector,conditions=[]){const payload=stylePayload(project);let sheet=payload.find(s=>s.key===key),created=false;if(!sheet){const file=project.files.find(f=>f.path===key&&/\.html?$/i.test(f.path));if(!file)throw Error('请选择项目中的样式表或HTML文档');sheet={key:key+'@style:0',path:key,kind:'inline',block:0,text:'',create:true};created=true;}const text=sheet.text+'\n'+conditions.map(c=>c+'{\n').join('')+selector+' {\n}\n'+'}\n'.repeat(conditions.length),result=writeStyle(project,sheet,text),rule=styleCatalog(project).filter(r=>r.key===sheet.key).at(-1);return {...result,rule,createdKey:created?sheet.key:null};}
