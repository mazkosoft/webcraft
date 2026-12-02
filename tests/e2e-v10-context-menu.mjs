import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const b=await chromium.launch(process.env.WEBCRAFT_CHROME?{executablePath:process.env.WEBCRAFT_CHROME,args:['--no-sandbox']}:{channel:'chrome'});
const p=await b.newPage({viewport:{width:1440,height:900}}),l=s=>p.locator(s),f=p.frameLocator('#source-frame');
p.setDefaultTimeout(6200);
try{
 await p.goto(process.env.STUDIO_URL||process.env.WEBCRAFT_TEST_URL);
 const html='<!doctype html><html><head><title>Context Menu</title><style>body{display:flex;gap:36px;padding:50px}section{padding:32px;background:#eee}</style></head><body><section id="a">First</section><section id="b">Second</section><textarea id="text">Input</textarea></body></html>';
 await l('#source-file-input').setInputFiles({name:'index.html',mimeType:'text/html',buffer:Buffer.from(html)});
 await l('#source-frame[data-preview-ready=true]').waitFor();
 const menu=l('[data-v10-context-menu]:popover-open');
 await f.locator('#a').click({button:'right'});await menu.waitFor();
 assert.equal(await menu.getAttribute('data-target-key'),'#a');
 await menu.getByRole('button',{name:'图层效果'}).click();
 await l('.professional-inspector[data-professional=layer-effects]:visible').waitFor();
 await l('#left-tab-layers').click();const layer=l('[data-dom-select="#b"]');await layer.waitFor();await layer.focus();
 assert.equal(await layer.evaluate(e=>e===document.activeElement||e.contains(document.activeElement)),true);
 await p.keyboard.press('Shift+F10');await menu.waitFor();
 assert.equal(await menu.getAttribute('data-target-key'),'#b');
 await p.keyboard.press('Escape');await menu.waitFor({state:'hidden'});
 let keys=await l('[data-dom-select="#b"]').getAttribute('aria-pressed');assert.equal(keys,'true');
 await f.locator('#text').click({button:'right'});
 assert.equal(await menu.count(),0,'text entry keeps browser menu semantics');
 console.log('PASS right-click contextual FX selection, keyboard layer context and native input behavior');
}finally{await b.close();}
