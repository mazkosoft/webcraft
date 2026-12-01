import {icon} from './icons.js';
export function installChoices(root){
 const document=root.ownerDocument;const labels={none:'无',solid:'纯色',gradient:'渐变',linear:'线性',radial:'径向',fill:'填充',stroke:'描边',butt:'平头',round:'圆角',square:'方头',miter:'尖角',bevel:'斜角',dashed:'虚线',dotted:'点线',custom:'自定',desktop:'桌面',tablet:'平板',mobile:'手机',landscape:'横屏',left:'左对齐',center:'居中',right:'右对齐',normal:'正常',load:'进入',hover:'悬停',click:'点击',scroll:'滚入'};
 const selector='.source-inspector select,.professional-inspector select,.gradient-container select,#canvas-device';
 const enhanced=new Map();
 let queued=false,destroyed=false;
 function restore(select,state){
  state.group.remove();select.classList.remove('choice-native');
  for(const [name,value] of state.original){if(value===null)select.removeAttribute(name);else select.setAttribute(name,value);}
  select.closest('label')?.classList.remove('wide-choices');enhanced.delete(select);
 }
 function refresh(){
  if(destroyed)return;queued=false;
  const candidates=new Set([...root.querySelectorAll(selector)].filter(select=>!select.matches('[data-size-constraint], [data-css=border-style]')));
  for(const [select,state] of enhanced){if(!candidates.has(select)||select.options.length>6||!select.options.length||select.id==='source-image')restore(select,state);}
  for(const select of candidates){
   if(select.options.length>6||!select.options.length||select.id==='source-image')continue;
   let state=enhanced.get(select);
   if(!state){
    const group=document.createElement('div');group.className='choice-buttons';group.setAttribute('role','group');
    state={group,original:['tabindex','aria-hidden'].map(name=>[name,select.getAttribute(name)])};enhanced.set(select,state);
    select.after(group);select.classList.add('choice-native');select.tabIndex=-1;select.setAttribute('aria-hidden','true');
   }
   const {group}=state;
   if(select.nextElementSibling!==group)select.after(group);
   const label=select.getAttribute('aria-label')||select.closest('label')?.childNodes[0]?.textContent||'选项';
   if(group.getAttribute('aria-label')!==label)group.setAttribute('aria-label',label);
   const options=[...select.options],signature=JSON.stringify(options.map(o=>[o.value,o.textContent]));
   if(group.dataset.signature!==signature){
    select.closest('label')?.classList.toggle('wide-choices',options.length>=4);group.dataset.signature=signature;group.replaceChildren();
    for(const option of options){
     const b=document.createElement('button');b.type='button';b.dataset.value=option.value;
     b.textContent=option.value===''?'默认':(option.textContent===option.value||/vector-(fill|stroke)-type/.test(select.id)||select.id==='gradient-target'||select.hasAttribute('data-grad-type'))?(labels[option.value]||option.textContent):option.textContent;
     b.title=option.textContent;
     if(select.dataset.css==='text-align'&&['left','center','right'].includes(option.value)){
      const name=b.textContent;const caption=document.createElement('span');caption.textContent=name;
      b.dataset.paragraphIcon='';b.setAttribute('aria-label',name);
      b.innerHTML=icon('paragraph-'+option.value,15);b.append(caption);
     }
     b.onclick=()=>{
      const current=select.options[options.indexOf(option)];
      if(select.matches(':disabled')||!current||current.value!==b.dataset.value||current.matches(':disabled')){refresh();return;}
      select.selectedIndex=options.indexOf(option);select.dispatchEvent(new Event('change',{bubbles:true}));refresh();
     };group.append(b);
    }
   }
   [...group.children].forEach((button,index)=>{
    const disabled=select.matches(':disabled')||!!options[index]?.matches(':disabled');
    if(button.disabled!==disabled)button.disabled=disabled;
    const pressed=String(select.selectedIndex===index);if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed);
   });
   group.classList.toggle('single-choice',options.length===1);
  }
 }
 function schedule(){if(!queued&&!destroyed){queued=true;queueMicrotask(refresh);}}
 const observer=new MutationObserver(schedule);
 observer.observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['disabled','selected','value','label','data-raw-css-value']});
 root.addEventListener('change',schedule);refresh();
 return {refresh,destroy(){destroyed=true;observer.disconnect();root.removeEventListener('change',schedule);for(const [select,state] of enhanced)restore(select,state);}};
}
export function inspectorModules(root,modules){const document=root.ownerDocument;
 const key='studio-parameter-modules',defaults=modules.map(m=>m.id);let saved={};try{saved=JSON.parse(localStorage.getItem(key)||'{}')||{};}catch{}const elements=new Map();let dragging=null,promoted=null;
 function save(){try{localStorage.setItem(key,JSON.stringify({order:[...root.childNodes].map(el=>el===promoted?.home?promoted.id:(el===promoted?.element||promoted&&el.dataset?.modulePlaceholder===promoted.id)?null:el.dataset?.module||el.dataset?.modulePlaceholder).filter(Boolean),closed:[...elements].filter(([,el])=>!el.open).map(([id])=>id)}));}catch{}}
 const reset=document.createElement('button');reset.className='module-reset';reset.textContent='恢复参数排列';reset.onclick=()=>{for(const id of defaults){const el=elements.get(id);const home=promoted?.id===id?promoted.home:el.parentElement===root?el:[...root.children].find(n=>n.dataset.modulePlaceholder===id);if(home)root.insertBefore(home,reset);}save();};
 for(const module of modules){const details=document.createElement('details');details.className='parameter-module';details.dataset.module=module.id;details.open=Array.isArray(saved.closed)?!saved.closed.includes(module.id):module.open??['transform','type','paint','svgpaint'].includes(module.id);const header=document.createElement('summary');header.draggable=true;header.innerHTML='<span class="module-grip" title="拖动排列参数分类"><svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor"><circle cx="5" cy="4" r="1"/><circle cx="11" cy="4" r="1"/><circle cx="5" cy="8" r="1"/><circle cx="11" cy="8" r="1"/><circle cx="5" cy="12" r="1"/><circle cx="11" cy="12" r="1"/></svg></span><span></span><button type="button" data-module-up aria-label="上移参数分类"><svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor"><path d="M4 9l4-4 4 4"/></svg></button><button type="button" data-module-down aria-label="下移参数分类"><svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor"><path d="M4 6l4 4 4-4"/></svg></button>';header.children[1].textContent=module.title;const content=document.createElement('div');content.className='parameter-module-content';content.append(module.element);if(module.reset){module.reset.textContent='重置';module.reset.title='恢复此分类默认值';module.reset.classList.add('module-reset-action');module.reset.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();});header.insertBefore(module.reset,header.querySelector('[data-module-up]'));}details.append(header,content);root.append(details);elements.set(module.id,details);details.hidden=module.element.hidden;const observer=new MutationObserver(()=>details.hidden=module.element.hidden);observer.observe(module.element,{attributes:true,attributeFilter:['hidden']});module.observer=observer;header.querySelector('[data-module-up]').onclick=e=>{e.preventDefault();e.stopPropagation();let prev=details.previousElementSibling;while(prev&&(prev.hidden||prev.classList.contains('category-excluded')||!prev.dataset.module))prev=prev.previousElementSibling;if(details.parentElement===root&&prev?.dataset.module)root.insertBefore(details,prev);save();};header.querySelector('[data-module-down]').onclick=e=>{e.preventDefault();e.stopPropagation();let next=details.nextElementSibling;while(next&&(next.hidden||next.classList.contains('category-excluded')||!next.dataset.module))next=next.nextElementSibling;if(details.parentElement===root&&next?.dataset.module)root.insertBefore(next,details);save();};details.addEventListener('toggle',save);header.ondragstart=e=>{if(details.parentElement!==root||promoted?.element===details){e.preventDefault();return;}dragging=details;e.dataTransfer.setData('text/studio-parameter',module.id);e.dataTransfer.effectAllowed='move';};details.ondragover=e=>{if(!dragging||dragging===details||details.parentElement!==root)return;e.preventDefault();details.classList.add('module-drop');};details.ondragleave=()=>details.classList.remove('module-drop');details.ondrop=e=>{if(!dragging||details.parentElement!==root)return;e.preventDefault();details.classList.remove('module-drop');root.insertBefore(dragging,details);save();};header.ondragend=()=>{dragging=null;for(const d of elements.values())d.classList.remove('module-drop');};}
 root.append(reset);for(const id of saved.order||[])if(elements.has(id))root.insertBefore(elements.get(id),reset);
 // Contextual priority does not overwrite the user's saved module order.
 function prioritize(id,before){
  const element=elements.get(id),target=elements.get(before);
  if(promoted?.element===element&&promoted?.target===target)return;
  if(promoted){
   const {home,element:previous,id:previousId}=promoted;
   const current=previous.parentElement===root?previous:[...root.children].find(n=>n.dataset.modulePlaceholder===previousId);
   if(current&&home.parentNode===root)home.before(current);
   home.remove();promoted=null;
  }
  if(!element||!target||element.parentElement!==root||target.parentElement!==root)return;
  const home=document.createComment('module home');element.before(home);
  promoted={id,home,element,target};target.before(element);
 }
 return {prioritize,destroy(){prioritize();for(const module of modules)module.observer.disconnect();}};
}
