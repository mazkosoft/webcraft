import test from 'node:test';
import assert from 'node:assert/strict';
import {auditM1SourceCommandSnapshot,compareM1LiveAndPersisted} from '../src/m1-command-snapshot-audit.js';
import {packJournal} from '../src/history-journal.js';
import {normalizePrecision} from '../src/precision-geometry.js';
const encode=s=>Buffer.from(s,'utf8').toString('base64');
function source(){return {
 id:'m1m-audit-project',name:'Test site',entry:'index.html',runScripts:false,
 files:[
  {path:'index.html',data:encode('<!doctype html><html><body><h1 id="hero">Hello</h1></body></html>')},
  {path:'styles.css',data:encode('body{color:red}')},
  {path:'logo.svg',data:encode('<svg xmlns="http://www.w3.org/2000/svg"/>')}],
 patches:{'index.html':{'#hero':{text:'Hello'}}},editorPrecision:normalizePrecision()
};}
const patch=(oldValue,newValue)=>({kind:'patch',path:'index.html',
 before:{'#hero':{text:oldValue}},after:{'#hero':{text:newValue}},label:'Visual H1 change'});
const css=(a,b)=>({kind:'file',path:'styles.css',before:encode(a),after:encode(b),label:'Edit source CSS'});
test('M1-01m audits clean saved HTML visual patch and complete undo roundtrip',()=>{
 const x=source(),change=patch('Hello','Updated');x.patches['index.html']=structuredClone(change.after);
 const before=JSON.stringify(x),journal=packJournal([change],[]);
 const result=auditM1SourceCommandSnapshot(x,journal);
 assert.equal(result.status,'pass');assert.deepEqual(result.checked,{undo:1,redo:0,roundtrips:1});
 assert.equal(result.patches,1);assert.equal(result.files,3);assert.equal(JSON.stringify(x),before);
 assert.equal(JSON.stringify(journal),JSON.stringify(packJournal([change],[])));
});
test('M1-01m audits mixed source edits and a retained SVG resource without changing assets',()=>{
 const x=source(),p=patch('Hello','Updated'),f=css('body{color:red}','body{color:blue}');
 x.patches['index.html']=structuredClone(p.after);x.files[1].data=f.after;
 const before=JSON.stringify(x),j=packJournal([p,f],[]);
 const result=auditM1SourceCommandSnapshot(x,j);
 assert.equal(result.status,'pass');assert.deepEqual(result.checked,{undo:2,redo:0,roundtrips:2});
 assert.equal(JSON.stringify(x),before);assert.equal(x.files[2].data,source().files[2].data);
});
test('M1-01m inspects both undo and redo stacks in correct pop order',()=>{
 const x=source(),p=patch('Hello','Updated'),f=css('body{color:red}','body{color:blue}');
 x.patches['index.html']=structuredClone(p.after);
 const j=packJournal([p],[f]);
 const result=auditM1SourceCommandSnapshot(x,j);
 assert.equal(result.status,'pass');assert.deepEqual(result.checked,{undo:1,redo:1,roundtrips:2});
});
test('M1-01m detects drift between latest visual command and persisted project',()=>{
 const x=source(),p=patch('Hello','Edited'); // Did not apply the patch!
 const result=auditM1SourceCommandSnapshot(x,packJournal([p],[]));
 assert.equal(result.status,'fail');assert.equal(result.issues[0].code,'history-divergence');
 assert.match(result.issues[0].detail,/撤销栈 1/);
});
test('M1-01m refuses a CSS history whose file was edited outside the journal',()=>{
 const x=source(),f=css('body{color:red}','body{color:blue}');
 x.files[1].data=encode('body{color:cyan}');
 const result=auditM1SourceCommandSnapshot(x,packJournal([f],[]));
 assert.equal(result.status,'fail');assert.match(result.issues[0].detail,/源文件|历史不匹配/);
});
test('M1-01m styles snapshots with HTML/CSS and page patches validate through existing command replay',()=>{
 const x=source(),before={files:[{path:'styles.css',data:x.files[1].data}],
  pagePatches:{'index.html':{'#hero':{text:'Hello'}}}};
 const after={files:[{path:'styles.css',data:encode('body{color:purple}')}],
  pagePatches:{'index.html':{'#hero':{text:'Styled hero'}}}};
 x.files[1].data=after.files[0].data;
 x.patches['index.html']=structuredClone(after.pagePatches['index.html']);
 const j=packJournal([{kind:'styles',path:'index.html',before,after}],[]);
 const out=auditM1SourceCommandSnapshot(x,j);
 assert.equal(out.status,'pass',JSON.stringify(out));assert.equal(out.checked.undo,1);
});
test('M1-01m shared CSS edits that preserve unrelated HTML binding metadata replay cleanly',()=>{
 const x=source(),cssBefore=x.files[1].data,cssAfter=encode('body{color:blue}');
 const bindings={'index.html':{hash:'abc123',html:'<style>h1{color:red}</style>'}};
 x.editorBindings=structuredClone(bindings);x.files[1].data=cssAfter;
 const change={kind:'styles',path:'index.html',
  before:{files:[{path:'styles.css',data:cssBefore}],bindings},
  after:{files:[{path:'styles.css',data:cssAfter}],bindings}};
 const result=auditM1SourceCommandSnapshot(x,packJournal([change],[]));
 assert.equal(result.status,'pass',JSON.stringify(result));
});
test('M1-01m HTML style block edits audit their source bytes and per-page rebinding metadata',()=>{
 const x=source(),html=x.files[0].data,changed=encode('<html><head><style>body{margin:0}</style></head><body><h1 id="hero">Hello</h1></body></html>');
 const oldBindings={'index.html':{hash:'initial123',html:'<style>h1{font-size:16px}</style>'}},
  nextBindings={'index.html':{hash:'changed456',html:'<style>h1{font-size:22px}</style>'}};
 x.editorBindings=structuredClone(nextBindings);x.files[0].data=changed;
 const change={kind:'styles',path:'index.html',
  before:{files:[{path:'index.html',data:html}],bindings:oldBindings},
  after:{files:[{path:'index.html',data:changed}],bindings:nextBindings}};
 const result=auditM1SourceCommandSnapshot(x,packJournal([change],[]));
 assert.equal(result.status,'pass',JSON.stringify(result));
});
test('M1-01m precision/history follows current source geometry defaults',()=>{
 const x=source(),before=structuredClone(x.editorPrecision);
 const after=structuredClone(before);
 after.grid=!before.grid;
 x.editorPrecision=after;
 const result=auditM1SourceCommandSnapshot(x,packJournal([
  {kind:'precision',path:'index.html',before,after}],[]));
 assert.equal(result.status,'pass');assert.equal(result.checked.undo,1);
});
test('M1-01m bad, unknown or oversized history fails closed instead of silently dropping entries',()=>{
 const x=source(),p=patch('Hello','Edited');
 for(const journal of [
  {format:'homepage-studio-history',version:1,undo:new Array(61).fill(p),redo:[]},
  {format:'bad-history',version:1,undo:[],redo:[]},
  packJournal([{kind:'bad',path:'index.html',before:{},after:{}}],[]),
  {format:'homepage-studio-history',version:1,undo:[{kind:'file',path:'styles.css',before:null,after:12}],redo:[]},
  {format:'homepage-studio-history',version:1,undo:[],redo:[{kind:'patch',path:'gone.html',before:{},after:{}}]}
 ]){
  const out=auditM1SourceCommandSnapshot(x,journal);
  assert.equal(out.status,'fail',JSON.stringify(journal).slice(0,140));
  assert.ok(out.issues.length);
 }
});
test('M1-01m strict source validation reports invalid missing asset references without mutations',()=>{
 const x=source();x.patches['index.html']['#hero'].src='asset-does-not-exist.png';
 const before=JSON.stringify(x),result=auditM1SourceCommandSnapshot(x,packJournal([],[]));
 assert.equal(result.status,'fail');assert.equal(result.issues[0].code,'invalid-snapshot');assert.equal(JSON.stringify(x),before);
});
test('M1-01m an independent unsaved editor is clearly flagged, not incorrectly marked as persisted',()=>{
 const saved=source(),live=structuredClone(saved),j=packJournal([],[]);
 assert.equal(compareM1LiveAndPersisted(live,j,saved,j).inSync,true);
 live.name='Unsaved changed name';
 const changed=compareM1LiveAndPersisted(live,j,saved,j);
 assert.equal(changed.inSync,false);assert.equal(changed.sameHistory,true);
 const pending=compareM1LiveAndPersisted(saved,j,saved,j,{pendingCode:true,pendingCommands:true});
 assert.equal(pending.sameProject,true);assert.equal(pending.inSync,false);assert.ok(pending.pendingCode&&pending.pendingCommands);
 assert.equal(saved.name,'Test site');
});
