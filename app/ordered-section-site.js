'use strict';
// Only closed ordered-section pages use this one-tree serializer. Other pages use the old serializer.
function orderedSectionSiteBands(page){
 return websiteScenes(page).map((o,i,all)=>({d:o.d,hi:o.max,lo:Math.max(320,(all[i+1]?.max??319)+1)}))
}
function orderedSectionSiteReport(project){
 if(project!==doc)throw Error('工程已切换，请重新打开导出。');
 const report={pages:new Map(),error:''};
 if(!hasOrderedSections(project))return report;
 const fail=(page,msg)=>{report.error=page.name+'：'+msg;return report};
 const graph=new Map(project.pages.map(p=>[p.id,new Set()]));
 if(graph.size!==project.pages.length)return fail(project.pages[0],'网站页面身份重复。');
 for(const page of project.pages){
  for(const o of page.layers)for(const v of clipboardStates(o))if(v.link!=null){
   const at=project.pages[v.link];if(!Number.isInteger(v.link)||!at)return fail(page,'「'+itemName(o).slice(0,25)+'」的站内链接不存在。');
   graph.get(page.id).add(at.id);
  }
  const roots=page.layers.filter(o=>isOrderedSectionRule(o.responsiveColumn)&&o.responsiveColumn.enabled);
  if(!roots.length)continue;
  if(roots.length!==1)return fail(page,'首版只能输出此页的一个完整随宽段落。其它层未被移除。');
  const root=roots[0], rule=root.responsiveColumn;
  try{validateOrderedSection(project,page,root,rule)}catch(e){return fail(page,e.message)}
  if(rule.blocks){
   const units=orderedUnitRuleFamily(project,page,root,rule),color=pageSurface(page),views=websiteScenes(page);
   if(!units||color.kind!=='solid'||!/^#[0-9a-f]{6}$/i.test(color.color)||views.length!==3||views.some((x,i)=>x.d!==i||x.w!==width(i)))
    return fail(page,'两个原生内容块只支持纯色标准画板；未丢弃图层。');
   const lo=320,hi=views[2].max;
   if(!Number.isFinite(hi)||hi<390)return fail(page,'没有可核验的手机宽度段。');
   for(const w of [lo,390,hi]){const q=orderedUnitGeometry(project,page,root,rule,w);if(q.error)return fail(page,w+' px · '+q.error)}
   try{for(const u of units)for(const o of u.leaves.filter(o=>o.kind==='image')){const v=u.effective?.get(o.id)??o;v1NativeRaster(bundled[v.source]||v.source)}}catch(e){return fail(page,e.message)}
   const wide=views.slice(0,2).map((v,d)=>({d,by:orderedSectionSnapshot(page,d,v.w),w:v.w,height:heightFor(page,d,v.w),max:v.max,lo:views[d+1].max+1}));
   const phoneScene=rule.strip?orderedSectionSnapshot(page,2,width(2)):null;
   const region=rule.strip&&orderedUnitGeometry(project,page,root,rule,390),foreign=region?.foreign??[];
   report.pages.set(page,{root,rule,units,wide,foreign,heading:region?.heading,phoneScene,wideDigits:rule.strip?6:8,color:color.color,phone:{lo,hi,minH:heightFor(page,2,390)}});continue
  }
  const overlay=rule.overlay&&page.layers.find(o=>o.id===rule.overlay),family=new Set([root.id,...rule.order,...(overlay?[overlay.id]:[])]),extra=page.layers.find(o=>!family.has(o.id));
  if(extra)return fail(page,'「'+itemName(extra).slice(0,25)+'」没有加入此画框；不会丢弃它生成网站。');
  const tone=pageSurface(page);if(tone.kind!=='solid'||!/^#[0-9a-f]{6}$/i.test(tone.color))return fail(page,'此规则先支持纯色页面背景。');
  const rows=rule.order.map(id=>page.layers.find(o=>o.id===id));
  if(!rows.some(o=>o.kind==='text'&&o.link!=null))return fail(page,'此段需保留一个真实站内链接。');
  if(rows.some(o=>Object.values(o.variants||{}).some(v=>Object.hasOwn(v,'link'))))return fail(page,'一个原生链接不能使用相互冲突的设备目标。');
  try{for(const o of rows.filter(o=>o.kind==='image'))v1NativeRaster(bundled[o.source]||o.source)}
  catch(e){return fail(page,e.message)}
  const cuts=orderedSectionSiteBands(page);
  const profiles=[];
  for(const band of cuts){
   if(band.lo>band.hi)continue;
   const d=band.d,frame=rawResolved(root,d),cap=Math.min(frame.w,rule.maxWidth);
   const split=cap<rule.at?band.hi:Math.min(band.hi,frame.x+16+rule.at-.001);
   const hosted=split>=band.lo;
   for(const w of new Set([band.lo,Math.min(band.hi,width(d)),...(Number.isFinite(split)?[Math.max(band.lo,split)]:[])])){
    if(w>split)continue;
    const inner=Math.min(cap,w-frame.x-16);
    const bad=rows.find(n=>Number.isFinite(n.variants?.[d]?.w)&&n.variants[d].w>inner+.05);
    if(bad)return fail(page,Math.round(w)+' px 下「'+itemName(bad).slice(0,25)+'」保留的宽 '+bad.variants[d].w+' px 放不下（可用 '+round(inner)+' px）。不缩小或漏层。');
    if(overlay&&!orderedSectionOverlayFits(rawResolved(overlay,d),frame,w,inner))return fail(page,Math.round(w)+' px 下「'+itemName(overlay).slice(0,25)+'」固定位置超出画框。');
    if(inner<80||!orderedSectionProjectFrame(page,root,frame,d,w))return fail(page,Math.round(w)+' px 的框宽不能安全输出。');
    orderedSectionSnapshot(page,d,w);
    for(const n of rows){
     const v=resolved(n,d,w);
     if(v.x<-.05||v.x+v.w>w+.05||!Number.isFinite(v.h)||v.h<1)return fail(page,Math.round(w)+' px 下「'+itemName(n).slice(0,25)+'」不能完整显示。');
    }
   }
   const live=orderedSectionSnapshot(page,d,width(d));
   profiles.push({...band,wideAt:width(d),frame,cap,hosted,split,height:heightFor(page,d,width(d)),
    byId:new Map(rows.map(n=>[n.id,{authored:rawResolved(n,d),wide:live.get(n.id)}])),decoration:overlay?{raw:rawResolved(overlay,d),wide:live.get(overlay.id)}:null});
  }
  report.pages.set(page,{root,rule,rows,profiles,color:tone.color,overlay,wideDigits:plateSeparateOrderedBase(project)?6:8});
 }
 const seen=new Set([project.pages[0].id]);
 for(const id of seen)for(const next of graph.get(id)||[])seen.add(next);
 for(const page of project.pages)if(!seen.has(page.id))return fail(page,'从首页找不到真实站内入口。');
 return report
}
const orderedCssPx=n=>Number(n.toFixed(5))+'px';
const orderedCssNum=n=>Number(n.toFixed(5));
function orderedSectionMarkup(page,info,imageFile,pageName){
 const {rows,rule,profiles,color,overlay}=info,px=orderedCssPx,ww=(n,w)=>Number((n*100/w).toFixed(info.wideDigits??8))+'vw';
 const ink=v=>/^#[0-9a-f]{6}$/i.test(v.color)?v.color:'#141414';
 const typeCSS=(v,q=px)=>'font:'+(v.italic?'italic ':'')+(v.weight??400)+' '+q(v.size)+'/'+q(v.lh)+' '+cssFont(v.font)+
  ';letter-spacing:'+q(v.spacing??0)+';text-align:'+(['left','center','right'].includes(v.align)?v.align:'left')+';color:'+ink(v)+
  ';text-decoration:'+(v.underline?'underline':'none');
 const photoCSS=v=>'object-fit:'+v.fit+';object-position:'+orderedCssNum(v.focus??50)+'% '+orderedCssNum(v.focusY??50)+'%';
 const cssBase='body{background:'+color+'}main.web.orderedSectionWeb{display:flow-root;overflow:visible}'+
  '.orderedSectionLeaf{box-sizing:border-box;display:block;margin:0;padding:0;white-space:pre-wrap;overflow-wrap:anywhere}'+
  '.orderedSectionLeaf:focus-visible{outline:2px solid #285045;outline-offset:3px}'+
  '.orderedSectionLeaf{color:inherit;text-decoration:none}.orderedSectionLeaf>img{width:100%;height:100%;display:block}';
 if(info.units){
  const {units,wide,root,phone,foreign=[],heading,phoneScene}=info,start=orderedUnitOrigin(root),all=[...foreign,...units.flatMap(u=>u.leaves)],layers=page.layers,
   layerIndex=new Map(all.map((o,i)=>[o.id,i]));
  const markup=(o,u)=>{const v=u?.effective?.get(o.id)??o,i=layerIndex.get(o.id),tag=o.kind==='image'?'div':Number.isInteger(o.link)?'a':'div',a='class="orderedSectionLeaf n'+i+'" data-layer-id="'+esc(o.id)+'"';
   return '<'+tag+' '+a+(tag==='a'?' href="'+esc(pageName(o.link))+'"':'')+'>'+
    (o.kind==='image'?'<img alt="'+esc(itemName(o))+'" src="'+esc(imageFile(v))+'">':esc(v.text))+'</'+tag+'>'};
  const cssWide=wide.map(b=>{
   const q=n=>ww(n,b.w);
   return '@media(min-width:'+b.lo+'px)'+(Number.isFinite(b.max)?' and (max-width:'+b.max+'px)':'')+'{main.web.orderedSectionWeb{min-height:'+q(b.height)+'}'+all.map((o,i)=>{
    const v=b.by.get(o.id),sel='.n'+i;
    const base=sel+'{position:absolute;left:'+q(v.x)+';top:'+q(v.y)+';width:'+q(v.w)+';height:'+q(v.h)+
     ';z-index:'+layers.indexOf(o)+';opacity:'+orderedCssNum((v.opacity??100)/100)+';';
    return o.kind==='text'?base+typeCSS(v,q)+';white-space:'+(v.paragraph?'pre-wrap':'pre')+'}':
     base+'border-radius:'+q(v.r??0)+'}'+sel+' img{'+photoCSS(v)+';border-radius:inherit}';
   }).join('')+'}'
  }).join('');
  const cssPhone='@media(max-width:'+phone.hi+'px){main.web.orderedSectionWeb{min-width:'+px(phone.lo)+';min-height:'+px(phone.minH)+'}'+
   '.orderedBlockFlow{width:calc(100% - '+px(start.x+16)+');margin:'+px(heading?.after??start.y)+' 0 24px '+px(start.x)+';display:grid;gap:'+px(rule.gap)+'}'+
   (rule.strip?'.orderedIndexStrip{list-style:none;padding:0;display:flex;flex-wrap:wrap;margin:'+px(orderedRegionStripGap)+' 0 0;gap:'+px(orderedRegionStripGap)+'}'+
    (heading?'.orderedPhoneHeading{display:flow-root;min-width:0;width:calc(100% - '+px(heading.left+16)+');margin:'+px(heading.top)+' 0 0 '+px(heading.left)+'}'+
     heading.rows.map(({o,v,x,gap})=>'.orderedPhoneHeading>.n'+layerIndex.get(o.id)+'{position:relative;left:auto;top:auto;width:min('+px(v.w)+',calc(100% - '+px(x)+
      '));margin:'+px(gap)+' 0 0 '+px(x)+';min-height:'+px(v.h)+';'+typeCSS(v)+'}').join(''):
    foreign.map(o=>{const v=phoneScene.get(o.id),q=n=>ww(n,390);return '.n'+layerIndex.get(o.id)+'{position:absolute;left:'+q(v.x)+';top:'+q(v.y)+
     ';width:'+q(v.w)+';height:'+q(v.h)+';z-index:'+layers.indexOf(o)+';white-space:'+(v.paragraph?'pre-wrap':'pre')+';'+typeCSS(v,q)+'}' }).join('')):'')+
   units.map((u,j)=>'.orderedNativeBlock.b'+j+'{display:flow-root;min-width:0;width:'+(rule.strip===u.f.id?'100%':'min(100%,'+px(u.f.w)+')')+'}'+
    orderedUnitInput(u).map(({o,v,x,gap,fixedHeight},i)=>{
     if(rule.strip===u.f.id&&i){const q=orderedRegionStripItem(v);return '.orderedIndexStrip>.n'+layerIndex.get(o.id)+'{flex:none;width:'+px(q.w)+';min-height:'+px(q.h)+';white-space:nowrap;'+typeCSS(v)+'}';}
     const sel='.n'+layerIndex.get(o.id),base=sel+'{position:relative;left:auto;top:auto;width:min('+px(v.w)+',calc(100% - '+px(x)+'));margin:'+px(gap)+' 0 0 '+px(x)+
      ';opacity:'+orderedCssNum((v.opacity??100)/100)+';';
     return o.kind==='text'?base+'min-height:'+px(v.h)+';'+typeCSS(v)+'}':
      base+(fixedHeight?'height:'+px(v.h):'aspect-ratio:'+orderedCssNum(v.w)+' / '+orderedCssNum(v.h))+
      ';border-radius:'+px(v.r??0)+'}'+sel+' img{'+photoCSS(v)+';border-radius:inherit}';
    }).join('')
   ).join('')+'}';
  return {css:cssBase+cssWide+cssPhone,html:(heading?'<header class="orderedPhoneHeading">'+heading.rows.map(({o})=>markup(o)).join('')+'</header>':foreign.map(o=>markup(o)).join(''))+'<section class="orderedBlockFlow" data-layer-id="'+esc(root.id)+'">'+
    units.map((u,i)=>'<section class="orderedNativeBlock b'+i+'" data-layer-id="'+esc(u.f.id)+'">'+(
      rule.strip===u.f.id?markup(u.leaves[0],u)+'<ul class="orderedIndexStrip" aria-label="'+esc(u.name)+'">'+u.leaves.slice(1).map(o=>markup(o,u).replace(/^<div /,'<li ').replace(/<\/div>$/,'</li>')).join('')+'</ul>':u.leaves.map(o=>markup(o,u)).join('')
    )+'</section>').join('')+'</section>'};
 }
 
 const css=[];
 for(const band of profiles){
  const media=(hi,inner)=>'@media(min-width:'+band.lo+'px)'+(Number.isFinite(hi)?' and (max-width:'+orderedCssNum(hi)+'px)':'')+'{'+inner+'}';
  const q=x=>ww(x,band.wideAt),space=band.frame;
  let wide='main.web.orderedSectionWeb{min-height:'+q(band.height)+'}';
  let narrow='main.web.orderedSectionWeb{min-height:'+px(band.height)+'}.orderedSectionFlow{display:flex;position:relative;flex-direction:column;align-items:flex-start;gap:'+px(rule.gap)+
    ';margin:'+px(space.y)+' 0 24px '+px(space.x)+';width:min('+px(band.cap)+',calc(100vw - '+px(space.x+16)+'))}';
  for(const [i,o] of rows.entries()){
   const {authored:v,wide:w}=band.byId.get(o.id),qv=o.variants?.[band.d]||{},base=rawResolved(o,0),sel='.orderedSectionLeaf.n'+i;
   const depth=page.layers.indexOf(o),opacity='opacity:'+orderedCssNum((v.opacity??100)/100)+';z-index:'+depth;
   wide+=sel+'{position:absolute;left:'+q(w.x)+';top:'+q(w.y)+';width:'+q(w.w)+';height:'+q(w.h)+';'+opacity+
    (o.kind==='text'?';'+typeCSS(w,q):';border-radius:'+q(w.r??0))+'}'+(o.kind==='image'?sel+' img{'+photoCSS(w)+'}':'');
   const nw=Number.isFinite(qv.w)?px(qv.w):o.kind==='text'?v.paragraph===true?'100%':'fit-content':'min('+px(base.w)+',100%)';
   let styles='position:relative;left:auto;top:auto;width:'+nw+';max-width:100%;'+opacity;
   if(o.kind==='text'){
    const t=responsiveColumnItem(o,v,band.d,band.cap);
    styles+=';height:auto;min-height:'+px(qv.h??t.lh)+';'+typeCSS(t)
   }else{
    const aspect=Number.isFinite(qv.h)?';height:'+px(qv.h):';height:auto;aspect-ratio:'+orderedCssNum(base.w)+' / '+orderedCssNum(base.h);
    styles+=aspect+';border-radius:'+px(v.r??0);
   }
   narrow+=sel+'{'+styles+'}'+(o.kind==='image'?sel+' img{'+photoCSS(v)+';height:100%}':'')
  }
  if(overlay){
   const {raw:v,wide:b}=band.decoration,sel='.orderedSectionDecoration',style=';position:absolute;pointer-events:none;background:'+ink(v)+';opacity:'+orderedCssNum(v.opacity/100)+';z-index:'+page.layers.indexOf(overlay)+'}';
   const box=(a,x,y,measure)=>sel+'{left:'+measure(x)+';top:'+measure(y)+';width:'+measure(a.w)+';height:'+measure(a.h)+style;
   wide+=box(b,b.x,b.y,q);narrow+=box(v,v.x-space.x,v.y-space.y,px)
  }
  css.push(media(band.hi,wide));if(band.hosted)css.push(media(band.split,narrow));
 }
 const html=rows.map((o,i)=>{
  const attr=' class="orderedSectionLeaf n'+i+'" data-layer-id="'+esc(o.id)+'"';
  if(o.kind==='image')return '<div'+attr+'><img alt="'+esc(o.name||'')+'" src="'+esc(imageFile(o))+'"></div>';
  const link=Number.isInteger(o.link)?o.link:null,t=link==null?'div':'a';
  return '<'+t+attr+(link==null?'':' href="'+pageName(link)+'"')+'>'+esc(o.text)+'</'+t+'>'
 }).join('');
 return {css:cssBase+css.join(''),html:'<section class="orderedSectionFlow">'+(overlay?'<span class="orderedSectionDecoration" data-layer-id="'+esc(overlay.id)+'" aria-hidden="true"></span>':'')+html+'</section>'}
}
