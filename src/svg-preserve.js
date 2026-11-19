import {scanSafeSVGXML} from './safe-svg-xml.js';
// Safe, visual-lossless fallback for self-contained static Illustrator SVG.
// This is an IMAGE resource, not an editable vector patch. Preserve original
// SVG bytes only after a strict positive allowlist rejects active/external data.
const tags=new Set([
 'svg','g','defs','path','rect','circle','ellipse','line','polyline','polygon',
 'linearGradient','radialGradient','stop','clipPath','mask','filter',
 'feGaussianBlur','feOffset','feColorMatrix','feBlend','feComposite','feFlood',
 'feMerge','feMergeNode','feDropShadow','feComponentTransfer','feFuncR',
 'feFuncG','feFuncB','feFuncA','feTurbulence','feDisplacementMap','feMorphology',
 'feTile','feImage' // intentionally blocked below; external media not preserved
 ,'style','title','desc'
]);
const globalAttrs=new Set([
 'id','class','style','transform','opacity','fill','stroke','stroke-width',
 'stroke-opacity','fill-opacity','fill-rule','stroke-linecap','stroke-linejoin',
 'stroke-dasharray','stroke-dashoffset','stroke-miterlimit','filter',
 'clip-path','clip-rule','mask','display','visibility','color','color-interpolation',
 'color-interpolation-filters','paint-order','vector-effect','mix-blend-mode',
 'isolation','shape-rendering','font-size','font-family','font-weight',
 'x','y','x1','x2','y1','y2','cx','cy','r','rx','ry','width','height','d','points',
 'viewBox','preserveAspectRatio','xmlns','xmlns:xlink','version','xml:space',
 'gradientUnits','gradientTransform','spreadMethod','offset','stop-color',
 'stop-opacity','filterUnits','primitiveUnits','maskUnits','maskContentUnits',
 'clipPathUnits','type','in','in2','result','stdDeviation','dx','dy','mode',
 'operator','k1','k2','k3','k4','values','flood-color','flood-opacity',
 'baseFrequency','numOctaves','seed','stitchTiles','edgeMode','scale',
 'xChannelSelector','yChannelSelector','radius','surfaceScale',
 'diffuseConstant','specularConstant','specularExponent','lighting-color',
 'amplitude','exponent','intercept','slope','tableValues','href','xlink:href'
]);
const paints=new Set([
 'fill','stroke','stroke-width','stroke-opacity','fill-opacity','fill-rule',
 'stroke-linecap','stroke-linejoin','stroke-dasharray','stroke-dashoffset',
 'stroke-miterlimit','opacity','color','stop-color','stop-opacity',
 'filter','clip-path','clip-rule','mask','display','visibility',
 'color-interpolation','color-interpolation-filters','paint-order',
 'vector-effect','mix-blend-mode','isolation','shape-rendering'
]);
const ident=/^[A-Za-z_][\w.:-]{0,127}$/;
const sourceLimit=2*1024*1024;
const bad=message=>{throw Error('无法安全保留原始 SVG：'+message);};
const references=(value,ids,unresolved)=>{
 const expr=/url\s*\(\s*(['"]?)#([A-Za-z_][\w.:-]{0,127})\1\s*\)/gi;
 const rest=value.replace(expr,(_,quote,id)=>{unresolved.push(id);return 'SAFE_REF';});
 if(/url\s*\(/i.test(rest)||/\\|javascript\s*:|data\s*:|https?\s*:|@import|@font-face|expression\s*\(/i.test(rest))
  bad('包含外部资源、脚本式 CSS 或不支持的 url()');
};
const validateDeclarations=(input,unresolved)=>{
 if(!input.trim())return;
 if(/[{}<>@\\]/.test(input))bad('内联 CSS 包含不支持的结构');
 const items=input.split(';').filter(s=>s.trim());
 if(items.length>90)bad('单条 CSS 声明过多');
 for(const chunk of items){
  const index=chunk.indexOf(':');
  if(index<1)bad('CSS 声明不完整');
  const key=chunk.slice(0,index).trim(),value=chunk.slice(index+1).trim();
  if(!paints.has(key)||!value||/[\x00-\x1f<>]/.test(value))bad('CSS 属性不在安全绘制白名单：'+key);
  references(value,null,unresolved);
 }
};
const stylesheet=(css,unresolved)=>{
 if(css.length>100000||/@|<|>|\\|\/\*[^]*?\*\//.test(css))bad('SVG CSS 包含 at-rule、注释或不支持的内容');
 const rules=css.split('}').filter(x=>x.trim());
 if(rules.length>100)bad('SVG 样式表规则过多');
 for(const rule of rules){
  const pair=rule.split('{');
  if(pair.length!==2||!/^[\w\s.,#:\-]+$/.test(pair[0])||
    /:/.test(pair[0])||pair[0].trim().length>300)bad('SVG 样式表包含不支持的选择器');
  validateDeclarations(pair[1],unresolved);
 }
};
/** Returns intrinsic dimensions, confirms all markup can be stored unmodified. */
export function validatePreservedSVG(source,parserCtor=globalThis.DOMParser){
 if(typeof source!=='string'||!source||source.length>sourceLimit)
  bad('SVG 数据为空或超过 2 MB');
 if(/<!DOCTYPE|<!ENTITY|<\?(?!xml\s)|<!\[CDATA\[/i.test(source))bad('不允许 DTD、实体、处理指令或不透明标记');
 // Shared fail-closed reader is used in Node project validation and browser
 // import. DOMParser is an *additional* XML check where a browser has it.
 const {root:svg,list}=scanSafeSVGXML(source);
 if(typeof parserCtor==='function'){
  const doc=new parserCtor().parseFromString(source,'image/svg+xml');
  if(doc.documentElement?.localName!=='svg'||
     doc.documentElement.namespaceURI!=='http://www.w3.org/2000/svg'||
     doc.querySelector('parsererror')||doc.querySelectorAll('*').length!==list.length)
   bad('SVG XML 在浏览器中无法按静态资源解析');
 }
 if(list.length>2500)bad('SVG 元素超过数量限制');
 const ids=new Set(),unresolved=[];
 for(const node of list){
  if(node.namespaceURI!=='http://www.w3.org/2000/svg'||!tags.has(node.localName)||
     node.localName==='feImage')bad('包含脚本、动态行为、图像资源或其它未支持元素 <'+node.localName+'>');
  if(node.localName==='style'){
   if(node.getAttribute('type')&&!['text/css',''].includes(node.getAttribute('type')))bad('样式表格式不支持');
   stylesheet(node.textContent||'',unresolved);
  }else if(node.children.length===0&&node.textContent?.trim()&&!['title','desc'].includes(node.localName))
   bad('图形标签含有不支持的文本节点');
  for(const attr of node.attributes){
   const key=attr.name,value=attr.value;
   if(/^on/i.test(key)||!globalAttrs.has(key)||value.length>100000||
      /[\x00-\x1f<>]/.test(value))bad('不支持的 SVG 属性：'+key);
   if(key==='xmlns'&&value!=='http://www.w3.org/2000/svg')bad('SVG 命名空间无效');
   if(key==='xmlns:xlink'&&value!=='http://www.w3.org/1999/xlink')bad('xlink 命名空间无效');
   if(key==='id'){if(!ident.test(value)||ids.has(value))bad('SVG 的 id 无效或重复');ids.add(value);}
   if(key==='style')validateDeclarations(value,unresolved);
   else if(key==='xmlns'||key==='xmlns:xlink')continue;
   else if(key==='href'||key==='xlink:href'){
    if(!/^#[A-Za-z_][\w.:-]{0,127}$/.test(value)||!['linearGradient','radialGradient'].includes(node.localName))
     bad('不允许外部链接或非渐变引用');
    unresolved.push(value.slice(1));
   }else references(value,ids,unresolved);
  }
 }
 for(const id of unresolved)if(!ids.has(id))bad('缺少本地引用 #'+id);
 const vb=svg.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
 const n=s=>{const a=Number.parseFloat(s||'');return Number.isFinite(a)&&a>0&&a<=100000?a:0;};
 const width=n(svg.getAttribute('width'))||(vb?.length===4?n(vb[2]):0);
 const height=n(svg.getAttribute('height'))||(vb?.length===4?n(vb[3]):0);
 if(!width||!height||width*height>1e8)bad('无法读取合理的 SVG 宽高');
 return {width,height,elementCount:list.length,hasComplexEffects:list.some(node=>['filter','mask','clipPath'].includes(node.localName))};
}
