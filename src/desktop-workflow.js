import {mountLayerTools} from './workspace-ui-v3.js';
import {gradientPaint} from './gradient-data.js';
import {icon} from './icons.js';

/** Organizes existing controls; editing and history remain owned by their original handlers. */
export function integrateDesktopWorkflow(root,{showPanel,layerAction,renameLayer,layerState,layerCommand,openAnimation,openLayerMove,openMask}){
 const $=s=>root.querySelector(s),inspector=$('.source-inspector'),bar=$('.context-toolbar');let frame=0,destroyed=false,lastKey=null,nativeInfo=null;
 function iconButton(button,name,label){if(!button)return;button.innerHTML=icon(name,16);button.classList.add('workflow-icon');button.setAttribute('aria-label',label);button.title=label;}
 for(const [selector,name,label] of [['#source-save','save','保存 · Ctrl S'],['#source-new','folder','打开 HTML 文件夹'],['#source-export','download','导出网站 ZIP'],['#source-refresh','redo','重新加载网页'],['#source-undo','undo','撤销 · Ctrl Z'],['#source-redo','redo','重做 · Ctrl Shift Z'],['#dom-reset-size','undo','还原原始尺寸'],['#dom-add-image','image','置入图片'],['#dom-convert-svg','pen','转换 SVG 为可编辑路径'],['#canvas-orientation','swap','交换画布宽高']])iconButton($(selector),name,label);
 const imageButton=$('.dom-tools #dom-add-image');if(imageButton){const label=document.createElement('span');label.className='tool-primary-label';label.textContent='图片';imageButton.append(label);}
 const palette=$('.layer-label-palette'),search=$('#dom-layer-search'),searchTools=document.createElement('div'),paletteToggle=document.createElement('button');searchTools.className='layer-search-tools';search.before(searchTools);searchTools.append(search,paletteToggle);paletteToggle.id='layer-label-toggle';paletteToggle.type='button';iconButton(paletteToggle,'tag','图层颜色标签');paletteToggle.setAttribute('aria-expanded','false');palette.classList.add('workflow-palette');palette.hidden=true;paletteToggle.onclick=()=>{palette.hidden=!palette.hidden;paletteToggle.setAttribute('aria-expanded',String(!palette.hidden));};palette.addEventListener('click',()=>{palette.hidden=true;paletteToggle.setAttribute('aria-expanded','false');});

 const layerTools=mountLayerTools(root,{showPanel,layerAction,layerState,layerCommand,openMask});
 const layerList=$('#dom-layers'),layerContext=document.createElement('div');layerContext.className='layer-context-menu';layerContext.setAttribute('role','menu');layerContext.setAttribute('aria-label','图层操作');layerContext.hidden=true;root.append(layerContext);
 let menuTrigger=null;
 const closeLayerMenu=(focus=false)=>{
  if(layerContext.hidden)return;
  layerContext.hidden=true;
  if(focus)menuTrigger?.focus({preventScroll:true});
  menuTrigger=null;
 };
 const menuItems=()=>[...layerContext.querySelectorAll('button:not(:disabled)')];
 function openLayerMenu(event,row,x,y){
  const key=row.dataset.domLayer,trigger=row.querySelector('[data-dom-select]'),{node,count,editable,locked,mask}=layerState(key);
  if(!node)return;
  event.preventDefault();
  if(!row.classList.contains('selected'))trigger.click();
  menuTrigger=trigger;layerContext.replaceChildren();
  const actions=[
   [['重命名','F2',editable&&!locked,()=>renameLayer(key)],['复制图层','Ctrl J',editable,()=>layerAction('duplicate')],['编组','Ctrl G',editable&&count>1&&!locked,()=>layerAction('group')],['取消编组','Ctrl Shift G',editable&&node.tag==='group'&&!locked,()=>layerAction('ungroup')]],
   [['上移一层','Ctrl ]',editable&&!locked,()=>layerAction('forward')],['下移一层','Ctrl [',editable&&!locked,()=>layerAction('backward')],['置于顶层','',editable&&!locked,()=>layerAction('bring-front')],['置于底层','',editable&&!locked,()=>layerAction('send-back')],['移入其他组或区域…','',editable&&count===1&&!locked,openLayerMove]],
   [[node.hidden?'显示图层':'隐藏图层','',editable,()=>layerCommand('hidden',{key,value:!node.hidden})],[node.locked?'解除锁定':'锁定图层','',editable,()=>layerCommand('locked',{key,value:!node.locked})]],
   [[node.smart?'解除智能对象':'封装智能对象','',editable&&count===1&&!locked,()=>layerCommand('smart',{value:!node.smart})],...(mask?[['蒙版…','',editable&&!locked,()=>openMask(key)]]:[]),['交互与动画','',count===1&&editable&&!locked,openAnimation],['删除','Delete',editable&&!locked,()=>layerAction('delete')]]
  ];
  for(const [index,entries] of actions.entries()){
   if(index){const separator=document.createElement('hr');separator.setAttribute('role','separator');layerContext.append(separator);}
   for(const [name,shortcut,enabled,run] of entries){
    const button=document.createElement('button');button.type='button';button.setAttribute('role','menuitem');button.disabled=!enabled;button.textContent=name;
    if(shortcut){const hint=document.createElement('kbd');hint.textContent=shortcut;button.append(hint);}
    button.onclick=()=>{closeLayerMenu(true);run();};layerContext.append(button);
   }
  }
  layerContext.hidden=false;
  const r=root.getBoundingClientRect();
  layerContext.style.left=Math.max(6,Math.min(x-r.left,root.clientWidth-layerContext.offsetWidth-6))+'px';
  layerContext.style.top=Math.max(6,Math.min(y-r.top,root.clientHeight-layerContext.offsetHeight-6))+'px';
  const first=menuItems()[0];if(first)first.focus({preventScroll:true});else{layerContext.tabIndex=-1;layerContext.focus({preventScroll:true});}
 }
 const context=e=>{const row=e.target.closest('[data-dom-layer]');if(row&&!e.target.closest('input'))openLayerMenu(e,row,e.clientX,e.clientY);};
 const contextKey=e=>{
  if(e.key!=='ContextMenu'&&!(e.shiftKey&&e.key==='F10'))return;
  const row=e.target.closest('[data-dom-layer]');if(!row)return;
  const r=row.getBoundingClientRect();openLayerMenu(e,row,r.left+20,r.bottom);
 };
 const dismiss=e=>{if(!palette.contains(e.target)&&!paletteToggle.contains(e.target)){palette.hidden=true;paletteToggle.setAttribute('aria-expanded','false');}if(!layerContext.contains(e.target))closeLayerMenu();};
 const menuKey=e=>{
  if(layerContext.hidden)return;
  if(e.key==='Escape'||e.key==='Tab'){closeLayerMenu(true);if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();}return;}
  if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
  const items=menuItems();if(!items.length)return;
  const i=items.indexOf(document.activeElement),next=e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowUp'?-1:1)+items.length)%items.length;
  items[next].focus({preventScroll:true});e.preventDefault();e.stopImmediatePropagation();
 };
 layerList.addEventListener('contextmenu',context);layerList.addEventListener('keydown',contextKey);root.addEventListener('pointerdown',dismiss,true);window.addEventListener('keydown',menuKey,true);
 const options=document.createElement('div');options.className='active-tool-options';bar.prepend(options);
 const title=document.createElement('span');title.className='active-tool-name';options.append(title);
 const mirrors=[];const sourceControl=original=>nativeInfo&&original.id==='dom-vector-width'?inspector.querySelector('[data-svg-attribute="stroke-width"]'):original;
 function mirror(selector,label,group){const original=$(selector);if(!original)return;const wrap=document.createElement('label');wrap.className='tool-number';wrap.append(document.createTextNode(label));const input=document.createElement('input');input.type=original.type;input.id='tool-'+(original.id||original.dataset.css);input.setAttribute('aria-label',label);for(const attr of ['min','max','step'])if(original.hasAttribute(attr))input.setAttribute(attr,original.getAttribute(attr));input.oninput=()=>{const target=sourceControl(original);if(target){target.value=input.value;target.dispatchEvent(new Event('input',{bubbles:true}));}};input.onblur=()=>queueMicrotask(()=>{const target=sourceControl(original);if(!destroyed&&target&&input.value!==target.value)target.value=input.value;});input.onchange=()=>{const target=sourceControl(original);if(target){target.value=input.value;target.dispatchEvent(new Event('change',{bubbles:true}));}};wrap.append(input);group.append(wrap);mirrors.push({input,original});}
 const paint=document.createElement('div');paint.className='tool-options-group';options.append(paint);
 for(const [id,label] of [['dom-vector-fill','填充'],['dom-vector-stroke','描边']]){const b=document.createElement('button');b.className='tool-paint';b.innerHTML='<span></span>'+label;b.title='打开'+label+'颜色';b.onclick=()=>{if(nativeInfo){const part=id.endsWith('fill')?'fill':'stroke',g=part==='fill'?nativeInfo.svgGradient:nativeInfo.svgStrokeGradient;if(g){const target=$('#gradient-target');target.value=part;target.dispatchEvent(new Event('change',{bubbles:true}));showPanel('gradient');}else inspector.querySelector('[data-native-paint='+part+']')?.click();return;}const input=$('#'+id);if(input.disabled&&$('#'+(id.endsWith('fill')?'vector-fill-type':'vector-stroke-type'))?.value==='gradient'){const target=$('#gradient-target');if(target){target.value=id.endsWith('fill')?'fill':'stroke';target.dispatchEvent(new Event('change',{bubbles:true}));}showPanel('gradient');return;}input.nextElementSibling?.click();};paint.append(b);b.dataset.paintSource=id;}
 mirror('#dom-vector-width','线宽',paint);
 const gradient=document.createElement('button');gradient.className='tool-gradient-button';gradient.innerHTML=icon('gradient',16)+'<span>渐变编辑器</span>';gradient.onclick=()=>showPanel('gradient');options.append(gradient);
 const align=[...bar.children].filter(el=>el!==options);const resize=$('.resize-options');
 const viewport=$('.viewport-controls');if(viewport){viewport.classList.add('canvas-settings');$('.dom-canvas-bar').prepend(viewport);}
 let tool='cursor',count=0;
 function sync(){if(destroyed)return;layerTools.refresh();for(const b of root.querySelectorAll('#canvas-device+.choice-buttons button'))if(!b.dataset.iconReady){b.dataset.iconReady='true';iconButton(b,({desktop:'desktop',tablet:'tablet',mobile:'phone',landscape:'phone',custom:'settings'})[b.dataset.value],b.textContent);}for(const b of root.querySelectorAll('[data-precision-toggle]'))if(!b.dataset.iconReady){b.dataset.iconReady='true';iconButton(b,({grid:'grid',snap:'magnet',rulers:'ruler'})[b.dataset.precisionToggle]||'settings',b.textContent);}const drawing=['rect','rounded','ellipse','line','polygon','pen','path'].includes(tool),isText=tool==='text',isGradient=tool==='gradient',moving=['cursor','hand','zoom'].includes(tool);root.dataset.activeTool=tool;title.textContent=({cursor:'移动',hand:'抓手',zoom:'缩放',text:'文字',gradient:'渐变',path:'直接选择',pen:'钢笔',rect:'矩形',rounded:'圆角矩形',ellipse:'椭圆',line:'直线',polygon:'多边形'})[tool]||'选择';
 for(const el of align)el.classList.toggle('tool-option-hidden',!moving||['hand','zoom'].includes(tool));paint.hidden=!drawing;gradient.hidden=!isGradient;
 if(resize)resize.hidden=tool!=='cursor';
 for(const {input,original:base}of mirrors){const original=sourceControl(base);if(!original){input.value='';input.disabled=true;continue;}if(input!==document.activeElement&&!root.classList.contains('is-scrubbing'))input.value=original.value;input.disabled=original.disabled||count!==1||original.id==='dom-vector-width'&&$('#dom-vector-panel').hidden&&!nativeInfo;}
 for(const b of paint.querySelectorAll('[data-paint-source]')){const input=$('#'+b.dataset.paintSource);const part=b.dataset.paintSource.endsWith('fill')?'fill':'stroke',g=part==='fill'?nativeInfo?.svgGradient:nativeInfo?.svgStrokeGradient;if(nativeInfo){b.disabled=count!==1||nativeInfo.locked||!inspector.querySelector('[data-native-paint='+part+']');b.querySelector('span').style.background=g?gradientPaint(g,30,20):nativeInfo.svgComputed?.[part]==='none'?'repeating-linear-gradient(135deg,#444 0 5px,#999 5px 6px)':nativeInfo.svgComputed?.[part]||'transparent';continue;}b.disabled=count!==1||$('#dom-vector-panel').hidden;b.querySelector('span').style.background=input.dataset.noPaint==='true'?'repeating-linear-gradient(135deg,#444 0 5px,#999 5px 6px)':input.value;}
 }
 function receive(d){if(d.type==='source-selection'){if(d.selected?.length!==1||d.selected[0]!==lastKey)nativeInfo=null;tool=d.tool||tool;count=d.selected?.length||0;if(count!==1){lastKey=null;delete inspector.dataset.objectKind;}sync();}if(d.type==='source-select'){nativeInfo=d.namespace==='http://www.w3.org/2000/svg'&&d.tag!=='svg'&&d.svgComputed?d:null;if(lastKey!==d.selector){lastKey=d.selector;const isText=d.text!==null&&Boolean(d.text?.trim());inspector.dataset.objectKind=d.nodeType===3?'text-node':['img','image'].includes(d.tag)?'image':isText?'text':'container';for(const id of ['content','type','spacing','effects','advanced','object-actions']){const m=$('[data-module="'+id+'"]');if(m&&inspector.dataset.category==='all')m.open=d.nodeType===3?id==='content':isText?id==='type':id==='effects';}}cancelAnimationFrame(frame);frame=requestAnimationFrame(sync);}}
 sync();return {receive,destroy(){destroyed=true;layerTools.destroy();cancelAnimationFrame(frame);layerList.removeEventListener('contextmenu',context);layerList.removeEventListener('keydown',contextKey);root.removeEventListener('pointerdown',dismiss,true);window.removeEventListener('keydown',menuKey,true);layerContext.remove();}};
}
