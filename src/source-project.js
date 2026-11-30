import {normalizeCreationProgress,initialGuideColumns,initialGuideGap} from './guided-creation-model.js';
import {layoutImpactLabel} from './layout-intent.js';
import {applyDOMOrder,planLayoutDrop} from './layout-structure.js';
import {isFreeFramePatch,stableStructureSelector} from './native-dom-reparent.js';
import {imageFillGeometry,validateImageFill} from './image-fill.js';
import {createPathEditor} from './path-edit.js';
import {normalizeBoardState,writeBoardMetadata} from './css-artboard-model.js';
import {createCSSCanvas} from './css-canvas.js';
import {createCSSSamples} from './css-samples.js';
import {normalizeSelector,selectorInfo} from './css-source.js';
import {createNativeCanvasTools} from './native-canvas.js';
import {validateSVGAttributes,validateAttributes} from './structural-model.js';
import {bindingHTML,sourcePageIdPattern} from './source-bindings.js';
import {validateVisualStates,validateBehavior,renderVisualStateCSS,runVisibilityActions} from './interaction-model.js';
import {compileNativePage} from './native-export.js';
import {validateAppearance} from './appearance-model.js';
import {precisionGeometry,normalizePrecision} from './precision-geometry.js';
import {validateCSS} from './appearance-panel.js';
import {validateVisualMask,visualMaskCSS,resolveVisualMask} from './visual-mask.js';
import {validateSnapshot} from './snapshot.js';
import {planPages} from './html-import.js';
import {validateVector,vectorSVG,validateGradient,parsePath} from './drawing.js';
import {validatePreservedSVG} from './svg-preserve.js';
import {snapshotImageSources,snapshotRasterPath} from './native-responsive-layout.js';
import {validateComponents,validateProjectStyles,validateComponentRef} from './m5-component-model.js';
import {normalizeGuideState} from './m6-guide.js';
import {gradientPaint} from './gradient-data.js';
import {cleanStyle} from './model.js';
import {applyDOMEffects} from './dom-effects.js';
import {guidedTemplates,guidedPalettes,guidedTemplateContent} from './guided-templates.js';
import {installDOMCanvas} from './dom-canvas.js';
import {referencePoint,signedScale} from './transform-reference.js';
import {layoutGapHandles} from './layout-gap-geometry.js';
import {createGridTrackEditor} from './grid-track-editor.js';
import {shortcutAction} from './shortcuts.js';
import {parametricVector,validateShape} from './parametric.js';
import {effectivePatch,validateMotion,mediaFor} from './document-model.js';

const checkedPreservedSVG=new WeakMap(),checkedSourceEncoding=new WeakMap();
export const sourcePath=path=>typeof path==='string'&&path.length<500&&!/[\\\x00-\x1f?#:]/.test(path)&&path.split('/').every(p=>p&&!p.startsWith('.')&&p!=='node_modules'&&p!=='__MACOSX');
export function validateSource(p){return validateProject(p);}
export function publicLayoutZones(layout){
 return layout.contentZones??[{id:layout.contentZoneId,name:'正文',tag:'main'}];
}
export function publicLayoutTargetKeys(targets){
 return Array.isArray(targets)?targets:Object.values(targets).flat();
}
const publicContentProperties=new Set(['width','max-width','min-width','padding','padding-inline','padding-block',
 'padding-top','padding-right','padding-bottom','padding-left','margin-inline','margin-left','margin-right','box-sizing']);
export function validatePublicContentCSS(css){
 if(!css||typeof css!=='object'||Array.isArray(css)||Object.keys(css).some(key=>!publicContentProperties.has(key)))
  throw Error('正文区只接受宽度与内外边距设置');
 validateCSS(css);
 return css;
}
// The editor has already admitted the other pages. Validate the candidate before installing it.
export function validateSourcePagePatchEdit(project,page,patches){
 return validateProject({...project,patches:{...project.patches,[page]:patches}},page).patches[page];
}
function validateProject(p,editedPage){
 if(!p||typeof p.id!=='string'||typeof p.name!=='string'||!Array.isArray(p.files)||p.files.length>5000||!p.files.length)throw new Error('原网页项目格式不正确');
 if(p.editorStylePage!==undefined&&(!sourcePath(p.editorStylePage)||!/^webcraft-style-board(?:-\d+)?\.html$/.test(p.editorStylePage)))throw Error('样式画板文件名无效');
 const seen=new Set();let size=0;
 for(const f of p.files){
  if(!f||!sourcePath(f.path)||seen.has(f.path)||typeof f.data!=='string')throw new Error('文件路径、内容或重复文件不正确');
  if(checkedSourceEncoding.get(f)!==f.data){
   if(f.data.length%4||/[^A-Za-z0-9+/=]/.test(f.data))throw Error('文件编码不正确');
   const padding=f.data.indexOf('=');
   if(padding!==-1&&!((padding===f.data.length-1)||(padding===f.data.length-2&&f.data.endsWith('=='))))throw Error('文件编码不正确');
   checkedSourceEncoding.set(f,f.data);
  }
  seen.add(f.path);size+=f.data.length*3/4-(f.data.endsWith('==')?2:f.data.endsWith('=')?1:0);if(size>100*1024*1024)throw new Error('原网页项目超过 100 MB');
 }
 if(p.editorStylePage&&(!seen.has(p.editorStylePage)||![...seen].some(path=>path!==p.editorStylePage&&/\.html?$/i.test(path))))throw Error('样式画板或网页文件缺失');
 if(!seen.has(p.entry)||!p.entry.match(/\.html?$/i))throw new Error('请选择有效 HTML 入口');
 if(!p.patches||typeof p.patches!=='object'||Array.isArray(p.patches)||JSON.stringify(p.patches).length>8e6)throw new Error('编辑记录不正确');
 const masters=validateComponents(p.components||[]),library=validateProjectStyles(p.componentStyles||[]);
 if(p.publicLayouts!==undefined){
  if(!Array.isArray(p.publicLayouts)||p.publicLayouts.length>48)throw Error('公共版式列表无效');
  const ids=new Set(),names=new Set(),zones=new Set();
  const regions=new Set(masters.filter(master=>['nav','header','footer'].includes(master.template.element.snapshot?.tag)).map(master=>master.id));
  const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
  for(const item of p.publicLayouts){
   if(!item||!uuid(item.id)||!uuid(item.contentZoneId)||ids.has(item.id)||zones.has(item.contentZoneId)||
      typeof item.name!=='string'||!item.name.trim()||item.name.length>80||/[\x00-\x1f]/.test(item.name)||names.has(item.name)||
      !Array.isArray(item.regionIds)||!item.regionIds.length||new Set(item.regionIds).size!==item.regionIds.length||
      item.regionIds.some(id=>!regions.has(id)))throw Error('公共版式名称、内容区或区域引用无效');
   ids.add(item.id);names.add(item.name);zones.add(item.contentZoneId);
   if(item.contentCSS!==undefined)validatePublicContentCSS(item.contentCSS);
   if(item.contentZones!==undefined){
    if(!Array.isArray(item.contentZones)||item.contentZones.length>24)throw Error('公共版式的独立正文区无效');
    const names=new Set(),ids=new Set();
    for(const zone of item.contentZones){
     if(!zone||!uuid(zone.id)||ids.has(zone.id)||typeof zone.name!=='string'||!zone.name.trim()||
        zone.name.length>60||/[\x00-\x1f]/.test(zone.name)||names.has(zone.name)||
        !['main','section','article','aside'].includes(zone.tag))throw Error('公共版式的独立正文区无效或重复');
     names.add(zone.name);ids.add(zone.id);
    }
   }
   if(item.variants!==undefined){
    const names=new Set(),ids=new Set();
    if(!Array.isArray(item.variants)||item.variants.length>16)throw Error('正文版式变体列表无效');
    for(const variant of item.variants){
     if(!variant||!uuid(variant.id)||ids.has(variant.id)||typeof variant.name!=='string'||!variant.name.trim()||
        variant.name.length>60||names.has(variant.name)||/[\x00-\x1f]/.test(variant.name))throw Error('正文版式变体名称无效或重复');
     names.add(variant.name);ids.add(variant.id);validatePublicContentCSS(variant.css);
    }
   }
  }
 }
 if(p.pagePublicLayouts!==undefined){
  const layouts=new Set((p.publicLayouts||[]).map(item=>item.id));
  if(!p.pagePublicLayouts||typeof p.pagePublicLayouts!=='object'||Array.isArray(p.pagePublicLayouts)||
     Object.entries(p.pagePublicLayouts).some(([path,id])=>!seen.has(path)||path===p.editorStylePage||!/\.html?$/i.test(path)||!layouts.has(id)))
   throw Error('页面引用了无效的公共版式');
 }
 if(p.pagePublicLayoutTargets!==undefined){
  if(!p.pagePublicLayoutTargets||typeof p.pagePublicLayoutTargets!=='object'||Array.isArray(p.pagePublicLayoutTargets)||
     Object.entries(p.pagePublicLayoutTargets).some(([path,targets])=>{
      const layout=p.publicLayouts?.find(item=>item.id===p.pagePublicLayouts?.[path]);
      if(!layout||!targets||typeof targets!=='object')return true;
      if(!Array.isArray(targets)){
       const allowed=new Set(publicLayoutZones(layout).map(zone=>zone.id));
       if(Object.entries(targets).some(([id,keys])=>!allowed.has(id)||!Array.isArray(keys)))return true;
      }
      const keys=publicLayoutTargetKeys(targets);
      return keys.length>24||new Set(keys).size!==keys.length||keys.some(key=>!stableStructureSelector(key));
     }))
   throw Error('公共版式的正文区映射无效');
 }
 if(p.pagePublicLayoutVariants!==undefined){
  if(!p.pagePublicLayoutVariants||typeof p.pagePublicLayoutVariants!=='object'||Array.isArray(p.pagePublicLayoutVariants)||
     Object.entries(p.pagePublicLayoutVariants).some(([path,id])=>!p.publicLayouts?.find(item=>item.id===p.pagePublicLayouts?.[path])?.variants?.some(item=>item.id===id)))
   throw Error('页面引用了无效的正文版式变体');
 }
 const validComponentImages=element=>snapshotImageSources(element.snapshot).every(({src})=>snapshotRasterPath(src)&&seen.has(src));
 if(masters.some(({template})=>!validComponentImages(template.element)))throw Error('主组件缺少本地图片资源');
 if(p.components!==undefined)p.components=masters;
 if(p.componentStyles!==undefined)p.componentStyles=library;
 const pages=editedPage===undefined?Object.entries(p.patches):[[editedPage,p.patches[editedPage]]];
 for(const [page,patches] of pages){
  if(!seen.has(page)||!/^.*\.html?$/i.test(page)||!patches||typeof patches!=='object'||Array.isArray(patches))throw new Error('编辑记录页面无效');
  for(const [selector,patch]of Object.entries(patches)){
   if(!selector||selector.length>3000||!patch||typeof patch!=='object'||Array.isArray(patch))throw new Error('编辑对象无效');
   if(selector.startsWith('@text/')&&(Object.keys(patch).some(k=>!['text','design','binding'].includes(k))||Object.keys(patch.design||{}).some(k=>!['name','hidden','locked','deleted','label'].includes(k))))throw Error('文本节点的样式属于父元素');
   for(const [key,value]of Object.entries(patch)){
    if(key==='design'){
     if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('变换无效');
     for(const [k,v]of Object.entries(value)){
      if(['x','y','rotation','scaleX','scaleY','z','opacity','fontSize','width','height'].includes(k)){if(typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>100000||(['scaleX','scaleY'].includes(k)&&(Math.abs(v)<.01||Math.abs(v)>100))||(['width','height','fontSize'].includes(k)&&v<=0)||(k==='opacity'&&(v<0||v>1)))throw new Error('变换超出范围');}
      else if(['hidden','locked','deleted','smart','framePartition'].includes(k)){if(typeof v!=='boolean')throw new Error('图层状态无效');}
      else if(k==='label'){if(typeof v!=='string'||!/^#[a-f0-9]{6}$/i.test(v))throw new Error('图层标签无效');}
      else if(k==='name'){if(typeof v!=='string'||v.length>100)throw new Error('名称过长');}
      else if(k==='gradient'||k==='strokeGradient'){validateGradient(v);}
      else if(k==='background'){if(typeof v!=='string')throw new Error('背景无效');cleanStyle(v);}else throw new Error('不支持的变换');
     }continue;
    }
    if(key==='element'){
     if(!value||!['text','image','vector','group','clone','snapshot'].includes(value.kind)||!/^[-a-z0-9]+$/i.test(value.id))throw new Error('新增图层无效');
     if(value.flowEdge!==undefined&&(value.kind!=='snapshot'||!['start','end'].includes(value.flowEdge)||!['header','nav','footer'].includes(value.snapshot?.tag)))throw Error('公共区域流式位置无效');
     if(value.parent!==undefined&&(typeof value.parent!=='string'||value.parent.length>3000||value.parent===selector||value.parent.startsWith('@text/')))throw Error('新增对象的父级无效');if(value.anchor&&(!Number.isFinite(value.anchor.x)||!Number.isFinite(value.anchor.y)||Math.abs(value.anchor.x)>100000||Math.abs(value.anchor.y)>100000))throw Error('新增对象坐标无效');if(value.kind==='group'){if(!Array.isArray(value.members)||value.members.length>500||value.members.some(s=>typeof s!=='string'||s.length>3000||s===selector))throw new Error('组成员无效');continue;}
     if(selector!==`[data-studio-added="${value.id}"]`)throw new Error('新增图层标识无效');
     for(const key of ['x','y','w','h'])if(!Number.isFinite(value[key])||Math.abs(value[key])>100000)throw new Error('新增图层尺寸无效');
     if(value.kind==='vector')validateVector(value.vector);
     if(value.imageFill){validateImageFill(value.imageFill);if(value.kind!=='vector'||!sourcePath(value.imageFill.src)||!seen.has(value.imageFill.src))throw Error('图片蒙版资源无效');}if(value.shape)validateShape(value.shape);if(value.kind==='snapshot')validateSnapshot(value.snapshot);
     if(value.kind==='image'&&(!sourcePath(value.src)||!seen.has(value.src)))throw new Error('图片资源无效');
     if(value.kind==='image'&&/\.svg$/i.test(value.src)){
      if(!/^assets\/studio-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\.svg$/i.test(value.src))
       throw Error('完整 SVG 图片必须使用安全的 Webcraft 资源路径');
      const asset=p.files.find(file=>file.path===value.src);
      if(!asset||asset.data.length>3*1024*1024)throw Error('完整 SVG 文件缺失或超出上限');
      if(checkedPreservedSVG.get(asset)!==asset.data){
       const bytes=Uint8Array.from(atob(asset.data),char=>char.charCodeAt(0));
       validatePreservedSVG(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
       checkedPreservedSVG.set(asset,asset.data);
      }
     }
     if(value.kind==='text'&&(typeof value.text!=='string'||value.text.length>20000))throw new Error('文字过长');
     if(value.kind==='clone'&&(typeof value.source!=='string'||value.source.length>3000||value.source===selector))throw new Error('复制来源无效');continue;
    }
    if(key==='componentRef'){
     validateComponentRef(value,masters,patch);
     if(!validComponentImages(patch.element))throw Error('组件实例缺少本地图片资源');
     continue;
    }
    if(key==='componentStyleSource'){if(typeof value!=='string'||!library.some(style=>style.id===value))throw Error('工程样式来源丢失');continue;}
    if(key==='domOrder'){
     if(!(selector==='body'||stableStructureSelector(selector))||!Array.isArray(value)||!value.length||value.length>1000||new Set(value).size!==value.length||value.some(child=>child===selector||!stableStructureSelector(child)))throw Error('HTML 子项顺序地址无效');
     continue;
    }
    if(key==='domParent'){if(patch.element||!( /^#[a-zA-Z_][a-zA-Z0-9_-]*$/.test(selector)||/^\[data-studio-node="[a-zA-Z0-9-]{1,90}"\]$/.test(selector)))throw Error('只有稳定标识的原始 HTML 节点可以跨容器移动');if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==1||typeof value.parent!=='string'||value.parent.length>3000||!(value.parent==='body'||/^#[a-zA-Z_][a-zA-Z0-9_-]*$/.test(value.parent)||/^\[data-studio-node="[a-zA-Z0-9-]{1,90}"\]$/.test(value.parent)||/^\[data-studio-added="[a-zA-Z0-9-]{1,90}"\]$/.test(value.parent)))throw Error('HTML 父容器地址无效');continue;}
    if(key==='binding'){if(!value||typeof value.tag!=='string'||!/^#text$|^[a-zA-Z][a-zA-Z0-9:_-]*$/.test(value.tag)||typeof value.namespace!=='string'||value.namespace.length>256||!/^https?:\/\//.test(value.namespace))throw Error('节点绑定无效');continue;}
    if(key==='attributes'){validateAttributes(value);continue;}
    if(key==='svgAttrs'){validateSVGAttributes(value);continue;}
    if(key==='appearance'){validateAppearance(value);continue;}
    if(key==='visualMask'){validateVisualMask(value);continue;}
    if(key==='css'){validateCSS(value);continue;}
    if(key==='motion'){validateMotion(value);continue;}
    if(key==='states'){validateVisualStates(value);continue;}
    if(key==='behavior'){validateBehavior(value);continue;}
    if(key==='variants'){if(!value||typeof value!=='object'||Object.keys(value).some(k=>!['mobile','tablet','desktop'].includes(k)))throw new Error('断点无效');for(const v of Object.values(value)){if(!v||typeof v!=='object'||JSON.stringify(v).length>20000)throw new Error('断点样式无效');if(Object.keys(v).some(k=>!['design','shape','properties','css','vector','imageFill','appearance','svgAttrs','attributes'].includes(k)))throw new Error('断点字段无效');for(const [k,n]of Object.entries(v.properties||{}))if(!['color','background-color'].includes(k)||typeof n!=='string'||!/^#[a-f\d]{6}$/i.test(n))throw new Error('断点颜色无效');for(const [k,n]of Object.entries(v.design||{})){if(!['x','y','rotation','scaleX','scaleY','z','opacity','fontSize','width','height','hidden','locked','deleted','smart','name','gradient','strokeGradient','background'].includes(k))throw new Error('断点字段无效');if(k==='gradient'||k==='strokeGradient'){validateGradient(n);continue;}if(typeof n==='number'){if(!Number.isFinite(n)||Math.abs(n)>100000||(['width','height','fontSize'].includes(k)&&n<=0)||(['scaleX','scaleY'].includes(k)&&(Math.abs(n)<.01||Math.abs(n)>100))||(k==='opacity'&&(n<0||n>1)))throw new Error('断点数值无效');}else if(typeof n==='string')cleanStyle(n);else if(typeof n!=='boolean')throw new Error('断点样式无效');}if(v.imageFill){validateImageFill(v.imageFill);if(!sourcePath(v.imageFill.src)||!seen.has(v.imageFill.src))throw Error('图片蒙版资源无效');}if(v.vector)validateVector(v.vector);if(v.shape)validateShape(v.shape);if(v.css)validateCSS(v.css);if(v.appearance)validateAppearance(v.appearance);if(v.svgAttrs)validateSVGAttributes(v.svgAttrs);if(v.attributes)validateAttributes(v.attributes);}continue;}
    if(!['text','src','color','background-color'].includes(key)||typeof value!=='string'||value.length>20000)throw new Error('不支持的修改');
    if(key==='src'&&(!sourcePath(value)||!seen.has(value)))throw new Error('图片需选择项目内的资源');
    if(['color','background-color'].includes(key)&&!/^#[a-f\d]{6}$/i.test(value))throw new Error('颜色格式无效');
   }
  }
  const done=new Set(),visit=(key,stack=new Set())=>{if(stack.has(key)||stack.size>12)throw new Error('图层编组存在循环或层级过深');if(done.has(key))return;const e=patches[key]?.element;const parent=e?.parent||patches[key]?.domParent?.parent;if(parent&&parent!=='body')visit(parent,new Set([...stack,key]));if(e?.kind==='group'){const next=new Set(stack);next.add(key);for(const child of e.members)visit(child,next);}done.add(key);};for(const key of Object.keys(patches))visit(key);
 }
 if(p.editorBindings){
  if(typeof p.editorBindings!=='object'||Array.isArray(p.editorBindings))throw Error('结构标识无效');
  const usedPageIds=new Set();
  for(const [path,b]of Object.entries(p.editorBindings)){
   if(!seen.has(path)||!b||typeof b.hash!=='string'||!/^\w{1,20}$/.test(b.hash)||typeof b.html!=='string'||b.html.length>10000000)throw Error('结构标识无效');
   if(b.pageId!==undefined){
    if(typeof b.pageId!=='string'||!sourcePageIdPattern.test(b.pageId)||usedPageIds.has(b.pageId))throw Error('页面身份无效或重复');
    usedPageIds.add(b.pageId);
   }
  }
 }
 if(p.pageOrder!==undefined){
  const paths=p.files.map(f=>f.path).filter(path=>path!==p.editorStylePage&&/\.html?$/i.test(path));
  if(!Array.isArray(p.pageOrder)||p.pageOrder.length!==paths.length||
    new Set(p.pageOrder).size!==paths.length||p.pageOrder.some(path=>!paths.includes(path)))
   throw Error('M5 页面排序包含不存在或重复的网页路径');
 }
 for(const metadata of [p.pageGroups,p.pageNames]){
  if(metadata===undefined)continue;
  if(!metadata||typeof metadata!=='object'||Array.isArray(metadata)||
     Object.entries(metadata).some(([path,name])=>!seen.has(path)||path===p.editorStylePage||
      !/\.html?$/i.test(path)||typeof name!=='string'||!name.trim()||name.length>60||/[\x00-\x1f]/.test(name)))
   throw Error('页面管理记录中的路径或名称无效');
 }
 if(p.projectCover!==undefined&&(!sourcePath(p.projectCover)||!/\.html?$/i.test(p.projectCover)))throw Error('项目封面路径无效');
 if(p.editorCreation!==undefined)p.editorCreation=normalizeCreationProgress(p.editorCreation,[...seen].filter(path=>/\.html?$/i.test(path)));
 if(p.editorGuide!==undefined)p.editorGuide=normalizeGuideState(p.editorGuide);
 if(p.editorStyleBoard)p.editorStyleBoard=normalizeBoardState(p.editorStyleBoard);if(p.editorPrecision)p.editorPrecision=normalizePrecision(p.editorPrecision);return p;
}
export const sourcePages=p=>p.pageOrder? [...p.pageOrder]:planPages(p.files.map(f=>f.path).filter(f=>f!==p.editorStylePage&&/\.html?$/i.test(f))).map(p=>p.source);
const decode=data=>Uint8Array.from(atob(data),c=>c.charCodeAt(0));
const scriptJSON=value=>JSON.stringify(value).replace(/</g,'\\u003c');
export function compilePatches(patches,files=[],width=1440,resourceURLs=null){
 const copy=Object.fromEntries(Object.entries(patches).map(([key,p])=>[key,width==null?structuredClone(p):effectivePatch(p,width)])),map=new Map(files.map(f=>[f.path,f])),types={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',avif:'image/avif',svg:'image/svg+xml'};
 const resource=path=>{if(resourceURLs?.has(path))return resourceURLs.get(path);const file=map.get(path),type=types[path?.split('.').at(-1)?.toLowerCase()];return file&&type?`data:${type};base64,${file.data}`:undefined;};
 const previewStyles=styles=>Object.fromEntries(Object.entries(styles||{}).map(([name,value])=>[name,typeof value==='string'?value.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)/gi,(all,a,b,c)=>{const raw=a??b??c;if(raw.startsWith('#')||/^[a-z][a-z0-9+.-]*:/i.test(raw)||raw.startsWith('//'))return all;const hash=raw.includes('#')?raw.slice(raw.indexOf('#')):'',path=decodeURIComponent(raw.replace(/^\//,'').split(/[?#]/)[0]),data=resource(path);return data?'url('+JSON.stringify(data+hash)+')':all;}):value]));
 for(const patch of Object.values(copy)){if(patch.visualMask){const mask=visualMaskCSS(resolveVisualMask(patch.visualMask,copy));if(width==null){if(patch.visualMask.enabled)patch.css={...patch.css,...mask};delete patch.visualMask;}else patch.visualMaskCSS=mask;}if(width!=null){if(patch.css)patch.previewCSS=previewStyles(patch.css);if(patch.svgAttrs)patch.previewSVGAttrs=previewStyles(patch.svgAttrs);}if(patch.element?.kind==='vector'){const e=patch.element,v=e.shape?parametricVector(e,patch.design?.width||e.w,patch.design?.height||e.h):e.vector;e.svg=vectorSVG({id:e.id,vector:v,renderSize:[patch.design?.width||e.w,patch.design?.height||e.h],imageFill:e.imageFill,imageHref:width==null?undefined:resource(e.imageFill?.src),gradient:patch.design?.gradient});if(width==null)for(const variant of Object.values(patch.variants||{})){const design={...patch.design,...variant.design},ve={...e,vector:variant.vector||e.vector,shape:variant.shape?{...e.shape,...variant.shape}:e.shape};variant.svg=vectorSVG({id:e.id,vector:ve.shape?parametricVector(ve,design.width||e.w,design.height||e.h):ve.vector,renderSize:[design.width||e.w,design.height||e.h],imageFill:Object.hasOwn(variant,'imageFill')?variant.imageFill:e.imageFill,gradient:design.gradient});}}if(patch.src){const src=resource(patch.src);if(src)patch.previewSrc=src;}if(patch.element?.snapshot){const preview=n=>{if(width!=null&&n.styles)n.stylePreviews=Object.fromEntries(Object.entries(previewStyles(n.styles)).filter(([name,value])=>value!==n.styles[name]));if(n.backgroundSrc){const path=decodeURIComponent(n.backgroundSrc.replace(/^\//,'').split(/[?#]/)[0]),src=resource(path);if(src)n.backgroundPreview=src;}if(n.attrs?.src||n.tag==='image'&&n.attrs?.href){const source=n.attrs.src||n.attrs.href;const path=decodeURIComponent(source.replace(/^\//,'').split(/[?#]/)[0]),src=resource(path);if(src)n.previewSrc=src;}n.children?.forEach(preview);};preview(patch.element.snapshot);}if(patch.element?.kind==='image'){const src=resource(patch.element.src);if(src)patch.element.previewSrc=src;}if(width!=null)delete patch.variants;}
 return copy;
}

export function renderSourceHTML(html,patches,parentOrigin,nonce='',page='index.html'){
 const effects=`(p,r)=>(${applyDOMEffects.toString()})(p,r,${gradientPaint.toString()},${imageFillGeometry.toString()},${applyDOMOrder.toString()},${renderVisualStateCSS.toString()},${runVisibilityActions.toString()})`;
 const script=`<script nonce="${nonce}">(${installDOMCanvas.toString()})(${scriptJSON(compilePatches(patches))},${scriptJSON(parentOrigin)},${effects},${scriptJSON(page)},${shortcutAction.toString()},${precisionGeometry.toString()},${createNativeCanvasTools.toString()},${parsePath.toString()},${createCSSCanvas.toString()},${normalizeSelector.toString()},${selectorInfo.toString()},${createCSSSamples.toString()},${createPathEditor.toString()},${imageFillGeometry.toString()},${layoutGapHandles.toString()},${createGridTrackEditor.toString()},${planLayoutDrop.toString()},${scriptJSON(layoutImpactLabel({structure:true}))},${scriptJSON({columns:initialGuideColumns,gap:initialGuideGap,templates:guidedTemplates,palettes:guidedPalettes,templateContent:guidedTemplateContent})},${isFreeFramePatch.toString()},${referencePoint.toString()},${signedScale.toString()})</script>`;
 return /<\/body\s*>/i.test(html)?html.replace(/<\/body\s*>/i,()=>script+'</body>'):html+script;
}
export function sourceFiles(input,options={}){
 const p=validateSource(input),publicSite=['hybrid','static','runtime'].includes(options.mode);
 const files=Object.fromEntries(p.files.filter(f=>!publicSite||f.path!==p.editorStylePage).map(f=>[f.path,decode(f.data)]));
 const pages=Object.entries(p.patches).filter(([path])=>Object.hasOwn(files,path));
 // Cache export-ready patches per page. The manifest below preserves original
 // editor sources, while the static compiler must see generated SVG and the
 // already-rebased relative CSS/image paths, not the precompiled manifest.
 const preparedByPath=new Map();
 for(const [path,patches]of pages){
  if(!Object.keys(patches).length)continue;
  // Root-relative image paths are rewritten relative to each HTML page for portable exports.
  const adjusted=compilePatches(patches,[],null),prefix='../'.repeat(path.split('/').length-1);
  for(const patch of Object.values(adjusted)){for(const variant of [patch,...Object.values(patch.variants||{})]){for(const css of [variant.css,...Object.values(variant.appearance||{}).map(part=>part?.css)])for(const [name,value]of Object.entries(css||{}))css[name]=value.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)/gi,(all,a,b,c)=>{const url=a??b??c;return url.startsWith('/')&&!url.startsWith('//')?'url('+JSON.stringify(prefix+url.slice(1))+')':all;});for(const [name,value]of Object.entries(variant.svgAttrs||{}))if(typeof value==='string')variant.svgAttrs[name]=value.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)/gi,(all,a,b,c)=>{const url=a??b??c;return url.startsWith('/')&&!url.startsWith('//')?'url('+JSON.stringify(prefix+url.slice(1))+')':all;});for(const name of ['src','href','poster'])if(variant.attributes?.[name]?.startsWith('/')&&!variant.attributes[name].startsWith('//'))variant.attributes[name]=prefix+variant.attributes[name].slice(1);}if(patch.element?.svg)patch.element.svg=patch.element.svg.replaceAll('href="/','href="'+prefix);for(const variant of Object.values(patch.variants||{}))if(variant.svg)variant.svg=variant.svg.replaceAll('href="/','href="'+prefix);if(patch.src)patch.src=prefix+patch.src;if(patch.element?.kind==='image')patch.element.src=prefix+patch.element.src;if(patch.element?.kind==='snapshot'){const adjust=n=>{if(n.backgroundSrc&&!/^(?:[a-z][\w+.-]*:|#|\/\/)/i.test(n.backgroundSrc))n.backgroundSrc=prefix+n.backgroundSrc.replace(/^\//,'');for(const [name,value]of Object.entries(n.styles||{}))n.styles[name]=value.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)/gi,(all,a,b,c)=>{const url=a??b??c;return url.startsWith('/')&&!url.startsWith('//')?'url('+JSON.stringify(prefix+url.slice(1))+')':all;});for(const key of ['src','href'])if(n.attrs?.[key]&&!n.attrs[key].startsWith('../')&&!n.attrs[key].startsWith('./')&&!/^(?:[a-z][\w+.-]*:|#|\/\/)/i.test(n.attrs[key]))n.attrs[key]=prefix+n.attrs[key].replace(/^\//,'');n.children?.forEach(adjust);};adjust(patch.element.snapshot);}}
  preparedByPath.set(path,adjusted);
  const manifest=`<script type="application/json" data-studio-project-patches>${scriptJSON({format:'homepage-studio-patches',version:1,patches})}</script>`;const script=manifest+`<script data-studio-export-runtime>(${applyDOMEffects.toString()})(${scriptJSON(adjusted)},false,${gradientPaint.toString()},${imageFillGeometry.toString()},${applyDOMOrder.toString()},${renderVisualStateCSS.toString()},${runVisibilityActions.toString()})</script>`,html=bindingHTML(p,path,new TextDecoder().decode(files[path]));
  files[path]=/<\/body\s*>/i.test(html)?html.replace(/<\/body\s*>/i,()=>script+'</body>'):html+script;
 }
 if(options.mode==='hybrid'||options.mode==='static'){
  const report={format:'homepage-studio-export-report',version:1,mode:options.mode,compiled:[],warnings:[]};
  for(const [path,patches] of pages){
   if(!Object.keys(patches).length)continue;
    const originalHTML=files[path];
   const manifestMatch=/data-studio-project-patches>([\s\S]*?)<\/script>/i.exec(originalHTML);
   if(!manifestMatch)throw new Error('找不到可逆编辑记录，停止静态编译：'+path);
   // Use the already-validated and URL-rebased patches, including generated
   // vector SVG. The source manifest intentionally does not contain these.
   const portable=preparedByPath.get(path);
   if(!portable)throw new Error('未找到可静态编译的网页补丁：'+path);
   const result=compileNativePage(originalHTML,portable,{path,assets:new Set(Object.keys(files)),strict:options.mode==='static',runtimeScript:remaining=>`(${applyDOMEffects.toString()})(${scriptJSON(remaining)},false,${gradientPaint.toString()},${imageFillGeometry.toString()},${applyDOMOrder.toString()},${renderVisualStateCSS.toString()},${runVisibilityActions.toString()})`});
   files[path]=result.html;
   report.compiled.push(...result.applied.map(item=>({path,operation:item})));
   report.warnings.push(...result.warnings);
  }
  const name=files['homepage-studio-export-report.json']?'homepage-studio-export-report-1.json':'homepage-studio-export-report.json';
  files[name]=new TextEncoder().encode(JSON.stringify(report,null,2));
 }
 // Native-project source/ and the local editor retain the full patch journal.
 // A deployable site/ page only needs its runtime script, not the additional
 // reversible editor manifest. Do not expose duplicate editing metadata in
 // public website ZIPs, including compatibility/runtime exports.
 if(publicSite){
  const manifest=/<script\b(?=[^>]*\bdata-studio-project-patches(?:\s|=|>))[^>]*>[\s\S]*?<\/script\s*>/gi;
  for(const [path,patches] of Object.entries(p.patches)){
   if(Object.keys(patches).length&&typeof files[path]==='string')
    files[path]=files[path].replace(manifest,'');
  }
 }
 writeBoardMetadata(files,p.editorStyleBoard);return files;
}
