import {validateBehavior,validateVisualStates,visualStateLabels} from './interaction-model.js';
/** Small task-first state editor; animation timeline remains an advanced tool. */
export function createInteractionStatePanel({getContext,setStates,setBehavior,preview,notice}){
 const root=document.createElement('section');root.className='visual-interaction-panel';
 root.innerHTML=`<p class="interaction-note">为当前对象设置悬停、按下、焦点和禁用外观；使用原有工具继续调整普通状态。</p>
 <label>编辑状态<select data-state-picker>${Object.entries(visualStateLabels).map(([key,value])=>`<option value="${key}">${value}</option>`).join('')}</select></label>
 <div class="interaction-property-fields">
  <label>文字颜色<input data-state-prop="color" type="text" placeholder="保留默认，例如 #ffffff"></label>
  <label>背景颜色<input data-state-prop="background-color" type="text" placeholder="例如 #373737"></label>
  <label>透明度<input data-state-prop="opacity" type="text" placeholder="例如 0.8"></label>
  <label>变换<input data-state-prop="transform" type="text" placeholder="例如 translateY(-4px)"></label>
  <label>阴影<input data-state-prop="box-shadow" type="text" placeholder="例如 0 8px 18px #0006"></label>
 </div>
 <div class="interaction-actions"><button type="button" data-preview-state>在画布预览状态</button><button type="button" data-clear-state>清除此状态</button></div>
 <hr><strong>点击行为</strong><p class="interaction-note">配置简单的显示/隐藏交互。原网页已有的 JavaScript 保持原样；复杂逻辑需要源代码编辑。</p>
 <label>目标 CSS 选择器<input data-behavior-target type="text" placeholder="例如 #menu"></label>
 <div class="interaction-actions"><button type="button" data-apply-behavior>点击后切换显示</button><button type="button" data-remove-behavior>移除行为</button></div>
 <p class="interaction-context" role="status"></p>`;
 const $=selector=>root.querySelector(selector);let state='hover',context=null,previewing=false,editingKey=null,pendingTarget=null;
 const fields=[...root.querySelectorAll('[data-state-prop]')];
 function render(){context=getContext();if(editingKey!==context?.key){editingKey=context?.key;pendingTarget=null;}root.dataset.enabled=String(!!context?.enabled);
  const value=context?.states?.[state]||{};
  for(const field of fields){field.disabled=!context?.enabled;if(field!==document.activeElement)field.value=value[field.dataset.stateProp]??'';}
  const target=$('[data-behavior-target]');target.disabled=!context?.enabled;
  if(target!==document.activeElement)target.value=pendingTarget??context?.behavior?.target??'';
  for(const button of root.querySelectorAll('button'))button.disabled=!context?.enabled;
  $('[data-preview-state]').textContent=previewing?'停止状态预览':'在画布预览状态';
  $('.interaction-context').textContent=context?.enabled?'当前对象 · 可撤销 · 导出后仍有效':'先在画布中选择一个可编辑对象';
 }
 $('[data-state-picker]').onchange=event=>{state=event.target.value;previewing=false;preview(null);render();};
 for(const field of fields)field.addEventListener('change',()=>{
  const ctx=getContext();if(!ctx?.enabled)return;const key=field.dataset.stateProp,value=field.value.trim();
  try{if(value&&typeof CSS!=='undefined'&&typeof CSS.supports==='function'&&!CSS.supports(key,value))throw Error('浏览器不接受此样式值');
   const next=structuredClone(ctx.states||{}),styles={...(next[state]||{})};if(value)styles[key]=value;else delete styles[key];
   if(Object.keys(styles).length)next[state]=styles;else delete next[state];validateVisualStates(next);setStates(next);render();
  }catch(error){notice(error.message);field.setAttribute('aria-invalid','true');}
 });
 $('[data-preview-state]').onclick=()=>{const ctx=getContext();if(!ctx?.enabled)return;previewing=!previewing;preview(previewing?state:null);render();};
 $('[data-clear-state]').onclick=()=>{const ctx=getContext();if(!ctx?.enabled)return;const next=structuredClone(ctx.states||{});delete next[state];setStates(next);previewing=false;preview(null);render();};
 $('[data-behavior-target]').addEventListener('input',event=>{pendingTarget=event.target.value;});
 $('[data-behavior-target]').addEventListener('change',event=>{pendingTarget=event.target.value;});
 $('[data-apply-behavior]').onclick=()=>{const target=(pendingTarget??$('[data-behavior-target]').value).trim();try{const behavior=validateBehavior({event:'click',action:'toggle-hidden',target});setBehavior(behavior);pendingTarget=null;render();}catch(error){notice(error.message);}};
 $('[data-remove-behavior]').onclick=()=>{if(!getContext()?.enabled)return;setBehavior(null);render();};
 render();return {element:root,render};
}
