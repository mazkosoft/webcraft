import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {sourceAPI} from '../scripts/source-server.mjs';
test('source preview API enforces origin, isolated serving, script gate and closed resource root',async()=>{
 const editor=createServer((req,res)=>sourceAPI(req,res,`http://${req.headers.host}`));await new Promise(resolve=>editor.listen(0,'127.0.0.1',resolve));const origin=`http://127.0.0.1:${editor.address().port}`;let session;
 try{
  const body={id:'test',name:'test',entry:'index.html',runScripts:false,patches:{},files:[{path:'index.html',data:Buffer.from('<h1>Original</h1><script>parent.BAD=true</script>').toString('base64')},{path:'font.woff2',data:Buffer.from('font').toString('base64')}]};
  assert.equal((await fetch(origin+'/api/source-project',{method:'POST',headers:{Origin:'https://untrusted.example'},body:JSON.stringify(body)})).status,403);
  const response=await fetch(origin+'/api/source-project',{method:'POST',headers:{Origin:origin},body:JSON.stringify(body)});assert.equal(response.status,200);session=await response.json();assert.notEqual(session.url,origin);
  const html=await fetch(session.url+'/index.html');assert.ok(html.headers.get('content-security-policy').includes("script-src 'nonce-"));assert.ok((await html.text()).includes('source-select'));
  const font=await fetch(session.url+'/font.woff2');assert.equal(font.headers.get('content-type'),'font/woff2');assert.equal(font.headers.get('access-control-allow-origin'),origin);assert.equal((await fetch(session.url+'/src/app.js')).status,404);assert.equal((await fetch(session.url+'/index.html',{method:'POST'})).status,405);
  assert.equal((await fetch(origin+'/api/source-project/'+session.id,{method:'DELETE',headers:{Origin:origin}})).status,204);session=null;
 }finally{if(session)await fetch(origin+'/api/source-project/'+session.id,{method:'DELETE',headers:{Origin:origin}});await new Promise(resolve=>editor.close(resolve));}
});

test('saved covers cannot enable author scripts, fetch remote resources, or refresh away',async()=>{
 const editor=createServer((req,res)=>sourceAPI(req,res,`http://${req.headers.host}`));
 await new Promise(resolve=>editor.listen(0,'127.0.0.1',resolve));
 const origin=`http://127.0.0.1:${editor.address().port}`;
 let session;
 try{
  const html='<meta charset="utf-8"><meta http-equiv="refresh" content="0;url=https://example.invalid/"><h1>封面</h1>';
  const project={id:'cover-fixture',name:'Cover',entry:'index.html',runScripts:true,patches:{},files:[{path:'index.html',data:Buffer.from(html).toString('base64')}]};
  const response=await fetch(origin+'/api/source-project',{method:'POST',headers:{Origin:origin,'X-Webcraft-Project-Cover':'1'},body:JSON.stringify(project)});
  assert.equal(response.status,200);
  session=await response.json();
  const cover=await fetch(session.url+'/index.html?webcraft_mode=test');
  const policy=cover.headers.get('content-security-policy'),contents=await cover.text();
  assert.match(policy,/script-src 'nonce-/);
  assert.match(policy,/default-src 'none'/);
  assert.match(policy,/frame-src 'none'/);
  assert.match(contents,/<h1>封面<\/h1>/);
  assert.doesNotMatch(contents,/http-equiv="refresh"/);
 }finally{
  if(session)await fetch(origin+'/api/source-project/'+session.id,{method:'DELETE',headers:{Origin:origin}});
  await new Promise(resolve=>editor.close(resolve));
 }
});
