import test from 'node:test';
import assert from 'node:assert/strict';
import {shapeVector,defaultGradient} from '../src/drawing.js';
import {standaloneVectorAsset} from '../src/graphic-asset-export.js';

const fresh=()=>{
 const p={element:{kind:'vector',id:'12345678-1234-4abc-8abc-123456789abc',vector:shapeVector('ellipse'),x:12,y:30,w:200,h:160},design:{name:'My:Vector? / 01',rotation:25}};
 p.element.vector.paths[0].gradient=defaultGradient();
 p.element.vector.paths[0].strokeGradient=defaultGradient('radial');
 p.element.vector.paths[0].dash=[6,4];
 return p;
};
test('standalone SVG exports fill and stroke gradients as independent editable artwork without placement',()=>{
 const source=fresh(),copy=structuredClone(source),result=standaloneVectorAsset(source);
 assert.equal(result.width,200);assert.equal(result.height,160);
 assert.match(result.filename,/My-Vector- - 01/);
 assert.match(result.svg,/width="200" height="160"/);
 assert.match(result.svg,/<linearGradient /);
 assert.match(result.svg,/<radialGradient /);
 assert.match(result.svg,/stroke-dasharray="6 4"/);
 assert.doesNotMatch(result.svg,/<script|x="12" y="30"|javascript:/);
 assert.deepEqual(source,copy,'standalone export must not mutate the source document');
});
test('standalone SVG rejects image-backed vectors, invalid geometry, and unsupported output size',()=>{
 const orig=fresh();
 for(const modify of [
  p=>p.element.imageFill={src:'assets/p.png'},p=>p.variants={mobile:{imageFill:{src:'assets/p.png'}}},
  p=>p.element.w=5000,p=>p.element.h=0,p=>p.element.w=NaN,
  p=>p.element.vector.paths[0].strokeWidth=-1
 ]){
  const candidate=structuredClone(orig);modify(candidate);
  assert.throws(()=>standaloneVectorAsset(candidate));
 }
 assert.throws(()=>standaloneVectorAsset({element:{kind:'image'}}));
});
