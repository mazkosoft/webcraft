import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceFiles,validateSource,renderSourceHTML,compilePatches} from '../src/source-project.js';
const fixture=()=>({id:'test',name:'source',entry:'index.html',files:[{path:'index.html',data:Buffer.from('<!doctype html><h1 id="title">Hi</h1><script src="app.js"></script>').toString('base64')},{path:'app.js',data:Buffer.from('window.sourceRuns=true').toString('base64')}],patches:{'index.html':{'#title':{text:'Edited',color:'#ff0000'}}}});
test('source export preserves files and adds only runtime overrides',()=>{
 const p=validateSource(fixture()),files=sourceFiles(p);assert.equal(Buffer.from(files['app.js']).toString(),'window.sourceRuns=true');assert.ok(files['index.html'].includes('app.js'));assert.ok(files['index.html'].includes('Edited'));assert.ok(!files['index.html'].includes('source-select'));assert.ok(renderSourceHTML('<h1>Hi</h1>',{},'http://127.0.0.1:4173').includes('source-select'));
});
test('source root cannot escape, duplicate paths and dangerous overrides rejected',()=>{
 for(const path of ['../outside','/outside','a/../outside','a\\b','.git/config']){const p=fixture();p.files[0].path=path;assert.throws(()=>validateSource(p));}
 const p=fixture();p.files.push(p.files[0]);assert.throws(()=>validateSource(p));
 const bad=fixture();bad.patches['index.html']['#title'].src='javascript:alert(1)';assert.throws(()=>validateSource(bad));
});
test('real media sized base64 validates without regex stack overflow',()=>{
 const p=fixture();p.files.push({path:'video.mp4',data:Buffer.alloc(8358648).toString('base64')});assert.equal(validateSource(p),p);
});
test('canvas transforms persist, unsafe paint and cyclic groups are rejected',()=>{
 const p=fixture();p.patches['index.html']['#title'].design={x:24,y:10,scaleX:1.5,scaleY:1.5,rotation:15,locked:false};assert.equal(validateSource(p),p);assert.ok(sourceFiles(p)['index.html'].includes('scaleX'));
 p.patches['index.html']['#title'].design.background='url(https://evil.example)';assert.throws(()=>validateSource(p));delete p.patches['index.html']['#title'].design.background;
 p.patches['index.html']['@group:a']={element:{kind:'group',id:'a',members:['@group:b']}};p.patches['index.html']['@group:b']={element:{kind:'group',id:'b',members:['@group:a']}};assert.throws(()=>validateSource(p));
});
test('new image preview is self contained while exported assets stay local files',()=>{
 const p=fixture();p.files.push({path:'assets/new.png',data:'YWJjZA=='});p.patches['index.html']['[data-studio-added="image-1"]']={element:{kind:'image',id:'image-1',src:'assets/new.png',x:10,y:20,w:100,h:100}};validateSource(p);
 assert.equal(compilePatches(p.patches['index.html'],p.files)['[data-studio-added="image-1"]'].element.previewSrc,'data:image/png;base64,YWJjZA==');
 assert.ok(!sourceFiles(p)['index.html'].includes('data:image/png;base64,YWJjZA=='));assert.deepEqual([...sourceFiles(p)['assets/new.png']],[97,98,99,100]);
});

test('imported DOM parent edits are source-journaled and validated without changing original HTML',()=>{
 const p=fixture(),original=p.files[0].data;
 p.patches['index.html']={'#title':{domParent:{parent:'#right'}}};
 assert.equal(validateSource(p),p);
 assert.equal(p.files[0].data,original);
 assert.ok(sourceFiles(p)['index.html'].includes('domParent'));
 for(const [key,target] of [
  ['html > body > h1','body'],['#title','javascript:alert(1)'],
  ['#title','div:nth-child(2)'],['#title','#right;script'],
  ['#title','[data-studio-node="bad"] > main']
 ]){
  const broken=structuredClone(p);broken.patches['index.html']={[key]:{domParent:{parent:target}}};
  assert.throws(()=>validateSource(broken),undefined,key+' -> '+target);
 }
 const cyclic=structuredClone(p);cyclic.patches['index.html']={
  '#title':{domParent:{parent:'#right'}},
  '#right':{domParent:{parent:'#title'}}
 };
 assert.throws(()=>validateSource(cyclic),/循环/);
});
