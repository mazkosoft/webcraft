import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {sourceAPI,previewSessionExpired} from '../scripts/source-server.mjs';

const entry='<html lang="zh-CN"><head><title>预览容量验收</title></head><body><h1>预览容量验收</h1></body></html>';
const html=Buffer.from(entry).toString('base64');
const project={id:'m0-capacity-test',name:'M0-预览容量',entry:'index.html',runScripts:false,patches:{},files:[
 {path:'index.html',data:html},
 {path:'about.html',data:Buffer.from('<html><body><h1>关于页面</h1></body></html>').toString('base64')}
]};

test('a valid editor can replace its preview at the eight-session limit without blocking another editor', {timeout:30000}, async()=>{
 let origin;
 const server=createServer(async(req,res)=>{
  try{if(!await sourceAPI(req,res,origin))res.writeHead(404).end('Not found');}
  catch(error){res.writeHead(500).end(error.message);}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 origin='http://127.0.0.1:'+server.address().port;
 const active=[];
 const open=(replaceId,entryName='index.html')=>fetch(origin+'/api/source-project',{
  method:'POST',headers:{'Origin':origin,'Content-Type':'application/json',...(replaceId?{'X-Webcraft-Replaces-Preview':replaceId}:{})},
  body:JSON.stringify({...project,entry:entryName})
 });
 const remove=async id=>fetch(origin+'/api/source-project/'+id,{method:'DELETE',headers:{Origin:origin}});
 try{
  for(let i=0;i<8;i++){
   const response=await open();
   assert.equal(response.status,200,'preview '+i+' must start');
   active.push(await response.json());
  }
  const withoutReplacement=await open();
  assert.equal(withoutReplacement.status,400,'a ninth independent preview must remain rejected');
  const wrongReplacement=await open('not-a-valid-preview-session');
  assert.equal(wrongReplacement.status,400,'unknown session tokens must not bypass the limit');
  const previous=active[0];
  const replacement=await open(previous.id,'about.html');
  assert.equal(replacement.status,200,'current editor must switch pages without being blocked by its own old session');
  const next=await replacement.json();active.push(next);
  assert.notEqual(next.id,previous.id,'a replacement gets a new random session');
  assert.notEqual(next.url,previous.url,'a replacement gets a new browser-safe origin');
  const about=await fetch(next.url+'/about.html');
  assert.equal(about.status,200,'replacement preview must serve the requested page');
  assert.match(await about.text(),/关于页面/);
  const originalStillAvailable=await fetch(previous.url+'/index.html');
  assert.equal(originalStillAvailable.status,200,'previous preview must stay alive until the editor acknowledges replacement');
  const capStillHonored=await open();
  assert.equal(capStillHonored.status,400,'replacement must not permanently increase the total session cap');
  assert.equal((await remove(previous.id)).status,204,'editor must be able to release old preview after replacement');
  const secondReplacement=await open(active[1].id,'index.html');
  assert.equal(secondReplacement.status,200,'another editor can also replace its own preview');
  const second=await secondReplacement.json();active.push(second);
  assert.equal((await remove(active[1].id)).status,204,'second editor must release its previous preview');
  const independent=await open();
  assert.equal(independent.status,400,'independent ninth preview remains rejected after both handoffs');
 }finally{
  await Promise.allSettled(active.map(item=>remove(item.id)));
  await new Promise(resolve=>server.close(resolve));
 }
});

test('abandoned preview leases free full capacity while heartbeats preserve live editors', {timeout:30000}, async()=>{
 let origin;
 const server=createServer(async(req,res)=>{
  try{if(!await sourceAPI(req,res,origin))res.writeHead(404).end('Not found');}
  catch(error){res.writeHead(500).end(error.message);}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 origin='http://127.0.0.1:'+server.address().port;
 const sessions=[];
 const realNow=Date.now;
 let clock=realNow();
 const open=()=>fetch(origin+'/api/source-project',{
  method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},
  body:JSON.stringify(project)
 });
 const heartbeat=(id,headers={Origin:origin})=>fetch(origin+'/api/source-project/'+id+'/heartbeat',{
  method:'POST',headers
 });
 const remove=id=>fetch(origin+'/api/source-project/'+id,{method:'DELETE',headers:{Origin:origin}});
 try{
  Date.now=()=>clock;
  for(let i=0;i<8;i++){
   const response=await open();
   assert.equal(response.status,200);
   sessions.push(await response.json());
  }
  assert.equal((await open()).status,400,'fresh independent editors still observe the limit');
  clock+=120e3;
  assert.equal((await heartbeat(sessions[0].id)).status,204);
  assert.equal((await fetch(sessions[2].url+'/index.html')).status,200,'recent preview fetch counts as activity');
  assert.equal((await heartbeat(sessions[0].id,{Origin:'https://evil.invalid'})).status,403);
  clock+=120e3;
  const recovered=await open();
  assert.equal(recovered.status,200,'abandoned browsers no longer block new previews');
  sessions.push(await recovered.json());
  assert.equal((await heartbeat(sessions[0].id)).status,204,'live editor was preserved');
  assert.equal((await fetch(sessions[0].url+'/index.html')).status,200);
  assert.equal((await heartbeat(sessions[2].id)).status,204,'recently requested preview was preserved');
  assert.equal((await heartbeat(sessions[1].id)).status,404,'stale editor lease was retired');
  const another=await open();
  assert.equal(another.status,200,'stale slots can be reused');
  sessions.push(await another.json());
 }finally{
  Date.now=realNow;
  await Promise.allSettled(sessions.map(s=>remove(s.id)));
  await new Promise(resolve=>server.close(resolve));
 }
});

test('a live preview heartbeat or asset request prevents the 30-minute idle timeout',()=>{
 const minute=60e3;
 assert.equal(previewSessionExpired({lastUse:0,lastHeartbeat:0},31*minute),true);
 assert.equal(previewSessionExpired({lastUse:0,lastHeartbeat:30*minute},31*minute),false,'heartbeats refresh the idle lease');
 assert.equal(previewSessionExpired({lastUse:30*minute,lastHeartbeat:0},31*minute),false,'asset activity refreshes the idle lease');
 assert.equal(previewSessionExpired({lastUse:0,lastHeartbeat:0},30*minute),false,'the timeout boundary is inclusive');
});
