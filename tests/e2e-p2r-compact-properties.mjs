import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
const{chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({channel:'chrome'});
const url=process.env.WEBCRAFT_TEST_URL||process.env.STUDIO_URL;
const out=process.env.STUDIO_QA_DIR||'test-results/p2r-compact-properties';
await mkdir(out,{recursive:true});
const sheet=Array.from({length:18},(_,i)=>`article.lead h2 { font-family: Georgia, "Extraordinarily Long Exhibition Typeface Option ${i+1}", serif; }`).join('');
const document=`<!doctype html><style>:root{--sample-radius:2px}body{margin:35px}#feature{width:340px;padding:20px;background:#e6decc;border:2px solid #5b4238}#quote{font:24px Georgia,serif}#vector{margin-top:15px}${sheet}</style><article id=feature class=lead><h2 id=quote>Chromatic Records</h2><svg id=vector width=95 height=65 viewBox="0 0 95 65"><path id=ink aria-label="Extremely long production pen curve title" fill="none" stroke="black" stroke-width="4" d="M4 50C25 4 60 22 90 6"/></svg></article>`;
try{
 for(const w of [600,390]){
  const p=await browser.newPage({viewport:{width:w,height:640}}),l=s=>p.locator(s);
  p.setDefaultTimeout(6500);await p.goto(url);await l('#home-open-paste').click();await l('#source-paste-text').fill(document);await l('#source-paste-import').click();
  await l('#source-frame[data-preview-ready=true]').waitFor();
  const left=l('[data-compact-dock-toggle=left]'), right=l('[data-compact-dock-toggle=right]');
  await left.click();await l('[data-dom-select="#quote"]').click();
  await l('.edit-target-summary[data-target-key="#quote"]').waitFor({state:'attached'});
  if(await right.getAttribute('aria-expanded')!=='true')await right.click();

  await l('.source-inspector .inspector-category-tabs button[data-category=text]').click();
  await l('.source-inspector [data-module=type] [data-parameter-source=font-family]').waitFor();
  const trigger=l('.source-inspector [data-module=type] [data-parameter-source=font-family]');
  await trigger.focus();await trigger.press('Enter');
  const panel=l('.property-style-popover:popover-open');await panel.waitFor();
  await panel.locator('[data-provenance-property]').waitFor();
  await panel.getByText('声明来源',{exact:true}).click();
  await panel.locator('[data-provenance-candidate]').first().waitFor();
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const rect=await panel.boundingBox();
  await p.screenshot({path:out+'/provenance-'+w+'.png',animations:'disabled'});
  if(process.env.VISUAL_CAPTURES_ONLY){await p.close();continue;}
  assert.ok(rect.x>=7&&rect.y>=7&&rect.x+rect.width<=w-7&&rect.y+rect.height<=633,'properties placed in frame after browser resolves provenance '+JSON.stringify(rect));
  await p.keyboard.press('Escape');
  await panel.waitFor({state:'hidden'});
  assert.equal(await right.getAttribute('aria-expanded'),'true','first Escape leaves the underlying inspector open');
  assert.equal(await l('.edit-target-summary').getAttribute('data-target-key'),'#quote','the selection is not dismissed');
  await p.keyboard.press('Escape');
  assert.equal(await right.getAttribute('aria-expanded'),'false','second Escape closes the inspector drawer');
  await p.screenshot({path:out+'/canvas-'+w+'.png',animations:'disabled'});
  await p.close();
 }
 console.log('PASS compact 600 and 390 browser workbench selection retained, long provenance within host, Escape closes one layer at a time');
}finally{await browser.close()}
