import {listenBrowserLoopback} from '../scripts/loopback-port.mjs';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
const waitExit=child=>new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',code=>code===0?resolve():reject(new Error('Browser test exited '+code)));});
const suites=(process.env.STUDIO_SUITES||'style-pagination,unified-workflow,path-image,scope-feedback,responsive-design,live-shapes,site-design,simplified-workspace,whole-drag,direct-appearance,style-workview,css-document,css-workspace,startup-import,import-entries,css-artboard,css-artboard-tools,css-assets,shared-css,css-resources,direct-editing,source-faithful,scoped-structure,appearance,desktop-workflow,contents,interaction,precision,layout-backup,workspace-ux,designer-ux,html-objects,workflow,import-workflow,designer,compatibility').split(',');
for(const name of suites){
 let server,url=process.env.STUDIO_URL;
 try{
  // Forced browser termination must not consume the next suite's preview quota.
  if(!url){
   const probe=createServer();await listenBrowserLoopback(probe);const port=probe.address().port;await new Promise(r=>probe.close(r));
   server=spawn(process.execPath,['scripts/server.mjs'],{env:{...process.env,PORT:String(port)},windowsHide:true,stdio:['ignore','pipe','inherit']});
   await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);server.once('exit',code=>reject(new Error('Test server exited '+code)));});
   url='http://127.0.0.1:'+port;
  }
  console.log('Testing '+name);await waitExit(spawn(process.execPath,['tests/e2e-'+name+'.mjs'],{env:{...process.env,STUDIO_URL:url},windowsHide:true,stdio:'inherit'}));
 }finally{if(server){const stopped=new Promise(r=>server.once('exit',r));server.kill();await stopped;}}
 await new Promise(r=>setTimeout(r,900));
}
console.log('All current-workbench browser suites passed.');
