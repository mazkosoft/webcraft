import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const b=await chromium.launch(process.env.WEBCRAFT_CHROME?{executablePath:process.env.WEBCRAFT_CHROME,args:['--no-sandbox']}:{channel:'chrome'});
const p=await b.newPage({viewport:{width:1440,height:900}}),l=s=>p.locator(s),f=p.frameLocator('#source-frame');
const click=s=>l(s).first().click(),wait=()=>l('#source-frame[data-preview-ready=true]').waitFor();
const out=process.env.WEBCRAFT_V10_PROOF||'test-results';
const key=el=>el.evaluate(e=>'[data-studio-added="'+e.dataset.studioAdded+'"]');
const row=id=>l('[data-dom-select='+JSON.stringify(id)+']');
async function select(el){const id=await key(el);await row(id).click();await row(id).locator('..').and(l('[aria-selected=true]')).waitFor();}
async function quick(kind){if(!await l('.dom-quick-add').evaluate(e=>e.open))await click('.dom-quick-add>summary');await click('[data-quick-add='+kind+']');}
async function input(sel,v){const n=l(sel+':visible').first();await n.fill(v);await n.press('Tab');}
async function constraint(property,value){
 await click('button[data-category=layout]:visible');
 const layout=l('[data-module=layout]:visible').first();if(!await layout.evaluate(e=>e.open))await layout.locator(':scope > summary').click();
 await l('[data-size-constraint]:visible').first().selectOption(property);
 await l('[data-size-constraint-value]:visible').first().fill(value);await click('[data-apply-size-constraint]:visible');
}
const radius=v=>input('[data-module=effects] input[data-css=border-radius]',v);
const root=()=>f.locator('body > section[data-studio-added]').first();
p.setDefaultTimeout(7500);
try{
 await p.goto(process.env.STUDIO_URL||process.env.WEBCRAFT_TEST_URL);await click('#home-new');await click('[data-v10-create-project] [value=start]');await wait();
 await quick('section');await root().waitFor();await select(root());await constraint('min-height','0px');await click('button[data-category=transform]:visible');
 await input('[data-dom-prop=w]','290');await input('[data-dom-prop=h]','103');
 await p.waitForFunction(()=>document.querySelector('[data-dom-prop=w]')?.value==='290');
 await click('#left-tab-styles');if(!await l('.visual-style-create').evaluate(e=>e.open))await click('.visual-style-create>summary');
 const name='多层实测框';
 await l('[data-site-style-name]').fill(name);await click('[data-site-style-save-only]');await p.getByRole('button',{name:'应用「'+name+'」'}).waitFor();
 await click('#left-tab-resources');
 const card=()=>l('#left-panel-resources .resource-card').filter({has:p.getByText(name,{exact:true})});
 await card().dblclick();
 const master=l('#source-workbench[data-master-document=true]');
 await master.locator('#source-frame[data-preview-ready=true]').waitFor();
 await select(root());await quick('section');
 const inside=f.locator('body > section > section').first();await inside.waitFor();
 await select(inside);await constraint('width','50%');await constraint('min-height','0px');await constraint('height','50%');
 await click('button[data-category=appearance]:visible');await radius('17');await select(inside);await quick('paragraph');
 const text=f.locator('body > section > section > p').first();await text.waitFor();
 await select(text);await click('button[data-category=appearance]:visible');await radius('31');
 await p.getByRole('button',{name:'保存母版',exact:true}).click();
 await l('#source-workbench[data-master-document=false] #source-frame[data-preview-ready=true]').waitFor();
 await click('#left-tab-resources');await card().dblclick();await master.locator('#source-frame[data-preview-ready=true]').waitFor();
 await inside.waitFor();await text.waitFor();
 const dimensions=await root().evaluate(e=>[e.offsetWidth,e.offsetHeight]);
 assert.deepEqual(dimensions,[290,103]);
 assert.equal(await inside.evaluate(e=>e.style.width),'50%');
 assert.equal(await inside.evaluate(e=>e.style.height),'50%');
 assert.equal(await inside.evaluate(e=>getComputedStyle(e).borderRadius),'17px');
 assert.equal(await text.evaluate(e=>getComputedStyle(e).borderRadius),'31px');
 await p.screenshot({path:out+'/v10-nested-original.png'});
 await p.getByRole('button',{name:'返回网站',exact:true}).click();await wait();
 async function drop(x,y){
   await click('#left-tab-resources');const tile=card();await tile.scrollIntoViewIfNeeded();
   const tr=await tile.boundingBox(),fr=await l('#source-frame').boundingBox();
   await p.mouse.move(tr.x+tr.width*.5,tr.y+tr.height*.52);await p.mouse.down();
   await p.mouse.move(tr.x+tr.width*.66,tr.y+tr.height*.61,{steps:5});
   await l('.public-layout-drop-zone').waitFor();
   await p.mouse.move(fr.x+fr.width*x,fr.y+fr.height*y,{steps:8});await p.mouse.move(fr.x+fr.width*x+1,fr.y+fr.height*y);
   await l('.public-layout-drop-zone[data-valid-drop]').waitFor();await p.mouse.up();
   await l('.public-layout-drop-zone').waitFor({state:'hidden'});
 }
 const instance=f.locator('body > section.hs-style-'+name);
 await drop(.45,.43);await instance.locator('section > p').waitFor();
 assert.equal(await instance.evaluate(e=>e.offsetWidth),290);
 assert.equal(await instance.evaluate(e=>getComputedStyle(e).position),'absolute');
 assert.ok(await instance.evaluate(e=>e.offsetLeft>100&&e.offsetTop>60),'free drop must use the actual pointer location');
 assert.equal(await instance.locator('section').evaluate(e=>e.style.width),'50%');
 await click('#left-tab-pages');await click('#m5-new-page');await l('#m5-page-name').fill('第二页');
 await l('#m5-page-mode').selectOption('blank');await click('#m5-page-create');
 await l('#source-frame:not([src*="/index.html"])[data-preview-ready=true]').waitFor();
 await drop(.42,.38);await instance.locator('section > p').waitFor();
 assert.deepEqual(await instance.evaluate(e=>[e.offsetWidth,e.offsetHeight]),[290,103]);
 await p.screenshot({path:out+'/v10-nested-drop-second-page.png'});
 const instanceChild=()=>instance.locator(':scope > section');
 await instanceChild().click({position:{x:18,y:9},modifiers:['Control']});
 await click('button[data-category=appearance]:visible');await radius('44');
 assert.equal(await instanceChild().evaluate(e=>getComputedStyle(e).borderRadius),'44px');
 await click('#left-tab-resources');await card().dblclick();await master.locator('#source-frame[data-preview-ready=true]').waitFor();
 await inside.click({position:{x:18,y:9},modifiers:['Control']});await click('button[data-category=appearance]:visible');await radius('25');
 assert.equal(await inside.evaluate(e=>getComputedStyle(e).borderRadius),'25px');
 await p.getByRole('button',{name:'保存母版',exact:true}).click();
 await l('#source-workbench[data-master-document=false] #source-frame[data-preview-ready=true]').waitFor();
 assert.equal(await instanceChild().evaluate(e=>getComputedStyle(e).borderRadius),'44px');
 await click('#left-tab-pages');await l('#source-entry').selectOption('index.html');await wait();
 assert.equal(await instanceChild().evaluate(e=>getComputedStyle(e).borderRadius),'25px');
 assert.equal(await instance.locator('section > p').evaluate(e=>getComputedStyle(e).borderRadius),'31px');
 await p.screenshot({path:out+'/v10-nested-linked-update.png'});
 console.log('PASS native nested original 290x103: 50% child width/height, separate radii, native drag on two pages, linked update and local child override');
}catch(error){console.log('toast:',await l('#toast').textContent());await p.screenshot({path:out+'/v10-nested-failure.png'});throw error;}
finally{await b.close();}
