import {managedSiteTheme} from './site-design-theme.js';
import {instantiateComponent} from './m5-component-model.js';
import {validateSource,publicLayoutZones} from './source-project.js';
import {esc} from './render.js';
import {applyPublicLayout} from './m5-project-ops.js';
import {portableSnapshotStates,safeLayoutSnapshot} from './native-responsive-layout.js';
import {nativeNestedTranslation} from './native-nested-position.js';

const documentHTML='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Component master</title><style>html,body{margin:0;min-height:100%;}*{box-sizing:border-box;}</style></head><body></body></html>';

// A master draft is an isolated project branch for the existing HTML canvas.
// The original project remains the only persisted or exported document.
export function createComponentMasterDraft(project,masterId){
 const master=project.components?.find(item=>item.id===masterId);
 if(!master)throw Error('找不到组件母版');
 const branch=structuredClone(project);
 const paths=new Set(branch.files.map(file=>file.path));
 const stem='webcraft-component-draft-'+masterId;
 let page=stem+'.html';
 for(let suffix=2;paths.has(page);suffix++)page=stem+'-'+suffix+'.html';
 const id=crypto.randomUUID();
 const key='[data-studio-added="'+id+'"]';
 const patch=instantiateComponent(master,{id,x:32,y:32});
 delete patch.componentRef;
 const theme=master.lookClass&&managedSiteTheme(project);
 const html=theme?documentHTML.replace('</head>','<link rel="stylesheet" href="/'+esc(theme)+'"></head>'):documentHTML;
 branch.files.push({path:page,data:btoa(html)});
 if(branch.pageOrder)branch.pageOrder.push(page);
 branch.entry=page;
 branch.patches[page]={[key]:patch};
 branch.runScripts=false;
 delete branch.m1ImportedFrom;
 validateSource(branch);
 return {masterId,page,key,branch,baseline:structuredClone(patch)};
}

export function createPublicLayoutDraft(project,layoutId){
 const layout=project.publicLayouts?.find(item=>item.id===layoutId);
 if(!layout)throw Error('公共版式已不存在');
 const draft=createComponentMasterDraft(project,layout.regionIds[0]);
 const {branch,page:oldPage}=draft;
 const paths=new Set(branch.files.map(file=>file.path));
 const stem='webcraft-layout-draft-'+layoutId;
 let page=stem+'.html';
 for(let suffix=2;paths.has(page);suffix++)page=stem+'-'+suffix+'.html';
 const file=branch.files.find(item=>item.path===oldPage);
 file.path=page;
 const contentKey='#public-content-zone';
 const zones=publicLayoutZones(layout);
 const placeholders=zones.map(zone=>'<section data-public-layout-zone="'+zone.id+'" style="padding:16px;border:1px dashed #aaa"><strong>'+esc(zone.name)+'</strong></section>').join('');
 const body='<main id="public-content-zone" style="min-height:320px;padding:32px;border:1px dashed #999">'+
  (zones.length?'<p>此处显示各页独立正文</p>'+placeholders:'<p>此版式目前没有共享尺寸的正文区</p>')+'</main>';
 const html=documentHTML.replace('<body></body>','<body>'+body+'</body>');
 file.data=btoa(String.fromCharCode(...new TextEncoder().encode(html)));
 if(branch.pageOrder)branch.pageOrder=branch.pageOrder.map(path=>path===oldPage?page:path);
 delete branch.patches[oldPage];
 branch.entry=page;
 const {inserted}=applyPublicLayout(branch,page,layoutId);
 const regions=inserted.map(key=>{
  const patch=branch.patches[page][key],masterId=patch.componentRef.masterId;
  delete patch.componentRef;
  return {key,masterId,baseline:structuredClone(patch)};
 });
 if(layout.contentCSS)branch.patches[page][contentKey]={css:structuredClone(layout.contentCSS)};
 validateSource(branch);
 return {layoutId,page,key:regions[0].key,branch,regions,contentKey};
}

export function readComponentMasterArtwork(draft,locators={}){
 const patches=draft.branch.patches[draft.page]||{};
 const object=patches[draft.key];
 const applyStates=(node,states)=>{
  if(node?.tag!=='button'||Object.hasOwn(node,'text')||!portableSnapshotStates(states))
   throw Error('只有可静态导出的按钮状态能保存到母版');
  if(Object.keys(states).length)node.states=structuredClone(states);else delete node.states;
 };
 const applyPosition=(node,patch)=>{
  if(patch.design?.x===undefined&&patch.design?.y===undefined)return;
  const value=!Object.hasOwn(patch.css||{},'translate')&&nativeNestedTranslation(patch.design,node.styles.translate);
  if(!value)throw Error('这项子图层位移与已有坐标样式冲突，原版未保存。');
  node.styles.translate=value;
 };
 if(!object?.element||object.design?.deleted||object.design?.hidden)
  throw Error('母版必须保留一个可见的根对象');
 if(Object.keys(object).some(field=>!['element','css','text','src','attributes','binding','design','color','background-color','states'].includes(field)))
  throw Error('母版根对象包含当前无法同步的编辑，请撤销该项后再保存');
 const artwork=structuredClone(object);
 if(artwork.element.kind==='text'&&typeof artwork.text==='string')artwork.element.text=artwork.text;
 if(artwork.element.kind==='image'&&typeof artwork.src==='string')artwork.element.src=artwork.src.replace(/^\//,'');
 for(const [property,dimension] of [['width','w'],['height','h']]){
  if(Number.isFinite(artwork.design?.[property]))artwork.element[dimension]=artwork.design[property];
 }
 artwork.css??={};
 for(const property of ['color','background-color'])if(object[property])artwork.css[property]=object[property];
 if(Number.isFinite(object.design?.fontSize))artwork.css['font-size']=object.design.fontSize+'px';
 if(object.design?.background)artwork.css['background-image']=object.design.background;
 const snapshot=artwork.element.snapshot;
 if(object.states!==undefined)applyStates(snapshot,object.states);
 const removedPaths=new Map(),added=[];
 if(snapshot&&artwork.attributes)Object.assign(snapshot.attrs,artwork.attributes);
 if(snapshot&&typeof artwork.text==='string'&&snapshot.children.length===1&&Object.hasOwn(snapshot.children[0],'text'))
  snapshot.children[0].text=artwork.text;
 for(const [key,patch] of Object.entries(patches)){
  if(key===draft.key)continue;
  const path=locators[key];
  if(patch.element&&Array.isArray(path)&&path.length&&patch.element.parent){
   if(patch.design?.deleted)continue;
   added.push({patch,path});
   continue;
  }
  let node=snapshot;
  if(Array.isArray(path)&&path.length>0)for(const index of path)node=node?.children?.[index];
  else node=null;
  if(node&&patch.design?.deleted&&!patch.element){removedPaths.set(path.join('/'),path);continue;}
  if(!node||patch.element||Object.keys(patch).some(field=>!['css','text','src','attributes','binding','color','background-color','states','design'].includes(field))||
    Object.keys(patch.design||{}).some(field=>!['x','y'].includes(field))||
    Object.hasOwn(node,'text')&&patch.design)
   throw Error('此项子对象编辑无法合并到母版，请撤销该项后再保存');
  if(typeof patch.text==='string'){
   if(Object.hasOwn(node,'text'))node.text=patch.text;
   else if(node.children.length===1&&Object.hasOwn(node.children[0],'text'))node.children[0].text=patch.text;
   else throw Error('请选择单独的文字图层修改母版内容');
  }
  if(patch.states!==undefined)applyStates(node,patch.states);
  if(!Object.hasOwn(node,'text')){
   applyPosition(node,patch);
   if(patch.css)Object.assign(node.styles,patch.css);
   for(const property of ['color','background-color'])if(patch[property])node.styles[property]=patch[property];
   if(patch.attributes)Object.assign(node.attrs,patch.attributes);
   if(typeof patch.src==='string'&&node.tag==='img')node.attrs.src=patch.src.replace(/^\//,'');
  }
 }
 // Preserve the editor's authored fields, not rendered/scaled pixel copies.
 // Append only at proved DOM child paths: don't shift existing instance slots.
 added.sort((a,b)=>{
  for(let i=0;i<Math.min(a.path.length,b.path.length);i++)if(a.path[i]!==b.path[i])return a.path[i]-b.path[i];
  return a.path.length-b.path.length;
 });
 for(const {patch,path} of added){
  const {element}=patch;
  let parent=snapshot;
  for(const index of path.slice(0,-1))parent=parent?.children?.[index];
  if(!parent?.children||path.at(-1)!==parent.children.length||
     element.kind!=='snapshot'||element.anchor||
     Object.keys(patch).some(key=>!['element','css','text','attributes','binding','design','color','background-color','states'].includes(key))||
     Object.keys(patch.design||{}).some(key=>!['name','z','smart','width','height','x','y'].includes(key)))
   throw Error('这项新增图层目前不能保真同步为原版结构；保留草稿，先检查图层类型与位置。');
  const child=structuredClone(element.snapshot);
  applyPosition(child,patch);
  Object.assign(child.styles,patch.css||{});
  if(patch.attributes)Object.assign(child.attrs,patch.attributes);
  for(const property of ['color','background-color'])if(patch[property])child.styles[property]=patch[property];
  for(const property of ['width','height'])if(Number.isFinite(patch.design?.[property]))child.styles[property]=patch.design[property]+'px';
  if(patch.states!==undefined)applyStates(child,patch.states);
  if(typeof patch.text==='string'){
   if(child.children.length===1&&Object.hasOwn(child.children[0],'text'))child.children[0].text=patch.text;
   else if(child.children.length===0)child.children.push({text:patch.text});
   else throw Error('请选择新增图层的文字子对象修改内容');
  }
  if(!safeLayoutSnapshot(child))throw Error('新增图层含不能保真导出的声明或资源，原版未保存。');
  parent.children.push(child);
 }
 if(added.length)artwork.appendedSnapshotPaths=added.map(({path})=>path);
 if(removedPaths.size){
  const compare=(a,b)=>{
   for(let i=0;i<Math.min(a.length,b.length);i++)if(a[i]!==b[i])return b[i]-a[i];
   return b.length-a.length;
  };
  const removals=[...removedPaths.values()].sort(compare);
  for(const path of removals){
   let parent=snapshot;
   for(const index of path.slice(0,-1))parent=parent.children[index];
   parent.children.splice(path.at(-1),1);
  }
  artwork.removedSnapshotPaths=removals;
 }
 return artwork;
}
