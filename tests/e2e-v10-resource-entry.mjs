import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const b=await chromium.launch(process.env.WEBCRAFT_CHROME?{executablePath:process.env.WEBCRAFT_CHROME,args:['--no-sandbox']}:{channel:'chrome'});
const p=await b.newPage({viewport:{width:1280,height:820}}),l=s=>p.locator(s),f=p.frameLocator('#source-frame');
const click=s=>l(s).first().click(),ready=()=>l('#source-frame[data-preview-ready=true]').waitFor();
p.setDefaultTimeout(7500);
const errors=[];p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
try{
 await p.goto(process.env.STUDIO_URL||process.env.WEBCRAFT_TEST_URL);await click('#home-new');await click('[data-v10-create-project] [value=start]');await ready();
 await click('#left-tab-resources');
 const panel=l('#left-panel-resources');
 assert.equal(await panel.locator('.resource-group-disclosure').evaluate(e=>e.open),false);
 await panel.locator('.resource-group-disclosure summary').click();
 await panel.getByLabel('资源分组').waitFor();await panel.locator('.resource-group-disclosure summary').click();
 await panel.getByRole('button',{name:'新建样式'}).click();await ready();
 await f.locator('title').waitFor({state:'attached'});assert.match(await f.locator('title').textContent(),/网站样式/);
 await click('.dom-quick-add>summary');await click('[data-quick-add=button]');
 await f.locator('[data-studio-added]').first().waitFor();
 await click('#left-tab-resources');await panel.getByRole('button',{name:'新建样式'}).click();
 await l('[data-site-style-name]:focus').waitFor();
 await click('button[data-category=appearance]:visible');
 const source=l('[data-parameter-source=border-radius]:visible').first();await source.waitFor();
 assert.equal(await source.locator('svg').count(),1);
 assert.match(await source.getAttribute('aria-label'),/圆角的来源/);
 await source.click();await l('.property-style-popover:popover-open').waitFor();
 assert.ok(!errors.some(e=>e.includes("Cannot read properties of null")),errors.join('\n'));
 console.log('PASS resource new style uses native empty board and existing save controls; compact source diagnostic remains functional');
}finally{await b.close();}
