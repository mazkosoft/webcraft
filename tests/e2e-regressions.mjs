import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({headless:true,channel:'msedge'}),page=await browser.newPage({viewport:{width:1440,height:1100}});
const failures=[];async function check(name,fn){try{await fn();console.log('PASS',name);}catch(e){failures.push(name+': '+e.message);console.error('FAIL',name,e.message);}}
try{
 await page.goto(process.env.STUDIO_URL||'http://127.0.0.1:4287');await page.waitForSelector('#stage');
 await check('static CSS selectors, attributes, hidden and complex gradients',async()=>{
  const nodes=await page.evaluate(async()=>{
   const {importHTMLFolder}=await import('/src/html-import.js');
   const gradient='linear-gradient(90deg,'+Array.from({length:12},(_,i)=>`rgb(${i*20}, ${i*20}, ${i*20}) ${i*9}%`).join(',')+')';
   const file=new File([`<!doctype html><style>.wrap > p{color:red}.wrap[data-theme=green]{border:5px solid red;background:${gradient}}.wrap{width:220px;height:100px}</style><div class="wrap" data-theme="green"><p>Hi</p></div><div hidden>HIDDEN</div>`],'index.html');
   const {project}=await importHTMLFolder([file]);return project.pages[0].nodes;
  });
  assert.ok(!nodes.some(n=>n.text==='HIDDEN'));assert.equal(nodes.find(n=>n.text==='Hi').style.color,'#ff0000');assert.equal(nodes.find(n=>n.type==='container').style.borderWidth,5);assert.ok(nodes.find(n=>n.type==='container').style.background.includes('linear-gradient'));
 });
 await page.locator('[data-action=projects]').click();await page.locator('[data-action=blank]').click();await page.waitForFunction(()=>!document.querySelector('.canvas-node'));await page.locator('[data-type=text]').click();const id=await page.locator('.canvas-node.selected').getAttribute('data-id');
 await check('choosing gradient tool preserves content and history',async()=>{const before=await page.locator('.canvas-node.selected').getAttribute('style');await page.locator('[data-studio-tool=gradient]').click();assert.equal(await page.locator('.canvas-node.selected').getAttribute('style'),before);});
 await check('locked selection permits drawing a new shape',async()=>{await page.locator(`[data-lock="${id}"]`).click();await page.locator('[data-studio-tool=rect]').click();const r=await page.locator('#stage').boundingBox();await page.mouse.move(r.x+300,r.y+300);await page.mouse.down();await page.mouse.move(r.x+400,r.y+380,{steps:6});await page.mouse.up();assert.equal(await page.locator('.canvas-node svg').count(),1);});
 await page.locator('[data-action=cursor]').click();
 await check('eight transform handles and west resize preserve opposite edge',async()=>{
  assert.equal(await page.locator('[data-resize]').count(),8);const before=await page.locator('.canvas-node.selected').boundingBox(),handle=await page.locator('[data-resize=w]').boundingBox();await page.mouse.move(handle.x+4,handle.y+4);await page.mouse.down();await page.mouse.move(handle.x-26,handle.y+4,{steps:5});await page.mouse.up();const after=await page.locator('.canvas-node.selected').boundingBox();assert.ok(after.width>before.width+25);assert.ok(Math.abs(after.x+after.width-before.x-before.width)<2);
 });
 await check('gradient drag creates fill, click alone does not',async()=>{
  await page.locator('[data-studio-tool=gradient]').click();let r=await page.locator('.canvas-node.selected').boundingBox();await page.mouse.click(r.x+20,r.y+20);assert.equal(await page.locator('.canvas-node.selected linearGradient').count(),0);await page.mouse.move(r.x+10,r.y+10);await page.mouse.down();await page.mouse.move(r.x+r.width-10,r.y+r.height-10,{steps:5});await page.mouse.up();assert.equal(await page.locator('.canvas-node.selected linearGradient').count(),1);
 });
 await check('Escape cancels a newly drawn page gradient',async()=>{
  await page.locator('[data-action=deselect]').click();const before=await page.locator('#stage').evaluate(el=>el.style.background);await page.locator('[data-studio-tool=gradient]').click();const r=await page.locator('#stage').boundingBox();await page.mouse.move(r.x+15,r.y+15);await page.mouse.down();await page.mouse.move(r.x+60,r.y+60,{steps:4});await page.keyboard.press('Escape');await page.mouse.up();assert.equal(await page.locator('#stage').evaluate(el=>el.style.background),before);
 });
 await check('Ctrl wheel keeps canvas position under cursor when scrollable',async()=>{
  for(let i=0;i<8;i++)await page.locator('[data-action=zoom-in]').click();
  const distance=await page.evaluate(()=>{const w=document.querySelector('#workspace'),stage=document.querySelector('#stage');w.scrollLeft=150;w.scrollTop=150;const r=w.getBoundingClientRect(),x=r.left+w.clientWidth/2,y=r.top+w.clientHeight/2,point=()=>{const b=stage.getBoundingClientRect(),scale=b.width/parseFloat(stage.style.width);return {x:(x-b.x)/scale,y:(y-b.y)/scale};};const before=point();w.dispatchEvent(new WheelEvent('wheel',{clientX:x,clientY:y,deltaY:100,ctrlKey:true,bubbles:true,cancelable:true}));const after=point();return Math.hypot(before.x-after.x,before.y-after.y);});assert.ok(distance<2,'cursor anchor moved '+distance);
 });
 assert.deepEqual(failures,[]);
}finally{await browser.close();}
