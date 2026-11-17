/**
 * A single designer options bar. The canvas/selection data comes from
 * context-properties.js; never create a competing set of inspector tabs.
 */
export function installDesignWorkflow(root,{showPanel,openCommands,focusCanvas}){
 const bar=root.querySelector('.context-quickbar');
 if(!bar)throw new Error('当前对象属性栏不存在，不能创建重复的设计导航');
 const actions=document.createElement('div');
 actions.className='studio-workflow-actions';
 actions.setAttribute('role','group');
 actions.setAttribute('aria-label','工作区操作');
 actions.innerHTML=`
  <button type="button" id="studio-command-trigger" title="搜索工具、文件和操作 (Ctrl+K)" aria-label="搜索操作，Ctrl+K">⌕ <span>命令</span><kbd>Ctrl K</kbd></button>
  <button type="button" id="studio-more-tools" title="显示或隐藏第二行对齐与高级变换工具" aria-pressed="false">对齐工具</button>
  <button type="button" id="studio-focus-canvas" title="只显示画布 (Alt+Shift+F)" aria-pressed="false">专注</button>`;
 bar.append(actions);
 const focus=actions.querySelector('#studio-focus-canvas'),more=actions.querySelector('#studio-more-tools');
 const focusChanged=event=>{focus.setAttribute('aria-pressed',String(!!event.detail?.active));};
 root.addEventListener('studio:focus-change',focusChanged);
 const onCategory=event=>{
  const button=event.target.closest('[data-category]');
  if(button?.closest('.inspector-category-tabs'))showPanel('properties');
 };
 root.addEventListener('click',onCategory);
 actions.querySelector('#studio-command-trigger').onclick=()=>openCommands();
 focus.onclick=()=>{const active=focus.getAttribute('aria-pressed')!=='true';focusCanvas(active);};
 more.onclick=()=>{
  const active=root.classList.toggle('design-show-advanced');
  more.setAttribute('aria-pressed',String(active));
 };
 return{
  updateSelection(){},updateCount(){},
  destroy(){root.removeEventListener('studio:focus-change',focusChanged);root.removeEventListener('click',onCategory);actions.remove();root.classList.remove('design-show-advanced');}
 };
}
