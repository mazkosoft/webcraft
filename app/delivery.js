'use strict';
let proofRun=null,sideZipDialog=null,v1ZipDialog=null,sideReadingReview=null;
function inspectText(entry){
 if(!entry)return;
 const p=doc.pages.findIndex(n=>n.id===entry.page),o=doc.pages[p]?.layers.find(n=>n.id===entry.id);
 if(!o){proofRun=null;return deliveryHome('site')}
 if(modal.open)modal.close();
 clearVisitor();compare=true;duo=[0,2];scope='device';dev=2;pi=p;pan=[0,0];zoom=0;
 section='layers';special=master='';focusMode=false;selected(o.id);
 for(const d of duo){
  const cam=readCamera(d),v=resolved(o,d);
  if(cam.base)cam.y=($('#well').clientHeight-72)/2-(v.y+v.h/2)*cam.base*cam.z
 }
 paint()
}
function textCheckUI(){
 const r=proofRun;if(!r||r.owner!==doc.id||bench||preview||!$('#left'))return false;
 const o=one(),t=r.list[r.index],active=dev===2&&o&&o.id===t.id&&pg().id===t.page&&scope==='device';
 const card=div('proofRun',div('proofTop','<b>手机文字　'+(r.index+1)+' / '+r.list.length+'</b>'+ico('endProof','x','结束校对'))+
 '<p>'+(active?(o.locked?'这层已锁定。可跳过或先解锁。':'当前 '+round(resolved(o,2).size)+' px · 在右侧调字号和位置，或保留原稿。'):'逐一核对导出前标记的手机小字。')+'</p>'+
 div('proofBottom',B('returnProof','','返回导出','quiet')+(!active?B('locateText','','定位','outline'):r.index<r.list.length-1?B('nextText','','下一处','outline'):B('returnProof','','重新检查','outline'))));
 $('#left').insertAdjacentHTML('beforeend',card);return true
}
const selectedPublishRoutes=new WeakMap();
let publishing={route:'other',update:false},exportBusy=false;
function deliveryAction(a,k,el){
 switch(a){
 case 'proofText':{
  const list=preflight().small;if(!list.length){deliveryHome('site');return true}
  proofRun={owner:doc.id,list,index:0};inspectText(list[0]);return true
 }
 case 'locateText':if(proofRun)inspectText(proofRun.list[proofRun.index]);return true;
 case 'nextText':if(proofRun&&proofRun.index+1<proofRun.list.length)inspectText(proofRun.list[++proofRun.index]);return true;
 case 'returnProof':proofRun=null;render();deliveryHome('site');return true;
 case 'endProof':proofRun=null;render();return true;
 case 'deliver':deliveryHome(k);return true;
 case 'siteFolder':ship(true);return true;
 case 'reviewSideReading':locateSideReading(k,el);return true;
 case 'returnSideReadingReview':finishSideReadingReview(el,true);return true;
 case 'endSideReadingReview':finishSideReadingReview(el,false);return true;
 case 'reviewOrderedPage':locateOrderedPage(k,el);return true;
 case 'returnOrderedPageReview':returnOrderedPageReview(el);return true;
 case 'endOrderedPageReview':endOrderedPageReview(el);return true;
 case 'reviewV1Site':locateV1SiteIssue(k,el);return true;
 case 'returnV1SiteReview':returnV1SiteReview(el);return true;
 case 'publishHelp':{
  const stored=siteRecord();
  publishing={...stored,route:selectedPublishRoutes.get(doc)??stored?.route??'other',update:!!stored};publishGuide();return true
 }
 case 'pubMode':publishing.update=k==='update';publishGuide();return true;
 case 'pubRoute':publishing.route=k;selectedPublishRoutes.set(doc,k);publishGuide();return true;
 case 'recordSite':recordSite();return true;
 case 'forgetSite':try{localStorage.removeItem(siteKey())}catch{}publishing.update=false;publishGuide();return true;

 case 'artOutput':exportArtwork(k);return true;
 case 'reviewCrop':{const d=Number(el?.dataset.a.split(':')[2]);locateCropWarning(Number(k),d);return true}
 case 'reviewEmpty':{const d=Number(el?.dataset.a.split(':')[2]);if(preflight().emptyLayouts.some(v=>v.page===+k&&v.device===d))openLayoutReview(+k,d);else deliveryHome('site');return true}
  case 'reviewGlyphStroke':{const issue=preflight().glyphBlock;if(!issue)return deliveryHome('site'),true;
   openLayoutReview(issue.page,issue.device);
   const o=sceneItems().find(n=>n.id===issue.id&&!resolved(n).hidden);
   if(o){
    selected(o.id);
    const v=resolved(o),i=paintList(v).findIndex(l=>l?.enabled&&glyphStrokeMark(l)&&!glyphStrokeSupported(v,l));
    if(i>=0){special='look';fxIndex=i;fxTarget='glyph';render();
     const el=$('#board [data-obj="'+o.id+'"]'),well=$('#well');
     if(el&&well){const r=el.getBoundingClientRect(),b=well.getBoundingClientRect();if(r.right<b.left+18||r.left>b.right-18||r.bottom<b.top+18||r.top>b.bottom-18)reveal(o)}
     glyphStrokeFocus()
    }
   }
   return true
  }
  case 'reviewPage':modal.close();clearVisitor();switchPage(+k);return true;
 }
 return false
}
function siteKey(){return 'wc-guide:'+doc.id}
function siteRecord(){
 try{const item=JSON.parse(localStorage.getItem(siteKey()));if(item&&['drop','git','other'].includes(item.route)&&validURL(item.url))return {...item,update:true}}catch{}
 return null
}
function validURL(s){try{const u=new URL(s);return u.protocol==='https:'&&u.hostname&&!u.username&&!u.password&&!u.search&&!u.hash}catch{return false}}
function recordSite(){
 const url=$('#onlineURL').value.trim();
 if(!validURL(url)){ $('#urlHint').textContent='请填写 https:// 开头的公开网址，去掉账号、参数和片段。';return }
 try{localStorage.setItem(siteKey(),JSON.stringify({url,route:publishing.route}));publishing.update=true;publishGuide();$('#urlHint').textContent='已记在此浏览器。没有访问或验证该网址。'}catch{$('#urlHint').textContent='无法在此浏览器记住地址。'}
}
const outLink=(url,txt)=>'<a class="guideLink" target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(txt)+I('arrow-up-right',13)+'</a>';
const choiceBar=(prefix,arr,val)=>div('outputTabs',arr.map(([k,s])=>B(prefix+':'+k,'',s,k===val?'current':'')).join(''));
function sheet(title,html){
 dialog(dialogHead(title)+html,true);modal.classList.add('delivery');modal.scrollTop=0;fitThumb()
}
function openLayoutReview(index,d){
 if(modal.open)modal.close();
 clearVisitor();compare=false;groupFocus=null;sel=[];pi=index;scope='device';pan=[0,0];zoom=0;
 section='layers';special=master='';focusMode=false;setupDevice(d);
 $('.top [data-a="dev:'+d+'"]')?.focus({preventScroll:true})
}
function locateCropWarning(index,d){
 // Re-check the visible report before navigating; no design edits are performed.
 const issue=preflight().crops.find(v=>v.page===index&&v.device===d);if(!issue)return deliveryHome('site');
 openLayoutReview(index,d);
 const o=issue.objects.size===1?sceneItems().find(n=>n.id===[...issue.objects][0]&&!resolved(n).hidden):null;
 if(o){
  selected(o.id);
  const object=$('#board [data-obj="'+o.id+'"]'),well=$('#well');
  if(object&&well){
   const a=object.getBoundingClientRect(),b=well.getBoundingClientRect();
   if(a.right<b.left+18||a.left>b.right-18||a.bottom<b.top+18||a.top>b.bottom-18)reveal(o)
  }
 }
 $('.top [data-a="dev:'+d+'"]')?.focus({preventScroll:true})
}
function preflight(){
 const small=[],missing=[],emptyLayouts=[],crop=new Map(),unlinked=[],hidden=new Set(),links=new Set(),pictures=new Set(),visits=new Set([0]);
 const graph=[];let glyphBlock=null;
 for(const [i,p]of doc.pages.entries()){
  graph[i]=new Set();
  const paper=pageSurface(p);if(paper.kind==='image')pictures.add(paper.source);
  const layouts=new Map(),targetReading=treeSideTargetActive(p);
  // A saved, still-valid ordinary reading plan uses the phone typography
  // of its visitor CSS, not the raw free-canvas scaling.
  const ordinaryPhoneType=targetReading?.ordinary
   ? new Map([...targetReading.items.filter(o=>o.kind==='text'),...(targetReading.gallery||[]).map(c=>c.link)].map(o=>[o.id,treePortfolioPhone(o,true).size])) : null;
  for(const {d,w} of websiteScenes(p)){
   let shown=layouts.get(d)??false;
   composePage(p,d,undefined,w);
   for(const o of boardScene(p,d,w)){
    if(!onStaticBoard(o,d))continue;
    const v=resolved(o,d,w);
    if(!glyphBlock&&glyphStrokeUnavailable(v))glyphBlock={page:i,device:d,id:o.id,name:itemName(v)};
    if(v.hidden){hidden.add(o.id);continue}
    shown=true;
    if(d===2&&v.kind==='text'&&(ordinaryPhoneType?.get(o.id)??(targetReading?.items.includes(o)?o.size:v.size))<12&&String(v.text||'').trim())small.push({page:p.id,id:o.id});
    if(v.x<-.51||v.x+v.w>width(d)+.51){
     const key=i+':'+d;if(!crop.has(key))crop.set(key,{page:i,device:d,objects:new Set()});
     crop.get(key).objects.add(o.id)
    }
    if(v.link!=null){graph[i].add(v.link);links.add(o.id)}
    if(o.kind==='image')pictures.add(v.source)
   }
   layouts.set(d,shown);
  }
  const shown=[...layouts.values()].some(Boolean);
  if(!p.localColor&&!(p.useSiteColor&&doc.siteColor)&&!p.surface&&!p.paper){
   if(!shown)missing.push(i);
   else for(const [d,hasContent] of layouts)if(!hasContent)emptyLayouts.push({page:i,device:d});
  }
 }
 for(const i of visits)for(const target of graph[i]||[])visits.add(target);
 doc.pages.forEach((p,i)=>{if(!visits.has(i))unlinked.push(i)});
 const entries=[[missing,'页面为空'],[unlinked,'首页无法到达']];
 let warnings=entries.flatMap(([ids,msg])=>ids.map(i=>B('reviewPage:'+i,'arrow-up-right',esc(doc.pages[i].name)+' · '+msg,'reviewItem','返回页面检查')));
 const crops=[...crop.values()];
 // A screen may be rendered in more than one exported band, but the same
 // editable layout gets one truthful warning. Do not nominate one of many.
 const edgeRows=crops.map(({page,device,objects})=>{
  const title=doc.pages[page].name+' · '+deviceNames[device]+' '+width(device)+' px · 内容超出边缘';
  const hint='检查'+deviceNames[device]+'布局'+(objects.size>1?' · '+objects.size+' 个对象':'');
  return B('reviewCrop:'+page+':'+device,'arrow-up-right',esc(title),'reviewItem',title+' · '+hint)
 });
  const emptyRows=emptyLayouts.map(({page,device})=>{
   const title=doc.pages[page].name+' · '+deviceNames[device]+' '+width(device)+' px · 此布局为空';
   return B('reviewEmpty:'+page+':'+device,'arrow-up-right',esc(title),'reviewItem',title+' · 仍会导出，可返回检查布局')
  });
  warnings.splice(missing.length,0,...emptyRows,...edgeRows);
 if(hidden.size)warnings.push('<p>含隐藏图层。隐藏内容仍可能写入网页，请移除敏感素材。</p>');
 return {warnings,crops,emptyLayouts,small,glyphBlock,links:links.size,pictures:pictures.size}
}

 let observedVisitorTextCut=null;
 function probeVisitorTextCut(){
  const visit=visitorContext(),site=$('.previewSite'),d=visit?.view.device;
  if(!site||!visit||visit.view.width!==null||![0,1,2].includes(d)||separateBoards()||
     site.clientWidth!==width(d)||document.fonts?.status!=='loaded'||typeof Intl.Segmenter!=='function')return null;
  const paper=site.getBoundingClientRect(),frame=site.parentElement?.parentElement,area=frame?.parentElement,
        view=frame?.getBoundingClientRect(),workspace=area?.getBoundingClientRect();
  if(!view||!workspace||paper.width<1||!['hidden','clip'].includes(getComputedStyle(site).overflowX)||
     frame.scrollWidth>frame.clientWidth+1||area.scrollWidth>area.clientWidth+1||
     paper.right>Math.min(view.right,workspace.right,innerWidth)+.5)return null;
  const top=Math.max(paper.top,view.top,workspace.top,0),bottom=Math.min(paper.bottom,view.bottom,workspace.bottom,innerHeight);
  const source=new Map(visit.page.layers.map(o=>[o.id,o])),seg=new Intl.Segmenter(undefined,{granularity:'grapheme'});
  const range=document.createRange(),edge=paper.right;
  for(const el of site.querySelectorAll(':scope > [data-visit-text]')){
   const o=source.get(el.dataset.visitText),v=o&&resolved(o,d,site.clientWidth),node=el.firstChild;
   if(!v||o.kind!=='text'||o.parent||o.part||v.rotation||v.hidden||v.link!=null||v.hitOwner||v.shadow||v.stroke||
      v.clipPathRef||(v.mask&&v.mask!=='none')||v.motion||v.tapMotion||paintList(v).some(l=>l.enabled)||
      el.childNodes.length!==1||node?.nodeType!==Node.TEXT_NODE||node.data!==v.text||node.length>2048)continue;
   const style=getComputedStyle(el);
   if(style.display==='none'||style.visibility!=='visible'||Number(style.opacity)!==1||style.color==='rgba(0, 0, 0, 0)'||
      style.overflowX!=='visible'||style.clipPath!=='none'||style.maskImage!=='none'||
      style.filter!=='none'||style.textOverflow!=='clip'||style.mixBlendMode!=='normal'||
      !document.fonts.check(style.fontStyle+' '+style.fontWeight+' '+style.fontSize+' '+style.fontFamily))continue;
   range.selectNodeContents(node);
   // A line must be present on the currently visible paper, not on a detached
   // estimate or beyond the author's current scroll. Require an entire nonblank
   // grapheme outside as well as a genuinely exposed continuation just inside.
   const lines=[...range.getClientRects()].filter(r=>r.left<edge-2&&r.right>edge+2&&r.top>=top&&r.bottom<=bottom);
   if(!lines.length)continue;
   const hits=[];
   for(const g of seg.segment(node.data)){
    if(!/[\p{L}\p{N}\p{P}\p{S}]/u.test(g.segment))continue;
    range.setStart(node,g.index);range.setEnd(node,g.index+g.segment.length);
    for(const r of range.getClientRects())if(r.width>1&&lines.some(line=>Math.abs(line.top-r.top)<1&&Math.abs(line.bottom-r.bottom)<1))hits.push(r);
   }
   if(!hits.some(r=>r.left>=edge+.5))continue;
   const box=el.getBoundingClientRect();
   const objectAt=(x,y)=>document.elementsFromPoint(x,y).find(n=>n.classList.contains('object')&&n.parentElement===site);
   for(const r of hits){
    if(r.left>=edge-2||r.right<edge-3)continue;
    if(!hits.some(g=>g.left>=edge+.5&&Math.abs(g.top-r.top)<1))continue;
    const y=(r.top+r.bottom)/2,x=Math.min(r.right-1,edge-2),at=objectAt(x,y);
    // The overflowing text can paint but Chromium only hit-tests the layer
    // box itself. Prove that the SAME line is exposed inside that box too.
    const exposed=hits.some(g=>{
     if(Math.abs(g.top-r.top)>=1)return false;
     const l=Math.max(g.left,box.left,paper.left),h=Math.min(g.right,box.right,edge-2);
     return h-l>2&&objectAt((l+h)/2,y)===el
    });
    if(!exposed||at&&at!==el&&((el.compareDocumentPosition(at)&Node.DOCUMENT_POSITION_FOLLOWING)||getComputedStyle(at).zIndex!=='auto'))continue;
    // DOM order determines the ordinary paint stack. Also check painted
    // bounds near the cut, including decorations that don't receive clicks.
    let covered=false;
    const tailLeft=Math.max(paper.left,r.left);
    for(let n=el.nextElementSibling;n;n=n.nextElementSibling){
     const q=getComputedStyle(n);if(q.display==='none'||q.visibility!=='visible'||Number(q.opacity)===0)continue;
     const b=n.getBoundingClientRect(),crosses=a=>a.left<edge&&a.right>tailLeft&&a.top<r.bottom&&a.bottom>r.top;
     if(crosses(b)){covered=true;break}
     if(n.classList.contains('text')){
      range.selectNodeContents(n);
      if([...range.getClientRects()].some(crosses)){covered=true;break}
     }
    }
    if(!covered)return {site,owner:doc,page:visit.page,id:o.id,d,rev,w:site.clientWidth};
   }
  }
  return null
 }
function handoffLine(icon,title,sub){return div('handoffLine',I(icon,18)+'<span><b>'+esc(title)+'</b><small>'+esc(sub)+'</small></span>')}
function locateSideReading(page,el){
 const c=sideZipDialog;
 if(!el?.isConnected||!modal.open||!modal.contains(el)||!c||doc!==c.owner||doc.id!==c.id||rev!==c.rev)return;
 const fix=(hasOrdinaryGallery(doc)?ordinaryGalleryZipReport(doc):treeSideLocalContentGate(doc)).review?.find(i=>i.page===page),expected=c.fixes.find(i=>i.page===page);
 if(!fix||!expected||fix.id!==expected.id||fix.kind!==expected.kind)return;
 const index=doc.pages.findIndex(p=>p.id===page),item=doc.pages[index]?.layers.find(o=>o.id===fix.id);
 if(!item)return;
 modal.close();clearVisitor();groupFocus=null;focusMode=false;
 if(pg().id!==page)switchPage(index);
 sideReadingReview={owner:doc,project:doc.id,page};
 selected(item.id);
 const select=fix.kind==='home'?'[data-side-reading]':'[data-side-title-reading]';
 const on=$('#board [data-obj="'+item.id+'"]'),well=$('#well');
 if(on&&well){const a=on.getBoundingClientRect(),b=well.getBoundingClientRect();if(a.right<b.left+18||a.left>b.right-18||a.bottom<b.top+18||a.top>b.bottom-18)reveal(item)}
 const control=$('#right '+select)||$('#right [data-tree-portfolio-order],#right [data-gallery-slot]');
 if(control&&!control.disabled)control.focus();
 else if(control)control.scrollIntoView({block:'nearest'});
 else $('#right [data-a="returnSideReadingReview"]')?.focus()
}
function syncSideReadingReview(){
 const c=sideReadingReview;
 if(c&&(!doc||c.owner!==doc||c.project!==doc.id||c.page!==pg().id||preview||bench||master||partEdit||currentColumnTrial()))sideReadingReview=null;
}
function sideReadingReviewPanel(){
 if(!sideReadingReview)return '';
 return group('网站预检','<div data-side-review-return>'+
  '<p class="hint">处理完此页后，可以返回查看仍需处理的页面。</p>'+
  B('returnSideReadingReview','arrow-left','返回导出并重检','subaction')+'</div>',ico('endSideReadingReview','x','结束网站预检'));
}
function finishSideReadingReview(el,recheck){
 syncSideReadingReview();
 if(!sideReadingReview||!el?.isConnected||modal.open||!el.closest('#right'))return;
 sideReadingReview=null;render();
 if(recheck){
  deliveryHome('site');
  const next=$('#modal [data-a^="reviewSideReading:"]')||$('#modal [data-a="cancel"]');
  next?.focus();
 }else $('#right [data-side-reading],#right [data-side-title-reading]')?.focus({preventScroll:true});
}

// Navigation-only correction context. Diagnostic width is not device/write authority.
let v1AuthorReview=null;
function v1ZipPolicies(policies){
 const rows=doc.pages.filter(p=>policies.has(p.id));
 if(!rows.length)return '';
 return div('outNote','<strong>网站 ZIP 使用的排版</strong><ul data-v1-site-rules>'+
  rows.map(p=>'<li><b>'+esc(p.name)+'</b> · '+esc(policies.get(p.id))+'</li>').join('')+'</ul>')
}
function oldPairZipPolicies(){
 const rows=doc.pages.map(p=>[p,pairOnPage(p)]);
 if(!rows.some(([,k])=>k))return '';
 return v1ZipPolicies(new Map(rows.map(([p,k])=>[p.id,k?
  '原有图文排法，固定图宽'+(k.k.gutterPolicy===pairGutterPolicy?'，窄时先收外框留白。':'。较窄时可能需要横向滚动。'):
  '保留此页已有纸面排版。'])))
}
function locateV1SiteIssue(pageId,el){
 const c=v1ZipDialog;
 if(!doc||!el?.isConnected||!modal.open||!modal.contains(el)||!c||c.owner!==doc||c.id!==doc.id||c.rev!==rev)return;
 const expected=c.fixes?.get(pageId),current=v1NativeZipReport(doc).fixes.get(pageId);
 if(!expected||!current||!sameField(expected,current))return;
 const index=doc.pages.findIndex(p=>p.id===current.page),page=doc.pages[index],
  target=page?.layers.find(o=>o.id===(current.frame??current.layer));
 if(!target)return;
 v1AuthorReview={owner:doc,project:doc.id,page:page.id,issue:{...current}};
 modal.close();if(preview)clearVisitor();
 switchPage(index);selected(target.id);
 const control=$(current.kind==='detail'?'#right [data-v1-saved-pair-fit]':'#right [data-a="v1TextPageFit"]');
 if(control&&!control.disabled)control.focus();
 else{
  const status=$('#right [data-v1-author-review]');status?.scrollIntoView({block:'nearest'});
  $('#right [data-a="returnV1SiteReview"]')?.focus({preventScroll:true})
 }
 const on=$('#board [data-obj="'+target.id+'"]'),well=$('#well');
 if(on&&well){const a=on.getBoundingClientRect(),b=well.getBoundingClientRect();
  if(a.right<b.left+18||a.left>b.right-18||a.bottom<b.top+18||a.top>b.bottom-18)reveal(target)}
}
function v1AuthorReviewHere(){
 const c=v1AuthorReview;
 return !preview&&!bench&&!master&&!partEdit&&!currentColumnTrial()&&doc&&hasV1LayoutSchema(doc)&&doc.layoutV1&&
  c?.owner===doc&&c.project===doc.id&&c.page===pg().id?c:null
}
function v1AuthorReviewPanel(){
 const c=v1AuthorReviewHere();if(!c)return '';
 const p=pg(),currently=v1ExistingTextFrame(doc,p),applied=doc.layoutV1.textPages?.some(x=>x.page===p.id);
 const i=c.issue,target=i.target&&doc.pages.find(n=>n.id===i.target),layer=i.layer&&p.layers.find(n=>n.id===i.layer);
 const help=i.kind==='detail'?
  (layer?'受影响：'+v1SiteLabel(layer)+'。':'')+'可在这个框的「内容排列」选择是否窄时随框宽，或保留原宽后再检查。':
  i.kind==='route'?'请用已有文字的「链接与动效」，检查通往「'+(target?.name??'目标页面')+'」的入口。不会自动添加链接。':
  i.kind==='foreign'?'已定位此范围外图层。保留它就不会按此规则导出；不会省略图层。':
  i.kind==='overlap'?'已定位换行后与其他文字相碰的图层，请按原工具调整。':
  applied?'已选择此页的换行规则。':currently?
  '在画框的「内容排列」中选择「窄时按原字号换行」。':
  p.layers.length>=2&&p.layers.length<=4&&p.layers.every(o=>!o.parent&&!o.locked&&v1SiteFlatLeaf(doc,p,o))?
   '此页还没有文字画框。在左侧按住 Shift 选中这 '+p.layers.length+' 层文字，用「… → 用选区建立画框」保留各屏位置，再选择按原字号换行。':
   '当前页的对象组合已变化，请先返回导出重检。';
 return group('网站预检','<div data-v1-author-review>'+
  (c.issue.width?'<small>检查宽度 '+c.issue.width+' px，仅供参考。</small>':'')+
  '<p class="hint">'+esc(help)+'</p>'+
  (scope!=='all'&&(i.kind==='detail'||!i.kind&&!applied)?'<small>修改共用排版前，请明确切到「所有屏幕」。</small>':'')+
  B('returnV1SiteReview','arrow-left','返回导出并重检','subaction')+'</div>');
}
function returnV1SiteReview(el){
 if(!v1AuthorReviewHere()||!el.closest('#right [data-v1-author-review]'))return;
 v1AuthorReview=null;deliveryHome('site')
}

let orderedPageZipDialog=null,orderedPageReview=null;
function orderedPageReviewTargets(small){
 const result=new Map();if(!hasPlateLayout(doc)||!plateTwoStateRule(doc.plateLayout)||bench||master||partEdit||editing||drafts.size||dev>2)return result;
 for(const page of doc.pages){
  const flagged=small.filter(w=>w.page===page.id);if(!flagged.length||!orderedSectionProjectOkay(doc,page))continue;
  const roots=page.layers.filter(orderedSectionAuthorFrame);if(roots.length!==1)continue;
  const frame=roots[0],rows=columnChildren(page,frame),members=new Set(rows.map(o=>o.id));
  if(page.layers.length!==rows.length+1||flagged.some(w=>!members.has(w.id))||rows.some(o=>o.kind==='rect')||
   !rows.some(o=>o.kind==='text'&&Number.isInteger(o.link)&&doc.pages[o.link]&&doc.pages[o.link]!==page)||!orderedSectionLeaves(page,rows,frame))continue;
  result.set(page.id,frame.id)
 }
 return result
}
function locateOrderedPage(pageId,el){
 const c=orderedPageZipDialog,frameId=c?.targets.get(pageId);
 if(!frameId||!modal.open||!el?.isConnected||!modal.contains(el)||c.owner!==doc||c.rev!==rev||
    orderedPageReviewTargets(preflight().small).get(pageId)!==frameId)return;
 const index=doc.pages.findIndex(p=>p.id===pageId);if(index<0)return;
 orderedPageReview={owner:doc,page:pageId,frame:frameId};modal.close();if(preview)clearVisitor();
 switchPage(index);selected(frameId);
 const focus=$('#right [data-a="orderedSectionPrepare"]')||$('#right [data-ordered-page-review]');
 if(focus?.getClientRects().length){focus.scrollIntoView({block:'nearest'});focus.focus({preventScroll:true})}
}
function orderedPageReviewHere(){
 const c=orderedPageReview;
 if(!doc||!c||c.owner!==doc||c.page!==pg().id||!pg().layers.some(o=>o.id===c.frame)){orderedPageReview=null;return null}
 return !preview&&!bench&&!master&&!partEdit&&!currentColumnTrial()?c:null
}
function orderedPageReviewPanel(){
 const c=orderedPageReviewHere();if(!c)return '';
 const frame=pg().layers.find(o=>o.id===c.frame),text=isOrderedSectionRule(frame.responsiveColumn)?'已记录此框的排版。可返回重新检查。':
  '已定位「'+itemName(frame)+'」。可用「内容排列 → 试排此段」预览。'+(scope!=='all'?'若要试排，请自行在画板宽度旁切到「所有屏幕」。':'');
 return group('网站预检','<div data-ordered-page-review tabindex="-1"><p class="hint">'+esc(text)+'</p>'+B('returnOrderedPageReview','arrow-left','返回导出并重检','subaction')+'</div>',ico('endOrderedPageReview','x','结束网站预检'))
}
function carryOrderedPageReview(owner,next,page,frame){
 const c=orderedPageReview;if(c?.owner===owner&&c.page===page&&c.frame===frame)orderedPageReview={...c,owner:next}
}
function endOrderedPageReview(el){if(!orderedPageReviewHere()||!el?.closest('#right'))return;orderedPageReview=null;render()}
function returnOrderedPageReview(el){
 const c=orderedPageReviewHere();if(!c||!el?.closest('#right [data-ordered-page-review]'))return;
 orderedPageReview=null;deliveryHome('site');
 ($('#modal [data-a="reviewOrderedPage:'+CSS.escape(c.page)+'"]')||$('#modal [data-a="zip"]:not([disabled])')||$('#modal [data-a="cancel"]'))?.focus();
}

function deliveryHome(tab){
 sideZipDialog=null;v1ZipDialog=null;orderedPageZipDialog=null;
 if(sideReadingReview){sideReadingReview=null;render()}
 if(!modal.open){observedVisitorTextCut=null;try{if(tab==='site')observedVisitorTextCut=probeVisitorTextCut()}catch{}}
 if(proofRun){proofRun=null;lessonRefresh()}
 const nav=choiceBar('deliver',[['site','网站'],['art','图像'],['library','部件与样式'],['edit','工程副本']],tab);
 let body='';
 if(tab==='site'){
  const labelProblem=visitorActionLabelsOutputProblem();
  if(labelProblem)return sheet('导出',nav+'<p class="outNote" role="alert">'+esc(labelProblem)+'</p><footer>'+B('backup','file-down','下载可编辑工程','outline')+B('zip','file-down','导出 ZIP','primary','','disabled')+'</footer><div id="deliveryError" role="alert"></div>');
  if(hasV1LayoutSchema(doc)){
   const report=v1NativeZipReport(doc);
   v1ZipDialog={owner:doc,id:doc.id,rev,fixes:new Map(report.fixes)};
   const notes=report.errors.length?div('outNote','<strong>先处理这些页面</strong><ul>'+report.errors.map(e=>{
    const fix=[...report.fixes.values()].find(x=>x.message===e);
    const label=fix?.kind==='detail'?'定位图文画框':fix?.kind==='route'?'定位入口所在页':fix?.kind==='foreign'||fix?.kind==='overlap'?'定位受影响图层':fix?.frame?'定位文字画框':'定位需处理的文字';
    return '<li>'+esc(e)+(fix?B('reviewV1Site:'+fix.page,'arrow-up-right',label,'reviewItem'):'')+'</li>'
   }).join('')+'</ul>'):
    handoffLine('check','站内链接与文件完整','按作者设置输出一套网页，不含编辑工程。');
   return sheet('导出',nav+div('destHero','<div><h3>'+esc(doc.name)+'</h3><p>'+doc.pages.length+' 页 · 本地网站 ZIP</p></div>')+
    notes+v1ZipPolicies(report.policies)+'<small class="outNote">预检按各设备段的边界和关键宽度检查，不逐个验证所有屏宽。低于 320 px 不在此导出范围；仅生成本地 ZIP。</small><footer>'+
    (report.errors.length?B('backup','file-down','下载可编辑工程','outline'):'')+B('zip','file-down','导出 ZIP','primary','',report.errors.length?'disabled':'')+
    '</footer><div id="deliveryError" role="alert"></div>');
  }
 const plateProblem=plateOutputProblem(doc),maskProblem=groupMaskLabWebsiteProblem(),q=preflight(),g=q.glyphBlock,windowGate=treeSideProtectedOutput(doc)||hasOrdinaryGallery(doc),side=windowGate?treeSideLocalZipReport(doc):null;
  if(windowGate)sideZipDialog={owner:doc,id:doc.id,rev,fixes:side.review||[]};
  const orderedGate=hasOrderedSections(doc),orderedReport=orderedGate?orderedSectionSiteReport(doc):null,orderedBlocked=!!orderedReport?.error;
  const targetFrames=!plateProblem&&!maskProblem&&!orderedBlocked?orderedPageReviewTargets(q.small):new Map();
  if(targetFrames.size)orderedPageZipDialog={owner:doc,rev,targets:targetFrames};
  const orderedPageLinks=doc.pages.filter(p=>targetFrames.has(p.id)).map(p=>B('reviewOrderedPage:'+p.id,'arrow-up-right','<span>'+esc('定位手机排版 · '+p.name)+'</span>','reviewItem orderedPageLocate','定位手机排版 · '+p.name)).join('');
  const orderedNote=orderedBlocked?'<p class="outNote" role="alert">'+esc(orderedReport.error)+'</p>':orderedGate?'<p class="outNote">此站的随宽段落保留作者顺序和取景。其余页面沿用各自排版。生成本地 ZIP，不会上线。</p>':'';
  const sideNote=side?.review?.length?'<div role="alert" class="outNote"><strong>仍需处理 '+side.review.length+' 处</strong><ul data-side-review-list>'+
  side.review.map(f=>'<li>'+esc(f.message)+B('reviewSideReading:'+f.page,'arrow-up-right',f.kind==='home'?'定位首页外框':doc.pages.length===3?'定位目标页标题':'定位索引标题','reviewItem')+'</li>').join('')+
  '</ul></div>':side?.error?'<div role="alert" class="outNote"><b>'+esc(side.error)+'</b></div>':'';
  const glyphCheck=g?'<div role="alert" class="outNote"><b>先处理字形描边</b><p>请设为居中，或关闭这层描边。</p>'+
   B('reviewGlyphStroke','arrow-up-right',esc(doc.pages[g.page].name)+' · '+deviceNames[g.device]+' · '+esc(g.name.slice(0,36)),'reviewItem','定位需处理字形描边的文字')+'</div>':'';
  const seen=observedVisitorTextCut,visit=visitorContext(),found=seen&&seen.owner===doc&&seen.site===$('.previewSite')&&seen.page===visit?.page&&seen.d===visit?.view.device&&visit?.view.width===null&&seen.rev===rev;
  if(found)q.warnings.unshift('<p>'+esc(seen.page.name)+' · '+seen.w+' px：有正文被页面右侧裁切。</p>');
  body=div('destHero','<div class="outCover">'+thumb(doc,0)+'</div><div><h3>'+esc(doc.name)+'</h3><p>'+doc.pages.length+' 页　'+q.pictures+' 张图片　'+q.links+' 个链接</p><small>'+(windowGate?'仅本地 ZIP · 不会发布':'标准静态网站 · 入口 index.html')+'</small></div>')+
   (plateProblem?'<p class="outNote" role="alert">'+esc(plateProblem)+'</p>':'')+(maskProblem?'<p class="outNote" role="alert">'+esc(maskProblem)+'</p>':'')+orderedNote+sideNote+glyphCheck+oldPairZipPolicies()+(q.warnings.length?'<details class="warnings"'+(found?' open':'')+'><summary>导出前建议检查 '+q.warnings.length+' 项</summary>'+q.warnings.join('')+'</details>':g||windowGate||orderedBlocked?'':handoffLine('check','对象边界与站内链接检查完毕','已检查空页、对象框横向边界和从首页可达性。'))+
  (q.small.length?div('tinyType',div('','<b>手机文字 · '+q.small.length+' 处</b><small>390 px 下小于 12 px，建议看一眼。</small>') +B('proofText','','逐处校对','outline'))+orderedPageLinks:'')+
  '<small class="outNote">请先确认文字、图片与链接可以公开。导出只生成本地文件。</small>'+
  '<footer>'+B('publishHelp','globe',siteRecord()?'如何更新原站':'建站指引','quietPush')+(hasGroupMaskSchema(doc)||windowGate||orderedGate?'':B('siteFolder','folder-open','本地文件夹','outline'))+B('zip','file-down','导出 ZIP','primary','',''+(side?.error||orderedBlocked||plateProblem||maskProblem?'disabled':''))+'</footer>'
 }else if(tab==='edit'){
  body=handoffLine('file','保留完整的可编辑工程','包含网页、图片、原版、关联和局部修改。可从主页重新打开。')+'<p>工作台的保存按钮写入本机浏览器。下载工程可用于备份或换电脑，文件中可能包含私人素材，请勿上传至网站。'+(hasNestedClipSchema(doc)?nestedCropHasChildAppearance(doc)?' 此工程将外层裁切与内组的裁后内阴影叠用，须用支持这一组合的新版；旧版请打开保留的原稿。':hasGroupInnerShadowSchema(doc)?' 此工程使用外层组与裁后内阴影，需要同时支持两项的新版；旧版请打开保留的原稿。':' 此工程使用外层组，需要支持该结构的新版；旧版请打开保留的原稿。':hasGroupInnerShadowSchema(doc)?' 此工程含裁后内阴影，需支持该功能的新版；旧版请打开保留的原稿。':hasGroupShadowSchema(doc)?' 此工程含组外阴影，需支持该功能的新版；旧版请打开保留的原稿。':hasGroupMemberStateSchema(doc)?' 此工程含新版蒙版成员设置，旧版请打开保留的原稿。':hasContourStrokeSchema(doc)?' 此工程使用轮廓描边，需要新版。旧版请打开保留的原稿。':'')+(hasPhotoSourceParts(doc)?' 此工程的部件与普通图层使用同一共用原图，须用支持这一组合的新版。旧版请打开保留的原稿。':hasPhotoLinks(doc)?' 此工程使用共用图片，需支持该关联的新版。旧版请打开关联前的副本。':'')+(needsStructureVersion()?' 此工程含结构原版，请用支持此能力的新版打开；若要回退，请打开建立关联前保留的原稿。':'')+(plateSeparateOrderedBase(doc)?' 此工程在不同页面使用两态手机图版与图文段落排版，须用支持这一组合的新版。旧版请打开启用前保留的原稿。':plateSeparatePathMaskBase(doc)?' 此工程在不同页面使用手机图版与组路径蒙版，须用支持这一组合的新版。旧版请打开启用前保留的原稿。':plateTwoStateRule(doc.plateLayout)?' 此工程使用两态手机图版，需要支持此排版的新版。旧版请打开启用前的原稿。':doc.pages.some(p=>p.layers.some(o=>[o,...Object.values(o.variants||{})].some(t=>t.visitorToggle?.first)))?' 此工程含两种画面交替，请用 Webcraft 15349 或支持此能力的新版打开。':'')+(hasFigureSlotSchema(doc)?' 此工程含本地图件位，需要支持此能力的新版。':hasFrameAxisSchema(doc)?' 此工程含横纵画框排布，请用支持该能力的新版重新打开。':hasMeasuredFlowSchema(doc)?' 此工程含测量后的正文竖排，请用支持这项能力的新版重新打开。':hasBodyInsetSchema(doc)?' 此工程含共享正文上内距，请用支持该能力的新版重新打开。':doc.schema===sharedLayoutsSchema?' 此工程含原生公共版式，请用支持该能力的新版重新打开。':doc.schema===stackGapSchema?' 此工程含端别项间距，请用 Webcraft 12877 或更新版本打开。':hasContourSvgSchema(doc)?' 此工程含可编辑的复合轮廓，请用支持该路径格式的新版打开。':hasCompoundSvgSchema(doc)?' 此工程含可编辑的多路径矢量，请用支持对应路径格式的新版打开。':doc.schema===svgImageSchema?' 此工程含完整 SVG 作品层，请用 Webcraft 12857 或更新版本打开。':doc.schema===devicePathSchema?' 此工程含端别路径，请用 Webcraft 12855 或更新版本打开；原工程副本不受影响。':doc.schema===desktopOnlySchema?' 此工程含桌面专用部件，旧版不支持打开。':'')+'</p><footer>'+(hasPhotoLinks(doc)&&!hasPhotoSourceParts(doc)?B('backupWithoutPhotoLinks','copy','下载不保留图片关联的副本','outline'):'')+B('backup','file-down','下载 .wcp.json','primary')+'</footer>'
 }else if(tab==='art'){
  const native=pureSvgSelection(),portable=portableCompoundSvgSelection();
  body=handoffLine('image',sel.length&&!preview?'导出当前选区 · 含子图层':'导出当前页面 · '+deviceNames[visitorContext()?.view.device??dev],'按设计尺寸输出。网页 SVG 是网页快照，不用于逐点编辑。')+'<p>图像按图层外框裁切，外框外的效果可能被切除。'+ (portable?'当前矢量可单独下载轮廓与填色，不含图层位置、缩放或外观效果。':native?'当前单路径可作为纯 SVG 往返编辑。':'')+'</p><footer>'+((native||portable)?B('artOutput:path','','可编辑路径 SVG','outline'):'')+B('artOutput:svg','','网页 SVG','outline')+B('artOutput:png','','导出 PNG','primary')+'</footer>'
 }else{
  body=portableExportUI()
 }
 sheet('导出',nav+body+'<div id="deliveryError" role="alert"></div>')
}
function showOutError(e){
 const box=$('#deliveryError');if(box)box.textContent=e.message||String(e);else notice(e.message||String(e))
}
// The typed target check verifies the passive container synchronously. The
// final download also requires the actual browser codec to decode those bytes.
async function decodeNativeRasterPixels(bytes,mime){
 const image=new Image(),url=URL.createObjectURL(new Blob([bytes],{type:mime}));
 try{image.src=url;await image.decode();return image.naturalWidth>0&&image.naturalHeight>0}
 catch{return false}
 finally{URL.revokeObjectURL(url)}
}
async function checkNewTargetRasterPixels(plan,current){
 const seen=new Set();
 for(const [p,{reading}] of plan){
  for(const photo of reading?.gallery?.map(c=>c.photo)??(reading?.photo?[reading.photo]:[])){
   const a=treeTargetRaster(photo);
   if(!a||a.ext==='png'||seen.has(a.key))continue;
   const good=await decodeNativeRasterPixels(a.bytes,a.mime);
   if(!current())return false;
   if(!good)throw Error(p.name+' · '+itemName(photo)+' 的图片数据无法解码，不下载。');
   seen.add(a.key)
  }
 }
 return true
}
async function ship(folder){
 if(exportBusy)return;
 const owner=doc;exportBusy=true;
 try{
  const nativeV1=hasV1LayoutSchema(owner);
  if(nativeV1){
   if(folder)throw Error('响应排版只支持本地 ZIP，不写入文件夹。');
   const c=v1ZipDialog;
   if(!c||!modal.open||c.owner!==owner||owner.id!==c.id||c.rev!==rev||!modal.querySelector('.destHero')||
      !modal.querySelector('[data-a="zip"]:not(:disabled)'))throw Error('请先在导出面板处理版式问题。');
  }
  const protectedSite=treeSideProtectedOutput(owner)||hasOrdinaryGallery(owner);
  if(protectedSite){
   if(folder)throw Error((hasOrdinaryGallery(owner)?'原生作品卡':'侧栏三窗口')+'只支持本地 ZIP，不写入文件夹。');
   const c=sideZipDialog;
   const verdict=treeSideLocalZipReport(owner);if(verdict.error)throw Error(verdict.error);
   if(!c||!modal.open||c.owner!==owner||owner.id!==c.id||rev!==c.rev||
      !modal.querySelector('.destHero')||!modal.querySelector('[data-a="zip"]'))throw Error('工程或导出页已改变，请重新打开导出。');
   if([...verdict.plan.values()].some(({reading})=>(reading?.gallery?.map(c=>c.photo)??(reading?.photo?[reading.photo]:[])).some(o=>treeTargetRaster(o)?.ext!=='png'))){
    const current=()=>doc===owner&&modal.open&&c===sideZipDialog&&c.rev===rev&&!!modal.querySelector('.destHero');
    if(!await checkNewTargetRasterPixels(verdict.plan,current)||!current())return;
   }
  }
  const nativeOrdered=hasOrderedSections(owner);
  if(nativeOrdered){
   if(folder)throw Error('随宽段落只支持本地 ZIP。');
   const ordered=orderedSectionSiteReport(owner);if(ordered.error)throw Error(ordered.error);
   if(!modal.open||!modal.querySelector('.destHero')||!modal.querySelector('[data-a="zip"]:not(:disabled)'))throw Error('请先在导出面板检查当前工程。');
  }
  if(folder&&hasGroupMaskSchema(doc))throw Error('组路径蒙版工程请使用网站 ZIP，解压后查看本地文件。');
  if(folder&&!window.showDirectoryPicker)throw Error('此浏览器不支持选择文件夹。请改用 ZIP 并解压。');
  const root=folder?await window.showDirectoryPicker({mode:'readwrite'}):null;
  if(doc!==owner||!modal.open)return;
  if(root)for await(const name of root.keys())throw Error('请选择空文件夹，避免覆盖已有网站。更新前请先核对新文件。');
  const files=staticFiles(owner),entries=Object.entries(files),review=siteOutputReview.audit(files,{mode:'native',entry:'index.html'});
  if(review.blockers.length){showOutError(Error(siteOutputReview.failure(review,folder)));return}
  if(nativeV1||nativeOrdered){
   const sheet=modal.querySelector('.destHero'),revision=rev;
   for(const [path,data] of entries){
    const ext=/^assets\/image-[1-9]\d*\.(jpeg|webp)$/.exec(path)?.[1];if(!ext)continue;
    const good=await decodeNativeRasterPixels(data,'image/'+ext);
    if(doc!==owner||!modal.open||revision!==rev||sheet!==modal.querySelector('.destHero'))return;
    if(!good)throw Error(path+' · 图片数据无法解码，不下载。')
   }
  }
  if(folder){
   for(const [name,bytes] of entries){
    const bits=name.split('/'),last=bits.pop();let dir=root;
    for(const k of bits)dir=await dir.getDirectoryHandle(k,{create:true});
    const file=await dir.getFileHandle(last,{create:true}),writer=await file.createWritable();
    try{await writer.write(bytes);await writer.close()}catch(e){await writer.abort().catch(()=>{});throw e}
   }
  }else {
   const bytes=fflate.zipSync(files,{level:3});
   if(doc!==owner||!modal.open||nativeV1&&(v1ZipDialog?.owner!==owner||v1ZipDialog?.id!==owner.id||v1ZipDialog?.rev!==rev)||protectedSite&&(sideZipDialog?.owner!==owner||sideZipDialog?.id!==owner.id||sideZipDialog?.rev!==rev))return;
   download(new Blob([bytes],{type:'application/zip'}),titleSafe()+'.zip')
  }
  if(owner!==doc||!modal.open)return;
  modal.close();if(lessonActive(6)){tour=7;render()}
  lessonAck('export')
  const item=siteRecord();
  sheet(folder?'网站文件夹已写入':'网站 ZIP 已生成',div('doneFile',I('check',23)+'<div><b>'+esc(folder?root.name:titleSafe()+'.zip')+'</b><small>'+doc.pages.length+' 个页面 · '+entries.length+' 个文件 · 尚未上传</small></div>')+
   '<p role="status" class="outNote">'+esc(siteOutputReview.feedback(review).join(' '))+'</p>'+
   handoffLine('file',folder?'把整个网站文件夹发给别人':'把网站 ZIP 发给别人',folder?'打开文件夹里的 index.html，保留其他文件。':'接收者先解压 ZIP，再打开文件夹里的 index.html，保留其他文件。')+
   handoffLine('globe',item?'要更新已有网址？':'需要在线网址？','要通过网址访问，再看发布指引。不会自动上传。')+
   '<footer>'+B('publishHelp','arrow-up-right',item?'更新原站指引':'查看发布指引','quietPush')+B('cancel','','完成','primary')+'</footer>')
 }catch(e){if(e.name!=='AbortError')showOutError(e)}
 finally{exportBusy=false;composeActive()}
}
function publishGuide(){
 const {route,update}=publishing,stored=siteRecord();
 const ways={
  drop:update?[
   ['找到原有站点','登录 Netlify，核对项目名称与域名。新建项目通常会生成另一个地址。'],
   ['用新版本更新','在原项目的 Deploys 页，将含 index.html 的整个新网站文件夹拖进上传区。'],
   ['复查同一网址','等待发布成功，打开原网址，刷新并检查刚才修改的页面。']
  ]:[
   ['解压并打开首页','准备好直接包含 index.html 的网站文件夹，保留所有图片与子目录。'],
   ['手动上传','打开 Netlify Drop，确认内容可以公开后再拖入整个网站文件夹。只上传网页文件。'],
   ['留好后续管理入口','按平台提示关联自己的账户，保存项目与地址。用手机打开网址，试一次页面跳转。']
  ],
  git:update?[
   ['打开原仓库','核对发布分支和目录。替换网站输出，检查旧文件，保留仓库配置。'],
   ['检查 Changes','在 GitHub Desktop 确认变化仅涉及公开网站。填写摘要，Commit，再由你执行 Push origin。'],
   ['确认托管结果','检查托管平台的部署记录。成功后打开原网址核对新内容。保存工程不会触发更新。']
  ]:[
   ['单独管理网站文件','用 GitHub Desktop 新建仓库。把解压后的网站放入 public 文件夹，首页应为 public/index.html。'],
   ['由你确认提交','核对 Changes 排除工程和私密素材，填写摘要并 Commit，再用 Publish repository 选择仓库可见性。'],
   ['连接托管平台','以 Netlify 为例，导入现有仓库，选择发布分支，发布目录填 public，纯静态网站无需构建命令。发布后的网站可能公开。']
  ],
  other:update?[
   ['找到原站点','核对域名、站点标识和发布目录，保留上次可用版本。'],
   ['替换网站输出','按平台说明更新同一个项目，保留所有资源相对位置。'],
   ['打开原网址','复查首页、链接和手机显示。遇到异常时依照平台指引恢复旧版本。']
  ]:[
   ['选择静态托管','选择可托管 HTML 与静态资产的服务，也可以使用自己的服务器。'],
   ['核对网站根目录','将 index.html 及同级资源一起交给平台。网页文件无需 Webcraft 运行环境。'],
   ['打开分配的网址','检查 HTTPS、手机排版、图片与站内导航。保留项目入口以便日后更新。']
  ]
 };
 const links=route==='drop'?(update?outLink('https://app.netlify.com/','打开 Netlify 控制台'):outLink('https://app.netlify.com/drop','打开 Netlify Drop')):route==='git'?outLink('https://docs.github.com/zh/desktop','GitHub Desktop 指南')+outLink('https://docs.netlify.com/manage/projects/add-new-project/','连接托管平台'):'';
 sheet('建站与更新',choiceBar('pubMode',[['first','首次发布'],['update','更新已有网站']],update?'update':'first')+
 choiceBar('pubRoute',[['other','通用步骤'],['drop','快速上传'],['git','GitHub Desktop']],route)+
 '<ol class="directions">'+ways[route].map(([t,s])=>'<li><b>'+t+'</b><p>'+s+'</p></li>').join('')+'</ol>'+
 div('guideLinks',links)+
 '<details class="rememberURL" '+(stored?'open':'')+'><summary>'+(stored?'本站记录 · '+esc(new URL(stored.url).hostname):'已上线？在本机记住网址')+'</summary><div><input aria-label="已上线的网址" id="onlineURL" placeholder="https://…" value="'+esc(stored?.url||'')+'">'+B('recordSite','','记住','outline')+(stored?B('forgetSite','','移除'):'')+'</div><small id="urlHint">仅记住网址和当前方式。不会访问网址或写入导出文件。</small></details>'+
 '<footer><small class="quietPush">指引不会替你上传或提交</small>'+B('deliver:site','','返回导出')+B('cancel','','完成','primary')+'</footer>')
}
// Chosen open marks have ink outside their edit frame, especially on one horizontal axis.
function artworkBounds(v){
 if(!openNativePath(v))return v;
 const b=projectedPathPaintBounds(v),t=vectorTransform(v);
 if(!t)return v;
 const corners=[[b.x,b.y],[b.x+b.w,b.y],[b.x,b.y+b.h],[b.x+b.w,b.y+b.h]].map(([x,y])=>{
  x-=v.w/2;y-=v.h/2;return [t.cx+t.c*x-t.s*y,t.cy+t.s*x+t.c*y]
 });
 // Screen strokes do not scale with the path. Generously bound a normal SVG
 // miter (4 half-widths), and round/square caps, with one antialias pixel.
 const stroke=Math.max(0,...paintList(v).filter(l=>l.enabled&&l.type==='stroke').map(l=>Math.abs(Number(l.width))||0));
 const pad=Math.ceil(stroke*2)+1,x=Math.min(...corners.map(p=>p[0]))-pad,y=Math.min(...corners.map(p=>p[1]))-pad;
 const w=Math.max(...corners.map(p=>p[0]))+pad-x,h=Math.max(...corners.map(p=>p[1]))+pad-y;
 return {x,y,w,h}
}
async function exportArtwork(format){
 try{
  if(format==='path'){
   const portable=portableCompoundSvgSelection(), shape=portable?null:pureSvgSelection();
   if(!portable&&!shape)throw Error('请选择一个可无损导出的纯色闭合路径或矢量对象。');
   download(new Blob([portable||purePathXml(shape)],{type:'image/svg+xml'}),titleSafe()+'-可编辑路径.svg');modal.close();return
  }
  const chosen=!preview&&!!sel.length,ids=chosen?descendantSet(sel):null;
  const visiting=visitorContext(),p=visiting?.page??pg(),d=visiting?.view.device??dev;composePage(p,d);
  // Masks are page-scoped dependencies, not extra objects in the artwork.
  const masks=pagePathModels(p,d);
  const layers=boardScene(p,d).filter(n=>onStaticBoard(n,d)&&(!chosen||ids.has(n.id))&&!resolved(n,d).hidden&&!masks?.has(n.id));
  const vs=layers.map(n=>artworkBounds(resolved(n,d)));
  if(!layers.length)throw Error('请先绘制或选择可见内容。');
  const x=chosen?Math.floor(Math.min(...vs.map(t=>t.x))):0,y=chosen?Math.floor(Math.min(...vs.map(t=>t.y))):0;
  const w=chosen?Math.ceil(Math.max(...vs.map(t=>t.x+t.w))-x):width(d),h=chosen?Math.ceil(Math.max(...vs.map(t=>t.y+t.h))-y):heightFor(p,d);
  if(w<1||h<1||w*h>3.2e7)throw Error('尺寸过大或为空，请缩小导出范围。');
  const box=document.createElement('div');
  box.style.cssText='position:relative;width:'+w+'px;height:'+h+'px;overflow:hidden;background:'+(chosen?'transparent':pageBackground(p,s=>bundled[s]||s,d));
  box.innerHTML='<style>*{box-sizing:border-box}.text{white-space:pre}img{display:block;width:100%;height:100%;border-radius:inherit}</style><div style="position:absolute;left:'+(-x)+'px;top:'+(-y)+'px;width:'+width(d)+'px;height:'+heightFor(p,d)+'px">' +layers.map(n=>object(n,d,false,'',false,masks)).join('')+'</div>';
  const raw='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><foreignObject width="100%" height="100%">'+new XMLSerializer().serializeToString(box)+'</foreignObject></svg>';
  const name=titleSafe()+'-'+p.name.replace(/[^a-zA-Z0-9一-鿿_-]/g,'_');
  if(format==='svg')download(new Blob([raw],{type:'image/svg+xml'}),name+'.svg');
  else{
   const pic=new Image();pic.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(raw);await pic.decode();
   const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;canvas.getContext('2d').drawImage(pic,0,0);
   const png=await new Promise(resolve=>canvas.toBlob(resolve));if(!png)throw Error('浏览器无法生成 PNG。');download(png,name+'.png')
  }
  modal.close()
 }catch(e){showOutError(e)}
}

