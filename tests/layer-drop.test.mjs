import test from 'node:test';
import assert from 'node:assert/strict';
import {planLayerDrop} from '../src/layer-drop.js';
import {stageNativeDOMReparent} from '../src/native-dom-reparent.js';

const flow=(key,domIndex,parent='body')=>({key,tag:'section',position:'relative',domIndex,domParentKey:parent,parent:parent==='body'?null:parent});
const layers=[flow('#cover',0),flow('#notes',1),flow('#contact',2),flow('#media',3)];
const plan=(extra={})=>planLayerDrop({nodes:layers,keys:['#media','#notes'],target:'#cover',zone:'after',destinations:new Set(),canPlace:true,...extra});

test('layer edge reorder keeps a multi-layer selection in its original DOM order',()=>{
 const outcome=plan();
 assert.deepEqual(outcome.placement.order,['#cover','#notes','#media','#contact']);
 const before={};
 const after=stageNativeDOMReparent(before,layers,['#media','#notes'],'body',outcome.placement);
 assert.deepEqual(after.body.domOrder,outcome.placement.order);
 assert.deepEqual(before,{});
});

test('invalid layout, local width, self, no-op and locked layer drops have no preview',()=>{
 assert.equal(plan({local:true}),null);
 assert.equal(plan({target:'#media'}),null);
 assert.equal(plan({keys:['#notes']}),null);
 assert.equal(plan({nodes:layers.map(node=>node.key==='#media'?{...node,cssOrder:2}:node)}),null);
 assert.equal(plan({nodes:layers.map(node=>node.key==='#cover'?{...node,locked:true}:node)}),null);
});
