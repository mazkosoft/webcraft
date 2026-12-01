import {cornerNames,scalarRadius,uniformRadiusEdit,numericCSSValue,cssNumericPresentation,editSolidFillAlpha} from './ux-control-model.js';
import {validateStyleValue,validateCSSMap} from './structural-model.js';
import {parseColor,cssColor} from './color-model.js';
import {cleanStyle} from './model.js';
import {parseShadowFilter,editShadowStack} from './shadow-stack.js';
import {createCSSPaintPanel} from './css-paint-panel.js';
import {backgroundPeerProperties,splitCSSList} from './css-paint-model.js';
export const cssGroups=[
 ['外观与文字',[['opacity','透明度','number'],['background-color','背景','text'],['color','文字颜色','text'],['font-family','字体','text'],['font-size','字号','text'],['font-weight','字重','text'],['line-height','行高','text'],['letter-spacing','字距','text'],['text-align','对齐','left|center|right|justify'],['text-decoration','文字装饰','none|underline|line-through']]],
 ['布局与间距',[['display','布局','block|flex|grid|inline-block|inline-flex|none'],['position','定位','static|relative|absolute|fixed|sticky'],['padding','内边距','text'],['margin','外边距','text'],['gap','间距','text'],['flex-direction','排列方向','row|column|row-reverse|column-reverse'],['justify-content','主轴对齐','normal|flex-start|center|flex-end|space-between|space-around|space-evenly'],['align-items','交叉轴对齐','normal|stretch|flex-start|center|flex-end|baseline'],['grid-template-columns','网格列','text'],['overflow','溢出','visible|hidden|auto|scroll'],['width','CSS 宽度','text'],['height','CSS 高度','text'],['min-width','最小宽度','text'],['max-width','最大宽度','text']]],
 ['边框与效果',[['border-width','边框宽度','text'],['border-style','边框样式','none|solid|dashed|dotted|double'],['border-color','边框颜色','text'],['border-radius','圆角','text'],['box-shadow','阴影','text'],['filter','滤镜','text'],['mix-blend-mode','混合模式','normal|multiply|screen|overlay|darken|lighten|difference|exclusion'],['transform-origin','变换中心','text']]]
];
export const cssProperties=new Set(cssGroups.flatMap(([,fields])=>fields.map(([key])=>key)).concat(['background-image']));
export function validateCSS(value){return validateCSSMap(value);}

export function createAppearancePanel(root,{get,set,notice,background=()=>{},shared=()=>false,paintIdentity=()=>'',onBackgroundGradient=null}){const document=root.ownerDocument;
 let computed={},available=false,vector=false,svgCSS=false,multiple=false,empty=false;
 const groups=[
  {id:'svgpaint',title:'SVG 填充与描边',open:true,fields:[['fill','填充','color'],['stroke','描边','color'],['stroke-width','线宽','number','px']]},
  {id:'type',title:'字符与段落',open:false,fields:[['opacity','不透明度','number','%'],['color','文字颜色','color'],['font-family','字体','text'],['font-size','字号','number','px'],['font-weight','字重','400:常规|700:加粗'],['line-height','行距','number','px'],['letter-spacing','字距','number','px'],['text-align','文字对齐','left:左对齐|center:居中|right:右对齐'],['text-decoration','文字装饰','none:无|underline:下划线|line-through:删除线']]},
  {id:'spacing',title:'CSS 间距与排列',fields:[['padding','内容留白','number','px'],['margin','外侧间距','number','px'],['gap','对象间距','number','px'],['flex-direction','自动排列','row:横向|column:纵向|row-reverse:反向横排|column-reverse:反向纵排'],['justify-content','排列位置','flex-start:起点|center:居中|flex-end:终点|space-between:两端分布'],['align-items','横向位置','flex-start:起点|center:居中|flex-end:终点|stretch:拉伸']]},
  {id:'effects',title:'外观',fields:[['background-color','背景颜色','color'],['border-width','边框粗细','number','px'],['border-style','边框线型','none:无|solid:实线|dashed:虚线|dotted:点线'],['border-color','边框颜色','color'],['border-radius','统一圆角','number','px'],['border-top-left-radius','左上圆角','number','px'],['border-top-right-radius','右上圆角','number','px'],['border-bottom-right-radius','右下圆角','number','px'],['border-bottom-left-radius','左下圆角','number','px']]},
  {id:'layer-effects',title:'图层效果',open:false,fields:[['box-shadow','投影','none:无|0 8px 24px rgba(0,0,0,0.2):柔和|0 12px 24px rgba(0,0,0,0.45):强烈'],['mix-blend-mode','混合模式','normal:正常|multiply:正片叠底|screen:滤色|overlay:叠加|darken:变暗|lighten:变亮|difference:差值|exclusion:排除']]},
  {id:'sides',title:'CSS 四侧间距',open:false,fields:[['padding-top','上留白','number','px'],['padding-right','右留白','number','px'],['padding-bottom','下留白','number','px'],['padding-left','左留白','number','px'],['margin-top','上间距','number','px'],['margin-right','右间距','number','px'],['margin-bottom','下间距','number','px'],['margin-left','左间距','number','px']]},
  {id:'advanced',title:'高级网页布局',open:false,fields:[['display','容器布局','block:常规排版|flex:自动排列|grid:网格排列|none:隐藏'],['position','定位方式','static:跟随排版|relative:相对原位|absolute:脱离排版|fixed:固定屏幕|sticky:吸附滚动'],['left','横向位置','text'],['top','纵向位置','text'],['right','距右侧','text'],['bottom','距底部','text'],['transform','旋转与缩放（CSS）','text'],['grid-template-columns','网格列宽','text'],['overflow','超出边界','visible:显示|hidden:裁切|auto:自动滚动'],['width','网页宽度','text'],['height','网页高度','text'],['min-width','最小宽度','text'],['max-width','最大宽度','text'],['min-height','最小高度','text'],['max-height','最大高度','text'],['aspect-ratio','宽高比例','text'],['filter','自定滤镜','text'],['transform-origin','旋转缩放中心','text']]}
 ];
 const modules=[];let shadowRoot=null,localShadowRoot=null,localShadowPanel=null,localBackgroundRoot=null,localBackgroundPanel=null,localBackgroundDetails=null,paintControls=null,cornerControls=null,fillAlpha=null;root.className='appearance-pane';const status=document.createElement('p');status.className='appearance-status';root.append(status);
 function change(e){const key=e.target.dataset.css;if(!key||!available||e.target.disabled)return;let value=e.exactCSS??e.target.value.trim(),next={...get()};const spec=groups.flatMap(g=>g.fields).find(f=>f[0]===key);try{if(e.target.type==='color')value=cssColor(value,Number(e.target.dataset.alpha??1));else if(e.exactCSS===undefined&&e.target.type==='number'&&value)value=numericCSSValue(key,value,next[key]??computed[key],spec[3]);if(value){if(!CSS.supports(key,value))throw new Error('此数值不适用于“'+spec[1]+'”');if(vector&&key==='box-shadow'){next.filter=value==='none'?'none':'drop-shadow('+value+')';delete next['box-shadow'];}else if(key==='border-radius')next=uniformRadiusEdit(next,value);else next[key]=value;}else delete next[key];validateCSS(next);set(next);e.target.removeAttribute('aria-invalid');return true;}catch(error){e.target.setAttribute('aria-invalid','true');notice(error.message);return false;}}
 for(const group of groups){const section=document.createElement('section');section.className='appearance-fields-section';section.innerHTML='<div class="appearance-fields">'+group.fields.map(([key,label,type,unit])=>'<label>'+label+(type.includes('|')?'<select data-css="'+key+'"><option value="">保持原样</option>'+type.split('|').map(v=>{const i=v.indexOf(':');return '<option value="'+v.slice(0,i)+'">'+v.slice(i+1)+'</option>';}).join('')+'</select>':'<input data-css="'+key+'" type="'+type+'" '+(type==='number'?'step="'+(key==='letter-spacing'?'.1':'1')+'" '+(key==='opacity'?'min="0" max="100"':''):'')+'>'+ (unit?'<small class="field-unit">'+unit+'</small>':''))+'</label>').join('')+'</div><button class="appearance-reset">恢复此分类默认值</button>';section.addEventListener('change',change);section.addEventListener('input',e=>{if(section.closest('.is-scrubbing'))change(e);});section.querySelector('button').onclick=()=>{const next={...get()};for(const [key]of group.fields)delete next[key];if(group.id==='effects'){delete next['background-image'];for(const key of backgroundPeerProperties)delete next[key];}if(group.id==='layer-effects'&&vector)delete next.filter;set(next);render();};if(group.id==='effects'){const modes=document.createElement('div');modes.className='background-modes';modes.innerHTML='<span>背景填充</span><div class="choice-buttons"><button data-background-mode="none">无</button><button data-background-mode="solid">纯色</button><button data-background-mode="gradient">渐变</button></div>';modes.onclick=e=>{const button=e.target.closest('[data-background-mode]');if(button)background(button.dataset.backgroundMode);};section.prepend(modes); // Keep the actual fields inside the original delegated change listener.
 const fields=section.querySelector('.appearance-fields');
 const field=key=>fields.querySelector('[data-css="'+key+'"]').closest('label');
 const fill=field('background-color'),stroke=field('border-color');
 fill.classList.add('ux-fill-field');stroke.classList.add('ux-stroke-field');
 fill.title='背景填充颜色（保留已有背景层）';stroke.title='描边颜色';
 fill.querySelector('input').setAttribute('aria-label','背景填充颜色');
 stroke.querySelector('input').setAttribute('aria-label','描边颜色');
 paintControls=document.createElement('div');paintControls.className='ux-paint-controls';
 const swatches=document.createElement('div');swatches.className='ux-paint-swatches';swatches.append(stroke,fill);
 const settings=document.createElement('div');settings.className='ux-paint-settings';
 const paintPreview=document.createElement('button');paintPreview.type='button';paintPreview.setAttribute('aria-label','编辑底色或渐变');paintPreview.className='ux-fill-preview';paintPreview.title='编辑渐变；图片和复合背景需明确替换';paintPreview.addEventListener('click',()=>{if(paintPreview.dataset.gradient==='true')modes.querySelector('[data-background-mode=gradient]').click();else fill.querySelector('.color-chip')?.click();});
 const alphaLabel=document.createElement('label');alphaLabel.className='ux-fill-alpha';alphaLabel.textContent='底色';alphaLabel.title='底色填充不透明度';
 fillAlpha=document.createElement('input');fillAlpha.type='number';fillAlpha.min='0';fillAlpha.max='100';fillAlpha.step='1';fillAlpha.placeholder='—';fillAlpha.dataset.fillAlpha='';fillAlpha.setAttribute('aria-label','底色填充不透明度');fillAlpha.title='只修改纯色背景透明度，不修改文字、描边或整个对象；复合背景请使用详细外观';
 const applyAlpha=()=>{if(fillAlpha.disabled||!available||fillAlpha.value===''||!fillAlpha.checkValidity())return;const next=editSolidFillAlpha(get(),computed,Number(fillAlpha.value));if(!next)return;try{validateCSS(next);set(next);}catch(error){notice(error.message);render();}};fillAlpha.addEventListener('change',applyAlpha);fillAlpha.addEventListener('input',()=>{if(section.closest('.is-scrubbing'))applyAlpha();});
 alphaLabel.append(fillAlpha,'%');
 const measures=document.createElement('div');measures.className='ux-paint-measures';
 const strokeWidth=field('border-width');
 strokeWidth.firstChild.textContent='描边';
 strokeWidth.title='描边宽度';
 strokeWidth.querySelector('input').setAttribute('aria-label','描边宽度');
 measures.append(alphaLabel,strokeWidth);
 settings.append(paintPreview,modes);
 paintControls.append(swatches,settings,measures);fields.prepend(paintControls);
 cornerControls=document.createElement('div');cornerControls.className='ux-corner-controls';
 const uniform=field('border-radius');uniform.classList.add('ux-radius-uniform');
 const diagram=document.createElement('div');diagram.className='ux-corner-diagram';
 for(const [name,pos] of [['top-left','tl'],['top-right','tr'],['bottom-left','bl'],['bottom-right','br']]){
  const label=field('border-'+name+'-radius');label.dataset.cornerPosition=pos;
  const input=label.querySelector('input');input.setAttribute('aria-label',label.childNodes[0].textContent.trim());
  diagram.append(label);
 }
 const sample=document.createElement('div');sample.className='ux-corner-sample';sample.setAttribute('aria-hidden','true');diagram.append(sample);
 cornerControls.append(uniform,diagram);
 const strokeLine=field('border-style');strokeLine.classList.add('ux-stroke-line');
 strokeLine.firstChild.textContent='描边线型';
 strokeLine.querySelector('select').setAttribute('aria-label','描边线型');
 fields.append(strokeLine,cornerControls);
 localBackgroundDetails=document.createElement('details');localBackgroundDetails.className='local-background-disclosure';localBackgroundDetails.innerHTML='<summary><span>多层背景</span><span class="ux-background-count" aria-hidden="true"></span></summary>';
 localBackgroundRoot=document.createElement('div');localBackgroundRoot.className='css-paint-stack local-background-stack';localBackgroundDetails.append(localBackgroundRoot);section.append(localBackgroundDetails);
 localBackgroundPanel=createCSSPaintPanel(localBackgroundRoot,{properties:['background-image'],get,getComputed:()=>computed,getIdentity:paintIdentity,onError:notice,onGradient:onBackgroundGradient,set:next=>{
  if(!available||multiple||vector||svgCSS||shared())return;
  try{
   if(!CSS.supports('background-image',next['background-image']??computed['background-image']??'none'))throw Error('浏览器不支持当前背景');
   validateCSS(next);set(next,{replaceBackground:next['background-image']!==get()['background-image']});
  }catch(error){notice(error.message);}
 }});
 }if(group.id==='layer-effects'){shadowRoot=document.createElement('div');shadowRoot.className='shadow-stack-editor';shadowRoot.innerHTML='<div class="shadow-stack-head"><strong>多重投影 · 从上到下叠加</strong><button type="button" data-shadow-action="add">+ 添加投影</button></div><div class="shadow-stack-list"></div><small class="shadow-stack-note" role="status"></small>';section.append(shadowRoot);
 localShadowRoot=document.createElement('div');localShadowRoot.className='css-paint-stack local-shadow-stack';localShadowRoot.hidden=true;
 section.append(localShadowRoot);
 localShadowPanel=createCSSPaintPanel(localShadowRoot,{properties:['box-shadow'],get,getComputed:()=>computed,getIdentity:paintIdentity,onError:notice,set:next=>{
  if(!available||multiple||vector||svgCSS||shared())return;
  try{if(!CSS.supports('box-shadow',next['box-shadow']))throw Error('不支持的阴影');validateCSS(next);set(next);}catch(error){notice(error.message);}
 }});
}if(group.id==='type'){
 const fields=section.querySelector('.appearance-fields');
 const item=key=>fields.querySelector('[data-css='+key+']').closest('label');
 const heading=(className,text)=>{const caption=document.createElement('h4');caption.className='type-group-caption '+className;caption.textContent=text;return caption;};
 fields.append(heading('type-character-caption','字符'),...['font-family','font-weight','font-size','line-height','letter-spacing','color'].map(item),
  heading('type-paragraph-caption','段落'),item('text-align'),item('text-decoration'));
}root.append(section);modules.push({...group,element:section,reset:section.querySelector('button.appearance-reset'),inputs:[...section.querySelectorAll('[data-css]')]});}
 // Each numeric control keeps its fast scrub/input path, with an explicit inline
 // CSS-value editor for exact units, shorthand values, calc() and variables.
 const exactEditors=new Map();
 for(const module of modules)for(const input of module.inputs){
  if(input.type!=='number'||input.dataset.css==='opacity')continue;
  const label=input.closest('label'),unit=label.querySelector('.field-unit');if(!unit)continue;
  const trigger=document.createElement('button');trigger.type='button';trigger.className='field-unit css-exact-trigger';trigger.dataset.exactCss=input.dataset.css;trigger.setAttribute('aria-label','编辑 '+input.dataset.css+' 的完整 CSS 值');trigger.title='编辑完整 CSS 值或单位';unit.replaceWith(trigger);
  const editor=document.createElement('span');editor.className='css-exact-editor';editor.hidden=true;
  const field=document.createElement('input');field.type='text';field.dataset.exactValue=input.dataset.css;field.setAttribute('aria-label','完整 CSS 值 '+input.dataset.css);field.placeholder='例如 12px、1rem、calc(...)';
  const close=document.createElement('button');close.type='button';close.textContent='×';close.title='取消';close.setAttribute('aria-label','取消完整 CSS 值编辑');
  editor.append(field,close);label.append(editor);
  const finish=()=>{editor.hidden=true;trigger.setAttribute('aria-expanded','false');field.removeAttribute('aria-invalid');input.removeAttribute('aria-invalid');};
  trigger.setAttribute('aria-expanded','false');trigger.onclick=ev=>{ev.preventDefault();ev.stopPropagation();if(input.disabled)return;if(!editor.hidden){finish();return;}field.value=input.dataset.rawCssValue||'';field.dataset.targetRaw=field.value;editor.hidden=false;trigger.setAttribute('aria-expanded','true');field.focus({preventScroll:true});field.select();};
  close.onclick=ev=>{ev.preventDefault();ev.stopPropagation();finish();trigger.focus({preventScroll:true});};
  field.addEventListener('keydown',ev=>{if(!['Enter','Escape'].includes(ev.key))return;ev.preventDefault();ev.stopPropagation();if(ev.key==='Escape'){finish();trigger.focus({preventScroll:true});return;}if(change({target:input,exactCSS:field.value.trim()})){finish();trigger.focus({preventScroll:true});render();}else field.setAttribute('aria-invalid','true');});
  exactEditors.set(input,{trigger,editor,field,finish});
 }

 function renderShadows(){
  if(localShadowRoot){localShadowRoot.hidden=!available||multiple||vector||svgCSS||shared();if(!localShadowRoot.hidden)localShadowPanel.render();}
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
 function render(){const own=empty?{}:get(),values=empty?{}:computed;for(const module of modules){module.element.hidden=multiple||(!available&&!(empty&&module.id==='effects'))||module.id==='effects'&&(vector||svgCSS)||module.id==='svgpaint'&&!svgCSS||vector&&['type','spacing','advanced'].includes(module.id);if(module.id==='effects'){const modes=module.element.querySelector('.background-modes');modes.hidden=vector||svgCSS;const image=own['background-image']??values['background-image']??'none',alpha=parseColor(own['background-color']??values['background-color'])?.a??0,mode=image.includes('gradient(')?'gradient':image!=='none'?'image':alpha===0?'none':'solid';for(const b of modes.querySelectorAll('button')){b.disabled=!available;b.setAttribute('aria-pressed',String(b.dataset.backgroundMode===mode));}
 if(localBackgroundDetails){
 const source=String(image);let safe=false,layers=[];
 try{layers=splitCSSList(source);safe=layers.every(layer=>layer==='none'||/^(?:repeating-)?(?:linear|radial|conic)-gradient\s*\(/i.test(layer)&&!layer.toLowerCase().includes('url(')&&!layer.toLowerCase().includes('var('));}catch{}
 localBackgroundDetails.hidden=!available||multiple||vector||svgCSS||shared()||!safe;
 if(!localBackgroundDetails.hidden){
  const count=localBackgroundDetails.querySelector('.ux-background-count'),label=layers.filter(layer=>layer!=='none').length+' 层';
  if(count.textContent!==label)count.textContent=label;
  localBackgroundPanel.render();
 }
 }
 if(paintControls){paintControls.hidden=vector||svgCSS;const preview=paintControls.querySelector('.ux-fill-preview');
 preview.disabled=!available||mode==='image';preview.textContent=empty?'—':mode==='image'?'图片 / 复合背景':mode==='gradient'?'渐变':mode==='none'?'无填充':'填充颜色';
 preview.title=mode==='image'?'当前包含图片或复合背景':mode==='gradient'?'编辑当前渐变':'打开填充颜色面板';
 const solid=parseColor(own['background-color']??values['background-color']??'transparent');
 if(fillAlpha){fillAlpha.disabled=!available||!solid||image!=='none'||vector||svgCSS;if(fillAlpha!==document.activeElement)fillAlpha.value=fillAlpha.disabled?'':String(Math.round(solid.a*100));}
 preview.style.backgroundColor=!empty&&mode==='solid'&&solid?cssColor(solid.hex,solid.a):'';
 preview.style.backgroundImage=!empty&&mode==='gradient'&&!/url\s*\(/i.test(image)?image:'';
 preview.dataset.gradient=String(!empty&&mode==='gradient');preview.dataset.solid=String(!empty&&mode==='solid');}
 if(cornerControls){cornerControls.hidden=vector||svgCSS;const sample=cornerControls.querySelector('.ux-corner-sample');
 // Schematic only; use computed corners for visual preview, never write values from it.
 for(const name of cornerNames){
  const raw=values['border-'+name+'-radius']||'0px',n=parseFloat(raw);
  sample.style.setProperty('border-'+name+'-radius',Number.isFinite(n)?Math.max(0,Math.min(16,n))+'px':'0px');
 }}} const title=module.element.closest('.parameter-module')?.querySelector('summary>span:nth-of-type(2)');if(title){const text=vector&&module.id==='type'?'透明度':module.title;if(title.textContent!==text)title.textContent=text;}for(const input of module.inputs){const key=input.dataset.css,raw=own[key]??values[key]??'',value=vector&&key==='box-shadow'?(own.filter||computed.filter||'none').replace(/^drop-shadow\((.*)\)$/,'$1'):raw;input.dataset.rawCssValue=String(raw);input.closest('label').hidden=(vector&&module.id==='type'&&key!=='opacity')||((vector||svgCSS)&&module.id==='effects'&&(key==='background-color'||key.startsWith('border-')));if(vector&&module.id==='layer-effects'&&key==='box-shadow')input.closest('label').hidden=true;input.disabled=empty||!available||multiple&&key!=='opacity'||(vector&&['width','height'].includes(key));if(input!==document.activeElement){if(input.tagName==='SELECT'){input.value=[...input.options].some(o=>o.value===value)?value:'';}else if(input.type==='color'){const c=parseColor(/(?:var|calc)\(/.test(value)?computed[key]??value:value)||parseColor(computed[key])||{hex:'#000000',a:1};input.value=c.hex;input.dataset.alpha=c.a;}else if(input.type==='number'){const isRadius=/^border(?:-(?:top|bottom)-(?:left|right))?-radius$/.test(key),radius=isRadius?scalarRadius(value):null,complexRadius=radius?.complex;
 const scalar=cssNumericPresentation(key,value,key==='opacity'?'%':'px'),complexNumeric=!isRadius&&scalar.complex;const n=isRadius?(radius.value??NaN):scalar.value;
 input.value=Number.isFinite(n)?(key==='opacity'?Math.round(n):n):'';
 input.placeholder=multiple?'多个值':complexRadius||complexNumeric?'复合值':'自动';
 if(isRadius)input.title=complexRadius?'当前原值：'+value+'；输入数字将明确替换此属性':'直接输入或拖动调整圆角';
 const suffix=/^[-\d.]+(px|%|em|rem|vw|vh|vmin|vmax)$/.exec(value)?.[1],unit=input.closest('label').querySelector('.field-unit');
 if(unit)unit.textContent=isRadius?(radius.unit||'CSS'):complexNumeric?'CSS':scalar.unit||'CSS';}else input.value=value;}const exact=exactEditors.get(input);if(exact){exact.trigger.disabled=input.disabled;if(input.disabled||exact.editor.hidden===false&&exact.field.dataset.targetRaw!==undefined&&exact.field.dataset.targetRaw!==String(raw))exact.finish();if(exact.editor.hidden)exact.field.dataset.targetRaw=String(raw);}input.classList.toggle('is-overridden',own[key]!==undefined);}module.reset.disabled=!available;}renderShadows();status.textContent=available?'':'选择对象后显示可调整参数';}
 render();return {modules,render,setEmpty(value){value=!!value;if(empty===value)return;empty=value;if(empty){available=false;multiple=false;vector=false;svgCSS=false;computed={};}render();},bindDetached(label){label.addEventListener('change',change);label.addEventListener('input',e=>{if(label.closest('.is-scrubbing'))change(e);});},receive(data){available=!empty&&!!data;multiple=!empty&&!!data?.multiple;vector=!!data?.vector;svgCSS=!!data?.svgCSS;computed={...data?.css,'background-image':data?.backgroundImage||'none'};render();}};
}
