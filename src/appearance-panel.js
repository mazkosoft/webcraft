import {validateStyleValue,validateCSSMap} from './structural-model.js';
import {parseColor,cssColor} from './color-model.js';
import {cleanStyle} from './model.js';
import {parseShadowFilter,editShadowStack} from './shadow-stack.js';
export const cssGroups=[
 ['外观与文字',[['opacity','透明度','number'],['background-color','背景','text'],['color','文字颜色','text'],['font-family','字体','text'],['font-size','字号','text'],['font-weight','字重','text'],['line-height','行高','text'],['letter-spacing','字距','text'],['text-align','对齐','left|center|right|justify'],['text-decoration','文字装饰','none|underline|line-through']]],
 ['布局与间距',[['display','布局','block|flex|grid|inline-block|inline-flex|none'],['position','定位','static|relative|absolute|fixed|sticky'],['padding','内边距','text'],['margin','外边距','text'],['gap','间距','text'],['flex-direction','排列方向','row|column|row-reverse|column-reverse'],['justify-content','主轴对齐','normal|flex-start|center|flex-end|space-between|space-around|space-evenly'],['align-items','交叉轴对齐','normal|stretch|flex-start|center|flex-end|baseline'],['grid-template-columns','网格列','text'],['overflow','溢出','visible|hidden|auto|scroll'],['width','CSS 宽度','text'],['height','CSS 高度','text'],['min-width','最小宽度','text'],['max-width','最大宽度','text']]],
 ['边框与效果',[['border-width','边框宽度','text'],['border-style','边框样式','none|solid|dashed|dotted|double'],['border-color','边框颜色','text'],['border-radius','圆角','text'],['box-shadow','阴影','text'],['filter','滤镜','text'],['mix-blend-mode','混合模式','normal|multiply|screen|overlay|darken|lighten|difference|exclusion'],['transform-origin','变换中心','text']]]
];
export const cssProperties=new Set(cssGroups.flatMap(([,fields])=>fields.map(([key])=>key)).concat(['background-image']));
export function validateCSS(value){return validateCSSMap(value);}

export function createAppearancePanel(root,{get,set,notice,background=()=>{}}){const document=root.ownerDocument;
 let computed={},available=false,vector=false,svgCSS=false,multiple=false;
 const groups=[
  {id:'svgpaint',title:'SVG 填充与描边',open:true,fields:[['fill','填充','color'],['stroke','描边','color'],['stroke-width','线宽','number','px']]},
  {id:'type',title:'文字',fields:[['opacity','不透明度','number','%'],['color','文字颜色','color'],['font-family','字体','text'],['font-size','字号','number','px'],['font-weight','字重','400:常规|700:加粗'],['line-height','行距','number','px'],['letter-spacing','字距','number','px'],['text-align','文字对齐','left:左对齐|center:居中|right:右对齐'],['text-decoration','文字装饰','none:无|underline:下划线|line-through:删除线']]},
  {id:'spacing',title:'间距与排列',fields:[['padding','内容留白','number','px'],['margin','外侧间距','number','px'],['gap','对象间距','number','px'],['flex-direction','自动排列','row:横向|column:纵向|row-reverse:反向横排|column-reverse:反向纵排'],['justify-content','排列位置','flex-start:起点|center:居中|flex-end:终点|space-between:两端分布'],['align-items','横向位置','flex-start:起点|center:居中|flex-end:终点|stretch:拉伸']]},
  {id:'effects',title:'填充与效果',fields:[['background-color','背景颜色','color'],['border-width','边框粗细','number','px'],['border-style','边框线型','none:无|solid:实线|dashed:虚线|dotted:点线'],['border-color','边框颜色','color'],['border-radius','边框圆角','number','px'],['box-shadow','投影','none:无|0 8px 24px rgba(0,0,0,0.2):柔和|0 12px 24px rgba(0,0,0,0.45):强烈'],['mix-blend-mode','混合模式','normal:正常|multiply:正片叠底|screen:滤色|overlay:叠加|darken:变暗|lighten:变亮|difference:差值|exclusion:排除']]},
  {id:'sides',title:'四侧间距与四角圆角',open:false,fields:[['padding-top','上留白','number','px'],['padding-right','右留白','number','px'],['padding-bottom','下留白','number','px'],['padding-left','左留白','number','px'],['margin-top','上间距','number','px'],['margin-right','右间距','number','px'],['margin-bottom','下间距','number','px'],['margin-left','左间距','number','px'],['border-top-left-radius','左上圆角','number','px'],['border-top-right-radius','右上圆角','number','px'],['border-bottom-right-radius','右下圆角','number','px'],['border-bottom-left-radius','左下圆角','number','px']]},
  {id:'advanced',title:'高级网页布局',open:false,fields:[['display','容器布局','block:常规排版|flex:自动排列|grid:网格排列|none:隐藏'],['position','定位方式','static:跟随排版|relative:相对原位|absolute:脱离排版|fixed:固定屏幕|sticky:吸附滚动'],['left','横向位置','text'],['top','纵向位置','text'],['right','距右侧','text'],['bottom','距底部','text'],['transform','旋转与缩放（CSS）','text'],['grid-template-columns','网格列宽','text'],['overflow','超出边界','visible:显示|hidden:裁切|auto:自动滚动'],['width','网页宽度','text'],['height','网页高度','text'],['min-width','最小宽度','text'],['max-width','最大宽度','text'],['min-height','最小高度','text'],['max-height','最大高度','text'],['aspect-ratio','宽高比例','text'],['filter','自定滤镜','text'],['transform-origin','旋转缩放中心','text']]}
 ];
 const modules=[];let shadowRoot=null;root.className='appearance-pane';const status=document.createElement('p');status.className='appearance-status';root.append(status);
 function change(e){const key=e.target.dataset.css;if(!key||!available)return;let value=e.target.value.trim(),next={...get()};const spec=groups.flatMap(g=>g.fields).find(f=>f[0]===key);try{if(e.target.type==='color')value=cssColor(value,Number(e.target.dataset.alpha??1));else if(e.target.type==='number'&&value)value=key==='opacity'?String(Number(value)/100):value+((spec[3]==='px'&&/^[-\d.]+(px|%|em|rem|vw|vh|vmin|vmax)$/.exec(next[key]||computed[key]||''))?.[1]||spec[3]||'');if(value){if(!CSS.supports(key,value))throw new Error('此数值不适用于“'+spec[1]+'”');if(vector&&key==='box-shadow'){next.filter=value==='none'?'none':'drop-shadow('+value+')';delete next['box-shadow'];}else next[key]=value;if(['flex-direction','justify-content','align-items','gap'].includes(key)&&computed.display!=='grid')next.display='flex';}else delete next[key];validateCSS(next);set(next);e.target.removeAttribute('aria-invalid');}catch(error){e.target.setAttribute('aria-invalid','true');notice(error.message);}}
 for(const group of groups){const section=document.createElement('section');section.className='appearance-fields-section';section.innerHTML='<div class="appearance-fields">'+group.fields.map(([key,label,type,unit])=>'<label>'+label+(type.includes('|')?'<select data-css="'+key+'"><option value="">保持原样</option>'+type.split('|').map(v=>{const i=v.indexOf(':');return '<option value="'+v.slice(0,i)+'">'+v.slice(i+1)+'</option>';}).join('')+'</select>':'<input data-css="'+key+'" type="'+type+'" '+(type==='number'?'step="'+(key==='letter-spacing'?'.1':'1')+'" '+(key==='opacity'?'min="0" max="100"':''):'')+'>'+ (unit?'<small class="field-unit">'+unit+'</small>':''))+'</label>').join('')+'</div><button class="appearance-reset">恢复此分类默认值</button>';section.addEventListener('change',change);section.addEventListener('input',e=>{if(section.closest('.is-scrubbing'))change(e);});section.querySelector('button').onclick=()=>{const next={...get()};for(const [key]of group.fields)delete next[key];if(group.id==='effects'){delete next['background-image'];if(vector)delete next.filter;}set(next);render();};if(group.id==='effects'){const modes=document.createElement('div');modes.className='background-modes';modes.innerHTML='<span>背景填充</span><div class="choice-buttons"><button data-background-mode="none">无</button><button data-background-mode="solid">纯色</button><button data-background-mode="gradient">渐变</button></div>';modes.onclick=e=>{const button=e.target.closest('[data-background-mode]');if(button)background(button.dataset.backgroundMode);};section.prepend(modes);shadowRoot=document.createElement('div');shadowRoot.className='shadow-stack-editor';shadowRoot.innerHTML='<div class="shadow-stack-head"><strong>多重投影 · 从上到下叠加</strong><button type="button" data-shadow-action="add">+ 添加投影</button></div><div class="shadow-stack-list"></div><small class="shadow-stack-note" role="status"></small>';const options=document.createElement('details');options.className='inspector-subgroup';
 const summary=document.createElement('summary');summary.textContent='投影与混合';
 const extras=document.createElement('div');extras.className='inspector-subgroup-fields';
 for(const key of ['box-shadow','mix-blend-mode'])extras.append(section.querySelector('[data-css="'+key+'"]').closest('label'));
 options.append(summary,extras,shadowRoot);section.append(options);
 }root.append(section);modules.push({...group,element:section,reset:section.querySelector('button.appearance-reset'),inputs:[...section.querySelectorAll('[data-css]')]});}

 function renderShadows(){
  if(!shadowRoot)return;
  shadowRoot.hidden=!vector||!available||multiple;
  if(shadowRoot.hidden)return;
  const css=get(),result=parseShadowFilter(css.filter??computed.filter??'none');
  const add=shadowRoot.querySelector('[data-shadow-action="add"]'),list=shadowRoot.querySelector('.shadow-stack-list'),info=shadowRoot.querySelector('.shadow-stack-note');
  add.disabled=!result.editable||result.layers.length>=8;
  info.textContent=result.editable?
   result.layers.length?result.layers.length+' 层 SVG 投影，按列表顺序叠加；操作可撤销':'当前无投影。添加后可逐层调整和排序':
   result.reason;
  list.innerHTML=result.editable?result.layers.map((item,index)=>
   '<div class="shadow-stack-item" data-shadow-index="'+index+'">'+
    '<div class="shadow-stack-row"><b>投影 '+(index+1)+'</b>'+
    '<button type="button" data-shadow-action="move" data-shadow-delta="-1" '+(index===0?'disabled':'')+' aria-label="上移投影 '+(index+1)+'">↑</button>'+
    '<button type="button" data-shadow-action="move" data-shadow-delta="1" '+(index===result.layers.length-1?'disabled':'')+' aria-label="下移投影 '+(index+1)+'">↓</button>'+
    '<button type="button" data-shadow-action="remove" aria-label="删除投影 '+(index+1)+'">删除</button></div>'+
    '<div class="shadow-stack-values">'+
    '<label>横向 px<input type="number" min="-1000" max="1000" step="1" data-shadow-field="x" value="'+item.x+'"></label>'+
    '<label>纵向 px<input type="number" min="-1000" max="1000" step="1" data-shadow-field="y" value="'+item.y+'"></label>'+
    '<label>模糊 px<input type="number" min="0" max="1000" step="1" data-shadow-field="blur" value="'+item.blur+'"></label>'+
    '<label class="shadow-stack-color">颜色<input type="text" maxlength="100" data-shadow-field="color" aria-label="投影 '+(index+1)+' 颜色"></label>'+
    '</div></div>').join(''):'';
  for(const [index,input] of [...list.querySelectorAll('[data-shadow-field="color"]')].entries())
   input.value=result.layers[index].color;
 }
 function applyShadowAction(action){
  try{
   if(!vector||!available||multiple)return;
   const css=editShadowStack(get(),action,{fallback:computed.filter||'none'});
   if(typeof CSS!=='undefined'&&!CSS.supports('filter',css.filter))throw Error('浏览器不支持此投影滤镜');
   validateCSSMap(css);
   set(css);
   renderShadows();
  }catch(error){notice('多重投影未修改：'+error.message);}
 }
 if(shadowRoot){
  shadowRoot.addEventListener('click',e=>{
   const button=e.target.closest('[data-shadow-action]');
   if(!button||button.disabled)return;
   const action=button.dataset.shadowAction,index=Number(button.closest('[data-shadow-index]')?.dataset.shadowIndex);
   applyShadowAction(action==='add'?{type:'add'}:action==='remove'?{type:'remove',index}:{type:'move',index,delta:Number(button.dataset.shadowDelta)});
  });
  shadowRoot.addEventListener('change',e=>{
   const input=e.target.closest('[data-shadow-field]');
   if(!input)return;
   const index=Number(input.closest('[data-shadow-index]')?.dataset.shadowIndex);
   try{
    if(!vector||!available||multiple)return;
    const css=editShadowStack(get(),{type:'edit',index,field:input.dataset.shadowField,value:input.value},{fallback:computed.filter||'none'});
    if(typeof CSS!=='undefined'&&!CSS.supports('filter',css.filter))throw Error('浏览器不支持此阴影');
    validateCSSMap(css);
    input.removeAttribute('aria-invalid');
    set(css);
    renderShadows();
   }catch(error){input.setAttribute('aria-invalid','true');notice('阴影未修改：'+error.message);}
  });
 }
 function render(){const own=get();for(const module of modules){module.element.hidden=multiple||!available||module.id==='svgpaint'&&!svgCSS||vector&&['type','spacing','advanced'].includes(module.id);if(module.id==='effects'){const modes=module.element.querySelector('.background-modes');modes.hidden=vector||svgCSS;const image=computed['background-image']??own['background-image']??'none',alpha=parseColor(own['background-color']??computed['background-color'])?.a??1,mode=image.includes('gradient(')?'gradient':image!=='none'?'image':alpha===0?'none':'solid';for(const b of modes.querySelectorAll('button')){b.disabled=!available;b.setAttribute('aria-pressed',String(b.dataset.backgroundMode===mode));}} const title=module.element.closest('.parameter-module')?.querySelector('summary>span:nth-of-type(2)');if(title){const text=vector&&module.id==='type'?'透明度':vector&&module.id==='effects'?'图层效果':module.title;if(title.textContent!==text)title.textContent=text;}for(const input of module.inputs){const key=input.dataset.css,raw=own[key]??computed[key]??'',value=vector&&key==='box-shadow'?(own.filter||computed.filter||'none').replace(/^drop-shadow\((.*)\)$/,'$1'):raw;input.closest('label').hidden=(vector&&module.id==='type'&&key!=='opacity')||((vector||svgCSS)&&module.id==='effects'&&(key==='background-color'||key.startsWith('border-')||vector&&key==='box-shadow'));input.disabled=!available||multiple&&key!=='opacity'||(vector&&['width','height'].includes(key));if(input!==document.activeElement){if(input.tagName==='SELECT'){input.value=[...input.options].some(o=>o.value===value)?value:'';}else if(input.type==='color'){const c=parseColor(/(?:var|calc)\(/.test(value)?computed[key]??value:value)||parseColor(computed[key])||{hex:'#000000',a:1};input.value=c.hex;input.dataset.alpha=c.a;}else if(input.type==='number'){const n=parseFloat(/(?:var|calc|min|max|clamp)\(/.test(value)?computed[key]??value:value);input.value=Number.isFinite(n)?(key==='opacity'?Math.round(n*100):n):'';input.placeholder=multiple?'多个值':'自动';const suffix=/^[-\d.]+(px|%|em|rem|vw|vh|vmin|vmax)$/.exec(value)?.[1],unit=input.closest('label').querySelector('.field-unit');if(unit&&suffix)unit.textContent=suffix;}else input.value=value;}input.classList.toggle('is-overridden',own[key]!==undefined);}module.reset.disabled=!available;}renderShadows();status.textContent=available?'':'选择对象后显示可调整参数';}
 render();return {modules,render,bindDetached(label){label.addEventListener('change',change);label.addEventListener('input',e=>{if(label.closest('.is-scrubbing'))change(e);});},receive(data){available=!!data;multiple=!!data?.multiple;vector=!!data?.vector;svgCSS=!!data?.svgCSS;computed={...data?.css,'background-image':data?.backgroundImage||'none'};render();}};
}
