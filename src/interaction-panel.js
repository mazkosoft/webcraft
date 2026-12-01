import {behaviorActions,behaviorTriggers,behaviorConditions,validateBehavior,validateVisualStates,visualStateLabels} from './interaction-model.js';
/** Small task-first state editor; animation timeline remains an advanced tool. */
export function createInteractionStatePanel({getContext,getTargets,setStates,setBehavior,preview,notice,openColor}){
 const root=document.createElement('section');root.className='visual-interaction-panel';
 root.innerHTML=`<p class="interaction-note">选择访客操作，再调整该操作时的外观。</p>
 <label>编辑状态<select data-state-picker>${Object.entries(visualStateLabels).map(([key,value])=>`<option value="${key}">${value}</option>`).join('')}</select></label>
 <div class="interaction-property-fields">
  <div class="state-color-field"><label for="state-color-value">文字颜色</label><div class="state-color-value"><input id="state-color-value" data-state-prop="color" type="text" placeholder="如 #ffffff"></div></div>
  <div class="state-color-field"><label for="state-bg-value">背景颜色</label><div class="state-color-value"><input id="state-bg-value" data-state-prop="background-color" type="text" placeholder="如 #373737"></div></div>
  <label>透明度<input data-state-prop="opacity" type="text" placeholder="例如 0.8"></label>
  <label>变换<input data-state-prop="transform" type="text" placeholder="例如 translateY(-4px)"></label>
  <label>阴影<input data-state-prop="box-shadow" type="text" placeholder="例如 0 8px 18px #0006"></label>
 </div>
 <label>外观过渡（毫秒）<input data-state-transition type="number" min="0" max="1500" step="10" placeholder="立即切换"></label>
 <div class="interaction-actions"><button type="button" data-preview-state>在画布预览状态</button><button type="button" data-clear-state>清除此状态</button></div>
 <hr><strong>触发与动作</strong><p class="interaction-note">选择访客操作和目标，可依次执行多个动作。</p><label>在何时触发<select data-behavior-trigger>${Object.entries(behaviorTriggers).map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join('')}</select></label>
 <label>目标图层<select data-behavior-layer></select></label>
 <details><summary>按 CSS 选择器指定</summary><label>目标 CSS 选择器<input data-behavior-target type="text" placeholder="例如 #menu"></label></details>
 <label>触发后 <select data-behavior-action><option value="toggle-hidden">切换显示</option><option value="show">显示</option><option value="hide">隐藏</option></select></label>
 <label>执行条件<select data-behavior-condition><option value="">每次点击</option>${Object.entries(behaviorConditions).map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join('')}</select></label>
 <div data-behavior-steps></div><button type="button" data-add-behavior-step>添加后续动作</button>
 <div class="interaction-actions"><button type="button" data-apply-behavior>应用动作</button><button type="button" data-remove-behavior>移除行为</button></div>
 <p class="interaction-context" role="status"></p>`;
 const $=selector=>root.querySelector(selector);let state='hover',context=null,previewing=false,editingKey=null,pendingTarget=null,draftAction=null,draftCondition=null,draftSteps=null,draftTrigger=null;
 const fields=[...root.querySelectorAll('[data-state-prop]')];
 const duration=$('[data-state-transition]');
 function render(){context=getContext();if(editingKey!==context?.key){editingKey=context?.key;if(previewing){previewing=false;preview(null);}pendingTarget=draftAction=draftCondition=draftSteps=draftTrigger=null;}root.dataset.enabled=String(!!context?.enabled);
  const value=context?.states?.[state]||{};
  for(const field of fields){field.disabled=!context?.enabled;if(field!==document.activeElement)field.value=value[field.dataset.stateProp]??'';}
  duration.disabled=!context?.enabled;if(duration!==document.activeElement)duration.value=context?.states?.transitionMs??'';
  for(const button of root.querySelectorAll('[data-state-color]'))button.style.setProperty('--state-color',value[button.dataset.stateColor]||'transparent');
  const target=$('[data-behavior-target]');target.disabled=!context?.enabled;
  const layer=$('[data-behavior-layer]'),targets=root.closest('.source-inspector[data-category=interaction],.professional-inspector[data-professional=interaction]')?getTargets():[];
  layer.disabled=!context?.enabled;
  const signature=JSON.stringify(targets);
  if(layer.dataset.signature!==signature){
   layer.dataset.signature=signature;
   layer.replaceChildren(new Option('选择图层…',''),...targets.map(({key,label})=>new Option(label,key)));
  }
  layer.value=pendingTarget??context?.behavior?.target??'';if(layer.selectedIndex<0)layer.selectedIndex=0;
  const trigger=$('[data-behavior-trigger]');trigger.disabled=!context?.enabled;if(trigger!==document.activeElement)trigger.value=draftTrigger??context?.behavior?.event??'click';
  const action=$('[data-behavior-action]');action.disabled=!context?.enabled;if(action!==document.activeElement)action.value=draftAction??context?.behavior?.action??'toggle-hidden';
  const condition=$('[data-behavior-condition]');condition.disabled=!context?.enabled;if(condition!==document.activeElement)condition.value=draftCondition??context?.behavior?.condition??'';
  if(target!==document.activeElement)target.value=pendingTarget??context?.behavior?.target??'';
  renderSteps(targets);
  for(const button of root.querySelectorAll('button'))button.disabled=!context?.enabled;
  $('[data-add-behavior-step]').disabled=!context?.enabled||(draftSteps??context?.behavior?.steps??[]).length>=7;
  $('[data-preview-state]').textContent=previewing?'停止状态预览':'在画布预览状态';
  $('.interaction-context').textContent=context?.enabled?'当前对象 · 可撤销 · 导出后仍有效':'先在画布中选择一个可编辑对象';
 }
 function renderSteps(targets){
  const host=$('[data-behavior-steps]'),steps=draftSteps??context?.behavior?.steps??[];
  const signature=JSON.stringify([steps,targets,context?.enabled]);
  if(host.dataset.signature===signature)return;
  host.dataset.signature=signature;host.replaceChildren();
  steps.forEach((step,index)=>{
   const group=document.createElement('fieldset'),legend=document.createElement('legend');
   legend.textContent='随后执行 '+(index+2);group.append(legend);
   const values=[['target','目标图层',[['','选择图层…'],...targets.map(({key,label})=>[key,label])]],
    ['action','动作',Object.entries(behaviorActions)],['condition','执行条件',[['','每次点击'],...Object.entries(behaviorConditions)]]];
   for(const [property,title,options] of values){
    const label=document.createElement('label'),select=document.createElement('select');
    label.textContent=title;
    select.dataset.stepField=property;
    const value=step[property]||'';
    if(value&&!options.some(([key])=>key===value))options.push([value,value]);
    select.replaceChildren(...options.map(([key,name])=>new Option(name,key)));
    select.value=value;select.disabled=!context?.enabled;
    select.onchange=()=>{
     draftSteps=(draftSteps??steps).map((item,i)=>{
      if(i!==index)return item;
      const next={...item,[property]:select.value};
      if(property==='condition'&&!select.value)delete next.condition;
      return next;
     });
    };
    label.append(select);group.append(label);
   }
   const remove=document.createElement('button');
   remove.type='button';remove.dataset.removeBehaviorStep=String(index);remove.textContent='移除此动作';
   remove.onclick=()=>{draftSteps=(draftSteps??steps).filter((_,i)=>i!==index);render();$('[data-add-behavior-step]').focus();};
   group.append(remove);host.append(group);
  });
 }
 $('[data-add-behavior-step]').onclick=()=>{
  draftSteps=[...(draftSteps??context?.behavior?.steps??[]),{action:'show',target:''}];render();
  $('[data-behavior-steps]').lastElementChild?.querySelector('select')?.focus();
 };
 $('[data-state-picker]').onchange=event=>{state=event.target.value;previewing=false;preview(null);render();};
 duration.onchange=()=>{
  const ctx=getContext();if(!ctx?.enabled)return;
  const next={...(ctx.states||{})},value=duration.valueAsNumber;
  if(duration.value==='')delete next.transitionMs;else next.transitionMs=value;
  try{validateVisualStates(next);duration.removeAttribute('aria-invalid');setStates(next);}catch(error){duration.setAttribute('aria-invalid','true');notice(error.message);}
 };
 for(const field of fields.filter(input=>['color','background-color'].includes(input.dataset.stateProp))){
  const button=document.createElement('button');button.type='button';button.className='state-color-button';button.dataset.stateColor=field.dataset.stateProp;
  button.setAttribute('aria-label','选择'+(field.dataset.stateProp==='color'?'文字':'背景')+'颜色');
  button.onclick=()=>{const key=getContext()?.key,active=state;if(!key)return;openColor?.(field.value,value=>{if(getContext()?.key!==key||state!==active)return;field.value=value;field.dispatchEvent(new Event('change',{bubbles:true}));});};
  field.before(button);
 }
 for(const field of fields)field.addEventListener('change',()=>{
  const ctx=getContext();if(!ctx?.enabled)return;const key=field.dataset.stateProp,value=field.value.trim();
  try{if(value&&typeof CSS!=='undefined'&&typeof CSS.supports==='function'&&!CSS.supports(key,value))throw Error('浏览器不接受此样式值');
   const next=structuredClone(ctx.states||{}),styles={...(next[state]||{})};if(value)styles[key]=value;else delete styles[key];
   if(Object.keys(styles).length)next[state]=styles;else delete next[state];validateVisualStates(next);field.removeAttribute('aria-invalid');setStates(next);render();
  }catch(error){notice(error.message);field.setAttribute('aria-invalid','true');}
 });
 $('[data-preview-state]').onclick=()=>{const ctx=getContext();if(!ctx?.enabled)return;previewing=!previewing;preview(previewing?state:null);render();};
 $('[data-clear-state]').onclick=()=>{const ctx=getContext();if(!ctx?.enabled)return;const next=structuredClone(ctx.states||{});delete next[state];setStates(next);previewing=false;preview(null);render();};
 $('[data-behavior-trigger]').onchange=event=>{draftTrigger=event.target.value;};
 $('[data-behavior-action]').onchange=event=>{draftAction=event.target.value;};
 $('[data-behavior-condition]').onchange=event=>{draftCondition=event.target.value;};
 $('[data-behavior-layer]').onchange=event=>{pendingTarget=event.target.value;render();};
 $('[data-behavior-target]').addEventListener('input',event=>{pendingTarget=event.target.value;});
 $('[data-behavior-target]').addEventListener('change',event=>{pendingTarget=event.target.value;});
 $('[data-apply-behavior]').onclick=()=>{const target=(pendingTarget??$('[data-behavior-target]').value).trim();try{if(target===getContext()?.key)throw Error('请选择其他图层作为目标');const condition=$('[data-behavior-condition]').value;
  const steps=draftSteps??context?.behavior?.steps??[];
  if(steps.some(step=>step.target===context?.key))throw Error('请选择其他图层作为目标');
  const behavior=validateBehavior({event:$('[data-behavior-trigger]').value,action:$('[data-behavior-action]').value,target,...(condition?{condition}:{}),...(steps.length?{steps}:{})});setBehavior(behavior);pendingTarget=draftAction=draftCondition=draftSteps=draftTrigger=null;render();}catch(error){notice(error.message);}};
 $('[data-remove-behavior]').onclick=()=>{if(!getContext()?.enabled)return;setBehavior(null);pendingTarget=draftAction=draftCondition=draftSteps=draftTrigger=null;render();};
 function stopPreview(){if(!previewing)return;previewing=false;preview(null);render();}
 render();return {element:root,render,stopPreview,get activeAppearance(){return previewing?visualStateLabels[state]:null;},get activeColor(){return previewing?getContext()?.states?.[state]?.['background-color']:null;},editPaint(){if(previewing)$('[data-state-color=background-color]').click();}};
}
