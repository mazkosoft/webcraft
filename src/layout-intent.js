/**
 * Designer-intent layout transaction planner.
 * Calculates the smallest authored CSS change without mutating project or DOM.
 */
import {layoutDescription,layoutEdit} from './layout-model.js';
import {breakpointFor} from './document-model.js';

const asText=value=>value===undefined?'（未设置）':String(value);
export function layoutImpactLabel(state={}){
 if(state.structure)return 'HTML 结构 · 所有宽度';
 const width=Number(state.width)||1440;
 const range={mobile:'≤480px',tablet:'481–991px',desktop:'≥992px'}[breakpointFor(width)];
 if(state.shared){
  const conditions=Array.isArray(state.conditions)?state.conditions.filter(Boolean).join(' / '):'';
  return '共享样式 · '+(conditions||'规则定义的所有匹配对象');
 }
 return state.local?'当前对象 · '+range+' 宽度档':'当前对象 · 所有宽度';
}
function touchedKeys(action,value,modeChanged,before,flexItemAxis){
 if(action==='fill-space')return ['flex-grow','flex-basis','min-'+flexItemAxis];
 if(action==='mode')return value==='grid'?['display','grid-template-columns']:value==='flow'?['display']:['display','flex-direction'];
 if(action==='columns'||action==='auto-columns')return ['display','grid-template-columns'];
 if(action==='wrap')return ['flex-wrap',...(modeChanged?['display']:[])];
 if(action==='gap-preset')return ['column-gap','row-gap'];
 if(action==='overflow-both')return ['overflow-x','overflow-y'];
 if(action==='size-constraint')return [value.property];
 if(action==='allow-shrink')return ['min-width','min-height'];
 if(action==='alignment')return layoutDescription(before).mode==='grid'?['justify-items','align-items']:['justify-content','align-items'];
 if(action.endsWith('-mode'))return [action.split('-')[0],...(['fill','limit'].includes(value)?['box-sizing']:[]),...(action==='width-mode'&&['limit','fill'].includes(value)?['max-width']:[])];
 return [action];
}
export function planLayoutIntent(state,action,value){
 if(!state?.enabled)throw Error(state?.reason||'当前未选择可编辑容器');
 if(state.locked)throw Error('当前容器已锁定，请先解锁');
 const before={...state.css,...state.own};
 const previous=layoutDescription(before);
 const next=layoutEdit(before,action,value,{computed:state.css,rendered:state.rendered,flexItemAxis:state.flexItemAxis});
 const after=layoutDescription(next);
 const keys=touchedKeys(action,value,previous.mode!==after.mode,before,state.flexItemAxis);
 // Fixed is an explicit authored decision, even when the computed browser
 // width already equals the requested pixel value. Otherwise an auto/percent
 // source width is silently left unchanged and responds to later resizing.
 const explicitProperty=action==='size-constraint'?value.property:
  value==='fixed'&&['width-mode','height-mode'].includes(action)?action.split('-')[0]:null;
 // A shared rule's reference can have its own override or inheritance.
 // Compare against the selected rule, not just one matching object's result.
 const prior=key=>state.shared||key===explicitProperty?state.own?.[key]:before[key];
 const changes=keys.filter(key=>next[key]!==undefined&&next[key]!==prior(key))
  .map(property=>({property,before:asText(prior(property)),after:asText(next[property])}));
 const delta=Object.fromEntries(changes.map(x=>[x.property,x.after]));
 const count=Number(state.childCount)||0;
 const structural=(previous.mode!==after.mode||state.shared&&changes.length>0)&&count>0&&['mode','columns','auto-columns','wrap'].includes(action);
 const requiresReview=structural&&(['row','column','grid'].includes(previous.mode)||count>1);
 const scope=layoutImpactLabel(state);
 const warnings=[];
 if(structural)warnings.push('布局算法将改变，子项位置可能重新计算；HTML 子节点顺序不会被自动改写。');
 if((action==='width-mode'||action==='height-mode')&&value==='fill')
  warnings.push('“填满”写入 100% 尺寸，不等同于 Flex 弹性伸展；请检查父容器及其他断点。');
 if(action==='width-mode'&&value==='fill'&&before['max-width']&&before['max-width']!=='none')warnings.push('铺满会在当前范围解除已有最大宽度。');
 if(state.shared)warnings.push('共享 CSS 规则可能同时影响多个对象，无法从当前画布推算所有匹配数量。');
 if(state.local)warnings.push('本次修改仅写入当前宽度档覆盖，其他宽度保留继承关系。');
 const guard=JSON.stringify({
  key:state.targetKey||'',width:Number(state.width)||1440,local:!!state.local,
  shared:!!state.shared,locked:!!state.locked,
  children:(state.children||[]).map(item=>item.key),
  childCount:count,css:keys.map(key=>[key,before[key]??null,state.own?.[key]??null])
 });
 const label=action==='mode'?'排列方式：'+({flow:'普通文档流',row:'横向自动排列',column:'纵向自动排列',grid:'网格排列'}[value]):
  action==='width-mode'?'宽度：'+({fill:'填满（100%）',fixed:'固定',content:'自动',fit:'随内容收缩',limit:'当前宽度设为上限'}[value]||value):
  action==='height-mode'?'高度：'+({fill:'填满（100%）',fixed:'固定',content:'随内容'}[value]||value):
  action==='fill-space'?'使用剩余空间':
  action==='size-constraint'?'调整尺寸范围':
  action==='gap-preset'?'统一行列间距：'+value+'px':
  action==='alignment'?'设置容器对齐':
  action==='auto-columns'?'自适应网格列宽：'+value+'px':
  action==='columns'?'网格列数：'+value:
  action==='wrap'?(value?'允许换行':'不换行'):
  action+'：'+String(value);
 return {action,value,label,scope,changes,delta,warnings,requiresReview,
  affectedChildren:count,previousMode:previous.mode,nextMode:after.mode,guard,
  targetKey:state.targetKey||'',noChange:changes.length===0};
}
export function layoutIntentIsCurrent(plan,state){
 if(!plan||!state?.enabled)return false;
 try{
  const next=planLayoutIntent(state,plan.action,plan.value);
  return next.guard===plan.guard&&JSON.stringify(next.delta)===JSON.stringify(plan.delta);
 }catch{return false;}
}
