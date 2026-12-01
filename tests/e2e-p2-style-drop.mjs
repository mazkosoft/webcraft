import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const b=await chromium.launch({channel:'chrome'}),p=await b.newPage({viewport:{width:1440,height:920}});
const l=s=>p.locator(s),f=p.frameLocator('#source-frame'), out='test-results/p2-style-drop';
p.setDefaultTimeout(6000);await mkdir(out,{recursive:true});
try{
 await p.goto(process.env.WEBCRAFT_TEST_URL||process.env.STUDIO_URL);
 await l('#home-new').click();await l('#left-tab-styles').click();await l('#source-frame[data-preview-ready=true]').waitFor();
 const card=l('[data-style-drag]').first();await card.scrollIntoViewIfNeeded();
 const drag=async(x,y,shift=false)=>{
  const box=await card.boundingBox(),frame=await l('#source-frame').boundingBox();
  const xx=frame.x+frame.width*x,yy=frame.y+frame.height*y;
  await p.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await p.mouse.down();
  await p.mouse.move(box.x+box.width*.6,box.y+box.height*.5,{steps:4});
  if(shift)await p.keyboard.down('Shift');
  await l('.public-layout-drop-zone').waitFor();await p.mouse.move(xx,yy,{steps:8});await p.mouse.move(xx+1,yy);
  await l('.public-layout-drop-zone[data-valid-drop]').waitFor();await p.mouse.up();
  if(shift)await p.keyboard.up('Shift');await l('.public-layout-drop-zone').waitFor({state:'hidden'});
 };
 await drag(.12,.18);const frames=f.locator('section[data-studio-added]');await frames.nth(0).waitFor();
 await drag(.47,.48);await frames.nth(1).waitFor();
 const coords=await frames.evaluateAll(ns=>ns.map(n=>({x:n.offsetLeft,y:n.offsetTop,style:n.className})));
 assert.ok(coords[1].x-coords[0].x>80&&coords[1].y-coords[0].y>70);assert.ok(coords[0].style.startsWith('hs-style-'));
 await p.screenshot({path:out+'/01-two-real-drop-locations.png'});
 await l('#source-undo').click();await frames.nth(1).waitFor({state:'detached'});
 await l('#source-redo').click();await frames.nth(1).waitFor();
 await drag(.29,.64,true);await frames.nth(2).waitFor();
 assert.equal(await frames.nth(2).evaluate(n=>getComputedStyle(n).position),'relative');
 await p.screenshot({path:out+'/02-real-flow-and-free.png'});
 console.log('PASS real style drag creates 2 linked sections at separate canvas points, undo/redo and native flow positioning');
}finally{await b.close();}
