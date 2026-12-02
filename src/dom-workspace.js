import {uniformRadiusEdit} from './ux-control-model.js';
import {readPageView} from './page-view-state.js';
import {referencePoint,sizeWithAspect} from './transform-reference.js';
import {instantiateComponent,materializeComponentInstance} from './m5-component-model.js';
import {applyDefaultSiteStyle,siteStyleRules,siteStyleDefaults,namedSiteStyle} from './site-style-defaults.js';
import {createResponsiveAudit} from './responsive-audit.js';
import {readScopedCSSOverride,removeScopedCSSOverride} from './style-provenance.js';
import {layoutImpactLabel} from './layout-intent.js';
import {designSession} from './design-session.js';
import {createImageFillPanel} from './image-fill-panel.js';
import {createPathPanel} from './path-panel.js';
import {createSiteDesign} from './site-design.js';
import {createLayoutPanel} from './layout-panel.js';
import {layoutDescription,layoutProperties} from './layout-model.js';
import {stageMobileSingleColumn} from './responsive-layout-preset.js';
import {reorderCapability} from './layout-reorder.js';
import {validGroupDestinations} from './layer-group-destinations.js';
import {planLayerDrop,layerDropDestinations,orderLayerSiblings,isFlowLayer} from './layer-drop.js';
import {canPlaceNativeDOM,nativeDOMDestinations,stageNativeDOMReparent} from './native-dom-reparent.js';
import {createContextProperties} from './context-properties.js';
import {installDesignerHelp} from './designer-help.js';
import {breakpointFor} from './document-model.js';
import {describeEditContext} from './edit-context.js';
import {targetAppearance,projectAppearance} from './appearance-model.js';
import {captureLayerStyle,applyLayerStyle} from './style-clipboard.js';
import {stageStylePresetBatch} from './style-preset-batch.js';
import {editPaintLayers} from './vector-paint-layers.js';
import {applyVectorStyleToText} from './vector-text-style.js';
import {stageSampledLayerColor} from './layer-color-sampler.js';
import {standaloneVectorAsset} from './graphic-asset-export.js';
import {download} from './export.js';
import {cssFromGesture} from './css-gesture.js';
import {createSharedStyles} from './shared-styles.js';
import {gradientPaint} from './gradient-data.js';
import {createStructureInspector} from './structure-inspector.js';
import {createAppearanceLayers} from './appearance-layers.js';
import {integrateDesktopWorkflow} from './desktop-workflow.js';
import {visualMaskImage,resolveVisualMask,maskVectorFromPatch} from './visual-mask.js';
import {createPrecisionUI} from './precision-ui.js';
import {createColorPicker,installColorInputs} from './color-picker.js';
import {cssColor,parseColor} from './color-model.js';
import {installMenus} from './menus.js';
import {installChoices,inspectorModules} from './parameter-ui.js';
import {createAppearancePanel} from './appearance-panel.js';
import {compilePatches,validateSource,validateSourcePagePatchEdit} from './source-project.js';
import {shapeVector,defaultGradient,importSVG,parsePath,pathString,reverseGradient} from './drawing.js';
import {validatePreservedSVG} from './svg-preserve.js';
import {shortcutAction} from './shortcuts.js';
import {icon} from './icons.js';
import {esc} from './render.js';
import {createWorkspace} from './workspace-layout.js';
import {createProfessionalWindows} from './professional-inspector.js';
import {createViewport} from './viewport.js';
import {installScrub} from './scrub.js';
import {effectivePatch,mergeBreakpointEdit,mergeEditedCSS} from './document-model.js';
import {createGradientEditor} from './gradient-editor.js';
import {readCSSGradient} from './css-gradient.js';
import {splitCSSList,editCSSList} from './css-paint-model.js';
import {createAnimationPanel} from './animation-panel.js';
import {createInteractionStatePanel} from './interaction-panel.js';
import {describeDesignerScope,selectionAncestors} from './designer-context.js';

import {rasterAssetURL} from './ux-control-model.js';

let layerClipboard=null;
export function bindDOMWorkspace({root,send,getProject,commit,commitFiles=()=>{},commitSiteTheme,onViewport=()=>{},shouldMeasureViewport=()=>false,openComponent=()=>{},openMaster=()=>{},commitAuthoredLook,commitPrecision=()=>{},save,toast}){
 const focusValues=new WeakMap(),cancelingInputs=new WeakSet();const focusInput=e=>{if(e.target.matches('input[type=number]'))focusValues.set(e.target,e.target.value);};const protectChange=e=>{if(cancelingInputs.has(e.target)){e.stopImmediatePropagation();e.preventDefault();return;}};const commitFocus=e=>{if(e.target.matches('input[type=number]')&&!e.target.hasAttribute('aria-invalid'))focusValues.set(e.target,e.target.value);};root.addEventListener('change',commitFocus);root.addEventListener('focusin',focusInput);root.addEventListener('change',protectChange,true);const $=s=>root.querySelector(s);let page=getProject().entry,selected=[],nodes=[],nodeByKey=new Map(),pendingReveal=false,pendingLayerFocus=false,zoom=1,bounds=null,scroll={x:0,y:0},collapsed=new Set(),ready=false,transforming=false,viewportControl=null,adjusting=null;const flushes=new Map(),captureRequests=new Map(),importedGradients=new Map(),importedStrokeGradients=new Map();let comparing=false;let lastReadyPage=null;const workspaceProjectId=getProject().id;let imageFillPanel=null,pathPanel=null,lastPathAnchor=null,imageEditing=false;let layoutPanel=null,contextProperties=null,designerHelp=null,siteDesign=null;let sharedStyles=null;let gradientPreview=null,lastSelectionInfo=null,appearanceLayers=null,localPaintEdit=null;const colorPicker=createColorPicker();
 const activePatch=()=>sharedStyles?.active?{css:sharedStyles.getCSS(),design:{}}:effectivePatch(getProject().patches[page]?.[selected[0]]||{},viewportControl?.size().width||1440);
 function currentEditTarget(){return describeEditContext({keys:selected,part:sharedStyles?.active?sharedStyles.report?.part:appearanceLayers?.target,scope:sharedStyles?.active?'shared':'local',matchedKeys:sharedStyles?.report?.keys||[],locked:selected.some(k=>nodes.find(n=>n.key===k)?.locked)||lastSelectionInfo?.selector===selected[0]&&lastSelectionInfo?.locked,readOnly:sharedStyles?.active&&sharedStyles?.rule?.readOnly,info:lastSelectionInfo?.selector===selected[0]?lastSelectionInfo:null});}
 let feedbackFrame=0,feedbackDestroyed=false;function renderEditFeedback(){if(!feedbackFrame&&!feedbackDestroyed)feedbackFrame=requestAnimationFrame(()=>{feedbackFrame=0;refreshEditFeedback();choices.refresh();});}
 function publishCurrentTarget(){const target=selected.length===1?nodes.find(n=>n.key===selected[0]):null;const editing=currentEditTarget();const ancestors=selectionAncestors(lastSelectionInfo,selected);designSession.publish({engine:'html',documentId:getProject().id,page,keys:selected,name:target?.name||lastSelectionInfo?.name, path:ancestors.map(item=>item.name).filter(Boolean),scope:sharedStyles?.active?'shared':editing.part?'appearance':selected.length>1?'multiple':selected.length?'instance':'empty',editable:editing.editable,reason:editing.reason,width:viewportControl?.size().width});}

 function refreshEditFeedback(){const context=currentEditTarget(),summary=root.querySelector('.edit-target-summary');
 const feedback=describeDesignerScope({keys:selected,shared:!!sharedStyles?.active,appearancePart:context.part,matchCount:sharedStyles?.report?.count,locked:selected.some(key=>nodes.find(node=>node.key===key)?.locked)||!!lastSelectionInfo?.locked,readOnly:!!sharedStyles?.rule?.readOnly,matched:!sharedStyles?.active||selected.length===0||context.editable});
 const scopeBadge=root.querySelector('#inspector-scope-badge'),scopeImpact=root.querySelector('#inspector-scope-impact'),scopeGroup=root.querySelector('.inspector-scope-feedback');
 if(scopeGroup){scopeGroup.hidden=feedback.mode==='empty';scopeGroup.dataset.scope=feedback.mode;scopeGroup.dataset.blocked=String(!feedback.editable);}
 if(scopeBadge&&scopeBadge.textContent!==feedback.scopeLabel)scopeBadge.textContent=feedback.scopeLabel;
 if(scopeImpact){const view=viewportControl?.size();const message=feedback.reason||(view?.local&&!sharedStyles?.active?layoutImpactLabel(view):feedback.impactLabel);if(scopeImpact.textContent!==message)scopeImpact.textContent=message;scopeImpact.title=message;}
if(summary){const key=selected.length===1?selected[0]:'';const displayLabel=key&&key===root.dataset.originalViewKey&&!context.part?root.dataset.originalViewName:context.label;if(summary.textContent!==displayLabel)summary.textContent=displayLabel;if(summary.dataset.targetKey!==key)summary.dataset.targetKey=key;summary.title=context.reason||(context.part?'正在编辑独立外观；点对象整体恢复整体移动':'移动工具：拖动已选对象内部可移动整体；单击选子层后直接拖动，无需组合键');}for(const button of root.querySelectorAll('[data-dom-tool]')){button.disabled=!context.tools[button.dataset.domTool];button.dataset.baseTitle??=button.title;button.title=button.dataset.baseTitle+(button.disabled?' · '+(context.reason||'当前范围不适用此工具，请选择对象整体或返回当前对象'):'');}if(sharedStyles?.active){for(const input of root.querySelectorAll('[data-dom-prop]')){input.disabled=!context.geometry;input.title=context.reason;}}for(const id of ['dom-svg','dom-svg-paths','dom-add-image']){const button=root.querySelector('#'+id);if(button)button.disabled=!!sharedStyles?.active||!!context.part;}for(const input of root.querySelectorAll('[data-css]')){const key=input.dataset.css,label=input.closest('label');if(!label)continue;let hint=label.querySelector('[data-local-property]');const local=sharedStyles?.active&&sharedStyles.report?.localProperties?.includes(key);if(local&&!hint){hint=document.createElement('button');hint.type='button';hint.className='property-source-hint';hint.dataset.localProperty=key;hint.textContent='!';hint.title='此参数另有局部或行内声明，可能覆盖共享样式。点击切换到当前对象检查；其他实例保留。';hint.setAttribute('aria-label','检查'+key+'的局部声明');hint.onclick=e=>{e.preventDefault();root.querySelector('[data-edit-local]').click();revealLocalCSSField(key);};label.append(hint);}if(hint)hint.hidden=!local;}root.dataset.editTarget=context.part||'object';const provenanceEntry=root.querySelector('[data-show-style-provenance]');if(provenanceEntry)provenanceEntry.hidden=selected.length!==1||lastSelectionInfo?.nodeType===3;layoutPanel?.refresh();if(siteDesign&&(layout.isOpen('site')||layout.isOpen('styles')))siteDesign.refresh();imageFillPanel?.refresh();pathPanel?.refresh({enabled:!sharedStyles?.active&&!context.part&&selected.length===1&&(!!activePatch().element?.vector&&!activePatch().element?.shape||lastSelectionInfo?.namespace==='http://www.w3.org/2000/svg'&&['path','polygon','polyline','line'].includes(lastSelectionInfo?.tag)),anchor:lastPathAnchor?.key===selected[0]?lastPathAnchor:null});contextProperties?.refresh();syncReferenceTools();}
 const tools=[['cursor','移动','V','cursor'],['hand','抓手','H','hand'],['zoom','缩放','Z','search'],['text','文字','T','text'],['rect','矩形','U','box'],['rounded','圆角矩形','Shift U','rounded'],['ellipse','椭圆','Shift U','circle'],['line','直线','Shift U','minus'],['polygon','多边形','Shift U','polygon'],['pen','钢笔','P','edit'],['path','路径选择','A','direct'],['gradient','渐变','G','gradient']];
 const command=(action,data={})=>{
 if(action==='tool'&&data.tool==='gradient'&&localPaintEdit){toast('当前正在编辑独立背景层，请使用渐变面板；返回普通渐变工具前先退出该层编辑。');return;}
 if(action==='insert-quick'){
  if(!['text','rect','rounded','ellipse'].includes(data.kind)||!currentEditTarget().tools[data.kind]){
   toast(currentEditTarget().reason||'当前编辑范围不支持直接添加对象');return;
  }
  const mode=$('#source-select-mode');
  if(mode&&!mode.checked){mode.checked=true;mode.dispatchEvent(new Event('change',{bubbles:true}));}
 }
 if(action==='tool'){const mode=$('#source-select-mode');if(mode&&!mode.checked){mode.checked=true;mode.dispatchEvent(new Event('change',{bubbles:true}));}}if(action==='tool'&&data.tool==='text'&&sharedStyles?.active){setCategory('text');const module=root.querySelector('[data-module=type]');if(module)module.open=true;root.querySelector('[data-css=font-size]')?.focus({preventScroll:false});return;}if(action==='tool'&&!currentEditTarget().tools[data.tool]){toast(currentEditTarget().reason||'当前编辑范围不支持此工具，请选择对象整体或切回当前对象');return;}if(action==='tool'){const hint=root.querySelector('#dom-selection-info');if(hint){const name=tools.find(item=>item[0]===data.tool)?.[1]||'工具';hint.textContent=['text','rect','rounded','ellipse','line','polygon'].includes(data.tool)?name+'：单击创建，拖拽自定义尺寸':name+'工具已选择';}}send({type:'canvas-command',action,editContext:viewportControl?.size(),...data});};
 const rail=document.createElement('nav');rail.className='dom-tools';rail.setAttribute('aria-label','画布工具');rail.innerHTML=tools.map(([id,name,key,ico])=>`<button data-dom-tool="${id}" title="${name} (${key})" aria-label="${name} ${key}">${icon(ico,18)}<small>${key.length===1?key:''}</small></button>`).join('')+`<hr><button id="dom-svg" title="智能导入 SVG：简单路径可编辑，复杂图形优先完整保留">${icon('upload',18)}</button><button id="dom-svg-paths" title="强制 SVG 转可编辑路径（复杂滤镜/蒙版可能丢失，需要确认）">${icon('pen-tool',18)}</button>`;$('.source-layout').prepend(rail);
 const frameTool=document.createElement('button');frameTool.id='dom-frame-tool';frameTool.type='button';frameTool.title='画框 F · Shift+F 在所选区域内画框 · 按住 Alt 拖动可自由摆放';frameTool.setAttribute('aria-label','画框 F');frameTool.innerHTML=icon('grid',18);
 const pickTool=id=>rail.querySelector('[data-dom-tool='+id+']');
 const familyButtons=[];
 const addToolGroup=(name,initial,alternatives=[])=>{
  const group=document.createElement('div');group.className='tool-section tool-family';
  group.setAttribute('role','group');group.setAttribute('aria-label',name);
  const primary=alternatives.length?document.createElement('button'):initial;
  primary.classList.add('tool-primary');group.append(primary);rail.append(group);
  if(!alternatives.length){
   const caption=document.createElement('span');caption.className='tool-primary-label';caption.textContent=name;primary.append(caption);
   return;
  }
  primary.type='button';primary.dataset.toolFamily=name;primary.setAttribute('aria-expanded','false');
  const options=[initial,...alternatives],panel=document.createElement('div');
  panel.id='tool-family-'+name;panel.className='tool-family-popup';panel.popover='auto';panel.setAttribute('aria-label',name+'工具');
  primary.setAttribute('aria-controls',panel.id);
  primary.popoverTargetElement=panel;
  primary.popoverTargetAction='show';
  for(const option of options){
   const tool=tools.find(([id])=>id===option.dataset.domTool);
   if(tool){const caption=document.createElement('span');caption.textContent=tool[1];option.append(caption);}
   panel.append(option);
  }
  group.append(panel);
  const key='webcraft:last-tool:'+name;
  let chosen=initial,pointer=null,held=false,timer;
  try{chosen=options.find(option=>option.dataset.domTool&&option.dataset.domTool===localStorage.getItem(key))||initial;}catch{}
  const render=()=>{
   const [id,label,shortcut,glyph]=tools.find(([id])=>id===chosen.dataset.domTool);
   primary.dataset.toolCurrent=id;
   if(primary.dataset.renderedTool!==id){
    primary.innerHTML=icon(glyph,19)+'<span class="tool-primary-label">'+label+'</span>';
    primary.dataset.renderedTool=id;
    primary.title=label+' · '+shortcut+' · 长按或右键查看'+name+'工具';
    primary.setAttribute('aria-label',label+' '+shortcut+'，'+name+'工具组');
   }
   primary.classList.toggle('active',chosen.classList.contains('active'));
   primary.setAttribute('aria-disabled',String(chosen.disabled&&options.every(option=>option.disabled)));
  };
  const select=option=>{
   if(option.disabled)return;
   if(option.dataset.domTool){
    chosen=option;
    try{localStorage.setItem(key,chosen.dataset.domTool);}catch{}
    render();
   }
  };
  const place=()=>{
   const box=group.getBoundingClientRect();
   panel.style.left=box.right+6+'px';panel.style.top=Math.max(6,Math.min(box.top,innerHeight-panel.offsetHeight-6))+'px';
  };
  const open=(keyboard=false)=>{
   if(!panel.matches(':popover-open'))panel.showPopover({source:primary});
   place();
   if(keyboard)(chosen.disabled?options.find(option=>!option.disabled):chosen)?.focus({preventScroll:true});
  };
  const close=()=>{if(panel.matches(':popover-open'))panel.hidePopover();};
  panel.addEventListener('toggle',()=>primary.setAttribute('aria-expanded',String(panel.matches(':popover-open'))));
  panel.addEventListener('click',event=>{
   const option=event.target.closest('button:not(:disabled)');
   if(option){select(option);close();primary.focus({preventScroll:true});}
  });
  primary.onpointerdown=event=>{
   if(event.button!==0)return;
   pointer=event.pointerId;held=false;primary.setPointerCapture(pointer);
   timer=setTimeout(()=>{held=true;open();},400);
  };
  primary.onpointermove=event=>{
   if(pointer!==event.pointerId||!held)return;
   const option=document.elementFromPoint(event.clientX,event.clientY)?.closest('button:not(:disabled)');
   for(const item of options)item.toggleAttribute('data-gesture-hover',item===option);
  };
  primary.onpointerup=event=>{
   if(event.pointerId!==pointer)return;
   clearTimeout(timer);pointer=null;
   if(!held)return;
   const option=document.elementFromPoint(event.clientX,event.clientY)?.closest('button:not(:disabled)');
   if(options.includes(option))option.click();
   for(const item of options)item.removeAttribute('data-gesture-hover');
  };
  primary.onpointercancel=()=>{clearTimeout(timer);pointer=null;held=false;close();};
  primary.onclick=event=>{
   event.preventDefault();
   if(held&&event.detail){held=false;return;}
   if(chosen.disabled)open(event.detail===0);
   else chosen.click();
  };
  primary.oncontextmenu=event=>{event.preventDefault();open(event.detail===0);};
  primary.onkeydown=event=>{
   if(event.key==='ArrowDown'||event.key==='ContextMenu'||(event.shiftKey&&event.key==='F10')){
    event.preventDefault();open(true);
   }
  };
  panel.onkeydown=event=>{
   const available=options.filter(option=>!option.disabled);
   if(event.key==='Escape'){event.preventDefault();close();primary.focus();return;}
   if(!['ArrowDown','ArrowUp'].includes(event.key)||!available.length)return;
   event.preventDefault();
   const index=available.indexOf(document.activeElement),step=event.key==='ArrowDown'?1:-1;
   available[(index+step+available.length)%available.length].focus();
  };
  familyButtons.push({render,activate:id=>{const option=options.find(option=>option.dataset.domTool===id);if(option){select(option);render();}else render();},destroy:()=>clearTimeout(timer)});
  render();
 };
 const textTool=pickTool('text'),imageTool=document.createElement('div');
 const svgAuto=$('#dom-svg'),svgPaths=$('#dom-svg-paths');svgAuto.textContent='导入 SVG · 保留外观';svgPaths.textContent='导入 SVG · 转为路径';
 rail.querySelector('hr').remove();
 addToolGroup('选择',pickTool('cursor'),[pickTool('path')]);
 addToolGroup('区域',frameTool);
 addToolGroup('文字',textTool);
 addToolGroup('形状',pickTool('rect'),['rounded','ellipse','line','polygon'].map(pickTool));
 imageTool.dataset.imageToolSlot='';addToolGroup('图片',imageTool);
 addToolGroup('路径',pickTool('pen'),[svgAuto,svgPaths]);
 addToolGroup('渐变',pickTool('gradient'));
 addToolGroup('导航',pickTool('hand'),[pickTool('zoom')]);
 rail.onclick=e=>{const tool=e.target.closest('[data-dom-tool]');if(tool)command('tool',{tool:tool.dataset.domTool});};
 const frame=$('#source-frame'),stage=document.createElement('div');stage.className='dom-stage';frame.before(stage);stage.append(frame);frame.style.transformOrigin='top left';frame.style.height='1200px';
 const bar=document.createElement('div');bar.className='dom-canvas-bar';bar.innerHTML='<details class="dom-quick-add"><summary title="不需要先切换绘制工具">＋ 快速插入</summary><div class="dom-quick-add-panel"><button type="button" data-quick-add="text">文字</button><button type="button" data-quick-add="rect">矩形</button><button type="button" data-quick-add="rounded">圆角矩形</button><button type="button" data-quick-add="ellipse">椭圆</button><button type="button" data-quick-add="image">置入图片</button><button type="button" data-quick-add="section">内容区</button><button type="button" data-quick-add="paragraph">段落</button><button type="button" data-quick-add="button">主按钮</button><button type="button" data-quick-add="secondary">次按钮</button></div></details><span id="dom-selection-info">选择、拖动或绘制</span><button data-dom-action="zoom-out">−</button><button id="dom-zoom" data-dom-action="actual">100%</button><button data-dom-action="zoom-in">+</button><button data-dom-action="fit">适应</button>';$('.source-center').append(bar);
 const originalFitButton=bar.querySelector('[data-dom-action=fit]');
 let originalViewBounds=null,awaitingOriginalFit=false;
 function fitCurrentDocument(){
  if(root.dataset.originalViewKey&&originalViewBounds)viewportControl?.focus(originalViewBounds);
  else viewportControl?.fit();
 }
 function syncOriginalFitControl(){
  const original=!!root.dataset.originalViewKey;
  originalFitButton.textContent=original?'适应原版':'适应';
  originalFitButton.title=original?'将原版对象居中适配，不修改对象坐标或原站尺寸':'适应画布';
 }
 const quickAdd=bar.querySelector('.dom-quick-add'),quickAddPanel=quickAdd.querySelector('.dom-quick-add-panel');
 const linkFields=document.createElement('div');linkFields.className='quick-site-link';
 const linkLabel=document.createElement('label');linkLabel.textContent='链接到页面';
 const linkTarget=document.createElement('select');linkTarget.dataset.quickLinkTarget='';
 const insertLink=document.createElement('button');insertLink.type='button';insertLink.textContent='插入站内链接';insertLink.dataset.quickAdd='link';
 linkLabel.append(linkTarget);linkFields.append(linkLabel,insertLink);quickAddPanel.append(linkFields);
 function refreshLinkTargets(){
  const pages=Array.from($('#source-entry')?.options||[]).filter(({value})=>value!==getProject().editorStylePage&&
   /^(?:[A-Za-z0-9_-][A-Za-z0-9_.-]*\/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*\.html?$/i.test(value));
  const previous=linkTarget.value;
  linkTarget.replaceChildren(...pages.map(item=>new Option(item.textContent,item.value)));
  if(pages.some(item=>item.value===previous))linkTarget.value=previous;
  linkFields.hidden=!pages.length||root.dataset.siteArtboard==='true';
 }

 const viewControls=document.createElement('div');viewControls.className='v3-canvas-views';viewControls.setAttribute('role','group');viewControls.setAttribute('aria-label','画布显示模式');
 let canvasViewMode='design';
 for(const [mode,label]of [['design','设计'],['outline','轮廓'],['layout','布局']]){const b=document.createElement('button');b.type='button';b.dataset.canvasView=mode;b.textContent=label;b.title=mode==='outline'?'查看真实网页对象边界（不改变网页样式）':mode==='layout'?'显示布局编辑手柄':'正常设计视图';b.onclick=()=>{canvasViewMode=mode;syncCanvasView();};viewControls.append(b);}
 function syncCanvasView(){const designing=root.dataset.canvasMode!=='test';for(const b of viewControls.children){b.disabled=!ready||!designing;b.setAttribute('aria-pressed',String(b.dataset.canvasView===canvasViewMode&&designing));}if(ready)send({type:'canvas-command',action:'canvas-view-mode',mode:designing?canvasViewMode:'design'});}
 quickAdd.before(viewControls);const viewObserver=new MutationObserver(syncCanvasView);viewObserver.observe(root,{attributes:true,attributeFilter:['data-canvas-mode']});syncCanvasView();
 const framePreset=document.createElement('select');framePreset.id='dom-frame-preset';framePreset.setAttribute('aria-label','画框类型');
 quickAddPanel.append(framePreset);
 let framePresetChoice='';
 function updateFramePresets(){
  const project=getProject(),artboard=page===project.editorStylePage;
  const selectedStyle=siteStyleDefaults(project,page).frame;
  const options=artboard?[]:(project.components||[]).filter(master=>master.template.element.kind==='snapshot'&&['section','article','div','main','aside'].includes(master.template.element.snapshot.tag));
  framePreset.replaceChildren(new Option(selectedStyle?'空框 · '+selectedStyle.slice('hs-style-'.length):'空框 · 默认外观',''),new Option('空框 · 无外观','unstyled'),...options.map(master=>new Option('完整内容框 · '+master.name,master.id)));
  framePreset.value=[...framePreset.options].some(item=>item.value===framePresetChoice)?framePresetChoice:'';
  if(artboard)framePreset.value='unstyled';
  framePreset.hidden=artboard;
 }
 quickAdd.addEventListener('toggle',()=>{if(quickAdd.open)updateFramePresets();});
 framePreset.onchange=()=>{
  framePresetChoice=framePreset.value;
  quickAdd.open=false;
  frameTool.click();
 };
 function selectedFrameMaster(){return page===getProject().editorStylePage?null:getProject().components?.find(item=>item.id===framePresetChoice);}
 function applyFramePreset(patch,preset){
  const project=getProject();
  if(page===project.editorStylePage||preset==='unstyled')return;
  const master=project.components?.find(item=>item.id===preset);
  if(!master){applyDefaultSiteStyle(project,page,patch);return;}
  const {id,x,y,w,h,parent}=patch.element;
  const instance=instantiateComponent(master,{id,x,y});
  materializeComponentInstance(instance.element,master,project.components);
  patch.element={...instance.element,w,h,...(parent?{parent}:{})};
  const layout={...patch.css};delete layout.padding;
  patch.css={...instance.css,...layout};
  patch.componentRef=instance.componentRef;
  patch.design.name=master.name;
 }
 quickAddPanel.popover='auto';
 quickAdd.addEventListener('toggle',()=>{
  if(!quickAdd.open){if(quickAddPanel.matches(':popover-open'))quickAddPanel.hidePopover();return;}
  refreshLinkTargets();
  const trigger=quickAdd.firstElementChild,rect=trigger.getBoundingClientRect();
  quickAddPanel.style.left=Math.max(8,Math.min(rect.left,innerWidth-180))+'px';
  quickAddPanel.style.bottom=Math.max(8,innerHeight-rect.top+6)+'px';
  quickAddPanel.showPopover({source:trigger});
 });
 quickAddPanel.addEventListener('toggle',()=>{if(!quickAddPanel.matches(':popover-open'))quickAdd.open=false;});
 bar.addEventListener('click',event=>{
  const kind=event.target.closest('[data-quick-add]')?.dataset.quickAdd;
  if(!kind)return;
  const menu=bar.querySelector('.dom-quick-add');
  menu.open=false;
  if(kind==='image')$('#dom-add-image')?.click();
  else if(kind==='link'&&linkTarget.value)command('insert-layout',{kind,href:linkTarget.value,label:linkTarget.selectedOptions[0]?.textContent});
  else if(['section','paragraph','button','secondary'].includes(kind))command('insert-layout',{kind});
  else{if(kind==='text')frame.focus({preventScroll:true});command('insert-quick',{kind});}
 });
 const files=$('.source-files'),fileContents=document.createElement('details');fileContents.className='dom-file-details';fileContents.innerHTML='<summary>项目文件与源码</summary>';while(files.firstChild)fileContents.append(files.firstChild);files.append(fileContents);$('#source-file').size=8;
 files.insertAdjacentHTML('afterbegin',`<div class="dom-panel-title"><b>图层</b><span id="dom-layer-count"></span></div><input id="dom-layer-search" placeholder="搜索图层" aria-label="搜索图层"><div id="dom-layers"></div>`);
 const geometry=document.createElement('section');geometry.className='dom-geometry';geometry.innerHTML=`<h3>变换</h3><div class="dom-fields">${[['W','w'],['H','h'],['X','x'],['Y','y'],['角度','rotation'],['缩放 X','scaleX'],['缩放 Y','scaleY']].map(([label,key])=>`<label>${label}<input type="number" data-dom-prop="${key}" aria-label="变换 ${label}" step="${key.startsWith('scale')?'0.05':'1'}" ${key.startsWith('scale')?'min="-100" max="100" title="1 = 100% 原始大小，负值表示翻转"':''}></label>`).join('')}</div><div class="dom-layer-actions"><button data-dom-action="transform">自由变换 Ctrl T</button><button data-dom-action="align-left">左对齐</button><button data-dom-action="align-top">顶对齐</button><button data-dom-action="align-center">水平居中</button></div><div class="dom-layer-actions"><button data-dom-action="backward">下移一层</button><button data-dom-action="forward">上移一层</button></div><h3>渐变填充</h3><div class="dom-gradient-fields"><input id="dom-gradient-a" type="color" value="#9ca3af" aria-label="渐变起始颜色"><input id="dom-gradient-b" type="color" value="#414650" aria-label="渐变结束颜色"><input id="dom-gradient-angle" type="number" value="0" aria-label="渐变角度"></div><button id="dom-apply-gradient">应用渐变</button><button id="dom-add-image">添加图片图层</button><button id="dom-convert-svg" hidden>转换 SVG 为可编辑路径</button>`;$('.source-inspector').prepend(geometry);
 const svgInput=document.createElement('input');svgInput.id='dom-svg-import-file';svgInput.type='file';svgInput.accept='.svg';svgInput.hidden=true;root.append(svgInput);
 $('#dom-svg').onclick=()=>{svgInput.dataset.importMode='auto';svgInput.click();};
 $('#dom-svg-paths').onclick=()=>{svgInput.dataset.importMode='paths';svgInput.click();};
 const preservedSVGNotice=document.createElement('section');
 preservedSVGNotice.className='preserved-svg-notice';
 preservedSVGNotice.hidden=true;
 preservedSVGNotice.innerHTML='<strong>完整 SVG 图形</strong><p>滤镜、蒙版、裁切、图案填充和符号复用等原始内容以单个图像资源保留。支持移动、缩放、保存与网站导出；暂不支持逐个锚点修改。可使用工具栏的“SVG 转路径”重新导入简化版本。</p>';
 $('.source-inspector').prepend(preservedSVGNotice);
 const refreshPreservedSVGNotice=()=>{
  const element=activePatch().element;
  preservedSVGNotice.hidden=selected.length!==1||element?.kind!=='image'||!/\.svg$/i.test(element.src||'');
 };
 geometry.insertAdjacentHTML('beforeend','<section id="dom-vector-panel" hidden><h3>矢量路径</h3><label>路径<select id="dom-vector-path"></select></label><div class="dom-gradient-fields"><label>填充<input id="dom-vector-fill" type="color"></label><label>描边<input id="dom-vector-stroke" type="color"></label><label>线宽<input id="dom-vector-width" type="number" min="0" max="1000" step="0.5"></label></div><details><summary>路径数据</summary><textarea id="dom-vector-data" rows="3" spellcheck="false"></textarea></details></section>');
 geometry.insertAdjacentHTML('afterbegin','<section id="shape-properties" hidden><h3>实时形状</h3><div class="dom-fields"><label>左上<input type="number" min="0" max="10000" data-corner="0"></label><label>右上<input type="number" min="0" max="10000" data-corner="1"></label><label>右下<input type="number" min="0" max="10000" data-corner="2"></label><label>左下<input type="number" min="0" max="10000" data-corner="3"></label><label>边数<input id="shape-sides" type="number" min="3" max="100" value="5"></label></div><label><input id="shape-linked" type="checkbox" checked>关联四个圆角</label><div class="shape-corner-styles" role="group" aria-label="角部样式"><button data-corner-style="round" title="圆弧连接顶点两侧">圆角</button><button data-corner-style="inverted" title="向形状内部凹入的圆角">内凹</button><button data-corner-style="bevel" title="用直线切去角部">斜角</button></div><button id="shape-to-path">转换为路径</button></section>');
 function shapePanel(){const e=activePatch().element,panel=$('#shape-properties');panel.hidden=selected.length!==1||!e?.shape;if(panel.hidden)return;for(const input of panel.querySelectorAll('[data-corner]'))if(input!==document.activeElement&&!root.classList.contains('is-scrubbing'))input.value=e.shape.radii[Number(input.dataset.corner)];$('#shape-sides').closest('label').hidden=e.shape.kind!=='polygon';$('#shape-sides').value=e.shape.sides||5;$('#shape-linked').checked=e.shape.linked!==false;for(const input of panel.querySelectorAll('[data-corner]')){const i=Number(input.dataset.corner);input.closest('label').hidden=e.shape.kind==='ellipse'||e.shape.kind==='polygon'&&i>0;}for(const b of panel.querySelectorAll('[data-corner-style]')){b.setAttribute('aria-pressed',String(b.dataset.cornerStyle===(e.shape.cornerStyle||'round')));b.disabled=e.shape.kind==='ellipse';}$('#shape-linked').closest('label').hidden=e.shape.kind==='polygon'||e.shape.kind==='ellipse';}
 const shapeChange=e=>{const current=activePatch().element;if(!current?.shape)return;const next=structuredClone(getProject().patches[page]||{}),element=next[selected[0]].element;element.shape=structuredClone(current.shape);if(e.target.dataset.corner!==undefined){const r=Number(e.target.value);element.shape.radii=element.shape.linked!==false?[r,r,r,r]:element.shape.radii.map((v,i)=>i===Number(e.target.dataset.corner)?r:v);if(r>0&&element.shape.kind==='rect')element.shape.kind='rounded';}if(e.target.id==='shape-sides')element.shape.sides=Number(e.target.value);if(e.target.id==='shape-linked')element.shape.linked=e.target.checked;if(e.target.dataset.cornerStyle)element.shape.cornerStyle=e.target.dataset.cornerStyle;updatePatches(next);};$('#shape-properties').onchange=shapeChange;$('#shape-properties').addEventListener('click',e=>{if(e.target.closest('[data-corner-style]'))shapeChange({target:e.target.closest('[data-corner-style]')});});$('#shape-properties').oninput=e=>{if(root.classList.contains('is-scrubbing'))shapeChange(e);};
 $('#shape-to-path').onclick=()=>{const next=structuredClone(getProject().patches[page]||{}),p=next[selected[0]],e=activePatch().element;const v=compilePatches({x:{...activePatch(),element:e}}).x.element;const svg=new DOMParser().parseFromString(v.svg,'image/svg+xml');p.element.vector.viewBox=[0,0,p.design?.width||e.w,p.design?.height||e.h];p.element.vector.paths[0].commands=parsePath(svg.querySelector('path').getAttribute('d'));delete p.element.shape;updatePatches(next);shapePanel();command('tool',{tool:'path'});};
 let pathIndex=0;
 const paintStack=document.createElement('section');
 paintStack.className='vector-paint-stack';
 paintStack.innerHTML='<h4>多层填充与描边</h4><small>当前路径的基础填充和描边不变；下方额外图层按顺序叠加。每种最多 4 层，可撤销、复制和静态导出。</small><div class="paint-stack-actions"><button type="button" data-paint-add="fill">+ 填充层</button><button type="button" data-paint-add="stroke">+ 描边层</button></div><div class="paint-stack-lists"></div>';
 $('#dom-vector-panel').append(paintStack);
 function renderPaintLayers(){
  const path=activePatch().element?.vector?.paths[pathIndex],enabled=selected.length===1&&
   !!path&&currentEditTarget().editable&&!sharedStyles?.active&&!appearanceLayers?.target;
  paintStack.hidden=!path||selected.length!==1;
  if(!path)return;
  const lists=paintStack.querySelector('.paint-stack-lists');
  lists.replaceChildren();
  for(const kind of ['fill','stroke']){
   const layers=path[kind+'Layers']||[],group=document.createElement('div');
   group.className='paint-stack-group';
   const heading=document.createElement('strong');
   heading.textContent=(kind==='fill'?'叠加填充':'叠加描边')+' · '+layers.length+'/4';
   group.append(heading);
   for(let index=0;index<layers.length;index++){
    const layer=layers[index],row=document.createElement('div');
    row.className='paint-stack-row';row.dataset.paintKind=kind;row.dataset.paintIndex=index;
    row.innerHTML='<div class="paint-stack-header"><b>第 '+(index+1)+' 层</b><button type="button" data-paint-move="-1" aria-label="上移">↑</button><button type="button" data-paint-move="1" aria-label="下移">↓</button><button type="button" data-paint-remove aria-label="删除">删除</button></div><div class="paint-stack-fields"><label>颜色<input data-paint-field="color" type="text" maxlength="100"></label><label>透明度 %<input data-paint-field="opacity" type="number" min="0" max="100" step="1"></label>'+(kind==='stroke'?'<label>线宽 px<input data-paint-field="width" type="number" min="0" max="1000" step=".5"></label>':'')+'</div>';
    row.querySelector('[data-paint-field=color]').value=layer.color;
    row.querySelector('[data-paint-field=opacity]').value=Math.round(layer.opacity*100);
    if(kind==='stroke')row.querySelector('[data-paint-field=width]').value=layer.width;
    row.querySelector('[data-paint-move="-1"]').disabled=!enabled||index===0;
    row.querySelector('[data-paint-move="1"]').disabled=!enabled||index===layers.length-1;
    row.querySelector('[data-paint-remove]').disabled=!enabled;
    for(const input of row.querySelectorAll('input'))input.disabled=!enabled;
    group.append(row);
   }
   lists.append(group);
   paintStack.querySelector('[data-paint-add='+kind+']').disabled=!enabled||layers.length>=4;
  }
 }
 const applyPaintStack=(kind,action)=>{
  try{
   if(selected.length!==1||!currentEditTarget().editable||sharedStyles?.active||appearanceLayers?.target)
    throw Error('请选中一个未锁定、可编辑的 SVG 图层');
   const project=getProject(),next=structuredClone(project.patches[page]||{}),path=next[selected[0]]?.element?.vector?.paths[pathIndex];
   if(!path)throw Error('矢量路径选择已失效');
   next[selected[0]].element.vector.paths[pathIndex]=editPaintLayers(path,kind,action);
   validateSource({...project,patches:{...project.patches,[page]:next}});
   updatePatches(next);
   renderPaintLayers();
  }catch(error){toast('多层外观未修改：'+error.message);renderPaintLayers();}
 };
 paintStack.addEventListener('click',event=>{
  const add=event.target.closest('[data-paint-add]');
  if(add&&!add.disabled){applyPaintStack(add.dataset.paintAdd,{type:'add'});return;}
  const row=event.target.closest('[data-paint-index]');
  if(!row)return;
  const index=Number(row.dataset.paintIndex),kind=row.dataset.paintKind;
  const remove=event.target.closest('[data-paint-remove]'),move=event.target.closest('[data-paint-move]');
  if(remove&&!remove.disabled)applyPaintStack(kind,{type:'remove',index});
  else if(move&&!move.disabled)applyPaintStack(kind,{type:'move',index,delta:Number(move.dataset.paintMove)});
 });
 paintStack.addEventListener('change',event=>{
  const input=event.target.closest('[data-paint-field]'),row=input?.closest('[data-paint-index]');
  if(!row)return;
  const kind=row.dataset.paintKind,index=Number(row.dataset.paintIndex),field=input.dataset.paintField;
  const value=field==='color'?input.value.trim():field==='opacity'?Number(input.value)/100:Number(input.value);
  applyPaintStack(kind,{type:'edit',index,field,value});
 });

 $('#dom-vector-panel .dom-gradient-fields').innerHTML='<label>填充类型<select id="vector-fill-type"><option value="none">无填充</option><option value="solid">纯色</option><option value="gradient">渐变</option></select></label><label>填充颜色<input id="dom-vector-fill" type="color"></label><label>填充透明度 %<input id="vector-fill-opacity" type="number" min="0" max="100" step="1"></label><label>描边类型<select id="vector-stroke-type"><option value="none">无描边</option><option value="solid">纯色</option><option value="gradient">渐变</option></select></label><label>描边颜色<input id="dom-vector-stroke" type="color"></label><label>描边透明度 %<input id="vector-stroke-opacity" type="number" min="0" max="100" step="1"></label><label>线宽<input id="dom-vector-width" type="number" min="0" max="1000" step="0.5"></label><label>线型<select id="vector-line-style"><option value="solid">实线</option><option value="dashed">虚线</option><option value="dotted">点线</option><option value="custom">自定义</option></select></label><label>虚线序列<input id="vector-dash" placeholder="8 4"></label><label>虚线偏移<input id="vector-dash-offset" type="number" step="1"></label><label>端点<select id="vector-cap"><option value="butt">平头</option><option value="round">圆头</option><option value="square">方头</option></select></label><label>连接<select id="vector-join"><option value="miter">尖角</option><option value="round">圆角</option><option value="bevel">斜角</option></select></label>';
 function paintChange(e){if(!selected.length)return;try{const next=structuredClone(getProject().patches[page]||{}),patch=next[selected[0]],p=patch.element.vector.paths[pathIndex],id=e.target.id,value=e.target.value;if(id==='vector-fill-type'){const previousGradient=p.gradient||patch.design?.gradient;delete patch.design?.gradient;p.gradient=value==='gradient'?(previousGradient||defaultGradient()):null;p.fill=value==='none'?'none':$('#dom-vector-fill').value;}if(id==='vector-stroke-type'){p.strokeGradient=value==='gradient'?(p.strokeGradient||defaultGradient()):null;p.stroke=value==='none'?'none':$('#dom-vector-stroke').value;}if(id==='vector-fill-opacity')p.fillOpacity=Number(value)/100;if(id==='vector-stroke-opacity')p.strokeOpacity=Number(value)/100;if(id==='vector-cap')p.lineCap=value;if(id==='vector-join')p.lineJoin=value;if(id==='vector-dash')p.dash=value.trim()?value.trim().split(/[ ,]+/).map(Number):[];if(id==='vector-dash-offset')p.dashOffset=Number(value);if(id==='vector-line-style'){p.dash=value==='dashed'?[8,4]:value==='dotted'?[1,3]:value==='solid'?[]:(p.dash||[8,4]);if(value==='dotted')p.lineCap='round';}updatePatches(next);vectorPanel();if(value==='gradient'&&['vector-fill-type','vector-stroke-type'].includes(id)){paintTarget=gradientTarget.value=id==='vector-stroke-type'?'stroke':'fill';showGradientPane();}gradientEditor.render();}catch(error){toast(error.message);vectorPanel();}}
 for(const id of ['vector-fill-type','vector-stroke-type','vector-fill-opacity','vector-stroke-opacity','vector-cap','vector-join','vector-dash','vector-dash-offset','vector-line-style']){$('#'+id).onchange=paintChange;$('#'+id).oninput=e=>{if(root.classList.contains('is-scrubbing'))paintChange(e);};}

 const graphicExports=document.createElement('section');
 graphicExports.className='dom-graphic-exports';
 graphicExports.innerHTML='<div class="dom-graphic-export-actions"><button type="button" data-export-graphic-svg>导出独立 SVG</button><button type="button" data-export-graphic-png>导出透明 PNG</button></div><small>只导出当前矢量图形，不含网页位置。PNG 为透明背景，最大 4096 像素。</small>';
 const exportGraphic=async format=>{
  if(selected.length!==1||!activePatch().element?.vector){toast('先选择一个可编辑矢量图层');return;}
  const buttons=[...graphicExports.querySelectorAll('button')];
  buttons.forEach(b=>b.disabled=true);
  let temporaryURL;
  try{
   const asset=standaloneVectorAsset(activePatch(),viewportControl?.size().width||1440);
   if(format==='svg'){
    download(new Blob([asset.svg],{type:'image/svg+xml;charset=utf-8'}),asset.filename+'.svg');
   }else{
    temporaryURL=URL.createObjectURL(new Blob([asset.svg],{type:'image/svg+xml'}));
    const image=new Image();image.src=temporaryURL;
    await image.decode();
    const canvas=document.createElement('canvas');
    canvas.width=asset.width;canvas.height=asset.height;
    const context=canvas.getContext('2d');
    if(!context)throw Error('浏览器无法创建透明 PNG 画布');
    context.clearRect(0,0,asset.width,asset.height);
    context.drawImage(image,0,0,asset.width,asset.height);
    const blob=await new Promise((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(Error('PNG 编码失败')),'image/png'));
    download(blob,asset.filename+'.png');
   }
   toast('已导出当前图形 '+format.toUpperCase()+' · 独立资源，不包含页面布局');
  }catch(error){toast(error.message);}
  finally{if(temporaryURL)URL.revokeObjectURL(temporaryURL);buttons.forEach(b=>b.disabled=false);}
 };
 graphicExports.querySelector('[data-export-graphic-svg]').onclick=()=>exportGraphic('svg');
 graphicExports.querySelector('[data-export-graphic-png]').onclick=()=>exportGraphic('png');
 function vectorPanel(){refreshPreservedSVGNotice();const vector=activePatch().element?.vector,panel=$('#dom-vector-panel');panel.hidden=selected.length!==1||!vector;if(panel.hidden||panel.contains(document.activeElement)&&document.activeElement.matches('input,textarea'))return;pathIndex=Math.min(pathIndex,vector.paths.length-1);const p=vector.paths[pathIndex];$('#dom-vector-path').innerHTML=vector.paths.map((p,i)=>`<option value="${i}" ${i===pathIndex?'selected':''}>${esc(p.name||'路径 '+(i+1))}</option>`).join('');$('#dom-vector-fill').value=/^#[a-f\d]{6}$/i.test(p.fill)?p.fill:'#000000';$('#dom-vector-stroke').value=/^#[a-f\d]{6}$/i.test(p.stroke)?p.stroke:'#000000';$('#dom-vector-width').value=p.strokeWidth;$('#vector-fill-type').value=(activePatch().design?.gradient||p.gradient)?'gradient':p.fill==='none'?'none':'solid';$('#vector-stroke-type').value=p.strokeGradient?'gradient':p.stroke==='none'?'none':'solid';$('#vector-fill-opacity').value=Math.round((p.fillOpacity??1)*100);$('#vector-stroke-opacity').value=Math.round((p.strokeOpacity??1)*100);$('#vector-cap').value=p.lineCap||'butt';$('#vector-join').value=p.lineJoin||'miter';$('#vector-dash').value=(p.dash||[]).join(' ');$('#vector-dash-offset').value=p.dashOffset||0;$('#vector-line-style').value=!p.dash?.length?'solid':p.dash.join(' ')==='8 4'?'dashed':p.dash.join(' ')==='1 3'?'dotted':'custom';$('#dom-vector-fill').disabled=$('#vector-fill-type').value==='gradient';$('#dom-vector-stroke').disabled=$('#vector-stroke-type').value==='gradient';$('#dom-vector-fill').dataset.noPaint=String($('#vector-fill-type').value==='none');$('#dom-vector-stroke').dataset.noPaint=String($('#vector-stroke-type').value==='none');$('#dom-vector-data').value=pathString(p.commands);$('#dom-vector-data').closest('details').hidden=!!activePatch().element?.shape;renderPaintLayers();}
 $('#dom-vector-path').onchange=e=>{pathIndex=Number(e.target.value);vectorPanel();};
 for(const [id,key]of [['dom-vector-fill','fill'],['dom-vector-stroke','stroke'],['dom-vector-width','strokeWidth'],['dom-vector-data','commands']])$('#'+id).onchange=e=>{try{const next=structuredClone(getProject().patches[page]||{}),p=next[selected[0]].element.vector.paths[pathIndex];p[key]=key==='commands'?parsePath(e.target.value):key==='strokeWidth'?Number(e.target.value):e.target.value;if(key==='fill'){p.gradient=null;delete next[selected[0]].design?.gradient;}if(key==='stroke')p.strokeGradient=null;updatePatches(next);vectorPanel();}catch(error){toast(error.message);vectorPanel();}};
 async function addVector(vector,rect,name='矢量',center=false){const id=crypto.randomUUID(),e={kind:'vector',id,vector,x:rect?.x??100,y:rect?.y??100,w:rect?.w??200,h:rect?.h??160};e.svg=compilePatches({x:{element:e}}).x.element.svg;command('add',{element:e,name,placement:center?'center':'draw'});}
 async function addPreservedSVG(file,source,measure){
  const projectId=getProject().id,importPage=page;
  const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file);});
  if(getProject().id!==projectId||page!==importPage)throw Error('工程已切换，请重新导入 SVG');
  const base64=String(data).split(',')[1];
  if(!base64||!/^[-A-Za-z0-9+/=]+$/.test(base64))throw Error('SVG 资源读取失败');
  const id=crypto.randomUUID(),src='assets/studio-'+id+'.svg',project=getProject();
  const scale=Math.min(1,420/measure.width,420/measure.height);
  project.files.push({path:src,data:base64});
  try{validateSource(project);}catch(error){project.files.pop();throw error;}
  command('add',{element:{
   kind:'image',id,src,previewSrc:'data:image/svg+xml;base64,'+base64,
   x:100,y:100,w:Math.max(1,measure.width*scale),h:Math.max(1,measure.height*scale),
   naturalWidth:measure.width,naturalHeight:measure.height
  },name:file.name.replace(/[<>]/g,'').slice(0,70)+' · 完整 SVG（不可逐点编辑）',placement:'center'});
 }
 svgInput.onchange=async()=>{
  try{
   const file=svgInput.files?.[0];if(!file)return;
   if(file.size>2*1024*1024)throw Error('SVG 文件最多 2 MB');
   const source=await file.text(),forcePaths=svgInput.dataset.importMode==='paths';
   let parsed=null,parseError=null;
   try{parsed=importSVG(source);}catch(error){parseError=error;}
   const complex=/<(?:clipPath|mask|filter|fe[A-Z][\w-]*|metadata|text|tspan|textPath|pattern|symbol|use)\b|\b(?:filter|clip-path|mask)\s*(?:=|:)/i.test(source);
   if(forcePaths){
    if(!parsed)throw parseError||Error('无法转换 SVG 路径');
    if((parsed.warnings.length||complex)&&!confirm('转换为可编辑路径将丢失部分 SVG 内容（例如图案填充、符号复用、滤镜、文字、元数据）：\n'+(parsed.warnings.slice(0,5).join('；')||'原始结构不能完整映射到可编辑路径')+'\n\n仍导入简化路径吗？'))return;
    await addVector(parsed.vector,{x:100,y:100,w:parsed.width,h:parsed.height},file.name,true);
    if(parsed.warnings.length)toast('已确认简化路径，原有滤镜或裁切可能丢失');
    return;
   }
   if(parsed&&!parsed.warnings.length&&!complex){
    await addVector(parsed.vector,{x:100,y:100,w:parsed.width,h:parsed.height},file.name,true);
    return;
   }
   let safe=null,safetyError=null;
   try{safe=validatePreservedSVG(source);}catch(error){safetyError=error;}
   if(safe){
    if(!confirm('此 SVG 包含复杂外观，逐路径转换可能丢失效果。\n\n确定：作为完整 SVG 图片资源导入（可移动/缩放/导出，但不可逐点编辑）。\n取消：不导入；可用工具栏的“SVG 转路径”尝试有损转换。'))return;
    await addPreservedSVG(file,source,safe);
    toast('已完整保留 SVG 外观：作为单个资源图层，可移动、缩放和导出，不支持逐点编辑');
    return;
   }
   if(!parsed)throw safetyError||parseError||Error('不支持此 SVG');
   if(!confirm('此 SVG 含有无法安全原样保留的结构：\n'+String(safetyError?.message||'未知资源')+'\n\n可以仅提取受支持的静态路径（会丢失部分视觉效果）。仍继续吗？'))return;
   await addVector(parsed.vector,{x:100,y:100,w:parsed.width,h:parsed.height},file.name,true);
   toast('按确认导入简化路径，无法保留原始复杂外观');
  }catch(error){toast(error.message);}
  finally{svgInput.value='';svgInput.dataset.importMode='auto';}
 };
 const imageAssets=new Map();
 function imageResources(patches){const paths=new Set();for(const patch of Object.values(patches)){if(patch.element?.imageFill)paths.add(patch.element.imageFill.src);for(const variant of Object.values(patch.variants||{}))if(variant.imageFill)paths.add(variant.imageFill.src);}const result=new Map(),assets=[];for(const path of paths){const file=getProject().files.find(f=>f.path===path);if(!file)continue;if(imageAssets.get(path)!==file.data){const mime={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',avif:'image/avif'}[path.split('.').at(-1)];if(!mime)continue;assets.push({path,data:file.data,mime});imageAssets.set(path,file.data);}result.set(path,'studio-asset:'+encodeURIComponent(path));}for(let i=0;i<assets.length;i+=100)send({type:'source-assets',assets:assets.slice(i,i+100)});return result;}
 const sendPatches=patches=>send({type:'source-patches',patches:compilePatches(patches,getProject().files,viewportControl?.size().width||1440,imageResources(patches)),compiled:true,localLayout:!!viewportControl?.size().local});
 function updatePatches(next,editContext=null){if(sharedStyles?.active){sharedStyles.setCSS(next[selected[0]]?.css||sharedStyles.getCSS());return;}const origin=(()=>{try{return new URL(frame.src).origin;}catch{return '';}})();const normalize=value=>typeof value==='string'?value.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)/gi,(all,a,b,c)=>{try{const url=new URL(a??b??c);return url.origin===origin?'url('+JSON.stringify(url.hash&&url.pathname===new URL(frame.src).pathname?url.hash:url.pathname+url.search+url.hash)+')':all;}catch{return all;}}):value;const effectiveWidth=editContext?.width||viewportControl.size().width,band=breakpointFor(effectiveWidth),pagePatches=getProject().patches[page]||{};for(const [patchKey,patch]of Object.entries(next)){const basePatch=pagePatches[patchKey]||{},previous=editContext?.canvasEffective&&basePatch.variants?.[band]?effectivePatch(basePatch,effectiveWidth):basePatch;if(!patch.binding&&patchKey===lastSelectionInfo?.selector)patch.binding={tag:lastSelectionInfo.tag,namespace:lastSelectionInfo.namespace};if(patch.css){const original=previous.css||{};for(const [property,fields]of Object.entries({'font-size':['fontSize'],opacity:['opacity'],width:['width','scaleX'],height:['height','scaleY'],'background-image':['gradient','background'],fill:['gradient'],stroke:['strokeGradient']}))if(patch.css[property]!==undefined&&patch.css[property]!==original[property])for(const field of fields){if(['scaleX','scaleY'].includes(field)&&patch.design?.[field]<0)patch.design[field]=-1;else delete patch.design?.[field];}for(const property of ['color','background-color'])if(patch.css[property]!==undefined&&patch.css[property]!==original[property])delete patch[property];}if(patch.css?.display!==undefined&&patch.css.display!==previous.css?.display&&patch.design)delete patch.design.hidden;for(const [key,value]of Object.entries(patch.css||{}))patch.css[key]=normalize(value);for(const name of ['src','href','poster']){const value=patch.attributes?.[name];if(typeof value==='string'&&value.startsWith(origin+'/')){const url=new URL(value);patch.attributes[name]=url.pathname+url.search+url.hash;}}for(const [name,value]of Object.entries(patch.svgAttrs||{}))patch.svgAttrs[name]=normalize(value);delete patch.visualMaskCSS;delete patch.previewCSS;delete patch.previewSVGAttrs;delete patch.previewSrc;if(patch.element){delete patch.element.svg;delete patch.element.previewSrc;if(patch.element.snapshot){const clean=n=>{delete n.previewSrc;delete n.backgroundPreview;delete n.stylePreviews;n.children?.forEach(clean);};clean(patch.element.snapshot);}}}const project=getProject(),before=structuredClone(project.patches[page]||{}),v={...viewportControl?.size(),...editContext};next=editContext?.replaceVariants?next:mergeBreakpointEdit(before,next,v?.width||1440,!!v?.local,{effective:!!v.canvasEffective});// The new Grid starts with a single mobile column. Keep existing variant keys and persist
 // this alongside the base split, so both widths undo as one edit.
 if(editContext?.creation?.action==='split'||editContext?.creation?.mobileStack===true){
  const block=next[editContext.creation.key];
  if(block?.css?.display==='grid'&&block.css['grid-template-columns']){
   const mobile=((block.variants??={}).mobile??={});
   mobile.css={...mobile.css,'grid-template-columns':'minmax(0, 1fr)'};
  }
 }
 if(editContext?.creation?.action==='frame-merge'){
  const block=next[editContext.creation.key],variants=block?.variants;
  for(const [name,variant] of Object.entries(variants||{})){
   if(!variant.css)continue;
   for(const property of ['grid-template-columns','grid-template-rows','gap'])delete variant.css[property];
   if(!Object.keys(variant.css).length)delete variant.css;
   if(!Object.keys(variant).length)delete variants[name];
  }
  if(variants&&!Object.keys(variants).length)delete block.variants;
 }
 // A removed editor-owned node cannot be an insertion anchor on export.
 for(const patch of Object.values(next))if(patch.domOrder){
  patch.domOrder=patch.domOrder.filter(key=>!before[key]?.element||!!next[key]?.element);
  if(!patch.domOrder.length)delete patch.domOrder;
 }
 try{validateSourcePagePatchEdit(project,page,next);}catch(e){toast(e.message);sendPatches(before);return;}project.patches[page]=next;if(!adjusting&&JSON.stringify(before)!==JSON.stringify(next))commit(page,before,structuredClone(next),editContext?.historyLabel,editContext?.creation);sendPatches(next);return true;}
 const gradientRoot=document.createElement('section');gradientRoot.className='gradient-pane';const gradientTarget=document.createElement('select');gradientTarget.id='gradient-target';gradientTarget.setAttribute('aria-label','渐变目标');gradientTarget.innerHTML='<option value="fill">填充渐变</option><option value="stroke">描边渐变</option>';let paintTarget='fill',styleGradientDraft=null;
 const oldGradient=geometry.querySelector('.dom-gradient-fields');if(oldGradient){const heading=oldGradient.previousElementSibling;if(heading?.tagName==='H3')heading.remove();oldGradient.remove();}geometry.querySelector('#dom-apply-gradient')?.remove();
 function localPaintIdentity(){const view=viewportControl?.size();return JSON.stringify([page,selected,appearanceLayers?.target||null,!!sharedStyles?.active,!!view?.local,view?.local?breakpointFor(view.width):null]);}
 function localPaintOwn(){return targetAppearance(activePatch(),appearanceLayers?.target).css||{};}
 function localPaintValid(){return !!localPaintEdit&&localPaintEdit.identity===localPaintIdentity()&&currentEditTarget().editable&&localPaintOwn()['background-image']===localPaintEdit.own;}
 function closeLocalPaint(){if(!localPaintEdit)return;const hadPreview=!!gradientPreview;localPaintEdit=null;gradientPreview=null;gradientLayerExit.hidden=true;gradientEditor.cancelPreview();if(hadPreview)sendPatches(getProject().patches[page]||{});layout.show('gradient',false);}
 function openLocalPaint(index,source){
  if(sharedStyles?.active||!currentEditTarget().editable)return;
  const layer=splitCSSList(source)[index],part=appearanceLayers?.target,info=projectAppearance(lastSelectionInfo,part);
  const dimensions={w:parseFloat(info?.css?.width)||info?.rect?.w||200,h:parseFloat(info?.css?.height)||info?.rect?.h||100};
  const gradient=layer?.startsWith('linear-gradient(')?readCSSGradient(layer,dimensions):null;
  if(!gradient){toast('此图层暂不能无损转换为渐变色标，请保留原始 CSS。');return;}
  command('tool',{tool:'cursor'});gradientPreview=null;
  localPaintEdit={identity:localPaintIdentity(),own:localPaintOwn()['background-image'],source,index,dimensions,gradient};
  paintTarget=gradientTarget.value='fill';gradientLayerExit.hidden=false;gradientLayerExit.textContent='退出背景层 '+(index+1)+' 渐变编辑';showGradientPane();gradientEditor.render();
 }
 function getGradient(){if(styleGradientDraft)return styleGradientDraft.value;if(localPaintEdit)return localPaintValid()?(gradientPreview||localPaintEdit.gradient):null;if(sharedStyles?.active)return readCSSGradient(sharedStyles.paintImage);const p=activePatch();if(appearanceLayers?.target){
 const item=p.appearance?.[appearanceLayers.target];
 // A committed null explicitly removes the visual gradient. Never re-read
 // the last selection's stale computed image after that operation.
 return gradientPreview||(item?.gradient!==undefined?item.gradient:readCSSGradient(item?.css?.['background-image']??lastSelectionInfo?.appearance?.find(part=>part.part===appearanceLayers.target)?.css['background-image']));
 }if(paintTarget==='stroke')return gradientPreview||p.design?.strokeGradient||p.element?.vector?.paths[pathIndex]?.strokeGradient||importedStrokeGradients.get(selected[0])||null;return gradientPreview||(p?.design?.gradient!==undefined?p.design.gradient:p?.element?.vector?.paths[pathIndex]?.gradient||importedGradients.get(selected[0])||null);}
 function setGradient(g,phase='commit'){
  if(localPaintEdit){
   if(!localPaintValid()){toast('背景层或编辑范围已变化，请重新选择该背景层。');return;}
   const base=getProject().patches[page]||{},edit=localPaintEdit,part=appearanceLayers?.target,view=viewportControl.size();
   if(phase==='cancel'){gradientPreview=null;sendPatches(base);return;}
   const image=editCSSList(edit.source,edit.index,g?gradientPaint(g,edit.dimensions.w,edit.dimensions.h):'none'),css={...localPaintOwn(),'background-image':image};
   if(phase==='preview'){
    const next=structuredClone(base),p=patchForStyleEdit(next,selected[0]),merged=cssForEdit(p,css,part);
    if(part){const item=(p.appearance??={})[part]??={};item.css=merged;delete item.gradient;}
    else{p.css=merged;delete p.design?.gradient;delete p.design?.background;}
    gradientPreview=g;sendPatches(mergeBreakpointEdit(base,next,view.width,!!view.local));return;
   }
   gradientPreview=null;
   // Keep the editor bound to the committed layer through synchronous updates.
   edit.source=image;edit.own=image;edit.gradient=g;
   setAppearanceCSS(css,{replaceBackground:true});
   edit.own=localPaintOwn()['background-image'];
   return;
  }
  if(sharedStyles?.active){if(sharedStyles.report?.namespace==='http://www.w3.org/2000/svg'){toast('SVG渐变定义请在网页标签编辑；没有写入无效的背景填充');return;}if(g&&!getGradient()&&/var\(/.test(sharedStyles.paintImage)){toast('此渐变引用变量，请先在变量入口编辑定义；没有替换原填充');return;}const next=sharedStyles.gradientCSS(g?gradientPaint(g,parseFloat(sharedStyles.report?.computed?.width)||200,parseFloat(sharedStyles.report?.computed?.height)||100):'none');if(phase==='preview')sharedStyles.previewCSS(next);else if(phase==='cancel')sharedStyles.cancelPreview();else sharedStyles.setCSS(next);return;}
  if(!selected.length)return;
  if(selected.length===1&&paintTarget==='fill'&&!appearanceLayers?.target&&activePatch().element?.kind==='snapshot'){
   // For HTML regions the browser-ready CSS is the editable source. A fixed CSS
   // angle survives reload and can ship in a script-free responsive site.
   const base=getProject().patches[page]||{};
   if(phase==='cancel'){gradientPreview=null;sendPatches(base);return;}
   const next=structuredClone(base),key=selected[0],patch=patchForStyleEdit(next,key),rect=lastSelectionInfo?.rect;
   const css={...patch.css,'background-image':g?gradientPaint(g,rect?.w||200,rect?.h||100):'none'};
   delete patch.design?.gradient;delete patch.design?.background;
   patch.css=cssForEdit(patch,css,null);
   if(phase==='preview'){gradientPreview=g;sendPatches(next);}
   else{gradientPreview=null;updatePatches(next);}
   return;
  }
  if(appearanceLayers?.target){
 const base=getProject().patches[page]||{};
 if(phase==='cancel'){gradientPreview=null;sendPatches(base);return;}
 const next=structuredClone(base),p=next[selected[0]]??={},item=(p.appearance??={})[appearanceLayers.target]??={};
 item.gradient=g;
 // Suppress the source declaration when explicitly removing a gradient.
 // The original declaration remains in the imported stylesheet and undo.
 if(g===null)(item.css??={})['background-image']='none';
 if(phase==='preview'){gradientPreview=g;sendPatches(next);}else{gradientPreview=null;updatePatches(next);}
 return;
 }const next=structuredClone(getProject().patches[page]||{}),expand=(key,seen=new Set())=>{if(seen.has(key))return [];seen.add(key);return next[key]?.element?.kind==='group'?next[key].element.members.flatMap(k=>expand(k,new Set(seen))):[key];};
  for(const key of new Set(selected.flatMap(k=>expand(k)))){if(nodes.find(n=>n.key===key)?.locked)continue;const p=next[key]??={};if(p.element?.vector){if(paintTarget==='stroke')p.element.vector.paths[pathIndex].strokeGradient=g;else{delete p.design?.gradient;p.element.vector.paths[pathIndex].gradient=g;}continue;}(p.design??={})[paintTarget==='stroke'?'strokeGradient':'gradient']=g;delete p.design.background;if(p.element?.vector)p.element.vector.paths.forEach(path=>path.gradient=null);}
  if(phase==='preview'){gradientPreview=g;sendPatches(next);}else if(phase==='cancel'){gradientPreview=null;sendPatches(getProject().patches[page]||{});}else{gradientPreview=null;updatePatches(next);}
 }
 function paintGradientChange(g,phase='commit'){
  if(!styleGradientDraft){setGradient(g,phase);return;}
  if(localPaintIdentity()!==styleGradientDraft.identity){finishStyleGradient(false);return;}
  // Color/number control commits edit the live draft. Only the window's
  // explicit Apply writes the single existing page edit transaction.
  styleGradientDraft.value=g;
  setGradient(g,'preview');
 }
 const styleGradientActions=document.createElement('div');styleGradientActions.className='style-gradient-actions';styleGradientActions.hidden=true;
 styleGradientActions.innerHTML='<small>实时预览 · 应用后保存到当前对象</small><button type="button" data-style-gradient-cancel>取消</button><button type="button" data-style-gradient-apply>应用</button>';
 function finishStyleGradient(apply,hide=true){
  if(!styleGradientDraft)return;
  const edit=styleGradientDraft,valid=edit.identity===localPaintIdentity();
  styleGradientDraft=null;gradientPreview=null;styleGradientActions.hidden=true;gradientTarget.disabled=false;delete gradientContainer.dataset.styleGradientDraft;
  if(valid&&apply)setGradient(edit.value);else if(page===edit.page)sendPatches(getProject().patches[page]||{});
  gradientEditor.cancelPreview();
  if(hide)layout.show('gradient',false);
  if(page===edit.page&&edit.key===selected[0]){
   command('tool',{tool:'cursor'});edit.anchor?.isConnected&&edit.anchor.focus({preventScroll:true});
  }
 }
 function escapeStyleGradient(e){
  // Repainting the stop strip can replace its focused node. In that case
  // the browser targets body; the transient edit still owns Escape.
  if(e.key!=='Escape'||!root.open||!styleGradientDraft||root.querySelector('.studio-color-dialog[open]')||!root.contains(e.target)&&e.target!==document.body)return;
  e.preventDefault();e.stopImmediatePropagation();finishStyleGradient(false);
 }
 window.addEventListener('keydown',escapeStyleGradient,true);
 styleGradientActions.querySelector('[data-style-gradient-cancel]').onclick=()=>finishStyleGradient(false);
 styleGradientActions.querySelector('[data-style-gradient-apply]').onclick=()=>finishStyleGradient(true);
 const gradientEditor=createGradientEditor(gradientRoot,{get:getGradient,onChange:paintGradientChange,notice:toast,available:()=>localPaintEdit?localPaintValid():sharedStyles?.active||selected.length>0&&!nodes.find(n=>n.key===selected[0])?.locked,dimensions:()=>localPaintEdit?.dimensions|| (activePatch().element?.kind==='snapshot'&&!appearanceLayers?.target&&lastSelectionInfo?.rect?lastSelectionInfo.rect:({w:(appearanceLayers?.target?parseFloat(lastSelectionInfo?.appearance?.find(p=>p.part===appearanceLayers.target)?.css.width):0)||activePatch().design?.width||activePatch().element?.w||bounds?.w||200,h:(appearanceLayers?.target?parseFloat(lastSelectionInfo?.appearance?.find(p=>p.part===appearanceLayers.target)?.css.height):0)||activePatch().design?.height||activePatch().element?.h||bounds?.h||100})),onTool:()=>{if(localPaintEdit){toast('多层背景暂通过渐变面板调整。');return;}command('tool',{tool:'gradient'});command('gradient-view',{gradient:getGradient(),target:paintTarget,path:pathIndex});}});
 const gradientDock=document.createElement('div');
 const revealGradient=document.createElement('button');revealGradient.type='button';revealGradient.textContent='在此窗口编辑渐变';revealGradient.hidden=true;revealGradient.onclick=()=>showGradientPane();
 const gradientContainer=document.createElement('div');gradientDock.append(revealGradient,gradientContainer);gradientContainer.className='gradient-container';const gradientLayerExit=document.createElement('button');gradientLayerExit.type='button';gradientLayerExit.dataset.gradientLayerExit='';gradientLayerExit.hidden=true;gradientLayerExit.onclick=closeLocalPaint;gradientContainer.append(styleGradientActions,gradientLayerExit,gradientTarget,gradientRoot);gradientTarget.onchange=()=>{paintTarget=gradientTarget.value;gradientEditor.render();command('gradient-view',{gradient:getGradient(),target:paintTarget,path:pathIndex});};
 function showGradientPane(avoidSelection=false){
  if(gradientContainer.parentElement!==gradientDock)gradientDock.append(gradientContainer);
  revealGradient.hidden=true;
  if(avoidSelection){
   const rr=lastSelectionInfo?.selector===selected[0]?lastSelectionInfo.rect:null,b=frame.getBoundingClientRect(),s=b.width/(frame.offsetWidth||b.width||1);
   const anchor=rr?{left:b.left+rr.x*s,top:b.top+rr.y*s,right:b.left+(rr.x+rr.w)*s,bottom:b.top+(rr.y+rr.h)*s}:null;
   const bar=root.querySelector('.canvas-taskbar:not([hidden])');
   layout.positionTransientFloat('gradient',{width:348,height:418,anchor,avoid:[bar?.getBoundingClientRect()]});
  }
  layout.show('gradient');gradientEditor.render();
 }
 function gradient(start={x:0,y:.5},end={x:1,y:.5}){const g=structuredClone(getGradient()||defaultGradient());g.start=start;g.end=end;paintGradientChange(g);gradientEditor.render();}
 const imageInput=document.createElement('input');imageInput.id='placed-image-file';imageInput.type='file';imageInput.accept='image/png,image/jpeg,image/gif,image/webp,image/avif';imageInput.multiple=true;imageInput.hidden=true;root.append(imageInput);
 async function uploadImages(files,position=null){const importProject=getProject().id,importPage=page;const center=!position;position??={x:120,y:120};
  for(const [i,file]of Array.from(files).slice(0,10).entries())try{
   if(!(file instanceof File)||file.size>10*1024*1024||!/^image\/(png|jpeg|gif|webp|avif)$/.test(file.type))throw new Error('支持 PNG/JPG/GIF/WebP/AVIF，单张最多 10 MB');
   const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file);}),image=new Image();image.src=data;await image.decode();if(getProject().id!==importProject||page!==importPage)return;
   const id=crypto.randomUUID(),extension={"image/png":'png',"image/jpeg":'jpg',"image/gif":'gif',"image/webp":'webp',"image/avif":'avif'}[file.type],src='assets/studio-'+id+'.'+extension,project=getProject();project.files.push({path:src,data:data.split(',')[1]});try{validateSource(project);}catch(error){project.files.pop();throw error;}
   const w=Math.min(400,image.naturalWidth),h=w*image.naturalHeight/image.naturalWidth;command('add',{element:{kind:'image',id,src,previewSrc:data,x:position.x+i*20,y:position.y+i*20,w,h,naturalWidth:image.naturalWidth,naturalHeight:image.naturalHeight},name:file.name,placement:center?'center':'draw'});
   const option=document.createElement('option');option.value=src;option.textContent=src;$('#source-image').append(option);
  }catch(e){toast(e.message);}
 }
 async function insertAsset(path,position=null){
  try{const project=getProject(),importPage=page,canInsert=()=>ready&&!$('.source-preview')?.inert&&root.dataset.canvasMode!=='test'&&!sharedStyles?.active&&currentEditTarget().structure;
   if($('.source-preview')?.inert)throw Error('先双击画板进入单页，再置入图片。');
   if(!canInsert())throw Error('请先返回可编辑的网页画布');const file=project.files.find(item=>item.path===path),data=rasterAssetURL(file);if(!data)throw Error('该图片素材无法预览或不受支持');
   const image=new Image();image.src=data;await image.decode();if(getProject()!==project||page!==importPage||!canInsert()||project.files.find(item=>item.path===path)!==file)return;
   const w=Math.min(400,image.naturalWidth),h=w*image.naturalHeight/image.naturalWidth;if(!w||!h)throw Error('图片尺寸无效');const id=crypto.randomUUID();
   command('add',{element:{kind:'image',id,src:path,previewSrc:data,x:position?.x??120,y:position?.y??120,w,h,naturalWidth:image.naturalWidth,naturalHeight:image.naturalHeight},name:path.split('/').pop(),placement:position?'draw':'center'});
  }catch(error){toast(error.message);}
 }
 $('#dom-convert-svg').onclick=()=>command('convert-svg');
 $('#dom-add-image').onclick=()=>imageInput.click();imageInput.onchange=()=>{uploadImages(imageInput.files);imageInput.value='';};
 let transformReference=[0,0],lockAspect=false;
 const geometryChange=e=>{const key=e.target.dataset.domProp;if(!key||e.target.disabled||!selected.length||e.target.value.trim()===''||!Number.isFinite(Number(e.target.value)))return;const n=Number(e.target.value),anchor=sharedStyles?.active||appearanceLayers?.target?[0,0]:transformReference;if(key==='scaleX'||key==='scaleY'){if(Math.abs(n)>=.01&&Math.abs(n)<=100)command('geometry',{[key]:n,anchor});else toast('缩放范围为 ±0.01–100，不能为零');}else if(key==='w'||key==='h'){try{command('geometry',{...sizeWithAspect(key,n,bounds,lockAspect),anchor});}catch(error){toast(error.message);}}else command('geometry',{[key]:n,anchor});};root.addEventListener('change',geometryChange);
 function setZoom(value,anchor=null){
  if(viewportControl){if(value===1&&!anchor)viewportControl.actual();else viewportControl.zoom(value-zoom,anchor);zoom=value;return;}
  const viewport=$('.source-preview'),r=frame.getBoundingClientRect(),x=anchor?anchor.x:(viewport.scrollLeft+viewport.clientWidth/2-stage.offsetLeft)/zoom,y=anchor?anchor.y:(viewport.scrollTop+viewport.clientHeight/2-stage.offsetTop)/zoom,old=zoom;zoom=Math.max(.2,Math.min(3,value));
  frame.style.transform=`scale(${zoom})`;const width=parseFloat(frame.style.width)||960;stage.style.width=width*zoom+'px';stage.style.height=1200*zoom+'px';$('#dom-zoom').textContent=Math.round(zoom*100)+'%';viewport.scrollLeft+=(zoom-old)*x;viewport.scrollTop+=(zoom-old)*y;
 }
 let pendingCopy=null;const finishCopy=ok=>{if(!pendingCopy)return;clearTimeout(pendingCopy.timer);const {resolve}=pendingCopy;pendingCopy=null;resolve(ok);};let alignReference='selection';const localAction=action=>{if(action==='frame'||action==='frame-nested'){frameTool.dataset.nested=String(action==='frame-nested');frameTool.click();delete frameTool.dataset.nested;return;}if(['forward','backward','bring-front','send-back'].includes(action)&&moveLayersByCommand(action))return;if(sharedStyles?.active&&['paste','paste-in-place','cut','duplicate','group','ungroup','delete','forward','backward','bring-front','send-back'].includes(action)){toast('这些操作修改网页结构，请在网页标签使用；样式窗口编辑共享CSS');return;}if(appearanceLayers?.target&&action==='delete'){const next=structuredClone(getProject().patches[page]||{});(((next[selected[0]]??={}).appearance??={})[appearanceLayers.target]??={}).hidden=true;updatePatches(next);return;}if(appearanceLayers?.target&&['copy','cut','duplicate','group','ungroup','rename','forward','backward','bring-front','send-back'].includes(action)){toast('请先选择对象整体，再执行图层操作');return;}if(action==='copy'||action==='cut'){finishCopy(false);let resolve;const promise=new Promise(done=>resolve=done),timer=setTimeout(()=>finishCopy(false),2000);pendingCopy={promise,resolve,timer};command(action);return;}if((action==='paste'||action==='paste-in-place')&&pendingCopy){pendingCopy.promise.then(ok=>{if(ok)localAction(action);});return;}if(action.startsWith('align-'))command(action,{reference:alignReference,key:selected.at(-1)});else if(action==='distribute-x'||action==='distribute-y')command('distribute',{axis:action.at(-1),gap:$('#distribution-gap-mode').checked?Number($('#distribution-gap').value):undefined});else if(action==='rename')beginLayerRename(selected.at(-1));else if(action==='paste'||action==='paste-in-place'){if(layerClipboard){const payload=structuredClone(layerClipboard),project=getProject(),previousFiles=[...getProject().files],remap=new Map();for(const asset of payload.assets||[]){const existing=project.files.find(f=>f.path===asset.path);let path=asset.path;if(existing&&existing.data!==asset.data)path='assets/pasted-'+crypto.randomUUID()+'-'+asset.path.split('/').at(-1);if(!existing||path!==asset.path)project.files.push({...asset,path});remap.set(asset.path,path);}const rewrite=n=>{if(n.backgroundSrc){const path=decodeURIComponent(n.backgroundSrc.replace(/^\//,'').split(/[?#]/)[0]);if(remap.has(path))n.backgroundSrc='/'+remap.get(path);}if(n.attrs?.src){const path=decodeURIComponent(n.attrs.src.replace(/^\//,'').split(/[?#]/)[0]);if(remap.has(path))n.attrs.src='/'+remap.get(path);}n.children?.forEach(rewrite);};for(const p of Object.values(payload.patches)){if(p.element?.src&&remap.has(p.element.src))p.element.src=remap.get(p.element.src);if(p.element?.imageFill&&remap.has(p.element.imageFill.src))p.element.imageFill.src=remap.get(p.element.imageFill.src);for(const variant of Object.values(p.variants||{}))if(variant.imageFill&&remap.has(variant.imageFill.src))variant.imageFill.src=remap.get(variant.imageFill.src);if(p.element?.snapshot)rewrite(p.element.snapshot);}delete payload.assets;try{validateSource(project);}catch(error){project.files=previousFiles;toast(error.message);return;}command(action,{payload});}else toast('先复制一个图层');}else if(action==='save')$('#source-save').click();else if(action==='undo')$('#source-undo').click();else if(action==='redo')$('#source-redo').click();else if(action==='fit')fitCurrentDocument();else if(action==='actual')viewportControl?.actual();else if(action==='zoom-in'||action==='zoom-out')viewportControl?.zoom(action==='zoom-in'?.1:-.1);else command(action);};
 const editMenu=document.createElement('details');editMenu.className='ws-window-menu';editMenu.dataset.editMenu='';editMenu.innerHTML='<summary>编辑</summary><div class="ws-window-list">'+[['undo','撤销 · Ctrl Z'],['redo','重做 · Ctrl Shift Z'],['cut','剪切 · Ctrl X'],['copy','复制 · Ctrl C'],['paste','粘贴 · Ctrl V'],['paste-in-place','原位粘贴 · Ctrl Shift V'],['duplicate','复制图层 · Ctrl J'],['group','编组 · Ctrl G'],['ungroup','取消编组 · Ctrl Shift G'],['rename','重命名 · F2'],['bring-front','置于顶层 · Ctrl Shift ]'],['send-back','置于底层 · Ctrl Shift [']].map(([action,label])=>'<button data-dom-action="'+action+'">'+label+'</button>').join('')+'</div>';$('.source-header').append(editMenu);editMenu.addEventListener('click',e=>{if(e.target.closest('button'))editMenu.open=false;});
 $('#source-save').onclick=()=>command('save');
 root.addEventListener('click',click);function click(e){const b=e.target.closest('[data-dom-action]');if(b)localAction(b.dataset.domAction);}
 const alignBar=document.createElement('div');alignBar.className='context-toolbar';const paths={'align-left':'M4 3v18M7 7h12v3H7zM7 14h8v3H7z','align-center':'M12 3v18M4 7h16v3H4zM7 14h10v3H7z','align-right':'M20 3v18M4 7h13v3H4zM8 14h9v3H8z','align-top':'M3 4h18M7 7h3v13H7zM14 7h3v8h-3z','align-middle':'M3 12h18M7 4h3v16H7zM14 7h3v10h-3z','align-bottom':'M3 20h18M7 4h3v13H7zM14 8h3v9h-3z'};alignBar.innerHTML='<span>对齐</span><div class="alignment-buttons">'+[['align-left','左对齐'],['align-center','水平居中'],['align-right','右对齐'],['align-top','顶对齐'],['align-middle','垂直居中'],['align-bottom','底对齐']].map(([action,label])=>'<button data-dom-action="'+action+'" aria-label="'+label+'" title="'+label+'"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.3"><path d="'+paths[action]+'"/></svg></button>').join('')+'</div><span>参照</span><div class="alignment-reference"><button data-align-reference="selection" aria-pressed="true">所选对象</button><button data-align-reference="canvas" aria-pressed="false">画布</button></div><span class="context-hint">数字旁的双箭头可左右拖动</span>';const objectActions=document.createElement('div');objectActions.className='context-object-actions';$('#dom-add-image').textContent='置入图片';$('#dom-convert-svg').textContent='编辑 SVG 路径';$('#dom-add-image').classList.add('tool-primary');imageTool.replaceWith($('#dom-add-image'));objectActions.append($('#dom-convert-svg'));const resizeOptions=document.createElement('div');resizeOptions.className='resize-options';resizeOptions.innerHTML='<span>尺寸</span><button data-resize-mode="bounds" aria-pressed="true" title="改变容器边界，保留内部文字和图片比例">调整尺寸</button><button data-resize-mode="content" aria-pressed="false" title="将对象和内容一起缩放">缩放整体</button>';alignBar.insertBefore(resizeOptions,alignBar.querySelector('.context-hint'));resizeOptions.onclick=e=>{const button=e.target.closest('[data-resize-mode]');if(button){command('resize-mode',{mode:button.dataset.resizeMode});for(const b of resizeOptions.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===button));}};alignBar.insertBefore(objectActions,alignBar.querySelector('.context-hint'));$('.source-center').prepend(alignBar);alignBar.onclick=e=>{const ref=e.target.closest('[data-align-reference]');if(ref){alignReference=ref.dataset.alignReference;for(const b of alignBar.querySelectorAll('[data-align-reference]'))b.setAttribute('aria-pressed',String(b===ref));}};geometry.querySelectorAll('[data-dom-action^="align-"]').forEach(b=>b.remove());
 alignBar.querySelector('.alignment-reference').insertAdjacentHTML('beforeend','<button data-align-reference="key" title="以最后选中的对象为基准">关键对象</button>');const distribution=document.createElement('div');distribution.className='distribution-controls';distribution.innerHTML='<button data-dom-action="distribute-x" title="保持两端对象，均分中间空隙">水平等距</button><button data-dom-action="distribute-y">垂直等距</button><label><input id="distribution-gap-mode" type="checkbox">指定间距</label><label><input id="distribution-gap" aria-label="对象分布间距" type="number" value="16" min="-1000" max="10000">px</label>';alignBar.append(distribution);
 const docTabs=document.createElement('nav');docTabs.className='object-doc-tabs';$('.source-layout').before(docTabs);let scopeKey=null,scopeTabs=[{key:null,name:'网页'}];const scopeViews=new Map();
 function tabs(){docTabs.replaceChildren();for(const item of scopeTabs){const b=document.createElement('button');b.textContent=item.name;b.className=item.key===scopeKey?'active':'';b.onclick=()=>command('scope',{key:item.key});docTabs.append(b);}if(scopeKey){const status=document.createElement('span');status.className='scope-status';status.textContent='正在编辑内部';const back=document.createElement('button');back.className='scope-back';back.textContent='返回上一层';back.onclick=()=>command('scope',{key:scopeTabs.at(-2)?.key||null});docTabs.append(status,back);}}
 const structureToggle=document.createElement('label');structureToggle.className='structure-option';structureToggle.innerHTML='<input id="dom-structure" type="checkbox"> 显示原始网页结构';fileContents.append(structureToggle);
 const labels=document.createElement('div');labels.className='layer-label-palette';labels.setAttribute('aria-label','图层颜色标签');for(const [name,color]of [['无标签',''],['红色','#db7878'],['橙色','#ddaa68'],['黄色','#d4cb6f'],['绿色','#80b58a'],['蓝色','#7d9ecf'],['紫色','#ae87c9']]){const b=document.createElement('button');b.title=name;b.setAttribute('aria-label',name);b.dataset.layerColor=color;b.style.setProperty('--label-color',color||'#555');b.onclick=()=>command('label',{color});labels.append(b);}files.prepend(labels);
 $('#dom-structure').onchange=e=>command('structure',{raw:e.target.checked});
 let selectionAnchor=null,layerEffectTicket=0,pendingLayerEffects=null,pendingLayerMenu=null;tabs();
 const layerList=$('#dom-layers');layerList.setAttribute('role','tree');layerList.setAttribute('aria-label','当前页面图层');layerList.setAttribute('aria-multiselectable','true');
 const layerMenu=document.createElement('div');layerMenu.className='v3-command-list v10-object-menu';
 layerMenu.dataset.v10ContextMenu='';layerMenu.setAttribute('popover','auto');layerMenu.setAttribute('role','group');
 layerMenu.setAttribute('aria-label','对象命令');root.append(layerMenu);
 let menuAnchor=null;
 function closeV10Menu(){if(layerMenu.matches(':popover-open'))layerMenu.hidePopover();menuAnchor?.focus({preventScroll:true});}
 layerMenu.addEventListener('toggle',event=>{command('host-context-menu',{open:event.newState==='open'});});
 function escapeV10Menu(event){if(event.key==='Escape'&&layerMenu.matches(':popover-open')){
  event.preventDefault();event.stopImmediatePropagation();closeV10Menu();
 }}
 window.addEventListener('keydown',escapeV10Menu,true);
 layerMenu.addEventListener('keydown',event=>{
  const items=[...layerMenu.querySelectorAll('button:not(:disabled)')],index=items.indexOf(document.activeElement);
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();layerMenu.hidePopover();menuAnchor?.focus({preventScroll:true});}
  if(['ArrowDown','ArrowUp'].includes(event.key)&&items.length){event.preventDefault();event.stopPropagation();items[(index+(event.key==='ArrowDown'?1:items.length-1))%items.length]?.focus();}
 });
 function showLayerMenu(key,x,y,anchor){
  if(!ready||root.dataset.workspaceMode==='preview')return;
  if(layerMenu.matches(':popover-open'))layerMenu.hidePopover();
  menuAnchor=anchor;layerMenu.dataset.targetKey=key||'';
  const node=key&&nodeByKey.get(key);
  const heading=document.createElement('b');heading.textContent=node?.name||lastSelectionInfo?.selector===key&&lastSelectionInfo.name||'画布';
  layerMenu.replaceChildren(heading);
  const entries=key?[
   ['外观',()=>{layout.show('properties');setCategory('appearance');}],
   ['图层效果',()=>openProfessional('layer-effects')],
   ['复制图层',()=>localAction('duplicate')],
   ['重命名',()=>beginLayerRename(key)],
   [node?.locked?'解锁图层':'锁定图层',()=>command('locked',{key,value:!node?.locked})]
  ]:[
   ['画框',()=>root.querySelector('#dom-frame-tool')?.click()],
   ['插入矩形',()=>command('insert-quick',{kind:'rect'})],
   [root.dataset.originalViewKey?'适应原版':'适应画布',fitCurrentDocument]
  ];
  for(const [label,run] of entries){const b=document.createElement('button');b.type='button';b.textContent=label;
   if(key&&node?.locked&&label!=='解锁图层')b.disabled=true;
   b.onclick=()=>{layerMenu.hidePopover();if(!key||selected.length===1&&selected[0]===key)run();};layerMenu.append(b);
  }
  layerMenu.style.left='0px';layerMenu.style.top='0px';layerMenu.showPopover();
  layerMenu.style.left=Math.max(6,Math.min(x,innerWidth-layerMenu.offsetWidth-6))+'px';
  layerMenu.style.top=Math.max(6,Math.min(y,innerHeight-layerMenu.offsetHeight-6))+'px';
  layerMenu.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
  requestAnimationFrame(()=>{if(layerMenu.matches(':popover-open')&&!layerMenu.contains(document.activeElement))layerMenu.querySelector('button:not(:disabled)')?.focus({preventScroll:true});});
 }
 function requestLayerMenu(event,button){
  if(!button||root.dataset.workspaceMode==='preview')return;
  event.preventDefault();event.stopPropagation();
  const {left,bottom}=button.getBoundingClientRect(),key=button.dataset.domSelect;
  const x=event.type==='contextmenu'&&event.clientX?event.clientX:left+8;
  const y=event.type==='contextmenu'&&event.clientY?event.clientY:bottom;
  if(appearanceLayers?.target)appearanceLayers.leave();
  pendingLayerMenu={key,x,y,button,page,id:getProject().id,ticket:++layerEffectTicket};
  command('select',{key,selectionTicket:layerEffectTicket});
 }
 layerList.addEventListener('contextmenu',event=>{
  if(event.target.closest('input,textarea,[contenteditable=true]'))return;
  requestLayerMenu(event,event.target.closest('[data-dom-select]'));
 });
 layerList.addEventListener('keydown',event=>{
  if(event.key==='ContextMenu'||event.shiftKey&&event.key==='F10')requestLayerMenu(event,event.target.closest('[data-dom-select]'));
 });
 function beginLayerRename(key){
  if(!key||sharedStyles?.active||nodes.find(node=>node.key===key)?.locked)return;
  const row=layerRows.get(key),button=row?.querySelector('[data-dom-select]'),name=button?.querySelector('.layer-name');
  if(!name||row.querySelector('[data-layer-rename]'))return;
  const input=document.createElement('input');input.dataset.layerRename='';input.setAttribute('aria-label','图层名称');input.maxLength=100;input.value=name.textContent;
  button.hidden=true;button.after(input);
  const finish=apply=>{
   if(!input.isConnected)return;
   const value=input.value.trim();input.onblur=null;input.remove();button.hidden=false;
   if(apply&&value&&value!==name.textContent)command('rename',{key,name:value});
  };
  input.onblur=()=>finish(true);
  input.onkeydown=e=>{if(!['Enter','Escape'].includes(e.key))return;e.preventDefault();e.stopPropagation();finish(e.key==='Enter');button.focus({preventScroll:true});};
  input.focus({preventScroll:true});input.select();
 }
 layerList.ondblclick=e=>{
  const button=e.target.closest('[data-dom-select]');if(!button)return;
  const key=button.dataset.domSelect,node=nodes.find(item=>item.key===key);
  if(root.dataset.masterDocument==='true'&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){
   if(appearanceLayers?.target)appearanceLayers.leave();
   pendingLayerEffects={key,page,documentId:getProject().id,ticket:++layerEffectTicket};
   // Selection is acknowledged by the iframe before moving editable controls.
   command('select',{key,selectionTicket:layerEffectTicket});
   return;
  }
  if(e.target.closest('.layer-name'))beginLayerRename(key);
  else if(e.target.closest('.layer-object-icon')){
   const project=getProject(),ref=project.patches[page]?.[key]?.componentRef;
   if(ref&&project.components?.some(item=>item.id===ref.masterId))openMaster(ref.masterId);
   else if((node?.smart||node?.container)&&node.tag!=='svg')command('scope',{key});
  }
 };
 layerList.addEventListener('keydown',e=>{
  const button=e.target.closest('[data-dom-select]');if(!button||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  const row=button.closest('[data-dom-layer]'),key=row.dataset.domLayer;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   const toggle=row.querySelector('[data-dom-collapse]');
   if(!toggle.disabled&&collapsed.has(key)===(e.key==='ArrowRight')){toggle.click();layerRows.get(key)?.querySelector('[data-dom-select]').focus();}
   else if(e.key==='ArrowLeft')layerRows.get(nodes.find(node=>node.key===key)?.parent)?.querySelector('[data-dom-select]').focus();
  }else{const rows=[...layerRows.values()],index=rows.indexOf(row),i=e.key==='Home'?0:e.key==='End'?rows.length-1:index+(e.key==='ArrowUp'?-1:1);rows[i]?.querySelector('[data-dom-select]').focus();}
  e.preventDefault();
 });
 $('#dom-layer-search').oninput=renderLayers;
 root.addEventListener('click',event=>{if(event.target.closest('[data-source-mode=layers]'))queueMicrotask(renderLayers);});
 function revealSelection(){if(!pendingReveal)return;let complete=true;for(const key of selected){if(!nodeByKey.has(key)){complete=false;continue;}let parent=nodeByKey.get(key)?.parent;const seen=new Set();while(parent&&!seen.has(parent)){seen.add(parent);collapsed.delete(parent);parent=nodeByKey.get(parent)?.parent;}}if(complete)pendingReveal=false;}
 let refreshGroupMove=()=>{},refreshContainerMove=()=>{};
 let layerRows=new Map(),highlighted=new Set(),layerRender=null;
 function renderLayers(){
  const list=$('#dom-layers');if(!list||draggingLayer||list.querySelector('[data-layer-rename]'))return;
  list.toggleAttribute('data-many-layers',nodes.length>=300);
  const query=$('#dom-layer-search').value.trim().toLowerCase(),selection=new Set(selected);
  const role=node=>node.nodeType===3||node.textContentLayer?'文字':node.tag==='img'?'图片':node.tag==='svg'?'图形':/^h[1-6]$/.test(node.tag||'')?'标题':node.tag==='p'?'段落':node.tag==='a'?'链接':node.tag==='button'?'按钮':node.tag==='group'?'编组':'容器';
  const layerGlyph=node=>node.smart?'smart':node.tag==='group'?'folder':node.nodeType===3||node.textContentLayer?'type':node.tag==='img'?'image':node.tag==='path'?'bezier':node.container?'container':/^h[1-6]$/.test(node.tag||'')?'heading':'box';
  const searchWords=query.split(/\s+/);
  const matchesQuery=node=>searchWords.every(word=>(node.name+' '+role(node)).toLowerCase().includes(word));
  const masks=getProject().patches[page]||{};
  const shape=JSON.stringify([query,[...collapsed],query?selected:[],Object.entries(masks).filter(([,patch])=>patch.visualMask).map(([key,patch])=>[key,patch.visualMask])]);
  if(layerRender?.nodes!==nodes||layerRender.shape!==shape){
   const byParent=new Map(),seen=new Set(),byKey=nodeByKey;
   for(const n of nodes){const parent=byKey.has(n.parent)?n.parent:null;(byParent.get(parent)||byParent.set(parent,[]).get(parent)).push(n);}
   for(const [parent,children] of byParent)byParent.set(parent,orderLayerSiblings(children,byKey.get(parent)));
  const matches=new Map();function hasMatch(key,visited=new Set()){if(matches.has(key))return matches.get(key);if(visited.has(key))return false;visited.add(key);const found=(byParent.get(key)||[]).some(n=>matchesQuery(n)||selection.has(n.key)||hasMatch(n.key,new Set(visited)));matches.set(key,found);return found;}
  const output=[];
  function rows(parent=null,depth=0){for(const n of byParent.get(parent)||[]){if(seen.has(n.key))continue;seen.add(n.key);const children=byParent.get(n.key)?.length,show=!query||matchesQuery(n)||selection.has(n.key)||hasMatch(n.key);if(show)output.push(`<div class="dom-layer ${n.hidden?'muted':''}" style="--layer-depth:${Math.min(depth,12)};${n.label?'border-left:3px solid '+esc(n.label):''}" draggable="true" role="treeitem" aria-level="${depth+1}" aria-selected="false" ${children?'aria-expanded="'+String(!collapsed.has(n.key)||!!query)+'"':''} data-dom-layer="${esc(n.key)}" ${n.label?'data-layer-label="'+esc(n.label)+'"':''}><button data-dom-collapse="${esc(n.key)}" aria-label="${collapsed.has(n.key)?'展开':'折叠'}子图层" ${children?'':'disabled'}>${children?icon(collapsed.has(n.key)?'chevron':'down',10):''}</button><button data-dom-select="${esc(n.key)}" title="${esc(n.name+' · '+role(n))}">${'<span class="layer-object-icon '+((n.smart||n.container)?'is-openable':'')+'" title="'+((n.smart||n.container&&n.tag!=='svg')?'双击缩略图打开对象':'图层')+'">'+(n.thumbnail?'<img class="layer-thumbnail" alt="" src="'+esc(n.thumbnail)+'">':icon(layerGlyph(n),14))+((n.smart||n.container&&n.tag!=='svg')?'<i>'+icon('smart',9)+'</i>':'')+'</span>'}<span class="layer-name">${esc(n.name)}</span><em class="layer-role">${role(n)}</em></button>${masks[n.key]?.visualMask?'<button type="button" class="layer-mask-preview" data-visual-mask="'+esc(n.key)+'" aria-label="编辑蒙版" title="编辑蒙版"><img alt="" src="'+esc(visualMaskImage(resolveVisualMask(masks[n.key].visualMask,masks)))+'"></button>':''}<button data-dom-hidden="${esc(n.key)}" aria-label="${n.hidden?'显示':'隐藏'}图层" aria-pressed="${!!n.hidden}">${icon(n.hidden?'eyeOff':'eye',14)}</button><button data-dom-lock="${esc(n.key)}" aria-label="${n.locked?'解锁':'锁定'}图层" aria-pressed="${!!n.locked}">${icon(n.locked?'lock':'unlock',14)}</button></div>`);if(!collapsed.has(n.key)||query)rows(n.key,depth+1);}}
   rows();
   let html;
   if(output.length<300)html=output.join('');
   else{
    // Keep every row addressable for search, focus and drag, but let distant
    // spans skip layout as a group rather than laying out every row wrapper.
    const chunks=[];
    for(let i=0;i<output.length;i+=40){
     const chunk=output.slice(i,i+40);
     chunks.push('<div role="presentation" class="dom-layer-chunk" style="--layer-count:'+chunk.length+'">'+chunk.join('')+'</div>');
    }
    html=chunks.join('');
   }
   const top=list.scrollTop,focused=document.activeElement.closest('[data-dom-layer]')?.dataset.domLayer;

   if(list._rendered!==html){
    list.innerHTML=html;list._rendered=html;list.scrollTop=top;
    layerRows=new Map([...list.querySelectorAll('[data-dom-layer]')].map(row=>[row.dataset.domLayer,row]));
    highlighted=new Set();
    if(focused)layerRows.get(focused)?.querySelector('[data-dom-select]').focus({preventScroll:true});
   }
   layerRender={nodes,shape};
  }
  for(const key of highlighted)if(!selection.has(key)){const row=layerRows.get(key);row?.classList.remove('selected');row?.setAttribute('aria-selected','false');row?.querySelector('[data-dom-select]')?.setAttribute('aria-pressed','false');}
  for(const key of selection){const row=layerRows.get(key);row?.classList.add('selected');row?.setAttribute('aria-selected','true');row?.querySelector('[data-dom-select]')?.setAttribute('aria-pressed','true');}
  highlighted=selection;
  $('#dom-layer-count').textContent=nodes.length+' 个';refreshGroupMove();refreshContainerMove();
  if(pendingLayerFocus){
   const row=layerRows.get(selected.at(-1));
   if(row&&list.getClientRects().length){const r=row.getBoundingClientRect(),v=list.getBoundingClientRect();if(r.top<v.top)list.scrollTop-=v.top-r.top;else if(r.bottom>v.bottom)list.scrollTop+=r.bottom-v.bottom;pendingLayerFocus=false;}
  }
 }

 let draggingLayer=null,dropRow=null;
 const clearDrop=()=>{
  if(!dropRow)return;
  dropRow.classList.remove('drop-before','drop-after','drop-inside');delete dropRow.dataset.dropMode;delete dropRow.dataset.dropLabel;
  dropRow=null;
 };
 const finishLayerDrag=()=>{draggingLayer=null;clearDrop();renderLayers();};
 layerList.ondragstart=e=>{
  const row=e.target.closest('[data-dom-layer]'),key=row?.dataset.domLayer;
  if(!key||e.target.closest('input')||sharedStyles?.active||appearanceLayers?.target){e.preventDefault();return;}
  const keys=selected.includes(key)?[...selected]:[key],patches=getProject().patches?.[page]||{};
  if(keys.some(item=>nodes.find(node=>node.key===item)?.locked)){e.preventDefault();return;}
  draggingLayer={key,keys,destinations:layerDropDestinations(nodes,patches,keys),canPlace:keys.every(item=>canPlaceNativeDOM(nodes,patches,item)),last:null};
  e.dataTransfer.setData('text/studio-dom-layer',key);e.dataTransfer.effectAllowed='move';
 };
 layerList.ondragover=e=>{
  const row=e.target.closest('[data-dom-layer]');
  if(!draggingLayer||!row)return;
  e.preventDefault();
  const rect=row.getBoundingClientRect(),ratio=(e.clientY-rect.top)/rect.height,target=row.dataset.domLayer;
  const drag=draggingLayer,isFolder=nodes.find(node=>node.key===target)?.tag==='group';
  const zone=ratio>.25&&ratio<.75&&(isFolder||drag.destinations.has(target))?'inside':ratio<.5?'before':'after';
  const local=viewportControl.size().local,signature=target+'|'+zone+'|'+local;
  if(drag.last?.signature!==signature){
   clearDrop();
   const plan=planLayerDrop({nodes,keys:drag.keys,target,zone,local,destinations:drag.destinations,canPlace:drag.canPlace});
   drag.last={signature,target,plan};
   if(plan){
    dropRow=row;
    row.dataset.dropMode=plan.mode;row.dataset.dropLabel=(zone==='inside'?'放入此层':zone==='before'?'放在上方':'放在下方')+(plan.placement?' · 所有宽度':'');
    row.classList.add(zone==='inside'?'drop-inside':'drop-'+zone);
   }
  }
  e.dataTransfer.dropEffect=drag.last.plan?'move':'none';
 };
 layerList.ondragleave=e=>{if(draggingLayer&&!layerList.contains(e.relatedTarget)){clearDrop();draggingLayer.last=null;}};
 layerList.ondragend=finishLayerDrag;
 layerList.ondrop=e=>{
  if(!draggingLayer)return;
  e.preventDefault();
  const {key,keys,last}=draggingLayer,plan=last?.plan;
  const source=e.dataTransfer.getData('text/studio-dom-layer'),target=e.target.closest('[data-dom-layer]')?.dataset.domLayer;
  finishLayerDrag();
  if(source!==key||target!==last?.target||!plan)return;
  if(plan.mode==='inside-dom'||plan.placement){
   if(moveNative(keys,plan.target,plan.placement))command('select-keys',{keys});
  }else command('reorder',{key,keys,target:plan.target,mode:plan.mode});
 };
 function moveLayersByCommand(action){
  if(!selected.length||sharedStyles?.active||appearanceLayers?.target)return false;
  const byKey=new Map(nodes.map(node=>[node.key,node])),sources=selected.map(key=>byKey.get(key));
  const flowing=node=>isFlowLayer(node)&&byKey.get(node.parent)?.tag!=='group';
  if(!sources.every(flowing))return false;
  const parent=sources[0].domParentKey;
  if(sources.some(node=>node.domParentKey!==parent)){toast('请先选择同一区域中的图层');return true;}
  const siblings=nodes.filter(node=>node.domParentKey===parent&&flowing(node)).sort((a,b)=>a.domIndex-b.domIndex);
  const first=Math.min(...sources.map(node=>node.domIndex)),last=Math.max(...sources.map(node=>node.domIndex));
  const direction=['forward','bring-front'].includes(action)?'before':'after';
  const candidates=siblings.filter(node=>direction==='before'?node.domIndex<first:node.domIndex>last);
  const target=direction==='before'?(action==='bring-front'?candidates[0]:candidates.at(-1)):(action==='send-back'?candidates.at(-1):candidates[0]);
  if(!target)return true;
  const patches=getProject().patches?.[page]||{};
  const plan=planLayerDrop({nodes,keys:selected,target:target.key,zone:direction,local:viewportControl.size().local,destinations:new Set(),canPlace:selected.every(key=>canPlaceNativeDOM(nodes,patches,key))});
  if(!plan?.placement)toast('当前图层不能在此宽度或结构中安全排序');else moveNative(selected,plan.target,plan.placement);
  return true;
 }
 const escapeLayerDrag=e=>{
  if(e.key!=='Escape'||!draggingLayer)return;
  e.preventDefault();e.stopImmediatePropagation();finishLayerDrag();
 };
 document.addEventListener('keydown',escapeLayerDrag,true);
 layerList.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.visualMask){openVisualMask(b.dataset.visualMask);return;}
  const {domSelect,domHidden,domLock,domCollapse}=b.dataset,key=domSelect||domHidden||domLock||domCollapse;
  if(!key)return;
  if(domCollapse){collapsed.has(key)?collapsed.delete(key):collapsed.add(key);renderLayers();return;}
  if(domHidden||domLock){const node=nodes.find(item=>item.key===key);command(domHidden?'hidden':'locked',{key,value:domHidden?!node?.hidden:!node?.locked});return;}
  if(pendingLayerEffects?.key!==key)pendingLayerEffects=null;
  if(pendingLayerMenu?.key!==key)pendingLayerMenu=null;
  if(appearanceLayers?.target)appearanceLayers.leave();
  const visible=[...layerRows.keys()],a=visible.indexOf(selectionAnchor),z=visible.indexOf(key);
  if(e.shiftKey&&a>=0&&z>=0)command('select-keys',{keys:visible.slice(Math.min(a,z),Math.max(a,z)+1)});
  else{command('select',{key,add:e.ctrlKey||e.metaKey});selectionAnchor=key;}
 };
 const keydown=e=>{if(e.key==='Escape'&&layerMenu.matches(':popover-open')){e.preventDefault();e.stopImmediatePropagation();layerMenu.hidePopover();menuAnchor?.focus({preventScroll:true});return;}if(root.hasAttribute('data-artboard-active'))return;if(e.target.closest('button[data-category]')&&e.target.closest('.inspector-category-tabs,.inspector-professional-rail')&&(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','Enter',' ','ContextMenu'].includes(e.key)||e.key==='F10'&&e.shiftKey))return;if(e.target.closest('[data-exact-value],[data-size-constraint-value]')&&['Enter','Escape'].includes(e.key))return;if(e.key==='Escape'&&e.target.closest('.canvas-layout-settings[open]'))return;if(e.target.closest('.canvas-task-grip')&&(e.key.startsWith('Arrow')||e.key==='Escape'))return;if(e.target.closest('.project-document-strip')&&(['Enter',' ','Escape'].includes(e.key)||e.altKey&&['ArrowLeft','ArrowRight'].includes(e.key)))return;if(e.target.closest('.artboard-overview,[data-artboard-overview]')&&['Enter',' ','Escape'].includes(e.key))return;if(e.target.closest('.artboard-move')&&e.key.startsWith('Arrow'))return;if(root.querySelector('.quick-appearance-palette:not([hidden])'))return;if(e.key==='Escape'&&rail.querySelector(':popover-open'))return;if(e.target.closest('.tool-family')&&['ArrowDown','ArrowUp','ContextMenu','F10'].includes(e.key))return;if(e.key==='Escape'){const split=root.querySelector('.quick-frame-split[open]');if(split){e.preventDefault();e.stopImmediatePropagation();split.open=false;split.firstElementChild.focus();command('frame-split-preview');return;}}if(e.target.closest('[data-layer-rename],.layer-context-menu,.v10-object-menu')||e.target.closest('[data-dom-select]')&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','Enter',' '].includes(e.key)||e.target.closest('.guided-creation,.creation-region-review,.viewport-edge')||root.querySelector('.studio-palette:not([hidden])'))return;if(designerHelp?.handleKey(e))return;if(e.target.closest('summary,.source-inspector button,.professional-inspector button,.left-paths button,.coach-resume')&&['Enter',' '].includes(e.key))return;if(sharedStyles?.handleKey?.(e))return;if(e.target.closest('[role=tab]')&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;if(document.activeElement?.closest('dialog')&&document.activeElement.closest('dialog')!==root)return;if(e.key==='Escape'&&root.querySelector('.ws-window-menu[open]')){root.querySelector('.ws-window-menu[open]').open=false;e.preventDefault();e.stopImmediatePropagation();return;}if(!root.open||e.target.closest('[role=separator]'))return;if(gradientEditor.keydown(e)){e.preventDefault();e.stopImmediatePropagation();return;}const action=shortcutAction(e),input=e.target.closest('textarea,input:not([type=checkbox]):not([type=range]):not([type=color]):not([type=button]):not([type=file]):not([type=hidden]),[contenteditable=true]');if(input){if(action==='cancel'){e.preventDefault();e.stopImmediatePropagation();if(input.type==='number'&&focusValues.has(input)){cancelingInputs.add(input);input.value=focusValues.get(input);input.removeAttribute('aria-invalid');input.blur();cancelingInputs.delete(input);}else{input.blur();command('cancel');}return;}if(action==='save'){e.preventDefault();e.stopImmediatePropagation();input.blur();if(input.id==='source-code'){$('#source-save').click();}else{if(['source-text','source-class','source-color','source-background','source-image'].includes(input.id))$('#source-apply-element').click();$('#source-save').click();}}return;}if(!action||e.target.matches('select')&&!e.ctrlKey&&!e.metaKey)return;e.preventDefault();e.stopImmediatePropagation();if(action==='space'){command('space',{active:true});return;}if(['cursor','hand','zoom','text','rect','pen','path','gradient'].includes(action))command('tool',{tool:action});else localAction(action);};document.addEventListener('keydown',keydown,true);
 const keyup=e=>{if(root.open&&e.code==='Space')command('space',{active:false});};document.addEventListener('keyup',keyup,true);
 const moveDisclosure=document.createElement('details');moveDisclosure.className='layer-move-disclosure';moveDisclosure.innerHTML='<summary>移入其他组或区域</summary>';layerList.after(moveDisclosure);
 const groupMove=document.createElement('div');groupMove.className='layer-move-controls';groupMove.innerHTML='<label for="dom-move-group-target">移动选中图层至组</label><select id="dom-move-group-target" aria-label="选择目标图层组" disabled><option value="">请先选择单个图层</option></select><button type="button" id="dom-move-group-apply" disabled>移动</button>';
 moveDisclosure.append(groupMove);
 const groupSelect=groupMove.querySelector('select'),groupApply=groupMove.querySelector('button');
 refreshGroupMove=()=>{
  const choices=validGroupDestinations(nodes,selected),was=groupSelect.value;
  groupSelect.replaceChildren();
  const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent=selected.length!==1?'先选中一个图层':choices.length?'选择目标组':'没有可用的目标组';groupSelect.append(placeholder);
  for(const item of choices){const option=document.createElement('option');option.value=item.key;option.textContent=item.name;groupSelect.append(option);}
  groupSelect.value=choices.some(item=>item.key===was)?was:'';
  groupSelect.disabled=!choices.length;
  groupApply.disabled=!groupSelect.value;
  groupMove.hidden=!choices.length;
 };
 groupSelect.addEventListener('change',()=>{groupApply.disabled=!groupSelect.value;});
 groupApply.onclick=()=>{
  const [key]=selected,target=groupSelect.value;
  if(!target||!validGroupDestinations(nodes,selected).some(item=>item.key===target)){
   toast('目标组已变化，请重新选择');refreshGroupMove();return;
  }
  command('reparent',{key,target});
 };
 refreshGroupMove();
 const nativeMove=document.createElement('div');nativeMove.className='layer-move-controls layer-native-controls';
 nativeMove.innerHTML='<label for="dom-move-native-target">移入页面区域</label><select id="dom-move-native-target" aria-label="选择页面区域" disabled><option value="">先选择新增的布局容器</option></select><button type="button" id="dom-move-native-apply" disabled>移动</button><p>所有宽度都会按目标区域重新排列。</p>';
 groupMove.after(nativeMove);
 const nativeSelect=nativeMove.querySelector('select'),nativeApply=nativeMove.querySelector('button');
 let nativeMoveTicket=0,nativeMoveReady=false;
 moveDisclosure.addEventListener('toggle',()=>{if(moveDisclosure.open)refreshContainerMove();});
 refreshContainerMove=()=>{
  const choices=nativeDOMDestinations(nodes,getProject().patches?.[page]||{},selected),was=nativeSelect.value;
  nativeMove.hidden=!choices.length;
  if(!nativeMoveReady||!moveDisclosure.open&&nodes.length>150){
   nativeSelect.disabled=nativeApply.disabled=true;
   return;
  }
  nativeSelect.replaceChildren();
  const placeholder=document.createElement('option');placeholder.value='';
  placeholder.textContent=choices.length?'选择目标区域':'没有可用的目标区域';
  nativeSelect.append(placeholder);
  for(const item of choices){const option=document.createElement('option');option.value=item.key;option.textContent=item.name;nativeSelect.append(option);}
  nativeSelect.value=choices.some(item=>item.key===was)?was:'';
  nativeSelect.disabled=!choices.length||!!sharedStyles?.active||!!appearanceLayers?.target;
  nativeApply.disabled=!nativeSelect.value||nativeSelect.disabled;
 };
 const moveNative=(key,target,placement=null)=>{
  const keys=Array.isArray(key)?key:[key];
  if(sharedStyles?.active||appearanceLayers?.target){toast('请先退出共享样式或独立外观编辑');return;}
  try{
   const project=getProject(),patches=project.patches?.[page]||{};
   if(viewportControl.size().local)throw Error('HTML 结构会影响所有宽度，请先关闭「仅当前宽度档」');
   if(placement){
    if(!Array.isArray(placement.order)||placement.order.length>1000)throw Error('插入位置无效');
    const authored=project.editorBindings?.[page]?.html;
    if(!authored)throw Error('当前页面的源节点绑定不可用，请重新加载页面');
    const base=new DOMParser().parseFromString(authored,'text/html');
    if([target,...placement.order].some(address=>!patches[address]?.element&&base.querySelectorAll(address).length!==1))
     throw Error('插入范围包含脚本生成或绑定不明确的节点，无法保存真实 HTML 结构');
   }
   const next=stageNativeDOMReparent(patches,nodes,keys,target,placement);
   return updatePatches(next,{replaceVariants:true,historyLabel:'HTML 结构 · 所有宽度'});
  }catch(error){toast(error.message);refreshContainerMove();}
 };
 nativeSelect.addEventListener('change',()=>{nativeApply.disabled=!nativeSelect.value||nativeSelect.disabled;});
 nativeSelect.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  event.preventDefault();event.stopPropagation();
  nativeSelect.value='';nativeApply.disabled=true;
 });
 nativeApply.onclick=()=>{
  const key=selected[0],target=nativeSelect.value;
  if(!nativeMoveReady||!key||!target)return;
  moveNative(key,target);
 };
 refreshContainerMove();
 const patchForStyleEdit=(patches,key)=>{
  const patch=patches[key]??={},view=viewportControl.size();
  if(view.local&&patch.variants?.[breakpointFor(view.width)])patches[key]=effectivePatch(patch,view.width);
  return patches[key];
 };
 const cssForEdit=(patch,css,part=appearanceLayers?.target)=>{
  const view=viewportControl.size();if(view.local)return css;
  const target=object=>part?object.appearance?.[part]?.css:object.css;
  return mergeEditedCSS(target(patch),target(effectivePatch(patch,view.width)),css);
 };
 const setAppearanceCSS=(css,options={})=>{if(sharedStyles?.active){sharedStyles.setCSS(css);return;}if(selected.length>1){const next=structuredClone(getProject().patches[page]||{}),seen=new Set();const apply=key=>{if(seen.has(key))return;seen.add(key);if(next[key]?.element?.kind==='group'){next[key].element.members.forEach(apply);return;}if(nodes.find(node=>node.key===key)?.locked)return;const item=next[key]??={};item.css={...item.css,...css};delete item.design?.opacity;};selected.forEach(apply);updatePatches(next);return;}if(selected.length!==1)return;const next=structuredClone(getProject().patches[page]||{});const p=patchForStyleEdit(next,selected[0]);css=cssForEdit(p,css);if(appearanceLayers?.target){const part=(p.appearance??={})[appearanceLayers.target]??={};if(css['background-image']!==part.css?.['background-image']||css['background-color']!==part.css?.['background-color'])delete part.gradient;part.css=css;updatePatches(next);return;}if(p.css?.['background-color']!==undefined&&css['background-color']===undefined){delete p.design?.gradient;delete p.design?.background;}if(p.design){if(css.width!==p.css?.width){delete p.design.width;delete p.design.scaleX;}if(css.height!==p.css?.height){delete p.design.height;delete p.design.scaleY;}}p.css=css;if(p.design&&options?.replaceBackground){if(p.element?.kind==='snapshot'){delete p.design.gradient;delete p.design.background;}else{p.design.gradient=null;p.design.background='';}}if(p.design){if(css.opacity!==undefined)delete p.design.opacity;if(css['font-size']!==undefined)delete p.design.fontSize;}updatePatches(next);};
 function layoutState(){const info=lastSelectionInfo?.selector===selected[0]?lastSelectionInfo:null,context=currentEditTarget(),part=context.part,view=viewportControl?.size()||{width:1440,local:false},shared=!!sharedStyles?.active,computed=shared?{...sharedStyles.expanded(),...sharedStyles.report?.computed}:info?.css||{},own=shared?sharedStyles.getCSS():activePatch().css||{},unsupported=!!info&&(info.nodeType===3||info.namespace==='http://www.w3.org/2000/svg'||['img','input','video','iframe','canvas'].includes(info.tag))||!!activePatch().element?.vector||activePatch().element?.kind==='group';
  return {gridReady:ready&&(shared||!!info),targetKey:shared?sharedStyles.rule?.selector:selected[0],flexItemAxis:shared?null:info?.flexItemAxis,enabled:context.editable&&!part&&!unsupported,sizeEnabled:context.editable&&!part&&(!unsupported||info?.tag==='img'),reason:part?'当前是独立外观。请先选择对象整体，再调整内容排列。':unsupported?'此目标不承载 HTML 内容排列；请选择其父容器。':context.reason,css:computed,own,rendered:info?.rect?{width:info.rect.w,height:info.rect.h}:null,children:info?.layoutChildren||[],childCount:info?.layoutChildCount||0,truncated:(info?.layoutChildCount||0)>(info?.layoutChildren||[]).length,parentKey:info?.ancestors?.at(-2)?.key||null,width:view.width,local:shared?sharedStyles.responsiveLocal:!!view.local,shared,conditions:sharedStyles?.rule?.conditions,part,locked:context.reason==='对象已锁定',unsupported,hasOverride:shared?layoutProperties.some(k=>own[k]!==undefined):layoutProperties.some(k=>getProject().patches[page]?.[selected[0]]?.variants?.[breakpointFor(view.width)]?.css?.[k]!==undefined)};
 }
 function quickMobileSingleColumn(){
  const state=layoutState(),mode=layoutDescription({...state.css,...state.own}).mode;
  if(!state.enabled||state.shared||selected.length!==1||breakpointFor(state.width)!=='mobile'||state.locked){
   toast('请切换到手机预览，并选择一个未锁定的独立布局容器');return;
  }
  if(!['row','grid'].includes(mode)){toast('仅适用于水平 Flex 或 Grid 布局');return;}
  if((state.childCount||0)>(state.children||[]).length){toast('此布局的子项未完整加载，已取消更改');return;}
  const key=selected[0],next=structuredClone(getProject().patches[page]||{});
  try{
   next[key]=stageMobileSingleColumn(next[key]||{},mode);
   updatePatches(next,{local:false,replaceVariants:true});
   layoutScope(true);
  }catch(error){toast(error.message);}
 }
 function layoutScope(local){if(sharedStyles?.active){sharedStyles.setResponsiveScope(local,viewportControl.size().width);return;}const input=$('#canvas-breakpoint');input.checked=local;input.dispatchEvent(new Event('change',{bubbles:true}));renderEditFeedback();}
 function resetLayout(){if(sharedStyles?.active){const css={...sharedStyles.getCSS()};for(const k of layoutProperties)delete css[k];sharedStyles.setCSS(css);return;}if(selected.length!==1)return;const next=structuredClone(getProject().patches[page]||{}),variant=next[selected[0]]?.variants?.[breakpointFor(viewportControl.size().width)];if(!variant?.css)return;for(const k of layoutProperties)delete variant.css[k];updatePatches(next,{local:false,replaceVariants:true});}
 function insertSkeleton(kind){if(sharedStyles?.active||currentEditTarget().part){toast('请返回当前对象整体再添加页面结构');return;}command('insert-layout',{kind});}
 function reorderLayoutChildren(orderByKey){
  const s=layoutState();if(!s.enabled||s.shared||selected.length!==1){toast('请先选中一个可编辑的布局容器');return;}
  const d=layoutDescription({...s.css,...s.own});
  const ability=reorderCapability({...s,mode:d.mode});if(!ability.ok){toast(ability.reason);return;}
  const actualKeys=(s.children||[]).map(child=>child.key),keys=Object.keys(orderByKey);
  if(actualKeys.length<2||s.truncated||keys.length!==actualKeys.length||keys.some(key=>!actualKeys.includes(key))||new Set(Object.values(orderByKey)).size!==keys.length||Object.values(orderByKey).some(value=>!/^\d+$/.test(String(value)))){toast('子项列表或排序计划已经变化，请重新选中容器后再排序');return;}
  const next=structuredClone(getProject().patches[page]||{});
  for(const [key,order] of Object.entries(orderByKey)){
   const child=next[key]??={};child.css={...child.css,order};
  }
  // One batch means one undo entry, including breakpoint-local variants.
  updatePatches(next);
 }
 layoutPanel=createLayoutPanel({getState:layoutState,apply:setAppearanceCSS,command,insert:insertSkeleton,scope:layoutScope,reset:resetLayout,reorderChildren:reorderLayoutChildren,mobileStack:quickMobileSingleColumn,notice:toast});
 // Session-only style clipboard: no OS clipboard permissions and no project
 // mutation until Paste is explicitly confirmed as one undoable patch.
 let copiedLayerStyle=null,pendingColorSample=null;
 const styleTransfer=document.createElement('details');
 styleTransfer.className='style-transfer-actions style-sampling-details';
 styleTransfer.innerHTML='<summary>复制样式与吸管</summary><div class="style-sampling-content"><button type="button" data-copy-layer-style title="复制当前对象的填充、描边与效果，不复制几何尺寸">复制样式</button><button type="button" data-paste-layer-style disabled title="将上次复制的图层外观应用到当前对象；可撤销">粘贴样式</button><label class="layer-color-channel">吸色目标 <select data-sample-color-channel aria-label="画布吸色目标"><option value="auto">智能选择</option><option value="fill">SVG 填充</option><option value="stroke">SVG 描边</option><option value="text">文字颜色</option><option value="background">背景颜色</option></select></label><button type="button" data-sample-layer-color>从画布吸色</button><button type="button" data-sample-layer-style>从画布吸取样式</button><small data-sample-color-status role="status" hidden></small></div>';
 $('.source-inspector').append(styleTransfer);
 const copyStyle=styleTransfer.querySelector('[data-copy-layer-style]');
 const pasteStyle=styleTransfer.querySelector('[data-paste-layer-style]');
 const styleSampleButton=styleTransfer.querySelector('[data-sample-layer-style]');
 const sampleButton=styleTransfer.querySelector('[data-sample-layer-color]'),
  sampleChannel=styleTransfer.querySelector('[data-sample-color-channel]'),
  sampleStatus=styleTransfer.querySelector('[data-sample-color-status]');
 const canSampleColor=()=>ready&&selected.length===1&&!sharedStyles?.active&&!appearanceLayers?.target&&
  !transforming&&lastSelectionInfo?.selector===selected[0]&&currentEditTarget().editable;
 const isTextStyleTarget=()=>{
  const patch=activePatch();
  if(patch.element?.kind==='text')return true;
  const info=lastSelectionInfo;
  return !patch.element&&info?.selector===selected[0]&&
   info.namespace==='http://www.w3.org/1999/xhtml'&&
   ['h1','h2','h3','h4','h5','h6','p','span','label','button','a','strong','em'].includes(info.tag)&&
   typeof info.text==='string';
 };
 const pasteCompatibleStyle=(target,style)=>{
  if(style.vectorPaint!==undefined&&isTextStyleTarget()){
   const bounds=lastSelectionInfo?.rect;
   return applyVectorStyleToText(target,style,{
    width:target.element?.w||bounds?.w||200,
    height:target.element?.h||bounds?.h||100,
    nativeText:target.element?.kind!=='text'
   });
  }
  return applyLayerStyle(target,style);
 };
 const refreshSampleColor=()=>{
  const svgTarget=!!activePatch().element?.vector||lastSelectionInfo?.namespace==='http://www.w3.org/2000/svg';
  for(const channel of ['fill','stroke'])sampleChannel.querySelector('[value='+channel+']').disabled=!svgTarget;
  if(sampleChannel.selectedOptions[0]?.disabled)sampleChannel.value='auto';
  sampleChannel.disabled=!pendingColorSample&&!canSampleColor()||!!pendingColorSample;
  sampleButton.disabled=pendingColorSample?.mode==='style'||!pendingColorSample&&!canSampleColor();
  styleSampleButton.disabled=pendingColorSample?.mode==='color'||!pendingColorSample&&(!canSampleColor()||activePatch().element?.kind!=='vector'&&!isTextStyleTarget());
  sampleButton.textContent=pendingColorSample?.mode==='color'?'取消吸色 · Esc':'从画布吸色';
  styleSampleButton.textContent=pendingColorSample?.mode==='style'?'取消吸样 · Esc':'从画布吸取样式';
  sampleStatus.hidden=!pendingColorSample;
  sampleStatus.textContent=pendingColorSample?(pendingColorSample.mode==='style'?'点击可编辑 SVG 源图层；文字目标会转换兼容外观，不能转换的效果将明确拒绝 · Esc 取消':'点击网页里的实色形状、文字或背景；Esc 取消'):'';
  pasteStyle.textContent=copiedLayerStyle?.vectorPaint&&isTextStyleTarget()?'粘贴为文字样式':'粘贴图层样式';
 };
 const cancelColorSample=(notifyCanvas=true)=>{
  if(!pendingColorSample)return;
  pendingColorSample=null;
  if(notifyCanvas&&ready)command('sample-color',{enabled:false});
  refreshSampleColor();
 };
 const startCanvasSample=mode=>{
  if(pendingColorSample){cancelColorSample();return;}
  if(!canSampleColor()){toast('请先选择一个未锁定且可编辑的目标图层');return;}
  if(mode==='style'&&activePatch().element?.kind!=='vector'&&!isTextStyleTarget()){
   toast('完整样式吸取仅支持可编辑 SVG 或文字目标；其它对象可使用实色吸管');return;
  }
  const request=crypto.randomUUID();
  pendingColorSample={request,mode,key:selected[0],page,projectId:getProject().id,channel:sampleChannel.value,pathIndex,tag:lastSelectionInfo.tag,namespace:lastSelectionInfo.namespace};
  refreshSampleColor();
  command('sample-color',{enabled:true,request,mode});
  frame.focus({preventScroll:true});
 };
 sampleButton.onclick=()=>startCanvasSample('color');
 styleSampleButton.onclick=()=>startCanvasSample('style');
 const sampleEscape=event=>{
  if(event.key!=='Escape'||!pendingColorSample)return;
  event.preventDefault();event.stopImmediatePropagation();cancelColorSample();
 };
 document.addEventListener('keydown',sampleEscape,true);
 copyStyle.onclick=()=>{
  if(selected.length!==1||sharedStyles?.active||lastSelectionInfo?.locked){toast('请先选择一个未锁定的普通图层');return;}
  try{copiedLayerStyle=captureLayerStyle(getProject().patches[page]?.[selected[0]]||{});pasteStyle.disabled=false;toast('已复制图层样式（不含位置、大小和布局）');}
  catch(error){toast(error.message);}
 };
 pasteStyle.onclick=()=>{
  if(!copiedLayerStyle||selected.length!==1||sharedStyles?.active||lastSelectionInfo?.locked){toast('请选择一个未锁定的目标图层');return;}
  const key=selected[0],next=structuredClone(getProject().patches[page]||{});
  try{
   next[key]=pasteCompatibleStyle(next[key]||{},copiedLayerStyle);
   validateSource({...getProject(),patches:{...getProject().patches,[page]:next}});
   updatePatches(next);
   toast('已粘贴兼容外观，目标文字/路径与布局保持独立，可撤销');
  }catch(error){toast(error.message);}
 };
 const batchPresetReady=()=>ready&&selected.length>1&&selected.length<=100&&
  !sharedStyles?.active&&!appearanceLayers?.target&&!transforming&&!pendingColorSample&&
  selected.every(key=>{
   const row=nodes.find(node=>node.key===key),patch=getProject().patches?.[page]?.[key];
   return !!row&&!row.locked&&!!patch&&!patch.design?.locked&&!patch.design?.deleted&&
    !key.startsWith('@text/')&&patch.element?.kind!=='group';
  });
 function applyLibraryPreset(style){
  const batch=selected.length>1,project=getProject(),original=project.patches[page]||{};
  if(!(batch?batchPresetReady():canSampleColor())||pendingColorSample)
   throw Error(batch?'批量操作需要 2–100 个未锁定且可编辑的普通图层':'先选择未锁定的目标图层');
  const keys=[...selected];
  const next=batch?stageStylePresetBatch(original,keys,style,{
   isLocked:key=>nodes.find(node=>node.key===key)?.locked!==false
  }):structuredClone(original);
  if(!batch)next[keys[0]]=pasteCompatibleStyle(next[keys[0]]||{},style);
  validateSource({...project,patches:{...project.patches,[page]:next}});
  if(JSON.stringify(next)!==JSON.stringify(original))updatePatches(next);
  return keys.length;
 }
 const appearanceRoot=document.createElement('section');$('.source-inspector').append(appearanceRoot);const appearance=createAppearancePanel(appearanceRoot,{get:()=>sharedStyles?.active?sharedStyles.getCSS():selected.length>1?{}:targetAppearance(activePatch(),appearanceLayers?.target).css||{},set:setAppearanceCSS,notice:toast,shared:()=>!!sharedStyles?.active,paintIdentity:()=>{const view=viewportControl?.size();return JSON.stringify([page,selected,appearanceLayers?.target||null,!!sharedStyles?.active,!!view?.local,view?.local?breakpointFor(view.width):null]);},onBackgroundGradient:openLocalPaint,background:type=>{closeLocalPaint();if(sharedStyles?.active&&type==='none'){sharedStyles.setCSS({...sharedStyles.getCSS(),'background-color':'transparent','background-image':'none'});return;}if(!selected.length&&!sharedStyles?.active)return;if(type==='solid'){const input=root.querySelector('[data-css="background-color"]');input.dataset.forceOpaque='true';input.nextElementSibling.click();delete input.dataset.forceOpaque;}else if(type==='gradient'){paintTarget=gradientTarget.value='fill';if(!getGradient()){
  const image=sharedStyles?.active?(sharedStyles.getCSS()['background-image']||sharedStyles.report?.computed?.['background-image']||'none'):(projectAppearance(lastSelectionInfo,appearanceLayers?.target)?.backgroundImage||'none');
  if(image!=='none'&&!confirm('当前背景包含图片或复合填充。创建新渐变会替换原背景，是否继续？'))return;
  setGradient(defaultGradient());}
  if((inspector.dataset.category==='appearance'||professionalWindows?.isDetached('appearance'))&&lastSelectionInfo?.namespace==='http://www.w3.org/1999/xhtml'&&!activePatch().element?.vector){
   layout.show('gradient',false);revealGradient.hidden=false;inlineGradient.append(gradientContainer);gradientEditor.render();
  }else showGradientPane();
 }else{const next=structuredClone(getProject().patches[page]||{}),p=next[selected[0]]??={};if(appearanceLayers?.target){const part=(p.appearance??={})[appearanceLayers.target]??={};part.css={...part.css,'background-image':'none','background-color':'transparent'};part.gradient=null;updatePatches(next);return;}p.css={...p.css,'background-image':'none','background-color':'transparent'};if(p.element?.kind==='snapshot'){delete p.design?.gradient;delete p.design?.background;}else{(p.design??={}).gradient=null;p.design.background='';}delete p['background-color'];updatePatches(next);}}});
 const inlineGradient=document.createElement('div');inlineGradient.className='inline-gradient';
 appearance.modules.find(module=>module.id==='effects').element.querySelector('.ux-paint-controls').after(inlineGradient);
 const changeImageFill=(change)=>{if(selected.length!==1||sharedStyles?.active)return;const next=structuredClone(getProject().patches[page]||{}),element=next[selected[0]]?.element;if(!element?.vector)return;element.imageFill=change===null?null:{...activePatch().element?.imageFill,...change};updatePatches(next);};
 const maskImage=kind=>{const current=activePatch().element;if(current?.kind!=='image')return;const next=structuredClone(getProject().patches[page]||{}),p=next[selected[0]],{src,naturalWidth,naturalHeight,...element}=current;p.element={...element,kind:'vector',vector:shapeVector(kind),shape:{kind,radii:[20,20,20,20],sides:5,linked:true,cornerStyle:'round'},imageFill:{src,width:naturalWidth||current.w,height:naturalHeight||current.h,x:.5,y:.5,scale:1,fit:'cover'}};updatePatches(next);command('image-content',{active:true});};
 const rasterReplaceInput=document.createElement('input');rasterReplaceInput.id='raster-replace-file';
 rasterReplaceInput.type='file';rasterReplaceInput.accept='image/png,image/jpeg,image/gif,image/webp,image/avif';
 rasterReplaceInput.hidden=true;root.append(rasterReplaceInput);
 function cropRaster(change){
  const key=selected[0],project=getProject(),current=project.patches?.[page]?.[key];
  if(selected.length!==1||current?.element?.kind!=='image'||!currentEditTarget().editable||
     currentEditTarget().part||sharedStyles?.active)return;
  const original=current.css||{},positions=/^(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%$/.exec(original['object-position']||'50% 50%');
  const previousX=positions?Number(positions[1]):50,previousY=positions?Number(positions[2]):50;
  const x=change.x??previousX,y=change.y??previousY,fit=change.fit??original['object-fit']??'fill';
  if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>100||y<0||y>100||
     !['fill','cover','contain'].includes(fit))return;
  const next=structuredClone(project.patches[page]||{}),css=next[key].css??={};
  css['object-fit']=fit;css['object-position']=x+'% '+y+'%';
  updatePatches(next);
 }
 rasterReplaceInput.onchange=async()=>{
  const file=rasterReplaceInput.files?.[0],key=selected[0],targetPage=page,project=getProject(),projectId=project.id;
  rasterReplaceInput.value='';if(!file)return;
  try{
   if(selected.length!==1||project.patches?.[targetPage]?.[key]?.element?.kind!=='image'||
      !currentEditTarget().editable||currentEditTarget().part||sharedStyles?.active)
    throw Error('请选择一个可编辑的图片图层');
   if(file.size>10*1024*1024||file.size<1||!/^image\/(png|jpeg|gif|webp|avif)$/.test(file.type))
    throw Error('仅支持 10 MB 内的 PNG/JPG/GIF/WebP/AVIF');
   const data=await new Promise((resolve,reject)=>{
    const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);
    reader.readAsDataURL(file);
   });
   const image=new Image();image.src=data;await image.decode();
   if(getProject().id!==projectId||page!==targetPage||selected[0]!==key||
      project.patches?.[page]?.[key]?.element?.kind!=='image')throw Error('选择或工程已变化，请重新选择图片');
   const src='assets/studio-'+crypto.randomUUID()+'.'+({
    'image/png':'png','image/jpeg':'jpg','image/gif':'gif','image/webp':'webp','image/avif':'avif'
   })[file.type];
   const originalCount=project.files.length;
   project.files.push({path:src,data:data.split(',')[1]});
   try{
    const next=structuredClone(project.patches[targetPage]||{}),element=next[key].element;
    element.src=src;element.naturalWidth=image.naturalWidth;element.naturalHeight=image.naturalHeight;
    delete element.previewSrc;
    validateSource({...project,patches:{...project.patches,[targetPage]:next}});
    updatePatches(next);
    if(project.patches[targetPage]?.[key]?.element?.src!==src)throw Error('图片替换未能保存');
   }catch(error){
    if(project.files.length===originalCount+1&&project.files.at(-1)?.path===src)project.files.pop();
    throw error;
   }
   const option=document.createElement('option');option.value=src;option.textContent=src;
   $('#source-image')?.append(option);
   toast('图片已替换；原图仍保留在工程中，可通过撤销恢复');
  }catch(error){toast('图片替换失败：'+error.message);}
 };
 const maskInput=document.createElement('input');maskInput.id='mask-image-file';maskInput.type='file';maskInput.accept='image/png,image/jpeg,image/gif,image/webp,image/avif';maskInput.hidden=true;root.append(maskInput);
 maskInput.onchange=async()=>{const file=maskInput.files[0],key=selected[0],targetPage=page,project=getProject(),projectId=project.id;maskInput.value='';if(!file||!activePatch().element?.vector)return;try{if(file.size>10*1024*1024||!/^image\/(png|jpeg|gif|webp|avif)$/.test(file.type))throw Error('支持PNG/JPG/GIF/WebP/AVIF，单张最多10MB');const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(file);}),image=new Image();image.src=data;await image.decode();if(getProject().id!==projectId||page!==targetPage||!getProject().patches[page]?.[key]?.element?.vector)return;const src='assets/mask-'+crypto.randomUUID()+'.'+({'image/png':'png','image/jpeg':'jpg','image/gif':'gif','image/webp':'webp','image/avif':'avif'})[file.type];project.files.push({path:src,data:data.split(',')[1]});const next=structuredClone(project.patches[page]||{});next[key].element.imageFill={src,width:image.naturalWidth,height:image.naturalHeight,x:.5,y:.5,scale:1,fit:'cover'};updatePatches(next);if(key===selected[0])command('image-content',{active:true});}catch(error){toast(error.message);}};
 imageFillPanel=createImageFillPanel({getState:()=>{
  const patch=activePatch(),element=patch.element,css=patch.css||{};
  const m=/^(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%$/.exec(css['object-position']||'50% 50%');
  return {vector:!!element?.vector,image:element?.kind==='image',fill:element?.imageFill,
   editing:imageEditing,enabled:currentEditTarget().editable&&!currentEditTarget().part&&!sharedStyles?.active,
   rasterFit:css['object-fit']||'fill',rasterX:m?Number(m[1]):50,rasterY:m?Number(m[2]):50};
 },change:changeImageFill,command,importImage:()=>maskInput.click(),maskImage,
 replaceRaster:()=>rasterReplaceInput.click(),cropRaster});
 pathPanel=createPathPanel(command);
 let synchronizedPageView=null;
 function currentObservation(){
  const {fit,zoom,center}=viewportControl.capture();
  return {dimensions:viewportControl.size(),view:{fit,zoom,center},documentScroll:{x:scroll.x,y:scroll.y}};
 }
 function restoreObservation(observation,local=observation.dimensions.local){
  viewportControl.restoreDimensions({...observation.dimensions,local});
  viewportControl.restore(observation.view);
 }
 function synchronizePageViews(enabled){
  if(!ready)return false;
  if(enabled){
   capturePageView();
   synchronizedPageView=currentObservation();
  }else{
   synchronizedPageView=null;
   const independent=readPageView(getProject(),page);
   if(independent){
    restoreObservation(independent);
    command('restore-scroll',independent.documentScroll);
   }
  }
  return true;
 }
 function capturePageView(){
  const project=getProject();
  if(!ready||!lastReadyPage||project?.id!==workspaceProjectId||!project.files.some(file=>file.path===lastReadyPage))return false;
  const previous=readPageView(project,lastReadyPage);
  const {dimensions,view,documentScroll}=synchronizedPageView&&previous?previous:currentObservation();
  const current={dimensions,view,documentScroll,selected:selected.slice(0,250),collapsed:[...collapsed].slice(0,250),
   isolation:scopeTabs.slice(1,25).map(tab=>tab.key)};
  if(JSON.stringify(previous)===JSON.stringify(current))return false;
  project.editorPageViews={...project.editorPageViews,[lastReadyPage]:current};
  return true;
 }
 function renderPathList(panel){
  const patches=getProject().patches[page]||{};
  const paths=nodes.filter(node=>{
   const element=patches[node.key]?.element;
   return !node.deleted&&!node.hidden&&(node.tag==='path'||element?.vector&&!element.shape);
  });
  const signature=JSON.stringify(paths.map(node=>[node.key,node.name,node.locked]));
  if(signature===panel.dataset.signature){
   for(const button of panel.querySelectorAll('[data-path-layer]'))
    button.setAttribute('aria-pressed',String(selected.includes(button.dataset.pathLayer)));
   return;
  }
  panel.dataset.signature=signature;
  const hint=document.createElement('p');
  hint.className='path-list-hint';
  hint.textContent=paths.length?'选择一条路径，在画布上编辑锚点。':'当前画板没有可选的矢量路径。';
  panel.replaceChildren(hint);
  for(const node of paths){
   const button=document.createElement('button');button.type='button';
   const name=document.createElement('span');name.className='path-name';name.textContent=node.name||'路径';
   button.innerHTML=icon('bezier',16);button.append(name);
   if(node.locked){const locked=document.createElement('span');locked.className='path-lock';locked.innerHTML=icon('lock',14);button.append(locked);}
   button.title=name.textContent+(node.locked?' · 已锁定':'');button.dataset.pathLayer=node.key;
   button.disabled=!!node.locked;button.setAttribute('aria-pressed',String(selected.includes(node.key)));
   button.onclick=()=>{
    if(sharedStyles.active)sharedStyles.leave();
    command('select',{key:node.key,reveal:true,editPath:true});
    if(layout.dismissCompact('left'))frame.focus({preventScroll:true});
   };
   panel.append(button);
  }
 }
 const transform=document.createElement('section');transform.className='transform-parameters';const heading=[...geometry.children].find(el=>el.tagName==='H3'&&el.textContent==='变换');if(heading){const fields=heading.nextElementSibling;transform.append(fields);const reset=document.createElement('button');reset.id='dom-reset-size';reset.dataset.domAction='reset-size';reset.textContent='还原原始尺寸';reset.title='移除编辑器尺寸和缩放覆盖，恢复原网页的尺寸规则';transform.append(reset);const modes=document.createElement('div');modes.className='object-layout-modes';modes.innerHTML='<span>对象排版</span><button data-layout-mode="flow" title="重新参与网页排版，位置会由父容器决定；可撤销">跟随排版</button><button data-layout-mode="free" title="保留当前外观位置并脱离排版；其他对象可能重新排列，可撤销">自由摆放</button>';modes.onclick=e=>{const mode=e.target.closest('[data-layout-mode]')?.dataset.layoutMode;if(mode)command('layout-mode',{mode});};transform.append(modes);heading.remove();}const vectorSection=$('#dom-vector-panel');vectorSection.querySelector('h3')?.remove();$('#shape-properties h3')?.remove();const misc=document.createElement('section');misc.className='object-actions';for(const button of geometry.querySelectorAll(':scope>button,:scope>.dom-layer-actions'))misc.append(button);$('#source-color').closest('label').hidden=true;$('#source-background').closest('label').hidden=true;$('#source-apply-element').textContent='应用文字 / 图片';const inspector=$('.source-inspector');inspector.querySelector(':scope>h3')?.remove();inspector.querySelectorAll(':scope>p').forEach(p=>{if(p.id!=='source-selection')p.remove();});/* Geometry fields are detached until inspectorModules mounts them. */for(const input of [...transform.querySelectorAll('[data-dom-prop]'),...inspector.querySelectorAll('[data-dom-prop],[data-corner]')]){const unit=document.createElement('small');unit.className='field-unit';unit.textContent=input.dataset.domProp==='rotation'?'°':input.dataset.domProp?.startsWith('scale')?'×':'px';input.closest('label').append(unit);}misc.prepend(graphicExports);const interactionStatePanel=createInteractionStatePanel({
  getTargets:()=>nodes.filter(node=>node.key!==selected[0]&&!node.key.startsWith('@text/')&&!node.group&&!node.deleted&&node.key!=='body'&&node.key!=='html').map(node=>({key:node.key,label:node.name||node.label||node.tag||node.key})),
  getContext:()=>({key:selected[0],enabled:selected.length===1&&!sharedStyles?.active&&!appearanceLayers?.target&&!lastSelectionInfo?.locked,
   states:activePatch().states??(lastSelectionInfo?.selector===selected[0]?lastSelectionInfo?.embeddedVisualStates:undefined),behavior:activePatch().behavior}),
  setStates:states=>{if(selected.length!==1)return;const next=structuredClone(getProject().patches[page]||{}),patch=next[selected[0]]??={};
   if(Object.keys(states).length||lastSelectionInfo?.selector===selected[0]&&lastSelectionInfo.embeddedVisualStates)patch.states=states;else delete patch.states;updatePatches(next);},
  setBehavior:behavior=>{if(selected.length!==1)return;const next=structuredClone(getProject().patches[page]||{}),patch=next[selected[0]]??={};
   if(behavior)patch.behavior=behavior;else delete patch.behavior;updatePatches(next);},
  preview:state=>{command('preview-state',{key:selected[0],state});renderEditFeedback();},notice:toast,
  openColor:(value,apply)=>{const color=parseColor(value)||{hex:'#595959',a:1};colorPicker.open({title:'状态颜色',color:color.hex,alpha:color.a,apply:result=>apply(cssColor(result.hex,result.a))});}
 });
 const parameterModules=inspectorModules(inspector,[{id:'transform',title:'变换',element:transform},{...appearance.modules.find(m=>m.id==='effects'),open:true},{id:'layout',title:'布局',element:layoutPanel.element,open:false},{id:'image-fill',title:'图片与蒙版',element:imageFillPanel.element},{id:'anchors',title:'路径锚点',element:pathPanel.element},{id:'shape',title:'形状与圆角',element:$('#shape-properties')},{id:'paint',title:'填充与描边',element:vectorSection},{id:'content',title:'内容',element:$('#source-properties'),open:false},...appearance.modules.filter(m=>m.id!=='effects'),{id:'states',title:'交互与动画',element:interactionStatePanel.element,open:false},{id:'object-actions',title:'对象操作',element:misc,open:false}]);
 // Keep tool options with their parameter group rather than repeating them across bars.
 const transformMore=document.createElement('details');transformMore.className='ux-transform-more';transformMore.innerHTML='<summary>高级变换与定位</summary>';
 const extraFields=document.createElement('div');extraFields.className='dom-fields ux-transform-secondary';
 for(const key of ['scaleX','scaleY']){const field=transform.querySelector('[data-dom-prop='+key+']')?.closest('label');if(field)extraFields.append(field);}
 transformMore.append(extraFields);for(const el of [transform.querySelector('#dom-reset-size'),resizeOptions])if(el)transformMore.append(el);
 transform.append(transformMore);
 const referenceTools=document.createElement('div');referenceTools.className='v3-transform-reference';referenceTools.innerHTML='<div class="v3-reference-grid" role="group" aria-label="变换参考点"></div><div class="v3-transform-actions"><button type="button" data-lock-aspect aria-pressed="false" title="锁定宽高比例">等比</button><button type="button" data-flip="scaleX" title="水平翻转" aria-label="水平翻转">↔</button><button type="button" data-flip="scaleY" title="垂直翻转" aria-label="垂直翻转">↕</button></div>';
 const pointGrid=referenceTools.firstElementChild,pointLabels=['左上','上中','右上','左中','中心','右中','左下','下中','右下'];
 for(let i=0;i<9;i++){const b=document.createElement('button');b.type='button';b.dataset.reference=String(i);b.title=pointLabels[i]+'参考点';b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(i===0));b.onclick=()=>{transformReference=[i%3/2,Math.floor(i/3)/2];for(const point of pointGrid.children)point.setAttribute('aria-pressed',String(point===b));refreshReferenceCoordinates();};pointGrid.append(b);}
 const refreshReferenceCoordinates=()=>{if(!bounds||!selected.length)return;const ref=referencePoint(bounds,sharedStyles?.active||appearanceLayers?.target?[0,0]:transformReference);for(const key of ['x','y']){const input=$(`[data-dom-prop="${key}"]`);if(input!==document.activeElement&&!root.classList.contains('is-scrubbing'))input.value=Math.round((ref[key]+(scroll?.[key]||0))*100)/100;}};
 function syncReferenceTools(){const referenceTools=root.querySelector('.v3-transform-reference');if(!referenceTools)return;const ctx=currentEditTarget(),allowed=ready&&!!bounds&&ctx.editable&&!sharedStyles?.active&&!ctx.part&&selected.length>0&&lastSelectionInfo?.nodeType!==3;for(const b of transform.querySelectorAll('.v3-reference-grid button,.v3-transform-actions button'))b.disabled=!allowed||(b.hasAttribute('data-flip')&&selected.length!==1);}
 referenceTools.querySelector('[data-lock-aspect]').onclick=e=>{lockAspect=!lockAspect;e.currentTarget.setAttribute('aria-pressed',String(lockAspect));};
 for(const b of referenceTools.querySelectorAll('[data-flip]'))b.onclick=()=>{const axis=b.dataset.flip;if(!b.disabled)command('geometry',{[axis]:-(activePatch().design?.[axis]??1),anchor:[.5,.5]});};
 const rotationLine=document.createElement('div');rotationLine.className='dom-fields transform-rotation';
 rotationLine.append(transform.querySelector('[data-dom-prop=rotation]').closest('label'));
 referenceTools.querySelector('.v3-transform-actions').prepend(rotationLine);
 transform.querySelector(':scope > .dom-fields').after(referenceTools);syncReferenceTools();const opacityLabel=inspector.querySelector('[data-css="opacity"]').closest('label');appearance.bindDetached(opacityLabel);const common=document.createElement('div');common.className='appearance-fields common-opacity';common.append(opacityLabel);transformMore.before(common);
 // WEBCRAFT_UX_SEED_01: defaults are ordered above; preserve user-saved module order.
 const categoryTabs=document.createElement('nav');categoryTabs.className='inspector-category-tabs';categoryTabs.setAttribute('aria-label','属性分类');categoryTabs.setAttribute('role','tablist');
 const commonModules={container:['transform','effects','layout','type','layer-effects','states'],text:['transform','type','content','effects','layer-effects','states'],image:['transform','image-fill','content','effects','layer-effects','states'],shape:['transform','shape','paint','svgpaint','anchors','layer-effects','states'],button:['transform','effects','type','content','states','layout','layer-effects'],component:['transform','content','layout'],multiple:['transform'],none:['transform','effects']};
 const objectTitles={container:'容器',text:'文字',image:'图片',shape:'形状',button:'按钮',component:'组件实例',multiple:'多个图层',none:'未选择对象'};
 let inspectorKind='none';
 const inspectorTarget=document.createElement('p');inspectorTarget.className='inspector-target-kind';inspectorTarget.hidden=true;
 inspector.insertBefore(inspectorTarget,inspector.querySelector('[data-module]'));
 const categories=[['common','属性',null],['appearance','外观',['paint','shape','effects','svgpaint','image-fill','layer-effects']],['transform','变换',['transform']],['layout','布局',['layout']],['text','字符与段落',['content','type']],['layer-effects','图层效果',['layer-effects']],['interaction','交互与动画',['states','interaction']],['advanced','高级',['object-actions','advanced','anchors','spacing','sides']]];
 // Selecting a task never expands every CSS module. Only the primary task editor
 // opens automatically; advanced modules keep their user-controlled disclosure.
 const primaryModule={transform:'transform',layout:'layout',appearance:'effects',text:'type','layer-effects':'layer-effects',interaction:'states'};
 const inlineCategories=new Set(['appearance','transform','layout','text','layer-effects']);
 const shortDesktop=matchMedia('(min-width:1100px) and (max-height:800px)');
 const secondaryGeometry=[transform.querySelector('.object-layout-modes')];
 const geometryHomes=secondaryGeometry.map(control=>{const home=document.createComment('geometry position');control.before(home);return home;});
 const quickTransforms=referenceTools.querySelector('.v3-transform-actions'),quickHome=document.createComment('quick transforms position');
 quickTransforms.before(quickHome);
 let geometryPacked=false,shortTransforms=false;
 function syncInspectorPriority(){
  const compact=inspector.dataset.category==='common'&&!sharedStyles?.active;
  const short=compact&&shortDesktop.matches;
  if(short!==shortTransforms){
   shortTransforms=short;
   const focused=document.activeElement;
   if(short)transformMore.insertBefore(quickTransforms,extraFields);
   else quickHome.after(quickTransforms);
   if(quickTransforms.contains(focused)){if(short)transformMore.open=true;focused.focus({preventScroll:true});}
  }
  if(compact!==geometryPacked){
   geometryPacked=compact;
   const focused=document.activeElement;
   if(compact)transformMore.append(...secondaryGeometry);
   else secondaryGeometry.forEach((control,i)=>geometryHomes[i].after(control));
   if(secondaryGeometry.some(control=>control.contains(focused))){
    if(compact)transformMore.open=true;
    focused.focus({preventScroll:true});
   }
  }
  const textCategory=inspector.dataset.category==='text';
  const textFirst=textCategory||compact&&shortDesktop.matches&&inspectorKind==='text';
  if(!textFirst||!inspector.querySelector('[data-module=type]')?.contains(document.activeElement))
   parameterModules.prioritize(textFirst?'type':null,textCategory?'content':'transform');

 }
 shortDesktop.addEventListener('change',syncInspectorPriority);
 const setCategory=id=>{if(professionalWorkspaceReady&&id!=='common')returnToInline=null;if(professionalWorkspaceReady&&professionalWindows?.isDetached(id)){layout.show('professional-'+id);if(id==='layout')command('layout-overlay',{active:true});if(id==='interaction')interactionStatePanel.render();return;}if(id!=='interaction'&&!professionalWindows?.isDetached('interaction'))interactionStatePanel.stopPreview();const ids=id==='common'&&!sharedStyles?.active?commonModules[inspectorKind]:categories.find(c=>c[0]===id)?.[2];for(const m of inspector.querySelectorAll('[data-module]')){m.classList.toggle('category-excluded',m.dataset.module==='interaction'?id!=='interaction'&&id!=='advanced':!!ids&&!ids.includes(m.dataset.module));if(primaryModule[id]===m.dataset.module||id==='appearance'&&m.dataset.module==='paint'||id==='text'&&m.dataset.module==='type')m.open=true;}for(const b of categoryButtons){const active=b.dataset.category===id;b.setAttribute('aria-selected',String(active));}inspector.dataset.category=id;syncInspectorPriority();syncCategoryTabStops();if(id==='interaction')interactionStatePanel.render();inspectorTarget.hidden=id!=='common'||inspectorKind==='none'||!!sharedStyles?.active;if(ready){command('layout-overlay',{active:id==='layout'?true:id==='common'&&inspectorKind==='container'&&!sharedStyles?.active?'compact':false});}};
 for(const [id,title] of categories){const b=document.createElement('button');b.type='button';b.textContent=title;b.dataset.category=id;b.setAttribute('role','tab');b.onclick=()=>{if(id==='common'){returnToInline=null;if(!inspector.dataset.appearanceTarget)appearanceDetails.open=false;}if(professionalWindows?.isDetached(id)||['interaction','advanced'].includes(id))openProfessional(id);else {if(inlineCategories.has(id))layout.show('properties');setCategory(id);}};if(inlineCategories.has(id)){b.title=title+' · 右键打开独立窗口';b.addEventListener('contextmenu',event=>{event.preventDefault();openProfessional(id);});b.addEventListener('keydown',event=>{if(event.key==='ContextMenu'||event.key==='F10'&&event.shiftKey){event.preventDefault();openProfessional(id);}});}categoryTabs.append(b);}
 const professionalRail=document.createElement('nav');
 professionalRail.className='inspector-professional-rail';
 professionalRail.setAttribute('aria-label','专业属性');
 professionalRail.setAttribute('role','tablist');
 const professionalIcons={appearance:'layers',transform:'container',layout:'grid',text:'type','layer-effects':'fx',interaction:'clock',advanced:'settings'};
 let professionalWindows=null,professionalWorkspaceReady=false;
 let returnToInline=null;
 function openProfessional(id){
  const restore=inlineCategories.has(id)&&inspector.dataset.category===id&&!professionalWindows?.isDetached(id);
  // A newly chosen task supersedes the earlier window's return destination.
  // Keep a return destination only for the window opened from inline editing.
  setCategory('common');returnToInline=restore?id:null;
  const panelId='professional-'+id;
  const opening=!layout.isOpen(panelId);
  if(id==='interaction'&&opening){
   const p=layout.state().panels[panelId];
   // Initial float avoids the live selection. A saved dock, resize, or moved
   // window is the designer's own workspace and must retain its placement.
   if(p?.side==='float'&&p.y===44&&p.w===336&&p.h===412){
    const area=frame.getBoundingClientRect(),scale=area.width/(frame.offsetWidth||area.width||1);
    const anchor=bounds?{left:area.left+bounds.x*scale,top:area.top+bounds.y*scale,
     right:area.left+(bounds.x+bounds.w)*scale,bottom:area.top+(bounds.y+bounds.h)*scale}:null;
    layout.positionTransientFloat(panelId,{width:p.w,height:p.h,anchor,avoid:[
     root.querySelector('.canvas-taskbar:not([hidden])')?.getBoundingClientRect(),
     ...[...root.querySelectorAll('.ws-dock:not(.is-empty):not(.ws-float)')].map(dock=>dock.getBoundingClientRect())
    ]});
   }
  }
  layout.show(panelId);
  if(id==='layout')command('layout-overlay',{active:true});
  if(id==='interaction'){
   interactionStatePanel.render();
   // The overflow entry is hidden after opening; give focus to the actual
   // floating window so keyboard Escape can close it from its header.
   if(opening)root.querySelector('[data-dock=float] [data-panel='+panelId+']:not([hidden]) .dock-collapse')?.focus({preventScroll:true});
  }
 }
 const categoryButtons=[...categoryTabs.children],professionalTabs=categoryButtons.slice(3);
 const getCategory=id=>categoryButtons.find(button=>button.dataset.category===id);
 const primaryRail=['transform','appearance','layout','text'].map(getCategory);
 const otherRail=['layer-effects','interaction','advanced'].map(getCategory);
 const railMore=document.createElement('details');railMore.className='inspector-pro-more';
 const railMoreButton=document.createElement('summary');railMoreButton.dataset.professionalMore='';
 railMoreButton.setAttribute('aria-label','更多专业窗口');railMoreButton.title='更多专业窗口';railMoreButton.innerHTML=icon('more',17);
 const railMoreList=document.createElement('div');railMoreList.className='inspector-pro-more-list';railMoreList.setAttribute('role','group');railMoreList.setAttribute('aria-label','更多专业窗口');
 railMore.append(railMoreButton,railMoreList);
 function closeRailMore(event){if(railMore.open&&!railMore.contains(event.target))railMore.open=false;}
 root.addEventListener('pointerdown',closeRailMore,true);
 railMore.onkeydown=event=>{if(event.key==='Escape'&&railMore.open){event.preventDefault();event.stopPropagation();railMore.open=false;railMoreButton.focus();}};
 railMoreList.addEventListener('click',event=>{if(event.target.closest('[data-category]'))railMore.open=false;});
 railMoreList.addEventListener('contextmenu',event=>{if(event.target.closest('[data-category]'))railMore.open=false;});
 for(const button of categoryButtons.slice(1)){
  button.setAttribute('aria-label',button.textContent);
  button.insertAdjacentHTML('beforeend',icon(professionalIcons[button.dataset.category],19));
 }
 inspector.prepend(professionalRail);
 const professionalViewport=matchMedia('(min-width:1100px)');
 const overviewTab=getCategory('common');
 // Each visible navigation group needs its own keyboard entry, even when the
 // active inline task belongs to the other group.
 function syncCategoryTabStops(){
  for(const nav of [categoryTabs,professionalRail]){
   const buttons=[...nav.children].filter(b=>b.matches('button[data-category]'));
   const enabled=buttons.filter(b=>!b.disabled);
   const entry=enabled.find(b=>b.getAttribute('aria-selected')==='true')||enabled[0];
   for(const b of buttons)b.tabIndex=b===entry?0:-1;
  }
 }
 const placeProfessionalTabs=()=>{
  railMore.open=false;
  if(professionalViewport.matches){
   overviewTab.textContent='概览';overviewTab.setAttribute('aria-label','属性概览');
   professionalRail.replaceChildren(...primaryRail,railMore);
   railMoreList.replaceChildren(...otherRail);for(const b of otherRail)b.tabIndex=0;
  }else{
   overviewTab.textContent='属性';overviewTab.setAttribute('aria-label','属性');
   categoryTabs.append(...categoryButtons.slice(1));professionalRail.replaceChildren();
  }
  syncCategoryTabStops();
 };
 professionalViewport.addEventListener('change',placeProfessionalTabs);
 placeProfessionalTabs();
 function navigateCategory(e,nav,backward,forward){
  if(![backward,forward,'Home','End'].includes(e.key))return;
  const buttons=[...nav.children].filter(b=>b.matches('button[data-category]:enabled'));
  const current=buttons.indexOf(e.target);if(current<0||!buttons.length)return;
  e.preventDefault();
  const index=e.key==='Home'?0:e.key==='End'?buttons.length-1:(current+(e.key===forward?1:-1)+buttons.length)%buttons.length;
  const target=buttons[index];target.click();
  // A detached window can be opened without changing the common tab selection.
  // Retain the actual navigation focus and its roving stop in that group.
  for(const b of buttons)b.tabIndex=b===target?0:-1;
  target.focus();
 }
 professionalRail.onkeydown=e=>navigateCategory(e,professionalRail,'ArrowUp','ArrowDown');
 categoryTabs.onkeydown=e=>navigateCategory(e,categoryTabs,'ArrowLeft','ArrowRight');
 function revealLocalCSSField(key){
  const field=root.querySelector('[data-css="'+key+'"]'),module=field?.closest('[data-module]');
  if(!module)return;
  const category=module.dataset.module==='layer-effects'?'layer-effects':categories.find(([id,,modules])=>id!=='common'&&modules?.includes(module.dataset.module))?.[0]||'common';
  if(category==='advanced'||category==='interaction'||professionalWindows.isDetached(category))openProfessional(category);
  else{layout.show('properties');setCategory(category);}
  module.open=true;
  requestAnimationFrame(()=>{
   if(!field.isConnected||module.hidden)return;
   const target=field.classList.contains('choice-native')?field.nextElementSibling?.querySelector('button[aria-pressed=true]:enabled,button:enabled'):field.type==='color'?field.parentElement?.querySelector('.color-chip:not(:disabled)')||field:field;
   target?.focus({preventScroll:false});
  });
 }
 // Tabs sit at the top, not below transient object details.
 inspector.insertBefore(categoryTabs,inspector.firstChild===professionalRail?professionalRail.nextSibling:inspector.firstChild);
 function setInspectorSelectionAvailable(available){
  inspector.dataset.hasSelection=String(available);
  professionalWindows?.syncSelection(available);
  appearance.setEmpty(!available);
  for(const id of ['transform','effects']){
   const module=root.querySelector('[data-module='+id+']');
   const body=module?.querySelector('.parameter-module-content');if(body)body.inert=!available;
   if(!available&&module){module.open=true;module.classList.remove('category-excluded');}
  }
  if(!available)for(const field of root.querySelectorAll('[data-dom-prop]')){field.disabled=true;field.value='';}
  for(const tab of categoryButtons){
   tab.disabled=professionalTabs.includes(tab)?false:!available;
   tab.title=inlineCategories.has(tab.dataset.category)?(tab.getAttribute('aria-label')||tab.textContent)+' · 单击在属性中编辑；右键或 Shift+F10 打开独立窗口':professionalTabs.includes(tab)?'打开独立'+tab.getAttribute('aria-label')+'窗口':available?tab.getAttribute('aria-label')||'':'在画布上选择对象后可编辑';
  }
  syncCategoryTabStops();
 }
 setInspectorSelectionAvailable(false);
 function useInspectorKind(kind){
  if(inspectorKind===kind)return;
  inspectorKind=kind;inspector.dataset.focusKind=kind;inspectorTarget.textContent=objectTitles[kind];
  if(sharedStyles?.active)return;
  if(kind!=='none'&&inspector.dataset.category!=='common')return;
  setCategory('common');
  // Do not collapse every other section on each object-type change.
  const primary=inspector.querySelector('[data-module=transform]');
  if(primary&&kind!=='none')primary.open=true;
  if(kind==='text'){const text=root.querySelector('[data-module=type]');if(text)text.open=true;}
 }
 // The same style tools stay available behind one disclosure below the visual properties.
 root.querySelector('[data-module=states]').after(styleTransfer);
 const interactionIntro=document.createElement('details');interactionIntro.open=false;interactionIntro.dataset.module='interaction';interactionIntro.className='inspector-interaction-intro';
 interactionIntro.innerHTML='<summary>高级动画时间轴</summary><div class="interaction-explainer"><p>选中对象后，可编辑加载、悬停、点击或滚动触发的动画。已有网站的任意 JavaScript 不会被自动转换。</p><button type="button" data-open-interaction>打开交互时间轴</button><p>测试按钮或菜单的原有交互时，先关闭“编辑画布”模式。</p></div>';
 const openAnimation=()=>{layout.show('animation');command('inspect-animation');};interactionIntro.querySelector('[data-open-interaction]').onclick=openAnimation;
 inspector.append(interactionIntro);setCategory('common');
geometry.remove();appearanceRoot.remove();const selectionPath=document.createElement('nav');selectionPath.className='selection-path';selectionPath.setAttribute('aria-label','对象层级路径');$('#source-selection').after(selectionPath);selectionPath.onclick=e=>{const key=e.target.closest('[data-ancestor-key]')?.dataset.ancestorKey;if(key)command('select',{key});};
 const scopeFeedback=document.createElement('section');scopeFeedback.className='inspector-scope-feedback';scopeFeedback.hidden=true;scopeFeedback.setAttribute('aria-label','当前修改范围');scopeFeedback.innerHTML='<span id="inspector-scope-badge"></span><small id="inspector-scope-impact"></small>';selectionPath.after(scopeFeedback);
 const animationRoot=document.createElement('section'),animationPanel=createAnimationPanel(animationRoot,{selection:()=>selected.length===1&&!nodes.find(n=>n.key===selected[0])?.locked,notice:toast,get:()=>{const p=activePatch();return p.motion||(p.element?.kind==='group'?p.element.members.map(k=>getProject().patches[page]?.[k]?.motion).find(Boolean):null);},set:(motion,target)=>{if(!selected.length)return;const next=structuredClone(getProject().patches[page]||{});const expand=key=>next[key]?.element?.kind==='group'?next[key].element.members.flatMap(expand):[key];for(const key of (target?[target]:selected).flatMap(expand)){const p=next[key]??={};if(motion)p.motion=motion;else delete p.motion;}updatePatches(next);if(target)command('select',{key:target});},command});
 let precisionBefore=null;const precisionUI=createPrecisionUI({root,frame,getPage:()=>page,getState:()=>getProject().editorPrecision,onChange:(state,preview)=>{const before=precisionBefore||structuredClone(getProject().editorPrecision||{});if(preview&&!precisionBefore)precisionBefore=before;if(!preview)getProject().editorPrecision=state;if(!preview){if(JSON.stringify(before.guides||{})!==JSON.stringify(state.guides||{}))commitPrecision(page,before,structuredClone(state));precisionBefore=null;save();}},command});const code=$('.source-code-panel');code.open=true;
 const openStyleOriginal=id=>siteDesign.openOriginal(id);
 siteDesign=createSiteDesign({getProject,commitAuthoredLook,openMaster,captureLook:key=>requestComponentCapture(key),getState:()=>{const info=lastSelectionInfo?.selector===selected[0]?lastSelectionInfo:null,part=currentEditTarget().part,projected=projectAppearance(info,part);return {enabled:!!info&&currentEditTarget().editable&&info.nodeType!==3&&info.namespace!=='http://www.w3.org/2000/svg'&&!activePatch().element?.vector,info,key:selected[0],part,shared:!!sharedStyles?.active,css:{...projected?.css,'background-image':projected?.backgroundImage||'none'},own:sharedStyles?.active?sharedStyles.getCSS():targetAppearance(activePatch(),part).css||{},frameURL:frame.src};},commitFiles,commitSiteTheme,colorPicker,send,refreshStyles:()=>{sharedStyles?.refresh();sharedStyles?.sync();},setCSS:setAppearanceCSS,editShared:id=>{sharedStyles.openDirect(id);layout.show('properties');setCategory('appearance');},capturePreset:()=>canSampleColor()&&!pendingColorSample?captureLayerStyle(activePatch()):null,
  canCapturePreset:()=>canSampleColor()&&!pendingColorSample,
  presetSelection:()=>batchPresetReady()?selected.length:canSampleColor()?1:0,
  applyPreset:applyLibraryPreset,notice:toast});
 const siteButton=document.createElement('button');siteButton.dataset.openSiteDesign='';siteButton.textContent='全站字体与颜色';siteButton.title='调整网站的基础字体、颜色与间距';siteButton.onclick=()=>{siteDesign.refresh();layout.show('site');};siteButton.className='site-design-entry';const modebar=$('.studio-modebar .modebar-spacer');if(modebar)modebar.after(siteButton);else $('#source-project-name').after(siteButton);
 let pendingWidthSource=null;
 const canRepairPlacement=key=>{
  const project=getProject(),patch=project.patches[page]?.[key];
  return patch?.element?.kind==='snapshot'&&patch.css?.position==='absolute'&&!patch.design?.locked&&
   !!project.components?.some(master=>master.id===patch.componentRef?.masterId&&master.lookClass);
 };
 const repairPlacement=key=>{
  if(!ready||!canRepairPlacement(key)||sharedStyles?.active||comparing)return false;
  const next=structuredClone(getProject().patches[page]),patch=next[key];
  // An explicit document edit, never a silently clamped free drop. Keep
  // dimensions, child transforms and device-specific declarations unchanged.
  patch.css={...patch.css,position:'relative',left:'auto',top:'auto',right:'auto',bottom:'auto','max-width':'100%'};
  if(patch.design?.width!==undefined){patch.css.width=patch.design.width+'px';delete patch.design.width;}
  if(patch.design){delete patch.design.x;delete patch.design.y;}
  updatePatches(next,{replaceVariants:true});
  toast('此实例已改为随布局 · 应用于所有设备，可撤销');return true;
 };
 const responsiveAudit=createResponsiveAudit({onMeasurement:onViewport,showWidthSource:(key,trigger,property='width')=>{if(ready&&$('#source-select-mode').checked&&!sharedStyles?.active){pendingWidthSource={key,trigger,property};command('select',{key,reveal:true});}},compare:()=>root.dispatchEvent(new CustomEvent('studio:compare-responsive')),setWidth:width=>viewportControl?.setWidth(width),inspect:request=>{if(!ready||!$('#source-select-mode').checked||sharedStyles?.active||comparing)return false;command('inspect-responsive',{request});return true;},locate:key=>command('select',{key,reveal:true}),canRepairPlacement,repairPlacement});
 const openResponsiveAudit=()=>{layout.show('responsive');responsiveAudit.run();};
 const auditButton=document.createElement('button');auditButton.type='button';auditButton.textContent='响应式检查';auditButton.dataset.openResponsiveAudit='';auditButton.onclick=openResponsiveAudit;siteButton.after(auditButton);
 professionalWindows=createProfessionalWindows(inspector,[['appearance','外观',['effects','paint','shape','svgpaint','image-fill']],['transform','变换',['transform']],['layout','布局',['layout']],['text','字符与段落',['type','content']],['layer-effects','图层效果',['layer-effects']],['interaction','交互',['states','interaction']],['advanced','高级编辑',['anchors','advanced','spacing','sides','object-actions']]]);
 inspector.addEventListener('professional-placement',event=>{const {category,open}=event.detail;const button=categoryButtons.find(b=>b.dataset.category===category);if(button)button.setAttribute('aria-expanded',String(open));if(!open){
  const restore=returnToInline===category&&inspector.dataset.category==='common';
  if(returnToInline===category)returnToInline=null;
  setCategory(restore?category:inspector.dataset.category||'common');
  if(restore)layout.show('properties');
 }});
 const layout=createWorkspace({root:$('.source-layout'),center:$('.source-center'),tools:rail,menuHost:$('.source-header'),compactOptionsHost:bar,key:'imported-036',panels:[{id:'responsive',title:'响应式检查',element:responsiveAudit.element,side:'right',hidden:true},{id:'site',title:'网站设计',element:siteDesign.element,side:'right',hidden:true,w:360,h:620,x:Math.max(20,root.clientWidth-730),y:40},{id:'precision',title:'网格与参考线',element:precisionUI.element,side:'float',hidden:true,w:330,h:540,x:120,y:30},{id:'layers',title:'图层',element:files,side:'left',group:'left-lower',legacyTab:true},{id:'properties',title:'属性',element:$('.source-inspector'),side:'right'},{id:'source',title:'源代码',element:code,side:'bottom',hidden:true},{id:'gradient',title:'渐变',element:gradientDock,side:'float',hidden:true,onVisibility:visible=>{if(!visible&&styleGradientDraft)finishStyleGradient(false,false);},w:420,h:610,x:Math.max(20,root.clientWidth-740),y:40},{id:'animation',title:'交互与时间轴',element:animationRoot,side:'bottom',hidden:true},...professionalWindows.panels],onLayout:()=>viewportControl?.reflow()});professionalWorkspaceReady=true;
 // The inspector's original category controls are also drag grips and
 // keyboard placement controls for the same professional window records.
 for(const button of categoryButtons.filter(b=>b.dataset.category!=='common')){
  const id=button.dataset.category;
  button.title=button.textContent+' · 拖至画布浮动，拖至窗口组停靠 · Alt+方向键移动';
  const action=button.onclick;
  button.onclick=e=>{
   if(layout.isOpen('professional-'+id)&&root.querySelector('[data-dock=float] [data-panel=professional-'+id+']')){layout.show('professional-'+id,false);return;}
   action(e);
  };
  layout.bindDockHandle('professional-'+id,button,{onReveal:()=>{
   const restore=inspector.dataset.category===id;
   if(restore){setCategory('common');returnToInline=id;}
  }});
 }

 precisionUI.button.onclick=()=>layout.show('precision');
 viewportControl=createViewport({root,frame,stage,initial:getProject().editorView,onDevice:v=>{if(localPaintEdit&&localPaintEdit.identity!==localPaintIdentity())closeLocalPaint();if(styleGradientDraft&&styleGradientDraft.identity!==localPaintIdentity())finishStyleGradient(false);responsiveAudit.clear();getProject().editorView=v;if(ready){sendPatches(getProject().patches[page]||{});if(shouldMeasureViewport())responsiveAudit.run();}renderEditFeedback();publishCurrentTarget();}});
 const compactFooter=matchMedia('(max-width:650px)'),balancedFooter=matchMedia('(min-width:1200px) and (max-width:1366px)'),viewportMenu=$('.viewport-options');
 const precisionQuick=bar.querySelector(':scope>.precision-quick');
 const compactExtras=document.createElement('div');compactExtras.className='compact-viewport-actions';
 viewportMenu.append(compactExtras);
 const footerActions=[...bar.querySelectorAll(':scope>.precision-quick,:scope>[data-dom-action=zoom-in],:scope>[data-dom-action=zoom-out]')];
 const footerEntries=footerActions.map(control=>{
  const marker=document.createComment('viewport action');control.before(marker);return {control,marker};
 });
 function alignBalancedFooter(){
  // The full workbench moves its status into this bar after the controls mount.
  const status=bar.querySelector('#source-save-state');
  if(balancedFooter.matches&&status&&precisionQuick&&precisionQuick.nextElementSibling!==status)status.before(precisionQuick);
 }
 function packFooter(){
  for(const {control,marker}of footerEntries){
   if(compactFooter.matches)compactExtras.append(control);
   else marker.after(control);
  }
  alignBalancedFooter();
  compactExtras.hidden=!compactFooter.matches;
 }
 compactFooter.addEventListener('change',packFooter);balancedFooter.addEventListener('change',packFooter);packFooter();
 const colorInputs=installColorInputs(root,colorPicker,input=>{
  if(input.dataset.gradValue==='color')return gradientEditor.colorOptions();
  const vectorField=input.id==='dom-vector-fill'?'fill':input.id==='dom-vector-stroke'?'stroke':null;
  if(vectorField){const path=activePatch().element?.vector?.paths[pathIndex];if(!path)return null;const alphaKey=vectorField+'Opacity';const nextColor=r=>{const next=structuredClone(getProject().patches[page]||{}),p=next[selected[0]],path=p.element.vector.paths[pathIndex];path[vectorField]=r.hex;path[alphaKey]=r.a;if(vectorField==='fill'){path.gradient=null;delete p.design?.gradient;}else path.strokeGradient=null;return next;};return {title:vectorField==='fill'?'填充颜色':'描边颜色',color:input.value,alpha:path[vectorField]==='none'?1:path[alphaKey]??1,preview:r=>sendPatches(nextColor(r)),apply:r=>{updatePatches(nextColor(r));vectorPanel();colorInputs.refresh();},cancel:()=>sendPatches(getProject().patches[page]||{})};}
  const property=input.dataset.css||(input.id==='source-color'?'color':input.id==='source-background'?'background-color':null),replaceBackground=property==='background-color'&&input.dataset.forceOpaque==='true';if(property&&sharedStyles?.active){const raw=sharedStyles.getCSS()[property]||sharedStyles.report?.computed?.[property]||input.value,c=parseColor(raw)||parseColor(sharedStyles.report?.computed?.[property])||parseColor(sharedStyles.sample?.computed?.[property])||{hex:input.value,a:1},nextColor=r=>{const next={...sharedStyles.getCSS(),[property]:cssColor(r.hex,r.a),...(replaceBackground?{'background-image':'none'}:{})},used={...sharedStyles.sample?.computed,...sharedStyles.report?.computed};return next;};return {title:'共享规则 · '+property,color:c.hex,alpha:property==='background-color'&&c.a===0&&(sharedStyles.getCSS()['background-image']||sharedStyles.report?.computed?.['background-image']||sharedStyles.sample?.computed?.['background-image']||'none')!=='none'?1:c.a,preview:r=>sharedStyles.previewCSS(nextColor(r)),apply:r=>sharedStyles.setCSS(nextColor(r)),cancel:()=>sharedStyles.cancelPreview()};}if(property){const current=targetAppearance(activePatch(),appearanceLayers?.target),info=projectAppearance(lastSelectionInfo,appearanceLayers?.target),c=parseColor(current.css?.[property]||info?.css?.[property]||input.value)||{hex:input.value,a:1};const nextColor=r=>{const next=structuredClone(getProject().patches[page]||{}),p=next[selected[0]]??={};const item=appearanceLayers?.target?((p.appearance??={})[appearanceLayers.target]??={}):p;(item.css??={})[property]=cssColor(r.hex,r.a);if(appearanceLayers?.target){if(replaceBackground){item.css['background-image']='none';item.gradient=null;}return next;}if(replaceBackground){p.css['background-image']='none';if(p.element?.kind==='snapshot'){delete p.design?.gradient;delete p.design?.background;}else{(p.design??={}).gradient=null;p.design.background='';}}delete p[property];return next;};return {title:property==='background-color'?'背景颜色':property==='border-color'?'边框颜色':'文字颜色',color:c.hex,alpha:property==='background-color'&&(input.dataset.forceOpaque==='true'||info?.backgroundImage!=='none'&&c.a===0)?1:c.a,preview:r=>sendPatches(nextColor(r)),apply:r=>{updatePatches(nextColor(r));colorInputs.refresh();},cancel:()=>sendPatches(getProject().patches[page]||{})};}return null;
 });const choices=installChoices(root),stopMenus=installMenus(root);
 appearanceLayers=createAppearanceLayers($('.source-inspector'),{canCreate:()=>selected.length===1&&!sharedStyles?.active&&!viewportControl?.size().local&&!activePatch().componentRef,get:()=>activePatch().appearance||{},set:items=>{if(selected.length!==1)return;const next=structuredClone(getProject().patches[page]||{});(next[selected[0]]??={}).appearance=items;updatePatches(next);},onTarget:(part,fromCanvas=false)=>{if(part){
 // Explicitly entering an independent decoration must expose its actual
 // editing controls, even if the previous task was layout, text or advanced.
 if(!fromCanvas&&!sharedStyles?.active&&inspector.dataset.category!=='common')setCategory('common');
 if(!fromCanvas&&!sharedStyles?.active)layout.show('properties');
 for(const id of ['type','spacing','advanced','sides']){const module=root.querySelector('[data-module='+id+']');if(module)module.open=false;}for(const id of ['transform','effects']){const module=root.querySelector('[data-module='+id+']');if(module)module.open=true;}}appearance.receive(projectAppearance(lastSelectionInfo?.selector===selected[0]?lastSelectionInfo:null,part));colorInputs.refresh();for(const button of rail.querySelectorAll('[data-dom-tool]'))button.disabled=!!part&&!['cursor','gradient','hand','zoom'].includes(button.dataset.domTool);queueMicrotask(()=>structureInspector.refresh());root.dataset.editingAppearance=part||'';alignBar.inert=false;if(!fromCanvas){command('appearance-target',{part});if(part)command('tool',{tool:'cursor'});sendPatches(getProject().patches[page]||{});}if(localPaintEdit&&localPaintEdit.identity!==localPaintIdentity())closeLocalPaint();if(styleGradientDraft&&styleGradientDraft.identity!==localPaintIdentity())finishStyleGradient(false);gradientPreview=null;gradientTarget.disabled=!!part;gradientEditor.render();},onOwnerAppearance:kind=>{if(kind==='fill'&&lastSelectionInfo?.backgroundImage?.includes('gradient(')){layout.show('gradient');gradientEditor.render();return;}const category=kind==='fill'||kind==='stroke'?'appearance':'layer-effects';setCategory(category);const module=root.querySelector('[data-module='+ (category==='appearance'?'effects':'layer-effects') +']');module.open=true;const field=module.querySelector(kind==='fill'?'[data-css="background-color"]+.color-chip':kind==='stroke'?'[data-css="border-width"]':'[data-css="box-shadow"]');if(kind==='fill')field?.click();else field?.focus({preventScroll:true});},onGradient:()=>{if(!getGradient())setGradient(defaultGradient());layout.show('gradient');gradientEditor.render();},notice:toast});
 const appearanceStack=inspector.querySelector('.object-appearance');
 const appearanceDetails=document.createElement('details');
 appearanceDetails.className='inspector-appearance-detail';
 appearanceDetails.innerHTML='<summary>外观图层与详细编辑</summary>';
 const localBackground=inspector.querySelector('.local-background-disclosure');
 const appearanceDetailBody=document.createElement('div');appearanceDetailBody.className='appearance-detail-content';
 if(localBackground)appearanceDetailBody.append(localBackground);
 appearanceDetailBody.append(appearanceStack);
 styleTransfer.before(appearanceDetails);appearanceDetails.append(appearanceDetailBody);
 professionalWindows.attach('appearance',appearanceDetailBody,{first:false});
 const syncAppearanceDetails=()=>{
  const detached=professionalWindows.isDetached('appearance'),current=inspector.dataset.category;
  appearanceDetails.hidden=detached||(appearanceStack.hidden&&(!localBackground||localBackground.hidden))||inspector.dataset.hasSelection!=='true'||!!sharedStyles?.active;
  if(current==='appearance'||inspector.dataset.appearanceTarget)appearanceDetails.open=true;
 };
 const appearanceDetailObserver=new MutationObserver(syncAppearanceDetails);
 appearanceDetailObserver.observe(inspector,{attributes:true,attributeFilter:['data-category','data-has-selection','data-appearance-target']});
 appearanceDetailObserver.observe(appearanceStack,{attributes:true,attributeFilter:['hidden']});
 if(localBackground)appearanceDetailObserver.observe(localBackground,{attributes:true,attributeFilter:['hidden']});
 inspector.addEventListener('professional-placement',syncAppearanceDetails);
 syncAppearanceDetails();
 const scopedCSSOptions=()=>{const view=viewportControl.size();return {part:appearanceLayers.target,band:view.local?breakpointFor(view.width):null};};
 function removeCurrentCSSOverride(property){
  const key=selected[0];
  if(selected.length!==1||currentEditTarget().editable===false||sharedStyles?.active)return;
  const next=structuredClone(getProject().patches[page]||{}),revised=removeScopedCSSOverride(next[key],property,scopedCSSOptions());
  if(!revised){toast('当前范围没有此属性的局部覆盖');return;}
  if(Object.keys(revised).some(field=>field!=='binding'))next[key]=revised;
  else delete next[key];
  updatePatches(next,{replaceVariants:true,historyLabel:'移除局部覆盖 · '+property});
 }
 const structureInspector=createStructureInspector(inspector,{colorPicker,
  styleScope:()=>layoutImpactLabel({...viewportControl.size(),shared:!!sharedStyles?.active,conditions:sharedStyles?.rule?.conditions}),
  isShared:()=>!!sharedStyles?.active,
  hasOverride:property=>readScopedCSSOverride(getProject().patches?.[page]?.[selected[0]],property,scopedCSSOptions())!==undefined,
  removeOverride:removeCurrentCSSOverride,
  openRule:(id,property)=>{
   if(!sharedStyles.hasEditableRule(id))return;
   sharedStyles.openDirect(id);
   if(!property)return;
   const declarations=$('.shared-declarations'),name=declarations?.querySelector('[data-rule-property]'),value=declarations?.querySelector('[data-rule-value]');
   if(!name||!value)return;
   declarations.open=true;name.value=property;value.value=sharedStyles.rule?.css?.[property]||'';value.focus({preventScroll:true});
  },canOpenRule:id=>!!sharedStyles?.hasEditableRule(id),previewPatch:patch=>{if(selected.length===1){const next=structuredClone(getProject().patches[page]||{});next[selected[0]]=patch;sendPatches(next);}},cancelPreview:()=>sendPatches(getProject().patches[page]||{}),getPatch:activePatch,getStyle:()=>appearanceLayers.target?activePatch().appearance?.[appearanceLayers.target]?.css||{}:activePatch().css||{},getStyleTarget:()=>appearanceLayers.target,setStyle:(css,property)=>{if(sharedStyles?.active){sharedStyles.setCSS(css);return;}if(selected.length!==1)return;const next=structuredClone(getProject().patches[page]||{}),p=patchForStyleEdit(next,selected[0]);css=cssForEdit(p,css);if(appearanceLayers.target){const part=((p.appearance??={})[appearanceLayers.target]??={});part.css=css;if(property==='background-image')delete part.gradient;}else{p.css=css;const fields={'font-size':['fontSize'],opacity:['opacity'],width:['width','scaleX'],height:['height','scaleY'],'background-image':['gradient','background'],fill:['gradient'],stroke:['strokeGradient']};for(const field of fields[property]||[])delete p.design?.[field];if(['color','background-color'].includes(property))delete p[property];}updatePatches(next);},setPatch:patch=>{if(selected.length===1){const next=structuredClone(getProject().patches[page]||{});next[selected[0]]=patch;updatePatches(next);}},command,notice:toast,removePatch:key=>{const next=structuredClone(getProject().patches[page]||{});delete next[key];updatePatches(next);},rebindPatch:key=>{if(selected.length!==1||!lastSelectionInfo||lastSelectionInfo.selector!==selected[0]){toast('请先选择新的目标节点');return;}const next=structuredClone(getProject().patches[page]||{}),old=next[key],target=selected[0],current=next[target]||{};if(!old||old.element){toast('新增对象请恢复原父级或移除此失效修改');return;}if(key.startsWith('@text/')!==target.startsWith('@text/')||old.binding&&(old.binding.tag!==lastSelectionInfo.tag||old.binding.namespace!==lastSelectionInfo.namespace)||old.svgAttrs&&lastSelectionInfo.namespace!=='http://www.w3.org/2000/svg'){toast('请选择具有相同源节点类型的对象');return;}if(Object.keys(old.appearance||{}).some(part=>!lastSelectionInfo.appearance?.some(p=>p.part===part))){toast('目标缺少相同的伪元素');return;}const merged={...old,...current,binding:{tag:lastSelectionInfo.tag,namespace:lastSelectionInfo.namespace}};for(const field of ['design','css','svgAttrs','attributes','variants','appearance'])if(old[field]||current[field])merged[field]={...old[field],...current[field]};delete next[key];next[target]=merged;updatePatches(next);},openSource:(source,selector)=>{let path=source;try{path=decodeURIComponent(new URL(source,frame.src).pathname).replace(/^\//,'');}catch{}if(!getProject().files.some(f=>f.path===path)){toast('此规则无法直接定位到本地源文件');return;}const field=$('#source-file');field.value=path;field.dispatchEvent(new Event('change'));layout.show('source');const code=$('#source-code'),index=code.value.indexOf(selector);if(index>=0){code.focus({preventScroll:true});code.setSelectionRange(index,index+selector.length);}}});
 const maskSources=key=>nodes.filter(node=>node.key!==key&&!node.deleted&&getProject().patches[page]?.[node.key]?.element?.vector);
 function openVisualMask(key){
  const project=getProject(),ownerPage=page,original=project.patches[page]?.[key]?.visualMask;
  const node=nodeByKey.get(key),sources=maskSources(key);
  if(!node||node.locked||node.tag==='group'||node.nodeType===3||viewportControl.size().local||sharedStyles?.active||appearanceLayers?.target)return;
  if(!original&&!sources.length)return;
  const dialog=document.createElement('dialog');
  dialog.className='source-export-modal';
  dialog.setAttribute('aria-label','编辑蒙版');
  dialog.innerHTML='<form method="dialog" class="source-export-body"><h2>编辑蒙版</h2><label>轮廓来源<select name="source"></select></label><label>蒙版类型<select name="mode"><option value="clip">剪切轮廓</option><option value="alpha">透明度</option><option value="luminance">明暗</option></select></label><label><input name="enabled" type="checkbox" checked> 启用</label><label><input name="inverted" type="checkbox"> 反相</label><label><input name="linked" type="checkbox"> 跟随来源路径修改</label><label>蒙版水平偏移（像素）<input type="number" name="offsetX" min="-10000" max="10000" value="0"></label><label>蒙版垂直偏移（像素）<input type="number" name="offsetY" min="-10000" max="10000" value="0"></label><button type="button" data-edit-path>编辑来源路径</button><button type="button" data-move-mask>在画布移动蒙版</button><div class="export-modal-buttons"><button type="button" data-remove>移除蒙版</button><button type="button" data-cancel>取消</button><button type="submit">应用蒙版</button></div></form>';
  const form=dialog.querySelector('form'),source=form.elements.source,remove=form.querySelector('[data-remove]');
  if(original)source.append(new Option('保留当前蒙版轮廓',''));
  for(const item of sources)source.append(new Option(item.name,item.key));
  const selectedSource=sources.find(item=>selected.includes(item.key));
  if(original?.source&&sources.some(item=>item.key===original.source))source.value=original.source;
  else if(!original&&selectedSource)source.value=selectedSource.key;
  const editPath=form.querySelector('[data-edit-path]'),moveMask=form.querySelector('[data-move-mask]');
  moveMask.disabled=!original?.enabled;moveMask.title='编辑已应用蒙版的相对位置；未提交的对话框修改不会应用';
  moveMask.onclick=()=>{if(moveMask.disabled)return;dialog.close();command('select',{key,reveal:true});command('visual-mask-edit');};
  const refreshSource=()=>{editPath.disabled=!source.value||!!nodeByKey.get(source.value)?.locked;form.elements.linked.disabled=!source.value;};
  editPath.onclick=()=>{
   const sourceKey=source.value;
   if(!sourceKey)return;
   dialog.close();
   const shape=project.patches[page]?.[sourceKey]?.element?.shape;
   command('select',{key:sourceKey,reveal:true,editPath:!shape});
  };
  source.onchange=refreshSource;
  form.elements.linked.checked=!!original?.source;
  form.elements.offsetX.value=original?.position?.[0]??0;
  form.elements.offsetY.value=original?.position?.[1]??0;
  refreshSource();
  form.elements.mode.value=original?.mode||'clip';
  form.elements.enabled.checked=original?.enabled??true;
  form.elements.inverted.checked=original?.inverted??false;
  remove.hidden=!original;
  function patchMask(mask){
   if(getProject()!==project||page!==ownerPage||nodeByKey.get(key)?.locked)throw Error('当前图层已变化，请重新选择');
   const next=structuredClone(project.patches[page]||{}),patch=next[key]??={};
   if(mask)patch.visualMask=mask;else delete patch.visualMask;
   if(!Object.keys(patch).length)delete next[key];
   return next;
  }
  function apply(mask){updatePatches(patchMask(mask));dialog.close();}
  remove.onclick=()=>{try{apply(null);}catch(error){toast(error.message);}};
  form.querySelector('[data-cancel]').onclick=()=>dialog.close();
  function formMask(){
   const patches=project.patches[page]||{};
   const vector=source.value?maskVectorFromPatch(patches[source.value]):original&&resolveVisualMask(original,patches).vector;
   if(!vector)throw Error('请选择可用的轮廓来源');
   const linked=form.elements.linked.checked&&source.value;
   const position=[Number(form.elements.offsetX.value),Number(form.elements.offsetY.value)];
   return {mode:form.elements.mode.value,enabled:form.elements.enabled.checked,inverted:form.elements.inverted.checked,
    ...(linked?{source:linked}:{}),...(position.some(Boolean)?{position}:{}),vector:structuredClone(vector)};
  }
  form.onchange=()=>{
   if(!form.checkValidity())return;
   try{sendPatches(patchMask(formMask()));}catch(error){toast(error.message);}
  };
  form.onsubmit=event=>{
   event.preventDefault();
   try{apply(formMask());}catch(error){toast(error.message);}
  };
  dialog.addEventListener('close',()=>{
   if(getProject()===project&&page===ownerPage)sendPatches(project.patches[page]||{});
   dialog.remove();
  },{once:true});
  root.append(dialog);dialog.showModal();
 }
 const workflow=integrateDesktopWorkflow(root,{showPanel:id=>layout.show(id),layerAction:localAction,renameLayer:beginLayerRename,layerState:key=>{
  const node=nodes.find(item=>item.key===key),keys=selected.includes(key)?selected:[key];
  return {node,count:keys.length,mask:node?.tag!=='group'&&node?.nodeType!==3&&!viewportControl.size().local&&(!!getProject().patches[page]?.[key]?.visualMask||!!maskSources(key).length),editable:!sharedStyles?.active&&!appearanceLayers?.target,locked:keys.some(item=>nodes.find(node=>node.key===item)?.locked)};
 },layerCommand:command,openAnimation,openMask:openVisualMask,openLayerMove:()=>{moveDisclosure.open=true;moveDisclosure.scrollIntoView({block:'nearest'});}});
 // Secondary document controls live in a discoverable overflow menu instead of
 // consuming the whole top bar. Moving DOM nodes keeps existing event handlers.
 const optionsMenu=document.createElement('details');optionsMenu.className='ws-window-menu workbench-options-menu';
 optionsMenu.innerHTML='<summary title="网页预览与原稿对照">视图</summary><div class="ws-window-list workbench-options-list"></div>';
 const optionsList=optionsMenu.querySelector('.workbench-options-list');
 for(const control of [root.querySelector('.design-mode-toggle'),root.querySelector('#source-scripts')?.closest('label'),$('#source-refresh'),$('#source-compare')]){
  if(control)optionsList.append(control);
 }
 $('.source-header').append(optionsMenu);
 let lastSharedId=null,sharedCategory=null;function renderShared(rule){setInspectorSelectionAvailable(!!rule||selected.length>0);if(rule)inspector.dataset.nativeSvg='false';if(!rule){if(sharedCategory){setCategory(sharedCategory);sharedCategory=null;}rail.querySelector('[data-dom-tool=gradient]').disabled=false;root.querySelector('#dom-svg').disabled=false;root.querySelector('#dom-svg-paths').disabled=false;lastSharedId=null;const info=selected.length===1&&selected[0]===lastSelectionInfo?.selector?lastSelectionInfo:null;inspector.dataset.nativeSvg=String(info?.namespace==='http://www.w3.org/2000/svg'&&info.tag!=='svg'&&!activePatch().element);appearance.receive(info?{...info,vector:!!activePatch().element?.vector}:null);structureInspector.refresh();renderEditFeedback();return;}root.querySelector('#dom-svg').disabled=true;root.querySelector('#dom-svg-paths').disabled=true;rail.querySelector('[data-dom-tool=gradient]').disabled=root.dataset.styleDocument==='true'&&sharedStyles.report?.namespace==='http://www.w3.org/2000/svg';const angleField=root.querySelector('[data-dom-prop=rotation]');if(root.dataset.styleDocument==='true'&&document.activeElement!==angleField)angleField.value=parseFloat(sharedStyles.report?.computed?.rotate)||0;const changedRule=lastSharedId!==rule.id;if(changedRule){if(!lastSharedId)sharedCategory=inspector.dataset.category;lastSharedId=rule.id;// Shared pseudo rules use the same transform and opacity controls as instances.
 // Preserve the previous category for return, but never inherit a category
 // that hides geometry when entering a different shared appearance target.
 const pseudoRule=sharedStyles.directActive&&(/::(?:before|after)\b/.test(rule.selector)||!!appearanceLayers.target);
 if(root.dataset.styleDocument==='true'||!sharedStyles.directActive||pseudoRule)setCategory('common');
 if(pseudoRule){const module=root.querySelector('[data-module=transform]');if(module)module.open=true;}const names=Object.keys(rule.css).join(' '),open={type:/font|color|text|line-height|letter-spacing/.test(names),effects:/background|border/.test(names),'layer-effects':/shadow|filter|blend/.test(names),spacing:/margin|padding|gap|flex|align|justify/.test(names),advanced:/display|position|width|height|grid|overflow/.test(names)};open.svgpaint=/fill|stroke/.test(names);for(const [id,value]of Object.entries(open)){const module=root.querySelector('[data-module='+id+']');if(module)module.open=value;}}command('style-scope',{active:true,reference:sharedStyles.report?.reference,part:sharedStyles.report?.part||null,design:root.dataset.styleDocument==='true'||!!sharedStyles?.directActive,isolate:root.dataset.styleDocument==='true',keys:sharedStyles.report?.keys||[]});const computed={...sharedStyles.expanded(),...(sharedStyles.sample?.computed||{}),...(sharedStyles.report?.computed||{})},data={selector:sharedStyles.report?.reference||'@shared-rule',name:rule.selector,tag:'style-rule',nodeType:1,namespace:'http://www.w3.org/1999/xhtml',text:null,css:computed,backgroundImage:computed['background-image']||'none',appearance:[],attributes:{},svgCSS:sharedStyles.report?.namespace==='http://www.w3.org/2000/svg'||Object.keys(rule.css).some(k=>/^(?:fill|stroke)(?:-|$)/.test(k)),locked:rule.readOnly};appearance.receive(rule.readOnly||root.dataset.styleDocument==='true'&&selected.length&&!sharedStyles.report?.keys?.includes(selected[0])?null:data);gradientEditor.render();if(sharedStyles.report?.reference&&!sharedStyles.report.keys.includes(selected[0])&&!((root.dataset.styleDocument==='true'||sharedStyles.directActive)&&selected.length&&!changedRule))command('select',{key:sharedStyles.report.reference});else if(sharedStyles.report&&!sharedStyles.report.reference&&selected.length&&!sharedStyles.directActive)command('deselect');renderEditFeedback();}
 sharedStyles=createSharedStyles({root,files,inspector,workspace:layout,getProject,send,commitFiles,colorPicker,notice:toast,onChange:renderShared,visualLibrary:siteDesign.library,refreshVisualLibrary:siteDesign.showStyles,openLibraryResources:options=>{layout.show('styles');siteDesign.showStyles();if(options?.focusName)siteDesign.focusStyleName();},
  insertAsset,openResourceOriginal:openMaster,openStyleOriginal,applyNamedStyle:id=>{try{siteDesign.applyNamedStyle(id);}catch(error){toast(error.message);}},openResources:(masterId,name)=>openComponent(name?{focus:'personal',name}:masterId?{focus:'master',masterId}:undefined),onPathPanel:renderPathList,
 inspectLibraryRule:rule=>{
  layout.show('properties');
  // A direct pseudo rule is an editable visual layer, not just a paint
  // declaration. The generic library router runs after renderShared and
  // must not hide the transform module selected by that entry path.
  if(sharedStyles?.directActive&&/::(?:before|after)\b/.test(rule?.selector||'')){
   setCategory('common');
   for(const id of ['transform','effects']){const module=root.querySelector('[data-module='+id+']');if(module)module.open=true;}
   return;
  }
  const keys=Object.keys(rule?.css||{});
  const visual=keys.some(key=>/^(?:background|border|box-shadow|filter|opacity|fill|stroke)/.test(key));
  const typography=keys.some(key=>/^(?:font|text|color|letter-spacing|line-height)/.test(key));
  if(visual||typography){
   setCategory(visual?'appearance':'text');
   const module=$('[data-module="'+(visual?'effects':'type')+'"]');if(module)module.open=true;
  }else if(keys.length&&keys.every(key=>key.startsWith('--'))){
   const settings=$('.workspace-technical'),declarations=$('.shared-declarations');
   if(settings)settings.open=true;if(declarations)declarations.open=true;
  }else setCategory('layout');
 },openGradient:()=>{if((sharedStyles.sample?.namespace||sharedStyles.report?.namespace)==='http://www.w3.org/2000/svg'){toast('SVG渐变请返回实例，在网页画布用G工具调整；此处共享CSS可修改填充与描边颜色。');return;}const existing=sharedStyles.paintImage;if(!getGradient()&&/(?:gradient|var)\(/.test(existing)){toast('此填充由变量或复合表达式控制，已保留原样；请在变量入口或源文件编辑其定义。');return;}if(!getGradient()){sharedStyles.setCSS(sharedStyles.gradientCSS(gradientPaint(defaultGradient(),200,100)));}showGradientPane();},openSource:(path,selector)=>{const file=$('#source-file');file.value=path;file.dispatchEvent(new Event('change'));layout.show('source');const code=$('#source-code'),index=code.value.indexOf(selector);code.focus({preventScroll:true});if(index>=0)code.setSelectionRange(index,index+selector.length);},onMode:(active,options={})=>{closeLocalPaint();$('#canvas-breakpoint').disabled=active;$('#canvas-breakpoint').title=active?'共享规则按所选原条件写回；请在样式列表选择相应媒体条件':'只改当前设备';command('style-scope',{active,restoreSelection:!options.preserveTarget,keepAppearance:!!options.keepAppearance,design:root.dataset.styleDocument==='true'||!!sharedStyles?.directActive,isolate:root.dataset.styleDocument==='true',keys:sharedStyles.report?.keys||[]});if(!active&&selected.some(k=>['html','body'].includes(k)))command('deselect');gradientPreview=null;}});
 const provenanceButton=document.createElement('button');provenanceButton.type='button';provenanceButton.className='style-provenance-entry';provenanceButton.dataset.showStyleProvenance='';provenanceButton.textContent='样式详情';provenanceButton.title='查看当前属性来自对象、共享规则、断点或父级';provenanceButton.onclick=()=>structureInspector.reveal();$('.style-edit-context').append(provenanceButton);
 for(const property of ['background-color','color','opacity','border-radius','font-size','font-family']){
  const field=root.querySelector('[data-css='+property+']'),label=field?.closest('label');
  if(!label)continue;
  const source=document.createElement('button');source.type='button';source.className='parameter-source-button';
  source.dataset.parameterSource=property;source.innerHTML=icon('link',13);source.setAttribute('aria-label','查看'+({color:'文字颜色','background-color':'背景填充',opacity:'不透明度','border-radius':'圆角','font-size':'字号','font-family':'字体'})[property]+'的来源');
  source.title=source.getAttribute('aria-label');source.onclick=event=>{event.preventDefault();if(selected.length===1)structureInspector.reveal(property,source);};label.append(source);
 }
 // Opening the narrow property tray while the gradient tool is active should
 // reveal its controls, not restart at the top of the general inspector.
 root.querySelector('[data-compact-dock-toggle=right]')?.addEventListener('click',()=>{
  if(root.dataset.activeTool!=='gradient'||inspector.dataset.category!=='appearance')return;
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   if(root.querySelector('.workspace-layout')?.dataset.compactDock!=='right'||!inlineGradient.contains(gradientContainer))return;
   const target=inlineGradient.getBoundingClientRect(),view=inspector.getBoundingClientRect();
   if(target.height>0&&view.height>0)inspector.scrollTop+=target.top-view.top-8;
  }));
 });
 contextProperties=createContextProperties({root,before:alignBar,command,editPublicOriginal:master=>openMaster(master.id),openAppearance:()=>{layout.show('properties');setCategory('appearance');},openText:()=>{if(professionalWindows.isDetached('text'))openProfessional('text');else{layout.show('properties');setCategory('text');}},openComponent,editInteractionPaint:()=>interactionStatePanel.editPaint(),openVisualGradient:()=>{
  if(selected.length!==1||!currentEditTarget().editable||sharedStyles.active)return;
  if(styleGradientDraft){styleGradientActions.querySelector('[data-style-gradient-apply]').focus();return;}
  closeLocalPaint();paintTarget=gradientTarget.value='fill';
  const existing=getGradient(),image=lastSelectionInfo?.backgroundImage||'none';
  if(!existing&&image!=='none'){toast('此背景含图片或复合填充，请在多层背景中编辑相应图层。');return;}
  styleGradientDraft={value:existing||defaultGradient(),identity:localPaintIdentity(),page,key:selected[0],anchor:document.activeElement};
  styleGradientActions.hidden=false;gradientTarget.disabled=true;gradientContainer.dataset.styleGradientDraft='true';
  setGradient(styleGradientDraft.value,'preview');
  showGradientPane(true);
  command('tool',{tool:'gradient'});command('gradient-view',{gradient:styleGradientDraft.value,target:'fill',path:pathIndex});
  styleGradientActions.querySelector('[data-style-gradient-apply]').focus({preventScroll:true});
 },openVisualEffects:()=>openProfessional('layer-effects'),openVisualType:()=>openProfessional('text'),openVisualAppearance:()=>{layout.show('properties');setCategory('appearance');appearanceRoot.querySelector('[data-module=effects]')?.scrollIntoView({block:'nearest'});},splitFrame:axis=>{if(selected.length!==1)return;command(axis==='merge'?'guided-merge':'guided-split',{key:selected[0],axis});},canSplit:()=>{const info=lastSelectionInfo,patch=activePatch();return selected.length===1&&!sharedStyles.active&&!appearanceLayers.target&&!viewportControl.size().local&&info?.selector===selected[0]&&!info.locked&&!info.text?.trim()&&!patch.componentRef&&['section','article','main','div','header','footer','nav','aside'].includes(info.tag);},canMerge:()=>[2,3].includes(lastSelectionInfo?.layoutChildCount)&&lastSelectionInfo.layoutChildren?.every(child=>child.framePartition),openGradient:()=>showGradientPane(),openCanvasGradient:()=>{closeLocalPaint();paintTarget=gradientTarget.value='fill';const image=lastSelectionInfo?.backgroundImage||'none';if(!getGradient()){if(image!=='none'){toast('当前背景含有图片或复合填充，已保留原样；请先明确替换。');return;}setGradient(defaultGradient());}layout.show('gradient',false);revealGradient.hidden=false;inlineGradient.append(gradientContainer);gradientEditor.render();setCategory('appearance');if(root.clientWidth>650)layout.show('properties');command('tool',{tool:'gradient'});command('gradient-view',{gradient:getGradient(),target:'fill',path:pathIndex});},quickStyle:changes=>{if(selected.length!==1||sharedStyles?.active||currentEditTarget().part||!currentEditTarget().editable)return;const next={...targetAppearance(activePatch(),null).css};for(const [key,value] of Object.entries(changes)){if(value===null)delete next[key];else next[key]=value;}setAppearanceCSS(changes['border-radius']!==undefined&&changes['border-radius']!==null?uniformRadiusEdit(next,changes['border-radius']):next,{replaceBackground:changes['background-image']==='none'});},reverseGradient:()=>{const gradient=getGradient();if(gradient){setGradient(reverseGradient(gradient));gradientEditor.render();}},openLayout:()=>{if(professionalWindows.isDetached('layout'))openProfessional('layout');else{layout.show('properties');setCategory('layout');}const module=$('[data-module=layout]');module.open=true;module.scrollIntoView({block:'nearest'});command('layout-overlay',{active:true});},getState:()=>{const info=lastSelectionInfo?.selector===selected[0]?lastSelectionInfo:null,v=viewportControl.size();const rr=info?.rect;let screenBounds;return {get screenBounds(){if(screenBounds!==undefined)return screenBounds;if(!rr||!Number.isFinite(rr.x)||!Number.isFinite(rr.y))return screenBounds=null;const fr=frame.getBoundingClientRect(),scale=fr.width/(frame.offsetWidth||fr.width||1);return screenBounds={left:fr.left+rr.x*scale,top:fr.top+rr.y*scale,right:fr.left+(rr.x+rr.w)*scale,bottom:fr.top+(rr.y+rr.h)*scale};},targetKey:selected[0],styleBoard:page===getProject().editorStylePage,htmlVisual:info?.namespace==='http://www.w3.org/1999/xhtml'&&info.nodeType!==3&&!['img','video','iframe','canvas'].includes(info.tag),fillCSS:info?.background,hasBackgroundImage:!!info?.backgroundImage&&info.backgroundImage!=='none',count:selected.length,name:sharedStyles?.active?(namedSiteStyle(sharedStyles.rule)||'共享外观'):info?.name,part:currentEditTarget().part,shared:!!sharedStyles?.active,matches:sharedStyles?.report?.count,conditions:sharedStyles?.rule?.conditions,local:v.local,breakpoint:breakpointFor(v.width),layout:layoutState(),stateEditing:interactionStatePanel.activeAppearance,stateColor:interactionStatePanel.activeColor,container:!!info&&(info.text===null||!info.text?.trim())&&info.namespace!=='http://www.w3.org/2000/svg'&&!activePatch().element?.vector&&!['img','image','input','video','iframe','canvas'].includes(info.tag)&&!currentEditTarget().part,gradient:getGradient(),paintTarget,imageFill:!!activePatch().element?.imageFill,imageEditing,component:!!activePatch().componentRef,componentHidden:!!activePatch().design?.hidden,raster:activePatch().element?.kind==='image'&&!activePatch().componentRef,publicComponent:getProject().components?.find(master=>master.id===activePatch().componentRef?.masterId&&(master.nav||['header','nav','footer'].includes(master.template.element.snapshot?.tag))),pathMode:root.querySelector('[data-dom-tool=path]')?.classList.contains('active'),anchor:lastPathAnchor?.key===selected[0]?lastPathAnchor:null,gradientMode:root.dataset.activeTool==='gradient',text:info?.nodeType===3||typeof info?.text==='string'&&!!info.text.trim(),textBlock:['article','section','div','aside','button','a'].includes(info?.tag),polygon:activePatch().element?.shape?.kind==='polygon',vector:!!activePatch().element?.vector,nativeSVG:info?.namespace==='http://www.w3.org/2000/svg',locked:!currentEditTarget().editable};}});
 inspector.prepend(professionalRail,categoryTabs);
 designerHelp=installDesignerHelp(root);
 const targetSummary=document.createElement('div');targetSummary.className='edit-target-summary';targetSummary.setAttribute('role','status');root.querySelector('.style-edit-context>div').after(targetSummary);
 const objectHead=$('.style-edit-context');
 objectHead.classList.add('inspector-object-head');
 objectHead.append(selectionPath,inspectorTarget);contextProperties.mountScope(sharedStyles.scopeControls);sharedStyles.scopeControls.addEventListener('click',e=>{if(e.target.closest('[data-instance-styles]'))layout.show('properties');});sharedStyles.scopeControls.querySelector('[data-instance-styles]').addEventListener('reveal-properties',()=>layout.show('properties'));renderEditFeedback();
 let sourceGestureCSS=null;function sharedGesture(data,preview=false){if(root.dataset.styleDocument==='true'||sharedStyles.directActive){const key=selected[0],patch=data.patches?.[key];if(!patch)return;try{sourceGestureCSS??=sharedStyles.getCSS();const next=cssFromGesture({css:sourceGestureCSS,used:data.styleBase||sharedStyles.report?.computed||{},patch,before:data.styleBefore?.[key]||getProject().patches[page]?.[key]||{},part:sharedStyles.report?.part});if(patch.design?.gradient||patch.appearance?.[sharedStyles.report?.part]?.gradient)next['background-image']=sharedStyles.gradientCSS(next['background-image'],sourceGestureCSS)['background-image'];if(preview)sharedStyles.previewCSS(next);else{sourceGestureCSS=null;sharedStyles.setCSS(next);sendPatches(getProject().patches[page]||{});}}catch(error){toast(error.message);if(!preview){sourceGestureCSS=null;sharedStyles.cancelPreview();sendPatches(getProject().patches[page]||{});}}return;}const p=data.patches?.[selected[0]];if(!p)return;const next=sharedStyles.getCSS(),part=sharedStyles.report?.part,appearance=part?p.appearance?.[part]:null,base=part?getProject().patches[page]?.[selected[0]]?.appearance?.[part]:null;if(appearance){for(const [name,value]of Object.entries(appearance.css||{}))if(value!==base?.css?.[name])next[name]=value;if(appearance.gradient)next['background-image']=gradientPaint(appearance.gradient,parseFloat(sharedStyles.report?.computed?.width)||200,parseFloat(sharedStyles.report?.computed?.height)||100);}if(p.design?.width!==undefined)next.width=p.design.width+'px';if(p.design?.height!==undefined)next.height=p.design.height+'px';if(p.design?.gradient)next['background-image']=gradientPaint(p.design.gradient,p.design?.width||lastSelectionInfo?.rect?.w||200,p.design?.height||lastSelectionInfo?.rect?.h||100);if(preview)sharedStyles.previewCSS(next);else{sharedStyles.setCSS(next);sendPatches(getProject().patches[page]||{});}}
 const sharedReset=e=>{if(!sharedStyles.active||!e.target.closest('.appearance-reset'))return;const module=e.target.closest('[data-module]')?.dataset.module,group=appearance.modules.find(g=>g.id===module);if(!group)return;e.preventDefault();e.stopImmediatePropagation();const next=sharedStyles.getCSS();for(const [key]of group.fields)delete next[key];for(const key of ({type:['font'],spacing:['margin','padding','flex'],effects:['background','border'],advanced:['grid'],svgpaint:['fill','stroke']}[module]||[]))delete next[key];sharedStyles.setCSS(next);};root.addEventListener('click',sharedReset,true);
 const stopScrub=installScrub(root,{begin:()=>{if(sharedStyles?.active)sharedStyles.begin();adjusting={before:structuredClone(getProject().patches[page]||{}),viewport:viewportControl.size(),view:viewportControl.capture()};command('begin-adjust');},preview:input=>{if(input.dataset.domProp)command('geometry',{[input.dataset.domProp]:Number(input.value),preview:true});else input.dispatchEvent(new Event('input',{bubbles:true}));},commit:input=>{input.dispatchEvent(new Event('change',{bubbles:true}));const before=adjusting?.before;if(sharedStyles?.active)sharedStyles.end();adjusting=null;if(before&&JSON.stringify(before)!==JSON.stringify(getProject().patches[page]||{}))commit(page,before,structuredClone(getProject().patches[page]||{}));command('end-adjust');},cancel:input=>{if(sharedStyles?.active)sharedStyles.cancelPreview();if(adjusting){getProject().patches[page]=adjusting.before;if(['canvas-width','canvas-height'].includes(input.id)){viewportControl.restoreDimensions(adjusting.viewport);viewportControl.restore(adjusting.view);}}gradientPreview=null;gradientEditor.cancelPreview();command('cancel-adjust');sendPatches(getProject().patches[page]||{});adjusting=null;}});
 let previousCreationCategory=null;
 function creationMode(active){
  if(active&&previousCreationCategory===null){
   previousCreationCategory=inspector.dataset.category||'common';
   if(sharedStyles.active)sharedStyles.leave();
   if(appearanceLayers.target)command('appearance-target',{part:null});
   setCategory('common');
  }else if(!active&&previousCreationCategory!==null){
   setCategory(previousCreationCategory);previousCreationCategory=null;command('guided-leave');
  }
  if(active)root.dataset.creationWorkspace='layout';else delete root.dataset.creationWorkspace;
 }
 function creationDispatch(action,data){
  if(!ready)return;
  const mode=$('#source-select-mode');
  if(action==='guided-measure-gap'&&!mode?.checked)return;
  if(mode&&!mode.checked){mode.checked=true;mode.dispatchEvent(new Event('change',{bubbles:true}));}
  if(action==='guided-arm-region'){
   const master=data.quick&&selectedFrameMaster();
   if(master){
    const element=structuredClone(master.template.element);
    materializeComponentInstance(element,master,getProject().components);
    data={...data,snapshot:element.snapshot,preset:master.id};
   }else if(data.quick&&framePresetChoice==='unstyled')data={...data,preset:'unstyled'};
  }
  command(action,data);
 }
 function requestComponentCapture(key,{master=false}={}){
  if(!ready||!master&&(selected.length!==1||key!==selected[0]))return Promise.reject(Error('请先选中一个可编辑的容器'));
  return new Promise((resolve,reject)=>{
   const request=crypto.randomUUID(),timeout=setTimeout(()=>{captureRequests.delete(request);reject(Error('画布没有返回组件内容'));},3000);
   captureRequests.set(request,{resolve,reject,timeout,key,page,projectId:getProject().id});
   const project=getProject();
   command('component-capture',{request,key,master,...(page===project.editorStylePage?{siteRules:siteStyleRules(project)}:{})});
  });
 }
 let pendingStyleDrop=null;
 const flowResourceDrops=new Map();
 return {creationMode,creationDispatch,openResponsiveAudit,openGuideCategory(category){
  if(category==='interaction')openProfessional('interaction');
  else if(category==='appearance'){layout.show('properties');setCategory('appearance');}
 },clearResourceDrop(){command('resource-drop-clear');},resolveResourceFlowDrop(x,y){
  const rect=frame.getBoundingClientRect(),scale=rect.width/frame.offsetWidth;
  if(!ready||!scale||sharedStyles.active||viewportControl.size().local)return Promise.resolve(null);
  const request=crypto.randomUUID(),projectId=getProject().id;
  return new Promise(resolve=>{
   const timer=setTimeout(()=>{flowResourceDrops.delete(request);resolve(null);},1200);
   flowResourceDrops.set(request,d=>{clearTimeout(timer);resolve(page===d.page&&getProject().id===projectId?d.placement?.flow||null:null);});
   command('style-drop-target',{request,flow:true,x:(x-rect.left)/scale,y:(y-rect.top)/scale});
  });
 },previewStyleDrop(x,y,flow=false){
  const rect=frame.getBoundingClientRect(),scale=rect.width/frame.offsetWidth;
  if(!ready||!scale||sharedStyles.active||viewportControl.size().local)return;
  command('style-drop-target',{preview:true,flow,x:(x-rect.left)/scale,y:(y-rect.top)/scale});
 },dropStyle(id,x,y,flow=false){
  const rect=frame.getBoundingClientRect(),scale=rect.width/frame.offsetWidth;
  if(!ready||!scale||sharedStyles.active||viewportControl.size().local){toast('请先回到对象整体及全尺寸编辑，再应用外观');return;}
  const request=crypto.randomUUID();pendingStyleDrop={request,id,page};
  command('style-drop-target',{request,flow,x:(x-rect.left)/scale,y:(y-rect.top)/scale});
 },publicContentTargets(){return nodes.filter(node=>!node.parent&&!node.hidden&&!node.locked&&!node.deleted&&['main','section','article','aside'].includes(node.tag)).map(({key,name,tag})=>({key,name,tag}));},clearInteractionPreview:interactionStatePanel.stopPreview,requestComponentCapture,reviewWidth(width){viewportControl.setWidth(width);openResponsiveAudit();},refreshStyles:()=>{sharedStyles.refreshDock();sharedStyles.refresh();sharedStyles.sync();if(siteDesign.element.getClientRects().length)siteDesign.refresh();},compareOriginal(active){if(!ready)return false;if(active&&(adjusting||transforming||sharedStyles.pending))return false;if(comparing===!!active)return true;comparing=!!active;root.classList.toggle('is-comparing',comparing);if(comparing){send({type:'source-mode',selecting:false});send({type:'source-patches',patches:{},compiled:true});}else{sendPatches(getProject().patches[page]||{});send({type:'source-mode',selecting:!!root.querySelector('#source-select-mode')?.checked});}return true;},capturePageView,synchronizePageViews,loading:({preservePageView=true}={})=>{
  if(!preservePageView)lastReadyPage=null;
  if(lastReadyPage!==getProject().entry){
   capturePageView();
   if(ready&&synchronizedPageView&&lastReadyPage!==getProject().editorStylePage)synchronizedPageView=currentObservation();
  }
  nativeMoveTicket++;nativeMoveReady=false;nativeSelect.value='';refreshContainerMove();
  pendingWidthSource=null;responsiveAudit.clear();comparing=false;root.classList.remove('is-comparing');ready=false;lastSelectionInfo=null;bounds=null;setInspectorSelectionAvailable(false);layoutPanel.setGridPending(true);syncReferenceTools();root.dataset.canvasLoading='true';syncCanvasView();},verifyBindings:async()=>{if(!ready)throw Error('画布尚未加载完成');await new Promise(resolve=>{const id=crypto.randomUUID();const timer=setTimeout(resolve,3000);flushes.set(id,()=>{clearTimeout(timer);resolve();});command('flush',{request:id});});if(structureInspector.issues.length)throw Error('有 '+structureInspector.issues.length+' 处失效修改，请先在结构诊断中处理');},refreshPrecision:()=>precisionUI.replace(getProject().editorPrecision),currentPage:()=>page,appearanceSelection:key=>!sharedStyles?.active&&selected.length===1&&selected[0]===key?appearanceLayers?.target||null:null,insertAsset,insertQuick:kind=>command('insert-quick',{kind}),showPanel:(id)=>layout.show(id),editPatch(key,patch){const next=structuredClone(getProject().patches[page]||{});next[key]=patch;updatePatches(next);},viewportWidth:()=>viewportControl.size().width,selectLayer:key=>command('select',{key,reveal:true}),canvasDropPoint(x,y){
 const rect=frame.getBoundingClientRect(),scale=rect.width/frame.offsetWidth;
 if(!ready||!scale||x<rect.left||x>rect.right||y<rect.top||y>rect.bottom)return null;
 return {x:Math.round((x-rect.left)/scale+scroll.x),y:Math.round((y-rect.top)/scale+scroll.y)};
 },pending:()=>transforming||!!adjusting||sharedStyles.pending,flush(){sharedStyles.flush();if(!ready)return Promise.resolve();return new Promise(resolve=>{const id=crypto.randomUUID(),timer=setTimeout(()=>{flushes.delete(id);resolve();},2000);flushes.set(id,()=>{clearTimeout(timer);resolve();});command('flush',{request:id});});},destroy(){window.removeEventListener('keydown',escapeStyleGradient,true);window.removeEventListener('keydown',escapeV10Menu,true);viewObserver.disconnect();delete root.dataset.canvasLoading;professionalViewport.removeEventListener('change',placeProfessionalTabs);professionalWindows.destroy();compactFooter.removeEventListener('change',packFooter);balancedFooter.removeEventListener('change',packFooter);shortDesktop.removeEventListener('change',syncInspectorPriority);responsiveAudit.clear();root.classList.remove('is-comparing');designSession.clear('html');feedbackDestroyed=true;for(const family of familyButtons)family.destroy();cancelAnimationFrame(feedbackFrame);root.removeEventListener('click',sharedReset,true);root.removeEventListener('pointerdown',closeRailMore,true);cancelColorSample();document.removeEventListener('keydown',sampleEscape,true);designerHelp.destroy();imageAssets.clear();contextProperties.destroy();sharedStyles.destroy();structureInspector.destroy();appearanceLayers.destroy();workflow.destroy();root.removeEventListener('change',commitFocus);root.removeEventListener('focusin',focusInput);root.removeEventListener('change',protectChange,true);precisionUI.destroy();finishCopy(false);gradientEditor.destroy();colorInputs.destroy();colorPicker.destroy();choices.destroy();stopMenus();appearanceDetailObserver.disconnect();parameterModules.destroy();stopScrub();layout.destroy();viewportControl.destroy();root.removeEventListener('change',geometryChange);root.removeEventListener('click',click);document.removeEventListener('keydown',escapeLayerDrag,true);document.removeEventListener('keydown',keydown,true);document.removeEventListener('keyup',keyup,true);for(const done of flushes.values())done();flushes.clear();for(const pending of captureRequests.values()){clearTimeout(pending.timeout);pending.reject(Error('画布已关闭'));}captureRequests.clear();},receive(d){
 if(d.type==='source-style-drop-target'){
  const resolveFlow=flowResourceDrops.get(d.request);if(resolveFlow){flowResourceDrops.delete(d.request);resolveFlow(d);return;}
  if(pendingStyleDrop?.request!==d.request)return;
  const target=pendingStyleDrop;pendingStyleDrop=null;
  if(target.page!==page)return;
  if(!d.key&&!d.placement){toast('此位置不能应用或插入外观；请检查选区、锁定与断点范围');return;}
  try{if(d.placement){const key=siteDesign.insertNamedStyle(target.id,d.placement);command('select-keys',{keys:[key]});}else siteDesign.dropStyle(target.id,d.key);}catch(error){toast(error.message);}
  return;
 }
 if(d.type==='source-style-view'&&sharedStyles.active){if(d.bounds)viewportControl.focus(d.bounds);else toast('此对象没有可测量的可见边界；请检查显示条件或使用属性面板');return;}if(d.type==='source-command'&&d.action==='style-text'&&sharedStyles.documentActive){setCategory('text');const module=root.querySelector('[data-module=type]');module.open=true;module.querySelector('[data-css=font-size]')?.focus({preventScroll:false});return;}if(!sharedStyles.active||d.type!=='source-select')workflow.receive(d);structureInspector.receive(d);sharedStyles.receive(d);if(d.type==='source-style-preview'&&sharedStyles.active){sharedGesture(d,true);return;}if(d.type==='source-style-cancel'&&sharedStyles.active){sourceGestureCSS=null;sharedStyles.cancelPreview();return;}
  if(d.page)page=d.page;if(d.type==='source-ready'){alignBalancedFooter();cancelColorSample(false);imageAssets.clear();const pageChanged=lastReadyPage!==page;const previous=pageChanged?readPageView(getProject(),page):null;if(pageChanged){
   originalViewBounds=null;
   awaitingOriginalFit=!!root.dataset.originalViewKey&&!previous;
   selected=previous?.selected||[];
   collapsed=new Set(previous?.collapsed||[]);
   scopeKey=null;scopeTabs=[{key:null,name:'网页'}];scopeViews.clear();tabs();
   const observation=page!==getProject().editorStylePage&&synchronizedPageView||previous;
   if(observation)restoreObservation(observation,previous?.dimensions.local??false);
  }
  syncOriginalFitControl();
  lastReadyPage=page;sharedStyles.refresh();sharedStyles.sync();precisionUI.refresh();importedGradients.clear();ready=true;delete root.dataset.canvasLoading;syncCanvasView();refreshSampleColor();
  const reselect=[...selected];
  sendPatches(getProject().patches[page]||{});
  if(previous){
   let parent=null;
   for(const key of previous.isolation){
    command('scope',{key,restoreFrom:parent});
    parent=key;
   }
   command('restore-scroll',(page!==getProject().editorStylePage&&synchronizedPageView||previous).documentScroll);
   command('select-keys',{keys:reselect});
  }else{
   if(scopeKey)command('scope',{key:scopeKey});
   if(pageChanged&&synchronizedPageView&&page!==getProject().editorStylePage)command('restore-scroll',synchronizedPageView.documentScroll);
   reselect.forEach((key,i)=>command('select',{key,add:i>0}));
  }
  // Wait for the new iframe's rebuilt tree and restored selection before
  // exposing a destination from the previous preview.
  command('native-move-tree',{ticket:nativeMoveTicket});
 }
  if(d.type==='source-structure-ready'&&d.ticket===nativeMoveTicket){
   nativeMoveReady=true;refreshContainerMove();return;
  }
  if(d.type==='source-responsive-audit'){responsiveAudit.receive(d);return;}
  if(d.type==='source-view'){scroll=d.scroll||scroll;precisionUI.receiveScroll(scroll);}if(d.type==='source-guide')precisionUI.guide(d,!!d.preview);
  if(d.type==='source-flushed'){flushes.get(d.request)?.();flushes.delete(d.request);}
  if(d.page)page=d.page;
  if(d.type==='source-scope'){
   if(d.key&&!$('#source-select-mode').checked){$('#source-select-mode').checked=true;$('#source-select-mode').dispatchEvent(new Event('change',{bubbles:true}));}
   selectionAnchor=null;
   if(!d.restoring)scopeViews.set(scopeKey,viewportControl.capture());
   scopeKey=d.key;
   const index=scopeTabs.findIndex(t=>t.key===scopeKey);
   scopeTabs=index>=0?scopeTabs.slice(0,index+1):[...scopeTabs,{key:scopeKey,name:d.name}];
   tabs();
   if(!d.restoring){
    if(scopeViews.has(scopeKey))viewportControl.restore(scopeViews.get(scopeKey));
    else if(d.bounds)viewportControl.focus(d.bounds);
    else viewportControl.fit();
   }
  }
  if(d.type==='source-ready'){
   if(pendingLayerEffects&&(pendingLayerEffects.page!==page||pendingLayerEffects.documentId!==getProject().id))pendingLayerEffects=null;
   if(pendingLayerMenu&&(pendingLayerMenu.page!==page||pendingLayerMenu.id!==getProject().id))pendingLayerMenu=null;
  }
  if(d.type==='source-dismiss-context-menu'){closeV10Menu();return;}
  if(d.type==='source-context-menu'){
   if(d.key&&!(selected.length===1&&selected[0]===d.key))return;
   const rect=frame.getBoundingClientRect(),x=rect.left+d.x*rect.width/frame.offsetWidth,y=rect.top+d.y*rect.height/frame.offsetHeight;
   if(Number.isFinite(x)&&Number.isFinite(y))showLayerMenu(d.key,x,y,frame);return;
  }
  if(d.type==='source-tree'){if(!Array.isArray(d.nodes)||d.nodes.length>10000)return;nodes=d.nodes.filter(n=>n&&typeof n.key==='string'&&n.key.length<=3000).map(n=>({...n,name:String(n.name||n.tag).slice(0,120)}));nodeByKey=new Map(nodes.map(node=>[node.key,node]));root.dataset.blankCanvas=String(!nodes.length&&!Object.values(getProject().patches[page]||{}).some(p=>p.element&&!p.design?.deleted));revealSelection();renderLayers();sharedStyles.refreshDock();if(siteDesign?.library.getClientRects().length)siteDesign.refresh();}
  if(d.type==='source-selection'&&!Array.isArray(d.selected))return;
  if(d.type==='source-selection'&&d.selected.length===1&&d.selected[0]===root.dataset.originalViewKey
   &&d.bounds&&[d.bounds.x,d.bounds.y,d.bounds.w,d.bounds.h].every(Number.isFinite)&&d.bounds.w>0&&d.bounds.h>0){
   originalViewBounds={...d.bounds};
   if(awaitingOriginalFit){
    awaitingOriginalFit=false;
    // The selected item's iframe bounds already include its current page
    // scroll. Wait for dock layout to settle before centering its viewport.
    const fittedPage=page,key=d.selected[0];
    requestAnimationFrame(()=>{if(page===fittedPage&&ready&&root.dataset.originalViewKey===key)fitCurrentDocument();});
   }
  }
  if(d.type==='source-selection'&&styleGradientDraft&&(d.selected.length!==1||d.selected[0]!==styleGradientDraft.key))finishStyleGradient(false);
 if(d.type==='source-selection'&&pendingColorSample&&(d.selected.length!==1||d.selected[0]!==pendingColorSample.key))cancelColorSample();
  if(d.type==='source-selection'){lastPathAnchor=d.pathAnchor||null;if(d.imageEditing&&!imageEditing){const module=$('[data-module=image-fill]');if(module){module.open=true;module.classList.remove('category-excluded');}}imageEditing=!!d.imageEditing;if(!sharedStyles.active)appearanceLayers.syncTarget(d.appearanceTarget||null);setInspectorSelectionAvailable(d.selected.length>0||!!sharedStyles.active);if(d.selected.length!==1)appearanceLayers.receive(null);const previousSelection=selected.join('|');if(d.selected.length!==1||lastSelectionInfo?.selector!==d.selected[0]){lastSelectionInfo=null;appearance.receive(null);}selected=d.selected;if(localPaintEdit&&localPaintEdit.identity!==localPaintIdentity())closeLocalPaint();if(styleGradientDraft&&styleGradientDraft.identity!==localPaintIdentity())finishStyleGradient(false);sharedStyles.refreshDock();if(selected.length!==1&&!sharedStyles.active)useInspectorKind(selected.length?'multiple':'none');if(selected.length!==1)$('#source-selection').textContent=selected.length?`已选择 ${selected.length} 个对象 · 可整体变换、对齐和分布`:'请选择对象';if(previousSelection!==selected.join('|')){if(!sharedStyles.active&&selected.length===1)appearance.receive(null);animationPanel.clear();pendingReveal=true;pendingLayerFocus=true;revealSelection();selectionPath.replaceChildren();if(selected.length&&!sharedStyles.active&&!professionalWindows.panels.some(p=>layout.isOpen(p.id)))layout.show('properties');}bounds=d.bounds;scroll=d.scroll||{x:0,y:0};precisionUI.receiveScroll(scroll);$('#source-export').disabled=d.transforming;for(const el of rail.querySelectorAll('[data-dom-tool]'))el.classList.toggle('active',el.dataset.domTool===d.tool);for(const family of familyButtons)family.activate(d.tool);$('#dom-selection-info').textContent=d.transforming?'自由变换 · Enter 确认 / Esc 取消':({text:'文字',rect:'矩形',rounded:'圆角矩形',ellipse:'椭圆',line:'直线',polygon:'多边形'})[d.tool]?`${({text:'文字',rect:'矩形',rounded:'圆角矩形',ellipse:'椭圆',line:'直线',polygon:'多边形'})[d.tool]} · 单击创建 / 拖拽定尺寸`:selected.length?`已选择 ${selected.length} 个图层`:'选择、拖动或绘制';if(bounds&&selected.length)for(const key of ['x','y','w','h'])if($(`[data-dom-prop="${key}"]`)!==document.activeElement&&!root.classList.contains('is-scrubbing'))$(`[data-dom-prop="${key}"]`).value=Math.round((bounds[key]+(key==='x'?scroll.x:key==='y'?scroll.y:0))*100)/100;if(selected.length&&$('[data-dom-prop=rotation]')!==document.activeElement&&!root.classList.contains('is-scrubbing'))$('[data-dom-prop=rotation]').value=Math.round((d.appearanceTarget?d.appearanceRotation:activePatch().design?.rotation||0)*100)/100;renderLayers();}
  if(d.type==='source-selection'){$('#dom-reset-size').disabled=!selected.length||!!d.locked;if(selected.length&&!root.classList.contains('is-scrubbing'))for(const axis of ['scaleX','scaleY']){const input=$(`[data-dom-prop="${axis}"]`);if(input!==document.activeElement)input.value=Math.round((activePatch().design?.[axis]??1)*100)/100;}for(const b of root.querySelectorAll('[data-layout-mode]')){b.disabled=!selected.length||!!d.locked;if(selected.length!==1)b.setAttribute('aria-pressed','false');}for(const b of labels.querySelectorAll('button'))b.disabled=!selected.length;for(const button of resizeOptions.querySelectorAll('button')){button.setAttribute('aria-pressed',String(button.dataset.resizeMode===(d.resizeMode||'bounds')));button.disabled=!!d.transforming;}for(const b of alignBar.querySelectorAll('.alignment-buttons button'))b.disabled=!selected.length;for(const b of distribution.querySelectorAll('button'))b.disabled=selected.length<2||!!d.locked;if(selected.length!==1||d.locked||activePatch().element?.kind==='group')appearance.receive(null);const nativeSVG=lastSelectionInfo?.selector===selected[0]&&lastSelectionInfo?.namespace==='http://www.w3.org/2000/svg';gradientTarget.querySelector('[value=stroke]').disabled=!activePatch().element?.vector&&!nativeSVG;if(!activePatch().element?.vector&&!nativeSVG)paintTarget=gradientTarget.value='fill';animationPanel.render();interactionStatePanel.render();shapePanel();gradientEditor.render();if(d.tool==='gradient')command('gradient-view',{gradient:getGradient(),target:paintTarget,path:pathIndex});transforming=!!d.transforming;vectorPanel();for(const el of root.querySelectorAll('[data-dom-prop],#dom-vector-panel input,#dom-vector-panel select,#shape-properties input,#shape-properties button'))if(el.id!=='dom-add-image')el.disabled=!selected.length||!bounds||!!d.locked||(transforming&&!el.closest('.dom-fields')&&el.dataset.domAction!=='transform');if(selected.length&&!d.locked)vectorPanel();gradientRoot.inert=false;gradientRoot.classList.remove('is-unavailable');}
  if(d.type==='source-selection'){refreshReferenceCoordinates();syncReferenceTools();}
  if(d.type==='source-selection'&&selected.length>1&&!sharedStyles.active)appearance.receive({multiple:true,css:{opacity:d.selectionOpacity}});if(d.type==='source-selection'&&sharedStyles.active)renderShared(sharedStyles.rule);if(d.type==='source-selection'){imageFillPanel.refresh();renderEditFeedback();refreshSampleColor();publishCurrentTarget();}
  if(d.type==='source-component-capture'){
   const pending=captureRequests.get(d.request);if(!pending)return;
   captureRequests.delete(d.request);clearTimeout(pending.timeout);
   if(d.error||pending.key!==d.key||pending.page!==d.page||pending.projectId!==getProject().id){
    pending.reject(Error(d.error||'捕获期间切换了对象或页面'));
   }else pending.resolve(d.patch);
   return;
  }
  if(d.type==='source-clipboard'){
   const paths=new Set(),embedded=new Map(),extra=[];
   const normalize=value=>{if(/^data:image\/(png|jpe?g|gif|webp|avif|svg\+xml);base64,/i.test(value)){if(embedded.has(value))return embedded.get(value);const comma=value.indexOf(','),mime=value.slice(11,value.indexOf(';')),extension=mime==='svg+xml'?'svg':mime==='jpeg'?'jpg':mime,path='assets/clipboard-'+crypto.randomUUID()+'.'+extension;extra.push({path,data:value.slice(comma+1).replace(/\s/g,'')});embedded.set(value,'/'+path);return '/'+path;}return value;};
   const visit=n=>{for(const [name,value]of Object.entries(n.styles||{}))if(typeof value==='string')n.styles[name]=value.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)/gi,(all,a,b,c)=>{const raw=a??b??c;if(raw.startsWith('#')||raw.startsWith('data:'))return all;try{const url=new URL(raw,frame.src);if(url.origin!==new URL(frame.src).origin)return all;const path=decodeURIComponent(url.pathname.slice(1));paths.add(path);return 'url('+JSON.stringify('/'+path+url.search+url.hash)+')';}catch{return all;}});if(n.backgroundSrc){n.backgroundSrc=normalize(n.backgroundSrc);if(!/^[a-z][a-z0-9+.-]*:/i.test(n.backgroundSrc))paths.add(decodeURIComponent(n.backgroundSrc.replace(/^\//,'').split(/[?#]/)[0]));}if(n.tag==='image'&&n.attrs?.href){n.attrs.href=normalize(n.attrs.href);if(!/^[a-z][a-z0-9+.-]*:/i.test(n.attrs.href)&&!n.attrs.href.startsWith('#'))paths.add(decodeURIComponent(n.attrs.href.replace(/^\//,'').split(/[?#]/)[0]));}if(n.attrs?.src){n.attrs.src=normalize(n.attrs.src);if(!/^[a-z][a-z0-9+.-]*:/i.test(n.attrs.src))paths.add(decodeURIComponent(n.attrs.src.replace(/^\//,'').split(/[?#]/)[0]));}n.children?.forEach(visit);};
   for(const p of Object.values(d.payload?.patches||{})){if(p.element?.src)paths.add(p.element.src);if(p.element?.imageFill)paths.add(p.element.imageFill.src);for(const variant of Object.values(p.variants||{}))if(variant.imageFill)paths.add(variant.imageFill.src);if(p.element?.snapshot)visit(p.element.snapshot);}layerClipboard={...d.payload,assets:[...getProject().files.filter(f=>paths.has(f.path)).map(f=>({...f})),...extra]};finishCopy(true);
  }
  if(d.type==='source-path-anchor'){lastPathAnchor=d.anchor;const module=$('[data-module=anchors]');if(module&&d.anchor){module.open=true;module.classList.remove('category-excluded');}renderEditFeedback();}
  if(d.type==='source-style-sample'){
   const pending=pendingColorSample;
   if(!pending||pending.mode!=='style'||d.request!==pending.request)return;
   cancelColorSample(false);
   if(d.canceled)return;
   if(d.error){toast(d.error);return;}
   const project=getProject(),patches=project.patches[page]||{},source=patches[d.key];
   if(pending.projectId!==project.id||pending.page!==page||selected.length!==1||
    selected[0]!==pending.key||!canSampleColor()||!source||d.key===pending.key||
    source.element?.kind!=='vector'||
    (patches[pending.key]?.element?.kind!=='vector'&&!isTextStyleTarget())){
    toast('吸取失败：源图层或目标图层不可编辑，或选择已发生变化');return;
   }
   try{
    const copied=captureLayerStyle(source),next=structuredClone(patches);
    next[pending.key]=pasteCompatibleStyle(next[pending.key]||{},copied);
    validateSource({...project,patches:{...project.patches,[page]:next}});
    updatePatches(next);
    toast('已吸取兼容外观（文字保留可编辑、几何保持独立），可以撤销');
   }catch(error){toast('样式未应用：'+error.message);}
   return;
  }
  if(d.type==='source-color-sample'){
   const pending=pendingColorSample;
   if(!pending||pending.mode!=='color'||d.request!==pending.request)return;
   cancelColorSample(false);
   if(d.canceled)return;
   if(d.error){toast(d.error);return;}
   if(pending.projectId!==getProject().id||pending.page!==page||selected.length!==1||
    selected[0]!==pending.key||!canSampleColor()){toast('目标图层或项目已变化，取消此次吸色');return;}
   try{
    const next=structuredClone(getProject().patches[page]||{});
    const result=stageSampledLayerColor(next[pending.key]||{},d,{channel:pending.channel,pathIndex:pending.pathIndex,tag:pending.tag,namespace:pending.namespace});
    next[pending.key]=result.patch;
    updatePatches(next);
    toast('已吸取 '+result.color+' 并应用于'+({fill:'填充',stroke:'描边',background:'背景',text:'文字'}[result.channel]||'外观')+' · 可以撤销');
   }catch(error){toast(error.message);}
   return;
  }
  if(d.type==='source-notice'){finishCopy(false);toast(d.message);}
  if(d.type==='source-layout-drop'){const plan=d.plan;if(plan&&typeof plan.source==='string'&&selected.length===1&&selected[0]===plan.source)moveNative(plan.source,plan.target,plan);return;}
  if(d.type==='source-change'){if(sharedStyles.active){sharedGesture(d);return;}if(!d.patches||typeof d.patches!=='object'||Array.isArray(d.patches))return;const action=d.creation?.action;
   const labels={'insert-layout':'插入页面对象',template:'创建模板首页',region:'绘制页面区域',split:'创建响应式两栏','frame-split':'创建上下分区','frame-split-three':'创建响应式三栏','frame-merge':'合并分区并保留内容',content:'添加首屏内容'};
   const context={...d.editContext,canvasEffective:true};
   const created=d.creation&&d.patches[d.creation.key];
   if(created?.element&&!getProject().patches[page]?.[d.creation.key]){
    if(action==='region'&&!d.creation.mobileStack)applyFramePreset(created,d.creation.preset);
    else if(['region','insert-layout'].includes(action))applyDefaultSiteStyle(getProject(),page,created,d.creation.kind);
   }
   if(action&&labels[action])Object.assign(context,{creation:d.creation,historyLabel:labels[action]});
   updatePatches(d.patches,context);vectorPanel();shapePanel();}
  if(d.type==='source-vector-preview'){if(sharedStyles.active){sharedGesture(d,true);return;}try{sendPatches(d.patches);}catch(e){toast(e.message);}}
  if(d.type==='source-animations')animationPanel.receive(d);
  if(d.type==='source-animation-time'){const t=animationRoot.querySelector('#motion-time');t.value=d.progress*1000;animationRoot.querySelector('#motion-time-label').textContent=Math.round(d.progress*100)+'%';}
  if(d.type==='source-image-files'&&Array.isArray(d.files))uploadImages(d.files,d.position);
  if(d.type==='source-edit-content'){const module=$('[data-module=content]');module.open=true;setCategory('text');$('#source-text').focus({preventScroll:true});$('#source-text').select();}
  if(d.type==='source-command'){if(d.action==='toggle-canvas-focus'){layout.toggleFocus();return;}if(d.action==='pen-point')$('#dom-selection-info').textContent=`钢笔：${d.count} 个锚点 · 拖动创建曲线 · Enter 完成`;else localAction(d.action);}
  if(d.type==='source-pan'){$('.source-preview').scrollLeft-=d.dx;$('.source-preview').scrollTop-=d.dy;}
  if(d.type==='source-zoom')viewportControl.zoom(d.direction*.1,{x:d.x,y:d.y});
  if(d.type==='source-gradient')gradient(d.start,d.end);
  if(d.type==='source-select'){if(selected.length!==1||selected[0]!==d.selector)return;const widthSource=pendingWidthSource;pendingWidthSource=null;if(widthSource?.key===d.selector&&widthSource.trigger.isConnected)structureInspector.reveal(widthSource.property,widthSource.trigger);lastSelectionInfo=d;syncReferenceTools();if(!sharedStyles.active){const patch=activePatch();useInspectorKind(patch.componentRef?'component':['img','image','picture','video'].includes(d.tag)?'image':d.namespace==='http://www.w3.org/2000/svg'||patch.element?.vector?'shape':['button','a','summary'].includes(d.tag)?'button':d.nodeType===3||typeof d.text==='string'&&d.text.trim()&&!['button','a','label','summary'].includes(d.tag)?'text':'container');}refreshSampleColor();if(d.nodeType===3||typeof d.text==='string'||['img','image'].includes(d.tag)){const content=root.querySelector('[data-module=content]');if(content)content.open=true;}inspector.dataset.nativeSvg=String(d.namespace==='http://www.w3.org/2000/svg'&&d.tag!=='svg'&&!activePatch().element);alignBar.inert=d.nodeType===3;if(d.nodeType===3)for(const b of files.querySelectorAll('[data-dom-action=group],[data-dom-action=ungroup],[data-dom-action=forward],[data-dom-action=backward]'))b.disabled=true;if(d.nodeType===3)for(const field of root.querySelectorAll('[data-dom-prop]'))field.disabled=true;appearanceLayers.receive(d);renderEditFeedback();if(d.reveal){pendingReveal=true;pendingLayerFocus=true;revealSelection();renderLayers();}const path=(d.ancestors||[]).filter(n=>typeof n.key==='string'&&n.key.length<=3000).slice(-12),signature=JSON.stringify(path);if(selectionPath.dataset.signature!==signature||!selectionPath.childElementCount){selectionPath.dataset.signature=signature;selectionPath.replaceChildren();for(const item of path){const b=document.createElement('button');b.textContent=String(item.name).slice(0,40);b.dataset.ancestorKey=item.key;b.title=(item.smart?'智能对象 · ':'选择父级或当前对象 · ')+item.name;if(item.key===d.selector)b.setAttribute('aria-current','true');selectionPath.append(b);}
 selectionPath.scrollLeft=selectionPath.scrollWidth;}for(const b of root.querySelectorAll('[data-layout-mode]')){b.disabled=!!d.locked;b.setAttribute('aria-pressed',String(b.dataset.layoutMode===(['absolute','fixed'].includes(d.css?.position)?'free':'flow')));}$('#dom-convert-svg').hidden=d.tag!=='svg'||!!activePatch().element?.vector;if(localPaintEdit&&!localPaintValid())closeLocalPaint();if(sharedStyles.active)renderShared(sharedStyles.rule);else appearance.receive(d.locked?null:projectAppearance({...d,vector:!!activePatch().element?.vector},appearanceLayers.target));animationPanel.render();interactionStatePanel.render();gradientTarget.querySelector('[value=stroke]').disabled=!activePatch().element?.vector&&d.namespace!=='http://www.w3.org/2000/svg';importedGradients.set(d.selector,d.svgGradient||readCSSGradient(d.backgroundImage,activePatch().element?.kind==='snapshot'?d.rect:undefined));importedStrokeGradients.set(d.selector,d.svgStrokeGradient);gradientEditor.render();renderEditFeedback();refreshPreservedSVGNotice();publishCurrentTarget();}
  if(d.type==='source-select'&&pendingLayerMenu&&pendingLayerMenu.ticket===d.selectionTicket){
   const request=pendingLayerMenu;pendingLayerMenu=null;
   if(request.page===page&&request.id===getProject().id&&request.key===d.selector)
    showLayerMenu(request.key,request.x,request.y,request.button);
  }
  if(d.type==='source-select'&&pendingLayerEffects&&pendingLayerEffects.ticket===d.selectionTicket){
   const requested=pendingLayerEffects;pendingLayerEffects=null;
   if(requested.documentId===getProject().id&&requested.page===page&&selected.length===1&&
    selected[0]===requested.key&&d.selector===requested.key&&!d.locked){
    openProfessional('layer-effects');
   }
  }
  if(d.type==='source-svg-convert'){try{const result=importSVG(d.svg);if(result.warnings.length&&!confirm('原始 SVG 包含当前路径编辑器不支持的内容：\n'+result.warnings.slice(0,5).join('；')+'\n\n转换会移除这些效果。取消将保持原图形不变，仍要转换吗？'))return;const id=crypto.randomUUID(),element={kind:'vector',id,vector:result.vector,...d.rect};element.svg=compilePatches({x:{element}}).x.element.svg;command('replace-svg',{source:d.selector,element,name:'SVG 路径'});if(result.warnings.length)toast(result.warnings.join('；'));}catch(error){toast(error.message);}}
  if(d.type==='source-draw'){
   const r=d.rect;if(d.kind==='text'){command('add',{element:{kind:'text',id:crypto.randomUUID(),text:'双击编辑文字',...r},name:'文字',autoEdit:d.autoEdit===true});}
   else if(d.kind==='pen'){const points=d.points,x=Math.min(...points.flatMap(p=>[p.x,p.in.x,p.out.x])),y=Math.min(...points.flatMap(p=>[p.y,p.in.y,p.out.y])),w=Math.max(1,Math.max(...points.flatMap(p=>[p.x,p.in.x,p.out.x]))-x),h=Math.max(1,Math.max(...points.flatMap(p=>[p.y,p.in.y,p.out.y]))-y),v=shapeVector('path');v.viewBox=[0,0,w,h];const all=d.closed?[...points,points[0]]:points;v.paths[0].commands=[{type:'M',values:[points[0].x-x,points[0].y-y]},...all.slice(1).map((p,i)=>({type:'C',values:[all[i].out.x-x,all[i].out.y-y,p.in.x-x,p.in.y-y,p.x-x,p.y-y]}))];if(d.closed)v.paths[0].commands.push({type:'Z',values:[]});v.paths[0].fill='none';v.paths[0].stroke='#a7b3c8';addVector(v,{x,y,w,h},'钢笔路径');}
   else{const v=shapeVector(d.kind);v.paths[0].fill=d.kind==='line'?'none':'#9ca3af';v.paths[0].stroke='#6b7280';if(d.kind==='line'){v.paths[0].commands=[{type:'M',values:r.h<=2?[0,80]:r.w<=2?[100,0]:d.direction?.x*d.direction?.y<0?[0,160]:[0,0]},{type:'L',values:r.h<=2?[200,80]:r.w<=2?[100,160]:d.direction?.x*d.direction?.y<0?[200,0]:[200,160]}];}else if(d.shift){r.w=r.h=Math.max(r.w,r.h);}const id=crypto.randomUUID(),element={kind:'vector',id,vector:v,...r,shape:{kind:d.kind,radii:d.kind==='rounded'?[20,20,20,20]:[0,0,0,0],sides:d.sides||5,linked:true,cornerStyle:'round'}};if(d.kind==='line')delete element.shape;element.svg=compilePatches({x:{element}}).x.element.svg;command('add',{element,name:d.kind==='rounded'?'圆角矩形':'形状'});}
  }
 }};
}
