import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeWorkspace} from '../src/workspace-layout.js';
import {shortcutAction} from '../src/shortcuts.js';

test('0.34: fresh design workspace starts in manageable tabs, not stacked panes',()=>{
 const state=normalizeWorkspace();
 assert.equal(state.modes.left,'tabs');
 assert.equal(state.modes.right,'tabs');
 assert.equal(state.modes.bottom,'tabs');
});

test('0.34: explicit workspace preferences are preserved',()=>{
 const state=normalizeWorkspace({modes:{left:'stack',right:'icons'},left:310,right:350,density:'comfortable'});
 assert.equal(state.modes.left,'stack');
 assert.equal(state.modes.right,'icons');
 assert.equal(state.left,310);
 assert.equal(state.right,350);
 assert.equal(state.density,'comfortable');
});

test('0.34: Tab does not activate an editor shortcut',()=>{
 assert.equal(shortcutAction({key:'Tab',code:'Tab',ctrlKey:false,metaKey:false,shiftKey:false}),null);
});
