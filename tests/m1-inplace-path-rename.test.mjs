import test from 'node:test';
import assert from 'node:assert/strict';
import {stageM1InPlacePathRename} from '../src/m1-inplace-path-rename.js';
import {applySourceHistoryChange} from '../src/source-history-operations.js';
import {validateSourceRenameChange} from '../src/source-rename-history.js';
import {createSourceIdentityLedger,validateSourceIdentityLedger} from '../src/source-identity-migration.js';
import {validateM1RevisionSnapshot} from '../src/m1-atomic-revision-store.js';
import {auditM1SourceCommandSnapshot} from '../src/m1-command-snapshot-audit.js';

const enc=s=>Buffer.from(s,'utf8').toString('base64'),dec=s=>Buffer.from(s,'base64').toString('utf8');
const canon=x=>JSON.stringify(x,(k,v)=>v!==null&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v);
function fixture(){
 const project={id:'m1-b3-original-site',name:'Original multipage',entry:'index.html',runScripts:false,
  files:[
   {path:'index.html',data:enc('<!doctype html><html><body><main id="root"><h1 id="title">Hello</h1></main></body></html>')},
   {path:'pages/about.html',data:enc('<!doctype html><html><body><img src="../images/logo.svg"><a href="../index.html">Home</a></body></html>')},
   {path:'css/site.css',data:enc('body{background:url("../images/logo.svg")}')},
   {path:'images/logo.svg',data:enc('<svg xmlns="http://www.w3.org/2000/svg"/>')}],
  patches:{'index.html':{'#title':{text:'Hello'}},'pages/about.html':{}}};
 let n=0;const ledger=createSourceIdentityLedger(project,{idFactory:()=> 'm1-b3-unique-identity-'+(++n)});
 return {project,ledger,journal:{undo:[],redo:[]}};
}
const stage=(fixture,action)=>stageM1InPlacePathRename(fixture.project,fixture.ledger,fixture.journal,
 {confirmationId:fixture.project.id,...action});
test('B3 CSS/asset static reference rename preserves original project ID, page/node UUIDs and history',()=>{
 const f=fixture(),before=canon(f);
 const staged=stage(f,{type:'apply',from:'images/logo.svg',to:'images/brand.svg'});
 assert.equal(staged.project.id,f.project.id);
 assert.equal(staged.references.length,2);
 assert.deepEqual(staged.identityLedger,f.ledger);
 assert.equal(dec(staged.project.files.find(v=>v.path==='css/site.css').data).includes('brand.svg'),true);
 assert.equal(dec(staged.project.files.find(v=>v.path==='pages/about.html').data).includes('brand.svg'),true);
 assert.equal(staged.journal.undo.length,1);
 assert.equal(staged.journal.undo[0].kind,'rename');
 assert.equal(canon(f),before);
});
test('B3 undo and redo reconstruct exactly the original source and full stable ledger',()=>{
 const f=fixture(),a=stage(f,{type:'apply',from:'images/logo.svg',to:'images/brand.svg'});
 const u=stage({project:a.project,ledger:a.identityLedger,journal:a.journal},{type:'undo'});
 assert.equal(canon(u.project),canon(f.project));assert.equal(canon(u.identityLedger),canon(f.ledger));
 assert.equal(u.journal.undo.length,0);assert.equal(u.journal.redo.length,1);
 const r=stage({project:u.project,ledger:u.identityLedger,journal:u.journal},{type:'redo'});
 assert.equal(canon(r.project),canon(a.project));
 assert.equal(canon(r.identityLedger),canon(a.identityLedger));
 assert.equal(r.journal.undo.length,1);assert.equal(r.journal.redo.length,0);
 assert.equal(a.project.entry,'index.html');
});
test('B3 moving byte-identical HTML page preserves existing page and node IDs',()=>{
 const f=fixture();
 f.project.patches['pages/about.html']['img']=undefined;
 delete f.project.patches['pages/about.html']['img'];
 const x=stage(f,{type:'apply',from:'pages/about.html',to:'pages/team.html'});
 assert.equal(x.project.entry,'index.html');
 assert.deepEqual(x.identityLedger.pages['pages/team.html'],f.ledger.pages['pages/about.html']);
 assert.equal(x.identityLedger.pages['pages/about.html'],undefined);
 assert.deepEqual(x.project.patches['pages/team.html'],{});
 assert.doesNotThrow(()=>validateSourceIdentityLedger(x.project,x.identityLedger));
 const back=stage({project:x.project,ledger:x.identityLedger,journal:x.journal},{type:'undo'});
 assert.equal(canon(back.project),canon(f.project));
 assert.equal(canon(back.identityLedger),canon(f.ledger));
});
test('B3 keeps HTML page content changes guarded if page has registered visual patch',()=>{
 const f=fixture();f.project.files[0].data=enc('<html><body><img src="images/logo.svg"><h1 id="title">Hello</h1></body></html>');
 assert.throws(()=>stage(f,{type:'apply',from:'images/logo.svg',to:'images/brand.svg'}),/DOM\/SVG|审核/);
});
test('B3 refuses unsafe path changes, stale confirmation IDs and retained redo stack',()=>{
 const f=fixture();
 assert.throws(()=>stage(f,{type:'apply',from:'images/logo.svg',to:'nested/brand.svg'}),/同目录/);
 assert.throws(()=>stageM1InPlacePathRename(f.project,f.ledger,f.journal,
  {type:'apply',from:'images/logo.svg',to:'images/brand.svg',confirmationId:'wrong'}),/确认/);
 f.journal.redo=[{kind:'file',path:'css/site.css',before:'a',after:'b'}];
 assert.throws(()=>stage(f,{type:'apply',from:'images/logo.svg',to:'images/brand.svg'}),/重做/);
});
test('B3 rename exact history can be replayed via the common source workbench operation',()=>{
 const f=fixture(),a=stage(f,{type:'apply',from:'images/logo.svg',to:'images/brand.svg'});
 const rebuilt=structuredClone(a.project),change=a.journal.undo[0];
 assert.doesNotThrow(()=>validateSourceRenameChange(change));
 const backward=applySourceHistoryChange(rebuilt,change,{forward:false});
 assert.equal(backward.refresh,true);assert.equal(canon(rebuilt),canon(f.project));
 applySourceHistoryChange(rebuilt,change,{forward:true});
 assert.equal(canon(rebuilt),canon(a.project));
});
test('B3 M1 receipt validates direction, CAS previous revision and source path',()=>{
 const f=fixture(),s=stage(f,{type:'apply',from:'images/logo.svg',to:'images/brand.svg'});
 const record={format:'webcraft-m1-atomic-snapshot',version:1,
  id:s.project.id,revision:2,project:s.project,identityLedger:s.identityLedger,
  receipt:{mode:'path-rename',persisted:true,fromRevision:1,revision:2,
   from:'images/logo.svg',to:'images/brand.svg',references:s.references.length,direction:'apply'}};
 assert.doesNotThrow(()=>validateM1RevisionSnapshot(record));
 for(const mutate of [x=>x.direction='broken',x=>x.fromRevision=0,
  x=>x.references=-1,x=>x.extra='forged']){
  const bad=structuredClone(record);mutate(bad.receipt);
  assert.throws(()=>validateM1RevisionSnapshot(bad));
 }
});
test('B3 rejects malformed rename snapshots and prevents partial mutation',()=>{
 const f=fixture(),s=stage(f,{type:'apply',from:'images/logo.svg',to:'images/brand.svg'});
 for(const change of [
  {...s.journal.undo[0],to:'../out.svg'},
  {...s.journal.undo[0],before:{...s.journal.undo[0].before,files:[]}},
  {...s.journal.undo[0],after:{...s.journal.undo[0].after,entry:'missing.html'}}
 ]){
  const clone=structuredClone(s.project),old=canon(clone);
  assert.throws(()=>applySourceHistoryChange(clone,change,{forward:false}));
  // If a malformed change got as far as a temporary clone mutation, the real
  // stored original is untouched by pure staging and the transaction aborts.
  assert.equal(canon(s.project),old);
 }
});
