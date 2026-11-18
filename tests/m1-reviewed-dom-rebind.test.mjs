import test from 'node:test';
import assert from 'node:assert/strict';
import {validateM1RebindHistoryChange,applyM1RebindHistoryProject,
 applyM1RebindHistoryLedger,readM1RebindHistoryState,
 collectM1RebindRelationships} from '../src/m1-reviewed-dom-rebind.js';
import {createSourceIdentityLedger,validateSourceIdentityLedger} from '../src/source-identity-migration.js';
import {auditM1SourceCommandSnapshot} from '../src/m1-command-snapshot-audit.js';
import {validateM1RevisionSnapshot} from '../src/m1-atomic-revision-store.js';

const encode=s=>Buffer.from(s,'utf8').toString('base64'),deep=x=>structuredClone(x);
const eq=(a,b)=>JSON.stringify(a,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
 Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v)===
 JSON.stringify(b,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
 Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v);
function fixture(){
 const before={id:'m1-d1-unit-project',name:'D1 test',entry:'index.html',runScripts:false,
  files:[{path:'index.html',data:encode('<html><body><main id="container"><h1 id="title" class="old">Old</h1></main></body></html>')}],
  patches:{'index.html':{'.old':{text:'Edited',
   behavior:{event:'click',action:'toggle-hidden',target:'.old'}}}}};
 let count=0;
 const ledger=createSourceIdentityLedger(before,{idFactory:()=> 'm1-d1-identity-'+(++count)});
 const after=deep(before);
 after.files[0].data=encode('<html><body><main id="container"><h1 id="title" class="new">New</h1></main></body></html>');
 after.patches['index.html']={'#title':deep(before.patches['index.html']['.old'])};
 after.patches['index.html']['#title'].behavior.target='#title';
 const change={kind:'rebind',path:'index.html',
  before:{data:before.files[0].data,patches:deep(before.patches['index.html'])},
  after:{data:after.files[0].data,patches:deep(after.patches['index.html'])},
  mapping:[{from:'.old',to:'#title',id:ledger.pages['index.html'].nodes['.old']}]};
 return {before,after,ledger,change};
}
test('D2 identifies each independent interaction reference with a separate approval key',()=>{
 const {before}=fixture();
 before.patches['index.html']['.extra']={behavior:{event:'click',action:'toggle-hidden',target:'.old'}};
 const items=collectM1RebindRelationships(before,'index.html',[
  {selector:'.old',toSelector:'#title'},
  {selector:'.extra',toSelector:'#extra'}]);
 assert.equal(items.length,2);
 assert.deepEqual(items.map(item=>item.from),['.old','.old']);
 assert.deepEqual(items.map(item=>item.to),['#title','#title']);
 assert.equal(new Set(items.map(item=>item.approvalKey)).size,2);
 const unchanged=collectM1RebindRelationships(before,'index.html',[
  {selector:'.old',toSelector:'.old'},
  {selector:'.extra',toSelector:'.extra'}]);
 assert.equal(unchanged.length,0);
});
test('D1/D2 reversible file/patch plus behavior target migration carries a stable ledger identity',()=>{
 const {before,after,ledger,change}=fixture();
 assert.doesNotThrow(()=>validateM1RebindHistoryChange(change));
 const project=deep(before),next=applyM1RebindHistoryProject(project,change,{forward:true});
 assert.equal(next.refresh,true);assert.ok(eq(project,after));
 assert.equal(project.patches['index.html']['#title'].behavior.target,'#title');
 const migrated=applyM1RebindHistoryLedger(before,project,ledger,change,{forward:true});
 assert.equal(migrated.pages['index.html'].nodes['#title'],ledger.pages['index.html'].nodes['.old']);
 assert.doesNotThrow(()=>validateSourceIdentityLedger(project,migrated));
 const oldProject=deep(project);applyM1RebindHistoryProject(oldProject,change,{forward:false});
 const restored=applyM1RebindHistoryLedger(project,oldProject,migrated,change,{forward:false});
 assert.ok(eq(oldProject,before));assert.ok(eq(restored,ledger));
 assert.equal(oldProject.patches['index.html']['.old'].behavior.target,'.old');
});
test('D1 history fails closed on inconsistent source bytes and leaves external source unchanged',()=>{
 const {after,change}=fixture();
 const tampered=deep(after);tampered.files[0].data=encode('different');
 const previous=deep(tampered);
 assert.throws(()=>applyM1RebindHistoryProject(tampered,change,{forward:false}),/不一致/);
 assert.deepEqual(tampered,previous);
});
test('D1 immutable UUID proof and one-to-one selector mapping cannot be forged',()=>{
 const {before,after,ledger,change}=fixture();
 for(const corrupt of [
  x=>x.mapping[0].id='another-id-9999',
  x=>x.mapping[0].to='#not-registered',
  x=>x.after.patches['#title'].text='Replaced patch',
  x=>x.after.patches['#title'].behavior.target='.old',
  x=>x.mapping.push({...x.mapping[0]}),
  x=>x.mapping[0].from='#missing'
 ]){
  const bad=deep(change);corrupt(bad);
  let rejected=false;
  try{
   validateM1RebindHistoryChange(bad);
   const project=deep(before);
   applyM1RebindHistoryProject(project,bad,{forward:true});
   applyM1RebindHistoryLedger(before,after,ledger,bad,{forward:true});
  }catch{rejected=true;}
  assert.ok(rejected);
 }
});
test('D1 complete undo + redo snapshot audit recognizes one reversible DOM/SVG rebind operation',()=>{
 const {before,after,change}=fixture();
 const report=auditM1SourceCommandSnapshot(after,{undo:[change],redo:[]});
 assert.equal(report.status,'pass',JSON.stringify(report.issues));
 assert.equal(report.checked.undo,1);assert.equal(report.checked.roundtrips,1);
 assert.equal(readM1RebindHistoryState(after,change).data,after.files[0].data);
});
test('D1 invalid rebind receipts and malformed snapshots cannot pass M1 revision validation',()=>{
 const {after,ledger,change,before}=fixture();
 const finalLedger=applyM1RebindHistoryLedger(before,after,ledger,change,{forward:true});
 const record={format:'webcraft-m1-atomic-snapshot',version:1,
  id:after.id,revision:2,project:after,identityLedger:finalLedger,
  receipt:{mode:'reviewed-dom-rebind',persisted:true,revision:2,fromRevision:1,
   page:'index.html',mapped:1,direction:'apply'}};
 assert.doesNotThrow(()=>validateM1RevisionSnapshot(record));
 for(const mutate of [
  x=>x.receipt.page='missing.html',
  x=>x.receipt.mapped=0,
  x=>x.receipt.direction='reverse',
  x=>x.receipt.fromRevision=0,
  x=>x.receipt.secret='unreviewed'
 ]){
  const bad=deep(record);mutate(bad);
  assert.throws(()=>validateM1RevisionSnapshot(bad));
 }
});
