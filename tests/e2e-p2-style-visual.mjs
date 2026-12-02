import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const b=await chromium.launch({channel:'chrome'}),p=await b.newPage({viewport:{width:1600,height:1000}});
const l=s=>p.locator(s), f=p.frameLocator('#source-frame'), out='test-results/p2-style-visual';
p.setDefaultTimeout(6000);await mkdir(out,{recursive:true});
try{
 await p.goto(process.env.WEBCRAFT_TEST_URL||process.env.STUDIO_URL);
 await l('#home-new').click();
 await l('[data-v10-create-project] [value=start]').click();await l('#source-style-board').click();await l('#source-style-example').click();
 const button=f.locator('#sample-primary');await button.click({position:{x:12,y:13}});
 const task=l('.quick-component-actions [data-ux-task-action=kit-gradient]');await task.click();
 await p.keyboard.press('Escape');assert.equal(await button.evaluate(n=>getComputedStyle(n).backgroundImage),'none','Cancel must not replace the original fill');await task.click();
 const track=l('.gradient-container .ps-gradient-track:visible');await track.waitFor();
 const initial=await l('[data-grad-stop=color]:visible').count();assert.equal(initial,2);
 const bar=l('.ps-gradient-bar:visible');const rect=await bar.boundingBox();
 await p.mouse.click(rect.x+rect.width*.42,rect.y+rect.height-1);
 assert.equal(await l('[data-grad-stop=color]:visible').count(),3);
 for(const [idx,c] of [[0,'#d6be91'],[1,'#8c3f59'],[2,'#44415a']]){
   await l('[data-grad-stop=color][data-index="'+idx+'"]:visible').click();
   const input=l('[data-grad-value=color]:visible');const chip=input.locator('xpath=ancestor::label[1]').locator('.color-chip').first();
   if(await chip.isVisible()){await chip.click();await l('#picker-hex').fill(c);await l('[data-picker=apply]').click();}
   else await input.fill(c);
 }
 const colors=await button.evaluate(n=>getComputedStyle(n).backgroundImage);
 assert.match(colors,/214, 190, 145/);assert.match(colors,/140, 63, 89/);assert.match(colors,/68, 65, 90/);
 await p.screenshot({path:out+'/01-style-button-gradient.png'});
 await l('[data-style-gradient-apply]').click();assert.match(await button.evaluate(n=>getComputedStyle(n).backgroundImage),/214, 190, 145/);
 const effect=l('[data-ux-task-action=kit-effects]:visible');await effect.click();
 await l('.local-shadow-stack [data-css-paint-add="box-shadow"]:visible').click();
 const shadow=await button.evaluate(n=>getComputedStyle(n).boxShadow);assert.notEqual(shadow,'none');
 await p.screenshot({path:out+'/02-button-live-effects.png'});
 await l('[data-save-look]').click();await l('[data-site-style-name]').fill('暮色按钮');
 await l('[data-site-style-save]').click();
 const card=l('.visual-style-card').filter({has:p.getByRole('button',{name:/应用「暮色按钮」/})});
 await card.waitFor();await card.getByLabel('暮色按钮的默认用途').selectOption('button');
 assert.match(await button.evaluate(n=>getComputedStyle(n).backgroundImage),/214, 190, 145/,'linked sample must keep the saved paint');
 await l('#source-web-design').click();await l('#source-frame[data-preview-ready=true]').waitFor();
 await l('.dom-quick-add > summary').click();await l('[data-quick-add=button]').click();
 const other=f.getByRole('button',{name:'主按钮'});await other.waitFor();
 assert.match(await other.evaluate(n=>getComputedStyle(n).backgroundImage),/214, 190, 145/,'new default button must inherit the saved paint');
 await p.screenshot({path:out+'/03-new-button-inherits-saved-paint.png'});

 console.log('PASS style-board button through visible object shortcuts, three real gradient colors and a visible layer shadow');
}finally{await b.close();}
