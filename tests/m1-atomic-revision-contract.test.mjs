import test from 'node:test';
import assert from 'node:assert/strict';
import {openM1AtomicRevisionStore,deleteM1AtomicTestDatabase} from '../src/m1-atomic-revision-store.js';
import {executeTrustedReviewedHandoff} from '../src/source-reviewed-transaction.js';

test('M1-01f prevents invalid database names from touching production storage',async()=>{
 await assert.rejects(openM1AtomicRevisionStore({dbName:'homepage-studio'}),/experimental database name is invalid/);
 await assert.rejects(openM1AtomicRevisionStore({dbName:'webcraft-m1-atomic-v1'+('x'.repeat(140))}),/experimental database name is invalid/);
 assert.throws(()=>deleteM1AtomicTestDatabase('homepage-studio'),/experimental database name is invalid/);
 assert.throws(()=>deleteM1AtomicTestDatabase('webcraft-m1-atomic-v1'),/Only temporary M1 test databases/);
});

test('M1-01f cannot forge a trusted M1-01e review closure',()=>{
 const fake={commit:()=>({project:{},identityLedger:{},receipt:{persisted:false}})};
 assert.throws(()=>executeTrustedReviewedHandoff(fake,{},{}),/not prepared by this module/);
});

test('M1-01f isolated store cannot claim persistence when IndexedDB is absent',async()=>{
 if(typeof indexedDB==='undefined')
  await assert.rejects(openM1AtomicRevisionStore({dbName:'webcraft-m1-atomic-v1-test-node'}),/indexedDB is not defined/);
});
