import {validateCSSMap} from './structural-model.js';
export const visualStates=['hover','pressed','focus','disabled'];
export const visualStateLabels={hover:'悬停',pressed:'按下',focus:'键盘聚焦',disabled:'禁用'};
export function validateVisualStates(states){
 if(!states||typeof states!=='object'||Array.isArray(states))throw Error('交互状态无效');
 for(const [state,css]of Object.entries(states)){
  if(!visualStates.includes(state))throw Error('不支持的交互状态：'+state);
  validateCSSMap(css);
 }return states;
}
export function validateBehavior(behavior){
 if(!behavior||typeof behavior!=='object'||Array.isArray(behavior)||Object.keys(behavior).some(k=>!['event','action','target'].includes(k)))throw Error('交互行为无效');
 if(behavior.event!=='click'||behavior.action!=='toggle-hidden'||typeof behavior.target!=='string'||behavior.target.length>300||/[^\x20-\x7e]/.test(behavior.target))throw Error('当前只支持点击后切换指定对象显示状态');
 if(/^(?:@text\/|javascript:|data:)/i.test(behavior.target))throw Error('交互目标无效');
 return behavior;
}
/** Build pure CSS state rules: preview attributes work on the canvas, pseudo-classes work after export. */
export function stateCSS(ownerId,states){
 validateVisualStates(states);const rules=[];
 const attribute='[data-studio-state-owner="'+ownerId+'"]';
 const pseudo={hover:':hover',pressed:':active',focus:':focus-visible',disabled:':disabled'};
 for(const [state,css]of Object.entries(states)){
  const declarations=Object.entries(css).map(([name,value])=>name+':'+value+' !important').join(';');
  if(!declarations)continue;
  const target=attribute+pseudo[state],preview=attribute+'[data-studio-preview-state="'+state+'"]';
  rules.push(':is('+target+','+preview+') {'+declarations+'}');
  if(state==='disabled')rules.push(':is('+attribute+'[aria-disabled="true"],'+attribute+'[data-studio-preview-state="disabled"]) {'+declarations+'}');
 }
 return rules.join('\n');
}
