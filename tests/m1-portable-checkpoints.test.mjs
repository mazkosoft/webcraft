import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPortableCheckpointBackup,portableCheckpointFilename} from '../src/source-checkpoint-backup.js';
import {stageLegacyBackupRestore} from '../src/source-backup-restore.js';
import {initialGradientPresets} from '../src/gradient-presets.js';
import {packJournal} from '../src/history-journal.js';
import {zipBytes,readStoredZip} from '../src/zip.js';

const data=s=>Buffer.from(s).toString('base64');
const checkpoint=()=>({
 id:'checkpoint-abc-1234',createdAt:Date.parse('2026-11-18T18:00:00Z'),
 label:'Before a difficult CSS change',
 project:{id:'original-site-abc123',name:'Portfolio',entry:'index.html',runScripts:false,
  files:[{path:'index.html',data:data('<html><img src="assets/logo.svg"><h1>Before</h1></html>')},
   {path:'style.css',data:data('h1{color:blue}')},
   {path:'assets/logo.svg',data:data('<svg/>')}],
  patches:{'index.html':{'h1':{text:'Design v1'}}}},
 history:packJournal([{kind:'file',label:'Edit CSS',path:'style.css',
  before:data('h1{}'),after:data('h1{color:blue}')}],[])
});
const open=(input)=>stageLegacyBackupRestore(input,{idFactory:()=> 'restored-site-abc123'});

test('a checkpoint exports a standalone v1 JSON backup accepted by existing safe restore',()=>{
 const original=checkpoint(),presets=initialGradientPresets();
 const backup=buildPortableCheckpointBackup(original,presets),restored=open(JSON.parse(JSON.stringify(backup)));
 assert.equal(backup.format,'homepage-studio-backup');assert.equal(backup.version,1);
 assert.equal(restored.project.id,'restored-site-abc123');
 assert.deepEqual(restored.project.files,original.project.files);
 assert.deepEqual(restored.project.patches,original.project.patches);
 assert.deepEqual(restored.journal.undo,original.history.undo);
 assert.deepEqual(restored.presets,presets);
 assert.equal(restored.project.runScripts,false);
 assert.deepEqual(backup.checkpoint,{id:original.id,label:original.label,createdAt:original.createdAt});
 assert.equal(original.project.id,'original-site-abc123','export must never mutate source');
});

test('checkpoint JSON is a past version and does not copy live future changes',()=>{
 const old=checkpoint(),current=structuredClone(old);
 current.project.files[1].data=data('h1{color:red}');
 const backup=buildPortableCheckpointBackup(old);
 assert.equal(open(backup).project.files[1].data,data('h1{color:blue}'));
 assert.notEqual(backup.project.files[1].data,current.project.files[1].data);
});

test('invalid checkpoint, presets or history fails closed without incomplete backup',()=>{
 const invalid=[
  {...checkpoint(),project:{...checkpoint().project,files:[]}},
  {...checkpoint(),history:{undo:[{kind:'unknown',path:'index.html',before:1,after:2}],redo:[]}},
  {...checkpoint(),history:{undo:Array.from({length:75},()=>checkpoint().history.undo[0]),redo:[]}},
  {...checkpoint(),id:''}
 ];
 for(const item of invalid)assert.throws(()=>buildPortableCheckpointBackup(item));
 assert.throws(()=>buildPortableCheckpointBackup(checkpoint(),[{id:'dup',name:'Invalid',gradient:null}]));
 assert.throws(()=>buildPortableCheckpointBackup(checkpoint(),Array.from({length:65},()=>initialGradientPresets()[0])));
});

test('portable checkpoint filenames are safe and distinct in multi-version archives',()=>{
 const old=checkpoint(),filename=portableCheckpointFilename({...old,label:'a/b:c*?"<>| title'},2);
 assert.ok(filename.startsWith('02-'));
 assert.ok(filename.endsWith('.hstudio.json'));
 assert.equal(/[\\/:*?"<>|]/.test(filename),false);
 assert.notEqual(portableCheckpointFilename({...old,createdAt:old.createdAt-1000},2),filename);
});

test('ZIP of separate JSON backups can be extracted and each restored independently',()=>{
 const a=checkpoint(),b=checkpoint();b.id='second-checkpoint';b.label='Recent version';
 b.project.files[1].data=data('h1{color:red}');
 const files={
  'README.txt':'Extract and import each checkpoint using Restore JSON',
  'checkpoints/01-first.hstudio.json':JSON.stringify(buildPortableCheckpointBackup(a)),
  'checkpoints/02-second.hstudio.json':JSON.stringify(buildPortableCheckpointBackup(b))
 };
 const pack=readStoredZip(zipBytes(files));
 assert.equal(pack.size,3);
 const sourceFiles=[...pack.entries()].filter(([p])=>p.endsWith('.hstudio.json'));
 assert.equal(sourceFiles.length,2);
 for(const [,bytes]of sourceFiles)assert.equal(open(JSON.parse(new TextDecoder().decode(bytes))).project.files.length,3);
});
