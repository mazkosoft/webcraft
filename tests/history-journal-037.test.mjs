import test from 'node:test';import assert from 'node:assert/strict';
import {packJournal,unpackJournal,JOURNAL_BUDGET,JOURNAL_LIMIT} from '../src/history-journal.js';
test('undo/redo history can be persisted and loaded without mutation',()=>{
 const step={kind:'file',path:'index.html',before:'A',after:'B'};
 const packed=packJournal([step],[]);step.after='WRONG';
 assert.deepEqual(unpackJournal(packed),{undo:[{kind:'file',path:'index.html',before:'A',after:'B'}],redo:[]});
});
test('large histories are bounded to keep IndexedDB saves usable',()=>{
 const step=i=>({kind:'file',path:'index.html',before:'A'.repeat(75000)+i,after:'B'.repeat(75000)+i});
 const packed=packJournal(Array.from({length:80},(_,i)=>step(i)),[]);
 assert.ok(packed.undo.length<=JOURNAL_LIMIT);
 assert.ok(JSON.stringify(packed).length<=JOURNAL_BUDGET);
 assert.ok(packed.undo.at(-1).after.endsWith('79'));
});
test('malformed history is ignored safely',()=>{
 assert.deepEqual(unpackJournal({format:'homepage-studio-history',version:1,undo:[{kind:'fake',path:'a',before:1,after:2}],redo:[]}),{undo:[],redo:[]});
 assert.deepEqual(unpackJournal({version:2}),{undo:[],redo:[]});
});
