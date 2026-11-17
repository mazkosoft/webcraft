import test from 'node:test';
import assert from 'node:assert/strict';
import {rankBindingMatches} from '../src/source-bindings.js';
const make=(i)=>({tag:'div',ns:'http://www.w3.org/1999/xhtml',path:`html:1/body:1/div:${i+1}`,parent:'html:1/body:1',siblings:2000,classes:'card',text:`Item ${i}`,attrs:{id:`item-${i}`}});
test('thousands of uniquely identified DOM objects can rebind after large source reorder',()=>{
 const old=Array.from({length:2000},(_,i)=>make(i));
 const changed=old.map((item,i)=>({...item,path:`html:1/body:1/div:${2000-i}`,text:'Edited '+i})).reverse();
 const start=performance.now(),pairs=rankBindingMatches(old,changed);
 assert.equal(pairs.size,2000);
 for(const i of [0,24,500,1999])assert.equal(changed[pairs.get(i)].attrs.id,old[i].attrs.id);
 assert.ok(performance.now()-start<4000,'rebind should avoid a quadratic full-DOM scan');
});

test('repeated siblings with identical image attributes are not silently rebound',()=>{
 const make=(path)=>({tag:'img',ns:'http://www.w3.org/1999/xhtml',path,parent:'html:1/body:1',siblings:2,classes:'tile',text:'',attrs:{src:'same.png',alt:'thumbnail'}});
 const original=[make('x/img:1'),make('x/img:2')],fresh=[make('x/img:1'),make('x/img:2')];
 assert.equal(rankBindingMatches(original,fresh).size,0);
});
