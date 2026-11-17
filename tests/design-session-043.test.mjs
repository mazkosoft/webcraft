import test from 'node:test';
import assert from 'node:assert/strict';
import {createDesignSession,normalizeDesignTarget} from '../src/design-session.js';
import {describeViewportScope} from '../src/designer-context.js';

test('HTML and freeform use the same safe selection contract, without sharing their document',()=>{
 const store=createDesignSession(),updates=[];
 const stop=store.subscribe((state,version)=>updates.push({state,version}));
 const old=store.publish({engine:'freeform',documentId:'legacy',page:'main',keys:['n1'],name:'Logo',path:['Page','Logo']});
 assert.equal(old.activeKey,'n1');assert.equal(old.editable,true);assert.equal(old.engine,'freeform');
 const html=store.publish({engine:'html',documentId:'website',page:'index.html',keys:['div','div','span'],name:'3 items',scope:'multiple',width:390});
 assert.equal(html.engine,'html');assert.equal(html.documentId,'website');assert.equal(html.scope,'multiple');assert.equal(html.keys.length,2);
 assert.equal(store.clear('freeform').engine,'html');
 assert.equal(store.clear('html').engine,'none');assert.equal(store.get().keys.length,0);
 assert.equal(updates.length,3);stop();store.publish({engine:'freeform',keys:['x']});assert.equal(updates.length,3);
});

test('selection state is deduplicated, immutable, and rejects invalid target identifiers',()=>{
 const store=createDesignSession();let notifications=0;store.subscribe(()=>notifications++);
 const state=store.publish({engine:'html',keys:['a','a','',false,'b'],path:['A','B'],scope:'instance'});
 assert.deepEqual([...state.keys],['a','b']);assert.equal(state.activeKey,'b');
 assert.throws(()=>state.keys.push('x'));
 store.publish({engine:'html',keys:['a','b'],path:['A','B'],scope:'instance'});
 assert.equal(notifications,1);
 assert.equal(normalizeDesignTarget({engine:'invalid'}).engine,'none');
});

test('responsive scope explicitly distinguishes editor-owned width bands from source media queries',()=>{
 assert.deepEqual([describeViewportScope(480,{local:true}).range,describeViewportScope(481,{local:true}).range,describeViewportScope(992,{local:true}).range],['≤480px','481–991px','≥992px']);
 assert.equal(describeViewportScope(390,{local:false}).label,'所有宽度');
 assert.match(describeViewportScope(768,{local:true}).detail,/原始媒体查询/);
 assert.throws(()=>describeViewportScope(NaN));
});
