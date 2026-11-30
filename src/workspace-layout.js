import {icon} from './icons.js';
const clamp=(v,a,b,f)=>Number.isFinite(Number(v))?Math.max(a,Math.min(b,Number(v))):f;
export function normalizeWorkspace(value={}){
 const panels={};for(const [id,p]of Object.entries(value.panels||{}))panels[id]={side:['left','right','bottom','float'].includes(p.side)?p.side:'left',hidden:!!p.hidden,collapsed:!!p.collapsed,weight:clamp(p.weight,.1,20,1),x:clamp(p.x,0,4000,80),y:clamp(p.y,0,3000,60),w:clamp(p.w,200,1000,320),h:clamp(p.h,120,1200,360)};
 const modes={},active={};for(const side of ['left','right','bottom']){modes[side]=['tabs','stack','icons'].includes(value.modes?.[side])?value.modes[side]:'tabs';if(typeof value.active?.[side]==='string')active[side]=value.active[side];}
 return {iconOpen:{},density:value.density==='comfortable'?'comfortable':'compact',modes,active,left:clamp(value.left,180,600,240),right:clamp(value.right,180,600,310),bottom:clamp(value.bottom,140,600,240),panels};
}
/** Panel elements retain their event handlers while moving between docks. */
export function createWorkspace({root,center,tools,panels,menuHost,compactOptionsHost,key='designer',onLayout=()=>{}}){
 const storageKey='homepage-workspace:'+key,defaults=Object.fromEntries(panels.map(p=>[p.id,{side:p.side||'right',hidden:!!p.hidden,collapsed:false,x:p.x??80,y:p.y??60,w:p.w??320,h:p.h??360,weight:1}]));let state;
 try{state=normalizeWorkspace(JSON.parse(localStorage.getItem(storageKey)||'{}'));}catch{state=normalizeWorkspace();}
 // Migrate only the previous untouched default dock sizes. Preserve all custom panel placements,
 // user-defined widths and presets; perform this once per workspace.
 try{
  const migrationKey=storageKey+':canvas-first-v1';
  if(!localStorage.getItem(migrationKey)){
   const previous=JSON.parse(localStorage.getItem(storageKey)||'{}');
   if(previous?.left===254&&previous?.right===338){
    state.left=205;state.right=265;
    localStorage.setItem(storageKey,JSON.stringify({...previous,left:205,right:265}));
   }
   localStorage.setItem(migrationKey,'1');
  }
 }catch{}
 state.panels={...structuredClone(defaults),...state.panels};let temporary=null,drag=null;
 root.classList.add('workspace-layout');const docks={};
 for(const side of ['left','right','bottom','float']){const d=document.createElement('div');d.className='ws-dock ws-'+side;d.dataset.dock=side;d.id='workspace-'+key+'-dock-'+side;root.append(d);docks[side]=d;}
 const main=document.createElement('div');main.className='ws-main';root.append(main);main.append(center);if(tools){tools.classList.add('ws-tools');root.append(tools);}
 // M7: Below 650px the canvas remains usable and existing docks become
 // transient drawers. This never changes the user's persisted desktop layout.
 const compactSwitcher=document.createElement('nav');compactSwitcher.className='ws-compact-switcher';compactSwitcher.setAttribute('aria-label','窄屏工作区面板');
 const compactButtons={};let compactDock='';
 for(const [side,label]of [['left','图层'],['right','属性']]){
  const button=document.createElement('button');button.type='button';button.textContent=label;button.dataset.compactDockToggle=side;
  button.setAttribute('aria-controls',docks[side].id);button.setAttribute('aria-expanded','false');compactSwitcher.append(button);compactButtons[side]=button;
 }
 (compactOptionsHost||root).append(compactSwitcher);
 const compactViewport=()=>matchMedia('(max-width:650px)').matches;
 function syncCompact(){
  if(!compactViewport()||compactDock&&docks[compactDock].classList.contains('is-empty'))compactDock='';
  root.dataset.compactDock=compactDock;
  for(const side of ['left','right']){
   compactButtons[side].disabled=docks[side].classList.contains('is-empty');
   compactButtons[side].setAttribute('aria-expanded',String(compactDock===side));
  }
 }
 for(const side of ['left','right'])compactButtons[side].onclick=()=>{
  compactDock=compactDock===side?'':side;syncCompact();
  if(compactDock){const tab=docks[side].querySelector('.dock-tabs [aria-selected="true"]');(tab||docks[side].querySelector('button'))?.focus({preventScroll:true});}
 };
 const compactHost=root.closest('dialog')||root;
 const closeCompactOutside=event=>{
  // Outside the workspace grid is not necessarily outside the editor. Only
  // dismiss for clicks in this editor shell; a body-mounted color picker or
  // another native modal must not silently hide the inspector behind it.
  if(!compactDock||!compactViewport()||!compactHost.contains(event.target)||
     event.target?.closest?.('.ws-compact-switcher,.ws-'+compactDock))return;
  compactDock='';syncCompact();
 };
 const closeCompactOnEscape=event=>{
  if(event.key!=='Escape'||!compactDock||!compactViewport()||!root.contains(event.target)||event.target.closest?.('.dock-chooser,input,textarea,select,[contenteditable=true]'))return;
  const side=compactDock;compactDock='';syncCompact();compactButtons[side].focus({preventScroll:true});event.preventDefault();event.stopPropagation();
 };
 document.addEventListener('pointerdown',closeCompactOutside,true);
 window.addEventListener('keydown',closeCompactOnEscape,true);
 const elements=new Map(),observers=[],bars={};let layoutFrame;for(const side of ['left','right','bottom']){const bar=document.createElement('div');bar.className='dock-tabs-bar';const tabs=document.createElement('div');tabs.className='dock-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label',({left:'左侧',right:'右侧',bottom:'底部'})[side]+'面板');bar.append(tabs);docks[side].append(bar);bars[side]=bar;}const notifyLayout=()=>{cancelAnimationFrame(layoutFrame);layoutFrame=requestAnimationFrame(onLayout);};
 if(compactOptionsHost){
  const measureFooter=()=>root.style.setProperty('--compact-footer-height',compactOptionsHost.offsetHeight+'px');
  const observer=new ResizeObserver(measureFooter);observer.observe(compactOptionsHost);observers.push(observer);
 }
 const persist=()=>{try{localStorage.setItem(storageKey,JSON.stringify(state));}catch{}notifyLayout();};
 const menu=document.createElement('details');menu.className='ws-window-menu';menu.innerHTML='<summary>窗口</summary><div class="ws-window-list"></div>';menuHost.append(menu);
 const list=menu.querySelector('div');
 function renderMenu(){list.replaceChildren();const density=document.createElement('div');density.className='workspace-density';density.setAttribute('role','group');density.setAttribute('aria-label','界面密度');for(const [value,name]of [['compact','紧凑'],['comfortable','舒适']]){const b=document.createElement('button');b.textContent=name;b.dataset.uiDensity=value;b.setAttribute('aria-pressed',String(state.density===value));b.onclick=()=>{state.density=value;apply();persist();};density.append(b);}list.append(density);for(const p of panels){const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=!state.panels[p.id].hidden;input.dataset.panelToggle=p.id;input.onchange=()=>{state.panels[p.id].hidden=!input.checked;apply();persist();};label.append(input,document.createTextNode(p.title));list.append(label);}
  const select=document.createElement('select');select.setAttribute('aria-label','工作区预设');select.innerHTML='<option value="">工作区预设…</option><option value="design">设计</option><option value="animation">动画</option><option value="compact">专注画布</option>';select.onchange=()=>{const preset=select.value;if(!preset)return;for(const p of panels){const s=state.panels[p.id];s.hidden=preset==='compact'||(p.hidden&&!(preset==='animation'&&p.id==='animation'));s.collapsed=false;s.side=defaults[p.id].side;}if(preset==='animation'&&state.panels.animation){state.panels.animation.hidden=false;state.panels.animation.side='bottom';}apply();persist();};list.append(select);
  const save=document.createElement('button');save.textContent='保存当前工作区';save.onclick=()=>{const name=prompt('工作区名称','我的工作区');if(!name)return;try{const saved=JSON.parse(localStorage.getItem(storageKey+':presets')||'{}');saved[name.slice(0,60)]=structuredClone(state);localStorage.setItem(storageKey+':presets',JSON.stringify(saved));renderMenu();}catch{}};list.append(save);
  try{const saved=JSON.parse(localStorage.getItem(storageKey+':presets')||'{}');for(const [name,value]of Object.entries(saved)){const b=document.createElement('button');b.textContent='载入：'+name;b.onclick=()=>{state=normalizeWorkspace(value);state.panels={...structuredClone(defaults),...state.panels};apply();persist();};list.append(b);}}catch{}
  const reset=document.createElement('button');reset.textContent='恢复默认布局';reset.dataset.workspaceReset='true';reset.onclick=()=>{if(temporary){if(tools)tools.hidden=temporary.toolsHidden;temporary=null;root.dispatchEvent(new CustomEvent('studio:focus-change',{bubbles:true,detail:{active:false}}));}state=normalizeWorkspace();state.panels=structuredClone(defaults);apply();persist();};list.append(reset);
 }
 function renderTabs(){
  for(const side of ['left','right','bottom']){
   const bar=bars[side],visible=panels.filter(p=>state.panels[p.id].side===side&&!state.panels[p.id].hidden),mode=state.modes[side],ids=visible.map(p=>p.id);
   if(!ids.includes(state.active[side]))state.active[side]=ids[0];
   bar.hidden=mode==='stack'||!visible.length;docks[side].dataset.mode=mode;
   const tabs=bar.querySelector('.dock-tabs');
   if([...tabs.children].map(b=>b.dataset.panelTab).join('|')!==ids.join('|')){
    tabs.replaceChildren();for(const p of visible){
     const tab=document.createElement('button');tab.type='button';tab.dataset.panelTab=p.id;tab.setAttribute('role','tab');tab.id='workspace-'+key+'-tab-'+p.id;tab.setAttribute('aria-controls','workspace-'+key+'-panel-'+p.id);tab.title=p.title+' · 拖出浮动，拖到边缘停靠';tab.innerHTML=icon(({layers:'layers',properties:'settings',gradient:'image',source:'edit',animation:'play'})[p.id]||'box',14);const label=document.createElement('span');label.textContent=p.title;tab.append(label);
     tab.onclick=()=>{if(drag?.moved)return;state.iconOpen[side]=mode==='icons'?(state.active[side]!==p.id||!state.iconOpen[side]):false;state.active[side]=p.id;state.panels[p.id].collapsed=false;apply();persist();};tab.onpointerdown=e=>beginDrag(e,p.id,tab);
     tab.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const index=ids.indexOf(p.id),next=e.key==='Home'?0:e.key==='End'?ids.length-1:(index+(e.key==='ArrowLeft'?-1:1)+ids.length)%ids.length;state.iconOpen[side]=true;state.active[side]=ids[next];apply();persist();tabs.children[next]?.focus({preventScroll:true});};tabs.append(tab);
    }
   }
   for(const tab of tabs.children){const active=tab.dataset.panelTab===state.active[side];tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;}
   let actions=bar.querySelector('.dock-tab-actions');
   if(!actions){actions=document.createElement('div');actions.className='dock-tab-actions';for(const [cls,title,svg]of [['dock-mode','切换标签 / 图标 / 堆叠','layers'],['dock-group-position','停靠位置','more'],['dock-group-hide','隐藏当前面板','close']]){const b=document.createElement('button');b.className=cls;b.title=title;b.setAttribute('aria-label',title);b.innerHTML=icon(svg,14);b.onclick=()=>{if(cls==='dock-mode'){state.modes[side]=state.modes[side]==='tabs'?'icons':state.modes[side]==='icons'?'stack':'tabs';apply();persist();}else{if(state.modes[side]==='icons'){state.iconOpen[side]=true;apply();}elements.get(state.active[side])?.querySelector(cls==='dock-group-position'?'.dock-position':'.dock-hide').click();}};actions.append(b);}bar.append(actions);}
   for(const p of visible){const panel=elements.get(p.id),active=p.id===state.active[side];panel.classList.toggle('is-tab-inactive',mode!=='stack'&&(!active||mode==='icons'&&!state.iconOpen[side]));panel.classList.toggle('is-tabbed',mode!=='stack');if(mode!=='stack')panel.setAttribute('aria-labelledby','workspace-'+key+'-tab-'+p.id);else panel.removeAttribute('aria-labelledby');}
  }
 }
 function apply(){root.dataset.uiDensity=state.density;
  for(const p of panels){const s=state.panels[p.id],el=elements.get(p.id);if(!el)continue;el.hidden=s.hidden;el.classList.remove('is-tab-inactive','is-tabbed');el.classList.toggle('is-collapsed',s.collapsed);el.classList.toggle('is-floating',s.side==='float');if(el.parentElement!==docks[s.side])docks[s.side].append(el);el.style.cssText=s.side==='float'?`left:${Math.max(0,Math.min(s.x,root.clientWidth-Math.min(s.w,root.clientWidth-12)))}px;top:${Math.max(0,Math.min(s.y,root.clientHeight-32))}px;width:${Math.min(s.w,root.clientWidth-12)}px;height:${s.collapsed?28:Math.min(s.h,root.clientHeight-Math.max(0,Math.min(s.y,root.clientHeight-32))-8)}px`:(s.collapsed?'':`flex:${s.weight||1} 1 0%`);}
  const visible=side=>panels.some(p=>state.panels[p.id].side===side&&!state.panels[p.id].hidden);
  root.style.setProperty('--dock-left',visible('left')?(state.modes.left==='icons'?40:Math.min(state.left,root.clientWidth<1000?190:600))+'px':'0px');root.style.setProperty('--dock-right',visible('right')?(state.modes.right==='icons'?40:Math.min(state.right,root.clientWidth<1000?260:600))+'px':'0px');root.style.setProperty('--dock-bottom',visible('bottom')?state.bottom+'px':'0px');root.style.setProperty('--dock-tools',tools&&!tools.hidden?'44px':'0px');
  for(const side of ['left','right','bottom'])docks[side].classList.toggle('is-empty',!visible(side));root.style.setProperty('--flyout-left',state.left+'px');root.style.setProperty('--flyout-right',state.right+'px');renderTabs();syncCompact();renderMenu();notifyLayout();
 }
 function closeChoosers(restoreFocus=false){
  for(const chooser of root.querySelectorAll('.dock-chooser')){
   const anchor=chooser._studioAnchor;
   const positionButton=chooser.closest('.dock-panel')?.querySelector('.dock-position');
   anchor?.setAttribute('aria-expanded','false');positionButton?.setAttribute('aria-expanded','false');
   chooser.remove();
   if(restoreFocus&&anchor?.isConnected&&anchor.getClientRects().length)anchor.focus({preventScroll:true});
  }
 }
 const dismissChooserOutside=e=>{
  if(!root.querySelector('.dock-chooser')||e.target.closest?.('.dock-chooser,.dock-position,.dock-group-position'))return;
  closeChoosers();
 };
 const dismissChooserOnEscape=e=>{
  if(e.key!=='Escape'||!root.querySelector('.dock-chooser'))return;
  e.preventDefault();e.stopImmediatePropagation();closeChoosers(true);
 };
 document.addEventListener('pointerdown',dismissChooserOutside,true);
 window.addEventListener('keydown',dismissChooserOnEscape,true);
 for(const p of panels){
  const panel=document.createElement('section');panel.className='dock-panel';panel.dataset.panel=p.id;panel.id='workspace-'+key+'-panel-'+p.id;panel.setAttribute('role','tabpanel');const header=document.createElement('header');header.className='dock-header';header.innerHTML=`<button class="dock-collapse" aria-label="折叠面板">⌄</button><span></span><button class="dock-position" aria-label="停靠位置">⋮</button><button class="dock-hide" aria-label="隐藏面板">×</button>`;header.querySelector('.dock-collapse').innerHTML=icon('down',12);header.querySelector('.dock-position').innerHTML=icon('more',14);header.querySelector('.dock-hide').innerHTML=icon('close',12);header.querySelector('span').textContent=p.title;const content=document.createElement('div');content.className='dock-content';content.append(p.element);panel.append(header,content);elements.set(p.id,panel);const stackGrip=document.createElement('div');stackGrip.className='panel-stack-grip';stackGrip.setAttribute('role','separator');stackGrip.setAttribute('aria-label','调整面板高度');panel.append(stackGrip);let stackDrag=null;stackGrip.onpointerdown=e=>{const side=state.panels[p.id].side;if(!['left','right'].includes(side))return;const next=panel.nextElementSibling;if(!next||next.hidden)return;stackDrag={next,id:next.dataset.panel,y:e.clientY,h:panel.offsetHeight,total:panel.offsetHeight+next.offsetHeight,weight:(state.panels[p.id].weight||1)+(state.panels[next.dataset.panel].weight||1)};stackGrip.setPointerCapture(e.pointerId);root.classList.add('ws-dragging');e.preventDefault();e.stopPropagation();};stackGrip.onpointermove=e=>{if(!stackDrag)return;const d=stackDrag,ratio=Math.max(.15,Math.min(.85,(d.h+e.clientY-d.y)/d.total));state.panels[p.id].weight=d.weight*ratio;state.panels[d.id].weight=d.weight*(1-ratio);apply();};stackGrip.onpointerup=()=>{stackDrag=null;root.classList.remove('ws-dragging');persist();};
  header.querySelector('.dock-collapse').onclick=()=>{state.panels[p.id].collapsed=!state.panels[p.id].collapsed;apply();persist();};header.querySelector('.dock-hide').onclick=()=>{state.panels[p.id].hidden=true;apply();persist();};
  const positionButton=header.querySelector('.dock-position');positionButton.setAttribute('aria-haspopup','true');positionButton.setAttribute('aria-expanded','false');positionButton.onclick=e=>{let chooser=panel.querySelector('.dock-chooser');if(chooser){closeChoosers();return;}closeChoosers();chooser=document.createElement('div');chooser.className='dock-chooser';for(const [side,name]of [['left','停靠左侧'],['right','停靠右侧'],['bottom','停靠底部'],['float','浮动窗口']]){const b=document.createElement('button');b.textContent=name;b.onclick=()=>{state.panels[p.id].side=side;if(side!=='float')state.active[side]=p.id;closeChoosers();apply();persist();};chooser.append(b);}for(const [mode,name]of [['tabs','标签组'],['stack','堆叠面板'],['icons','紧凑图标']]){const b=document.createElement('button');b.textContent=name;b.onclick=()=>{let side=state.panels[p.id].side;if(side==='float')side=state.panels[p.id].side='right';state.modes[side]=mode;state.active[side]=p.id;closeChoosers();apply();persist();};chooser.append(b);}chooser._studioAnchor=header.offsetParent?positionButton:bars[state.panels[p.id].side]?.querySelector('.dock-group-position');panel.append(chooser);positionButton.setAttribute('aria-expanded','true');chooser._studioAnchor?.setAttribute('aria-expanded','true');e.stopPropagation();};
  header.onpointerdown=e=>beginDrag(e,p.id,header);
  const observer=new ResizeObserver(()=>{const s=state.panels[p.id];if(s.side==='float'&&!s.hidden&&!s.collapsed&&!drag&&panel.offsetWidth>0&&panel.offsetHeight>0){s.w=clamp(panel.offsetWidth,200,1000,320);s.h=clamp(panel.offsetHeight,120,1200,360);try{localStorage.setItem(storageKey,JSON.stringify(state));}catch{}}});observer.observe(panel);observers.push(observer);
 }
 function beginDrag(e,id,handle){if(e.button!==0||handle.classList.contains('dock-header')&&e.target.closest('button'))return;const panel=elements.get(id),r=panel.getBoundingClientRect(),base=root.getBoundingClientRect();drag={id,handle,pointerId:e.pointerId,original:structuredClone(state.panels[id]),originalActive:{...state.active},originalIconOpen:{...state.iconOpen},startX:e.clientX,startY:e.clientY,x:r.x-base.x,y:r.y-base.y,w:state.panels[id].side==='float'?r.width:state.panels[id].w,h:state.panels[id].side==='float'?r.height:state.panels[id].h,moved:false};handle.setPointerCapture(e.pointerId);if(handle.classList.contains('dock-header'))e.preventDefault();}
 const move=e=>{if(!drag)return;const dx=e.clientX-drag.startX,dy=e.clientY-drag.startY;if(!drag.moved&&Math.hypot(dx,dy)<4)return;drag.moved=true;root.classList.add('ws-dragging');const s=state.panels[drag.id];s.side='float';s.x=Math.max(0,Math.min(root.clientWidth-120,drag.x+dx));s.y=Math.max(0,Math.min(root.clientHeight-30,drag.y+dy));s.w=Math.max(200,drag.w);s.h=Math.max(120,drag.h);apply();if(root.tabIndex<0)root.tabIndex=-1;root.focus({preventScroll:true});const r=root.getBoundingClientRect(),x=e.clientX-r.x,y=e.clientY-r.y;root.dataset.dropSide=x<100?'left':x>r.width-120?'right':y>r.height-100?'bottom':'';};
 const cancelDrag=()=>{if(!drag)return;const old=drag;drag=null;state.panels[old.id]=old.original;state.active=old.originalActive;state.iconOpen=old.originalIconOpen;root.classList.remove('ws-dragging');delete root.dataset.dropSide;apply();if(old.handle.hasPointerCapture?.(old.pointerId))old.handle.releasePointerCapture(old.pointerId);};
 const cancelDragOnEscape=e=>{if(e.key!=='Escape'||!drag)return;e.preventDefault();e.stopImmediatePropagation();cancelDrag();};
 const up=()=>{if(!drag)return;if(drag.moved){const side=root.dataset.dropSide;if(side){state.panels[drag.id].side=side;state.active[side]=drag.id;}apply();persist();}drag=null;root.classList.remove('ws-dragging');delete root.dataset.dropSide;};document.addEventListener('pointermove',move);document.addEventListener('pointerup',up);document.addEventListener('pointercancel',cancelDrag);window.addEventListener('keydown',cancelDragOnEscape,true);const ownerDialog=root.closest('dialog');ownerDialog?.addEventListener('cancel',cancelDrag);
 for(const side of ['left','right','bottom']){const grip=document.createElement('div');grip.className='dock-splitter splitter-'+side;grip.setAttribute('role','separator');grip.tabIndex=0;grip.setAttribute('aria-label','调整'+({left:'左侧',right:'右侧',bottom:'底部'}[side])+'面板尺寸');root.append(grip);let resizing=null;
  grip.onpointerdown=e=>{resizing={x:e.clientX,y:e.clientY,value:state[side]};grip.setPointerCapture(e.pointerId);root.classList.add('ws-dragging');e.preventDefault();};grip.onpointermove=e=>{if(!resizing)return;state[side]=clamp(resizing.value+(side==='left'?e.clientX-resizing.x:side==='right'?resizing.x-e.clientX:resizing.y-e.clientY),side==='bottom'?140:180,600,240);apply();};grip.onpointerup=()=>{resizing=null;root.classList.remove('ws-dragging');persist();};grip.onkeydown=e=>{if(!(side==='bottom'?['ArrowUp','ArrowDown']:['ArrowLeft','ArrowRight']).includes(e.key))return;e.preventDefault();const step=side==='left'?(e.key==='ArrowRight'?10:e.key==='ArrowLeft'?-10:0):side==='right'?(e.key==='ArrowLeft'?10:e.key==='ArrowRight'?-10:0):(e.key==='ArrowUp'?10:e.key==='ArrowDown'?-10:0);if(!step)return;state[side]=clamp(state[side]+step,side==='bottom'?140:180,600,240);apply();persist();};
 }
 const resizeWorkspace=()=>apply();addEventListener('resize',resizeWorkspace);
 function focusCanvas(visible){
  if(visible&&temporary||!visible&&!temporary)return;
  if(!visible){state=temporary.state;if(tools)tools.hidden=temporary.toolsHidden;temporary=null;}
  else{temporary={state:structuredClone(state),toolsHidden:tools?.hidden};for(const p of panels)state.panels[p.id].hidden=true;if(tools)tools.hidden=true;}
  apply();root.dispatchEvent(new CustomEvent('studio:focus-change',{bubbles:true,detail:{active:!!temporary}}));
 }
 const focusShortcut=e=>{
  // Tab must always remain native keyboard focus navigation. Alt+Shift+F is explicit.
  if(!e.altKey||!e.shiftKey||e.key.toLowerCase()!=='f'||!root.isConnected||root.closest('dialog')&&!root.closest('dialog').open)return;
  if(e.target.closest('input,textarea,select,[contenteditable=true]'))return;
  e.preventDefault();e.stopImmediatePropagation();focusCanvas(!temporary);
 };
 document.addEventListener('keydown',focusShortcut,true);
 apply();return {focus:focusCanvas,dismissCompact(side){
  if(compactDock!==side||!compactViewport())return false;
  compactDock='';syncCompact();return true;
 },show(id,visible=true){if(state.panels[id]){const panel=state.panels[id],side=panel.side;
  const opened=!panel.hidden&&!panel.collapsed&&(side==='float'||(state.active[side]===id&&(state.modes[side]!=='icons'||state.iconOpen[side])));
  if(visible&&opened&&(!compactViewport()||!['left','right'].includes(side)||compactDock===side))return;
  if(!visible&&panel.hidden)return;
  panel.hidden=!visible;if(visible&&side!=='float'){state.iconOpen[state.panels[id].side]=true;state.active[state.panels[id].side]=id;state.panels[id].collapsed=false;}apply();
  // A tool command must open the actual inspector/layers drawer on narrow
  // windows, not just select an invisible tab behind the canvas.
  if(visible&&compactViewport()&&['left','right'].includes(state.panels[id].side)){
   compactDock=state.panels[id].side;syncCompact();
  }
  persist();}},state:()=>structuredClone(state),destroy(){removeEventListener('resize',resizeWorkspace);cancelAnimationFrame(layoutFrame);for(const o of observers)o.disconnect();document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',up);document.removeEventListener('pointercancel',cancelDrag);document.removeEventListener('pointerdown',dismissChooserOutside,true);window.removeEventListener('keydown',dismissChooserOnEscape,true);window.removeEventListener('keydown',cancelDragOnEscape,true);ownerDialog?.removeEventListener('cancel',cancelDrag);document.removeEventListener('keydown',focusShortcut,true);document.removeEventListener('pointerdown',closeCompactOutside,true);window.removeEventListener('keydown',closeCompactOnEscape,true);compactSwitcher.remove();menu.remove();}};
}
