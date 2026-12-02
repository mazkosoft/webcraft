 import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
 let activeBrowser;
(async()=>{
  const dir=process.env.WEBCRAFT_QUICK_APPEARANCE_OUTPUT||'test-results/quick-appearance-20261124';fs.mkdirSync(dir,{recursive:true});
  const b=activeBrowser=await chromium.launch({channel:process.env.WEBCRAFT_CHANNEL||'chrome',headless:true}),p=await b.newPage({viewport:{width:1440,height:900}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:3000');
  await p.locator('#home-new').click();
 await p.locator('[data-v10-create-project] [value=start]').click();await p.locator('#source-frame[data-preview-ready=true]').waitFor();
  const f=p.frameLocator('#source-frame');await p.locator('#dom-frame-tool').click();await f.locator('studio-overlay [data-creation-canvas-hint]').waitFor();
  const r=await p.locator('#source-frame').boundingBox(),v=await p.locator('.source-preview').boundingBox();const x=Math.max(r.x,v.x)+32,y=Math.max(r.y,v.y)+85;
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+260,y+168,{steps:10});await p.mouse.up();
  const region=f.locator('section[data-studio-added]').first();await region.waitFor();
  const paint=p.locator('[data-quick-paint]');await paint.waitFor();
  const available=await paint.isVisible();
  if(!available){await p.locator('.quick-more>summary').click();await paint.waitFor({state:'visible'});}
  await paint.click({button:'right'});
  const palette=p.locator('.quick-appearance-palette:not([hidden])');await palette.waitFor();
  await p.screenshot({path:dir+'/01-palette-open.png'});
  await palette.locator('[data-palette-swatch="#8da7a0"]').click();
  const get=()=>region.evaluate(el=>{const s=getComputedStyle(el);return{bg:s.backgroundColor,bgImage:s.backgroundImage,border:s.borderWidth,style:s.borderStyle,radius:s.borderRadius}});
  const color=await get();assert.equal(color.bg,'rgb(141, 167, 160)','Fill palette did not change actual selected Frame');
  await palette.locator('[data-palette-style]').selectOption('solid');await palette.locator('[data-palette-width]').fill('3');
  await palette.locator('[data-palette-radius]').fill('18');await palette.locator('[data-palette-radius]').press('Tab');
  const applied=await get();assert.equal(applied.radius,'18px');assert.equal(applied.style,'solid');assert.equal(applied.border,'3px');
  await p.screenshot({path:dir+'/02-frame-css-applied.png'});
  await p.keyboard.press('Escape');assert.equal(await p.locator('.quick-appearance-palette:not([hidden])').count(),0);assert.equal(await p.locator('[data-quick-look]').isVisible(),true,'Escape must preserve selected Frame');
  await p.locator('#source-undo').click();await p.waitForTimeout(250);const undone=await get();assert.notEqual(undone.radius,'18px','Undo did not revert quick radius edit');
  await p.locator('#source-redo').click();await p.waitForTimeout(250);const redone=await get();assert.equal(redone.radius,'18px','Redo did not restore radius');
  const result={available,color,applied,undone,redone,errors};fs.writeFileSync(dir+'/result-'+(process.env.WEBCRAFT_CHANNEL||'chrome')+'.json',JSON.stringify(result,null,2));console.log('PASS '+JSON.stringify(result));await b.close();
 })().catch(async e=>{console.log('FAIL '+e.stack);try{await activeBrowser?.close()}catch{}process.exitCode=1})
