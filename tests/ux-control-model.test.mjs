import test from 'node:test';
import assert from 'node:assert/strict';
import {cornerKeys,scalarRadius,uniformRadiusEdit,ordinaryTaskActions,taskbarPosition} from '../src/ux-control-model.js';
import {mergeBreakpointEdit} from '../src/document-model.js';
import {validateCSSMap} from '../src/structural-model.js';

test('radius presentation retains simple authored units and identifies composite values',()=>{
 for(const [value,unit,number] of [['12px','px',12],['12%','%',12],['1.5rem','rem',1.5],['.5em','em',.5],['0','px',0]])assert.deepEqual(scalarRadius(value),{value:number,unit,complex:false});
 for(const raw of ['8px 12px','8px / 12px','calc(10px + 1%)','var(--radius)'])assert.deepEqual(scalarRadius(raw),{value:null,unit:'',complex:true});
 assert.deepEqual(scalarRadius(''),{value:null,unit:'',complex:false});
});
test('one explicit uniform radius replaces all corners without touching fill or content CSS',()=>{
 const original={'border-radius':'1rem','border-top-left-radius':'20px','background-image':'linear-gradient(red, blue)',color:'red'};
 const next=uniformRadiusEdit(original,'12%');
 assert.equal(next['border-radius'],'12%');for(const key of cornerKeys)assert.equal(next[key],'12%');
 assert.equal(original['border-top-left-radius'],'20px');assert.equal(next['background-image'],original['background-image']);assert.equal(next.color,'red');validateCSSMap(next);
});
test('uniform radius at a local device scope preserves original desktop CSS',()=>{
 const base={'#a':{css:{'border-radius':'4px',color:'red'}}};
 const next={'#a':{css:uniformRadiusEdit(base['#a'].css,'8px')}};
 const result=mergeBreakpointEdit(base,next,390,true,{effective:true});
 assert.equal(result['#a'].css['border-radius'],'4px');assert.equal(result['#a'].variants.mobile.css['border-radius'],'8px');
 for(const key of cornerKeys)assert.equal(result['#a'].variants.mobile.css[key],'8px');
});
test('ordinary canvas actions respect selected object kind and editing boundary',()=>{
 const base={count:1,screenBounds:{left:10,top:10,right:50,bottom:50}};
 assert.deepEqual(ordinaryTaskActions({...base,container:true,layout:{enabled:true}}),['appearance','layout','row','column','grid']);
 assert.deepEqual(ordinaryTaskActions({...base,container:true,layout:{enabled:false}}),['appearance']);
 assert.deepEqual(ordinaryTaskActions({...base,text:true}),['text','text-color']);
 assert.deepEqual(ordinaryTaskActions({...base,vector:true}),['paint','appearance']);
 for(const key of ['shared','part','stateEditing','imageEditing','pathMode','gradientMode','locked','component','raster'])assert.deepEqual(ordinaryTaskActions({...base,[key]:true}),[],key);
 assert.deepEqual(ordinaryTaskActions({...base,count:0}),[]);assert.deepEqual(ordinaryTaskActions({...base,count:2}),[]);
});
test('taskbar prefers a non-overlapping position inside canvas',()=>{
 const area={left:100,top:50,right:900,bottom:700},target={left:650,top:100,right:850,bottom:450};
 const p=taskbarPosition(area,target,220,38);assert.equal(p.overlap,0);assert.ok(p.x>=108&&p.x+220<=892&&p.y>=58&&p.y+38<=692);
});
test('manual placement is clamped and an unusably small canvas falls back',()=>{
 const area={left:100,top:50,right:900,bottom:700},target={left:650,top:100,right:850,bottom:450};
 assert.deepEqual(taskbarPosition(area,target,200,40,{x:999,y:-50}),{x:692,y:58});
 assert.equal(taskbarPosition({left:0,top:0,right:90,bottom:60},target,200,40),null);
});

import {numericCSSValue,editSolidFillAlpha} from '../src/ux-control-model.js';
test('numeric fields retain authored relative units and unitless line-height',()=>{
 assert.equal(numericCSSValue('line-height','1.5','1.2','px'),'1.5');
 assert.equal(numericCSSValue('font-size','1.5','1rem','px'),'1.5rem');
 assert.equal(numericCSSValue('padding','12','5%','px'),'12%');
 assert.equal(numericCSSValue('opacity','55','0.3','%'),'0.55');
 assert.throws(()=>numericCSSValue('width','Infinity','1px','px'));
});
test('solid fill alpha is independent of object opacity, content and stroke',()=>{
 const base={'background-color':'#fe4400',opacity:'0.8',color:'white','border-color':'black'};
 const result=editSolidFillAlpha(base,{},40);
 assert.deepEqual(result,{...base,'background-color':'rgba(254, 68, 0, 0.4)'});
 assert.equal(base['background-color'],'#fe4400');validateCSSMap(result);
});
test('solid fill alpha preserves responsive and composite paint boundaries',()=>{
 const own={opacity:'0.9'};
 assert.deepEqual(editSolidFillAlpha(own,{'background-color':'rgb(10,20,30)'},50),{opacity:'0.9','background-color':'rgba(10, 20, 30, 0.5)'});
 assert.equal(editSolidFillAlpha(own,{'background-color':'#fff','background-image':'linear-gradient(red,blue)'},50),null);
 assert.equal(editSolidFillAlpha({'background-color':'var(--brand)'},{},50),null);
 assert.equal(editSolidFillAlpha(own,{'background-color':'#fff'},101),null);
});
import {rasterAssetURL} from '../src/ux-control-model.js';
test('project raster assets use local bytes and never interpret SVG or HTML as raster',()=>{
 assert.equal(rasterAssetURL({path:'assets/A.JPG',data:'AAEC'}),'data:image/jpeg;base64,AAEC');
 for(const file of [null,{path:'index.html',data:'AAEC'},{path:'icon.svg',data:'AAEC'},{path:'photo.png',data:'x;script'},{path:'photo.png',data:''}])assert.equal(rasterAssetURL(file),null);
});

test('following taskbar reserves clearance for structure and split handles',()=>{
 const area={left:0,top:0,right:800,bottom:600},target={left:300,right:420,top:150,bottom:240};
 const pos=taskbarPosition(area,target,220,32);
 assert(pos);assert.equal(pos.overlap,0);assert(pos.x>=460||pos.x+220<=264||pos.y>=280||pos.y+32<=110);
 assert.equal(taskbarPosition({left:0,top:0,right:300,bottom:200},{left:5,top:5,right:295,bottom:195},200,32),null);
});

import {cssNumericPresentation} from '../src/ux-control-model.js';
test('numeric presentation does not truncate composite declarations or keywords',()=>{for(const raw of ['8px 16px','normal','auto','var(--gap)','calc(2rem + 4px)','2px 3px / 4px'])assert.deepEqual(cssNumericPresentation('padding',raw),{value:null,unit:'',complex:true});assert.deepEqual(cssNumericPresentation('font-size','1.25rem'),{value:1.25,unit:'rem',complex:false});assert.deepEqual(cssNumericPresentation('line-height','1.4'),{value:1.4,unit:'',complex:false});assert.deepEqual(cssNumericPresentation('opacity','45%'),{value:45,unit:'%',complex:false});assert.equal(numericCSSValue('font-size','2','1ch','px'),'2ch');});
