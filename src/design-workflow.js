import {mountFixedOptions,mountPageNavigator} from './workspace-ui-v3.js';
/**
 * A single designer options bar. The canvas/selection data comes from
 * context-properties.js; never create a competing set of inspector tabs.
 */
export function installDesignWorkflow(root,{showPanel,openCommands,focusCanvas}){
 const bar=root.querySelector('.context-quickbar'),help=root.querySelector('[data-guide-menu] + .ws-window-list'),view=root.querySelector('.workbench-options-list');
 if(!bar)throw new Error('当前对象属性栏不存在，不能创建重复的设计导航');
 const actions=document.createElement('div');
 actions.className='studio-workflow-actions';
 actions.setAttribute('role','group');
 actions.setAttribute('aria-label','工作区操作');
 const more=document.createElement('button');more.type='button';more.id='studio-more-tools';
 more.textContent='工具选项';more.setAttribute('aria-label','工具选项');more.title='对齐基准、精确分布与当前工具参数';more.setAttribute('aria-pressed','false');
 actions.append(more);bar.append(actions);
 const fixed=mountFixedOptions(root,bar,openCommands);
 const pageNavigator=mountPageNavigator(root.querySelector('#source-entry'));
 const advanced=root.querySelector('.context-toolbar');
 advanced.setAttribute('popover','auto');
 // Tie the invoker to the native popover so a second pointer click does not
 // light-dismiss it on pointerdown and then inadvertently open it again.
 more.popoverTargetElement=advanced;
 more.popoverTargetAction='toggle';
 more.addEventListener('click',event=>{if(advanced.inert)event.preventDefault();});
 advanced.addEventListener('toggle',()=>{
  const open=advanced.matches(':popover-open');
  root.classList.toggle('design-show-advanced',open);
  more.setAttribute('aria-pressed',String(open));
  if(!open)return;
  const rect=more.getBoundingClientRect();
  advanced.style.left=Math.max(8,Math.min(rect.right-advanced.offsetWidth,innerWidth-advanced.offsetWidth-8))+'px';
  advanced.style.top=rect.bottom+5+'px';
 });
 const preset=document.createElement('select');preset.className='v3-workspace-preset';preset.setAttribute('aria-label','切换工作区');preset.innerHTML='<option value="">工作区</option><option value="design">设计</option><option value="animation">动画</option><option value="compact">专注画布</option>';preset.onchange=()=>{const original=root.querySelector('select[aria-label="工作区预设"]');if(original&&preset.value){original.value=preset.value;original.dispatchEvent(new Event('change',{bubbles:true}));}preset.value='';};
 const modebar=root.querySelector('.studio-modebar');if(modebar)modebar.append(preset);
 const command=document.createElement('button');command.type='button';command.id='studio-command-trigger';
 command.textContent='查找操作 · Ctrl+K';help?.append(command);
 const focus=document.createElement('button');focus.type='button';focus.id='studio-focus-canvas';
 focus.textContent='只显示画布 · Alt+Shift+F';focus.setAttribute('aria-pressed','false');view?.append(focus);
 const focusChanged=event=>{focus.setAttribute('aria-pressed',String(!!event.detail?.active));};
 root.addEventListener('studio:focus-change',focusChanged);
 const onCategory=event=>{
  const button=event.target.closest('[data-category]');
  if(button?.closest('.inspector-category-tabs,.inspector-professional-rail'))showPanel('properties');
 };
 root.addEventListener('click',onCategory);
 command.onclick=()=>openCommands();
 focus.onclick=()=>{const active=focus.getAttribute('aria-pressed')!=='true';focusCanvas(active);};
 return{
  updateSelection(){fixed.refresh();pageNavigator.refresh();},updateCount(){fixed.refresh();pageNavigator.refresh();},
  destroy(){fixed.destroy();pageNavigator.destroy();if(advanced.matches(':popover-open'))advanced.hidePopover();advanced.removeAttribute('popover');root.removeEventListener('studio:focus-change',focusChanged);root.removeEventListener('click',onCategory);actions.remove();preset.remove();command.remove();focus.remove();root.classList.remove('design-show-advanced');}
 };
}
