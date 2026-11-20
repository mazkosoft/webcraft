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
export function scanSafeSVGXML(source){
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
   if(end<0||end-start>400||!/^(?:<\?xml\s+version\s*=\s*["']1\.[01]["'])(?:\s+encoding\s*=\s*["']UTF-8["'])?(?:\s+standalone\s*=\s*["'](?:yes|no)["'])?\s*\?>$/i.test(source.slice(start,end+2)))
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
  let inner=source.slice(start+1,end).trim();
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
  const keys=new Set();
  while(remainder.trim()){
   remainder=remainder.trimStart();
   const a=xmlAttr.exec(remainder);
   if(!a||a[1].split(':').length>2||keys.has(a[1])||attrs.length>=80)
    fail('SVG XML 属性重复或格式无效');
   keys.add(a[1]);attrs.push({name:a[1],value:decodeEntity(a[2]??a[3]).replace(/[\t\n\r]/g,' ')});
   remainder=remainder.slice(a[0].length);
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
