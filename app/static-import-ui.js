import {importHTMLFolder} from './static-html-import.js';
import {openSourceRetouch} from './source-retouch.js';
const editionWidth=1440;
const snapshotWidths=[1440,768,390];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const knownBreakpoints='main.web[class]{display:none}main.web.view0{display:block}@media(max-width:991px){main.web[class]{display:none}main.web.view1{display:block}}@media(max-width:480px){main.web[class]{display:none}main.web.view2{display:block}}';
// Keep the old structural checks. Accept only the exact export CSS endings used by this app.
const knownScreenCssEndings=[knownBreakpoints,knownBreakpoints+tapFocusCss,knownBreakpoints+tapFocusCss+visibilityCss];
const exportedUnit=(v,lo,hi)=>{
 const n=Number(String(v).replace(/vw$/,''));
 return /^-?\d+(?:\.\d+)?vw$/.test(v)&&Number.isFinite(n)&&n>=lo&&n<=hi
};
async function recognizeThreeScreens(files){
 const list=[...files].filter(f=>/\.html?$/i.test(f.name)),names=list.map(f=>f.name.toLowerCase()),screens=[];
 if(!list.length||list.length>20||!names.includes('index.html')||names.length!==new Set(names).size||
  names.some(n=>n!=='index.html'&&!/^page-(?:[2-9]|1[0-9]|20)\.html$/.test(n)))return null;
 if(list.some(f=>f.size>2*1024*1024||(f.webkitRelativePath&&f.webkitRelativePath.split('/').length!==2)))return null;
 let site=null;
 for(const f of list){
  const html=await f.text(),holder=document.createElement('template');
  if(!/^<!doctype html>/i.test(html))return null;
  holder.innerHTML=html;
  const root=holder.content,style=root.querySelector('style'),title=root.querySelector('title')?.textContent?.split(' · ');
  if(!title||title.length<2||!knownScreenCssEndings.some(ending=>style?.textContent.trim().endsWith(ending))||root.querySelector('script,iframe,object,embed,base,link'))return null;
  const currentSite=title.at(-1);if(site!=null&&currentSite!==site)return null;site=currentSite;
  const mains=[...root.querySelectorAll('main')];if(mains.length!==3||mains.some(m=>m.parentNode!==root))return null;
  const devices=[];
  for(const [d,main] of mains.entries()){
   if(main.getAttribute('class')!=='web view'+d||!/^height:\d+(?:\.\d+)?vw;background:#[0-9a-f]{6}$/i.test(main.getAttribute('style')||''))return null;
   let shown=0;
   for(const item of main.children){
    const s=item.style,classes=item.classList;
    const kind=[...classes].find(k=>['text','image','rect','frame','circle','path'].includes(k));
    const linked=item.localName==='a';
    if(!classes.contains('object')||!kind||!['div','a'].includes(item.localName)||s.position!=='absolute'||
     !exportedUnit(s.left,-500,1000)||!exportedUnit(s.top,-500,1500)||!exportedUnit(s.width,0,1000)||!exportedUnit(s.height,0,1600)||
     linked&&(!names.includes((item.getAttribute('href')||'').toLowerCase())||kind!=='text'))return null;
    // Prototype output never serializes an event. No document markup is mounted.
    if([item,...item.querySelectorAll('*')].some(n=>[...n.attributes].some(a=>/^on/i.test(a.name))))return null;
    if(s.transform&&s.transform!=='rotate(0deg)'||s.maskImage)return null;
    if(s.display!=='none'&&s.visibility!=='hidden')shown++;
   }
   devices.push(shown)
  }
  screens.push({name:f.name,devices});
 }
 return screens
}
function combineSnapshots(measurements,expected){
 const models=measurements.map(({project:source},d)=>editableSnapshot(source,snapshotWidths[d]));
 const result=models[0],allNames=measurements[0].report.paths.map(t=>t.source);
 const layoutMetadata=[];
 if(models.some(m=>!same(m.pages.map(p=>p.name),result.pages.map(p=>p.name))))throw Error('不同画板没有一致的页面入口');
 for(const [i,p]of result.pages.entries()){
  const check=expected.find(q=>q.name===allNames[i]);
  if(!check||models.some((m,d)=>m.pages[i].bg!==p.bg||m.pages[i].layers.length!==check.devices[d]))throw Error('不同画板出现无法安全还原的图层或背景');
  layoutMetadata.push(models.map(m=>m.pages[i].height))
 }
 let imageWeight=0;
 for(const [i,p]of result.pages.entries()){
  // Every measured screen is an independent owner. No correspondence matching.
  p.layers=models.flatMap((m,d)=>m.pages[i].layers.map(o=>({...o,staticBoard:d})));
  p.sizes=layoutMetadata[i];
  imageWeight+=p.layers.reduce((total,o)=>total+(o.source?.length||0),0)
 }
 if(imageWeight>27e6)throw Error('三个画板的图片超出本次安全导入预算');
 result.staticBoards='three-independent-v1';
 return validate(result)
}


function staticColor(css, fallback){
 const v=String(css??'').trim();
 if(/^#[a-f0-9]{6}$/i.test(v)||v==='transparent')return v;
 const rgb=v.match(/^rgba?\(\s*(\d+)[, ]+\s*(\d+)[, ]+\s*(\d+)(?:\s*[,/]\s*([0-9.]+))?\s*\)$/);
 if(rgb&&rgb.slice(1,4).every(n=>+n>=0&&+n<=255)){
  if(rgb[4]==='0')return 'transparent';
  if(rgb[4]===undefined||+rgb[4]===1)return '#'+rgb.slice(1,4).map(n=>(+n).toString(16).padStart(2,'0')).join('')
 }
 return fallback
}
const staticBound=(n,base,max,lo=0)=>Number.isFinite(+n)?Math.max(lo,Math.min(+n,max)):base;
const allowedFont=['Arial','Microsoft YaHei','system-ui','SimSun','Georgia','Courier New','Arial Black'];
const selectedFont=v=>allowedFont.find(k=>k.toLowerCase()===String(v||'').split(',')[0].trim().replace(/['"]/g,'').toLowerCase())||'Arial';
function editableSnapshot(p,w=editionWidth){
 const assets=new Map(p.assets.map(a=>[a.id,a.data])),byName=new Map(p.pages.map((q,n)=>[q.path,n]));
 const name=String(p.pages[0]?.name||p.name).split(' · ').at(-1).trim().slice(0,38)||'网页';
 const pages=p.pages.map(q=>{
  const bg=staticColor(q.background,'#ffffff'),paper=page(q.name.split(' · ')[0].trim().slice(0,64)||'网页',[],bg==='transparent'?'#ffffff':bg);
  paper.height=staticBound(q.height,900,6900,200);
  for(const n of q.nodes){
   const s=n.style||{},x=n.x,y=n.y,w=n.w,h=n.h,alpha=staticBound(n.opacity,1,1)*100;
   const bg=staticColor(s.background,'transparent'),color=staticColor(s.color,'#222222'),dest=byName.get(n.href);
   const base={placement:null,opacity:alpha,r:staticBound(s.borderRadius,0,500),stroke:staticBound(s.borderWidth,0,100),edge:staticColor(s.borderColor,'#161616')};
   if(dest!=null)base.link=dest;
   if(n.type==='image'){
    const src=assets.get(n.assetId);if(!src)continue;
    paper.layers.push(img(src,x,y,w,h,n.text||'导入图片'));
    Object.assign(paper.layers.at(-1),base,{fit:['contain','cover','fill'].includes(s.objectFit)?s.objectFit:'fill'});
   }else if(['text','heading','button'].includes(n.type)){
    const size=staticBound(s.fontSize,16,300,1),lh=staticBound(s.lineHeight,1.2,15,.1)*size;
    const item=text(n.text,x,y,size,{...base,w,h,color,bg,lh,font:selectedFont(s.fontFamily),
     weight:staticBound(s.fontWeight,400,1000,100),spacing:staticBound(s.letterSpacing,0,200,-200),
     align:['left','center','right'].includes(s.textAlign)?s.textAlign:'left',
     italic:s.fontStyle==='italic',underline:/\bunderline\b/.test(s.textDecoration),paragraph:!!n.wrap});
    paper.layers.push(item)
   }else if(n.type==='container'||n.type==='divider'){
    paper.layers.push(shape('rect',x,y,w,h,{...base,name:n.type==='divider'?'分隔线':'网页色块',color:bg==='transparent'&&n.type==='divider'?color:bg}))
   }
  }
  return paper
 });
 if(!pages.some(page=>page.layers.length))throw Error('没有可转换的静态图层，未创建项目。');
 const editable=project(name+' · 静态编辑副本',pages);
 editable.width=w;editable.height=pages[0].height;return w===editionWidth?validate(editable):editable
}
let job=null;
const active=owner=>job===owner&&modal.open&&!!modal.querySelector('.staticImport');
const staticDescription='按桌面 1440 px 转成可编辑图层。原网页不变；原工程的组件、效果层和各屏版式不会恢复。';
const plainSampleWidths=[editionWidth,768];
function plainSampleControl(sample){
 return '<label for="staticSampleWidth">取样宽度 <select id="staticSampleWidth" aria-describedby="staticSampleLimit">'+plainSampleWidths.map(w=>'<option value="'+w+'"'+(w===sample?' selected':'')+'>'+w+' px'+(w===editionWidth?'（默认）':'')+'</option>').join('')+'</select></label>'+
  '<p id="staticSampleLimit">仅导入该宽度下无需脚本即可显示的内容。不保留原站互动，也不保留其他宽度的原站版式。</p>'
}
const control=(k,t,kind='')=>B(k,'',t,kind);
function importSheet(owner,head,body,foot){
 if(modal.open)modal.close();
 dialog(dialogHead(head)+'<div class="staticImport">'+body+'</div><footer>'+foot+'</footer>');
 modal.setAttribute('aria-label',head);
 job=owner
}
const intents={
 source:{action:'htmlIntentSource',name:'保留原站，只改图文',detail:'修改可选中的标题、段落和图片，保留原链接，另存网站 ZIP。'},
 static:{action:'htmlIntentStatic',name:'转换为静态可编辑稿',detail:'把网页内容转换为 Webcraft 图层，不保留原站交互。'}
};
const selectionLabel=owner=>'<p class="staticSelection"><strong>'+esc(owner.fileLabel||'尚未选网站文件夹')+'</strong></p>';
function available(owner){
 if(!owner.intent){
  const choices=Object.values(intents).map((item,i)=>'<button type="button" data-a="'+item.action+'" aria-label="'+item.name+'" aria-describedby="staticIntent'+i+'" class="outline"><strong>'+item.name+'</strong><small id="staticIntent'+i+'">'+item.detail+'</small></button>').join('');
  return importSheet(owner,'打开本地网页',selectionLabel(owner)+'<div class="staticIntentChoices">'+choices+'</div>',control('cancel','取消'))
 }
 const source=owner.intent==='source',ready=owner.files?.length&&!owner.inputIssue;
 const back=control('htmlBack','返回选择'),pick=control('htmlFolder',owner.fromFolder?'更换网站文件夹':'选择网站文件夹',source&&!owner.fromFolder?'primary':'outline');
 const go=source?owner.fromFolder&&ready?control('htmlRetouch','打开图文','primary'):'':ready?control('htmlMeasure','查看可转换内容','primary'):'';
 const note=source?(owner.fromFolder?'将打开静态预览。原站脚本、外部资源和交互不会在编辑器中运行。':'请选包含网页、样式和素材的完整网站文件夹。只选一份 HTML 不能保留原站。'):'可转换单页；转换整站时请选择包含全部网页和素材的文件夹。';
 const problem=owner.inputIssue?'<p role="alert">'+esc(owner.inputIssue)+'</p>':'';
 importSheet(owner,intents[owner.intent].name,'<p>'+note+'</p>'+selectionLabel(owner)+problem,back+pick+go)
}
function begin(f){
 available({files:f?[f]:null,fileLabel:f?.name||'',requestedHTML:f?.name||'',fromFolder:false,inputIssue:'',intent:null,owner:doc,busy:false,staged:null})
}
async function measure(owner,chosenWidth=null){
 if(!active(owner)||owner.intent!=='static'||!owner.files?.length||owner.inputIssue||owner.busy||chosenWidth!==null&&!plainSampleWidths.includes(chosenWidth))return;
 owner.busy=true;owner.staged=null;
 importSheet(owner,'检查网页内容','<p role="status" id="staticProgress">正在读取本地网页…</p>',control('cancel','取消'));
 try{
  const recognized=await recognizeThreeScreens(owner.files);
  if(!active(owner))return;
  const sample=recognized?editionWidth:chosenWidth??editionWidth;
  const scan=(d,w=snapshotWidths[d])=>importHTMLFolder(owner.files,{width:w,nativeView:d,keepNativeEmptyFrames:!!recognized,onProgress:m=>{
   if(!active(owner))throw Error('静态转换已取消。');
   const status=$('#staticProgress');if(status)status.textContent=deviceNames[d]+' · '+m
  }});
  const first=await scan(0,sample);if(!active(owner))return;
  const report=first.report;
  let editable,multiFailure=false;
  if(recognized){try{const all=[first,await scan(1),await scan(2)];if(!active(owner))return;editable=combineSnapshots(all,recognized);report.warnings=[...new Set(all.flatMap(x=>x.report.warnings))]}catch{if(!active(owner))return;multiFailure=true}}
  if(!editable){editable=editableSnapshot(first.project,sample);if(sample!==editionWidth)editable=validate(editable);}
  const separate=separateBoards(editable);
  const detail=separate?'桌面、平板和手机各保留独立图层，改一屏不改另外两屏。不会恢复原工程的共享样式或原版。':recognized?staticDescription:'本次只按 '+sample+' px 生成这份静态底稿。原网页不变。';
  const layers=editable.pages.reduce((sum,p)=>sum+p.layers.length,0);
  const links=editable.pages.reduce((sum,p)=>sum+p.layers.filter(o=>o.link!=null).length,0);
  const list=report.warnings.filter(t=>!t.startsWith('导入按所选桌面宽度')).slice(0,6);
  const feedback=list.length?'<details><summary>查看转换差异</summary><ul>'+list.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul></details>':'';
  owner.staged=editable;
  importSheet(owner,'创建可编辑副本','<p>'+detail+'</p>'+(!recognized?plainSampleControl(sample):'')+'<p><strong>'+esc(editable.name)+'</strong></p><p>'+
   editable.pages.length+' 页 · '+layers+' 个编辑图层 · '+links+' 个站内链接</p>'+
   (separate?'<p>原网页不变；请预览各屏检查效果。</p>':recognized?(multiFailure?'<p>有画板内容无法独立转换，此次只重建桌面。</p>':'')+'<p>手机和平板从这个桌面快照开始，需要重新校对。原网站和其中的脚本都不会加入。</p>':'')+feedback,
   control('htmlBack','返回选择')+control('htmlCommit','打开可编辑副本','primary'));
   const controlWidth=!recognized&&$('#staticSampleWidth',modal);
   if(controlWidth){
    if(chosenWidth!==null)controlWidth.focus();
    controlWidth.onchange=()=>{if(!active(owner)||owner.staged!==editable||!modal.contains(controlWidth))return;const next=Number(controlWidth.value);if(next!==sample&&plainSampleWidths.includes(next))void measure(owner,next)}
   }
 }catch(err){
  if(active(owner))importSheet(owner,'无法打开网页','<p role="alert">'+esc(err.message)+'</p>',control('htmlBack','返回选择')+control('htmlAgain','重选文件','outline'))
 }finally{owner.busy=false}
}
const folder=document.querySelector('#staticHTMLFolder');
folder.addEventListener('change',e=>{
 const files=[...e.target.files];e.target.value='';
 if(!job||!active(job)||job.busy||!files.length)return;
 const owner=job,count=files.filter(f=>/\.html?$/i.test(f.name)).length;
 owner.files=files;owner.staged=null;owner.fromFolder=count>0;
 owner.inputIssue=count?'':'该文件夹未包含 HTML 网页。请重选网站文件夹，或返回选择。';
 owner.fileLabel=(files[0].webkitRelativePath?.split('/')[0]||'网站文件夹')+' · '+count+' 个 HTML 文件';
 available(owner)
});
globalThis.openStaticHTML=begin;
globalThis.staticHTMLAction=(a)=>{
 if(!['htmlIntentSource','htmlIntentStatic','htmlBack','htmlFolder','htmlMeasure','htmlCommit','htmlAgain','htmlRetouch'].includes(a))return false;
 if(!job||!active(job)||job.owner!==doc||job.busy)return true;
 if(a==='htmlIntentSource'||a==='htmlIntentStatic'||a==='htmlBack'){
  job.intent=a==='htmlBack'?null:a==='htmlIntentSource'?'source':'static';job.staged=null;available(job)
 }else if(a==='htmlFolder'&&job.intent)folder.click();
 else if(a==='htmlAgain')available(job);
 else if(a==='htmlMeasure')measure(job);
 else if(a==='htmlRetouch'&&job.intent==='source'&&job.fromFolder&&!job.inputIssue){const owner=job;try{modal.close();openSourceRetouch(owner,{modal,dialog,dialogHead,download});job=null}catch(e){available(owner);notice(e.message)}}
 else if(a==='htmlCommit'&&job.intent==='static'&&job.staged){
  const draft=job.staged;job=null;modal.close();launch(draft,0,false,false,true);
  notice(separateBoards()?'已打开三套独立画板的静态副本。':draft.width!==editionWidth?'已打开 '+draft.width+' px 静态底稿；其他宽度需另行校对。':'已打开静态编辑副本；需另行校对手机版。')
 }
 return true
};

