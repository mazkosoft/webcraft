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


function parseRgbaCss(css){
 const v=String(css??'').trim();
 if(/^#[a-f0-9]{6}$/i.test(v))return {color:v,alpha:100};
 const rgb=v.match(/^rgba?\(\s*(\d+)[, ]+\s*(\d+)[, ]+\s*(\d+)(?:\s*[,/]\s*([0-9.]+))?\s*\)$/);
 if(rgb&&rgb.slice(1,4).every(n=>+n>=0&&+n<=255)){
  const a=rgb[4]===undefined?1:Math.max(0,Math.min(1,+rgb[4]));
  if(a<=0.005)return null;
  const hex='#'+rgb.slice(1,4).map(n=>(+n).toString(16).padStart(2,'0')).join('');
  return {color:hex,alpha:Math.round(a*100)};
 }
 return null;
}
function parseLinearGradCss(bg){
 const s=String(bg??'').trim();
 const m=s.match(/^linear-gradient\(([\s\S]+)\)$/i);
 if(!m)return null;
 const parts=[];let depth=0,cur='';
 for(const ch of m[1]){if(ch==='(')depth++;else if(ch===')')depth--;if(ch===','&&depth===0){parts.push(cur.trim());cur=''}else cur+=ch}
 if(cur.trim())parts.push(cur.trim());
 if(parts.length<2)return null;
 let angle=180,startIdx=0;
 const dir=parts[0].toLowerCase();
 if(/deg$/.test(dir)){angle=Math.round(parseFloat(dir)||180);startIdx=1}
 else if(dir.startsWith('to ')){
  angle=({ 'to top':0,'to top right':45,'to right':90,'to bottom right':135,'to bottom':180,'to bottom left':225,'to left':270,'to top left':315 }[dir]??180);
  startIdx=1;
 }
 const rawStops=parts.slice(startIdx).map(p=>{
  const cm=p.match(/(rgba?\([^)]+\)|#[0-9a-f]{6})/i);
  const c=cm?parseRgbaCss(cm[1]):null;
  const pm=p.match(/(\d+(?:\.\d+)?)%/);
  return c?{color:c.color,alpha:c.alpha,at:pm?Math.round(Math.max(0,Math.min(100,parseFloat(pm[1])))):null}:null;
 }).filter(Boolean);
 if(rawStops.length<2)return null;
 const first=rawStops[0],last=rawStops.at(-1);
 const mid=rawStops.slice(1,-1).map((st,i)=>({color:st.color,alpha:st.alpha,at:Math.max(1,Math.min(99,st.at??Math.round((i+1)*100/(rawStops.length-1))))}));
 return {type:'linear',target:'shape',enabled:true,mode:'normal',alpha:100,color:first.color,endColor:last.color,startAlpha:first.alpha,endAlpha:last.alpha,angle:((angle%360)+360)%360,...(mid.length?{stops:mid}:{}),radius:0,x:0,y:0,spread:0,width:1,pattern:'solid',place:'inside',join:'round',cap:'round'};
}
function parseBoxShadowCss(sh){
 const s=String(sh??'').trim();
 if(!s||s==='none')return null;
 const cm=s.match(/(rgba?\([^)]+\)|#[0-9a-f]{6})/i);
 const col=cm?parseRgbaCss(cm[1]):{color:'#000000',alpha:24};
 if(!col)return null;
 const nums=(s.replace(cm?.[0]||'','').match(/-?\d+(?:\.\d+)?px/g)||[]).map(v=>Math.round(parseFloat(v)));
 if(nums.length<2)return null;
 return {type:'shadow',target:'shape',enabled:true,mode:'normal',alpha:Math.max(5,Math.min(100,col.alpha)),color:col.color,endColor:col.color,angle:180,x:Math.max(-120,Math.min(120,nums[0]||0)),y:Math.max(-120,Math.min(120,nums[1]||4)),radius:Math.max(0,Math.min(160,nums[2]??16)),spread:Math.max(-60,Math.min(60,nums[3]||0)),width:1,pattern:'solid',place:'inside',join:'round',cap:'round'};
}
function importedPaints(s){
 const paints=[];
 const grad=parseLinearGradCss(s.background);
 if(grad)paints.push(grad);
 else{
  const rgba=parseRgbaCss(s.background);
  if(rgba&&rgba.alpha<100)paints.push({type:'fill',target:'shape',enabled:true,mode:'normal',alpha:rgba.alpha,color:rgba.color,endColor:rgba.color,angle:180,radius:0,x:0,y:0,spread:0,width:1,pattern:'solid',place:'inside',join:'round',cap:'round'});
 }
 if(Number(s.backdropBlur)>0)paints.push({type:'backdrop',target:'shape',enabled:true,mode:'normal',alpha:100,color:'#ffffff',endColor:'#ffffff',angle:180,radius:Math.min(60,Math.round(Number(s.backdropBlur))),saturate:145,x:0,y:0,spread:0,width:1,pattern:'solid',place:'inside',join:'round',cap:'round'});
 const sh=parseBoxShadowCss(s.shadow);
 if(sh)paints.push(sh);
 return paints;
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
    const size=staticBound(s.fontSize,16,300,1),isPaddedBtn=n.type==='button'&&((s.paddingTop||0)>=4||(s.paddingLeft||0)>=8);
    const lh=isPaddedBtn&&h>=size&&h<=size*5?Math.round(h):staticBound(s.lineHeight,1.2,15,.1)*size;
    const btnPaints=n.type==='button'?importedPaints(s):[];
    const item=text(n.text,x,y,size,{...base,...(btnPaints.length?{paints:btnPaints}:{}),w,h,color,bg,lh,font:selectedFont(s.fontFamily),
     weight:staticBound(s.fontWeight,400,1000,100),spacing:staticBound(s.letterSpacing,0,200,-200),
     align:isPaddedBtn?'center':['left','center','right'].includes(s.textAlign)?s.textAlign:'left',
     italic:s.fontStyle==='italic',underline:/\bunderline\b/.test(s.textDecoration),paragraph:!!n.wrap&&!isPaddedBtn});
    paper.layers.push(item)
   }else if(n.type==='container'||n.type==='divider'){
    const extraPaints=n.type==='container'?importedPaints(s):[];
    paper.layers.push(shape('rect',x,y,w,h,{...base,...(extraPaints.length?{paints:extraPaints}:{}),name:n.type==='divider'?'分隔线':'网页色块',color:bg==='transparent'&&n.type==='divider'?color:bg}))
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
 source:{action:'htmlIntentSource',name:'保留原站，只改图文',detail:'100% 保留原版渐变、布局与动画，支持单文件 HTML 或整站文件夹点选改字换图后另存。'},
 static:{action:'htmlIntentStatic',name:'转换为 Webcraft 可编辑图层',detail:'转换文字、图片、渐变、毛玻璃、阴影与 SVG 图标为原生图层；支持可选 JS 快照导入 React / Vue 动态页面。'},
 code:{action:'htmlIntentCode',name:'高级源码工作台直编（HTML / CSS / JS）',detail:'打开带语法高亮与实时分屏预览的代码编辑器，直接修改外部网页源码并导出。'}
};
const selectionLabel=owner=>'<p class="staticSelection"><strong>'+esc(owner.fileLabel||'尚未选网站文件夹')+'</strong></p>';
function available(owner){
 if(!owner.intent){
  const choices=Object.values(intents).map((item,i)=>'<button type="button" data-a="'+item.action+'" aria-label="'+item.name+'" aria-describedby="staticIntent'+i+'" class="outline"><strong>'+item.name+'</strong><small id="staticIntent'+i+'">'+item.detail+'</small></button>').join('');
  return importSheet(owner,'打开本地网页',selectionLabel(owner)+'<div class="staticIntentChoices">'+choices+'</div>',control('cancel','取消'))
 }
 const source=owner.intent==='source',codeMode=owner.intent==='code',ready=owner.files?.length&&!owner.inputIssue;
 const back=control('htmlBack','返回选择'),pick=control('htmlFolder',owner.fromFolder?'更换网站文件夹':'选择网站文件夹','outline');
 const go=codeMode?(ready?control('htmlOpenCode','打开源码工作台','primary'):''):source?(ready?control('htmlRetouch','打开图文编辑','primary'):''):(ready?control('htmlMeasure','查看可转换内容','primary'):'');
 const jsOpt=owner.intent==='static'?'<label class="layoutCheck staticJsToggle"><input type="checkbox" id="staticRunJs"'+(owner.runScripts?' checked':'')+'><span>启用 JS 运行快照（支持 React / Vue / Tailwind 等动态渲染页面）</span></label>':'';
 const note=codeMode?'支持单文件 HTML 或文件夹中的主页，打开后可使用带语法高亮的源码工作台实时改代码并预览导出。':source?'支持单个 HTML 文件或完整网站文件夹，原封不动保留原站样式与代码结构，仅修改选中图文。':'支持单页或整站文件夹；转换时自动还原渐变、半透明色、毛玻璃、阴影与 SVG 图标。';
 const problem=owner.inputIssue?'<p role="alert">'+esc(owner.inputIssue)+'</p>':'';
 importSheet(owner,intents[owner.intent].name,'<p>'+note+'</p>'+selectionLabel(owner)+jsOpt+problem,back+pick+go);
 const jsBox=$('#staticRunJs',modal);
 if(jsBox)jsBox.onchange=()=>{owner.runScripts=!!jsBox.checked;};
}
function begin(f){
 available({files:f?[f]:null,fileLabel:f?.name||'',requestedHTML:f?.name||'',fromFolder:false,runScripts:false,inputIssue:'',intent:null,owner:doc,busy:false,staged:null})
}
async function measure(owner,chosenWidth=null){
 if(!active(owner)||owner.intent!=='static'||!owner.files?.length||owner.inputIssue||owner.busy||chosenWidth!==null&&!plainSampleWidths.includes(chosenWidth))return;
 owner.busy=true;owner.staged=null;
 importSheet(owner,'检查网页内容','<p role="status" id="staticProgress">正在读取本地网页…</p>',control('cancel','取消'));
 try{
  const recognized=await recognizeThreeScreens(owner.files);
  if(!active(owner))return;
  const sample=recognized?editionWidth:chosenWidth??editionWidth;
  const scan=(d,w=snapshotWidths[d])=>importHTMLFolder(owner.files,{width:w,nativeView:d,keepNativeEmptyFrames:!!recognized,runScripts:!!owner.runScripts&&!recognized,onProgress:m=>{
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
 if(!['htmlIntentSource','htmlIntentStatic','htmlIntentCode','htmlBack','htmlFolder','htmlMeasure','htmlCommit','htmlAgain','htmlRetouch','htmlOpenCode'].includes(a))return false;
 if(!job||!active(job)||job.owner!==doc||job.busy)return true;
 if(a==='htmlIntentSource'||a==='htmlIntentStatic'||a==='htmlIntentCode'||a==='htmlBack'){
  job.intent=a==='htmlBack'?null:a==='htmlIntentSource'?'source':a==='htmlIntentCode'?'code':'static';job.staged=null;available(job)
 }else if(a==='htmlFolder'&&job.intent)folder.click();
 else if(a==='htmlAgain')available(job);
 else if(a==='htmlMeasure')measure(job);
 else if(a==='htmlOpenCode'&&job.intent==='code'&&job.files?.length&&!job.inputIssue){
  const owner=job,htmlFile=owner.files.find(f=>/\.html?$/i.test(f.name));
  if(!htmlFile){notice('未找到 HTML 文件');return true}
  job=null;modal.close();
  htmlFile.text().then(raw=>{
   if(typeof globalThis.openCodeWorkbench==='function')globalThis.openCodeWorkbench({mode:'external',title:htmlFile.name,html:raw});
   else notice('源码工作台未加载');
  });
 }
 else if(a==='htmlRetouch'&&job.intent==='source'&&job.files?.length&&!job.inputIssue){const owner=job;try{modal.close();openSourceRetouch(owner,{modal,dialog,dialogHead,download});job=null}catch(e){available(owner);notice(e.message)}}
 else if(a==='htmlCommit'&&job.intent==='static'&&job.staged){
  const draft=job.staged;job=null;modal.close();launch(draft,0,false,false,true);
  notice(separateBoards()?'已打开三套独立画板的静态副本。':draft.width!==editionWidth?'已打开 '+draft.width+' px 静态底稿；其他宽度需另行校对。':'已打开静态编辑副本；需另行校对手机版。')
 }
 return true
};

