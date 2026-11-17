import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join,relative,resolve} from 'node:path';
import {buildPortableProject} from '../src/native-project.js';
import {readStoredZip,zipBytes,crc32} from '../src/zip.js';
import {
 previewLegacySourceMigration,buildM1NativeRevisionArchive,openM1NativeRevisionArchive,
 M1_NATIVE_ARCHIVE_FORMAT
} from '../src/m1-native-revision-archive.js';
const encoder=new TextEncoder();
const decoder=new TextDecoder();
const fixture=(id='m1g-site-b')=>{
 const root=resolve('tests/fixtures/m0/site-b'),files=[];
 const walk=dir=>{for(const item of readdirSync(dir,{withFileTypes:true})){
  const full=join(dir,item.name);
  if(item.isDirectory())walk(full);
  else if(item.isFile())files.push({path:relative(root,full).replaceAll('\\','/'),data:readFileSync(full).toString('base64')});
 }};
 walk(root);files.sort((a,b)=>a.path.localeCompare(b.path));
 return {id,name:'M1 existing source project',entry:'index.html',runScripts:false,files,patches:{}};
};
const ids=()=>{let n=0;return ()=>('legacy-uid-'+String(++n).padStart(8,'0'));};
const initialized=preview=>({format:'webcraft-m1-atomic-snapshot',version:1,id:preview.project.id,revision:1,
 project:preview.project,identityLedger:preview.identityLedger,
 receipt:{mode:'initialized',persisted:true,revision:1}});
const replaceEntry=(zip,path,bytes)=>{
 const contents=Object.fromEntries(readStoredZip(zip));contents[path]=bytes;
 return zipBytes(contents);
};

test('M1-01g legacy source JSON preview is detached and cannot persist by itself',()=>{
 const source=fixture(),original=structuredClone(source);
 const preview=previewLegacySourceMigration(source,{idFactory:ids()});
 assert.equal(preview.status,'awaiting-opt-in');assert.equal(preview.persisted,false);
 assert.equal(preview.sourceType,'source-json');assert.equal(preview.originalArchive,null);
 assert.equal(preview.identityLedger.projectId,source.id);
 assert.deepEqual(preview.project,source);
 preview.project.files[0].data='tampered';preview.identityLedger.pages['index.html'].id='new';
 assert.deepEqual(source,original,'existing user source was modified');
});

test('M1-01g legacy editable ZIP migrates into a preview with the original ZIP bytes intact',()=>{
 const source=fixture(),archive=buildPortableProject(source);
 const preview=previewLegacySourceMigration(archive,{idFactory:ids()});
 assert.equal(preview.sourceType,'portable-v1');
 assert.deepEqual(preview.project.files,source.files);
 assert.deepEqual(Buffer.from(preview.originalArchive),Buffer.from(archive));
 assert.ok(preview.journal&&Array.isArray(preview.journal.undo));
 const snapshot=initialized(preview);
 const upgraded=buildM1NativeRevisionArchive(snapshot,{legacyOriginalArchive:preview.originalArchive,journal:preview.journal});
 const opened=openM1NativeRevisionArchive(upgraded);
 assert.equal(opened.format,M1_NATIVE_ARCHIVE_FORMAT);
 assert.equal(opened.status,'validated-not-imported');assert.equal(opened.persisted,false);
 assert.equal(opened.record.revision,1);
 assert.deepEqual(opened.record.project.files,source.files);
 assert.deepEqual(opened.record.identityLedger,preview.identityLedger);
 assert.deepEqual(Buffer.from(opened.originalArchive),Buffer.from(archive));
 assert.ok(opened.siteFiles>=3);
 const parts=readStoredZip(upgraded);
 assert.deepEqual([...parts.keys()].sort(),['backups/legacy-original.zip','editable/current-project.zip','webcraft-m1-revision.json'].sort());
});

test('M1-01g M1 archive without optional original still fully round-trips',()=>{
 const source=fixture(),preview=previewLegacySourceMigration(source,{idFactory:ids()});
 const record=initialized(preview),output=buildM1NativeRevisionArchive(record);
 const opened=openM1NativeRevisionArchive(output);
 assert.equal(opened.originalArchive,null);
 assert.equal(opened.record.revision,1);
 assert.deepEqual(opened.record.project.files,source.files);
 assert.deepEqual(opened.record.identityLedger,record.identityLedger);
});

test('M1-01g old source/native version mismatch, invalid files and freeform input fail closed',()=>{
 const source=fixture(),archive=buildPortableProject(source);
 const parts=Object.fromEntries(readStoredZip(archive));
 const m=JSON.parse(decoder.decode(parts['webcraft-project.json']));
 m.version=99;parts['webcraft-project.json']=encoder.encode(JSON.stringify(m));
 assert.throws(()=>previewLegacySourceMigration(zipBytes(parts)),/版本|support|format|project/i);
 const invalid=structuredClone(source);invalid.files.push({...invalid.files[0]});
 assert.throws(()=>previewLegacySourceMigration(invalid),/重复|invalid|file/i);
 assert.throws(()=>previewLegacySourceMigration({id:'f',pages:[{nodes:[]}]}));
 assert.throws(()=>openM1NativeRevisionArchive(archive),/manifest|missing|version|archive|ZIP 文件数/i);
});

test('M1-01g changed inner editable ZIP is rejected even if outer ZIP CRCs were repaired',()=>{
 const preview=previewLegacySourceMigration(fixture(),{idFactory:ids()}),archive=buildM1NativeRevisionArchive(initialized(preview));
 const files=readStoredZip(archive),inner=readStoredZip(files.get('editable/current-project.zip'));
 const changed=Object.fromEntries(inner);changed['source/index.html']=encoder.encode('<html>Injected</html>');
 const replaced=replaceEntry(archive,'editable/current-project.zip',zipBytes(changed));
 assert.throws(()=>openM1NativeRevisionArchive(replaced),/does not match manifest/);
});

test('M1-01g changed deployable snapshot cannot be silently merged into editable source',()=>{
 const preview=previewLegacySourceMigration(fixture(),{idFactory:ids()}),archive=buildM1NativeRevisionArchive(initialized(preview));
 const files=readStoredZip(archive);
 const inner=Object.fromEntries(readStoredZip(files.get('editable/current-project.zip')));
 inner['site/index.html']=encoder.encode('<html><body>Externally edited site</body></html>');
 const changedInner=zipBytes(inner);
 const manifest=JSON.parse(decoder.decode(files.get('webcraft-m1-revision.json')));
 manifest.editableCRC32=crc32(changedInner);
 const rebuilt=zipBytes({...Object.fromEntries(files),
  'editable/current-project.zip':changedInner,
  'webcraft-m1-revision.json':encoder.encode(JSON.stringify(manifest))});
 assert.throws(()=>openM1NativeRevisionArchive(rebuilt),/外部|modified|已被|source/i);
});

test('M1-01g identity ledger and receipt corruption rejects a perfectly valid re-zipped envelope',()=>{
 const preview=previewLegacySourceMigration(fixture(),{idFactory:ids()}),archive=buildM1NativeRevisionArchive(initialized(preview));
 const files=readStoredZip(archive);
 const base=JSON.parse(decoder.decode(files.get('webcraft-m1-revision.json')));
 const badLedger=structuredClone(base);badLedger.identityLedger.pages['index.html'].id='short';
 const wrong=replaceEntry(archive,'webcraft-m1-revision.json',encoder.encode(JSON.stringify(badLedger)));
 assert.throws(()=>openM1NativeRevisionArchive(wrong),/标识|identity|invalid|无效/i);
 const badRevision=structuredClone(base);badRevision.revision=4;
 const revised=replaceEntry(archive,'webcraft-m1-revision.json',encoder.encode(JSON.stringify(badRevision)));
 assert.throws(()=>openM1NativeRevisionArchive(revised),/corrupt/);
 const unknown=structuredClone(base);unknown.unauthorized=true;
 assert.throws(()=>openM1NativeRevisionArchive(replaceEntry(archive,'webcraft-m1-revision.json',encoder.encode(JSON.stringify(unknown)))),/version unsupported/);
});

test('M1-01g missing required or injected files are rejected before returning the project',()=>{
 const preview=previewLegacySourceMigration(fixture(),{idFactory:ids()}),archive=buildM1NativeRevisionArchive(initialized(preview));
 const map=Object.fromEntries(readStoredZip(archive));
 const missing={...map};delete missing['editable/current-project.zip'];
 assert.throws(()=>openM1NativeRevisionArchive(zipBytes(missing)),/missing|unexpected/);
 const injection={...map,'evil.js':encoder.encode('console.log(1)')};
 assert.throws(()=>openM1NativeRevisionArchive(zipBytes(injection)),/unexpected/);
});

test('M1-01g revision 2 archive retains updated source, unchanged identity and old backup',()=>{
 const source=fixture(),preview=previewLegacySourceMigration(buildPortableProject(source),{idFactory:ids()});
 const updated=structuredClone(source);
 updated.files.find(f=>f.path==='index.html').data=Buffer.from('<html><body>Updated source</body></html>').toString('base64');
 const record={format:'webcraft-m1-atomic-snapshot',version:1,id:updated.id,revision:2,
  project:updated,identityLedger:preview.identityLedger,
  receipt:{mode:'reviewed-html-update',persisted:true,revision:2,fromRevision:1,changedPages:['index.html'],reviewedSelectors:[]}};
 const archive=buildM1NativeRevisionArchive(record,{legacyOriginalArchive:preview.originalArchive});
 const loaded=openM1NativeRevisionArchive(archive);
 assert.equal(loaded.record.revision,2);
 assert.equal(loaded.record.receipt.fromRevision,1);
 assert.equal(loaded.record.project.files.find(f=>f.path==='index.html').data,updated.files.find(f=>f.path==='index.html').data);
 assert.deepEqual(loaded.record.identityLedger,preview.identityLedger);
 assert.deepEqual(Buffer.from(loaded.originalArchive),Buffer.from(preview.originalArchive));
});

test('M1-01g altered original backup is rejected even when outer ZIP is repacked with valid CRC',()=>{
 const oldZip=buildPortableProject(fixture());
 const preview=previewLegacySourceMigration(oldZip,{idFactory:ids()});
 const archive=buildM1NativeRevisionArchive(initialized(preview),{legacyOriginalArchive:oldZip});
 const mutated=replaceEntry(archive,'backups/legacy-original.zip',encoder.encode('not the old project'));
 assert.throws(()=>openM1NativeRevisionArchive(mutated),/backup does not match manifest/);
});

test('M1-01g backup from a different project is rejected and original remains usable',()=>{
 const a=previewLegacySourceMigration(fixture('project-a'),{idFactory:ids()});
 const alien=buildPortableProject(fixture('project-b'));
 const snapshot=initialized(a);
 assert.throws(()=>buildM1NativeRevisionArchive(snapshot,{legacyOriginalArchive:alien}),/different project/);
 const local=buildM1NativeRevisionArchive(snapshot);
 assert.deepEqual(openM1NativeRevisionArchive(local).record.project.files,snapshot.project.files);
});
