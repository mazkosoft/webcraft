'use strict';
let bench=false,tour=0,paused=false,tourPos=null,duo=[0,2],rulers=false,snapping=true,openDetail='',fxTarget='glyph',fxIndex=0,proTabs=[],panelSize=null,dragFrame='',tourKey='',hintDraft=false;
const designHeight=(p,d)=>p.sizes?.[d]||[p.height||doc.height,Math.round(768*(p.height||doc.height)/doc.width),Math.max(844,Math.round(390*(p.height||doc.height)/doc.width)),Math.round((doc.custom||1100)*(p.height||doc.height)/doc.width)][d];
const roleNames={panel:'内容框',heading:'标题栏',body:'正文',button:'按钮'};
const palette=[['陶土','#ee542f','#f9f7ee','#201e1a'],['苔绿','#d4f465','#f8f8ee','#20251d'],['靛蓝','#3542cc','#eeedfe','#191a33']];
const partAttrs=o=>Object.fromEntries(sty.filter(f=>o[f]!=null).map(f=>[f,clone(o[f])]));
function componentValues(o,project=doc){
 const values=o.part&&project.parts?.[o.part]?.source;if(!values)return {};
 if(o.kind==='image'&&Object.hasOwn(values,'svgCompound'))return {link:values.link,...linkedVectorEffective(values.svgCompound,o.local?.svgPathFills)};
 const shared=photoAssetRecord(o,project);
 return {...values,...o.local,...(shared?{source:shared.source}:{})}
}
const child=(o,parent)=>({...o,parent:parent.id});
function contentCard(){
 const f=shape('frame',0,0,640,410,{name:'内容框',role:'panel',color:'#f9f7ee',r:18,stroke:1,edge:'#24241f'});
 const header=text('展览手记     /     JOURNAL',0,0,640/25,{role:'heading',w:640,h:78,lh:78,weight:700,bg:'#ee542f',color:'#201e1a',r:15,align:'center'});
 const body=text('纸的背面，是风的形状。\n在折痕之间，光线缓慢地移动。',42,126,30,{role:'body',w:560,h:116,lh:52,color:'#201e1a'});
 const btn=text('进入展场   ↗',42,292,23,{role:'button',w:194,h:70,lh:70,bg:'#201e1a',r:35,weight:700,align:'center',color:'#ffffff',motion:{state:'hover',effect:'lift',ms:260}});
 return [f,...[header,body,btn].map(o=>child(o,f))]
}
function cloneTree(list,dx=0,dy=0,independent=false,map=new Map(list.map(o=>[o.id,id()]))){
 return list.map(v=>{let o=clone(v);o.id=map.get(v.id);if(o.parent)o.parent=map.get(o.parent);if(o.clipPathRef)o.clipPathRef={id:map.get(v.clipPathRef.id)||null};tapCloneFields(o,map);cloneVisibilityFields(o,map);o.x+=dx;o.y+=dy;
 for(let [d,q] of Object.entries(o.variants||{})){if(q.x!=null)q.x+=dx*width(+d)/doc.width;if(q.y!=null)q.y+=dy*width(+d)/doc.width}
 if(independent){const photo=photoAssetRecord(o);Object.assign(o,doc.styles[o.style]?.values,o.own,componentValues(o));if(photo)o.source=photo.source;delete o.photoAssetRef;delete o.style;delete o.own;delete o.part;delete o.local}
 return o})
}
function spread(){
 const list=contentCard();for(let o of list){o.x+=400;o.y+=232}
 return {...page('样式画板',list,'#e5e3dc'),height:880}
}
function makeSite(mode='exhibit'){
 const p=project('间场 · 纸的另一面',[]),dark='#20211e',linen='#f5f3ea',green='#d4f465';
 const T=(s,x,y,size,w,opt={})=>text(s,x,y,size,{w,font:'Microsoft YaHei',color:dark,weight:600,...opt});
 const put=(o,x,y,w,h,size)=>({...o,variants:{2:{x,y,w,h,...(size?{size,lh:Math.round(size*(o.lh/o.size)),spacing:0}:{})}}});
 p.parts={brand:{name:'站点标志',source:{text:'间场   /   BETWEEN'}}};
 const nav=i=>[put(T('间场   /   BETWEEN',64,42,28,415,{weight:700,part:'brand',link:0}),20,25,230,30,16),
 put(T(i?'返回首页   ↖':'参观指南   ↗',1150,43,24,215,{link:i?0:1,align:'right',motion:{state:'hover',effect:'lift',ms:240}}),247,26,122,28,14),put(shape('rect',64,112,1312,2,{color:dark,name:'页眉分隔线'}),20,68,350,1)];
 const first=page('展览首页',[...nav(0),
 put(T('折叠的风',56,153,149,886,{weight:700,spacing:-9}),18,96,354,79,61),
 put(T('PAPER IN MOTION',65,339,41,552,{font:'Arial',spacing:-1.5,weight:700}),21,178,320,44,25),
 put(T('01   —   06\n纸艺与动态装置展',1010,213,32,363,{align:'right',lh:51}),21,788,340,68,18),
 put(img('paper',64,462,1312,658,'纸雕 · 折光'),20,256,350,475),
 put(T('影像  01    /    风的轨迹',65,1143,22,550),20,742,340,33,15),
 put(T('2027.04.17    —    06.12',948,1143,22,425,{align:'right'}),20,217,350,28,15)
 ],linen);first.height=1940;first.sizes={2:1550};
 const visit=page('参观指南',[...nav(1),put(T('参观指南',58,187,134,1000,{spacing:-7}),18,115,355,88,68),put(T('开放时间',70,480,37,340),20,280,330,42,24),put(T('周二至周日     10:00 — 18:00\n最后入场时间为 17:30',546,475,39,818,{lh:65}),20,338,346,93,21),put(T('如何到达',70,745,37,340),20,519,334,50,24),put(T('北岸艺术中心  /  二层展厅\n沿河岸步道进入庭院',546,740,39,840,{lh:65}),20,585,348,86,21),put(T('回到展览   ↖',70,1050,28,340,{link:0}),20,790,338,35,22)],green);
 visit.height=1320;visit.sizes={2:980};
 p.pages=[first,visit];
 if(mode==='tour'){p.pages=[first];first.layers[1].link=null;first.layers[1].text='春季展览   01';first.height=1890}
 else if(mode==='exhibit'){
 const group=contentCard();group.forEach((o,i)=>{o.x+=64;o.y+=1300;o.variants={2:{x:20+(o.x-64)*.546875,y:925+(o.y-1300)*.546875,w:o.w*.546875,h:o.h*.546875,...(o.size?{size:o.size*.546875,lh:o.lh*.546875}:{})}};if(i===3)o.link=1;o.style=o.role;p.styles[o.role]={name:roleNames[o.role],kind:o.kind,values:partAttrs(o)}});first.layers.push(...group,put(img('signal',742,1300,634,410,'声音图谱'),20,1191,350,225));
 p.defaults=true;p.bench=spread();p.card=contentCard()
 }
 return p
}
function basic(cols){
 const p=project(cols===1?'纵向作品集':'双栏专栏',[]),list=[text('作品目录',68,72,90,{weight:700})];
 for(let i=0;i<cols*2;i++){let w=(1320-32*(cols-1))/cols,x=60+i%cols*(w+32),y=266+Math.floor(i/cols)*615,f=shape('frame',x,y,w,576,{color:i%2?'#ddddda':'#e8e7e4',name:'内容区 '+(i+1)});list.push(f,child(text('章节  0'+(i+1),x+45,y+44,32),f))}
 p.pages=[{...page('首页',list),height:1560}];return p
}
function library(tab='layout'){
 const starterLayouts=Array.isArray(globalThis.starterLayoutTemplates)&&globalThis.starterLayoutTemplates.length?globalThis.starterLayoutTemplates.map(t=>clone(t)):[basic(1),basic(2)];
 const fullSites=[
  ...(globalThis.aeroTemplate?[clone(globalThis.aeroTemplate)]:[]),
  ...(globalThis.cargoLookbookTemplate?[clone(globalThis.cargoLookbookTemplate)]:[]),
  ...(globalThis.bentoStudioTemplate?[clone(globalThis.bentoStudioTemplate)]:[]),
  ...(globalThis.auroraNoirTemplate?[clone(globalThis.auroraNoirTemplate)]:[]),
  ...(globalThis.naviAngelTemplate?[clone(globalThis.naviAngelTemplate)]:[]),
  ...(globalThis.win7AeroTemplate?[clone(globalThis.win7AeroTemplate)]:[]),
  ...(globalThis.win98ArchiveTemplate?[clone(globalThis.win98ArchiveTemplate)]:[]),
  ...(globalThis.winXpLunaTemplate?[clone(globalThis.winXpLunaTemplate)]:[]),
  ...(globalThis.macClassicTemplate?[clone(globalThis.macClassicTemplate)]:[]),
  ...(globalThis.macOsAquaTemplate?[clone(globalThis.macOsAquaTemplate)]:[]),
  ...(globalThis.shiroPaperTemplate?[clone(globalThis.shiroPaperTemplate)]:[])
 ];
 const choices={layout:starterLayouts,full:fullSites,my:saved.filter(s=>s.template)}[tab];
 const subLabel=(p,idx)=>tab==='layout'
  ?(['三栏作品网 · 手机自动折行','双栏档案博客 · 手机自动堆叠','居中名片链接中心 · 开箱即用'][idx]||'响应式骨架 · 创建可编辑副本')
  :tab==='full'
  ?(p.pages.length+' 页 · 三端响应式完整站')
  :(p.pages.length+' 页 · 创建可编辑副本');
 dialog(dialogHead('从版式与模板开始')+'<div class="libSearchRow">'+div('segments libraryTabs',[['layout','基础版式'],['full','完整网站'],['my','个人模板']].map(([a,s])=>B('lib:'+a,'',s,tab===a?'on':'')).join(''))+'<label class="sampleSearchBox">'+I('search',14)+'<input id="libSearchInput" type="search" placeholder="搜索模板名称或风格…" aria-label="搜索模板"></label></div>'+div('templateCards'+(choices.length>=3?' cols3':''),choices.map((p,i)=>`<button data-a="pickSite:${i}" data-lib-search="${esc((p.name+' '+(p.siteDescription||'')+' '+(p.cssKits||[]).join(' ')).toLowerCase())}"><div class="thumb">${thumb(p)}</div><b>${esc(p.name)}</b><small>${esc(subLabel(p,i))}</small></button>`).join('')||'<p>在编辑器中点项目名称，选择「存为个人模板」。</p>'),true);
 templateOptions=choices;fitThumb()
}
let templateOptions=[],templateFork=null;
// As in the formal template flow, choose a source and name first. A new
// identity becomes editable only once its independent local record commits.
function openPersonalTemplate(p,slot){
 const job={slot,p,pending:false};templateFork=job;
 const name=('副本 · '+p.name.replace(/\s*·\s*模板\s*$/u,'')).slice(0,48);
 const heading='<header><h2 id="templateForkHeading">从个人模板创建项目</h2>'+ico('closeTemplateFork','x','返回个人模板')+'</header>';
 const source='<div class="templateOrigin"><span>来源模板</span><strong>'+esc(p.name)+'</strong><small>'+p.pages.length+' 页</small></div>';
 dialog(heading+'<form class="prompt templateFork" aria-labelledby="templateForkHeading">'+source+
   '<label>新项目名称<input name="name" type="text" maxlength="48" autocomplete="off" required value="'+esc(name)+'"></label>'+
   '<p role="status" hidden></p><footer>'+B('closeTemplateFork','','取消')+'<button type="submit" class="primary">创建副本</button></footer></form>');
 const form=$('form.templateFork'),field=form.elements.name,submit=$('[type=submit]',form),status=$('[role=status]',form);
 field.select();
 form.onsubmit=async e=>{
  e.preventDefault();if(templateFork!==job||job.pending||!form.isConnected)return;
  const title=field.value.trim();if(!title){field.focus();return}
  job.pending=true;submit.disabled=field.readOnly=true;for(const b of $$('[data-a=closeTemplateFork]',modal))b.disabled=true;
  form.setAttribute('aria-busy','true');status.hidden=false;status.textContent='正在创建本机项目…';
  try{
   const copy=clone(job.p);copy.id=id();copy.name=title;copy.time=Date.now();delete copy.template;validate(copy);
   await storage('add',copy);
   templateFork=null;launch(copy,0,false,true)
  }catch{
   job.pending=false;submit.disabled=field.readOnly=false;for(const b of $$('[data-a=closeTemplateFork]',modal))b.disabled=false;
   form.removeAttribute('aria-busy');status.textContent='未能保存新项目，原模板没有改变。请重试。';field.focus()
  }
 };
}
function cancelPersonalTemplate(){
 const job=templateFork;if(!job||job.pending)return;
 templateFork=null;library('my');$('[data-a="pickSite:'+job.slot+'"]',modal)?.focus()
}
modal.addEventListener('cancel',e=>{if(templateFork){e.preventDefault();cancelPersonalTemplate()}})
function enterBench(){
 if(!doc.bench)doc.bench=spread();
 bench=true;stageReset();sel=[items().find(o=>o.role==='heading')?.id||items()[0]?.id].filter(Boolean);section='layers';render()
}
function stageReset(){master=special='';dev=0;scope='device';zoom=0;pan=[0,0];compare=false;tool='select';openDetail=''}
// Teaching observes authored objects. Never serialize its cursor, insert demo
// layers, or advance from unrelated objects, a paused click or stale history.
let lesson=null;
function resetLesson(){lesson={cards:[],current:null};paused=false;hintDraft=false}
function endLesson(){lesson=null;tour=0;paused=hintDraft=false}
function observeCard(list){
 if(!tour||!lesson||tour>3)return;
 const body=list.find(o=>o.role==='body'),button=list.find(o=>body?.parent&&o.parent===body.parent&&o.role==='button');
 if(!button)return;
 const target={page:pg().id,body:body.id,button:button.id,frame:body.parent,start:body.text};
 lesson.cards.push(target);lesson.current=target
}
function readLesson(target=lesson?.current){
 const page=doc.pages.find(p=>p.id===target?.page);
 if(!page)return;
 const body=page.layers.find(o=>o.id===target.body&&o.parent===target.frame);
 const button=page.layers.find(o=>o.id===target.button&&o.parent===target.frame);
 if(body&&button)return {page,body,button}
}
// The user's effective destination, including a local override, is the authority.
function visitIndex(d=dev){
 const pair=readLesson();if(!pair)return -1;
 const target=rawResolved(pair.button,d).link;
 return Number.isInteger(target)&&doc.pages[target]&&doc.pages[target]!==pair.page?target:-1
}
// Only a real activation of the tracked button earns a visit. Another instance
// can point to that page, or a local override can retarget the tracked button.
function lessonRoute(dest){
 const entry=lesson?.current;
 return entry&&dest>=0?JSON.stringify([entry.page,entry.button,doc.pages[dest].id]):null
}
function visitLesson(id,dest,page=pg(),device=dev){
 if(!lessonActive(5)||id!==lesson.current.button||page.id!==lesson.current.page||dest!==visitIndex(device))return;
 const route=lessonRoute(dest);if(!route)return;
 lesson.visited=route;tour=6
}
function lessonActive(n){return !paused&&tour===n&&!!lesson}
function alignLesson(){
 if(!lesson||!tour)return;
 const viewing=visitorContext(),device=viewing?.view.device??dev;
 if(lesson.visited!==lessonRoute(visitIndex(device)))lesson.visited=null;
 if(paused)return;
 hintDraft=false;
 if(!doc.card){tour=1;return}
 if(!readLesson()){
  const fallback=lesson.cards.findLast(t=>readLesson(t));
  if(!fallback){tour=2;return}
  lesson.current=fallback
 }
 const {page,body,button}=readLesson(),dest=visitIndex(device);
 if(dest>=0){
  if(tour>=6&&!lesson.visited)tour=5;
  if(tour<5)tour=device===2&&(viewing?.index??pi)===dest?5:4;
  return
 }
 tour=3;
 hintDraft=!bench&&pg()===page&&rawResolved(body).text!==lesson.current.start&&rawResolved(button).link==null&&!button.locked
}
function recordKit(){
 const before=snapshot();push(before);doc.card=clone(items());doc.defaults=true;
 for(const o of items())if(o.role){doc.styles[o.role]={name:roleNames[o.role],kind:o.kind,values:partAttrs(o)}}
 bench=false;recordRecovery(before);stageReset();sel=[];section='styles';render()
}
function installCard(){
 if(!doc.card)return;const origin=doc.card[0];
 const top=Math.max(80,...items().map(o=>o.y+o.h+85));
 const list=cloneTree(doc.card,68-origin.x,top-origin.y);
 const nextY=Math.max(42,...items().map(o=>{const v=resolved(o,2);return v.y+v.h+40}));
 for(let o of list){if(doc.styles[o.role])o.style=o.role;const r=350/list[0].w;o.variants={2:{x:20+(o.x-68)*r,y:nextY+(o.y-top)*r,w:o.w*r,h:o.h*r,...(o.size?{size:o.size*r,lh:o.lh*r}:{})}}}
 const before=snapshot();push(before);items().push(...list);observeCard(list);
 pg().height=Math.max(heightFor(pg(),0),top+list[0].h+150);(pg().sizes??={})[2]=Math.max(heightFor(pg(),2),nextY+list[0].h*350/list[0].w+100);
 recordRecovery(before);section='layers';dev=0;zoom=0;sel=[(list.find(o=>o.role==='body')||list[0]).id];render();reveal(one())
}
function reveal(o){if(!o)return;if(compare){const c=readCamera(dev),v=resolved(o);if(c.base){c.x=(width()/2-v.x-v.w/2)*c.base*c.z;c.y=($('#well').clientHeight-72)/2-(v.y+v.h/2)*c.base*c.z;paint()}return}const well=$('#well'),v=resolved(o);pan[1]=Math.max(0,(v.y+v.h/2)*scale-well.clientHeight/2+28);paint()}
function linkedPage(){
 if(!lessonActive(3)||!hintDraft||bench)return;
 const pair=readLesson();if(!pair||pair.page!==pg())return;
 const {body,button}=pair;
 if(button.locked||rawResolved(button).link!=null||rawResolved(body).text===lesson.current.start)return;
 const before=snapshot();push(before);const dest=doc.pages.length;write(button,'link',dest);const p=makeSite().pages[1];p.layers.forEach(o=>{if(!doc.parts?.brand)delete o.part});doc.pages.push(p);recordRecovery(before);tour=4;switchPage(dest)
}
function tourUI(){
 const viewing=visitorContext(),scene=viewing?.page??pg(),device=viewing?.view.device??dev;
 const step=['','点右侧色块，设计标题栏底色','把内容框和按钮放到首页','双击框内正文，改成展览介绍','点手机，检查新页的版式','预览网站，通过按钮进入新页','最后导出能离线打开的网站','网站已导出，可以继续创作'][tour];
 let next=['','', '','', '', '','', ''][tour],cta='';
 if(tour===1)cta=B('recordKit','','保存到网站','primary');
 if(tour===2)cta=B('installCard','','插入整组','primary');
 if(tour===3&&hintDraft)cta=B('linkedPage','','新建参观页并链接','primary');
 if(tour===4)cta=(viewing?.index??pi)===visitIndex(device)?B('dev:2','smartphone','看手机','primary'):B('page:'+visitIndex(device),'file','查看目标页','primary');
 if(tour===5&&(!preview||scene.id!==lesson.current.page))cta=B('preview','play',lesson.current.page===doc.pages[0].id?'从首页预览':'从内容页预览','primary');
 if(tour===6)cta=B('export','','导出','primary');
 const prompt=tour===5&&preview&&scene.id===lesson.current.page?'向下滚动，点「'+esc(rawResolved(readLesson().button,device).text||'进入展场')+'」':tour===3&&hintDraft?'给按钮指定新页面':step;
 const html=paused?B('pauseTour','','继续建站'):`<b>${tour<7?tour+' / 6':'✓'}</b><span>${prompt}</span>${cta}${tour<7?B('pauseTour','','暂停')+B('skipTour','','跳过教学'):''}`;
 return `<div class="tour" data-drag="tour">${I('grip-vertical',14)}${html}${ico('quitTour','x','结束教学')}</div>`
}

function frameAxisTarget(o){
 return !!o&&o.kind==='frame'&&sel.length===1&&!currentVirtualGroup()&&!bench&&!master&&!partEdit&&!preview&&!separateBoards()&&
  freeStackLineage(o)&&!o.locked&&!resolved(o).hidden&&pg().layers.some(n=>n.parent===o.id)&&devicePathShapeSlot(o,dev)
}
function linkedFrameAxisSelection(o){
 if(scope!=='device'||sel.length!==1||currentVirtualGroup()||bench||master||partEdit||preview||separateBoards()||
  !o||!devicePathShapeSlot(o,dev)||o.locked||resolved(o).hidden||rawResolved(o,dev).link!=null)return null;
 const ns=linkedFrameAxisMembers(o);
 return ns&&ns.filter(n=>!rawResolved(n,dev).hidden).length>=2?ns:null;
}
function linkedFrameAxisPlan(o,children,axis){
 if(axis==='free')return '';
 const page=pg(),d=dev,visible=children.filter(n=>!rawResolved(n,d).hidden);
 const minimum=minimumLinkedFrameWidth(visible.map(n=>rawResolved(n,d).w),axis);
 if(resolved(o,d).w+.05<minimum)return Number.isFinite(minimum)?
  '画框太窄。请先用 W 调到至少 '+minimum+' px。':'当前画框尺寸无法确定，排列未改。';
 const family=new Set([o.id,...children.map(n=>n.id)]),baseLayers=page.layers.map(n=>({...n}));
 const base={...page,layers:baseLayers},old=new Map(baseLayers.map(n=>[n.id,n]));
 const nextRoot={...o,variants:{...o.variants,[d]:{...o.variants?.[d],frameAxis:axis}}};
 const next={...page,layers:baseLayers.map(n=>n.id===o.id?nextRoot:{...n})};
 composePage(base,d);composePage(next,d);
 const box=resolved(nextRoot,d),boxBefore=resolved(old.get(o.id),d),H=heightFor(base,d),W=width(d);
 const fail='当前位置没有足够空间，排列未改。请先调整此页画框。';
 if(box.x<-.05||box.y<-.05||box.x+box.w>W+.05||box.y+box.h>H+.05||heightFor(next,d)!==H||
  Math.abs(box.x-boxBefore.x)>.05||Math.abs(box.y-boxBefore.y)>.05||Math.abs(box.w-boxBefore.w)>.05)return fail;
 const outside=next.layers.filter(n=>!family.has(n.id));
 if(outside.some(n=>!sameField(linkedPlacementGeometry(resolved(n,d)),linkedPlacementGeometry(resolved(old.get(n.id),d)))))return fail;
 for(const n of next.layers.filter(n=>n.id!==o.id&&family.has(n.id))){
  const r=resolved(n,d);if(r.hidden)continue;
  if(r.x<box.x-.05||r.y<box.y-.05||r.x+r.w>box.x+box.w+.05||r.y+r.h>box.y+box.h+.05||
   Math.abs(r.w-rawResolved(n,d).w)>.05)return fail;
  const was=resolved(old.get(n.id),d);
  if(outside.some(q=>{const a=resolved(q,d);return !a.hidden&&linkedBoxesOverlap(r,a)&&!linkedBoxesOverlap(was,resolved(old.get(q.id),d))}))return fail;
 }
 return '';
}
const nativePhoneRule=o=>{const t=orderedPhoneAxis(o?.variants?.[2]?.frameAxis);return t?.keepText===true?t:null};
// This remains a deliberate phone choice for a single ordinary native container.
const nativePhoneCropPage=page=>!!(page.groupMasks?.length||page.nestedClipGroup);
function nativePhoneCropStructure(project,page,frame,ids){
 // Ownership only. Bounds depend on the exact live projection, checked for
 // every confirmation and export, not persisted or guessed during file open.
 if(!hasGroupMaskSchema(project)||page.groupMasks?.length!==1||
    project.pages.some(p=>p.layers.some(n=>n.id!==frame.id&&nativePhoneRule(n))))return false;
 const entry=page.groupMasks[0],nested=page.nestedClipGroup,group=page.groups?.find(g=>g.id===entry.groupId);
 const cropIds=new Set([entry.sourceId,...(group?.members||[])]);
 if(!group||nested&&!(nested.innerId===entry.groupId&&nested.mask?.sourceId))return false;
 if(nested){cropIds.add(nested.leafId);cropIds.add(nested.mask.sourceId)}
 return [...ids].every(id=>!cropIds.has(id))
}
function nativePhoneCropEnvelope(p,bound,lo){
 const named=p.nestedClipGroup?.name||p.groups?.find(g=>g.id===p.groupMasks?.[0]?.groupId)?.name||'组路径蒙版';
 const fail=why=>({reason:'「'+named+'」'+why+'；手机文字未改。'});
 const w=width(2),scenes=websiteScenes(p);
 if(scenes.length!==3||scenes.some((v,i)=>v.d!==i||v.w!==width(i)))return fail('仅支持标准画板');
 try{
  const plans=groupMaskLabWebsiteProjection(p,2,w,boardScene(p,2,w)),top=plans?.at(-1);
  if(!top||p.nestedClipGroup&&(!top.child||plans.length!==2)||top.shadow?.enabled&&top.shadow.alpha>0)
   return fail('需要有效、没有再向外扩展效果的最外层裁切');
  const path=formalPathTools.parse(top.d);
  if(!path.every(c=>['M','L','C','Z'].includes(c.type)))return fail('轮廓边界无法核对');
  // A control-point hull bounds the true clip ink even for curved segments.
  // Nested child ink and its shadow cannot draw outside this last outer clip.
  const points=path.flatMap(c=>c.values.filter((_,i)=>i%2));
  if(!points.length)return fail('轮廓边界无法核对');
  const bottom=Math.max(...points)*top.viewHeight/1000;
  if(!Number.isFinite(bottom)||bound.y-bottom<2*w/lo)
   return fail('和文字靠得太近。请在「仅手机」把文字框往下留一点间距，再试');
  return {owned:new Set(plans.flatMap(q=>[q.source.id,...q.set]))}
 }catch{return fail('在手机上的裁切范围无法核对')}
}
function nativePhoneRows(project,page,frame,rule=null){
 if(frame?.part)return linkedVectorPhoneRows(project,page,frame,rule);
 if(!frame||frame.parent||!frame.contentFrame||frame.color!=='transparent'||frame.locked||project.custom||page.sizes?.[3]||
    frame.responsiveColumn||frame[treeRule]||frame[pairField])return null;
 const clean={...frame,variants:{...frame.variants,2:{...frame.variants?.[2]}}};
 if(rule||frame.variants?.[2]?.frameAxis==='free')delete clean.variants[2].frameAxis;
 if(!treeNative(clean,true)||![frame,...Object.values(frame.variants||{})].every(v=>v.color==null||v.color==='transparent'))return null;
 const rows=page.layers.filter(n=>n.parent===frame.id);
 if(rows.length<2||rows.length>4||rows.some(n=>{const v=treeOrdinaryReadingText(project,n);return n.kind!=='text'||!treeNative(v)||n.locked||typeof v.text!=='string'||
    !v.text.trim()||v.text.length>400||page.layers.some(a=>a.parent===n.id)||Object.values(n.variants||{}).some(q=>Object.hasOwn(q,'link'))||
    v.link!=null&&(!Number.isInteger(v.link)||!project.pages[v.link]||project.pages[v.link]===page)}))return null;
 const ids=new Set([frame.id,...rows.map(n=>n.id)]);
 if(nativePhoneCropPage(page)&&!nativePhoneCropStructure(project,page,frame,ids))return null;
 if(rule?.axis==='column'&&(rule.order.length!==rows.length||rule.order.some(id=>id===frame.id||!ids.has(id))))return null;
 if(page.layers.some(n=>Object.keys(n.variants?.[3]||{}).length)||page.groups?.some(g=>g.members?.some(id=>ids.has(id))))return null;
 if(page.layers.some(n=>groupMaskLabFields(n).some(v=>groupMaskLabEdges(v).some(id=>ids.has(id)))))return null;
 const first=page.layers.indexOf(rows[0]),last=page.layers.indexOf(rows.at(-1));
 if(page.layers.slice(first,last+1).some(n=>!ids.has(n.id)&&[n,...Object.values(n.variants||{})].some(v=>v.link!=null||v.motion||v.tapMotion||v.visitorToggle)))return null;
 return rows
}
function nativePhoneAuthorSlot(o){
 if(o?.part)return dev===2&&scope==='device'&&sel.length===1&&!currentVirtualGroup()&&!bench&&!master&&!partEdit&&!preview&&width(2)===390&&
   visitorDevice(pg(),390)===2?linkedVectorPhoneRows(doc,pg(),o,nativePhoneRule(o)):null;
 if(dev!==2||scope!=='device'||!frameAxisTarget(o)||doc.custom||width(2)!==390||visitorDevice(pg(),390)!==2||
    hasV1LayoutSchema(doc)||treeSideProtectedOutput(doc)||pg().layers.some(n=>n[treeRule]||n[pairField]||n.responsiveColumn)||!nativePhoneRule(o)&&frameAxisMode(rawResolved(o))!=='free')return null;
 return nativePhoneRows(doc,pg(),o,nativePhoneRule(o))
}
function nativePhoneColumnLayout(o,v,w=width(2)){
 const ref=width(2),desktop=rawResolved(o,0).w,cap=o.part?Math.min(desktop,o.variants?.[2]?.w??Infinity):desktop,x=v.x*w/ref,y=v.y*w/ref;
 return {x,y,w:Math.min(cap,w-x-16),cap,gap:12}
}
function nativePhoneTextLayout(o,v,available){
 const q=o.variants?.[2]||{},t=responsiveColumnItem(o,v,2,available);
 return {...t,paragraph:true,h:q.h??t.lh}
}
function nativePhoneVectorItem(o,v,available){
 const base=rawResolved(o,0),q=o.variants?.[2]||{},cap=q.w??base.w,w=Math.min(available,cap),ratio=base.w/base.h;
 return {...v,w,h:w/ratio,cap,ratio}
}
function linkedVectorPhoneSpace(p,frame,rows,rule){
 const ref=width(2),lo=320,hi=websiteScenes(p).find(q=>q.d===2)?.max??0,v=rawResolved(frame,2),
  small=nativePhoneColumnLayout(frame,v,lo),large=nativePhoneColumnLayout(frame,v,hi);
 if(ref!==390||hi<390||small.w<40||v.x<0||v.y<0)return '手机画框空间不足；未修改原排版。';
 const linked=rule?.afterLink&&linkedVectorAfterLink(doc,p,frame,rule.afterLink);
 if(rule?.afterLink&&!linked)return '选择的框后链接不再有效；原稿未改。';
 const sequence=linked?[...rows,linked]:rows;
 let maxHeight=0;
 for(const o of sequence){
  const raw=rawResolved(o,2),q=o.variants?.[2]||{},name='「'+itemName(raw).slice(0,28)+'」';
  if(q.w!=null&&q.w>small.w+.05)return name+'已有手机宽度 '+round(q.w)+' px，320 px 时框内只可用 '+round(small.w)+' px；未缩小。';
  if(o.kind==='image'){
   const r=nativePhoneVectorItem(o,raw,large.w),atPhone=nativePhoneVectorItem(o,raw,nativePhoneColumnLayout(frame,v,ref).w);
   if(![r.w,r.h,r.ratio].every(Number.isFinite)||r.w<=0||r.h<=0||q.h!=null&&Math.abs(q.h-atPhone.h)>.25)
    return name+'的手机图框比例无法保留；未修改原图或覆盖。';
   maxHeight+=r.h
  }else{
   const r=nativePhoneTextLayout(o,raw,small.w);
   if(![r.size,r.lh,r.w,r.h].every(Number.isFinite)||r.size<4||r.lh<r.size||r.w<=0)
    return name+'的手机字号、行高或行宽无效；未修改原排版。';
   maxHeight+=Math.max(r.h,paragraphHeight(r))
  }
 }
 maxHeight+=(sequence.length-1)*small.gap;
 const bound={x:v.x,y:v.y+(rule?.insetTop??0),w:Math.min(small.cap*ref/lo,ref-v.x),h:maxHeight*ref/lo},
  family=new Set([frame.id,...sequence.map(n=>n.id)]);
 if(bound.y+bound.h>designHeight(p,2)+.05)return '手机内容超过画板高度；请在本页留足空间后试排。';
 composePage(p,2);
 for(const o of p.layers){
  if(family.has(o.id))continue;const q=resolved(o,2);
  if(q.hidden||q.opacity===0)continue;
  if(q.rotation||q.shadow||q.stroke||q.motion||q.tapMotion||q.visitorToggle||q.responsiveLayout||nativePhoneRule(o)||
     paintList(q).some(a=>a.enabled)||columnIntersects(bound,q))return '会碰到或无法核对框外「'+itemName(q).slice(0,28)+'」；保持原位置，可先在此页给内容留空间。'
 }
 return ''
}
function nativePhoneColumnProjection(p,o,v,d){
 const rule=d===2&&nativePhoneRule(o);if(rule?.axis!=='column')return null;
 const a=nativePhoneColumnLayout(o,v);if(a.w<40||!nativePhoneRows(doc,p,o,rule))return {...v,flow:false,frameAxis:'free',phoneReadOrder:undefined};
 return {...v,w:a.w,flow:true,frameAxis:'column',stackGap:a.gap,treeInlinePadding:0,treeBlockPadding:0,
    responsiveLayout:rule,phoneNativeColumn:true,phoneNativeVector:!!o.part,phoneNativeTop:rule.insetTop,phoneReadOrder:rule.order}
}
// Prove a conservative envelope for all ordinary phone widths. Outside content
// retains its legacy proportional projection; the native column keeps its text in pixels.
// The normal native player can safely coexist with a phone reading frame
// only for independently positioned, ordinary one-line text. Check the target
// while shown too; hiding it is not proof that its box is safe.
function nativePhoneDisclosureProof(p,family,bound){
 const authorized=new Set(),fail=(o,why)=>({authorized,error:'「'+itemName(o).slice(0,28)+'」'+why+'；手机排列未改。'});
 const configured=p.layers.filter(o=>[o,...Object.values(o.variants||{})].some(v=>v?.visitorToggle));
 if(!configured.length||!hasOrdinaryGallery(doc)||p!==doc.pages[0])return {authorized,error:''};
 const views=websiteScenes(p);
 if(views.length!==3||views.some((v,i)=>v.d!==i||v.w!==width(i)))
  return fail(configured[0],'的交互需要标准画布范围');
 const clean=o=>{
  const {visitorToggle:_,...plain}=o;
  if(plain.variants)plain.variants=Object.fromEntries(Object.entries(plain.variants).map(([d,{visitorToggle:ignored,...v}])=>[d,v]));
  return !plain.parent&&!plain.locked&&plain.link==null&&v1SiteFlatLeaf(doc,p,plain)
 };
 const size=v=>{
  if(v.kind!=='text')return v;
  const ink=pointGeometry({...v,pointFit:true,paragraph:false});
  return {...v,w:Math.max(v.w,ink.w),h:Math.max(v.h,ink.h)}
 };
 const grow=(v,k)=>({x:v.x-k,y:v.y-k,w:v.w+k*2,h:v.h+k*2});
 const valid=(v,w,h,pad)=>[v.x,v.y,v.w,v.h,v.size,v.lh].every(Number.isFinite)&&
  v.x>=pad&&v.y>=pad&&v.w>0&&v.h>0&&v.x+v.w+pad<=w+.05&&v.y+v.h+pad<=h+.05&&
  v.opacity===100&&v.pointFit===true&&!v.paragraph&&!/[\r\n]/.test(v.text)&&v.link==null&&
  /^arial$/i.test(v.font||'Arial')&&v.size>0&&v.lh>=v.size;
 for(const {d,w} of views){
  const low=d===0?views[1].max+1:d===1?views[2].max+1:320,
   pad=Math.ceil(8*w/low),h=heightFor(p,d,w);
  composePage(p,d,undefined,w);
  const scene=boardScene(p,d,w),runtime=tapPlan(p,d,w).visibility,
   all=new Map(scene.map(o=>[o.id,size(resolved(o,d,w))]));
  for(const o of configured){
   const v=resolved(o,d,w),m=v.visitorToggle;
   if(!m)continue;
   const to=p.layers.find(n=>n.id===m.targets?.[0]),rule=runtime.sources.get(o.id);
   if(!validVisitorVisibility(m)||Object.keys(m).sort().join(',')!=='initial,targets'||m.targets.length!==1||
      family.has(o.id)||!to||family.has(to.id)||!clean(o)||!clean(to)||!rule||rule.targets.length!==1||rule.targets[0].o!==to)
    return fail(o,'只能切换同页画框外一个普通文字图层');
   for(const row of [o,to]){
    const box=all.get(row.id);
    if(!box||!valid(box,w,h,pad))return fail(row,'的'+deviceNames[d]+'位置或真实可见文字超出可核对的范围');
    const around=grow(box,pad);
    if(d===2&&columnIntersects(bound,around))return fail(row,'在手机会覆盖已确认的阅读画框');
    for(const other of scene){
     if(other===row||d===2&&family.has(other.id))continue;
     const r=all.get(other.id);
     if(r.hidden||r.opacity===0)continue;
     if([r.x,r.y,r.w,r.h].some(q=>!Number.isFinite(q))||r.rotation||r.shadow||r.stroke||r.motion||r.tapMotion||
        paintList(r).some(a=>a.enabled)||columnIntersects(around,r))
      return fail(row,'在'+deviceNames[d]+'会覆盖或无法核对「'+itemName(other).slice(0,24)+'」');
    }
   }
   if(d===2)authorized.add(o.id)
  }
 }
 composePage(p,2,undefined,width(2));
 return {authorized,error:''}
}
function nativePhoneSpace(p,frame,rows,rule=nativePhoneRule(frame)){
 if(frame.part)return linkedVectorPhoneSpace(p,frame,rows,rule);
 const ref=width(2),v=rawResolved(frame,2),lo=320;
 const loBox=nativePhoneColumnLayout(frame,v,lo);
 const fail='手机画框空间不足；原来的位置和字号未改。';
 if(ref!==390||loBox.w<40||v.x<0||v.y<0)return fail;
 let maxHeight=0;
 for(const o of rows){
  const q=o.variants?.[2]||{},r=nativePhoneTextLayout(o,rawResolved(o,2),loBox.w);
  if(![r.size,r.lh,r.w,r.h].every(Number.isFinite)||r.size<4||r.lh<1||r.w<1||
     Number.isFinite(q.w)&&q.w>loBox.w+.05)return '「'+itemName(o).slice(0,28)+'」的手机行宽放不进画框；原稿未改。';
  maxHeight+=Math.max(r.h,paragraphHeight(r));
 }
 maxHeight+=(rows.length-1)*loBox.gap;
 const bound={x:v.x,y:v.y+(rule?.insetTop??0),w:Math.min(loBox.cap*ref/lo,ref-v.x),h:maxHeight*ref/lo},family=new Set([frame.id,...rows.map(n=>n.id)]);
 composePage(p,2);const H=heightFor(p,2);
 if(bound.y+bound.h>H+.05)return fail;
 const crop=nativePhoneCropPage(p)?nativePhoneCropEnvelope(p,bound,lo):null;if(crop?.reason)return crop.reason;
 const disclosure=nativePhoneDisclosureProof(p,family,bound);if(disclosure.error)return disclosure.error;
 for(const o of p.layers){
  if(family.has(o.id)||crop?.owned.has(o.id))continue;const other=resolved(o,2);
  if(other.hidden||other.opacity===0)continue;
  if(other.rotation||other.shadow||other.stroke||other.motion||other.tapMotion||other.visitorToggle&&!disclosure.authorized.has(o.id)||
     paintList(other).some(a=>a.enabled)||columnIntersects(bound,other))return '会碰到或无法核对「'+itemName(o).slice(0,28)+'」；手机排列未改。';
 }
 return ''
}
function planNativePhoneColumn(o,rows,explicit=null,afterLink=null){
 const p=pg();composePage(p,2);
 const before=new Map(p.layers.map(n=>[n.id,resolved(n,2)])),sorted=rows.slice().sort((a,b)=>before.get(a.id).y-before.get(b.id).y);
 const chosen=nativePhoneRule(o),positions=sorted.map(n=>before.get(n.id));
 if(!explicit&&o.part)return {needsOrder:true};
 if(!chosen&&!explicit&&(Math.max(...positions.map(n=>n.x))-Math.min(...positions.map(n=>n.x))>6||
    positions.some((n,i)=>i>0&&n.y<positions[i-1].y+positions[i-1].h-.05)))
   return {needsOrder:true};
 if(explicit&&(!Array.isArray(explicit)||new Set(explicit).size!==rows.length||explicit.length!==rows.length||!rows.every(n=>explicit.includes(n.id))))
  return {reason:'所选文字已变化。重新选择这个框的阅读顺序。原稿未改。'};
 // The free frame can begin above its real content. Only the explicitly ordered mode
 // keeps this first existing text top; the author chooses order, not a new position.
 const top=explicit?Math.max(0,round(Math.min(...positions.map(n=>n.y))-rawResolved(o,2).y)):chosen?.insetTop;
 if(top!=null&&(!Number.isFinite(top)||top>6000))return {reason:'无法保留原手机文字起点。原稿未改。'};
 if(afterLink&&(!o.part||top==null||!linkedVectorAfterLink(doc,p,o,afterLink)))return {reason:'选择的框外链接已经变化；未移动任何对象。'};
 const rule={axis:'column',order:explicit||chosen?.order||sorted.map(n=>n.id),keepText:true,...(top==null?{}:{insetTop:top}),...(afterLink?{afterLink}:{})},
  reason=nativePhoneSpace(p,o,rows,rule);
 if(reason)return {reason};
 const copy=structuredClone(p),frame=copy.layers.find(n=>n.id===o.id);
 ((frame.variants??={})[2]??={}).frameAxis=rule;composePage(copy,2);
 const ids=new Set([o.id,...rule.order,...(rule.afterLink?[rule.afterLink]:[])]);
 for(const n of copy.layers){if(ids.has(n.id))continue;const a=before.get(n.id),b=resolved(n,2);
  if(['x','y','w','h','hidden','link'].some(k=>a[k]!==b[k]))return {reason:'会影响框外「'+itemName(n).slice(0,28)+'」；手机排列未改。'}
 }
 return {rule}
}
let nativePhoneOrderDraft=null;
function liveNativePhoneOrder(o=one()){
 const j=nativePhoneOrderDraft;
 return j?.owner===doc&&j.page===pg()&&j.frame===o&&j.rev===rev&&scope==='device'&&dev===2&&!preview&&!editing&&nativePhoneAuthorSlot(o)?j:null;
}
function syncNativePhoneOrder(){if(nativePhoneOrderDraft&&!liveNativePhoneOrder())nativePhoneOrderDraft=null}
function nativePhoneOrderStart(o,rows){
 const active=o.part&&nativePhoneRule(o);
 nativePhoneOrderDraft={owner:doc,page:pg(),frame:o,rev,ids:rows.map(n=>n.id),order:active?.order.slice()??[],afterLink:active?.afterLink??null};render();
 $('#right .nativePhoneOrder [data-a^="nativePhonePick:"]')?.focus();
}
function nativePhoneOrderMarkup(o){
 const j=liveNativePhoneOrder(o);if(!j)return '';
 const rows=nativePhoneAuthorSlot(o),full=j.order.length===rows.length;
 const problem=full?planNativePhoneColumn(o,rows,j.order,j.afterLink).reason:'';
 const label=rows.map(n=>itemName(o.part?rawResolved(n,2):n)),list=rows.map((n,i)=>{
  const k=j.order.indexOf(n.id),name=label.filter(x=>x===label[i]).length>1?label[i]+' · 图层 '+(i+1):label[i];
  return '<li>'+B('nativePhonePick:'+n.id,'','<span class="phoneOrderRank">'+(k>=0?(k+1):'○')+'</span><span>'+esc(name)+'</span>',
   'phoneOrderChoice'+(k>=0?' on':''),(k>=0?'第 '+(k+1)+' 项，取消该项':'选为第 '+(j.order.length+1)+' 项')+' · '+name,
   'aria-pressed="'+(k>=0)+'"'+(full&&k<0?' disabled':''))+'</li>';
 }).join('');
 const candidates=o.part?j.page.layers.filter(n=>Number.isInteger(n.link)&&linkedVectorAfterLink(doc,j.page,o,n.id)):[];
 const after=candidates.length?'<p>框外站内链接（可选）</p><small>只移动选中的链接在手机上的显示；不移入部件、不改目标。</small><div class="taskLine">'+candidates.map(n=>
  B('nativePhoneAfter:'+n.id,'link-2','随此框之后 · '+esc(itemName(n)),j.afterLink===n.id?'subaction on':'subaction',
   '随此框之后 · '+itemName(n),'aria-pressed="'+(j.afterLink===n.id)+'"')).join('')+'</div>':'';
 return '<div class="nativePhoneOrder"><p>手机 · 桌面和平板不改</p><small>'+(o.part?'按阅读顺序点选当前实例的矢量与文字。图按原比例，文字按本处字号；框外不参加。':'按阅读顺序点选文字，可再点一次取消。保留最靠上的文字起点。')+'</small>'+
  '<ol aria-label="选择手机阅读顺序">'+list+'</ol>'+after+(problem?'<p class="hint" role="status">'+esc(problem)+'</p>':'')+
  div('taskLine',B('nativePhoneOrderCancel','','取消','quiet')+B('nativePhoneOrderPreview','','试排手机顺序','primary','',full&&!problem?'':'disabled'))+'</div>';
}
function nativePhoneOrderPick(key,el){
 const j=liveNativePhoneOrder(),rows=j&&nativePhoneAuthorSlot(j.frame);
 if(!j||!el?.isConnected||!el.closest('#right .nativePhoneOrder')||!rows?.some(o=>o.id===key))return;
 const i=j.order.indexOf(key);if(i>=0)j.order.splice(i,1);else if(j.order.length<rows.length)j.order.push(key);
 render();$('#right .nativePhoneOrder [data-a="nativePhonePick:'+CSS.escape(key)+'"]')?.focus();
}
function nativePhoneOrderAfter(key,el){
 const j=liveNativePhoneOrder();if(!j?.frame.part||!el?.isConnected||!el.closest('#right .nativePhoneOrder')||
  !linkedVectorAfterLink(doc,j.page,j.frame,key))return;
 j.afterLink=j.afterLink===key?null:key;render();$('#right [data-a="nativePhoneAfter:'+CSS.escape(key)+'"]')?.focus();
}
function cancelNativePhoneOrder(){if(!liveNativePhoneOrder())return;nativePhoneOrderDraft=null;render();
 $('#right [data-a="flow:stack"]')?.focus({preventScroll:true});
}
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!modal.open&&liveNativePhoneOrder()&&!currentColumnTrial()){
  e.preventDefault();e.stopImmediatePropagation();cancelNativePhoneOrder();
 }
},true);
function reviewNativePhoneOrder(el){
 const j=liveNativePhoneOrder(),rows=j&&nativePhoneAuthorSlot(j.frame);
 if(!j||!el?.isConnected||!el.closest('#right .nativePhoneOrder')||j.order.length!==rows.length)return;
 const plan=planNativePhoneColumn(j.frame,rows,j.order,j.afterLink);if(!plan.rule){render();return}
 const previewPage=structuredClone(j.page),frame=previewPage.layers.find(n=>n.id===j.frame.id);
 ((frame.variants??={})[2]??={}).frameAxis=clone(plan.rule);
 nativePhoneOrderDraft=null;
 columnPreparation={owner:j.owner,page:j.page,frame:j.frame,rev:j.rev,device:2,phoneNative:j,plan:{...plan,previewPage},
  view:{device:2,pair:compare?duo.slice():null,cameras:new Map(),singles:new Map()}};
 if(j.frame.part)j.vector=true;
 render();$('#right [data-a="nativePhoneOrderBack"]')?.focus({preventScroll:true});
}
function nativePhoneOrderTrialPanel(j){
 const known=j.plan.rule.order.map(id=>j.page.layers.find(o=>o.id===id)).map(n=>j.phoneNative.vector?rawResolved(n,2):n),after=j.plan.rule.afterLink&&linkedVectorAfterLink(doc,j.page,j.frame,j.plan.rule.afterLink);
 const upgraded=j.owner.pages.some(p=>p.layers.some(n=>nativePhoneRule(n)));
 return group('内容排列',div('columnReview nativePhoneOrder','<strong>手机阅读顺序 · 桌面和平板不改</strong>'+
  '<ol>'+known.map((n,i)=>'<li>'+(i+1)+' · '+esc(itemName(n))+'</li>').join('')+'</ol>'+
   (after?'<p class="hint">框后同页自由链接：'+esc(itemName(after))+'，目的页不改。</p>':'')+
  '<p class="hint">'+esc(j.phoneError||(upgraded?'只应用到手机。':'首次启用会另存为新版本，保留原稿。'))+'</p>'+
  div('taskLine',B('nativePhoneOrderBack','arrow-left','返回改顺序','subaction','',''+(columnPending?'disabled':''))))+
  div('taskLine',B('columnCancel','','取消','quiet','',''+(columnPending?'disabled':''))+
   B('nativePhoneOrderApply','file-plus',upgraded?'应用手机顺序':'在副本中启用','primary','',''+(columnPending?'disabled':''))));
}
function returnNativePhoneOrder(el){
 const j=currentColumnTrial();if(columnPending||!j?.phoneNative||!el?.closest('#right .columnReview'))return;
 columnPreparation=null;nativePhoneOrderDraft=j.phoneNative;render();$('#right .nativePhoneOrder [data-a^="nativePhonePick:"]')?.focus();
}
async function applyNativePhoneOrder(el){
 const j=currentColumnTrial();if(columnPending||!j?.phoneNative||!el?.isConnected||!el.closest('#right')||one()!==j.frame)return;
 const p=j.page,o=j.frame,stay=()=>currentColumnTrial()===j&&one()===o;
 const native=nativePhoneAuthorSlot(o),plan=native&&planNativePhoneColumn(o,native,j.plan.rule.order,j.plan.rule.afterLink);
 if(!plan?.rule||!sameField(plan.rule,j.plan.rule)){j.phoneError=plan?.reason||'图层或位置已变，原稿未改。';render();return}
 if(j.owner.pages.some(p=>p.layers.some(n=>nativePhoneRule(n)))){
  if(o.part&&sameField(nativePhoneRule(o),plan.rule)){cancelResponsiveColumn();return}
  columnPreparation=null;change(()=>setPhoneColumnAxis(doc,p.id,o.id,plan.rule));return;
 }
 columnPending=true;render();let before,copy;
 try{
  before=snapshot();before.doc.id=id();before.doc.name=j.owner.name.slice(0,38)+' · 手机排列副本';before.doc.time=Date.now();delete before.doc.template;
  copy=clone(before.doc);setPhoneColumnAxis(copy,p.id,o.id,plan.rule);validate(copy);
  if(new Blob([JSON.stringify(copy)]).size>80000000)throw Error('WCP size');await storage('add',copy);
 }catch{columnPending=false;if(stay()){j.phoneError='未能建立副本。原稿未改。';render()}return}
 const keep=stay();columnPending=false;columnPreparation=null;
 if(!keep)return notice('手机排列副本已保存，原稿未改。');
 recoverySession=null;doc=copy;beginRecovery(copy);past=[before];future=[];rev=++savedRev;dirty=false;
 clearPointTypeRun();rememberSavedEditorPage(copy.id,p.id);render();notice('已在副本中应用手机阅读顺序。');
}
function firstPhoneColumnPlan(o){
 const page=pg(),q=o?.variants?.[2];
 // Old columns / previously chosen modes and unrelated layouts keep their behavior.
 if(dev!==2||scope!=='device'||compare||!o||o.parent||!o.contentFrame||o.color!=='transparent'||
    (doc.schema!=='webcraft-study-1'&&!(doc.schema===frameAxisSchema&&doc.frameAxisBase==='webcraft-study-1'))||
    page.groupMasks?.length||page.nestedClipGroup||o.part||o.style||o.own||o.responsiveColumn||o[treeRule]||
    hasFrameAxis(o)||o.flow||q&&Object.hasOwn(q,'flow'))return null;
 const children=page.layers.filter(n=>n.parent===o.id);
 const eligible=n=>n.kind==='text'&&treeNative(n)&&!n.locked&&n.staticBoard==null&&
  !page.layers.some(a=>a.parent===n.id)&&!Object.values(n.variants||{}).some(v=>Object.hasOwn(v,'link'))&&
  (n.link==null||Number.isInteger(n.link)&&doc.pages[n.link]&&doc.pages[n.link]!==page);
 // This only fixes the observed, locally authored simple text+real-return workflow.
 if(children.length<2||children.length>4||children.filter(n=>n.link!=null).length!==1||children.some(n=>!eligible(n)))return null;
 const ids=new Set([o.id,...children.map(n=>n.id)]);
 if(page.groups?.some(g=>g.members.some(key=>ids.has(key)))||
    page.layers.some(n=>groupMaskLabFields(n).some(v=>groupMaskLabEdges(v).some(x=>ids.has(x)))))return null;
 composePage(page,2);const visible=children.map(n=>({n,v:resolved(n,2)})),physical=children.map(n=>n.id);
 const order=visible.slice().sort((a,b)=>a.v.y-b.v.y);
 const unsure='手机原顺序无法确认：文字位置交叠，或不在同一列。已保留自由排版；先原位调整文字顺序。';
 if(visible.some(({v})=>v.hidden||v.rotation||![v.x,v.y,v.w,v.h].every(Number.isFinite)||v.w<1||v.h<1)||
    Math.max(...visible.map(({v})=>v.x))-Math.min(...visible.map(({v})=>v.x))>6||
    order.some((a,i)=>i>0&&a.v.y<order[i-1].v.y+order[i-1].v.h-.05))return {reason:unsure};
 const axis={axis:'column',order:order.map(({n})=>n.id)};
 if(sameField(axis.order,physical))return null;
 // Prove this one actual device will retain other objects and not add overlap.
 const snapshot={...page,layers:page.layers.map(n=>n===o?{...n,variants:{...n.variants,2:{...q,frameAxis:axis}}}:{...n})};
 const before=new Map(page.layers.map(n=>[n.id,resolved(n,2)]));
 composePage(snapshot,2);const after=new Map(snapshot.layers.map(n=>[n.id,resolved(n,2)]));
 for(const foreign of page.layers.filter(n=>!ids.has(n.id))){
  const p=before.get(foreign.id),q=after.get(foreign.id);
  if(['x','y','w','h','hidden','link','source','fit','focus','focusY'].some(k=>p[k]!==q[k])||
     children.some(n=>!columnIntersects(before.get(n.id),p)&&columnIntersects(after.get(n.id),q)))
   return {reason:'新排列会碰到「'+itemName(foreign).slice(0,32)+'」。已保留手机自由排版。'}
 }
 const W=width(2),H=heightFor(snapshot,2),outside=children.some(n=>{
  const r=after.get(n.id);return !r||r.x<-.05||r.y<-.05||r.x+r.w>W+.05||r.y+r.h>H+.05
 });
 return outside?{reason:'文字会超出手机画板。已保留自由排版。'}:{axis}
}
let firstPhoneColumnFork=null;
function setPhoneColumnAxis(project,pageId,frameId,axis){
 const frame=project.pages.find(p=>p.id===pageId)?.layers.find(n=>n.id===frameId);
 if(!frame||!orderedPhoneAxis(axis))throw Error('画框已变化');
 (((frame.variants??={})[2]??={}).frameAxis)=clone(axis);
 stampFrameAxisSchema(project)
}
function offerFirstPhoneColumn(o,plan){
 const owner=doc,page=pg(),revision=rev,stay=()=>doc===owner&&pg()===page&&one()===o&&rev===revision&&scope==='device'&&dev===2;
 const id0=page.id,id1=o.id;
 if(owner.pages.some(p=>p.layers.some(n=>orderedPhoneAxis(n.variants?.[2]?.frameAxis))))
  return change(()=>setPhoneColumnAxis(doc,id0,id1,plan.axis));
 const job=firstPhoneColumnFork={pending:false};
 dialog(dialogHead('保留手机阅读顺序')+'<form class="prompt firstPhoneColumnFork"><p>按当前画布从上到下竖排。只改手机的内容排列，不改图层叠放、桌面或平板。新版副本保留原稿。</p><p role="status" hidden></p><footer>'+
  B('cancel','','取消')+'<button type="submit" class="primary">在副本中启用</button></footer></form>');
 const form=$('form.firstPhoneColumnFork',modal),status=$('[role=status]',form);$('[data-a=cancel]',form)?.focus({preventScroll:true});
 form.onsubmit=async e=>{
  e.preventDefault();if(job.pending||!stay()||firstPhoneColumnFork!==job)return;
  const fresh=firstPhoneColumnPlan(o);
  if(!fresh?.axis||!sameField(fresh.axis,plan.axis)){status.hidden=false;status.textContent='图层或位置已变化，请取消后重试。';return}
  job.pending=true;const buttons=$$('button',form);buttons.forEach(b=>b.disabled=true);
  let before,copy;
  try{
   before=snapshot();before.doc.id=id();before.doc.name=owner.name.slice(0,38)+' · 手机排列副本';before.doc.time=Date.now();delete before.doc.template;
   copy=clone(before.doc);setPhoneColumnAxis(copy,id0,id1,plan.axis);validate(copy);
   if(new Blob([JSON.stringify(copy)]).size>80000000)throw Error('WCP size');await storage('add',copy)
  }catch{job.pending=false;buttons.forEach(b=>b.disabled=false);status.hidden=false;status.textContent='未能建立副本。原稿未改，可以重试或取消。';return}
  job.pending=false;firstPhoneColumnFork=null;
  if(!stay()){if(form.isConnected&&modal.open)modal.close();return notice('手机排列副本已保存，原稿未改。')}
  modal.close();recoverySession=null;doc=copy;beginRecovery(copy);past=[before];future=[];rev=++savedRev;dirty=false;
  clearPointTypeRun();rememberSavedEditorPage(copy.id,id0);render();notice('已在副本中保留手机阅读顺序。')
 }
}
modal.addEventListener('cancel',e=>{if(firstPhoneColumnFork?.pending)e.preventDefault()});
function chooseFrameAxis(o,key){
 const chosen=key==='stack'?'column':key;
 if(!validFrameAxis(chosen)||!o||o.kind!=='frame'||o.locked||resolved(o).hidden||currentVirtualGroup())return;
 if(chosen!=='free'&&photoSourcePartRoot(o))return notice('共用原图部件目前保持自由画框，未切换排列。');
 if(o.part&&linkedVectorPhoneRows(doc,pg(),o,nativePhoneRule(o))){
  const rows=nativePhoneAuthorSlot(o);if(!rows)return notice('在「仅手机」为此处调整阅读顺序。');
  if(chosen==='column')return nativePhoneOrderStart(o,rows);
  if(chosen==='free'&&nativePhoneRule(o))return change(()=>{o.variants[2].frameAxis='free'});
  return
 }
 const linked=linkedFrameAxisSelection(o), sc=frameAxisTarget(o),inherited=scope==='all',active=sc&&inherited?sharedFrameAxis(o):frameAxisMode(rawResolved(o));
 if(active===chosen)return;
 if(nativePhoneRule(o)&&!(sc&&!inherited&&dev===2))return notice('请先在「仅手机」恢复自由排版，再改这个框的共用主轴。');
 if(sc&&!inherited&&dev===2){
  const native=nativePhoneAuthorSlot(o),policy=nativePhoneRule(o);
  if((native||policy)&&['free','column'].includes(chosen)){
   if(chosen==='free'&&policy)return change(()=>{o.variants[2].frameAxis='free'});
   if(native&&chosen==='column'){
         if(nativePhoneCropPage(pg()))return nativePhoneOrderStart(o,native);
    const result=planNativePhoneColumn(o,native);if(result.needsOrder)return nativePhoneOrderStart(o,native);
     if(result.reason)return notice(result.reason,6500);
    return change(()=>setPhoneColumnAxis(doc,pg().id,o.id,result.rule))
   }
  }
  const ordered=orderedPhoneAxis(o.variants?.[2]?.frameAxis);
  if(ordered)return change(()=>{o.variants[2].frameAxis={...ordered,axis:chosen}});
  if(chosen==='column'&&active==='free'){
   const first=firstPhoneColumnPlan(o);if(first?.reason)return notice(first.reason);if(first?.axis)return offerFirstPhoneColumn(o,first)
  }
 }
 if(!linked&&sc&&!inherited&&chosen==='column'&&active==='free'){
  const plan=planMeasuredVertical(o);
  if(plan?.reason)return notice(plan.reason);
  if(plan?.measured){change(()=>{
    const q=((o.variants??={})[dev]??={});
    if(hasFrameAxis(o))q.frameAxis='column';else q.flow=true;
    q.flowMeasuredText=true;stampMeasuredFlowSchema()
   });return}
 }
 if(linked){
  const problem=linkedFrameAxisPlan(o,linked,chosen);if(problem)return notice(problem);
  change(()=>{((o.variants??={})[dev]??={}).frameAxis=chosen;stampFrameAxisSchema()});
 }else if(!sc){
  if(chosen==='row'||hasFrameAxis(o))return notice(o.part?'请在本页的单一设备调整关联画框排列。':'横排在有真实子项的普通画框中使用');
  change(()=>write(o,'flow',chosen==='column'));
 }else{
  const useAxis=chosen==='row'||hasFrameAxis(o);
  change(()=>{
   // The existing top scope is the only write scope. Writing the shared
   // intent must not erase a legacy or new explicit device mode.
   const target=inherited?o:((o.variants??={})[dev]??={});
   if(useAxis){target.frameAxis=chosen;stampFrameAxisSchema()}
   else target.flow=chosen==='column';
   if(!inherited&&chosen!=='column')delete target.flowMeasuredText;
  });
 }
 if(chosen==='column'&&active!=='column'){lessonAck('compose');lessonAckPhoto(o)}
}
function siteCommands(a,k,el){
 if(partEdit&&['home','leaveBench','file','preview','saveTemplate','export','backup','newStyle','reuse','enterBench','open','makePart','pageCopy','recordKit'].includes(a)){notice('应用或取消原版后返回网页');return true}
 if(a==='pickSide'){openReferencePicker(el,+k);return true}
 if(a==='foldTree'){if(foldedParents.has(k))foldedParents.delete(k);else foldedParents.add(k);render();return true}
 if(a==='commitPart'||a==='cancelPart'){leavePart(a==='commitPart');return true}
 if(a==='openPart'){editPart(one(),el);return true}
 if(a==='restoreLook'){change(()=>restoreLook(one(),k));return true}
 if(a==='followInstanceY'){applyInstanceYFollow(k);return true}
 if(a==='glassPart'){placeLinked(glassComponent(),true);return true}
 if(a==='aquaPillPart'){placeLinked(aquaButtonComponent(true),'aquaPill');return true}
 if(a==='aquaRectPart'){placeLinked(aquaButtonComponent(false),'aquaRect');return true}
 if(a==='pearlPillPart'){placeLinked(pearlButtonComponent(true),'pearlPill');return true}
 if(a==='pearlRectPart'){placeLinked(pearlButtonComponent(false),'pearlRect');return true}
 if(a==='aeroPanelPart'){placeLinked(aeroPanelComponent(),'aeroPanel');return true}
 if(a==='aeroWorkCardPart'){placeLinked(aeroWorkCardComponent(),'aeroWorkCard');return true}
 if(a==='applyStylePreset'){applyStylePreset(k);return true}
 if(a==='savePersonalStylePreset'){saveCurrentStylePreset();return true}
 if(a==='deletePersonalStylePreset'){deletePersonalStylePreset(k);return true}
 if(a==='replacePartImage'){if(photoAssetRecord(one()))return notice('此图使用共用原图。请在普通页面使用「换共用图」。'),true;if(linkedVectorModel(one()))return notice('可编辑矢量请使用编辑原版，未替换。'),true;sourceId='part-'+one().part;$('#picture').click();return true}
 switch(a){
 case 'lib':library(k);return true; case 'closeTemplateFork':cancelPersonalTemplate();return true;
 case 'pickSite':{const t=templateOptions[k];if(t?.template)openPersonalTemplate(t,k);else if(t)launch(t);return true}
 case 'saveTemplate':{if(hasV1LayoutSchema(doc)){notice('响应排版副本请使用可编辑工程保存，暂不存为模板。');return true}const copy=clone(doc);copy.name+=' · 模板';copy.id=id();copy.template=true;copy.time=Date.now();storage('put',copy).then(()=>notice('已保存到个人模板 · 在「版式与模板」查看'),()=>notice('保存失败'));return true}
 case 'enterBench':if(!bench)enterBench();else recordKit();return true;
 case 'leaveBench':bench=false;endLesson();stageReset();sel=[];break;
 case 'recordKit':recordKit();return true;
 case 'theme':{let [,a,b,c]=palette[k];const before=snapshot();push(before);for(const o of items()){if(o.role==='panel')o.color=b;if(o.role==='heading'){o.bg=a;o.color=k==='2'?'#ffffff':c}if(o.role==='body')o.color=c;if(o.role==='button')o.bg=c}recordRecovery(before);break}
 case 'installCard':installCard();return true;
 case 'autoStyle':change(()=>doc.defaults=!doc.defaults);return true;
 case 'linkedPage':linkedPage();return true;
 case 'pauseTour':paused=!paused;break;
 case 'quitTour':case 'skipTour':endLesson();break;
 case 'background':if(master)master='';special='';sel=[];lessonPaperOpened();break;
 case 'pageColor':pageTint(k);return true;
 
 case 'details':
  if(k==='motion'&&el?.closest('#right .workShellInteraction')){foldWorkShellMotion(openDetail!==k);return true}
  openDetail=openDetail===k?'':k;break;
 case 'combine':proTabs=['type','look'];break;
 case 'restorePanel':floating=false;fold=false;panelSize=null;fxPos=null;proTabs=[special].filter(Boolean);break;
 case 'ruler':rulers=!rulers;break;
 case 'snapping':snapping=!snapping;break;
 case 'customOutput':if(canExportCustom())change(()=>{if(doc.customOutputPaused)delete doc.customOutputPaused;else doc.customOutputPaused=true});return true;
 case 'custom':if(treeSideProtectedOutput()){notice('侧栏三窗口当前只编辑标准设备。可用访客预览检查自定义宽度。');return true}promptText('编辑独立自定义版式 · 320 至 2400 px',String(doc.custom||1100),s=>{if(!Number.isFinite(+s)||+s<320||+s>2400)return notice('请输入 320 至 2400');const w=Math.round(+s),fixed=[0,1,2].find(d=>width(d)===w);if(fixed!==undefined)return device(fixed);const before=snapshot();push(before);doc.custom=w;recordRecovery(before);device(3)});return true;
 case 'nativePhonePick':nativePhoneOrderPick(k,el);return true;
 case 'nativePhoneAfter':nativePhoneOrderAfter(k,el);return true;
 case 'nativePhoneOrderCancel':cancelNativePhoneOrder();return true;
 case 'nativePhoneOrderPreview':reviewNativePhoneOrder(el);return true;
 case 'nativePhoneOrderBack':returnNativePhoneOrder(el);return true;
 case 'nativePhoneOrderApply':applyNativePhoneOrder(el);return true;
 case 'flow':chooseFrameAxis(one(),k);return true
 case 'copyMaterial':copyMaterial();return true;
 case 'pasteMaterial':pasteMaterial();return true;
 case 'reuse':{const o=one(),part=editorialPartIneligible(o)?B('makePart','copy','创建部件原版<small>随工程保留</small>','menuAction editorialPartBlocked',editorialPartSaveNote,'disabled'):menu('makePart','copy',o.kind==='image'?'转为智能对象':'创建部件原版');
  popup(el,(o.style?menu('master:'+o.style,'link','编辑样式原版'):sharedStyleCreateEntry())+part+(deviceOnlyRoot(o)?'':menu('duplicate','copy-plus',selectionDuplicateLabel('独立复制')))+materialMenuItems(o),true);return true}
 case 'makePart':{const vector=vectorPartCreationCandidate(one());if(vector){
  if(scope!=='all'||compare)return notice('创建可编辑矢量部件须在普通编辑的「所有屏幕」进行。'),true;
  return offerOrderedUnitPart(one(),true),true
 }const use=orderedUnitReuseIntent(doc,pg(),one());if(use){
  if(scope!=='all'||compare)return notice('创建部件原版须在普通编辑的「所有屏幕」进行。'),true;
  if(use.reason)return notice(use.reason),true;
  return offerOrderedUnitPart(use.unit.f),true
 }if(groupSelection().some(editorialPartIneligible))return notice(editorialPartSaveNote),true;if(groupSelection().some(o=>o.responsiveColumn)){notice('随排版画框暂不转为共享部件；可继续编辑原框。');return true}if(groupSelection().some(o=>photoLinkOf(o)||photoAssetRecord(o))){const eligible=sharedPhotoPartIntent(one());if(eligible)return offerSharedPhotoPart(eligible),true;notice('此选区暂不能建立保持共用原图的部件。请在「所有屏幕」选含一张静态共用 PNG 和普通文字的自由画框；原关联未改。');return true}if(groupSelection().some(hasMeasuredFlow))return notice('试排过的正文画框不转为共享原版。'),true;if(groupSelection().some(hasSvgCompound))return notice('已编辑矢量暂不创建共享部件。'),true;if(groupSelection().some(hasFrameAxis))return notice('横纵布局画框暂不转为关联原版。');if(groupSelection().some(hasStackGaps)){notice('请先恢复各设备的自动项间距，再创建部件原版。');return true}if(groupSelection().some(hasPathOverrides)){notice('叠加的端别轮廓不能转为共用部件');return true}if(groupSelection().some(f=>f.part)){notice('已有关联部件，请先解除关联');return true}
  const o=one(),image=o.kind==='image',p=pg(),owner=doc,state=rev;
  const cannotClose=()=>notice('未创建部件：请把裁切图片和蒙版路径放进同一个普通内容框，再选择这个框。');
  if(!canCreatePartWithMask(groupSelection(),o)){cannotClose();return true}
  promptText(image?'创建智能对象':'创建部件原版',itemName(o),name=>{
   if(doc!==owner||pg()!==p||rev!==state||one()!==o)return;
   const nodes=groupSelection();if(!canCreatePartWithMask(nodes,o))return cannotClose();
   change(()=>{createPart(nodes,o,name);section='layers'});if(doc===owner&&o.part&&doc.parts?.[o.part])editPart(o)
  });return true}
 case 'placePart':{
 if(doc.parts?.[k]?.groupTree){armPartPoint(k);return true}
  if(isPhonePlacementScope())return placePhoneLinked(k),true;
 const info=doc.parts?.[k],list=info?.tree||[doc.pages.flatMap(p=>p.layers).find(o=>o.part===k)].filter(Boolean);
  if(info?.tree?.some(n=>linkedVectorModel(n))&&!canPlaceSharedPart())return notice('请切到「所有屏幕」再添加可编辑矢量部件。'),true;
 if(!list.length)return true;
 if(pointPlaceablePart(info,k)){armPartPoint(k);return true}
 placeLinked(list,false,info?.tree?.length>0);return true}
 case 'partMaster':{
 const o=one(),s=doc.parts[o.part];if(partRoot(o)){editPart(o);return true}if(o.kind==='image'){if(linkedVectorModel(o))return notice('请进入原版编辑矢量轮廓。'),true;sourceId='part-'+o.part;$('#picture').click();return true}
 if(o.kind==='text')promptText('修改所有关联内容',s.source.text,t=>change(()=>s.source.text=t));
 else {const branch=groupSelection().filter(t=>t.part&&t.kind==='text');if(!branch.length)return notice('此部件没有可同步的文字，可在样式中编辑外观'),true;popup(el,branch.map(t=>menu('editBranch:'+t.part,'type',componentValues(t).text)).join(''),true)}return true}
 case 'editBranch':{let s=doc.parts[k];promptText('修改部件原版',s.source.text,t=>change(()=>s.source.text=t));return true}
 case 'partMenu':{const o=one(),fields=localLook(o);popup(el,(partRoot(o)?menu('openPart','layers','编辑部件原版'):'')+(fields.includes('paints')?menu('restoreLook:paints','refresh-ccw','恢复外观层 · '+(scope==='all'?'所有屏幕':deviceNames[dev])):'')+(fields.length?menu('restoreLook','refresh-ccw','恢复原版样式 · '+(scope==='all'?'所有屏幕':deviceNames[dev])):'')+(o.kind==='image'&&!linkedVectorModel(o)&&!photoAssetRecord(o)?menu('replacePartImage','refresh-ccw','换共用原图'):'')+(o.local?menu('clearLocal','refresh-ccw','恢复此实例内容'):'')+(deviceOnlyRoot(o)||groupSelection().some(n=>photoAssetRecord(n))?'':menu('detachPart','unlink','解除部件关联')),true);return true}
 case 'clearLocal':change(()=>{const o=one();rememberSource(o.local?.source,o.name);delete o.local});return true;
 case 'detachPart':if(groupSelection().some(o=>photoAssetRecord(o)))return notice('此部件使用共用原图。需要独立图片时，请另行置入副本；原关联未改。'),true;if(groupSelection().some(o=>linkedVectorModel(o)||vectorPartDefinition(doc,o.part)))return notice('此处改填色或文字即可保留关联；不单独解除矢量部件。'),true;if(figureCopyBlocked(groupSelection()))return notice('图件位保持关联；没有解除。'),true;if(groupSelection().some(o=>deviceOnlyRoot(o)))return notice('桌面专用部件须保持关联。'),true;change(()=>{for(const o of groupSelection()){Object.assign(o,componentValues(o));delete o.local;delete o.part}});return true;
 default:return false
 }
 render();return true
}
function setContent(o,value){const observed=lessonActivePath()&&o.kind==='text'&&rawResolved(o,dev).text!==value;if(o.part)(o.local??={}).text=value;else o.text=value;if(observed)lessonAck('content',{id:o.id},false);if(tour&&tour<=3&&o.role==='body'&&lesson){const own=lesson.cards.find(t=>t.body===o.id&&t.page===pg().id);if(own)lesson.current=own}}
function tabScreen(){if(separateBoards())return devices.slice(0,3).map((n,i)=>menu('dev:'+i,n,deviceNames[i],width(i)+' × '+lens(i).h)).join('')+'<hr>'+menu('visitorWidth','globe','检查访客宽度…');return devices.map((n,i)=>menu('dev:'+i,n,deviceNames[i]+(i===3&&doc.customOutputPaused?' · 草稿':''),width(i)+' × '+lens(i).h)).join('')+'<hr>'+menu('visitorWidth','globe','检查访客宽度…')+menu('custom','settings-2','编辑独立自定义版式…')+(canExportCustom()?menu('customOutput',doc.customOutputPaused?'play':'pause',doc.customOutputPaused?'恢复使用 '+width(3)+'px 自定义版式':'停用 '+width(3)+'px 自定义版式',doc.customOutputPaused?'用于预览与导出':'保留稿件'):'')}
// Replacing a reference is not requesting the editing role. Reuse paintPair
// for that one pane without touching the editable board DOM or its camera.
const validReferenceSide=side=>compare&&!preview&&(side===0||side===1)&&duo[side]!==dev;
const referenceButton=side=>$('#viewNames [data-a="pickSide:'+side+'"]');
function openReferencePicker(anchor,side){
 if(!validReferenceSide(side)||anchor!==referenceButton(side))return;
 const choices=devices.slice(0,separateBoards()||treeSideProtectedOutput()?3:4).map((_,i)=>i).filter(d=>d!==dev);
 popup(anchor,choices.map(d=>menu('replaceSide:'+d,devices[d],deviceNames[d]+' · '+width(d),d===duo[side]?'当前':'')).join(''),true);
 referencePicker={owner:doc,page:pg(),device:dev,side};
}
function sameReferencePicker(state){return !!state&&doc===state.owner&&pg()===state.page&&dev===state.device&&validReferenceSide(state.side)}
function referenceFocus(state){if(!editing&&sameReferencePicker(state))referenceButton(state.side)?.focus({preventScroll:true})}
function replaceReferenceSide(d,option){
 const state=referencePicker;
 if(!option.isConnected||!pop.contains(option)||pop.hidden||!sameReferencePicker(state)||!Number.isInteger(d)||d<0||d>(separateBoards()||treeSideProtectedOutput()?2:3)||d===dev)return;
 const {side}=state,well=$('#well'),board=$('#board');dismiss();
 if(well&&board&&duo[side]!==d){
  duo[side]=d;
  if(abandonTreeArrangementAfterReferenceChange())render();
  else{composePage(pg(),d);paintPair(well,board,null,side);syncGroupShadowCompareReference()}
 }
 referenceFocus(state)
}
function cancelReferencePicker(e){
 const state=referencePicker;if(!sameReferencePicker(state))return false;
 e.preventDefault();dismiss();referenceFocus(state);return true
}
function setupDevice(d,keepCurrentScope=false,explicitDeviceButton=false){
 if(d===3&&treeSideProtectedOutput())return notice('侧栏三窗口当前只编辑标准设备。可用访客预览检查自定义宽度。');
 if(separateBoards()&&d===3)return;
 // Carry only a real selected mask-group identity from the ordinary device
 // buttons; a matching list of selected leaves is not an authored group choice.
 const g=explicitDeviceButton&&d!==dev&&[0,1,2].includes(d)&&groupMaskLabForInspect()&&!drafts.size&&!pathEditing&&currentVirtualGroup();
 const carried=explicitDeviceButton&&d!==dev&&[0,1,2].includes(d)&&!drafts.size&&!pathEditing&&clipWorkspaceCompareHandoff(d);
 const p=g&&pg(),record=g&&groupMaskLabRulesFor(p)?.get(g.id);
 const plan=record&&groupMaskLabPlan(p,g,p.layers.find(o=>o.id===record.source));
 const target=plan&&groupMaskLabProjected(plan,p,d,width(d),false);
 if(d!==dev&&!preview){if(separateBoards()){groupFocus=null;sel=[];master=special=''}else{const allowed=boardScene(pg(),d);sel=sel.filter(k=>allowed.some(o=>o.id===k));if(!sel.length)master=special=''}}
 if(compare&&!duo.includes(d))duo[dev===duo[1]?1:0]=d;
 dev=d;zoom=0;pan=[0,0];if(!keepCurrentScope)scope='device';
 if(carried){
  if(!carried.visible){sel=[];groupFocus=null}
  else if(carried.outer)nestedClipSelect(carried.id,false);
  else selectVirtualGroup(carried.id,false)
 }else if(target?.paintMembers?.length)restoreVirtualFocus(g.id);
 render();
 if(!preview&&!compare&&one()&&sel.length===1){const obj=$('#board .selected'),well=$('#well');if(obj&&well){const r=obj.getBoundingClientRect(),w=well.getBoundingClientRect();if(r.top+r.height/2>w.bottom-20||r.bottom-r.height/2<w.top+20)reveal(one())}}
}

function canExportCustom(){
 if(separateBoards())return false;
 const custom=doc.custom||doc.pages.some(page=>page.sizes?.[3]||page.layers.some(o=>Object.keys(o.variants?.[3]||{}).length));
 return Boolean(custom)&&![0,1,2].some(d=>width(d)===width(3))
}
function exportDevices(p){
 const all=[0,1,2];if(!doc.customOutputPaused&&canExportCustom())all.push(3);
 return all.sort((a,b)=>width(b)-width(a))
}
// Both the website CSS and the read-only browser proof use the same ordered rules.
function exportBreakpoints(p){return exportDevices(p).map((d,i,all)=>({d,max:i?Math.min(d===2?480:d===1?991:width(d),width(all[i-1])-1):Infinity}))}
function visitorDevice(p,w){return exportBreakpoints(p).reduce((d,v)=>w<=v.max?v.d:d,0)}
// Preserve the historical width-to-geometry rules. Insert a presence boundary
// only when the document opted in. The existing max-width CSS cascade remains.
function websiteScenes(p){
 const views=exportBreakpoints(p);if(!desktopPresence(doc))return views.map(v=>({...v,key:v.d,w:width(v.d)}));
 const limits=[Infinity,...new Set([...views.map(v=>v.max).filter(Number.isFinite),991])].sort((a,b)=>b-a);
 let prev;
 return limits.flatMap((max,i)=>{
  const w=Number.isFinite(max)?max:Math.max(992,limits[1]+1),d=visitorDevice(p,w),at=desktopBand(w);
  if(prev&&prev.d===d&&prev.at===at)return [];
  prev={d,at};return [{d,max,w,key:d+'-'+i}]
 })
}
function responsiveUnits(html,d,unit){const w=width(d);return html.replace(/style="([^"]*)"/g,(_,s)=>'style="'+s.replace(/(-?[0-9.]+)px/g,(_,n)=>(Number(n)*100/w).toFixed(6)+unit)+'"')}

// The library reflects what the designer is actually using, including
// overrides and originals of linked images that no longer have a visible copy.
function imageShelf(){
 const entries=new Map();
 function add(src,label,tag=''){
  if(!src)return;
  const key=bundled[src]||src,before=entries.get(key);
  if(!before||tag&&!before.tag)entries.set(key,{src,label,tag})
 }
 for(const part of Object.values(doc.parts||{}))add(part.source?.source,part.name,'共用');
 for(const photo of Object.values(doc.photoPartSources||{}))add(photo.source,photo.name,'共用');
 for(const p of doc.pages)for(const o of p.layers)if(o.kind==='image'){
  add(resolved(o).source,o.name,o.local?.source?'单独':'');
  add(o.source,o.name)
 }
 for(const old of doc.retained||[])add(old.source,old.name);
 return [...entries.values()]
}
const CURATED_OFFLINE_PHOTOS=[
 {key:'dark-hardware',label:'暗调极简硬件'},
 {key:'editorial-arch',label:'建筑混凝土光影'},
 {key:'paper-still-life',label:'暖纸器物静物'}
];
function imageShelfUI(){
 const rows=imageShelf();
 const list=rows.map(({src,label,tag},i)=>
  '<div class="assetCell"><button draggable="true" data-photo="'+i+'" data-a="asset:'+i+'" title="'+esc((label||'图片')+' · 置入副本')+'"><img src="'+esc(asset(src))+'" draggable="false" alt="'+esc(label)+'">'+
  (tag?'<small>'+tag+'</small>':'')+'</button>'+ico('assetMenu:'+i,'ellipsis','素材操作','assetMore')+'</div>').join('');
 const curated=CURATED_OFFLINE_PHOTOS.filter(p=>typeof bundled!=='undefined'&&bundled[p.key]).map(p=>
  '<div class="assetCell curatedAssetCell"><button data-a="curatedPhoto:'+esc(p.key)+'" title="置入离线策展配图：'+esc(p.label)+'（默认开启点击查看大图）"><img src="'+esc(asset(p.key))+'" draggable="false" alt="'+esc(p.label)+'"><small>'+esc(p.label)+'</small></button></div>').join('');
 return group('本项目图片',rows.length?'<div class="images">'+list+'</div>':'<p class="hint">项目里还没有图片或 SVG 素材，点击右上角 ＋ 或直接将本地图片拖入画布即可置入。</p>',ico('tool:image','plus','从电脑置入图片'))+
  (curated?group('内置策展摄影','<div class="images curatedImages">'+curated+'</div><p class="hint">内置高质感离线实拍图，点击直接置入画布并默认开启点击灯箱放大。</p>'):'')
}
function canPlaceSharedPart(){return !!doc&&!bench&&!preview&&!master&&!modal.open&&!separateBoards()&&scope==='all'}
function placementMode(component=false){
 if(canPlaceSharedPart())return 'all';
 if(component&&doc&&!bench&&!preview&&!master&&!modal.open&&!separateBoards()&&scope==='device'&&dev===0&&desktopBand(width(0)))return 'desktop';
 return ''
}
function sharedPartPlacementTip(component=false){const mode=placementMode(component);return mode==='all'?'添加到本页各设备':mode==='desktop'?'添加到本页桌面':'切到「所有屏幕」后添加'}
function markDesktopTree(tree,root){
 root.desktopPart=true;root.placement=null;
 for(const o of tree){
  if(o.placement?.id&&!tree.some(t=>t.id===o.placement.id))o.placement=null;
  for(const [d,v] of Object.entries(o.variants||{})){
   if(+d===3){delete v.x;delete v.y}
   if((o===root&&Object.hasOwn(v,"placement"))||v.placement?.id&&!tree.some(t=>t.id===v.placement.id))v.placement=null
  }
 }
}
function requireSharedPartPlacement(){
 if(canPlaceSharedPart())return true;
 if(doc&&!bench&&!preview&&!master&&!separateBoards()&&scope!=='all')notice(sharedPartPlacementTip());
 return false
}
// Keep the first phone placement contract deliberately small: same source page,
 // one free frame, direct ordinary leaves, one or more closed phone interactions.
function validPhoneSource(project,page,key){
 const def=project.parts?.[key],tree=def?.tree;
 if(!key||def?.root!==key||!Array.isArray(tree)||tree.length<3||!tree.every(n=>n&&typeof n.id==='string'&&typeof n.part==='string'))return false;
 const root=tree.find(n=>n.part===key&&!n.parent),ids=new Set(tree.map(n=>n.id)),keys=new Set(tree.map(n=>n.part));
 if(!root||root.kind!=='frame'||ids.size!==tree.length||keys.size!==tree.length||
    page.layers.filter(r=>r.id===root.id&&r.part===key&&!r.parent&&!r.desktopPart&&!r.phonePart).length!==1)return false;
 if(tree.some(n=>project.parts?.[n.part]?.root!==key||n.phonePart||n.desktopPart||n.staticBoard!=null||
    n!==root&&(n.parent!==root.id||!['text','rect','circle'].includes(n.kind))||
    [n,...Object.values(n.variants||{})].some(v=>v&&(v.link!=null||v.tapMotion||v.clipPathRef||v.placement?.id||v.flow||v.frameAxis||v.mask&&v.mask!=='none'||
     v.visitorToggle&&(!validVisitorVisibility(v.visitorToggle)||v.visitorToggle.targets.some(t=>!ids.has(t)||t===root.id||t===n.id))))))return false;
 return tree.some(n=>n!==root&&!!(Object.hasOwn(n.variants?.[2]||{},'visitorToggle')?n.variants[2].visitorToggle:n.visitorToggle))
}
function isPhonePlacementScope(){return !!doc&&!bench&&!preview&&!master&&!modal.open&&!separateBoards()&&scope==='device'&&dev===2}
function placePhoneLinked(k){
 if(!isPhonePlacementScope()||!validPhoneSource(doc,pg(),k))return notice('暂不能仅放到手机。仅支持来自本页的普通交互部件。');
 const d=2,w=width(d),tree=cloneTree(doc.parts[k].tree),root=tree.find(o=>o.part===k&&!o.parent),p=pg();
 composePage(p,d);
 const rects=tree.map(o=>rawResolved(o,d)),left=Math.min(...rects.map(r=>r.x)),right=Math.max(...rects.map(r=>r.x+r.w));
 const top=Math.min(...rects.map(r=>r.y)),bottom=Math.max(...rects.map(r=>r.y+r.h));
 const gap=Math.round(Math.min(42,w*.05));
 if(![left,right,top,bottom].every(Number.isFinite)||right-left>w+.05)return notice('部件超过手机画布宽度，未放置。请先调整手机原版。');
 const y=Math.max(gap,...sceneItems(d).filter(o=>!resolved(o,d).hidden).map(o=>{const r=resolved(o,d);return r.y+r.h+gap}));
 const x=Math.max(0,Math.min(70,w*.06,(w-right+left)/2));
 const box={rects,x:x-left,y:y-top,bottom:Math.ceil(y+bottom-top+gap)};
 if(box.bottom>7000)return notice('超出手机页面高度，未放置。');
 const before=snapshot(),boxes=[];boxes[d]=box;root.phonePart=true;
 positionLinkedTree(tree,boxes,[d]);push(before);stampPhonePlacement();
 finishLinkedPlacement(tree,root,boxes,before);notice('已放到手机 · 仍关联原版')
}
function placeLinked(nodes,glass=false,component=false){
 const mode=placementMode(component);if(!mode){requireSharedPartPlacement();return}
 const tree=cloneTree(nodes),root=tree.find(o=>!o.parent)||tree[0],boxes=[];
 if(mode==='desktop'&&(!root?.part||tree.filter(t=>!t.parent).length!==1))return;
 const screens=mode==='desktop'?[0]:[0,1,2,3];
 if(mode==='desktop')markDesktopTree(tree,root);
 for(const d of screens){
  composePage(pg(),d);
  const w=width(d),rects=tree.map(o=>rawResolved(o,d));
  const start=Math.min(...rects.map(r=>r.x)),end=Math.max(...rects.map(r=>r.x+r.w));
  const top=Math.min(...rects.map(r=>r.y)),edge=Math.max(...rects.map(r=>r.y+r.h));
  const gap=Math.round(Math.min(42,w*.05));
  const x=Math.max(0,Math.min(70,w*.06,(w-end+start)/2));
  const y=Math.max(gap,...sceneItems(d).filter(o=>!resolved(o,d).hidden).map(o=>{const r=resolved(o,d);return r.y+r.h+gap}));
  boxes.push({rects,x:x-start,y:y-top,bottom:Math.ceil(y+edge-top+gap)})
 }
 const before=snapshot();push(before);
 if(glass){const key=createPart(tree,root,root.name);doc.parts[key][glass===true?'glass':glass]=true}
 positionLinkedTree(tree,boxes,screens);finishLinkedPlacement(tree,root,boxes,before)
}
function positionLinkedTree(tree,boxes,screens){
 for(const [i,o] of tree.entries()){
  for(const d of screens){
   const b=boxes[d],r=b.rects[i],pos={x:round(r.x+b.x),y:round(r.y+b.y)};
   if(!d){Object.assign(o,pos);if(o.variants?.[0])Object.assign(o.variants[0],pos)}
   else if(d!==3||doc.custom||o.variants?.[3])Object.assign((o.variants??={})[d]??={},pos)
  }
 }
}
function finishLinkedPlacement(tree,root,boxes,before,keepSelection=false){
 items().push(...tree);if(!keepSelection)sel=[root.id];if(root.desktopPart)stampDesktopSchema();
 if(boxes)for(let d=0;d<4;d++)if(boxes[d]&&(d!==3||doc.custom||tree.some(o=>o.variants?.[3]))&&boxes[d].bottom>designHeight(pg(),d))
 (pg().sizes??={})[d]=boxes[d].bottom;
 recordRecovery(before);render();if(boxes)reveal(one());if(root.part)lessonAck('reuse',{id:root.id,part:root.part})
}

// Preview and commit use the same linked copy and the same free-position geometry.
function partDropBox(nodes,d){
 const rects=nodes.map(o=>resolved(o,d)).filter(v=>!v.hidden).map(v=>{
  const a=(v.rotation||0)*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));
  const w=v.w*c+v.h*s,h=v.w*s+v.h*c;
  return {x:v.x+(v.w-w)/2,y:v.y+(v.h-h)/2,w,h}
 });
 if(!rects.length)return null;
 const x=Math.min(...rects.map(n=>n.x)),y=Math.min(...rects.map(n=>n.y));
 const w=Math.max(...rects.map(n=>n.x+n.w))-x,h=Math.max(...rects.map(n=>n.y+n.h))-y;
 return [x,y,w,h].every(Number.isFinite)&&w>0&&h>0?{x,y,w,h}:null
}
const linkedPlacementGeometry=o=>[o.x,o.y,o.w,o.h,!!o.hidden];
const linkedBoxesOverlap=(a,b)=>a.x<b.x+b.w-.05&&a.x+a.w>b.x+.05&&a.y<b.y+b.h-.05&&a.y+a.h>b.y+.05;
function checkLinkedPlacementScreen(test,d,tree,existing,band,feedback){
 composePage(test,d);
 const a=partDropBox(tree,d);
 if(!a||a.x<-.05||a.y<-.05||a.x+a.w>band.W+.15||a.y+a.h>band.H+.15)
  return linkedPlacementFailure(feedback,'bounds',d);
 if(heightFor(test,d)!==band.H)return linkedPlacementFailure(feedback,'extent',d);
 if(existing.some((o,i)=>!sameField(linkedPlacementGeometry(resolved(o,d)),band.old[i])))
  return linkedPlacementFailure(feedback,'moves',d);
 return a
}
// Only a single, closed native path and its image can join the existing
// point-placement path, beside ordinary text and frame decoration.
function safePointMaskSource(tree,closed){
 const root=closed?.root;if(!root||root.kind!=='frame')return null;
 const members=tree.filter(o=>o!==root);
 if(members.some(o=>o.parent!==root.id||!['path','image','text','rect','circle'].includes(o.kind))||
    tree.some(o=>clipboardStates(o).some(v=>v.locked||v.flow||v.frameAxis||v.tapMotion||v.visitorToggle||v.placement?.id)))return null;
 const images=members.filter(o=>o.kind==='image'),outlines=members.filter(o=>o.kind==='path');
 if(images.length!==1||outlines.length!==1||images[0].clipPathRef?.id!==outlines[0].id)return null;
 return outlines[0]
}
function partThumbMasks(part,key){
 const tree=part?.tree;if(!Array.isArray(tree)||!tree.some(n=>n?.clipPathRef))return null;
 const closed=clipboardPartTree(tree,key),source=safePointMaskSource(tree,closed);
 if(!source||!clipboardRelationships(tree,closed,{pages:doc.pages.map(p=>p.id)}))return null;
 return new Map([[source.id,resolved(source,0)]])
}
// Only native frames with a closed, ordinary tree join point placement.
// Other resource roles keep their existing explicit placement contracts.
function pointPlaceablePart(part,key){
 if(!part?.tree||part.root!==key||part.tree.length<2)return false;
 const closed=clipboardPartTree(part.tree,key);
 if(!closed||closed.root.kind!=='frame'||!clipboardRelationships(part.tree,closed,{pages:doc.pages.map(p=>p.id)}))return false;
 if(safePointMaskSource(part.tree,closed))return true;
 const paths=new Set(part.tree.filter(o=>o.kind==='path').map(o=>o.id));
 if(paths.size&&part.tree.some(o=>clipboardStates(o).some(v=>clipboardInternalRefs(v).some(k=>paths.has(k)))))return false;
 return part.tree.every(o=>(o===closed.root||o.parent===closed.root.id&&(['text','rect','circle'].includes(o.kind)||
   o.kind==='path'&&!o.style&&!o.own&&!o.local&&clipboardStates(o).every(v=>reusablePureClosedPath({...o,...v}))))&&
  !clipboardStates(o).some(v=>v.locked||v.clipPathRef||v.tapMotion||v.visitorToggle||v.placement?.id));
}
function linkedPlacementFailure(feedback,reason,device){
 if(feedback)Object.assign(feedback,{reason,device});
 return null
}
function preciseLinkedStart(part,key,mode=placementMode(true),paper=pg(),feedback){
 if(mode!=='all'&&part?.tree?.some(o=>linkedVectorModel(o)))return linkedPlacementFailure(feedback,'scope');
 const group=part.groupTree,tree=cloneTree(group||part.tree),root=group?tree[0]:tree.find(o=>!o.parent&&o.part===key);
 if(!root||(!group&&tree.filter(o=>!o.parent).length!==1))return linkedPlacementFailure(feedback,'tree');
 if(group){
  if(mode!=='all'||!maskedWorkspace(doc))return linkedPlacementFailure(feedback,'scope');
  for(const o of tree){
   if(!o.style)delete o.style;
   else if(!o.name)o.name=doc.styles[o.style].name;
   o.placement=null
  }
 }
 root.placement=null;
 for(const v of Object.values(root.variants||{}))if(Object.hasOwn(v,'placement'))v.placement=null;
 const existing=paper.layers.map(o=>({...o})),base={...paper,layers:existing},src={...paper,layers:tree};
 if(!mode)return linkedPlacementFailure(feedback,'scope');
 if(mode==='desktop')markDesktopTree(tree,root);
 const screens=mode==='desktop'?[0]:[0,1,2],boards={};
 if(mode==='all'&&(dev===3||canExportCustom()))screens.push(3);
 const geometry=linkedPlacementGeometry;
 for(const d of screens){
  composePage(base,d);const W=width(d),H=heightFor(base,d),old=existing.map(o=>geometry(resolved(o,d)));
  composePage(src,d);const box=partDropBox(tree,d);
  if(!box||box.w>W+.05||box.h>H+.05)return linkedPlacementFailure(feedback,'bounds',d);
  boards[d]={box,W,H,old,rects:tree.map(o=>rawResolved(o,d))}
 }
 return {tree,root:root.id,base,existing,screens,boards,geometry,mode,groupName:group?part.name:''}
}
function preciseLinkedPlan(draft,point,grab,feedback){
 const {boards,screens}=draft,active=boards[dev];
 const maxW=Math.max(0,active.W-active.box.w),maxH=Math.max(0,active.H-active.box.h);
 const x=round(point.x-active.box.w*grab[0]),y=round(point.y-active.box.h*grab[1]);
 if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>maxW+.05||y>maxH+.05)return linkedPlacementFailure(feedback,'bounds',dev);
 const fx=maxW>0?clamp(x/maxW,0,1):0,fy=maxH>0?clamp(y/maxH,0,1):0,placed={};
 for(const d of screens){
  const {box,W,H}=boards[d];
  placed[d]=d===dev?{x,y}:{x:round(fx*Math.max(0,W-box.w)),y:round(fy*Math.max(0,H-box.h))};
 }
 return preciseLinkedPositions(draft,placed,feedback)
}
// A partial set is only a preflight for the explicitly positioned screens.
// It is never handed to the normal part placement or saved to the page.
function preciseLinkedPositions(draft,placed,feedback){
 const {boards,screens,base,existing}=draft,targets={};
 for(const d of screens){
  const p=placed[d];if(!p)continue;
  const {box,W,H,rects}=boards[d],tx=round(p.x),ty=round(p.y);
  if(!p||!Number.isFinite(tx)||!Number.isFinite(ty)||tx<0||ty<0||tx>W-box.w+.05||ty>H-box.h+.05)return linkedPlacementFailure(feedback,'bounds',d);
  targets[d]={x:tx-box.x,y:ty-box.y,rects,tx,ty}
 }
 const chosen=screens.filter(d=>targets[d]);
 if(!chosen.length)return null;
 const tree=clone(draft.tree),root=tree.find(o=>o.id===draft.root),test={...base,layers:[...existing,...tree]},outlines={};
 positionLinkedTree(tree,targets,chosen);
 for(const d of chosen){
  const a=checkLinkedPlacementScreen(test,d,tree,existing,boards[d],feedback),t=targets[d];
  if(!a)return null;
  if(Math.abs(a.x-t.tx)>.15||Math.abs(a.y-t.ty)>.15)return linkedPlacementFailure(feedback,'moves',d);
  outlines[d]=a
 }
 return {tree,root,outline:outlines[dev],outlines,placed,mode:draft.mode,groupName:draft.groupName}
}
function commitPreciseLinked(plan,keepSelection=false){
 if(!plan.mode||placementMode(true)!==plan.mode)return;
 if(plan.groupName){
  // A group has no layout root. Insert the checked siblings and membership
  // together, without binding them to the library or changing their parents.
  const taken=new Set(pageGroups().map(g=>g.name));
  let name=plan.groupName.slice(0,80),copy=1;
  while(taken.has(name))name=(++copy+' · '+plan.groupName).slice(0,80);
  const g={id:id(),name,members:plan.tree.map(o=>o.id)};
  change(()=>{
   items().push(...plan.tree);(pg().groups??=[]).push(g);
   section='layers';expandedGroups.add(g.id);selectVirtualGroup(g.id,false)
  });
  notice('已放置独立组 · 可直接选择组内图层',1400);
  return
 }
 const before=snapshot();push(before);finishLinkedPlacement(plan.tree,plan.root,null,before,keepSelection)
}



// Clipboard origin belongs only to its exact in-session snapshot, not a WCP field or the OS clipboard.
const linkedClipboardOrigins=new WeakMap();
function rememberLinkedClipboard(nodes){
 const o=sel.length===1&&nodes.find(n=>n.id===sel[0]);
 if(o?.part&&!o.parent&&!bench&&!master&&!separateBoards())
  linkedClipboardOrigins.set(copyBuffer,{project:doc.id,page:pg().id,root:o.id,key:o.part,width:doc.width,custom:doc.custom,pages:doc.pages.map(p=>p.id)});
}
function pasteObject(){
 if(!hasGlyphStrokeSchema(doc)&&copyBuffer?.some(glyphStrokePayload))return notice('字形内外描边需要新版工程。请在已启用内外描边的副本中粘贴，原稿不变。');
 if(copyBuffer?.some(o=>o.figureSwap)||copyBuffer?.some(o=>knownFigureRootKey(o.part)))return notice('已声明图件位的部件暂不能用剪贴板粘贴。');
 const origin=linkedClipboardOrigins.get(copyBuffer);
 if(!origin||origin.project!==doc.id)return duplicates(copyBuffer);
 if(!canPlaceSharedPart()||drafts.size)return notice('先在普通页面选「所有屏幕」，再粘贴关联部件。');
 const plan=planLinkedClipboard(origin,copyBuffer);
 if(!plan.ok)return notice(plan.reason);
 const before=snapshot();push(before);finishLinkedPlacement(plan.tree,plan.root,null,before);notice('已粘贴 · 与原版保持关联')
}
function clipboardFamily(list,root){
 const ids=new Set([root]);
 for(let last=-1;last!==ids.size;){last=ids.size;for(const n of list)if(ids.has(n.parent))ids.add(n.id)}
 return list.filter(n=>ids.has(n.id))
}
function clipboardPartTree(list,key){
 if(!Array.isArray(list)||!list.length)return null;
 const ids=new Map(list.map(n=>[n.id,n])),keys=new Map(list.map(n=>[n.part,n])),root=keys.get(key);
 if(!root||root.parent||ids.size!==list.length||keys.size!==list.length||clipboardFamily(list,root.id).length!==list.length||
    list.some(n=>doc.parts?.[n.part]?.root!==key||n.desktopPart||n.staticBoard!=null||hasPathOverrides(n)||n.style&&!doc.styles[n.style]||
     n.variants!=null&&(typeof n.variants!=='object'||Array.isArray(n.variants)||Object.entries(n.variants).some(([d,v])=>!/^[0-3]$/.test(d)||!v||typeof v!=='object'||Array.isArray(v)))))return null;
 return {ids,keys,root}
}
function sameClipboardStructure(list,tree,masterTree){
 if(tree.keys.size!==masterTree.keys.size)return false;
 return list.every(n=>{const m=masterTree.keys.get(n.part);return !!m&&n.kind===m.kind&&tree.ids.get(n.parent)?.part===masterTree.ids.get(m.parent)?.part})
}
const clipboardStates=o=>[o,...Object.values(o.variants||{}).filter(v=>v&&typeof v==='object')];
function clipboardInternalRefs(v){
 return [v.clipPathRef?.id,v.placement?.id,v.tapMotion?.target,...(Array.isArray(v.visitorToggle?.targets)?v.visitorToggle.targets:[])].filter(Boolean)
}
function clipboardLinkIsStillLocal(link,origin){
 return link==null||Number.isInteger(link)&&!!origin.pages[link]&&origin.pages[link]===doc.pages[link]?.id
}
function clipboardRelationships(list,tree,origin){
 return list.every(o=>{
  const content=doc.parts[o.part]?.source||{},local=o.local||{};
  if([content,local].some(v=>Object.keys(v).some(k=>!['text','source','link'].includes(k))||!clipboardLinkIsStillLocal(v.link,origin)))return false;
  return clipboardStates(o).every(v=>{
   if(!clipboardLinkIsStillLocal(v.link,origin)||clipboardInternalRefs(v).some(k=>k===o.id||!tree.ids.has(k)))return false;
   if(v.clipPathRef&&(v!==o||o.kind!=='image'||!pathRefShape(v.clipPathRef)||!maskSourceShape(tree.ids.get(v.clipPathRef.id))))return false;
   if(v.placement&&(!v.placement.id||!Number.isFinite(v.placement.gap)||v.placement.gap<0))return false;
   // The current visitor toggle renderer only accepts independent leaves, not part members.
   if(v.visitorToggle||v.tapMotion&&!validTapMotion(v.tapMotion))return false;
   return true
  })
 })
}
function planLinkedClipboard(origin,list){
 const source=doc.pages.find(p=>p.id===origin.page),part=doc.parts?.[origin.key],bad={ok:false,reason:'此副本的原版或内部关系已变化，未粘贴。'};
 if(!source||!part?.tree||origin.width!==doc.width||origin.custom!==doc.custom)return bad;
 const base=clipboardPartTree(part.tree,origin.key),copy=clipboardPartTree(list,origin.key);
 if(!base||!copy||copy.root.id!==origin.root||!sameClipboardStructure(list,copy,base)||!clipboardRelationships(list,copy,origin))return bad;
 const current=clipboardFamily(source.layers,origin.root),live=clipboardPartTree(current,origin.key);
 if(!live||live.root.id!==origin.root||!sameClipboardStructure(current,live,base)||current.some(o=>copy.keys.get(o.part)?.id!==o.id))return bad;
 // An external owner can affect mask visibility or interaction; don't copy one side of that graph.
 if(source.layers.some(o=>!copy.ids.has(o.id)&&clipboardStates(o).some(v=>clipboardInternalRefs(v).some(k=>copy.ids.has(k)))))return bad;
 const tree=cloneTree(list),byOld=new Map(list.map((o,i)=>[o.id,tree[i].id])),root=tree.find(o=>o.part===origin.key);
 for(const o of tree)for(const v of clipboardStates(o))if(v.placement?.id)v.placement={...v.placement,id:byOld.get(v.placement.id)};
 const sourcePaper={...source,layers:source.layers.map(o=>({...((copy.ids.get(o.id))||o)}))},oldNodes=new Map(sourcePaper.layers.map(o=>[o.id,o]));
 const existing=items().map(o=>({...o})),target={...pg(),layers:existing},test={...target,layers:[...existing,...tree]};
 const screens=[0,1,2,...(doc.custom!=null||list.some(o=>o.variants?.[3])?[3]:[])];
 const positionBad={ok:false,reason:'原位置在这页有重叠或放不下，未粘贴。'};
 const hasTap=list.some(o=>clipboardStates(o).some(v=>v.tapMotion?.target));
 for(const d of screens){
  composePage(sourcePaper,d);composePage(target,d);
  const before=existing.map(o=>linkedPlacementGeometry(resolved(o,d))),band={W:width(d),H:heightFor(target,d),old:before};
  const a=checkLinkedPlacementScreen(test,d,tree,existing,band);
  if(!a||tree.some((n,i)=>!sameField(linkedPlacementGeometry(resolved(n,d)),linkedPlacementGeometry(resolved(oldNodes.get(list[i].id),d)))))return positionBad;
  if(boardScene(target,d).some(o=>{const q=resolved(o,d);return !q.hidden&&linkedBoxesOverlap(a,partDropBox([o],d)||q)}))return positionBad;
  if(hasTap){
   const sourceTaps=tapPlan(sourcePaper,d),destTaps=tapPlan(test,d);
   if(list.some((n,i)=>sourceTaps.triggers.has(n.id)!==destTaps.triggers.has(tree[i].id)))return bad
  }
 }
 return {ok:true,tree,root}
}

function rememberSource(source,name,project=doc){
 if(!source?.startsWith('data:image/')||source===bundled.paper||source===bundled.signal)return;
 const list=project.retained??=[];if(!list.some(o=>o.source===source))list.push({source,name})
}

// Isolated component original: this branch is ephemeral. Publication is one history step.
// The canvas, object inspector, layered paint and page export all use the usual model.
let partEdit=null;
const familyFields=[...new Set([...sty,'fit','focus','focusY','paragraph','pointFit','flow','text','source','link','name','hidden','locked','rotation','role'])];
const sameField=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function partRoot(o){const key=doc.parts?.[o?.part]?.root||o?.part;return doc.parts?.[key]?.tree?key:''}
function masterObject(o){return doc.parts?.[partRoot(o)]?.tree?.find(t=>t.part===o.part)}
function asMasterNode(o,d){
 const v=clone(rawResolved(o,d)),photo=photoAssetKey(o);for(const key of ['part','own','style','local','variants','desktopPart'])delete v[key];if(photo)v.photoAssetRef=photo;return v
}
// Mask links use instance-local layer IDs. A master must contain both ends;
// otherwise placing it turns the unresolved mask transparent on every screen.
function canCreatePartWithMask(nodes,root){
 const selected=new Map(nodes.map(o=>[o.id,o]));
 for(const o of items())for(const state of clipboardStates(o)){
  const ref=state.clipPathRef;if(!ref)continue;
  const targetIn=selected.has(o.id),source=selected.get(ref.id);
  if(!targetIn&&!source)continue;
  if(!targetIn||!source||root.kind!=='frame'||state!==o||o.kind!=='image'||
     !pathRefShape(ref)||!maskSourceShape(source)||hasPathOverrides(source))return false
 }
 return true
}
function offerOrderedUnitPart(o,vector=false){
 const owner=doc,page=pg(),revision=rev,device=dev,frame=o.id;
 const still=()=>doc===owner&&pg()===page&&one()===o&&scope==='all'&&!compare&&!editing&&!pathEditing&&rev===revision&&dev===device;
 promptText(vector?'创建可编辑矢量部件':'创建图文块部件',itemName(o),async name=>{
  if(!still())return;
  const relevant=vector?vectorPartCreationCandidate(o)&&{unit:{leaves:page.layers.filter(n=>n.parent===o.id)}}:orderedUnitReuseIntent(owner,page,o);
  if(!relevant?.unit)return notice(relevant?.reason||'选区已变化，没有创建部件。');
  const before=snapshot();before.doc.id=id();before.doc.time=Date.now();before.doc.name=owner.name.slice(0,36)+' · 部件副本';delete before.doc.template;
  const copy=clone(before.doc),p=copy.pages[before.pi],keys=new Set([frame,...relevant.unit.leaves.map(n=>n.id)]),root=p.layers.find(n=>n.id===frame);
  try{
   createPart(p.layers.filter(n=>keys.has(n.id)),root,name,copy,vector);
   validate(copy);validateOrderedBlockEdits(copy);
   if(new Blob([JSON.stringify(copy)]).size>80000000)throw Error('工程超出可保存大小。');
   await storage('add',copy)
  }catch(e){if(still())notice('未建立部件副本。'+e.message);return}
  if(!still())return notice('已保存独立部件副本；仍保留当前原稿。');
  recoverySession=null;doc=copy;beginRecovery(copy);past=[before];future=[];rev=++savedRev;dirty=false;
  groupFocus=null;sel=[frame];section='layers';clearPointTypeRun();rememberSavedEditorPage(copy.id,p.id);render();
  notice(vector?'可编辑矢量部件已加入副本；原稿未改。':'部件已加入副本的部件库；原稿和两块排版保留。');
 },vector?'设计仍可编辑。原版维护轮廓；各处可改文字或路径填色。将另存副本，保留当前原稿。':'将保留原稿，在独立工程副本建立此图文块的部件原版。不关联另一块。可在其它页面放置；在实例中编辑文字只改此处。')
}
function sharedPhotoPartIntent(root){
 if(!root||scope!=='all'||compare||bench||partEdit||master||preview||editing||drafts.size||root.kind!=='frame'||!root.contentFrame||
    root.parent||root.rotation||root.part||root.locked||root.flow||hasFrameAxis(root)||root.responsiveColumn||hasMeasuredFlow(root)||hasStackGaps(root)||
    editorSchema(doc)!=='webcraft-study-1'||pg().art||pg().groupMasks?.length||pg().nestedClipGroup)return null;
 const nodes=groupSelection(),leaves=nodes.filter(n=>n!==root),pictures=leaves.filter(n=>n.kind==='image'),photo=pictures[0];
 if(nodes[0]!==root||leaves.length<2||leaves.length>6||pictures.length!==1||photo.link!=null||
    leaves.some(n=>n.parent!==root.id||n.part||n.local||n.locked||n.clipPathRef||n.motion||n.visitorToggle||n.tapMotion||
      n.maskArea||n.mask&&n.mask!=='none'||n.rotation||n.style||n!==photo&&n.kind!=='text'||
      [n,...Object.values(n.variants||{})].some(v=>v.placement?.id)))return null;
 const group=photoLinkOf(photo),raster=treeTargetRaster(photo);
 if(!group||raster?.mime!=='image/png'||!photoMembers(group).every(({o,page})=>linkablePhoto(o,page)&&!photoLocked(o,page)&&o.source===photo.source))return null;
 return {root,photo,nodes,group}
}
function offerSharedPhotoPart(job){
 const owner=doc,page=pg(),revision=rev,device=dev;
 const present=()=>doc===owner&&pg()===page&&rev===revision&&dev===device&&one()===job.root&&scope==='all'&&!compare;
 dialog(dialogHead('创建共用原图部件')+'<form class="prompt" data-shared-photo-part-confirm>'+
  '<p>在保护副本中创建部件。各处仍用同一张原图，取景保留；文字仍可在各处单改。换共用图会更新所有关联，原稿不改。</p>'+
  '<label>部件名称 <input name="name" required maxlength="80" value="'+esc(itemName(job.root))+'"></label>'+
  '<p role="status" hidden></p><footer>'+B('cancel','','取消')+'<button type="submit" class="primary">在副本中创建部件</button></footer></form>');
 const form=$('[data-shared-photo-part-confirm]',modal),submit=$('[type=submit]',form),status=$('[role=status]',form);
 form.elements.name.focus();
 form.onsubmit=async e=>{
  e.preventDefault();if(submit.disabled||!present())return;
  const name=form.elements.name.value.trim(),still=sharedPhotoPartIntent(job.root);if(!name||!still||still.group!==job.group)return;
  const buttons=$$('button',form);buttons.forEach(b=>b.disabled=true);
  let before,copy;
  try{
   before=snapshot();before.doc.id=id();before.doc.time=Date.now();before.doc.name=owner.name.slice(0,38)+' · 共用原图部件副本';delete before.doc.template;
   copy=clone(before.doc);
   const source=still.photo.source,key=id(),groupAt=owner.photoLinks.indexOf(still.group),members=photoMembers(copy.photoLinks[groupAt],copy);
   for(const {o} of members){o.photoAssetRef=key;delete o.source}
   copy.photoLinks.splice(groupAt,1);
   writeOuterEditorSchema(copy,photoSourcePartSchema);
   (copy.photoPartSources??={})[key]={name:portableTrim(itemName(still.photo),'共用原图'),source};
   const target=copy.pages[before.pi],ids=new Set(still.nodes.map(o=>o.id)),root=target.layers.find(o=>o.id===still.root.id);
   createPart(target.layers.filter(n=>ids.has(n.id)),root,name,copy);
   validate(copy);if(new Blob([JSON.stringify(copy)]).size>80000000)throw Error('工程超出可保存大小。');
   await storage('add',copy);
  }catch(err){if(present()&&form.isConnected){buttons.forEach(b=>b.disabled=false);status.hidden=false;status.textContent='未创建副本。'+err.message}return}
  if(!present()||!form.isConnected)return notice('已保存独立部件副本，原稿未改。');
  modal.close();recoverySession=null;doc=copy;beginRecovery(copy);past=[before];future=[];rev=++savedRev;dirty=false;
  rememberSavedEditorPage(copy.id,copy.pages[before.pi].id);clearPointTypeRun();render();notice('部件已在副本中创建，各处仍共用原图。');
 };
}
function createPart(nodes,o,name,project=doc,withVector=false){
 const root=id();project.parts??={};for(const f of nodes){
  const key=f===o?root:id();f.part=key;
  project.parts[key]={name:f===o?name:itemName(f),source:{...(f.kind==='text'?{text:f.text}:{}),...(f.source?{source:f.source}:{}),link:f.link??null,...(validNativePressHex(f.nativePressFill)?{nativePressFill:f.nativePressFill}:{})},root};
  if(Object.hasOwn(f,'nativePressFill'))delete f.nativePressFill;
  if(f.kind==='image'&&f.photoAssetRef){project.parts[key].source.photoAssetRef=f.photoAssetRef;delete f.photoAssetRef;delete f.source}
  if(withVector&&hasSvgCompound(f)){project.parts[key].source={link:null,svgCompound:f.svgCompound};delete f.svgCompound;delete f.source}
 }
 project.parts[root].tree=clone(nodes);
 for(const f of project.parts[root].tree)if(!nodes.some(n=>n.id===f.parent))delete f.parent;
 return root
}
function instanceYFollowState(o){
 if(dev!==2||scope!=='device'||bench||master||partEdit||preview||compare||separateBoards()||sel.length!==1||currentVirtualGroup()||
    !o||o.kind!=='text'||!o.parent||!o.part||o.locked||!Object.hasOwn(o.variants?.[dev]||{},'y')||!writable().includes(o))return null;
 const p=pg(),d=dev,root=p.layers.find(t=>t.id===o.parent),key=partRoot(o);
 if(root?.kind!=='frame'||root.parent||root.part!==key||root.locked||root.desktopPart||o.desktopPart||o.part===key||
    p.layers.filter(t=>t.parent===root.id&&t.part===o.part).length!==1||p.layers.some(t=>t.parent===o.id))return null;
 const tree=doc.parts[key]?.tree||[],source=tree.filter(t=>t.part===o.part),sourceRoot=tree.filter(t=>t.part===key);
 if(source.length!==1||sourceRoot.length!==1||sourceRoot[0].parent||sourceRoot[0].kind!=='frame'||
    source[0].parent!==sourceRoot[0].id||source[0].kind!=='text')return null;
 const v=rawResolved(o,d),r=rawResolved(root,d),s=rawResolved(source[0],d),m=rawResolved(sourceRoot[0],d);
 if([v,r,s,m].some(q=>q.locked||q.hidden||q.rotation||q.clipPathRef||q.link!=null||q.placement?.id||q.tapMotion||q.visitorToggle||
    q.mask&&q.mask!=='none')||r.flow||m.flow||v.paragraph!==true||!v.opacity)return null;
 const relative=round(s.y-m.y),actual=round(v.y-r.y),raw=round(r.y+relative),target=round(resolved(root,d).y+relative);
 if(![relative,actual,raw,target].every(Number.isFinite))return null;
 return {o,root,p,d,raw,target,following:Math.abs(actual-relative)<=.11};
}
function applyInstanceYFollow(key){
 const s=instanceYFollowState(one());
 if(!s||s.o.id!==key||s.following||editing||drafts.size)return;
 const {o,root,p,d,raw,target}=s;
 let overlap=false;
 const plan=planComposedLinkedChildY(s,target,{raw,accept(next,rows,projection,trial){
  const parent=rows.find(row=>row.id===root.id);
  const b=parent&&projection.get(parent);
  if(!b||next.x<-.05||next.y<-.05||next.x+next.w>width(d)+.05||next.y+next.h>heightFor(trial,d)+.05||
     next.x<b.x-.05||next.y<b.y-.05||next.x+next.w>b.x+b.w+.05||next.y+next.h>b.y+b.h+.05)return false;
  overlap=rows.some(row=>{
   if(row.id===o.id||row.id===root.id)return false;
   const geometry=projection.get(row);
   return geometry&&!geometry.hidden&&!rawResolved(row,d).hidden&&linkedBoxesOverlap(next,geometry)
  });
  return !overlap
 }});
 if(!plan||plan.same)return notice(overlap?'原版 Y 会与此页内容重叠，手机位置未改。':'无法在此页安全跟随原版 Y，手机位置未改。');
 // Existing source updates compare root-relative positions. Match exactly
 // that authored coordinate so later changes continue to follow this source.
 change(()=>{o.variants[d].y=plan.raw});
 $('#right [data-val="y"]')?.focus({preventScroll:true});
 notice('此层手机 Y 已跟随原版。')
}
function localLook(o){
 const base=masterObject(o);if(!base)return [];
 const a=rawResolved(o,dev),b=rawResolved(base,dev);
 return familyFields.filter(k=>!['text','link','source','name','hidden','locked'].includes(k)&&!sameField(a[k],b[k]))
}
function restoreLook(o,k){
 const base=masterObject(o);if(!base)return;
 for(const f of localLook(o))if(!k||f===k){
  if(scope==='device'){
   const val=rawResolved(base,dev)[f];
   if(val!=null)((o.variants??={})[dev]??={})[f]=clone(val);else if(o.variants?.[dev])delete o.variants[dev][f]
  }else{
   for(const q of Object.values(o.variants||{}))delete q[f];
   if(o.own)delete o.own[f];
   if(base.own&&f in base.own)(o.own??={})[f]=clone(base.own[f]);
   if(f in base)o[f]=clone(base[f]);else delete o[f];
   for(const [d,q] of Object.entries(base.variants||{}))if(f in q)((o.variants??={})[d]??={})[f]=clone(q[f]);
  }
 }
}
// A return capsule is workspace state, never part or document data.
function capturePartAppearanceTask(o,key,entry){
 if(!entry?.matches('#right .instanceInfo [data-a=openPart]')||!floating||fold||special!=='look'||compare||bench||master||preview||editing||modal.open||gradientDraft||effectColorDraft)return null;
 const v=inspected(o),list=paintList(v),g=gradientCurrent(),stop=gradientSession?.stop;
 const gradient=g?.o===o&&['linear','radial'].includes(g.layer.type)&&gradientValues(g.layer).some(s=>s.key===stop)?{key:g.key,stop}:null;
 if(v.hidden||o.locked||list.length&&!list[fxIndex])return null;
 return {owner:doc,page:pg(),o,key,original:doc.parts[key],member:o.part,dev,scope,rev,stamp:JSON.stringify(list),index:fxIndex,gradient};
}
function restorePartAppearanceTask(q){
 if(!q||doc!==q.owner||pg()!==q.page||one()!==q.o||sel.length!==1||dev!==q.dev||scope!==q.scope||rev!==q.rev||
    compare||bench||master||preview||editing||modal.open||!floating||fold||q.o.locked||q.o.part!==q.member||
    partRoot(q.o)!==q.key||doc.parts[q.key]!==q.original)return false;
 const v=inspected(q.o),list=paintList(v),layer=list[q.index];
 if(v.hidden||JSON.stringify(list)!==q.stamp||list.length&&!layer)return false;
 special='look';proTabs=['look'];
 gradientSession=gradientDraft=null;currentEffect(v);
 if(layer){fxIndex=q.index;fxTarget=layer.target}
 if(q.gradient&&v.w>=12&&v.h>=5&&gradientSubject()?.key===q.gradient.key&&gradientValues(layer).some(s=>s.key===q.gradient.stop)){
  openGradient(true);if(gradientCurrent())gradientSession.stop=q.gradient.stop
 }
 return true
}
function editPart(o,entry=null){
 const key=partRoot(o),part=doc.parts[key];if(!part||partEdit)return;
 if(drafts.size)return notice('先应用或取消正文修改');
 const list=part.tree.map(n=>asMasterNode(n,dev));
 const root=part.tree.find(t=>t.part===key);
 if(!root)return notice('未找到原版画框');
 const uses=doc.pages.reduce((n,p)=>n+p.layers.filter(t=>t.part===key).length,0);
 enterOriginalSession(list,{key,root:root.id,name:part.name,uses},part.tree.find(t=>t.part===o.part)?.id||root.id,capturePartAppearanceTask(o,key,entry))
}
function enterOriginalSession(list,descriptor,chosen,appearanceReturn=null){
 const minX=Math.min(...list.map(t=>t.x)),minY=Math.min(...list.map(t=>t.y));
 const tx=64-minX,ty=64-minY;
 for(const f of list){f.x+=tx;f.y+=ty;if(f.id===descriptor.root)delete f.parent}
 const width=Math.ceil(Math.max(...list.map(t=>t.x+t.w)))+64,height=Math.ceil(Math.max(...list.map(t=>t.y+t.h)))+64;
 const context={doc,sel,pi,dev,scope,section,zoom,pan,compare,duo,tool,tour,dirty,rev,past,future,copyBuffer,focusMode,openDetail,group:currentVirtualGroup()?.id};
 // Capture only the calling page's safe base tone, outside the document or original.
 const tone=pageSurface(pg()).color;
 partEdit={...descriptor,context,appearanceReturn,paper:paperHex(tone)?tone:'#eaeae7',initial:clone(list),tx,ty};
 doc=clone(doc);doc.width=Math.max(320,width);doc.bench={...page(descriptor.name,list,'#eaeae7'),height:Math.max(320,height)};
 stageReset();bench=true;focusMode=false;scope='all';past=[];future=[];tour=0;copyBuffer=null;
 sel=[chosen];dirty=false;render()
}
function leavePart(apply){
 if(!partEdit)return true;
 if(apply&&drafts.size){notice('先应用或取消正文修改');return false}
 const {context,key,initial,root,tx,ty,appearanceReturn}=partEdit;
 const list=clone(items());
 const geometry=partEdit.geometry;
 let updated;
 if(geometry&&apply){
  try{updated=groupStructure.prepare(partEdit,list)}
  catch(e){notice(e.message);return false}
 }
 if(!geometry&&apply&&!list.some(t=>t.id===root)){notice('原版根框已删除，请撤销后应用');return false}
 const slotDraft=partEdit.figureDraft,compactLabels=partEdit.compactLabels,pressColors=partEdit.pressColors;
  const touched=apply&&(!sameField(initial,list)||!!slotDraft||!!compactLabels?.size||!!pressColors?.size);
 drafts.clear();
 ({doc,sel,pi,dev,scope,section,zoom,pan,compare,duo,tool,tour,dirty,rev,past,future,copyBuffer,focusMode,openDetail}=context);
 bench=false;partEdit=null;master=special='';proTabs=[];
 if(geometry){
  restoreVirtualFocus(context.group);
  if(updated){
   const before=snapshot();doc=updated;push(before);recordRecovery(before);
   notice('已更新关联结构，保留各页文字、颜色与单屏设置')
  }
  render();return true
 }
 if(touched){
  const before=snapshot(),orderedPart=doc.pages.some(p=>{const r=orderedUnitsOnPage(p)?.rule;return r?.blocks&&p.layers.some(n=>n.part===key&&r.order.includes(n.id))});
  try {if(!sameField(initial,list))synchroniseParts(key,list,initial,root,tx,ty);if(compactLabels?.size)commitMasterCompact(key,compactLabels);if(pressColors?.size)commitMasterPress(key,pressColors);if(slotDraft){doc.parts[key].figureSlot=slotDraft;stampFigureSlotSchema()}if(doc.parts[key].figureSlot||orderedPart||hasLinkedVectorParts(doc)||hasPhotoSourceParts(doc))validate(doc);if(orderedPart)validateOrderedBlockEdits(doc);if(phonePlacementDocument(doc)&&!validPhonePlacementDocument(doc))throw Error("仅手机复用要求保留普通直接子层及闭合目标");push(before);recordRecovery(before)}
  catch(e){doc=before.doc;if(orderedPart)notice('未应用到随宽内容块：'+e.message);else{console.error(e);notice('未合入，原工程已保留')}render();return false}
 }
 sel=sel.filter(k=>items().some(t=>t.id===k));
 const restored=!apply&&restorePartAppearanceTask(appearanceReturn);render();
 if(restored&&$('.pro.floating')?.getClientRects().length)$('#right .instanceInfo [data-a=openPart]')?.focus({preventScroll:true});
 if(touched){notice('已更新关联部件 · 保留各页单独设置');const ref=items().find(o=>o.part===key);if(ref)lessonAck('reuse',{id:ref.id,part:key})}return true
}
function synchroniseParts(key,list,initial,root,tx,ty){
 const authoredScreen=dev;
 const part=doc.parts[key],old=part.tree,ids=new Map(old.map(n=>[n.id,n.part]));
 const stage=new Map(list.map(n=>[n.id,n])),keys=new Set(old.map(n=>n.part));
 const prev=new Map(initial.map(n=>[n.id,n])),prevRoot=prev.get(root),nextRoot=stage.get(root);
 for(const n of list){
  if(!ids.has(n.id))ids.set(n.id,id());
  if(n.id===root)delete n.parent;else if(!stage.has(n.parent))n.parent=root;
  delete n.part;delete n.local;delete n.style;delete n.own;delete n.variants;
 }
 const parentKey=n=>ids.get(n.parent);
 const edits=list.map(n=>{
  const before=prev.get(n.id);
  // Shared normalized vector geometry is not a responsive position or a
  // paint field. Keep older synthetic paths and existing mask bindings intact.
  const outline=n.kind==='path'&&editablePathShape(before)&&!sameField(before.pathData,n.pathData);
  if(outline)pathGeometry(n.pathData);
  return {n,id:ids.get(n.id),old:before,outline,fields:familyFields.filter(k=>!sameField(before?.[k],n[k]))}
 });
 const nextKeys=new Set(edits.map(e=>e.id));
 const screens=[0,1,2,3];
 // Preserve authored placement and local/viewport overrides. Only an inherited value follows the original.
 function update(t,e,seed,anchor,isSource){
  const n=e.n;
  // member() locates the same part in each instance. It publishes only an
  // inherited outline, not a local shape or the image's per-page source/fit.
  if(e.outline&&(isSource||sameField(t.pathData,seed?.pathData)))t.pathData=clone(n.pathData);
  const before=screens.map(d=>rawResolved(t,d)),defaults=screens.map(d=>rawResolved(seed,d));
   const heightChosen=n.kind==='frame'&&n.frameFitH===true&&e.old?.frameFitH!==true;
   const inheritsHeight=d=>isSource||sameField(before[d]?.h,defaults[d]?.h)&&sameField(before[d]?.frameFitH,defaults[d]?.frameFitH);
   // Carry the newly authored height rule with its linked geometry, never as
   // shared appearance or content. Other screens with authored heights stay local.
   if(heightChosen&&inheritsHeight(authoredScreen)){
    if(authoredScreen)((t.variants??={})[authoredScreen]??={}).frameFitH=true;
    else{
     t.frameFitH=true;
     if(isSource&&Object.hasOwn(t.variants?.[0]||{},'h'))t.variants[0].frameFitH=true;
    }
   }
  const edits=e.fields.filter(k=>!['text','link','source'].includes(k));
  if(authoredScreen){
   // A device master only changes inherited layout/appearance in its band.
   // Content, layer identity and structure remain shared across the site.
   const s=authoredScreen,prior=before[s],defaultsAt=defaults[s];
   const assign=(field,value)=>{((t.variants??={})[s]??={})[field]=clone(value)};
   for(const f of edits){
    if(!isSource&&!sameField(prior[f],defaultsAt[f]))continue;
    if(['name','hidden','locked','role'].includes(f))t[f]=clone(n[f]);
    else assign(f,n[f])
   }
   for(const k of ['x','y','w','h']){
    const pos=k==='x'||k==='y';
    const diff=round(n[k]-e.old[k]-(pos?nextRoot[k]-prevRoot[k]:0));if(!diff)continue;
    const actual=pos?round(prior[k]-anchor[s][k]):prior[k];
    const base=pos?round(e.old[k]-prevRoot[k]):e.old[k];
    if(!isSource&&Math.abs(actual-base)>.11)continue;
    assign(k,round(prior[k]+diff))
   }
   return
  }
  for(const f of edits){
   const inherited=screens.map(d=>isSource||sameField(before[d][f],defaults[d][f]));
   if(inherited[0]){
    if(t.own)delete t.own[f];
    if(t.style&&sty.includes(f))(t.own??={})[f]=clone(n[f]);
    else if(f in n)t[f]=clone(n[f]);else delete t[f];
   }
   for(const d of screens){
    const q=t.variants?.[d];if(!q||!(f in q)||!inherited[d])continue;
    if(!sameField(defaults[d][f],defaults[0][f])&&geo.includes(f)&&d!==0)continue;
    delete q[f]
   }
  }
  for(const k of ['x','y','w','h']){
   const pos=k==='x'||k==='y';
   const diff=round(n[k]-e.old[k]-(pos?nextRoot[k]-prevRoot[k]:0));
   if(!diff)continue;
   const normal=pos?round(before[0][k]-anchor[0][k]):before[0][k];
   const prior=pos?round(e.old[k]-prevRoot[k]):e.old[k];
   if(!isSource&&!sameField(normal,prior))continue;
   t[k]=round(t[k]+diff);
   for(const d of screens){
    const q=t.variants?.[d];if(!q||!(k in q))continue;
    const normal=pos?round(before[d][k]-anchor[d][k]):before[d][k];
    if(Math.abs(normal-prior*width(d)/doc.width)<.21)q[k]=round(q[k]+diff*width(d)/doc.width)
   }
  }
 }
 function materialize(nodes,isSource){
  const existing=new Map(nodes.map(n=>[n.part,n]));
  const anchor=screens.map(d=>rawResolved(existing.get(key),d));
  const mapped=new Map(edits.map(e=>[e.id,existing.get(e.id)?.id||id()]));
  const next=new Map(),visiting=new Set(),byID=new Map(edits.map(e=>[e.id,e]));
  function member(e){
   if(next.has(e.id))return next.get(e.id);
   if(visiting.has(e.id))throw Error('循环归属');
   visiting.add(e.id);
   const n=e.n,ancestor=byID.get(parentKey(n)),parent=ancestor&&member(ancestor);
   let t=existing.get(e.id);
   if(!t&&e.old&&!isSource){visiting.delete(e.id);next.set(e.id,null);return null}
   if(!t){
    if(!parent)return null;
    // Only a newly drawn layer is projected. Use its actual frame's authored
    // local coordinate system, never a guessed neighbouring object or paper width.
    t=clone(n);t.id=mapped.get(e.id);t.part=e.id;
    const base=ancestor.n;
    for(const d of screens){
     if(d===3&&!doc.custom)continue;
     const block=rawResolved(parent,d);
     const kx=block.w/Math.max(1,base.w),ky=block.h/Math.max(1,base.h),s=Math.min(kx,ky);
     const pos={
      x:round(block.x+(n.x-base.x)*kx),y:round(block.y+(n.y-base.y)*ky),
      w:Math.max(1,round(n.w*kx)),h:Math.max(1,round(n.h*ky))
     };
     for(const f of geo)if(!(f in pos)&&typeof n[f]==='number')pos[f]=round(n[f]*s);
     if(!d)Object.assign(t,pos);else (t.variants??={})[d]=pos
    }
   }else update(t,e,old.find(z=>z.part===e.id),anchor,isSource);
   if(e.id!==key&&parent)t.parent=parent.id;
   visiting.delete(e.id);next.set(e.id,t);return t
  }
  return edits.map(member).filter(Boolean)
 }
 const restructure=!sameField(list.map(n=>n.id),initial.map(n=>n.id));
 for(const page of doc.pages){
  for(const instance of page.layers.filter(n=>n.part===key)){
   const family=new Set([instance.id]);
   for(let i=0;i<page.layers.length;i++){const count=family.size;for(const f of page.layers)if(family.has(f.parent)&&keys.has(f.part))family.add(f.id);if(family.size===count)break}
   const members=page.layers.filter(t=>family.has(t.id));
   const updated=materialize(members,false);
   if(restructure){
    const at=page.layers.findIndex(t=>family.has(t.id));
    page.layers=page.layers.filter(t=>!family.has(t.id));
    page.layers.splice(at,0,...updated);
    for(const n of page.layers)if(family.has(n.parent)&&!updated.some(t=>t.id===n.parent))n.parent=instance.id;
   }
  }
 }
 const renewed=materialize(clone(old),true);
 for(const e of edits){
  const p=doc.parts[e.id]??={root:key,source:{},name:itemName(e.n)};
  if(e.id!==key)p.name=itemName(e.n);
  if(Object.hasOwn(p.source,'svgCompound')){
   if(!e.n.svgCompound||!sameField(e.n.svgCompound.paths.map(n=>n.id),p.source.svgCompound.paths.map(n=>n.id)))throw Error('原版需要保留各路径的身份和顺序；未应用。');
   p.source.svgCompound=clone(e.n.svgCompound)
  }else for(const f of ['text','link','source'])if((f!=='source'||!p.source.photoAssetRef)&&(f in e.n||f in p.source))p.source[f]=e.n[f]??null;
 }
 part.tree=renewed
}

// The same tree is projected in the ordinary workspace and on the original artboard.
const foldedParents=new Set(),layerOverviewVisited=new Set();
function heavyLayerBranches(){
 if(bench||master||partEdit||separateBoards()||compare||guide||tour)return [];
 const rows=sceneItems().filter(o=>onStaticBoard(o)),ids=new Set(rows.map(o=>o.id));
 if(rows.length<22)return [];
 const list=new Map();
 for(const o of rows){const k=ids.has(o.parent)?o.parent:null;if(!list.has(k))list.set(k,[]);list.get(k).push(o)}
 const roots=list.get(null)||[],branchSize=root=>{
  const seen=new Set(),work=[root];
  while(work.length){const o=work.pop();if(!o||seen.has(o.id))continue;seen.add(o.id);for(const c of list.get(o.id)||[])work.push(c)}
  return seen.size-1
 };
 const large=roots.map(o=>({o,size:branchSize(o)})).filter(b=>b.size>=10).sort((a,b)=>b.size-a.size);
 if(!large.length||large[0].size<rows.length/3)return [];
 let remaining=rows.length;return large.filter(b=>{if(remaining<=17)return false;remaining-=b.size;return true}).map(b=>b.o.id)
}
function seedLayerOverview(){
 if(section!=='layers'||bench||partEdit||compare||separateBoards()||guide||tour)return false;
 const key=pg().id;if(layerOverviewVisited.has(key))return false;
 layerOverviewVisited.add(key);
 const folds=heavyLayerBranches();if(!folds.length)return false;
 // Never hide an explicitly selected path when entering the view.
 const nodes=new Map(sceneItems().map(o=>[o.id,o])),keep=new Set();
 for(const k of sel){
  let o=nodes.get(k),steps=0;
  while(o&&steps++<nodes.size){keep.add(o.id);o=nodes.get(o.parent)}
 }
 for(const k of folds)if(!keep.has(k))foldedParents.add(k);
 return true
}

let clipWorkspaceView=null;
function clipWorkspaceContext(){
 if(!groupMaskLabForWorkspace())return null;
 const p=pg(),rules=groupMaskLabRulesFor(p);
 if(rules?.size!==1)return null;
 const [[key,record]]=rules,g=pageGroups(p).find(x=>x.id===key),source=p.layers.find(o=>o.id===record.source);
 if(!g||g.structure||!source||source.parent||g.members.includes(source.id))return null;
 const members=new Set(g.members),positions=p.layers.flatMap((o,i)=>members.has(o.id)&&!o.parent?[i]:[]);
 // A misordered legacy relationship remains inspectable using the real stack.
 const contiguous=positions.length===members.size&&positions.length>1&&positions.at(-1)-positions[0]+1===positions.length;
 return {p,g,source,record,members,contiguous,key:[doc.id,p.id,g.id].join(':')}
}
function clipWorkspaceCompareHandoff(d){
 if(!compare)return null;
 const c=clipWorkspaceContext(),r=currentNestedClipGroup(),g=currentVirtualGroup();
 if(!c?.contiguous||(!r&&c.g!==g))return null;
 const outer=r&&nestedClipForPage(c.p);if(r&&!outer)return null;
 const ids=outer?outer.owned:c.members;
 composePage(c.p,d);
 const visible=boardScene(c.p,d).some(o=>ids.has(o.id)&&!resolved(o,d).hidden);
 return {id:outer?r.id:g.id,outer:!!outer,visible}
}
function clipWorkspaceState(c){
 return clipWorkspaceView?.key===c.key?clipWorkspaceView:{key:c.key,flat:false,folded:false}
}
function clipWorkspaceModeButton(){
 const c=clipWorkspaceContext();if(!c?.contiguous)return '';
 const flat=clipWorkspaceState(c).flat;
 return B('clipWorkspaceMode','',flat?'裁切结构':'实际图层顺序','clipWorkspaceView',flat?'返回裁切结构':'查看实际图层顺序 · 拖动堆叠请用此视图')
}
function clipWorkspaceFocus(fallback='clipWorkspaceMode'){
 const c=clipWorkspaceContext(),list=$('#left .layerRows');if(!c||!list)return;
 const outer=currentNestedClipGroup(),action=outer?"selectGroup:"+outer.id:currentVirtualGroup()?.id===c.g.id?'selectGroup:'+c.g.id:sel.length===1?'select:'+sel[0]:null;
 const owned=sel.length===1&&(sel[0]===c.source.id||c.members.has(sel[0]));
 const target=(action&&list.querySelector('[data-a="'+CSS.escape(action)+'"]'))||
  ((owned||currentVirtualGroup()?.id===c.g.id)&&list.querySelector('[data-a="clipWorkspaceFold"]'))||$('#left [data-a="'+fallback+'"]');
 target?.focus({preventScroll:true})
}
function clipWorkspaceKeepFocus(action,key){
 $('#left [data-clip-row] [data-a="'+CSS.escape(action+':'+key)+'"]')?.focus({preventScroll:true})
}
function clipWorkspaceNavigate(a,el){
 const c=clipWorkspaceContext();if(!c?.contiguous||!$('#left')?.contains(el))return;
 const state=clipWorkspaceState(c);clipWorkspaceView={...state,[a==='clipWorkspaceMode'?'flat':'folded']:a==='clipWorkspaceMode'?!state.flat:!state.folded};
 render();
 if(a==='clipWorkspaceFold')$('#left [data-a=clipWorkspaceFold]')?.focus({preventScroll:true});
 else clipWorkspaceFocus()
}
function clipWorkspaceGroupHead(c,folded){
 const selected=currentVirtualGroup()===c.g,name=esc(c.g.name);
 const button=ico('clipWorkspaceFold',folded?'chevron-right':'chevron-down',folded?'展开裁切组':'收起裁切组','groupDisclosure','aria-expanded="'+!folded+'"');
 return '<div class="row plainGroup clipWorkspaceGroup '+(selected?'sel':'')+'" data-clip-row="group">'+button+
  B('selectGroup:'+c.g.id,'layers','<span>'+name+'</span><small>裁切组</small>','groupName','选择裁切组 · '+c.g.name,'aria-pressed="'+selected+'"')+'</div>'
}
function clipWorkspaceGroupProperties(g){
 const c=clipWorkspaceContext();if(c?.g!==g)return '';
 const status=groupMaskLabStatus(c.p,g,c.record),canSelect=!resolved(c.source).hidden;
 const control=B('select:'+c.source.id,'scan','定位裁切轮廓','clipLocate','定位裁切轮廓 · '+itemName(c.source),canSelect?'':'disabled');
 return group('路径蒙版',div('clipRoleContext',control+'<p>'+status+(nestedClipForPage()?.inner===g?'':' · 各屏共用')+(c.contiguous?'':' · 请在实际图层顺序查看')+'</p>'+(compare?'<small>对照中路径蒙版只读。</small>':'')))+groupShadowPanel(g)+groupInnerShadowPanel(g)
}
function clipWorkspaceRoleProperties(o){
 const c=clipWorkspaceContext();if(!c||!o)return '';
 const outer=nestedClipForPage(),topMask=outer?.r.mask?.sourceId===o.id,topLeaf=outer?.direct===o,mask=c.source===o||topMask;if(!mask&&!topLeaf&&!c.members.has(o.id))return '';
 const owner=topMask||topLeaf?outer.r:c.g,crumb=B('selectGroup:'+owner.id,'chevron-left',esc(owner.name),'clipGroupCrumb','返回所属组 · '+owner.name);
 const status=mask?(topMask?'外层裁切轮廓':'裁切轮廓')+' · 几何各屏共用':o.kind==='text'?'正文各屏共用':'组内'+(o.kind==='image'?'图片':'图形');
 const scopeLine=mask?'':((o.kind==='text'?'位置、排版与样式 · ':'位置与样式 · ')+(scope==='all'?'所有屏幕':'仅'+deviceNames[dev]));
 return div('clipRoleContext clipRoleScope',crumb+'<p>'+status+(scopeLine?'<small>'+scopeLine+'</small>':'')+'</p>')
}
function layerHierarchy(){
 const ordered=sceneItems().filter(o=>onStaticBoard(o)).slice().reverse(),map=new Map(ordered.map(n=>[n.id,n])),kids=new Map(),seen=new Set();
 for(const f of ordered){const key=map.has(f.parent)?f.parent:null;if(!kids.has(key))kids.set(key,[]);kids.get(key).push(f)}
 const nest=nestedClipForPage(),cut=clipWorkspaceContext(),inStructure=cut?.contiguous&&!clipWorkspaceState(cut).flat;
 const repeats=new Map();
 for(const layer of ordered){
  const key=layer.kind==='text'&&itemName(resolved(layer));
  if(key)repeats.set(key,(repeats.get(key)||0)+1)
 }
 // Show actual phone type sizes where tiny glyphs are still easy to select.
 const layerDetail=(v,f)=>{
  if(v.kind!=='text')return '';
  const repeated=repeats.get(itemName(v))>1;
  if(dev===2&&!bench&&!master&&!v.hidden&&!f.locked&&!separateBoards()){
   const local=Object.hasOwn(f.variants?.[dev]||{},'size');
   const tip=(repeated?'Y '+Math.round(v.y)+' · ':'')+(local?'手机单独字号':'当前字号')+' · 点按编辑'+(v.size<12?' · 小于 12 px':'');
   return '<small class="layerSize'+(v.size<12?' finePrint':'')+(local?' ownSize':'')+'" title="'+tip+'">'+round(v.size)+' px</small>'
  }
  return repeated?'<small class="rowOffset" aria-hidden="true">Y '+Math.round(v.y)+'</small>':''
 };
 const row=(f,depth,underClip=false)=>{
  if(seen.has(f.id))return '';seen.add(f.id);
  if(partEdit?.geometry)return '<div class="row layer treeRow '+(sel.includes(f.id)?'sel':'')+'">'+B('select:'+f.id,'',studioLayerMark(f,resolved(f))+'<span>'+esc(itemName(f))+'</span>','',itemName(f))+'</div>';
  const group=kids.has(f.id),folded=foldedParents.has(f.id);
  const toggle=group?ico('foldTree:'+f.id,folded?'chevron-right':'chevron-down',folded?'展开子层':'收起子层','branchArrow'):'';
  const v=resolved(f),own=!!rawResolved(f).hidden,local=layerVisibilityLocal(),action=layerVisibilityValue(f)?'显示':'隐藏';
  const where=local?'仅'+deviceNames[dev]:bench?'在原版':'共用底稿';
  const suffix=!local&&typeof f.variants?.[dev]?.hidden==='boolean'?' · 本屏单独设置保留':v.hidden&&!own?' · 当前随上层隐藏':'';
  const role=cut&&(cut.source.id===f.id?'mask':nest?.r.mask?.sourceId===f.id?'outer-mask':cut.members.has(f.id)||nest?.direct===f?'member':'');
   const label=underClip&&(role==='mask'||role==='outer-mask')?(role==='outer-mask'?'外层裁切轮廓':'裁切轮廓'):itemName(v);
   return '<div style="--branchSize:'+Math.min(64,depth*16)+'px;padding-left:'+Math.min(80,depth*16+(group?0:23))+'px" class="row layer treeRow '+(group?'treeParent ':'')+(sel.includes(f.id)&&(!underClip||currentVirtualGroup()!==cut.g)?'sel ':'')+(v.hidden?'dim':'')+'" data-layer="'+f.id+'" draggable="'+!underClip+'"'+(role?' data-clip-row="'+role+'"':'')+'>'+ 
    toggle+'<button data-a="select:'+f.id+'" title="'+esc(underClip&&(role==='mask'||role==='outer-mask')?label+' · '+itemName(v):itemName(v)+(editableVectorIdentity(f)?' · 可编辑矢量':''))+'">'+studioLayerMark(f,v,kids.get(f.id))+'<span>'+esc(label)+'</span>'+layerDetail(v,f)+'</button>'+
    ico('lock:'+f.id,f.locked?'lock':'lock-open',f.locked?'解锁':'锁定',f.locked?'':'quiet')+ico('hide:'+f.id,v.hidden?'eye-off':'eye',where+action+suffix,v.hidden?'':'quiet')+'</div>'+
    (group&&!folded?kids.get(f.id).map(ch=>row(ch,depth+1)).join(''):'')
 };
 const roots=kids.get(null)||[];
 // Render plain virtual groups inline as clean PS/Figma-style collapsible folders (with nested subgroups) in stack order
 const plainGroups=!bench&&!partEdit?pageGroups().filter(g=>!g.structure&&!groupMaskLabOwnsGroup(g)&&g.id!==(cut?.contiguous?cut.g.id:null)):[];
 const plainGroupById=new Map(plainGroups.map(g=>[g.id,g]));
 const plainMemberToGroup=new Map();
 for(const g of plainGroups)for(const m of g.members)plainMemberToGroup.set(m,g);
 const renderPlainGroup=(g,depth,list)=>{
  const focus=currentVirtualGroup(),iso=typeof activeIsolatedGroup==='function'?activeIsolatedGroup():null;
  const subGroups=plainGroups.filter(x=>x.parentGroup===g.id);
  const directMembers=list.filter(x=>g.members.includes(x.id));
  const totalCount=allGroupMemberIds(g).filter(id=>map.has(id)).length;
  const opened=expandedGroups.has(g.id)||iso?.id===g.id;
  const selectedGroup=g===focus;
  const disclosure=ico('foldGroup:'+g.id,opened?'chevron-down':'chevron-right',opened?'收起组成员':'展开组成员','groupDisclosure','aria-expanded="'+opened+'"');
  const pad=Math.min(64,depth*16);
  const head='<div style="--branchSize:'+pad+'px;padding-left:'+pad+'px" class="row plainGroup folderGroup '+(selectedGroup?'sel':'')+(iso?.id===g.id?' isolated':'')+'" data-group="'+g.id+'" draggable="true">'+disclosure+
   B('selectGroup:'+g.id,'layers','<span>'+esc(g.name)+'</span><small>'+totalCount+'</small>','groupName',g.name+' · '+totalCount+' 个对象（单击选整组，右键可取消编组/重命名，双击画布隔离编辑）')+'</div>';
  if(!opened)return head;
  // Render nested subgroups and direct members interleaved in stack order
  const emittedSubs=new Set();
  const subMemberOwner=new Map();
  for(const sub of subGroups)for(const mid of allGroupMemberIds(sub))subMemberOwner.set(mid,sub);
  const directSet=new Set(g.members);
  const body=list.map(n=>{
   const sub=subMemberOwner.get(n.id);
   if(sub){if(emittedSubs.has(sub.id))return '';emittedSubs.add(sub.id);return renderPlainGroup(sub,depth+1,list)}
   if(directSet.has(n.id))return row(n,depth+1);
   return '';
  }).join('');
  return head+body;
 };
 const renderRootsInline=(list)=>{
  const emittedTop=new Set();
  return list.map(n=>{
   const direct=plainMemberToGroup.get(n.id);
   if(!direct)return row(n,0);
   let top=direct,guard=0;
   while(top.parentGroup&&plainGroupById.has(top.parentGroup)&&guard++<20)top=plainGroupById.get(top.parentGroup);
   if(emittedTop.has(top.id))return '';
   emittedTop.add(top.id);
   return renderPlainGroup(top,0,list);
  }).join('');
 };
 const nonPlainVirtual=()=>virtualLayerIndex(cut?.contiguous?cut.g.id:null,plainGroups.map(g=>g.id));
 if(!inStructure)return nonPlainVirtual()+(renderRootsInline(roots)||'<p class="empty">在画布上添加第一个对象</p>');
 const first=roots.find(o=>cut.members.has(o.id)),folded=clipWorkspaceState(cut).folded;
 const branch=()=>'<div class="clipWorkspaceBranch" data-clip-branch role="group" aria-label="裁切组 · '+esc(cut.g.name)+'">'+clipWorkspaceGroupHead(cut,folded)+
  (folded?'':row(cut.source,1,true)+roots.filter(o=>cut.members.has(o.id)).map(o=>row(o,1,true)).join(''))+'</div>';
 if(nest?.inner===cut.g){
  const {r,owned,direct}=nest,contour=map.get(r.mask?.sourceId),tops=roots.filter(o=>owned.has(o.id)),opened=expandedGroups.has(r.id),on=currentNestedClipGroup()===r;
  const button=ico('nestedClipFold:'+r.id,opened?'chevron-down':'chevron-right',opened?'收起外层组':'展开外层组','groupDisclosure','aria-expanded="'+opened+'"');
  const parent='<div class="clipWorkspaceBranch" data-nested-branch role="group" aria-label="'+esc(r.name)+'"><div class="row plainGroup clipWorkspaceGroup '+(on?'sel':'')+'">'+button+
   B('selectGroup:'+r.id,'layers','<span>'+esc(r.name)+'</span><small>外层组</small>','groupName','选择外层组 · '+r.name,'aria-pressed="'+on+'"')+'</div>'+
   (opened?'<div class="nestedClipChildren">'+(contour?row(contour,0,true):'')+tops.map(o=>o===first?branch():o===direct?row(o,0,true):'').join('')+'</div>':'')+'</div>';
  return nonPlainVirtual()+roots.map(o=>o===tops[0]?parent:o===cut.source||o===contour||owned.has(o.id)?'':row(o,0)).join('')
 }
 return nonPlainVirtual()+roots.map(o=>o===first?branch():o===cut.source||cut.members.has(o.id)?'':row(o,0)).join('')
}
function partLeft(){
 return div('layers',div('blockhead','<strong>'+esc(partEdit.name)+'</strong>'+label('原版','count'))+div('layerRows',layerHierarchy()))+pageStrip()
}
function glassComponent(){
 const fx=(type,color,extra={})=>({...newPaint(type,'shape'),color,alpha:100,...extra});
 const grad=(from,to,angle=180,alpha=100)=>fx('linear',from,{endColor:to,angle,alpha});
 const stroke=(color,alpha=90,width=1)=>fx('stroke',color,{alpha,width});
 const inset=(color,y,alpha,radius=1)=>fx('inner',color,{y,alpha,radius});
 const shadow=(y,radius,alpha)=>fx('shadow','#132d50',{y,radius,alpha});
 const parts=[];
 function rect(parent,kind,name,x,y,w,h,r,color,paints,extra={}){
  const o=shape(kind,x,y,w,h,{name,r,color,paints,...extra});if(parent)o.parent=parent.id;parts.push(o);return o
 }
 function words(parent,name,s,x,y,size,w,h,color,extra={}){
  const o=text(s,x,y,size,{w,h,lh:h,color,name,parent:parent.id,...extra});parts.push(o);return o
 }
 const f=rect(null,'frame','玻璃档案窗',0,0,560,310,19,'transparent',[stroke('#305e85',86),inset('#ffffff',3,86),inset('#44709b',-4,39,9),grad('#eaf9ff','#a2c1dd',150,90),shadow(8,19,28)]);
 const h=rect(f,'frame','玻璃标题栏',6,6,548,47,14,'#4974a8',[stroke('#1f4871',70),inset('#e2fbff',2,93),grad('#ddfdff','#1963b1',174,63),grad('#659bdb','#254070',90)]);
 rect(h,'rect','弧面高光',8,8,544,20,12,'transparent',[grad('#ffffff','#f2ffff',180,44)]);
 const icon=rect(h,'circle','信标图标',24,19,20,20,10,'#348ec0',[stroke('#223b61',60),inset('#ffffff',1,89),grad('#effcff','#0076bf',145),shadow(2,4,24)]);
 rect(h,'circle','光点',29,22,8,5,3,'#ffffff',[],{opacity:73});
 words(h,'窗口标题','AQUA   /   ARCHIVE',56,13,16,348,32,'#16334c',{weight:700,spacing:1.6});
 for(let i=0;i<3;i++)rect(h,'circle','指示器 '+(i+1),476+i*23,22,14,14,7,'#6d94bf',[stroke('#264564',66),grad('#ffffff',i===2?'#44719e':'#c0ddea',175)]);
 const stage=rect(f,'frame','内容底板',9,58,542,243,11,'#fafcfe',[stroke('#6282a3',76),inset('#324961',2,14,6),grad('#ffffff','#e4edf4',157,76)]);
 const picture=img('paper',23,73,194,214,'封面影像');picture.parent=stage.id;picture.r=6;parts.push(picture);
 words(stage,'索引','OBJECTS    /    01',241,87,11,268,20,'#4c6b86',{weight:700,spacing:2});
 words(stage,'档案题名','折射研究室',239,116,30,273,44,'#122f4d',{weight:700});
 words(stage,'档案简介','光从一个界面穿过另一个界面，\n在折痕处留下银色的记忆。',241,170,15,281,48,'#375168',{lh:24,role:'body'});
 const call=rect(stage,'frame','阅读按钮',241,239,140,36,18,'#daeeff',[stroke('#36618e',75),inset('#ffffff',2,96),grad('#ffffff','#76b2df',175,82),shadow(2,4,17)],{link:doc.pages.length>1?(pi+1)%doc.pages.length:null});
 rect(call,'rect','按钮高光',245,241,132,14,10,'transparent',[grad('#ffffff','#effbff',180,50)]);
 words(call,'按钮文字','阅读档案   ↗',258,247,14,106,20,'#193c5c',{align:'center',weight:600});
 // Explicit designs, only for this reusable original. A tablet keeps the two-column
 // layout; the narrow design moves the image above the article, not tiny type.
 const mobile=[
  [0,0,348,470],[6,6,336,45],[8,8,332,20],[18,18,20,20],[23,21,8,5],
  [47,13,204,30,14,30],[275,22,12,12],[295,22,12,12],[315,22,12,12],
  [9,57,330,404],[21,69,306,159],[29,247,285,18,12,18],
  [27,273,294,38,25,38],[29,320,292,50,16,25],[29,389,168,46],[34,392,158,18],[50,400,126,24,16,24]
 ];
 for(const [i,n] of parts.entries()){
  const [x,y,w,h,size,lh]=mobile[i];
  const tablet=Object.fromEntries(geo.filter(k=>typeof n[k]==='number').map(k=>[k,n[k]]));
  const phone={x,y,w,h,...(size?{size,lh,spacing:i===5?.8:n.spacing}:{})};
  if(n.r)phone.r=i===14?23:n.r;
  n.variants={1:tablet,2:phone}
 }
 return parts
}

function aeroMeniscus(pill){
 return pill
  ?{commands:[{type:'M',values:[165,0]},{type:'L',values:[835,0]},{type:'C',values:[945,0,1000,250,1000,660]},{type:'C',values:[1000,900,760,1000,500,1000]},{type:'C',values:[240,1000,0,900,0,660]},{type:'C',values:[0,250,55,0,165,0]},{type:'Z',values:[]}]}
  :{commands:[{type:'M',values:[42,0]},{type:'L',values:[958,0]},{type:'C',values:[986,0,1000,120,1000,280]},{type:'L',values:[1000,660]},{type:'C',values:[1000,900,760,1000,500,1000]},{type:'C',values:[240,1000,0,900,0,660]},{type:'L',values:[0,280]},{type:'C',values:[0,120,14,0,42,0]},{type:'Z',values:[]}]};
}

function aquaButtonComponent(pill=true){
 const fx=(type,color,extra={})=>({...newPaint(type,'shape'),color,alpha:100,...extra});
 const stk=(color,width=1,alpha=96)=>fx('stroke',color,{width,alpha,place:'inside'});
 const inn=(color,x,y,radius,alpha)=>fx('inner',color,{x,y,radius,spread:0,alpha});
 const shd=(color,x,y,radius,alpha)=>fx('shadow',color,{x,y,radius,spread:0,alpha});
 const lin=(color,endColor,angle=180,stops=[],extra={})=>fx('linear',color,{endColor,angle,...(stops.length?{stops}:{}),...extra});
 const rad=(color,endColor,cx,cy,rx,ry,stops=[],extra={})=>fx('radial',color,{endColor,cx,cy,rx,ry,...(stops.length?{stops}:{}),...extra});
 const w=pill?132:124,h=pill?36:32,r=pill?18:6,mw=pill?140:132,mh=pill?38:34,mr=pill?19:6;
 const ix=pill?3:2;
 const root=shape('frame',0,0,w,h,{
  name:pill?'蓝玻璃胶囊按钮':'蓝玻璃矩形按钮',r,color:'#0c5bc9',
  motion:{state:'hover',effect:'lift',ms:160},
  paints:[
   stk('#1b70c6',1,96),
   inn('#b8eaff',0,1,0,70),
   inn('#38d8ff',2,0,4,52),
   inn('#38d8ff',-2,0,4,52),
   inn('#58f0ff',0,-1,3,94),
   rad('#8ef8ff','#00c4ff',50,100,52,38,[{at:48,color:'#24e2ff',alpha:48},{at:86,color:'#00c4ff',alpha:0}],{startAlpha:86,endAlpha:0}),
   rad('#3ceeff','#0aa4ff',50,100,86,76,[{at:38,color:'#10cbff',alpha:80},{at:70,color:'#0aa4ff',alpha:28},{at:90,color:'#0aa4ff',alpha:0}],{startAlpha:96,endAlpha:0}),
   lin('#063d9c','#38dcff',180,[{at:22,color:'#0a56c4'},{at:44,color:'#0e6fe0'},{at:62,color:'#128cf2'},{at:82,color:'#16b4ff'}]),
   shd('#ffffff',0,1,0,72),
   shd('#0c86e4',0,3,9,40)
  ]
 });
 const gloss=shape('path',ix,1,w-ix*2,Math.round(h*.48),{
  name:'顶部曲面高光',parent:root.id,color:'transparent',pathData:aeroMeniscus(pill),
  paints:[lin('#ffffff','#ffffff',180,[{at:48,color:'#eafaff',alpha:62},{at:86,color:'#d2f4ff',alpha:20}],{startAlpha:96,endAlpha:0})]
 });
 const glint=shape('rect',Math.round(w*.14),h-3,Math.round(w*.72),2,{
  name:'底边透光回光',parent:root.id,r:1,color:'transparent',
  paints:[lin('#48ecff','#48ecff',90,[{at:26,color:'#38e6ff',alpha:70},{at:50,color:'#9cfaff',alpha:96},{at:74,color:'#38e6ff',alpha:70}],{startAlpha:0,endAlpha:0})]
 });
 const labelText=text(pill?'开始浏览':'查看详情',0,Math.round((h-18)/2),13,{
  name:'按钮文字',parent:root.id,w,h:18,lh:18,align:'center',weight:600,font:'Microsoft YaHei',
  color:'#ffffff',shadow:true,dx:0,dy:1,blur:2,ink:'#042a66'
 });
 const parts=[root,gloss,glint,labelText];
 const mobile=[
  [0,0,mw,mh,mr],
  [ix,1,mw-ix*2,Math.round(mh*.48)],
  [Math.round(mw*.14),mh-3,Math.round(mw*.72),2,1],
  [0,Math.round((mh-18)/2),mw,18]
 ];
 for(const [i,n] of parts.entries()){
  const [x,y,nw,nh,nr]=mobile[i];
  const tablet=Object.fromEntries(geo.filter(k=>typeof n[k]==='number').map(k=>[k,n[k]]));
  const tk=n.kind==='text'?{size:n.size,lh:n.lh}:{};
  n.variants={1:{...tablet,...tk},2:{x,y,w:nw,h:nh,...(nr!=null?{r:nr}:{}),...tk}}
 }
 return parts
}

function pearlButtonComponent(pill=true){
 const fx=(type,color,extra={})=>({...newPaint(type,'shape'),color,alpha:100,...extra});
 const stk=(color,width=1,alpha=95)=>fx('stroke',color,{width,alpha,place:'inside'});
 const inn=(color,x,y,radius,alpha)=>fx('inner',color,{x,y,radius,spread:0,alpha});
 const shd=(color,x,y,radius,alpha)=>fx('shadow',color,{x,y,radius,spread:0,alpha});
 const lin=(color,endColor,angle=180,stops=[],extra={})=>fx('linear',color,{endColor,angle,...(stops.length?{stops}:{}),...extra});
 const rad=(color,endColor,cx,cy,rx,ry,stops=[],extra={})=>fx('radial',color,{endColor,cx,cy,rx,ry,...(stops.length?{stops}:{}),...extra});
 const blurBg=(radius=8)=>fx('backdrop','#bfe2f5',{radius});
 const w=pill?132:124,h=pill?36:32,r=pill?18:6,mw=pill?140:132,mh=pill?38:34,mr=pill?19:6;
 const ix=pill?3:2;
 const root=shape('frame',0,0,w,h,{
  name:pill?'高透白玻璃胶囊按钮':'高透白玻璃矩形按钮',r,color:'transparent',
  motion:{state:'hover',effect:'lift',ms:160},
  paints:[
   blurBg(8),
   stk('#5490ca',1,95),
   inn('#ffffff',0,1,0,96),
   inn('#c0e6ff',2,0,4,66),
   inn('#c0e6ff',-2,0,4,66),
   inn('#ffffff',0,-1,3,98),
   rad('#ffffff','#e8f6ff',50,100,68,48,[{at:54,color:'#ffffff',alpha:92},{at:86,color:'#e8f6ff',alpha:0}],{startAlpha:100,endAlpha:0}),
   rad('#ffffff','#d8efff',50,100,92,70,[{at:46,color:'#f8fcff',alpha:90},{at:74,color:'#e0f2ff',alpha:34},{at:90,color:'#d8efff',alpha:0}],{startAlpha:100,endAlpha:0}),
   lin('#6eaee4','#ffffff',180,[{at:28,color:'#78b6e8',alpha:88},{at:48,color:'#6caae2',alpha:90},{at:63,color:'#aed7fa',alpha:86},{at:81,color:'#ebf6ff',alpha:96}],{startAlpha:86,endAlpha:98}),
   shd('#ffffff',0,1,0,88),
   shd('#1462b6',0,3,9,26)
  ]
 });
 const gloss=shape('path',ix,1,w-ix*2,Math.round(h*.45),{
  name:'顶部曲面高光',parent:root.id,color:'transparent',pathData:aeroMeniscus(pill),
  paints:[lin('#ffffff','#ffffff',180,[{at:50,color:'#ffffff',alpha:84},{at:84,color:'#f4faff',alpha:24}],{startAlpha:100,endAlpha:0})]
 });
 const glint=shape('rect',Math.round(w*.14),h-3,Math.round(w*.72),2,{
  name:'底边透白回光',parent:root.id,r:1,color:'transparent',
  paints:[lin('#ffffff','#ffffff',90,[{at:26,color:'#f2faff',alpha:82},{at:50,color:'#ffffff',alpha:100},{at:74,color:'#f2faff',alpha:82}],{startAlpha:0,endAlpha:0})]
 });
 const labelText=text(pill?'了解更多':'切换选项',0,Math.round((h-18)/2),13,{
  name:'按钮文字',parent:root.id,w,h:18,lh:18,align:'center',weight:600,font:'Microsoft YaHei',
  color:'#0c386a',shadow:true,dx:0,dy:1,blur:1,ink:'#ffffff'
 });
 const parts=[root,gloss,glint,labelText];
 const mobile=[
  [0,0,mw,mh,mr],
  [ix,1,mw-ix*2,Math.round(mh*.45)],
  [Math.round(mw*.14),mh-3,Math.round(mw*.72),2,1],
  [0,Math.round((mh-18)/2),mw,18]
 ];
 for(const [i,n] of parts.entries()){
  const [x,y,nw,nh,nr]=mobile[i];
  const tablet=Object.fromEntries(geo.filter(k=>typeof n[k]==='number').map(k=>[k,n[k]]));
  const tk=n.kind==='text'?{size:n.size,lh:n.lh}:{};
  n.variants={1:{...tablet,...tk},2:{x,y,w:nw,h:nh,...(nr!=null?{r:nr}:{}),...tk}}
 }
 return parts
}

function aeroPanelComponent(){
 const fx=(type,color,extra={})=>({...newPaint(type,'shape'),color,alpha:100,...extra});
 const stk=(color,width=1,alpha=96)=>fx('stroke',color,{width,alpha,place:'inside'});
 const inn=(color,x,y,radius,alpha)=>fx('inner',color,{x,y,radius,spread:0,alpha});
 const shd=(color,x,y,radius,alpha)=>fx('shadow',color,{x,y,radius,spread:0,alpha});
 const lin=(color,endColor,angle=180,stops=[],extra={})=>fx('linear',color,{endColor,angle,...(stops.length?{stops}:{}),...extra});
 const rad=(color,endColor,cx,cy,rx,ry,stops=[],extra={})=>fx('radial',color,{endColor,cx,cy,rx,ry,...(stops.length?{stops}:{}),...extra});
 const blurBg=(radius=10)=>fx('backdrop','#bfe2f5',{radius});
 const root=shape('frame',0,0,460,220,{
  name:'银雾圆珠玻璃模块',r:6,color:'transparent',
  paints:[
   blurBg(10),stk('#5c95c8',1,96),inn('#ffffff',0,1,0,98),inn('#b6daf6',0,-1,2,42),
   lin('#ffffff','#deedf9',180,[{at:46,color:'#f3f9fe',alpha:93},{at:84,color:'#e6f3fc',alpha:94}],{startAlpha:96,endAlpha:95}),
   shd('#0f4a8e',0,4,14,18),shd('#124886',0,1,2,12)
  ]
 });
 const bar=shape('frame',1,1,458,30,{
  name:'银雾标题栏',parent:root.id,r:5,color:'#dcecf9',
  paints:[
   inn('#ffffff',0,1,0,100),inn('#7cb8ec',0,-1,1,74),
   lin('#ffffff','#ffffff',180,[{at:42,color:'#ffffff',alpha:54},{at:48,color:'#ffffff',alpha:0}],{startAlpha:92,endAlpha:0}),
   lin('#eef7fe','#f7fbff',180,[{at:43,color:'#d6e9f9'},{at:49,color:'#a8cceb'},{at:55,color:'#bddaf3'},{at:84,color:'#e4f2fd'}])
  ]
 });
 const line=shape('rect',1,31,458,1,{name:'标题底线',parent:root.id,color:'#70a2cf'});
 const bead=shape('circle',10,10,11,11,{
  name:'高光圆珠',parent:root.id,r:6,color:'#1b82e2',
  paints:[
   stk('#1a66b2',1,94),inn('#aaf8ff',0,-1,2,92),
   rad('#ffffff','#ffffff',42,22,62,44,[{at:42,color:'#dcf6ff',alpha:66},{at:78,color:'#dcf6ff',alpha:0}],{startAlpha:98,endAlpha:0}),
   rad('#a6f4ff','#0c52a8',50,82,100,100,[{at:48,color:'#2ea0f2'}]),
   shd('#104684',0,1,2,34)
  ]
 });
 const title=text('模块标题',27,7,12.5,{name:'模块标题字',parent:root.id,w:200,h:18,lh:18,weight:700,font:'Microsoft YaHei',color:'#113f6e',shadow:true,dx:0,dy:1,blur:0,ink:'#ffffff'});
 const meta=text('MODULE · 01',322,8,10.5,{name:'右侧标注',parent:root.id,w:126,h:16,lh:16,weight:600,align:'right',font:'Courier New',color:'#3d6992',shadow:true,dx:0,dy:1,blur:0,ink:'#ffffff'});
 const body=text('可自由放置图文、展窗或按钮的晴空玻璃容器模块。',16,50,12.5,{name:'模块正文',parent:root.id,w:428,h:44,lh:20,font:'Microsoft YaHei',color:'#254a70',paragraph:true});
 const parts=[root,bar,line,bead,title,meta,body];
 const mobile=[[0,0,348,210],[1,1,346,30],[1,31,346,1],[10,10,11,11],[27,7,180,18],[214,8,122,16],[16,48,316,52]];
 for(const [i,n] of parts.entries()){
  const [x,y,w,h]=mobile[i];
  const tablet=Object.fromEntries(geo.filter(k=>typeof n[k]==='number').map(k=>[k,n[k]]));
  const tk=n.kind==='text'?{size:n.size,lh:n.lh}:{};
  n.variants={1:{...tablet,...tk},2:{x,y,w,h,...(n.r?{r:n.r}:{}),...tk}}
 }
 return parts
}

function aeroWorkCardComponent(){
 const fx=(type,color,extra={})=>({...newPaint(type,'shape'),color,alpha:100,...extra});
 const stk=(color,width=1,alpha=96)=>fx('stroke',color,{width,alpha,place:'inside'});
 const inn=(color,x,y,radius,alpha)=>fx('inner',color,{x,y,radius,spread:0,alpha});
 const shd=(color,x,y,radius,alpha)=>fx('shadow',color,{x,y,radius,spread:0,alpha});
 const lin=(color,endColor,angle=180,stops=[],extra={})=>fx('linear',color,{endColor,angle,...(stops.length?{stops}:{}),...extra});
 const rad=(color,endColor,cx,cy,rx,ry,stops=[],extra={})=>fx('radial',color,{endColor,cx,cy,rx,ry,...(stops.length?{stops}:{}),...extra});
 const blurBg=(radius=6)=>fx('backdrop','#bfe2f5',{radius});
 const root=shape('frame',0,0,196,196,{
  name:'玻璃作品小卡片',r:6,color:'#ffffff',motion:{state:'hover',effect:'lift',ms:160},
  paints:[stk('#7aaad4',1,96),inn('#ffffff',0,1,0,100),inn('#b8daf4',0,-1,2,50),lin('#ffffff','#dcecf9',180,[{at:58,color:'#f2f8fe'}]),shd('#145294',0,3,8,14)]
 });
 const thumbBox=shape('frame',7,7,182,96,{
  name:'作品封面',parent:root.id,r:4,color:'#72c4f8',
  paints:[
   stk('#5c96cc',1,95),inn('#ffffff',0,1,2,82),
   lin('#ffffff','#ffffff',180,[{at:32,color:'#e4f7ff',alpha:28},{at:46,color:'#ffffff',alpha:0}],{startAlpha:64,endAlpha:0}),
   rad('#ffffff','#3ca4f2',58,38,64,72,[{at:38,color:'#c4f4ff',alpha:58},{at:78,color:'#3ca4f2',alpha:0}],{startAlpha:92,endAlpha:0}),
   lin('#146fd8','#9ae4ff',155,[{at:50,color:'#4cb6fb'}])
  ]
 });
 const orb=shape('circle',108,24,54,54,{
  name:'静物晶球',parent:root.id,r:27,color:'transparent',
  paints:[
   stk('#ffffff',1,78),inn('#ffffff',0,2,6,92),inn('#82ecff',0,-8,20,72),
   rad('#ffffff','#ffffff',36,20,56,32,[{at:46,color:'#e6faff',alpha:54},{at:82,color:'#ffffff',alpha:0}],{startAlpha:96,endAlpha:0}),
   rad('#ffffff','#0a4aa2',34,26,100,100,[{at:32,color:'#a4eeff',alpha:46},{at:70,color:'#1a84e2',alpha:24}],{startAlpha:88,endAlpha:16}),
   shd('#0a4894',0,6,18,22)
  ]
 });
 const badge=shape('frame',13,13,42,16,{
  name:'序号徽章',parent:root.id,r:8,color:'transparent',
  paints:[blurBg(6),stk('#ffffff',1,72),lin('#ffffff','#d8f0ff',180,[],{startAlpha:62,endAlpha:38})]
 });
 const badgeTxt=text('NO.01',13,14,9,{name:'序号字',parent:root.id,w:42,h:14,lh:14,weight:700,align:'center',font:'Courier New',color:'#104072'});
 const nameTxt=text('玻璃球与晴空',10,111,12.5,{name:'作品名',parent:root.id,w:176,h:18,lh:18,weight:700,font:'Microsoft YaHei',color:'#124272'});
 const subTxt=text('2026 · 静物摄影',10,131,10.5,{name:'作品标注',parent:root.id,w:176,h:16,lh:15,font:'Courier New',color:'#4c749c'});
 const sep=shape('rect',10,155,176,1,{name:'底分隔线',parent:root.id,color:'#cfe3f5'});
 const cta=text('查看详情 »',10,163,11.5,{name:'详情链接',parent:root.id,w:176,h:16,lh:16,weight:600,underline:true,font:'Microsoft YaHei',color:'#0d5db4'});
 const parts=[root,thumbBox,orb,badge,badgeTxt,nameTxt,subTxt,sep,cta];
 const mobile=[[0,0,342,188],[8,8,326,98],[214,24,60,60],[14,14,44,17],[14,15,44,15],[10,114,322,18],[10,134,322,16],[10,154,322,1],[10,161,322,16]];
 for(const [i,n] of parts.entries()){
  const [x,y,w,h]=mobile[i];
  const tablet=Object.fromEntries(geo.filter(k=>typeof n[k]==='number').map(k=>[k,n[k]]));
  const tk=n.kind==='text'?{size:n.size,lh:n.lh}:{};
  n.variants={1:{...tablet,...tk},2:{x,y,w,h,...(n.r?{r:i===2?30:n.r}:{}),...tk}}
 }
 return parts
}

const AERO_STYLE_PRESETS=[
 {
  key:'skyBlueGlass',group:'glass',name:'晴空钴蓝玻璃',create:'pill',color:'#0c7ee8',
  chip:'linear-gradient(180deg,rgba(255,255,255,.72) 0%,rgba(255,255,255,.08) 46%,rgba(255,255,255,0) 50%),radial-gradient(ellipse 84% 72% at 50% 100%,rgba(90,244,255,.94),rgba(16,200,255,0) 80%),linear-gradient(180deg,#063d9c 0%,#0e6fe0 48%,#16b4ff 84%,#38dcff 100%)',
  chipBorder:'#1b70c6',
  build:(fx,stk,inn,shd,lin,rad,blurBg)=>[
   stk('#1b70c6',1,96),inn('#ffffff',0,1,0,84),inn('#38dcff',0,-2,7,82),
   rad('#8ef8ff','#24e2ff',50,96,52,38,[{at:50,color:'#58f0ff',alpha:74},{at:86,color:'#24e2ff',alpha:0}],{startAlpha:96,endAlpha:0}),
   rad('#3ceeff','#10cbff',50,100,86,76,[{at:38,color:'#1ed2ff',alpha:76},{at:72,color:'#0aa4ff',alpha:28},{at:92,color:'#00c4ff',alpha:0}],{startAlpha:92,endAlpha:0}),
   lin('#ffffff','#ffffff',180,[{at:42,color:'#e4f8ff',alpha:32},{at:49,color:'#ffffff',alpha:0}],{startAlpha:72,endAlpha:0}),
   lin('#063d9c','#38dcff',180,[{at:18,color:'#0a56c4'},{at:38,color:'#0e6fe0'},{at:58,color:'#128cf2'},{at:78,color:'#16b4ff'}]),
   shd('#0b56b2',0,4,10,34)
  ]
 },
 {
  key:'crystalWhiteGlass',group:'glass',name:'高透白晶玻璃',create:'pill',color:'transparent',
  chip:'linear-gradient(180deg,rgba(255,255,255,.92) 0%,rgba(255,255,255,.22) 44%,rgba(255,255,255,0) 48%),radial-gradient(ellipse 80% 60% at 50% 100%,#ffffff 0%,rgba(235,246,255,0) 84%),linear-gradient(180deg,#70b0e4 0%,#78b6e8 30%,#6caae2 48%,#b4daf9 68%,#ffffff 100%)',
  chipBorder:'#5490ca',
  build:(fx,stk,inn,shd,lin,rad,blurBg)=>[
   blurBg(8),stk('#5490ca',1,95),inn('#ffffff',0,1,0,96),inn('#c0e6ff',2,0,4,66),inn('#c0e6ff',-2,0,4,66),inn('#ffffff',0,-1,3,98),
   rad('#ffffff','#e8f6ff',50,100,68,48,[{at:54,color:'#ffffff',alpha:92},{at:86,color:'#e8f6ff',alpha:0}],{startAlpha:100,endAlpha:0}),
   rad('#ffffff','#d8efff',50,100,92,70,[{at:46,color:'#f8fcff',alpha:90},{at:74,color:'#e0f2ff',alpha:34},{at:90,color:'#d8efff',alpha:0}],{startAlpha:100,endAlpha:0}),
   lin('#ffffff','#ffffff',180,[{at:40,color:'#f6fbff',alpha:48},{at:48,color:'#ffffff',alpha:0}],{startAlpha:92,endAlpha:0}),
   lin('#6eaee4','#ffffff',180,[{at:28,color:'#78b6e8',alpha:88},{at:48,color:'#6caae2',alpha:90},{at:63,color:'#aed7fa',alpha:86},{at:81,color:'#ebf6ff',alpha:96}],{startAlpha:86,endAlpha:98}),
   shd('#1462b6',0,3,9,24)
  ]
 },
 {
  key:'silverTitleGlass',group:'glass',name:'银雾玻璃标题栏',create:'bar',color:'#d8eaf9',
  chip:'linear-gradient(180deg,rgba(255,255,255,.88) 0%,rgba(255,255,255,.15) 44%,rgba(255,255,255,0) 50%),linear-gradient(180deg,#eef7fe 0%,#d4e8f9 42%,#a8cceb 49%,#bddaf3 56%,#f7fbff 100%)',
  chipBorder:'#70a2cf',
  build:(fx,stk,inn,shd,lin,rad,blurBg)=>[
   stk('#70a2cf',1,92),inn('#ffffff',0,1,0,100),inn('#8ec4f0',0,-1,1,52),
   lin('#ffffff','#ffffff',180,[{at:42,color:'#f6fbff',alpha:42},{at:50,color:'#ffffff',alpha:0}],{startAlpha:90,endAlpha:0}),
   lin('#eef7fe','#f7fbff',180,[{at:42,color:'#d4e8f9'},{at:49,color:'#a8cceb'},{at:56,color:'#bddaf3'},{at:84,color:'#e4f2fd'}])
  ]
 },
 {
  key:'frostedCardGlass',group:'glass',name:'毛玻璃容器底板',create:'card',color:'transparent',
  chip:'linear-gradient(180deg,#ffffff 0%,#f2f9fe 52%,#dcecf9 100%)',
  chipBorder:'#649ace',
  build:(fx,stk,inn,shd,lin,rad,blurBg)=>[
   blurBg(10),stk('#5c95c8',1,96),inn('#ffffff',0,1,0,98),inn('#b6daf6',0,-1,2,46),
   lin('#ffffff','#deedf9',180,[{at:46,color:'#f3f9fe',alpha:94},{at:84,color:'#e6f3fc',alpha:95}],{startAlpha:96,endAlpha:95}),
   shd('#0f4a8e',0,5,16,18)
  ]
 },
 {
  key:'aeroCrystalOrb',group:'graphic',name:'晴空晶球质感',create:'orb',color:'transparent',
  chip:'radial-gradient(ellipse 56% 34% at 36% 22%,rgba(255,255,255,.95),rgba(255,255,255,0) 78%),radial-gradient(circle at 36% 28%,#ffffff 0%,#98ecff 36%,#1a84e2 74%,#0a4aa2 100%)',
  chipBorder:'#80c8f4',
  build:(fx,stk,inn,shd,lin,rad,blurBg)=>[
   stk('#ffffff',1,80),inn('#ffffff',0,2,6,94),inn('#82ecff',0,-8,20,74),
   rad('#ffffff','#ffffff',36,20,56,32,[{at:46,color:'#e6faff',alpha:54},{at:82,color:'#ffffff',alpha:0}],{startAlpha:96,endAlpha:0}),
   rad('#ffffff','#0a4aa2',34,26,100,100,[{at:32,color:'#a4eeff',alpha:48},{at:70,color:'#1a84e2',alpha:28}],{startAlpha:88,endAlpha:22}),
   shd('#0a4894',0,6,18,24)
  ]
 },
 {
  key:'skyStudioBackdrop',group:'graphic',name:'晴空流光底板',create:'card',color:'#dff1ff',
  chip:'radial-gradient(circle at 20% 18%,rgba(255,255,255,.92),transparent 54%),radial-gradient(circle at 82% 24%,rgba(84,206,255,.68),transparent 52%),linear-gradient(180deg,#98d6fc 0%,#d4eeff 52%,#f4faff 100%)',
  chipBorder:'#78b8e6',
  build:(fx,stk,inn,shd,lin,rad,blurBg)=>[
   rad('#ffffff','#ffffff',18,12,56,42,[{at:48,color:'#ffffff',alpha:68},{at:86,color:'#ffffff',alpha:0}],{startAlpha:94,endAlpha:0}),
   rad('#52c8ff','#52c8ff',84,22,52,40,[{at:48,color:'#8ee0ff',alpha:52},{at:88,color:'#52c8ff',alpha:0}],{startAlpha:64,endAlpha:0}),
   lin('#9cd8fd','#f4faff',180,[{at:44,color:'#d4eeff'},{at:74,color:'#e9f6ff'}])
  ]
 },
 {
  key:'deepOceanGlass',group:'graphic',name:'深海微光玻璃',create:'card',color:'#084290',
  chip:'linear-gradient(180deg,rgba(255,255,255,.46) 0%,rgba(255,255,255,0) 46%),radial-gradient(ellipse 72% 62% at 62% 84%,rgba(66,238,255,.82),transparent 76%),linear-gradient(148deg,#042254 0%,#084c9e 54%,#1088e6 100%)',
  chipBorder:'#246cb4',
  build:(fx,stk,inn,shd,lin,rad,blurBg)=>[
   stk('#246cb4',1,95),inn('#88eeff',0,1,2,74),inn('#42e8ff',0,-2,8,64),
   lin('#ffffff','#ffffff',180,[{at:28,color:'#d0f6ff',alpha:24},{at:46,color:'#ffffff',alpha:0}],{startAlpha:52,endAlpha:0}),
   rad('#4aefff','#04255c',64,74,66,60,[{at:46,color:'#0d76d8',alpha:64}],{startAlpha:86,endAlpha:0}),
   lin('#042254','#1088e6',148,[{at:54,color:'#084c9e'}]),
   shd('#031c48',0,6,18,30)
  ]
 },
 {
  key:'floatingGlassPane',group:'graphic',name:'透明折射光片',create:'card',color:'transparent',
  chip:'linear-gradient(148deg,rgba(255,255,255,.78) 0%,rgba(218,244,255,.36) 52%,rgba(148,224,255,.22) 100%)',
  chipBorder:'#b8e4fa',
  build:(fx,stk,inn,shd,lin,rad,blurBg)=>[
   blurBg(8),stk('#ffffff',1,80),inn('#ffffff',0,1,0,92),
   lin('#ffffff','#a2ecff',148,[{at:46,color:'#dff8ff',alpha:38}],{startAlpha:58,endAlpha:22}),
   shd('#0a4690',0,6,16,18)
  ]
 },
 {
  key:'sunsetAmberGlass',group:'palette',name:'暮光琥珀玻璃',create:'pill',color:'#d66812',
  chip:'linear-gradient(180deg,rgba(255,255,255,.72) 0%,rgba(255,255,255,.06) 46%,rgba(255,255,255,0) 50%),radial-gradient(ellipse 84% 70% at 50% 100%,rgba(255,232,126,.94),rgba(255,176,40,0) 80%),linear-gradient(180deg,#9c3a06 0%,#d45e10 48%,#f29822 82%,#ffd25a 100%)',
  chipBorder:'#b85214',
  build:(fx,stk,inn,shd,lin,rad,blurBg)=>[
   stk('#b85214',1,96),inn('#ffffff',0,1,0,84),inn('#ffe27a',0,-2,7,82),
   rad('#fff4b8','#ffbe3c',50,96,54,40,[{at:50,color:'#ffda68',alpha:76},{at:86,color:'#ffbe3c',alpha:0}],{startAlpha:96,endAlpha:0}),
   rad('#ffda66','#f59b1e',50,100,86,74,[{at:40,color:'#ffb42c',alpha:74},{at:84,color:'#f59b1e',alpha:0}],{startAlpha:90,endAlpha:0}),
   lin('#ffffff','#ffffff',180,[{at:42,color:'#fff6e0',alpha:32},{at:49,color:'#ffffff',alpha:0}],{startAlpha:72,endAlpha:0}),
   lin('#9c3a06','#ffd25a',180,[{at:22,color:'#be4b0c'},{at:46,color:'#d86412'},{at:72,color:'#f29822'}]),
   shd('#8c3808',0,4,10,32)
  ]
 },
 {
  key:'lagoonJadeGlass',group:'palette',name:'深海青玉玻璃',create:'pill',color:'#0a7e8e',
  chip:'linear-gradient(180deg,rgba(255,255,255,.72) 0%,rgba(255,255,255,.06) 46%,rgba(255,255,255,0) 50%),radial-gradient(ellipse 84% 70% at 50% 100%,rgba(116,252,238,.92),rgba(20,210,200,0) 80%),linear-gradient(180deg,#054e5e 0%,#0a7c8c 48%,#14b4bc 82%,#46ece2 100%)',
  chipBorder:'#147a8a',
  build:(fx,stk,inn,shd,lin,rad,blurBg)=>[
   stk('#147a8a',1,96),inn('#ffffff',0,1,0,84),inn('#62f4ea',0,-2,7,82),
   rad('#a8fff8','#2ae4dc',50,96,54,40,[{at:50,color:'#64f6ec',alpha:76},{at:86,color:'#2ae4dc',alpha:0}],{startAlpha:96,endAlpha:0}),
   rad('#4cf0e6','#12bcc2',50,100,86,74,[{at:42,color:'#24d2d6',alpha:74},{at:86,color:'#12bcc2',alpha:0}],{startAlpha:90,endAlpha:0}),
   lin('#ffffff','#ffffff',180,[{at:42,color:'#e4fffc',alpha:32},{at:49,color:'#ffffff',alpha:0}],{startAlpha:72,endAlpha:0}),
   lin('#054e5e','#46ece2',180,[{at:22,color:'#076474'},{at:46,color:'#0c8292'},{at:74,color:'#16b4bc'}]),
   shd('#064c5a',0,4,10,32)
  ]
 },
 {
  key:'irisCrystalGlass',group:'palette',name:'晨雾紫晶玻璃',create:'pill',color:'#5852cc',
  chip:'linear-gradient(180deg,rgba(255,255,255,.72) 0%,rgba(255,255,255,.06) 46%,rgba(255,255,255,0) 50%),radial-gradient(ellipse 84% 70% at 50% 100%,rgba(198,202,255,.94),rgba(124,124,240,0) 80%),linear-gradient(180deg,#302888 0%,#524cc6 48%,#7c7cf0 82%,#b4baff 100%)',
  chipBorder:'#524cc0',
  build:(fx,stk,inn,shd,lin,rad,blurBg)=>[
   stk('#524cc0',1,96),inn('#ffffff',0,1,0,84),inn('#c4c8ff',0,-2,7,82),
   rad('#e4e6ff','#969cff',50,96,54,40,[{at:50,color:'#c2c6ff',alpha:76},{at:86,color:'#969cff',alpha:0}],{startAlpha:96,endAlpha:0}),
   rad('#b2b8ff','#7276ee',50,100,86,74,[{at:42,color:'#8e92f8',alpha:74},{at:86,color:'#7276ee',alpha:0}],{startAlpha:90,endAlpha:0}),
   lin('#ffffff','#ffffff',180,[{at:42,color:'#f2f4ff',alpha:32},{at:49,color:'#ffffff',alpha:0}],{startAlpha:72,endAlpha:0}),
   lin('#302888','#b4baff',180,[{at:22,color:'#403aa6'},{at:46,color:'#5650cc'},{at:74,color:'#7e7ef2'}]),
   shd('#2c247c',0,4,10,32)
  ]
 },
 {
  key:'roseQuartzGlass',group:'palette',name:'樱露玫瑰玻璃',create:'pill',color:'#cc2e74',
  chip:'linear-gradient(180deg,rgba(255,255,255,.72) 0%,rgba(255,255,255,.06) 46%,rgba(255,255,255,0) 50%),radial-gradient(ellipse 84% 70% at 50% 100%,rgba(255,196,224,.94),rgba(238,86,152,0) 80%),linear-gradient(180deg,#88144a 0%,#c42a6e 48%,#ec5698 82%,#ffa2cc 100%)',
  chipBorder:'#b62868',
  build:(fx,stk,inn,shd,lin,rad,blurBg)=>[
   stk('#b62868',1,96),inn('#ffffff',0,1,0,84),inn('#ffb2d6',0,-2,7,82),
   rad('#ffe0ef','#ff88be',50,96,54,40,[{at:50,color:'#ffb8da',alpha:76},{at:86,color:'#ff88be',alpha:0}],{startAlpha:96,endAlpha:0}),
   rad('#ff9ec8','#e4488c',50,100,86,74,[{at:42,color:'#f268a4',alpha:74},{at:86,color:'#e4488c',alpha:0}],{startAlpha:90,endAlpha:0}),
   lin('#ffffff','#ffffff',180,[{at:42,color:'#fff0f7',alpha:32},{at:49,color:'#ffffff',alpha:0}],{startAlpha:72,endAlpha:0}),
   lin('#88144a','#ffa2cc',180,[{at:22,color:'#a81e5c'},{at:46,color:'#cc2e74'},{at:74,color:'#ee589a'}]),
   shd('#7c1244',0,4,10,32)
  ]
 }
];

function buildStylePresetPaints(preset){
 const fx=(type,color,extra={})=>({...newPaint(type,'shape'),color,alpha:100,...extra});
 const stk=(color,width=1,alpha=96)=>fx('stroke',color,{width,alpha,place:'inside'});
 const inn=(color,x,y,radius,alpha)=>fx('inner',color,{x,y,radius,spread:0,alpha});
 const shd=(color,x,y,radius,alpha)=>fx('shadow',color,{x,y,radius,spread:0,alpha});
 const lin=(color,endColor,angle=180,stops=[],extra={})=>fx('linear',color,{endColor,angle,...(stops.length?{stops}:{}),...extra});
 const rad=(color,endColor,cx,cy,rx,ry,stops=[],extra={})=>fx('radial',color,{endColor,cx,cy,rx,ry,...(stops.length?{stops}:{}),...extra});
 const blurBg=(radius=8)=>fx('backdrop','#bfe2f5',{radius});
 return preset.build(fx,stk,inn,shd,lin,rad,blurBg);
}

const PERSONAL_STYLE_KEY='webcraft.personalStylePresets.v1';
let styleClipboard=null;

function loadPersonalStylePresets(){
 try{
  const raw=localStorage.getItem(PERSONAL_STYLE_KEY);
  const arr=raw?JSON.parse(raw):[];
  return Array.isArray(arr)?arr.filter(p=>p&&typeof p.key==='string'&&typeof p.name==='string'&&Array.isArray(p.paints)).slice(0,24):[];
 }catch{return []}
}
function savePersonalStylePresets(list){
 try{localStorage.setItem(PERSONAL_STYLE_KEY,JSON.stringify(list.slice(0,24)))}catch{}
}
function cssChipFromStyle(color,paints){
 const bg=[];let border='#ffffff33';
 for(const l of (paints||[])){
  if(l.enabled===false)continue;
  if(l.type==='stroke'&&l.color)border=l.color;
  if(l.type==='linear'||l.type==='radial'){
   const css=typeof paintColor==='function'?paintColor(l):'';
   if(css)bg.push(css);
  }
 }
 if(!bg.length)bg.push(color&&color!=='transparent'?color:'linear-gradient(135deg,#dcecf9,#eef7ff)');
 return {chip:bg.join(','),chipBorder:border};
}
function saveCurrentStylePreset(explicitName=''){
 const o=one();
 if(!o||sel.length!==1||!['frame','rect','circle','path'].includes(o.kind)){
  notice('请先选中一个画框、矩形、圆形或路径，再存为个人样式预设。');return;
 }
 const v=inspected(o);
 const commit=rawName=>{
  const name=String(rawName||'').trim().slice(0,24)||itemName(o);
  const cleanPaints=clone(v.paints||[]);
  const {chip,chipBorder}=cssChipFromStyle(v.color,cleanPaints);
  const entry={
   key:'u_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,6),
   name,create:o.kind==='circle'?'orb':'pill',
   color:v.color||'transparent',paints:cleanPaints,chip,chipBorder
  };
  const next=[entry,...loadPersonalStylePresets()];
  savePersonalStylePresets(next);
  render();
  notice(`已将「${name}」保存到个人样式预设 · 所有项目均可复用`);
 };
 if(explicitName)commit(explicitName);
 else promptText('保存为个人样式预设（跨项目复用）',itemName(o),commit);
}
function deletePersonalStylePreset(key){
 const list=loadPersonalStylePresets();
 const target=list.find(p=>p.key===key);
 if(!target)return;
 savePersonalStylePresets(list.filter(p=>p.key!==key));
 render();
 notice(`已移除个人预设「${target.name}」`);
}

function copyFullStyle(){
 const o=one();
 if(!o||sel.length!==1||o.locked){notice('请先选中一个未锁定的对象再复制外观。');return}
 const v=inspected(o);
 styleClipboard={
  kind:v.kind,name:itemName(o),
  color:v.color,opacity:v.opacity,r:v.r,
  stroke:v.stroke,edge:v.edge,
  shadow:v.shadow,dx:v.dx,dy:v.dy,blur:v.blur,ink:v.ink,
  paints:clone(v.paints||[]),
  hoverFx:v.hoverFx?clone(v.hoverFx):null,
  ...(v.kind==='text'?{font:v.font,size:v.size,weight:v.weight,lh:v.lh,spacing:v.spacing,align:v.align,italic:v.italic,underline:v.underline,bg:v.bg}:{})
 };
 notice(`已复制「${styleClipboard.name}」全部外观 · 按 Ctrl+Alt+V 粘贴`);
}
function pasteFullStyle(){
 if(!styleClipboard){notice('还没有复制过外观 · 先选中源对象按 Ctrl+Alt+C');return}
 const targets=writable();
 if(!targets.length){notice('请先选中至少一个可编辑对象。');return}
 change(()=>{
  for(const o of targets){
   if(o.kind==='text'){
    write(o,'color',styleClipboard.color);
    if(styleClipboard.opacity!=null)write(o,'opacity',styleClipboard.opacity);
    if(styleClipboard.shadow!=null){
     write(o,'shadow',styleClipboard.shadow);
     if(styleClipboard.dx!=null)write(o,'dx',styleClipboard.dx);
     if(styleClipboard.dy!=null)write(o,'dy',styleClipboard.dy);
     if(styleClipboard.blur!=null)write(o,'blur',styleClipboard.blur);
     if(styleClipboard.ink!=null)write(o,'ink',styleClipboard.ink);
    }
    if(styleClipboard.kind==='text'){
     for(const k of ['font','size','weight','lh','spacing','align','italic','underline','bg'])if(styleClipboard[k]!==undefined)write(o,k,styleClipboard[k]);
     write(o,'paints',clone(styleClipboard.paints||[]));
    }
    if(styleClipboard.hoverFx!==undefined)write(o,'hoverFx',styleClipboard.hoverFx?clone(styleClipboard.hoverFx):null);
   }else if(['frame','rect','circle','path'].includes(o.kind)){
    write(o,'color',styleClipboard.color);
    if(styleClipboard.opacity!=null)write(o,'opacity',styleClipboard.opacity);
    if(styleClipboard.stroke!=null)write(o,'stroke',styleClipboard.stroke);
    if(styleClipboard.edge!=null)write(o,'edge',styleClipboard.edge);
    if(styleClipboard.shadow!=null){
     write(o,'shadow',styleClipboard.shadow);
     if(styleClipboard.dx!=null)write(o,'dx',styleClipboard.dx);
     if(styleClipboard.dy!=null)write(o,'dy',styleClipboard.dy);
     if(styleClipboard.blur!=null)write(o,'blur',styleClipboard.blur);
     if(styleClipboard.ink!=null)write(o,'ink',styleClipboard.ink);
    }
    if(styleClipboard.kind!=='text'){
     if(['frame','rect'].includes(o.kind)&&styleClipboard.r!=null)write(o,'r',styleClipboard.r);
     write(o,'paints',clone(styleClipboard.paints||[]));
    }
    if(styleClipboard.hoverFx!==undefined)write(o,'hoverFx',styleClipboard.hoverFx?clone(styleClipboard.hoverFx):null);
   }else if(o.kind==='image'){
    if(styleClipboard.opacity!=null)write(o,'opacity',styleClipboard.opacity);
    if(styleClipboard.r!=null)write(o,'r',styleClipboard.r);
    if(styleClipboard.hoverFx!==undefined)write(o,'hoverFx',styleClipboard.hoverFx?clone(styleClipboard.hoverFx):null);
   }
  }
 });
 notice(`已将「${styleClipboard.name}」外观粘贴到 ${targets.length} 个对象`);
}

function applyStylePreset(key){
 const personal=loadPersonalStylePresets().find(p=>p.key===key);
 const preset=personal||AERO_STYLE_PRESETS.find(p=>p.key===key);if(!preset)return;
 const freshPaints=()=>personal?clone(personal.paints||[]):buildStylePresetPaints(preset);
 const list=writable();
 const targets=list.filter(o=>['frame','rect','circle','path'].includes(o.kind));
 if(list.length&&!targets.length){notice('样式预设适用于画框、矩形、圆形或路径；取消选中可直接创建样块。');return}
 change(()=>{
  if(targets.length){
   for(const o of targets){
    write(o,'color',preset.color);
    write(o,'paints',freshPaints());
   }
  }else{
   const kind=preset.create==='orb'?'circle':'frame';
   const [w,h,r]=preset.create==='orb'?[112,112,56]:preset.create==='card'?[280,156,8]:preset.create==='bar'?[320,34,6]:[168,42,21];
   const x=Math.max(24,Math.round((width()-w)/2));
   const y=Math.max(36,Math.min(height()-h-36,120));
   const o=shape(kind,x,y,w,h,{name:preset.name,r,color:preset.color,paints:freshPaints()});
   items().push(o);
   sel=[o.id];
  }
 });
 const ackTarget=targets[0]||pg().layers.at(-1);
 if(ackTarget&&typeof lessonAck==='function')lessonAck('appearance',{id:ackTarget.id,dev,preset:preset.key});
 notice(targets.length?`已套用「${preset.name}」 · 右侧参数可自由微调`:`已创建「${preset.name}」样块 · 可自由缩放改色`);
}

function movePaintIndex(list,index,delta){
 const plane=r=>['blur','backdrop','tone'].includes(r.type)?'filter':r.target==='glyph'?(['shadow','glow'].includes(r.type)?'under':'above'):['stroke','inner'].includes(r.type)?'above':'under';
 for(let i=index+delta;list[i];i+=delta)if(plane(list[i])===plane(list[index]))return i;
 return -1
}

function partApplyLabel(){
 if(partEdit.geometry)return '应用到 '+partEdit.uses+' 处';
 const {context,initial,root}=partEdit, next=items(), device=deviceNames[context.dev], fallback='应用更改';
 if(partEdit.pressColors?.size)return sameField(initial,next)&&!partEdit.figureDraft&&!partEdit.compactLabels?.size?'应用共用按下色':fallback;
 if(initial.length!==next.length)return fallback;
 const aRoot=initial.find(n=>n.id===root), bRoot=next.find(n=>n.id===root);
 if(!aRoot||!bRoot)return fallback;
 const layoutFields=['x','y','w','h','size','lh','spacing','align','font','weight','italic','underline','paragraph','flow','frameFitH','rotation'];
 let copy=false,layout=false,otherLocal=false;
 for(const [i,a] of initial.entries()){
  const b=next[i];
  for(const f of new Set([...Object.keys(a),...Object.keys(b)])){
   if(sameField(a[f],b[f]))continue;
   if(f==='text'&&a.kind==='text'&&b.kind==='text'){copy=true;continue}
   if(f==='x'||f==='y'){
    // As in publication, translating the editor's entire original does not move its instances.
    if(round(b[f]-a[f]-(bRoot[f]-aRoot[f]))!==0)layout=true;
    continue
   }
   if(layoutFields.includes(f)){layout=true;continue}
   if(familyFields.includes(f)&&!['name','source','link','hidden','locked','role'].includes(f)){otherLocal=true;continue}
   // Structure, another shared field, or an unclassified edit must not claim a device boundary.
   return fallback
  }
 }
 if(copy&&!layout&&!otherLocal)return '应用共用文案';
 if(!context.dev||!device)return fallback; // Desktop edits the shared baseline, not a desktop-only override.
 if(copy)return !otherLocal?'应用：'+device+'布局＋共用文案':fallback;
 return '应用到'+device
}

