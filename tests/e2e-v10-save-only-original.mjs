import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const b=await chromium.launch(process.env.WEBCRAFT_CHROME?{executablePath:process.env.WEBCRAFT_CHROME,args:['--no-sandbox']}:{channel:'chrome'});
const p=await b.newPage({viewport:{width:1440,height:900}}),l=s=>p.locator(s),f=p.frameLocator('#source-frame');
p.setDefaultTimeout(6500);
try{
 await p.goto(process.env.STUDIO_URL||process.env.WEBCRAFT_TEST_URL);
 await l('#home-new').click();await l('[data-v10-create-project] [value=start]').click();
 await l('#source-frame[data-preview-ready=true]').waitFor();
 await l('.dom-quick-add > summary').click();await l('[data-quick-add=button]').click();
 const original=f.locator('button[data-studio-added]').first();await original.waitFor();
 const sourceClass=await original.getAttribute('class');
 await l('#left-tab-styles').click();if(!await l('.visual-style-create').evaluate(e=>e.open))await l('.visual-style-create > summary').click();
 const name='独立原版测试';
 await l('[data-site-style-name]').fill(name);await l('[data-site-style-save-only]').click();
 await p.getByRole('button',{ name:'应用「'+name+'」'}).waitFor();
 await l('#left-tab-resources').click();
 assert.equal(await original.getAttribute('class'),sourceClass,'save-only must not link the edited page object');
 await l('#left-panel-resources .resource-card').filter({has:p.getByText(name,{exact:true})}).dblclick();
 await l('#source-workbench[data-master-document=true] #source-frame[data-preview-ready=true]').waitFor();
 assert.match(await f.locator('button[data-studio-added]').first().getAttribute('class'),/独立原版测试/);
 console.log('PASS normal web page save-only leaves source unlinked and opens a native editable original');
}finally{await b.close();}
