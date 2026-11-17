import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../src/design-workflow.css',import.meta.url),'utf8');
test('workbench uses legible default type and neutral semantic selected controls',()=>{
 assert.match(css,/font:13px\/1\.45 var\(--ui-font-family\)/);
 assert.match(css,/\.source-inspector \[data-module\]>summary \{[^}]*font-size:13px/);
 assert.match(css,/#source-workbench \.dock-tabs button \{[^}]*font-size:12px/);
 assert.doesNotMatch(css,/border-top:2px solid #5d9dcf/);
 assert.match(css,/#source-workbench \.header-doc #source-active-target/);
});
