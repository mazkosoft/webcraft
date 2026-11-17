import test from 'node:test';import assert from 'node:assert/strict';
import {bindingScore,rankBindingMatches} from '../src/source-bindings.js';
const d=(path,text,extra={})=>({tag:'div',ns:'http://www.w3.org/1999/xhtml',path,parent:'html:1/body:1',siblings:1,classes:'card',text,attrs:{},...extra});
test('unique structural position survives a textual change without a new id',()=>{
 const match=rankBindingMatches([d('html:1/body:1/div:1','Old')],[d('html:1/body:1/div:1','New')]);assert.equal(match.get(0),0);
});
test('ambiguous sibling position changes never silently rebind a patch',()=>{
 const old=[d('x/div:1','A',{siblings:2}),d('x/div:2','B',{siblings:2})];
 const fresh=[d('x/div:1','Inserted',{siblings:3}),d('x/div:2','A',{siblings:3}),d('x/div:3','B',{siblings:3})];
 const match=rankBindingMatches(old,fresh);assert.equal(match.size,0);
 assert.equal(bindingScore(old[0],fresh[0]),-Infinity);
});
test('matching stable IDs wins over moved positions',()=>{
 const old=d('x/div:1','Old',{siblings:2,attrs:{id:'hero'}});
 const fresh=d('x/div:4','New',{siblings:4,attrs:{id:'hero'}});
 assert.equal(rankBindingMatches([old],[fresh]).get(0),0);
});

test('unlabelled repeated images have no safe identity, even with matching positions',()=>{
 const before=[d('x/div:1','',{siblings:2}),d('x/div:2','',{siblings:2})];
 const after=[d('x/div:1','',{siblings:3}),d('x/div:2','',{siblings:3}),d('x/div:3','',{siblings:3})];
 assert.equal(rankBindingMatches(before,after).size,0);
});
test('identical repeated text siblings do not rebind by position alone',()=>{
 const before=[d('x/div:1','Read more',{siblings:2}),d('x/div:2','Read more',{siblings:2})];
 const after=[d('x/div:1','Read more',{siblings:2}),d('x/div:2','Read more',{siblings:2})];
 assert.equal(rankBindingMatches(before,after).size,0);
});
