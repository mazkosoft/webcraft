import test from 'node:test';
import assert from 'node:assert/strict';
import {stageM1EditorHistoryAction} from '../src/m1-source-command-bridge.js';
import {validateSource} from '../src/source-project.js';
import {normalizePrecision} from '../src/precision-geometry.js';
import {previewLegacySourceMigration} from '../src/m1-native-revision-archive.js';
import {validateM1RevisionSnapshot} from '../src/m1-atomic-revision-store.js';
const b64=x=>Buffer.from(x).toString('base64');
function fixture(){
 const project={id:'command-bridge-fixture',name:'M1 command fixture',entry:'index.html',
  runScripts:false,files:[
   {path:'index.html',data:b64('<html><body><h1 id="hero">Hello</h1></body></html>')},
   {path:'main.css',data:b64('body{color:black}')},
   {path:'extra.css',data:b64('h1{margin:0}')}
  ],patches:{'index.html':{'#hero':{text:'Initial'}}},editorPrecision:normalizePrecision()};
 const p=previewLegacySourceMigration(project,{idFactory:(()=>{let n=0;return()=>'fixed-id-'+(++n);})()});
 return {project:p.project,ledger:p.identityLedger,journal:{undo:[],redo:[]}};
}
const stage=(data,action)=>stageM1EditorHistoryAction(data.project,data.ledger,data.journal,action);
test('M1-01j real CSS file command can apply undo and redo using identical source-history-operations semantics',()=>{
 const x=fixture(),before=x.project.files.find(f=>f.path==='main.css').data,after=b64('body{color:red}');
 const command={kind:'file',path:'main.css',before,after,label:'Edit CSS'};
 const once=stage(x,{type:'apply',change:command});
 assert.equal(once.project.files.find(f=>f.path==='main.css').data,after);
 assert.equal(once.journal.undo.length,1);assert.equal(once.journal.redo.length,0);
 assert.equal(once.receipt.direction,'apply');
 assert.equal(x.project.files.find(f=>f.path==='main.css').data,before,'base mutated');
 const undone=stage({...x,...once},{type:'undo'});
 assert.equal(undone.project.files.find(f=>f.path==='main.css').data,before);
 assert.equal(undone.journal.undo.length,0);assert.equal(undone.journal.redo.length,1);
 const redone=stage({...x,...undone},{type:'redo'});
 assert.deepEqual(redone.project,once.project);
 assert.deepEqual(redone.journal,once.journal);
});
test('M1-01j patch changes may only modify existing registered selector keys',()=>{
 const x=fixture(),command={kind:'patch',path:'index.html',
  before:{'#hero':{text:'Initial'}},after:{'#hero':{text:'Changed'}}};
 const result=stage(x,{type:'apply',change:command});
 assert.equal(result.project.patches['index.html']['#hero'].text,'Changed');
 assert.deepEqual(result.identityLedger,x.ledger);
 assert.equal(stage({...x,...result},{type:'undo'}).project.patches['index.html']['#hero'].text,'Initial');
 const added=structuredClone(command);added.after['#other']={text:'Unsafe'};
 assert.throws(()=>stage(x,{type:'apply',change:added}),/identity selectors/);
});
test('M1-01j CSS-only styles action uses real reversible file-list syntax',()=>{
 const x=fixture(),a=x.project.files.find(f=>f.path==='main.css');
 const command={kind:'styles',path:'index.html',
  before:{files:[{path:'main.css',data:a.data}]},
  after:{files:[{path:'main.css',data:b64('body{color:lime}')}]}};
 const result=stage(x,{type:'apply',change:command});
 assert.equal(result.project.files.find(f=>f.path==='main.css').data,command.after.files[0].data);
 assert.equal(stage({...x,...result},{type:'undo'}).project.files.find(f=>f.path==='main.css').data,a.data);
 const unsafe={...command,after:{files:[{path:'index.html',data:a.data}]}};
 assert.throws(()=>stage(x,{type:'apply',change:unsafe}),/only change existing distinct CSS/);
});
test('M1-01j precision command changes editor view metadata without identity changes',()=>{
 const x=fixture(),base=structuredClone(validateSource(structuredClone(x.project)).editorPrecision);
 const command={kind:'precision',path:'index.html',before:base,after:{...base,grid:!base.grid}};
 const result=stage(x,{type:'apply',change:command});
 assert.equal(result.project.editorPrecision.grid,!base.grid);
 assert.deepEqual(result.identityLedger,x.ledger);
 assert.equal(stage({...x,...result},{type:'undo'}).project.editorPrecision.grid,base.grid);
});
test('M1-01j invalid changes are rejected with no side effects',()=>{
 const x=fixture(),before=JSON.stringify(x);
 const file=x.project.files.find(f=>f.path==='main.css').data;
 for(const change of [
  {kind:'file',path:'main.css',before:'STALE',after:b64('x')},
  {kind:'file',path:'index.html',before:x.project.files[0].data,after:b64('<h1>renamed</h1>')},
  {kind:'file',path:'main.css',before:file,after:file},
  {kind:'file',path:'app.js',before:file,after:b64('x')},
  {kind:'patch',path:'index.html',before:{'#hero':{text:'Initial'}},after:{}},
  {kind:'precision',path:'index.html',before:{},after:{guides:[]},bogus:true},
  {kind:'styles',path:'index.html',before:{files:[{path:'main.css',data:file}]},after:{files:[{path:'extra.css',data:file}]}},
 ]){
  assert.throws(()=>stage(x,{type:'apply',change}));
 }
 assert.throws(()=>stage(x,{type:'undo'}),/stack is empty/);
 assert.throws(()=>stage(x,{type:'redo'}),/stack is empty/);
 assert.equal(JSON.stringify(x),before);
});
test('M1-01j undo fails closed on drifted stored project',()=>{
 const x=fixture(),file=x.project.files.find(f=>f.path==='main.css');
 const once=stage(x,{type:'apply',change:{kind:'file',path:'main.css',before:file.data,after:b64('body{color:teal}')}});
 const drifted={...x,...once,project:structuredClone(once.project)};
 drifted.project.files.find(f=>f.path==='main.css').data=b64('drift');
 assert.throws(()=>stage(drifted,{type:'undo'}),/state conflicts/);
});
test('M1-01j revision validator accepts only strict editor-command receipts for revision >= 2',()=>{
 const x=fixture();
 const receipt={mode:'editor-command',persisted:true,revision:2,fromRevision:1,
  kind:'file',path:'main.css',direction:'apply'};
 const value={format:'webcraft-m1-atomic-snapshot',version:1,id:x.project.id,revision:2,
  project:x.project,identityLedger:x.ledger,receipt};
 assert.equal(validateM1RevisionSnapshot(value).revision,2);
 for(const mutate of [
  r=>{r.path='index.html';},r=>{r.fromRevision=0;},
  r=>{r.direction='sneaky';},r=>{r.kind='inject';},
  r=>{r.extra=true;},r=>{r.revision=33;}
 ]){
  const wrong=structuredClone(value);mutate(wrong.receipt);
  assert.throws(()=>validateM1RevisionSnapshot(wrong));
 }
});
