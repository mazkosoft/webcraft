import {explainStyleProperty} from './style-provenance.js';

const sourceLabels={rule:'源样式规则',inline:'HTML 行内样式',override:'当前对象覆盖',inherited:'来自父级',browser:'页面计算值（来源未确认）',uncertain:'来源不能唯一确认'};

export function createStyleProvenance({inspect,openRule,canOpenRule,removeOverride,hasOverride,scopeLabel,isShared,locked,onPropertyChange=()=>{}}){
 const element=document.createElement('section');
 element.className='style-provenance';
 element.innerHTML='<label>查看属性 <select aria-label="查看 CSS 属性来源" data-provenance-property></select></label><p data-provenance-summary role="status"></p><p data-provenance-scope></p><button type="button" data-provenance-open-winner hidden>编辑当前生效的共享规则</button><div data-provenance-variables></div><details><summary>声明来源</summary><div data-provenance-candidates></div></details><button type="button" data-provenance-reset>移除此范围的局部覆盖</button>';
 const $=selector=>element.querySelector(selector),select=$('select');
 let report=null,property='color';
 function setProperty(value){property=value;if(![...select.options].some(option=>option.value===value))select.add(new Option(value,value));select.value=value;onPropertyChange(value);render();if(report&&!Object.hasOwn(report.computed||{},value))inspect(value);}
 function render(){
  $('[data-provenance-scope]').textContent=scopeLabel();
  const winner=$('[data-provenance-open-winner]');winner.hidden=true;winner.onclick=null;
  const reset=$('[data-provenance-reset]');reset.hidden=isShared()||!hasOverride(property);reset.disabled=locked();
  if(!report){$('[data-provenance-summary]').textContent='读取当前对象的浏览器计算值…';$('[data-provenance-candidates]').replaceChildren();$('[data-provenance-variables]').replaceChildren();return;}
  const result=explainStyleProperty(report,property),summary=$('[data-provenance-summary]');
  summary.dataset.kind=result.kind;
  summary.textContent=(result.computed||'—')+' · '+sourceLabels[result.kind]+(result.source?' · '+result.source.selector:'');
  if(result.kind==='uncertain')summary.title='存在复杂层叠、媒体/容器条件、动画或不可读规则，计算值以浏览器为准。';else summary.removeAttribute('title');
  if(result.source?.id&&canOpenRule(result.source.id)){
   winner.hidden=false;winner.textContent=property.startsWith('--')?'编辑变量 '+property:'编辑生效的共享规则';
   winner.title='进入来源规则。查看匹配对象后可修改共享 CSS';
   winner.onclick=()=>openRule(result.source.id,property);
  }
  const variables=$('[data-provenance-variables]');variables.replaceChildren();
  const names=new Set(result.variables.map(item=>item.name));
  for(const {name,value} of result.variables){const button=document.createElement('button');button.type='button';button.textContent=name+' · '+(value||'未定义');button.title='查看此变量的来源';button.onclick=()=>setProperty(name);variables.append(button);}
  const list=$('[data-provenance-candidates]');list.replaceChildren();
  for(const candidate of result.candidates.slice().sort((a,b)=>a.depth-b.depth||b.index-a.index)){
   const row=document.createElement('div'),label=document.createElement('span'),value=document.createElement('code');
   row.className='style-provenance-candidate';row.dataset.provenanceCandidate=candidate.selector;
   label.textContent=[candidate.selector,candidate.depth?'父级 '+candidate.depth:'',...(candidate.conditions||[])].filter(Boolean).join(' · ');
   label.title=candidate.source||'';value.textContent=candidate.value;row.append(label,value);
   if(candidate.id&&canOpenRule(candidate.id)){
    const button=document.createElement('button');button.type='button';button.dataset.provenanceShared='';
    button.textContent='编辑共享规则';button.title='切换到此源规则，作用于所有匹配对象';
    button.onclick=()=>openRule(candidate.id,property);row.append(button);
   }
   list.append(row);
  }
  if(!list.childElementCount)list.textContent=names.size?'通过变量查看声明位置。':'没有找到可读的相关声明。';
 }
 select.onchange=()=>setProperty(select.value);
 $('[data-provenance-reset]').onclick=()=>{if(!resetBlocked())removeOverride(property);};
 const resetBlocked=()=>locked()||isShared()||!hasOverride(property);
 setProperty(property);
 return {element,get property(){return property;},setProperty,clear(){report=null;render();},receive(data){
  report=data;const keys=[...new Set([property,'color','background-color','width','height','opacity',...Object.keys(data.computed||{})])];
  select.replaceChildren(...keys.map(key=>new Option(key,key)));select.value=property;render();
 }};
}
