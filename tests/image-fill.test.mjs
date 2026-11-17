import test from 'node:test';import assert from 'node:assert/strict';
import {validateImageFill,imageFillGeometry} from '../src/image-fill.js';
import {vectorSVG,shapeVector} from '../src/drawing.js';
import {compilePatches,validateSource,sourceFiles} from '../src/source-project.js';
import {mergeBreakpointEdit,effectivePatch} from '../src/document-model.js';
test('image fill fits without distortion and keeps editable crop offsets',()=>{
 const fill={src:'assets/a.png',width:400,height:200,x:.5,y:.5,scale:1,fit:'cover'};
 assert.deepEqual(imageFillGeometry(fill,[0,0,100,100]),{x:-50,y:0,w:200,h:100});
 assert.deepEqual(imageFillGeometry({...fill,fit:'contain'},[0,0,100,100]),{x:0,y:25,w:100,h:50});
 assert.equal(imageFillGeometry({...fill,x:.7},[0,0,100,100]).x,-30);
 assert.throws(()=>validateImageFill({...fill,scale:0}));assert.throws(()=>validateImageFill({...fill,width:NaN}));
 const screen=imageFillGeometry(fill,[0,0,200,160],[400,160]);assert.equal(screen.w*2/screen.h,2);
});
test('responsive image composition retains desktop image and prior mobile values',()=>{
 const key='[data-studio-added="a"]',base={[key]:{element:{id:'a',kind:'vector',imageFill:{src:'a.png',width:400,height:200,x:.5,y:.5,scale:1,fit:'cover'}}}},mobile=structuredClone(base);mobile[key].element.imageFill.x=.7;
 const edited=mergeBreakpointEdit(base,mobile,390,true);assert.equal(effectivePatch(edited[key],1440).element.imageFill.x,.5);assert.equal(effectivePatch(edited[key],390).element.imageFill.x,.7);
 const next={[key]:effectivePatch(edited[key],390)};next[key].element.imageFill.scale=1.3;const scaled=mergeBreakpointEdit(edited,next,390,true);assert.equal(effectivePatch(scaled[key],390).element.imageFill.x,.7);assert.equal(effectivePatch(scaled[key],1440).element.imageFill.scale,1);
});
test('vector image clipping retains editable outline, stroke and safe resource paths',()=>{
 const fill={src:'assets/a.png',width:400,height:200,x:.5,y:.5,scale:1,fit:'cover'},svg=vectorSVG({id:'a',vector:shapeVector('ellipse'),imageFill:fill});
 assert.ok(svg.includes('<clipPath'));assert.ok(svg.includes('data-vector-image'));assert.ok(svg.includes('href="/assets/a.png"'));assert.ok(svg.includes('data-vector-path="0"'));
 const patches={'[data-studio-added="a"]':{element:{id:'a',kind:'vector',x:0,y:0,w:200,h:160,vector:shapeVector('ellipse'),imageFill:fill}}},p={id:'test',name:'test',entry:'sub/index.html',files:[{path:'sub/index.html',data:Buffer.from('<body></body>').toString('base64')},{path:'assets/a.png',data:'AAAA'}],patches:{'sub/index.html':patches}};
 assert.doesNotThrow(()=>validateSource(p));assert.ok(compilePatches(patches,p.files)['[data-studio-added="a"]'].element.svg.includes('data:image/png;base64,AAAA'));
 const exported=sourceFiles(p)['sub/index.html'];assert.ok(exported.includes('href=\\"../assets/a.png\\"'));
 const broken=structuredClone(p);broken.patches['sub/index.html']['[data-studio-added="a"]'].element.imageFill.src='missing.png';assert.throws(()=>validateSource(broken));
});
