import test from 'node:test';
import assert from 'node:assert/strict';
import {stageM1WorkbenchSync} from '../src/m1-workbench-sync.js';
import {createSourceIdentityLedger} from '../src/source-identity-migration.js';
import {validateSource} from '../src/source-project.js';
import {normalizePrecision} from '../src/precision-geometry.js';
import {validateM1RevisionSnapshot} from '../src/m1-atomic-revision-store.js';
const enc=x=>Buffer.from(x).toString('base64');
function origin(){
 const project=validateSource({
  id:'m1-workbench-origin',name:'Original source',entry:'index.html',runScripts:false,
  files:[
   {path:'index.html',data:enc('<html><body><h1 id="hero">Hello</h1></body></html>')},
   {path:'site.css',data:enc('body{color:navy}')},
   {path:'icon.svg',data:enc('<svg xmlns="http://www.w3.org/2000/svg"/>')}
  ],
  patches:{'index.html':{'#hero':{text:'Hello'}}},editorPrecision:normalizePrecision()
 });
 let count=0;const ledger=createSourceIdentityLedger(project,{idFactory:()=> 'm1-sync-unique-id-'+(++count)});
 const journal={undo:[],redo:[]};
 const record={format:'webcraft-m1-atomic-snapshot',version:1,id:project.id,revision:1,
  project,identityLedger:ledger,receipt:{mode:'initialized',persisted:true,revision:1}};
 return {id:record.id,record,journal};
}
function copyFrom(current){
 const copy=structuredClone(current.record.project);
 copy.id='m1-workbench-local-copy';
 copy.name='Original source（M1 导入副本）';
 copy.m1ImportedFrom={format:'webcraft-m1-native-revision',sourceProjectId:current.id,
  sourceRevision:current.record.revision,archivedOriginal:true};
 return copy;
}
function editCSS(current){
 const copy=copyFrom(current),before=copy.files.find(f=>f.path==='site.css').data;
 const after=enc('body{color:green}');
 copy.files.find(f=>f.path==='site.css').data=after;
 const journal={undo:[...current.journal.undo,{kind:'file',path:'site.css',before,after,label:'CSS changed'}],redo:[]};
 return {copy,journal};
}
test('M1 batch sync preserves source project ID, selectors, original ledger, and undo history',()=>{
 const current=origin(),{copy,journal}=editCSS(current);
 const state=JSON.stringify(current),staged=stageM1WorkbenchSync(current,copy,journal);
 assert.equal(staged.sourceId,current.id);assert.equal(staged.sourceRevision,1);
 assert.equal(staged.applied,1);assert.deepEqual(staged.kinds,['file']);
 assert.equal(staged.project.id,current.id);assert.equal(staged.project.files[1].data,copy.files[1].data);
 assert.deepEqual(staged.identityLedger,current.record.identityLedger);
 assert.deepEqual(staged.journal,journal);
 assert.equal(JSON.stringify(current),state);
});
test('M1 batch sync replays multiple safe source-editor actions with stable object IDs',()=>{
 const current=origin(),{copy,journal}=editCSS(current);
 const before=structuredClone(copy.patches['index.html']),after={'#hero':{text:'New text'}};
 copy.patches['index.html']=after;
 journal.undo.push({kind:'patch',path:'index.html',before,after,label:'H1 text'});
 const staged=stageM1WorkbenchSync(current,copy,journal);
 assert.deepEqual(staged.kinds,['file','patch']);
 assert.equal(staged.project.patches['index.html']['#hero'].text,'New text');
 assert.equal(staged.journal.undo.length,2);
 assert.deepEqual(staged.identityLedger,current.record.identityLedger);
});
test('M1 batch sync blocks unseen HTML, SVG and asset byte changes',()=>{
 for(const path of ['index.html','icon.svg']){
  const current=origin(),{copy,journal}=editCSS(current);
  copy.files.find(f=>f.path===path).data=enc('<p>unsupported new structure</p>');
  assert.throws(()=>stageM1WorkbenchSync(current,copy,journal),/资源|SVG|变更/);
 }
});
test('M1 batch sync refuses new or deleted object selector identities',()=>{
 const current=origin(),{copy,journal}=editCSS(current);
 copy.patches['index.html']['#new']={text:'New object'};
 assert.throws(()=>stageM1WorkbenchSync(current,copy,journal),/身份|变更/);
 delete copy.patches['index.html']['#hero'];
 assert.throws(()=>stageM1WorkbenchSync(current,copy,journal),/身份|变更/);
});
test('M1 batch sync refuses project ID, stale revision or forged origin',()=>{
 const current=origin(),{copy,journal}=editCSS(current);
 copy.m1ImportedFrom.sourceRevision=0;
 assert.throws(()=>stageM1WorkbenchSync(current,copy,journal),/来源身份或修订/);
 copy.m1ImportedFrom.sourceRevision=1;copy.m1ImportedFrom.sourceProjectId='another-project';
 assert.throws(()=>stageM1WorkbenchSync(current,copy,journal),/来源身份或修订/);
 copy.m1ImportedFrom.sourceProjectId=current.id;copy.id=current.id;
 assert.throws(()=>stageM1WorkbenchSync(current,copy,journal),/来源身份或修订/);
});
test('M1 batch sync refuses history removal, empty delta, or redo history divergence',()=>{
 const current=origin(),{copy,journal}=editCSS(current);
 assert.throws(()=>stageM1WorkbenchSync(current,copy,{undo:[],redo:[]}),/连续新增/);
 journal.undo[0].before='not-the-old-css';
 assert.throws(()=>stageM1WorkbenchSync(current,copy,journal),/before-state|不匹配/);
 journal.undo[0].before=current.record.project.files[1].data;
 journal.redo=[{kind:'file',path:'site.css',before:'x',after:'y'}];
 assert.throws(()=>stageM1WorkbenchSync(current,copy,journal),/重做历史/);
});
test('M1 sync leaves copy-local viewport and selection state out of the origin revision',()=>{
 const current=origin();
 current.record.project.editorView={width:1200,height:800,device:'custom',local:false};
 const {copy,journal}=editCSS(current);
 copy.editorView={width:390,height:844,device:'mobile',local:true};
 copy.editorPageViews={'index.html':{selected:['#hero'],view:{fit:true}}};
 const staged=stageM1WorkbenchSync(current,copy,journal);
 assert.deepEqual(staged.project.editorView,current.record.project.editorView);
 assert.equal(staged.project.editorPageViews,undefined);
 assert.equal(staged.project.files[1].data,copy.files[1].data);
});
test('M1 batch sync refuses original source script re-enablement and unknown changes',()=>{
 const current=origin(),{copy,journal}=editCSS(current);
 copy.runScripts=true;
 assert.throws(()=>stageM1WorkbenchSync(current,copy,journal),/脚本/);
 copy.runScripts=false;copy.someUnapprovedField='value';
 assert.throws(()=>stageM1WorkbenchSync(current,copy,journal),/无法证明安全/);
});
test('M1 batch sync rejects unknown command types, even if the resulting file bytes match',()=>{
 const current=origin(),{copy,journal}=editCSS(current);
 journal.undo[0].kind='html-rebind';
 assert.throws(()=>stageM1WorkbenchSync(current,copy,journal));
});
test('M1 sync receipt strictly validates source copy ID, CAS revision and applied command count',()=>{
 const current=origin(),{copy,journal}=editCSS(current),staged=stageM1WorkbenchSync(current,copy,journal);
 const record={format:'webcraft-m1-atomic-snapshot',version:1,id:current.id,revision:2,
  project:staged.project,identityLedger:staged.identityLedger,
  receipt:{mode:'workbench-sync',revision:2,fromRevision:1,persisted:true,
   sourceCopyId:copy.id,applied:1}};
 assert.doesNotThrow(()=>validateM1RevisionSnapshot(record));
 for(const mutation of [
  x=>{x.applied=0;},x=>{x.applied=61;},
  x=>{x.sourceCopyId=current.id;},x=>{x.fromRevision=0;},
  x=>{x.extra='unexpected';},x=>{x.sourceCopyId='bad!';}
 ]){
  const invalid=structuredClone(record);mutation(invalid.receipt);
  assert.throws(()=>validateM1RevisionSnapshot(invalid));
 }
});
