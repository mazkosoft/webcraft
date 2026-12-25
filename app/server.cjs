const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const remember=process.env.WEBCRAFT_STUDY_PORT==='remember',portFile=path.join(__dirname,'..','Webcraft.local-port');
function storedPort(){
 try{
  const s=fs.readFileSync(portFile,'utf8').trim();
  if(!/^\d{1,5}$/.test(s)||+s<1024||+s>65535)throw Error('Invalid Webcraft.local-port. Restore the saved file to retain the project address.');
  return +s
 }catch(e){if(e.code==='ENOENT')return 0;throw e}
}
const port=remember?storedPort():Number(process.env.WEBCRAFT_STUDY_PORT||12898),allowed=new Set(['index.html','motion-engine.js','site-effects.js','css-studio.js','code-workbench.js','custom-extras.js','static-svg-image.js','svg-stroke-retouch.js','reference-rails.js','responsive-column.js','ordered-section.js','ordered-section-site.js','responsive-layout-plan.js','responsive-layout-trial.js','responsive-mixed-flow.js','responsive-layout-copy.js','responsive-layout-offline.js','responsive-tree.js','editorial-pair.js','tap-motion.js','visitor-visibility.js','static-import-ui.js','source-retouch.js','static-import-model.js','static-html-import.js','resource-transfer.js','resource-shelf-set.js','viewport.js','site-output-review.js','delivery.js','journey.js','studio.css','studio-focus.js','studio-focus.css','creation.js','creation.css','model.js','recovery.js','app.js','shared-layout.js','figure-slot.js','group-clip-experiment.js','nested-clip-group.js','group-shadow.js','contour-stroke.js','actions.js','site.js','vector-path.js','effects.js','glyph-stroke-position.js','work.js','selection.js','group-geometry.js','ui.css','work.css',...fs.readdirSync(path.join(__dirname,'assets')).map(n=>'assets/'+n),...fs.readdirSync(path.join(__dirname,'picker')).map(n=>'picker/'+n)]);
const server=http.createServer((req,res)=>{
 const name=req.url.split('?')[0].slice(1)||'index.html';
 if(!['GET','HEAD'].includes(req.method)||!allowed.has(name)){res.writeHead(404);return res.end()}
 const file=path.join(__dirname,name);
 fs.readFile(file,(err,data)=>{if(err){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':({'.js':'application/javascript','.css':'text/css','.png':'image/png','.html':'text/html','.json':'application/json'})[path.extname(file)]||'text/plain','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(data)})
});
server.on('error',e=>{
 if(remember&&port)console.error('Could not reuse the saved Webcraft address (port '+port+'). The data was not moved. Close the other session using that address and try again.');
 console.error(e.message);process.exitCode=1
});
server.listen(port,'127.0.0.1',()=>{
 const use=server.address().port;
 if(remember&&!port){
  try{fs.writeFileSync(portFile,String(use)+'\n',{encoding:'ascii',flag:'wx'})}
  catch(e){
   console.error(e.code==='EEXIST'?'Another launch is assigning this folder an address. Close this window and start again.':'Cannot save the Webcraft address in this folder. Extract to a writable folder and start again.');
   process.exitCode=1;server.close();return
  }
 }
 console.log('Webcraft UI Study  http://127.0.0.1:'+use+'/')
});