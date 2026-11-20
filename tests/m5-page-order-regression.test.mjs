import test from 'node:test';
import assert from 'node:assert/strict';
import {validateSource,sourcePages} from '../src/source-project.js';

// Page-order validation must inspect path strings, not assume they are file objects.
// Non-HTML files are part of the project but never count as pages.
const file=(path,contents='')=>({
 path,data:Buffer.from(contents).toString('base64')
});
const project=()=>({
 id:'00000000-0000-4000-8000-000000000099',
 name:'M5 page order regression',
 entry:'index.html',
 files:[
  file('index.html','<!doctype html><html><body>Home</body></html>'),
  file('about.html','<!doctype html><html><body>About</body></html>'),
  file('notes.txt','not a page'),
  file('assets/logo.svg','<svg xmlns="http://www.w3.org/2000/svg"/>')
 ],
 patches:{'index.html':{},'about.html':{}},
 pageOrder:['about.html','index.html']
});

test('M5 page order validates every HTML page and ignores non-page assets',()=>{
 const p=project();
 assert.doesNotThrow(()=>validateSource(p));
 assert.deepEqual(sourcePages(p),['about.html','index.html']);
 assert.deepEqual(p.pageOrder,['about.html','index.html']);
});

test('M5 page order rejects duplicate, missing, unknown and asset-only paths',()=>{
 const badOrders=[
  ['index.html','index.html'],
  ['index.html'],
  ['index.html','missing.html'],
  ['index.html','notes.txt']
 ];
 for(const pageOrder of badOrders){
  const p={...project(),pageOrder};
  assert.throws(()=>validateSource(p),/页面排序/,JSON.stringify(pageOrder));
 }
});

test('M5 page order detects newly added HTML pages until explicitly ordered',()=>{
 const p=project();
 p.files.push(file('portfolio.htm','<!doctype html><html><body></body></html>'));
 assert.throws(()=>validateSource(p),/页面排序/);
 p.pageOrder.push('portfolio.htm');
 assert.doesNotThrow(()=>validateSource(p));
 assert.deepEqual(sourcePages(p),['about.html','index.html','portfolio.htm']);
});
