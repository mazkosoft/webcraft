
'use strict';
// Read-only trial using the author's arrangement. Its private view makes no
// edits. The separate enable button writes only a validated protected copy.
const v1Profiles=['desktop','tablet','phone'];
function beginV1EditorialPreview(chooseFit=false){
 const j=pairSetup(one());if(!j||!pairReady(j)||!pairCanUseNativeTrial(j))return;
 const owner={projectId:doc.id,pageId:j.page.id,revision:rev},maxWidth=Math.max(320,Math.ceil(j.root.w));
 editorialSetup=null;
 columnPreparation={owner:doc,page:j.page,frame:j.root,rev,device:dev,editorial:true,mechanism:{
  anchor:owner,order:j.order.slice(),image:j.image,textFrame:j.textFrame?.id??null,gap:+j.gap,threshold:+j.switchAt,maxWidth,rangeMax:maxWidth,
  allowGutters:j.gutter===true&&pairGutterAssignable(j),narrowFit:chooseFit===true&&!j.textFrame,cache:new Map()
 },setup:j,plan:{previewPage:j.page},
 view:{device:dev,pair:compare?duo.slice():null,cameras:new Map(),singles:new Map()}};
 render();$('#right [data-v1-width]')?.focus({preventScroll:true})
}
function v1TrialProject(j,d,w){
 const m=j.mechanism,key=d+':'+w;
 if(j.owner!==doc||j.page!==pg()||m.anchor.revision!==rev)return responsiveLayoutPlan.problem('stale-draft');
 if(m.cache.has(key))return m.cache.get(key);
 let result=v1Calculate(j.owner,j.page,v1RulesFromTrial(j),d,w);
 if(result.ok){
  composePage(j.page,d,undefined,w);
  const box=result.nodes[0].box,other=new Set(result.passthroughIds.filter(k=>k!==j.frame.id&&k!==m.textFrame));
  const outsider=j.page.layers.find(o=>other.has(o.id)&&columnIntersects(box,resolved(o,d,w)));
  if(outsider)result=responsiveLayoutPlan.problem('outside-layer',outsider.id)
 }
 m.cache.set(key,result);
 return result
}
function v1TrialPageHeight(j,d,w){
 const plan=v1TrialProject(j,d,w),r=plan.ok&&plan.nodes[0].box;
 return Math.max(heightFor(j.page,d,w),r?r.y+r.h+24:0);
}
function v1TrialReason(j,verdict){
 const x=verdict.diagnostics[0],o=x?.id&&j.page.layers.find(t=>t.id===x.id);
 const label=o?'「'+itemName(o).slice(0,26)+'」':'所选画框';
 if(x?.code==='outside-layer')return label+'会被新的排列碰到。保留原位置。';
 if(Number.isFinite(x?.need)&&Number.isFinite(x.available))
  return label+'需至少 '+round(x.need)+' px，当前可用 '+round(x.available)+' px。保留原位置，不缩字或图片。';
 return label+'的现有内容或范围不适合此处试排。保留原位置。'
}
function v1TrialPanel(j){
 const v=j.mechanism,issue=v1CommitInspection(j);
 return group('内容排列',div('columnReview','<strong>图文随排版 · 只试排</strong>'+
  '<label class="v1TrialWidth"><span>试排框宽</span><output data-v1-width-label>'+v.maxWidth+' px</output>'+
  '<input type="range" min="320" max="'+v.rangeMax+'" step="1" value="'+v.maxWidth+
  '" data-a="v1TrialWidth" data-v1-width aria-label="试排框宽"></label><div data-v1-paper-status role="status"></div>'+
  '<label class="inline"><input type="checkbox" data-a="v1TrialNarrowFit" data-v1-narrow-fit'+(v.narrowFit?' checked':'')+'> 窄时图文随框宽</label>'+
  '<p class="hint">开启时，窄处文字保字号、图片等比例适应框宽并保留取景。取消选择可保原图宽；若过窄，则会提示且不能以旧规则代替。</p>'+
  '<p class="hint">试排不改工程。可用顶部设备按钮先看桌面；图片取景和字号会保留。</p>'+(issue?'<p class="hint">'+esc(issue)+'</p>':'')+
  '<p class="hint" id="v1ApplyScope"><strong data-v1-all-screens>应用到所有屏幕</strong>：桌面、平板和手机都可能重排。只在副本中生效。</p>'+
  div('taskLine',B('pairEdit','arrow-left','返回修改','subaction')+B('columnCancel','','退出试排','quiet')+B('v1PairEnable','file-plus','在副本中启用','primary','','aria-describedby="v1ApplyScope" '+(issue||columnPending?'disabled':'')))))
}
function v1TrialInspector(j){
 const host=$('#right [data-v1-paper-status]'),label=$('#right [data-v1-width-label]');
 if(!host||!label||currentColumnTrial()!==j)return;
 label.value=j.mechanism.maxWidth+' px';
 const header=$('.columnTrialHeader [data-v1-paper-label]');
 const active=[];
 const entries=(j.view.pair??[j.view.device]).map(d=>{
  const w=columnTrialWidth(j,d),q=v1TrialProject(j,d,w);
  const str=deviceNames[d]+' '+w+' px：';if(!q.ok)active.push(deviceNames[d]);
  return q.ok?str+(q.nodes[0].rule.axis==='row'?'并排':'上下')+'，框内 '+q.nodes[0].rule.innerWidth+' px':str+v1TrialReason(j,q)
 });
 if(header)header.textContent=active.length?active.join('、')+' · 保留原排版':'';
 host.replaceChildren(...entries.map(s=>{const n=document.createElement('p');n.className='hint';n.textContent=s;return n}))
}
function v1TrialRender(host,j,d,w,mirror){
 const p=j.page,plan=v1TrialProject(j,d,w);
 composePage(p,d,undefined,w);
 const old=document.createElement('template');
 old.innerHTML=pageArt(p,d,true,'',false,w);
 if(!plan.ok){
  host.replaceChildren(old.content);return
 }
 const remove=new Set([j.frame.id,j.mechanism.textFrame,...plan.readingOrder]);
 for(const anchor of old.content.querySelectorAll('[data-obj]')){
  if(remove.has(anchor.dataset.obj))anchor.remove();
  else if(mirror){anchor.dataset.mirror=anchor.dataset.obj;anchor.removeAttribute('data-obj')}
 }
 const by=new Map(plan.nodes.map(n=>[n.id,n])),assets=new Map(plan.assets.map(n=>[n.id,n.source]));
 const draw=(n,from)=>{
  const d=document.createElement('div'),box=n.box;
  const geom={position:'absolute',left:round(box.x-from.x)+'px',top:round(box.y-from.y)+'px',
    width:box.w+'px',height:box.h+'px',boxSizing:'border-box'};
  Object.assign(d.style,geom);
  if(n.kind==='container'){
   d.className=n.id===plan.root?'mechanismTrialFrame':'mechanismTrialRegion';
   d.dataset.axis=n.rule.axis;d.dataset.innerWidth=String(n.rule.innerWidth);
   if(n.id==='draft-text'&&j.mechanism.textFrame)d.dataset.v1SourceFrame=j.mechanism.textFrame;
   if(n.id===plan.root)d.dataset.sourceZ=plan.sourceZ.join(',');
   for(const k of n.children)d.append(draw(by.get(k),box));
  }else if(n.kind==='image'){
   d.dataset.v1Layer=n.id;d.style.zIndex=String(n.z);
   const img=document.createElement('img');img.src=assets.get(n.assetId);
   img.alt=itemName(p.layers.find(o=>o.id===n.id));img.draggable=false;
   Object.assign(img.style,{width:'100%',height:'100%',objectFit:n.image.fit,
    objectPosition:n.image.focus+'% '+n.image.focusY+'%',borderRadius:(n.style.r||0)+'px',opacity:n.style.opacity/100});
   d.append(img);
  }else{
   d.dataset.v1Layer=n.id;d.style.zIndex=String(n.z);if(n.link)d.dataset.previewLinkPage=n.link.pageId;
   const t=n.type;
   d.style.cssText=styleOf({...t,...box,x:round(box.x-from.x),y:round(box.y-from.y),kind:'text',rotation:0,opacity:t.opacity})+
    'box-sizing:border-box;z-index:'+n.z+';'+(t.paragraph?wrapStyle:'white-space:pre;');
   d.textContent=n.text;
  }
  return d
 };
 host.replaceChildren(old.content,draw(by.get(plan.root),{x:0,y:0}));
}
document.addEventListener('input',e=>{
 const n=e.target,j=currentColumnTrial();
 if(!j?.mechanism||!n.matches?.('#right input[data-v1-width]')||!n.isConnected)return;
 const v=Number(n.value);
 if(!Number.isFinite(v)||v<320||v>j.mechanism.rangeMax||v===j.mechanism.maxWidth)return;
 j.mechanism.maxWidth=v;j.mechanism.cache.clear();paintColumnTrial(j)
});

document.addEventListener('change',e=>{
 const n=e.target,j=currentColumnTrial();
 if(!j?.mechanism||columnPending||!n.matches?.('#right input[data-v1-narrow-fit]')||!n.isConnected)return;
 j.mechanism.narrowFit=n.checked;j.mechanism.cache.clear();paintColumnTrial(j)
});