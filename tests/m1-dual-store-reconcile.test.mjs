import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeM1DualStore,reconcileM1DualStore} from '../src/m1-dual-store-reconcile.js';
import {createSourceIdentityLedger} from '../src/source-identity-migration.js';
import {makeM1CompleteSnapshot} from '../src/m1-complete-revision-store.js';
import {packJournal} from '../src/history-journal.js';

const encode=s=>Buffer.from(s,'utf8').toString('base64');
const copy=x=>structuredClone(x);
function fixture(){
 const original={
  id:'m1-c2-source-original',name:'Source native',entry:'index.html',runScripts:false,
  files:[
   {path:'index.html',data:encode('<html><body><h1 id="title">Original</h1></body></html>')},
   {path:'site.css',data:encode('h1{color:black}')}
  ],patches:{}
 };
 let n=0,ledger=createSourceIdentityLedger(original,{idFactory:()=> 'c2-native-id-'+(++n)});
 const record={format:'webcraft-m1-atomic-snapshot',version:1,
  id:original.id,revision:1,project:original,identityLedger:ledger,
  receipt:{mode:'initialized',revision:1,persisted:true}};
 const origin=makeM1CompleteSnapshot(record,{journal:{undo:[],redo:[]},presets:[],originalArchive:null});
 const project=copy(original);
 project.id='m1-c2-workbench-copy';
 project.name='Source native（M1 导入副本）';
 project.m1ImportedFrom={format:'webcraft-m1-native-revision',
  sourceProjectId:original.id,sourceRevision:1,archivedOriginal:false};
 const authority={format:'webcraft-source-m1-authority',version:1,id:project.id,
  revision:2,token:'12345678-1234-4123-8123-123456789012',
  savedAt:'2026-11-18T09:00:00.000Z',project,journal:packJournal([],[])};
 return {origin,authority};
}
const modifyCSS=f=>{
 const p=f.authority.project;
 const file=p.files.find(x=>x.path==='site.css');
 const before=file.data,after=encode('h1{color:blue}');
 file.data=after;
 f.authority.journal=packJournal([
  {kind:'file',path:'site.css',before,after,label:'Edit existing CSS'}
 ],[]);
};
test('C2 shows aligned only when imported native project, history and source projection agree',()=>{
 const f=fixture(),before=JSON.stringify(f);
 const audit=analyzeM1DualStore(f.authority,f.origin);
 assert.equal(audit.status,'aligned');
 assert.ok(audit.canDownloadOrigin);assert.equal(audit.canSyncSafely,false);
 assert.equal(audit.sourceRevision,1);assert.equal(audit.originRevision,1);
 assert.equal(JSON.stringify(f),before,'must be read-only');
});
test('C2 identifies safe, replayable local CSS changes without committing them',()=>{
 const f=fixture();modifyCSS(f);
 const audit=analyzeM1DualStore(f.authority,f.origin);
 assert.equal(audit.status,'local-safe-pending',audit.details);
 assert.equal(audit.extraActions,1);
 assert.equal(audit.canSyncSafely,true);
 assert.equal(f.origin.record.project.files[1].data,encode('h1{color:black}'));
});
test('C2 refuses to call untracked file changes aligned even with an empty journal',()=>{
 const f=fixture();f.authority.project.files[1].data=encode('h1{color:red}');
 const audit=analyzeM1DualStore(f.authority,f.origin);
 assert.equal(audit.status,'untracked-change');
 assert.equal(audit.canSyncSafely,false);
});
test('C2 origin newer than imported provenance requires review, never claims local edits absent',()=>{
 const f=fixture();
 f.origin.record.revision=2;
 f.origin.record.receipt={mode:'editor-command',persisted:true,revision:2,fromRevision:1,
  kind:'file',path:'site.css',direction:'apply'};
 f.origin.savedAt='2026-11-18T09:05:00.000Z';
 let audit=analyzeM1DualStore(f.authority,f.origin);
 assert.equal(audit.status,'origin-advanced-review');
 assert.equal(audit.localChanged,null);
 modifyCSS(f);
 audit=analyzeM1DualStore(f.authority,f.origin);
 assert.equal(audit.status,'origin-advanced-review');
 assert.equal(audit.canSyncSafely,false);
});
test('C2 refuses source snapshots with forged provenance, unknown local future revision or mismatched origin',()=>{
 const f=fixture();f.authority.project.m1ImportedFrom.sourceProjectId='different-native-project';
 assert.equal(analyzeM1DualStore(f.authority,f.origin).status,'identity-mismatch');
 f.authority.project.m1ImportedFrom.sourceProjectId=f.origin.id;
 f.authority.project.m1ImportedFrom.sourceRevision=3;
 assert.equal(analyzeM1DualStore(f.authority,f.origin).status,'origin-older');
 f.authority.project.m1ImportedFrom.sourceRevision=-4;
 assert.equal(analyzeM1DualStore(f.authority,f.origin).status,'source-invalid');
});
test('C2 missing and invalid native origin provide explicit read-only recovery status',()=>{
 const f=fixture();
 assert.equal(analyzeM1DualStore(f.authority,null).status,'origin-missing');
 assert.equal(analyzeM1DualStore(null,f.origin).status,'source-invalid');
 const corrupt=copy(f.origin);corrupt.record.project.id='forged-id';
 assert.equal(analyzeM1DualStore(f.authority,corrupt).status,'origin-invalid');
});
test('C2 incompatible and truncated edit history is rejected, not silently merged',()=>{
 const f=fixture();f.authority.journal=packJournal([
  {kind:'file',path:'index.html',before:encode('garbage'),after:encode('broken')}
 ],[]);
 assert.notEqual(analyzeM1DualStore(f.authority,f.origin).status,'aligned');
 const invalid=copy(f.authority);
 invalid.journal={undo:Array(70).fill({kind:'patch',path:'index.html',before:{},after:{}}),redo:[]};
 assert.equal(analyzeM1DualStore(invalid,f.origin).status,'source-invalid');
});
test('C2 cross-database double-read rejects source CAS token changing mid-audit',async()=>{
 const f=fixture();let count=0;
 const state=await reconcileM1DualStore({
  readSource:async()=>{count++;const source=copy(f.authority);if(count===2)source.token='99999999-1234-4123-8123-123456789012';return source;},
  readOrigin:async()=>copy(f.origin)
 });
 assert.equal(state.status,'unstable');
});
test('C2 cross-database double-read rejects native origin revision changing mid-audit',async()=>{
 const f=fixture();let count=0;
 const state=await reconcileM1DualStore({
  readSource:async()=>copy(f.authority),
  readOrigin:async()=>{count++;const origin=copy(f.origin);
   if(count===2){origin.record.revision=2;origin.savedAt='2026-11-18T10:00:00.000Z';}
   return origin;}
 });
 assert.equal(state.status,'unstable');
});
test('C2 stable double-read preserves evidence without writing either store',async()=>{
 const f=fixture(),expected=JSON.stringify(f);let readSource=0,readOrigin=0;
 const result=await reconcileM1DualStore({
  readSource:async()=>{readSource++;return copy(f.authority);},
  readOrigin:async()=>{readOrigin++;return copy(f.origin);}
 });
 assert.equal(result.status,'aligned');
 assert.equal(readSource,2);assert.equal(readOrigin,2);
 assert.equal(JSON.stringify(f),expected);
});
