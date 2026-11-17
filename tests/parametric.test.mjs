import test from 'node:test';
import assert from 'node:assert/strict';
import {parametricVector,validateShape} from '../src/parametric.js';
import {pathString,shapeVector} from '../src/drawing.js';

test('corner styles produce distinct rect and polygon paths, with zero polygon radius preserving vertices',()=>{
 const path=(shape,w=100,h=80)=>pathString(parametricVector({w,h,shape}).paths[0].commands);
 const rect=style=>path({kind:'rounded',radii:[12,12,12,12],cornerStyle:style});
 assert.notEqual(rect('round'),rect('inverted'));assert.notEqual(rect('round'),rect('bevel'));
 const polygon=style=>path({kind:'polygon',sides:6,radii:[10,0,0,0],cornerStyle:style});
 assert.notEqual(polygon('round'),polygon('inverted'));assert.notEqual(polygon('round'),polygon('bevel'));
 assert.equal((path({kind:'polygon',sides:6,radii:[0,0,0,0]}).match(/L/g)||[]).length,5);
});
test('corner style validates and radius clamps across resized parametric geometry',()=>{
 assert.equal(validateShape({kind:'rect'}).cornerStyle,'round');assert.throws(()=>validateShape({kind:'rect',cornerStyle:'sharp'}));
 const cmds=parametricVector({w:100,h:60,shape:{kind:'rounded',radii:[1000,0,0,0],cornerStyle:'round'}},20,10).paths[0].commands;
 assert.ok(cmds.some(c=>c.type==='Q'&&c.values.every(Number.isFinite)));
});
test('rect corners retain independent radii, inverted corners stay inside and paint is preserved',()=>{
 const vector=shapeVector('rounded');vector.paths[0].fill='#123456';vector.paths[0].stroke='#abcdef';
 const commands=parametricVector({w:100,h:80,vector,shape:{kind:'rounded',radii:[12,0,0,0]}}).paths[0].commands;
 assert.equal(commands.filter(c=>c.type==='Q').length,1);assert.deepEqual(commands.find(c=>c.type==='Q').values,[0,0,12,0]);
 const concave=parametricVector({w:100,h:80,shape:{kind:'rounded',radii:[12,12,12,12],cornerStyle:'inverted'}}).paths[0].commands;
 for(const c of concave)for(const n of c.values.filter((_,i)=>i%2===0))assert.ok(n>=0&&n<=100);
 for(const c of concave)for(const n of c.values.filter((_,i)=>i%2===1))assert.ok(n>=0&&n<=80);
 const out=parametricVector({w:100,h:80,vector,shape:{kind:'rounded',radii:[12,0,0,0]}}).paths[0];assert.equal(out.fill,'#123456');assert.equal(out.stroke,'#abcdef');
 const resized=parametricVector({w:100,h:80,shape:{kind:'rounded',radii:[12,12,12,12]}},10,8).paths[0].commands;assert.ok(resized.every(c=>c.values.every(n=>n>=0&&n<=10||n>=0&&n<=8)));
});
