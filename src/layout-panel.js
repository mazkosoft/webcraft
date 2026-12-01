import {layoutDescription,layoutEdit,paddingLinkDefault,layoutSizeMode} from './layout-model.js';
import {planLayoutIntent,layoutImpactLabel} from './layout-intent.js';
import {createLayoutIntentReview} from './layout-intent-review.js';
import {breakpointFor} from './document-model.js';
import {visualChildren,reorderCapability,planVisualReorder} from './layout-reorder.js';
import {createGridTrackEditor} from './grid-track-editor.js';
import {gridTrackExpression} from './grid-track-expression.js';
import {nudgeCSSLength} from './css-length-nudge.js';
import {layoutSectionDefaults,normalizeLayoutSections,setLayoutSection,relevantLayoutSections} from './inspector-sections.js';
const gridTracks=createGridTrackEditor();

const visual={
 flow:'<i></i><i></i><i></i>',
 row:'<i></i><i></i><i></i>',
 column:'<i></i><i></i><i></i>',
 grid:'<i></i><i></i><i></i><i></i>'
};
const modeNames={flow:'常规',row:'横向',column:'纵向',grid:'网格'};
const positionValues=['flex-start','center','flex-end'];
const positionNames=['左上','上','右上','左','居中','右','左下','下','右下'];

export function createLayoutPanel({getState,apply,command,insert,scope,reset,reorderChildren,mobileStack=()=>{},notice}){
 const element=document.createElement('section');element.className='visual-layout-panel';
 element.innerHTML=`
 <div class="layout-intro"><p class="layout-target-note" role="status"></p><button type="button" class="layout-parent-link" data-layout-parent hidden>选择父容器</button><span class="layout-target-count" aria-live="polite"></span></div>
 <section class="layout-block"><div class="layout-block-heading"><strong>排列</strong><small class="layout-placement">跟随父级</small></div>
  <div class="layout-mode-buttons" role="group" aria-label="容器排列方式">
   ${Object.keys(modeNames).map(mode=>`<button type="button" data-layout-edit="mode" data-value="${mode}" title="${{flow:'按页面阅读顺序排列',row:'子项左右排列',column:'子项上下排列',grid:'子项按行列排列'}[mode]}"><span class="layout-mode-symbol" data-mode="${mode}" aria-hidden="true">${visual[mode]}</span><span>${modeNames[mode]}</span></button>`).join('')}
  </div>
  <div class="layout-preview-card"><div class="layout-preview-header"><span>子项顺序</span><small class="layout-preview-caption">拖动排列 · 点击选择</small></div><div class="layout-diagram" aria-label="容器内的直接子项"></div><p class="layout-order-note" role="status"></p></div>
  <div class="layout-grid-options"><label>固定列数<input type="number" data-layout-input="columns" min="1" max="24" step="1" placeholder="自动"></label><label>最小列宽<div class="layout-value"><input type="number" data-layout-input="auto-columns" min="20" max="2000" step="1" value="220"><small>px</small></div></label><button type="button" data-layout-auto title="根据容器宽度自动调整列数">使用自适应列</button></div>
  <details data-layout-grid-expressions hidden><summary>高级网格设置</summary><div class="layout-grid-expressions"><label>列宽 CSS（原样保留单位）<input type="text" data-grid-expression="columns" spellcheck="false" autocomplete="off" placeholder="minmax(12rem, 2fr) minmax(30%, 1fr)" aria-label="Grid 列宽原始 CSS"></label><label>行高 CSS（可选）<input type="text" data-grid-expression="rows" spellcheck="false" autocomplete="off" placeholder="auto minmax(5rem, 1fr)" aria-label="Grid 行高原始 CSS"></label><small>直接输入 rem / % / fr / repeat() / minmax() 等原始 CSS；修改前确认上方的响应式生效范围。</small></div></details><div class="layout-track-editor" hidden><div class="layout-preview-header"><span>调整行列大小</span><div class="layout-track-axis" role="group" aria-label="行列方向"><button type="button" data-track-axis="column" aria-pressed="true">列</button><button type="button" data-track-axis="row" aria-pressed="false">行</button></div><small>拖动分界线 / 方向键微调</small></div><div class="layout-track-diagram" data-axis="column" role="group" aria-label="调整每行或列的大小"><div class="layout-track-bars"></div><div class="layout-track-dividers"></div></div><p class="layout-track-note" role="status"></p></div>
 </section>
 <section class="layout-block layout-alignment-section"><div class="layout-block-heading"><strong>对齐与分布</strong><small class="layout-align-context">请选择排列方式</small></div>
  <div class="layout-align-workspace"><div class="layout-align-matrix" role="group" aria-label="可视化九宫格对齐">${positionNames.map((name,i)=>`<button type="button" data-layout-align="${i}" title="${name}对齐" aria-label="${name}对齐"><span></span></button>`).join('')}</div>
   <div class="layout-align-help"><div class="layout-axis" data-layout-axis="justify"><span>主轴分布</span><div>${[['flex-start','起点'],['center','居中'],['flex-end','末端'],['space-between','两端']].map(([v,n])=>`<button type="button" data-layout-edit="justify-content" data-value="${v}">${n}</button>`).join('')}</div></div></div>
  </div>
  <div class="layout-wrap"><label><input data-layout-wrap type="checkbox"> 空间不足时自动换行</label></div>
 </section>
 <section class="layout-block"><div class="layout-block-heading"><strong>间距</strong><small>调整子项之间的距离</small></div>
  <div class="layout-gap-presets" role="group" aria-label="统一行列间距">${[0,8,16,24,32].map(v=>`<button type="button" data-layout-gap-preset="${v}" title="横向和纵向间距均设为 ${v}px">${v}</button>`).join('')}</div>
  <div class="layout-fields"><label>横向间距<div class="layout-value"><input data-layout-input="column-gap" type="text" inputmode="decimal" placeholder="16"><small>CSS</small></div></label><label>纵向间距<div class="layout-value"><input data-layout-input="row-gap" type="text" inputmode="decimal" placeholder="16"><small>CSS</small></div></label></div>
 </section>
 <section class="layout-block"><div class="layout-block-heading"><strong>内边距</strong><button type="button" class="layout-padding-link" data-layout-padding-link aria-pressed="true" title="链接四边：修改任意一边时四边同步">四边联动</button></div>
  <div class="layout-padding-box" aria-label="内边距可视化输入">
   <label class="padding-top" title="上内边距"><span>上</span><input data-layout-input="padding-top" type="text" inputmode="decimal" placeholder="0px" aria-label="上内边距"></label>
   <label class="padding-right" title="右内边距"><span>右</span><input data-layout-input="padding-right" type="text" inputmode="decimal" placeholder="0px" aria-label="右内边距"></label>
   <div class="padding-content">内容区域</div>
   <label class="padding-bottom" title="下内边距"><span>下</span><input data-layout-input="padding-bottom" type="text" inputmode="decimal" placeholder="0px" aria-label="下内边距"></label>
   <label class="padding-left" title="左内边距"><span>左</span><input data-layout-input="padding-left" type="text" inputmode="decimal" placeholder="0px" aria-label="左内边距"></label>
  </div>
  <p class="layout-padding-hint">右侧联动只影响数值输入；画布把手始终单独调整一边。</p>
 </section>
 <section class="layout-block"><div class="layout-block-heading"><strong>尺寸适应</strong><small>控制容器尺寸</small></div>
  <div class="layout-size-group"><span>宽度</span><div>${[['content','自动'],['fit','随内容'],['fill','父容器全宽'],['limit','当前宽度设上限'],['fixed','固定']].map(([v,n])=>`<button type="button" data-layout-edit="width-mode" data-value="${v}">${n}</button>`).join('')}</div></div>
  <div class="layout-size-group"><span>高度</span><div>${[['content','自适应'],['fill','父容器全高'],['fixed','固定']].map(([v,n])=>`<button type="button" data-layout-edit="height-mode" data-value="${v}">${n}</button>`).join('')}</div></div>
  <button type="button" data-layout-fill-space hidden>使用父容器剩余空间</button>
  <p class="layout-size-hint">固定尺寸根据画布中的实际尺寸生成，不会将百分比误写为像素。</p><p class="layout-child-warning" role="status"></p>
 <details class="layout-dimension-limits"><summary>比例与最小／最大尺寸</summary><label>调整项目<select data-size-constraint><option value="width">宽度</option><option value="height">高度</option><option value="min-width">最小宽度</option><option value="max-width">最大宽度</option><option value="min-height">最小高度</option><option value="max-height">最大高度</option></select></label><label>尺寸<input data-size-constraint-value placeholder="如 60%、320px、auto、none" type="text"></label><button type="button" data-apply-size-constraint title="应用尺寸（也可以按 Enter）">应用</button></details>
 </section>
 <section class="layout-block layout-responsive"><div class="layout-block-heading"><strong>响应式修改范围</strong><small>避免误改其它屏幕</small></div>
  <p data-layout-range></p><div class="layout-responsive-options" role="group" aria-label="布局修改生效范围"><button type="button" data-layout-scope="base">所有屏幕</button><button type="button" data-layout-scope="device">仅当前宽度档</button></div><button type="button" data-layout-stack-mobile title="仅影响手机宽度（≤480px），桌面和原始 CSS 保持不变">手机端一键单列</button><button type="button" data-layout-reset>清除当前宽度档的布局修改</button>
 </section>
 <details class="layout-overflow-controls"><summary>溢出与滚动</summary><p class="layout-shrink-help">长文字或大图片撑开布局时，可以允许当前对象在容器内缩小。</p><button type="button" data-layout-allow-shrink title="允许对象缩小到内容的自然尺寸以下">允许当前对象收缩</button><div class="layout-overflow-fields"><label>水平内容<select data-layout-overflow="x" aria-label="水平溢出处理"><option value="visible">显示超出</option><option value="auto">自动滚动</option><option value="hidden">隐藏超出</option><option value="scroll">始终可滚动</option><option value="clip">裁切（不滚动）</option></select></label><label>垂直内容<select data-layout-overflow="y" aria-label="垂直溢出处理"><option value="visible">显示超出</option><option value="auto">自动滚动</option><option value="hidden">隐藏超出</option><option value="scroll">始终可滚动</option><option value="clip">裁切（不滚动）</option></select></label></div><div class="layout-overflow-actions"><button type="button" data-layout-overflow-both="visible" title="同时恢复两个方向的内容显示，不删除或移动任何子元素">两个方向显示内容</button><button type="button" data-layout-overflow-both="auto" title="两个方向都使用按需滚动，保留子元素及其布局">两个方向按需滚动</button></div><p class="layout-overflow-note" role="status">调整显示范围不会删除图层；修改前请确认上方的断点作用范围。</p></details>
 <details class="layout-insert"><summary>添加页面结构</summary><p>选择一个容器后添加为子项；没有选择时添加到页面。</p><div>${[['section','内容区'],['header','页头'],['footer','页脚'],['nav','导航'],['columns','双栏'],['cards','卡片网格']].map(([v,n])=>`<button type="button" data-layout-insert="${v}">${n}</button>`).join('')}</div></details>`;
 // One stable inspector: common edits remain visible, secondary controls fold away.
 // Fold preferences are local UI state, never CSS or project undo history.
 const preferenceKey='homepage-studio:layout-inspector-040';
 const orderPreferenceKey='homepage-studio:layout-order-preview-040';
 let folds=normalizeLayoutSections((()=>{try{return localStorage.getItem(preferenceKey);}catch{return null;}})()??{alignment:true});
 const sectionNodes=new Map();
 function storeFolds(){try{localStorage.setItem(preferenceKey,JSON.stringify(folds));}catch{}}
 function syncFolds(){
  for(const [key,node] of sectionNodes){
   const opened=!!folds[key];node.region.hidden=!opened;
   node.button.setAttribute('aria-expanded',String(opened));
   node.section.dataset.folded=String(!opened);
  }
 }
 for(const [key,index] of Object.keys(layoutSectionDefaults).map((key,index)=>[key,index])){
  const section=[...element.querySelectorAll(':scope > .layout-block')].find((node,i)=>i===index);
  if(!section)continue;
  const heading=section.querySelector(':scope > .layout-block-heading');
  const title=heading?.querySelector(':scope > strong');
  if(!heading||!title)continue;
  const button=document.createElement('button');button.type='button';button.className='layout-section-toggle';button.dataset.layoutFold=key;
  button.setAttribute('aria-controls','layout-section-content-'+key);
  const arrow=document.createElement('span');arrow.className='layout-section-arrow';arrow.setAttribute('aria-hidden','true');arrow.textContent='›';
  button.append(arrow,title);heading.prepend(button);
  const region=document.createElement('div');region.className='layout-section-content';region.id='layout-section-content-'+key;
  while(heading.nextSibling)region.append(heading.nextSibling);
  section.append(region);section.dataset.layoutSection=key;sectionNodes.set(key,{section,button,region});
 }
 syncFolds();
 // A long child-order diagram should not permanently displace the layout controls.
 const preview=element.querySelector('.layout-preview-card');
 if(preview){
  const order=document.createElement('details');order.className=preview.className+' layout-order-details';
  const previewHeader=preview.querySelector('.layout-preview-header');
  const summary=document.createElement('summary');summary.className='layout-preview-header';
  while(previewHeader.firstChild)summary.append(previewHeader.firstChild);
  order.append(summary);for(const child of [...preview.children])if(child!==previewHeader)order.append(child);
  preview.replaceWith(order);
  try{order.open=localStorage.getItem(orderPreferenceKey)==='open';}catch{}
  order.addEventListener('toggle',()=>{try{localStorage.setItem(orderPreferenceKey,order.open?'open':'closed');}catch{}});
 }
 // Use the same controls in the dock and independent window. The canvas
 // remains the primary editing surface; exact sizing no longer gates layout.
 const responsive=element.querySelector('.layout-responsive'),intro=element.querySelector('.layout-intro');
 const primary=document.createElement('section');primary.className='layout-primary-size';
 const scopeHeading=document.createElement('p');scopeHeading.className='layout-primary-caption';
 scopeHeading.innerHTML='修改范围 <span data-layout-scope-summary>所有屏幕</span>';
 primary.append(scopeHeading,responsive.querySelector('.layout-responsive-options'));
 const constraint=element.querySelector('.layout-dimension-limits');
 const exact=document.createElement('div');exact.className='layout-exact-size';
 exact.append(...[...constraint.children].filter(child=>child.tagName!=='SUMMARY'));
 intro.after(primary);
 const sizing=document.createElement('section');sizing.className='layout-precise-size';
 const sizeTitle=document.createElement('h4');sizeTitle.textContent='精确尺寸';sizing.append(sizeTitle,exact);
 sectionNodes.get('spacing').section.after(sizing);
 constraint.remove();
 const responsiveDisclosure=document.createElement('details');
 responsiveDisclosure.className='layout-advanced layout-scope-disclosure';
 responsiveDisclosure.innerHTML='<summary>其它响应式操作</summary>';
 responsive.before(responsiveDisclosure);responsiveDisclosure.append(responsive);
 const size=element.querySelector('.layout-size-group')?.closest('.layout-block');
 if(size){const more=document.createElement('details');more.className='layout-advanced';more.innerHTML='<summary>尺寸适应与高级转换</summary>';sizing.append(more);more.append(size);}
 // Advanced track controls retain their existing handlers and visibility.
 const gridDetail=document.createElement('section');gridDetail.className='layout-grid-detail';
 const gridTitle=document.createElement('h4');gridTitle.textContent='网格与轨道';gridDetail.append(gridTitle);
 for(const selector of ['.layout-grid-options','[data-layout-grid-expressions]','.layout-track-editor'])gridDetail.append(element.querySelector(selector));
 const orderDetails=element.querySelector('.layout-order-details');
 sectionNodes.get('padding').section.after(orderDetails,gridDetail);
 let state=null,signature='',trackSignature='',trackAxis='column',linked=true,lastTarget=null,draggingChild=null,pendingFocusKey=null,pendingTrackFocus=null,trackDrag=null;
 const valid=()=>{const s=getState();return s.enabled?s:null;};
 const sizeProperty=element.querySelector('[data-size-constraint]'),sizeValue=element.querySelector('[data-size-constraint-value]'),sizeApply=element.querySelector('[data-apply-size-constraint]');
 let constraintContext=null,constraintDirty=false;
 function syncConstraint(s){
  const property=sizeProperty.value;
  const key=JSON.stringify([s.targetKey,!!s.shared,!!s.local,s.local?breakpointFor(s.width||1440):null,property]);
  if(key!==constraintContext){constraintContext=key;constraintDirty=false;}
  const own=s.own?.[property],computed=s.css?.[property];
  sizeProperty.disabled=sizeValue.disabled=sizeApply.disabled=!(s.sizeEnabled??s.enabled)||!!s.locked;
  if(!constraintDirty)sizeValue.value=own??'';
  sizeValue.placeholder=computed!==undefined&&computed!==''?computed:'如 60%、auto';
  sizeValue.title=own!==undefined?'当前编辑范围的 CSS 声明':(computed?'当前计算值：'+computed+'。':'')+'输入新值才会修改 CSS';
 }
 sizeValue.addEventListener('input',()=>{constraintDirty=true;});
 sizeProperty.addEventListener('change',()=>{syncConstraint(getState());});
 sizeValue.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();constraintDirty=false;syncConstraint(getState());}else if(event.key==='Enter'&&!sizeApply.disabled){event.preventDefault();sizeApply.click();}});
 const layoutReview=createLayoutIntentReview({
  host:element,getState,apply,notice,refresh:()=>refresh()
 });
 function applyAction(action,value){
  try{
   const state=getState();
   const enabled=state.enabled||action==='size-constraint'&&state.sizeEnabled;
   if(!enabled)return;
   const s={...state,enabled};
   const plan=planLayoutIntent(s,action,value);
   if(plan.noChange)return true;
   if(plan.requiresReview){layoutReview.present(plan);return true;}
   apply({...s.own,...plan.delta});return true;
  }catch(error){notice(error.message);refresh();return false;}
 }
 function setPadding(side,value){
  try{const s=valid();if(!s)return;const sides=linked?['top','right','bottom','left']:[side];const delta={};for(const name of sides){const key='padding-'+name;delta[key]=layoutEdit({},key,value)[key];}
   // Override imported shorthand with an explicit four-sided declaration when linked.
   apply({...s.own,...delta});
  }catch(error){notice(error.message);refresh();}
 }
 element.addEventListener('click',event=>{
  const button=event.target.closest('button');if(!button)return;
  if(button.dataset.layoutFold){folds=setLayoutSection(folds,button.dataset.layoutFold,!folds[button.dataset.layoutFold]);syncFolds();storeFolds();return;}
  if(button.hasAttribute('data-layout-fill-space')){applyAction('fill-space',true);return;}
  if(button.hasAttribute('data-apply-size-constraint')){
   const value=sizeValue.value,property=sizeProperty.value;
   if(applyAction('size-constraint',{property,value})){constraintDirty=false;syncConstraint(getState());}
   return;
  }
  if(button.dataset.layoutEdit)applyAction(button.dataset.layoutEdit,button.dataset.value);
  else if(button.hasAttribute('data-layout-align')){
   const n=Number(button.dataset.layoutAlign);applyAction('alignment',{horizontal:positionValues[n%3],vertical:positionValues[Math.floor(n/3)]});
  }else if(button.hasAttribute('data-layout-gap-preset'))applyAction('gap-preset',button.dataset.layoutGapPreset);
  else if(button.hasAttribute('data-layout-parent')){if(state?.parentKey)command('select',{key:state.parentKey});}
  else if(button.dataset.layoutChild)command('select',{key:button.dataset.layoutChild});
  else if(button.dataset.layoutInsert)insert(button.dataset.layoutInsert);
  else if(button.hasAttribute('data-layout-auto'))applyAction('auto-columns',element.querySelector('[data-layout-input="auto-columns"]').value);
  else if(button.dataset.layoutScope){
   scope(button.dataset.layoutScope==='device');
   // Scope is committed synchronously. Render its controls in this event;
   // the regular frame will refresh layout geometry after the preview settles.
   refreshScope(getState());
  }
  else if(button.hasAttribute('data-layout-overflow-both')){const s=valid();if(s&&!s.shared&&!s.locked)applyAction('overflow-both',button.dataset.layoutOverflowBoth);}
   else if(button.hasAttribute('data-layout-allow-shrink')){const s=valid();if(s&&!s.shared&&!s.locked)applyAction('allow-shrink',true);}
  else if(button.hasAttribute('data-layout-stack-mobile'))mobileStack();
  else if(button.hasAttribute('data-layout-reset'))reset();
  else if(button.hasAttribute('data-layout-padding-link')){linked=!linked;button.setAttribute('aria-pressed',String(linked));button.textContent=linked?'四边联动':'分别编辑';}
 });
 // A CSS-order transaction moves a child visually without rewriting imported HTML or breaking a component.
 // It does not change keyboard/reading order, which is stated next to the preview.
 function moveChild(moving,target,side){
  const s=getState(),d=layoutDescription({...s.css,...s.own});
  const cap=reorderCapability({...s,mode:d.mode});
  if(!cap.ok){notice(cap.reason);return;}
  try{const plan=planVisualReorder(s.children,moving,target,side,d.direction);
   if(plan)reorderChildren(plan.orderByKey);
   else pendingFocusKey=null;
  }catch(error){pendingFocusKey=null;notice(error.message);}
 }
 // Grid track boundaries are real CSS changes, not a decorative preview.
 // During dragging the panel shows a local preview; one commit = one undo entry.
 const trackDiagram=element.querySelector('.layout-track-diagram');
 function paintTrackPreview(widths){
  const bars=trackDiagram.querySelectorAll('.layout-track-bar'),dividers=trackDiagram.querySelectorAll('.layout-track-divider');
  const total=widths.reduce((a,b)=>a+b,0);let cumulative=0;
  for(const [i,bar] of bars.entries()){
   const width=widths[i]||1;bar.style.flexGrow=String(Math.max(1,width));
   cumulative+=width;
   if(i<dividers.length&&total){if(trackAxis==='row'){dividers[i].style.left='50%';dividers[i].style.top=(cumulative/total*100)+'%';}else{dividers[i].style.top='50%';dividers[i].style.left=(cumulative/total*100)+'%';}}
  }
 }
 function gridProperty(){return trackAxis==='row'?'grid-template-rows':'grid-template-columns';}
 function gridSource(s){const key=gridProperty();return s.own?.[key]||s.css?.[key]||'';}
 for(const button of element.querySelectorAll('[data-track-axis]'))button.addEventListener('click',()=>{if(trackDrag)return;trackAxis=button.dataset.trackAxis;trackSignature='';refresh();});
 function moveTrack(boundary,delta){
  const s=valid();if(!s||s.shared||s.locked)return;
  try{
   const key=gridProperty(),source=gridSource(s),computed=s.css?.[key]||'';
   const d=gridTracks.describe(source,computed);
   if(!d.safePairs[boundary])throw Error('相邻轨道的单位或约束不兼容，请使用 CSS 属性编辑。');
   if((!Object.hasOwn(s.own||{},key)||d.inherited)&&!confirm('当前网格轨道来自原网页规则。直接调整会生成当前对象的局部覆盖，可能改变其它屏幕的排版。可通过撤销恢复。继续吗？'))return;
   const next=gridTracks.resize(source,computed,boundary,delta);
   pendingTrackFocus=boundary;
   apply({...s.own,[key]:next.value});
  }catch(error){notice(error.message);refresh();}
 }
 trackDiagram.addEventListener('pointerdown',event=>{
  const handle=event.target.closest('[data-grid-boundary]');if(!handle||handle.disabled||event.button!==0)return;
  const s=valid();if(!s||s.shared||s.locked)return;
  const source=gridSource(s),computed=s.css?.[gridProperty()]||'',d=gridTracks.describe(source,computed),boundary=Number(handle.dataset.gridBoundary);
  if(!d.safePairs[boundary])return;
  event.preventDefault();handle.setPointerCapture(event.pointerId);
  trackDrag={boundary,axis:trackAxis,start:event[trackAxis==='row'?'clientY':'clientX'],delta:0,d,total:d.widths.reduce((a,b)=>a+b,0)};
 });
 trackDiagram.addEventListener('pointermove',event=>{
  if(!trackDrag)return;
  const drag=trackDrag,rect=trackDiagram.getBoundingClientRect(),size=drag.axis==='row'?rect.height:rect.width;
  const scale=drag.total/Math.max(1,size);drag.delta=(event[drag.axis==='row'?'clientY':'clientX']-drag.start)*scale;
  const left=drag.d.widths[drag.boundary],right=drag.d.widths[drag.boundary+1];
  const actual=Math.max(20-left,Math.min(right-20,drag.delta));
  paintTrackPreview(drag.d.widths.map((width,i)=>width+(i===drag.boundary?actual:i===drag.boundary+1?-actual:0)));
 });
 const finishTrack=event=>{
  if(!trackDrag)return;
  const {boundary,delta,d}=trackDrag;trackDrag=null;
  if(event?.type==='pointercancel'||Math.abs(delta)<1){paintTrackPreview(d.widths);refresh();return;}
  moveTrack(boundary,delta);
 };
 trackDiagram.addEventListener('pointerup',finishTrack);
 trackDiagram.addEventListener('pointercancel',finishTrack);
 trackDiagram.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&trackDrag){event.preventDefault();paintTrackPreview(trackDrag.d.widths);trackDrag=null;return;}
  const handle=event.target.closest('[data-grid-boundary]');
  const keys=trackAxis==='row'?['ArrowUp','ArrowDown']:['ArrowLeft','ArrowRight'];
  if(!handle||handle.disabled||!keys.includes(event.key))return;
  event.preventDefault();moveTrack(Number(handle.dataset.gridBoundary),(event.key===keys[1]?1:-1)*(event.shiftKey?10:1));
 });
 const diagram=element.querySelector('.layout-diagram');
 diagram.addEventListener('dragstart',event=>{
  const child=event.target.closest('[data-layout-child]');if(!child||!child.draggable)return;
  draggingChild=child.dataset.layoutChild;
  event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',draggingChild);
  child.classList.add('is-dragging');
 });
 diagram.addEventListener('dragover',event=>{
  const target=event.target.closest('[data-layout-child]');if(!draggingChild||!target||target.dataset.layoutChild===draggingChild)return;
  event.preventDefault();event.dataTransfer.dropEffect='move';
  for(const child of diagram.querySelectorAll('.is-drop-before,.is-drop-after'))child.classList.remove('is-drop-before','is-drop-after');
  const r=target.getBoundingClientRect(),mode=diagram.dataset.mode;
  const after=(mode==='column'?event.clientY>r.y+r.height/2:event.clientX>r.x+r.width/2);
  target.classList.add(after?'is-drop-after':'is-drop-before');target.dataset.dropSide=after?'after':'before';
 });
 diagram.addEventListener('drop',event=>{
  const target=event.target.closest('[data-layout-child]');if(!draggingChild||!target)return;
  event.preventDefault();const moving=draggingChild,side=target.dataset.dropSide||'before';
  clearDrag();pendingFocusKey=moving;moveChild(moving,target.dataset.layoutChild,side);
 });
 function clearDrag(){draggingChild=null;for(const child of diagram.querySelectorAll('.is-dragging,.is-drop-before,.is-drop-after')){child.classList.remove('is-dragging','is-drop-before','is-drop-after');delete child.dataset.dropSide;}}
 diagram.addEventListener('dragend',clearDrag);
 diagram.addEventListener('keydown',event=>{
  if(!event.altKey||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
  const child=event.target.closest('[data-layout-child]');if(!child||!child.draggable)return;
  const s=getState(),d=layoutDescription({...s.css,...s.own});
  const visible=visualChildren(s.children,d.direction).map(c=>c.key),index=visible.indexOf(child.dataset.layoutChild);
  const step=['ArrowLeft','ArrowUp'].includes(event.key)?-1:1;
  const neighbor=visible[index+step];if(!neighbor)return;
  event.preventDefault();pendingFocusKey=child.dataset.layoutChild;moveChild(child.dataset.layoutChild,neighbor,step<0?'before':'after');
 });
 // Photoshop-style arrow adjustment in numeric CSS fields. Units are never
 // guessed or stripped: complex calc()/var() values use ordinary typed editing.
 element.addEventListener('keydown',event=>{
  if(!['ArrowUp','ArrowDown'].includes(event.key))return;
  const input=event.target.closest('input[data-layout-input]');if(!input||input.disabled||input.type!=='text')return;
  const key=input.dataset.layoutInput;
  if(!['row-gap','column-gap','padding-top','padding-right','padding-bottom','padding-left'].includes(key))return;
  const next=nudgeCSSLength(input.value,{direction:event.key==='ArrowUp'?1:-1,shift:event.shiftKey,alt:event.altKey});
  if(next===null)return;
  event.preventDefault();input.value=next;input.dispatchEvent(new Event('change',{bubbles:true}));
 });
 element.addEventListener('change',event=>{
  const overflow=event.target.closest('[data-layout-overflow]');
  if(overflow){
   const s=valid();if(!s||s.shared||s.locked)return;
   applyAction('overflow-'+overflow.dataset.layoutOverflow,overflow.value);
   return;
  }
  const expression=event.target.closest('[data-grid-expression]');
  if(expression){
   const s=valid();if(!s||!s.gridReady||s.shared||s.locked||layoutDescription({...s.css,...s.own}).mode!=='grid')return;
   const property=expression.dataset.gridExpression==='rows'?'grid-template-rows':'grid-template-columns';
   try{
    const source=expression.value.trim();
    const accepted=source||property!=='grid-template-rows'?gridTrackExpression(source,{property}):'none';
    if(accepted!==(s.own?.[property]??s.css?.[property]))apply({...s.own,[property]:accepted});
   }catch(error){notice(error.message);expression.value=s.own?.[property]??s.css?.[property]??'';}
   return;
  }
  if(event.target.hasAttribute('data-layout-wrap'))applyAction('wrap',event.target.checked);
  const key=event.target.dataset.layoutInput;if(!key||key==='auto-columns')return;
  if(key.startsWith('padding-'))setPadding(key.slice(8),event.target.value);
  else applyAction(key,event.target.value);
 });
 // Keep native focused numbers stable while canvas selection/paint refreshes.
 function refresh(){
  state=getState();const s=state,css={...s.css,...s.own},d=layoutDescription(css);
  syncConstraint(s);
  const paddingContext=JSON.stringify([s.targetKey,!!s.shared,!!s.local,s.local?breakpointFor(s.width||1440):null]);
  if(paddingContext!==lastTarget){lastTarget=paddingContext;linked=paddingLinkDefault(css);const link=element.querySelector('[data-layout-padding-link]');link.setAttribute('aria-pressed',String(linked));link.textContent=linked?'四边联动':'分别编辑';}
  element.querySelector('.layout-placement').textContent=s.shared?'共享规则':s.enabled?(['absolute','fixed'].includes(css.position)?'自由摆放':'跟随父级'):'—';
  const overflowControls=element.querySelector('.layout-overflow-controls');
  for(const field of overflowControls.querySelectorAll('[data-layout-overflow]')){
   const prop='overflow-'+field.dataset.layoutOverflow;
   field.disabled=!s.enabled||s.shared||s.locked;
   if(field!==document.activeElement)field.value=s.own?.[prop]??s.css?.[prop]??'visible';
  }
  for(const button of overflowControls.querySelectorAll('[data-layout-overflow-both],[data-layout-allow-shrink]'))button.disabled=!s.enabled||s.shared||s.locked;
  const overflowX=css['overflow-x']??'visible',overflowY=css['overflow-y']??'visible';
  overflowControls.querySelector('.layout-overflow-note').textContent=
   ['hidden','clip'].includes(overflowX)||['hidden','clip'].includes(overflowY)
    ?'超出内容会被隐藏或裁切，但源图层不删除；可撤销或切回“显示超出”。'
    :[overflowX,overflowY].some(value=>['auto','scroll'].includes(value))
    ?'滚动范围只对当前容器生效，切换设备宽度时可能有所不同。'
    :'设置水平、垂直的超出内容处理；请先确认断点作用范围。';
  const current=breakpointFor(s.width||1440);
  element.dataset.layoutMode=d.mode;element.dataset.layoutEnabled=String(!!s.enabled);
  element.querySelector('.layout-target-note').textContent=s.enabled?'所选容器的子项':'请选择 HTML 容器；图片或文字需先选择父容器';
  if(!s.enabled&&s.reason)element.querySelector('.layout-target-note').textContent=s.sizeEnabled?'可调整图片尺寸；调整内容排列时，请选择父容器。':s.reason;
  const parentButton=element.querySelector('[data-layout-parent]');parentButton.hidden=!!s.enabled||!s.parentKey;
  const fillSpace=element.querySelector('[data-layout-fill-space]');fillSpace.hidden=!s.enabled||!s.flexItemAxis;fillSpace.setAttribute('aria-pressed',String(css['flex-grow']==='1'&&css['flex-basis']==='0px'&&css['min-'+s.flexItemAxis]==='0px'));
  const children=s.children||[];element.querySelector('.layout-target-count').textContent=s.enabled?`${s.childCount??children.length} 个子项`:'未选择容器';
  for(const button of element.querySelectorAll('[data-layout-edit]')){
   const action=button.dataset.layoutEdit,value=button.dataset.value,property=action.endsWith('-mode')?action.split('-')[0]:null;
   // Only an explicit editable declaration can identify a size mode.
   // The browser's resolved pixels are useful for measurement, not authorship.
   const sizeMode=property?layoutSizeMode(s.own,property):null;
   let active=action==='mode'?d.mode===value:property?sizeMode===value:css[action]===value;
   button.setAttribute('aria-pressed',String(active));button.disabled=!s.enabled||action==='justify-content'&&d.mode==='flow';
  }
  const horizontal=positionValues.indexOf(d.horizontal),vertical=positionValues.indexOf(d.vertical);
  for(const button of element.querySelectorAll('[data-layout-align]')){
   const i=Number(button.dataset.layoutAlign);button.disabled=!s.enabled||d.mode==='flow';button.setAttribute('aria-pressed',String(i===vertical*3+horizontal));
  }
  const relevance=relevantLayoutSections(d.mode);
  const alignmentSection=sectionNodes.get('alignment')?.section;if(alignmentSection)alignmentSection.hidden=!relevance.alignment;
  const wrapRow=element.querySelector('.layout-wrap');if(wrapRow)wrapRow.hidden=!relevance.wrap;
  const help=element.querySelector('.layout-align-context');
  help.textContent={flow:'不适用',grid:'单元格内',column:'纵向主轴',row:'横向主轴'}[d.mode];
  help.title={flow:'常规流不可对齐',grid:'对齐网格单元格内容',column:'竖向为主轴 · 横向为交叉轴',row:'横向为主轴 · 纵向为交叉轴'}[d.mode];
  for(const button of element.querySelectorAll('[data-layout-gap-preset]')){
   button.disabled=!s.enabled||d.mode==='flow';const n=Number(button.dataset.layoutGapPreset);button.setAttribute('aria-pressed',String(d.columnGap===n&&d.rowGap===n));
  }
  for(const input of element.querySelectorAll('[data-layout-input]')){
   const key=input.dataset.layoutInput;input.disabled=!s.enabled||(['row-gap','column-gap'].includes(key)&&d.mode==='flow');
   if(input===document.activeElement)continue;
   if(key==='columns')input.value=d.columns??'';
   else if(key==='auto-columns')input.value=d.autoColumnWidth??220;
   else if(key==='column-gap')input.value=d.columnGapRaw;
   else if(key==='row-gap')input.value=d.rowGapRaw;
   else if(key.startsWith('padding-')){const index=['top','right','bottom','left'].indexOf(key.slice(8));input.value=d.paddingRawSides[index]??'';input.placeholder='0';}
  }
  const wrap=element.querySelector('[data-layout-wrap]');wrap.checked=d.wrap;wrap.disabled=!s.enabled||!['row','column'].includes(d.mode);
  gridDetail.hidden=d.mode!=='grid';
  element.querySelector('.layout-grid-options').hidden=d.mode!=='grid';
  const expressions=element.querySelector('[data-layout-grid-expressions]');
  expressions.hidden=d.mode!=='grid';
  setGridPending(!s.gridReady);
  if(!expressions.hidden)for(const field of expressions.querySelectorAll('[data-grid-expression]')){
   const property=field.dataset.gridExpression==='rows'?'grid-template-rows':'grid-template-columns';
   field.disabled=!s.gridReady||!s.enabled||s.shared||s.locked;
   if(field!==document.activeElement)field.value=s.own?.[property]??s.css?.[property]??(property==='grid-template-rows'?'none':'');
  }
  const trackSection=element.querySelector('.layout-track-editor');trackSection.hidden=d.mode!=='grid'||!s.enabled;
  if(!trackSection.hidden){
   const key=gridProperty(),source=gridSource(s),measured=s.css?.[key]||'',info=gridTracks.describe(source,measured);
   const disabled=!!s.shared||!!s.locked||!info.editable;
   const nextSignature=JSON.stringify([trackAxis,source,measured,disabled,s.local]);
   const diagram=element.querySelector('.layout-track-diagram');diagram.dataset.axis=trackAxis;
   for(const button of element.querySelectorAll('[data-track-axis]'))button.setAttribute('aria-pressed',String(button.dataset.trackAxis===trackAxis));
   if(trackSignature!==nextSignature){
    trackSignature=nextSignature;
    const bars=trackSection.querySelector('.layout-track-bars'),dividers=trackSection.querySelector('.layout-track-dividers');
    bars.replaceChildren();dividers.replaceChildren();
    const total=info.widths.reduce((a,b)=>a+b,0);let acc=0;
    info.tracks.forEach((track,index)=>{
     const bar=document.createElement('div');bar.className='layout-track-bar';bar.style.flexGrow=String(info.widths[index]||1);
     bar.textContent=info.widths[index]>0?Math.round(info.widths[index])+' px':'自动';bar.title='第 '+(index+1)+(trackAxis==='row'?' 行':' 列');bars.append(bar);
     acc+=info.widths[index]||0;
     if(index>=info.tracks.length-1||!total)return;
     const handle=document.createElement('button');handle.type='button';handle.className='layout-track-divider';handle.dataset.gridBoundary=String(index);
     handle.disabled=disabled||!info.safePairs[index];if(trackAxis==='row'){handle.style.left='50%';handle.style.top=(acc/total*100)+'%';}else{handle.style.left=(acc/total*100)+'%';handle.style.top='50%';}
     handle.title='调整第 '+(index+1)+' 与 '+(index+2)+(trackAxis==='row'?' 行高度':' 列宽度');
     handle.setAttribute('aria-label',handle.title+'；'+(trackAxis==='row'?'上下':'左右')+'方向键每次 1px，Shift 加速至 10px');dividers.append(handle);
    });
    if(pendingTrackFocus!==null){const target=dividers.querySelector('[data-grid-boundary="'+pendingTrackFocus+'"]');pendingTrackFocus=null;if(target)requestAnimationFrame(()=>target.isConnected&&target.focus({preventScroll:true}));}
   }
   trackSection.querySelector('.layout-track-note').textContent=disabled?(s.shared?'请先切换到当前对象。':info.reason||'请先解锁当前容器。'):
    (!Object.hasOwn(s.own||{},key)||info.inherited?'拖动会调整当前对象的行列。':'拖动会重新分配相邻两行或列的大小。')+' 支持撤销。';
  }else trackSignature='';
  const sizeHint=element.querySelector('.layout-size-hint');if(sizeHint)sizeHint.textContent='固定：写入画布当前尺寸。未高亮的模式可能来自原网页或其他 CSS 规则；尺寸约束支持 auto、none 及长度表达式。';
  const auto=element.querySelector('[data-layout-auto]');auto.disabled=!s.enabled;auto.setAttribute('aria-pressed',String(d.autoColumnWidth!==null));
  // Preview mirrors direction and declared column count, without mutating the imported DOM.
  const diagram=element.querySelector('.layout-diagram');diagram.dataset.mode=d.mode;
  diagram.style.setProperty('--preview-columns',Math.min(4,Math.max(1,d.columns||2)));
  const orderAbility=reorderCapability({...s,mode:d.mode});
  const previewChildren=visualChildren(children,d.direction);
  const signatureNext=JSON.stringify([previewChildren.map(c=>[c.key,c.name,c.outOfFlow,c.order]),orderAbility.ok]);
  if(signature!==signatureNext){signature=signatureNext;diagram.replaceChildren();for(const child of previewChildren.slice(0,12)){
    const b=document.createElement('button');b.type='button';b.dataset.layoutChild=child.key;b.textContent=child.name;b.title='选择子项：'+child.name+(child.outOfFlow?'（自由摆放，不参与自动排列）':'');b.classList.toggle('out-of-flow',child.outOfFlow);b.draggable=orderAbility.ok;b.setAttribute('aria-keyshortcuts',orderAbility.ok?'Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown':'');if(orderAbility.ok)b.title+=' · 拖动排序 / Alt + 方向键';diagram.append(b);
   }if(children.length>12){const more=document.createElement('span');more.className='layout-preview-more';more.textContent=`以及 ${children.length-12} 项`;diagram.append(more);}
   if(!children.length)diagram.textContent='空容器 · 使用左侧工具或下方页面结构添加对象';
   if(pendingFocusKey){const button=[...diagram.querySelectorAll('[data-layout-child]')].find(b=>b.dataset.layoutChild===pendingFocusKey);pendingFocusKey=null;if(button)requestAnimationFrame(()=>button.isConnected&&button.focus({preventScroll:true}));}
  }
  diagram.classList.toggle('is-empty',!children.length);
  element.querySelector('.layout-preview-caption').textContent=orderAbility.ok?'拖动排序 · Alt + 方向键':'点击选择';
  element.querySelector('.layout-order-note').textContent=orderAbility.ok?'只调整画面上的顺序，阅读和键盘导航仍沿用原顺序。':orderAbility.reason;
  const free=children.filter(c=>c.outOfFlow).length;element.querySelector('.layout-child-warning').textContent=free?`${free} 个自由摆放的子项不受自动布局控制。选中子项后使用“跟随排版”即可恢复。`:'';
  refreshScope(s);
  const stack=element.querySelector('[data-layout-stack-mobile]');
  stack.hidden=current!=='mobile';
  stack.disabled=!s.enabled||s.shared||s.locked||!['row','grid'].includes(d.mode)||(s.childCount||children.length)<2;
  stack.setAttribute('aria-label','仅将手机端的 '+(d.mode==='grid'?'网格':'横向')+' 布局改成一列');
  for(const button of element.querySelectorAll('[data-layout-insert]'))button.disabled=!!s.shared||!!s.part||s.locked||!!s.unsupported;
 }
 function refreshScope(s){
  const current=breakpointFor(s.width||1440),range={mobile:'≤ 480 px',tablet:'481–991 px',desktop:'≥ 992 px'}[current];
  element.querySelector('[data-layout-range]').textContent=layoutImpactLabel(s)+(s.hasOverride?' · 已有布局覆盖':'');
  const scopeSummary=element.querySelector('[data-layout-scope-summary]');
  const deviceName={mobile:'手机',tablet:'平板',desktop:'桌面'}[current];
  scopeSummary.textContent=[s.shared?'共享样式':'',s.local?range:'',s.local&&s.hasOverride?'已有覆盖':''].filter(Boolean).join(' · ');
  element.querySelector('[data-layout-scope=device]').textContent='仅'+deviceName+'档';
  scopeSummary.dataset.local=String(!!s.local);
  for(const button of element.querySelectorAll('[data-layout-scope]')){button.setAttribute('aria-pressed',String((button.dataset.layoutScope==='device')===!!s.local));button.disabled=!(s.sizeEnabled??s.enabled);}
  element.querySelector('[data-layout-reset]').disabled=!(s.sizeEnabled??s.enabled)||!s.local||!s.hasOverride;
 }
 function setGridPending(pending){
  const expressions=element.querySelector('[data-layout-grid-expressions]');
  if(pending)expressions.setAttribute('aria-busy','true');else expressions.removeAttribute('aria-busy');
  if(pending)for(const field of expressions.querySelectorAll('[data-grid-expression]'))field.disabled=true;
 }
 return {element,refresh,setGridPending};
}
