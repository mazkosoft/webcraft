import test from 'node:test';import assert from 'node:assert/strict';
import {quickFieldsFor} from '../src/quick-properties.js';
test('quick controls follow target and preserve multi selection',()=>{
 assert.deepEqual(quickFieldsFor({count:0}),[]);
 assert.deepEqual(quickFieldsFor({count:2,text:true}),['x','y','w','h','opacity']);
 assert.deepEqual(quickFieldsFor({count:1,text:true}),['font-family','font-size','opacity']);
 assert.deepEqual(quickFieldsFor({count:1,part:'after',text:true}),['x','y','w','h','opacity','radius']);
 assert.deepEqual(quickFieldsFor({count:1,pathMode:true,anchor:{index:0}}),['x','y']);
 assert.deepEqual(quickFieldsFor({count:1,imageEditing:true}),['image-x','image-y','image-scale']);
});
test('gradient controls require the gradient tool; selection keeps transform fields',()=>{
 const s={count:1,gradient:{type:'linear'},polygon:true};
 assert.deepEqual(quickFieldsFor(s),['w','h','sides','opacity']);
 assert.deepEqual(quickFieldsFor({...s,gradientMode:true}),['opacity','gradient-angle']);
 assert.deepEqual(quickFieldsFor({...s,gradientMode:true,gradient:{type:'radial'}}),['opacity']);
});
