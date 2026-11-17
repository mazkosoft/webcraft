import test from 'node:test';
import assert from 'node:assert/strict';
import { newProject,newPage,createNode,History,validateProject,remapPageLinks } from '../src/model.js';
const twoPages=()=>{const p=newProject();p.pages.push(newPage('关于','about.html'));p.pages[0].nodes.push(createNode('button',{href:'about.html'}));return p;};
test('history keeps independent snapshots and truncates redo',()=>{
 const h=new History({value:1});h.push({value:2});assert.equal(h.undo().value,1);h.push({value:3});assert.equal(h.redo().value,3);
});
test('renaming and deleting imported pages also remaps fragment links',()=>{
 const p=twoPages();const n=p.pages[0].nodes.find(n=>n.href==='about.html');n.href='about.html#details';remapPageLinks(p,'about.html','bio.html');assert.equal(n.href,'bio.html#details');remapPageLinks(p,'bio.html',null);assert.equal(n.href,'#');
});
test('new projects start with an empty canvas and no template content',()=>{
 const p=validateProject(newProject());assert.equal(p.pages.length,1);assert.deepEqual(p.pages[0].nodes,[]);
});
test('import rejects duplicate page ids and missing homepage',()=>{
 const p=twoPages();p.pages[1].id=p.pages[0].id;assert.throws(()=>validateProject(p));const q=newProject();q.pages[0].path='other.html';assert.throws(()=>validateProject(q));
});
test('projects and registry nodes have independent ids',()=>{const p=newProject();assert.equal(p.version,3);assert.notEqual(createNode('text').id,createNode('text').id);assert.ok(validateProject(p));});
test('import rejects traversal, executable URLs, unknown fields and malformed sizes',()=>{
 for(const mutate of [p=>p.pages[0].path='../evil',p=>p.pages[0].nodes=[{...createNode('button'),href:'javascript:alert(1)'}],p=>p.version=9,p=>p.pages[0].width=NaN,p=>p.assets=[{id:'x',data:'data:image/svg+xml;base64,AAAA'}]]) {
 const p=newProject();mutate(p);assert.throws(()=>validateProject(p));
 }
});
