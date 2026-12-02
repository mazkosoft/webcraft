import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {readStoredZip} from '../src/zip.js';

const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const channel=process.env.WEBCRAFT_CHANNEL||'chrome';
const out=resolve('test-results/current-template-workflow',channel);
const input=resolve(out,'seed');
await mkdir(input,{recursive:true});
await Promise.all([
 writeFile(resolve(input,'index.html'),'<!doctype html><meta charset="utf-8"><title>作品首页</title><link rel="stylesheet" href="site.css"><h1>作品首页</h1><a href="work.html">去作品页</a>'),
 writeFile(resolve(input,'work.html'),'<!doctype html><meta charset="utf-8"><title>作品详情</title><link rel="stylesheet" href="site.css"><h1>作品详情</h1><a href="index.html">回到首页</a>'),
 writeFile(resolve(input,'site.css'),'body{margin:16px}h1{color:#245}')
]);
const browser=await chromium.launch({channel,headless:true});
const context=await browser.newContext({viewport:{width:1740,height:1150},acceptDownloads:true});
await context.tracing.start({screenshots:true,snapshots:true});
const page=await context.newPage();
page.setDefaultTimeout(10000);
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
const frame=page.frameLocator('#source-frame');
const dialog=page.locator('[data-v10-create-project]');
const exactButton=(target,name)=>target.getByRole('button',{name,exact:true});
const editorHeading=name=>frame.getByRole('heading',{name,exact:true}).waitFor();
const tab=name=>dialog.locator('[data-template-tab='+name+']');
const choose=async()=>{
 await page.locator('#home-guided-template').click();
 await dialog.waitFor();
};
const fileMenu=page.locator('.header-brand .ws-window-menu').filter({has:page.getByText('文件',{exact:true})});
const openFile=async()=>{
 const summary=fileMenu.locator(':scope > summary');
 if(!await fileMenu.evaluate(el=>el.open))await summary.click();
};
const close=async()=>{
 await page.locator('#source-close').click();
 await page.locator('#studio-home').waitFor();
};
const name='作品集共享模板';
try{
 await page.goto(process.env.WEBCRAFT_TEST_URL);
 await choose();
 const layouts=dialog.getByRole('group',{name:'选择页面布局'});
 await layouts.getByRole('radio',{name:/双栏/}).waitFor();
 assert.equal(await layouts.getByRole('radio').count(),9);
 await tab('website').click();
 const empty=dialog.getByText('还没有完整网站模板。',{exact:false});
 await empty.waitFor();
 assert.equal(await exactButton(dialog,'创建').isDisabled(),true);
 await tab('layout').click();
 await layouts.getByRole('radio',{name:/双栏/}).check();
 await dialog.getByLabel('视觉风格').selectOption('midnight');
 await dialog.locator('[name=layout-samples]').check();
 await exactButton(dialog,'创建').click();
 await frame.getByRole('heading',{level:1}).waitFor();
 const grid=frame.locator('main > section').first();
 await grid.locator(':scope > article').nth(1).waitFor();
 assert.equal(await grid.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),2);
 assert.equal(await frame.locator('main').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(26, 37, 55)');
 await page.screenshot({path:resolve(out,'basic-two-column.png')});
 await close();

 await page.locator('#source-folder').setInputFiles(input);
 await editorHeading('作品首页');
 const original=await page.locator('#source-entry').inputValue();
 assert.equal(original,'index.html');
 await openFile();
 await exactButton(fileMenu,'保存为网站模板…').click();
 const save=page.getByRole('dialog',{name:'保存为网站模板'});
 await save.getByLabel('模板名称').fill(name);
 await exactButton(save,'保存副本').click();
 await save.waitFor({state:'hidden'});
 await close();

 await choose();
 await tab('website').click();
 const website=dialog.getByRole('radio',{name:new RegExp(name)});
 await website.check();
 await exactButton(dialog,'创建').click();
 await editorHeading('作品首页');
 await page.locator('#source-entry').selectOption('work.html');
 await editorHeading('作品详情');
 assert.equal(await frame.getByRole('link',{name:'回到首页'}).getAttribute('href'),'index.html');
 await page.screenshot({path:resolve(out,'template-second-page.png')});

 await openFile();
 await page.locator('#source-export').click();
 await page.locator('#source-export-mode').selectOption('static');
 const download=page.waitForEvent('download');
 await page.locator('[data-export-confirm]').click();
 const zip=readStoredZip(new Uint8Array(await readFile(await (await download).path())));
 const offline=await context.newPage();
 await offline.setViewportSize({width:390,height:844});
 const host='https://webcraft-template-test.invalid/';
 await offline.route(host+'**',route=>{
  const path=new URL(route.request().url()).pathname.slice(1),bytes=zip.get(path);
  return bytes?route.fulfill({body:Buffer.from(bytes),contentType:path.endsWith('.css')?'text/css':'text/html; charset=utf-8'}):route.fulfill({status:404,body:''});
 });
 await offline.goto(host+'index.html');
 await offline.getByRole('link',{name:'去作品页'}).click();
 await offline.getByRole('heading',{name:'作品详情',exact:true}).waitFor();
 assert.equal(await offline.locator('h1').evaluate(el=>getComputedStyle(el).color),'rgb(34, 68, 85)');
 await offline.getByRole('link',{name:'回到首页'}).click();
 await offline.getByRole('heading',{name:'作品首页',exact:true}).waitFor();
 assert.equal(await offline.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.deepEqual(errors,[]);
 console.log('PASS basic layout palette, full-site template copy, second-page navigation and static offline export');
}catch(err){
 await page.screenshot({path:resolve(out,'failure.png')});
 throw err;
}finally{
 await context.tracing.stop({path:resolve(out,'trace.zip')});
 await browser.close();
}
