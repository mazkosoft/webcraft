import test from 'node:test';
import {resizeGeometry} from '../src/scene.js';

test('eight transform handles preserve opposite anchor, rotation and Shift ratio',()=>{
 const pose={x:100,y:100,w:200,h:100,rotation:0};
 const west=resizeGeometry(pose,{x:-40,y:0},'w');assert.equal(west.w,240);assert.equal(west.x,60);assert.equal(west.y,100);
 const north=resizeGeometry(pose,{x:0,y:-30},'n');assert.equal(north.h,130);assert.equal(north.y,70);assert.equal(north.w,200);
 const ratio=resizeGeometry(pose,{x:40,y:10},'se',true);assert.equal(ratio.w/ratio.h,2);assert.equal(ratio.x,100);assert.equal(ratio.y,100);
 const rotated=resizeGeometry({...pose,rotation:90},{x:0,y:40},'e');assert.ok(Math.abs(rotated.w-240)<.001);assert.ok(Math.abs(rotated.x-80)<.001);assert.ok(Math.abs(rotated.y-120)<.001);
});
import assert from 'node:assert/strict';
import {createNode,newProject,validateProject} from '../src/model.js';
import {groupNodes,ungroupNodes,worldPose,selectionBounds,transformSelection,reparentNode,copyNodes,pasteNodes,removeNodes,sceneOrder,snapMove} from '../src/scene.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<.001,`${a} != ${b}`);
function fixture(){const p=newProject(),page=p.pages[0];page.nodes=[createNode('text',{x:100,y:100,w:100,h:40}),createNode('image',{x:300,y:200,w:100,h:80})];return {p,page,ids:page.nodes.map(n=>n.id)};}
test('grouping and ungrouping preserve world geometry, including rotated parents',()=>{
 const {page,ids}=fixture(),before=ids.map(id=>worldPose(page,id)),g=groupNodes(page,ids);assert.equal(g.type,'group');assert.equal(sceneOrder(page).length,3);ids.forEach((id,i)=>{near(worldPose(page,id).x,before[i].x);assert.equal(page.nodes.find(n=>n.id===id).parentId,g.id);});g.rotation=35;const rotated=ids.map(id=>worldPose(page,id));ungroupNodes(page,[g.id]);ids.forEach((id,i)=>{const pose=worldPose(page,id);near(pose.x,rotated[i].x);near(pose.y,rotated[i].y);near(pose.rotation,35);});
});
test('collective transform changes centers, descendants and dimensions proportionally',()=>{
 const {page,ids}=fixture();const b=selectionBounds(page,ids);transformSelection(page,ids,{w:b.w*2});near(selectionBounds(page,ids).w,b.w*2);near(page.nodes[0].w,200);near(page.nodes[0].style.fontSize,32);transformSelection(page,ids,{rotation:90});near(worldPose(page,ids[0]).rotation,90);
 const g=groupNodes(page,ids);const childW=page.nodes.find(n=>n.id===ids[0]).w;transformSelection(page,[g.id],{w:g.w*2});near(page.nodes.find(n=>n.id===ids[0]).w,childW*2);
});
test('reparenting keeps world position and rotation and rejects cycles',()=>{
 const {page,ids}=fixture();const g=groupNodes(page,ids);g.rotation=25;const old=worldPose(page,ids[0]);reparentNode(page,ids[0],null);const now=worldPose(page,ids[0]);near(old.x,now.x);near(old.y,now.y);near(old.rotation,now.rotation);reparentNode(page,ids[0],g.id);assert.throws(()=>reparentNode(page,g.id,ids[0]));
});
test('subtree copy gets independent ids and deleting a group removes descendants',()=>{
 const {page,ids}=fixture();const g=groupNodes(page,ids),copies=copyNodes(page,[g.id]);const roots=pasteNodes(page,copies);assert.equal(page.nodes.length,6);assert.equal(roots.length,1);const clonedChildren=page.nodes.filter(n=>n.parentId===roots[0]);assert.equal(clonedChildren.length,2);assert.ok(clonedChildren.every(n=>!ids.includes(n.id)));removeNodes(page,[g.id]);assert.equal(page.nodes.length,3);
});
test('version 1 migration and invalid hierarchy validation',()=>{
 const {p,page,ids}=fixture();p.version=1;const migrated=validateProject(p);assert.equal(migrated.version,3);assert.equal(migrated.pages[0].nodes[0].parentId,null);const g=groupNodes(page,ids);assert.equal(validateProject(p).pages[0].nodes.length,3);g.parentId=ids[0];assert.throws(()=>validateProject(p));
});
test('alignment snapping uses zoom-independent distances and excludes hidden elements',()=>{
 const {page,ids}=fixture();const result=snapMove(page,[ids[0]],{x:299,y:100,w:100,h:40},4);assert.equal(result.x,300);assert.ok(result.guides.some(g=>g.axis==='x'));page.nodes[1].hidden=true;const hidden=snapMove(page,[ids[0]],{x:299,y:100,w:100,h:40},4);assert.equal(hidden.x,299);
});
test('out-of-range transforms leave the full subtree unchanged',()=>{
 const {page,ids}=fixture();groupNodes(page,ids);const before=structuredClone(page.nodes);assert.throws(()=>transformSelection(page,[page.nodes[0].id],{scale:100}));assert.deepEqual(page.nodes,before);
});
