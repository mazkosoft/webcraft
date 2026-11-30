import assert from 'node:assert/strict';
import test from 'node:test';
import {canReplayPaintHistory} from '../src/history-intent.js';
const target='#card',origin={tag:'article',namespace:'http://www.w3.org/1999/xhtml'};
const patch=(before,after)=>({kind:'patch',path:'index.html',before,after});
test('first paint edit can replay on an existing preview without requiring source reload',()=>{
 assert.equal(canReplayPaintHistory(patch({}, {[target]:{binding:origin,css:{'border-radius':'22px'}}})),true);
 assert.equal(canReplayPaintHistory(patch({[target]:{binding:origin,css:{color:'#111'}}},{[target]:{binding:origin,css:{color:'#222'}}})),true);
});
test('live replay rejects mixed edits, scoped changes, different or ambiguous bindings and source-dependent CSS',()=>{
 const originPaint={binding:origin,css:{color:'#222'}};
 const deltas=[
  {[target]:{...originPaint,design:{hidden:true}}},
  {[target]:{...originPaint,variants:{mobile:{css:{color:'#333'}}}}},
  {[target]:{...originPaint,attributes:{href:'work.html'}}},
  {[target]:{...originPaint,binding:{tag:'a',namespace:origin.namespace}}},
  {[target]:{...originPaint,css:{'background-image':'url(./image.png)'}}},
  {[target]:{...originPaint,css:{width:'200px'}}},
  {[target]:{...originPaint},'#other':{css:{width:'200px'}}}
 ];
 for(const delta of deltas)assert.equal(canReplayPaintHistory(patch({[target]:{binding:origin,css:{color:'#111'}}},delta)),false);
 assert.equal(canReplayPaintHistory({...patch({},{[target]:originPaint}),kind:'file'}),false);
});

test('bounded multi-target paint replays atomically only when every target is eligible',()=>{
 const before={'#card':{binding:origin,css:{opacity:'0.57'}},'#other':{binding:origin,css:{opacity:'0.82'}}};
 const after={'#card':{binding:origin,css:{opacity:'0.5'}},'#other':{binding:origin,css:{opacity:'0.5'}}};
 assert.equal(canReplayPaintHistory(patch(before,after)),true);
 assert.equal(canReplayPaintHistory(patch(after,before)),true);
 const many=Object.fromEntries(Array.from({length:33},(_,i)=>['#item-'+i,{css:{opacity:'0.5'}}]));
 assert.equal(canReplayPaintHistory(patch({},many)),false);
 const mixed={...after,'#other':{...after['#other'],attributes:{title:'unknown'}}};
 assert.equal(canReplayPaintHistory(patch(before,mixed)),false);
});
