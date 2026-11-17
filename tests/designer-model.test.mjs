import test from 'node:test';
import assert from 'node:assert/strict';
import {parametricVector} from '../src/parametric.js';
import {normalizeWorkspace} from '../src/workspace-layout.js';
test('rounded rectangle radius remains a parameter when width changes',()=>{
 const e={shape:{kind:'rounded',radii:[20,20,20,20]},vector:{paths:[{fill:'#999999',stroke:'#333333',strokeWidth:1,opacity:1,matrix:[1,0,0,1,0,0]}]}};
 const a=parametricVector(e,200,100),b=parametricVector(e,400,100);assert.equal(a.viewBox[2],200);assert.equal(b.viewBox[2],400);assert.deepEqual(e.shape.radii,[20,20,20,20]);assert.ok(b.paths[0].commands.some(c=>c.type==='Q'&&c.values.includes(20)));
});
test('workspace restoration bounds dimensions and keeps a recoverable layout',()=>{
 const view=normalizeWorkspace({left:9999,right:-5,bottom:9999,panels:{layers:{side:'bad',hidden:true}}});assert.ok(view.left<=600);assert.ok(view.right>=180);assert.ok(view.bottom<=600);assert.equal(view.panels.layers.side,'left');
});

import {mergeBreakpointEdit,effectivePatch,validateMotion} from '../src/document-model.js';
import {defaultGradient} from '../src/drawing.js';
import {validateSource} from '../src/source-project.js';
test('breakpoint edits preserve base geometry, parametric shape and gradient',()=>{const base={'#a':{design:{width:500},element:{shape:{kind:'rounded',radii:[20,20,20,20]}}}},next=structuredClone(base);next['#a'].design.width=200;next['#a'].design.gradient=defaultGradient();const q=mergeBreakpointEdit(base,next,390,true);assert.equal(effectivePatch(q['#a'],1440).design.width,500);assert.equal(effectivePatch(q['#a'],390).design.width,200);assert.ok(effectivePatch(q['#a'],390).design.gradient);assert.deepEqual(q['#a'].element.shape.radii,[20,20,20,20]);});
test('motion rejects executable properties and malformed timing',()=>{assert.throws(()=>validateMotion({trigger:'load',duration:-1}));assert.throws(()=>validateMotion({trigger:'load',duration:1000,delay:0,easing:'ease',iterations:1,direction:'normal',frames:[{offset:0,backgroundImage:'url(x)'},{offset:1,opacity:1}]}));});
test('breakpoint paint accepts gradient objects and rejects unknown executable fields',()=>{const p={id:'test',name:'test',entry:'index.html',files:[{path:'index.html',data:'PGh0bWw+'}],patches:{'index.html':{'#a':{variants:{mobile:{design:{gradient:defaultGradient()}}}}}}};assert.equal(validateSource(p),p);p.patches['index.html']['#a'].variants.mobile.properties={color:'url(x)'};assert.throws(()=>validateSource(p));});
