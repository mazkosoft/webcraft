import test from 'node:test';
import assert from 'node:assert/strict';
import {Script} from 'node:vm';
import {readFileSync} from 'node:fs';
import {renderSourceHTML} from '../src/source-project.js';

test('source editor group reparenting rejects locked targets and cyclic ancestry before mutation',()=>{
 const source=readFileSync(new URL('../src/dom-canvas.js',import.meta.url),'utf8');
 const start=source.indexOf("if(action==='reparent'){");
 const end=source.indexOf("if(['left','right','up','down']",start);
 assert.ok(start>=0&&end>start,'reparent command is present');
 const block=source.slice(start,end);
 assert.match(block,/locked\(key\)\|\|locked\(target\)/);
 assert.match(block,/while\(ancestor&&!visited\.has\(ancestor\)\)/);
 assert.match(block,/if\(groupParent\(key\)===target\)return/);
 assert.match(block,/patches\[target\]\.element\.members\.push\(key\)/);
 const reorder=source.slice(source.indexOf("if(['forward','backward','bring-front','send-back','reorder'].includes(action))"));
 assert.match(reorder,/parent&&locked\(parent\)/);
 assert.match(reorder,/mode==='inside'&&locked\(target\)/);
 assert.ok(block.indexOf('locked(target)')<block.indexOf('patches[target].element.members.push(key)'));
 assert.ok(block.indexOf('while(ancestor')<block.indexOf('patches[target].element.members.push(key)'));
 const html=renderSourceHTML('<!doctype html><html><body><main></main></body></html>',{},'http://127.0.0.1:4173');
 const embedded=html.match(/<script\b[^>]*>([\s\S]*?)<\/script>/i)?.[1];
 assert.ok(embedded);
 assert.match(embedded,/locked\(key\)\|\|locked\(target\)/);
 assert.doesNotThrow(()=>new Script(embedded));
});

test('reparent command preserves hierarchy for locked, cyclic and invalid drops, but moves a valid child atomically',()=>{
 const source=readFileSync(new URL('../src/dom-canvas.js',import.meta.url),'utf8');
 const start=source.indexOf("if(action==='reparent'){");
 const end=source.indexOf("if(['left','right','up','down']",start);
 const command=new Function('action','data','patches','locked','locate','members','groupParent','send',source.slice(start,end));
 const original={
  '@group:a':{element:{kind:'group',members:['@group:b','item']}},
  '@group:b':{element:{kind:'group',members:['leaf']}},
  '@group:c':{element:{kind:'group',members:[]}},
  item:{design:{}},leaf:{design:{}}
 };
 const execute=(key,target,locks=[])=>{
  const patches=structuredClone(original),notices=[];
  const groupParent=k=>Object.keys(patches).find(id=>patches[id].element?.kind==='group'&&patches[id].element.members.includes(k));
  const members=(k,seen=new Set())=>seen.has(k)?[]:(seen.add(k),patches[k]?.element?.kind==='group'?patches[k].element.members.flatMap(child=>members(child,new Set(seen))):[k]);
  command('reparent',{key,target},patches,k=>locks.includes(k),()=>null,members,groupParent,(type,data)=>notices.push({type,data}));
  return {patches,notices};
 };
 for(const [key,target,locks] of [['item','@group:c',['@group:c']],['@group:a','@group:b',[]],['missing','@group:c',[]],['item','missing',[]]]){
  const result=execute(key,target,locks);
  assert.deepEqual(result.patches,original);
  assert.ok(result.notices.length);
 }
 assert.deepEqual(execute('item','@group:a').patches,original);
 const moved=execute('item','@group:c');
 assert.deepEqual(moved.patches['@group:a'].element.members,['@group:b']);
 assert.deepEqual(moved.patches['@group:c'].element.members,['item']);
 assert.equal(moved.notices.length,0);
});
