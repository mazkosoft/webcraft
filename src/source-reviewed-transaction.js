/**
 * M1-01e: review-gated, detached in-memory source update transaction.
 *
 * This is deliberately NOT an IndexedDB or ZIP persistence transaction.
 * No project, binding cache, history or identity ledger is mutated in place.
 * Only same-path UTF-8 HTML byte changes are supported in this slice.
 */
import {validateSource} from './source-project.js';
import {validateSourceIdentityLedger} from './source-identity-migration.js';
import {planDOMRebindingCandidates} from './source-dom-rebinding.js';

const own=(o,key)=>Object.prototype.hasOwnProperty.call(o,key);
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const copy=x=>structuredClone(x);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// Keep the original reviewed closure private: a caller may edit public report
// fields or overwrite `commit`, but cannot forge an approved handoff.
const preparedCommitFunctions=new WeakMap();
export function executeTrustedReviewedHandoff(prepared,project,ledger){
 const commit=preparedCommitFunctions.get(prepared);
 if(!commit)throw new Error('M1 reviewed transaction was not prepared by this module');
 return commit(project,ledger);
}
const decode=data=>{
 const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
 return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
};

/**
 * Browser-only preparation. This pure stage does not write to disk or storage.
 * decisions[page][legacySelector] = 'confirm' | 'reject'
 * Every proposed transfer must be explicitly confirmed. A conflict cannot
 * be confirmed into acceptance; it requires a separate resolution workflow.
 */
export function prepareReviewedSourceHTMLUpdate(baseInput,proposedInput,ledgerInput,decisions={}){
 const base=validateSource(copy(baseInput));
 const proposed=validateSource(copy(proposedInput));
 const ledger=validateSourceIdentityLedger(base,ledgerInput);
 if(base.id!==proposed.id||!record(decisions)||Object.keys(decisions).some(page=>!record(decisions[page])))
  throw new Error('Transaction project or review decisions are invalid');

 const baseline=copy(base),baselineLedger=copy(ledger);
 // Source file order, page names, entry, patches, metadata and assets may NOT
 // change in this slice. Disallow unstated edits to other fields as well.
 if(base.files.length!==proposed.files.length)
  throw new Error('File addition or deletion needs a separate migration');
 const stagedShape=copy(base),changedPages=[];
 for(let i=0;i<base.files.length;i++){
  const before=base.files[i],after=proposed.files[i];
  if(before.path!==after.path)throw new Error('Page or asset rename needs a separate migration');
  if(before.data!==after.data){
   if(!/\.html?$/i.test(before.path))throw new Error('Non-HTML assets cannot be changed in this transaction');
   changedPages.push(before.path);
   stagedShape.files[i].data=after.data;
  }
 }
 if(!same(stagedShape,proposed))
  throw new Error('Only existing HTML source bytes may change; patches and metadata must be unchanged');
 if(!changedPages.length)throw new Error('No HTML changes to prepare');

 // The ledger has the same page/selector keys before and after because no
 // semantic project edit is permitted in this transaction.
 validateSourceIdentityLedger(proposed,ledger);
 const changed=new Set(changedPages),review=[],conflicts=[],unknown=[];
 for(const [page,choices] of Object.entries(decisions)){
  if(!changed.has(page))throw new Error('Review decision references an unchanged or unknown page');
  for(const [selector,action] of Object.entries(choices)){
   if(!own(base.patches[page]||{},selector)||!['confirm','reject'].includes(action))
    throw new Error('Unknown selector or action in review decisions');
  }
 }
 for(const path of changedPages){
  const selectors=Object.keys(base.patches[path]||{});
  const before=decode(base.files.find(f=>f.path===path).data);
  const after=decode(proposed.files.find(f=>f.path===path).data);
  const evidence=planDOMRebindingCandidates(before,after,selectors);
  const bySelector=new Map(evidence.candidates.map(candidate=>[candidate.selector,candidate]));
  const ambiguous=new Map(evidence.unresolved.map(conflict=>[conflict.selector,conflict]));
  if(base.editorBindings?.[path]){
   conflicts.push({page:path,reason:'cached-binding-requires-rebuild'});
  }
  if(base.bindingDiagnostics?.[path]){
   conflicts.push({page:path,reason:'cached-binding-diagnostics-require-rebuild'});
  }
  for(const selector of selectors){
   const decision=decisions[path]?.[selector]||'pending';
   const candidate=bySelector.get(selector);
   const issue=ambiguous.get(selector);
   if(!candidate||issue){
    conflicts.push({page:path,selector,reason:issue?.reason||'missing-rebinding-evidence'});
    if(decision==='confirm')unknown.push({page:path,selector,reason:'cannot-confirm-conflict'});
    continue;
   }
   const item={page:path,selector,toSelector:candidate.toSelector,
    anchorType:candidate.anchorType,parentAnchor:copy(candidate.parentAnchor),
    decision,status:decision==='confirm'?'review-confirmed':decision==='reject'?'review-rejected':'review-pending'};
   review.push(item);
   if(decision!=='confirm')unknown.push({page:path,selector,reason:item.status});
  }
 }
 const ready=!conflicts.length&&!unknown.length;
 const result={
  format:'webcraft-source-html-transaction-preview',version:1,
  status:ready?'ready-in-memory':'blocked',
  changedPages:[...changedPages],review:copy(review),conflicts:copy(conflicts),
  pendingOrRejected:copy(unknown),reviewedCount:review.filter(x=>x.decision==='confirm').length,
  projectMutation:false,requiresDiskCommit:true
 };
 const snapshot=copy(proposed),snapshotLedger=copy(ledger);
 const prepared={
  ...result,
  /**
   * A compare-and-swap style in-memory handoff. All caller state remains
   * untouched. The persistence boundary must later atomically store both
   * returned snapshots or neither; no such storage is performed here.
   */
  commit(currentProject,currentLedger){
   if(!ready)throw new Error('Review conflicts or pending decisions prevent commit');
   // A unique candidate is NOT enough to save old selector-keyed patches.
   // Keeping stale keys would strand DOM/SVG edits after a class rename.
   // M1 D1 must atomically rekey patches, UUID ledger and reversible history.
   if(review.some(item=>item.toSelector!==item.selector))
    throw new Error('Selector changed: use the reviewed DOM/SVG rebinding transaction');
   let current;
   try{current=validateSource(copy(currentProject));}
   catch{throw new Error('Current project no longer matches prepared revision');}
   if(!same(current,baseline)||!same(currentLedger,baselineLedger))
    throw new Error('Current project or identity ledger changed since preparation');
   return {
    project:copy(snapshot),identityLedger:copy(snapshotLedger),
    receipt:{format:'webcraft-source-html-transaction-receipt',version:1,
     mode:'detached-memory-only',projectId:baseline.id,
     changedPages:[...changedPages],reviewedSelectors:review.map(item=>({page:item.page,selector:item.selector})),
     persisted:false}
   };
  }
 };
 preparedCommitFunctions.set(prepared,prepared.commit);
 return prepared;
}
