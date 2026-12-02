// M5 — Portable, editor-owned component masters. No executable templates.
import {validateSnapshot} from './snapshot.js';
import {safeLayoutSnapshot,snapshotImageSources,snapshotRasterPath} from './native-responsive-layout.js';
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
export const isNavigationLinkURL=linkURL;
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
   'box-sizing':'border-box'},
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
  if(!safeLayoutSnapshot(element.snapshot)||snapshotImageSources(element.snapshot).some(attrs=>!snapshotRasterPath(attrs.src)))fail('组件快照包含无法无脚本导出的结构');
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
const variantStyleFields={'background-color':'背景颜色',color:'文字颜色','font-size':'字号','border-radius':'圆角',opacity:'不透明度'};
export const componentVariantFields=Object.freeze(variantStyleFields);
function validateComponentVariants(input){
 if(!Array.isArray(input)||input.length>16)fail('每个主组件最多 16 套外观变体');
 const ids=new Set(),names=new Set();
 return input.map(item=>{
  if(!item||Object.keys(item).some(key=>!['id','name','css'].includes(key))||!idPattern.test(item.id)||
    !validName(item.name)||ids.has(item.id)||names.has(item.name.trim().toLowerCase()))fail('变体名称或标识无效或重复');
  validateCSSMap(item.css);
  for(const [key,value] of Object.entries(item.css)){
   const allowed=key==='opacity'?/^(?:0(?:\.\d+)?|1(?:\.0+)?)$/.test(value):key==='border-radius'?/^\d+(?:\.\d+)?px$/.test(value):
    key==='font-size'?/^\d+(?:\.\d+)?px$/.test(value)&&parseFloat(value)>0:colorPattern.test(value);
   if(!Object.hasOwn(variantStyleFields,key)||!allowed||parseFloat(value)>10000)fail('变体外观值无效');
  }
  if(!Object.keys(item.css).length)fail('至少设置一项变体外观');
  ids.add(item.id);names.add(item.name.trim().toLowerCase());
  return {id:item.id,name:item.name.trim(),css:copy(item.css)};
 });
}
export function componentBaseCSS(master,variantId){
 const variant=master.variants?.find(item=>item.id===variantId);
 if(variantId&&!variant)fail('变体已不存在');
 return {...master.template.css,...variant?.css};
}
function normalizeNested(input=[]){
 if(!Array.isArray(input)||input.length>8||input.some(id=>typeof id!=='string'||!idPattern.test(id)))fail('每个主组件最多可放置 8 个有效的子组件');
 return [...input];
}
function checkComponentTree(masters){
 const byId=new Map(masters.map(master=>[master.id,master]));
 const visited=new Set(),active=new Set();
 function visit(master){
  if(active.has(master.id))fail('组件之间不能循环引用');
  if(visited.has(master.id))return;
  active.add(master.id);
  for(const id of master.nested||[]){
   const child=byId.get(id);
   if(child?.template.element.kind!=='snapshot')fail('嵌套组件缺失或不是 HTML 组件');
   visit(child);
  }
  active.delete(master.id);visited.add(master.id);
 }
 masters.forEach(visit);
}
function componentSnapshotFor(master,components,depth=0,budget={remaining:40}){
 if(--budget.remaining<0||depth>5)fail('嵌套组件最多 6 层');
 const snapshot=copy(master.template.element.snapshot);
 for(const id of master.nested||[]){
  const child=components.find(item=>item.id===id);
  if(!child)fail('找不到嵌套组件');
  const node=componentSnapshotFor(child,components,depth+1,budget);
  const styles={...node.styles,...child.template.css};
  for(const name of ['position','left','right','top','bottom'])delete styles[name];
  node.styles=styles;snapshot.children.push(node);
 }
 return snapshot;
}
export function materializeComponentInstance(element,master,components){
 if(!master.nested?.length)return element;
 const snapshot=componentSnapshotFor(master,components),baseLength=master.template.element.snapshot.children.length;
 element.snapshot.children=element.snapshot.children.slice(0,baseLength).concat(snapshot.children.slice(baseLength));
 if(!safeLayoutSnapshot(element.snapshot))fail('组合组件超出可独立导出的结构或样式范围');
 return element;
}
export function validateComponents(input=[],{partial=false}={}){
 if(!Array.isArray(input)||input.length>componentLimit)fail('组件最多 48 项');
 const ids=new Set(),names=new Set(),lookClasses=new Set();
 const masters=input.map(item=>{
  if(!item||typeof item!=='object'||Array.isArray(item)||
   Object.keys(item).some(k=>!['id','name','category','license','template','nav','slots','variants','nested','lookClass'].includes(k))||
   !idPattern.test(item.id)||!validName(item.name)||!validCategory(item.category)||
   typeof item.license!=='string'||!licensePattern.test(item.license))
   fail('组件 ID、名称、分类或许可证无效');
  const n=item.name.trim().toLocaleLowerCase();
  if(ids.has(item.id)||names.has(n))fail('组件 ID 或名称重复，禁止静默覆盖');
  ids.add(item.id);names.add(n);
  const nav=item.nav===undefined?undefined:validateNavData(item.nav);
  const template=validateComponentTemplate(item.template);
  const lookClass=item.lookClass;
  if(lookClass!==undefined){
   if(typeof lookClass!=='string'||!/^hs-style-[\p{L}\p{N}_-]{1,120}$/u.test(lookClass)||lookClasses.has(lookClass)||
     nav||template.element.kind!=='snapshot'||template.element.snapshot.attrs.class!==lookClass)
    fail('外观原版标识无效、重复或与画布根对象不一致');
   lookClasses.add(lookClass);
  }
  if(nav){
   if(template.element.kind!=='snapshot'||JSON.stringify(template.element.snapshot)!==JSON.stringify(navigationSnapshot(nav)))
    fail('导航组件模板与定义不一致');
  }
  const slots=item.slots===undefined?undefined:validateContentSlots(template.element,item.slots);
  const variants=item.variants===undefined?undefined:validateComponentVariants(item.variants);
  const nested=normalizeNested(item.nested);
  if(nested.length&&(nav||template.element.kind!=='snapshot'))fail('此主件不能作为嵌套容器');
  if(nav&&slots?.length)fail('导航链接由导航主件管理');
  return {id:item.id,name:item.name.trim(),category:item.category,license:item.license,
   template,...(lookClass?{lookClass}:{}),...(nav?{nav}:{}),...(slots?.length?{slots}:{}),...(variants?.length?{variants}:{}),...(nested.length?{nested}:{})};
 });
 if(!partial){
  checkComponentTree(masters);
  for(const master of masters)if(master.nested?.length&&!safeLayoutSnapshot(componentSnapshotFor(master,masters)))fail('组合主件超出可编辑结构范围');
 }
 return masters;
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
  template:{element:{kind:'snapshot',x:0,y:0,w:baseWidth,h:64,snapshot},css:{'max-width':'100%','flex-wrap':'wrap'}}};
 validateComponents([master],{partial:true});return master;
}
export function updateNavigationMaster(master,changes={}){
 if(!master?.nav)fail('只能用导航编辑器修改导航主件');
 const next=copy(master);
 next.nav=validateNavData({...next.nav,...changes});
 next.template.element.snapshot=navigationSnapshot(next.nav);
 validateComponents([next],{partial:true});return next;
}
export function createMasterFromPatch(patch,{id,name,category='图形',license='原创'}){
 if(!patch?.element||['group','clone'].includes(patch.element.kind))
  fail('只能从单个文字、图片、矢量或安全快照创建主组件；请先解除编组或转换');
 const element=copy(patch.element);
 delete element.svg;delete element.previewSrc;delete element.parent;delete element.anchor;delete element.flowEdge;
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
 validateComponents([master],{partial:true});return master;
}
export function instantiateComponent(master,{id,x=80,y=70}){
 validateComponents([master],{partial:true});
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
function legacyContentTargets(element){
 const targets={};
 if(element?.kind==='text')targets.text={owner:element,property:'text'};
 if(element?.kind==='image'&&!/\.svg$/i.test(element.src))targets.src={owner:element,property:'src'};
 if(element?.kind==='snapshot'){
  const headings=[],directText=[],links=[];
  const visit=node=>{
   if(node.tag==='a')links.push(node.attrs);
   if(node.children?.length===1&&Object.hasOwn(node.children[0],'text')){
    const leaf=node.children[0];directText.push(leaf);if(/^h[1-6]$/.test(node.tag))headings.push(leaf);
   }
   node.children?.filter(child=>child.tag).forEach(visit);
  };
  visit(element.snapshot);const text=headings.length?headings:directText;
  if(text.length===1)targets.text={owner:text[0],property:'text'};
  if(links.length===1)targets.href={owner:links[0],property:'href'};
 }
 return targets;
}
export function componentSlotCandidates(element){
 if(element?.kind!=='snapshot')return [];
 const candidates=[],legacy=legacyContentTargets(element);
 function visit(node,path,parent){
  const property=Object.hasOwn(node,'text')?'text':node.tag==='a'&&node.attrs?.href?'href':node.tag==='img'?'src':null;
  if(property){
   const owner=property==='text'?node:node.attrs;
   if(validateContentValue(property,owner[property]))candidates.push({
    path,property,owner,legacy:Object.keys(legacy).find(key=>legacy[key].owner===owner),
    caption:(property==='text'?parent?.tag||'文字':property==='href'?'链接':'图片')+' · '+(owner[property].trim().slice(0,64)||'空白')
   });
  }
  node.children?.forEach((child,index)=>visit(child,[...path,index],node));
 }
 visit(element.snapshot,[],null);
 return candidates;
}
const slotKey=slot=>slot.path.join('/')+'|'+slot.property;
function validateContentSlots(element,slots){
 if(!Array.isArray(slots)||slots.length>24)fail('每个主组件最多 24 个内容插槽');
 if(!slots.length)return [];
 const available=new Set(componentSlotCandidates(element).map(slotKey)),ids=new Set(),paths=new Set();
 for(const slot of slots){
  if(!slot||Array.isArray(slot)||Object.keys(slot).some(k=>!['id','label','path','property'].includes(k))||
   !idPattern.test(slot.id)||!validName(slot.label)||!Array.isArray(slot.path)||
   slot.path.some(i=>!Number.isSafeInteger(i)||i<0)||!available.has(slotKey(slot))||
   ids.has(slot.id)||paths.has(slotKey(slot)))fail('内容插槽名称、标识或结构位置无效');
  ids.add(slot.id);paths.add(slotKey(slot));
 }
 return copy(slots);
}
function componentContentTargets(element,slots=[]){
 const targets=legacyContentTargets(element);
 if(!slots.length)return targets;
 for(const {id,label,path,property} of slots){
  let node=element.snapshot;
  for(const index of path)node=node?.children?.[index];
  const owner=property==='text'?node:node?.tag===(property==='href'?'a':'img')?node.attrs:null;
  if(!owner||!Object.hasOwn(owner,property))fail('内容插槽对应的结构已变动');
  for(const [key,target]of Object.entries(targets))if(target.owner===owner&&target.property===property)delete targets[key];
  targets[id]={owner,property,label};
 }
 return targets;
}
export function componentContentFields(master){
 return Object.entries(componentContentTargets(master?.template.element,master?.slots)).map(([id,{owner,property,label}])=>({
  id,property,label:label||{text:'实例文字',href:'实例链接',src:'实例图片'}[property],value:owner[property]
 }));
}
export function componentContentValues(element,slots){
 return Object.fromEntries(Object.entries(componentContentTargets(element,slots)).map(([key,{owner,property}])=>[key,owner[property]]));
}
function validateContentValue(field,value){
 if(typeof value!=='string')return false;
 if(field==='text')return value.length<10000&&!value.includes(String.fromCharCode(0));
 if(field==='href')return linkURL(value);
 return field==='src'&&snapshotRasterPath(value);
}
export function applyComponentContent(element,values,slots){
 const targets=componentContentTargets(element,slots);
 for(const [name,value]of Object.entries(values||{})){
  const target=targets[name];
  if(!target||!validateContentValue(target.property,value))fail('内容字段已失效或输入不受支持');
  if(target.property==='src'&&target.owner.src!==value){delete target.owner.naturalWidth;delete target.owner.naturalHeight;}
  target.owner[target.property]=value;
 }
 return element;
}
export function setComponentContent(patch,master,{field,value,reset}){
 if(!patch?.componentRef||patch.componentRef.masterId!==master?.id)fail('请选择关联组件实例');
 const defaults=componentContentValues(master.template.element,master.slots);
 if(!Object.hasOwn(defaults,field))fail('当前主件没有可明确定位的内容字段');
 const next=copy(patch),local=next.componentRef.overrides??={},content={...local.content};
 if(reset)delete content[field];else content[field]=value;
  const appended=master.nested?.length?next.element.snapshot.children.splice(master.template.element.snapshot.children.length):null;
 applyComponentContent(next.element,{[field]:Object.hasOwn(content,field)?content[field]:defaults[field]},master.slots);
 if(appended)next.element.snapshot.children.push(...appended);
 if(field==='text'&&next.element.kind==='text')delete next.text;
 if(field==='src'){delete next.src;delete next.attributes?.src;delete next.element.naturalWidth;delete next.element.naturalHeight;}
 if(Object.keys(content).length)local.content=content;else delete local.content;
 return next;
}
export function syncComponentMaster(project,masterId,previousMaster=null){
 const masters=project.components||[];
 if(!masters.some(item=>item.id===masterId))fail('要同步的主件不存在');
 const affectedIds=new Set([masterId]);
 for(let changed=true;changed;){
  changed=false;
  for(const item of masters)if(!affectedIds.has(item.id)&&item.nested?.some(id=>affectedIds.has(id))){
   affectedIds.add(item.id);changed=true;
  }
 }
 let affected=0;
 for(const patches of Object.values(project.patches||{})){
  for(const patch of Object.values(patches)){
   const linkedId=patch.componentRef?.masterId;
   if(!affectedIds.has(linkedId))continue;
   const master=masters.find(item=>item.id===linkedId),previous=linkedId===masterId?previousMaster:master;
   syncComponentInstance(patch,master,masters,previous);
   affected++;
  }
 }
 return affected;
}
export function syncComponentInstance(patch,master,masters,previous,previousVariant=patch.componentRef.variantId){
 const {id,x,y,w,h,parent,anchor,flowEdge}=patch.element;
 const updated=instantiateComponent(master,{id,x,y});
 // Ordinary linked artwork inherits the original's base dimensions until the
 // instance has an explicit local size. Legacy components retain their size.
 for(const [axis,value,property] of [['w',w,'width'],['h',h,'height']]){
  const before=previous?.template.element[axis];
  const authored=master.lookClass&&before===value&&!Object.hasOwn(patch.design||{},property)&&
   (patch.css?.[property]===undefined||patch.css[property]===previous.template.css?.[property])&&
   !Object.hasOwn(patch.componentRef.overrides?.css||{},property);
  if(!authored)updated.element[axis]=value;
 }
 if(parent!==undefined)updated.element.parent=parent;
 if(anchor!==undefined)updated.element.anchor=copy(anchor);
 if(flowEdge!==undefined)updated.element.flowEdge=flowEdge;
 patch.element=materializeComponentInstance(applyComponentContent(updated.element,patch.componentRef.overrides?.content,master.slots),master,masters);
 // Component library owns the base CSS while instance-specific declarations
 // survive via the explicit local override dictionary.
 const previousBase=previous&&componentBaseCSS(previous,previousVariant);
 if(previousBase){
  const local=patch.componentRef.overrides??={};
  for(const name of ['height','background-color','color','font-size']){
   if(Object.hasOwn(patch.css||{},name)&&patch.css[name]!==previousBase[name]&&!Object.hasOwn(local.css||{},name))
    (local.css??={})[name]=patch.css[name];
  }
 }
 patch.css=instanceCSS(patch,componentBaseCSS(master,patch.componentRef.variantId),previousBase);
 patch.componentRef=copy(patch.componentRef);
}
function instanceCSS(patch,base,previousBase){
 const overrides=patch.componentRef.overrides?.css||{},local={};
 if(previousBase){
  for(const [name,value] of Object.entries(patch.css||{})){
   if(value!==previousBase[name]&&!Object.hasOwn(overrides,name))local[name]=value;
  }
 }
 return {...base,...local,...overrides};
}
export function setComponentVariant(patch,master,variantId){
 if(patch?.componentRef?.masterId!==master?.id)fail('请先选择关联实例');
 const next=copy(patch);
 next.css=instanceCSS(next,componentBaseCSS(master,variantId),componentBaseCSS(master,patch.componentRef.variantId));
 if(variantId)next.componentRef.variantId=variantId;
 else delete next.componentRef.variantId;
 return next;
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
  Object.keys(ref).some(k=>!['masterId','overrides','variantId'].includes(k))||
  !idPattern.test(ref.masterId)||!components.some(item=>item.id===ref.masterId)||
  !patch.element||patch.element.kind!==components.find(item=>item.id===ref.masterId)?.template.element.kind)
  fail('关联主件已丢失或类型不匹配');
 const master=components.find(item=>item.id===ref.masterId);
 if(ref.variantId!==undefined&&(!idPattern.test(ref.variantId)||!master.variants?.some(item=>item.id===ref.variantId)))fail('实例关联的变体无效');
 const local=ref.overrides||{};
 if(Object.keys(local).some(k=>!['css','content'].includes(k))||
  Object.keys(local.css||{}).some(k=>!['height','background-color','color','font-size'].includes(k)))
  fail('组件实例覆盖包含未知属性');
 validateCSSMap(local.css||{});
 if(local.content!==undefined){
  const targets=componentContentTargets(master.template.element,master.slots);
  if(!local.content||typeof local.content!=='object'||Array.isArray(local.content)||
   Object.entries(local.content).some(([key,value])=>!Object.hasOwn(targets,key)||!validateContentValue(targets[key].property,value)))fail('组件内容覆盖无效');
 }
 return ref;
}
export function componentUsedIds(project){
 const used=new Set();
 for(const page of Object.values(project.patches||{}))
  for(const patch of Object.values(page))if(patch.componentRef)used.add(patch.componentRef.masterId);
 return used;
}
