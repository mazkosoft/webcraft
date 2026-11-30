import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const chrome=[
 'theme.css','concept07-ui.css','design-workflow.css','css-artboard.css',
 'workspace-layout.css','desktop-ui.css','desktop-workflow.css',
 'workbench-ui.css','studio-shell.css','studio.css','styles.css','m1-migration-ui.css'
];
function coolColor(r,g,b){
 const R=r/255,G=g/255,B=b/255,max=Math.max(R,G,B),min=Math.min(R,G,B),d=max-min;
 let h=0;if(d){if(max===R)h=(G-B)/d%6;else if(max===G)h=(B-R)/d+2;else h=(R-G)/d+4;h=(h*60+360)%360;}
 const l=(max+min)/2,s=d?d/(1-Math.abs(2*l-1)):0;
 return h>=135&&h<=265&&s>.08;
}
test('Concept 07 has one neutral chrome token source',()=>{
 const t=source('theme.css');
 for(const token of [
  '--ui-workspace:#1a1a1a','--ui-panel:#242424','--ui-selected:#414141',
  '--ui-selected-border:#898989','--ui-focus:#c5c5c5'
 ])assert.ok(t.includes(token),'missing neutral token: '+token);
 assert.doesNotMatch(source('concept07-ui.css'),/:root\s*\{/,'Concept 07 must not redeclare the global theme');
});
test('Concept 07 chrome styles do not reintroduce cool blue/green',()=>{
 const failures=[];
 for(const f of chrome){
  const src=source(f);
  for(const m of src.matchAll(/#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})(?![0-9a-fA-F])/g)){
   const h=m[0].slice(1);const main=h.length===3||h.length===4?h.slice(0,3).split('').map(c=>c+c).join(''):h.slice(0,6);
   const rgb=[0,2,4].map(i=>parseInt(main.slice(i,i+2),16));
   if(coolColor(...rgb))failures.push(f+':'+m[0]);
  }
 }
 assert.deepEqual(failures,[],'Chrome colors must be grayscale; warning/error colors remain intentional');
});
test('Concept 07 keeps original toolbar controls and adaptive bottom rail',()=>{
 const css=source('desktop-workflow.css');
 assert.match(css,/#source-workbench \.dom-canvas-bar\{display:flex;align-items:center;flex-wrap:nowrap/);
 assert.match(css,/@media \(max-width:850px\)/);
 assert.match(css,/\.dom-canvas-bar \.canvas-settings/);
 assert.match(source('workbench-ui.css'),/\.viewport-controls>\.choice-buttons\{width:max-content/);
});