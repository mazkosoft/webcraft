import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const children=[];
async function launch(){const child=spawn('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',resolve('scripts/launch.ps1'),'-NoBrowser','-Port','4294'],{windowsHide:true});children.push(child);let output='';child.stdout.on('data',d=>output+=d);child.stderr.on('data',d=>output+=d);for(let i=0;i<100;i++){const match=output.match(/Homepage Studio: (http:\/\/127\.0\.0\.1:\d+\/)/);if(match)return {child,url:match[1]};if(child.exitCode!==null)throw new Error(output);await pause(100);}throw new Error('Launcher timeout: '+output);}
async function online(url){try{return await fetch(url,{signal:AbortSignal.timeout(800)});}catch{return null;}}
async function terminate(child){if(child.exitCode!==null)return;const killer=spawn('taskkill.exe',['/PID',String(child.pid),'/F'],{windowsHide:true,stdio:'ignore'});await new Promise(r=>killer.once('exit',r));for(let i=0;i<30&&child.exitCode===null;i++)await pause(100);}
try{
 const first=await launch(),response=await online(first.url);assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');const nodePid=Number(response.headers.get('x-studio-process'));assert.ok(nodePid>0);console.log('PASS launcher starts a fresh owned service and disables caching');
 const project={id:'launcher-test',name:'launcher test',entry:'index.html',runScripts:false,files:[{path:'index.html',data:Buffer.from('<html><body>Preview</body></html>').toString('base64')}],patches:{}};
 const api=await fetch(new URL('/api/source-project',first.url),{method:'POST',headers:{'content-type':'application/json',origin:new URL(first.url).origin},body:JSON.stringify(project)});assert.equal(api.status,200);const preview=(await api.json()).url;assert.equal((await online(preview)).status,200);
 const second=await launch();assert.notEqual(first.url,second.url);assert.equal((await online(second.url)).status,200);console.log('PASS occupied port starts another service instead of reusing stale code');
 await terminate(first.child);for(let i=0;i<30&&await online(first.url);i++)await pause(100);assert.equal(await online(first.url),null);assert.equal(await online(preview),null);assert.equal((await online(second.url)).status,200);console.log('PASS forcibly closing launcher ends its service and preview, preserving other launcher');
 await terminate(second.child);for(let i=0;i<30&&await online(second.url);i++)await pause(100);assert.equal(await online(second.url),null);console.log('ALL LAUNCHER CHECKS PASSED');
}finally{for(const child of children)await terminate(child);}
