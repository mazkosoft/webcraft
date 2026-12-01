import {icon} from './icons.js';
import {designSession} from './design-session.js';

// Presentation only: project, selection, history and property values continue to
// belong to the existing document/DOM editor. No second command or data store.
export function enabledShortcut(source, state, {single=false, structure=false}={}) {
 return !!source && !source.disabled && state.engine==='html' && state.editable &&
  state.keys.length>0 && (!single || state.keys.length===1) &&
  (!structure || ['instance','multiple'].includes(state.scope));
}
export function pageRows(select){
 return Array.from(select.options).filter(option=>!option.hidden&&!option.parentElement?.hidden).map(option=>({
  key:option.value,label:option.textContent,group:option.parentElement?.tagName==='OPTGROUP'?option.parentElement.label:'',disabled:!!option.disabled||!!option.parentElement?.disabled
 }));
}

/** One visible, keyboard-operable page navigator, backed by the existing select. */
export function mountPageNavigator(select){
 const document=select.ownerDocument;
 const list=document.createElement('div');list.className='v3-page-list';list.setAttribute('role','listbox');list.setAttribute('aria-label','页面画板');
 select.classList.add('v3-page-model');select.tabIndex=-1;select.setAttribute('aria-hidden','true');select.after(list);
 let signature='',queued=false,destroyed=false;
 function refresh(){
  if(destroyed)return;
  const rows=pageRows(select),next=JSON.stringify([rows,select.value,select.disabled,select.hidden]);
  if(next===signature)return;signature=next;
  const active=document.activeElement?.dataset?.pageKey;
  const fragment=document.createDocumentFragment();let group;
  for(const row of rows){
   if(row.group&&group!==row.group){const title=document.createElement('div');title.className='v3-page-group';title.textContent=row.group;title.title=row.group;title.setAttribute('role','presentation');fragment.append(title);}
   group=row.group;
   const button=document.createElement('button');button.type='button';button.dataset.pageKey=row.key;button.setAttribute('role','option');button.setAttribute('aria-selected',String(row.key===select.value));button.disabled=select.disabled||row.disabled;button.tabIndex=row.key===select.value?0:-1;button.title=row.label===row.key?row.label:row.label+' · '+row.key;
   button.innerHTML=icon('artboard',16);const label=document.createElement('span');label.textContent=row.label;button.append(label);
   button.onclick=()=>{if(select.disabled||row.disabled)return;if(select.value!==row.key){select.value=row.key;select.dispatchEvent(new Event('change',{bubbles:true}));}refresh();};fragment.append(button);
  }
  list.replaceChildren(fragment);list.hidden=select.hidden||!rows.length;
  const buttons=Array.from(list.querySelectorAll('button:not(:disabled)'));
  if(!buttons.some(b=>b.tabIndex===0)&&buttons.length)buttons[0].tabIndex=0;
  if(active){const replacement=buttons.find(b=>b.dataset.pageKey===active);replacement?.focus({preventScroll:true});}
 }
 const schedule=()=>{if(!queued&&!destroyed){queued=true;queueMicrotask(()=>{queued=false;refresh();});}};
 const observer=new MutationObserver(schedule);observer.observe(select,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['disabled','hidden','selected','label','value']});
 for(const event of ['change','page-metadata','page-selection'])select.addEventListener(event,schedule);
 list.onkeydown=e=>{if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;const buttons=Array.from(list.querySelectorAll('button:not(:disabled)'));if(!buttons.length)return;e.preventDefault();const index=buttons.indexOf(document.activeElement);const next=e.key==='Home'?0:e.key==='End'?buttons.length-1:Math.max(0,Math.min(buttons.length-1,index+(e.key==='ArrowDown'?1:-1)));buttons[next].focus();};
 refresh();return {refresh:schedule,destroy(){destroyed=true;observer.disconnect();for(const event of ['change','page-metadata','page-selection'])select.removeEventListener(event,schedule);list.remove();select.classList.remove('v3-page-model');select.removeAttribute('aria-hidden');select.removeAttribute('tabindex');}};
}

/** Permanent top-row alignment controls call the existing command buttons. */
export function mountFixedOptions(root,bar,openCommands){
 const document=root.ownerDocument,advanced=root.querySelector('.context-toolbar');
 const group=document.createElement('div');group.className='v3-fixed-options';group.setAttribute('aria-label','常用对象操作');
 const tool=document.createElement('span');tool.className='v3-current-tool';tool.innerHTML=icon('cursor',16)+'<span>移动</span>';group.append(tool);
 const alignment=document.createElement('div');alignment.className='v3-fixed-alignment';alignment.setAttribute('role','group');alignment.setAttribute('aria-label','对齐');group.append(alignment);
 const controls=[];
 const actionButton=(source,label,host,options={})=>{
  if(!source)return null;const b=document.createElement('button');b.type='button';b.title=label;b.setAttribute('aria-label',label);b.innerHTML=options.html||source.innerHTML;b.onclick=()=>{if(!b.disabled&&!source.disabled&&!source.closest('[inert]'))source.click();};host.append(b);controls.push({source,button:b,...options});return b;
 };
 for(const source of advanced.querySelectorAll('.alignment-buttons button'))actionButton(source,source.title||source.getAttribute('aria-label'),alignment);
 const menus=document.createElement('div');menus.className='v3-command-groups';group.append(menus);
 function makeMenu(label,entries){const details=document.createElement('details');details.className='v3-command-menu';const summary=document.createElement('summary');summary.textContent=label;summary.title=label;const menu=document.createElement('div');menu.className='v3-command-list';menu.popover='auto';details.append(summary,menu);menus.append(details);details.addEventListener('toggle',()=>{if(details.open){if(!menu.matches(':popover-open'))menu.showPopover();const r=summary.getBoundingClientRect();menu.style.left=Math.max(6,Math.min(r.left,innerWidth-menu.offsetWidth-6))+'px';menu.style.top=r.bottom+4+'px';}else if(menu.matches(':popover-open'))menu.hidePopover();});menu.addEventListener('toggle',()=>{if(!menu.matches(':popover-open'))details.open=false;});for(const [source,text,options]of entries){const b=actionButton(source,text,menu,{...options,html:text});if(b)b.addEventListener('click',()=>details.open=false);}return details;}
 const get=action=>root.querySelector(`[data-dom-action="${action}"]`);
 makeMenu('分布',[[get('distribute-x'),'水平等距'],[get('distribute-y'),'垂直等距']]);
 makeMenu('排列',[['forward','上移一层'],['backward','下移一层'],['bring-front','置于顶层'],['send-back','置于底层']].map(([key,label])=>[get(key),label,{structure:true}]));
 makeMenu('编组',[[get('group'),'编组',{structure:true}],[get('ungroup'),'取消编组',{structure:true}]]);
 const transform=actionButton(get('transform'),'自由变换',menus,{html:icon('move',16),structure:true});if(transform)transform.classList.add('v3-fixed-transform');
 bar.insertBefore(group,bar.firstChild);
 const search=document.createElement('button');search.type='button';search.className='v3-command-search';search.innerHTML=icon('search',15)+'<span>搜索</span>';search.title='查找命令 · Ctrl+K';search.setAttribute('aria-label',search.title);search.onclick=openCommands;
 bar.append(search);
 let destroyed=false,frame=0;
 function sync(){if(destroyed)return;const s=designSession.get(),names={cursor:['cursor','移动'],hand:['hand','抓手'],zoom:['search','缩放'],text:['type','文字'],rect:['box','矩形'],rounded:['rounded','圆角'],ellipse:['circle','椭圆'],line:['minus','直线'],polygon:['polygon','多边形'],pen:['pen','钢笔'],path:['direct','直接选择'],gradient:['gradient','渐变']};const [glyph,label]=names[root.dataset.activeTool]||names.cursor;
  if(tool.dataset.tool!==root.dataset.activeTool){tool.dataset.tool=root.dataset.activeTool;tool.innerHTML=icon(glyph,16)+'<span>'+label+'</span>';}
  const ready=root.querySelector('#source-frame')?.dataset.previewReady==='true';
  for(const {source,button,structure,single}of controls){const disabled=!ready||!!source.closest('[inert]')||!enabledShortcut(source,s,{structure,single});if(button.disabled!==disabled)button.disabled=disabled;}
 }
 const schedule=()=>{if(!frame&&!destroyed)frame=requestAnimationFrame(()=>{frame=0;sync();});};
 const stop=designSession.subscribe(schedule,{immediate:true});
 const observer=new MutationObserver(schedule);observer.observe(root,{attributes:true,attributeFilter:['data-active-tool','data-editing-scope']});observer.observe(advanced,{attributes:true,subtree:true,attributeFilter:['disabled','inert']});const preview=root.querySelector('#source-frame');if(preview)observer.observe(preview,{attributes:true,attributeFilter:['data-preview-ready']});for(const {source}of controls)observer.observe(source,{attributes:true,attributeFilter:['disabled']});
 const outside=e=>{for(const menu of menus.querySelectorAll('details[open]'))if(!menu.contains(e.target))menu.open=false;};root.addEventListener('pointerdown',outside,true);
 const key=e=>{if(e.key==='Escape'){const menu=menus.querySelector('details[open]');if(menu){menu.open=false;menu.firstElementChild.focus();e.preventDefault();e.stopPropagation();}}};menus.addEventListener('keydown',key);
 sync();return {refresh:schedule,destroy(){destroyed=true;cancelAnimationFrame(frame);stop();observer.disconnect();root.removeEventListener('pointerdown',outside,true);group.remove();search.remove();}};
}

/** Compact layer appearance/command strip. These are proxies to real controls. */
export function mountLayerTools(root,{showPanel,layerAction,layerState,layerCommand,openMask}){
 const document=root.ownerDocument,list=root.querySelector('#dom-layers'),inspector=root.querySelector('.source-inspector');if(!list)return {refresh(){},destroy(){}};
 const strip=document.createElement('div');strip.className='v3-layer-look';strip.setAttribute('aria-label','图层外观');
 const blend=document.createElement('select');blend.setAttribute('aria-label','图层混合模式');blend.title='混合模式';
 const opacity=document.createElement('input');opacity.type='number';opacity.min='0';opacity.max='100';opacity.step='1';opacity.setAttribute('aria-label','图层不透明度');opacity.placeholder='—';
 const label=document.createElement('label');label.title='图层不透明度';label.append(opacity,'%');strip.append(blend,label);const fill=document.createElement('input');fill.type='number';fill.min='0';fill.max='100';fill.step='1';fill.placeholder='—';fill.setAttribute('aria-label','底色填充不透明度');fill.title='仅纯色底色，不影响整体透明度';const fillLabel=document.createElement('label');fillLabel.className='v3-layer-fill';fillLabel.append('填充 ',fill,'%');strip.append(fillLabel);list.before(strip);
 const foot=document.createElement('div');foot.className='v3-layer-footer';foot.setAttribute('role','group');foot.setAttribute('aria-label','图层常用命令');list.after(foot);
 const buttons={};const make=(key,label,glyph,action)=>{const b=document.createElement('button');b.type='button';b.dataset.v3LayerAction=key;b.title=label;b.setAttribute('aria-label',label);b.innerHTML=glyph==='fx'?'<span class="v3-fx">fx</span>':icon(glyph,17);b.onclick=()=>{if(!b.disabled)action();};foot.append(b);buttons[key]=b;};
 const current=()=>designSession.get();const state=()=>{const key=current().activeKey;return key&&root.querySelector('#source-frame')?.dataset.previewReady==='true'?layerState(key):null;};
 make('effects','图层外观与效果','fx',()=>{showPanel('properties');inspector.querySelector('[data-category=layer-effects]')?.click();const module=root.querySelector('[data-module=layer-effects]')||root.querySelector('[data-module=effects]');if(module){module.open=true;module.scrollIntoView({block:'nearest'});}});
 make('mask','创建或编辑蒙版','image',()=>openMask(current().activeKey));
 make('smart','封装 / 解除智能对象','smart',()=>layerCommand('smart',{value:!state()?.node?.smart}));
 make('group','编组 / 取消编组','folder',()=>layerAction(state()?.node?.tag==='group'&&current().keys.length===1?'ungroup':'group'));
 make('insert','快速插入对象','plus',()=>{const add=root.querySelector('.dom-quick-add');if(add){add.open=true;add.firstElementChild.focus();}});
 make('delete','删除所选图层','trash',()=>layerAction('delete'));
 const sourceFor=key=>root.querySelector('[data-css="'+key+'"]');
 function apply(key,value){const source=sourceFor(key),s=current();if(!enabledShortcut(source,s,{structure:true})||!value)return;source.value=value;source.dispatchEvent(new Event('change',{bubbles:true}));}
 const forwardFill=type=>{const source=root.querySelector('[data-fill-alpha]');if(!fill.disabled&&source&&!source.disabled&&fill.value!==''&&fill.checkValidity()){source.value=fill.value;source.dispatchEvent(new Event(type,{bubbles:true}));}};fill.onchange=()=>forwardFill('change');fill.oninput=()=>{if(root.classList.contains('is-scrubbing'))forwardFill('input');};blend.onchange=()=>apply('mix-blend-mode',blend.value);opacity.onchange=()=>{if(opacity.value!==''&&opacity.checkValidity())apply('opacity',opacity.value);};
 function refresh(){const s=current(),ls=state(),ready=root.querySelector('#source-frame')?.dataset.previewReady==='true',editing=ready&&s.editable&&['instance','multiple'].includes(s.scope);const source=sourceFor('mix-blend-mode'),o=sourceFor('opacity');
  if(source){const sig=Array.from(source.options).map(x=>x.value+':'+x.textContent).join('|');if(blend.dataset.options!==sig){blend.dataset.options=sig;blend.replaceChildren(...Array.from(source.options).map(x=>new Option(x.textContent,x.value)));}if(document.activeElement!==blend)blend.value=editing?source.value:'';}
  blend.disabled=!editing||!enabledShortcut(source,s,{single:true,structure:true});opacity.disabled=!editing||!enabledShortcut(o,s,{structure:true});if(document.activeElement!==opacity)opacity.value=editing&&!o?.disabled?o?.value||'':'';
  const f=root.querySelector('[data-fill-alpha]');fill.disabled=!editing||s.keys.length!==1||!f||f.disabled;if(document.activeElement!==fill)fill.value=fill.disabled?'':f.value;buttons.effects.disabled=!ready||!s.editable;buttons.mask.disabled=!editing||s.keys.length!==1||!ls?.mask;buttons.smart.disabled=!editing||s.keys.length!==1||!ls?.node||ls.node.nodeType===3;buttons.group.disabled=!editing||!(s.keys.length>1||ls?.node?.tag==='group');buttons.delete.disabled=!editing;buttons.insert.disabled=!ready||s.scope==='shared'||s.scope==='appearance';
 }
 const stop=designSession.subscribe(refresh,{immediate:true});
 return {refresh,destroy(){stop();strip.remove();foot.remove();}};
}
