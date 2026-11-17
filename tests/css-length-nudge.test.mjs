import test from 'node:test';
import assert from 'node:assert/strict';
import {nudgeCSSLength} from '../src/css-length-nudge.js';

test('numeric adjustment keeps units instead of silently converting imported styles',()=>{
 assert.equal(nudgeCSSLength('8px',{direction:1}),'9px');
 assert.equal(nudgeCSSLength('1.2rem',{direction:1}),'1.3rem');
 assert.equal(nudgeCSSLength('25%',{direction:-1}),'24%');
 assert.equal(nudgeCSSLength('2em',{direction:-1,shift:true}),'1em');
 assert.equal(nudgeCSSLength('20vw',{direction:-1,alt:true}),'19.9vw');
});

test('unsupported css syntax is not converted; padding and gaps cannot become negative',()=>{
 for(const value of ['calc(100% - 2rem)','var(--gap)','auto','0','10fr','inherit',''])assert.equal(nudgeCSSLength(value),null);
 assert.equal(nudgeCSSLength('0px',{direction:-1}),null);
 assert.equal(nudgeCSSLength('0px',{direction:-1,nonnegative:false}),'-1px');
});
