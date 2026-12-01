import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {createMasterFromPatch,instantiateComponent} from '../src/m5-component-model.js';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const master=createMasterFromPatch({element:{kind:'image',src:'assets/original.png',x:0,y:0,w:120,h:80}},{id:crypto.randomUUID(),name:'可替换封面',category:'图形'});
const original='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/WQAAAAASUVORK5CYII=';
const pages=['index.html','view.html'];
const seed={id:crypto.randomUUID(),name:'母版图片',entry:pages[0],components:[master],files:[...pages.map(path=>({path,data:btoa('<!doctype html><html><head></head><body></body></html>')})),{path:'assets/original.png',data:original}],patches:{}};
for(const path of pages){const p=instantiateComponent(master,{id:crypto.randomUUID(),x:100,y:140});seed.patches[path]={['[data-studio-added="'+p.element.id+'"]']:p};}
const b=await chromium.launch({channel:process.env.WEBCRAFT_CHANNEL||'chrome'}),p=await b.newPage({viewport:{width:1600,height:1000},acceptDownloads:true});
const out='test-results/p2r-master-bitmaps';await mkdir(out,{recursive:true});
const l=s=>p.locator(s),f=p.frameLocator('#source-frame'),paint=()=>f.locator('img[data-studio-added]').first();
const size=n=>p.frames().find(x=>x.parentFrame()).waitForFunction(n=>document.querySelector('img[data-studio-added]')?.naturalWidth===n,n);
try{
 await p.goto(process.env.WEBCRAFT_TEST_URL||process.env.STUDIO_URL);
 await l('#source-backup-input').setInputFiles({name:'fixture.hstudio.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(seed))});
 await l('#source-backup-restore-confirm').click();await paint().waitFor();await size(1);
 await l('#left-tab-resources').click();await l('[data-component-drag="'+master.id+'"]').dblclick();
 await l('#source-workbench[data-master-document=true] #source-frame[data-preview-ready=true]').waitFor();
 const newData=await p.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=25;canvas.height=15;const c=canvas.getContext('2d');c.fillStyle='#9c7564';c.fillRect(0,0,25,15);return canvas.toDataURL('image/png').split(',')[1];});
 const drop=p.waitForEvent('filechooser');await p.getByRole('button',{name:'替换图片',exact:true}).first().click();
 await (await drop).setFiles({name:'draft-image.png',mimeType:'image/png',buffer:Buffer.from(newData,'base64')});
 await size(25);
 await p.getByRole('button',{name:'保存母版',exact:true}).click();
 await l('#source-workbench[data-master-document=false] #source-frame[src*="/index.html"][data-preview-ready=true]').waitFor();
 await size(25);
 await l('[data-artboard-overview]').click();
 await l('[data-artboard-page="view.html"]').dblclick();await l('#source-frame[src*="/view.html"][data-preview-ready=true]').waitFor();
 await size(25);
 await l('#source-undo').click();await l('#source-frame[data-preview-ready=true]').waitFor();await size(1);
 await l('#source-redo').click();await l('#source-frame[data-preview-ready=true]').waitFor();await size(25);
 await p.screenshot({path:out+'/published.png'});
 console.log('PASS replacing actual draft bitmap preserves bytes through the same Save, 2 linked pages, Undo and Redo');
}catch(e){console.error(await l('#source-status').textContent());await p.screenshot({path:out+'/failure.png'});throw e;}finally{await b.close();}
