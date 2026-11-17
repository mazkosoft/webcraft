import test from 'node:test';import assert from 'node:assert/strict';import {createNativeCanvasTools} from '../src/native-canvas.js';
const native=createNativeCanvasTools();
test('native shape writes cannot silently discard curves or line anchors',()=>{
 const curve=[{type:'M',values:[0,0]},{type:'C',values:[1,2,3,4,5,6]}];
 assert.throws(()=>native.pathPatch({localName:'polygon'},curve),/转换/);
 assert.throws(()=>native.pathPatch({localName:'line'},[...curve,{type:'L',values:[5,6]}]),/转换/);
 assert.equal(native.pathPatch({localName:'path'},curve).svgAttrs.d,'M0 0 C1 2 3 4 5 6');
 const line=[{type:'M',values:[1,2]},{type:'L',values:[3,4]}];
 assert.deepEqual(native.pathPatch({localName:'line'},line).svgAttrs,{x1:'1',y1:'2',x2:'3',y2:'4'});
 assert.throws(()=>native.pathPatch({localName:'line'},[...line,{type:'L',values:[6,8]}]),/两个端点/);
});
