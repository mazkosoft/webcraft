import {ordinaryTaskActions,taskbarPosition,scalarRadius} from './ux-control-model.js';
import {gradientPaint} from './gradient-data.js';
import {quickFieldsFor} from './quick-properties.js';
/** Shortcuts delegate to the existing property inputs, sharing validation and undo. */
export function createContextProperties({root,before,getState,command,openLayout,openAppearance,openText,openComponent,editPublicOriginal,editInteractionPaint,openVisualGradient,openVisualEffects,openVisualType,openVisualAppearance,splitFrame,canSplit,canMerge,openGradient,reverseGradient,quickStyle,openCanvasGradient}){
 const element=document.createElement('section');element.className='context-quickbar';element.setAttribute('aria-label','所选对象快捷属性');
 const specs=[['x','X','[data-dom-prop=x]'],['y','Y','[data-dom-prop=y]'],['w','宽','[data-dom-prop=w]'],['h','高','[data-dom-prop=h]'],['opacity','不透明度','[data-css=opacity]'],['font-size','字号','[data-css=font-size]'],['font-family','字体','[data-css=font-family]'],['radius','圆角','[data-css=border-radius]'],['sides','边数','#shape-sides'],['layout-x','横距','[data-layout-input=column-gap]'],['layout-y','纵距','[data-layout-input=row-gap]'],['gradient-angle','角度','[data-grad-geometry=angle]'],['image-x','图片X','[data-mask-field=x]'],['image-y','图片Y','[data-mask-field=y]'],['image-scale','图片缩放','[data-mask-field=scale]']];
 const status=document.createElement('div');status.className='context-target';status.setAttribute('role','status');element.append(status);
 const scopeHost=document.createElement('div');scopeHost.className='context-scope';element.append(scopeHost);
 const compactScope=document.createElement('details');compactScope.className='ws-window-menu quick-compact-scope';compactScope.hidden=true;
 compactScope.innerHTML='<summary>外观范围</summary><div class="ws-window-list"></div>';scopeHost.append(compactScope);
 const narrow=matchMedia('(max-width:650px)');
 const availableWidth=()=>element.clientWidth-(element.querySelector('.v3-fixed-options')?.offsetWidth||0);
 let scopeControls;
 function placeScope(width=availableWidth()){
  if(!scopeControls)return;
  const compact=narrow.matches||width<860;
  compactScope.hidden=!compact;
  if(compact){if(scopeControls.parentElement!==compactScope.lastElementChild)compactScope.lastElementChild.append(scopeControls);}
  else{compactScope.open=false;if(scopeControls.parentElement!==scopeHost)scopeHost.prepend(scopeControls);}
 }
 const onViewportChange=()=>placeScope();
 narrow.addEventListener('change',onViewportChange);
 const owner=document.createElement('button');owner.dataset.quickOwner='';owner.textContent='对象整体';owner.title='退出独立外观，选择所属对象整体；不改变网页内容';owner.onclick=()=>{if(getState().shared)root.querySelector('[data-edit-local]')?.click();command('appearance-target',{part:null});};scopeHost.append(owner);
 const usage=document.createElement('button');usage.dataset.quickUsage='';usage.textContent='使用位置';usage.title='查看当前共享样式匹配的对象';usage.onclick=()=>{const details=root.querySelector('.style-usage');root.querySelector('[data-instance-styles]')?.dispatchEvent(new Event('reveal-properties'));if(details){details.open=true;details.scrollIntoView({block:'nearest'});}};scopeHost.append(usage);
 const componentActions=document.createElement('div');componentActions.className='quick-component-actions';
 for(const [mode,label] of [['instance','此实例'],['master','主组件']]){const control=document.createElement('button');control.type='button';control.dataset.quickComponent=mode;control.textContent=label;control.title=mode==='instance'?'只编辑当前实例的内容':'编辑会同步到其他实例的主组件';control.onclick=()=>openComponent(mode);componentActions.append(control);}element.append(componentActions);
 const [instanceAction,masterAction]=componentActions.children;
 const localVisibility=document.createElement('button');
 localVisibility.type='button';localVisibility.hidden=true;
 localVisibility.title='只调整当前页面的显示状态';
 localVisibility.onclick=()=>openComponent('visibility');
 componentActions.append(localVisibility);
 const replacePicture=document.createElement('button');
 replacePicture.type='button';replacePicture.textContent='替换图片';replacePicture.hidden=true;
 replacePicture.onclick=()=>root.querySelector('#raster-replace-file')?.click();
 componentActions.append(replacePicture);
 // WEBCRAFT_UX_SEED_01: ordinary object actions delegate to existing controls.
 const taskShortcuts=document.createElement('div');taskShortcuts.className='ux-task-shortcuts';taskShortcuts.hidden=true;
 const taskButton=(key,label,title,action)=>{const b=document.createElement('button');b.type='button';b.dataset.uxTaskAction=key;b.textContent=label;b.title=title;b.onclick=action;taskShortcuts.append(b);return b;};
 const taskLook=taskButton('appearance','外观','调整填充、描边、圆角与效果',()=>{if(available())openPalette(taskLook);else openAppearance();});
 const taskLayout=taskButton('layout','布局','调整排列、间距和尺寸规则',()=>openLayout());
 const taskPaint=taskButton('paint','填充','打开已有填充编辑器',()=>paint.click());
 const taskText=taskButton('text','文字','打开文字与段落属性',()=>openText());
 const taskTextPaint=taskButton('text-color','文字颜色','打开文字颜色选择器',()=>textPaint.click());
 const kitActions=[
  taskButton('kit-appearance','外观','填写颜色、描边和圆角',()=>available()?openPalette(kitActions[0]):openVisualAppearance()),
  taskButton('kit-gradient','渐变','打开可视渐变窗口，可增加和移动色标',()=>openVisualGradient()),
  taskButton('kit-effects','ƒx','打开图层效果专业窗口',()=>openVisualEffects()),
  taskButton('kit-text','字符','打开字符和段落专业窗口',()=>openVisualType())
 ];
 kitActions.forEach((b,i)=>b.setAttribute('aria-label',['打开外观编辑','打开可视渐变','打开图层效果','打开字符和段落'][i]));

 const taskModes=document.createElement('div');taskModes.className='ux-task-modes';
 const modes=new Map();
 for(const [mode,title] of [['row','横向排列'],['column','纵向排列'],['grid','网格排列']]){
  const b=document.createElement('button');b.type='button';b.dataset.uxTaskMode=mode;b.title=title;b.setAttribute('aria-label',title);
  b.innerHTML='<span class="layout-mode-symbol" data-mode="'+mode+'" aria-hidden="true">'+(mode==='grid'?'<i></i><i></i><i></i><i></i>':'<i></i><i></i><i></i>')+'</span>';
  b.onclick=()=>{const current=getState();if(!ordinaryTaskActions(current).includes(mode))return;openLayout();const source=root.querySelector('[data-layout-edit=mode][data-value='+mode+']');if(source&&!source.disabled)source.click();};taskModes.append(b);modes.set(mode,b);
 }
 taskShortcuts.append(taskModes);componentActions.append(taskShortcuts);
 let pinned=false,ordinaryHidden=false;
 const taskPin=document.createElement('button');taskPin.type='button';taskPin.className='ux-task-pin';taskPin.textContent='固定';taskPin.title='固定任务栏位置';taskPin.setAttribute('aria-pressed','false');
 taskPin.onclick=()=>{pinned=!pinned;taskPin.setAttribute('aria-pressed',String(pinned));taskPin.textContent=pinned?'跟随':'固定';if(pinned){const r=componentActions.getBoundingClientRect();taskPosition={x:r.left,y:r.top};}else taskPosition=null;placeTaskbar();};
 const taskHide=document.createElement('button');taskHide.type='button';taskHide.className='ux-task-hide';taskHide.textContent='×';taskHide.setAttribute('aria-label','隐藏普通对象任务栏');taskHide.title='隐藏任务栏；可从顶部更多快捷属性恢复';taskHide.onclick=()=>{ordinaryHidden=true;refresh();};
 componentActions.append(taskPin,taskHide);
 const canvas=root.querySelector('.source-preview');
 const taskGrip=document.createElement('button');
 taskGrip.type='button';taskGrip.className='canvas-task-grip';taskGrip.textContent='⠿';
 taskGrip.setAttribute('aria-label','拖动对象任务栏');taskGrip.title='拖动对象任务栏';
 componentActions.prepend(taskGrip);
 let taskPosition=null,taskTarget=null,taskDrag=null;
 function placeTaskbar(state=getState()){
  if(taskTarget!==state.targetKey){if(!pinned)taskPosition=null;taskTarget=state.targetKey;}
  const target=!narrow.matches&&!componentActions.hidden?state.screenBounds:null,area=target?canvas?.getBoundingClientRect():null;
  const floating=target&&area&&
   target.right>area.left&&target.left<area.right&&target.bottom>area.top&&target.top<area.bottom;
  componentActions.classList.toggle('canvas-taskbar',!!floating);
  taskGrip.hidden=!floating;
  if(!floating){
   if(componentActions.parentElement!==element)element.insertBefore(componentActions,fields);
   return;
  }
  if(componentActions.parentElement!==canvas.parentElement)canvas.parentElement.append(componentActions);
  const {offsetWidth:width,offsetHeight:height}=componentActions;
  const position=taskbarPosition(area,target,width,height,taskPosition);
  if(!position){componentActions.classList.remove('canvas-taskbar');taskGrip.hidden=true;if(componentActions.parentElement!==element)element.insertBefore(componentActions,fields);return;}
  componentActions.style.left=position.x+'px';componentActions.style.top=position.y+'px';
 }
 taskGrip.onpointerdown=event=>{
  if(event.button!==0)return;
  const box=componentActions.getBoundingClientRect();
  taskDrag={x:event.clientX-box.left,y:event.clientY-box.top};
  taskGrip.setPointerCapture(event.pointerId);
 };
 taskGrip.onpointermove=event=>{
  if(!taskDrag)return;
  taskPosition={x:event.clientX-taskDrag.x,y:event.clientY-taskDrag.y};
  placeTaskbar();
 };
 taskGrip.onlostpointercapture=()=>{taskDrag=null;};
 taskGrip.onkeydown=event=>{
  const steps={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  if(event.key==='Escape'){taskPosition=null;pinned=false;taskPin.textContent='固定';taskPin.setAttribute('aria-pressed','false');}
  else{
   const step=steps[event.key];
   if(!step)return;
   const box=componentActions.getBoundingClientRect(),distance=event.shiftKey?24:8;
   taskPosition={x:box.left+step[0]*distance,y:box.top+step[1]*distance};
  }
  event.preventDefault();placeTaskbar();
 };
 taskGrip.title='拖动或按方向键移动，Esc 恢复默认位置';
 // An iframe selection reports multiple updates before paint. The quick controls
 // remain current synchronously; only measure/place their floating chrome once
 // per frame, rather than repeatedly flushing the layer list's layout.
 let taskbarFrame=0;
 const updateTaskbarPosition=()=>{
  if(taskbarFrame)return;
  taskbarFrame=requestAnimationFrame(()=>{
   taskbarFrame=0;
   if(!element.isConnected)return;
   const state=getState(),width=availableWidth();
   placeTaskbar(state);placeScope(width);pack(state,width);
  });
 };
 canvas?.addEventListener('scroll',updateTaskbarPosition,{passive:true});
 const fields=document.createElement('div');fields.className='context-quick-fields';fields.setAttribute('aria-label','快捷参数');element.append(fields);
 for(const [id,label]of specs){const el=document.createElement('label');el.dataset.quickField=id;const caption=document.createElement('span');caption.textContent=label;el.append(caption);const input=document.createElement('input');input.dataset.quick=id;input.type=['font-family','layout-x','layout-y'].includes(id)?'text':'number';if(['layout-x','layout-y'].includes(id))input.inputMode='decimal';input.step='1';if(id==='opacity'){input.min='0';input.max='100';}if(id==='sides'){input.min='3';input.max='100';}input.setAttribute('aria-label','快捷 '+label);el.append(input);const host=document.createElement('div');host.className='quick-field-wrapper';host.append(el);fields.append(host);}
 const paint=document.createElement('button');paint.dataset.quickPaint='';paint.textContent='填充';paint.title='打开当前目标的填充颜色；渐变可用 G 工具或渐变窗口调整';fields.append(paint);
 const layout=document.createElement('button');layout.type='button';layout.dataset.quickLayout='';layout.textContent='布局';layout.title='在属性栏精确调整排列、宽高和生效范围';layout.onclick=openLayout;fields.append(layout);
 const look=document.createElement('button');look.type='button';look.dataset.quickLook='';look.textContent='外观';look.title='在属性栏编辑填充、描边、圆角与文字';look.onclick=()=>{if(available())openPalette(look);else openAppearance();};fields.append(look);
 const textPaint=document.createElement('button');textPaint.type='button';textPaint.dataset.quickTextPaint='';textPaint.textContent='文字颜色';textPaint.onclick=()=>root.querySelector('[data-css=color]+.color-chip')?.click();fields.append(textPaint);
 const anchorActions=document.createElement('div');anchorActions.className='quick-anchor-actions';for(const [action,label]of [['corner','尖角'],['smooth','平滑'],['insert','＋锚点'],['remove','−锚点']]){const b=document.createElement('button');b.textContent=label;b.dataset.quickAnchor=action;b.onclick=()=>root.querySelector('[data-anchor-action="'+action+'"]')?.click();anchorActions.append(b);}fields.append(anchorActions);
 const imageActions=document.createElement('div');imageActions.className='quick-mask-actions';for(const [mode,label]of [['content','编辑图片'],['contour','编辑轮廓']]){const b=document.createElement('button');b.textContent=label;b.dataset.quickMask=mode;b.onclick=()=>root.querySelector('[data-mask-edit="'+mode+'"]')?.click();imageActions.append(b);}fields.append(imageActions);
 const split=document.createElement('details');split.className='quick-frame-split ws-window-menu';split.innerHTML='<summary title="拆分现有容器或合并分区，保留内容">分割</summary><div><button type="button" data-quick-split="columns">左右两栏</button><button type="button" data-quick-split="three">三栏</button><button type="button" data-quick-split="stack">上下两区</button><button type="button" data-quick-split="merge">合并并保留内容</button></div>';
 const clearSplitPreview=()=>command('frame-split-preview');
 const previewSplit=event=>{
  const option=event.target.closest('[data-quick-split]');
  if(option&&option.dataset.quickSplit!=='merge')command('frame-split-preview',{axis:option.dataset.quickSplit});
 };
 split.addEventListener('toggle',()=>{
  if(!split.open){clearSplitPreview();return;}
  const rect=split.firstElementChild.getBoundingClientRect(),menu=split.lastElementChild;
  menu.style.left=Math.min(rect.left,innerWidth-150)+'px';menu.style.top=rect.bottom+'px';
 });
 split.addEventListener('pointerover',previewSplit);
 split.addEventListener('focusin',previewSplit);
 split.addEventListener('pointerleave',clearSplitPreview);
 split.addEventListener('focusout',event=>{if(!split.contains(event.relatedTarget))clearSplitPreview();});
 split.onclick=event=>{
  const button=event.target.closest('[data-quick-split]');
  if(button){clearSplitPreview();split.open=false;splitFrame(button.dataset.quickSplit);}
 };
 element.append(split);
 const gradientActions=document.createElement('div');gradientActions.className='quick-gradient-actions';for(const [name,label,action]of [['edit','渐变',openGradient],['reverse','反向',reverseGradient]]){const b=document.createElement('button');b.dataset.quickGradient=name;b.textContent=label;b.title=name==='edit'?'打开当前目标的可视渐变编辑窗口':'反转当前目标的渐变色标';b.onclick=action;gradientActions.append(b);}fields.append(gradientActions);
 const showTask=document.createElement('button');showTask.type='button';showTask.textContent='显示任务栏';showTask.dataset.uxTaskRestore='';showTask.hidden=true;showTask.onclick=()=>{ordinaryHidden=false;refresh();};fields.append(showTask);
 const more=document.createElement('details');more.className='ws-window-menu quick-more';
 more.innerHTML='<summary aria-label="更多属性">更多属性</summary><div class="ws-window-list quick-overflow-fields" aria-label="更多快捷属性"></div>';
 const overflow=more.lastElementChild,controls=[paint,layout,...[...fields.children].filter(field=>field!==paint&&field!==layout)],labels=new Map();
 for(const label of fields.querySelectorAll('[data-quick-field]'))labels.set(label.dataset.quickField,label);
 element.insertBefore(more,split);
 function pack(state=getState(),free=availableWidth()){
  const limit=free<480?0:free<740?1:free<1100?2:3;
  let index=0;
  const floatingOrdinary=componentActions.classList.contains('canvas-taskbar')&&!taskShortcuts.hidden;
  const secondary=control=>floatingOrdinary&&(control===look&&!taskLook.hidden||control===textPaint&&!taskTextPaint.hidden);
  const preferred=state.container&&!secondary(look)?look:state.text&&!secondary(textPaint)?textPaint:paint;
  for(const control of new Set([preferred,showTask,...controls])){
   if(control.hidden)continue;
   const host=!secondary(control)&&index++<limit?fields:overflow;
   if(control.parentElement!==host&&!control.contains(document.activeElement))host.append(control);
  }
  more.hidden=!controls.some(control=>!control.hidden&&control.parentElement===overflow);
  if(more.hidden)more.open=false;
 }
 element.addEventListener('focusout',()=>requestAnimationFrame(()=>pack()));
 const observer=new ResizeObserver(()=>{const width=availableWidth();placeScope(width);pack(undefined,width);});observer.observe(element);
 before.before(element);
 function proxy(id,state=getState()){if(state.pathMode&&state.anchor&&['x','y'].includes(id))return root.querySelector('[data-anchor-position='+id+']');return root.querySelector(specs.find(s=>s[0]===id)?.[2]||'__none');}
 const change=e=>{const input=e.target.closest('[data-quick]');if(!input)return;if(e.type==='input'&&!root.classList.contains('is-scrubbing'))return;const source=proxy(input.dataset.quick);if(!source||source.disabled)return;source.value=input.value;source.dispatchEvent(new Event('change',{bubbles:true}));};element.addEventListener('change',change);element.addEventListener('input',change);
 paint.onclick=()=>{if(suppressPaintClick){suppressPaintClick=false;return;}const s=getState();if(s.stateEditing){editInteractionPaint();return;}if(s.gradient){openGradient();return;}const input=s.vector?root.querySelector(s.paintTarget==='stroke'?'#dom-vector-stroke':'#dom-vector-fill'):s.nativeSVG?root.querySelector('[data-native-paint=fill]'):root.querySelector('[data-css=background-color]+.color-chip');if(input?.type==='color')input.nextElementSibling?.click();else input?.click();};

 const palette=document.createElement('section');
 palette.className='quick-appearance-palette';palette.setAttribute('role','dialog');palette.setAttribute('aria-modal','false');palette.setAttribute('aria-label','快捷外观编辑');palette.hidden=true;
 palette.innerHTML='<header><strong>外观快调</strong><span data-palette-scope></span><button type="button" data-palette-close aria-label="关闭快捷外观">×</button></header>'+
  '<div class="quick-appearance-section"><label class="quick-appearance-fill-color">填充颜色 <input type="color" data-palette-color aria-label="填充颜色"></label><div class="quick-appearance-alpha-row"><span data-palette-fill-status role="status"></span><label>不透明度 <input type="number" min="0" max="100" step="1" data-palette-alpha aria-label="填充不透明度"> %</label></div>'+
  '<div class="quick-appearance-swatches" role="group" aria-label="快捷填充色"></div>'+
  '<div class="quick-appearance-fill-actions"><button type="button" data-palette-gradient>编辑渐变</button><button type="button" data-palette-replace>替换为纯色</button></div></div>'+
  '<div class="quick-appearance-section quick-appearance-metrics"><label>描边 <input type="color" data-palette-border aria-label="描边颜色"></label>'+
  '<label class="quick-appearance-border-style">线型 <select data-palette-style aria-label="描边线型"><option value="none">无</option><option value="solid">实线</option><option value="dashed">虚线</option><option value="dotted">点线</option><option value="double">双线</option><option value="groove">groove</option><option value="ridge">ridge</option><option value="inset">inset</option><option value="outset">outset</option><option value="hidden">hidden</option></select></label>'+
  '<label>粗细 <input type="number" data-palette-width min="0" max="64" step="1" aria-label="描边粗细"> px</label>'+
  '<label>圆角 <input type="number" data-palette-radius min="0" max="500" step="1" aria-label="圆角半径"><span class="ux-radius-unit">px</span></label></div>'+
  '<footer><small>修改可撤销，底色保留背景图层</small><button type="button" data-palette-details>详细外观</button></footer>';
 root.append(palette);
 for(const [color,label]of[['transparent','透明底色'],['#ffffff','白'],['#e6e6e6','浅灰'],['#999999','中灰'],['#303030','深灰'],['#090909','黑'],['#8da7a0','青灰'],['#b8db4a','草绿']]){
  const swatch=document.createElement('button');swatch.type='button';swatch.dataset.paletteSwatch=color;swatch.title=label;swatch.setAttribute('aria-label',label);
  swatch.style.background=color==='transparent'?'linear-gradient(135deg,white 47%,#b44 48%,#b44 52%,white 53%)':color;
  palette.querySelector('.quick-appearance-swatches').append(swatch);
 }
 let suppressPaintClick=false,longPress=null,paletteTrigger=paint,paletteKey=null;
 const available=(s=getState())=>{return s.count===1&&s.container&&!s.locked&&!s.shared&&!s.part&&!s.imageEditing&&!s.stateEditing;};
 const readCSS=(property,fallback)=>root.querySelector('[data-css="'+property+'"]')?.value||fallback;
 const readNumber=property=>parseFloat(readCSS(property,0))||0;
 const fillValue=()=>{const raw=getState().fillCSS||readCSS('background-color','transparent');if(raw==='transparent')return {hex:'#000000',alpha:0};const rgb=raw.match(/^rgba?\(\s*([\d.]+)[, ]+\s*([\d.]+)[, ]+\s*([\d.]+)(?:\s*[,/]\s*([\d.]+)(%)?)?\s*\)$/i);if(rgb){const hex='#'+rgb.slice(1,4).map(x=>Math.max(0,Math.min(255,Math.round(Number(x)))).toString(16).padStart(2,'0')).join('');return {hex,alpha:rgb[4]===undefined?100:Math.round(Number(rgb[4])*(rgb[5]?1:100))};}if(/^#[\da-f]{8}$/i.test(raw))return {hex:raw.slice(0,7),alpha:Math.round(parseInt(raw.slice(7),16)*100/255)};return {hex:/^#[\da-f]{6}$/i.test(raw)?raw:readCSS('background-color','#000000'),alpha:100};};
 const rgba=(hex,alpha)=>alpha>=100?hex:alpha<=0?'transparent':'rgba('+[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(', ')+', '+(alpha/100)+')';
 const refreshPalette=()=>{
  const {hex:fill,alpha}=fillValue(),stroke=readCSS('border-color','#202020');
  // Never replace a value that the designer is actively typing. Selection
  // re-renders and history commits can occur before the field loses focus.
  const sync=(selector,value)=>{const input=palette.querySelector(selector);if(input!==document.activeElement)input.value=value;};
  sync('[data-palette-color]',/^#[0-9a-f]{6}$/i.test(fill)?fill:'#ffffff');sync('[data-palette-alpha]',String(alpha));const status=palette.querySelector('[data-palette-fill-status]');status.textContent=alpha===0?'\u900f\u660e\u586b\u5145':alpha<100?alpha+'% \u4e0d\u900f\u660e':'\u4e0d\u900f\u660e';status.style.setProperty('--fill-preview',rgba(fill,alpha));palette.dataset.fillAlpha=String(alpha);for(const swatch of palette.querySelectorAll('[data-palette-swatch]'))swatch.setAttribute('aria-pressed',String(alpha===0?swatch.dataset.paletteSwatch==='transparent':alpha===100&&swatch.dataset.paletteSwatch.toLowerCase()===fill.toLowerCase()));
  sync('[data-palette-border]',/^#[0-9a-f]{6}$/i.test(stroke)?stroke:'#202020');
  sync('[data-palette-width]',String(Math.max(0,readNumber('border-width'))));
  sync('[data-palette-style]',readCSS('border-style','none'));
  const radius=scalarRadius(root.querySelector('[data-css=border-radius]')?.dataset.rawCssValue||'');sync('[data-palette-radius]',radius.value===null?'':String(Math.max(0,radius.value)));const radiusField=palette.querySelector('[data-palette-radius]');radiusField.placeholder=radius.complex?'复合值':'';radiusField.dataset.radiusUnit=radius.unit||'px';radiusField.title='统一四角（'+radiusField.dataset.radiusUnit+'）；明确替换当前值';const unit=radiusField.closest('label').querySelector('.ux-radius-unit');if(unit)unit.textContent=radiusField.dataset.radiusUnit;
  const state=getState();palette.querySelector('[data-palette-replace]').disabled=!state.hasBackgroundImage;palette.querySelector('[data-palette-scope]').textContent=state.local?'仅当前宽度':'所有屏幕';
 };
 function closePalette(restore=false){palette.hidden=true;paletteKey=null;if(palette.dataset.docked==='true'){delete palette.dataset.docked;root.append(palette);}for(const trigger of [paint,look,taskLook])trigger.setAttribute('aria-expanded','false');if(restore)(paletteTrigger?.getClientRects().length?paletteTrigger:look).focus({preventScroll:true});}
 function placePalette(){
  const r=paletteTrigger.getBoundingClientRect(),box=palette.getBoundingClientRect(),target=getState().screenBounds;
  const w=box.width,h=box.height,pad=8,limitX=Math.max(pad,innerWidth-w-pad),limitY=Math.max(46,innerHeight-h-pad);
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  const candidates=[[r.left,r.bottom+pad],[innerWidth-w-pad,46],[pad,46],[r.left,r.top-h-pad],[innerWidth-w-pad,innerHeight-h-pad]];
  if(target)candidates.unshift([target.right+pad,target.top],[target.left-w-pad,target.top],[target.left,target.bottom+pad],[target.left,target.top-h-pad]);
  const scored=candidates.map(([x,y],i)=>{x=clamp(x,pad,limitX);y=clamp(y,46,limitY);const overlap=target?Math.max(0,Math.min(x+w,target.right)-Math.max(x,target.left))*Math.max(0,Math.min(y+h,target.bottom)-Math.max(y,target.top)):0;return{x,y,overlap,i};}).sort((a,b)=>a.overlap-b.overlap||a.i-b.i);
  const best=scored[0];if(target&&best.overlap>0){const inspector=root.querySelector('.source-inspector');if(inspector){openAppearance();palette.dataset.docked='true';inspector.prepend(palette);inspector.scrollTop=0;palette.style.left='';palette.style.top='';return;}}
  palette.style.left=best.x+'px';palette.style.top=best.y+'px';
 }
 function openPalette(trigger=paint){
  if(!available())return;paletteTrigger=trigger;paletteKey=getState().targetKey;refreshPalette();palette.hidden=false;trigger.setAttribute('aria-expanded','true');
  if(more.open)more.open=false;placePalette();palette.querySelector('[data-palette-close]').focus({preventScroll:true});
 }
 const applyQuick=changes=>{if(available()&&typeof quickStyle==='function')quickStyle(changes);};
 paint.title+='。右键或长按：填充、描边与圆角快调';
 paint.setAttribute('aria-haspopup','dialog');paint.setAttribute('aria-expanded','false');look.setAttribute('aria-haspopup','dialog');look.setAttribute('aria-expanded','false');
 paint.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();openPalette();});
 paint.addEventListener('keydown',e=>{if(e.altKey&&e.key==='ArrowDown'){e.preventDefault();openPalette();}});
 paint.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'&&e.pointerType!=='pen')return;clearTimeout(longPress);longPress=setTimeout(()=>{longPress=null;suppressPaintClick=true;openPalette();},420);});
 for(const event of ['pointerup','pointercancel','pointerleave'])paint.addEventListener(event,()=>{clearTimeout(longPress);longPress=null;});
 palette.addEventListener('click',e=>{
  const swatch=e.target.closest('[data-palette-swatch]');
  if(swatch){applyQuick({'background-color':swatch.dataset.paletteSwatch});refreshPalette();return;}
  if(e.target.closest('[data-palette-close]')){closePalette(true);return;}
  if(e.target.closest('[data-palette-replace]')){applyQuick({'background-image':'none','background-color':palette.querySelector('[data-palette-color]').value});refreshPalette();return;}
  if(e.target.closest('[data-palette-gradient]')){closePalette();(openCanvasGradient||openGradient)();return;}
  if(e.target.closest('[data-palette-details]')){closePalette();openAppearance();}
 });
 palette.addEventListener('change',e=>{
  const el=e.target;
  if(el.matches('[data-palette-color]')){const a=fillValue().alpha;applyQuick({'background-color':rgba(el.value,a===0?100:a)});}
  else if(el.matches('[data-palette-alpha]')){const a=Math.max(0,Math.min(100,Number(el.value)||0));applyQuick({'background-color':rgba(palette.querySelector('[data-palette-color]').value,a)});}
  else if(el.matches('[data-palette-border]'))applyQuick({'border-color':el.value});
  else if(el.matches('[data-palette-style]'))applyQuick({'border-style':el.value});
  else if(el.matches('[data-palette-width]')){const n=Math.max(0,Math.min(64,Number(el.value)||0));applyQuick({'border-width':n+'px'});}
  else if(el.matches('[data-palette-radius]')&&el.value.trim()!==''&&Number.isFinite(Number(el.value)))applyQuick({'border-radius':Math.max(0,Math.min(500,Number(el.value)))+(el.dataset.radiusUnit||'px')});
  refreshPalette();
 });
 const dismissPalette=e=>{if(!palette.hidden&&!palette.contains(e.target)&&!paint.contains(e.target)&&!look.contains(e.target)&&!taskLook.contains(e.target)&&!kitActions[0].contains(e.target))closePalette();};
 const escapePalette=e=>{if(!palette.hidden&&e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault();closePalette(true);}};
 document.addEventListener('pointerdown',dismissPalette,true);window.addEventListener('keydown',escapePalette,true);palette.addEventListener('keydown',escapePalette,true);
 function refresh(){const s=getState();if(!palette.hidden){if(!available(s)||paletteKey!==s.targetKey)closePalette();else refreshPalette();}const part=s.stateEditing?' / '+s.stateEditing+'外观':s.imageEditing?' / 图片内容':s.pathMode&&s.anchor?' / 锚点 '+(s.anchor.index+1):s.part?(' / '+(s.part==='before'?'前置外观':'后置外观')):'',name=s.count>1?`${s.count} 个对象`:s.name||'未选择对象',scope=s.shared?`共享样式 · 当前页 ${s.matches??'…'} 处`:s.count>1?'仅所选对象':'仅此对象',range=s.conditions?.length?s.conditions.join(' / '):s.local?{mobile:'≤480 px',tablet:'481–991 px',desktop:'≥992 px'}[s.breakpoint]:'全尺寸';
  const signature=name+part+'|'+scope+'|'+range+'|'+s.count;if(status.dataset.signature!==signature){status.dataset.signature=signature;status.replaceChildren();const strong=document.createElement('strong'),small=document.createElement('small');strong.textContent=name+part;small.textContent=s.count||s.shared?scope+' · '+range:'选择对象，或用画框工具添加区域';status.append(strong,small);status.title=small.textContent;}
  for(const [id]of specs){const label=labels.get(id),input=label.querySelector('input'),source=proxy(id,s);label.hidden=!quickFieldsFor(s).includes(id);label.closest('.quick-field-wrapper').hidden=label.hidden;input.disabled=!s.count||!!s.locked||!source||source.disabled;for(const attr of ['min','max','step']){if(source?.hasAttribute(attr))input.setAttribute(attr,source.getAttribute(attr));else input.removeAttribute(attr);}input.placeholder=source?.placeholder||'';input.title=source?.title||'';if(input!==document.activeElement&&!root.classList.contains('is-scrubbing'))input.value=source?.value||'';}
const special=(s.component||s.raster)&&s.count===1&&!s.shared&&!s.part&&!s.stateEditing;split.hidden=!!s.stateEditing||!canSplit();if(split.hidden)split.open=false;
 instanceAction.hidden=masterAction.hidden=!s.component;
 replacePicture.hidden=!s.raster;
 replacePicture.disabled=!!s.locked;
 instanceAction.textContent=s.publicComponent?'本页调整':'此实例';
 masterAction.textContent=s.publicComponent?'编辑原版':'主组件';
 masterAction.onclick=()=>s.publicComponent?editPublicOriginal(s.publicComponent):openComponent('master');
 localVisibility.hidden=!s.publicComponent;
 localVisibility.disabled=!!s.locked;
 localVisibility.textContent=s.componentHidden?'本页显示':'本页隐藏';
  const merge=!!canMerge?.();
  for(const button of split.querySelectorAll("button"))button.hidden=(button.dataset.quickSplit==="merge")!==merge;
  split.firstElementChild.textContent=merge?"合并":"分割";
  const textColor=root.querySelector('[data-css=color]');
  textPaint.hidden=!s.text||s.count!==1||s.imageEditing||!!s.stateEditing||!!s.part||!!s.nativeSVG;
  textPaint.disabled=!!s.locked||!textColor||textColor.disabled;
  textPaint.style.setProperty('--quick-paint',textColor?.value||'transparent');
  anchorActions.hidden=!s.pathMode;for(const b of anchorActions.children){const source=root.querySelector('[data-anchor-action="'+b.dataset.quickAnchor+'"]');b.disabled=!s.anchor||!source||source.disabled;b.title=source?.title||'';}imageActions.hidden=!s.imageFill;for(const b of imageActions.children)b.setAttribute('aria-pressed',String((b.dataset.quickMask==='content')===!!s.imageEditing));look.hidden=!s.container||!!s.stateEditing||s.imageEditing||s.count!==1;gradientActions.hidden=!s.gradient||s.imageEditing||s.imageFill||!s.gradientMode;owner.hidden=!s.part;usage.hidden=!s.shared;scopeHost.hidden=!!s.stateEditing||!s.count&&!s.shared;scopeHost.querySelector('[data-edit-local]')?.setAttribute('title','仅修改画布上选中的对象');const scopeButton=scopeHost.querySelector('[data-instance-styles]');if(scopeButton){scopeButton.disabled=s.count!==1;scopeButton.title=s.count===1?'选择要一起修改的外观，使用此外观的对象会同步更新':'选择一个对象后编辑它的共享样式';}paint.title=s.stateEditing?'修改当前访客状态的背景颜色':'打开填充颜色；右键或长按打开外观快调';look.title=available(s)?'打开填充、描边和圆角快调，可切换详细外观':'在属性栏编辑外观';paint.textContent=s.stateEditing?'状态填充':s.paintTarget==='stroke'?'描边':'填充';layout.hidden=!!s.stateEditing||s.imageEditing||!!s.part||!!s.vector||!!s.nativeSVG||s.count!==1;paint.hidden=s.imageEditing||s.count!==1;paint.disabled=!!s.locked;const chip=root.querySelector(s.vector?'#dom-vector-fill':'[data-css=background-color]');paint.style.setProperty('--quick-paint',s.stateEditing?s.stateColor||'transparent':s.gradient?gradientPaint(s.gradient,30,20):chip?.value||'transparent');
  const kit=!!s.styleBoard&&!!s.htmlVisual&&s.count===1&&!special&&!s.locked&&!s.part&&!s.shared&&!s.stateEditing&&!s.imageEditing&&!ordinaryHidden;
  for(const action of kitActions)action.hidden=!kit;
  const actions=ordinaryTaskActions(s),ordinary=!kit&&actions.length>0&&!special&&!narrow.matches&&!ordinaryHidden;
  taskLook.hidden=!ordinary||!actions.includes('appearance');
  taskLayout.hidden=!ordinary||!actions.includes('layout')||layout.hidden||layout.disabled;
  taskPaint.hidden=!ordinary||!actions.includes('paint')||paint.hidden||paint.disabled;
  taskText.hidden=!ordinary||!actions.includes('text');
  taskTextPaint.hidden=!ordinary||!actions.includes('text-color')||textPaint.hidden||textPaint.disabled;
  taskModes.hidden=!ordinary||!actions.includes('layout');
  for(const [mode,b]of modes){const source=root.querySelector('[data-layout-edit=mode][data-value='+mode+']');b.disabled=!source||source.disabled;b.setAttribute('aria-pressed',String(source?.getAttribute('aria-pressed')==='true'));}
  const hasOrdinary=ordinary&&[taskLook,taskLayout,taskPaint,taskText,taskTextPaint].some(b=>!b.hidden);
  taskShortcuts.hidden=!(hasOrdinary||kit);componentActions.dataset.uxOrdinary=String(hasOrdinary||kit);
  taskPin.hidden=taskHide.hidden=!(hasOrdinary||kit);showTask.hidden=!ordinaryHidden||!actions.length||narrow.matches;
  componentActions.hidden=!(special||hasOrdinary||kit);
  taskLook.setAttribute('aria-haspopup',available(s)?'dialog':'false');
  updateTaskbarPosition();
 }
 return {element,refresh,mountScope(controls){scopeControls=controls;controls.classList.add('context-scope-controls');placeScope();},destroy(){cancelAnimationFrame(taskbarFrame);canvas?.removeEventListener('scroll',updateTaskbarPosition);narrow.removeEventListener('change',onViewportChange);document.removeEventListener('pointerdown',dismissPalette,true);window.removeEventListener('keydown',escapePalette,true);clearTimeout(longPress);observer.disconnect();palette.remove();componentActions.remove();element.remove();}};
}
