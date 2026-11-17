import assert from 'node:assert/strict';
import {test} from 'node:test';
import {filterStyleRules} from '../src/css-library.js';
const rule=(id,selector,css={},conditions=[])=>({id,key:'style.css',path:'style.css',selector,effectiveSelector:selector,css,conditions,kind:'style'});
test('style library filters real syntax, file identity and user aliases',()=>{
 const rules=[rule('a','.a'),rule('b','.a::after'),rule('c','.a:hover'),rule('d','.a',{},['@media(max-width:600px)']),rule('e',':root',{'--accent':'red'})];
 assert.deepEqual(filterStyleRules(rules,{kind:'pseudo'}).map(r=>r.id),['b']);
 assert.deepEqual(filterStyleRules(rules,{kind:'state'}).map(r=>r.id),['c']);
 assert.deepEqual(filterStyleRules(rules,{kind:'conditional'}).map(r=>r.id),['d']);
 assert.deepEqual(filterStyleRules(rules,{query:'高光',items:{b:{name:'高光'}}}).map(r=>r.id),['b']);
 assert.deepEqual(filterStyleRules(rules,{kind:'favorites',items:{a:{favorite:true}}}).map(r=>r.id),['a']);
 assert.equal(filterStyleRules(rules,{source:'other.css'}).length,0);
});
