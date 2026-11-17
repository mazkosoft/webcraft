import test from 'node:test';
import assert from 'node:assert/strict';
import {createSourceIdentityLedger} from '../src/source-identity-migration.js';
import {prepareReviewedSourceHTMLUpdate} from '../src/source-reviewed-transaction.js';

const base=()=>({id:'m1-review-source',name:'Source',entry:'index.html',runScripts:false,
 files:[{path:'index.html',data:btoa('<section id="parent"><h1 id="hero">Old</h1></section>')},
  {path:'assets/icon.svg',data:btoa('<svg/>')}],
 patches:{'index.html':{'#hero':{text:'Edited'}}}});
const ledgerFor=project=>createSourceIdentityLedger(project,{idFactory:(()=>{let n=0;return ()=>('contract-id-'+(++n));})()});

test('M1-01e rejects mutations to patches or non-HTML assets before browser parsing',()=>{
 const before=base(),ledger=ledgerFor(before);
 const changed=structuredClone(before);changed.files[0].data=btoa('<h1>Changed</h1>');
 changed.patches['index.html']['#hero'].text='Unexpected patch mutation';
 assert.throws(()=>prepareReviewedSourceHTMLUpdate(before,changed,ledger),/Only existing HTML source bytes/);
 const modifiedAsset=structuredClone(before);modifiedAsset.files[1].data=btoa('<svg><path/></svg>');
 assert.throws(()=>prepareReviewedSourceHTMLUpdate(before,modifiedAsset,ledger),/Non-HTML assets/);
 assert.equal(before.patches['index.html']['#hero'].text,'Edited');
});

test('M1-01e refuses page rename, project mismatch and no-op without mutations',()=>{
 const before=base(),ledger=ledgerFor(before),old=structuredClone(before);
 const renamed=structuredClone(before);renamed.files[0].path='bio.html';renamed.entry='bio.html';
 renamed.patches['bio.html']=renamed.patches['index.html'];delete renamed.patches['index.html'];
 assert.throws(()=>prepareReviewedSourceHTMLUpdate(before,renamed,ledger),/separate migration/);
 const wrong=structuredClone(before);wrong.id='different-source';wrong.files[0].data=btoa('<h1>New</h1>');
 assert.throws(()=>prepareReviewedSourceHTMLUpdate(before,wrong,ledger),/project or review decisions/);
 assert.throws(()=>prepareReviewedSourceHTMLUpdate(before,before,ledger),/No HTML changes/);
 assert.deepEqual(before,old);
});

test('M1-01e never guesses reviewed bindings when browser DOM is unavailable',()=>{
 if(typeof document!=='undefined')return;
 const before=base(),ledger=ledgerFor(before),changed=structuredClone(before);
 changed.files[0].data=btoa('<section id="parent"><h1 id="hero">New</h1></section>');
 const original=structuredClone(before);
 assert.throws(()=>prepareReviewedSourceHTMLUpdate(before,changed,ledger),/Browser HTML template parsing is required/);
 assert.deepEqual(before,original);
});
