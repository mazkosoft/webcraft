import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const css=(name)=>readFileSync(new URL(`../src/${name}`,import.meta.url),'utf8');

test('0.41 application chrome has one muted neutral theme contract',()=>{
 const theme=css('theme.css');
 for(const token of ['--ui-workspace','--ui-panel','--ui-toolbar','--ui-control','--ui-selected','--ui-selected-border','--ui-focus','--ui-font-family']){
  assert.ok(theme.includes(token),`${token} should exist in theme.css`);
 }
 assert.match(theme,/Noto Sans CJK SC/);
 assert.match(css('design-workflow.css'),/--s-accent:var\(--ui-selected-border\)/);
});

test('0.41 does not reintroduce saturated blue chrome or decorative blue top bars',()=>{
 for(const file of ['design-workflow.css','studio-shell.css']){
  const text=css(file);
  assert.doesNotMatch(text,/#(?:2680eb|4d93cc|4389c4|5d9dcf|73b4e7)\b/i,`${file} must not use bright blue in chrome`);
 }
 assert.match(css('design-workflow.css'),/\.dock-tabs button\[aria-selected=true\][^\n]*box-shadow:none/);
 assert.match(css('design-workflow.css'),/\.source-mode-tabs button\[aria-selected=true\][^\n]*box-shadow:none/);
});

test('0.41 base buttons in workbench are always dark unless explicitly overridden',()=>{
 const s=css('source.css');
 assert.doesNotMatch(s,/#source-workbench button\{[^}]*background:white/i);
 const d=css('design-workflow.css');
 assert.match(d,/#source-workbench button \{background:var\(--ui-control\)/);
 assert.match(d,/#source-workbench \.header-actions #source-save \{[^\n]*background:var\(--ui-selected\)/);
});

test('0.41 popup confirmation buttons are not light themed',()=>{
 const s=css('studio-shell.css');
 const w=css('workbench-ui.css');
 assert.match(s,/#source-paste #source-paste-import\{background:var\(--ui-selected\)/);
 assert.match(w,/\.studio-color-dialog \[data-picker=apply\]\{background:var\(--ui-selected\)/);
 assert.doesNotMatch(s,/\/\* 0\.33 light studio chrome, dark canvas \*\//);
});

test('0.41 preserved isolated website canvas white while darkening application inputs',()=>{
 const theme=css('theme.css');
 assert.match(theme,/\.source-preview iframe\{[^}]*background:white/);
 assert.match(css('styles.css'),/input,textarea,select\{[^}]*background:#202223/);
});
