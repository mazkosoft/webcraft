import test from 'node:test';
import assert from 'node:assert/strict';
import {adjustmentIntent,coalesceAdjustment} from '../src/history-intent.js';
const change=(before,after,path='index.html')=>({kind:'patch',path,before:{'#button':{css:{width:before,color:'red'}}},after:{'#button':{css:{width:after,color:'red'}}},label:'调整宽度'});

test('rapid repeated adjustment of exactly one property becomes one reversible command',()=>{
 const first={...change('120px','121px'),at:1000},second=change('121px','122px');
 assert.equal(adjustmentIntent(first),adjustmentIntent(second));
 const merged=coalesceAdjustment(first,second,{at:1300});
 assert.equal(merged.before['#button'].css.width,'120px');
 assert.equal(merged.after['#button'].css.width,'122px');
 assert.equal(merged.at,1300);
});

test('never merge different targets, source files, undo branches, or separate gestures',()=>{
 const first={...change('120px','121px'),at:1000};
 assert.equal(coalesceAdjustment(first,change('121px','122px','other.html'),{at:1100}),null);
 assert.equal(coalesceAdjustment(first,change('121px','122px'),{at:2000}),null);
 assert.equal(coalesceAdjustment(first,change('121px','122px'),{at:1100,redoCount:1}),null);
 assert.equal(coalesceAdjustment(first,change('100px','122px'),{at:1100}),null);
 assert.equal(coalesceAdjustment(first,{kind:'file',path:'index.html',before:'a',after:'b'},{at:1100}),null);
 assert.equal(adjustmentIntent({kind:'patch',path:'p',before:{a:{}},after:{a:{element:{kind:'image'}}}}),null);
 const mixed=change('121px','122px');mixed.after['#button'].css.color='blue';assert.equal(coalesceAdjustment(first,mixed,{at:1100}),null);
});
