/**
 * Layout edits intentionally preserve imported CSS expressions and unrelated declarations.
 * A computed style is not the same thing as the authored CSS. Nothing is coerced on read.
 */
export const layoutProperties='display flex-direction flex-wrap justify-content align-items align-content justify-items gap row-gap column-gap grid-template-columns grid-template-rows grid-auto-flow padding padding-top padding-right padding-bottom padding-left width height min-width max-width min-height max-height box-sizing overflow-x overflow-y flex-grow flex-basis'.split(' ');
const number=(value,min,max)=>{const n=Number(value);if(value===''||value===null||value===undefined||!Number.isFinite(n)||n<min||n>max)throw Error(`请输入 ${min}–${max} 之间的数值`);return n;};
const positions=['flex-start','center','flex-end'];
const px=value=>{if(typeof value==='number'&&Number.isFinite(value))return value;if(typeof value!=='string'||!/^\s*-?(?:\d+\.?\d*|\.\d+)px\s*$/i.test(value))return null;return Number.parseFloat(value);};

/** Split top-level CSS spaces; do not split minmax(), calc(), repeat() or grid line names. */
export function cssTokens(value){
 const tokens=[];let token='',round=0,square=0,quote='';
 for(const ch of String(value||'').trim()){
  if(quote){token+=ch;if(ch===quote)quote='';continue;}
  if(ch==='"'||ch==="'"){quote=ch;token+=ch;continue;}
  if(ch==='(')round++;else if(ch===')')round--;else if(ch==='[')square++;else if(ch===']')square--;
  if(/\s/.test(ch)&&round===0&&square===0){if(token){tokens.push(token);token='';}}else token+=ch;
 }
 if(token)tokens.push(token);return tokens;
}
/** Returns the authored shorthand + explicit longhands without attempting unit conversion. */
export function paddingRawValues(css={}){
 const tokens=cssTokens(css.padding);
 const quad=tokens.length===1?[tokens[0],tokens[0],tokens[0],tokens[0]]:tokens.length===2?[tokens[0],tokens[1],tokens[0],tokens[1]]:tokens.length===3?[tokens[0],tokens[1],tokens[2],tokens[1]]:tokens.length===4?tokens:[];
 return ['top','right','bottom','left'].map((side,index)=>css['padding-'+side]??quad[index]??'0px');
}
/** Numeric px-only convenience for canvas handles; unknown units are NEVER interpreted as px. */
export function paddingValues(css={}){return paddingRawValues(css).map(px);}

/** Link only identical authored lengths, not four unknown pixel conversions. */
export function paddingLinkDefault(css={}){
 const values=paddingRawValues(css).map(value=>String(value).trim());
 return values.every(value=>value===values[0])||
  (values.every(value=>px(value)!==null)&&values.every(value=>px(value)===px(values[0])));
}

/** Permitted CSS lengths, including authored expressions. Browser validation is additive. */
export function cssLength(value,{allowNegative=false}={}){
 if(typeof value==='number')value=String(value);
 const v=String(value??'').trim();
 if(!v||/[;{}\x00-\x1f]/.test(v))throw Error('请输入有效的 CSS 长度，例如 16px、1rem、8% 或 calc(...)');
 const numeric=/^(-?(?:\d+\.?\d*|\.\d+))(px|rem|em|%|vw|vh|vmin|vmax|ch|ex|pt|pc|cm|mm|in)?$/i.exec(v);
 if(numeric){const n=Number(numeric[1]);if(!allowNegative&&n<0)throw Error('间距与内边距不能为负数');if(!numeric[2]&&n!==0)return n+'px';return numeric[2]?v:'0px';}
 // Validate expression syntax in the browser, keeping expressions untouched for round-trip.
 if(/^(calc|min|max|clamp|var|env)\(/i.test(v)){
  if(typeof CSS!=='undefined'&&typeof CSS.supports==='function'&&!CSS.supports('padding-left',v))throw Error('浏览器不接受此 CSS 长度表达式');
  if(!/^[\w\d.%+*/\s(),-]+$/.test(v))throw Error('CSS 长度表达式包含不支持的字符');
  return v;
 }
 throw Error('长度单位不受支持；请使用 px、rem、em、%、vw、vh 或 calc()/var()');
}

function gridTrackCount(value){
 const source=String(value||'').trim();
 if(!source||['none','subgrid','masonry'].includes(source))return null;
 const tokens=cssTokens(source);let count=0;
 for(const item of tokens){
  if(/^\[.*\]$/.test(item))continue;
  if(/^repeat\(/i.test(item)){
   const m=/^repeat\(\s*(\d+)\s*,\s*(.*)\)$/i.exec(item);
   if(!m)return null;const repeated=gridTrackCount(m[2]);if(repeated===null)return null;
   count+=Number(m[1])*repeated;
  }else if(/^auto-(fit|fill)\b/.test(item))return null;
  else count++;
 }
 return count||null;
}
export function layoutDescription(css={}){
 const grid=['grid','inline-grid'].includes(css.display),flex=['flex','inline-flex'].includes(css.display);
 const direction=css['flex-direction']||'row',mode=grid?'grid':flex?(direction.startsWith('column')?'column':'row'):'flow';
 const expression=String(css['grid-template-columns']||'');
 const automatic=/^repeat\(\s*auto-(?:fit|fill)\s*,\s*minmax\(\s*min\(\s*100%\s*,\s*(\d+(?:\.\d+)?)px/.exec(expression);
 const reverse=direction.endsWith('-reverse'),flip=v=>v==='flex-start'?'flex-end':v==='flex-end'?'flex-start':v;
 let horizontal=mode==='column'?css['align-items']:mode==='grid'?css['justify-items']:css['justify-content'];
 let vertical=mode==='column'?css['justify-content']:css['align-items'];
 // Physical positions in standard horizontal LTR writing.
 if(mode==='row'&&reverse)horizontal=flip(horizontal);
 if(mode==='column'&&reverse)vertical=flip(vertical);
 if(mode==='row'&&css['flex-wrap']==='wrap-reverse')vertical=flip(vertical);
 if(mode==='column'&&css['flex-wrap']==='wrap-reverse')horizontal=flip(horizontal);
 const gapTokens=cssTokens(css.gap||'0px');
 const rowGapRaw=css['row-gap']??gapTokens[0]??'0px';
 const columnGapRaw=css['column-gap']??gapTokens[1]??gapTokens[0]??'0px';
 return {mode,originalDisplay:css.display||'block',direction,reverse:direction.endsWith('-reverse'),columns:gridTrackCount(expression),autoColumnWidth:automatic?Number(automatic[1]):null,wrap:['wrap','wrap-reverse'].includes(css['flex-wrap']),columnGap:px(columnGapRaw),rowGap:px(rowGapRaw),columnGapRaw,rowGapRaw,padding:px(css.padding||'0px'),paddingSides:paddingValues(css),paddingRawSides:paddingRawValues(css),horizontal,vertical};
}

/** A measured pixel width is not proof that the source CSS has a fixed width. */
export function layoutSizeMode(own={},axis){
 const value=String(own[axis]??'').trim();
 if(value==='100%'){
  if(axis==='width'&&own['max-width']&&own['max-width']!=='none')return 'limit';
  return 'fill';
 }
 if(value==='auto')return 'content';
 if(axis==='width'&&value==='fit-content')return 'fit';
 if(px(value)!==null)return 'fixed';
 return null;
}

/** `context.computed` and `context.rendered` are optional browser-read values, never guesses. */
export function layoutEdit(css={},action,value,context={}){
 const next={...css};
 if(action==='mode'){
  if(!['flow','row','column','grid'].includes(value))throw Error('未知排列方式');
  // The selected visual mode describes an arrangement, not permission to
  // normalize the imported element's display or reverse direction.
  if(layoutDescription(css).mode===value)return next;
  if(value==='flow'){
   // Selecting an already-flowing element must not rewrite inline-block, inline, table etc.
   if(['grid','flex'].includes(css.display))next.display='block';
   else if(['inline-grid','inline-flex'].includes(css.display))next.display='inline-block';
  }else{
   const inline=['inline','inline-block','inline-flex','inline-grid'].includes(css.display);
   next.display=(inline?'inline-':'')+(value==='grid'?'grid':'flex');
   if(value==='row'||value==='column')next['flex-direction']=value;
   if(value==='grid'&&(!next['grid-template-columns']||next['grid-template-columns']==='none'))next['grid-template-columns']='repeat(2, minmax(0, 1fr))';
  }
 }else if(action==='wrap'){
  next['flex-wrap']=value?'wrap':'nowrap';if(!['flex','inline-flex','grid','inline-grid'].includes(next.display))next.display='flex';
 }else if(action==='columns'){
  const n=number(value,1,24);if(!Number.isInteger(n))throw Error('列数必须是整数');next.display='grid';next['grid-template-columns']=`repeat(${n}, minmax(0, 1fr))`;
 }else if(action==='auto-columns'){
  next.display='grid';next['grid-template-columns']=`repeat(auto-fit, minmax(min(100%, ${number(value,20,2000)}px), 1fr))`;
 }else if(action==='gap-preset'){
  const n=number(value,0,2000);next['column-gap']=n+'px';next['row-gap']=n+'px';
 }else if(['gap','row-gap','column-gap','padding','padding-top','padding-right','padding-bottom','padding-left'].includes(action)){
  next[action]=cssLength(value);
 }else if(action==='alignment'){
  const {horizontal,vertical}=value||{};
  if(!positions.includes(horizontal)||!positions.includes(vertical))throw Error('未知对齐位置');
  const d=layoutDescription(css);
  const flip=v=>v==='flex-start'?'flex-end':v==='flex-end'?'flex-start':v;
  const crossReverse=css['flex-wrap']==='wrap-reverse';
  if(d.mode==='column'){next['align-items']=crossReverse?flip(horizontal):horizontal;next['justify-content']=d.reverse?flip(vertical):vertical;}
  else if(d.mode==='grid'){next['justify-items']=horizontal;next['align-items']=vertical;}
  else if(d.mode==='row'){next['justify-content']=d.reverse?flip(horizontal):horizontal;next['align-items']=crossReverse?flip(vertical):vertical;}
  else throw Error('常规流不支持此种对齐方式，请先切换为横排、竖排或网格');
 }else if(action==='size-constraint'){
  const property=value?.property,raw=value?.value;
  if(!['width','height','min-width','max-width','min-height','max-height'].includes(property))throw Error('请选择宽度或高度的约束');
  const input=String(raw??'').trim();
  if(!input)throw Error('请输入尺寸，例如 240px 或 60%');
  const keywords=property.startsWith('max-')?['none','min-content','max-content','fit-content']:['auto','min-content','max-content','fit-content'];
  if(keywords.includes(input)){
   if(typeof CSS!=='undefined'&&typeof CSS.supports==='function'&&!CSS.supports(property,input))throw Error('浏览器不支持此尺寸值');
   next[property]=input;
  }else next[property]=cssLength(input);
  const axis=property.endsWith('width')?'width':'height',min=next['min-'+axis],max=next['max-'+axis];
  const numeric=(v)=>/^(-?[0-9]+(?:\.[0-9]+)?)(px|%|em|rem)$/.exec(v||'');
  const lo=numeric(min),hi=numeric(max);
  if(lo&&hi&&lo[2]===hi[2]&&Number(lo[1])>Number(hi[1]))throw Error('最小尺寸不能大于最大尺寸');
 }else if(action==='width-mode'||action==='height-mode'){
  const property=action.split('-')[0],adaptive=property==='width'&&['fit','limit'].includes(value);if(!adaptive&&!['fill','content','fixed'].includes(value))throw Error('未知尺寸适应方式');
  if(value==='fill'){
   next[property]='100%';next['box-sizing']='border-box';
   if(property==='width'&&next['max-width']&&next['max-width']!=='none')next['max-width']='none';
  }else if(value==='content')next[property]='auto';
  else if(value==='fit')next.width='fit-content';
  else{
   const resolved=px(css[property])??px(context.computed?.[property])??context.rendered?.[property];
   if(!Number.isFinite(resolved)||resolved<=0)throw Error('无法安全推算当前尺寸。请先在画布上选中可见对象，再设置固定尺寸。');
   const size=Number(resolved.toFixed(2))+'px';
   if(value==='limit'){next.width='100%';next['box-sizing']='border-box';next['max-width']=size;}
   else next[property]=size;
  }
 }else if(action==='fill-space'){
  const axis=context.flexItemAxis;
  if(value!==true||!['width','height'].includes(axis))throw Error('请选择横排或竖排容器中的对象');
  next['flex-grow']='1';next['flex-basis']='0px';next['min-'+axis]='0px';
 }else if(action==='allow-shrink'){
  // Grid/Flex children default to auto minimum sizes. Opt in to shrink without
  // changing their authored width, height, tracks, or child order.
  if(value!==true)throw Error('无效的最小尺寸恢复操作');
  next['min-width']='0px';next['min-height']='0px';
 }else if(action==='overflow-both'){
  if(!['visible','auto'].includes(value))throw Error('仅支持同时恢复显示溢出或自动滚动');
  for(const axis of ['overflow-x','overflow-y']){
   if(typeof CSS!=='undefined'&&typeof CSS.supports==='function'&&!CSS.supports(axis,value))throw Error('浏览器不支持当前溢出设置');
   next[axis]=value;
  }
 }else if(['overflow-x','overflow-y'].includes(action)){
  if(!['visible','hidden','clip','auto','scroll'].includes(value))throw Error('不支持的溢出处理模式');
  if(typeof CSS!=='undefined'&&typeof CSS.supports==='function'&&!CSS.supports(action,value))throw Error('当前浏览器不支持该溢出处理模式');
  next[action]=value;
 }else if(['justify-content','align-items','justify-items'].includes(action)){
  if(!['flex-start','center','flex-end','space-between','stretch'].includes(value))throw Error('未知对齐方式');next[action]=value;
 }else throw Error('未知布局操作');
 return next;
}
