// M5 — Portable, editor-owned component masters. No executable templates.
import {validateSnapshot} from './snapshot.js';
import {safeLayoutSnapshot} from './native-responsive-layout.js';
import {validateVector} from './drawing.js';
import {validateCSSMap} from './structural-model.js';
import {normalizeStylePresets} from './style-presets.js';

export const componentLimit=48;
const idPattern=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const validName=s=>typeof s==='string'&&s.trim().length>0&&s.trim().length<=70&&
 !/[\x00-\x1f<>]/.test(s);
const validCategory=s=>typeof s==='string'&&/^[\p{L}\p{N} _-]{1,32}$/u.test(s);
const licensePattern=/^[\p{L}\p{N} ._+:/()-]{1,100}$/u;
const colorPattern=/^#[a-f0-9]{6}$/i;
const fail=message=>{throw Error('M5 组件：'+message);};
const copy=value=>structuredClone(value);
const linkURL=value=>typeof value==='string'&&value.length>0&&value.length<=350&&
 !/[\s\x00-\x1f<>"'\\]/.test(value)&&
 (/^(?:#[A-Za-z0-9_-]{1,80}|\/?(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.html?(?:#[A-Za-z0-9_-]{1,80})?)$/.test(value)||
 /^https:\/\/[a-z0-9.-]+(?:\/[^\s<>"'\\]*)?$/i.test(value));
export const defaultNavLinks=()=>[
 {label:'首页',href:'index.html'},{label:'作品',href:'works.html'},{label:'关于',href:'about.html'}
];
export function validateNavData(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||
   Object.keys(value).some(k=>!['links','background','color','fontSize','fontFamily'].includes(k)))
  fail('导航组件数据格式无效');
 const {links,background,color,fontSize,fontFamily}=value;
 if(!Array.isArray(links)||!links.length||links.length>20||
  links.some(link=>!link||Object.keys(link).some(k=>!['label','href'].includes(k))||
   !validName(link.label)||!linkURL(link.href)))fail('导航链接无效、数量超限或含不安全 URL');
 if(!colorPattern.test(background)||!colorPattern.test(color)||
  !Number.isFinite(fontSize)||fontSize<10||fontSize>80||
  typeof fontFamily!=='string'||!['system-ui','Arial','sans-serif','serif','monospace'].includes(fontFamily))
  fail('导航字体或颜色不受支持');
 return {links:copy(links),background,color,fontSize,fontFamily};
}
export function navigationSnapshot(value){
 const info=validateNavData(value);
 const result={
  tag:'nav',attrs:{},
  styles:{display:'flex','align-items':'center','justify-content':'space-around',
   gap:'12px',padding:'12px 18px','background-color':info.background,
   color:info.color,'font-size':info.fontSize+'px','font-family':info.fontFamily,
   'box-sizing':'border-box','min-height':'100%'},
  children:info.links.map(({label,href})=>({
   tag:'a',attrs:{href},styles:{color:info.color,'text-decoration':'none',
    'font-size':info.fontSize+'px','font-family':info.fontFamily,'white-space':'nowrap'},
   children:[{text:label}]
  }))
 };
 validateSnapshot(result);
 if(!safeLayoutSnapshot(result))fail('导航模板无法安全地发布为静态 HTML');
 return result;
}
const allowedTemplateKeys=new Set(['element','css','design']);
export function validateComponentTemplate(template){
 if(!template||typeof template!=='object'||Array.isArray(template)||
  Object.keys(template).some(k=>!allowedTemplateKeys.has(k))||!template.element)
  fail('组件模板必须是可编辑独立图层');
 const element=template.element;
 if(!element||!['snapshot','vector','text','image'].includes(element.kind)||
  Object.keys(element).some(k=>![
   'kind','id','snapshot','vector','text','src','x','y','w','h','shape',
   'naturalWidth','naturalHeight','imageFill'
  ].includes(k)))fail('组件包含不支持的图形、内部引用或成员');
 for(const k of ['x','y','w','h'])if(!Number.isFinite(element[k])||Math.abs(element[k])>100000||
  ['w','h'].includes(k)&&element[k]<=0)fail('组件宽高位置无效');
 if(element.id!==undefined&&!idPattern.test(element.id))fail('组件原始对象标识无效');
 if(element.kind==='snapshot'){
  validateSnapshot(element.snapshot);
  // Instance-linked snapshots must be standalone static content.
  if(!safeLayoutSnapshot(element.snapshot))fail('组件快照包含无法无脚本导出的结构');
 }else if(element.kind==='vector')validateVector(element.vector);
 else if(element.kind==='text'){
  if(typeof element.text!=='string'||element.text.length>20000)fail('组件文本过长');
 }else if(typeof element.src!=='string'||element.src.length>500||!/\.(?:png|jpe?g|gif|webp|avif|svg)$/i.test(element.src))
  fail('组件图像资源无效');
 if(template.css!==undefined)validateCSSMap(template.css);
 if(template.design!==undefined&&
  (typeof template.design!=='object'||Array.isArray(template.design)||
   Object.keys(template.design).some(k=>!['name','opacity','rotation','scaleX','scaleY'].includes(k))||
   Object.entries(template.design).some(([k,v])=>k==='name'?typeof v!=='string'||v.length>100:
    typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>1000)))fail('组件设计属性无效');
 return copy(template);
}
export function validateComponents(input=[]){
 if(!Array.isArray(input)||input.length>componentLimit)fail('组件最多 48 项');
 const ids=new Set(),names=new Set();
 return input.map(item=>{
  if(!item||typeof item!=='object'||Array.isArray(item)||
   Object.keys(item).some(k=>!['id','name','category','license','template','nav'].includes(k))||
   !idPattern.test(item.id)||!validName(item.name)||!validCategory(item.category)||
   typeof item.license!=='string'||!licensePattern.test(item.license))
   fail('组件 ID、名称、分类或许可证无效');
  const n=item.name.trim().toLocaleLowerCase();
  if(ids.has(item.id)||names.has(n))fail('组件 ID 或名称重复，禁止静默覆盖');
  ids.add(item.id);names.add(n);
  const nav=item.nav===undefined?undefined:validateNavData(item.nav);
  const template=validateComponentTemplate(item.template);
  if(nav){
   if(template.element.kind!=='snapshot'||JSON.stringify(template.element.snapshot)!==JSON.stringify(navigationSnapshot(nav)))
    fail('导航组件模板与定义不一致');
  }
  return {id:item.id,name:item.name.trim(),category:item.category,license:item.license,
   template,...(nav?{nav}:{})};
 });
}
export function validateProjectStyles(input=[]){
 if(!Array.isArray(input)||input.length>48)fail('工程样式最多 48 项');
 const ids=new Set(),names=new Set();
 return input.map(item=>{
  if(!item||typeof item!=='object'||Array.isArray(item)||
   Object.keys(item).some(k=>!['id','name','category','license','style'].includes(k))||
   !idPattern.test(item.id)||!validName(item.name)||!validCategory(item.category)||
   typeof item.license!=='string'||!licensePattern.test(item.license)||
   ids.has(item.id)||names.has(item.name.trim().toLocaleLowerCase()))
   fail('工程样式标识、分类或名称重复');
  ids.add(item.id);names.add(item.name.trim().toLocaleLowerCase());
  // Reuse the exact M4 verified artwork style validator.
  normalizeStylePresets([{id:item.id,name:item.name,style:item.style}]);
  return copy(item);
 });
}
export function newNavigationMaster({id,name='共享导航',category='导航',license='原创',nav,baseWidth=960}){
 if(!idPattern.test(id)||!validName(name)||!Number.isFinite(baseWidth)||
  baseWidth<200||baseWidth>5000)fail('新建组件参数无效');
 const data=validateNavData(nav||{links:defaultNavLinks(),
  background:'#101b29',color:'#e3f1fa',fontSize:16,fontFamily:'system-ui'});
 const snapshot=navigationSnapshot(data);
 const master={id,name:name.trim(),category,license,nav:data,
  template:{element:{kind:'snapshot',x:0,y:0,w:baseWidth,h:64,snapshot},css:{}}};
 validateComponents([master]);return master;
}
export function updateNavigationMaster(master,changes={}){
 if(!master?.nav)fail('只能用导航编辑器修改导航主件');
 const next=copy(master);
 next.nav=validateNavData({...next.nav,...changes});
 next.template.element.snapshot=navigationSnapshot(next.nav);
 validateComponents([next]);return next;
}
export function createMasterFromPatch(patch,{id,name,category='图形',license='原创'}){
 if(!patch?.element||['group','clone'].includes(patch.element.kind))
  fail('只能从单个文字、图片、矢量或安全快照创建主组件；请先解除编组或转换');
 const element=copy(patch.element);
 delete element.svg;delete element.previewSrc;delete element.parent;
 if(element.kind==='vector'&&element.imageFill)fail('带图片蒙版的图形请先导出图片资源或解除蒙版，再创建主件');
 if(element.kind==='snapshot'){
  const clean=node=>{delete node.stylePreviews;delete node.backgroundPreview;delete node.previewSrc;for(const child of node.children||[])clean(child);};
  clean(element.snapshot);
 }
 // Source geometry is initial template size, never inherited as an instance ID.
 delete element.id;
 const css=copy(patch.css||{});
 const design=Object.fromEntries(Object.entries(patch.design||{}).filter(([key])=>
  ['name','opacity','rotation','scaleX','scaleY'].includes(key)));
 const master={id,name,category,license,template:{element,css,design}};
 validateComponents([master]);return master;
}
export function instantiateComponent(master,{id,x=80,y=70}){
 validateComponents([master]);
 if(!idPattern.test(id)||!Number.isFinite(x)||!Number.isFinite(y)||
  Math.abs(x)>100000||Math.abs(y)>100000)fail('实例位置或 ID 无效');
 const template=copy(master.template),element={...template.element,id,x,y};
 delete element.svg;delete element.previewSrc;
 const patch={element,css:template.css||{},
  ...(Object.keys(template.design||{}).length?{design:template.design}:{}),
  componentRef:{masterId:master.id,overrides:{}}};
 return patch;
}
export function detachComponent(patch){
 if(!patch?.componentRef)fail('目标不是关联实例');
 const next=copy(patch);delete next.componentRef;return next;
}
export function syncComponentMaster(project,masterId,previousMaster=null){
 const master=(project.components||[]).find(item=>item.id===masterId);
 if(!master)fail('要同步的主件不存在');
 let affected=0;
 for(const patches of Object.values(project.patches||{})){
  for(const patch of Object.values(patches)){
   if(patch.componentRef?.masterId!==masterId)continue;
   const id=patch.element?.id,x=patch.element?.x,y=patch.element?.y,
    w=patch.element?.w,h=patch.element?.h;
   // Keep each instance location and size + local style and height overrides.
   const updated=instantiateComponent(master,{id,x,y});
   updated.element.w=w;updated.element.h=h;
   patch.element=updated.element;
   // Component library owns the base CSS while instance-specific declarations
   // survive via the explicit local override dictionary.
   const overrides=copy(patch.componentRef.overrides?.css||{}),otherLocal={};
   if(previousMaster){
    const oldCSS=previousMaster.template.css||{};
    for(const [name,value] of Object.entries(patch.css||{})){
     if(value===oldCSS[name]||Object.hasOwn(overrides,name))continue;
     if(['height','background-color','color','font-size'].includes(name))overrides[name]=value;
     else otherLocal[name]=value;
    }
   }
   patch.css={...updated.css,...otherLocal,...overrides};
   if(Object.keys(overrides).length)(patch.componentRef.overrides??={}).css=overrides;
   patch.componentRef=copy(patch.componentRef);
   affected++;
  }
 }
 return affected;
}
export function setComponentOverride(patch,change){
 if(!patch?.componentRef||!['height','background','color','fontSize'].includes(change?.field))
  fail('当前目标不是可覆盖的共享实例');
 const next=copy(patch),local=next.componentRef.overrides??={};
 local.css??={};
 const field=change.field,cssKey={height:'height',background:'background-color',color:'color',fontSize:'font-size'}[field];
 if(change.reset){
  delete local.css[cssKey];
  if(!Object.keys(local.css).length)delete local.css;
  if(field==='height')delete next.design?.height;
  if(next.css)delete next.css[cssKey];
 }else{
  const v=field==='height'?Number(change.value):field==='fontSize'?Number(change.value):change.value;
  if(field==='height'&&(!Number.isFinite(v)||v<=0||v>5000)||
    field==='fontSize'&&(!Number.isFinite(v)||v<10||v>80)||
    ['background','color'].includes(field)&&!colorPattern.test(v))fail('实例覆盖值无效');
  const encoded=field==='height'||field==='fontSize'?v+'px':v;
  local.css[cssKey]=encoded;
  next.css={...next.css,[cssKey]:encoded};
  if(field==='height')(next.design??={}).height=v;
 }
 return next;
}
export function validateComponentRef(ref,components,patch){
 if(!ref||typeof ref!=='object'||Array.isArray(ref)||
  Object.keys(ref).some(k=>!['masterId','overrides'].includes(k))||
  !idPattern.test(ref.masterId)||!components.some(item=>item.id===ref.masterId)||
  !patch.element||patch.element.kind!==components.find(item=>item.id===ref.masterId)?.template.element.kind)
  fail('关联主件已丢失或类型不匹配');
 const local=ref.overrides||{};
 if(Object.keys(local).some(k=>k!=='css')||
  Object.keys(local.css||{}).some(k=>!['height','background-color','color','font-size'].includes(k)))
  fail('组件实例覆盖包含未知属性');
 validateCSSMap(local.css||{});
 return ref;
}
export function componentUsedIds(project){
 const used=new Set();
 for(const page of Object.values(project.patches||{}))
  for(const patch of Object.values(page))if(patch.componentRef)used.add(patch.componentRef.masterId);
 return used;
}
