import test from 'node:test';
import assert from 'node:assert/strict';
import {shortcutAction} from '../src/shortcuts.js';
test('PS shortcuts distinguish duplicate, deselect, transform and redo',()=>{
 const key=(key,extra={})=>shortcutAction({key,ctrlKey:true,...extra});
 assert.equal(key('j'),'duplicate');assert.equal(key('d'),'deselect');assert.equal(key('t'),'transform');assert.equal(key('g',{shiftKey:true}),'ungroup');assert.equal(key('z',{shiftKey:true}),'redo');assert.equal(key('0'),'fit');assert.equal(key('1'),'actual');assert.equal(key('d',{ctrlKey:false}),null);
});
