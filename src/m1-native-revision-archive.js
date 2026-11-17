/**
 * M1-01g: opt-in, read-only legacy-source migration preview and a versioned
 * native ZIP envelope. Does not open IndexedDB, mutate old ZIPs or change
 * the production project's editable source. Freeform v3 is NOT converted.
 *
 * The embedded legacy portable ZIP preserves its established source/ and
 * site/ validation and history; M1 metadata keeps identity and revision.
 */
import {validateSource} from './source-project.js';
import {createSourceIdentityLedger} from './source-identity-migration.js';
import {validateM1RevisionSnapshot} from './m1-atomic-revision-store.js';
import {buildPortableProject,openPortableProject} from './native-project.js';
import {zipBytes,readStoredZip,crc32} from './zip.js';

export const M1_NATIVE_ARCHIVE_FORMAT='webcraft-m1-native-revision';
export const M1_NATIVE_ARCHIVE_VERSION=1;
const MANIFEST='webcraft-m1-revision.json';
const CURRENT='editable/current-project.zip';
const ORIGINAL='backups/legacy-original.zip';
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
const clone=x=>structuredClone(x);
const asBytes=x=>x instanceof Uint8Array?new Uint8Array(x):x instanceof ArrayBuffer?new Uint8Array(x.slice(0)):null;
const canonical=x=>JSON.stringify(x,(key,value)=>{
 if(value&&typeof value==='object'&&!Array.isArray(value)){
  return Object.fromEntries(Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0));
 }
 return value;
});
const same=(a,b)=>canonical(a)===canonical(b);
const exactKeys=(value,keys)=>{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const actual=Object.keys(value).sort();
 return actual.length===keys.length&&keys.every(key=>actual.includes(key));
};
const checkExtra=files=>{
 if(files.size!==2&&files.size!==3)throw new Error('M1 archive contains missing or unexpected entries');
 for(const path of files.keys())
  if(path!==MANIFEST&&path!==CURRENT&&path!==ORIGINAL)throw new Error('M1 archive contains unexpected file: '+path);
 if(!files.has(MANIFEST)||!files.has(CURRENT))throw new Error('M1 archive missing project metadata or editable ZIP');
};

function readOldPortable(bytes){
 const opened=openPortableProject(bytes);
 return {project:validateSource(clone(opened.project)),
  journal:clone(opened.journal),presets:clone(opened.presets),
  siteFiles:opened.siteFiles};
}

/**
 * Preview a previously exported *source-workbench* project: legacy native ZIP
 * or the user's original JSON project. No IDB writes happen. A deterministic
 * ID factory may be injected for automated migration tests.
 */
export function previewLegacySourceMigration(input,{idFactory}={}){
 const bytes=asBytes(input);
 const old=bytes?readOldPortable(bytes):null;
 const project=old?old.project:validateSource(clone(input));
 const identityLedger=createSourceIdentityLedger(project,idFactory?{idFactory}:{});
 return {
  format:'webcraft-m1-migration-preview',version:1,
  status:'awaiting-opt-in',sourceType:bytes?'portable-v1':'source-json',
  project:clone(project),identityLedger:clone(identityLedger),
  journal:old?clone(old.journal):{undo:[],redo:[]},
  presets:old?clone(old.presets):[],
  originalArchive:bytes?new Uint8Array(bytes):null,
  persisted:false
 };
}

/**
 * Create an M1 ZIP from a validated, persisted-format M1 revision snapshot.
 * The receipt format alone cannot prove trusted storage provenance.
 * An optional legacyOriginalArchive is preserved byte-for-byte for recovery.
 * The original backup is never substituted for the current editable project.
 */
export function buildM1NativeRevisionArchive(input,{
 legacyOriginalArchive=null,journal={undo:[],redo:[]},presets=[]
}={}){
 const record=validateM1RevisionSnapshot(input);
 if(!journal||!Array.isArray(journal.undo)||!Array.isArray(journal.redo)||!Array.isArray(presets))
  throw new Error('M1 history or preset options are invalid');
 const current=buildPortableProject(record.project,{
  history:clone(journal.undo),redo:clone(journal.redo),presets:clone(presets)});
 const reloaded=readOldPortable(current);
 if(!same(reloaded.project,record.project))
  throw new Error('M1 editable project changed during export');
 const original=legacyOriginalArchive==null?null:asBytes(legacyOriginalArchive);
 if(legacyOriginalArchive!=null&&!original)throw new Error('M1 original backup must be a ZIP');
 if(original){
  const restored=readOldPortable(original);
  if(restored.project.id!==record.id)
   throw new Error('M1 original backup belongs to a different project');
 }
 const manifest={
  format:M1_NATIVE_ARCHIVE_FORMAT,version:M1_NATIVE_ARCHIVE_VERSION,
  id:record.id,revision:record.revision,identityLedger:clone(record.identityLedger),
  receipt:clone(record.receipt),editableCRC32:crc32(current),
  originalCRC32:original?crc32(original):null
 };
 const files={[MANIFEST]:encoder.encode(JSON.stringify(manifest,null,2)),[CURRENT]:current};
 if(original)files[ORIGINAL]=original;
 const bytes=zipBytes(files);
 if(bytes.length>220*1024*1024)throw new Error('M1 native ZIP exceeds size cap');
 return bytes;
}

/**
 * Entire ZIP is verified BEFORE returning a detached, not-yet-imported record.
 * CRC32 is for accidental corruption/inconsistency checks, not a signature
 * against an attacker able to rewrite the manifest and all ZIP checksums.
 */
export function openM1NativeRevisionArchive(input){
 const bytes=asBytes(input);
 if(!bytes)throw new Error('M1 native import expects ZIP bytes');
 const files=readStoredZip(bytes,{maxFiles:3,maxTotalBytes:220*1024*1024});
 checkExtra(files);
 if(files.get(MANIFEST).length>10*1024*1024)throw new Error('M1 manifest exceeds size cap');
 let manifest;
 try{manifest=JSON.parse(decoder.decode(files.get(MANIFEST)));}
 catch{throw new Error('M1 manifest is not valid UTF-8 JSON');}
 if(!exactKeys(manifest,['format','version','id','revision','identityLedger','receipt','editableCRC32','originalCRC32'])||
  manifest.format!==M1_NATIVE_ARCHIVE_FORMAT||manifest.version!==M1_NATIVE_ARCHIVE_VERSION)
  throw new Error('M1 native archive format or version unsupported');
 const current=files.get(CURRENT);
 if(crc32(current)!==manifest.editableCRC32)throw new Error('M1 editable ZIP does not match manifest');
 const original=files.get(ORIGINAL)||null;
 if((original===null)!==(manifest.originalCRC32===null)||
  original&&crc32(original)!==manifest.originalCRC32)
  throw new Error('M1 legacy original backup does not match manifest');
 const restored=readOldPortable(current);
 if(original){
  const originalRestored=readOldPortable(original);
  if(originalRestored.project.id!==restored.project.id)
   throw new Error('M1 legacy original belongs to another project');
 }
 const record=validateM1RevisionSnapshot({
  format:'webcraft-m1-atomic-snapshot',version:1,
  id:manifest.id,revision:manifest.revision,project:restored.project,
  identityLedger:manifest.identityLedger,receipt:manifest.receipt
 });
 return {format:M1_NATIVE_ARCHIVE_FORMAT,version:1,
  status:'validated-not-imported',record:clone(record),
  journal:clone(restored.journal),presets:clone(restored.presets),
  originalArchive:original?new Uint8Array(original):null,
  siteFiles:restored.siteFiles,persisted:false};
}
