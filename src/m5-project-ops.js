// Atomic M5 changes across master definitions and every dependent HTML page.
// Large source binary files are never snapshotted for ordinary component edits.
import {validateSource,sourcePath,sourcePages,validatePublicContentCSS,publicLayoutZones,publicLayoutTargetKeys} from './source-project.js';
import {newNavigationMaster,instantiateComponent,syncComponentMaster,syncComponentInstance,
 updateNavigationMaster,createMasterFromPatch,detachComponent,setComponentOverride,setComponentContent,applyComponentContent,componentContentValues,
 validateComponents,validateProjectStyles,componentSlotCandidates,componentContentFields,setComponentVariant,componentBaseCSS,materializeComponentInstance} from './m5-component-model.js';
import {remapEditorLocator,remapEditorPatchReferences} from './source-bindings.js';
import {portableSnapshotStyle,portableSnapshotStates} from './native-responsive-layout.js';
import {validatePresetStyle} from './style-presets.js';
import {managedSiteTheme,planSiteTheme} from './site-design-theme.js';
import {basicLayouts,buildBasicLayout,nextPageSlug} from './basic-layouts.js';
import {parseColor} from './color-model.js';

const clone=structuredClone;
const id=()=>crypto.randomUUID();
const fail=msg=>{throw Error('M5 操作：'+msg);};
const selector=id=>'[data-studio-added="'+id+'"]';
const bodyHTML=name=>'<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+
 name.replace(/[&<>"]/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[s]))+
 '</title><style>html,body{margin:0;min-height:100%;font-family:system-ui,sans-serif}*{box-sizing:border-box}</style></head><body></body></html>';
const base64=string=>{
 const bytes=new TextEncoder().encode(string);
 let str='';for(let i=0;i<bytes.length;i+=32768)str+=String.fromCharCode(...bytes.subarray(i,i+32768));
 return btoa(str);
};
export function m5Snapshot(project,files=[]){
 return {components:clone(project.components||[]),componentStyles:clone(project.componentStyles||[]),
  patches:clone(project.patches||{}),editorBindings:clone(project.editorBindings||{}),
  bindingDiagnostics:clone(project.bindingDiagnostics||{}),entry:project.entry,
  pageOrder:project.pageOrder===undefined?null:clone(project.pageOrder),
  pageGroups:clone(project.pageGroups??null),pageNames:clone(project.pageNames??null),
  publicLayouts:clone(project.publicLayouts??null),pagePublicLayouts:clone(project.pagePublicLayouts??null),
  pagePublicLayoutTargets:clone(project.pagePublicLayoutTargets??null),
  pagePublicLayoutVariants:clone(project.pagePublicLayoutVariants??null),files:clone(files)};
}
function restorePageMetadata(project,snapshot){
 for(const field of ['pageGroups','pageNames','publicLayouts','pagePublicLayouts','pagePublicLayoutTargets','pagePublicLayoutVariants']){
  if(snapshot[field]===null)delete project[field];
  else if(snapshot[field]!==undefined)project[field]=clone(snapshot[field]);
 }
}
function moveViewPaths(project,moves){
 const destinations=new Map(moves.map(({from,to})=>[from,to]));
 for(const field of ['editorLastWebsitePage','projectCover']){
  if(destinations.has(project[field]))project[field]=destinations.get(project[field]);
 }
 for(const field of ['editorArtboards','editorPageViews']){
  const views=project[field];
  if(!views||typeof views!=='object'||Array.isArray(views))continue;
  const entries=Object.entries(views);
  project[field]=Object.fromEntries([
   ...entries.filter(([path])=>!destinations.has(path)),
   ...entries.filter(([path])=>destinations.has(path)).map(([path,view])=>[destinations.get(path),view])
  ]);
 }
}
function isPageRename(from,to,removed,added){
 return sourcePath(from)&&sourcePath(to)&&from!==to&&/\.html?$/i.test(from)&&/\.html?$/i.test(to)&&
  removed.some(file=>file.path===from)&&added.some(file=>file.path===to)&&
  !added.some(file=>file.path===from)&&!removed.some(file=>file.path===to);
}
function isHomeSwap(moves,before,after){
 if(!Array.isArray(moves)||moves.length!==2)return false;
 const [a,b]=moves;
 return a?.from===b?.to&&a?.to===b?.from&&a?.from!==a?.to&&
  [a.from,a.to].includes('index.html')&&[a.from,a.to].every(path=>sourcePath(path)&&!path.includes('/')&&/\.html$/i.test(path))&&
  moves.every(({from,to})=>before.has(from)&&after.has(to)&&before.get(from)===after.get(to));
}
/** One history entry spans all page instances and master metadata, while only
 * newly added resource/page file bytes are captured, never an existing library. */
export function stageM5(project,mutate,{includeStyleDependencies=false,lookStyleWrite=null}={}){
 const original=m5Snapshot(project),fieldPresence=new Set(Object.keys(project)),
  originalFiles=project.files.map(f=>({...f})),
  paths=new Map(originalFiles.map(file=>[file.path,file.data]));
 const plan=includeStyleDependencies?planSiteTheme(project,[...sourcePages(project),...(project.editorStylePage?[project.editorStylePage]:[])]):null;
 const linked=new Map(plan?.after.map(file=>[file.path,file.data])||[]);
 let output;
 try{
  output=mutate(project);
  validateSource(project);
  const nextPaths=new Map(project.files.map(file=>[file.path,file.data]));
  const pageMoves=isHomeSwap(output?.pageMoves,paths,nextPaths)?output.pageMoves:null;
  const afterPaths=new Set(project.files.map(f=>f.path));
  const edited=new Set();
  for(const file of project.files){
   const before=paths.get(file.path);
   if(before===undefined||before===file.data)continue;
   const appendOnly=plan?.key===file.path&&atob(file.data).startsWith(atob(before));
   const authoredStyle=lookStyleWrite?.path===file.path&&file.path===managedSiteTheme(project)&&lookStyleWrite.data===file.data;
   if(!authoredStyle&&!appendOnly&&linked.get(file.path)!==file.data&&!pageMoves?.some(move=>move.to===file.path))
    fail('组件事务只能添加已确认的共享外观引用');
   edited.add(file.path);
  }
  const removed=originalFiles.filter(f=>!afterPaths.has(f.path)||edited.has(f.path)).map(f=>clone(f));
  const added=project.files.filter(f=>!paths.has(f.path)||edited.has(f.path)).map(f=>clone(f));
  if(removed.length+added.length>40||
     [...removed,...added].reduce((size,f)=>size+f.data.length,0)>10e6)
   fail('本次导入或页面更名超出历史安全上限');
  const before={...original,files:removed};
  const after=m5Snapshot(project,added);
  if(isPageRename(output?.from,output?.to,removed,added)){
   const pageRename={from:output.from,to:output.to};
   moveViewPaths(project,[pageRename]);
   return {before,after,output,pageRename};
  }
  if(pageMoves){moveViewPaths(project,pageMoves);return {before,after,output,pageMoves};}
  return {before,after,output};
 }catch(error){
  project.components=original.components;project.componentStyles=original.componentStyles;
  project.patches=original.patches;project.editorBindings=original.editorBindings;
  project.bindingDiagnostics=original.bindingDiagnostics;project.entry=original.entry;
  if(original.pageOrder===null)delete project.pageOrder;else project.pageOrder=clone(original.pageOrder);
  restorePageMetadata(project,original);
  project.files=originalFiles.map(f=>({...f}));
  for(const field of ['components','componentStyles','editorBindings','bindingDiagnostics','pageOrder'])
   if(!fieldPresence.has(field))delete project[field];
  throw error;
 }
}
export function m5NeedsPreviewReload(before,after,page){
 if(before.entry!==after.entry||after.entry!==page||before.files.length||after.files.length)return true;
 if(before.editorBindings?.[page]?.html!==after.editorBindings?.[page]?.html)return true;
 const sameSnapshot=(a,b)=>{
  if(!a||!b)return a===b;
  if(Object.hasOwn(a,'text')||Object.hasOwn(b,'text'))return Object.hasOwn(a,'text')&&Object.hasOwn(b,'text');
  if(a.tag!==b.tag||a.ns!==b.ns||a.pseudo!==b.pseudo||a.children?.length!==b.children?.length||
   JSON.stringify(a.styles)!==JSON.stringify(b.styles)||a.backgroundSrc!==b.backgroundSrc)return false;
  for(const key of new Set([...Object.keys(a.attrs||{}),...Object.keys(b.attrs||{})])){
   if(a.attrs?.[key]!==b.attrs?.[key]&&key!=='src'&&!(key==='href'&&a.tag==='a'))return false;
  }
  return a.children.every((node,index)=>sameSnapshot(node,b.children[index]));
 };
 const old=before.patches?.[page]||{},next=after.patches?.[page]||{};
 for(const [key,patch] of Object.entries(next)){
  const previous=old[key];
  if(previous?.element?.kind==='text'&&patch.element?.kind==='text'&&previous.element.text!==patch.element.text)return true;
  if(previous?.element?.kind==='snapshot'&&patch.element?.kind==='snapshot'&&
   !sameSnapshot(previous.element.snapshot,patch.element.snapshot))return true;
 }
 return false;
}
export function applyM5History(project,change,{forward=false}={}){
 const current=forward?change.after:change.before,other=forward?change.before:change.after;
 if(!current||!Array.isArray(current.components)||!Array.isArray(current.componentStyles)||
   !current.patches||typeof current.patches!=='object'||!current.editorBindings||typeof current.editorBindings!=='object'||!sourcePath(current.entry)||
   !Array.isArray(current.files)||!Array.isArray(other.files))
  fail('组件历史快照损坏');
 const previous=m5Snapshot(project);
 const fileSet=new Set([...current.files.map(f=>f.path),...other.files.map(f=>f.path)]);
 const beforeAll=project.files;
 try{
  project.files=project.files.filter(f=>!fileSet.has(f.path)).concat(clone(current.files));
  project.components=clone(current.components);
  project.componentStyles=clone(current.componentStyles);
  project.patches=clone(current.patches);
  project.editorBindings=clone(current.editorBindings);
  project.bindingDiagnostics=clone(current.bindingDiagnostics||{});
  project.entry=current.entry;
  if(current.pageOrder===undefined||current.pageOrder===null)delete project.pageOrder;
  else project.pageOrder=clone(current.pageOrder);
  restorePageMetadata(project,current);
  validateSource(project);
  const rename=change.pageRename;
  const from=forward?rename?.from:rename?.to,to=forward?rename?.to:rename?.from;
  if(isPageRename(from,to,other.files,current.files))moveViewPaths(project,[{from,to}]);
  const moves=forward?change.pageMoves:change.pageMoves?.map(({from,to})=>({from:to,to:from}));
  const bytes=files=>new Map(files.map(file=>[file.path,file.data]));
  // Identical source bytes can still belong to two distinct edited pages.
  if(isHomeSwap(moves,bytes(beforeAll),bytes(project.files)))moveViewPaths(project,moves);
  return {kind:'m5',path:project.entry,refresh:m5NeedsPreviewReload(previous,current,previous.entry)||other.files.length>0,refreshPatches:true,refreshPages:true};
 }catch(error){
  project.components=previous.components;project.componentStyles=previous.componentStyles;
  project.patches=previous.patches;project.editorBindings=previous.editorBindings;
  project.bindingDiagnostics=previous.bindingDiagnostics;project.entry=previous.entry;project.files=beforeAll;
  if(previous.pageOrder===null)delete project.pageOrder;else project.pageOrder=clone(previous.pageOrder);
  restorePageMetadata(project,previous);
  throw error;
 }
}
export function addNavigationMaster(project,{name='共享导航',license='原创'}={}){
 const master=newNavigationMaster({id:id(),name,license});
 project.components=[...(project.components||[]),master];
 return master;
}
export function addCapturedComponent(project,patch,{name,license='原创'}){
 const source=patch?.element;
 if(source?.kind!=='snapshot')fail('请选择一个含文字、图片或链接的 HTML 容器');
 const assets=new Set(project.files.map(file=>file.path));
 const getAsset=raw=>{
  const cleaned=raw?.replace(/^\//,'');
  if(assets.has(cleaned))return cleaned;
  try{const path=decodeURIComponent(cleaned);if(assets.has(path))return path;}catch{}
  fail('图片引用需要使用当前工程内的位图');
 };
 function normalize(node,root=false){
  if(Object.hasOwn(node,'text'))return {text:node.text};
  if(node.ns||node.pseudo||node.backgroundSrc)fail('此容器含 SVG、伪元素或外部背景，请独立保存这些图层');
  const attrs={};
  if(node.attrs?.class)attrs.class=node.attrs.class;
  if(node.tag==='button')attrs.type='button';
  if(node.tag==='img'){
   attrs.src=getAsset(node.attrs?.src);attrs.alt=node.attrs?.alt||'';
  }
  if(node.tag==='a'){
   const link=node.attrs?.href;
   attrs.href=link?.match(/^\/[^/]/)?link.slice(1):link;
  }
  const styles=Object.fromEntries(Object.entries(node.styles||{}).filter(([key,value])=>portableSnapshotStyle(key,value)));
  if(root)for(const key of ['position','left','top','right','bottom','width','height','translate','rotate','scale','transform','transform-origin','margin-top','margin-right','margin-bottom','margin-left'])delete styles[key];
  if(node.states!==undefined&&(node.tag!=='button'||!portableSnapshotStates(node.states)))fail('此按钮状态包含不能随组件导出的样式');
  return {tag:node.tag,attrs,styles,children:node.children.map(child=>normalize(child)),...(node.states?{states:structuredClone(node.states)}:{})};
 }
 const snapshot=normalize(source.snapshot,true);
 const master=createMasterFromPatch({element:{kind:'snapshot',snapshot,x:0,y:0,w:source.w,h:source.h}},{id:id(),name,category:'复合组件',license});
 project.components=[...(project.components||[]),master];
 return master;
}
export function promoteSelectedMaster(project,page,key,{name,license='原创',category='图形'}={}){
 const patch=project.patches?.[page]?.[key];
 if(!patch||patch.componentRef)fail('请选择普通独立图层，不可将关联实例作为另一个主件');
 const master=createMasterFromPatch(patch,{id:id(),name,category,license});
 project.components=[...(project.components||[]),master];
 // Opt-in: promoting an object creates the master and links that same object.
 patch.componentRef={masterId:master.id,overrides:{}};
 return master;
}
export function addInstance(project,page,masterId,{x=40,y=35,linked=true,flowEdge}={}){
 if(!project.files.some(f=>f.path===page&&/\.html?$/i.test(page)))
  fail('目标网页不存在');
 const master=(project.components||[]).find(m=>m.id===masterId);
 if(!master)fail('主组件不存在');
 const patch=instantiateComponent(master,{id:id(),x,y});
 materializeComponentInstance(patch.element,master,project.components);
 if(!linked)delete patch.componentRef;
 if(flowEdge==='start'||flowEdge==='end'){
  Object.assign(patch.css,{position:'relative',left:'auto',top:'auto',width:'100%',height:'auto'});
  patch.element.flowEdge=flowEdge;
 }
 (project.patches[page]??={})[selector(patch.element.id)]=patch;
 return {masterId,key:selector(patch.element.id),page};
}
export function editNavigationMaster(project,masterId,changes){
 const index=(project.components||[]).findIndex(m=>m.id===masterId);
 if(index<0)fail('主件不存在');
 const previous=structuredClone(project.components[index]);
 project.components[index]=updateNavigationMaster(project.components[index],changes);
 return syncComponentMaster(project,masterId,previous);
}
export function renameComponentMaster(project,masterId,name){
 const item=(project.components||[]).find(x=>x.id===masterId);
 if(!item)fail('主件不存在');
 item.name=name;
 validateComponents(project.components);
}
export function componentMasterUsage(project,masterId){
 const pages=Object.entries(project.patches||{}).flatMap(([path,patches])=>{
  const count=Object.values(patches).filter(patch=>patch.componentRef?.masterId===masterId).length;
  return count?[{path,count}]:[];
 });
 const masters=(project.components||[]).filter(item=>item.nested?.includes(masterId)).map(({id,name})=>({id,name}));
 const layouts=(project.publicLayouts||[]).filter(item=>item.regionIds.includes(masterId)).map(({id,name})=>({id,name}));
 return {pages,masters,layouts};
}
export function deleteComponentMaster(project,masterId){
 if(!project.components?.some(item=>item.id===masterId))fail('找不到要删除的母版');
 const {pages,masters,layouts}=componentMasterUsage(project,masterId);
 if(pages.length||masters.length||layouts.length)fail('母版仍被使用，请先解除关联或替换使用位置');
 project.components=project.components.filter(item=>item.id!==masterId);
}
export function canReplaceComponent(source,target){
 if(!source||!target||source.id===target.id||!!source.nav!==!!target.nav)return false;
 const a=source.template.element,b=target.template.element;
 if(a.kind!==b.kind)return false;
 const structural=new Set(['nav','header','footer','main']);
 return a.kind!=='snapshot'||(!structural.has(a.snapshot.tag)&&!structural.has(b.snapshot.tag))||a.snapshot.tag===b.snapshot.tag;
}
export function replaceComponentReferences(project,from,to){
 const previous=project.components?.find(item=>item.id===from);
 const replacement=project.components?.find(item=>item.id===to);
 if(!canReplaceComponent(previous,replacement))
  fail('请选择同类型的其他母版');
 const remap=(key,fields,available,match)=>{
  const original=fields.find(item=>item.id===key);
  if(!original)fail('原有覆盖找不到对应定义');
  const candidates=available.filter(item=>match(original,item));
  const direct=candidates.find(item=>item.id===original.id);
  if(direct)return direct.id;
  if(candidates.length!==1)fail('无法唯一映射「'+(original.label||original.name)+'」');
  return candidates[0].id;
 };
 const originalFields=componentContentFields(previous),nextFields=componentContentFields(replacement);
 const affectedParents=project.components.filter(item=>item.nested?.includes(from));
 const masters=project.components.map(item=>affectedParents.includes(item)?
  {...item,nested:item.nested.map(id=>id===from?to:id)}:item);
 validateComponents(masters);
 let instances=0;
 for(const patches of Object.values(project.patches||{}))for(const patch of Object.values(patches)){
  const ref=patch.componentRef;
  if(ref?.masterId!==from)continue;
  const priorVariant=ref.variantId;
  if(priorVariant)ref.variantId=remap(priorVariant,previous.variants||[],replacement.variants||[],
   (a,b)=>a.id===b.id||a.name===b.name);
  if(ref.overrides?.content){
   const content={};
   for(const [key,value] of Object.entries(ref.overrides.content)){
    const next=remap(key,originalFields,nextFields,(a,b)=>a.property===b.property&&(a.id===b.id||a.label===b.label));
    if(Object.hasOwn(content,next))fail('多个内容字段映射到了同一位置');
    content[next]=value;
   }
   ref.overrides.content=content;
  }
  ref.masterId=to;
  syncComponentInstance(patch,replacement,masters,previous,priorVariant||null);
  instances++;
 }
 project.components=masters;
 if(project.publicLayouts)project.publicLayouts=project.publicLayouts.map(item=>({
  ...item,regionIds:[...new Set(item.regionIds.map(id=>id===from?to:id))]
 }));
 for(const parent of affectedParents)syncComponentMaster(project,parent.id,parent);
 return {instances,parents:affectedParents.length};
}
export function saveComponentSlot(project,masterId,{candidate,label,value}){
 const index=(project.components||[]).findIndex(item=>item.id===masterId);
 const master=project.components?.[index];
 if(!master||master.nav)fail('请选择可编辑的复合主组件');
 const next=clone(master),fields=componentSlotCandidates(next.template.element),target=fields[candidate];
 if(!Number.isSafeInteger(candidate)||!target)fail('请选择结构中的文字、链接或图片');
 if(target.property==='src'&&!project.files.some(file=>file.path===value))fail('请使用工程内的图片资源');
 const slots=next.slots??=[];
 let slot=slots.find(item=>item.property===target.property&&item.path.join('/')===target.path.join('/'));
 const added=!slot;
 if(added){slot={id:id(),path:target.path,property:target.property};slots.push(slot);}
 slot.label=label;
 applyComponentContent(next.template.element,{[slot.id]:value},slots);
 const checked=validateComponents([next],{partial:true})[0];
 if(added&&target.legacy){
  for(const patches of Object.values(project.patches||{}))for(const patch of Object.values(patches)){
   const ref=patch.componentRef,content=ref?.overrides?.content;
   if(ref?.masterId!==masterId||!content||!Object.hasOwn(content,target.legacy))continue;
   content[slot.id]=content[target.legacy];delete content[target.legacy];
  }
 }
 project.components[index]=checked;
 return syncComponentMaster(project,masterId,master);
}
export function editNestedMaster(project,parentId,{childId,removeIndex}){
 const index=project.components.findIndex(item=>item.id===parentId);
 const parent=project.components[index],child=project.components.find(item=>item.id===childId);
 if(parent?.template.element.kind!=='snapshot'||parent.nav||(removeIndex===undefined&&child?.template.element.kind!=='snapshot'))
  fail('请选择 HTML 主组件作为容器和内容');
 const nested=[...(parent.nested||[])];
 if(removeIndex===undefined)nested.push(childId);
 else{
  if(!Number.isSafeInteger(removeIndex)||removeIndex<0||removeIndex>=nested.length)fail('子组件已不存在');
  nested.splice(removeIndex,1);
 }
 const next={...parent,nested};
 const masters=project.components.map(item=>item.id===parentId?next:item);
 project.components=validateComponents(masters);
 return syncComponentMaster(project,parentId,parent);
}
export function saveComponentVariant(project,masterId,{variantId,name,css}){
 const index=(project.components||[]).findIndex(item=>item.id===masterId);
 const master=project.components?.[index];
 if(!master)fail('请选择主组件');
 const variants=[...(master.variants||[])],old=variants.findIndex(item=>item.id===variantId);
 if(variantId&&old<0)fail('变体已不存在');
 const variant={id:variantId||id(),name,css};
 if(old<0)variants.push(variant);
 else variants[old]=variant;
 project.components[index]=validateComponents([{...master,variants}],{partial:true})[0];
 syncComponentMaster(project,masterId,master);
 return variant.id;
}
export function applyInstanceVariant(project,page,key,variantId){
 const patch=project.patches?.[page]?.[key],master=project.components?.find(item=>item.id===patch?.componentRef?.masterId);
 project.patches[page][key]=setComponentVariant(patch,master,variantId);
}
export function applyInstanceOverride(project,page,key,change){
 const patch=project.patches?.[page]?.[key];
 if(!patch?.componentRef)fail('请选择关联组件实例');
 const master=project.components.find(item=>item.id===patch.componentRef.masterId);
 const contentField=componentContentFields(master).find(field=>field.id===change.field);
 if(contentField){
  if(contentField.property==='src'&&!change.reset&&!project.files.some(file=>file.path===change.value))fail('请使用工程内的图片资源');
  project.patches[page][key]=setComponentContent(patch,master,change);
 }else{
  const next=setComponentOverride(patch,change);
  const property={height:'height',background:'background-color',color:'color',fontSize:'font-size'}[change.field];
  const inherited=componentBaseCSS(master,next.componentRef.variantId)[property];
  if(change.reset&&inherited!==undefined)(next.css??={})[property]=inherited;
  project.patches[page][key]=next;
 }
}
export function detachInstance(project,page,key){
 const patch=project.patches?.[page]?.[key];
 project.patches[page][key]=detachComponent(patch);
}
export function setInstanceVisibility(project,page,key,visible){
 const patch=project.patches?.[page]?.[key];
 if(!patch?.componentRef||patch.design?.locked)fail('请选择未锁定的关联实例');
 if(visible){
  if(patch.design)delete patch.design.hidden;
 }else{
  (patch.design??={}).hidden=true;
 }
}
export function replaceComponentMasterArtwork(project,masterId,artwork){
 const index=(project.components||[]).findIndex(item=>item.id===masterId);
 if(index<0)fail('找不到主件');
 const previous=project.components[index];
 if(previous.nav){
  const snapshot=artwork.element?.snapshot;
  if(snapshot?.tag!=='nav'||!snapshot.children.every(node=>node.tag==='a'&&node.children.length===1&&typeof node.children[0].text==='string'))
   fail('导航只能包含有名称和地址的链接');
  const links=snapshot.children.map(node=>({label:node.children[0].text,href:node.attrs.href}));
  const canonical=updateNavigationMaster(previous,{links});
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  if(!same(canonical.template.element.snapshot,snapshot)||
     !same(previous.template.design||{},artwork.design||{}))
   fail('此导航只支持修改链接和整体颜色或文字样式');
  const values={links};
  const original=previous.template.css||{},edited=artwork.css||{};
  for(const property of new Set([...Object.keys(original),...Object.keys(edited)])){
   const value=edited[property];
   if(value===original[property])continue;
   if(property==='color'||property==='background-color'){
    const color=parseColor(value);
    if(!color||color.a!==1)fail('导航颜色需要使用不透明纯色');
    values[property==='color'?'color':'background']=color.hex;
   }else if(property==='font-size'&&/^\d+(?:\.\d+)?px$/.test(value))values.fontSize=parseFloat(value);
   else if(property==='font-family')values.fontFamily=value;
   else fail('此导航只支持修改链接和整体颜色或文字样式');
  }
  return editNavigationMaster(project,masterId,values);
 }
 const fresh=createMasterFromPatch(artwork,previous);
 if(previous.lookClass)fresh.lookClass=previous.lookClass;
 const oldElement=previous.template.element,newElement=fresh.template.element;
 const shape=node=>Object.hasOwn(node,'text')?'text':[node.tag,(node.children||[]).map(shape)];
 const keepsFieldPaths=(before,after)=>!!after&&
  (Object.hasOwn(before,'text')?Object.hasOwn(after,'text'):
   before.tag===after.tag&&(before.children||[]).every((node,i)=>keepsFieldPaths(node,after.children?.[i])));
 const comparison=clone(oldElement.snapshot);
 let slots=clone(previous.slots||[]);
 const oldLegacy=componentSlotCandidates(oldElement).filter(item=>item.legacy).map(item=>({id:item.legacy,path:item.path}));
 const addressed=[...slots,...oldLegacy];
 for(const path of artwork.removedSnapshotPaths||[]){
  if(!comparison||!Array.isArray(path)||!path.length||path.some(index=>!Number.isSafeInteger(index)||index<0))fail('母版移除位置无效');
  let parent=comparison;
  for(const index of path.slice(0,-1))parent=parent?.children?.[index];
  const removed=path.at(-1),depth=path.length-1;
  if(!parent?.children?.[removed])fail('母版移除位置已变化');
  for(const field of addressed){
   if(field.path.length<=depth||!path.slice(0,-1).every((index,i)=>field.path[i]===index))continue;
   if(field.path[depth]===removed)fail('不能移除实例正在使用的内容插槽');
   if(field.path[depth]>removed)field.path[depth]--;
  }
  parent.children.splice(removed,1);
 }
 if(oldElement.kind==='snapshot'&&(previous.slots?.length||componentContentFields(previous).length)&&
    (newElement.kind!=='snapshot'||(artwork.appendedSnapshotPaths?.length?!keepsFieldPaths(comparison,newElement.snapshot):JSON.stringify(shape(comparison))!==JSON.stringify(shape(newElement.snapshot)))))
  fail('内容插槽依赖现有结构，请保持其位置和类型');
 if(slots.length)fresh.slots=slots;
 if(oldLegacy.some(field=>!componentSlotCandidates(newElement).some(item=>item.legacy===field.id&&item.path.join('/')===field.path.join('/'))))
  fail('请保留实例的默认内容位置');
 if(previous.variants)fresh.variants=clone(previous.variants);
 if(previous.nested)fresh.nested=clone(previous.nested);
 const masters=project.components.map((item,i)=>i===index?fresh:item);
 validateComponents(masters);
 const fields=new Map(componentContentFields(fresh).map(({id,property})=>[id,property]));
 if(componentContentFields(previous).some(({id,property})=>fields.get(id)!==property))
  fail('请保留实例可以单独编辑的内容');
 project.components=masters;
 return syncComponentMaster(project,masterId,previous);
}
export function updateMasterFromInstance(project,page,key){
 const patch=project.patches?.[page]?.[key],masterId=patch?.componentRef?.masterId;
 if(!masterId)fail('请先选择关联实例');
 if(patch.componentRef.variantId)fail('请先切换到默认外观再更新主件');
 const index=project.components.findIndex(m=>m.id===masterId);
 if(index<0)fail('找不到主件');
 if(project.components[index].nav)fail('导航主件请使用导航链接编辑器');
 const source=clone(patch);
 const previous=project.components[index];
 if(previous.lookClass)fail('请打开外观原版编辑并保存，避免绕过原版草稿。');
 if(previous.nested?.length)source.element.snapshot.children.splice(previous.template.element.snapshot.children.length);
 const defaults=componentContentValues(previous.template.element,previous.slots);
 const inherited=Object.fromEntries(Object.keys(patch.componentRef.overrides?.content||{}).map(key=>[key,defaults[key]]));
 applyComponentContent(source.element,inherited,previous.slots);
 const fresh=createMasterFromPatch({...source,componentRef:undefined},{id:masterId,
  name:project.components[index].name,category:project.components[index].category,
  license:project.components[index].license});
 if(previous.slots?.length){
  if(JSON.stringify(fresh.template.element.snapshot)!==JSON.stringify(previous.template.element.snapshot))
   fail('内部结构或内容有改动。请在主组件内容插槽内更新，避免实例同步指向其他位置。');
  fresh.slots=clone(previous.slots);
 }
 if(previous.variants)fresh.variants=clone(previous.variants);
 if(previous.nested)fresh.nested=clone(previous.nested);
 project.components[index]=fresh;
 return syncComponentMaster(project,masterId,previous);
}
/** Creates a fully detached copy of the current HTML page in its directory.
 * All editor-owned object identities are regenerated; source/native selectors
 * stay valid because the original HTML bytes are copied verbatim. Relative
 * links remain rooted in the same directory, so cross-directory cloning is
 * intentionally disallowed rather than silently breaking resource paths. */
function commonMaster(project,patch){
  if(patch.element?.parent||patch.design?.deleted||patch.design?.hidden)return null;
  const master=patch.componentRef&&(project.components||[]).find(item=>item.id===patch.componentRef.masterId);
  const tag=master?.template?.element?.snapshot?.tag;
  return master&&(master.nav||['nav','header','footer'].includes(tag))?{master,tag}:null;
}
export function hasPageCommonComponents(project,page=project.entry){
 return Object.values(project.patches?.[page]||{}).some(patch=>commonMaster(project,patch));
}
export function publicLayoutRegions(project,page){
 const ids=new Set();
 const patches=project.patches?.[page]||{};
 return Object.entries(patches).flatMap(([key,patch])=>{
  const region=commonMaster(project,patch);
  if(region){
   if(ids.has(region.master.id))return [];
   ids.add(region.master.id);
   return [{id:region.master.id,name:region.master.name,...region}];
  }
  const element=patch.element,tag=element?.snapshot?.tag;
  if(patch.componentRef||patch.design?.hidden||patch.design?.deleted||element?.parent||
     element?.kind!=='snapshot'||!['nav','header','footer'].includes(tag)||
     Object.keys(patches).some(other=>other.startsWith(key+' ')))return [];
  return [{id:key,key,tag,name:patch.design?.name||(tag==='header'?'页眉':tag==='nav'?'导航':'页脚')}];
 });
}
export function capturePublicLayout(project,page,name,selectedIds,{linkSource=false,nativeRegion,contentTargets}={}){
 if(!sourcePages(project).includes(page))fail('请选择要提取版式的网页');
 if(typeof name!=='string'||!name.trim())fail('请输入公共版式名称');
 const available=publicLayoutRegions(project,page);
 if(nativeRegion&&['nav','header','footer'].includes(nativeRegion.artwork?.element?.snapshot?.tag))
  available.push({id:nativeRegion.key,name:nativeRegion.name,native:true});
 if(selectedIds?.some(id=>!available.some(region=>region.id===id)))fail('页面上的公共区域已变化，请重新选择');
 const selected=selectedIds?available.filter(region=>selectedIds.includes(region.id)):available;
 const regionIds=selected.map(region=>{
  if(region.master)return region.master.id;
  const base=(name.trim()+' · '+region.name).slice(0,60);
  let title=base;
  for(let index=2;(project.components||[]).some(master=>master.name.toLowerCase()===title.toLowerCase());index++)
   title=base+' '+index;
  if(region.native)return addCapturedComponent(project,nativeRegion.artwork,{name:title}).id;
  if(linkSource)return promoteSelectedMaster(project,page,region.key,{name:title,category:'公共区域'}).id;
  const master=createMasterFromPatch(project.patches[page][region.key],{id:id(),name:title,category:'公共区域'});
  project.components=[...(project.components||[]),master];
  return master.id;
 });
 if(!regionIds.length)fail('先将页眉、导航或页脚设为共享母版');
 const layout={id:id(),name:name.trim(),regionIds,contentZoneId:id()};
 if(contentTargets?.length){
  const names=new Set();
  layout.contentZones=contentTargets.map(({name,tag},index)=>{
   const base=String(name||'正文').trim().replace(/[\x00-\x1f]/g,' ').slice(0,50)||'正文';
   let unique=base;
   for(let suffix=2;names.has(unique);suffix++)unique=base+' '+suffix;
   names.add(unique);
   return {id:index===0?layout.contentZoneId:id(),name:unique,tag};
  });
 }
 project.publicLayouts=[...(project.publicLayouts||[]),layout];
 if(linkSource){
  const former=project.publicLayouts.find(item=>item.id===project.pagePublicLayouts?.[page]);
  syncPublicContentCSS(project,page,publicLayoutContentFor(former,project.pagePublicLayoutVariants?.[page]),{});
  project.pagePublicLayouts={...project.pagePublicLayouts,[page]:layout.id};
  if(contentTargets!==undefined)project.pagePublicLayoutTargets={...project.pagePublicLayoutTargets,[page]:Object.fromEntries((layout.contentZones||[]).map((zone,index)=>[zone.id,[contentTargets[index].key]]))};
  if(project.pagePublicLayoutVariants)delete project.pagePublicLayoutVariants[page];
 }
 return layout;
}
function insertPublicRegion(project,page,master,edge){
 return addInstance(project,page,master.id,{x:0,y:0,flowEdge:edge}).key;
}
export function planPublicLayoutApplication(project,page,layoutId){
 if(!sourcePages(project).includes(page))fail('请选择网页');
 const layout=project.publicLayouts?.find(item=>item.id===layoutId);
 if(!layout)fail('公共版式已不存在');
 const existing=new Set(Object.values(project.patches[page]||{}).filter(patch=>!patch.design?.deleted).map(patch=>patch.componentRef?.masterId));
 const regions=layout.regionIds.map(id=>{
  const master=project.components.find(item=>item.id===id);
  return {master,action:existing.has(id)?'keep':'insert',edge:master.template.element.snapshot.tag==='footer'?'end':'start'};
 });
 return {layout,regions};
}
export function applyPublicLayout(project,page,layoutId,targets,variantId){
 const {layout,regions}=planPublicLayoutApplication(project,page,layoutId);
 if(!publicLayoutZones(layout).length)targets={};
 const inserted=[];
 for(const {master,action,edge} of regions){
  if(action==='keep')continue;
  inserted.push(insertPublicRegion(project,page,master,edge));
 }
 const previous=project.publicLayouts.find(item=>item.id===project.pagePublicLayouts?.[page]);
 const previousCSS=publicLayoutContentFor(previous,project.pagePublicLayoutVariants?.[page]);
 const effectiveVariant=variantId??(previous?.id===layoutId?project.pagePublicLayoutVariants?.[page]:'');
 const effectiveCSS=publicLayoutContentFor(layout,effectiveVariant);
 if(targets!==undefined){
  syncPublicContentCSS(project,page,previousCSS,{});
  project.pagePublicLayoutTargets={...project.pagePublicLayoutTargets,[page]:clone(targets)};
 }
 syncPublicContentCSS(project,page,targets===undefined?previousCSS:{},effectiveCSS);
 project.pagePublicLayouts={...project.pagePublicLayouts,[page]:layout.id};
 const variants={...project.pagePublicLayoutVariants};
 if(effectiveVariant)variants[page]=effectiveVariant;else delete variants[page];
 if(Object.keys(variants).length)project.pagePublicLayoutVariants=variants;else delete project.pagePublicLayoutVariants;
 return {inserted,contentZoneId:layout.contentZoneId};
}
export function detachPublicLayoutContent(project,page,{keepAppearance=true}={}){
 const layout=project.publicLayouts?.find(item=>item.id===project.pagePublicLayouts?.[page]);
 if(!layout)fail('此页没有关联公共版式');
 if(!keepAppearance)
  syncPublicContentCSS(project,page,publicLayoutContentFor(layout,project.pagePublicLayoutVariants?.[page]),{});
 project.pagePublicLayoutTargets={...project.pagePublicLayoutTargets,[page]:[]};
}
export function publicLayoutContentFor(layout,variantId){
 if(!variantId)return layout?.contentCSS||{};
 const variant=layout?.variants?.find(item=>item.id===variantId);
 if(!variant)fail('正文版式变体已不存在');
 return {...layout.contentCSS,...variant.css};
}
export function addPublicLayoutVariant(project,layoutId,name,css){
 const layout=project.publicLayouts?.find(item=>item.id===layoutId);
 if(!layout||typeof name!=='string'||!name.trim())fail('请选择公共版式并填写变体名称');
 validatePublicContentCSS(css);
 const variant={id:id(),name:name.trim(),css:clone(css)};
 layout.variants=[...(layout.variants||[]),variant];
 return variant;
}
function defaultPublicContentTargets(patches){
 const targets=Object.keys(patches).filter(key=>!patches[key].element?.parent&&patches[key].element?.snapshot?.tag==='main');
 return targets.length===1?targets:[];
}
function zoneMappings(project,page,zones){
 const targets=project.pagePublicLayoutTargets?.[page];
 if(targets&&!Array.isArray(targets))return targets;
 return zones.length?{[zones[0].id]:targets??defaultPublicContentTargets(project.patches[page]||{})}:{};
}
export function publicLayoutZoneUsage(project,layoutId,zoneId){
 const layout=project.publicLayouts?.find(item=>item.id===layoutId);
 if(!layout)return [];
 const zones=publicLayoutZones(layout);
 return Object.entries(project.pagePublicLayouts||{}).flatMap(([page,id])=>{
  if(id!==layoutId)return [];
  const targets=zoneMappings(project,page,zones)[zoneId]||[];
  return targets.length?[{page,targets}]:[];
 });
}
export function editPublicLayoutZone(project,layoutId,zoneId,{name,replacementId}={}){
 const layout=project.publicLayouts?.find(item=>item.id===layoutId);
 if(!layout)fail('公共版式已不存在');
 const zones=publicLayoutZones(layout),zone=zones.find(item=>item.id===zoneId);
 if(!zone)fail('独立正文区已不存在');
 if(name!==undefined){
  if(typeof name!=='string'||!name.trim())fail('请输入正文区名称');
  layout.contentZones=zones.map(item=>item.id===zoneId?{...item,name:name.trim()}:item);
  return;
 }
 const remaining=zones.filter(item=>item.id!==zoneId);
 if(replacementId&&!remaining.some(item=>item.id===replacementId))fail('请重新选择迁入的正文区');
 for(const [page,id] of Object.entries(project.pagePublicLayouts||{})){
  if(id!==layoutId)continue;
  const targets=clone(zoneMappings(project,page,zones)),moved=targets[zoneId]||[];
  delete targets[zoneId];
  if(replacementId&&moved.length)(targets[replacementId]??=[]).push(...moved);
  project.pagePublicLayoutTargets={...project.pagePublicLayoutTargets,[page]:targets};
 }
 layout.contentZones=remaining;
}
function syncPublicContentCSS(project,page,before,after){
 const patches=project.patches[page]??={};
 const mapped=project.pagePublicLayoutTargets?.[page];
 const targets=mapped?publicLayoutTargetKeys(mapped):defaultPublicContentTargets(patches);
 for(const target of targets){
  const patch=patches[target]||{};
  if(patch.design?.deleted||patch.design?.locked)continue;
  const css={...patch.css};
  for(const key of new Set([...Object.keys(before),...Object.keys(after)])){
   if(Object.hasOwn(css,key)&&css[key]!==before[key])continue;
   if(Object.hasOwn(after,key))css[key]=after[key];else delete css[key];
  }
  if(Object.keys(css).length||patch.css)patches[target]={...patch,css};
 }
}
export function updatePublicLayoutContent(project,layoutId,css){
 validatePublicContentCSS(css);
 const layout=project.publicLayouts?.find(item=>item.id===layoutId);
 if(!layout)fail('公共版式已不存在');
 for(const [page,id] of Object.entries(project.pagePublicLayouts||{}))
  if(id===layoutId){
   const variant=layout.variants?.find(item=>item.id===project.pagePublicLayoutVariants?.[page]);
   syncPublicContentCSS(project,page,{...layout.contentCSS,...variant?.css},{...css,...variant?.css});
  }
 layout.contentCSS=clone(css);
}
const pageDirectory=path=>path.slice(0,path.lastIndexOf('/')+1);
export function pageCreationPath(project,name,mode,slug){
 const directory=mode==='duplicate'?pageDirectory(project.entry):'';
 const candidates=project.files.filter(file=>pageDirectory(file.path)===directory)
  .map(file=>({path:file.path.slice(directory.length)}));
 return directory+(slug||nextPageSlug(name,candidates))+'.html';
}
export function duplicateHTMLPage(project,targetPath,{inheritCommon=false}={}){
 const sourcePage=project.entry;
 if(!sourcePath(sourcePage)||!sourcePath(targetPath)||pageDirectory(sourcePage)!==pageDirectory(targetPath))
  fail('完整页面独立复制仅支持同目录 HTML 页面');
 if(!/\.html?$/i.test(targetPath)||project.files.some(file=>file.path.toLowerCase()===targetPath.toLowerCase()))fail('目标页面路径无效或已存在');
 const source=project.files.find(f=>f.path===sourcePage);
 if(!source||!/\.html?$/i.test(sourcePage))fail('来源页面不存在');
 const oldPatches=project.patches[sourcePage]||{},mapping=new Map(),objectIds=new Map();
 for(const [key,patch] of Object.entries(oldPatches)){
  if(patch.element){
   const oldId=patch.element.id;
   const freshId=id();
   objectIds.set(key,freshId);
   mapping.set(key,patch.element.kind==='group'?'@group:'+freshId:selector(freshId));
   if(typeof oldId!=='string')fail('来源页面存在无效对象标识');
  }
 }
 const duplicated={};let sharedCommon=0;
 for(const [key,original]of Object.entries(oldPatches)){
  const patch=remapEditorPatchReferences(clone(original),mapping),nextKey=remapEditorLocator(key,mapping);
  if(Object.hasOwn(duplicated,nextKey))fail('复制后的对象标识发生冲突');
  if(patch.element){
   patch.element.id=objectIds.get(key);
   if(inheritCommon&&commonMaster(project,original))sharedCommon++;
   else delete patch.componentRef;
   delete patch.element.svg;
   delete patch.element.previewSrc;
  }
  duplicated[nextKey]=patch;
 }
 project.files.push({path:targetPath,data:source.data});
 project.patches[targetPath]=duplicated;
 if(inheritCommon&&project.pagePublicLayouts?.[sourcePage]){
  project.pagePublicLayouts[targetPath]=project.pagePublicLayouts[sourcePage];
  const targets=project.pagePublicLayoutTargets?.[sourcePage];
  if(targets){
   const remap=keys=>keys.map(key=>remapEditorLocator(key,mapping));
   project.pagePublicLayoutTargets[targetPath]=Array.isArray(targets)?remap(targets):
    Object.fromEntries(Object.entries(targets).map(([id,keys])=>[id,remap(keys)]));
  }
  const variant=project.pagePublicLayoutVariants?.[sourcePage];
  if(variant)project.pagePublicLayoutVariants[targetPath]=variant;
 }
 if(project.editorBindings?.[sourcePage]){
  const binding=clone(project.editorBindings[sourcePage]),pageId=id();
  project.editorBindings[targetPath]={...binding,pageId,
   html:binding.html.replace(/(<html\b[^>]*\bdata-studio-page=")[-a-z0-9]+(")/i,(_all,start,end)=>start+pageId+end)};
 }
 return {source:sourcePage,path:targetPath,copiedObjects:mapping.size,detached:!sharedCommon,sharedCommon};
}
export function addHTMLPage(project,{name,slug,mode='blank',masterId,layout,inheritCommon=false,publicLayoutId}){
 if(typeof name!=='string'||!name.trim()||name.trim().length>100||/[<>\x00-\x1f]/.test(name))
  fail('页面名称无效');
 if(slug&&(typeof slug!=='string'||!/^[a-z0-9][a-z0-9_-]{0,47}$/i.test(slug)))fail('页面路径请使用英文、数字或短横线');
 const path=pageCreationPath(project,name,mode,slug);
 const previousPageOrder=sourcePages(project);
 if(!sourcePath(path)||project.files.some(f=>f.path.toLocaleLowerCase()===path.toLocaleLowerCase()))
  fail('页面路径已存在，不能覆盖');
 if(!['blank','layout','shared','independent','duplicate'].includes(mode))fail('未知的页面模板模式');
 if(!['blank','layout','duplicate'].includes(mode)&&!masterId)fail('选择要在新页面放置的主组件');
 if(mode==='duplicate'){
  const result=duplicateHTMLPage(project,path,{inheritCommon});
  project.pageOrder=[...previousPageOrder,path];
  project.entry=path;
  return {path,mode,instance:null,...result};
 }
 if(mode==='layout'&&!Object.hasOwn(basicLayouts,layout))fail('请选择基础布局');
 const from=project.entry,sourcePatches=project.patches?.[from]||{};
 const file={path,data:base64(bodyHTML(name.trim()))};
 project.files.push(file);
 if(managedSiteTheme(project)){
  const linked=planSiteTheme(project,[path]).after.find(candidate=>candidate.path===path);
  if(linked)file.data=linked.data;
 }
 project.patches[path]={};
 project.pageOrder=[...previousPageOrder,path];
 const selectedLayout=publicLayoutId&&(project.publicLayouts||[]).find(item=>item.id===publicLayoutId);
 if(publicLayoutId&&!selectedLayout)fail('公共版式已不存在');
 const common=selectedLayout?selectedLayout.regionIds.map(masterId=>{
  const master=project.components.find(item=>item.id===masterId);
  return {master,tag:master.template.element.snapshot.tag};
 }):inheritCommon&&['blank','layout'].includes(mode)?Object.values(sourcePatches).map(patch=>commonMaster(project,patch)).filter(Boolean):[];
 const used=new Set();
 function insertCommon(master){
  insertPublicRegion(project,path,master,master.template.element.snapshot.tag==='footer'?'end':'start');
  used.add(master.id);
 }
 for(const {master,tag} of common)if(tag!=='footer'&&!used.has(master.id)){
  insertCommon(master);
 }
 if(mode==='layout')Object.assign(project.patches[path],buildBasicLayout(layout,{name:name.trim(),standalone:false}));
 for(const {master,tag} of common)if(tag==='footer'&&!used.has(master.id)){
  insertCommon(master);
 }
 if(selectedLayout){
  if(selectedLayout.contentZones){
   const targets={},zones=publicLayoutZones(selectedLayout);
   for(const [key,patch] of Object.entries(project.patches[path])){
    if(patch.element?.parent)continue;
    const zone=zones.find(item=>item.tag===patch.element?.snapshot?.tag);
    if(zone)(targets[zone.id]??=[]).push(key);
   }
   project.pagePublicLayoutTargets={...project.pagePublicLayoutTargets,[path]:targets};
  }
  syncPublicContentCSS(project,path,{},selectedLayout.contentCSS||{});
  project.pagePublicLayouts={...project.pagePublicLayouts,[path]:selectedLayout.id};
 }
 const navigation=(project.components||[]).find(item=>item.id===masterId)?.nav;
 const result=['blank','layout'].includes(mode)?null:addInstance(project,path,masterId,{x:0,y:0,linked:mode==='shared',...(navigation?{flowEdge:'start'}:{})});
 project.entry=path;
 return {path,mode,instance:result};
}

/** Explicit, reversible page ordering. No URLs or source HTML are rewritten. */
export function moveHTMLPage(project,path,direction){
 if(![-1,1].includes(direction))fail('页面排序方向无效');
 const order=sourcePages(project),index=order.indexOf(path),target=index+direction;
 if(index<0||target<0||target>=order.length)fail('页面已处于边界或路径不存在');
 [order[index],order[target]]=[order[target],order[index]];
 project.pageOrder=order;
 return {pageOrder:order,path};
}
export function setHTMLPageGroup(project,path,name){
 return setPageMetadata(project,path,name,'pageGroups');
}
export function setHTMLPageName(project,path,name){
 return setPageMetadata(project,path,name,'pageNames');
}
function setPageMetadata(project,path,name,field){
 if(!sourcePages(project).includes(path))fail('所选页面不存在');
 if(typeof name!=='string'||name.length>60||/[\x00-\x1f]/.test(name))fail('名称无效');
 const group=name.trim();
 const entries={...project[field]};
 if(group)entries[path]=group;
 else delete entries[path];
 if(Object.keys(entries).length)project[field]=entries;
 else delete project[field];
 return group;
}
export function deleteHTMLPage(project,path){
 const pages=sourcePages(project);
 if(!pages.includes(path))fail('所选页面不存在');
 if(pages.length===1)fail('项目至少需要保留一个页面');
 if(path===project.projectCover)fail('该页面正在用作项目封面，请先更换封面');
 if(/^index\.html?$/i.test(path))fail('该页面是网站首页，请先更换首页');
 const leaf=path.split('/').at(-1),needles=new Set([path,leaf,encodeURIComponent(path),encodeURIComponent(leaf)]);
 const references=text=>[...needles].some(value=>text.includes(value));
 for(const file of project.files){
  if(file.path===path||!/\.(?:html?|css|[mc]?js|svg|json)$/i.test(file.path))continue;
  if(file.data.length>8e6)fail('无法检查大型源文件 '+file.path+' 的页面链接');
  const bytes=Uint8Array.from(atob(file.data),char=>char.charCodeAt(0));
  if(references(new TextDecoder().decode(bytes)))fail('源文件 '+file.path+' 仍引用该页面');
 }
 for(const master of project.components||[])
  if(references(JSON.stringify(master.template)))fail('母版「'+master.name+'」仍引用该页面');
 for(const [owner,patches] of Object.entries(project.patches||{}))
  if(owner!==path&&references(JSON.stringify(patches)))fail('页面 '+owner+' 的编辑内容仍引用该页面');
 const index=pages.indexOf(path);
 setHTMLPageGroup(project,path,'');
 setHTMLPageName(project,path,'');
 if(project.pagePublicLayouts){
  delete project.pagePublicLayouts[path];
  if(!Object.keys(project.pagePublicLayouts).length)delete project.pagePublicLayouts;
 }
 if(project.pagePublicLayoutTargets){
  delete project.pagePublicLayoutTargets[path];
  if(!Object.keys(project.pagePublicLayoutTargets).length)delete project.pagePublicLayoutTargets;
 }
 if(project.pagePublicLayoutVariants){
  delete project.pagePublicLayoutVariants[path];
  if(!Object.keys(project.pagePublicLayoutVariants).length)delete project.pagePublicLayoutVariants;
 }
 project.pageOrder=pages.filter(page=>page!==path);
 project.files=project.files.filter(file=>file.path!==path);
 for(const map of [project.patches,project.editorBindings,project.bindingDiagnostics])if(map)delete map[path];
 if(project.entry===path)project.entry=project.pageOrder[Math.min(index,project.pageOrder.length-1)];
 return {path,entry:project.entry};
}
const linkRebase=(input,from,to,owner='index.html')=>{
 if(typeof input!=='string'||/^(?:[a-z][\w+.-]*:|\/\/|#|\?)/i.test(input))return input;
 const match=/^([^?#]+)([?#][\s\S]*)?$/.exec(input);
 if(!match)return input;
 const [,path,suffix='']=match;
 try{
  const base='https://webcraft.invalid/';
  const target=new URL(path,new URL(owner,base));
  if(target.origin!==new URL(base).origin||decodeURIComponent(target.pathname.slice(1))!==from)return input;
  return path.slice(0,path.lastIndexOf('/')+1)+to.split('/').at(-1)+suffix;
 }catch{return input;}
};
const rewriteSnapshotLinks=(node,from,to)=>{
 if(!node||typeof node!=='object')return;
 if(typeof node.attrs?.href==='string')
  node.attrs.href=linkRebase(node.attrs.href,from,to);
 for(const child of node.children||[])rewriteSnapshotLinks(child,from,to);
};
/** Safe same-directory page rename. M5-owned navigation link dependencies are
 * retargeted. Arbitrary author HTML/JS source references require the existing
 * reviewed M1 rename flow, not a blind text substitution. */
export function renameHTMLPage(project,from,newSlug,{checkSelf=false}={}){
 if(!sourcePath(from)||!/^[-a-z0-9_]+\.html?$/i.test(from.split('/').at(-1))||
  typeof newSlug!=='string'||!/^[a-z0-9][a-z0-9_-]{0,47}$/i.test(newSlug))
  fail('请选择 HTML 页面及有效的新文件名');
 const directory=from.slice(0,from.lastIndexOf('/')+1),to=directory+newSlug+'.html';
 const oldLeaf=from.slice(directory.length);
 const source=project.files.find(file=>file.path===from);
 if(!source||project.files.some(file=>file.path.toLowerCase()===to.toLowerCase()))
  fail('原页面不存在或新文件名已被占用');
 if(from===to)fail('新旧页面名称相同');
 // Every original source text is checked for known literal path references.
 // Master navigation and editor patches live in the M5 model and are rebased
 // separately below. Source JavaScript must not be silently rewritten.
 for(const file of project.files){
  if(file.path===from&&!checkSelf||!/\.(?:html?|css|[mc]?js|svg|json)$/i.test(file.path))continue;
  if(file.data.length>8e6)fail('页面更名遇到超出审核上限的源码文件');
  const decoded=new TextDecoder('utf-8',{fatal:true}).decode(
   Uint8Array.from(atob(file.data),ch=>ch.charCodeAt(0)));
  if([from,oldLeaf,encodeURIComponent(from)].some(path=>decoded.includes(path)))
   fail('原始源码文件 '+file.path+' 直接引用旧路径，请先使用安全文件更名审核工具');
 }
 const originalOrder=sourcePages(project);
 source.path=to;
 const remapKey=(map)=>{
  if(!map||!Object.hasOwn(map,from))return;
  if(Object.hasOwn(map,to))fail('目标页面已有源数据');
  map[to]=map[from];delete map[from];
 };
 for(const map of [project.patches,project.editorBindings,project.bindingDiagnostics])
  remapKey(map);
 for(const patches of Object.values(project.patches||{}))for(const patch of Object.values(patches)){
  const content=patch.componentRef?.overrides?.content;
  if(!content)continue;
  const master=(project.components||[]).find(item=>item.id===patch.componentRef.masterId);
  for(const {id,property} of componentContentFields(master))if(property==='href'&&content[id])
   content[id]=linkRebase(content[id],from,to);
 }
 for(const master of project.components||[]){
  const oldMaster=clone(master);
  if(master.nav){
   master.nav.links=master.nav.links.map(link=>({
    ...link,href:linkRebase(link.href,from,to)
   }));
   master.template.element.snapshot=
    updateNavigationMaster(oldMaster,{links:master.nav.links}).template.element.snapshot;
  }else if(master.template.element.kind==='snapshot')
   rewriteSnapshotLinks(master.template.element.snapshot,from,to);
  syncComponentMaster(project,master.id,oldMaster);
 }
 // Detached instances must not rejoin master links, but links referencing a
 // renamed page still need to work in the exported website.
 for(const [owner,page] of Object.entries(project.patches||{}))
  for(const patch of Object.values(page)){
   if(patch.element?.kind==='snapshot')
    rewriteSnapshotLinks(patch.element.snapshot,from,to);
   if(patch.attributes?.href)
    patch.attributes.href=linkRebase(patch.attributes.href,from,to,owner);
  }
 project.pageOrder=originalOrder.map(path=>path===from?to:path);
 for(const field of ['pageGroups','pageNames','pagePublicLayouts','pagePublicLayoutTargets','pagePublicLayoutVariants']){
  if(!Object.hasOwn(project[field]||{},from))continue;
  const {[from]:name,...remaining}=project[field];
  project[field]={...remaining,[to]:name};
 }
 if(project.entry===from)project.entry=to;
 return {from,to,updatedNavigation:true,pageOrder:clone(project.pageOrder)};
}
export function setHTMLHomepage(project,path){
 const home='index.html';
 if(path===home)return null;
 if(!sourcePages(project).includes(path)||!/^[-a-z0-9_]+\.html$/i.test(path))
  fail('请选择根目录中的 HTML 页面作为首页');
 const existing=project.files.find(file=>file.path.toLowerCase()===home);
 if(!existing)return renameHTMLPage(project,path,'index',{checkSelf:true});
 if(existing.path!==home)fail('请先将现有首页文件名规范为 index.html');
 let temp='webcraft-home-swap';
 for(let suffix=2;project.files.some(file=>file.path.toLowerCase()===temp+'.html');suffix++)
  temp='webcraft-home-swap-'+suffix;
 renameHTMLPage(project,home,temp,{checkSelf:true});
 renameHTMLPage(project,path,'index',{checkSelf:true});
 renameHTMLPage(project,temp+'.html',path.slice(0,-5));
 return {pageMoves:[{from:path,to:home},{from:home,to:path}],path:home};
}

export function saveProjectStyle(project,{name,category='外观',license='原创',style}){
 const entry={id:id(),name,category,license,style:validatePresetStyle(style)};
 project.componentStyles=[...(project.componentStyles||[]),entry];
 validateProjectStyles(project.componentStyles);
 return entry;
}
export function applyProjectStyle(project,page,key,styleId,applyLayerStyle){
 const style=(project.componentStyles||[]).find(item=>item.id===styleId);
 if(!style)fail('工程样式不存在');
 const patch=project.patches?.[page]?.[key];
 if(!patch)fail('请先选择一个可编辑图层');
 const updated=applyLayerStyle(patch,style.style);
 updated.componentStyleSource=styleId; // provenance only, never live-coupled
 project.patches[page][key]=updated;
 return updated;
}
