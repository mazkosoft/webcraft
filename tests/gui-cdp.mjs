import {setTimeout as sleep} from 'node:timers/promises';

class GuiError extends Error {
 constructor(code,message,method){
  super(message);this.code=code;if(method)this.method=method;
 }
}

export function sameWorkbenchTarget(target,url){
 if(target.type!=='page'||!target.webSocketDebuggerUrl)return false;
 try{return new URL(target.url).href===new URL(url).href;}catch{return false;}
}

export function openCdpSocket(socket,timeoutMs=14000){
 return new Promise((resolve,reject)=>{
  const finish=error=>{
   clearTimeout(timer);
   for(const event of ['open','error','close'])socket.removeEventListener(event,events[event]);
   if(error){try{socket.close();}catch{}reject(error);}else resolve();
  };
  const failed=()=>finish(new GuiError('CDP_CONNECTION_CLOSED','CDP debugger socket closed before opening'));
  const events={open:()=>finish(),error:failed,close:failed};
  const timer=setTimeout(()=>finish(new GuiError('CDP_CONNECT_TIMEOUT','CDP debugger socket did not open')),timeoutMs);
  for(const event of Object.keys(events))socket.addEventListener(event,events[event],{once:true});
 });
}

export function createCdpClient(socket,{timeoutMs=14000,onEvent=()=>{}}={}){
 let sequence=0,terminal;
 const pending=new Map();
 const rejectAll=(code,message)=>{
  terminal??={code,message};
  for(const {reject,timer,method} of pending.values()){
   clearTimeout(timer);
   reject(new GuiError(terminal.code,terminal.message+' ['+method+']',method));
  }
  pending.clear();
 };
 for(const event of ['close','error'])socket.addEventListener(event,()=>rejectAll('CDP_CONNECTION_CLOSED','CDP debugger connection '+event));
 socket.addEventListener('message',event=>{
  const message=JSON.parse(event.data);
  if(!message.id){onEvent(message);return;}
  const entry=pending.get(message.id);if(!entry)return;
  pending.delete(message.id);clearTimeout(entry.timer);
  if(message.error)entry.reject(new GuiError('CDP_PROTOCOL_ERROR',entry.method+': '+message.error.message,entry.method));
  else entry.resolve(message.result);
 });
 const send=(method,params={})=>new Promise((resolve,reject)=>{
  if(terminal){reject(new GuiError(terminal.code,terminal.message+' ['+method+']',method));return;}
  const id=++sequence,timer=setTimeout(()=>rejectAll('CDP_COMMAND_TIMEOUT','CDP command did not respond: '+method),timeoutMs);
  pending.set(id,{resolve,reject,timer,method});
  try{socket.send(JSON.stringify({id,method,params}));}
  catch{rejectAll('CDP_CONNECTION_CLOSED','CDP debugger connection failed while sending');}
 });
 return {send,get available(){return !terminal;}};
}

export const evaluationError=message=>new GuiError('GUI_EVALUATION_ERROR',message,'Runtime.evaluate');

export const isTransportFailure=error=>/^CDP_(CONNECT|CONNECTION|COMMAND)_/.test(error?.code||'');
export const isNavigationRace=error=>error?.code==='CDP_PROTOCOL_ERROR'&&
 /context with specified id|frame (?:with|for) (?:the )?given id|context was destroyed|inspected target navigated/i.test(error.message);

export async function waitForCondition(check,{description,timeoutMs=12000,intervalMs=250}){
 const deadline=performance.now()+timeoutMs;
 let lastProbeError;
 do{
  try{const value=await check();if(value)return value;}
  catch(error){
   // Wait expressions may cross a DOM rebuild (for example, an imported
   // element briefly absent during getComputedStyle). Retain their original
   // condition; report the last probe error if the condition never settles.
   // A dead debugger or another protocol error is not a failed DOM probe.
   if(!isNavigationRace(error)&&error.code!=='GUI_EVALUATION_ERROR')throw error;
   lastProbeError=error;
  }
  const remaining=deadline-performance.now();
  if(remaining<=0)break;
  await sleep(Math.min(intervalMs,remaining));
 }while(performance.now()<deadline);
 const error=new GuiError('GUI_CONDITION_TIMEOUT','Timed out '+description+
  (lastProbeError?' (last probe: '+lastProbeError.message+')':''));
 if(lastProbeError)error.cause=lastProbeError;
 throw error;
}
