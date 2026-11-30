import {listenBrowserLoopback} from './loopback-port.mjs';
import {runtimeVersion} from '../src/version.js';
import {bindingHTML} from '../src/source-bindings.js';
import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {extname} from 'node:path';
import {validateSource,renderSourceHTML} from '../src/source-project.js';
const mime={'.html':'text/html; charset=utf-8','.htm':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.gif':'image/gif','.webp':'image/webp','.avif':'image/avif','.ico':'image/x-icon','.cur':'image/x-icon','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.webm':'video/webm','.mp3':'audio/mpeg'};
const sessions=new Map(),coverSessions=new Map();
// Browser processes can crash before the editor sends DELETE. Do not evict a
// healthy preview: the editor renews its lease while the workbench is open.
const stalePreviewMs=3*60e3;
export function previewSessionExpired(session,now=Date.now()){
 return now-Math.max(session.lastUse,session.lastHeartbeat)>30*60e3;
}
function reclaimAbandonedSessions(pool,now=Date.now()){
 for(const [token,session] of pool){
  if(now-Math.max(session.lastHeartbeat,session.lastUse)<=stalePreviewMs)continue;
  session.server.close();pool.delete(token);
 }
}
let pendingSessions=0,pendingCovers=0;
export async function sourceAPI(req,res,editorOrigin){
 if(!req.url.startsWith('/api/source-project'))return false;
 res.setHeader('Cache-Control','no-store');
 if(req.headers.origin!==editorOrigin){res.writeHead(403).end('仅接受编辑器内的请求');return true;}
 const id=req.url.split('/')[3];
 const cover=req.headers['x-webcraft-project-cover']==='1';
 const pool=cover?coverSessions:sessions;
 if(req.method==='POST'&&id&&req.url===`/api/source-project/${id}/heartbeat`){
  const active=sessions.get(id);
  if(!active){res.writeHead(404).end();return true;}
  active.lastHeartbeat=Date.now();res.writeHead(204).end();return true;
 }
 if(req.method==='DELETE'&&id){const active=sessions.get(id)||coverSessions.get(id);active?.server.close();sessions.delete(id);coverSessions.delete(id);res.writeHead(204).end();return true;}
 if(req.method!=='POST'||id){res.writeHead(405).end();return true;}
 let reserved=false;
 try{
  // A page change keeps the old preview alive until the editor confirms the new one.
  // Permit one temporary handoff slot only when its secret token names a live session.
  const replacement=req.headers['x-webcraft-replaces-preview'];
  // Reclaim only at capacity, never during ordinary preview editing.
  const max=cover?24:8;
  if(pool.size+(cover?pendingCovers:pendingSessions)>=max)reclaimAbandonedSessions(pool);
  const replacing=!cover&&typeof replacement==='string'&&pool.has(replacement);
  const occupied=pool.size+(cover?pendingCovers:pendingSessions);
  if(occupied>=max&&!(occupied===max&&replacing))throw new Error('预览会话过多，请稍后重试');
  if(cover)pendingCovers++;else pendingSessions++;
  reserved=true;
  const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>145e6)throw new Error('项目超过大小限制');chunks.push(chunk);}
  const project=validateSource(JSON.parse(Buffer.concat(chunks).toString())),files=new Map(project.files.map(f=>[f.path,Buffer.from(f.data,'base64')])),token=randomBytes(24).toString('hex');const activity={lastUse:Date.now(),lastHeartbeat:Date.now()};
  const server=createServer((request,response)=>{
   activity.lastUse=Date.now();response.setHeader('Cache-Control','no-store');response.setHeader('Referrer-Policy','no-referrer');response.setHeader('X-Content-Type-Options','nosniff');response.setHeader('Access-Control-Allow-Origin',editorOrigin);
   try{
    if(request.headers.host!==`127.0.0.1:${server.address().port}`)throw new Error('host');
    if(!['GET','HEAD'].includes(request.method)){response.writeHead(405).end();return;}
    let path=decodeURIComponent(new URL(request.url,'http://local').pathname).slice(1);if(!path||path.endsWith('/'))path+=(path?'':'')+'index.html';
    const data=files.get(path);if(!data){response.writeHead(404).end('Not found');return;}
    const type=extname(path).toLowerCase(),nonce=randomBytes(16).toString('hex');
    // M6: imported scripts run ONLY for the explicitly selected testing view.
    // The parent editor loads this view with an opaque sandbox origin, so site
    // scripts cannot access its DOM/storage or forge trusted editor messages.
    const isIsolatedTest=!cover&&new URL(request.url,'http://local').searchParams.get('webcraft_mode')==='test'&&project.runScripts===true;
    response.setHeader('Content-Security-Policy',`frame-ancestors ${editorOrigin}; object-src 'none'; base-uri 'self'; ${isIsolatedTest?"":"script-src 'nonce-"+nonce+"';"}${cover?" default-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; media-src 'self' data:; connect-src 'none'; form-action 'none'; frame-src 'none';":""}`);
    let content=data;
    if(/^\.html?$/.test(type)){
     let html=bindingHTML(project,path,data.toString());
     if(cover)html=html.replace(/<meta(?=[\s/>])(?:"[^"]*"|'[^']*'|[^"'<>])*>/gi,
      tag=>/\bhttp-equiv(?=[\s/>=])/i.test(tag)?'':tag);
     content=Buffer.from(renderSourceHTML(html,project.patches[path]||{},editorOrigin,nonce,path));
    }
    response.setHeader('Content-Type',mime[type]||'application/octet-stream');
    // Browsers request video/audio ranges; retain media playback without loading another copy.
    const range=request.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    if(range){const start=Number(range[1]),end=Math.min(content.length-1,range[2]?Number(range[2]):content.length-1);if(start>end){response.writeHead(416,{'Content-Range':`bytes */${content.length}`}).end();return;}response.writeHead(206,{'Content-Range':`bytes ${start}-${end}/${content.length}`,'Accept-Ranges':'bytes','Content-Length':end-start+1});content=content.subarray(start,end+1);}else response.writeHead(200,{'Content-Length':content.length});
    response.end(request.method==='HEAD'?undefined:content);
   }catch{response.writeHead(400).end('Invalid request');}
  });
  await listenBrowserLoopback(server);
  activity.server=server;pool.set(token,activity);const timer=setInterval(()=>{if((cover?Date.now()-activity.lastUse>stalePreviewMs:previewSessionExpired(activity))){server.close();pool.delete(token);clearInterval(timer);}},60e3);timer.unref();server.on('close',()=>clearInterval(timer));
  res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({runtimeVersion,id:token,url:`http://127.0.0.1:${server.address().port}`}));
 }catch(error){res.writeHead(400,{'Content-Type':'application/json'}).end(JSON.stringify({error:error.message}));}
 finally{if(reserved){if(cover)pendingCovers--;else pendingSessions--;}}
 return true;
}
