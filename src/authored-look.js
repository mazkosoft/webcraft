// A Webcraft-authored look is a regular portable M5 original whose root uses a
// single managed style class. Imported CSS without this record is never inferred.
import {addCapturedComponent} from './m5-project-ops.js';
import {styleCatalog} from './css-source.js';
import {snapshotImageSources,snapshotRasterPath} from './native-responsive-layout.js';
import {managedSiteTheme} from './site-design-theme.js';

export const lookAppearanceKeys=Object.freeze('color background-color background-image background-size background-position background-repeat border-width border-style border-color border-radius box-shadow filter opacity mix-blend-mode font-family font-size font-weight line-height letter-spacing text-align text-decoration fill stroke stroke-width border-top-left-radius border-top-right-radius border-bottom-left-radius border-bottom-right-radius'.split(' '));
export function managedLookRule(project,name){
 const sheet=managedSiteTheme(project);
 if(!sheet||!name)return null;
 return styleCatalog(project).find(r=>r.key===sheet&&!r.conditions.length&&r.selector==='.'+name)||null;
}
export function addAuthoredLook(project,capture,{name,lookClass,css}){
 if(project.components?.some(c=>c.lookClass===lookClass))throw Error('此样式已有原版');
 if(!managedLookRule(project,lookClass))throw Error('找不到可编辑外观的共享样式');
 const prepared=structuredClone(capture),snapshot=prepared.element.snapshot;
 snapshot.attrs.class=lookClass;
 const owned=new Set(Object.keys(css));
 for(const key of Object.keys(snapshot.styles)){
  const edge=/^border-(?:top|right|bottom|left)-(width|style|color)$/.exec(key);
  if(owned.has(key)||edge&&owned.has('border-'+edge[1])||key==='background'&&owned.has('background-image')||
    key==='border'&&[...owned].some(name=>name.startsWith('border-')))delete snapshot.styles[key];
 }
 const master=addCapturedComponent(project,prepared,{name});
 master.lookClass=lookClass;
 return master;
}
export function authoredLookDelta(baseline,artwork){
 const before=baseline.css||{},after=artwork.css??={},changes={};
 for(const key of lookAppearanceKeys){
  if(Object.hasOwn(after,key)&&after[key]!==before[key]){
   changes[key]=after[key];
   delete after[key];
  }
 }
 return changes;
}

export function editableLookCaptureBoundary(patch){
 if(Object.keys(patch?.variants||{}).length)return '此对象含局部设备覆盖，不能安全转为可编辑原版。';
 if(Object.keys(patch?.appearance||{}).length||patch?.element?.imageFill||patch?.svgAttrs)return '此对象含独立装饰、蒙版或矢量来源，不能安全转为可编辑原版。';
 if(patch?.motion||patch?.behavior||patch?.componentRef)return '此对象含动画或已有原版引用，不能重复建立原版。';
 return null;
}
// Only referenced portable raster bytes enter the same M5 commit as artwork.
export function addMasterDraftBitmaps(owner,branch,artworks){
 const required=new Set();
 for(const {element} of artworks){
  if(element?.kind==='image')required.add(element.src);
  for(const {src} of snapshotImageSources(element?.snapshot))required.add(src);
 }
 const additions=[];
 for(const path of required){
  const target=owner.files.find(f=>f.path===path),source=branch.files.find(f=>f.path===path);
  if(!snapshotRasterPath(path)||!source)throw Error('母版图片依赖缺失或不支持：'+path);
  if(target&&target.data!==source.data)throw Error('母版图片资源同路径冲突，请使用新的图片名称。');
  if(!target)additions.push({path,data:source.data});
 }
 owner.files.push(...additions);
 return additions;
}
