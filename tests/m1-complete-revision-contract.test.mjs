import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPortableProject} from '../src/native-project.js';
import {previewLegacySourceMigration} from '../src/m1-native-revision-archive.js';
import {
 makeM1CompleteSnapshot,validateM1CompleteSnapshot,
 openM1CompleteRevisionStore,deleteM1CompleteTestDatabase,
 COMPLETE_FORMAT,COMPLETE_VERSION
} from '../src/m1-complete-revision-store.js';
const encode=s=>Buffer.from(s,'utf8').toString('base64');
const source=(id='m1i-contract-source')=>({
 id,name:'M1 revision contract fixture',entry:'index.html',runScripts:false,
 files:[{path:'index.html',data:encode('<html><body><h1 id="hero">Contract</h1></body></html>')}],
 patches:{} // Node has no DOMParser; browser suite tests real HTML patches.
});
const metadata=()=>({journal:{undo:[{kind:'patch',path:'index.html',before:{},after:{'#hero':{text:'Edited'}}}],redo:[]},
 presets:[{name:'Sample',version:1}]});
function initial(id='m1i-contract-source'){
 const original=buildPortableProject(source(id)),preview=previewLegacySourceMigration(original);
 const record={format:'webcraft-m1-atomic-snapshot',version:1,id,revision:1,
  project:preview.project,identityLedger:preview.identityLedger,
  receipt:{mode:'initialized',persisted:true,revision:1}};
 return {original,record};
}
const complete=()=>{const {original,record}=initial();return makeM1CompleteSnapshot(record,{...metadata(),originalArchive:original});};
test('M1-01i complete snapshot contains every recoverable field and is detached',()=>{
 const saved=complete();
 assert.equal(saved.format,COMPLETE_FORMAT);assert.equal(saved.version,COMPLETE_VERSION);
 assert.equal(saved.record.revision,1);assert.equal(saved.journal.undo.length,1);
 assert.equal(saved.presets[0].name,'Sample');assert.ok(saved.originalArchive.byteLength>0);
 const check=validateM1CompleteSnapshot(saved);
 check.journal.undo[0].kind='hack';check.originalArchive[0]=0;
 assert.equal(saved.journal.undo[0].kind,'patch');
 assert.notEqual(check.originalArchive[0],saved.originalArchive[0]);
});
test('M1-01i does not accept malformed revisions, unknown format or missing metadata',()=>{
 const saved=complete();
 for(const mutate of [
  x=>{x.version=33;},x=>{delete x.journal;},x=>{x.extra='unexpected';},
  x=>{x.record.revision=2;},x=>{x.record.project.id='alien';},x=>{x.savedAt='bad date';}
 ]){
  const changed=structuredClone(saved);mutate(changed);
  assert.throws(()=>validateM1CompleteSnapshot(changed));
 }
});
test('M1-01i refuses invalid or lossy history and preset data rather than dropping entries',()=>{
 const {original,record}=initial();
 for(const override of [
  {journal:{undo:[{kind:'mystery',path:'index.html',before:1,after:2}],redo:[]}},
  {journal:{undo:[{kind:'patch',path:'index.html',before:{},after:{x:undefined}}],redo:[]}},
  {journal:{undo:[],redo:new Array(61).fill({kind:'patch',path:'index.html',before:{},after:{}})}},
  {presets:[{name:'Bad',config:undefined}]},
  {presets:[{name:'Bad',config:NaN}]},
  {presets:[{name:'Bad',config:new Map()}]}
 ]){
  assert.throws(()=>makeM1CompleteSnapshot(record,{...metadata(),originalArchive:original,...override}));
 }
});
test('M1-01i rejects a backup belonging to another project, not silently mixing sources',()=>{
 const {record}=initial('m1i-contract-source');
 assert.throws(()=>makeM1CompleteSnapshot(record,{...metadata(),originalArchive:buildPortableProject(source('another-project'))}),
  /different project/);
});
test('M1-01i rejects altered original archives, even if other fields are still valid',()=>{
 const saved=complete();saved.originalArchive=new Uint8Array([1,2,3]);
 assert.throws(()=>validateM1CompleteSnapshot(saved));
});
test('M1-01i invalid storage names are rejected before opening a browser database',async()=>{
 await assert.rejects(openM1CompleteRevisionStore({dbName:'homepage-studio'}),/isolated/);
 await assert.rejects(openM1CompleteRevisionStore({dbName:'webcraft-m1-atomic-v1-migration-ui'}),/isolated/);
 assert.throws(()=>deleteM1CompleteTestDatabase('homepage-studio'),/temporary/);
});
test('M1-01i rejects malformed authoring snapshot inputs and incomplete v1 records',()=>{
 const {record}=initial();
 record.receipt.persisted=false;
 assert.throws(()=>makeM1CompleteSnapshot(record));
 assert.throws(()=>makeM1CompleteSnapshot(null));
});
