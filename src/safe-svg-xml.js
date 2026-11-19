// A deliberately small, fail-closed XML reader for the portable static SVG
// subset. Node's project server does not have DOMParser: both Node and browsers
// must validate the SAME original bytes before any SVG image asset is admitted.
const fail=message=>{throw Error('无法安全保留原始 SVG：'+message);};
const decodeEntity=s=>{
 if(!s.includes('&'))return s;
 if(s.replace(/&(?:#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt);/gi,'').includes('&'))
  fail('SVG 不允许未知或不完整的 XML 实体');
 const replaced=s.replace(/&(#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt);/gi,(_,name)=>{
  if(name[0]==='#'){
   const n=name[1]?.toLowerCase()==='x'?Number.parseInt(name.slice(2),16):Number(name.slice(1));
   if(!Number.isSafeInteger(n)||n<1||n>0x10ffff||n>=0xd800&&n<=0xdfff)
    fail('XML 实体编码无效');
   return String.fromCodePoint(n);
  }
  return {amp:'&',quot:'"',apos:"'",lt:'<',gt:'>'}[name.toLowerCase()];
 });
 return replaced;
};
const xmlAttr=/^([a-zA-Z_][\w.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/;
const xmlName=/^[a-zA-Z_][\w.-]{0,127}$/;
export function scanSafeSVGXML(source){
 if(typeof source!=='string'||!source)fail('SVG 数据为空');
 let offset=0,root=null;
 const list=[],stack=[];
 const text=value=>{
  if(!value)return;
  if(!stack.length){if(value.trim())fail('SVG 根元素之外存在其它内容');return;}
  const node=stack.at(-1);
  if(!['style','title','desc'].includes(node.localName)&&value.trim())
   fail('SVG 绘制节点包含不支持的文本');
  node.textContent+=decodeEntity(value);
  if(node.textContent.length>100000)fail('SVG 标签文本过长');
 };
 if(source.charCodeAt(0)===0xfeff)offset=1;
 while(offset<source.length){
  const start=source.indexOf('<',offset);
  if(start<0){text(source.slice(offset));break;}
  text(source.slice(offset,start));
  if(source.startsWith('<!--',start)){
   const end=source.indexOf('-->',start+4);
   if(end<0||source.slice(start+4,end).includes('--'))fail('XML 注释格式无效');
   offset=end+3;continue;
  }
  if(source.startsWith('<?xml',start)&&!root&&!stack.length){
   if(source.slice(offset,start).trim())fail('XML 声明位置无效');
   const end=source.indexOf('?>',start);
   if(end<0||end-start>400||!/^(?:<\?xml\s+version\s*=\s*["']1\.[01]["'])(?:\s+encoding\s*=\s*["']UTF-8["'])?(?:\s+standalone\s*=\s*["'](?:yes|no)["'])?\s*\?>$/i.test(source.slice(start,end+2)))
    fail('XML 声明无效');
   offset=end+2;continue;
  }
  if(source.startsWith('<!',start)||source.startsWith('<?',start))
   fail('禁止 SVG 的 DTD、实体、CDATA 或处理指令');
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
   const name=inner.slice(1).trim();
   if(!xmlName.test(name)||!stack.length||stack.at(-1).localName!==name)
    fail('SVG XML 元素未正确闭合');
   stack.pop();
   continue;
  }
  const selfClosing=/\/\s*$/.test(inner);
  if(selfClosing)inner=inner.replace(/\/\s*$/,'').trimEnd();
  const match=/^([a-zA-Z_][\w.-]{0,127})(?=\s|$)/.exec(inner);
  if(!match)fail('SVG XML 标签名称无效');
  const name=match[1];let attributesText=inner.slice(name.length),attrs=[];
  const keys=new Set();
  while(attributesText.trim()){
   attributesText=attributesText.trimStart();
   const a=xmlAttr.exec(attributesText);
   if(!a||keys.has(a[1])||attrs.length>=80)fail('SVG XML 属性重复或格式无效');
   keys.add(a[1]);attrs.push({name:a[1],value:decodeEntity(a[2]??a[3])});
   attributesText=attributesText.slice(a[0].length);
  }
  if(!stack.length){
   if(root||name!=='svg')fail('SVG 必须且只能有一个 svg 根元素');
   if(attrs.find(a=>a.name==='xmlns')?.value!=='http://www.w3.org/2000/svg')
    fail('SVG 根元素命名空间无效');
  }else if(attrs.some(a=>a.name==='xmlns'||a.name==='xmlns:xlink')){
   fail('不支持覆盖 SVG 子元素命名空间');
  }
  const node={
   localName:name,namespaceURI:'http://www.w3.org/2000/svg',
   attributes:attrs,children:[],textContent:'',
   getAttribute(key){return this.attributes.find(a=>a.name===key)?.value??null;}
  };
  if(stack.length){
   const parent=stack.at(-1);
   if(['style','title','desc'].includes(parent.localName))fail('SVG 文本标签不允许包含子元素');
   parent.children.push(node);
  }else root=node;
  list.push(node);
  if(list.length>2500)fail('SVG 元素超过数量限制');
  if(!selfClosing){stack.push(node);if(stack.length>48)fail('SVG XML 嵌套层级过深');}
 }
 if(!root||stack.length)fail('SVG XML 没有正确闭合');
 return {root,list};
}
