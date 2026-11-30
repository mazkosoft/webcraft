import test from 'node:test';
import assert from 'node:assert/strict';
import {referencePoint,signedScale,sizeWithAspect} from '../src/transform-reference.js';
import {snapshotThumbnail,resourceContentSignature} from '../src/resource-thumbnail.js';
import {validateSource,renderSourceHTML,sourceFiles} from '../src/source-project.js';
import {visualMaskCSS} from '../src/visual-mask.js';
import {shapeVector} from '../src/drawing.js';
const bounds={x:10,y:20,w:120,h:80};
test('nine references correspond to the actual bounding box',()=>{
 for(let y=0;y<3;y++)for(let x=0;x<3;x++)assert.deepEqual(referencePoint(bounds,[x/2,y/2]),{x:10+60*x,y:20+40*y});
 assert.deepEqual(referencePoint(bounds,[.2,1]),{x:10,y:20});
});
test('aspect lock preserves proportions without changing the input bounds',()=>{
 assert.deepEqual(sizeWithAspect('w',240,bounds,true),{w:240,h:160});
 assert.deepEqual(sizeWithAspect('h',40,bounds,true),{h:40,w:60});
 assert.deepEqual(sizeWithAspect('w',240,bounds,false),{w:240});
 assert.throws(()=>sizeWithAspect('w',0,bounds,true));
 assert.equal(bounds.w,120);
});
test('signed scale retains reflections and rejects zero and non-finite values',()=>{
 assert.equal(signedScale(-2),-2);assert.equal(signedScale(-.001),-.01);assert.equal(signedScale(-200),-100);
 for(const value of [0,NaN,Infinity,'-1'])assert.throws(()=>signedScale(value));
});
test('project validation and runtime export preserve reflections and reject invalid scales',()=>{
 const project={id:'ux04',name:'test',entry:'index.html',files:[{path:'index.html',data:Buffer.from('<div id="card">Card</div>').toString('base64')}],patches:{'index.html':{'#card':{design:{scaleX:-1,scaleY:-2}}}}};
 assert.equal(validateSource(project),project);
 assert.match(sourceFiles(project)['index.html'],/"scaleX":-1/);
 for(const scale of [0,-.001,-101,Infinity]){const invalid=structuredClone(project);invalid.patches['index.html']['#card'].design.scaleX=scale;assert.throws(()=>validateSource(invalid));}
});
test('serialized canvas includes the transform helpers and parses as JavaScript',()=>{
 const html=renderSourceHTML('<html><body><div id="card">Card</div></body></html>',{},'http://127.0.0.1:4287');
 const script=html.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1];
 assert.match(script,/function referencePoint/);assert.match(script,/function signedScale/);assert.doesNotThrow(()=>new Function(script));
});
test('snapshot preview is inert, escapes text and rejects unsafe snapshots',()=>{
 const element={kind:'snapshot',w:240,h:120,snapshot:{tag:'section',attrs:{},styles:{'background-color':'#fff'},children:[{text:'<script>alert(1)</script>'}]}};
 const url=snapshotThumbnail(element);assert.ok(url.startsWith('data:image/svg+xml,'));const svg=decodeURIComponent(url.slice('data:image/svg+xml,'.length));
 assert.match(svg,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);assert.doesNotMatch(svg,/<script>/);
 const invalid=structuredClone(element);invalid.snapshot.children.push({tag:'script',attrs:{},styles:{},children:[]});assert.equal(snapshotThumbnail(invalid),null);
 const styled=structuredClone(element);styled.snapshot.styles['background-image']='url(https://example.com/x.png)';assert.equal(snapshotThumbnail(styled),null);
});
test('resource preview signature changes after template, style and zone edits',()=>{
 const item={id:'a',name:'Resource',template:{element:{w:30,h:40}},rule:{css:{color:'red'}},regionIds:['a'],contentZones:['main']};
 const before=resourceContentSignature(item);const changed=structuredClone(item);changed.template.element.w=60;assert.notEqual(resourceContentSignature(changed),before);changed.rule.css.color='blue';assert.notEqual(resourceContentSignature(changed),before);changed.contentZones=['other'];assert.notEqual(resourceContentSignature(changed),before);
});
test('mask movement exports as independent mask-position CSS',()=>{
 const mask={mode:'clip',enabled:true,inverted:false,vector:shapeVector('rect'),position:[12.5,-7]};
 const css=visualMaskCSS(mask);assert.equal(css['mask-position'],'12.5px -7px');assert.equal(css['mask-size'],'100% 100%');assert.equal(visualMaskCSS({...mask,enabled:false})['mask-position'],undefined);
});
