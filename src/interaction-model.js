import {validateCSSMap} from './structural-model.js';
export const visualStates=['hover','pressed','focus','disabled'];
export const visualStateLabels={hover:'悬停',pressed:'按下',focus:'键盘聚焦',disabled:'禁用'};
export function validateVisualStates(states){
 if(!states||typeof states!=='object'||Array.isArray(states))throw Error('交互状态无效');
 for(const [state,css]of Object.entries(states)){
  if(state==='transitionMs'){
   if(!Number.isInteger(css)||css<0||css>1500)throw Error('状态过渡须为 0–1500 毫秒');
   continue;
  }
  if(!visualStates.includes(state))throw Error('不支持的交互状态：'+state);
  validateCSSMap(css);
 }return states;
}
export const behaviorActions={'toggle-hidden':'切换显示','show':'显示','hide':'隐藏'};
export const behaviorTriggers={click:'点击',focus:'获得焦点'};
export const behaviorConditions={visible:'目标当前显示',hidden:'目标当前隐藏'};
export const behaviorSteps=behavior=>behavior?[behavior,...(behavior.steps||[])]:[];
function validateBehaviorStep(step){
 if(!step||typeof step!=='object'||Array.isArray(step)||!Object.hasOwn(behaviorActions,step.action)||
  typeof step.target!=='string'||step.target.length>300||/[^\x20-\x7e]/.test(step.target))
  throw Error('当前只支持点击显示、隐藏或切换指定对象');
 if(!step.target.trim()||/^(?:@text\/|javascript:|data:)/i.test(step.target))throw Error('交互目标无效');
 if(step.condition!==undefined&&!Object.hasOwn(behaviorConditions,step.condition))throw Error('不支持的执行条件');
}
export function validateBehavior(behavior){
 if(!behavior||typeof behavior!=='object'||Array.isArray(behavior)||
  Object.keys(behavior).some(k=>!['event','action','target','condition','steps'].includes(k)))throw Error('交互行为无效');
 if(!Object.hasOwn(behaviorTriggers,behavior.event))throw Error('当前只支持点击或获得焦点触发');
 validateBehaviorStep(behavior);
 if(behavior.steps!==undefined){
  if(!Array.isArray(behavior.steps)||behavior.steps.length>7)throw Error('一次触发最多执行 8 个动作');
  for(const step of behavior.steps){
   validateBehaviorStep(step);
   if(Object.keys(step).some(key=>!['action','target','condition'].includes(key)))throw Error('后续动作字段无效');
  }
 }
 return behavior;
}

/** Self-contained behavior interpreter shared by the editing iframe and exported webpages. */
export function runVisibilityActions(source,event,actions,flag,beforeChange,afterChange,displayOverrides=new WeakMap()){
 if(actions.some(({target})=>!target||target===source||source.contains(target)))return null;
 if(event.type==='click'&&source.closest('a[href]'))event.preventDefault();
 let expanded=null;
 for(const [index,{step,target}] of actions.entries()){
  const computed=getComputedStyle(target);
  const wasHidden=target.hidden||computed.display==='none'||computed.visibility==='hidden';
  if(step.condition&&(step.condition==='hidden')!==wasHidden)continue;
  const hidden=step.action==='hide'||step.action==='toggle-hidden'&&!wasHidden;
  beforeChange?.(target);
  target.toggleAttribute('hidden',hidden);
  if(hidden){
   target.setAttribute(flag,'true');
   let override=displayOverrides.get(target);
   if(!override){
    let prior=null;
    override={
     hide(){
      if(!target.style||getComputedStyle(target).display==='none')return;
      // The scoped marker covers ordinary author CSS. Only supersede an
      // inline/stronger declaration if this particular target still paints.
      prior={raw:target.getAttribute('style'),value:target.style.getPropertyValue('display'),
       priority:target.style.getPropertyPriority('display')};
      target.style.setProperty('display','none','important');
      prior.owned=target.getAttribute('style');
     },
     restore(){
      if(!prior)return;
      if(target.getAttribute('style')===prior.owned){
       if(prior.raw===null)target.removeAttribute('style');else target.setAttribute('style',prior.raw);
      }else if(target.style.getPropertyValue('display')==='none'&&target.style.getPropertyPriority('display')==='important'){
       if(prior.value)target.style.setProperty('display',prior.value,prior.priority);else target.style.removeProperty('display');
      }
      prior=null;
     }
    };
    displayOverrides.set(target,override);
   }
   override.hide();
  }else{
   target.removeAttribute(flag);
   displayOverrides.get(target)?.restore();
   displayOverrides.delete(target);
  }
  afterChange?.(target);
  if(index===0){
   const after=getComputedStyle(target);
   expanded=String(!hidden&&after.display!=='none'&&after.visibility!=='hidden');
   source.setAttribute('aria-expanded',expanded);
  }
 }
 return expanded;
}
/** Build pure CSS state rules: preview attributes work on the canvas, pseudo-classes work after export. */
export function stateCSS(ownerId,states){
 validateVisualStates(states);return renderVisualStateCSS(ownerId,states);
}
// Serialized into the canvas and used directly for strict static output.
export function renderVisualStateCSS(ownerId,states){
 const rules=[];
 const attribute='[data-studio-state-owner="'+ownerId+'"]';
 const pseudo={hover:':hover',pressed:':active',focus:':focus-visible',disabled:':disabled'};
 const duration=states.transitionMs;
 const transitions=new Set();
 for(const [state,css]of Object.entries(states)){
  if(!Object.hasOwn(pseudo,state))continue;
  const declarations=Object.entries(css).map(([name,value])=>name+':'+value+' !important').join(';');
  if(!declarations)continue;
  for(const name of ['background-color','color','opacity','transform','box-shadow','border-color','border-radius'])if(Object.hasOwn(css,name))transitions.add(name);
  const target=attribute+pseudo[state],preview=attribute+'[data-studio-preview-state="'+state+'"]';
  rules.push(':is('+target+','+preview+') {'+declarations+'}');
  if(state==='disabled')rules.push(':is('+attribute+'[aria-disabled="true"],'+attribute+'[data-studio-preview-state="disabled"]) {'+declarations+'}');
 }
 if(Number.isInteger(duration)&&duration>0&&duration<=1500&&transitions.size){
  // The editor freezes animation playback while editing. Show a committed
  // visual value immediately there, so a paused transition cannot hide it.
  rules.push('@media (prefers-reduced-motion: no-preference) {html:not([data-studio-editing]) '+attribute+
   '{transition-property:'+Array.from(transitions).join(',')+';transition-duration:'+duration+'ms;transition-timing-function:ease-out}}');
 }
 return rules.join('\n');
}
