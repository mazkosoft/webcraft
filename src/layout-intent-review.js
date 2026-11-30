/**
 * S1 layout change review: a native, keyboard-accessible, cancellable dialog.
 * No mutation is performed until the user confirms a still-current plan.
 */
import {layoutIntentIsCurrent} from './layout-intent.js';

export function createLayoutIntentReview({host,getState,apply,notice,refresh}){
 const review=document.createElement('dialog');
 review.className='layout-intent-review';
 review.setAttribute('aria-labelledby','layout-intent-heading');
 review.innerHTML='<h3 id="layout-intent-heading">确认布局转换</h3>'+
  '<p data-layout-intent-summary class="layout-intent-summary"></p>'+
  '<p data-layout-intent-scope></p>'+
  '<p data-layout-intent-children></p>'+
  '<dl data-layout-intent-diff class="layout-intent-diff"></dl>'+
  '<ul data-layout-intent-warnings class="layout-intent-warnings"></ul>'+
  '<footer><button type="button" data-layout-intent-cancel>取消</button><button type="button" data-layout-intent-apply>应用这次布局更改</button></footer>';
 host.append(review);
 let pending=null;
 const cancel=review.querySelector('[data-layout-intent-cancel]');
 const accept=review.querySelector('[data-layout-intent-apply]');
 cancel.addEventListener('click',()=>review.close());
 accept.addEventListener('click',()=>{
  const plan=pending,current=getState();
  if(!layoutIntentIsCurrent(plan,current)){
   review.close();
   notice('对象、布局或屏幕范围已变化；已取消这次修改，请重新操作。');
   refresh();
   return;
  }
  review.close();
  apply({...current.own,...plan.delta});
 });
 review.addEventListener('close',()=>{pending=null;});
 function present(plan){
  if(review.open)review.close();
  pending=plan;
  review.querySelector('[data-layout-intent-summary]').textContent=plan.label;
  review.querySelector('[data-layout-intent-scope]').textContent='修改范围：'+plan.scope;
  review.querySelector('[data-layout-intent-children]').textContent='当前直接子项：'+plan.affectedChildren+' 项';
  const diff=review.querySelector('[data-layout-intent-diff]');diff.replaceChildren();
  for(const item of plan.changes){
   const dt=document.createElement('dt');dt.textContent=item.property;
   const dd=document.createElement('dd');dd.textContent=item.before+' → '+item.after;
   diff.append(dt,dd);
  }
  const warnings=review.querySelector('[data-layout-intent-warnings]');warnings.replaceChildren();
  for(const message of plan.warnings){
   const li=document.createElement('li');li.textContent=message;warnings.append(li);
  }
  review.showModal();
  cancel.focus({preventScroll:true});
 }
 return {present,element:review};
}
