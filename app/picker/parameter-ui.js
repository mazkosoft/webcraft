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
  const candidates=new Set([...root.querySelectorAll(selector)].filter(select=>!select.matches('[data-size-constraint], [data-css=border-style], [data-native-format]')));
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
     // The actual vector line-style choice remains the original select's command.
     // A visual line sample is the compact form of the same accessible option.
     if(select.id==='vector-line-style'){
      const name=b.textContent;const caption=document.createElement('span');caption.textContent=name;
      const samples={solid:'<path d="M2 8h20"/>',dashed:'<path d="M2 8h20" stroke-dasharray="5 3"/>',dotted:'<path d="M2 8h20" stroke-dasharray=".5 4" stroke-linecap="round"/>',custom:'<path d="M2 8h5m3 0h2m3 0h7"/>'};
      if(samples[option.value]){b.dataset.vectorLineSample=option.value;b.setAttribute('aria-label',name);b.innerHTML='<svg viewBox="0 0 24 16" width="24" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">'+samples[option.value]+'</svg>';b.append(caption);}
     }
     if(select.dataset.css==='text-align'&&['left','center','right'].includes(option.value)){
      const name=b.textContent;const caption=document.createElement('span');caption.textContent=name;
      b.dataset.paragraphIcon='';b.setAttribute('aria-label',name);
      b.innerHTML=icon('paragraph-'+option.value,15);b.append(caption);
     }
     if(select.hasAttribute('data-grad-type')){
      const shapes={none:'<rect x="2" y="2" width="16" height="12" rx="1" fill="none" stroke="currentColor"/><path d="M3 13L17 3" stroke="currentColor"/>',linear:'<rect x="2" y="2" width="16" height="12" rx="1" fill="currentColor"/><path d="M4 2v12M8 2v12M12 2v12" stroke="#262626" stroke-opacity=".8"/>',radial:'<rect x="2" y="2" width="16" height="12" rx="1" fill="none" stroke="currentColor"/><circle cx="10" cy="8" r="5" fill="none" stroke="currentColor"/><circle cx="10" cy="8" r="2" fill="currentColor"/>'};
      if(shapes[option.value]){b.dataset.gradientMode=option.value;b.setAttribute('aria-label',b.textContent);b.innerHTML='<svg viewBox="0 0 20 16" aria-hidden="true">'+shapes[option.value]+'</svg>';}
     }
     if(select.dataset.css==='text-decoration'){
      const symbols={none:'A',underline:'U','line-through':'S',overline:'O'};
      if(symbols[option.value]){b.setAttribute('aria-label',b.textContent);b.dataset.decorationIcon=option.value;b.textContent=symbols[option.value];b.style.textDecoration=option.value;}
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
// Semantic numeric rows used by paint and both live shadow editors. Values
// and unit labels are separate, and the unit never replaces the exact input.
export function parameterSurface(input){
 if(input?.matches('input[type=number],input[type=text],select'))input.classList.add('wc-field-surface');
 return input;
}
// V10 v4N: one outline owns the exact value and its unit. Callers
// supply the real input; the unit may be the existing exact-CSS button.
export function numberSurface(input,unit){
 if(input.parentElement?.classList.contains('v4-number'))return input.parentElement;
 const box=input.ownerDocument.createElement('span');box.className='v4-number';
 input.before(box);box.append(parameterSurface(input));if(unit)box.append(unit);return box;
}
/** One editable field, with a native preset menu at the end of its outline.
 * A preset is a command on the original input, not another data model.
 * Values are explicit authored units; arbitrary values remain editable.
 */
export function valueMenu(surface,choices,{label,onChoose}){
 const document=surface.ownerDocument,menu=document.createElement('select');
 menu.className='wc-value-menu';menu.dataset.nativeFormat='';menu.setAttribute('aria-label',label);menu.title=label;
 const custom=document.createElement('option');custom.value='__custom';custom.textContent='当前值 / 自定';menu.append(custom);
 for(const [value,text] of choices){const option=document.createElement('option');option.value=value;option.textContent=text;menu.append(option);}
 surface.classList.add('wc-value-combo');surface.append(menu);
 const sync=(raw,disabled=false)=>{menu.disabled=disabled;menu.value=[...menu.options].some(option=>option.value===String(raw))?String(raw):'__custom';};
 menu.addEventListener('change',event=>{event.stopPropagation();if(menu.disabled||menu.value==='__custom')return;onChoose(menu.value);});
 return {menu,sync};
}
// Present the first authored family, not an assertion of installed/resolved font.
// Preserve the original stack and all CSS expressions in the actual input.
export function primaryFontCaption(raw){
 const value=String(raw??'').trim();if(!value)return '';
 const quoted=/^(["'])([^"'\\]+)\1(?:\s*,|\s*$)/.exec(value);
 if(quoted)return quoted[2];
 const plain=/^([^,()"'\\]+)(?:,|$)/.exec(value);
 return plain?plain[1].trim():value;
}
export function fontFamilyCaption(input,surface){
 const caption=input.ownerDocument.createElement('span');caption.className='wc-font-caption';caption.setAttribute('aria-hidden','true');input.after(caption);surface.classList.add('wc-font-family-surface');
 const sync=raw=>{const value=String(raw??'');caption.textContent=primaryFontCaption(value);surface.classList.toggle('has-font-caption',!!caption.textContent);input.title=value||'继承原有样式';};
 input.addEventListener('input',()=>sync(input.value));return sync;
}
// A compact value is sized for its literal string, never converted to a new unit.
export function presetFieldWidth(raw,wide=false){
 const value=String(raw??'').trim();if(wide||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[a-z%]+)?$/i.test(value))return 148;
 return Math.max(68,Math.min(148,36+value.length*8));
}
const sliderFields=new WeakMap(),fieldSliders=new WeakMap();
export const exactForSlider=slider=>sliderFields.get(slider)?.input;
export function syncValueTrack(input){
 const model=fieldSliders.get(input);if(!model)return;
 const {range,min,max}=model;if(input.ownerDocument.activeElement===range&&range.closest('.is-scrubbing'))return;
 const n=input.valueAsNumber;
 range.min=Number.isFinite(n)?Math.min(n,min):min;range.max=Number.isFinite(n)?Math.max(n,max):max;
 range.disabled=input.disabled||!Number.isFinite(n);range.value=Number.isFinite(n)?String(n):String(min);
}
// V10 fxRange / v6-line: caption, active track, exact field, in that order.
// Only the existing exact field writes the model. A track's practical range
// never changes which values may be entered in that field.
export function valueTrack(label,input,{min=0,max=100,caption,step=1}={}){
 const existing=fieldSliders.get(input);if(existing)return existing.range;
 const doc=input.ownerDocument,range=doc.createElement('input');range.type='range';range.className='wc-v10-range';range.step=String(step);
 range.setAttribute('aria-label',(caption||input.getAttribute('aria-label')||label.querySelector('.wc-parameter-name')?.textContent||'数值')+' · 滑杆');
 const box=input.closest('.v4-number');(box||input).before(range);label.classList.add('wc-v10-track-row','fx-row');
 const model={input,range,min,max};sliderFields.set(range,model);fieldSliders.set(input,model);
 input.addEventListener('input',()=>syncValueTrack(input));input.addEventListener('change',()=>syncValueTrack(input));syncValueTrack(input);return range;
}
export function parameterRow(doc, caption, input, unit='', track=null){
 const label=doc.createElement('label');label.className='wc-parameter-row';
 const name=doc.createElement('span');name.className='wc-parameter-name';name.textContent=caption;
 label.append(name,parameterSurface(input));
 if(input.type==='number'){
  const suffix=doc.createElement('span');suffix.className='wc-parameter-unit';suffix.textContent=unit;
  numberSurface(input,unit?suffix:null);if(track)valueTrack(label,input,{caption,...track});
 }
 return label;
}
export function inspectorModules(root,modules){const document=root.ownerDocument;
 const key='studio-parameter-modules',defaults=modules.map(m=>m.id);let saved={};try{saved=JSON.parse(localStorage.getItem(key)||'{}')||{};}catch{}const elements=new Map();let dragging=null,promoted=null;
 function save(){try{localStorage.setItem(key,JSON.stringify({order:[...root.childNodes].map(el=>el===promoted?.home?promoted.id:(el===promoted?.element||promoted&&el.dataset?.modulePlaceholder===promoted.id)?null:el.dataset?.module||el.dataset?.modulePlaceholder).filter(Boolean),closed:[...elements].filter(([,el])=>el.dataset.windowOriginalOpen==='false'||!el.open).map(([id])=>id),userDisclosure:Object.fromEntries([...elements].filter(([,el])=>el.dataset.userDisclosure).map(([id,el])=>[id,el.dataset.userDisclosure]))}));}catch{}}
 const reset=document.createElement('button');reset.className='module-reset';reset.textContent='恢复参数排列';reset.onclick=()=>{for(const id of defaults){const el=elements.get(id);const home=promoted?.id===id?promoted.home:el.parentElement===root?el:[...root.children].find(n=>n.dataset.modulePlaceholder===id);if(home)root.insertBefore(home,reset);}save();};
 for(const module of modules){const details=document.createElement('details');details.className='parameter-module';details.dataset.module=module.id;if(['open','closed'].includes(saved.userDisclosure?.[module.id]))details.dataset.userDisclosure=saved.userDisclosure[module.id];details.open=Array.isArray(saved.closed)?!saved.closed.includes(module.id):module.open??['transform','type','paint','svgpaint'].includes(module.id);const header=document.createElement('summary');header.draggable=true;header.innerHTML='<span class="module-grip" title="拖动排列参数分类"><svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor"><circle cx="5" cy="4" r="1"/><circle cx="11" cy="4" r="1"/><circle cx="5" cy="8" r="1"/><circle cx="11" cy="8" r="1"/><circle cx="5" cy="12" r="1"/><circle cx="11" cy="12" r="1"/></svg></span><span></span><button type="button" data-module-up aria-label="上移参数分类"><svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor"><path d="M4 9l4-4 4 4"/></svg></button><button type="button" data-module-down aria-label="下移参数分类"><svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor"><path d="M4 6l4 4 4-4"/></svg></button>';header.children[1].className='wc-module-caption';header.children[1].textContent=module.title;const content=document.createElement('div');content.className='parameter-module-content';content.append(module.element);if(module.reset){module.reset.textContent='重置';module.reset.title='恢复此分类默认值';module.reset.classList.add('module-reset-action');module.reset.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();});header.insertBefore(module.reset,header.querySelector('[data-module-up]'));}details.append(header,content);root.append(details);elements.set(module.id,details);details.hidden=module.element.hidden;const observer=new MutationObserver(()=>details.hidden=module.element.hidden);observer.observe(module.element,{attributes:true,attributeFilter:['hidden']});module.observer=observer;header.querySelector('[data-module-up]').onclick=e=>{e.preventDefault();e.stopPropagation();let prev=details.previousElementSibling;while(prev&&(prev.hidden||prev.classList.contains('category-excluded')||!prev.dataset.module))prev=prev.previousElementSibling;if(details.parentElement===root&&prev?.dataset.module)root.insertBefore(details,prev);save();};header.querySelector('[data-module-down]').onclick=e=>{e.preventDefault();e.stopPropagation();let next=details.nextElementSibling;while(next&&(next.hidden||next.classList.contains('category-excluded')||!next.dataset.module))next=next.nextElementSibling;if(details.parentElement===root&&next?.dataset.module)root.insertBefore(next,details);save();};header.addEventListener('click',event=>{if(event.defaultPrevented||event.target.closest('button,input,select,a'))return;details.dataset.userDisclosure=details.open?'closed':'open';});details.addEventListener('toggle',save);header.ondragstart=e=>{if(details.parentElement!==root||promoted?.element===details){e.preventDefault();return;}dragging=details;e.dataTransfer.setData('text/studio-parameter',module.id);e.dataTransfer.effectAllowed='move';};details.ondragover=e=>{if(!dragging||dragging===details||details.parentElement!==root)return;e.preventDefault();details.classList.add('module-drop');};details.ondragleave=()=>details.classList.remove('module-drop');details.ondrop=e=>{if(!dragging||details.parentElement!==root)return;e.preventDefault();details.classList.remove('module-drop');root.insertBefore(dragging,details);save();};header.ondragend=()=>{dragging=null;for(const d of elements.values())d.classList.remove('module-drop');};}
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
