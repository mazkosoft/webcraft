import test from 'node:test';
import assert from 'node:assert/strict';
import {planLayoutIntent,layoutImpactLabel,layoutIntentIsCurrent} from '../src/layout-intent.js';

const state=(override={})=>({
 enabled:true,locked:false,targetKey:'#gallery',width:1440,local:false,shared:false,
 css:{display:'flex','flex-direction':'row',gap:'20px'},own:{},
 childCount:3,children:[{key:'#a'},{key:'#b'},{key:'#c'}],rendered:{width:640,height:320},
 ...override
});

test('layout intent stages only meaningful CSS changes and requires review for risky switch',()=>{
 const s=state(),p=planLayoutIntent(s,'mode','grid');
 assert.equal(p.requiresReview,true);
 assert.deepEqual(p.delta,{display:'grid','grid-template-columns':'repeat(2, minmax(0, 1fr))'});
 assert.equal(p.affectedChildren,3);
 assert.equal(p.scope,'当前对象 · 所有宽度');
 assert.equal(s.css.display,'flex','planning cannot mutate computed input');
 assert.ok(layoutIntentIsCurrent(p,s));
});
test('responsive label and stale selection guard never accept an old action',()=>{
 const s=state({width:390,local:true}),p=planLayoutIntent(s,'mode','column');
 assert.equal(p.scope,'当前对象 · ≤480px 宽度档');
 assert.equal(p.requiresReview,true);
 assert.equal(layoutIntentIsCurrent(p,state({width:768,local:true})),false);
 assert.equal(layoutIntentIsCurrent(p,{...s,targetKey:'#other'}),false);
 assert.equal(layoutIntentIsCurrent(p,{...s,children:[{key:'#x'}]}),false);
 assert.equal(layoutIntentIsCurrent(p,{...s,css:{display:'grid'}}),false);
 assert.ok(p.warnings.some(w=>w.includes('仅写入当前宽度档')));
});
test('no-op is detected and low risk spacing does not prompt',()=>{
 const p=planLayoutIntent(state(),'mode','row');
 assert.equal(p.noChange,true);
 assert.deepEqual(p.changes,[]);
 const gap=planLayoutIntent(state(),'gap-preset',16);
 assert.equal(gap.requiresReview,false);
 assert.deepEqual(gap.delta,{'column-gap':'16px','row-gap':'16px'});
});
test('fill semantics explicitly distinguish 100% from flex stretch',()=>{
 const p=planLayoutIntent(state(),'width-mode','fill');
 assert.equal(p.delta.width,'100%');
 assert.equal(p.delta['box-sizing'],'border-box');
 assert.ok(p.warnings.some(s=>s.includes('不等同于 Flex')));
});
test('shared styles do not fabricate match counts and locked targets reject changes',()=>{
 const s=state({shared:true,conditions:['(max-width: 900px)']});
 assert.match(layoutImpactLabel(s),/共享样式/);
 const p=planLayoutIntent(s,'gap-preset',8);
 assert.ok(p.warnings.some(w=>w.includes('无法从当前画布推算')));
 assert.throws(()=>planLayoutIntent(state({locked:true}),'mode','grid'),/锁定/);
 assert.throws(()=>planLayoutIntent(state({enabled:false}),'mode','grid'));
});
test('flow to grid with multiple children also gets review',()=>{
 const s=state({css:{display:'block'},childCount:3});
 assert.equal(planLayoutIntent(s,'mode','grid').requiresReview,true);
});

test('content-fit and responsive maximum width preserve unrelated authored layout',()=>{
 const before=state({css:{display:'grid',width:'620px','max-width':'100%',gap:'1em'},rendered:{width:620,height:320}});
 assert.deepEqual(planLayoutIntent(before,'width-mode','fit').delta,{width:'fit-content'});
 assert.deepEqual(planLayoutIntent(before,'width-mode','limit').delta,{width:'100%','box-sizing':'border-box','max-width':'620px'});
 assert.equal(planLayoutIntent(before,'width-mode','fit').scope,'当前对象 · 所有宽度');
 assert.throws(()=>planLayoutIntent(before,'height-mode','limit'),/尺寸适应/);
});

test('fixed size writes explicit CSS when the browser merely resolves an inherited or automatic size',()=>{
 const s=state({css:{display:'grid',width:'640px',height:'320px'},own:{}});
 const p=planLayoutIntent(s,'width-mode','fixed');
 assert.deepEqual(p.delta,{width:'640px'});
 assert.equal(p.noChange,false);
 assert.deepEqual(planLayoutIntent(s,'height-mode','fixed').delta,{height:'320px'});
 assert.equal(planLayoutIntent({...s,own:{width:'640px'}},'width-mode','fixed').noChange,true);
 assert.deepEqual(planLayoutIntent({...s,own:{width:'100%'}},'width-mode','fixed').delta,{width:'640px'});
 assert.equal(layoutIntentIsCurrent(p,{...s,own:{width:'640px'}}),false);
});

test('explicit size constraints persist even when matching a computed dimension',()=>{
 const s=state({css:{display:'grid',width:'640px','max-width':'none'},own:{}});
 assert.deepEqual(planLayoutIntent(s,'size-constraint',{property:'width',value:'640px'}).delta,{width:'640px'});
 assert.deepEqual(planLayoutIntent(s,'size-constraint',{property:'max-width',value:'none'}).delta,{'max-width':'none'});
 assert.equal(planLayoutIntent({...s,own:{width:'640px'}},'size-constraint',{property:'width',value:'640px'}).noChange,true);
 const reverse=state({css:{display:'inline-flex','flex-direction':'row-reverse'}});
 assert.equal(planLayoutIntent(reverse,'mode','row').noChange,true);
});

test('a shared rule is editable even if the reference already has the requested local layout',()=>{
 const shared=state({shared:true,local:true,width:390,conditions:['@media (max-width:480px)'],
  targetKey:'.row',css:{display:'flex','flex-direction':'column'},own:{}});
 const change=planLayoutIntent(shared,'mode','column');
 assert.deepEqual(change.delta,{display:'flex','flex-direction':'column'});
 assert.equal(change.requiresReview,true);
 assert.equal(planLayoutIntent({...shared,own:change.delta},'mode','column').noChange,true);
});
