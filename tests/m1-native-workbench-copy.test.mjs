import test from 'node:test';
import assert from 'node:assert/strict';
import {stageM1NativeWorkbenchCopy,mergeM1PresetsSafely} from '../src/m1-native-workbench-copy.js';
import {initialGradientPresets} from '../src/gradient-presets.js';
import {previewLegacySourceMigration,buildM1NativeRevisionArchive,openM1NativeRevisionArchive} from '../src/m1-native-revision-archive.js';
import {buildPortableProject} from '../src/native-project.js';
const b64=x=>Buffer.from(x,'utf8').toString('base64');
const oldProject=()=>({
 id:'m1k-original-project',name:'Legacy preserved',entry:'index.html',runScripts:true,
 files:[
  {path:'index.html',data:b64('<html><body><main><h1>Source</h1></main></body></html>')},
  {path:'theme.css',data:b64('body{color:purple}')},
  {path:'images/logo.svg',data:b64('<svg xmlns="http://www.w3.org/2000/svg"><circle r="5"/></svg>')}
 ],patches:{}
});
function build(){
 const project=oldProject(),preview=previewLegacySourceMigration(project);
 const journal={undo:[{kind:'file',path:'theme.css',before:b64('body{color:black}'),after:project.files[1].data,label:'change CSS'}],redo:[]};
 const record={format:'webcraft-m1-atomic-snapshot',version:1,id:project.id,revision:1,
  project,identityLedger:preview.identityLedger,receipt:{mode:'initialized',persisted:true,revision:1}};
 const presets=[{id:'preset-a',name:'gradient demo',gradient:{type:'linear',stops:[]}}];
 const originalArchive=buildPortableProject(project,{history:journal.undo,redo:journal.redo,presets});
 return {bytes:buildM1NativeRevisionArchive(record,{journal,presets,legacyOriginalArchive:originalArchive}),project,journal,presets};
}
test('M1-01k new fork keeps all source bytes, undo history, original provenance and disables scripts',()=>{
 const x=build(),fork=stageM1NativeWorkbenchCopy(x.bytes,{idFactory:()=> 'm1k-new-fork-01'});
 assert.equal(fork.project.id,'m1k-new-fork-01');
 assert.notEqual(fork.project.id,x.project.id);
 assert.deepEqual(fork.project.files,x.project.files);
 assert.deepEqual(fork.project.patches,x.project.patches);
 assert.equal(fork.project.runScripts,false);
 assert.equal(fork.source.scriptWasEnabled,true);
 assert.deepEqual(fork.journal.undo,x.journal.undo);
 assert.deepEqual(fork.presets,x.presets);
 assert.equal(fork.source.revision,1);
 assert.equal(fork.source.originalBackup,true);
 assert.deepEqual(fork.project.m1ImportedFrom,{
  format:'webcraft-m1-native-revision',sourceProjectId:x.project.id,sourceRevision:1,archivedOriginal:true
 });
 const parsed=openM1NativeRevisionArchive(x.bytes);
 assert.equal(parsed.record.project.id,x.project.id,'import changed the original M1 ZIP');
});
test('M1-01k staging does not leak mutable source references',()=>{
 const x=build(),a=stageM1NativeWorkbenchCopy(x.bytes,{idFactory:()=> 'm1k-new-fork-02'});
 a.project.files[0].data='';a.journal.undo[0].kind='wrong';a.presets[0].name='mutated';
 const b=stageM1NativeWorkbenchCopy(x.bytes,{idFactory:()=> 'm1k-new-fork-03'});
 assert.equal(b.project.files[0].data,x.project.files[0].data);
 assert.equal(b.journal.undo[0].kind,'file');assert.equal(b.presets[0].name,'gradient demo');
});
test('M1-01k gradient import never overwrites existing IDs; colliding ones are forked',()=>{
 const existing=initialGradientPresets();
 const foreign={...structuredClone(existing[0]),name:'Imported collision'};
 const unique={...structuredClone(existing[1]),id:'user-unique-001',name:'Imported unique'};
 const result=mergeM1PresetsSafely(existing,[foreign,unique],{idFactory:()=> 'new-id-00001'});
 assert.equal(result.imported,2);
 assert.equal(result.renamed,1);
 assert.equal(result.skipped,0);
 assert.equal(result.presets.find(x=>x.id==='default-0').name,existing[0].name);
 assert.equal(result.presets.find(x=>x.id==='m1-new-id-00001').name,'Imported collision');
 assert.equal(result.presets.find(x=>x.id==='user-unique-001').name,'Imported unique');
 assert.equal(existing.length,3,'source mutated');
});
test('M1-01k full preset capacity and duplicate identical preset fail closed or skip without overwrites',()=>{
 const existing=initialGradientPresets();
 const full=Array.from({length:64},(_,i)=>({...structuredClone(existing[0]),id:'taken-'+i}));
 const result=mergeM1PresetsSafely(full,[{...structuredClone(existing[0]),id:'new-one-00001'}]);
 assert.equal(result.imported,0);assert.equal(result.skipped,1);assert.equal(result.presets.length,64);
 const same=mergeM1PresetsSafely(existing,[structuredClone(existing[0])]);
 assert.equal(same.imported,0);assert.equal(same.renamed,0);assert.deepEqual(same.presets,existing);
 assert.throws(()=>mergeM1PresetsSafely(existing,[{...structuredClone(existing[0]),name:'Different'}],{idFactory:()=> 'INVALID SPACE'}));
});
test('M1-01k refuses invalid ID, same ID, legacy site-only/portable ZIP and corrupted M1 envelope',()=>{
 const x=build();
 for(const id of ['m1k-original-project','', 'illegal space', 'abc']){
  assert.throws(()=>stageM1NativeWorkbenchCopy(x.bytes,{idFactory:()=>id}));
 }
 assert.throws(()=>stageM1NativeWorkbenchCopy(x.bytes,{idFactory:null}));
 assert.throws(()=>stageM1NativeWorkbenchCopy(x.bytes.subarray(0,50)));
 assert.throws(()=>stageM1NativeWorkbenchCopy(new Uint8Array([1,2,3])));
 assert.throws(()=>stageM1NativeWorkbenchCopy(buildPortableProject(x.project)));
 assert.throws(()=>stageM1NativeWorkbenchCopy(x.bytes,{idFactory:()=>{throw Error('factory failure')}}));
});
