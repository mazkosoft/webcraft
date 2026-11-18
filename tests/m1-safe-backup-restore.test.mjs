import test from 'node:test';
import assert from 'node:assert/strict';
import {stageLegacyBackupRestore} from '../src/source-backup-restore.js';
import {packJournal} from '../src/history-journal.js';
import {initialGradientPresets} from '../src/gradient-presets.js';
import {validateSource} from '../src/source-project.js';

const encoded=s=>Buffer.from(s,'utf8').toString('base64');
const original=()=>({
 id:'legacy-original-abcdef',name:'Multi-page recovered site',entry:'index.html',
 runScripts:true,
 files:[
  {path:'index.html',data:encoded('<html><body><h1 id="hero">Home</h1></body></html>')},
  {path:'pages/about.html',data:encoded('<html><body><h1>About</h1></body></html>')},
  {path:'style.css',data:encoded('h1{color:navy}')},
  {path:'assets/icon.svg',data:encoded('<svg xmlns="http://www.w3.org/2000/svg"/>')}
 ],
 patches:{'index.html':{'#hero':{text:'Edited title'}}}
});
const journal=()=>packJournal([
 {kind:'file',path:'style.css',before:encoded('h1{}'),after:encoded('h1{color:navy}'),label:'Change CSS'},
 {kind:'patch',path:'index.html',before:{},after:{'#hero':{text:'Edited title'}},label:'Edit hero'}
],[]);
const wrapped=()=>({format:'homepage-studio-backup',version:1,project:original(),history:journal(),
 presets:initialGradientPresets()});
const restore=input=>stageLegacyBackupRestore(input,{idFactory:()=> 'restored-backup-abcdef'});

test('AT-18 JSON backup stages an independent editable full-site copy with all undo and assets',()=>{
 const backup=wrapped(),before=structuredClone(backup),restored=restore(backup);
 assert.equal(restored.project.id,'restored-backup-abcdef');
 assert.notEqual(restored.project.id,backup.project.id);
 assert.deepEqual(restored.project.files,backup.project.files);
 assert.deepEqual(restored.project.patches,backup.project.patches);
 assert.equal(restored.project.entry,'index.html');
 assert.equal(restored.project.runScripts,false);
 assert.equal(restored.journal.undo.length,2);
 assert.equal(restored.source.pages,2);assert.equal(restored.source.files,4);
 assert.deepEqual(restored.presets,backup.presets);
 assert.deepEqual(restored.project.restoredFromBackup,{
  format:'homepage-studio-backup',sourceProjectId:backup.project.id
 });
 assert.deepEqual(backup,before,'staging must not change the existing backup');
 assert.doesNotThrow(()=>validateSource(restored.project));
});

test('AT-18 allows a raw source JSON project as a new independent copy without invented history',()=>{
 const raw=original(),staged=restore(raw);
 assert.equal(staged.source.wrapped,false);
 assert.equal(staged.journal.undo.length,0);
 assert.equal(staged.project.restoredFromBackup.format,'raw-source-project');
 assert.deepEqual(staged.project.files,raw.files);
});

test('AT-18 rejects silently truncated or malformed undo and redo history',()=>{
 const cases=[
  {format:'incorrect'},
  {undo:[{kind:'made-up',path:'index.html',before:1,after:2}]},
  {undo:[{kind:'file',path:'style.css',after:'x'}]},
  {undo:Array.from({length:61},()=>journal().undo[0])},
  {redo:[{kind:'patch',path:'index.html',before:{},after:{},label:'x'}],version:99}
 ];
 for(const patch of cases){
  const backup=wrapped();backup.history={...backup.history,...patch};
  assert.throws(()=>restore(backup),undefined,JSON.stringify(patch).slice(0,100));
 }
});

test('AT-18 rejects corrupt files, unknown backup format, invalid IDs and invalid preset entries',()=>{
 const invalid=[
  {format:'homepage-studio-backup',version:2,project:original()},
  {format:'homepage-studio-backup',version:1,project:original(),presets:[]},
  {format:'unknown-format',project:original()},
  {...wrapped(),project:{...original(),files:[]}},
  {...wrapped(),presets:[{id:'not-valid',name:'Bad',gradient:null}]}
 ];
 for(const backup of invalid)assert.throws(()=>restore(backup));
 assert.throws(()=>stageLegacyBackupRestore(wrapped(),{idFactory:()=> original().id}));
 assert.throws(()=>stageLegacyBackupRestore(wrapped(),{idFactory:()=> 'bad@id'}));
});

test('AT-18 restored data has no shared mutable reference to original document or presets',()=>{
 const backup=wrapped(),restored=restore(backup);
 restored.project.files[0].data='tampered';
 restored.journal.undo[0].label='tampered';
 restored.presets[0].name='tampered';
 assert.notEqual(backup.project.files[0].data,'tampered');
 assert.notEqual(backup.history.undo[0].label,'tampered');
 assert.notEqual(backup.presets[0].name,'tampered');
});
