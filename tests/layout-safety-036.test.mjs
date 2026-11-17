import test from 'node:test';
import assert from 'node:assert/strict';
import {cssLength,cssTokens,layoutEdit,layoutDescription,paddingRawValues} from '../src/layout-model.js';

test('imported CSS units remain exact until the user explicitly changes them',()=>{
 const original={display:'grid','column-gap':'2rem','row-gap':'clamp(8px, 2vw, 32px)',padding:'var(--site-space) 3%'};
 const view=layoutDescription(original);
 assert.equal(view.columnGap,null);
 assert.equal(view.columnGapRaw,'2rem');
 assert.equal(view.rowGapRaw,'clamp(8px, 2vw, 32px)');
 assert.deepEqual(paddingRawValues(original),['var(--site-space)','3%','var(--site-space)','3%']);
 assert.equal(layoutEdit(original,'padding-left','1.5rem')['padding-left'],'1.5rem');
 assert.equal(layoutEdit(original,'column-gap','calc(var(--space) + 1rem)')['column-gap'],'calc(var(--space) + 1rem)');
 assert.equal(layoutEdit(original,'row-gap','20')['row-gap'],'20px');
 assert.equal(original['column-gap'],'2rem');
});

test('fixed sizing needs real pixel dimensions; percent and content widths are never blindly parsed',()=>{
 assert.throws(()=>layoutEdit({width:'50%'},'width-mode','fixed'),/无法安全推算/);
 assert.throws(()=>layoutEdit({width:'min-content'},'width-mode','fixed'),/无法安全推算/);
 assert.equal(layoutEdit({width:'50%'},'width-mode','fixed',{computed:{width:'624px'}}).width,'624px');
 assert.equal(layoutEdit({width:'var(--hero)'},'width-mode','fixed',{rendered:{width:345.678}}).width,'345.68px');
 assert.throws(()=>layoutEdit({height:'calc(50% - 20px)'},'height-mode','fixed',{rendered:{height:0}}),/无法安全推算/);
});

test('flow mode does not rewrite semantic inline/table display when already flowing',()=>{
 for(const display of ['inline-block','inline','table','contents','block']){
  assert.deepEqual(layoutEdit({display,color:'red'},'mode','flow'),{display,color:'red'});
 }
 assert.equal(layoutEdit({display:'flex'},'mode','flow').display,'block');
});

test('explicit grid tracks and nested repeat syntax are counted without inventing auto-fit columns',()=>{
 const detect=v=>layoutDescription({display:'grid','grid-template-columns':v}).columns;
 assert.equal(detect('240px 240px 240px'),3);
 assert.equal(detect('180px 2fr auto'),3);
 assert.equal(detect('repeat(3, minmax(0, 1fr))'),3);
 assert.equal(detect('repeat(2, 80px 1fr)'),4);
 assert.equal(detect('[first] 120px [middle] minmax(120px, 1fr) [last]'),2);
 assert.equal(detect('repeat(auto-fit, minmax(160px, 1fr))'),null);
 assert.equal(detect('subgrid'),null);
 assert.deepEqual(cssTokens('minmax(20px, 1fr) repeat(2, 1fr)'),['minmax(20px, 1fr)','repeat(2, 1fr)']);
});

test('non-negative CSS lengths support normal units and reject invalid strings',()=>{
 assert.equal(cssLength('0'),'0px');
 assert.equal(cssLength('1.25rem'),'1.25rem');
 assert.equal(cssLength('12%'),'12%');
 assert.equal(cssLength(16),'16px');
 assert.throws(()=>cssLength('-1rem'),/不能为负数/);
 assert.throws(()=>cssLength('12px; color: red'),/有效的 CSS 长度/);
 assert.throws(()=>cssLength('expression(alert(1))'),/不受支持/);
});

test('two-value gap shorthand follows CSS row-then-column ordering, with longhands taking precedence',()=>{
 const p=layoutDescription({display:'grid',gap:'8px 24px'});
 assert.equal(p.rowGapRaw,'8px');assert.equal(p.columnGapRaw,'24px');
 assert.equal(p.rowGap,8);assert.equal(p.columnGap,24);
 const q=layoutDescription({display:'flex',gap:'1rem 2rem','column-gap':'12px'});
 assert.equal(q.rowGapRaw,'1rem');assert.equal(q.columnGapRaw,'12px');
 assert.equal(layoutDescription({gap:'clamp(8px, 2vw, 16px)'}).columnGapRaw,'clamp(8px, 2vw, 16px)');
});
