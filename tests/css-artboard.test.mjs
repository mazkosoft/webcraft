import test from 'node:test';import assert from 'node:assert/strict';
import {dragLength,normalizeBoardState,writeBoardMetadata,readBoardMetadata} from '../src/css-artboard-model.js';
test('graphic length editing retains percentage, font and viewport units',()=>{
 assert.equal(dragLength('50%',200,40),'60%');
 assert.equal(dragLength('2rem',32,8),'2.5rem');
 assert.equal(dragLength('4em',64,-16),'3em');
 assert.equal(dragLength('20vw',200,20),'22vw');
 assert.equal(dragLength('12px',12,3),'15px');
});
test('constraints require explicit replacement and invalid dimensions are rejected',()=>{
 for(const value of ['auto','none','10px 20px'])assert.throws(()=>dragLength(value,100,20),/约束/);
 assert.equal(dragLength('var(--w)',100,20),'calc(var(--w) + 20px)');
 assert.equal(dragLength('calc(var(--w) + 20px)',120,10),'calc(var(--w) + 30px)');
 assert.equal(dragLength('calc(50% - 2px)',100,20),'calc(50% + 18px)');
 assert.equal(dragLength('var(--w)',100,20,{override:true}),'120px');
 assert.equal(dragLength('10px',10,-100),'0px');
 assert.throws(()=>dragLength('10px',NaN,2));
 assert.throws(()=>dragLength('0%',0,3),/约束/);
});
test('sample arrangement stays finite and bounded independently of document CSS',()=>{
 const state=normalizeBoardState({zoom:100,items:{one:{x:32,y:48,name:'主要按钮',folder:'控件'},bad:{x:NaN,y:Infinity}},grid:true});
 assert.equal(state.zoom,2);assert.equal(state.items.one.name,'主要按钮');assert.equal(state.items.one.folder,'控件');assert.equal(state.items.bad.x,0);assert.equal(state.grid,true);
});
test('sample metadata round-trips without overwriting a source file with the same name',()=>{
 const files={'homepage-studio-style-board.json':'{"userFile":true}','index.html':'<p>Original</p>'},state={zoom:.8,items:{'theme.css#2':{x:40,y:80,name:'按钮',folder:'基本控件'}}};
 writeBoardMetadata(files,state);assert.equal(files['homepage-studio-style-board.json'],'{"userFile":true}');
 const imported=Object.entries(files).map(([path,value])=>({path,data:Buffer.from(value).toString('base64')}));
 assert.equal(readBoardMetadata(imported).items['theme.css#2'].name,'按钮');assert.equal(readBoardMetadata(imported).zoom,.8);assert.equal(files['index.html'],'<p>Original</p>');
});
