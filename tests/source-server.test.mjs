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
