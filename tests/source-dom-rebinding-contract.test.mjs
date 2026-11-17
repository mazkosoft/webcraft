import test from 'node:test';
import assert from 'node:assert/strict';
import {planDOMRebindingCandidates} from '../src/source-dom-rebinding.js';

test('M1-01d rejects oversized or malformed untrusted source before DOM parsing',()=>{
 assert.throws(()=>planDOMRebindingCandidates(null,'',[]),/input too large or malformed/);
 assert.throws(()=>planDOMRebindingCandidates('','x'.repeat(2_000_001),[]),/input too large or malformed/);
 assert.throws(()=>planDOMRebindingCandidates('','',[1]),/input too large or malformed/);
 assert.throws(()=>planDOMRebindingCandidates('','',Array.from({length:501},(_,i)=>'x'+i)),/input too large or malformed/);
});

test('M1-01d rejects duplicate or dangerous selector lengths',()=>{
 assert.throws(()=>planDOMRebindingCandidates('','',['#a','#a']),/Repeated patch selectors/);
 assert.throws(()=>planDOMRebindingCandidates('','',['x'.repeat(3001)]),/input too large or malformed/);
});

test('M1-01d source planner fails closed when no inert browser DOM is available',()=>{
 if(typeof document==='undefined')
  assert.throws(()=>planDOMRebindingCandidates('<div id="x"></div>','<div id="x"></div>',['#x']),/Browser HTML template parsing is required/);
});
