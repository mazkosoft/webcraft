import test from 'node:test';
import assert from 'node:assert/strict';
import {stageM1ProvenanceCatchUp} from '../src/m1-provenance-catchup.js';
import {createSourceIdentityLedger} from '../src/source-identity-migration.js';
import {makeM1CompleteSnapshot} from '../src/m1-complete-revision-store.js';
import {packJournal} from '../src/history-journal.js';

const encode=s=>Buffer.from(s,'utf8').toString('base64'),clone=x=>structuredClone(x);
function fixture(){
 const project={
  id:'m1-c4-native-origin',name:'Native source',entry:'index.html',runScripts:false,
  files:[
   {path:'index.html',data:encode('<html><body><h1 id="h">A</h1></body></html>')},
   {path:'site.css',data:encode('h1{color:blue}')}
  ],patches:{}
 };
 let n=0;const ledger=createSourceIdentityLedger(project,{idFactory:()=> 'm1-c4-id-'+(++n)});
 const undo=[{kind:'file',path:'site.css',before:encode('h1{color:black}'),
  after:project.files[1].data,label:'Changed CSS'}];
 const record={format:'webcraft-m1-atomic-snapshot',version:1,id:project.id,
  revision:2,project,identityLedger:ledger,
  receipt:{mode:'workbench-sync',persisted:true,revision:2,fromRevision:1,
   sourceCopyId:'m1-c4-workbench-copy',applied:1}};
 const origin=makeM1CompleteSnapshot(record,{journal:{undo,redo:[]},presets:[],originalArchive:null});
 const sourceProject=clone(project);
 sourceProject.id='m1-c4-workbench-copy';sourceProject.name='Native source（M1 导入副本）';
 sourceProject.m1ImportedFrom={format:'webcraft-m1-native-revision',
  sourceProjectId:project.id,sourceRevision:1,archivedOriginal:false};
 const authority={format:'webcraft-source-m1-authority',version:1,id:sourceProject.id,
  revision:7,token:'12345678-1234-4123-8123-123456789012',
  project:sourceProject,journal:packJournal(undo,[]),savedAt:'2026-11-18T00:00:00.000Z'};
 return {authority,origin};
}
test('C4 interrupted native sync can stage provenance-only correction with no byte/history changes',()=>{
 const {authority,origin}=fixture(),a=JSON.stringify(authority),b=JSON.stringify(origin);
 const staged=stageM1ProvenanceCatchUp(authority,origin);
 assert.equal(staged.fromRevision,1);assert.equal(staged.toRevision,2);
 assert.equal(staged.expectedToken,authority.token);
 assert.equal(staged.project.m1ImportedFrom.sourceRevision,2);
 assert.deepEqual(staged.journal,authority.journal);
 assert.deepEqual(staged.project.files,authority.project.files);
 assert.deepEqual(staged.project.patches,authority.project.patches);
 assert.equal(JSON.stringify(authority),a);assert.equal(JSON.stringify(origin),b);
 assert.ok(staged.requiresExplicitConfirmation);
});
test('C4 cannot infer unrelated or skipped native revisions as an interrupted write',()=>{
 const {authority,origin}=fixture();
 origin.record.revision=3;
 assert.throws(()=>stageM1ProvenanceCatchUp(authority,origin),/紧邻|corrupt/);
});
test('C4 must match the native origin receipt from the exact workbench ID and revision',()=>{
 const {authority,origin}=fixture();
 origin.record.receipt.sourceCopyId='different-copy';
 assert.throws(()=>stageM1ProvenanceCatchUp(authority,origin),/紧邻|corrupt/);
 origin.record.receipt.sourceCopyId=authority.id;
 origin.record.receipt.fromRevision=0;
 assert.throws(()=>stageM1ProvenanceCatchUp(authority,origin),/紧邻|corrupt/);
});
test('C4 rejects source edits made after the completed native sync',()=>{
 const {authority,origin}=fixture();
 authority.project.files[1].data=encode('h1{color:red}');
 assert.throws(()=>stageM1ProvenanceCatchUp(authority,origin),/不一致/);
});
test('C4 rejects incomplete or divergent undo/redo histories',()=>{
 const {authority,origin}=fixture();
 authority.journal=packJournal([],[]);
 assert.throws(()=>stageM1ProvenanceCatchUp(authority,origin),/历史/);
});
test('C4 rejects when provenance is already current or the source ID is wrong',()=>{
 const {authority,origin}=fixture();
 authority.project.m1ImportedFrom.sourceRevision=2;
 assert.throws(()=>stageM1ProvenanceCatchUp(authority,origin),/紧邻|corrupt/);
 authority.project.m1ImportedFrom.sourceRevision=1;
 authority.project.m1ImportedFrom.sourceProjectId='another-source';
 assert.throws(()=>stageM1ProvenanceCatchUp(authority,origin),/紧邻|corrupt/);
});
