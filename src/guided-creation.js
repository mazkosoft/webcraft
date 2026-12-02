import {createGuideProgress,creationSteps,styleLessons,nextStyleLesson,guideFacts,reconcileGuide} from './guided-creation-model.js';
import {createSiteGuide,interactionStamp,reconcileSiteGuide,siteGuideFacts,siteGuideStepsFor} from './guided-site-model.js';
import {guidedTemplates,guidedPalettes} from './guided-templates.js';
import {breakpointFor} from './document-model.js';
import {icon} from './icons.js';
import {siteStyleDefaults,starterSiteStyleNames} from './site-style-defaults.js';

const instructions={
 region:['先画首页的一块区域','在网页上拖出一块区域，松开即创建；之后仍可修改用途和大小。','开始绘制'],
 split:['把内容分成左右两栏','将选定区域分成两栏，手机上自动改为上下排列。','创建两栏'],
 proportion:['调整两栏的比例','在桌面宽度下拖动分割线调整两栏。也可聚焦分割线使用方向键。','定位分割线'],
 gap:['留出栏间空间','拖动两栏中间带数字的间距把手，直到间距有变化。','定位间距'],
 content:['放入标题和正文','给左栏添加标题与一段说明。右栏可以稍后放置图片或作品。','插入内容']
};

const siteInstructions={
 theme:['设计统一的内容框','在网站样式画板画框，或插入示例。选中框和主按钮，分别保存外观并选为默认。','打开样式画板'],
 appearance:['给内容区做一个自己的设计','选中首个内容区，添加填充、渐变、圆角或阴影。选中其他内容仍可使用完整专业工具。','选中内容区，打开外观'],
 components:['把重复的元素变成共享组件','创建一个共享导航或把选中图层设为主件。插入当前页，再创建关联页面。选中一个实例，只覆盖此处高度。','打开组件与资源'],
 responsive:['检查桌面、平板与手机','在响应式检查中切换宽度，查看哪些对象超出页面。需要局部调整时，可打开「仅当前宽度档」。','打开响应式检查'],
 interaction:['制作并测试一处交互','选中可编辑对象，添加悬停样式或点击行为。点击「测试交互」，在真实网页上操作。','打开交互属性'],
 delivery:['检查并导出网站','先执行发布前检查，再下载可编辑工程备份与网站 ZIP。工程备份可恢复图层、原资源和历史。','打开发布前检查']
};

const siteStepCopy={
 theme:'先存下内容框和主按钮的默认外观。',appearance:'给内容区加一种明显的变化，例如底色或圆角。',
 components:'同一个组件放进两页，再尝试只改一个实例。',
 responsive:'逐个检查三种宽度。有横向溢出时，先调整再重查。',
 interaction:'选中一个对象，设置悬停或点击效果，再到预览里亲手试。',
 delivery:'先检查，再保留可编辑工程，最后下载访客可打开的网站。'
};
const checkDevices={desktop:['桌面',1440],tablet:['平板',768],mobile:['手机',390]};
const deliveryLabels={inspection:'网站检查',backup:'工程备份',export:'网站 ZIP'};
const regionRoles={
 section:['首页开场','访客一打开就会看到这里，适合放标题和代表作品。','网页中的一个内容区，会随页面一起向下滚动。'],
 header:['页头','放站点名称或标志，让访客知道来到哪里。','网页顶部的一块区域。'],
 nav:['导航区','放访问其他页面的链接。','网页里有明确导航用途的区域。'],
 footer:['页脚','放联系方式、相关链接或版权信息。','网页里的页脚区域。']
};
const confirmedActions={
 region:'已创建页面区域。',split:'已创建左右两栏。',proportion:'已更新两栏比例。',gap:'已更新栏间距。',content:'已把文字放进网页。'
};
const gestureSteps=new Set(['planning','region','split','proportion','gap']);
const outcomes={
 split:['为标题和图片各留一个位置。','桌面并排，窄屏自动上下排列。'],
 proportion:['通过宽窄对比决定访客先看哪里。','两边仍会随页面宽度收缩。'],
 gap:['给两边的内容留出呼吸空间。','同一区域里的内容保持清晰分隔。'],
 content:['让访客知道这个网站在讲什么。','左侧有可以继续双击编辑的标题和正文。'],
 theme:['让新画的框和按钮直接获得你设计的外观。','修改共享外观时，用到它的对象一起更新。'],
 appearance:['让这一块的视觉风格鲜明、易辨认。','你会看到填充或效果直接改变真实网页。'],
 components:['少做一遍重复的导航和界面。','主件改动同步到关联页面，每个实例保留自己的调整。'],
 responsive:['让手机用户也能完整看到内容。','三种宽度都经过实际预览。'],
 interaction:['告诉访客哪些内容可以操作。','你可以在浏览器中亲手触发一次互动。'],
 delivery:['确认别人能独立打开这个网站。','得到网站文件和一份可回到编辑器的工程备份。']
};
export function mountGuidedCreation({root,getProject,saveProgress,dispatch,setWorkspace,openSiteAction,canStyleToLayout}){
 const panel=document.createElement('section');panel.className='guided-creation';panel.hidden=true;panel.setAttribute('aria-label','引导创作');
 panel.innerHTML=`<header class="creation-coach-bar"><button type="button" data-coach-move title="拖动或用方向键移动助手" aria-label="移动教学助手">建站指引</button><button type="button" data-coach-fold aria-expanded="true">折叠</button><button type="button" data-coach-close aria-label="关闭建站指引">×</button></header><div data-coach-content><div class="creation-copy"><p data-creation-progress></p><h2 tabindex="-1" data-creation-title aria-live="polite"></h2><p data-creation-purpose></p><div data-coach-regions hidden><label>这块区域用来做什么<select data-coach-region><option value="section">首页开场</option><option value="header">页头</option><option value="nav">导航区</option><option value="footer">页脚</option></select></label></div><button type="button" data-coach-demo>在画布上看示范</button><p data-creation-description></p><p data-creation-result></p><p data-creation-feedback role="status"></p><details class="coach-more"><summary>了解更多</summary><p>网页是浏览器打开的完整页面。页面区域承载一组内容，普通框用于整理元素。区域默认随整页滚动，需要单独滚动时再在布局里设置。</p><p><kbd>F</kbd> 画框 · <kbd>Shift+F</kbd> 在框内绘制 · <kbd>V</kbd> 移动 · <kbd>空格</kbd> 平移 · <kbd>Ctrl+Z</kbd> 撤销</p></details></div>
 <div class="creation-actions"><div data-creation-content hidden><label>标题 <input data-creation-heading maxlength="100" value="你好，欢迎来到我的网站"></label><label data-creation-intro hidden>介绍 <textarea data-creation-body maxlength="500" rows="2" placeholder="告诉访客这里有什么"></textarea></label></div><button type="button" data-creation-action></button><button type="button" data-creation-nested hidden>在选中容器内绘制</button><div class="creation-delivery-actions" hidden><button type="button" data-creation-site-action="backup">下载工程备份</button><button type="button" data-creation-site-action="export">导出网站 ZIP</button></div><nav aria-label="引导步骤"><button type="button" data-creation-site-action="layout" hidden>返回版式</button><button type="button" data-creation-back>上一步</button><button type="button" data-creation-next>下一步</button><button type="button" data-creation-skip>跳过</button><button type="button" data-creation-pause>暂停</button><button type="button" data-creation-free>进入自由编辑</button></nav></div></div>`;
 const extra=document.createElement('details');extra.className='coach-details';extra.innerHTML='<summary>步骤与说明</summary>';
 const extraBody=document.createElement('div');extra.append(extraBody);
 for(const selector of ['[data-creation-purpose]','[data-creation-description]','[data-creation-result]','.coach-more']){
  const item=panel.querySelector(selector);if(item)extraBody.append(item);
 }
 panel.querySelector('[data-coach-content]').append(extra);
 const instruction=document.createElement('p');instruction.dataset.coachInstruction='';
 panel.querySelector('[data-creation-title]').after(instruction);
 const secondary=document.createElement('details');secondary.className='coach-options';
 function showStep(step){
  if(panel.dataset.creationStep!==step)secondary.open=false;
  panel.dataset.creationStep=step;
 }
 secondary.innerHTML='<summary aria-label="教学选项">选项</summary>';
 const secondaryBody=document.createElement('div');secondary.append(secondaryBody);
 const demoButton=panel.querySelector('[data-coach-demo]');
 demoButton.textContent='看操作示范';
 const phonePreview=document.createElement('button');
 phonePreview.type='button';phonePreview.dataset.coachPhone='';phonePreview.hidden=true;
 phonePreview.textContent='先看手机预览';
 const deviceChecks=document.createElement('div');
 deviceChecks.className='coach-device-checks';deviceChecks.hidden=true;
 deviceChecks.setAttribute('role','group');deviceChecks.setAttribute('aria-label','按设备检查');
 const deviceButtons=new Map();
 for(const [device,[label,width]]of Object.entries(checkDevices)){
  const button=document.createElement('button');button.type='button';button.dataset.coachDevice=device;
  button.onclick=()=>{feedback('正在检查'+label+'…');openSiteAction?.('responsive-width',state(),width);};
  deviceButtons.set(device,button);deviceChecks.append(button);
 }
 const testPreview=document.createElement('button');testPreview.type='button';testPreview.dataset.coachTestPreview='';testPreview.hidden=true;
 testPreview.onclick=()=>{
  const testing=root.dataset.canvasMode==='test';openSiteAction?.('interaction-preview',state());
  refreshTestPreview();
  feedback(testing?'已返回设计。':'请在网页中把鼠标移到目标上，或试一次刚设置的点击操作。');
 };
 function refreshTestPreview(){
  testPreview.textContent=root.dataset.canvasMode==='test'?'返回设计':'进入交互预览';
 }
 const deliveryStatus=document.createElement('ul');deliveryStatus.className='coach-delivery-status';deliveryStatus.hidden=true;
 deliveryStatus.setAttribute('aria-label','交付清单');
 for(const item of Object.keys(deliveryLabels)){const line=document.createElement('li');line.dataset.deliveryItem=item;deliveryStatus.append(line);}
 panel.querySelector('[data-creation-action]').after(demoButton,phonePreview,deviceChecks,testPreview,deliveryStatus);
 const modeWatch=new MutationObserver(refreshTestPreview);modeWatch.observe(root,{attributes:true,attributeFilter:['data-canvas-mode']});
 const skip=panel.querySelector('[data-creation-skip]');
 const skipHome=document.createComment('skip position');skip.before(skipHome);
 const primary=panel.querySelector('[data-creation-action]');
 function placeSkip(inStyleIntro){
  if(inStyleIntro&&skip.parentElement!==primary.parentElement)primary.after(skip);
  else if(!inStyleIntro&&skip.parentElement!==skipHome.parentElement)skipHome.after(skip);
 }
 secondaryBody.append(panel.querySelector('.creation-actions nav'),extra);
 panel.append(secondary);
 const highlight=document.createElement('div');highlight.className='coach-target-highlight';highlight.hidden=true;highlight.setAttribute('aria-hidden','true');root.append(highlight);
 const demo=document.createElement('div');demo.className='creation-editor-demo';demo.hidden=true;
 demo.setAttribute('aria-hidden','true');demo.innerHTML='<span></span><i>'+icon('cursor',24)+'</i>';
 root.querySelector('.source-layout').before(panel);
 const resumeButton=document.createElement('button');
 resumeButton.type='button';resumeButton.className='coach-resume';resumeButton.hidden=true;
 resumeButton.textContent='继续建站指引';
 root.querySelector('.source-center').append(resumeButton);
 root.append(demo);
 const review=document.createElement('dialog');review.className='creation-region-review';review.setAttribute('aria-labelledby','creation-region-title');
 review.innerHTML='<h2 id="creation-region-title">创建页面区域</h2><p data-region-size></p><p data-region-purpose></p><p data-region-flow></p><label>区域用途 <select data-region-tag><option value="section">内容区</option><option value="header">页头</option><option value="nav">导航区</option><option value="footer">页脚</option></select></label><div data-region-options hidden><label>排列 <select data-region-layout><option value="flow">普通排版</option><option value="row">横向排列</option><option value="column">纵向排列</option><option value="grid">三栏网格 · 手机单栏</option><option value="free">自由摆放 · 保留绘制位置</option></select></label><label>宽度行为 <select data-region-width><option value="max">按绘制宽度设上限</option><option value="fill">铺满容器</option><option value="fit">随内容收缩</option><option value="fixed">固定宽度</option></select></label></div><footer><button type="button" data-region-cancel>取消</button><button type="button" data-region-apply>创建区域</button></footer>';
 root.append(review);
 const $=selector=>panel.querySelector(selector),project=()=>getProject(),state=()=>project()?.editorCreation;
 const frame=root.querySelector('#source-frame'),handle=$('[data-coach-move]');
 let manual=null,drag=null,targetRect=null,pendingFrame=0,returnFocus=null,handleRequest=null,handleRect=null;
 const placementKey='webcraft:coach-position';
 try{const value=JSON.parse(localStorage.getItem(placementKey));if(Number.isFinite(value?.x)&&Number.isFinite(value?.y))manual=value;}catch{}
 function setPlace(x,y,remember=false){
  const bounds=root.getBoundingClientRect(),w=panel.offsetWidth,h=panel.offsetHeight;
  const minTop=(root.querySelector('.source-header')?.getBoundingClientRect().bottom??bounds.top)-bounds.top+8;
  const left=Math.max(8,Math.min(bounds.width-w-8,x)),top=Math.max(minTop,Math.min(bounds.height-h-48,y));
  panel.style.left=left+'px';panel.style.top=top+'px';
  if(remember){manual={x:left,y:top};try{localStorage.setItem(placementKey,JSON.stringify(manual));}catch{}}
 }
 const overlap=(a,b)=>b?Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)):0;
 function place(){
  if(panel.hidden){highlight.hidden=true;return;}
  if(drag)return;
  if(root.dataset.canvasLoading==='true'||root.hasAttribute('data-artboard-active')){
   highlight.hidden=true;return;
  }
  const rootRect=root.getBoundingClientRect(),paper=frame?.getBoundingClientRect(),w=panel.offsetWidth,h=panel.offsetHeight;
  if(!paper||!w||!h)return;
  const step=panel.dataset.creationStep;
  const selector={...styleTargets,region:'#dom-frame-tool',planning:'#dom-frame-tool',split:'.quick-frame-split>summary',theme:'#source-style-board',appearance:'[data-quick-paint]',components:'[data-guide-object-menu]',responsive:'#canvas-device+.choice-buttons',interaction:'button[data-category=interaction]',delivery:'.header-brand>details>summary'}[step];
  const control=selector&&[...root.querySelectorAll(selector)].find(node=>!node.disabled&&visibleControlRect(node));
  const r=control?visibleControlRect(control):null;
  const scale=frame.offsetWidth?paper.width/frame.offsetWidth:1;
  const geometry=handleRect||targetRect;
  const canvasTarget=geometry?{left:paper.left+geometry.x*scale,top:paper.top+geometry.y*scale,width:geometry.w*scale,height:geometry.h*scale}:null;
  const viewport=preview?.getBoundingClientRect();
  const visible=viewport&&intersect(paper,viewport);
  const drawing=step==='planning'||step==='region'&&!state()?.template;
  const clipped=canvasTarget&&visible?intersect({...canvasTarget,right:canvasTarget.left+canvasTarget.width,bottom:canvasTarget.top+canvasTarget.height},visible):null;
  const target=drawing?visible:['split','proportion','gap'].includes(step)?clipped:r;
  highlight.hidden=!target||$('[data-coach-content]').hidden;
  if(target){
   highlight.style.cssText='left:'+(target.left-rootRect.left-3)+'px;top:'+(target.top-rootRect.top-3)+'px;width:'+(target.width+6)+'px;height:'+(target.height+6)+'px';
  }
  if(rootRect.width<=650&&viewport){
   const ceiling=viewport.top-rootRect.top+4,floor=viewport.bottom-rootRect.top-h-8;
   const preferred=visible&&visible.top-rootRect.top-h-8>=ceiling?visible.top-rootRect.top-h-8:
    visible&&visible.bottom-rootRect.top+8<=floor?visible.bottom-rootRect.top+8:ceiling;
   setPlace(viewport.left-rootRect.left+8,Math.min(floor,preferred));
   return;
  }
  if(!viewport){setPlace(manual?.x??56,manual?.y??150);return;}
  const anchor=target||{left:viewport.left,top:viewport.top,width:0,height:0};
  const margin=10,minX=viewport.left+margin,maxX=Math.max(minX,viewport.right-w-margin);
  const minY=viewport.top+margin,maxY=Math.max(minY,viewport.bottom-h-margin);
  const nearX=Math.max(minX,Math.min(maxX,anchor.left)),nearY=Math.max(minY,Math.min(maxY,anchor.top));
  const options=[
   [nearX,minY],[nearX,maxY],[minX,nearY],[maxX,nearY],
   [minX,minY],[maxX,minY],[minX,maxY],[maxX,maxY]
  ];
  const inspector=root.querySelector('.ws-right');
  const inspectorVisible=inspector?.getClientRects().length&&getComputedStyle(inspector).visibility==='visible';
  if(!inspectorVisible&&rootRect.right-viewport.right>=w+2*margin)options.push([viewport.right+margin,nearY]);
  const drawingArea=visible&&drawing?{
   left:visible.left,top:visible.top,right:visible.left+visible.width/2,bottom:visible.top+visible.height/2
  }:null;
  const protectedRects=[!drawing&&target,clipped,drawingArea].filter(Boolean);
  const safeOverlap=box=>protectedRects.reduce((area,rect)=>area+overlap(box,rect),0);
  let preferredX=nearX,preferredY=nearY;
  if(manual){
   setPlace(manual.x,manual.y);
   const chosen=panel.getBoundingClientRect();
   if(!safeOverlap(chosen))return;
   preferredX=chosen.left;preferredY=chosen.top;
  }
  function score([left,top]){
   const box={left,top,right:left+w,bottom:top+h};
   return safeOverlap(box)*80+overlap(box,visible)*4+
    Math.abs(left-preferredX)+Math.abs(top-preferredY);
  }
  options.sort((a,b)=>score(a)-score(b));
  const [left,top]=options[0];setPlace(left-rootRect.left,top-rootRect.top);

 }
 function schedulePlace(){if(!pendingFrame)pendingFrame=requestAnimationFrame(()=>{pendingFrame=0;place();});}
 const resize=new ResizeObserver(schedulePlace);resize.observe(root);resize.observe(panel);
 for(const surface of root.querySelectorAll('.source-preview,.dom-stage,#source-frame'))resize.observe(surface);
 function releaseDrag(event){if(drag?.id===event.pointerId){drag=null;schedulePlace();}}
 handle.onpointerdown=event=>{
  if(event.button!==0)return;
  drag={id:event.pointerId,clientX:event.clientX,clientY:event.clientY,left:panel.offsetLeft,top:panel.offsetTop};
  handle.setPointerCapture(event.pointerId);event.preventDefault();handle.focus({preventScroll:true});
 };
 handle.onpointermove=event=>{if(drag?.id===event.pointerId)setPlace(drag.left+event.clientX-drag.clientX,drag.top+event.clientY-drag.clientY,true);};
 handle.onpointerup=releaseDrag;handle.onpointercancel=releaseDrag;handle.onlostpointercapture=releaseDrag;
 handle.onkeydown=event=>{
  const offsets={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]},offset=offsets[event.key];
  if(!offset)return;event.preventDefault();setPlace(panel.offsetLeft+offset[0]*12,panel.offsetTop+offset[1]*12,true);schedulePlace();
 };
 $('[data-coach-fold]').onclick=()=>{
  const content=$('[data-coach-content]'),button=$('[data-coach-fold]');
  content.hidden=!content.hidden;button.textContent=content.hidden?'展开':'折叠';button.setAttribute('aria-expanded',String(!content.hidden));schedulePlace();
 };
 function coachSelection(data){
  targetRect=data?.rect&&[data.rect.x,data.rect.y,data.rect.w,data.rect.h].every(Number.isFinite)?data.rect:null;
  schedulePlace();
 }
 let demoTimer,demoRequest=null,demoAnimation=null;
 const preview=root.querySelector('.source-preview');
 function stopDemo(){
  clearTimeout(demoTimer);demoRequest=null;demoAnimation?.cancel();demoAnimation=null;demo.hidden=true;
 }
 function rectOf(node){const r=node?.getBoundingClientRect();return r&&r.width&&r.height?r:null;}
 function visibleControlRect(node){
  let rect=rectOf(node);
  if(!rect||getComputedStyle(node).visibility!=='visible')return null;
  for(let parent=node.parentElement;rect&&parent&&parent!==root;parent=parent.parentElement){
   const style=getComputedStyle(parent),clipX=/auto|scroll|hidden|clip/.test(style.overflowX),
    clipY=/auto|scroll|hidden|clip/.test(style.overflowY);
   if(!clipX&&!clipY)continue;
   const box=parent.getBoundingClientRect();
   rect=intersect(rect,{left:clipX?box.left:rect.left,right:clipX?box.right:rect.right,
    top:clipY?box.top:rect.top,bottom:clipY?box.bottom:rect.bottom});
  }
  return rect&&intersect(rect,root.getBoundingClientRect());
 }
 function intersect(a,b){
  const left=Math.max(a.left,b.left),right=Math.min(a.right,b.right),top=Math.max(a.top,b.top),bottom=Math.min(a.bottom,b.bottom);
  return right>left&&bottom>top?{left,right,top,bottom,width:right-left,height:bottom-top}:null;
 }
 function showDemo(target,{dragAxis,draw=false}={}){
  if(!target){feedback('当前画面中找不到操作目标。请展开相应面板或把目标移入画布后重试。');return;}
  stopDemo();feedback('');
  const bounds=root.getBoundingClientRect(),outline=demo.firstElementChild,pointer=demo.lastElementChild;
  const left=target.left-bounds.left,top=target.top-bounds.top;
  Object.assign(outline.style,{left:left+'px',top:top+'px',width:target.width+'px',height:target.height+'px'});
  const x=left+target.width*(draw ? .24:.5),y=top+target.height*(draw ? .28:.5);
  Object.assign(pointer.style,{left:x+'px',top:y+'px'});
  demo.hidden=false;
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
   const dx=draw?Math.min(185,target.width*.52):dragAxis==='x'?65:0,dy=draw?Math.min(115,target.height*.55):dragAxis==='y'?65:0;
   demoAnimation=pointer.animate([{transform:'translate(-22px, -16px)',opacity:.15},{transform:'translate(0, 0) scale(1)',opacity:1,offset:.34},{transform:'translate(0, 0) scale(.78)',offset:.52},{transform:'translate('+dx+'px, '+dy+'px)',offset:.83},{transform:'translate('+dx+'px, '+dy+'px)'}],{duration:1450,easing:'ease-out',fill:'both'});
  }
  demoTimer=setTimeout(stopDemo,2100);
 }
 function receiveDemo(data){
  if(data.request===handleRequest&&data.page===project()?.entry){
   handleRequest=null;handleRect=data.rect;schedulePlace();return;
  }
  if(!demoRequest||data.request!==demoRequest||data.page!==project()?.entry)return;
  const paper=rectOf(frame),visible=rectOf(preview),r=data.rect;
  if(!paper||!visible||!r||![r.x,r.y,r.w,r.h].every(Number.isFinite)){stopDemo();showDemo(null);return;}
  const scale=paper.width/frame.offsetWidth;
  const left=paper.left+r.x*scale,top=paper.top+r.y*scale;
  showDemo(intersect({left,top,right:left+r.w*scale,bottom:top+r.h*scale},visible),{dragAxis:data.axis});
 }
 $('[data-coach-demo]').onclick=()=>{
  stopDemo();
  const step=panel.dataset.creationStep;
  if(step==='planning'||step==='region'&&!state()?.template){
   const paper=rectOf(frame),viewport=rectOf(preview);showDemo(paper&&viewport?intersect(paper,viewport):null,{draw:true});return;
  }
  if(step==='split'||step==='proportion'||step==='gap'){
   enter(step);demoRequest=crypto.randomUUID();dispatch('guided-demo-target',{request:demoRequest,split:step==='split'});
   demoTimer=setTimeout(()=>{stopDemo();showDemo(null);},1000);return;
  }
  const selector={...styleTargets,theme:'#source-style-board',appearance:'button[data-category=appearance]',components:'[data-guide-object-menu]',responsive:'[data-guide-view-menu]',interaction:'button[data-category=interaction]',delivery:'.header-brand .ws-window-menu summary',split:'[data-quick-split]',content:'[data-dom-tool=text]'}[step];
  const target=step==='split'?root.querySelector('.quick-frame-split summary'):root.querySelector(selector||'#dom-frame-tool');
  showDemo(rectOf(target));
 };
 const moveCoach=()=>{if(!panel.hidden){stopDemo();schedulePlace();}};
 root.addEventListener('scroll',moveCoach,{capture:true,passive:true});
 root.addEventListener('transitionend',schedulePlace);
 const followDock=event=>{
  if(!panel.hidden&&event.buttons&&event.target.closest('.dock-group,.splitter-left,.splitter-right'))schedulePlace();
 };
 root.addEventListener('pointermove',followDock,true);
 const geometryObserver=new MutationObserver(entries=>{
  if(entries.some(e=>e.attributeName==='src'||e.attributeName==='data-canvas-loading'&&root.dataset.canvasLoading==='true')){
   targetRect=null;handleRect=null;handleRequest=null;
  }
  moveCoach();
 });
 geometryObserver.observe(frame,{attributes:true,attributeFilter:['style','src']});
 geometryObserver.observe(root,{attributes:true,attributeFilter:['data-canvas-loading','data-artboard-active']});
 const stage=root.querySelector('.source-layout');
 geometryObserver.observe(stage,{attributes:true,attributeFilter:['style','class','data-compact-dock']});
 let lastScroll='',handleFrame=0;
 function coachViewport({scroll,selected}={}){
  if(!selected?.length){targetRect=null;handleRect=null;}
  const key=[project()?.entry,scroll?.x,scroll?.y,selected].join('|');
  if(lastScroll===key)return;
  lastScroll=key;schedulePlace();
  if(panel.hidden||!selected?.length||handleFrame||!['split','proportion','gap'].includes(panel.dataset.creationStep))return;
  handleFrame=requestAnimationFrame(()=>{handleFrame=0;requestHandle(panel.dataset.creationStep);});
 }
 const roleSelect=$('[data-coach-region]');
 function showIntent(step){
  const region=step==='region'||step==='planning',role=regionRoles[roleSelect.value]||regionRoles.section;
  $('[data-coach-regions]').hidden=!region;roleSelect.closest('label').hidden=step!=='planning';if(panel.dataset.demoStep!==step){stopDemo();panel.dataset.demoStep=step||'';}
  demoButton.hidden=!gestureSteps.has(step)||step==='region'&&!!state()?.template;
  if(region){
   $('[data-creation-purpose]').textContent=role[1];
   $('[data-creation-result]').textContent=role[2];
  }else{
   $('[data-creation-purpose]').textContent=outcomes[step]?.[0]||'';
   $('[data-creation-result]').textContent=outcomes[step]?.[1]||'';
  }
  schedulePlace();
 }
 roleSelect.onchange=()=>{showIntent(panel.dataset.creationStep);arm();};
 const patches=()=>project()?.patches?.[state()?.page]||{};
 let gapEvidence=null,gapRequest=null;
 const spacingKeys=['gap','column-gap','row-gap'];
 const gapSignature=key=>JSON.stringify(spacingKeys.map(name=>patches()[key]?.css?.[name]??null));
 function factsFor(s){
  const evidence=gapEvidence&&gapEvidence.key===s.region&&gapEvidence.signature===gapSignature(s.region)?gapEvidence:null;
  return guideFacts(s,patches(),evidence);
 }
 function measureGap(s){
  if(s?.mode!=='active'||s.phase==='site'||s.index!==3||!s.region)return;
  const signature=gapSignature(s.region);
  if(gapRequest?.key===s.region&&gapRequest.signature===signature)return;
  const request=crypto.randomUUID();
  gapRequest={request,key:s.region,signature};
  dispatch('guided-measure-gap',{key:s.region,request});
 }
 function receiveGap(data){
  const s=state(),pending=gapRequest;
  if(!s||!pending||pending.request!==data.request||pending.key!==data.key||data.page!==s.page||pending.signature!==gapSignature(data.key))return;
  gapRequest=null;gapEvidence={key:data.key,signature:pending.signature,column:data.column,row:data.row};
  if(s.mode==='active'&&s.index===3&&factsFor(s)[3]){
   reviewing=false;write(reconcileGuide(s,patches(),gapEvidence));render();feedback(confirmedActions.gap);
  }
 }
 let draft=null,lastStep=null,reviewing=false,planningPage=null,drawInside=false;
 const planning=()=>planningPage===project()?.entry;
 const siteActive=()=>state()?.phase==='site'&&!!state().site;
 const styleActive=()=>state()?.phase==='styles';
 const styleLessonsVisible={
  draw:['画一个可编辑内容框','按 F 在网站样式画板绘制一个框，也可以先插入示例。','插入示例框','#dom-frame-tool'],
  paint:['给框或按钮设计外观','选中对象，调整填充、描边或圆角。','打开外观','button[data-category=appearance]'],
  save:['保存为可用的资源','在样式库为外观命名。普通可移植对象可生成原版，是否关联由你决定。','打开样式库','#left-tab-styles'],
  original:['双击缩略图编辑原版','资源中双击刚保存的外观。进入原版后，修改不会自动传到网页。','打开资源','#left-tab-resources'],
  layers:['为原版加入一层','选中原版容器，用快速插入加入一个段落或子内容区；检查图层选中与右侧属性。','打开快速插入','.dom-quick-add>summary'],
  sync:['保存原版并同步','点击工作台上的「保存母版」。未保存的草稿不会传播。','定位保存母版','[data-master-save]'],
  drop:['把原版拖入网页','转到网页设计，从资源把原版拖到空白处。拖上已有对象，则是应用外观，不替换内容。','返回网页设计','#source-web-design'],
  live:['试一次实时运行','点「实时」运行网页；按 Alt 点击对象还能调整属性。','进入实时','#source-live-mode'],
  complete:['样式创作链路已走通','你可以切回编辑，继续搭页面，或用基础版式开始多页网站。','继续网站创作','#source-edit-mode']
 };
 let draftStyleTrail=new Set();
 function noteStyle(action,{renderNow=true}={}){
  const s=state();if(s?.phase!=='styles'||!Array.isArray(s.styleTrail)||!styleLessons.includes(action))return;
  if(root.dataset.masterDocument==='true')draftStyleTrail.add(action);
  else{
   const styleTrail=styleLessons.filter(step=>s.styleTrail.includes(step)||step===action||draftStyleTrail.has(step));
   draftStyleTrail.clear();write({...s,styleTrail});
  }
  if(renderNow)render();
 }
 const styleTargets=Object.assign(Object.fromEntries(Object.entries(styleLessonsVisible).map(([key,value])=>['lesson-'+key,value[3]])),{'style-start':'#source-style-board','style-author':'#source-style-example:not([hidden]),[data-quick-paint],button[data-category=appearance]','style-use':'#source-web-design'});
 const styleReady=()=>{const defaults=siteStyleDefaults(project(),state()?.page);return !!(defaults.frame&&defaults.button&&defaults.frame!==starterSiteStyleNames.frame&&defaults.button!==starterSiteStyleNames.button);};
 function showStyleAppearanceAction(visible){let action=$('[data-creation-style-edit]');if(!action){action=document.createElement('button');action.type='button';action.dataset.creationStyleEdit='';action.textContent='打开外观';action.onclick=()=>{const opened=openSiteAction?.('style-edit',state());feedback(opened?'先改填充、边框或圆角，再保存需要复用的外观。':'先在画布上选一个要调整的框或按钮。');};primary.before(action);}action.hidden=!visible;}
 const styleLayoutAction=document.createElement('button');styleLayoutAction.type='button';styleLayoutAction.dataset.creationStyleLayout='';
 styleLayoutAction.textContent='选基础版式';styleLayoutAction.hidden=true;primary.before(styleLayoutAction);
 styleLayoutAction.onclick=()=>{if(!openSiteAction?.('style-layout',state()))feedback('这张网页已有内容。请从版式规划添加区域。');};
 function renderStyleIntro(){
  const s=state(),v10=Array.isArray(s?.styleTrail);
  const activeTrail=v10?new Set([...s.styleTrail,...draftStyleTrail]):null;
  const lesson=v10?(nextStyleLesson([...activeTrail])||'complete'):null;
  if(v10&&project().entry===project().editorStylePage||v10&&lesson!=='draw'){
   const [title,copy,label,target]=styleLessonsVisible[lesson];
   const step=['draw','paint'].includes(lesson)?'style-author':'lesson-'+lesson;
   styleTargets[step]=target;
   panel.dataset.styleLesson=lesson;
   showStep(step);showIntent(step);
   $('[data-creation-progress]').textContent='网站样式 · '+activeTrail.size+' / '+styleLessons.length+' 步完成';
   $('[data-creation-title]').textContent=title;instruction.textContent=copy;$('[data-creation-description]').textContent=copy;
   $('[data-creation-action]').textContent=label;$('[data-creation-action]').hidden=false;
   $('[data-creation-content]').hidden=true;$('[data-creation-back]').hidden=true;$('[data-creation-next]').hidden=true;
   $('[data-creation-skip]').hidden=false;$('[data-creation-skip]').textContent='先搭版式';
   showStyleAppearanceAction(lesson==='paint');
   if(lesson==='paint')primary.hidden=true;
   styleLayoutAction.hidden=!canStyleToLayout?.(state()?.page);primary.after(styleLayoutAction);
   return;
  }
  delete panel.dataset.styleLesson;
  const onBoard=project().entry===project().editorStylePage;
  const step=!onBoard?'style-start':styleReady()?'style-use':'style-author';
  showStep(step);showIntent(step);
  const hasExample=root.querySelector('#source-style-example:not([hidden])');
  const messages={
   'style-start':['先做一套自己的样式','选样式画板开始设计，也可以先搭页面版式。','打开样式画板'],
   'style-author':hasExample?['从画布设计框和按钮','先插入可编辑示例，也可直接用画框工具。选中对象后试一次填充或描边。','插入示例框']:['先设计，再保存','在画布上选框或按钮，改填充、描边或圆角。满意后再保存默认外观。','打开样式库'],
   'style-use':['回到网页，画出带外观的框','新建的框和主按钮会自动使用刚才保存的外观。','返回网页设计']
  };
  showStyleAppearanceAction(step==='style-author'&&!hasExample);
  // Put the same-project starter next to the existing free-design route.
  styleLayoutAction.hidden=step==='style-start'||!canStyleToLayout?.(state()?.page);
  primary.after(styleLayoutAction);
  const [title,copy,go]=messages[step];
  $('[data-creation-progress]').textContent='网站样式';
  $('[data-creation-title]').textContent=title;instruction.textContent=copy;
  $('[data-creation-description]').textContent=copy;
  $('[data-creation-action]').textContent=go;$('[data-creation-action]').hidden=false;
  $('[data-creation-content]').hidden=true;$('[data-creation-back]').hidden=true;$('[data-creation-next]').hidden=true;
  $('[data-creation-skip]').hidden=step==='style-use';
  $('[data-creation-skip]').textContent='先搭版式';
 }
 function finishStyleIntro(){
  const next={...state()};delete next.phase;write(next);
  if(project().entry!==next.page)openSiteAction?.('layout',next);
  else{setWorkspace(true);render({activate:true});}
 }
 const arm=()=>dispatch('guided-arm-region',{inside:planning()&&drawInside,role:roleSelect.value});
 const write=next=>{const before=state();if(JSON.stringify(before)===JSON.stringify(next))return;project().editorCreation=next;saveProgress();};
 const feedback=message=>{$('[data-creation-feedback]').textContent=message||'';};
 function target(step){
  const s=state();return step==='content'?s?.left:s?.region;
 }
 function enter(step){
  handleRect=null;handleRequest=null;
  if(step==='region'&&!guideFacts(state(),patches())[0]&&!state()?.template)arm();
  else dispatch('guided-focus',{key:target(step),handle:step==='proportion'?'layout-grid-track':step==='gap'?'layout-gap':null});
  requestHandle(step);
 }
 function requestHandle(step){
  if(!['split','proportion','gap'].includes(step))return;
  handleRequest=crypto.randomUUID();
  dispatch('guided-demo-target',{request:handleRequest,split:step==='split'});
 }
 function renderSite(){
  const s=state(),site=s.site,steps=siteGuideStepsFor(s),step=steps[site.index],data=siteInstructions[step],facts=siteGuideFacts(s,project());
  showStep(step||'site-complete');showIntent(step);
  const count=facts.filter(Boolean).length,skipped=site.skipped.length;
  $('[data-creation-progress]').textContent=(step?'第 '+(site.index+1)+' / '+steps.length+' 步':'练习结束')+' · 完成 '+count+(skipped?' · 跳过 '+skipped:'');
  const complete=steps.every((name,i)=>facts[i]||s.template&&name==='components');
  $('[data-creation-title]').textContent=data?.[0]||(complete?'已完成建站练习':'已到达建站引导末尾');
  $('[data-creation-description]').textContent=data?.[1]||'可返回修改任何设计，也可进入自由编辑继续完善网站。';
  instruction.textContent=s.diy?.[step]||siteStepCopy[step]||(!step?
   site.delivery.backup&&site.delivery.export?'工程备份和网站 ZIP 已下载。网站没有自动发布。':'你可以返回未完成的步骤，或回到网页继续编辑。':'');
  deviceChecks.hidden=step!=='responsive';
  if(step==='responsive')for(const [key,[label,width]]of Object.entries(checkDevices)){
   const button=deviceButtons.get(key),done=site.devices.includes(key);
   button.textContent=label+(done?' ✓':'');button.title=width+' px';
   button.setAttribute('aria-label',done?label+'已检查，重新检查':'检查'+label);
  }
  testPreview.hidden=step!=='interaction'||!interactionStamp(project().patches?.[project().entry]);refreshTestPreview();
  deliveryStatus.hidden=!!step&&step!=='delivery';
  if(!deliveryStatus.hidden)for(const line of deliveryStatus.children){
   const item=line.dataset.deliveryItem,done=!!site.delivery[item];
   line.textContent=deliveryLabels[item]+(done?'已完成':'待完成');line.dataset.done=String(done);
  }
  const action=$('[data-creation-action]');action.hidden=!step;action.textContent=data?.[2]||'';
  $('[data-creation-content]').hidden=true;$('[data-creation-back]').disabled=site.index===0;
  $('[data-creation-next]').hidden=!step;$('[data-creation-next]').disabled=!facts[site.index]&&!site.skipped.includes(step);
  $('[data-creation-skip]').hidden=!step||!!s.template&&step!=='components';
  $('[data-creation-skip]').textContent=s.template?'跳过多页练习':'跳过';
  if(s.template&&step==='components')$('[data-creation-description]').textContent='多个页面共用导航时，可以练习创建关联组件。只做当前首页，可以跳过这一步。';
  $('[data-creation-site-action=layout]').hidden=false;
  $('.creation-delivery-actions').hidden=step!=='delivery';
  if(lastStep!==step){lastStep=step;feedback('');}

 }
 function progressLabel(index,length,facts,skipped){
  return (index<length?'第 '+(index+1)+' 步 / 共 '+length+' 步':'已到最后一步')+
   ' · '+facts.filter(Boolean).length+' / '+length+' 项完成'+(skipped.length?' · '+skipped.length+' 项跳过':'');
 }
 function render({activate=false}={}){
  const s=state(),active=s?.mode==='active'&&(s.page===project()?.entry||siteActive()||styleActive()),step=creationSteps[s?.index];
  const standalone=planning();
  panel.hidden=!active&&!standalone;placeSkip(active&&styleActive()&&!standalone);highlight.hidden=panel.hidden;if(!panel.hidden)schedulePlace();
  resumeButton.hidden=!panel.hidden||s?.mode!=='paused';
  resumeButton.title=siteActive()?'回到网站创作':styleActive()?'回到网站样式':'回到版式规划';
  instruction.textContent='';
  showStyleAppearanceAction(false);styleLayoutAction.hidden=true;
  phonePreview.hidden=true;deviceChecks.hidden=testPreview.hidden=deliveryStatus.hidden=true;
  panel.setAttribute('aria-label',standalone?'版式规划':'引导创作');
  $('[data-creation-nested]').hidden=!standalone;
  $('[data-creation-site-action=layout]').hidden=true;$('.creation-delivery-actions').hidden=true;
  for(const name of ['back','next','skip','pause'])$('[data-creation-'+name+']').hidden=standalone;
  if(standalone){
   showStep('planning');showIntent('planning');
   $('[data-creation-progress]').textContent='';
   $('[data-creation-title]').textContent='版式规划';
   $('[data-creation-description]').textContent='在画布上画出页头、导航、内容区或页脚。区域进入网页的正常排列，宽度随屏幕收缩。';
   $('[data-creation-content]').hidden=true;
   const action=$('[data-creation-action]');action.hidden=false;action.textContent='绘制页面区域';
   return;
  }
  if(!active){stopDemo();lastStep=null;return;}
  if(styleActive()){renderStyleIntro();return;}
  if(siteActive()){renderSite();return;}
  const facts=factsFor(s),template=guidedTemplates[s.template];
  const data=step==='region'&&template?['建立'+template.name+'的首页',template.sections.join('、')+'会写入网页，在图层和画布上均可编辑。','应用模板并创建首页']:instructions[step];
  if(!facts[3])measureGap(s);
  showStep(step||'complete');showIntent(step);
  $('[data-creation-progress]').textContent=progressLabel(s.index,creationSteps.length,facts,s.skipped);
  $('[data-creation-title]').textContent=data?.[0]||(facts.every(Boolean)?'版式规划已完成':'已到达引导末尾');
  $('[data-creation-description]').textContent=data?.[1]||(facts.every(Boolean)?'页面区域、文字、栏宽和间距已经写入当前项目。接下来可以建立网站主题。':'可以回到之前的步骤继续练习，或在自由编辑中接着设计。');
  phonePreview.hidden=!!step||!facts[0];
  $('[data-creation-action]').textContent=step==='split'?'定位分栏':data?.[2]||'继续网站创作';$('[data-creation-action]').hidden=false;
  instruction.textContent=({region:'在画布上拖出区域，松开后确认。',split:'点击画布上的「左右分栏」。',proportion:root.clientWidth<=650?'拖动上下区域之间的纵向分隔手柄。':'拖动两栏之间的分隔线。',gap:'拖动带数值的间距手柄。'})[step]||'';
  if(step==='proportion'&&root.clientWidth<=650){
   $('[data-creation-title]').textContent='调整上下区域的比例';
   $('[data-creation-description]').textContent='手机宽度下两栏会自动上下堆叠。拖动可见的纵向分隔线调整两块内容的高度。';
  }
  if(template&&step==='region')instruction.textContent='';
  $('[data-creation-content]').hidden=step!=='content';
  $('[data-creation-intro]').hidden=!template;
  if(step==='region'&&template){$('[data-coach-regions]').hidden=true;$('[data-creation-purpose]').textContent=template.description;$('[data-creation-result]').textContent='建好结构后，你可以直接拖动分割线，并换成自己的标题和介绍。';}
  $('[data-creation-back]').disabled=s.index===0;
  $('[data-creation-next]').hidden=!step;$('[data-creation-next]').disabled=!facts[s.index]&&!s.skipped.includes(step);
  $('[data-creation-skip]').hidden=!step||!!template;
  $('[data-creation-skip]').textContent='跳过';
  if(activate||lastStep!==step){feedback('');lastStep=step;enter(step);}
 }
 function setMode(mode){
  const s=state();if(!s)return;
  if(review.open)review.close();draft=null;
  if(mode!=='active')stopDemo();
  write({...s,mode});setWorkspace(mode==='active'&&!siteActive()&&!styleActive());render({activate:mode==='active'});
 }
 function start(template,palette,styles=false,v10=false){
  const p=project();if(!p)return;
  reviewing=false;planningPage=null;drawInside=false;roleSelect.value='section';
  returnFocus=document.activeElement;
  if(!state()||state().page!==p.entry&&!siteActive()&&!styleActive())write({...createGuideProgress(p.entry),...(styles&&!template?{phase:'styles',...(v10?{styleTrail:[]}:{})}:{}),...(template&&template!=='blank'&&Object.hasOwn(guidedTemplates,template)?{template,...(palette&&Object.hasOwn(guidedPalettes,palette)?{palette}:{})}:{})});
  setMode('active');$('[data-creation-title]').focus({preventScroll:true});
 }
 function startSiteFromLayout(diy={}, {direct=false}={}){
  const p=project();if(!p)return;
  const entries=Object.entries(p.patches?.[p.entry]||{});
  const region=entries.find(([,patch])=>patch.element?.snapshot?.tag==='main')?.[0]||entries.find(([,patch])=>['section','article'].includes(patch.element?.snapshot?.tag))?.[0];
  const site=createSiteGuide();
  if(direct){site.index=1;site.skipped=['theme'];}
  write({...createGuideProgress(p.entry),region,phase:'site',site,diy});
  start();
 }
 function exitPlanning(){
  planningPage=null;drawInside=false;draft=null;
  if(review.open)review.close();
  setWorkspace(false);render();
 }
 function openPlanning(options={}){
  if(state()?.mode==='active')setMode('paused');
  planningPage=project().entry;drawInside=!!options.inside;
  setWorkspace(true);render();feedback('');if(options.arm)arm();
  $('[data-creation-title]').focus({preventScroll:true});
 }
 function resume(){
  if(planningPage&&!planning())planningPage=null;
  const s=state(),active=s?.mode==='active'&&(s.page===project().entry||siteActive()||styleActive());
  setWorkspace(!!active&&!siteActive()&&!styleActive()||planning());render({activate:!!active});
 }
 function updateSite(patch={},advance=true){
  const s=state();if(!s?.site)return;
  const next={...s,site:{...s.site,...patch}};
  if(advance&&siteActive())next.site=reconcileSiteGuide(next,project());
  write(next);render();
 }
 function note(item,data){
  const s=state();if(!siteActive()||s.mode!=='active')return;
  if(item==='viewport'&&siteGuideStepsFor(s)[s.site.index]==='responsive'){
   const device=breakpointFor(data.width),label=checkDevices[device]?.[0]||'当前宽度';
   if(data.overflow>1){
    if(s.site.devices.includes(device))updateSite({devices:s.site.devices.filter(item=>item!==device)});
    feedback(label+'有 '+Math.ceil(data.overflow)+' px 横向溢出。可在检查面板定位，修改后再试。');return;
   }
   if(!s.site.devices.includes(device))updateSite({devices:[...s.site.devices,device]});
   feedback(label+' '+data.width+' px 检查完成，没有横向溢出。');
  }else if(item==='interaction'&&siteGuideStepsFor(s)[s.site.index]==='interaction'){
   const patches=project().patches?.[project().entry];
   if(!patches?.[data])return;
   const preview=interactionStamp(patches);
   if(preview){updateSite({preview});feedback('已在网页中触发交互。');}
   else feedback('当前页面还没有可测试的状态或点击行为。');
  }else if(['inspection','backup','export'].includes(item)){
   updateSite({delivery:{...s.site.delivery,[item]:true}});
  }
 }
 function observe(page,meta){
  const s=state();if(!s)return;
  if(styleActive()){
   if(Array.isArray(s.styleTrail)){
    const p=project(),patches=p.patches?.[page]||{},items=Object.values(patches);
    if(root.dataset.masterDocument==='true'&&items.filter(item=>item.element&&!item.design?.deleted).length>1)noteStyle('layers',{renderNow:false});
    else if(page===p.editorStylePage){
     if(items.some(item=>item.element&&!item.design?.deleted))noteStyle('draw',{renderNow:false});
     if(items.some(item=>item.design?.gradient||item.element?.shape?.radii?.some(radius=>radius>0)||Object.keys(item.css||{}).some(key=>/^(?:background|border-|box-shadow|color)/.test(key))))noteStyle('paint',{renderNow:false});
    }else if(items.some(item=>p.components?.some(c=>c.lookClass&&c.id===item.componentRef?.masterId)))noteStyle('drop',{renderNow:false});
   }
   render();return;
  }
  if(siteActive()&&s.template&&s.page===page&&factsFor(s).some(done=>!done)){
   const layout={...s,site:{...s.site,delivery:{}}};delete layout.phase;
   write(reconcileGuide(layout,patches()));setWorkspace(s.mode==='active');render();return;
  }
  if(s.site&&page)updateSite({delivery:{}},s.mode==='active');
  if(siteActive()||s.page!==page)return;
  let next=s;
  if(s.mode==='active'&&meta?.action==='template'&&s.index===0&&s.template&&patches()[meta.key]?.element?.kind==='snapshot')next={...s,region:meta.key,left:meta.left,right:meta.right,content:undefined};
  else if(s.mode==='active'&&meta?.action==='region'&&s.index===0&&patches()[meta.key]?.element?.kind==='snapshot')next={...s,region:meta.key,left:undefined,right:undefined,content:undefined};
  else if(s.mode==='active'&&meta?.action==='split'&&s.index===1&&meta.key===s.region)next={...s,left:meta.left,right:meta.right};
  else if(s.mode==='active'&&meta?.action==='content'&&s.index===4&&meta.parent===s.left)next={...s,content:meta.key};
  const complete=factsFor(next);
  const measured=gapEvidence&&gapEvidence.key===next.region&&gapEvidence.signature===gapSignature(next.region)?gapEvidence:null;
  if(next!==s||!reviewing||complete[next.index])next=reconcileGuide(next,patches(),measured);
  if(next.index>s.index)reviewing=false;
  write(next);render();
  if(s.mode==='active'&&next.index>s.index&&complete[s.index])feedback(confirmedActions[creationSteps[s.index]]);
 }
 function showDraft(data){
  if(panel.hidden||data.page!==project().entry||!planning()&&state()?.index!==0)return;
  if(!Number.isFinite(data.width)||!Number.isFinite(data.height))return;
  // Direct guided drawing creates one undoable region. Explicit planning retains detailed dialog.
  if(!planning()){
   dispatch('guided-create-region',{width:data.width,height:data.height,token:data.token,
    tag:roleSelect.value||'section',layout:'flow',widthMode:'max'});
   return;
  }
  draft={width:data.width,height:data.height,token:data.token};
  const tag=review.querySelector('[data-region-tag]');tag.value=roleSelect.value;tag.disabled=!planning();
  review.querySelector('[data-region-options]').hidden=!planning();
  review.querySelector('[data-region-width]').value='max';review.querySelector('[data-region-layout]').value='flow';
  review.querySelector('[data-region-layout] option[value=free]').disabled=!data.freeAvailable;
  const widths=review.querySelector('[data-region-width]');widths.disabled=false;
  review.querySelector('[data-region-layout]').onchange=event=>{widths.disabled=event.target.value==='free';updateDraftPurpose();};
  updateDraftPurpose();
  review.querySelector('[data-region-size]').textContent='绘制宽度 '+Math.round(data.width)+' px · 最小高度 '+Math.round(data.height)+' px · '+data.location;
  if(!review.open)review.showModal();
 }
 function updateDraftPurpose(){
  const role=regionRoles[review.querySelector('[data-region-tag]').value];
  const free=review.querySelector('[data-region-layout]').value==='free';
  review.querySelector('[data-region-purpose]').textContent='将创建「'+role[0]+'」。'+role[1];
  review.querySelector('[data-region-flow]').textContent=free?'保留你画出的摆放位置与宽度。':'按画布上的插入线放入网页，跟随整张网页滚动。';
 }
 review.querySelector('[data-region-tag]').onchange=event=>{roleSelect.value=event.target.value;showIntent(panel.dataset.creationStep);updateDraftPurpose();};
 review.querySelector('[data-region-cancel]').onclick=()=>review.close();
 review.addEventListener('close',()=>{const canceled=!!draft;draft=null;if(canceled&&!panel.hidden&&(planning()||state()?.index===0))arm();});
 review.querySelector('[data-region-apply]').onclick=()=>{
  if(!draft||!planning()&&state()?.index!==0)return;
  const value={...draft,tag:review.querySelector('[data-region-tag]').value,
   layout:review.querySelector('[data-region-layout]').value,widthMode:review.querySelector('[data-region-width]').value};draft=null;
  review.close();dispatch('guided-create-region',value);
 };
 phonePreview.onclick=()=>{
  openSiteAction?.('mobile-preview',state());
  feedback(factsFor(state())[1]?'已切到手机宽度。两栏会改为上下排列。':'已切到手机宽度。可以在底栏切回桌面。');
 };
 $('[data-creation-action]').onclick=()=>{
  if(planning()){drawInside=false;feedback('');arm();return;}
  if(styleActive()){
   const lesson=panel.dataset.styleLesson;
   if(lesson){
    if(lesson==='complete')finishStyleIntro();
    else if(lesson==='draw'&&!root.querySelector('#source-style-example:not([hidden])'))root.querySelector('#dom-frame-tool')?.click();
    else if(lesson==='paint'){if(!openSiteAction?.('style-edit',state()))feedback('先选中一个对象，再打开外观。');}
    else openSiteAction?.(({draw:'style-example',save:'style-library',original:'style-resources',layers:'style-layers',sync:'style-sync-focus',drop:'style-return-web',live:'style-live'})[lesson],state());
    return;
   }
   const step=panel.dataset.creationStep;
   if(step==='style-use')finishStyleIntro();
   else if(step==='style-start')openSiteAction?.('theme',state());
   else openSiteAction?.(root.querySelector('#source-style-example:not([hidden])')?'style-example':'style-library',state());
   return;
  }
  if(siteActive()){const step=siteGuideStepsFor(state())[state().site.index];if(step)openSiteAction?.(step,state());return;}
  if(state().index===creationSteps.length){
   const next={...state(),phase:'site',site:state().site||createSiteGuide()};
   next.site=reconcileSiteGuide(next,project());write(next);setWorkspace(false);render();
   $('[data-creation-title]').focus({preventScroll:true});return;
  }
  const s=state(),step=creationSteps[s.index],facts=guideFacts(s,patches());
  if(step==='region'){if(s.template&&!facts[0])dispatch('guided-template',{template:s.template,palette:s.palette});else enter(step);return;}
  if(!facts[0]){feedback('请先返回绘制页面区域，或者跳过当前任务。');return;}
  if(step==='split'){enter(step);return;}
  if(!facts[1]){feedback('此任务需要两栏。请先返回创建两栏。');return;}
  if(step==='content'){
   const title=$('[data-creation-heading]').value.trim();
   if(!title){feedback('请先填写标题。');return;}
   const description=$('[data-creation-body]').value.trim();
   if(s.template&&!description){feedback('请填写一句介绍，访客会在标题下方看到它。');return;}
   if(!facts[4])dispatch('guided-content',{parent:s.left,title,description,template:s.template});
  }else enter(step);
 };
 $('[data-creation-back]').onclick=()=>{if(siteActive()){updateSite({index:Math.max(0,state().site.index-1)},false);return;}reviewing=true;write({...state(),index:Math.max(0,state().index-1)});render();};
 $('[data-creation-next]').onclick=()=>{if(siteActive()){updateSite({index:Math.min(siteGuideStepsFor(state()).length,state().site.index+1)},false);return;}reviewing=true;write({...state(),index:Math.min(creationSteps.length,state().index+1)});render();};
 $('[data-creation-skip]').onclick=()=>{const s=state();if(styleActive()){finishStyleIntro();return;}if(siteActive()){const step=siteGuideStepsFor(s)[s.site.index];if(step)updateSite({skipped:[...new Set([...s.site.skipped,step])]});return;}const step=creationSteps[s.index];if(!step)return;reviewing=false;write(reconcileGuide({...s,skipped:[...new Set([...s.skipped,step])]},patches()));render();};
 for(const action of panel.querySelectorAll('[data-creation-site-action]'))action.onclick=()=>{
  const step=action.dataset.creationSiteAction;
  if(step==='layout'){
   const progress={...state()};delete progress.phase;write(progress);openSiteAction?.('layout',progress);return;
  }
  openSiteAction?.(step,state());
 };
 $('[data-creation-nested]').onclick=()=>{drawInside=true;feedback('');arm();};
 function closeCoach(){
  if(planning())exitPlanning();else setMode('paused');
  // Compact menus close after launching the guide; return focus to visible Menu.
  const compactLauncher=root.querySelector('.workspace-menu[data-compact="true"]>summary');
  const anchor=compactLauncher||returnFocus?.closest('details.ws-window-menu')?.querySelector(':scope>summary')||
   (!resumeButton.hidden?resumeButton:returnFocus?.isConnected&&returnFocus.getClientRects().length?returnFocus:root.querySelector('[data-guide-menu]'));
  anchor?.focus({preventScroll:true});
 }
 resumeButton.onclick=()=>{
  const s=state();if(s?.mode!=='paused')return;
  returnFocus=resumeButton;setMode('active');
  if($('[data-coach-content]').hidden)$('[data-coach-fold]').click();
  if(panel.hidden&&!siteActive()&&!styleActive())openSiteAction?.('layout',s);
  else $('[data-creation-title]').focus({preventScroll:true});
 };
 $('[data-coach-close]').onclick=closeCoach;
 $('[data-creation-pause]').onclick=closeCoach;$('[data-creation-free]').onclick=()=>planning()?exitPlanning():setMode('free');
 panel.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeCoach();}});
 return {start,startSiteFromLayout,openPlanning,resume,observe,note,noteStyle,receiveGap,receiveDemo,coachSelection,coachViewport,stopDemo,needsViewportCheck:()=>siteActive()&&state().mode==='active'&&siteGuideStepsFor(state())[state().site.index]==='responsive',showDraft,feedback,destroy(){stopDemo();modeWatch.disconnect();resize.disconnect();cancelAnimationFrame(pendingFrame);panel.remove();resumeButton.remove();demo.remove();highlight.remove();root.removeEventListener('scroll',moveCoach,true);root.removeEventListener('transitionend',schedulePlace);root.removeEventListener('pointermove',followDock,true);geometryObserver.disconnect();cancelAnimationFrame(handleFrame);review.remove();delete root.dataset.creationWorkspace;}};
}
