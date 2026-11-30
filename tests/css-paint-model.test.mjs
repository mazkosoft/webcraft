import test from 'node:test';
import assert from 'node:assert/strict';
import {splitCSSList, editCSSList,backgroundImageValue} from '../src/css-paint-model.js';

test('splits only top-level commas',()=>{
 assert.deepEqual(splitCSSList('linear-gradient(red, blue), url("a,b.png"), rgb(1, 2, 3)'),['linear-gradient(red, blue)','url("a,b.png")','rgb(1, 2, 3)']);
});
test('handles quoted escapes and comments',()=>{
 assert.deepEqual(splitCSSList('url("a\\",b"), /* comma, */ drop-shadow(0 0 2px red)'),['url("a\\",b")','/* comma, */ drop-shadow(0 0 2px red)']);
});
test('empty and none are empty lists',()=>{assert.deepEqual(splitCSSList(''),[]);assert.deepEqual(splitCSSList(' none '),[]);});
test('rejects malformed syntax',()=>{for(const s of ['a,','(a','a)','"x','a /* x'])assert.throws(()=>splitCSSList(s));});
test('replaces, appends, and deletes while retaining other entries',()=>{
 const src='red, url("x,y"), blue';
 assert.equal(editCSSList(src,1,'green'), 'red, green, blue');
 assert.equal(editCSSList(src,3,'black'),'red, url("x,y"), blue, black');
 assert.equal(editCSSList(src,1,null),'red, blue');
 assert.equal(editCSSList('red',0,null),'none');
});
test('validates indices and single-entry replacement',()=>{
 assert.throws(()=>editCSSList('red',-1,'blue'));
 assert.throws(()=>editCSSList('red',2,'blue'));
 assert.throws(()=>editCSSList('red',0,'blue, green'));
});

test('a disabled background layer keeps the remaining layer and slot order',()=>{assert.equal(editCSSList('linear-gradient(red,blue), url("x.png")',0,'none'),'none, url("x.png")');});

test('background shorthand retains image layers when variables prevent CSSOM expansion',()=>{assert.equal(backgroundImageValue({background:'linear-gradient(180deg,var(--top),var(--bottom)) center / cover no-repeat'}),'linear-gradient(180deg,var(--top),var(--bottom))');assert.equal(backgroundImageValue({background:'url("a,b.png") left top, linear-gradient(red,blue) #fff'}),'url("a,b.png"), linear-gradient(red,blue)');assert.equal(backgroundImageValue({background:'var(--paint)'}),'var(--paint)');assert.equal(backgroundImageValue({background:'#fff'}),'none');assert.equal(backgroundImageValue({background:'red','background-image':'none'}),'none');});

import {parsePixelBoxShadow,editPixelBoxShadow} from '../src/css-paint-model.js';
test('pixel box shadow controls preserve explicit color and inset and reject nonpixel or unresolved values',()=>{
 assert.deepEqual(parsePixelBoxShadow('inset rgba(0, 0, 0, .4) 0 2.5px 6px -1px'),{values:[0,2.5,6,-1],color:'rgba(0, 0, 0, .4)',inset:true});
 assert.deepEqual(parsePixelBoxShadow('1px 2px #fff'),{values:[1,2,0,0],color:'#fff',inset:false});
 for(const raw of ['1em 2px #fff','1 2px #fff','0 2px var(--shadow)','0 2px','0 2px -1px #fff','none'])assert.equal(parsePixelBoxShadow(raw),null);
});

test('editing one shadow field preserves precise source color and neighboring layers',()=>{
 const original='inset 0px 2px 4px -1px rgba(2, 3, 4, .12345)',neighbor='var(--other-shadow)';
 const updated=editPixelBoxShadow(original,'x',2.75);
 assert.equal(updated,'inset 2.75px 2px 4px -1px rgba(2, 3, 4, .12345)');
 assert.equal(editCSSList(original+', '+neighbor,0,updated),updated+', '+neighbor);
 assert.equal(editPixelBoxShadow(updated,'inset',false),'2.75px 2px 4px -1px rgba(2, 3, 4, .12345)');
 assert.throws(()=>editPixelBoxShadow(updated,'blur',-1));
 assert.throws(()=>editPixelBoxShadow(neighbor,'x',4));
});

import {reorderBackgroundPeers} from '../src/css-paint-model.js';
test('background peers follow moved or removed images according to CSS list repetition',()=>{
 const source={'background-position':'left top, right bottom','background-size':'cover, 25%','background-repeat':'no-repeat','background-blend-mode':'multiply, screen'};
 assert.deepEqual(reorderBackgroundPeers(source,{},3,0,1),{...source,'background-position':'right bottom, left top, left top','background-size':'25%, cover, cover','background-blend-mode':'screen, multiply, multiply'});
 assert.deepEqual(reorderBackgroundPeers(source,{},3,0),{...source,'background-position':'right bottom, left top','background-size':'25%, cover','background-blend-mode':'screen, multiply'});
 assert.equal(reorderBackgroundPeers({}, {'background-position':'left, right'},3,1,2)['background-position'],'left, left, right');
 assert.deepEqual(reorderBackgroundPeers(source,{},1,0),source);
 assert.throws(()=>reorderBackgroundPeers({'background-size':'var(--sizes)'},{},3,0,1));
 assert.equal(source['background-size'],'cover, 25%');
});

import {backgroundPeerValues,editBackgroundPeer} from '../src/css-paint-model.js';
test('editing one background peer materializes only the effective list and retains other fields',()=>{
 const source={'background-image':'a, b, c','background-size':'cover, 25%','background-position':'left, right'};
 assert.deepEqual(backgroundPeerValues(source,{},'background-size',3),['cover','25%','cover']);
 assert.deepEqual(editBackgroundPeer(source,{},'background-size',3,2,'50%'),{...source,'background-size':'cover, 25%, 50%'});
 assert.deepEqual(editBackgroundPeer({}, {},'background-blend-mode',2,1,'multiply'),{'background-blend-mode':'normal, multiply'});
 assert.deepEqual(editBackgroundPeer(source,{},'background-size',3,0,'cover'),source);
 assert.throws(()=>editBackgroundPeer(source,{},'background-size',3,0,'cover, contain'));
 assert.throws(()=>editBackgroundPeer({'background-size':'var(--size)'},{},'background-size',3,0,'cover'));
 assert.throws(()=>editBackgroundPeer({'background-size':'inherit'},{},'background-size',3,0,'cover'));
});
