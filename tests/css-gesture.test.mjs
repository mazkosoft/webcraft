import {test} from 'node:test';import assert from 'node:assert/strict';
import {cssFromGesture} from '../src/css-gesture.js';
test('native canvas size keeps CSS units and move/rotate do not create instance geometry',()=>{
 const result=cssFromGesture({css:{width:'50%',translate:'10px 4px',rotate:'5deg'},used:{width:'200px',height:'80px',translate:'10px 4px',rotate:'5deg',scale:'none'},patch:{design:{width:240,x:20,y:10,rotation:15}},before:{}});
 assert.equal(result.width,'60%');assert.equal(result.translate,'calc(10px + 20px) calc(4px + 10px)');assert.equal(result.rotate,'calc(5deg + 15deg)');assert.equal(result.design,undefined);
});
test('pseudo and SVG geometry map into actual source CSS declarations',()=>{
 assert.equal(cssFromGesture({css:{width:'var(--w)'},used:{width:'100px'},part:'after',before:{},patch:{appearance:{after:{css:{width:'130px',opacity:'.5'}}}}}).width,'calc(var(--w) + 30px)');
 assert.equal(cssFromGesture({css:{},used:{},before:{},patch:{svgAttrs:{d:'M0 0L30 30'},css:{d:'path("M0 0L30 30")',rx:'12px'}}}).d,'path("M0 0L30 30")');
 assert.throws(()=>cssFromGesture({css:{},used:{},before:{},patch:{svgAttrs:{points:'0,0 10,10'}}}),/SVG/);
});
test('HTML structure cannot accidentally leak into shared CSS',()=>{
 assert.throws(()=>cssFromGesture({css:{},used:{},before:{},patch:{element:{kind:'text',text:'new'}}}),/结构/);
});
test('a repeated native numeric commit cannot reapply geometry after undo',()=>{
 assert.deepEqual(cssFromGesture({css:{},used:{width:'240px',height:'90px',rotate:'20deg',translate:'none',scale:'none'},before:{},patch:{design:{width:240,x:1e-12,y:0,rotation:0,scaleX:1,scaleY:1}}}),{});
});
