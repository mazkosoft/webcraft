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
const lesson=name=>l('.guided-creation[data-style-lesson='+name+']:visible').waitFor();
const radius=v=>input('[data-module=effects] input[data-css=border-radius]',v);
const root=()=>f.locator('body > section[data-studio-added]').first();
p.setDefaultTimeout(7500);
try{
 await p.goto(process.env.STUDIO_URL||process.env.WEBCRAFT_TEST_URL);await click('#home-new');
 await l('[name=style-first]').check();await l('[name=template-guide]').check();
 await click('[data-v10-create-project] [value=start]');await wait();await lesson('draw');
 await quick('section');await root().waitFor();await select(root());await constraint('min-height','0px');await click('button[data-category=transform]:visible');
 await input('[data-dom-prop=w]','290');await input('[data-dom-prop=h]','103');
 await p.waitForFunction(()=>document.querySelector('[data-dom-prop=w]')?.value==='290');
 await lesson('paint');await click('button[data-category=appearance]:visible');await radius('16');await lesson('save');
 await click('#left-tab-styles');if(!await l('.visual-style-create').evaluate(e=>e.open))await click('.visual-style-create>summary');
 const name='多层实测框';
 await l('[data-site-style-name]').fill(name);await click('[data-site-style-save-only]');await p.getByRole('button',{name:'应用「'+name+'」'}).waitFor();await lesson('original');
 await click('#left-tab-resources');
 const card=()=>l('#left-panel-resources .resource-card').filter({has:p.getByText(name,{exact:true})});
 await card().dblclick();
 const master=l('#source-workbench[data-master-document=true]');
 await master.locator('#source-frame[data-preview-ready=true]').waitFor();
 await lesson('layers');await select(root());await quick('section');await lesson('sync');
 const inside=f.locator('body > section > section').first();await inside.waitFor();
 await select(inside);await constraint('width','50%');await constraint('min-height','0px');await constraint('height','50%');
 await click('button[data-category=appearance]:visible');await radius('17');await select(inside);await quick('paragraph');
 const text=f.locator('body > section > section > p').first();await text.waitFor();
 await select(text);await click('button[data-category=appearance]:visible');await radius('31');
 await p.getByRole('button',{name:'保存母版',exact:true}).click();
 await l('#source-workbench[data-master-document=false] #source-frame[data-preview-ready=true]').waitFor();
 await lesson('drop');await click('#source-web-design');await wait();
 await click('#left-tab-resources');
 const tile=card();await tile.scrollIntoViewIfNeeded();
 const tr=await tile.boundingBox(),fr=await l('#source-frame').boundingBox();
 await p.mouse.move(tr.x+tr.width*.5,tr.y+tr.height*.52);await p.mouse.down();
 await p.mouse.move(tr.x+tr.width*.66,tr.y+tr.height*.61,{steps:5});
 await l('.public-layout-drop-zone').waitFor();
 await p.mouse.move(fr.x+fr.width*.36,fr.y+fr.height*.37,{steps:8});await p.mouse.move(fr.x+fr.width*.36+1,fr.y+fr.height*.37);
 await l('.public-layout-drop-zone[data-valid-drop]').waitFor();await p.mouse.up();
 await f.locator('body > section.hs-style-'+name+' > section > p').waitFor();await lesson('live');
 await click('#source-live-mode');await lesson('complete');
 assert.match(await l('[data-creation-progress]').textContent(),/8 \/ 8/);
 await p.screenshot({path:out+'/v10-style-guide-complete.png'});
 console.log('PASS all eight style guide stages follow physical product changes, without injecting a demo model');
}catch(error){console.log('toast:',await l('#toast').textContent());await p.screenshot({path:out+'/v10-guide-failure.png'});throw error;}
finally{await b.close();}
