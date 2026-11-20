import {scanSafeSVGXML} from './safe-svg-xml.js';
// Safe, visual-lossless fallback for self-contained static Illustrator SVG.
// This is an IMAGE resource, not an editable vector patch. Preserve original
// SVG bytes only after a strict positive allowlist rejects active/external data.
const tags=new Set([
 'svg','g','defs','path','rect','circle','ellipse','line','polyline','polygon',
 'pattern','symbol','use',
 'linearGradient','radialGradient','stop','clipPath','mask','filter',
 'feGaussianBlur','feOffset','feColorMatrix','feBlend','feComposite','feFlood',
 'feMerge','feMergeNode','feDropShadow','feComponentTransfer','feFuncR',
 'feFuncG','feFuncB','feFuncA','feTurbulence','feDisplacementMap','feMorphology',
 'feTile','feImage' // intentionally blocked below; external media not preserved
 ,'style','title','desc','metadata','text','tspan','textPath'
]);
const globalAttrs=new Set([
 'id','class','style','transform','opacity','fill','stroke','stroke-width',
 'stroke-opacity','fill-opacity','fill-rule','stroke-linecap','stroke-linejoin',
 'stroke-dasharray','stroke-dashoffset','stroke-miterlimit','filter',
 'clip-path','clip-rule','mask','display','visibility','overflow','color','color-interpolation',
 'color-interpolation-filters','paint-order','vector-effect','mix-blend-mode',
 'isolation','shape-rendering','font-size','font-family','font-weight',
 'x','y','x1','x2','y1','y2','cx','cy','r','rx','ry','width','height','d','points',
 'viewBox','preserveAspectRatio','xmlns','xmlns:xlink','version','xml:space',
 'gradientUnits','gradientTransform','spreadMethod','offset','stop-color',
 'patternUnits','patternContentUnits','patternTransform',
 'stop-opacity','filterUnits','primitiveUnits','maskUnits','maskContentUnits',
 'clipPathUnits','type','in','in2','result','stdDeviation','dx','dy','mode',
 'operator','k1','k2','k3','k4','values','flood-color','flood-opacity',
 'baseFrequency','numOctaves','seed','stitchTiles','edgeMode','scale',
 'xChannelSelector','yChannelSelector','radius','surfaceScale',
 'diffuseConstant','specularConstant','specularExponent','lighting-color',
 'amplitude','exponent','intercept','slope','tableValues','href','xlink:href',
 'xmlns:a','xmlns:rdf','xmlns:dc','xmlns:cc','xmlns:xmp','data-name','xml:lang',
 'font-style','font-variant','font-stretch','text-anchor','text-decoration',
 'letter-spacing','word-spacing','dominant-baseline','alignment-baseline',
 'baseline-shift','textLength','lengthAdjust','rotate','text-rendering','white-space'
]);
const paints=new Set([
 'fill','stroke','stroke-width','stroke-opacity','fill-opacity','fill-rule',
 'stroke-linecap','stroke-linejoin','stroke-dasharray','stroke-dashoffset',
 'stroke-miterlimit','opacity','color','stop-color','stop-opacity',
 'filter','clip-path','clip-rule','mask','display','visibility','overflow','enable-background',
 'color-interpolation','color-interpolation-filters','paint-order',
 'vector-effect','mix-blend-mode','isolation','shape-rendering',
 'font-family','font-size','font-weight','font-style','font-variant',
 'font-stretch','text-anchor','text-decoration','text-rendering',
 'letter-spacing','word-spacing','dominant-baseline','alignment-baseline',
 'baseline-shift','white-space'
]);
const ident=/^[A-Za-z_][\w.:-]{0,127}$/;
const metadataNames=new Set(['rdf:RDF','rdf:Description','rdf:Bag','rdf:Seq','rdf:Alt','rdf:li',
 'dc:title','dc:description','dc:creator','dc:format','dc:rights','dc:subject','dc:type',
 'cc:Work','xmp:CreatorTool','xmp:CreateDate','xmp:ModifyDate']);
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
 if(/<!DOCTYPE|<!ENTITY|<\?(?!xml\s)/i.test(source))bad('不允许 DTD、实体或动态处理指令');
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
 const ids=new Set(),unresolved=[],nodesById=new Map();
 for(const node of list){
  const inSVG=node.namespaceURI==='http://www.w3.org/2000/svg';
  if(node.inMetadata){
   if(!metadataNames.has(node.qualifiedName)||inSVG)
    bad('不支持的 SVG 元数据标签：'+node.qualifiedName);
   for(const {name,value} of node.attributes){
    if(name.startsWith('xmlns:'))continue; // known namespaces checked by shared XML scanner
    if(name==='rdf:about'&&(value===''||/^#[A-Za-z_][\w.:-]{0,127}$/.test(value)))continue;
    if(name==='xml:lang'&&/^[A-Za-z][A-Za-z0-9-]{0,30}$/.test(value))continue;
    if(name==='rdf:resource'&&/^#[A-Za-z_][\w.:-]{0,127}$/.test(value)){unresolved.push(value.slice(1));continue;}
    bad('元数据含有外部资源或未授权属性：'+name);
   }
   continue;
  }
  if(!inSVG||!tags.has(node.localName)||node.localName==='feImage')
   bad('包含脚本、动态行为、图像资源或其它未支持元素 <'+node.qualifiedName+'>');
  if(node.localName==='metadata'&&node.attributes.some(a=>a.name!=='id'&&!a.name.startsWith('xmlns:')))
   bad('元数据容器不允许动态绘制属性');
  if(node.localName==='style'){
   if(node.getAttribute('type')&&!['text/css',''].includes(node.getAttribute('type')))bad('样式表格式不支持');
   stylesheet(node.textContent||'',unresolved);
  }else if(node.children.length===0&&node.textContent?.trim()&&!['title','desc','text','tspan','textPath'].includes(node.localName))
   bad('图形标签含有不支持的文本节点');
  for(const attr of node.attributes){
   const key=attr.name,value=attr.value;
   if(/^on/i.test(key)||!globalAttrs.has(key)||value.length>100000||
      /[\x00-\x1f<>]/.test(value))bad('不支持的 SVG 属性：'+key);
   if(key==='id'){if(!ident.test(value)||ids.has(value))bad('SVG 的 id 无效或重复');ids.add(value);nodesById.set(value,node);}
   if(key.startsWith('xmlns:')||key==='xmlns')continue; // validated by XML reader
   if(key==='style')validateDeclarations(value,unresolved);
   else if(key==='href'||key==='xlink:href'){
    if(!/^#[A-Za-z_][\w.:-]{0,127}$/.test(value)||
       !['linearGradient','radialGradient','textPath','pattern','use'].includes(node.localName))
     bad('不允许外部链接或非法本地引用');
    unresolved.push(value.slice(1));
   }else references(value,ids,unresolved);
  }
 }
 for(const id of unresolved)if(!ids.has(id))bad('缺少本地引用 #'+id);
 for(const node of list)if(node.localName==='textPath'){
  const href=node.getAttribute('href')||node.getAttribute('xlink:href');
  if(!href||nodesById.get(href.slice(1))?.localName!=='path')
   bad('文字路径必须引用当前 SVG 内的 path 对象');
 }
 // Only local, appropriate targets are allowed for cloned shapes and
 // inheriting pattern definitions. A URL to a filter or a pattern is not a
 // drawable <use> source; unsupported references must not silently render empty.
 const drawable=new Set(['path','rect','circle','ellipse','line','polyline','polygon','g','svg','symbol','text','use']);
 for(const node of list){
  if(node.localName!=='use'&&node.localName!=='pattern')continue;
  if(node.localName==='use'&&node.children.length)bad('SVG use 不允许携带子节点');
  const href=node.getAttribute('href')||node.getAttribute('xlink:href');
  if(node.localName==='use'&&!href)bad('SVG use 必须引用本文件图形');
  if(!href)continue;
  const target=nodesById.get(href.slice(1));
  if(!target||target.namespaceURI!=='http://www.w3.org/2000/svg'||
     !(node.localName==='pattern'?target.localName==='pattern':drawable.has(target.localName)))
   bad('SVG 局部复用必须指向可绘制图形或同类 pattern');
 }
 // Build a dependency graph from the actual XML tree. An id-bearing group
 // inherits references made by its children; this catches indirect cycles
 // such as pattern -> use(symbol) -> fill(pattern), not just href="#self".
 const localURL=/url\s*\(\s*(['"]?)#([A-Za-z_][\w.:-]{0,127})\1\s*\)/gi;
 const dependency=new Map();
 const subtreeRefs=node=>{
  const refs=new Set();
  for(const {name,value} of node.attributes){
   if(['href','xlink:href'].includes(name)&&value.startsWith('#'))refs.add(value.slice(1));
   for(const m of value.matchAll(localURL))refs.add(m[2]);
  }
  if(node.localName==='style'&&node.namespaceURI==='http://www.w3.org/2000/svg')
   for(const m of node.textContent.matchAll(localURL))refs.add(m[2]);
  for(const child of node.children)for(const ref of subtreeRefs(child))refs.add(ref);
  if(node.getAttribute('id'))dependency.set(node.getAttribute('id'),refs);
  return refs;
 };
 subtreeRefs(svg);
 const visiting=new Set(),done=new Set();
 const checkCycle=id=>{
  if(done.has(id))return;
  if(visiting.has(id))bad('SVG pattern/use 存在递归或循环引用：#'+id);
  visiting.add(id);
  for(const to of dependency.get(id)||[])if(dependency.has(to))checkCycle(to);
  visiting.delete(id);done.add(id);
 };
 for(const id of dependency.keys())checkCycle(id);
 const vb=svg.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
 const n=s=>{
  const m=/^\s*(\d*\.?\d+(?:e[+-]?\d+)?)(px|pt|pc|in|cm|mm|q)?\s*$/i.exec(s||'');
  if(!m)return 0;
  const value=Number(m[1])*({px:1,pt:96/72,pc:16,in:96,cm:96/2.54,mm:96/25.4,q:96/101.6}[m[2]?.toLowerCase()||'px']);
  return Number.isFinite(value)&&value>0&&value<=100000?value:0;
 };
 const width=n(svg.getAttribute('width'))||(vb?.length===4?n(vb[2]):0);
 const height=n(svg.getAttribute('height'))||(vb?.length===4?n(vb[3]):0);
 if(!width||!height||width*height>1e8)bad('无法读取合理的 SVG 宽高');
 return {width,height,elementCount:list.length,hasComplexEffects:list.some(node=>['filter','mask','clipPath','metadata','text','tspan','textPath','pattern','symbol','use'].includes(node.localName))};
}
