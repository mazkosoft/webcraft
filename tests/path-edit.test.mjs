import test from 'node:test';
import assert from 'node:assert/strict';
import {createPathEditor} from '../src/path-edit.js';
const clone=x=>JSON.parse(JSON.stringify(x));
test('moving an anchor preserves command structure and moves attached bezier handles',()=>{
 const e=createPathEditor(),p=[{type:'M',values:[0,0]},{type:'C',values:[10,0,20,0,30,0]},{type:'C',values:[40,0,50,0,60,0]}];
 const q=e.moveAnchor(p,1,35,5);assert.deepEqual(q[1].values,[10,0,25,5,35,5]);assert.deepEqual(q[2].values,[45,5,50,0,60,0]);assert.deepEqual(p[1].values,[10,0,20,0,30,0]);
});
test('inserting splits cubic exactly and linearly',()=>{
 const e=createPathEditor(),p=[{type:'M',values:[0,0]},{type:'C',values:[0,10,10,10,10,0]}];
 const q=e.insertAnchor(p,0,.5);assert.deepEqual(q[1],{type:'C',values:[0,5,2.5,7.5,5,7.5]});assert.deepEqual(q[2],{type:'C',values:[7.5,7.5,10,5,10,0]});
 assert.deepEqual(e.insertAnchor([{type:'M',values:[0,0]},{type:'L',values:[10,20]}],0,.25),[{type:'M',values:[0,0]},{type:'L',values:[2.5,5]},{type:'L',values:[10,20]}]);
});
test('smooth and corner convert anchors, closed M remains connected',()=>{
 const e=createPathEditor(),p=[{type:'M',values:[0,0]},{type:'L',values:[10,0]},{type:'L',values:[10,10]},{type:'Z',values:[]}];
 const s=e.setAnchorType(p,1,'smooth');assert.equal(s[1].type,'C');assert.equal(s[2].type,'C');assert.deepEqual(e.setAnchorType(s,1,'corner')[1].values.slice(2,4),[10,0]);
 const c=e.setAnchorType(p,0,'smooth');assert.equal(c[1].type,'C');assert.equal(c.at(-2).type,'C');assert.deepEqual(c.at(-2).values.slice(-2),[0,0]);
});
test('remove preserves closure and refuses too few anchors; arc subdivision is explicit error',()=>{
 const e=createPathEditor(),closed=[{type:'M',values:[0,0]},{type:'L',values:[10,0]},{type:'L',values:[10,10]},{type:'Z',values:[]}];
 assert.equal(e.removeAnchor([...closed.slice(0,-1),{type:'L',values:[0,10]},closed.at(-1)],2).at(-1).type,'Z');assert.throws(()=>e.removeAnchor(closed,1));assert.throws(()=>e.insertAnchor([{type:'M',values:[0,0]},{type:'A',values:[5,5,0,0,1,10,0]}],0),/arc/i);
 assert.throws(()=>e.moveAnchor(closed,99,0,0));assert.throws(()=>e.insertAnchor(closed,1,2));
});
test('smooth controls preserve opposite tangent and Alt leaves it independent',()=>{
 const e=createPathEditor(),p=[{type:'M',values:[0,0]},{type:'C',values:[3,0,8,0,10,0]},{type:'C',values:[12,0,17,0,20,0]}];
 const linked=e.moveControl(p,1,2,8,2);const dx=linked[2].values[0]-10,dy=linked[2].values[1];assert.ok(Math.abs(Math.hypot(dx,dy)-2)<1e-8);assert.ok(Math.abs(-2*dy-2*dx)<1e-8);
 assert.deepEqual(e.moveControl(p,1,2,8,2,{independent:true})[2],p[2]);
});
test('splitting a cubic preserves evaluated curve geometry',()=>{
 const e=createPathEditor(),p=[{type:'M',values:[5,8]},{type:'C',values:[10,-20,80,70,90,10]}],q=e.insertAnchor(p,0,.5);
 const evalC=(start,v,t)=>[0,1].map(i=>(1-t)**3*start[i]+3*(1-t)**2*t*v[i]+3*(1-t)*t*t*v[i+2]+t**3*v[i+4]);
 for(const t of [.1,.3,.7,.9]){const original=evalC(p[0].values,p[1].values,t),split=t<=.5?evalC(q[0].values,q[1].values,t*2):evalC(q[1].values.slice(-2),q[2].values,(t-.5)*2);for(let i=0;i<2;i++)assert.ok(Math.abs(original[i]-split[i])<1e-8);}
});
