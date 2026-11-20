// M5 portable component/resource packs: pure, bounded, dependency-closed.
// Private local assets are copied only when explicitly referenced.
import {validateComponents,validateProjectStyles,componentUsedIds} from './m5-component-model.js';
import {sourcePath} from './source-project.js';
import {validatePreservedSVG} from './svg-preserve.js';

export const m5MyLibraryKey='webcraft-m5-my-resources-v1';
export const m5PackageFormat='webcraft-m5-component-package';
const copy=structuredClone;
const fail=message=>{throw Error('M5 资源包：'+message);};
const limit=6*1024*1024;
const maxFiles=32,maxAssets=100;
const nameKey=s=>s.trim().toLocaleLowerCase();
const resourceRegex=/\.(?:png|jpe?g|gif|webp|avif|svg)$/i;
const assetReferences=master=>{
 const paths=new Set(),e=master?.template?.element;
 if(e?.kind==='image')paths.add(e.src);
 // The current M5 master whitelist deliberately disallows nested snapshot
 // image nodes, external SVG networks and vector image fills. Future formats
 // must explicitly add their dependencies here or fail-closed.
 if(e?.imageFill?.src)paths.add(e.imageFill.src);
 if(master?.template?.css)for(const ref of styleAssetReferences({css:master.template.css}))paths.add(ref);
 return paths;
};

const urlToken=/url\(\s*(?:"([^"\\]*)"|'([^'\\]*)'|([^\s)\\]+))\s*\)/gi;
function styleURLs(value,collect){
 if(typeof value!=='string'||!/url\s*\(/i.test(value))return value;
 let matches=0;
 const replaced=value.replace(urlToken,(original,double,single,unquoted)=>{
  matches++;
  const path=double??single??unquoted;
  if(/^data:image\/(?:png|jpe?g|gif|webp|avif|svg\+xml)[;,]/i.test(path))
   return original; // The encoded data already lives inside the style itself.
  if(!sourcePath(path)||!path.startsWith('assets/')||!resourceRegex.test(path))
   fail('样式引用了无法安全携带的图片资源：'+path);
  return collect(path);
 });
 if(!matches||/url\s*\(/i.test(replaced.replace(urlToken,'')))
  fail('样式资源 url() 格式无效');
 return replaced;
}
function mapStyleURLs(style,collect){
 const next=copy(style);
 if(next.css)for(const [key,value]of Object.entries(next.css))
  next.css[key]=styleURLs(value,collect);
 if(next.appearance)for(const part of Object.values(next.appearance))
  for(const [key,value]of Object.entries(part.css||{}))
   part.css[key]=styleURLs(value,collect);
 return next;
}
function styleAssetReferences(style){
 const paths=new Set();
 mapStyleURLs(style,path=>{paths.add(path);return 'url("'+path+'")';});
 return paths;
}

function base64Bytes(value){
 if(typeof value!=='string'||value.length%4||/[^A-Za-z0-9+/=]/.test(value))
  fail('资源内容不是安全的 Base64');
 return Uint8Array.from(atob(value),char=>char.charCodeAt(0));
}
export function normalizeComponentPack(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||
  Object.keys(input).some(k=>!['format','version','components','styles','files','info'].includes(k))||
  input.format!==m5PackageFormat||input.version!==1)
  fail('不是支持的组件资源包 v1');
 const components=validateComponents(input.components||[]);
 const styles=validateProjectStyles(input.styles||[]);
 if(!Array.isArray(input.files)||input.files.length>maxFiles)
  fail('组件依赖文件超过 32 项');
 const used=new Set(),files=[];
 let bytes=0;
 for(const file of input.files){
  if(!file||Object.keys(file).some(k=>!['path','data'].includes(k))||
    !sourcePath(file.path)||!resourceRegex.test(file.path)||used.has(file.path))
   fail('资源文件路径无效或重复');
  const binary=base64Bytes(file.data);
  bytes+=binary.byteLength;
  if(bytes>limit)fail('依赖资源总量超过 6 MB');
  if(/\.svg$/i.test(file.path))
   validatePreservedSVG(new TextDecoder('utf-8',{fatal:true}).decode(binary));
  used.add(file.path);files.push(copy(file));
 }
 const required=new Set([...components.flatMap(item=>[...assetReferences(item)]),
  ...styles.flatMap(item=>[...styleAssetReferences(item.style)])]);
 if(required.size!==used.size||[...required].some(p=>!used.has(p)))
  fail('组件包缺失图片依赖，或包含未使用的额外私有文件');
 const info=input.info||{};
 if(!info||typeof info!=='object'||Object.keys(info).some(k=>!['title','licenseNote'].includes(k))||
  typeof info.title!=='string'||info.title.length>100||
  typeof info.licenseNote!=='string'||info.licenseNote.length>500)
  fail('组件包说明无效');
 return {format:m5PackageFormat,version:1,components,styles,files,
  info:{title:info.title,licenseNote:info.licenseNote}};
}
export function packProjectComponents(project,{includePrivate=false,components=null,styles=null}={}){
 const selected=components===null?
  (includePrivate?(project.components||[]):(project.components||[]).filter(m=>componentUsedIds(project).has(m.id))):
  (project.components||[]).filter(m=>components.includes(m.id));
 const sourceStyles=styles===null?
  (includePrivate?project.componentStyles||[]:(project.componentStyles||[]).filter(style=>
   Object.values(project.patches||{}).some(page=>
    Object.values(page).some(p=>p.componentStyleSource===style.id)))):
  (project.componentStyles||[]).filter(item=>styles.includes(item.id));
 const paths=new Set([...selected.flatMap(item=>[...assetReferences(item)]),
  ...sourceStyles.flatMap(item=>[...styleAssetReferences(item.style)])]);
 const files=[...paths].map(path=>{
  const file=project.files?.find(item=>item.path===path);
  if(!file)fail('主件缺少依赖资源 '+path);
  return copy(file);
 });
 return normalizeComponentPack({format:m5PackageFormat,version:1,
  components:copy(selected),styles:copy(sourceStyles),files,
  info:{title:project.name?.slice(0,100)||'Webcraft',licenseNote:'每个组件及样式的 license 字段为作者声明，使用前请确认授权'}});
}
export function myLibraryEmpty(){return {format:'webcraft-m5-my-library',version:1,items:[]};}
export function normalizeMyLibrary(raw){
 if(!raw||raw.format!=='webcraft-m5-my-library'||raw.version!==1||
  !Array.isArray(raw.items)||raw.items.length>maxAssets)
  fail('个人资源库存储无效或数量超限');
 const seen=new Set(),items=[];
 for(const item of raw.items){
  if(!item||typeof item!=='object'||Object.keys(item).some(k=>!['id','name','category','pack'].includes(k))||
   typeof item.id!=='string'||!/^[0-9a-f-]{36}$/i.test(item.id)||
   typeof item.name!=='string'||!item.name.trim()||item.name.length>70||
   typeof item.category!=='string'||!['组件','样式'].includes(item.category)||seen.has(item.id))
   fail('个人资源库条目无效');
  const pack=normalizeComponentPack(item.pack);
  if(item.category==='组件'&&pack.components.length!==1||
    item.category==='样式'&&pack.styles.length!==1||
    (item.category==='组件'&&pack.styles.length||item.category==='样式'&&pack.components.length))
   fail('个人资源条目必须且只能包含一项主体');
  seen.add(item.id);items.push({id:item.id,name:item.name.trim(),category:item.category,pack});
 }
 return {format:'webcraft-m5-my-library',version:1,items};
}
export function addToMyLibrary(raw,entry){
 const current=normalizeMyLibrary(raw);
 if(current.items.length>=maxAssets)fail('个人资源库已满');
 const candidate=normalizeMyLibrary({...current,items:[...current.items,entry]});
 if(candidate.items.some((v,i)=>i<candidate.items.length-1&&
  v.category===entry.category&&nameKey(v.name)===nameKey(entry.name)))
  fail('个人库存在同名资源，请先重命名');
 return candidate;
}
export function inspectPackConflicts(project,pack){
 const parsed=normalizeComponentPack(pack);
 return [...parsed.components.filter(item=>(project.components||[]).some(existing=>
  nameKey(item.name)===nameKey(existing.name))).map(item=>({type:'组件',name:item.name})),
  ...parsed.styles.filter(item=>(project.componentStyles||[]).some(existing=>
   nameKey(item.name)===nameKey(existing.name))).map(item=>({type:'样式',name:item.name}))];
}
const safeImportedPath=(old,id)=>{
 const ext=old.split('.').at(-1).toLowerCase();
 return ext==='svg'?'assets/studio-'+id+'.svg':'assets/m5-'+id+'.'+ext;
};
const uniqueName=(proposed,items)=>{
 let name=proposed,seq=2;
 const names=new Set(items.map(x=>nameKey(x.name)));
 while(names.has(nameKey(name))&&seq<=100){
  name=proposed.slice(0,48)+' (导入 '+seq+++')';
 }
 if(names.has(nameKey(name)))fail('无法安全解决资源同名冲突');
 return name;
};
/** Staged by caller as ONE M5 atomic history operation. All imported files
 * use independent paths and IDs; no existing master, preset or asset is mutated. */
export function importComponentPack(project,pack,{allowRename=false}={}){
 const src=normalizeComponentPack(pack),conflicts=inspectPackConflicts(project,src);
 if(conflicts.length&&!allowRename)fail('存在同名资源，请先明确确认重命名：'+conflicts.map(x=>x.name).join('、'));
 const fileMap=new Map();
 const createdPaths=[];
 for(const file of src.files){
  const local=project.files.find(item=>item.path===file.path);
  let target=file.path;
  if(local&&local.data!==file.data){
   let next;
   do{next=safeImportedPath(file.path,crypto.randomUUID());}while(project.files.some(item=>item.path===next));
   target=next;
  }
  if(!project.files.some(item=>item.path===target)){
   project.files.push({path:target,data:file.data});
   createdPaths.push(target);
  }
  fileMap.set(file.path,target);
 }
 const newComponents=[],newStyles=[];
 for(const master of src.components){
  const copyOf=copy(master);
  copyOf.id=crypto.randomUUID();
  copyOf.name=uniqueName(master.name,[...(project.components||[]),...newComponents]);
  if(copyOf.template.element.kind==='image')
   copyOf.template.element.src=fileMap.get(copyOf.template.element.src);
  if(copyOf.template.element.imageFill?.src)
   copyOf.template.element.imageFill.src=fileMap.get(copyOf.template.element.imageFill.src);
  if(copyOf.template.css)copyOf.template.css=mapStyleURLs({css:copyOf.template.css},path=>{
   const target=fileMap.get(path);
   if(!target)fail('组件样式依赖没有映射本地文件 '+path);
   return 'url("'+target+'")';
  }).css;
  newComponents.push(copyOf);
 }
 for(const style of src.styles){
  const item=copy(style);
  item.id=crypto.randomUUID();
  item.name=uniqueName(item.name,[...(project.componentStyles||[]),...newStyles]);
  item.style=mapStyleURLs(item.style,path=>{
   const target=fileMap.get(path);
   if(!target)fail('样式依赖文件没有映射路径 '+path);
   return 'url("'+target+'")';
  });
  newStyles.push(item);
 }
 project.components=[...(project.components||[]),...newComponents];
 project.componentStyles=[...(project.componentStyles||[]),...newStyles];
 validateComponents(project.components);validateProjectStyles(project.componentStyles);
 return {components:newComponents,styles:newStyles,addedFiles:createdPaths};
}
