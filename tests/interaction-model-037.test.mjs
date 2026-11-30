import test from 'node:test';import assert from 'node:assert/strict';
import {validateVisualStates,validateBehavior,stateCSS} from '../src/interaction-model.js';
test('visual states produce hover/active/focus CSS and forced canvas preview',()=>{
 const states={hover:{transform:'translateY(-4px)',opacity:'0.85'},pressed:{opacity:'0.7'},focus:{'box-shadow':'0 0 0 2px #5a9bda'}};
 assert.equal(validateVisualStates(states),states);
 const css=stateCSS('foo',states);
 assert.ok(css.includes('[data-studio-state-owner="foo"]:hover'));
 assert.ok(css.includes('[data-studio-preview-state="hover"]'));
 assert.ok(css.includes(':active'));
 assert.ok(css.includes(':focus-visible'));
});
test('state and behavior edit inputs reject executable CSS and unknown actions',()=>{
 assert.throws(()=>validateVisualStates({hover:{color:'red; position:fixed'}}),/不支持的样式值/);
 assert.throws(()=>validateVisualStates({scroll:{opacity:'.4'}}),/不支持的交互状态/);
 assert.deepEqual(validateBehavior({event:'click',action:'toggle-hidden',target:'#mobile-menu'}),{event:'click',action:'toggle-hidden',target:'#mobile-menu'});
 assert.throws(()=>validateBehavior({event:'click',action:'execute-js',target:'#menu'}),/当前只支持/);
});

test('display conditions are optional and closed to authored values',()=>{
 const b={event:'click',action:'hide',target:'#menu',condition:'visible'};
 assert.deepEqual(validateBehavior(b),b);
 assert.throws(()=>validateBehavior({...b,condition:'unknown'}),/执行条件/);
 assert.throws(()=>validateBehavior({...b,target:' '}),/交互目标/);
});

test('the shared state renderer transitions only changed visual properties and respects reduced motion',()=>{
 const css=stateCSS('card',{hover:{opacity:'.7','background-color':'red',display:'none'},transitionMs:160});
 assert.match(css,/@media \(prefers-reduced-motion: no-preference\)/);
 assert.match(css,/transition-property:background-color,opacity;transition-duration:160ms/);
 assert.doesNotMatch(css,/transition-property:[^;]*display/);
 assert.doesNotMatch(stateCSS('card',{transitionMs:160}),/transition-duration/);
 assert.throws(()=>validateVisualStates({transitionMs:1600}),/0–1500/);
});
