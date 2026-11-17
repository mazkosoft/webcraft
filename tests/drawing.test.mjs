import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePath,pathString,shapeVector,validateVector,defaultGradient,validateGradient,gradientCSS,movePoint} from '../src/drawing.js';
import {newProject,createNode,validateProject} from '../src/model.js';
test('SVG paths normalize relative coordinates, shorthand and repeated moveto',()=>{
 const p=parsePath('m10 20 30 0 h20 v10 q10 20 30 0 t30 0 z');assert.equal(p[1].type,'L');assert.deepEqual(p[2].values,[60,20]);assert.equal(p[5].type,'Q');assert.ok(pathString(p).endsWith('Z'));
 assert.throws(()=>parsePath('M0 0 L<script>'));assert.throws(()=>parsePath('M0 0 A2 2 0 7 0 8 8'));
});
test('basic geometry stays editable and malformed vector input is rejected',()=>{
 for(const kind of ['rect','rounded','ellipse','line','polygon'])assert.ok(validateVector(shapeVector(kind)));
 const v=shapeVector('rect');v.paths[0].fill='url(https://example.com/a)';assert.throws(()=>validateVector(v));
});
test('moving an anchor also moves its adjacent bezier handle',()=>{
 const p=parsePath('M0 0 C10 0 20 30 40 40');movePoint(p,1,4,50,60);assert.deepEqual(p[1].values.slice(2),[30,50,50,60]);
});
test('gradient validates stops and generates transparent, positioned CSS',()=>{
 const g=defaultGradient();g.stops[0].opacity=.5;assert.ok(gradientCSS(g,200,100).includes('rgba('));assert.ok(validateGradient(g));g.stops[0].color='red;display:none';assert.throws(()=>validateGradient(g));
});
test('project backup preserves editable vectors and presets and rejects executable paint',()=>{
 const p=newProject();p.pages[0].nodes.push(createNode('vector'));p.gradientPresets.push({id:'my-gradient',name:'我的渐变',gradient:defaultGradient()});const restored=validateProject(JSON.parse(JSON.stringify(p)));assert.equal(restored.version,3);assert.equal(restored.gradientPresets.length,1);assert.equal(restored.pages[0].nodes[0].vector.paths[0].commands[0].type,'M');p.pages[0].nodes[0].vector.paths[0].stroke='url(https://invalid.example/a)';assert.throws(()=>validateProject(p));
});
