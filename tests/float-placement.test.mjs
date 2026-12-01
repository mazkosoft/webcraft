import test from 'node:test';
import assert from 'node:assert/strict';
import {floatPlacement} from '../src/float-placement.js';
function overlap(a,b){return Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));}
test('temporary pane moves on either side without hitting selection or the command bar',()=>{
 const area={left:45,top:100,width:1235,height:585};
 for(const [left,cmdLeft] of [[400,520],[850,675]]){
  const anchor={left,top:310,right:left+60,bottom:350},command={left:cmdLeft,top:295,right:cmdLeft+100,bottom:320};
  const p=floatPlacement(area,{width:348,height:418,anchor,avoid:[command]});
  assert.ok(p.x>=12&&p.y>=12);
  const x=p.x+area.left,y=p.y+area.top,view={left:x,top:y,right:x+p.w,bottom:y+p.h};
  assert.equal(overlap(view,anchor),0);assert.equal(overlap(view,command),0);
 }
});
test('compact bounds and imperfect canvas measurement still yield an in-workspace pane',()=>{
 const p=floatPlacement({left:2,top:73,width:389,height:330},{width:420,height:440,anchor:{},avoid:[null,undefined]});
 assert.equal(p.w,365);assert.equal(p.h,306);assert.equal(p.x,12);assert.equal(p.y,12);
});
