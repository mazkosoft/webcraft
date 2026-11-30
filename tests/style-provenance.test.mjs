import test from 'node:test';
import assert from 'node:assert/strict';
import {explainStyleProperty,removeScopedCSSOverride} from '../src/style-provenance.js';
const row=(selector,properties,options={})=>({selector,properties,depth:0,...options});
test('simple source competition uses importance, selector specificity, then source order',()=>{
 const rules=[row('.tile',{color:'#345'}),row('#hero',{color:'#456'}),row('.tile',{color:'#567'})];
 assert.equal(explainStyleProperty({rules},'color').source.selector,'#hero');
 rules.push(row('.tile',{color:'#678 !important'},{conditions:['(max-width: 480px)']}));
 assert.deepEqual(explainStyleProperty({rules},'color').source.conditions,['(max-width: 480px)']);
 rules.push(row('style 属性',{color:'#789 !important'},{kind:'override'}));
 assert.equal(explainStyleProperty({rules},'color').kind,'override');
});
test('inherited properties use the closest parent; width never inherits implicitly',()=>{
 const data={computed:{color:'rgb(51, 68, 85)','--accent':'#345'},rules:[row(':root',{'--accent':'#345'},{depth:4}),row('.theme',{color:'var(--accent)',width:'90px'},{depth:1})]};
 const result=explainStyleProperty(data,'color');assert.equal(result.kind,'inherited');assert.equal(result.source.selector,'.theme');assert.deepEqual(result.variables,[{name:'--accent',value:'#345'}]);
 assert.equal(explainStyleProperty(data,'width').kind,'browser');
});
test('unsupported cascade precedence is reported as uncertain without guessing',()=>{
 for(const data of [{unreadable:['remote.css'],rules:[row('.tile',{color:'red'})]},{rules:[row('.tile',{color:'red'}),row(':is(.tile, #hero)',{color:'blue'})]},{rules:[row('.tile',{color:'red'},{uncertain:true})]},{rules:[row('.tile',{all:'revert'})]}])assert.equal(explainStyleProperty(data,'color').kind,'uncertain');
});
test('removing current width override leaves inherited base, other breakpoints and source untouched',()=>{
 const patch={css:{color:'red',width:'100px'},variants:{mobile:{css:{color:'blue',height:'80px'}},tablet:{css:{color:'green'}}}};
 const result=removeScopedCSSOverride(patch,'color',{band:'mobile'});
 assert.equal(result.css.color,'red');assert.deepEqual(result.variants.mobile.css,{height:'80px'});assert.equal(result.variants.tablet.css.color,'green');assert.equal(patch.variants.mobile.css.color,'blue');
 assert.equal(removeScopedCSSOverride(patch,'width',{band:'mobile'}),null);
 const pseudo={appearance:{after:{css:{opacity:'.3'}}},variants:{mobile:{appearance:{after:{css:{opacity:'.5'}}}}}};
 assert.equal(removeScopedCSSOverride(pseudo,'opacity',{band:'mobile',part:'after'}).appearance.after.css.opacity,'.3');
});
