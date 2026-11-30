import test from 'node:test';import assert from 'node:assert/strict';
import {createGuideProgress,normalizeCreationProgress,guideFacts,reconcileGuide} from '../src/guided-creation-model.js';
const region='[data-studio-added="r"]',left='[data-studio-added="l"]',right='[data-studio-added="r2"]',content='[data-studio-added="t"]';
const state={...createGuideProgress('index.html'),region,left,right,content};
const snapshot=(tag,parent)=>({element:{kind:'snapshot',parent,snapshot:{tag,children:[]}},css:{position:'relative'}});
const ready=()=>({[region]:{...snapshot('section'),css:{position:'relative',display:'grid','grid-template-columns':'minmax(0, 1.4fr) minmax(0, .6fr)',gap:'30px'}},[left]:snapshot('section',region),[right]:snapshot('section',region),[content]:snapshot('h2',left)});
test('guide tasks require a flow region, two real columns, changed ratio and gap, then flow content',()=>{
 assert.deepEqual(guideFacts(state,{}),[false,false,false,false,false]);
 assert.deepEqual(guideFacts(state,ready()),[true,true,true,true,true]);
 const p=ready();p[region].css['grid-template-columns']='minmax(0, 1fr) minmax(0, 1fr)';p[content].element.parent=right;
 assert.deepEqual(guideFacts(state,p),[true,true,false,true,false]);
 delete p[left];assert.equal(guideFacts(state,p)[1],false);
});
test('actual committed evidence advances; undo reopens missing steps and skip never becomes evidence',()=>{
 const p=ready(),forward=reconcileGuide(state,p);assert.equal(forward.index,5);
 delete p[content];const after=reconcileGuide(forward,p);assert.equal(after.index,4);
 assert.equal(reconcileGuide({...state,skipped:['content']},p).index,5);
 assert.equal(guideFacts({...state,skipped:['content']},p)[4],false);
});

test('an old guide page pauses without preventing the project from opening',()=>{
 const progress=normalizeCreationProgress(state,['renamed.html']);
 assert.equal(progress.mode,'paused');assert.equal(progress.page,'index.html');
 assert.equal(progress.region,region);
 assert.throws(()=>normalizeCreationProgress({...state,page:'style.css'},['renamed.html']));
});
test('equivalent CSS track notation is accepted without counting equal repeat tracks as changed proportion',()=>{
 const p=ready();p[region].css['grid-template-columns']='1.4fr .6fr';
 assert.equal(guideFacts(state,p)[2],true);
 p[region].css['grid-template-columns']='repeat(2, minmax(0, 1fr))';
 assert.equal(guideFacts(state,p)[2],false);
 p[region].css['grid-template-columns']='repeat(2, 1fr)';
 assert.equal(guideFacts(state,p)[2],false);
 p[region].css['grid-template-columns']='MINMAX(0, 1.4FR) minmax(0, .6fr)';
 assert.equal(guideFacts(state,p)[2],true,'CSS functions and units are case-insensitive');
 p[region].css['grid-template-columns']='REPEAT(2, MINMAX(0, 1FR))';
 assert.equal(guideFacts(state,p)[2],false,'uppercase equal repeat tracks are not a changed ratio');
});
test('gap task ignores equivalent 24px spellings and malformed CSS',()=>{
 const p=ready();
 for(const value of ['24px','24.0px','24PX',' 24px ','garbage','30bananas']){
  p[region].css.gap=value;
  assert.equal(guideFacts(state,p)[3],false,`unexpected completed gap: ${value}`);
 }
 p[region].css.gap='30px';
 assert.equal(guideFacts(state,p)[3],true);
 for(const zero of ['0','0.0','0px']){
  p[region].css.gap=zero;
  assert.equal(guideFacts(state,p)[3],true,`valid CSS zero gap should count: ${zero}`);
 }
 for(const invalid of ['30','0bananas','-1px']){
  p[region].css.gap=invalid;
  assert.equal(guideFacts(state,p)[3],false,`invalid gap must not count: ${invalid}`);
 }
});
test('gap exercise respects shorthand axes and longhand overrides',()=>{
 const p=ready();
 p[region].css.gap='30px';p[region].css['row-gap']='24px';p[region].css['column-gap']='24px';
 assert.equal(guideFacts(state,p)[3],false,'overridden shorthand must not count as changed');
 delete p[region].css['row-gap'];delete p[region].css['column-gap'];
 p[region].css.gap='24px 32px';
 assert.equal(guideFacts(state,p)[3],true,'column gap is second shorthand value');
 p[region].css.gap='24px 24px';
 assert.equal(guideFacts(state,p)[3],false);
 p[region].css.gap='32px 24px';
 assert.equal(guideFacts(state,p)[3],true,'row gap is first shorthand value');
 for(const invalid of ['32px 24px 40px','30px 24px 0','30px 24px garbage']){
  p[region].css.gap=invalid;
  assert.equal(guideFacts(state,p)[3],false,`invalid three-value gap shorthand: ${invalid}`);
 }
});
test('a third arbitrary track or adjacent malformed tracks cannot satisfy the ratio exercise',()=>{
 const p=ready();p[region].css['grid-template-columns']+=' 1fr';
 assert.equal(guideFacts(state,p)[2],false);
 for(const malformed of ['1.4fr.6fr','minmax(0,1.4fr)minmax(0,.6fr)','1.4fr/**/.6fr']){
  p[region].css['grid-template-columns']=malformed;
  assert.equal(guideFacts(state,p)[2],false,`malformed track boundary: ${malformed}`);
 }
});

test('browser-resolved spacing recognizes design tokens and two-axis values',()=>{
 const p=ready();p[region].css.gap='var(--section-gap)';
 assert.equal(guideFacts(state,p)[3],false);
 assert.equal(guideFacts(state,p,{column:'24px',row:'24px'})[3],false);
 assert.equal(guideFacts(state,p,{column:'32px',row:'24px'})[3],true);
});
