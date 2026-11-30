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
 more.textContent='对齐';more.title='打开对齐工具';more.setAttribute('aria-pressed','false');
 actions.append(more);bar.append(actions);
 const command=document.createElement('button');command.type='button';command.id='studio-command-trigger';
 command.textContent='查找操作 · Ctrl+K';help?.append(command);
 const focus=document.createElement('button');focus.type='button';focus.id='studio-focus-canvas';
 focus.textContent='只显示画布 · Alt+Shift+F';focus.setAttribute('aria-pressed','false');view?.append(focus);
 const focusChanged=event=>{focus.setAttribute('aria-pressed',String(!!event.detail?.active));};
 root.addEventListener('studio:focus-change',focusChanged);
 const onCategory=event=>{
  const button=event.target.closest('[data-category]');
  if(button?.closest('.inspector-category-tabs'))showPanel('properties');
 };
 root.addEventListener('click',onCategory);
 command.onclick=()=>openCommands();
 focus.onclick=()=>{const active=focus.getAttribute('aria-pressed')!=='true';focusCanvas(active);};
 more.onclick=()=>{
  const active=root.classList.toggle('design-show-advanced');
  more.setAttribute('aria-pressed',String(active));
 };
 return{
  updateSelection(){},updateCount(){},
  destroy(){root.removeEventListener('studio:focus-change',focusChanged);root.removeEventListener('click',onCategory);actions.remove();command.remove();focus.remove();root.classList.remove('design-show-advanced');}
 };
}
