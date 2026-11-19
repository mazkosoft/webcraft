import test from 'node:test';
import assert from 'node:assert/strict';
import {validGroupDestinations} from '../src/layer-group-destinations.js';

const base=()=>[
 {key:'@group:parent',name:'Parent',tag:'group',parent:null,locked:false},
 {key:'@group:child',name:'Child',tag:'group',parent:'@group:parent',locked:false},
 {key:'@group:other',name:'Other',tag:'group',parent:null,locked:false},
 {key:'@group:locked',name:'Locked',tag:'group',parent:null,locked:true},
 {key:'item',name:'Item',tag:'div',parent:'@group:parent',locked:false},
 {key:'leaf',name:'Leaf',tag:'div',parent:'@group:child',locked:false}
];
const destinations=(nodes,keys)=>validGroupDestinations(nodes,keys).map(x=>x.key);
test('single unlocked leaf can move to any other unlocked group, not its existing parent',()=>{
 assert.deepEqual(destinations(base(),['item']),['@group:child','@group:other']);
 assert.deepEqual(destinations(base(),['leaf']),['@group:parent','@group:other']);
});
test('moving a group cannot create self or ancestor cycles',()=>{
 assert.deepEqual(destinations(base(),['@group:parent']),['@group:other']);
 assert.deepEqual(destinations(base(),['@group:child']),['@group:other']);
});
test('locks, multiple selection, missing source and ambiguous ancestry are excluded',()=>{
 assert.deepEqual(destinations(base(),['@group:locked']),[]);
 assert.deepEqual(destinations(base(),['item','leaf']),[]);
 assert.deepEqual(destinations(base(),['no-such-layer']),[]);
 const lockedSource=base();lockedSource.find(n=>n.key==='item').locked=true;
 assert.deepEqual(destinations(lockedSource,['item']),[]);
 const cyclic=base();cyclic.find(n=>n.key==='@group:parent').parent='@group:child';
 assert.deepEqual(destinations(cyclic,['@group:parent']),[]);
});
test('names are preserved as data for safe DOM textContent rendering',()=>{
 const nodes=base();nodes.find(n=>n.key==='@group:other').name='<img src=x onerror=alert(1)>';
 assert.deepEqual(validGroupDestinations(nodes,['item'])[1],{key:'@group:other',name:'<img src=x onerror=alert(1)>'});
});
