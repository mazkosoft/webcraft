import {icon} from './icons.js';
import {floatPlacement} from './float-placement.js';
import {dockSides, normalizeDockGroups, dockGroups, placeDockPanel, placeDockGroup, groupMembers, syncFloatRect} from './dock-group-model.js';
const horizontalDock=side=>side==='top'||side==='bottom';
const clamp=(v,a,b,f)=>Number.isFinite(Number(v))?Math.max(a,Math.min(b,Number(v))):f;
export function normalizeWorkspace(value={}){
 const panels={};for(const [id,p]of Object.entries(value.panels||{}))panels[id]={side:[...dockSides,'float'].includes(p.side)?p.side:'left',hidden:!!p.hidden,collapsed:!!p.collapsed,weight:clamp(p.weight,.1,20,1),tabOrder:clamp(p.tabOrder,0,10000,0),group:typeof p.group==='string'&&/^[\w-]{1,120}$/.test(p.group)&&!['__proto__','constructor','prototype'].includes(p.group)?p.group:null,x:clamp(p.x,0,4000,80),y:clamp(p.y,0,3000,60),w:clamp(p.w,200,1000,320),h:clamp(p.h,120,1200,360)};
 const groupSides=new Map();for(const [id,panel]of Object.entries(panels)){if(!panel.group)continue;if(groupSides.has(panel.group)&&groupSides.get(panel.group)!==panel.side)panel.group=panel.side+'-'+id;groupSides.set(panel.group,panel.side);}
 const modes={},active={};for(const side of dockSides){modes[side]=['tabs','stack','icons'].includes(value.modes?.[side])?value.modes[side]:'tabs';if(typeof value.active?.[side]==='string')active[side]=value.active[side];}
 return {groups:normalizeDockGroups(value.groups),iconOpen:{},density:value.density==='comfortable'?'comfortable':'compact',modes,active,left:clamp(value.left,180,600,240),right:clamp(value.right,180,600,310),top:clamp(value.top,96,600,176),bottom:clamp(value.bottom,140,600,240),panels};
}
/** Panel elements retain their event handlers while moving between docks. */
export function createWorkspace({root,center,tools,panels,menuHost,compactOptionsHost,key='designer',onLayout=()=>{}}){
 const storageKey='homepage-workspace:'+key,defaults=Object.fromEntries(panels.map(p=>[p.id,{side:p.side||'right',hidden:!!p.hidden,collapsed:false,x:p.x??80,y:p.y??60,w:p.w??320,h:p.h??360,weight:1,group:p.group||p.side||'right'}]));let state;const transientFloats=new Map();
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
 if(key==='imported-036'){
  // New defaults only. Explicitly saved dock widths and presets remain intact.
  try{const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');if(!Number.isFinite(saved.left))state.left=260;if(!Number.isFinite(saved.right))state.right=336;}catch{}
 }
 state.panels={...structuredClone(defaults),...state.panels};for(const p of panels)state.panels[p.id].group??=(state.panels[p.id].side===p.side?p.group:null)|| (state.panels[p.id].side==='float'?'float-'+p.id:state.panels[p.id].side);let temporary=null,drag=null;const dockHandles=new Map();
 root.classList.add('workspace-layout');const docks={};
 for(const side of [...dockSides,'float']){const d=document.createElement('div');d.className='ws-dock ws-'+side;d.dataset.dock=side;d.id='workspace-'+key+'-dock-'+side;root.append(d);docks[side]=d;}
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
  if(typeof notifyVisibility==='function')notifyVisibility();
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
     event.target?.closest?.('.property-style-popover:popover-open,.ws-compact-switcher,.ws-'+compactDock))return;
  compactDock='';syncCompact();
 };
 const closeCompactOnEscape=event=>{
  if(event.key!=='Escape'||!compactDock||!compactViewport()||compactHost.querySelector('.property-style-popover:popover-open')||!root.contains(event.target)||event.target.closest?.('.ws-float,.dock-chooser,input,textarea,select,[contenteditable=true]'))return;
  const side=compactDock;compactDock='';syncCompact();compactButtons[side].focus({preventScroll:true});event.preventDefault();event.stopPropagation();
 };
 document.addEventListener('pointerdown',closeCompactOutside,true);
 window.addEventListener('keydown',closeCompactOnEscape,true);
 const elements=new Map(),observers=[],groupElements=new Map(),visibleStates=new Map();let layoutFrame,visibilityFrame;
 let lastCanvasSize='';const notifyLayout=()=>{cancelAnimationFrame(layoutFrame);layoutFrame=requestAnimationFrame(()=>{const size=center.clientWidth+'x'+center.clientHeight;if(size===lastCanvasSize)return;lastCanvasSize=size;onLayout();});};
 function notifyVisibility(){cancelAnimationFrame(visibilityFrame);visibilityFrame=requestAnimationFrame(()=>{for(const p of panels){const el=elements.get(p.id),visible=!!el&&!el.hidden&&!el.classList.contains('is-tab-inactive')&&!el.classList.contains('is-collapsed')&&(!compactViewport()||!['left','right'].includes(state.panels[p.id].side)||compactDock===state.panels[p.id].side);if(visibleStates.get(p.id)!==visible){visibleStates.set(p.id,visible);p.onVisibility?.(visible);}}const button=root.closest('#source-workbench')?.querySelector('.canvas-resource-browser');if(button)button.setAttribute('aria-expanded',String(isOpen('resources')));});}
 function isOpen(id){const el=elements.get(id),p=state.panels[id];return !!el&&!!p&&!p.hidden&&!p.collapsed&&!el.classList.contains('is-tab-inactive')&&(!compactViewport()||!['left','right'].includes(p.side)||compactDock===p.side);}
 function groupState(id){return state.groups[id]??=( {active:null,mode:null,weight:1,order:0,collapsed:false} );}
 function activate(id,explicit=false){const p=state.panels[id];if(!p)return;state.active[p.side]=id;state.iconOpen[p.side]=true;const g=groupState(p.group||p.side),previous=g.active;g.active=id;g.collapsed=false;p.collapsed=false;if(explicit&&previous!==id)panels.find(p=>p.id===previous)?.onDeactivate?.();}
 function movePanel(id,side,group=null,position='tab',tab=null,tabAfter=false){placeDockPanel(state,id,{side,group,position,tab,tabAfter});activate(id);}
 function moveWholeGroup(id,side,group=null,position='tab',tab=null,tabAfter=false){placeDockGroup(state,id,{side,group,position,tab,tabAfter});activate(groupState(state.panels[id].group).active||id);}
 function floatingMembers(id){return groupMembers(state,id).filter(k=>!state.panels[k].hidden&&elements.has(k));}
 function floatStyle(s,collapsed=false){const w=Math.max(0,Math.min(s.w,root.clientWidth-12)),x=Math.max(0,Math.min(s.x,root.clientWidth-w)),y=Math.max(0,Math.min(s.y,root.clientHeight-32));return 'left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+(collapsed?29:Math.max(0,Math.min(s.h,root.clientHeight-y-8)))+'px';}

 if(compactOptionsHost){
  const measureFooter=()=>root.style.setProperty('--compact-footer-height',compactOptionsHost.offsetHeight+'px');
  const observer=new ResizeObserver(measureFooter);observer.observe(compactOptionsHost);observers.push(observer);
 }
 const persist=()=>{try{localStorage.setItem(storageKey,JSON.stringify(temporary?.state||state));}catch{}notifyLayout();};
 const menu=document.createElement('details');menu.className='ws-window-menu';menu.innerHTML='<summary>窗口</summary><div class="ws-window-list"></div>';menuHost.append(menu);
 const list=menu.querySelector('div');
 function renderMenu(){list.replaceChildren();const density=document.createElement('div');density.className='workspace-density';density.setAttribute('role','group');density.setAttribute('aria-label','界面密度');for(const [value,name]of [['compact','紧凑'],['comfortable','舒适']]){const b=document.createElement('button');b.textContent=name;b.dataset.uiDensity=value;b.setAttribute('aria-pressed',String(state.density===value));b.onclick=()=>{state.density=value;apply();persist();};density.append(b);}list.append(density);for(const p of panels){const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=!state.panels[p.id].hidden;input.dataset.panelToggle=p.id;input.onchange=()=>show(p.id,input.checked);label.append(input,document.createTextNode(p.title));list.append(label);}
  const select=document.createElement('select');select.setAttribute('aria-label','工作区预设');select.innerHTML='<option value="">工作区预设…</option><option value="design">设计</option><option value="animation">动画</option><option value="compact">专注画布</option>';select.onchange=()=>{const preset=select.value;if(!preset)return;for(const p of panels){const s=state.panels[p.id];s.hidden=preset==='compact'||(p.hidden&&!(preset==='animation'&&p.id==='animation'));s.collapsed=false;s.side=defaults[p.id].side;s.group=defaults[p.id].group;}state.groups=normalizeDockGroups({'left-upper':{active:'pages',weight:.49,order:0},'left-lower':{active:'layers',weight:.51,order:1}});if(preset==='animation'&&state.panels.animation){state.panels.animation.hidden=false;state.panels.animation.side='bottom';}apply();persist();};list.append(select);
  const save=document.createElement('button');save.textContent='保存当前工作区';save.onclick=()=>{const name=prompt('工作区名称','我的工作区');if(!name)return;try{const saved=JSON.parse(localStorage.getItem(storageKey+':presets')||'{}');saved[name.slice(0,60)]=structuredClone(state);localStorage.setItem(storageKey+':presets',JSON.stringify(saved));renderMenu();}catch{}};list.append(save);
  try{const saved=JSON.parse(localStorage.getItem(storageKey+':presets')||'{}');for(const [name,value]of Object.entries(saved)){const b=document.createElement('button');b.textContent='载入：'+name;b.onclick=()=>{state=normalizeWorkspace(value);state.panels={...structuredClone(defaults),...state.panels};for(const p of panels)state.panels[p.id].group??=(state.panels[p.id].side===p.side?p.group:null)|| (state.panels[p.id].side==='float'?'float-'+p.id:state.panels[p.id].side);apply();persist();};list.append(b);}}catch{}
  const reset=document.createElement('button');reset.textContent='恢复默认布局';reset.dataset.workspaceReset='true';reset.onclick=()=>{if(temporary){if(tools)tools.hidden=temporary.toolsHidden;temporary=null;root.dispatchEvent(new CustomEvent('studio:focus-change',{bubbles:true,detail:{active:false}}));}state=normalizeWorkspace();if(key==='imported-036'){state.left=260;state.right=336;}state.panels=structuredClone(defaults);state.groups['left-upper']={active:'pages',weight:.49,order:0,mode:null,collapsed:false};state.groups['left-lower']={active:'layers',weight:.51,order:1,mode:null,collapsed:false};apply();persist();};list.append(reset);
 }
 function createGroup(side,id){
  const group=document.createElement('section');group.className='dock-group';group.dataset.dockGroup=id;group.dataset.groupSide=side;
  const bar=document.createElement('div');bar.className='dock-tabs-bar';const tabs=document.createElement('div');tabs.className='dock-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','窗口组');const moveGrip=document.createElement('span');moveGrip.className='dock-group-move';moveGrip.title='拖动整个窗口组';moveGrip.setAttribute('aria-label','拖动整个窗口组');moveGrip.textContent='⠿';moveGrip.onpointerdown=e=>{const active=groupState(group.dataset.dockGroup).active;if(active)beginDrag(e,active,moveGrip,true);};bar.append(moveGrip,tabs);group.append(bar);
  const actions=document.createElement('div');actions.className='dock-tab-actions';
  for(const [cls,title,svg]of [['dock-group-collapse','折叠窗口组','down'],['dock-mode','切换标签 / 图标 / 堆叠','layers'],['dock-group-position','停靠位置','more'],['dock-group-hide','隐藏当前面板','close']]){const b=document.createElement('button');b.type='button';b.className=cls;b.title=title;b.setAttribute('aria-label',title);b.innerHTML=icon(svg,14);b.onclick=()=>{const g=groupState(id),active=g.active;if(cls==='dock-group-collapse'){g.collapsed=!g.collapsed;apply();persist();}else if(cls==='dock-mode'){const mode=g.mode||state.modes[side];g.mode=mode==='tabs'?'icons':mode==='icons'?'stack':'tabs';g.collapsed=false;state.iconOpen[side]=true;apply();persist();}else if(active){if(g.collapsed){g.collapsed=false;apply();}elements.get(active)?.querySelector(cls==='dock-group-position'?'.dock-position':'.dock-hide')?.click();}};actions.append(b);}bar.append(actions);
  const grip=document.createElement('div');grip.className='dock-group-grip';grip.setAttribute('role','separator');grip.setAttribute('aria-label',side==='left'?'调整上方与下方的面板高度':'调整窗口组尺寸');grip.setAttribute('aria-orientation',horizontalDock(side)?'vertical':'horizontal');grip.setAttribute('aria-valuemin','15');grip.setAttribute('aria-valuemax','85');grip.tabIndex=0;group.append(grip);
  let resize=null;
  function change(ratio,save=false){
   if(!resize)return;
   const a=groupState(id),b=groupState(resize.next.dataset.dockGroup);
   ratio=Math.max(.15,Math.min(.85,ratio));resize.changed=true;
   a.weight=resize.totalWeight*ratio;b.weight=resize.totalWeight*(1-ratio);
   a.manualSize=true;delete group.dataset.fitPages;
   group.style.flex=`${a.weight} 1 0%`;resize.next.style.flex=`${b.weight} 1 0%`;
   grip.setAttribute('aria-valuenow',String(Math.round(ratio*100)));
   if(save)persist();else notifyLayout();
  }
  function start(){
   const next=group.nextElementSibling,first=groupState(id),second=next?.matches('.dock-group')&&groupState(next.dataset.dockGroup);
   if(!second||first.collapsed||second.collapsed)return false;
   const horizontal=horizontalDock(side),a=horizontal?group.offsetWidth:group.offsetHeight,b=horizontal?next.offsetWidth:next.offsetHeight;
   if(a+b<=0)return false;
   resize={next,total:a+b,ratio:a/(a+b),totalWeight:first.weight+second.weight,first:{...first},second:{...second},changed:false};
   return true;
  }
  grip.onpointerdown=e=>{if(e.button!==0||!start())return;resize.start=horizontalDock(side)?e.clientX:e.clientY;resize.pointer=e.pointerId;grip.setPointerCapture(e.pointerId);root.classList.add('ws-dragging');e.preventDefault();};
  grip.onpointermove=e=>{if(resize?.pointer!==e.pointerId)return;const delta=(horizontalDock(side)?e.clientX:e.clientY)-resize.start;if(!resize.changed&&Math.abs(delta)<2)return;change(resize.ratio+delta/resize.total);};
  grip.onpointerup=e=>{if(resize?.pointer!==e.pointerId)return;const changed=resize.changed;resize=null;root.classList.remove('ws-dragging');if(changed)persist();};
  grip.onpointercancel=e=>{if(resize?.pointer!==e.pointerId)return;if(resize.changed){state.groups[id]=resize.first;state.groups[resize.next.dataset.dockGroup]=resize.second;}resize=null;root.classList.remove('ws-dragging');apply();};
  grip.onkeydown=e=>{const delta=({ArrowUp:-.04,ArrowLeft:-.04,ArrowDown:.04,ArrowRight:.04})[e.key];if(delta===undefined&&!['Home','End'].includes(e.key)||!start())return;e.preventDefault();change(e.key==='Home'?.15:e.key==='End'?.85:resize.ratio+delta,true);resize=null;};
  const sizeObserver=new ResizeObserver(()=>{
   if(!group.hasAttribute('data-fit-pages'))return;
   const a=group.offsetHeight,b=group.nextElementSibling?.offsetHeight||0;
   if(a+b>0)grip.setAttribute('aria-valuenow',String(Math.round(100*a/(a+b))));
  });
  sizeObserver.observe(group);
  const floatObserver=side==='float'?new ResizeObserver(()=>{const g=groupState(id),p=state.panels[g.active];if(drag||g.collapsed||!p||p.side!=='float'||p.group!==id||!group.isConnected||group.offsetWidth<200||group.offsetHeight<120)return;const w=clamp(group.offsetWidth,200,1000,320),h=clamp(group.offsetHeight,120,1200,360);if(w===p.w&&h===p.h)return;syncFloatRect(state,g.active,{w,h});persist();}):null;floatObserver?.observe(group);return {group,bar,tabs,actions,grip,floatObserver,sizeObserver};
 }
 function renderTabs(){
  const wanted=new Set();
  for(const side of [...dockSides,'float']){
   const groups=dockGroups(state,panels.map(p=>p.id),side).filter(g=>side!=='float'||g.ids.length>1);docks[side].dataset.mode=groups.length===1&&(groupState(groups[0].id).mode||state.modes[side])==='icons'&&!horizontalDock(side)?'icons':'groups';
   for(const [index,entry] of groups.entries()){
    const id=entry.id,ids=entry.ids,g=groupState(id),mode=side==='float'?'tabs':g.mode||state.modes[side];wanted.add(id);
    let record=groupElements.get(id);if(!record||record.group.dataset.groupSide!==side){record?.floatObserver?.disconnect();record?.sizeObserver.disconnect();record?.group.remove();record=createGroup(side,id);groupElements.set(id,record);}const {group,bar,tabs,grip}=record;
    if(!ids.includes(g.active))g.active=ids.includes(state.active[side])?state.active[side]:ids[0];
    group.dataset.mode=mode;group.dataset.collapsed=String(g.collapsed);if(side==='float')group.style.cssText=floatStyle(state.panels[g.active],g.collapsed);else group.style.flex=g.collapsed?'0 0 auto':`${g.weight} 1 0%`;
    const lower=groups[index+1],lowerState=lower&&groupState(lower.id);
    // Only the untouched stock split between Pages and Layers adapts.
    // Historical ratios that differ from the defaults are user choices.
    const fit=side==='left'&&id==='left-upper'&&groups.length===2&&index===0&&lower?.id==='left-lower'&&
     mode==='tabs'&&(lowerState.mode||state.modes.left)==='tabs'&&g.active==='pages'&&
     lower.ids.includes('layers')&&!g.collapsed&&!lowerState.collapsed&&!g.manualSize&&!lowerState.manualSize&&
     Math.abs(g.weight-.49)<.0001&&Math.abs(lowerState.weight-.51)<.0001;
    group.toggleAttribute('data-fit-pages',fit);
    if(group.parentElement!==docks[side]||docks[side].children[index]!==group)docks[side].insertBefore(group,docks[side].children[index]||null);
    bar.hidden=mode==='stack'&&!g.collapsed;grip.hidden=side==='float'||index===groups.length-1||g.collapsed||groupState(groups[index+1]?.id||id).collapsed;const next=groups[index+1];if(next){const w=g.weight/(g.weight+groupState(next.id).weight);grip.setAttribute('aria-valuenow',String(Math.round(w*100)));}
    if([...tabs.children].map(b=>b.dataset.panelTab).join('|')!==ids.join('|')){
     tabs.replaceChildren();for(const panelId of ids){const p=panels.find(p=>p.id===panelId);const tab=document.createElement('button');tab.type='button';tab.dataset.panelTab=p.id;tab.setAttribute('role','tab');tab.id=p.legacyTab?'left-tab-'+p.id:'workspace-'+key+'-tab-'+p.id;if(p.legacyTab)tab.dataset.sourceMode=p.id;tab.setAttribute('aria-controls','workspace-'+key+'-panel-'+p.id);tab.title=p.title+' · 拖出悬浮，拖到其他窗口组重新组合';tab.innerHTML=icon(({layers:'layers',properties:'settings',gradient:'image',source:'edit',animation:'play'})[p.id]||'box',14);const label=document.createElement('span');label.textContent=p.title;tab.append(label);
      tab.onclick=()=>{if(drag?.moved)return;const current=groupState(id);if((current.mode||state.modes[side])==='icons'&&current.active===p.id&&!current.collapsed)current.collapsed=true;else activate(p.id,true);apply();persist();};tab.onpointerdown=e=>beginDrag(e,p.id,tab);
      tab.onkeydown=e=>{if(dockHandles.has(p.id)&&dockKey(e,p.id))return;if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const index=ids.indexOf(p.id),next=e.key==='Home'?0:e.key==='End'?ids.length-1:(index+(e.key==='ArrowLeft'?-1:1)+ids.length)%ids.length;activate(ids[next],true);apply();persist();elements.get(ids[next])?.closest('.dock-group')?.querySelector(`[data-panel-tab="${ids[next]}"]`)?.focus({preventScroll:true});};tabs.append(tab);
     }
    }
    for(const tab of tabs.children){const active=tab.dataset.panelTab===g.active;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;}
    for(const panelId of ids){const el=elements.get(panelId);if(el.parentElement!==group)group.insertBefore(el,grip);el.classList.toggle('is-tab-inactive',g.collapsed||mode!=='stack'&&panelId!==g.active);el.classList.toggle('is-tabbed',mode!=='stack');if(mode!=='stack')el.setAttribute('aria-labelledby',tabs.querySelector(`[data-panel-tab="${panelId}"]`).id);else el.removeAttribute('aria-labelledby');}
   }
  }
  for(const [id,record]of groupElements)if(!wanted.has(id)){record.floatObserver?.disconnect();record.sizeObserver.disconnect();record.group.remove();groupElements.delete(id);}
 }
 function apply(){root.dataset.uiDensity=state.density;
  for(const p of panels){const s=state.panels[p.id],el=elements.get(p.id);if(!el)continue;const singleton=s.side==='float'&&floatingMembers(p.id).length<=1;el.hidden=s.hidden;el.classList.remove('is-tab-inactive','is-tabbed');el.classList.toggle('is-collapsed',s.collapsed);el.classList.toggle('is-floating',singleton);if(singleton||s.hidden){if(el.parentElement!==docks[s.side])docks[s.side].append(el);el.removeAttribute('aria-labelledby');}el.style.cssText=singleton?floatStyle(transientFloats.get(p.id)||s,s.collapsed):(s.collapsed?'':`flex:${s.weight||1} 1 0%`);}

  renderTabs();for(const p of panels)p.onPlacement?.({hidden:state.panels[p.id].hidden,side:state.panels[p.id].side,group:state.panels[p.id].group});const visible=side=>panels.some(p=>state.panels[p.id].side===side&&!state.panels[p.id].hidden);
  root.style.setProperty('--dock-left',visible('left')?(docks.left.dataset.mode==='icons'?40:Math.min(state.left,root.clientWidth<1000?190:600))+'px':'0px');root.style.setProperty('--dock-right',visible('right')?(docks.right.dataset.mode==='icons'?40:Math.min(state.right,root.clientWidth<1000?260:600))+'px':'0px');const topGroups=dockGroups(state,panels.map(p=>p.id),'top'),topBarOnly=topGroups.length>0&&topGroups.every(g=>groupState(g.id).collapsed);
  docks.top.toggleAttribute('data-bar-only',topBarOnly);
  const topLimit=Math.max(0,Math.min(Math.floor(root.clientHeight*.4),root.clientHeight-120-(visible('bottom')?state.bottom:0)));
  root.style.setProperty('--dock-top',topGroups.length?Math.min(topBarOnly?33:state.top,topLimit)+'px':'0px');root.style.setProperty('--dock-bottom',visible('bottom')?state.bottom+'px':'0px');root.style.setProperty('--dock-tools',tools&&!tools.hidden?'44px':'0px');
  for(const side of dockSides)docks[side].classList.toggle('is-empty',!visible(side));root.style.setProperty('--flyout-left',state.left+'px');root.style.setProperty('--flyout-right',state.right+'px');syncCompact();renderMenu();notifyLayout();notifyVisibility();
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
 function mountPanel(p){
  const panel=document.createElement('section');panel.className='dock-panel';panel.dataset.panel=p.id;panel.id='workspace-'+key+'-panel-'+p.id;panel.setAttribute('role','tabpanel');const header=document.createElement('header');header.className='dock-header';header.innerHTML=`<button class="dock-collapse" aria-label="折叠面板">⌄</button><span></span><button class="dock-position" aria-label="停靠位置">⋮</button><button class="dock-hide" aria-label="隐藏面板">×</button>`;header.querySelector('.dock-collapse').innerHTML=icon('down',12);header.querySelector('.dock-position').innerHTML=icon('more',14);header.querySelector('.dock-hide').innerHTML=icon('close',12);header.querySelector('span').textContent=p.title;const content=document.createElement('div');content.className='dock-content';content.append(p.element);panel.append(header,content);elements.set(p.id,panel);const stackGrip=document.createElement('div');stackGrip.className='panel-stack-grip';stackGrip.setAttribute('role','separator');stackGrip.setAttribute('aria-label','调整面板高度');panel.append(stackGrip);let stackDrag=null;stackGrip.onpointerdown=e=>{const side=state.panels[p.id].side;if(!['left','right'].includes(side))return;const next=panel.nextElementSibling;if(!next||next.hidden)return;stackDrag={next,id:next.dataset.panel,y:e.clientY,h:panel.offsetHeight,total:panel.offsetHeight+next.offsetHeight,weight:(state.panels[p.id].weight||1)+(state.panels[next.dataset.panel].weight||1)};stackGrip.setPointerCapture(e.pointerId);root.classList.add('ws-dragging');e.preventDefault();e.stopPropagation();};stackGrip.onpointermove=e=>{if(!stackDrag)return;const d=stackDrag,ratio=Math.max(.15,Math.min(.85,(d.h+e.clientY-d.y)/d.total));state.panels[p.id].weight=d.weight*ratio;state.panels[d.id].weight=d.weight*(1-ratio);apply();};stackGrip.onpointerup=()=>{stackDrag=null;root.classList.remove('ws-dragging');persist();};
  header.querySelector('.dock-collapse').onclick=()=>{state.panels[p.id].collapsed=!state.panels[p.id].collapsed;apply();persist();};header.querySelector('.dock-hide').onclick=()=>{state.panels[p.id].hidden=true;apply();persist();};
  const positionButton=header.querySelector('.dock-position');positionButton.setAttribute('aria-haspopup','true');positionButton.setAttribute('aria-expanded','false');positionButton.onclick=e=>{let chooser=panel.querySelector('.dock-chooser');if(chooser){closeChoosers();return;}closeChoosers();chooser=document.createElement('div');chooser.className='dock-chooser';for(const [side,name]of [['left','停靠左侧'],['right','停靠右侧'],['top','停靠顶部'],['bottom','停靠底部'],['float','浮动窗口']]){const b=document.createElement('button');b.textContent=name;b.onclick=()=>{movePanel(p.id,side);closeChoosers();apply();persist();};chooser.append(b);}for(const [mode,name]of [['tabs','标签组'],['stack','堆叠面板'],['icons','紧凑图标']]){const b=document.createElement('button');b.textContent=name;b.onclick=()=>{let side=state.panels[p.id].side;if(side==='float'){side='right';movePanel(p.id,side);}groupState(state.panels[p.id].group||side).mode=mode;activate(p.id);closeChoosers();apply();persist();};chooser.append(b);}chooser._studioAnchor=header.offsetParent?positionButton:groupElements.get(state.panels[p.id].group)?.bar.querySelector('.dock-group-position');panel.append(chooser);positionButton.setAttribute('aria-expanded','true');chooser._studioAnchor?.setAttribute('aria-expanded','true');e.stopPropagation();};
  header.onpointerdown=e=>beginDrag(e,p.id,header);header.onkeydown=e=>{if(dockHandles.has(p.id))dockKey(e,p.id);};
  const observer=new ResizeObserver(()=>{const s=state.panels[p.id];if(s.side==='float'&&panel.classList.contains('is-floating')&&!s.hidden&&!s.collapsed&&!transientFloats.has(p.id)&&!drag&&panel.offsetWidth>0&&panel.offsetHeight>0){syncFloatRect(state,p.id,{w:clamp(panel.offsetWidth,200,1000,320),h:clamp(panel.offsetHeight,120,1200,360)});try{localStorage.setItem(storageKey,JSON.stringify(temporary?.state||state));}catch{}}});observer.observe(panel);observers.push(observer);
 }
 for(const p of panels)mountPanel(p);
 function beginDrag(e,id,handle,whole=false,external=false){
  if(e.button!==0||drag||temporary||!state.panels[id]||handle.classList.contains('dock-header')&&e.target.closest('button'))return;
  const panel=elements.get(id),host=whole?panel.closest('.dock-group')||panel:panel,box=(host.getClientRects().length?host:handle).getBoundingClientRect(),base=root.getBoundingClientRect(),s=state.panels[id];
  const exposed=host.getClientRects().length>0,floating=s.side==='float'&&exposed;
  drag={id,whole,handle,external,pointerId:e.pointerId,original:structuredClone(state),startX:e.clientX,startY:e.clientY,x:external?e.clientX-base.x-28:box.x-base.x,y:external?e.clientY-base.y-14:box.y-base.y,w:floating?box.width:s.w,h:floating?box.height:s.h,moved:false,target:null,el:null};
  if(whole||handle.classList.contains('dock-header'))e.preventDefault();
 }
 function clearDrop(){delete root.dataset.dropSide;for(const el of root.querySelectorAll('[data-dock-drop]'))delete el.dataset.dockDrop;}
 function floatHost(id){const el=elements.get(id);return el.closest('.dock-group[data-group-side=float]')||el;}
 function targetAt(e){
  const r=root.getBoundingClientRect(),x=e.clientX-r.x,y=e.clientY-r.y,under=document.elementFromPoint(e.clientX,e.clientY),hit=under?.closest('.dock-group');
  if(x<0||y<0||x>=r.width||y>=r.height)return null;
  if(hit&&root.contains(hit)){const box=hit.getBoundingClientRect(),side=hit.dataset.groupSide,relative=horizontalDock(side)?(e.clientX-box.left)/box.width:(e.clientY-box.top)/box.height;
   if(side==='float'&&!under.closest('.dock-tabs-bar'))return null;
   const position=side==='float'?'tab':relative>.88?'after':relative<.12&&!under.closest('.dock-tabs-bar')?'before':'tab',tab=under.closest('[data-panel-tab]'),tabBox=tab?.getBoundingClientRect();return {side,group:hit.dataset.dockGroup,position,hit,tab:tab?.dataset.panelTab,tabAfter:!!tabBox&&e.clientX>tabBox.left+tabBox.width/2};
  }
  const floating=under?.closest('.dock-panel.is-floating');
  if(floating&&root.contains(floating)){if(!under.closest('.dock-header'))return null;return {side:'float',group:state.panels[floating.dataset.panel].group,position:'tab',hit:floating};}
  const across=x>=Math.max(100,docks.left.getBoundingClientRect().right-r.left)&&x<=Math.min(r.width-120,docks.right.getBoundingClientRect().left-r.left);
  const side=across&&y<42?'top':x<100?'left':x>r.width-120?'right':y>r.height-90?'bottom':'';return side?{side,group:null,position:'tab'}:null;
 }
 const move=e=>{
  if(!drag||e.pointerId!==drag.pointerId)return;const dx=e.clientX-drag.startX,dy=e.clientY-drag.startY;if(!drag.moved&&Math.hypot(dx,dy)<5)return;const first=!drag.moved;
  if(first){drag.moved=true;root.classList.add('ws-dragging');root.setPointerCapture?.(e.pointerId);
   transientFloats.delete(drag.id);
   if(drag.external)revealHandlePanel(drag.id);
   if(drag.whole){if(state.panels[drag.id].side!=='float')moveWholeGroup(drag.id,'float');}
   else if(state.panels[drag.id].side!=='float'||floatingMembers(drag.id).length>1)movePanel(drag.id,'float');
  }
  const s=state.panels[drag.id];syncFloatRect(state,drag.id,{x:Math.max(0,Math.min(root.clientWidth-120,drag.x+dx)),y:Math.max(0,Math.min(root.clientHeight-30,drag.y+dy)),w:Math.max(200,drag.w),h:Math.max(120,drag.h)});
  if(first){apply();drag.el=floatHost(drag.id);drag.el.classList.add('dock-drag-proxy');}else{const el=floatHost(drag.id);el.style.left=Math.max(0,Math.min(s.x,root.clientWidth-Math.min(s.w,root.clientWidth-12)))+'px';el.style.top=s.y+'px';}
  clearDrop();drag.target=targetAt(e);if(drag.target){root.dataset.dropSide=drag.target.side;if(drag.target.hit)drag.target.hit.dataset.dockDrop=drag.target.position;}e.preventDefault();
 };
 const cancelDrag=()=>{if(!drag)return;const old=drag;drag=null;old.el?.classList.remove('dock-drag-proxy');state=old.original;root.classList.remove('ws-dragging');clearDrop();apply();if(root.hasPointerCapture?.(old.pointerId))root.releasePointerCapture(old.pointerId);};
 const cancelDragOnEscape=e=>{if(e.key!=='Escape'||!drag)return;e.preventDefault();e.stopImmediatePropagation();cancelDrag();};
 const up=e=>{if(!drag||e.pointerId!==drag.pointerId)return;const old=drag;drag=null;old.el?.classList.remove('dock-drag-proxy');if(old.moved){if(old.target)(old.whole?moveWholeGroup:movePanel)(old.id,old.target.side,old.target.group,old.target.position,old.target.tab,old.target.tabAfter);root.classList.remove('ws-dragging');clearDrop();apply();persist();if(root.hasPointerCapture?.(old.pointerId))root.releasePointerCapture(old.pointerId);}};
 function revealHandlePanel(id){
  const p=state.panels[id];if(!p.hidden)return;
  dockHandles.get(id)?.onReveal?.();p.hidden=false;
 }
 function dockKey(e,id){
  if(temporary||!e.altKey||e.ctrlKey||e.metaKey)return false;
  const side={ArrowLeft:'left',ArrowRight:'right',ArrowUp:e.shiftKey?'top':'float',ArrowDown:'bottom'}[e.key];if(!side)return false;
  const groups=dockGroups(state,panels.map(p=>p.id).filter(k=>k!==id),side);
  const target=groups.find(group=>group.ids.includes(side==='left'?'layers':side==='right'?'properties':''))||groups.at(-1);
  e.preventDefault();e.stopImmediatePropagation();revealHandlePanel(id);
  movePanel(id,side,side==='float'?null:target?.id,e.shiftKey&&side!=='top'&&side!=='float'?'after':'tab');
  if(compactViewport()&&['left','right'].includes(side))compactDock=side;
  apply();persist();focusPanel(id);return true;
 }
 function focusPanel(id){
  const s=state.panels[id],el=elements.get(id),group=el?.closest('.dock-group');
  const buttons=[group?.querySelector('[data-panel-tab="'+id+'"]'),el?.querySelector('.dock-collapse'),dockHandles.get(id)?.handle];
  buttons.find(b=>b?.getClientRects().length)?.focus({preventScroll:true});
 }
 function escapeHandlePanel(e){
  if(e.key!=='Escape'||e.defaultPrevented||drag||root.querySelector('.dock-chooser')||e.target.closest?.('input,textarea,select,[contenteditable],.parameter-module-content'))return;
  const tab=e.target.closest?.('[data-panel-tab],.dock-header,.dock-tabs-bar'),chosen=e.target.closest?.('.dock-panel')?.dataset.panel||tab?.dataset.panelTab||groupElements.get(tab?.closest('[data-dock-group]')?.dataset.dockGroup)?.tabs.querySelector('[aria-selected=true]')?.dataset.panelTab;
  if(!tab||!root.contains(tab)||!dockHandles.has(chosen)||state.panels[chosen]?.side!=='float')return;
  e.preventDefault();e.stopImmediatePropagation();show(chosen,false);
  const trigger=dockHandles.get(chosen)?.handle;if(trigger?.getClientRects().length)trigger.focus({preventScroll:true});else elements.get('properties')?.closest('.dock-group')?.querySelector('[data-panel-tab=properties]')?.focus({preventScroll:true});
 }
 function bindDockHandle(id,handle,{onReveal}={}){
  if(!elements.has(id)||dockHandles.has(id))throw Error('无效或重复的停靠入口 '+id);
  const binding={handle,onReveal,start:e=>beginDrag(e,id,handle,false,true),key:e=>dockKey(e,id)};
  handle.dataset.dockHandle=id;handle.setAttribute('aria-keyshortcuts','Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown Alt+Shift+ArrowLeft Alt+Shift+ArrowRight Alt+Shift+ArrowUp Alt+Shift+ArrowDown');
  handle.addEventListener('pointerdown',binding.start);handle.addEventListener('keydown',binding.key);dockHandles.set(id,binding);
 }
 window.addEventListener('keydown',escapeHandlePanel,true);
 document.addEventListener('pointermove',move);document.addEventListener('pointerup',up);document.addEventListener('pointercancel',cancelDrag);window.addEventListener('keydown',cancelDragOnEscape,true);const ownerDialog=root.closest('dialog');ownerDialog?.addEventListener('cancel',cancelDrag);
 for(const side of dockSides){
  const grip=document.createElement('div');grip.className='dock-splitter splitter-'+side;grip.setAttribute('role','separator');
  grip.setAttribute('aria-label','调整'+({left:'左侧',right:'右侧',top:'顶部',bottom:'底部'}[side])+'面板尺寸');
  const vertical=horizontalDock(side),minimum=side==='top'?96:side==='bottom'?140:180,fallback=side==='top'?176:240;
  grip.setAttribute('aria-orientation',vertical?'horizontal':'vertical');grip.tabIndex=0;root.append(grip);
  let resizing=null;
  const direction=side==='right'||side==='bottom'?-1:1,coordinate=e=>vertical?e.clientY:e.clientX;
  const resize=value=>{state[side]=clamp(value,minimum,600,fallback);apply();};
  grip.onpointerdown=e=>{if(e.button!==0)return;resizing={pointer:e.pointerId,at:coordinate(e),value:state[side]};grip.setPointerCapture(e.pointerId);root.classList.add('ws-dragging');e.preventDefault();};
  grip.onpointermove=e=>{if(resizing?.pointer!==e.pointerId)return;resize(resizing.value+direction*(coordinate(e)-resizing.at));};
  grip.onpointerup=e=>{if(resizing?.pointer!==e.pointerId)return;resizing=null;root.classList.remove('ws-dragging');persist();};
  grip.onpointercancel=e=>{if(resizing?.pointer!==e.pointerId)return;const old=resizing;resizing=null;root.classList.remove('ws-dragging');resize(old.value);};
  grip.onkeydown=e=>{const index=(vertical?['ArrowUp','ArrowDown']:['ArrowLeft','ArrowRight']).indexOf(e.key);if(index<0)return;e.preventDefault();resize(state[side]+direction*(index===0?-10:10));persist();};
 }
 const resizeWorkspace=()=>apply();addEventListener('resize',resizeWorkspace);
 function focusCanvas(visible){
  if(visible&&temporary||!visible&&!temporary)return;
  if(!visible){state=temporary.state;if(tools)tools.hidden=temporary.toolsHidden;temporary=null;}
  else{temporary={state:structuredClone(state),toolsHidden:tools?.hidden};for(const p of panels)state.panels[p.id].hidden=true;if(tools)tools.hidden=true;}
  apply();root.dispatchEvent(new CustomEvent('studio:focus-change',{bubbles:true,detail:{active:!!temporary}}));
 }
 const focusShortcut=e=>{
  // Host controls keep native Tab navigation. The canvas handles its own body-focus Tab; Alt+Shift+F works in the host.
  if(!e.altKey||!e.shiftKey||e.key.toLowerCase()!=='f'||!root.isConnected||root.closest('dialog')&&!root.closest('dialog').open)return;
  if(e.target.closest('input,textarea,select,[contenteditable=true]'))return;
  e.preventDefault();e.stopImmediatePropagation();focusCanvas(!temporary);
 };
 document.addEventListener('keydown',focusShortcut,true);
 function positionTransientFloat(id,options){const p=state.panels[id];if(!p||p.side!=='float'||floatingMembers(id).some(other=>other!==id))return;transientFloats.set(id,floatPlacement(root.getBoundingClientRect(),options));apply();}
 function show(id,visible=true){if(!visible)transientFloats.delete(id);if(!state.panels[id]||visible&&temporary)return;const p=state.panels[id];if(visible&&isOpen(id))return;if(!visible&&p.hidden)return;p.hidden=!visible;if(visible){activate(id,true);if(compactViewport()&&['left','right'].includes(p.side))compactDock=p.side;}apply();persist();}
 function registerPanels(entries){for(const p of entries){if(elements.has(p.id))throw Error('重复窗口 '+p.id);panels.push(p);defaults[p.id]={side:p.side||'left',group:p.group||p.side||'left',hidden:!!p.hidden,collapsed:false,x:p.x??80,y:p.y??60,w:p.w??320,h:p.h??360,weight:1};state.panels[p.id]={...structuredClone(defaults[p.id]),...state.panels[p.id]};state.panels[p.id].group??=defaults[p.id].group;mountPanel(p);}if(key==='imported-036'&&!state.groups['left-upper']){let fraction=.49;try{const old=Number(localStorage.getItem(storageKey+':left-split'));if(old>=.22&&old<=.7)fraction=old;}catch{}state.groups['left-upper']={active:'pages',weight:fraction,order:0,mode:null,collapsed:false};state.groups['left-lower']={active:'layers',weight:1-fraction,order:1,mode:null,collapsed:false};}apply();persist();}
 function toggleResources(){if(temporary)focusCanvas(false);const id='resources',p=state.panels[id];if(!p)return;if(horizontalDock(p.side)||p.side==='float'){show(id,!isOpen(id));return;}if(compactViewport()){show(id);return;}movePanel(id,'bottom');p.hidden=false;apply();persist();}
 apply();return {focus:focusCanvas,toggleFocus:()=>focusCanvas(!temporary),dismissCompact(side){if(compactDock!==side||!compactViewport())return false;compactDock='';syncCompact();return true;},show,positionTransientFloat,registerPanels,bindDockHandle,toggleResources,isOpen,state:()=>structuredClone(state),destroy(){if(drag)cancelDrag();for(const {handle,start,key} of dockHandles.values()){handle.removeEventListener('pointerdown',start);handle.removeEventListener('keydown',key);}window.removeEventListener('keydown',escapeHandlePanel,true);removeEventListener('resize',resizeWorkspace);cancelAnimationFrame(layoutFrame);cancelAnimationFrame(visibilityFrame);for(const o of observers)o.disconnect();for(const record of groupElements.values()){record.floatObserver?.disconnect();record.sizeObserver.disconnect();}document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',up);document.removeEventListener('pointercancel',cancelDrag);document.removeEventListener('pointerdown',dismissChooserOutside,true);window.removeEventListener('keydown',dismissChooserOnEscape,true);window.removeEventListener('keydown',cancelDragOnEscape,true);ownerDialog?.removeEventListener('cancel',cancelDrag);document.removeEventListener('keydown',focusShortcut,true);document.removeEventListener('pointerdown',closeCompactOutside,true);window.removeEventListener('keydown',closeCompactOnEscape,true);compactSwitcher.remove();menu.remove();}};
}
