'use strict';
// Teaching observes real authoring but owns no document, history, page, scope or selection writes.
let lessonPath=null,suspendedPath=null;
// Only the explicit teaching action owns this single canvas placement.
let guideIntroPlacement=null;
// This specific intent is born only on the home screen's new practice action.
function firstSitePaperStep(t=lessonActivePath()){
 return !!(doc&&t?.firstSite&&t.topic==='paper'&&t.paperStartPage&&doc.pages.length===1&&pg()?.id===t.paperStartPage)
}
function guidePaperOptionsEligible(t=lessonActivePath()){
 return firstSitePaperStep(t)&&!t.pause&&!t.catalog&&!preview&&!bench&&!master&&!partEdit&&!separateBoards()&&!focusMode&&!editing
}
// Completing the step requires an actual effective page or inherited website background.
const firstPaperChoice=p=>hasOwnPagePaper(p)?'page':p.useSiteColor&&sitePaper()?'site':'';
function guideIntroEligible(t=lessonActivePath()){
 return !!(doc&&t?.firstSite&&t.topic==='intro'&&!t.pause&&!t.catalog&&!preview&&!bench&&!master&&!partEdit&&
  !compare&&!separateBoards()&&!focusMode&&!editing&&dev===0&&scope==='all'&&pg()===doc.pages[0]&&!siteHomeIntro(t))
}
function guideHomeTitleEligible(t=lessonActivePath()){
 return !!(doc&&t?.firstSite&&t.topic==='content'&&!t.pause&&!t.catalog&&!preview&&!bench&&!master&&!partEdit&&
  !compare&&!separateBoards()&&!focusMode&&!editing&&dev===0&&scope==='all'&&pg()===doc.pages[0]&&!lessonStoryContent(pg()))
}
const guideIntroButton=kind=>kind==='title'?'lessonWriteHomeTitle':kind==='destination'?'lessonWriteDestination':'lessonWriteIntro';
function guideDestinationEligible(t=lessonActivePath()){
 if(!doc||!t||!['page','link'].includes(t.topic)||t.pause||t.catalog||preview||bench||master||partEdit||compare||
    separateBoards()||focusMode||editing||![0,1,2].includes(dev))return false;
 const {source,target}=lessonStoryPair(t);
 return !!(source&&target&&source!==target&&pg()===target&&!lessonStoryContent(target))
}
function guideDestinationType(t,d=dev){
 const home=doc.pages[0],mark=t.explicitHomeIntro,o=mark?.page===home.id&&lessonLayer(home,mark.id);
 const v=o&&!o.parent&&!o.part&&rawResolved(o,d),mobile=d===2;
 if(v&&v.kind==='text'&&!v.hidden&&v.opacity>0&&v.link==null&&v.role!=='heading'&&v.role!=='button'&&
    v.text?.trim()&&v.text!=='输入文字'&&(!mobile||Object.hasOwn(o.variants?.[2]||{},'size'))&&
    Number.isFinite(v.size)&&v.size>=(mobile?15:12)&&Number.isFinite(v.lh)&&v.lh>=v.size&&Number.isFinite(v.weight))
  return {size:v.size,weight:v.weight,lh:v.lh};
 return mobile?{size:17,weight:400,lh:24}:{size:24,weight:400,lh:32}
}
function guideIntroArmed(q=guideIntroPlacement){
 return !!(q&&q===guideIntroPlacement&&q.owner===doc&&q.page===pg()&&q.path===lessonActivePath()&&q.rev===rev&&q.dev===dev&&q.scope===scope&&tool==='text'&&(q.kind==='title'?guideHomeTitleEligible():q.kind==='destination'?guideDestinationEligible():guideIntroEligible()))
}
function clearGuideIntroPlacement(reset=true){
 if(!guideIntroPlacement)return false;
 guideIntroPlacement=null;
 if(reset&&tool==='text')tool='select';
 return true
}
const lessonMemory=new Map(),lessonPositionLimit=24,lessonPositionKey='webcraft.lesson.positions.v1';
const lessonChapters={
 workspace:{name:'认识画布与底色',topics:{canvas:'认识界面',paper:'渐变页面背景',scope:'屏幕与范围'}},
 create:{name:'从零绘制结构与布局',topics:{frame:'画框与圆角卡片',layout:'多栏卡片与等距',group:'编组与隔离编辑'}},
 details:{name:'手搓质感与交互',topics:{appearance:'渐变与毛玻璃质感',component:'保存复用与可视部件库',hover:'悬停与按下动效',reuse:'共享样式与部件',photo:'图片与图注',reflow:'正文变长时让位',mobile:'手机文字排版'}},
 story:{name:'文字排版与多页链接',topics:{content:'写标题与文字排版',intro:'首屏介绍',artwork:'首屏配图',page:'新建第二页并连线',link:'把两页连起来'}},
 delivery:{name:'适配、设置与导出',topics:{site:'手机端微调与站点设置',visit:'用访客身份看看',phone:'手机排版',save:'保存工程',reopen:'重开工程',export:'预览并导出网站'}}
};
const firstSitePath=[
 'workspace:canvas',
 'workspace:paper',
 'create:frame',
 'details:appearance',
 'story:content',
 'create:layout',
 'create:group',
 'details:component',
 'details:hover',
 'story:page',
 'delivery:site',
 'delivery:export'
].map(k=>k.split(':'));
// Save only the author's chosen place in the course, outside the project.
function validLessonPosition(r){
 return !!r&&typeof r==='object'&&!Array.isArray(r)&&Object.keys(r).length===4&&
  typeof r.doc==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(r.doc)&&
  typeof r.chapter==='string'&&Object.hasOwn(lessonChapters,r.chapter)&&typeof r.topic==='string'&&
  Object.hasOwn(lessonChapters[r.chapter].topics,r.topic)&&typeof r.firstSite==='boolean'
}
function lessonPositions(){
 try{
  const raw=localStorage.getItem(lessonPositionKey);if(!raw||raw.length>8192)return [];
  const rows=JSON.parse(raw);if(!Array.isArray(rows)||rows.length>lessonPositionLimit)return [];
  const seen=new Set();
  return rows.filter(r=>{if(!validLessonPosition(r)||seen.has(r.doc))return false;seen.add(r.doc);return true})
 }catch{return []}
}
function lessonSavedPosition(project){return lessonPositions().find(r=>r.doc===project)}
function rememberLessonPosition(t){
 const row={doc:t.doc,chapter:t.chapter,topic:t.topic,firstSite:!!t.firstSite};
 if(!validLessonPosition(row))return;
 const rows=lessonPositions(),prev=rows.find(r=>r.doc===row.doc);
 if(prev&&prev.chapter===row.chapter&&prev.topic===row.topic&&prev.firstSite===row.firstSite)return;
 try{localStorage.setItem(lessonPositionKey,JSON.stringify([row,...rows.filter(r=>r.doc!==row.doc)].slice(0,lessonPositionLimit)))}catch{}
}
function lessonSave(t){
 if(!t)return;lessonMemory.delete(t.doc);lessonMemory.set(t.doc,t);
 if(lessonMemory.size>lessonPositionLimit)lessonMemory.delete(lessonMemory.keys().next().value)
}
function resetPath(){
 const t=lessonPath||suspendedPath;
 if(t){t.demo=t.demoOpen=false;lessonSave(t)}
 lessonPath=suspendedPath=null
}
function pathMenu(){
 if(bench)return '';
 const known=doc?.id&&(lessonPath?.doc===doc.id||suspendedPath?.doc===doc.id||lessonMemory.has(doc.id)||lessonSavedPosition(doc.id));
 return menu('lessonCurrent','mouse-pointer-click',known?'继续跟着做 · 当前工程':'跟着做 · 当前工程')
}
function lessonFrameLabel(t){const i=siteStep(t);return '跟着做'+(t.firstSite&&i>=0?'　'+(i+1)+' / '+firstSitePath.length:'')}
function lessonActivePath(){
 const t=lessonPath;return t&&doc?.id===t.doc?t:null
}
function lessonSelection(){
 const x=sel.length===1?one():null;
 return x&&!x.locked&&!resolved(x).hidden?x:null
}
function changeLessonTopic(t,chapter,topic,remember=true){
 const spec=lessonChapters[chapter];if(!spec||topic&&!Object.hasOwn(spec.topics,topic))return;
 t.chapter=chapter;t.topic=topic||Object.keys(spec.topics)[0];t.demo=t.demoOpen=false;
 if(t.topic==='phone'&&!t.phoneBefore)t.phoneBefore=new Map(doc.pages.flatMap(p=>p.layers.filter(o=>o.kind==='text').map(o=>[o.id,rawResolved(o,2).size])));
 if(t.topic==='mobile'&&dev===2){
  const o=mobileLayoutText();
  if(o&&(!t.mobileCompose||t.mobileCompose.page!==pg().id||t.mobileCompose.layer!==o.id))
   t.mobileCompose={page:pg().id,layer:o.id}
 }
 if(t.topic==='photo'&&t.composePhoto!==pg().id){t.composePhoto=pg().id;t.photoFrame=null}
 if(t.topic==='intro')t.homeIntroStart=new Set(doc.pages[0]?.layers.filter(o=>o.kind==='text').map(o=>o.id));
 if(remember)rememberLessonPosition(t)
}
function startLessonPath(practice=false){
 const resume=[lessonPath,suspendedPath,lessonMemory.get(doc.id)].find(t=>t?.doc===doc.id);
 if(resume)lessonPath=resume;
 else {
  const t=lessonPath={doc:doc.id,chapter:'workspace',topic:'canvas',seen:new Map()}, saved=lessonSavedPosition(doc.id);
  if(saved){if(saved.firstSite)t.firstSite=true;changeLessonTopic(t,saved.chapter,saved.topic,false)}
  else{
   if(practice||!doc.pages.some(lessonStoryContent)){t.firstSite=true;if(practice)t.paperStartPage=doc.pages[0]?.id;changeLessonTopic(t,...firstSitePath[0],false)}
   else if(dev===2&&mobileLayoutText())changeLessonTopic(t,'details','mobile',false);
   else {const o=lessonSelection();if(o?.kind==='image'||o?.kind==='frame'&&photoPair(o))changeLessonTopic(t,'details','photo',false)}
   rememberLessonPosition(t)
  }
 }
 suspendedPath=null;lessonPath.pause=lessonPath.demo=lessonPath.demoOpen=false;
 // Same live guide card; a narrow hidden drawer must not hide an explicitly started lesson.
 lessonPath.narrowAccess=true;
 lessonPath.demonstrate=true;lessonSave(lessonPath);lessonRefresh('lessonDemo')
}
function lessonPage(k){return doc?.pages.find(p=>p.id===k)}
function lessonLayer(page,k){return (page?.layers||page?.objects||[]).find(o=>o.id===k)}
function sameLessonLink(event){
 const from=lessonPage(event?.page),o=lessonLayer(from,event?.id),index=event&&doc.pages.findIndex(p=>p.id===event.target);
 return !!(o&&!o.hidden&&index>=0&&event.page!==event.target&&(o.part?(Object.hasOwn(o.local||{},'link')?o.local.link:(doc.parts?.[o.part]?.source?.link??o.link)):o.link)===index)
}
function lessonStoryContent(p){
 if(!p)return null;
 return boardScene(p,dev).find(o=>{
  const v=p===pg()?resolved(o):rawResolved(o,dev);
  if(v.hidden||v.opacity===0)return false;
  const text=String(v.text??'').trim();
  return v.kind==='image'&&!!v.source||v.kind==='text'&&!!text&&text!=='输入文字'
 })||null
}
function lessonStoryPair(t){
 const s=t.storyPair,source=lessonPage(s?.source),target=lessonPage(s?.target);
 if(t.firstSite&&!source&&doc.pages.length===2)return {source:doc.pages[0],target:doc.pages[1]};
 return {source:source||null,target:target&&target!==source?target:null}
}
function lessonStoryPageChoice(from,to){
 const t=lessonActivePath();if(!t||t.pause||bench||preview||!to)return;
 const pair=lessonStoryPair(t);
 if(t.topic==='page'&&!pair.target&&from&&from!==to)t.storyPair={source:from.id,target:to.id};
 if(t.topic==='link'&&!pair.source)t.storyPair={source:to.id}
}
function sameStoryEntry(a,b){return !!(a&&b&&a.page===b.page&&a.id===b.id&&a.target===b.target)}
function lessonStoryEntry(t){
 const {source,target}=lessonStoryPair(t);if(!source)return null;
 const valid=e=>e&&e.page===source.id&&(!target||e.target===target.id)&&sameLessonLink(e)&&!!lessonStoryContent(lessonPage(e.target));
 if(valid(t.storyEntry))return t.storyEntry;
 if(pg()!==source)return null;
 const o=lessonSelection(),dest=o&&doc.pages[resolved(o).link],event=dest&&o&&{page:source.id,id:o.id,target:dest.id};
 return valid(event)?event:null
}
function lessonStoryArrived(t){return sameStoryEntry(t.storyVisit,lessonStoryEntry(t))}
function lessonStoryReturnEntry(t){
 const {source,target}=lessonStoryPair(t);
 if(!source||!target)return null;
 const valid=e=>e?.page===target.id&&e.target===source.id&&sameLessonLink(e);
 if(valid(t.storyReturnEntry))return t.storyReturnEntry;
 const rows=target.layers.filter(o=>{
  const v=rawResolved(o,dev);
  return !v.hidden&&v.opacity>0&&valid({page:target.id,id:o.id,target:source.id})
 });
 const current=pg()===target&&lessonSelection(),link=rows.includes(current)?current:rows.length===1?rows[0]:null;
 return link?{page:target.id,id:link.id,target:source.id}:null
}
function lessonStoryRoundTrip(t){
 return lessonStoryArrived(t)&&sameStoryEntry(t.storyReturnVisit,lessonStoryReturnEntry(t))
}
function guideStoryReturn(t,o,pick){
 const {source,target}=lessonStoryPair(t);
 if(!source||!target||!lessonStoryArrived(t))return null;
 if(lessonStoryRoundTrip(t))return ['已验证双向导航','从「'+source.name+'」点到「'+target.name+'」，又用它的真实链接返回。下一步可把两个去向做成共用导航。'];
 const pageAction=pick('page:'+doc.pages.indexOf(target)),srcIndex=doc.pages.indexOf(source),option='#popup '+pick('to:'+srcIndex);
 if(pg()!==target)return ['到「'+target.name+'」添加回程','去程已经点通。切到目的页，在希望访客离开的地方写一个回到「'+source.name+'」的入口，不必复制去程。',lessonVisible(pageAction)?pageAction:pick('pageList')];
 if(editing)return ['写一个回程入口','例如「返回'+source.name+'」，也可以用自己的文字。按 Enter 完成。'];
 if(lessonVisible(option))return ['让这条回程指向「'+source.name+'」','选择真正的出发页；复制原去程不会自动反向。',option];
 if(lessonStoryReturnEntry(t))return ['预览并试点回程','从这页打开「预览」，亲自点回程，确认确实返回「'+source.name+'」。仅设置目标不会标记完成。',pick('preview'),'在访客预览里点刚才设置的回程。'];
 const link='#right '+pick('link'),objectTab='#right [data-work-shell-tab="object"]',reuseTab='#right [data-work-shell-tab="reuse"]';
 if(o&&writable().includes(o)&&lessonVisible(link))return ['设置回到「'+source.name+'」的链接','在右侧给你选中的回程文字设置站内链接。',link,'给独立的返程入口选择实际出发页。'];
 if(o&&workShellQuickPageLink(o,inspected(o))&&lessonVisible(objectTab))return ['给回程文字设置站内链接','切到右侧「对象」，在「访客操作」选「'+source.name+'」。',objectTab];
 if(o&&writable().includes(o)&&lessonVisible(reuseTab))return ['找这层的站内链接','如果「对象」里没有，切到「尺寸与复用」，打开「链接与动效」。',reuseTab];
 return ['写下或选中回程文字',tool==='text'?'在纸面选个位置，写给访客看的回程文字。':'选你已有的回程文字，或用底栏文字工具在这页新写一行。',tool==='text'?'#board':'.toolstrip '+pick('tool:text')];
}
function firstSiteNavReuse(t){
 const {source,target}=lessonStoryPair(t),result={source,target,ready:false,done:false};
 if(!source||!target)return result;
 const indices=[doc.pages.indexOf(source),doc.pages.indexOf(target)],out=lessonStoryEntry(t)?.id,
  selection=lessonSelection(),rootShape=(p,r)=>r.kind==='frame'&&r.contentFrame&&!r.parent&&!r.locked&&!rawResolved(r,0).hidden&&p.layers.includes(r),
  textShape=o=>{const v=rawResolved(o,0);return o.kind==='text'&&!o.locked&&!v.hidden&&v.opacity>0&&typeof v.text==='string'&&!!v.text.trim()&&v.text!=='输入文字'},
  rows=(p,r)=>p.layers.filter(o=>o.parent===r.id),goal=o=>rawResolved(o,0).link;
 const candidates=source.layers.filter(r=>rootShape(source,r)&&rows(source,r).length===2&&rows(source,r).every(textShape)&&rows(source,r).some(o=>goal(o)===indices[1]));
 const root=candidates.find(r=>r===selection||r.id===selection?.parent)||candidates.find(r=>out&&rows(source,r).some(n=>n.id===out))||(candidates.length===1?candidates[0]:null);
 const children=root?rows(source,root):[],forward=children.find(o=>goal(o)===indices[1]),
  home=children.find(o=>o!==forward),ready=!!(home&&goal(home)===indices[0]);
 const def=ready&&root.part&&doc.parts[root.part],tree=def?.tree,
  linked=!!(def&&def.root===root.part&&Array.isArray(tree)&&tree.length===3&&tree.some(n=>n.kind==='frame'&&!n.parent&&n.part===root.part)&&
   children.every(n=>doc.parts[n.part]?.root===root.part&&tree.some(m=>m.kind==='text'&&m.part===n.part)&&doc.parts[n.part]?.source?.link===goal(n)));
 const repeated=linked&&target.layers.find(r=>rootShape(target,r)&&r.part===root.part&&
  rows(target,r).length===2&&children.every(n=>rows(target,r).some(m=>m.part===n.part&&textShape(m)&&goal(m)===goal(n))));
 return {...result,root,home,ready,linked,done:!!repeated};
}
function guideFirstSiteNav(t,o,pick){
 const x=firstSiteNavReuse(t),{source,target,root,home,ready,linked,done}=x;
 const pageCue=p=>{const tab=pick('page:'+doc.pages.indexOf(p));return lessonVisible(tab)?tab:pick('pageList')};
 const objectCue=n=>'.layers [data-layer="'+CSS.escape(n.id)+'"]';
 if(partEdit)return ['先返回页面再放导航','原版管理共享的结构和内容。在各页的实例里，可以单独改这处文字、链接或位置。',pick('commitPart')];
 if(!source||!target)return ['有两个真实去向时再复用','先让两页能互达。也可暂不复用，保留你自己的导航。'];
 if(done)return ['两页已经共用导航','两个目标都保留。位置可各页摆放，改「编辑原版」才影响共用内容。预览时，从第二页的首页入口返回；指向当前页的索引入口不是返程。'];
 if(linked){
  if(pg()!==target)return ['到「'+target.name+'」放导航','刚才的原版已经保存；另一页不会自动插入。',pageCue(target)];
  if(partPointPlacement)return ['在这张页面给导航选个位置','把这块导航放在你希望的地方；不需要替换原来的独立返程。','#board'];
  if(scope!=='all')return ['切到所有屏幕放置','在顶栏的范围菜单选择「所有屏幕」，再放这块公共导航。',pick('scope')];
  const tab=pick('tab:styles'),drawer='[data-work-shell-layer="toggle"]';
  return ['放入刚才的导航部件','打开左侧「部件与样式」，点刚才导航卡片的「＋」，在这页自己摆放。',section==='styles'?pick('placePart:'+root.part):lessonVisible(tab)?tab:drawer];
 }
 if(pg()!==source)return ['回到「'+source.name+'」做公共导航','保留已经验证的独立返程。先在出发页把两个常用去向放在同一块。',pageCue(source)];
 if(!root){
  if(scope!=='all')return ['在所有屏幕范围整理导航','切到「所有屏幕」才能原位建框；已有手机位置仍保留。',pick('scope')];
  const frame='#popup '+pick('frameSelection');
  if(lessonVisible(frame))return ['给两条导航建立画框','点「用选区建立画框」，保留这两层的各屏原位置。',frame];
  if(sel.length===2&&lessonVisible('#right '+pick('objMenu')))return ['给选中的导航建立画框','点选区的「… → 用选区建立画框」。先不要把首页文字链接到本页，成框后再设置。','#right '+pick('objMenu')];
  return ['给公共导航准备两个去向','保留去「'+target.name+'」的入口，再写一个指向「'+source.name+'」的标签，先不设它的链接。按 Shift 选中这两条文字，原位建框。',tool==='text'?'#board':'.toolstrip '+pick('tool:text')];
 }
 if(!ready){
  if(o!==home)return ['给导航中的首页文字设目标','在画框内选刚写的首页文字，不改已经点通的去程。',lessonVisible(objectCue(home))?objectCue(home):'#board [data-obj="'+CSS.escape(home.id)+'"]'];
  const to='#popup '+pick('to:'+doc.pages.indexOf(source)),link='#right '+pick('link');
  return ['把它链接到「'+source.name+'」','在「对象 → 访客操作」选真实首页。在首页点它会留在这一页；放到另一页后，它才是返回入口。',lessonVisible(to)?to:lessonVisible(link)?link:'#right [data-work-shell-tab="object"]'];
 }
 if(o!==root)return ['选中整个导航框','不要只选一条文字，两个实际目标要一起复用。',lessonVisible(objectCue(root))?objectCue(root):'#board [data-obj="'+CSS.escape(root.id)+'"]'];
 if(scope!=='all')return ['切到所有屏幕建立原版','共用部件以共用版式为基准，另页仍可自己摆放。',pick('scope')];
 const part=lessonVisible('#popup '+pick('makePart'))?'#popup '+pick('makePart'):lessonVisible('#right '+pick('makePart'))?'#right '+pick('makePart'):'#right '+pick('reuse');
 return ['把整块存为导航部件','用「创建部件」给它取名。两个站内去向都保留，不要只复制去程那一条。',part];
}
function lessonStoryReady(t){
 if(t.topic==='paper')return !!(pg().paper||pg().surface||pg().useSiteColor&&sitePaper());
 if(t.topic==='content')return pg()===doc.pages[0]&&!!lessonStoryContent(pg());
 if(t.topic==='page')return !!lessonStoryContent(lessonStoryPair(t).target);
 return false
}
// First site uses the real project and ordinary commands. Only the reader
// advances the chapter; observations never rewind the lesson or edit a page.
function siteStep(t){
 // A saved first-site photo lesson remains the old picture exercise at 3/10.
 const topic=t.firstSite&&t.chapter==='story'&&t.topic==='artwork'?'intro':t.topic;
 return firstSitePath.findIndex(([c,k])=>c===t.chapter&&k===topic)
}
function siteArtwork(p){
 return p&&boardScene(p,dev).find(o=>{
  const v=p===pg()?resolved(o):rawResolved(o,dev);
  return !v.hidden&&v.opacity>0&&v.kind==='image'&&v.source
 })
}
function siteHomeIntro(t){
 const p=doc.pages[0];if(pg()!==p)return null;
 const w=width(),h=lens().h,screen=v=>!v.hidden&&v.opacity>0&&v.x+v.w>0&&v.y+v.h>0&&v.x<w&&v.y<h;
 const list=boardScene(p,dev),rows=list.flatMap(o=>{
  const v=resolved(o),text=String(v.text??'').trim().replace(/\s+/g,' ');
  return v.kind==='text'&&v.link==null&&v.role!=='button'&&screen(v)&&text&&text!=='输入文字'?[{o,v,text}]:[]
 });
 const title=lessonReuseTitle(t,p,rows.map(r=>r.o)),tracked=t.writtenLessonTitle?.get(p.id);
 const another=r=>rows.some(a=>a.o!==r.o&&a.text!==r.text);
 const eligible=rows.filter(r=>r.o!==title&&r.o.id!==tracked&&r.v.role!=='heading');
 const writes=new Set((t.seen.get('content')||[]).filter(e=>e.homeIntro&&e.page===p.id).map(e=>e.id));
 const picture=list.some(o=>o.kind==='image'&&o.source&&screen(resolved(o)));
 const authored=eligible.find(r=>writes.has(r.o.id)&&(another(r)||picture&&!title&&!tracked&&!t.homeIntroStart?.has(r.o.id)));
 if(authored)return {authored:true};
 // The tutorial can see a separate existing line, but not decide what it means.
 return eligible.some(another)?{authored:false}:null
}
function homeIntroGuide(t,pick){
 if(editing)return t.homeIntroStart?.has(editing.dataset.obj)?['正在编辑已有文字','完成后再决定是否补介绍。']:['写下首页介绍','一句就够。点「完成」或按 Enter。'];
 const ready=siteHomeIntro(t);
 if(ready)return ready.authored?['首页已有一句介绍','标题和介绍都留在这一页。']:
  ['首页已有另一段文字','如果它已经介绍了网站，就保留原文继续。'];
 if(tool==='text')return guideIntroArmed()?['给介绍选个位置','点标题下方的纸面，写一句介绍。','#board']:['在标题下留一句介绍','点纸面选择位置，说说这里收录什么。','#board'];
 if(guideIntroEligible(t))return ['让访客知道这是个什么网站','用一句正文介绍你的网站。',pick('lessonWriteIntro'),'',[pick('lessonWriteIntro'),'#board']];
 const starter='#board .starter '+pick('tool:text');
 return ['让访客知道这是个什么网站','用文字工具补一句首页介绍。',lessonVisible(starter)?starter:'.toolstrip '+pick('tool:text')]
}
function lessonReuseText(page){
 return boardScene(page,dev).filter(o=>{
  const v=page===pg()?resolved(o):rawResolved(o,dev);
  return v.kind==='text'&&!o.locked&&!v.hidden&&v.opacity>0&&!!v.text?.trim()&&v.text!=='输入文字'
 })
}
function lessonReuseTitle(t,page,rows){
 const authored=rows.find(o=>o.id===t.writtenLessonTitle?.get(page.id));
 const labeled=rows.filter(o=>rawResolved(o,dev).role==='heading');
 return authored||(labeled.length===1?labeled[0]:null)
}
function firstSiteReuse(t){
 const {source,target}=lessonStoryPair(t);
 function titles(page){
  if(!page)return {page,rows:[],title:null};
  const heading=t.explicitHomeTitle,chosen=t.reuseTitles?.get(page.id);
  const value=o=>page===pg()?resolved(o):rawResolved(o,dev);
  const rows=lessonReuseText(page).filter(o=>{
   const v=value(o),known=chosen===o.id||heading?.page===page.id&&heading.id===o.id||v.role==='heading';
   return !o.parent&&!o.part&&!v.locked&&!t.guidedBodyIds?.has(o.id)&&
    ![t.explicitHomeIntro,t.explicitDestinationIntro].some(e=>e?.page===page.id&&e.id===o.id)&&
    (!v.role||v.role==='heading')&&(known||v.link==null);
  });
  const labeled=rows.filter(o=>value(o).role==='heading');
  return {page,rows,title:rows.find(o=>chosen===o.id)||rows.find(o=>heading?.page===page.id&&heading.id===o.id)||(labeled.length===1?labeled[0]:null)};
 }
 const from=titles(source),to=titles(target),ready=!!(from.rows.length&&to.rows.length);
 const choosing=ready&&(!to.title?to:!from.title?from:null);
 const key=from.title?.style;
 const style=key&&doc.styles[key]?.kind==='text'?key:null;
 return {from,to,ready,choosing,style,done:!!(style&&to.title?.style===style)};
}
function guideReuse(t,o,pick){
 const {from,to,ready,choosing,style,done}=firstSiteReuse(t);
 if(!ready)return ['这一步可以暂不复用','有两页各自的标题时，再让标题共享样式；介绍和说明不用跟着改。'];
 if(done)return ['两页标题已共用样式','以后改样式原版，两页的标题会一起更新。'];
 const current=choosing||(style?to:from),page=current.page;
 if(pg()!==page){
  const tab=pick('page:'+doc.pages.indexOf(page));
  if(section!=='layers'&&!lessonVisible(tab))return ['打开「'+page.name+'」','先点左上角「图层」，再选这页。',pick('tab:layers')];
  return ['打开「'+page.name+'」',choosing?'找到这页自己的标题。':style?'给第二页的标题套用首页样式。':'先在首页选要复用的标题。',lessonVisible(tab)?tab:pick('pageList')]
 }
 if(choosing){
  if(current.rows.includes(o))return ['这行是本页标题吗？','只确认标题，不选介绍或说明。',null,null,null,true];
  return ['选中这页的标题','也可以选择暂不复用。','#board'];
 }
 if(o?.id!==current.title.id)return [page===from.page?'选中首页标题':'选中第二页标题','只选这页的标题。','#board [data-obj="'+CSS.escape(current.title.id)+'"]'];
 if(!style){
  if(sharedStyleNeedsAll())return ['切到所有屏幕','共享样式从共用外观创建，已有手机排版保留。',pick('scope')];
  const action='#popup '+pick('newStyle');
  if(lessonVisible(action))return ['保存为视觉样式','给这套字形与颜色取一个名字。',action];
  if(section==='styles')return ['保存标题样式','点「共享样式」旁的加号。',pick('newStyle')];
  return ['保存标题样式','打开右栏的「保存与复用」。',pick('reuse')]
 }
 if(section!=='styles')return ['找到刚才的标题样式','点左上方「部件与样式」。',pick('tab:styles')];
 return ['套用「'+doc.styles[style].name+'」','只共用这两页标题的外观，各自的文字和说明保持原样。',pick('applyStyle:'+style)]
}
function phoneLessonPage(t){
 const p=doc&&pg();
 if(t.topic!=='phone'||dev!==2||!p||preview||bench||master||partEdit||editing||separateBoards())return null;
 return boardScene(p,2).some(o=>{
  const v=resolved(o,2);
  return !v.hidden&&v.opacity>0&&(v.kind==='text'&&v.text?.trim()&&v.text!=='输入文字'||v.kind==='image'&&v.source);
 })?p:null
}
function keptPhoneLesson(t){
 const keep=t.phoneKeep;return !!keep&&keep.page===pg()?.id&&keep.rev===rev
}
function phoneLessonCut(p,o){
 if(!o||o.parent||o.part||p.layers.length>240||document.fonts?.status!=='loaded'||typeof Intl.Segmenter!=='function')return false;
 return !!(sharedCutSimple(resolved(o,2))&&measureCrossScreenBand(p,o,2,true)?.confirmed)
}
// Only an unambiguous native picture on the current phone page.
// Match the published horizontal paper edge, not the editor camera or internal frame crop.
function phoneLessonImageEdge(p){
 if(!p||p.layers.length>240||visitorDevice(p,width(2))!==2)return null;
 const d=2,w=width(d);composePage(p,d);const scene=boardScene(p,d);
 const visible=tapPlan(p,d).visibility;
 for(const o of scene){
  if(o.kind!=='image'||o.parent||o.part||o.locked||deviceOnlyRoot(o,p)||groupContaining(o.id)||photoLinkOf(o,p))continue;
  const v=resolved(o,d);
  if(v.hidden||v.opacity<=0||v.rotation||v.clipPathRef||v.maskArea||v.mask&&v.mask!=='none'||v.motion||v.tapMotion||v.visitorToggle||v.hitOwner||
     visible.targets.has(o.id)||typeof v.source!=='string'||!/^data:image\/(?:png|jpeg|webp);base64,|^assets\/[a-z0-9_-]+\.png$/i.test(asset(v.source)))continue;
  if(![v.x,v.w,v.h].every(Number.isFinite)||v.w<=0||v.h<=0||v.x>=w-.51||v.x+v.w<=.51)continue;
  const left=v.x<-.51,right=v.x+v.w>w+.51;
  if(left||right)return {object:o,side:left&&right?'两边':left?'左边':'右边'}
 }
 return null
}
function siteAction(t,pick,o,photoEdge){
 const k=t.topic;
 if(k==='artwork'){
  if(siteArtwork(pg()))return ['图片已放入页面','拖动图片或边角，调整它和标题的关系。'];
  if(photoPlacement)return ['画出图片的大小','在标题旁拖出图片要占的位置。','#board'];
  return ['给首屏配图','点底部图片工具，选一张自己的图。','.toolstrip '+pick('tool:image')]
 }
 if(k==='save')return lessonFact(t,k)?['工程已保存','这个浏览器里可以继续编辑。']:['保存可编辑工程','点右上角的保存图标。',pick('save')];
 if(k==='reopen'){
  if(t.reopened)return ['工程已重新打开','可以接着编辑，也可以导出网站。'];
  if(!doc.time||dirty)return ['先保存当前修改','保存后就能从主页继续。',pick('save')];
  return ['返回主页','点左上角 W，在最近保存中找到这件作品。',pick('home')]
 }
 if(k==='phone'){
  if(photoEdge)return ['「'+itemName(photoEdge.object)+'」超出手机'+photoEdge.side,
   '移回画板内后可再确认。如果有意这样构图，可以跳过这步。','#left '+pick('select:'+photoEdge.object.id)];
  if(keptPhoneLesson(t))return ['已确认本页手机排版','这次只确认「'+pg().name+'」，未更改文字或排版。'];
  const p=phoneLessonPage(t);
  if(p&&phoneLessonCut(p,o))return ['所选文字有字超出右边','可选中原文字后调整；若是有意留在纸外，也可以沿用。','.layers [data-layer="'+CSS.escape(o.id)+'"]'];
  if(lessonFact(t,k)){
   const small=pg().layers.filter(obj=>{const v=rawResolved(obj,2);return v.kind==='text'&&!v.hidden&&v.size<12&&v.text?.trim()});
   const first=small.find(obj=>!obj.locked);
   return ['已单独调整手机字号',small.length?'本页还有 '+small.length+' 处小于 12 px。点左栏字号可直接调整。':'再看一眼字距和位置。文字与图层归属各屏共用。',first&&dev===2?'.treeRow[data-layer="'+CSS.escape(first.id)+'"] .layerSize':'']
  }
  if(dev!==2)return ['看看当前页在手机上的样子','点上方手机图标。',pick('dev:2')];
  if(p)return ['检查这张手机页面','如果当前排版合适，可以直接沿用。'+(scope==='device'?'需要时，再调整选中文字的位置或字号。':'想只改手机时，再切到「仅手机」。')];
  if(scope!=='device')return ['只调手机排版','从修改范围中选「仅手机」。',pick('scope')];
  if(!o||o.kind!=='text')return ['选一行手机文字','点左栏图层的字号，直接调整这行字。',lessonVisible('.treeRow .layerSize')?'.treeRow .layerSize':'#board'];
  return ['调一个手机字号','拖动「字号」或输入数值。移动到画框内会改变各屏归属。','#right [data-val="size"]']
 }
 if(!t.firstSite)return;
 if(editing&&(['content','page'].includes(k)||k==='link'&&pg()===lessonStoryPair(t).target&&!lessonStoryContent(pg())))return [k==='content'?'输入你自己的标题':'输入文字，按 Enter 完成','Enter 完成，Shift + Enter 换行，Esc 取消。'];
 if(k==='reuse')return guideFirstSiteNav(t,o,pick);
 if(k==='link'){const reverse=guideStoryReturn(t,o,pick);if(reverse)return reverse}
 if(k==='export')return lessonFact(t,k)?['已生成 SORA 级完整离线网站','解压 ZIP 打开 index.html 即可直接运行，零外链依赖。']:['保存工程并导出离线网站 ZIP','按 Ctrl+S 保存本机工程，再点右上角「导出」生成可离线运行的完整静态网站 ZIP。',pick('export')];
 if(k==='content'&&!lessonStoryContent(pg())&&tool==='text')return ['给首页写个标题','点一下首屏上方，选择标题的位置。','#board'];
 if(k==='link'){
  const {source,target}=lessonStoryPair(t);
  if(source&&pg()===source&&target&&lessonVisible('#popup '+pick('to:'+doc.pages.indexOf(target))))return ['链接到「'+target.name+'」','在菜单里点目的页。','#popup '+pick('to:'+doc.pages.indexOf(target))];
  if(!lessonStoryArrived(t)&&lessonStoryEntry(t))return ['预览并试点入口','还没验证跳转。点「预览」，亲自点这段文字打开目的页，再返回编辑。',pick('preview')]
 }
}
function lessonFact(t,k,photoEdge=null){
 const home=doc.pages[0];
 if(k==='frame')return !!(home&&home.layers.some(o=>['frame','rect','circle'].includes(o.kind)&&!o.hidden));
 if(k==='layout')return !!(home&&(home.layers.filter(o=>!o.hidden).length>=3||home.layers.some(o=>o.kind==='frame'&&(rawResolved(o,0).flow||rawResolved(o,0).frameAxis==='row'||rawResolved(o,0).frameAxis==='column'))));
 if(k==='group')return !!(home&&((home.groups||[]).length>0||home.layers.some(o=>!!o.parent)));
 if(k==='hover')return doc.pages.some(p=>p.layers.some(o=>{const v=rawResolved(o,dev);return !!(v.hoverFx||v.motion||v.tapMotion||(typeof hasActiveAnim==='function'&&hasActiveAnim(v)))}))||!!(t.seen.get('hoverFx')||[]).length||!!(t.seen.get('modernMotion')||[]).length;
 if(k==='site')return !!(doc.favicon||doc.siteCursor||doc.siteDescription||doc.customCode||(t.seen.get('siteSettings')||[]).length||dev===2);
 if(k==='paper'&&firstSitePaperStep(t))return !!firstPaperChoice(pg());
 if(k==='phone')return !photoEdge&&(keptPhoneLesson(t)||!!t.phoneBefore&&doc.pages.some(p=>p.layers.some(o=>o.kind==='text'&&t.phoneBefore.has(o.id)&&Object.hasOwn(o.variants?.[2]||{},'size')&&rawResolved(o,2).size!==t.phoneBefore.get(o.id))));
 if(k==='save')return !!doc.time&&!dirty&&!drafts.size;
 if(k==='reopen')return !!t.reopened;
 if(k==='artwork')return pg()===doc.pages[0]&&!!siteArtwork(pg());
 if(k==='intro')return !!siteHomeIntro(t);
 if(k==='reuse'&&t.firstSite)return firstSiteNavReuse(t).done;
 if(k==='mobile')return !!(t.mobileCompose&&mobileLayoutFact(t));
 if(k==='photo')return !!(photoLesson(t)&&photoFact(t));
 if(k==='link')return lessonStoryArrived(t)||!!(t.firstSite&&doc.pages.length>=2&&doc.pages[0].layers.some(o=>Number.isInteger(rawResolved(o,0).link)&&rawResolved(o,0).link>0));
 if(k==='canvas')return !!(t.firstSite&&(t.interfaceTourDone||(t.seenZones&&t.seenZones.size>=2)||doc.pages.some(lessonStoryContent)));
 if(k==='component'){
  return !!(Object.keys(doc.styles||{}).length>0||Object.keys(doc.parts||{}).length>0||(t.seen.get('aeroModule')||[]).length>0||(t.seen.get('appearance')||[]).some(e=>!!e.preset));
 }
 if(k==='appearance'){
  const evs=t.seen.get('appearance')||[];
  if(evs.length)return true;
  const hasStyled=p=>p.layers.some(layer=>{const v=rawResolved(layer,dev);return !layer.hidden&&!v.hidden&&(paintList(v).some(x=>x.enabled)||v.shadow)});
  if(doc.pages.some(hasStyled))return true;
 }
 if(k==='page'&&t.firstSite){
  return !!(doc.pages.length>=2&&doc.pages[0].layers.some(o=>Number.isInteger(rawResolved(o,0).link)&&rawResolved(o,0).link>0));
 }
 const events=t.seen.get(k)||[];
 return events.some(e=>{
  const p=lessonPage(e.page),o=lessonLayer(p,e.id);
  if(k==='content'){const written=String(o?.local?.text??o?.text??'').trim();return !!(p===pg()&&p===doc.pages[0]&&o&&!o.hidden&&(o.kind==='image'||o.kind==='text'&&written&&written!=='输入文字'))}
  if(k==='page')return !!(doc.pages.length>=2&&doc.pages.slice(1).some(pg2=>pg2.layers.length>0));
  if(k==='visit')return sameLessonLink(e);
  if(k==='appearance')return !!(o&&!o.hidden&&(paintList(rawResolved(o,e.dev)).length||!!rawResolved(o,e.dev).hoverFx||rawResolved(o,e.dev).shadow));
  if(k==='reuse')return !!(o&&!o.hidden&&(e.style&&o.style===e.style||e.part&&o.part===e.part));
  if(k==='paper')return !!p&&p===pg()&&!!(p.localColor||p.surface||p.paper||p.useSiteColor&&sitePaper());
  return k==='export'
 })
}
function lessonPaperOpened(){
 const t=lessonActivePath();if(t?.topic==='paper'&&!t.pause&&!bench&&!preview)t.paperOpenPage=pg().id
}
function lessonAck(kind,e={},refresh=true){
 const t=lessonActivePath();
 if(!t||bench||t.pause)return;
 const k=kind==='links'?'link':kind;
 if(!['paper','content','page','link','appearance','reuse','visit','export','aeroModule','hoverFx','modernMotion','siteSettings'].includes(k))return;
 if((k==='visit'||k==='link')&&!sameLessonLink(e))return;
 if(k==='visit'&&!preview)return;
 if(k==='content'&&!e.id)return;
 if(k==='page'&&!lessonPage(e.page))return;
 const event={...e,page:e.page||pg().id};
 if(k==='content'&&t.topic==='intro'&&event.page===doc.pages[0]?.id&&lessonLayer(doc.pages[0],event.id)?.kind==='text')event.homeIntro=true;
 if(k==='page'&&(t.topic==='page'||t.topic==='link')&&lessonPage(e.source)&&e.source!==event.page){t.storyPair={source:e.source,target:event.page};t.storyEntry=t.storyVisit=t.storyReturnEntry=t.storyReturnVisit=null;}
 if(t.topic==='link'){
  const pair=lessonStoryPair(t);
  const outbound=pair.source?.id===event.page&&(!pair.target||pair.target.id===event.target),
   inbound=pair.target?.id===event.page&&pair.source?.id===event.target;
  if(k==='link'&&outbound){t.storyEntry=event;t.storyVisit=null;t.storyReturnVisit=null}
  if(t.firstSite&&inbound){
   if(k==='link'){t.storyReturnEntry=event;t.storyReturnVisit=null}
   if(k==='visit'&&lessonStoryArrived(t)){t.storyReturnEntry=t.storyReturnVisit=event}
  }
  if(k==='visit'&&(t.firstSite?outbound:sameStoryEntry(event,lessonStoryEntry(t)))){
   if(t.firstSite&&!pair.target)t.storyPair={source:event.page,target:event.target};
   t.storyEntry=t.storyVisit=event
  }
 }
 if(t.firstSite&&k==='content'&&[t.explicitHomeIntro,t.explicitDestinationIntro].some(m=>m?.id===event.id&&m.page===event.page))(t.guidedBodyIds??=new Set()).add(event.id);
 if(t.firstSite&&k==='content'&&t.explicitDestinationIntro?.id!==event.id&&(t.topic==='content'&&event.page===doc.pages[0]?.id||t.topic==='page'&&event.page===lessonStoryPair(t).target?.id)){
  const layer=lessonLayer(lessonPage(event.page),event.id);
  if(layer?.kind==='text'&&rawResolved(layer,dev).text?.trim()){
   const titles=t.writtenLessonTitle??=new Map();if(!titles.has(event.page))titles.set(event.page,event.id)
  }
 }

 const prior=t.seen.get(k)||[],entry=JSON.stringify(event);
 if(prior.some(x=>JSON.stringify(x)===entry))return;
 t.seen.set(k,[...prior.slice(-15),event]);lessonSave(t);
 if(refresh&&!preview)lessonRefresh()
}
function lessonRelative(t,delta){
 if(!t.firstSite&&t.topic==='link'&&delta>0)return ['delivery','visit'];
 if(t.firstSite){const i=siteStep(t);if(i>=0)return firstSitePath[i+delta]||null}
 if(t.chapter==='story'&&t.topic==='artwork')return ['story',delta<0?'content':'page'];
 const topics=Object.keys(lessonChapters[t.chapter].topics).filter(k=>t.chapter!=='story'||k!=='artwork'),i=topics.indexOf(t.topic);
 if(i+delta>=0&&i+delta<topics.length)return [t.chapter,topics[i+delta]];
 const order=Object.keys(lessonChapters),n=order.indexOf(t.chapter)+delta;
 if(n<0||n>=order.length)return null;
 const c=order[n],other=Object.keys(lessonChapters[c].topics);return [c,delta>0?other[0]:other.at(-1)]
}
function guideAction(a,k){
 if(a==='practice'){
  launch(project('我的第一站',[page('首页')]),0,false,false,true);
  startLessonPath(true);return true
 }
 if(a==='lessonCurrent'){
  if(!doc||bench||preview)return true;
  startLessonPath();return true
 }
 const t=lessonActivePath();if(!t)return false;
 const leavingIntro=['lessonQuit','lessonFinish','lessonPause','lessonCatalog','lessonChapter','lessonTopic','lessonBack','lessonNext','lessonSkip'].includes(a)&&(!t.pause||['lessonQuit','lessonFinish','lessonPause'].includes(a));
 const cancelledIntro=leavingIntro&&clearGuideIntroPlacement();
 const refreshStep=(focus='')=>{if(cancelledIntro)render(focus);else lessonRefresh(focus)};
 if(a==='lessonZone'){
  const zones={top:'.top',left:'#left',stage:'.toolstrip',right:'#right'};
  t.activeZone=k;
  (t.seenZones??=new Set()).add(k);
  if(t.seenZones.size>=4)t.interfaceTourDone=true;
  t.demonstrate=true;
  lessonRefresh('lessonZone:'+k);
  if(zones[k])playLessonDemo(zones[k],null,true);
  return true;
 }
 if(a==='lessonZoneDone'){
  t.interfaceTourDone=true;
  const next=lessonRelative(t,1);
  if(next){changeLessonTopic(t,...next);t.demonstrate=true}
  lessonRefresh('lessonNext');return true;
 }
 if(a==='lessonQuit'||a==='lessonFinish'){
  t.demo=t.demoOpen=t.catalog=false;lessonSave(t);suspendedPath=t;lessonPath=null;refreshStep();
  $(preview?'[data-a="exitPreview"]':'[data-a="file"]')?.focus({preventScroll:true});return true
 }
 if(a==='lessonPause'){t.pause=!t.pause;t.demo=t.demoOpen=t.catalog=false;refreshStep(t.pause?'lessonPause':'lessonDemo');return true}
 if(a==='lessonPin'){delete t.pos;lessonRefresh(a);return true}
 if(t.pause)return false;
 if(a==='lessonPaperOptions'){
  if(!guidePaperOptionsEligible(t)||lessonFact(t,'paper'))return true;
  if(!$('.paperModes'))$('.stageTop [data-a="background"]')?.click();
  const mode=$('.paperModes button.on')||$('.paperModes button');
  if(mode){
   mode.scrollIntoView({block:'nearest',inline:'nearest'});
   mode.focus({preventScroll:true});queueLessonCues()
  }
  return true
 }
 if(a==='lessonWriteIntro'||a==='lessonWriteDestination'||a==='lessonWriteHomeTitle'){
  const kind=a==='lessonWriteHomeTitle'?'title':a==='lessonWriteDestination'?'destination':'home';
  if(tool==='text'||!(kind==='title'?guideHomeTitleEligible(t):kind==='destination'?guideDestinationEligible(t):guideIntroEligible(t)))return true;
  clearPhotoPlacement();guideIntroPlacement={owner:doc,page:pg(),path:t,rev,dev,scope,kind};tool='text';render('lessonDemo');return true
 }
 if(a==='lessonReuseTitle'){
  const selecting=t.firstSite&&t.topic==='reuse'&&!t.catalog&&!preview&&!bench&&!master&&!partEdit&&!editing&&firstSiteReuse(t).choosing;
  const o=lessonSelection();
  if(selecting?.page===pg()&&selecting.rows.includes(o)){
   (t.reuseTitles??=new Map()).set(pg().id,o.id);
   refreshStep('chapterStep')
  }
  return true
 }
 if(a==='lessonPhoneLocate'){
  const hit=!t.catalog&&phoneLessonImageEdge(phoneLessonPage(t));if(!hit)return true;
  section='layers';selected(hit.object.id);
  const row=$('#left [data-a="select:'+CSS.escape(hit.object.id)+'"]');
  row?.scrollIntoView({block:'nearest'});row?.focus({preventScroll:true});
  return true
 }
 if(a==='lessonPhoneKeep'){
  const p=!t.catalog&&phoneLessonPage(t);
  if(p&&!phoneLessonImageEdge(p)){t.phoneKeep={page:p.id,rev};lessonSave(t);refreshStep('lessonNext')}
  return true
 }
 if(a==='lessonNext'&&t.topic==='phone'&&phoneLessonImageEdge(phoneLessonPage(t)))return true;
 if(a==='lessonCatalog'){t.catalog=!t.catalog;t.helpQuery='';refreshStep('lessonCatalog');return true}
 if(a==='lessonChapter'){
  const {target}=lessonStoryPair(t);
  const topic=k==='story'&&pg()===target?(t.topic==='link'?'link':'page'):undefined;
  t.catalog=false;changeLessonTopic(t,k,topic);refreshStep('chapterStep');return true
 }
 if(a==='lessonTopic'){t.catalog=false;changeLessonTopic(t,t.chapter,k);refreshStep('lessonCatalog');return true}
 if(a==='lessonBack'||a==='lessonNext'||a==='lessonSkip'){
  let next=lessonRelative(t,a==='lessonBack'?-1:1);
  if(a==='lessonSkip'&&t.topic==='page'&&!lessonStoryReady(t)){
  if(doc.pages.length<2)next=['delivery','visit'];
  else next=['story','link']; // A second page exists: skip only this lesson, not the two-page route.
  }
  else if(a==='lessonBack'&&t.firstSite&&t.topic==='visit'&&doc.pages.length<2)next=['story','page'];
  if(next){changeLessonTopic(t,...next);t.demonstrate=true}
  refreshStep(t.firstSite&&t.topic==='reuse'&&!firstSiteNavReuse(t).ready?'lessonSkip':a);return true
 }
 if(a==='lessonDemo'){t.demo=true;lessonRefresh(a,true);return true}
 if(a==='lessonDismissDemo'){t.demo=t.demoOpen=false;lessonRefresh('lessonDemo');return true}
 return false
}
function mobileLayoutText(){
 const o=sel.length===1?one():null;
 return o?.kind==='text'&&!o.parent&&!o.part&&!o.locked&&!resolved(o).hidden&&!bench&&!master?o:null
}
function mobileLayoutTarget(t){
 const goal=t?.mobileCompose;
 if(!goal||preview||dev!==2||goal.page!==pg().id)return null;
 const o=mobileLayoutText();return o?.id===goal.layer?o:null
}
function mobileLayoutBefore(k){
 const t=lessonPath;
 if(k!=='w'&&k!=='size'||!t||t.doc!==doc?.id||t.pause||t.topic!=='mobile'||scope!=='device')return null;
 const o=mobileLayoutTarget(t);return o&&{t,id:o.id,value:rawResolved(o)[k]}
}
function lessonAckMobile(k,start){
 if(!start)return;
 const now=mobileLayoutBefore(k);
 if(!now||now.t!==start.t||now.id!==start.id||now.value===start.value)return;
 const edits=(now.t.mobileCompose.edits??={}),from=edits[k]?.from??start.value;
 if(now.value===from)delete edits[k];else edits[k]={from,to:now.value}
}
function mobileLayoutFact(t){
 const o=mobileLayoutTarget(t);if(!o)return false;
 const v=rawResolved(o);
 return Object.entries(t.mobileCompose.edits||{}).some(([k,edit])=>v[k]===edit.to&&v[k]!==edit.from)
}
function mobileLayoutGuide(t,pick){
 const title='在手机上重新安排这段文字';
 if(t.mobileCompose.page!==pg().id)return [title,'回到开始这一步时的页面，其他页面不用改。',null,'切回刚才的页面，再选回原来那段文字。'];
 if(dev!==2)return [title,'回到手机画板。桌面版可以保留原来的安排。',pick('dev:2'),'点手机图标，回到刚才的画板。'];
 if(!mobileLayoutTarget(t))return [title,'选回开始这一步时那段文字。其他图层不用改。',null,'在画布或图层中重新选中那段文字。'];
 if(scope!=='device')return [title,'想保留桌面排版，先把修改范围设为「仅手机」。',pick('scope'),'打开顶部的修改范围，选择「仅手机」。'];
 const width='#right .transformBlock .field:has(input[data-val="w"])';
 const target=$(width)?width:pick('closePro');
 return [title,'先试着拉宽这段文字的框，再调字号与位置。用预览看看它和图片之间的距离。',target,'在右侧属性的「变换」里调宽度 W，为文字留出位置，再调整字号。']
}
function photoLesson(t){return !bench&&t?.composePhoto===pg().id}
function photoLayers(f){return items().filter(o=>o.parent===f?.id&&!resolved(o).hidden)}
function photoPair(f,moved){
 if(f?.kind!=='frame'||resolved(f).hidden)return;
 const cs=photoLayers(f);
 if(moved&&(!cs.includes(moved)||!['image','text'].includes(moved.kind)))return;
 const im=moved?.kind==='image'?moved:cs.find(o=>o.kind==='image'),tx=moved?.kind==='text'?moved:cs.find(o=>o.kind==='text');
 if(im&&tx)return {im,tx}
}
function photoFact(t){
 const held=t?.photoDone?.get(pg().id+':'+dev);if(!held)return false;
 const f=items().find(o=>o.id===held.frame);
 if(!f||!resolved(f).flow||resolved(f).hidden)return false;
 const cs=photoLayers(f);return cs.some(o=>o.id===held.im&&o.kind==='image')&&cs.some(o=>o.id===held.tx&&o.kind==='text')
}
function lessonAckPhoto(f,moved){
 const t=lessonPath;if(!t||!doc||t.doc!==doc.id||!photoLesson(t)||t.pause||t.topic!=='photo'||!resolved(f).flow)return;
 const pair=photoPair(f,moved);if(!pair)return;
 (t.photoDone??=new Map()).set(pg().id+':'+dev,{frame:f.id,im:pair.im.id,tx:pair.tx.id});lessonRefresh()
}
function photoGuide(t,pick){
 const o=sel.length===1?one():null,all=items(),usable=x=>x?.kind==='frame'&&!x.part&&!x.hidden&&!x.locked;
 const selected=usable(o)?o:all.find(x=>x.id===o?.parent&&usable(x)),known=all.find(x=>x.id===t.photoFrame&&usable(x)),frames=all.filter(usable),f=selected||known||(frames.length===1?frames[0]:null);
 if(f)t.photoFrame=f.id;
 const first='让图片和图注排在一起';
 if(!f)return [first,'画框组织排版，不会裁图。用已有画框，或画一个容纳图片和图注的框。','.toolstrip '+pick('tool:frame'),'有框后，到图层面板把图片、图注分别拖进框这一行的中央。'];
 const fRow='.layers [data-layer="'+f.id+'"]',cs=photoLayers(f),missing=!cs.some(x=>x.kind==='image')?'image':!cs.some(x=>x.kind==='text')?'text':null;
 if(!missing){
  const focusFlow=sel.length===1&&o?.id===f.id&&$('#right [data-a="flow:stack"]');
  return [first,'图片和文字已在同一框。选中这个框，通过「垂直排布」让图注跟在图片下方。',focusFlow?'#right '+pick('flow:stack'):fRow,'点画框这一行，然后在右侧「内容排列」选择「垂直排布」。取景或蒙版才用于裁图。']
 }
 const eligible=x=>x?.kind===missing&&x.parent!==f.id&&!x.hidden&&!x.locked&&(x.part==null||x.part===partRoot(x));
 const options=all.filter(eligible),source=eligible(o)?o:options.length===1?options[0]:null,noun=missing==='image'?'照片':'图注';
 return [first,'去图层面板，把'+noun+'拖到画框这一行的中央。看到「移入画框」再松手；拖到边缘只改层序。',fRow,
  (source?'把「'+itemName(source)+'」':'先选中你要放入的'+noun+'，再把它')+'拖到「'+itemName(f)+'」这一行中央。入框是各屏幕共同的结构。',source?['.layers [data-layer="'+source.id+'"]',fRow]:null]
}


// Optional layout help observes the selected scene. It does not insert exercises,
// switch screens, move layers or count opening a control as a completed lesson.
function textReflowGuide(pick){
 const title='正文变长，后面的内容让位';
 if(bench||master||separateBoards())return [title,'这一节看网页当前画幅，不改共享原版或样式。',null,'应用或取消原版修改、回到普通网页后，再辨认同一个画框下的正文和后项。'];
 const selected=lessonSelection();
 if(currentVirtualGroup())
  return [title,'普通组只让成员一起选，不负责排布。自动让位的是同一画框下、已经垂直排布的内容。',null,'在左侧辨认画框：正文和后项要缩进在同一个父框下。不要为了练习去解组。'];
 const frame=selected?.kind==='frame'?selected:items().find(o=>o.id===selected?.parent);
 if(frame?.kind!=='frame'||frame.part||desktopRoot(frame)||frame.locked||resolved(frame).hidden)
  return [title,'看左侧图层缩进：正文和后项必须在同一个画框下。画布上靠得近，不代表它们在框里。',null,'还没有框，可以用已有画框；已有内容仍在同级，就拖到画框那一行的中央，看到「移入画框」再松手。入框是各屏幕共用的结构。'];
 const row=o=>'.layers [data-layer="'+CSS.escape(o.id)+'"]',kids=sceneItems().filter(o=>o.parent===frame.id&&!resolved(o).hidden);
 if(kids.length<2)
  return [title,'这个画框里还没有可前后对照的两项。展开左侧画框，确认正文和后项都缩进在它下面。',row(frame),'若新增文字仍和画框同级，先在图层树移入真实画框。画布位置看似在里面，并不能替代层级。'];
 if(!resolved(frame).flow){
  const control=selected===frame&&$('#right '+pick('flow:stack'))?'#right '+pick('flow:stack'):row(frame);
  const scopeNow=scope==='device'?'仅'+deviceNames[dev]:'所有屏幕';
  return [title,'两项已经在一框。选中画框，把「内容排列」改成「垂直排布」，后项才会顺着正文让位。',control,'核对顶栏范围（当前「'+scopeNow+'」），再操作已有的垂直排布。不要更改你不想调整的设备。'];
 }
 const body=o=>o?.kind==='text'&&!o.part&&!o.locked&&resolved(o).paragraph;
 const index=kids.indexOf(selected),editable=body(selected)&&index>=0&&index<kids.length-1;
 if(!editable)
  return [title,'这个框已经垂直排布。选一段后面还有内容的正文，再观察它加长时下一项的位置。',row(frame),'在左侧展开同一个父框，选一段能换行且不是最后一项的正文。普通组无需改，正文内容各屏共用。'];
 const next=kids[index+1],target='#board [data-obj="'+CSS.escape(next.id)+'"]';
 return [title,'「'+itemName(selected)+'」和下一项同在这个垂排框里。把正文加两行，下一项会让位，不用挨个拖图层。',target,'双击你选的正文，试着加两行，确认后观察高亮的下一项。正文内容各屏共用，这里看到的是当前画幅的排布。',[row(selected),target]];
}

function guideDestinationWriting(target,pick){
 const tab=pick('page:'+doc.pages.indexOf(target));
 if(pg()!==target)return ['打开「'+target.name+'」','到这张目的页放一项真正内容。',lessonVisible(tab)?tab:'.pageList','从页面列表打开你选的目的页。'];
 if(tool==='text')return ['写一点到达后的内容','在纸上点一下，写一句说明。','#board','在这张纸上点一下，写一句到达后的说明。'];
 if(guideDestinationEligible())return ['给目的页留一句说明','让访客知道这一页可以做什么。',pick('lessonWriteDestination'),'在空白纸面选个位置，写一句说明。',[pick('lessonWriteDestination'),'#board']];
 const starter='#board .starter '+pick('tool:text');
 return ['给目的页留一句说明','点「写文字」，让访客看到到这里能做什么。',lessonVisible(starter)?starter:'.toolstrip '+pick('tool:text'),'先写一句，也可以放自己的图片。']
}

function lessonGuide(t,photoEdge){
 const pick=s=>'[data-a="'+s+'"]',has=s=>$(s)&&s, o=lessonSelection(), where=(b='')=>o&&has('#board [data-obj="'+CSS.escape(o.id)+'"]')||b;
 const row=o=>'.layers [data-layer="'+CSS.escape(o.id)+'"]';
 const nodes=(...n)=>n.filter(Boolean);
 if(['content','intro','artwork'].includes(t.topic)&&pg()!==doc.pages[0]){
  const home=doc.pages[0],tab=pick('page:0');
  return ['回到「'+home.name+'」',t.topic==='intro'?'在首页补一句介绍，不改这张页面。':t.topic==='content'?'在首页写标题，不改这张页面。':'在首页放首屏配图，不改这张页面。',lessonVisible(tab)?tab:'.pageList']
 }
 if(t.topic==='intro')return homeIntroGuide(t,pick);
 const activeStep=siteAction(t,pick,o,photoEdge);if(activeStep)return activeStep;
 if(t.topic==='paper'){
  if(firstSitePaperStep(t)){
   const owner=firstPaperChoice(pg());
   const kind={solid:'纯色',linear:'渐变',image:'图片背景'}[pageSurface(pg()).kind]||'背景';
   if(owner==='site')return ['网站'+kind+'已设好','新页面和沿用网站背景的页面会共享它；其他页面的独立背景不变。'];
   if(owner==='page')return ['本页'+kind+'已设好','当前是本页独立背景。想让新页面和沿用网站背景的页面共用，再点「设为网站背景」。'];
   const opened=has('.paperModes');
   const desc='纯色用一层底色，渐变让两种颜色过渡，图片用自己的图做整页背景。这里先设置本页；要共用，再点「设为网站背景」。';
   return ['先选你的页面背景',desc,opened?'.paperModes':pick('background'),opened?'任选一种背景，也可以跳过。':'打开「背景」，看看三种现有选项。'];
  }
  const button=pick('background'),settings=has('.paperModes');
  if(lessonFact(t,'paper')||pg().paper||pg().surface||pg().useSiteColor&&sitePaper())return ['背景已设好','','',''];
  if(settings&&lessonVisible(pick('paperColor:color')))return ['给网页定底色','点右栏的颜色块，挑一种底色。',pick('paperColor:color'),'选好颜色后点确定。'];
  return ['打开页面背景','先点画布上方的「背景」。',button,'点画布上方的「背景」设置整张网页。'];
 }
 if(t.topic==='canvas'){
  const zoneMeta={
   top:['.top','① 顶部栏：切换 桌面 / 平板 / 手机 画板、双屏对照、修改范围，以及「站点设置」「源码工作台」「预览」与离线「导出」。'],
   left:['#left','② 左侧面板：管理页面、折叠分组图层、本项目素材（含内置离线策展摄影），以及带实时缩略图的「部件与样式」。'],
   stage:['.toolstrip','③ 中央画布与工具条：亲手绘制画框、形状、文字与图片；拖动自动显示智能间距，按 Alt+拖动可原位复制。'],
   right:['#right','④ 右侧属性栏：未选中时设置画布背景、尺寸与光标；选中任意对象后通过「对象 / 外观 / 交互与复用」三标签精细调节。']
  };
  const curZone=t.activeZone&&zoneMeta[t.activeZone]?t.activeZone:'top';
  const [zTarget,zDesc]=zoneMeta[curZone];
  return ['第一步：先认识工作台 4 大区域',zDesc,zTarget,'点上方 4 个紫框按钮看清各区职责，接下来你会从一张白纸亲手掌握做出 SORA 级个人网站的全套本领。'];
 }
 if(t.topic==='frame'){
  if(lessonFact(t,'frame'))return ['首屏主卡片已画好','选中它，在右侧「对象」可精确调宽高与圆角（建议圆角 12–16 px，左右拖动标签名也能调值），还能开启「横排 / 纵排 / 网格」响应式布局。'];
  if(tool==='frame'||tool==='rect')return ['对照紫色比例参考框，亲手拖出首屏画框','在画布上方拖出一个横向大画框（推荐 1160 × 320 px），松开即完成。','#board','按画布紫色参考框拖出首屏画框。'];
  return ['用画框工具画出首屏主卡片','网站里的横幅、侧栏、作品卡都从画框或矩形起步。先点底部工具条的「画框」（快捷键 F）或「矩形」（R）。','.toolstrip '+pick('tool:frame'),'点击底部工具条的「画框」工具。'];
 }
 if(t.topic==='appearance'){
  if(lessonFact(t,'appearance'))return ['多层视觉质感已做出','你已经学会了 Webcraft 最核心的「外观层」叠加手艺——像 SORA 的玻璃横幅和立体按钮，本质就是「渐变 + 毛玻璃 + 内高光 + 投影」一层层叠出来的。点「下一步」写上文字！'];
  if(!o)return ['选中刚画好的卡片准备调质感','在画布上点击刚才画出的画框或矩形，右侧顶部就会出现「对象 / 外观 / 交互与复用」三个标签。','#board','点击画布上你刚画好的画框。'];
  if(special!=='look'){
   const quickBtn=has('#right '+pick('quickFx:linear'))||has('#right '+pick('quickFx:backdrop'));
   const lookTab=has('#right [data-work-shell-tab="look"]');
   return ['给卡片叠加渐变或毛玻璃质感','在右侧点「+ 渐变」「+ 毛玻璃」，或直接点顶部「外观」标签自由叠加多层渐变、背景模糊、内阴影与投影！',quickBtn||lookTab||where(),'点击右侧「+ 渐变」或顶部「外观」标签。'];
  }
  return ['用 PS/AI 渐变条调出层次','在右侧渐变条上：点一下加色标、左右拖调过渡、向下拖出删除、双击改颜色；点「+ 添加外观层」还能叠加「背景模糊（毛玻璃）」和「外投影」。',has('#right [data-grad-rail]')||has('#right '+pick('addPaint'))||where(),'点击「+ 添加外观层」或拖动渐变条。'];
 }
 if(t.topic==='layout'){
  if(lessonFact(t,'layout'))return ['多栏卡片结构已成型','拖动卡片时画布会自动弹出红色间距和绿色等距标尺，帮你像 PS/Figma 一样精准排齐双栏、三栏；选中父画框还可在右侧开启「水平 / 垂直排布」。'];
  if(!o)return ['选中一张卡片，准备复制排多栏','像 SORA 里的三栏作品卡和左右分栏，靠「按住 Alt 拖动复制」或「Ctrl + D」就能快速铺开并自动对齐等距。先选中一张卡片。','#board','点选画布上的一张卡片。'];
  return ['按 Alt + 拖动（或 Ctrl + D）复制出多栏卡片','按住键盘 Alt 键拖出第 2、第 3 张卡片（也可按 Ctrl+D 原位复制再拖开），观察画布自动出现的等距标尺。','#board','按住 Alt 键拖动当前卡片复制出并排卡片。'];
 }
 if(t.topic==='group'){
  if(lessonFact(t,'group'))return ['模块已整理成折叠文件夹','按 Ctrl+G 编组后，左侧图层会收成整洁的可折叠文件夹（跟 SORA 一样清爽）；整组可以直接拖动，双击进入隔离编辑单独改字，按 Esc 退出。'];
  return ['把底板和标题编成一个模块组（Ctrl + G）','在画布上框选（或按住 Shift 多选）卡片底板与里面的文字，按 Ctrl + G 编组；之后移动整个模块不会散架，双击还能单独进组改内容。','#board','框选底板和标题，按 Ctrl + G 编组（也可以跳过稍后再整理）。'];
 }
 if(t.topic==='component'){
  if(lessonFact(t,'component'))return ['已掌握自建复用与可视部件库','你可以随时把亲手设计的卡片在「交互与复用」里存成共享样式或联动部件，也可以从左侧带真实缩略图的「部件与样式」里挑选标题栏、分栏或光学预设加速创作。'];
  if(section!=='styles')return ['学会复用：自建样式 & 浏览可视部件库','打开左上角「部件与样式」看看：每个分栏布局、标题栏、按钮都有真实缩略图预览，下方还有 12 套光学样式预设（可一键给任意自绘卡片换配色）。',pick('tab:styles'),'点击左上角「部件与样式」标签。'];
  return ['试着套用一套光学样式预设或插入任意可视部件','在左侧缩略图里挑一个喜欢的玻璃按钮、标题栏或下方「光学样式预设」点一下体验；当然，也可以在右侧「交互与复用」把你亲手做的卡片保存为自己的样式/部件！',has('#left .stylePresetCard')||has('#left .modVisualCard')||'#left .shelfScroll','点击左侧任意缩略图部件或光学样式预设。'];
 }
 if(t.topic==='hover'){
  if(lessonFact(t,'hover'))return ['悬停与现代交互动效已生效','你已掌握纯 CSS 悬停反馈、Anime.js / Rellax 现代动效，以及同面板里的「滚动固定/吸顶（Sticky）」与「页内平滑锚点滚动」。点「下一步」创建多页连线！'];
  if(!o)return ['给按钮或卡片加上悬停、Anime.js 动效或吸顶','在画布上选中你做的卡片或按钮，右侧「交互与复用」集中了悬停微交互、入场动效、滚动视差、吸顶固定与页内平滑滚动。','#board','选中画布上的一个按钮或卡片。'];
  const presetBtn=has('#right '+pick('hfxPreset:glass'))||has('#right '+pick('animReveal:blurUp'));
  if(lessonVisible(presetBtn))return ['开启「悬停反馈」或「入场显现动效」','点右侧「玻璃微亮轻浮」或下方 Anime.js「柔焦浮现 / 淡入上浮」，点「试播」看效果；选中导航或侧栏还能开启「吸顶」或「页内平滑滚动」！',presetBtn,'点击悬停预设或 Anime.js 入场动效。'];
  return ['切到右侧「交互与复用」标签','点击右侧顶部「交互与复用」标签，里面集中了页面链接、悬停状态、滚动吸顶、锚点平滑滚动与 Anime.js 动效。','#right [data-work-shell-tab="reuse"]','点击右侧顶部「交互与复用」标签。'];
 }
 if(t.topic==='site'){
  if(lessonFact(t,'site'))return ['三端适配、站点设置与源码入口已掌握','你已经会切手机画板微调（「仅手机」不影响桌面）、配置全站 Favicon/光标，还随时可点顶部「源码」打开 PrismJS 代码工作台自由精修 CSS/JS。'];
  return ['检查手机端排版 & 打开「站点设置」','点顶栏「手机」图标查看窄屏排版；再点顶部栏的「站点设置」（配置图标、光标、SEO）或「源码」（PrismJS 代码工作台直编 CSS/JS）。',has('.top [data-a^="openSiteSettings"]')||has('#left '+pick('openSiteSettings'))||pick('dev:2'),'点击顶部栏「站点设置」或顶栏手机图标。'];
 }
 if(t.topic==='scope'){
  const mobile=dev!==0;
  return ['换一张屏幕看同一页','顶栏「'+(scope==='device'?'仅'+deviceNames[dev]:'所有屏幕')+'」决定位置和样式改到哪。文案和原图是共用内容；手机可以自有排版。',has(pick('scope'))||pick('dev:2'),mobile?'此刻在'+deviceNames[dev]+'。从范围菜单确认位置、样式是否只改这张屏幕。':'点手机可看同一页。再看顶栏范围：若只想重新安排手机，在「仅手机」时编辑。',nodes(pick('dev:2'),pick('scope'))]
 }
 if(t.topic==='content'){
  const memo=(t.seen.get('content')||[]).filter(e=>e.page===pg().id).at(-1),done=lessonLayer(pg(),memo?.id),isPhoto=done?.kind==='image';
  if(photoPlacement)return ['把图片放在你的构图里','还没有新增图层。点画布是常用大小，拖出边框可以在落位时决定画幅。Esc 可以撤掉待放预览。','#board','把图放进真实画布，而不是演示窗；落下才是新增。'];
  if(isPhoto)return ['这就是你刚放的图','画布和左侧图层指向同一张图片。标题也可以直接写，不必先画框或做部件。',row(done),'在左边找到刚刚进入作品的图片；选中它，右边能改外观。',nodes('#board [data-obj="'+CSS.escape(done.id)+'"]',row(done))];
  if(done&&lessonFact(t,'content'))return ['标题已写在首页','还可以选中标题，在右侧改字号；想换颜色或加效果，再打开「外观」。不改也可以继续。'];
  if(lessonStoryContent(pg()))return ['首屏已有内容','可以保留已有内容。','',''];
  if(tool==='text')return ['写下你的首页标题','在纸上点一下，写下你的标题。','#board','在纸上选一句标题的位置。'];
  if(guideHomeTitleEligible(t))return ['写下你的首页标题','在纸面点一下，输入你自己的网站标题。不需要先画框。',pick('lessonWriteHomeTitle'),'在纸上选一句标题的位置。',[pick('lessonWriteHomeTitle'),'#board']];
  const starter='#board .starter '+pick('tool:text');
  return lessonVisible(starter)?['写下你的首页标题','点纸上的「写文字」。',starter,'点纸上的「写文字」。']:
   ['写下你的首页标题','点底栏的文字工具。','.toolstrip '+pick('tool:text'),'点底栏的文字工具。'];
 }
 if(t.topic==='page'){
  const add=has('#left '+pick('pageAdd'))||pick('pageList');
  if(doc.pages.length<2){
   if(section!=='layers')return ['新建第二页并连接导航','先切回左上角「图层」标签，在左侧「页面」区点「＋」新建第二页（例如「作品」页）。',pick('tab:layers'),'点击左上角「图层」。'];
   return ['在左侧「页面」新建第二页','点左侧「页面」标题栏的「＋」新建第二页，让你的网站升级为真正的多页结构。',add,'点击左侧「页面」旁的「＋」新建页面。'];
  }
  const src=doc.pages[0],dst=doc.pages[1];
  if(lessonFact(t,'page'))return ['多页结构与站内导航已连通','首页已能跳转到「'+dst.name+'」，稍后按 P 预览可亲自点击验证。点「下一步」检查手机端与站点设置。'];
  if(pg()!==src){
   if(section!=='layers')return ['回到「'+src.name+'」绑定跳转链接','点左上角「图层」，切回「'+src.name+'」给按钮设置站内链接。',pick('tab:layers')];
   return ['回到「'+src.name+'」设置跳转','点击左侧「'+src.name+'」，选中一个按钮或标题来连到「'+dst.name+'」。',has(pick('page:0'))||'.pageList'];
  }
  if(!o||!writable().includes(o))return ['选中首页的按钮或卡片','点选画布上一个你想作为导航入口的按钮、卡片或文字。','#board','点击画布上的按钮或卡片。'];
  const linkBtn=has('#right '+pick('link'));
  if(lessonVisible(linkBtn))return ['点「链接到页面」选「'+dst.name+'」','在右侧「交互与复用 → 链接与动效」里点「链接到页面」，选「'+dst.name+'」即可连通两页。',linkBtn,'点击「链接到页面」选择第二页。'];
  return ['切到右侧「交互与复用」绑定链接','点右侧顶部「交互与复用」标签，里面就能直接点「链接到页面」。','#right [data-work-shell-tab="reuse"]','点击右侧顶部「交互与复用」。'];
 }
 if(t.topic==='link'){
  const {source,target}=lessonStoryPair(t),entry=lessonStoryEntry(t);
  if(doc.pages.length<2)return ['先新建第二页','切回左侧「图层」，点「页面」旁的「＋」新建一页，或跳过这步。',has('#left '+pick('pageAdd'))||pick('tab:layers'),'新建第二页。'];
  const src=source||doc.pages[0],dst=target||doc.pages[1];
  if(lessonFact(t,'link'))return ['两页导航已连好','首页按钮已经连到「'+dst.name+'」，可以按 P 预览亲自点一次跳转。点「下一步」配置站点图标与光标。'];
  if(pg()!==src)return ['回到「'+src.name+'」设置跳转链接','点左侧页面列表切回「'+src.name+'」。',has(pick('page:'+doc.pages.indexOf(src)))||pick('tab:layers')];
  if(entry)return ['按 P 预览并试点跳转','点顶部「预览」，亲自点击刚才连好的导航按钮，确认跳到「'+dst.name+'」。',pick('preview'),'打开预览并点击入口。'];
  if(!o||!writable().includes(o))return ['选中导航条里的「作品」按钮','双击画布上的导航条（或选中任意按钮/文字）作为跳转到「'+dst.name+'」的入口。','#board','双击导航条并选中「作品」按钮。'];
  const linkBtn=has('#right '+pick('link'));
  if(lessonVisible(linkBtn))return ['点「链接到页面」选「'+dst.name+'」','在右侧「交互与复用 → 链接与动效」里点击「链接到页面」，选择「'+dst.name+'」。',linkBtn,'点击「链接到页面」并选择目的页。'];
  return ['切到右侧「交互与复用」标签','点击右侧顶部「交互与复用」标签，里面直接就能点「链接到页面」。','#right [data-work-shell-tab="reuse"]','点击右侧顶部「交互与复用」标签。'];
 }
 if(t.topic==='reuse'){
  if(!o)return ['希望两处视觉有关联时，再用原版','先选一层已有对象。只需要共同外观就用共享样式；有标题、底板或内容的整体才考虑部件。','#board','到画布选这一处已经做好、想在别处沿用的对象。'];
  return ['外观复用，还是一整组复用？','共享样式保留各处自己的文字、位置；部件才共享层级与原版。它们都不是做网页的前置条件。',has(pick('commitPart'))||has(pick('partMaster'))||has(pick('reuse'))||has(pick('newStyle'))||has(pick('tab:styles'))||where(),'用选中对象的「复用」打开现有动作，再选视觉样式或部件。需要独立外观时不必建立关联。'];
 }
 if(t.topic==='photo')return photoGuide(t,pick);
 if(t.topic==='reflow')return textReflowGuide(pick);
 if(t.topic==='mobile'){
  if(t.mobileCompose)return mobileLayoutGuide(t,pick);
  return ['在手机上重新安排一段文字','切到手机，选你要重新安排的页根文字，再点本小节定位。不是改桌面原稿，也不必把它移入画框。',dev!==2?pick('dev:2'):'#board','先选手机上的具体文字，再点一次「手机文字排版」；之后可从现有 W 试出合适宽度。'];
 }
 if(t.topic==='visit')return ['用访客身份看一遍','看看桌面和窄屏。访客画面没有教学卡，链接按网站方式走；没有链接的单页仍可直接导出。',bench?pick('cancelPart'):pick('preview'),'打开预览，亲自打开一条链接。手机图标只是换宽度，不等于链接已通过。'];
 return ['把可打开的网站带走','网站 ZIP 可解压离线使用，可编辑工程用来日后接着改。导出不代表已经上线。',pick('export'),'在现有导出窗口选择网站 ZIP，完成后打开实际网站文件，不必先发布。']
}
function lessonVisible(selector){
 const el=selector&&$(selector);if(!el||!el.getClientRects().length||getComputedStyle(el).visibility==='hidden')return null;
 const r=el.getBoundingClientRect(),parent=el.closest('.layerRows,.insBody,.proBody,.shelfScroll,#well'),q=parent?.getBoundingClientRect();
 const x=Math.max(0,q?.left??0,r.left),y=Math.max(0,q?.top??0,r.top),right=Math.min(innerWidth,q?.right??innerWidth,r.right),bottom=Math.min(innerHeight,q?.bottom??innerHeight,r.bottom);
 if(right-x<8||bottom-y<8)return null;
 return {el,x:(x+right)/2,y:(y+bottom)/2}
}

let lessonCueAnchor=null,lessonDemoCue=null,lessonCuePainted=new Set(),lessonCueFrame=0;
function lessonCueClipping(el){
 if(!el?.isConnected||!el.getClientRects().length)return null;
 const r=el.getBoundingClientRect(),bounds={l:0,t:0,r:innerWidth,b:innerHeight};
 const clips=v=>['auto','scroll','hidden','clip','overlay'].includes(v);
 for(let a=el;a;a=a.parentElement){
  const s=getComputedStyle(a);if(s.visibility!=='visible'||Number(s.opacity)===0)return null;
  if(a!==el&&(clips(s.overflowX)||clips(s.overflowY))){
   const q=a.getBoundingClientRect(),l=q.left+a.clientLeft,t=q.top+a.clientTop;
   if(clips(s.overflowX)){bounds.l=Math.max(bounds.l,l);bounds.r=Math.min(bounds.r,l+a.clientWidth)}
   if(clips(s.overflowY)){bounds.t=Math.max(bounds.t,t);bounds.b=Math.min(bounds.b,t+a.clientHeight)}
  }
  // A manually moved fixed card does not inherit the sidebar's overflow.
  if(s.position==='fixed')break
 }
 return {r,bounds}
}

function lessonCueBlocked(el,r,margin=0){
 const e=.75;
 return $$('.pathCard.freePath,.pro.floating,dialog[open]').some(a=>{
  if(a.contains(el)||!a.getClientRects().length||getComputedStyle(a).visibility!=='visible')return false;
  if(a.matches(':modal'))return true;
  const b=a.getBoundingClientRect();
  return b.left<r.right+margin-e&&b.right>r.left-margin+e&&b.top<r.bottom+margin-e&&b.bottom>r.top-margin+e
 })
}
const lessonCueFits=(r,b,e=.75)=>r.width>=8&&r.height>=8&&r.left>=b.l-e&&r.right<=b.r+e&&r.top>=b.t-e&&r.bottom<=b.b+e;
function lessonCueGeometry(el){
 const view=lessonCueClipping(el);if(!view)return null;
 const {r,bounds}=view;
 if(!lessonCueFits(r,bounds)||lessonCueBlocked(el,r))return null;
 return {inset:!lessonCueFits(r,bounds,-3.25)||lessonCueBlocked(el,r,4)}
}
const lessonDemoRegion=s=>['#board','.pageList','.top','#left','#right','.toolstrip'].includes(s);
// Only a deliberate replay reveals a fully reachable target. Do not scroll the
// workspace/page as a side effect, and don't move the author's floating card.
function revealLessonDemoTarget(selector){
 if(lessonDemoRegion(selector))return;
 const el=selector&&$(selector),pane=el?.closest('.insBody,.proBody,.shelfScroll,.layerRows,.pathCard');
 const view=pane&&lessonCueClipping(el);if(!view||lessonCueGeometry(el))return;
 const {r,bounds:b}=view;
 if(r.width>b.r-b.l+.5||r.height>b.b-b.t+.5||lessonCueBlocked(el,r))return;
 const x=r.left<b.l?Math.floor(r.left-b.l):r.right>b.r?Math.ceil(r.right-b.r):0;
 const y=r.top<b.t?Math.floor(r.top-b.t):r.bottom>b.b?Math.ceil(r.bottom-b.b):0;
 const dx=clamp(pane.scrollLeft+x,0,Math.max(0,pane.scrollWidth-pane.clientWidth))-pane.scrollLeft;
 const dy=clamp(pane.scrollTop+y,0,Math.max(0,pane.scrollHeight-pane.clientHeight))-pane.scrollTop;
 const after={left:r.left-dx,top:r.top-dy,right:r.right-dx,bottom:r.bottom-dy,width:r.width,height:r.height};
 if((dx||dy)&&lessonCueFits(after,b)&&!lessonCueBlocked(el,after))
  pane.scrollBy({left:dx,top:dy,behavior:'instant'})
}
function lessonDemoPoint(selector){
 const p=lessonVisible(selector);if(!p)return null;
 const r=p.el.getBoundingClientRect(),region=lessonDemoRegion(selector);
 if(!region&&!lessonCueGeometry(p.el))return null;
 // The paper is a canvas affordance, not a control that must fit the viewport.
 // Its demonstration point must still be a real visible and reachable point.
 const hit=document.elementFromPoint(p.x,p.y);
 if(!hit||!p.el.contains(hit))return null;
 return {...p,selector,r}
}
let lessonReplay=null;
function stopLessonReplay(update=true){
 const old=lessonReplay;if(!old)return;
 lessonReplay=null;lessonDemoCue=null;old.cursor?.remove();old.ripple?.remove();
 clearTimeout(old.timeout);cancelAnimationFrame(old.frame);
 if(update)syncLessonCues()
}
function lessonReplayCurrent(replay,measure=false){
 if(replay.w!==innerWidth||replay.h!==innerHeight)return false;
 return replay.points.every(p=>{
  if(!p.el.isConnected)return false;
  if(measure){
   const now=lessonDemoPoint(p.selector);
   if(!now||now.el!==p.el||Math.abs(now.x-p.x)>.75||Math.abs(now.y-p.y)>.75)return false
  }
  const r=p.el.getBoundingClientRect();
  return ['x','y','width','height'].every(k=>Math.abs(r[k]-p.r[k])<=.75)
 })
}

function syncLessonCues(){
 if(lessonReplay&&!lessonReplayCurrent(lessonReplay,true))stopLessonReplay(false);
 let main=lessonCueAnchor&&$(lessonCueAnchor);
 if(main&&!lessonCueGeometry(main)&&!lessonDemoRegion(lessonCueAnchor))revealLessonDemoTarget(lessonCueAnchor);
 const persistent=main?.closest('.field')||main;
 const demo=lessonDemoCue?.target;
 const visible=new Map();
 for(const n of [persistent,demo])if(n&&!visible.has(n)){
  const region=lessonDemoRegion(lessonCueAnchor)&&n===persistent;
  const view=region?{inset:true}:lessonCueGeometry(n);
  if(view)visible.set(n,view);
 }
 const all=new Set([...lessonCuePainted,...visible.keys()]);
 for(const n of all){
  const v=visible.get(n);
  n.classList.toggle('lessonActionCue',!!v&&n===persistent);
  n.classList.toggle('pathHint',!!v&&n===demo);
  n.classList.toggle('lessonCueInset',!!v?.inset)
 }
 lessonCuePainted=new Set(visible.keys());
}
function queueLessonCues(){
 if(lessonCueFrame||!lessonCueAnchor&&!lessonDemoCue&&!lessonCuePainted.size)return;
 lessonCueFrame=requestAnimationFrame(()=>{lessonCueFrame=0;syncLessonCues()})
}
document.addEventListener('scroll',queueLessonCues,{capture:true,passive:true});
document.addEventListener('click',queueLessonCues,true);
document.addEventListener('focusin',queueLessonCues);
window.addEventListener('resize',queueLessonCues,{passive:true});

function playLessonDemo(target,trace,reveal=false){
 stopLessonReplay(false);
 if(target)revealLessonDemoTarget(target);
 const dest0=lessonDemoPoint(target),observed=(trace||[]).map(lessonDemoPoint);
 const pts=observed.length>1&&observed.every(Boolean)?observed:[dest0].filter(Boolean);
 if(!pts.length){syncLessonCues();return}
 const dest=pts.at(-1),move=!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 // Aim dead-center on the target control/region so the pointer never drifts off-target.
 const tipX=clamp(Math.round(dest.x),12,innerWidth-12);
 const tipY=clamp(Math.round(dest.y),12,innerHeight-12);
 const start=pts.length>1?{x:Math.round(pts[0].x),y:Math.round(pts[0].y)}:{x:clamp(tipX+(tipX>innerWidth/2?-68:68),14,innerWidth-24),y:clamp(tipY+(tipY>innerHeight/2?-42:42),14,innerHeight-24)};
 const playback=lessonReplay={points:pts,w:innerWidth,h:innerHeight};
 lessonDemoCue={target:dest.el};syncLessonCues();
 if(lessonReplay!==playback)return;
 if(move){
  const el=playback.cursor=document.createElement('i');
  el.className='lessonMove journeyCursor';el.setAttribute('aria-hidden','true');
  el.style.cssText='left:'+start.x+'px;top:'+start.y+'px;--move-x:'+(tipX-start.x)+'px;--move-y:'+(tipY-start.y)+'px';el.innerHTML=I('mouse-pointer-2',14);
  const ripple=document.createElement('span');ripple.className='lessonClickRipple';ripple.setAttribute('aria-hidden','true');
  ripple.style.cssText='left:'+tipX+'px;top:'+tipY+'px';
  playback.ripple=ripple;
  app.append(ripple,el)
 }
 function watch(){
  if(lessonReplay!==playback)return;
  if(!lessonReplayCurrent(playback)){stopLessonReplay();return}
  playback.frame=requestAnimationFrame(watch)
 }
 playback.frame=requestAnimationFrame(watch);
 playback.timeout=setTimeout(()=>{if(lessonReplay===playback)stopLessonReplay()},1550)
}

const lessonResponsiveHelpTitle='手机怎么排：试排此段';
const lessonResponsiveHelpTerms=['响应式','手机排版','建框','建框为什么灰','建框是灰色','灰色','对照','试排','画框','用选区建立画框','所有屏幕','手机','怎么排'];
const lessonLinkHelpTitle='链接到另一个页面';
const lessonLinkHelpTerms=['链接','超链接','站内链接','跳转','导航','回链','回到首页','返回首页','回首页','回程','返程','双向导航','复用入口'];
const lessonPolishHelpTitle='质感、悬停动效、吸顶锚点与源码工作台';
const lessonPolishHelpTerms=['毛玻璃','背景模糊','饱和度','文字渐变','悬停','hover','按下','active','按钮反馈','favicon','网站图标','标题','title','alt','拖动复制','智能间距','组','隔离编辑','双击','吸顶','sticky','固定','锚点','平滑滚动','灯箱','大图','源码','代码','css','js','导入','react','vue','html'];
function lessonDirectoryHelp(){
 return '<section class="lessonDirectoryHelp" aria-label="教学帮助"><input type="search" aria-label="搜帮助" placeholder="搜帮助：吸顶、灯箱、源码、导入、悬停、毛玻璃…" maxlength="60" autocomplete="off">'+
  '<details class="lessonResponsiveHelp"><summary>'+lessonResponsiveHelpTitle+'</summary><div><p>「对照」切到「所有屏幕」。在桌面画布按 Shift 选同一段，右键「用选区建立画框」。</p>'+
  '<p>选整框 →「内容排列 → 试排此段」，定阅读顺序。先对照两屏；试排不写工程，确认后才启用副本。不会一键重排整站。</p>'+
  '<p><b>建框是灰色？</b>点画板宽度旁的「排版 · 仅桌面」或「排版 · 仅手机」，选「所有屏幕」。若提示某屏有层超出，就到那张画板检查；无法保留原位时，缩小选区再试。</p></div></details>'+
  '<details class="lessonLinkHelp"><summary>'+lessonLinkHelpTitle+'</summary><div>'+
  '<p>先建目的页，选中入口文字。普通编辑：右栏「对象 → 访客操作 → 链接到页面」；跟着做：展开右栏「链接与动效」（若在「尺寸与复用」中，先点该页签）。选实际页名。</p>'+
  '<p><b>怎么回到首页？</b>去程预览点通后，在目的页选中或新写返回文字，用同一个「链接到页面」选择真实首页。再次预览，从目的页点返回，确认回到首页。复制原去程不会反向；这里只支持站内页面。</p>'+
  '<p><b>页内平滑锚点：</b>单页长作品集可在右侧「交互与复用 → 滚动固定与页内锚点」选择目标区块，点击即平滑滚动定位。</p></div></details>'+
  '<details class="lessonPolishHelp"><summary>'+lessonPolishHelpTitle+'</summary><div>'+
  '<p><b>滚动吸顶 & 图片灯箱：</b>选中导航条或侧边目录框，在右侧「交互与复用 → 滚动固定与页内锚点」设为「吸顶 / 固定」；选中作品图，在右侧「对象」勾选「点击查看大图（灯箱预览）」。</p>'+
  '<p><b>高级源码工作台：</b>点击顶部栏「源码」，即可使用 PrismJS 语法高亮编辑整站覆盖 CSS / 交互 JS，并实时对照桌面 / 手机 390px 预览，或直接打开外部 HTML 源码精修。</p>'+
  '<p><b>外部 HTML / React / Vue 导入：</b>首页点「导入已有网页」支持单文件 HTML 或整站文件夹，勾选「启用 JS 运行快照」可抓取 React / Vue / SPA 渲染后的真实 DOM 与渐变/毛玻璃样式。</p>'+
  '<p><b>高效画布操作：</b>拖动图层自动显示智能间距标尺；按住 Alt 拖动可原位复制；双击普通组进入隔离编辑，按 Esc 退出。</p></div></details>'+
  '<small role="status" hidden>没有找到这项帮助</small></section>';
}
function attachLessonDirectoryHelp(el,t){
 const box=$('.lessonDirectoryHelp',el);if(!box)return;
 const field=$('input',box),empty=$('[role="status"]',box),guide=$('.lessonDirectoryGuide',el);
 const entries=[[$('.lessonResponsiveHelp',box),lessonResponsiveHelpTitle,lessonResponsiveHelpTerms],
  [$('.lessonLinkHelp',box),lessonLinkHelpTitle,lessonLinkHelpTerms],
  [$('.lessonPolishHelp',box),lessonPolishHelpTitle,lessonPolishHelpTerms]];
 const filter=()=>{
  const value=field.value,line=value.trim().replace(/[？?！!。]+$/u,'').trim(),query=line.split(/\s+/u).filter(Boolean);
  const exact=query.length?entries.filter(([,title,terms])=>title===line||terms.includes(line)):[];
  let found=false;
  for(const entry of entries){
   const [detail,title,terms]=entry;
   const match=exact.length?exact.includes(entry):query.every(k=>title.includes(k)||terms.some(word=>word.includes(k)));
   detail.hidden=!match;detail.open=match&&query.length>0;found||=match;
  }
  t.helpQuery=value;empty.hidden=!query.length||found;if(guide)guide.hidden=query.length>0;
 };
 field.value=t.helpQuery||'';field.addEventListener('input',filter);filter();
}
// Open the very same catalogue without starting or resuming a lesson.
function lessonEditorHelpAvailable(){return !!doc&&!preview&&!bench&&!master&&!partEdit&&!separateBoards()}
function openLessonEditorHelp(){
 if(!lessonEditorHelpAvailable()||modal.open)return;
 const owner=doc,p=pg(),anchor=$('.top [data-a="file"]');
 dialog(dialogHead('搜索教程')+lessonDirectoryHelp());
 modal.classList.add('lessonHelpDialog');
 const heading=$('h2',modal);heading.id='lessonHelpTitle';
 modal.setAttribute('aria-labelledby',heading.id);
 const closeFromSearch=e=>{
  if(e.key!=='Escape'||e.isComposing)return;
  e.preventDefault();e.stopPropagation();modal.close()
 };
 modal.addEventListener('keydown',closeFromSearch);
 modal.addEventListener('close',()=>{
  modal.removeEventListener('keydown',closeFromSearch);
  if(!modal.open&&modal.getAttribute('aria-labelledby')===heading.id)modal.removeAttribute('aria-labelledby');
  if(!modal.open&&doc===owner&&pg()===p&&anchor?.isConnected)anchor.focus({preventScroll:true})
 },{once:true});
 attachLessonDirectoryHelp(modal,{helpQuery:''});
 $('.lessonDirectoryHelp input',modal)?.focus({preventScroll:true})
}
function lessonRefresh(focus='',locate=false){
 syncPageRail();
 lessonCueAnchor=null;stopLessonReplay(false);syncLessonCues();
 $('.proofRun')?.remove();$('.pathCard')?.remove();$('.journeyCursor')?.remove();$$('.lessonMoveFrom').forEach(n=>n.classList.remove('lessonMoveFrom'));$$('.lessonBlueprint').forEach(n=>n.remove());
 if(preview||textCheckUI())return;
 const t=lessonActivePath();
 const st=$('#board .starter');if(st)st.hidden=firstSitePaperStep(t);
 if(!t||focusMode)return;
 renderLessonBlueprint(t);
 const host=$('#left');if(!host)return;
 const el=document.createElement('div');el.className='pathCard intentCard'+(t.pause?' resting':'')+(t.narrowAccess?' lessonNarrowAccess':'');
 el.setAttribute('role','region');el.setAttribute('aria-label','跟着做');
 const head=I('grip-vertical',14)+'<small>'+lessonFrameLabel(t)+'</small>'+(t.pos?ico('lessonPin','panel-left','归位'):'')+ico('lessonPause',t.pause?'play':'minus',t.pause?'继续':'暂停')+ico('lessonQuit','x','退出教学');
 const catalog=t.pause?'':'<button type="button" class="quiet" data-a="lessonCatalog" aria-label="教学目录" aria-expanded="'+!!t.catalog+'">目录</button>';
 const photoEdge=!t.pause&&!t.catalog&&phoneLessonImageEdge(phoneLessonPage(t));
 const [title,desc,target,demo,trace,identifyTitle]=lessonGuide(t,photoEdge),done=lessonFact(t,t.topic,photoEdge),playing=!!t.demo;
 if(playing){t.demoOpen=true;t.demo=false}
 const tab=(a,key,label,on)=>'<button data-a="'+a+':'+key+'"'+(on?' aria-current="true"':'')+'>'+esc(label)+'</button>';
 const chapters='<div class="intentChapters" aria-label="创作意图">'+Object.entries(lessonChapters).map(([k,c])=>tab('lessonChapter',k,c.name,k===t.chapter)).join('')+'</div>';
 const topics='<div class="intentTopics" aria-label="本章可选内容">'+Object.entries(lessonChapters[t.chapter].topics).map(([k,n])=>tab('lessonTopic',k,n,k===t.topic)).join('')+'</div>';
 const stepForward=done||lessonStoryReady(t),showDemo=!!target&&!stepForward;
 const navHelp=t.firstSite&&t.topic==='reuse'&&!t.catalog&&!partEdit?
  '<details class="lessonNavReuseHelp"><summary>可选：让两页标题共用外观</summary><p>如果只想共用标题字体和颜色，在「保存与复用」建共享样式，再套到另一页的标题。各自文字不变。共享样式不替代导航链接，也不会把导航加到全站。</p></details>':'';
 const introAction=showDemo&&target==='[data-a="lessonWriteIntro"]'&&!t.catalog;
 const paperActionButton=showDemo&&!t.catalog&&guidePaperOptionsEligible(t);
 const destinationAction=showDemo&&target==='[data-a="lessonWriteDestination"]'&&!t.catalog;
 const homeTitleAction=showDemo&&target==='[data-a="lessonWriteHomeTitle"]'&&!t.catalog;
 const prev=lessonRelative(t,-1),next=lessonRelative(t,1);
 const {target:storyTarget}=lessonStoryPair(t);
 const skip=t.topic==='page'&&doc.pages.length>1?'跳过本节，去连两页':
  t.topic==='link'&&storyTarget&&!lessonStoryContent(storyTarget)?'暂不连接两页':
  t.firstSite&&t.topic==='reuse'?'暂不复用':'跳过这步';
 const keepPhone=!t.catalog&&!stepForward&&!photoEdge&&phoneLessonPage(t);
 const tail='<div class="pathNav">'+(prev?ico('lessonBack','chevron-left','上一步'):'')+(next?(stepForward?B('lessonNext','','下一步','primary'):
  (keepPhone?B('lessonPhoneKeep','','沿用当前排版','primary'):'')+B('lessonSkip','',skip,'quiet')):B('lessonFinish','','结束','quiet'))+'</div>';
 const zoneTour=!t.catalog&&!t.pause&&t.topic==='canvas'?
  '<div class="lessonZoneGrid">'+[['top','① 顶部栏'],['left','② 左图层/部件'],['stage','③ 画布/工具'],['right','④ 右属性']].map(([zk,zl])=>{
   const cur=(t.activeZone||'top')===zk,seen=t.seenZones?.has(zk);
   return `<button type="button" class="lessonZoneBtn${cur?' on':''}${seen?' seen':''}" data-a="lessonZone:${zk}">${seen?'✓ ':''}${zl}</button>`;
  }).join('')+'</div>':'';
 const stepPct=t.firstSite&&siteStep(t)>=0?Math.round((siteStep(t)+1)*100/firstSitePath.length):0;
 const progressBar=stepPct?`<div class="pathProgress" aria-hidden="true"><i style="width:${stepPct}%"></i></div>`:'';
 el.innerHTML='<div class="pathControls">'+head+catalog+'</div>'+progressBar+(t.pause?B('lessonPause','play','继续跟着做'):(t.catalog?lessonDirectoryHelp()+'<div class="lessonDirectoryGuide">'+chapters+topics:'')+'<strong>'+(stepForward?I('check',14):'')+esc(title)+'</strong>'+(desc?'<p>'+esc(desc)+'</p>':'')+zoneTour+navHelp+
 (t.demoOpen&&!t.firstSite&&demo&&demo!==desc&&showDemo?'<p class="intentDemo">'+esc(demo)+'</p>':'')+'<div class="pathTail">'+(t.topic==='canvas'&&!t.catalog?B('lessonZoneDone','arrow-right','我认识了，开始动手','primary'):photoEdge?B('lessonPhoneLocate','image','定位图片','subaction'):identifyTitle&&!t.catalog?B('lessonReuseTitle','','这是本页标题','quiet'):paperActionButton?div('introLessonActions sitePaperLessonActions',B('lessonPaperOptions','','打开背景选项','primary')+ico('lessonDemo','play','演示当前动作')):introAction||destinationAction||homeTitleAction?div(destinationAction||homeTitleAction?'introLessonActions wideLessonActions':'introLessonActions',B(homeTitleAction?'lessonWriteHomeTitle':destinationAction?'lessonWriteDestination':'lessonWriteIntro','type',homeTitleAction?'写首屏标题':destinationAction?'写说明':'写介绍','primary')+ico('lessonDemo','play','演示当前动作')):showDemo?B('lessonDemo','play','演示','quiet','演示当前动作'):'<span></span>')+tail+'</div>'+(t.catalog?'</div>':''));
 host.append(el);attachLessonDirectoryHelp(el,t);
 // Keep native disclosure keys here instead of invoking canvas-wide Tab/Space shortcuts.
 el.addEventListener('keydown',e=>{if((e.key==='Tab'||e.key===' ')&&e.target.matches('.lessonDirectoryHelp summary,.lessonNavReuseHelp summary'))e.stopPropagation()});
 if(showDemo&&!t.pause&&!t.catalog&&!modal.open&&target)lessonCueAnchor=target;
 const pos=t.pos;
 function move(x,y){el.classList.remove('lessonNearRight');el.classList.add('freePath');el.style.left=clamp(x,5,innerWidth-el.offsetWidth-5)+'px';el.style.top=clamp(y,5,innerHeight-el.offsetHeight-5)+'px';queueLessonCues()}
 if(pos)move(...pos);
 else if(!t.pause&&!t.catalog&&showDemo&&innerWidth>=1180){
  const targetEl=lessonVisible(target)?.el,rail=targetEl?.closest('#right'),body=rail?.querySelector('.insBody,.proBody');
  if(rail&&body){
   const rr=rail.getBoundingClientRect(),kids=[...body.children].filter(c=>c.getClientRects().length);
   const lastBottom=kids.length?Math.max(...kids.map(c=>c.getBoundingClientRect().bottom)):rr.top+48;
   const cardH=el.offsetHeight||180;
   if(lastBottom+cardH+24<=rr.bottom&&rr.width>=210){
    el.classList.add('lessonNearRight');
    el.style.left=Math.round(rr.left+10)+'px';
    el.style.width=Math.round(rr.width-20)+'px';
    el.style.bottom='14px';
   }
  }
 }
 syncLessonCues();
 if((playing||t.demonstrate)&&!t.pause&&!modal.open&&showDemo)playLessonDemo(target,trace,playing);
 t.demonstrate=false;
 if(focus==='chapterStep'){
  const real=lessonVisible(target)?.el;
  const action=real?.matches('button:not(:disabled),input:not(:disabled),a[href],[tabindex="0"]')?real:
   el.querySelector('[data-a="lessonPhoneLocate"],[data-a="lessonNext"],[data-a="lessonDemo"],[data-a="lessonSkip"],[data-a="lessonFinish"]');
  action?.focus({preventScroll:true})
 }else if(focus)$$('[data-a]',el).find(e=>e.dataset.a===focus)?.focus({preventScroll:true});
 $('.pathControls',el).onpointerdown=e=>{
  if(e.target.closest('button')||e.button!==0)return;e.preventDefault();e.stopPropagation();
  const r=el.getBoundingClientRect();
  gesture(e,(dx,dy)=>move(r.x+dx,r.y+dy),(m,c)=>{if(m&&!c)t.pos=[el.offsetLeft,el.offsetTop];lessonRefresh()})
 }
}


// Lightweight non-intrusive designer proportion guides on canvas (zero template auto-generation).
const LESSON_PROPORTION_GUIDES = {
 frame: [
  { x: 140, y: 100, w: 1160, h: 320, label: '参考比例 · 首屏主画框（建议 1160 × 320，圆角 12–16 px）' },
  { x: 140, y: 28, w: 1160, h: 52, label: '可选 · 顶部导航栏参考（1160 × 52，可设吸顶）', subtle: true }
 ],
 content: [
  { x: 184, y: 148, w: 720, h: 180, label: '参考位置 · 首屏标题与简介（建议 44–56 px + 15 px）' }
 ],
 layout: [
  { x: 140, y: 452, w: 368, h: 260, label: '卡片 1 · 368 × 260（间距 28 px）' },
  { x: 536, y: 452, w: 368, h: 260, label: '卡片 2 · Alt+拖动复制对齐', subtle: true },
  { x: 932, y: 452, w: 368, h: 260, label: '卡片 3 · 可选父框开启网格布局', subtle: true }
 ]
};
function renderLessonBlueprint(t) {
 $$('.lessonBlueprint').forEach(n => n.remove());
 if (!t || !t.firstSite || t.pause || t.catalog || preview || bench || master || partEdit || dev !== 0) return;
 const specs = LESSON_PROPORTION_GUIDES[t.topic];
 const board = $('#board');
 if (!specs || !board || lessonFact(t, t.topic)) return;
 for (const spec of (Array.isArray(specs) ? specs : [specs])) {
  const bp = document.createElement('div');
  bp.className = 'lessonBlueprint' + (spec.subtle ? ' subtle' : '');
  bp.setAttribute('aria-hidden', 'true');
  bp.style.cssText = 'left:' + spec.x + 'px;top:' + spec.y + 'px;width:' + spec.w + 'px;height:' + spec.h + 'px';
  bp.innerHTML = '<span>' + esc(spec.label) + '</span>';
  board.append(bp);
 }
}
