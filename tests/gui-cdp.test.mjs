import test from 'node:test';
import assert from 'node:assert/strict';
import {createCdpClient, waitForCondition, sameWorkbenchTarget} from './gui-cdp.mjs';

class Socket extends EventTarget {
 sent=[];
 send(body){this.sent.push(JSON.parse(body));}
 response(message){this.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(message)}));}
}

test('CDP chooses only the launched workbench page, not browser startup or another local port',()=>{
 const base='http://127.0.0.1:43118/';
 assert.equal(sameWorkbenchTarget({type:'page',url:base,webSocketDebuggerUrl:'ws://test'},base),true);
 for(const [type,url] of [['page','about:blank'],['page','edge://newtab/'],['page','http://127.0.0.1:43119/'],
  ['page',base+'preview'],['iframe',base]])assert.equal(sameWorkbenchTarget({type,url,webSocketDebuggerUrl:'ws://test'},base),false);
});

test('socket closure immediately rejects pending commands and prevents new work',async()=>{
 const socket=new Socket(), client=createCdpClient(socket);
 const command=client.send('Runtime.evaluate');
 socket.dispatchEvent(new Event('close'));
 await assert.rejects(command,{code:'CDP_CONNECTION_CLOSED',method:'Runtime.evaluate'});
 await assert.rejects(client.send('Page.getFrameTree'),{code:'CDP_CONNECTION_CLOSED',method:'Page.getFrameTree'});
});

test('a lost transport response is not retried as a missing preview or retried on the same socket',async()=>{
 const socket=new Socket(), client=createCdpClient(socket,{timeoutMs:12});
 let attempts=0;
 await assert.rejects(waitForCondition(async()=>{attempts++;return client.send('Runtime.evaluate');},
  {description:'preview condition',timeoutMs:1000,intervalMs:5}),{code:'CDP_COMMAND_TIMEOUT',method:'Runtime.evaluate'});
 assert.equal(attempts,1);
 await assert.rejects(client.send('Page.getFrameTree'),{code:'CDP_COMMAND_TIMEOUT'});
 assert.equal(socket.sent.length,1);
});

test('live false states keep polling; a bounded genuinely absent condition stays a failure',async()=>{
 let count=0;
 assert.equal(await waitForCondition(async()=>++count===3&&'found',{description:'fixture',timeoutMs:1000,intervalMs:1}),'found');
 await assert.rejects(waitForCondition(async()=>false,{description:'fixture',timeoutMs:10,intervalMs:3}),{code:'GUI_CONDITION_TIMEOUT'});
});

test('navigation races can settle but other protocol errors retain the actual failing command',async()=>{
 const socket=new Socket(), client=createCdpClient(socket);
 let attempt=0;
 await waitForCondition(async()=>{
  if(++attempt===2)return true;
  const pending=client.send('Page.createIsolatedWorld');
  socket.response({id:socket.sent.at(-1).id,error:{message:'No frame for given id found'}});
  return pending;
 },{description:'fixture',timeoutMs:1000,intervalMs:1});
 const pending=client.send('Page.getFrameTree');
 socket.response({id:socket.sent.at(-1).id,error:{message:'Protocol error'}});
 await assert.rejects(pending,{code:'CDP_PROTOCOL_ERROR',method:'Page.getFrameTree'});
});

test('a rebuilt iframe can briefly lack elements, but an unresolved probe reports its last error',async()=>{
 const absent=()=>Object.assign(new TypeError("getComputedStyle: parameter 1 is not of type Element"),{code:'GUI_EVALUATION_ERROR'});
 let attempt=0;
 assert.equal(await waitForCondition(async()=>{if(++attempt===1)throw absent();return true;},
  {description:'crop style',timeoutMs:1000,intervalMs:1}),true);
 await assert.rejects(waitForCondition(async()=>{throw absent();},{description:'crop style',timeoutMs:10,intervalMs:2}),
  error=>error.code==='GUI_CONDITION_TIMEOUT'&&error.message.includes('getComputedStyle')&&error.cause.code==='GUI_EVALUATION_ERROR');
});
