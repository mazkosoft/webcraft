'use strict';
// Reuses the formal Webcraft static XML / SVG-preserve reader. SVG stays an image resource.
const staticSvgImage=(()=>{
// A fail-closed XML reader for the static SVG subset, shared by browsers and
// the Node preview server. No DTD, entities, executable markup or network parser.
const fail=message=>{throw Error('无法安全保留原始 SVG：'+message);};
const svgNS='http://www.w3.org/2000/svg';
const knownNS=Object.freeze({
 xlink:'http://www.w3.org/1999/xlink',
 a:'http://ns.adobe.com/AdobeSVGViewerExtensions/3.0/',
 rdf:'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
 dc:'http://purl.org/dc/elements/1.1/',
 cc:'http://creativecommons.org/ns#',
 xmp:'http://ns.adobe.com/xap/1.0/'
});
const textNodes=new Set(['style','title','desc','text','tspan','textPath']);
const metadataText=new Set(['format','title','description','creator','rights','subject','type','CreatorTool','CreateDate','ModifyDate','li']);
const tagName=/^[a-zA-Z_][\w.:-]{0,127}$/;
const xmlAttr=/^([a-zA-Z_][\w.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/;
const safeCP=n=>Number.isSafeInteger(n)&&n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)&&n!==0xfffe&&n!==0xffff;
const decodeEntity=value=>{
 if(!value.includes('&'))return value;
 if(value.replace(/&(?:#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt);/gi,'').includes('&'))
  fail('SVG 不允许未知或不完整 XML 实体');
 return value.replace(/&(#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt);/gi,(_,entity)=>{
  if(entity[0]==='#'){
   const n=entity[1]?.toLowerCase()==='x'?Number.parseInt(entity.slice(2),16):Number(entity.slice(1));
   if(!safeCP(n))fail('XML 实体编码无效');
   return String.fromCodePoint(n);
  }
  return {amp:'&',quot:'"',apos:"'",lt:'<',gt:'>'}[entity.toLowerCase()];
 });
};
const asciiIsoDeclaration=/^<\?xml[ \t\r\n]+version[ \t\r\n]*=[ \t\r\n]*(["'])1\.0\1[ \t\r\n]+encoding[ \t\r\n]*=[ \t\r\n]*(["'])iso-8859-1\2(?:[ \t\r\n]+standalone[ \t\r\n]*=[ \t\r\n]*(["'])(?:yes|no)\3)?[ \t\r\n]*\?>$/i;
function scanSafeSVGXML(source,withSpans=false,asciiIsoProjection=false){
 if(typeof source!=='string'||!source)fail('SVG 数据为空');
 let offset=source.charCodeAt(0)===0xfeff?1:0,root=null,xmlSeen=false;
 const list=[],stack=[];
 const consumeText=value=>{
  if(!value)return;
  if(!stack.length){if(value.trim())fail('SVG 根元素之外存在文本');return;}
  const node=stack.at(-1);
  const allowed=textNodes.has(node.localName)&&node.namespaceURI===svgNS||
   node.inMetadata&&node.namespaceURI!==svgNS&&metadataText.has(node.localName);
  if(value.trim()&&!allowed)fail('SVG 绘制或元数据容器包含不支持的文本');
  if(allowed){node.textContent+=decodeEntity(value);if(node.textContent.length>100000)fail('文本内容过长');}
 };
 while(offset<source.length){
  const start=source.indexOf('<',offset);
  if(start<0){consumeText(source.slice(offset));break;}
  consumeText(source.slice(offset,start));
  if(source.startsWith('<!--',start)){
   const end=source.indexOf('-->',start+4);
   if(end<0||source.slice(start+4,end).includes('--'))fail('XML 注释格式无效');
   offset=end+3;continue;
  }
  if(source.startsWith('<?xml',start)&&!root&&!xmlSeen&&!stack.length){
   if(source.slice(offset,start).trim())fail('XML 声明位置无效');
   const end=source.indexOf('?>',start);
   // ISO is allowed only for an audited, first-byte ASCII geometry projection,
   // never as a new encoding for ordinary preserved SVG resources.
   if(end<0||end-start>400||!(asciiIsoProjection&&start===0&&asciiIsoDeclaration.test(source.slice(start,end+2)))&&!/^(?:<\?xml\s+version\s*=\s*["']1\.[01]["'])(?:\s+encoding\s*=\s*["']UTF-8["'])?(?:\s+standalone\s*=\s*["'](?:yes|no)["'])?\s*\?>$/i.test(source.slice(start,end+2)))
    fail('XML 声明无效');
   xmlSeen=true;offset=end+2;continue;
  }
  if(source.startsWith('<![CDATA[',start)){
   if(stack.at(-1)?.localName!=='style'||stack.at(-1)?.namespaceURI!==svgNS)
    fail('CDATA 只允许出现在静态 SVG 样式表中');
   const end=source.indexOf(']]>',start+9);
   if(end<0)fail('CDATA 未正确闭合');
   consumeText(source.slice(start+9,end));
   offset=end+3;continue;
  }
  if(source.startsWith('<!',start)||source.startsWith('<?',start))
   fail('禁止 DTD、动态实体或未知处理指令');
  let end=start+1,quote='';
  while(end<source.length){
   const ch=source[end];
   if(quote){if(ch===quote)quote='';}
   else if(ch==='"'||ch==="'")quote=ch;
   else if(ch==='>')break;
   end++;
  }
  if(end>=source.length||end-start>130000)fail('XML 标签未闭合或过长');
  const innerRaw=source.slice(start+1,end);let inner=innerRaw.trim();
  offset=end+1;
  if(inner.startsWith('/')){
   const qName=inner.slice(1).trim();
   if(!tagName.test(qName)||!stack.length||stack.at(-1).qualifiedName!==qName)
    fail('SVG XML 元素未正确闭合');
   stack.pop();
   continue;
  }
  const selfClosing=/\/\s*$/.test(inner);
  if(selfClosing)inner=inner.replace(/\/\s*$/,'').trimEnd();
  const match=/^([a-zA-Z_][\w.:-]{0,127})(?=\s|$)/.exec(inner);
  if(!match)fail('XML 标签名称无效');
  const qualifiedName=match[1];
  if(qualifiedName.split(':').length>2)fail('XML 标签命名空间前缀无效');
  let remainder=inner.slice(qualifiedName.length),attrs=[];
   let attrOffset=start+1+innerRaw.length-innerRaw.trimStart().length+qualifiedName.length;
  const keys=new Set();
  while(remainder.trim()){
   if(withSpans)attrOffset+=remainder.length-remainder.trimStart().length;remainder=remainder.trimStart();
   const a=xmlAttr.exec(remainder);
   if(!a||a[1].split(':').length>2||keys.has(a[1])||attrs.length>=80)
    fail('SVG XML 属性重复或格式无效');
   keys.add(a[1]);const rawValue=a[2]??a[3],attr={name:a[1],value:decodeEntity(rawValue).replace(/[\t\n\r]/g,' ')};
    if(withSpans){attr.start=attrOffset+a[0].search(/["']/)+1;attr.end=attr.start+rawValue.length}
    attrs.push(attr);
   if(withSpans)attrOffset+=a[0].length;remainder=remainder.slice(a[0].length);
  }
  const parent=stack.at(-1);
  const inherited=parent?.nsMap||{'':svgNS};
  const nsMap={...inherited};
  const insideMetadata=!!parent?.inMetadata||parent?.namespaceURI===svgNS&&parent.localName==='metadata';
  const atRoot=!parent;
  if(atRoot){
   if(root||qualifiedName!=='svg')fail('SVG 必须且只能有一个 svg 根元素');
   if(attrs.find(a=>a.name==='xmlns')?.value!==svgNS)fail('SVG 根元素命名空间无效');
  }
  for(const a of attrs){
   if(a.name==='xmlns'){
    if(!atRoot||a.value!==svgNS)fail('禁止覆盖 SVG 默认命名空间');
    continue;
   }
   if(!a.name.startsWith('xmlns:'))continue;
   const prefix=a.name.slice(6);
   if(!Object.hasOwn(knownNS,prefix)||knownNS[prefix]!==a.value||
     !atRoot&&!insideMetadata&&!(qualifiedName==='metadata'&&parent?.namespaceURI===svgNS)||
     nsMap[prefix]&&nsMap[prefix]!==a.value)
    fail('不支持的 XML 命名空间声明：'+prefix);
   nsMap[prefix]=a.value;
  }
  for(const a of attrs){
   if(a.name.startsWith('xmlns:')||a.name==='xmlns'||!a.name.includes(':'))continue;
   const prefix=a.name.split(':')[0];
   if(prefix==='xml'){
    if(!['xml:space','xml:lang'].includes(a.name))fail('未支持的 xml 属性');
   }else if(!nsMap[prefix])fail('XML 属性使用未声明的命名空间前缀');
  }
  const parts=qualifiedName.split(':');
  const localName=parts.at(-1);
  const namespaceURI=parts.length===2?nsMap[parts[0]]:nsMap[''];
  if(!namespaceURI)fail('SVG 元素使用未声明命名空间前缀');
  if(parent&&parent.namespaceURI===svgNS&&textNodes.has(parent.localName)&&
    ['style','title','desc'].includes(parent.localName))
   fail('SVG 文本与样式标签内不允许嵌套元素');
  const node={
   qualifiedName,localName,namespaceURI,nsMap,
   inMetadata:insideMetadata,attributes:attrs,children:[],textContent:'',
   getAttribute(key){return this.attributes.find(a=>a.name===key)?.value??null;}
  };
  if(parent)parent.children.push(node);else root=node;
  list.push(node);
  if(list.length>2500)fail('SVG 元素超过数量限制');
  if(!selfClosing){stack.push(node);if(stack.length>48)fail('XML 嵌套层级过深');}
 }
 if(!root||stack.length)fail('SVG XML 没有正确闭合');
 return {root,list};
}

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
// This first placement lane admits self-contained static shapes, text and clipping;
// recursive use, pattern, filters, foreign content and authored CSS are not admitted here.
const placementTags=new Set('svg g defs path rect circle ellipse line polyline polygon title desc text tspan clipPath linearGradient radialGradient stop'.split(' '));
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
function validatePreservedSVG(source,parserCtor=globalThis.DOMParser){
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
  if(node.inMetadata){bad('不支持在完整图片层置入 SVG 元数据');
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
  if(!inSVG||!tags.has(node.localName)||!placementTags.has(node.localName)||node.localName==='svg'&&node!==svg)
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
   // ARIA image role is inert only on the actual SVG root. Other roles are not admitted.
   if(node===svg&&key==='role'&&value==='img')continue;
   if(/^on/i.test(key)||['href','xlink:href','style'].includes(key)||!globalAttrs.has(key)||value.length>100000||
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
 const pickableStroke=n=>{
  if(['defs','clipPath','linearGradient','radialGradient'].includes(n.localName)||n.getAttribute('display')==='none'||n.getAttribute('visibility')==='hidden'||n.getAttribute('opacity')!==null&&Number(n.getAttribute('opacity'))===0)return false;
  return n.localName==='path'&&/^#[a-f\d]{6}$/i.test(n.getAttribute('stroke')||'')||n.children.some(pickableStroke)
 };
 return {width,height,pickableStroke:pickableStroke(svg),elementCount:list.length,hasComplexEffects:list.some(node=>['filter','mask','clipPath','metadata','text','tspan','textPath','pattern','symbol','use'].includes(node.localName))};
}

const prefix='data:image/svg+xml;base64,',maximum=2*1024*1024,known=new Map();
const is=value=>typeof value==='string'&&value.startsWith(prefix);
function inspect(bytes){
 if(!bytes.length||bytes.length>maximum)bad('SVG 文件最多 2 MB');
 let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{bad('SVG 必须使用 UTF-8 编码')}
 return validatePreservedSVG(text)
}
function verify(value){
 if(!is(value)||value.length>prefix.length+4*Math.ceil(maximum/3))bad('SVG 文件最多 2 MB');
 const cached=known.get(value);if(cached)return cached;
 const encoded=value.slice(prefix.length);
 if(!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)||encoded.length%4!==0)bad('完整 SVG 图片数据无效');
 const binary=atob(encoded);if(btoa(binary)!==encoded)bad('完整 SVG 图片数据无效');
 const result=inspect(Uint8Array.from(binary,c=>c.charCodeAt(0)));
 known.set(value,result);if(known.size>8)known.delete(known.keys().next().value);return result
}
async function read(bytes){
 const measure=inspect(bytes);
 const src=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=no;reader.readAsDataURL(new Blob([bytes],{type:'image/svg+xml'}))});
 if(!is(src))bad('完整 SVG 图片数据无效');
 return {src,w:measure.width,h:measure.height}
}
function prepareStrokeCopy(value){
 const measure=verify(value),bytes=Uint8Array.from(atob(value.slice(prefix.length)),c=>c.charCodeAt(0));
 // Keep the BOM, if present, so every unchanged byte survives this narrow edit.
 const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes),tree=scanSafeSVGXML(text,true);
 const svg=new DOMParser().parseFromString(text,'image/svg+xml');
 if(svg.querySelector('parsererror')||svg.querySelectorAll('*').length!==tree.list.length)bad('SVG 预览的结构无法安全核对');
 return {text,tree,svg,measure}
}
function strokeAt(copy,address){
 if(!Array.isArray(address)||!address.length||address.length>48||address.some(i=>!Number.isSafeInteger(i)||i<0))return null;
 let n=copy.tree.root;for(const i of address){n=n.children[i];if(!n||['defs','clipPath','linearGradient','radialGradient'].includes(n.localName))return null}
 const a=n.attributes.find(t=>t.name==='stroke');
 if(n.localName!=='path'||!a||!/^#[a-f\d]{6}$/i.test(a.value)||copy.text.slice(a.start,a.end)!==a.value)return null;
 return {address,d:n.getAttribute('d'),start:a.start,end:a.end,color:a.value}
}
function recolorStroke(copy,address,color){
 const own=strokeAt(copy,address);if(!own||!/^#[a-f\d]{6}$/i.test(color)||own.color.toLowerCase()===color.toLowerCase())return null;
 const bytes=new TextEncoder().encode(copy.text.slice(0,own.start)+color+copy.text.slice(own.end));let binary='';
 for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));
 const out=prefix+btoa(binary);verify(out);return out
}
/** Project the compatible ASCII subset of a legacy Illustrator-style compound.
 * This is not byte-preserved SVG. The original file stays untouched; the
 * result has only numeric frame/curve geometry, solid fill, and fill rule.
 * No original CSS, wrapper, metadata, attributes or active markup are copied.
 */
function projectAsciiIsoCompound(bytes){
 if(!bytes?.length||bytes.length>maximum||bytes.some(c=>c!==9&&c!==10&&c!==13&&(c<32||c>126)))return null;
 const source=new TextDecoder('utf-8',{fatal:true}).decode(bytes),end=source.indexOf('?>');
 if(end<0||end>400||!asciiIsoDeclaration.test(source.slice(0,end+2))||/<!DOCTYPE|<!ENTITY|<\?(?!xml\s)/i.test(source))return null;
 try{
  const {root}=scanSafeSVGXML(source,false,true);
  const attrs=['xmlns','xmlns:xlink','version','id','x','y','viewBox','width','height','style','xml:space'];
  if(root.attributes.some(a=>!attrs.includes(a.name)))return null;
  const get=k=>root.getAttribute(k),identity=get('id'),ver=get('version'),space=get('xml:space');
  if(identity!==null&&!ident.test(identity)||ver!==null&&ver!=='1.1'||space!==null&&space!=='preserve')return null;
  if([get('x'),get('y')].some(v=>v!==null&&!/^[+-]?0(?:\.0+)?(?:px)?$/.test(v)))return null;
  const number=/^[+-]?(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)$/;
  const tuple=v=>{
   const ns=v?.trim().split(/[ \t\r\n,]+/);
   if(ns?.length!==4||ns.some(n=>!number.test(n)))return null;
   const r=ns.map(Number);return r.every(n=>Number.isFinite(n)&&Math.abs(n)<=100000)?r:null
  };
  const px=v=>{
   const s=v?.trim().replace(/px$/,'');
   if(!s||!number.test(s))return 0;
   const n=Number(s);return n>0&&n<=10000?n:0
  };
  const dims=tuple(get('viewBox')),w=px(get('width')),h=px(get('height'));
  if(!w||!h||!dims||dims[2]<=0||dims[3]<=0||Math.abs(w*dims[3]-h*dims[2])>1e-9*Math.max(w*dims[3],h*dims[2]))return null;
  const style=get('style');
  if(style!==null){
   const m=/^[ \t]*enable-background:[ \t]*new[ \t]+([+\-0-9. \t]+)[ \t]*;?[ \t]*$/.exec(style),box=m&&tuple(m[1]);
   if(!box||box.some((n,i)=>n!==dims[i]))return null
  }
  const exact=(n,t,a)=>n?.qualifiedName===t&&n.namespaceURI===svgNS&&!n.textContent.trim()&&n.attributes.every(x=>a.includes(x.name));
  const paths=[],groups=root.children;
  if(!groups.length||groups.length>38)return null;
  for(const n of groups){
   if(exact(n,'g',[])&&n.children.length<=1)paths.push(...n.children);
   else if(n.qualifiedName==='path')paths.push(n);
   else return null
  }
  if(paths.length!==1)return null;
  const path=paths[0];
  if(!exact(path,'path',['d','fill','fill-rule','stroke'])||path.children.length)return null;
  const spec=path.getAttribute('d'),fill=path.getAttribute('fill'),rule=path.getAttribute('fill-rule'),stroke=path.getAttribute('stroke');
  if(!spec||spec.length>100000||!/^[MmLlHhVvCcSsQqTtZz0-9.eE+,\- \t\r\n]+$/.test(spec)||
   !/^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(fill||'')||rule!==null&&!['nonzero','evenodd'].includes(rule)||stroke!==null&&stroke!=='none')return null;
  const canonical='<svg xmlns="'+svgNS+'" viewBox="'+dims.join(' ')+'" width="'+w+'" height="'+h+'"><path d="'+spec+'" fill="'+fill+'" fill-rule="'+(rule||'nonzero')+'"/></svg>';
  return new TextEncoder().encode(canonical)
 }catch{return null}
}return {is,verify,read,maximum,prepareStrokeCopy,strokeAt,recolorStroke,projectAsciiIsoCompound};
})();
