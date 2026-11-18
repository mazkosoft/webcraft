import test from 'node:test';
import assert from 'node:assert/strict';
import {stageM1NativeWorkbenchExport,buildM1WorkbenchExportZip,
 validateM1WorkbenchExportJournal} from '../src/m1-native-workbench-export.js';
import {validateSourceIdentityLedger} from '../src/source-identity-migration.js';
import {openM1NativeRevisionArchive} from '../src/m1-native-revision-archive.js';
import {initialGradientPresets} from '../src/gradient-presets.js';
import {packJournal} from '../src/history-journal.js';
const encode=value=>Buffer.from(value).toString('base64');
function example(){
 return {id:'m1l-source-workbench',name:'User authored website',entry:'index.html',
  files:[{path:'index.html',data:encode('<html><body>Website</body></html>')},
   {path:'css/site.css',data:encode('body{font-family:Verdana}')},
   {path:'icons/brand.svg',data:encode('<svg xmlns="http://www.w3.org/2000/svg"/>')}],
  runScripts:true,patches:{},m1ImportedFrom:{
   format:'webcraft-m1-native-revision',sourceProjectId:'earlier-project',sourceRevision:3,archivedOriginal:true}};
}
function journal(input=example()){
 return packJournal([{kind:'file',path:'css/site.css',before:encode('body{}'),
  after:input.files.find(f=>f.path==='css/site.css').data,label:'Edit stylesheet'}],[]);
}
const idFactory=()=> 'm1l-unique-new-uuid';
test('M1-01l stages an entirely new detached native project with source metadata and script disabled',()=>{
 const source=example(),j=journal(source),p=initialGradientPresets();
 const staged=stageM1NativeWorkbenchExport(source,j,p,{idFactory});
 assert.equal(staged.record.id,'m1l-unique-new-uuid');
 assert.notEqual(staged.record.id,source.id);
 assert.equal(staged.record.revision,1);
 assert.equal(staged.record.receipt.mode,'initialized');
 assert.equal(staged.record.project.runScripts,false);
 assert.equal(staged.record.project.m1ExportedFrom.sourceProjectId,source.id);
 assert.equal(staged.record.project.m1ExportedFrom.importedFromM1.sourceRevision,3);
 assert.deepEqual(staged.record.project.files,source.files);
 assert.equal(staged.journal.undo.length,1);
 assert.deepEqual(staged.presets,p);
 assert.doesNotThrow(()=>validateSourceIdentityLedger(staged.record.project,staged.record.identityLedger));
 staged.record.project.files[0].data='wrong';
 assert.notEqual(source.files[0].data,'wrong');
});
test('M1-01l never gives a new archive the same project ID as its source',()=>{
 const p=example();assert.throws(()=>stageM1NativeWorkbenchExport(p,journal(p),[],{idFactory:()=>p.id}),/全新/);
 assert.throws(()=>stageM1NativeWorkbenchExport(p,journal(p),[],{idFactory:()=> 'bad@ID'}));
});
test('M1-01l rejects invalid saved history instead of silently shortening it',()=>{
 const p=example(),j=journal(p);
 assert.equal(validateM1WorkbenchExportJournal(j).undo.length,1);
 for(const broken of [
  {...j,undo:new Array(61).fill(j.undo[0])},
  {...j,undo:[{kind:'madeup',path:'css/site.css',before:'x',after:'y'}]},
  {...j,undo:[{kind:'file',path:'css/site.css',before:undefined,after:encode('foo')}]},
  {...j,format:'unsupported'},
  {...j,undo:[{kind:'file',path:'css/site.css',after:encode('x')}]}
 ])assert.throws(()=>stageM1NativeWorkbenchExport(p,broken,[],{idFactory}));
});
test('M1-01l rejects malformed or duplicate gradient presets rather than omitting them silently',()=>{
 const p=example(),j=journal(p),valid=initialGradientPresets();
 assert.throws(()=>stageM1NativeWorkbenchExport(p,j,[valid[0],valid[0]],{idFactory}),/无效或重复/);
 assert.throws(()=>stageM1NativeWorkbenchExport(p,j,[{id:'bad',name:'bad',gradient:null}],{idFactory}),/无效或重复/);
 assert.throws(()=>stageM1NativeWorkbenchExport(p,j,Array.from({length:65},()=>valid[0]),{idFactory}),/容量/);
});
test('M1-01l exported versioned archive passes strict source-asset-history roundtrip',()=>{
 const p=example(),stage=stageM1NativeWorkbenchExport(p,journal(p),initialGradientPresets(),{idFactory});
 const bytes=buildM1WorkbenchExportZip(stage),decoded=openM1NativeRevisionArchive(bytes);
 assert.equal(decoded.record.id,'m1l-unique-new-uuid');
 assert.equal(decoded.record.revision,1);
 assert.deepEqual(decoded.record.project.files,p.files);
 assert.equal(decoded.record.project.m1ExportedFrom.sourceProjectId,p.id);
 assert.deepEqual(decoded.journal,stage.journal);
 assert.deepEqual(decoded.presets,stage.presets);
 assert.equal(decoded.originalArchive,null);
 assert.equal(p.runScripts,true);
});
test('M1-01l exact source byte data, undo/redo and provenance survive cloning',()=>{
 const p=example(),j=journal(p);j.redo=[{kind:'file',path:'css/site.css',
  before:encode('body{color:black}'),after:encode('body{color:green}')}];
 const s=stageM1NativeWorkbenchExport(p,j,[],{idFactory});
 const u=buildM1WorkbenchExportZip(s);
 const restored=openM1NativeRevisionArchive(u);
 assert.equal(restored.journal.undo.length,1);
 assert.equal(restored.journal.redo.length,1);
 assert.deepEqual(restored.record.project.files.map(f=>f.data),p.files.map(f=>f.data));
 assert.equal(restored.record.project.m1ImportedFrom.sourceProjectId,'earlier-project');
});
test('M1-01l rejects missing or invalid inputs without touching the source',()=>{
 const p=example(),initial=JSON.stringify(p);
 for(const invalid of [null,[],{},'bad'])assert.throws(()=>stageM1NativeWorkbenchExport(p,invalid,[],{idFactory}));
 assert.throws(()=>stageM1NativeWorkbenchExport(p,journal(p),null,{idFactory}));
 assert.throws(()=>buildM1WorkbenchExportZip(null));
 assert.equal(JSON.stringify(p),initial);
});
