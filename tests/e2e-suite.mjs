import {listenBrowserLoopback} from '../scripts/loopback-port.mjs';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
const waitExit=child=>new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',code=>code===0?resolve():reject(new Error('Browser test exited '+code)));});
const legacySuites=('style-pagination,unified-workflow,path-image,scope-feedback,responsive-design,live-shapes,site-design,simplified-workspace,whole-drag,direct-appearance,style-workview,css-document,css-workspace,startup-import,import-entries,css-artboard,css-artboard-tools,css-assets,shared-css,css-resources,direct-editing,source-faithful,scoped-structure,appearance,desktop-workflow,contents,interaction,precision,layout-backup,workspace-ux,designer-ux,html-objects,workflow,import-workflow,designer,compatibility').split(',');
// Existing development CI uses ux05-docking as its regression pack. Expand into
// independent processes and fresh servers so a failing suite never skips another.
const requested=process.env.STUDIO_SUITES?.split(',');
const expanded=requested&&[...new Set(requested.flatMap(name=>name==='ux05-docking'?['ux05-docking','tool-family-gestures','live-shapes','pen-from-blank','path-image','v3-ux-integration','selection-recovery','live-paint-history','interaction','import-entries','encoded-preview-paths','layout-backup','approved-workbench','inspector-visual-baseline','resource-first-glance','artboard-page-properties','selection-command-hierarchy','frame-flow-regression','guided-layout-regression','guided-creation','guided-site-coach','v3-masks','direct-appearance','native-behavior-export','component-content','reusable-card-from-blank','authored-interactive-component','authored-site-links','responsive-states','blank-material-workflow','responsive-size-workflow','local-flex-static','responsive-audit','s2b-container-drop','source-faithful','preview-resilience','shared-responsive-layout','scope-feedback','s3-style-provenance','product-task-benchmark','product-master','current-template-workflow','style-board-first-use','style-workspace-sidebar','appearance-source-placement','authored-portfolio','authored-style','style-pagination','cross-page-in-place','nested-isolation','v3-page-navigation','e78-workbench','e8r-text','e8r-visibility']: [name]))];
// Shard only explicit E2E packs. Keep the historical Windows and legacy
// defaults intact and fail closed for malformed or empty shard selection.
const pack=expanded?.includes('legacy')?legacySuites:expanded;
const shard=process.env.STUDIO_SHARD;
let selected=pack;
if(shard){
 const match=/^([1-9]\d*)\/([1-9]\d*)$/.exec(shard);
 const index=Number(match?.[1]),total=Number(match?.[2]);
 if(!pack?.length||!match||index>total||total>pack.length)throw new Error('Invalid STUDIO_SHARD for explicit STUDIO_SUITES: '+shard);
 selected=pack.filter((_,i)=>i%total===index-1);
 console.log('Suite shard '+shard+' ('+selected.length+'/'+pack.length+'): '+selected.join(','));
}
if(process.env.STUDIO_LIST_SUITES==='1'){
 if(!selected?.length)throw new Error('STUDIO_LIST_SUITES requires an explicit STUDIO_SUITES pack');
 console.log(JSON.stringify(selected));
 process.exit(0);
}
const chrome=process.env.WEBCRAFT_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const edge=process.env.WEBCRAFT_EDGE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browserChoice=process.env.WEBCRAFT_WINDOWS_BROWSER;
if(browserChoice&&(!['chrome','edge'].includes(browserChoice)||selected))throw new Error('Invalid WEBCRAFT_WINDOWS_BROWSER for full Windows pack');
const windowsJobs=[{name:'current Chrome workbench',file:'tests/blank-canvas-ui.mjs',browser:chrome,engine:'chrome'},
 {name:'current Edge workbench',file:'tests/blank-canvas-ui.mjs',browser:edge,engine:'edge'},
 {name:'S1 Chrome layout intent',file:'tests/e2e-s1-layout-intent.mjs',browser:chrome,engine:'chrome'},
 {name:'S1 Edge layout intent',file:'tests/e2e-s1-layout-intent.mjs',browser:edge,engine:'edge'}];
const jobs=selected
 ?selected.map(name=>({name,file:'tests/e2e-'+name+'.mjs'}))
 :windowsJobs.filter(job=>!browserChoice||job.engine===browserChoice);
const failed=[];
for(const {name,file,browser} of jobs){
 let server,url=process.env.STUDIO_URL;
 try{
  // Forced browser termination must not consume the next suite's preview quota.
  if(!url){
   const probe=createServer();await listenBrowserLoopback(probe);const port=probe.address().port;await new Promise(r=>probe.close(r));
   server=spawn(process.execPath,['scripts/server.mjs'],{env:{...process.env,PORT:String(port)},windowsHide:true,stdio:['ignore','pipe','inherit']});
   await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);server.once('exit',code=>reject(new Error('Test server exited '+code)));});
   url='http://127.0.0.1:'+port;
  }
  console.log('Testing '+name);
  const env={...process.env,STUDIO_URL:url,WEBCRAFT_TEST_URL:url};
  if(browser){
   env.WEBCRAFT_CHROME=browser;
   delete env.WEBCRAFT_TEST_ONLY;
   if(process.env.WEBCRAFT_GUI_OUTPUT)env.WEBCRAFT_GUI_OUTPUT=process.env.WEBCRAFT_GUI_OUTPUT+'/'+(browser.toLowerCase().includes('msedge')?'edge':'chrome');
  }
  await waitExit(spawn(process.execPath,[file],{env,windowsHide:true,stdio:'inherit'}));
 }catch(error){failed.push(name);console.error(name+': '+error.message);}
 finally{if(server){const stopped=new Promise(r=>server.once('exit',r));server.kill();await stopped;}}
 await new Promise(r=>setTimeout(r,900));
}
if(failed.length){console.error('Failed suites: '+failed.join(', '));process.exitCode=1;}
else console.log('All requested browser suites passed.');
