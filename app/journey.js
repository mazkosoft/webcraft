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
 workspace:{name:'认识画布',topics:{canvas:'画布与属性',scope:'屏幕与范围',paper:'页面背景'}},
 story:{name:'做首页与第二页',topics:{content:'首屏标题',intro:'首屏介绍',artwork:'首屏配图',page:'加第二页',link:'把两页连起来'}},
 details:{name:'把一个细节做好',topics:{appearance:'外观层',reuse:'共享样式与部件',photo:'图片与图注',reflow:'正文变长时让位',mobile:'手机文字排版'}},
 delivery:{name:'预览与带走',topics:{visit:'用访客身份看看',phone:'手机排版',save:'保存工程',reopen:'重开工程',export:'导出网页'}}
};
const firstSitePath=['workspace:paper','story:content','story:intro','story:page','story:link','details:reuse','delivery:phone','delivery:save','delivery:reopen','delivery:export'].map(k=>k.split(':'));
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
 if(k==='export')return lessonFact(t,k)?['已生成网站文件','解压 ZIP 打开 index.html。需要上线时再看发布指引。']:['导出网站','点右上角「导出」，选择网站 ZIP。',pick('export')];
 if(k==='content'&&!lessonStoryContent(pg())&&tool==='text')return ['给首页写个标题','点一下首屏上方，选择标题的位置。','#board'];
 if(k==='link'){
  const {source,target}=lessonStoryPair(t);
  if(source&&pg()===source&&target&&lessonVisible('#popup '+pick('to:'+doc.pages.indexOf(target))))return ['链接到「'+target.name+'」','在菜单里点目的页。','#popup '+pick('to:'+doc.pages.indexOf(target))];
  if(!lessonStoryArrived(t)&&lessonStoryEntry(t))return ['预览并试点入口','还没验证跳转。点「预览」，亲自点这段文字打开目的页，再返回编辑。',pick('preview')]
 }
}
function lessonFact(t,k,photoEdge=null){
 if(k==='paper'&&firstSitePaperStep(t))return !!firstPaperChoice(pg());
 if(k==='phone')return !photoEdge&&(keptPhoneLesson(t)||!!t.phoneBefore&&doc.pages.some(p=>p.layers.some(o=>o.kind==='text'&&t.phoneBefore.has(o.id)&&Object.hasOwn(o.variants?.[2]||{},'size')&&rawResolved(o,2).size!==t.phoneBefore.get(o.id))));
 if(k==='save')return !!doc.time&&!dirty&&!drafts.size;
 if(k==='reopen')return !!t.reopened;
 if(k==='artwork')return pg()===doc.pages[0]&&!!siteArtwork(pg());
 if(k==='intro')return !!siteHomeIntro(t);
 if(k==='reuse'&&t.firstSite)return firstSiteNavReuse(t).done;
 if(k==='mobile')return !!(t.mobileCompose&&mobileLayoutFact(t));
 if(k==='photo')return !!(photoLesson(t)&&photoFact(t));
 if(k==='link')return t.firstSite?lessonStoryRoundTrip(t):lessonStoryArrived(t);
 const events=t.seen.get(k)||[];
 return events.some(e=>{
  const p=lessonPage(e.page),o=lessonLayer(p,e.id);
  if(k==='content'){const written=String(o?.local?.text??o?.text??'').trim();return !!(p===pg()&&p===doc.pages[0]&&o&&!o.hidden&&(o.kind==='image'||o.kind==='text'&&written&&written!=='输入文字'))}
  if(k==='page')return !!(p&&p===lessonStoryPair(t).target&&lessonStoryContent(p));
  if(k==='visit')return sameLessonLink(e);
  if(k==='appearance')return !!(o&&!o.hidden&&(paintList(rawResolved(o,e.dev)).length));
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
 if(!['paper','content','page','link','appearance','reuse','visit','export'].includes(k))return;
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
 if(a==='lessonNext'&&t.firstSite&&t.topic==='link'&&!lessonStoryRoundTrip(t))return true;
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
 if(t.topic==='canvas')return o?['画布、图层、属性是同一个对象','中间看到的是作品，左边那一行是它的图层，右边是它可改的属性。你已经选中一个，可以在三处相互对照。',row(o),'从画布上的对象看向左边同名图层，再看右边出现的属性。',nodes(where(),row(o))]:['画布是你的网页','先在画布点一个已有对象。如果还是空白，可以先写一句话或放一张图片；左边会出现图层，右边会显示它的属性。','#board','中间白纸就是网页。选中一个对象后，再动用左右两侧；不需要先记住按钮。'];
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
  const {target}=lessonStoryPair(t),add=has(pick('pageAdd'))||pick('pageList');
  if(doc.pages.length<2)return ['新建第二页','打开画布上方的页面菜单，点「新建页面」。给它取名，再写一段访客到达后能读到的内容。',add,'从当前页旁的真实页面列表新建一页。'];
  if(!target)return ['打开目的页','点左侧页面列表中你想让访客到达的那一页。','.pageList','选你自己的目的页，作品不会由教学改动。'];
  if(!lessonStoryContent(target))return guideDestinationWriting(target,pick);
  return ['目的页已有内容','不必重写这一页。','',''];
 }
 if(t.topic==='link'){
  const {source,target}=lessonStoryPair(t),entry=lessonStoryEntry(t);
  if(doc.pages.length<2)return ['先留一个目的页','点页面列表旁的「＋」添加一页，或跳过。',has(pick('pageAdd'))||pick('pageList'),'在页面列表新开一页。'];
  if(!source)return ['选择出发页','点左侧页面列表中访客将出发的那一页。','.pageList','访客从你亲自选的页面出发。'];
  if(lessonStoryArrived(t))return ['已打开「'+lessonPage(entry.target).name+'」','刚才从「'+source.name+'」真实点达了这页。','',''];
  const start=pick('page:'+doc.pages.indexOf(source));
  if(target&&!lessonStoryContent(target))return guideDestinationWriting(target,pick);
  if(pg()!==source)return ['回到「'+source.name+'」','点左侧的这张出发页，不要选目的页的正文。',has(start)||pick('pageList'),'在左侧页面列表回到出发页。'];
  if(entry)return ['用访客身份试点','点「预览」，再点刚才的入口，确认到达「'+lessonPage(entry.target).name+'」。',pick('preview'),'预览中的真实点击才会记完成。'];
  if(!o||!writable().includes(o))return ['选一个入口','在这张出发页选一层希望访客点到的文字或画框。','#board','点你自己的入口对象，不需要画新按钮。'];
  const link=has('#right '+pick('link')),panel=has('#right '+pick('details:motion'));
  if(lessonVisible(link))return ['选一个目的页',target?'点右侧「链接到页面」，选择「'+target.name+'」。':'点「链接到页面」，选你希望访客到达的另一页。',link,'在已有链接菜单里选实际的目的页。'];
  const objectTab='#right [data-work-shell-tab="object"]';
  if(workShellQuickPageLink(o,inspected(o))&&lessonVisible(objectTab))return ['在对象里设置站内链接','切到右侧「对象」，在「访客操作」选目的页。',objectTab];
  const reuseTab='#right [data-work-shell-tab="reuse"]';
  return ['打开链接设置',lessonVisible(reuseTab)?'在右侧的「尺寸与复用」里打开「链接与动效」。':'在右侧下方展开「链接与动效」，选「链接到页面」。',panel||has(reuseTab)||has(pick('closePro'))||where(),'从这层的右侧打开已有链接设置。'];
 }
 if(t.topic==='appearance'){
  if(!o)return ['给某个对象做真正的外观','先在画布选中想处理的一层。例如只给封面的题字加一道描边，或给底板加阴影。','#board','先选一个对象，右侧才会出现它可用的外观。'];
  return ['只改真正想改的那一层','外观层可以独立叠加、开关。对文字先分清要改的是字形还是文字框。',has(pick('addPaint'))||has(pick('special:look'))||has('.proTabs')||where(),'在所选对象的专业「外观」里添加一个真实效果。仅打开窗口不算操作。'];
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
const lessonDemoRegion=s=>s==='#board'||s==='.pageList';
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
 lessonReplay=null;lessonDemoCue=null;old.cursor?.remove();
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
 const main=lessonCueAnchor&&$(lessonCueAnchor),persistent=main?.closest('.field')||main;
 const demo=lessonDemoCue?.target;
 const visible=new Map();
 for(const n of [persistent,demo])if(n&&!visible.has(n)){const view=lessonCueGeometry(n);if(view)visible.set(n,view)}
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
 if(reveal)revealLessonDemoTarget(target);
 const dest0=lessonDemoPoint(target),observed=(trace||[]).map(lessonDemoPoint);
 const pts=observed.length>1&&observed.every(Boolean)?observed:[dest0].filter(Boolean);
 if(!pts.length){syncLessonCues();return}
 const dest=pts.at(-1),move=!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const isBoard=dest.el.matches('#board');
 const tipX=isBoard?dest.x:clamp(dest.r.right-16,dest.x+8,innerWidth-20);
 const tipY=isBoard?dest.y:clamp(dest.r.bottom-8,dest.y,innerHeight-20);
 const start=pts.length>1?pts[0]:{x:clamp(tipX+(tipX>innerWidth/2?-59:59),2,innerWidth-22),y:clamp(tipY+(tipY>innerHeight/2?-36:36),2,innerHeight-22)};
 const playback=lessonReplay={points:pts,w:innerWidth,h:innerHeight};
 lessonDemoCue={target:dest.el};syncLessonCues();
 if(lessonReplay!==playback)return;
 if(move){
  const el=playback.cursor=document.createElement('i');
  el.className='lessonMove journeyCursor';el.setAttribute('aria-hidden','true');
  el.style.cssText='left:'+start.x+'px;top:'+start.y+'px;--move-x:'+(tipX-start.x)+'px;--move-y:'+(tipY-start.y)+'px';el.innerHTML=I('mouse-pointer-2',16);
  app.append(el)
 }
 // Between existing scroll/focus events, catch reflows that change a real
 // endpoint's geometry. There are never more than two traced elements.
 function watch(){
  if(lessonReplay!==playback)return;
  if(!lessonReplayCurrent(playback)){stopLessonReplay();return}
  playback.frame=requestAnimationFrame(watch)
 }
 playback.frame=requestAnimationFrame(watch);
 playback.timeout=setTimeout(()=>{if(lessonReplay===playback)stopLessonReplay()},1450)
}

const lessonResponsiveHelpTitle='手机怎么排：试排此段';
const lessonResponsiveHelpTerms=['响应式','手机排版','建框','建框为什么灰','建框是灰色','灰色','对照','试排','画框','用选区建立画框','所有屏幕','手机','怎么排'];
const lessonLinkHelpTitle='链接到另一个页面';
const lessonLinkHelpTerms=['链接','超链接','站内链接','跳转','导航','回链','回到首页','返回首页','回首页','回程','返程','双向导航','复用入口'];
function lessonDirectoryHelp(){
 return '<section class="lessonDirectoryHelp" aria-label="教学帮助"><input type="search" aria-label="搜帮助" placeholder="搜帮助：链接、手机排版…" maxlength="60" autocomplete="off">'+
  '<details class="lessonResponsiveHelp"><summary>'+lessonResponsiveHelpTitle+'</summary><div><p>「对照」切到「所有屏幕」。在桌面画布按 Shift 选同一段，右键「用选区建立画框」。</p>'+
  '<p>选整框 →「内容排列 → 试排此段」，定阅读顺序。先对照两屏；试排不写工程，确认后才启用副本。不会一键重排整站。</p>'+
  '<p><b>建框是灰色？</b>点画板宽度旁的「排版 · 仅桌面」或「排版 · 仅手机」，选「所有屏幕」。若提示某屏有层超出，就到那张画板检查；无法保留原位时，缩小选区再试。</p></div></details>'+
  '<details class="lessonLinkHelp"><summary>'+lessonLinkHelpTitle+'</summary><div>'+
  '<p>先建目的页，选中入口文字。普通编辑：右栏「对象 → 访客操作 → 链接到页面」；跟着做：展开右栏「链接与动效」（若在「尺寸与复用」中，先点该页签）。选实际页名。</p>'+
  '<p><b>怎么回到首页？</b>去程预览点通后，在目的页选中或新写返回文字，用同一个「链接到页面」选择真实首页。再次预览，从目的页点返回，确认回到首页。复制原去程不会反向；这里只支持站内页面。</p>'+
  '<p>导出提示自由摆放的链接小于 12 px？在「对照」看手机，切「仅手机」调位置和字号，不动桌面；若属于同一可排的段，也可用「试排此段」。</p></div></details>'+
  '<small role="status" hidden>没有找到这项帮助</small></section>';
}
function attachLessonDirectoryHelp(el,t){
 const box=$('.lessonDirectoryHelp',el);if(!box)return;
 const field=$('input',box),empty=$('[role="status"]',box),guide=$('.lessonDirectoryGuide',el);
 const entries=[[$('.lessonResponsiveHelp',box),lessonResponsiveHelpTitle,lessonResponsiveHelpTerms],
  [$('.lessonLinkHelp',box),lessonLinkHelpTitle,lessonLinkHelpTerms]];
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
 $('.proofRun')?.remove();$('.pathCard')?.remove();$('.journeyCursor')?.remove();$$('.lessonMoveFrom').forEach(n=>n.classList.remove('lessonMoveFrom'));
 if(preview||textCheckUI())return;
 const t=lessonActivePath();
 const st=$('#board .starter');if(st)st.hidden=firstSitePaperStep(t);
 if(!t||focusMode)return;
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
 el.innerHTML='<div class="pathControls">'+head+catalog+'</div>'+(t.pause?B('lessonPause','play','继续跟着做'):(t.catalog?lessonDirectoryHelp()+'<div class="lessonDirectoryGuide">'+chapters+topics:'')+'<strong>'+(stepForward?I('check',14):'')+esc(title)+'</strong>'+(desc?'<p>'+esc(desc)+'</p>':'')+navHelp+
 (t.demoOpen&&!t.firstSite&&demo&&demo!==desc&&showDemo?'<p class="intentDemo">'+esc(demo)+'</p>':'')+'<div class="pathTail">'+(photoEdge?B('lessonPhoneLocate','image','定位图片','subaction'):identifyTitle&&!t.catalog?B('lessonReuseTitle','','这是本页标题','quiet'):paperActionButton?div('introLessonActions sitePaperLessonActions',B('lessonPaperOptions','','打开背景选项','primary')+ico('lessonDemo','play','演示当前动作')):introAction||destinationAction||homeTitleAction?div(destinationAction||homeTitleAction?'introLessonActions wideLessonActions':'introLessonActions',B(homeTitleAction?'lessonWriteHomeTitle':destinationAction?'lessonWriteDestination':'lessonWriteIntro','type',homeTitleAction?'写首屏标题':destinationAction?'写说明':'写介绍','primary')+ico('lessonDemo','play','演示当前动作')):showDemo?B('lessonDemo','play','演示','quiet','演示当前动作'):'<span></span>')+tail+'</div>'+(t.catalog?'</div>':''));
 host.append(el);attachLessonDirectoryHelp(el,t);
 // Keep native disclosure keys here instead of invoking canvas-wide Tab/Space shortcuts.
 el.addEventListener('keydown',e=>{if((e.key==='Tab'||e.key===' ')&&e.target.matches('.lessonDirectoryHelp summary,.lessonNavReuseHelp summary'))e.stopPropagation()});
 if(showDemo&&!t.pause&&!t.catalog&&!modal.open&&target!=='#board')lessonCueAnchor=target;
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

