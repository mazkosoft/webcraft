'use strict';
// Disposable authoring trial: rules are attached only to a private page projection.
// Stable order/asset membership is intentionally not written to an open project.
const orderedSectionRules=new WeakMap();

// A phone-only plate plan leaves native objects and the same-parent reveal graph intact.
let platePending=null,plateSaving=false;
const plateBad='图版需要一张本地图、同一自由层级的显示按钮和完整说明组；不拆分原交互。';
function annotatedPlateFamily(project,p){
 if(!p||project.width!==1440||project.custom||project.template||p.art||p.sizes?.length||p.groupMasks?.length||p.nestedClipGroup||
    !['webcraft-study-1',plateSchema].includes(project.schema))return null;
 const layers=p.layers,g=p.groups?.[0],paper=p.paper?.[p.paper.active]??(p.useSiteColor?project.sitePaper?.[project.sitePaper.active]:null)??p.surface;
 if(!Array.isArray(layers)||layers.length>20||p.groups?.length!==1||g.structure||!v1BranchUuid(g.id)||
    paper&&paper.kind!=='solid'||layers.some(o=>!v1BranchUuid(o.id)||o.parent||o.role||o.ratio||o.locked||o.hidden||o.part||o.style||o.own||o.local||
     o.staticBoard!=null||o.rotation||o.clipPathRef||o.maskArea||(o.mask&&o.mask!=='none')||o.tapMotion||o.motion||o.link!=null||
     o.shadow||o.stroke||o.paints||o.placement?.id||Object.keys(o.variants||{}).length||
     ![o.x,o.y,o.w,o.h,o.opacity].every(Number.isFinite)||o.w<=0||o.h<=0||o.opacity!==100))return null;
 const idset=new Set(layers.map(o=>o.id));if(idset.size!==layers.length)return null;
 const pictures=layers.filter(o=>o.kind==='image'),triggers=layers.filter(o=>o.visitorToggle);
 if(pictures.length!==1||triggers.length!==1)return null;
 const image=pictures[0],trigger=triggers[0],v=trigger.visitorToggle,target=new Set(v.targets);
 if(!plainFramePhoto(image)||image.fit!=='contain'||trigger.kind!=='text'||!validVisitorVisibility(v)||
    Object.keys(v).sort().join(',')!=='initial,targets'||target.size!==3||target.has(trigger.id)||target.has(image.id)||
    !Array.isArray(g.members)||g.members.length!==target.size||new Set(g.members).size!==target.size||g.members.some(id=>!target.has(id)))return null;
 const members=layers.filter(o=>target.has(o.id)),notes=members.filter(o=>o.kind==='text'),rects=members.filter(o=>o.kind==='rect');
 if(members.length!==target.size||notes.length!==1||rects.length!==2||
    layers.some(o=>o!==image&&o.kind!=='text'&&!target.has(o.id)))return null;
 const note=notes[0],contains=(a,b)=>b.x>=a.x-.05&&b.y>=a.y-.05&&b.x+b.w<=a.x+a.w+.05&&b.y+b.h<=a.y+a.h+.05;
 const panel=rects.find(o=>contains(o,note)),leader=panel&&rects.find(o=>o!==panel);
 if(!panel||!leader||leader.w>Math.min(12,leader.h/5)||leader.y+leader.h<panel.y-2||leader.y+leader.h>panel.y+2||
    leader.x<panel.x||leader.x+leader.w>panel.x+panel.w||![panel,leader].every(o=>contains(image,o)&&/^#[0-9a-f]{6}$/i.test(o.color))||
    layers.indexOf(image)>layers.indexOf(leader)||layers.indexOf(image)>layers.indexOf(panel)||layers.indexOf(panel)>layers.indexOf(note))return null;
 const text=layers.filter(o=>o.kind==='text'&&o!==trigger&&o!==note).sort((a,b)=>a.y-b.y),ids=[image.id,trigger.id,...members.map(o=>o.id)];
 if(text.length<2||text.length>8||[...text,note,trigger].some(o=>typeof o.text!=='string'||!o.text.trim()||o.text.length>600||
   !Number.isFinite(o.size)||o.size<8||!Number.isFinite(o.lh)||o.lh<o.size)||text.some((o,i)=>i&&text[i-1].y>=o.y))return null;
 return {p,image,trigger,panel,note,leader,text,ids,selected:new Set(layers.map(o=>o.id))}
}
const plateTwoStateKind='native-two-state';
const plateTwoStateRule=r=>r?.kind===plateTwoStateKind;
const plateRouteSlots=Object.freeze({'before-plate':'标题后、图版前','after-plate':'图版与本态说明后'});
function twoStatePlateFamily(project,p){
 if(!p||project.width!==1440||project.custom||project.template||p.art||p.sizes?.length||p.groupMasks?.length||p.nestedClipGroup||
    !['webcraft-study-1',plateSchema].includes(project.schema)||p.groups?.length!==2)return null;
 const layers=p.layers,groups=p.groups,paper=p.paper?.[p.paper.active]??(p.useSiteColor?project.sitePaper?.[project.sitePaper.active]:null)??p.surface;
 if(!Array.isArray(layers)||layers.length<6||layers.length>13||paper&&paper.kind!=='solid'||new Set(layers.map(o=>o.id)).size!==layers.length||groups.some(g=>g.structure||!v1BranchUuid(g.id)))return null;
 const flat=o=>v1BranchUuid(o.id)&&!o.parent&&!o.role&&!o.ratio&&!o.locked&&!o.hidden&&!o.part&&!o.style&&!o.own&&!o.local&&o.staticBoard==null&&
   !o.rotation&&!o.clipPathRef&&!o.maskArea&&(!o.mask||o.mask==='none')&&!o.tapMotion&&!o.motion&&!o.shadow&&!o.stroke&&!o.paints&&
   !o.placement?.id&&!o.hitOwner&&!o.nativePressFill&&!Object.keys(o.variants||{}).length&&(!o.blend||o.blend==='normal')&&
   [o.x,o.y,o.w,o.h,o.opacity].every(Number.isFinite)&&o.w>0&&o.h>0&&o.opacity===100;
 if(layers.some(o=>!flat(o)||!['image','text'].includes(o.kind)))return null;
 const triggers=layers.filter(o=>o.visitorToggle),trigger=triggers[0],raw=trigger?.visitorToggle;
 if(triggers.length!==1||trigger.kind!=='text'||trigger.link!=null||!validVisitorVisibility(raw)||
    Object.keys(raw).some(k=>!['initial','first','targets','stateInks','actionLabels'].includes(k))||raw.targets.length!==4||raw.first?.length!==2)return null;
 const targets=new Set(raw.targets),first=new Set(raw.first),pairs=[];
 for(const g of groups){
  if(!Array.isArray(g.members)||g.members.length!==2||new Set(g.members).size!==2||g.members.some(id=>!targets.has(id)))return null;
  const members=layers.filter(o=>g.members.includes(o.id)),photo=members.find(o=>o.kind==='image'),caption=members.find(o=>o.kind==='text');
  if(!photo||!caption||photo.link!=null||caption.link!=null||!plainFramePhoto(photo)||!['contain','cover'].includes(photo.fit)||
     ![photo.focus??50,photo.focusY??50].every(n=>Number.isFinite(n)&&n>=0&&n<=100)||caption.y<photo.y+photo.h-.1)return null;
  if(first.has(photo.id)!==first.has(caption.id))return null;
  pairs.push({g,photo,caption,initial:first.has(photo.id)});
 }
 if(new Set(pairs.flatMap(a=>[a.photo.id,a.caption.id])).size!==4||pairs[0].initial===pairs[1].initial)return null;
 pairs.sort((a,b)=>Number(b.initial)-Number(a.initial));
 const text=layers.filter(o=>o!==trigger&&!targets.has(o.id)).sort((a,b)=>a.y-b.y);
 const index=new Set([trigger.id,...targets]);
 if(!text.length||text.length>8||text.some(o=>o.kind!=='text'||o.link!=null&&(!Number.isInteger(o.link)||!project.pages[o.link]||project.pages[o.link]===p))||
    [...text,trigger,...pairs.map(a=>a.caption)].some(o=>typeof o.text!=='string'||!o.text.trim()||o.text.length>400||o.bg&&o.bg!=='transparent'||
     !Number.isFinite(o.size)||o.size<14||o.size>96||!Number.isFinite(o.lh)||o.lh<o.size||o.lh>160))return null;
 return {p,kind:plateTwoStateKind,image:pairs[0].photo,trigger,text,pairs,ids:[...index],selected:new Set(layers.map(o=>o.id))};
}
function plateFamily(project,p){return annotatedPlateFamily(project,p)||twoStatePlateFamily(project,p)}
function plateRule(f,order){return f.kind===plateTwoStateKind?{kind:plateTwoStateKind,page:f.p.id,pairs:f.pairs.map(a=>a.g.id),trigger:f.trigger.id,order}:
 {page:f.p.id,group:f.p.groups[0].id,image:f.image.id,trigger:f.trigger.id,order};}
function twoStatePlateRuleFamily(f,p,rule,pending=null){
 const routed=Object.hasOwn(rule,'route'),route=rule.route;
 if(!f||Object.keys(rule).sort().join(',')!==(routed?'kind,order,page,pairs,route,trigger':'kind,order,page,pairs,trigger')||
    rule.page!==p.id||rule.trigger!==f.trigger.id||!Array.isArray(rule.pairs)||rule.pairs.length!==2||rule.pairs.some((id,i)=>id!==f.pairs[i].g.id)||
    !Array.isArray(rule.order)||new Set(rule.order).size!==rule.order.length)return null;
 if(routed&&(!route||Object.keys(route).sort().join(',')!=='id,position'||!v1BranchUuid(route.id)||!Object.hasOwn(plateRouteSlots,route.position)))return null;
 const excluded=routed?route.id:pending,link=excluded&&f.text.find(o=>o.id===excluded);
 if(excluded&&(!link||!Number.isInteger(link.link)||rule.order.includes(excluded)))return null;
 const leads=f.text.filter(o=>o.id!==excluded);
 return rule.order.length===leads.length&&rule.order.every(id=>leads.some(o=>o.id===id))?f:null
}
function unresolvedPlateRoute(project,p,rule=project?.plateLayout){
 if(!p||!plateTwoStateRule(rule)||rule.page!==p.id||Object.hasOwn(rule,'route')||!Array.isArray(rule.order))return null;
 const f=twoStatePlateFamily(project,p),added=f?.text.filter(o=>!rule.order.includes(o.id));
 if(added?.length!==1||!twoStatePlateRuleFamily(f,p,rule,added[0].id))return null;
 return {f,link:added[0],target:project.pages[added[0].link]}
}
const plateRouteReadiness=j=>'「'+itemName(j.link)+'」的新链接尚未纳入手机图版。请在右栏「手机图版」设置阅读位置，先试排，再在副本中确认。';
function storedPlateFamily(project,p,rule){
 if(plateTwoStateRule(rule))return twoStatePlateRuleFamily(twoStatePlateFamily(project,p),p,rule);
 const f=annotatedPlateFamily(project,p);
 if(!f||!rule||Object.keys(rule).sort().join(',')!=='group,image,order,page,trigger'||rule.page!==p.id||
    rule.group!==p.groups[0].id||rule.image!==f.image.id||rule.trigger!==f.trigger.id||
    !Array.isArray(rule.order)||rule.order.length!==f.text.length||new Set(rule.order).size!==rule.order.length||
    rule.order.some(id=>!f.text.some(o=>o.id===id)))return null;
 return f
}
function validatePlateLayout(project){
 const marked=hasPlateLayout(project);
 if(!marked){if(Object.hasOwn(project,'plateLayout')||Object.hasOwn(project,'plateBase'))throw Error(plateBad);return}
 const separateMask=plateSeparatePathMaskBase(project),separateReading=plateSeparateOrderedBase(project);
 if((project.plateBase!=='webcraft-study-1'&&!separateMask&&!separateReading)||!Object.hasOwn(project,'plateLayout'))throw Error(plateBad);
 const r=project.plateLayout;
 if(separateMask&&!r)throw Error('须先保留已确认的手机图版，才能在另一页使用普通路径蒙版。');
 if(separateReading&&!plateTwoStateRule(r))throw Error('须保留已确认的两态手机图版，才能在另一页使用普通段落排版。');
 if(r===null)return;
 const page=project.pages.find(p=>p.id===r?.page);
 if(separateMask&&page&&Object.hasOwn(page,'groupMasks'))throw Error('「'+page.name+'」已启用手机图版，不能同页叠加路径蒙版；请在另一页使用。');
 const pending=unresolvedPlateRoute(project,page,r);
 if(pending)throw Error(plateRouteReadiness(pending));
 if(!storedPlateFamily(project,page,r))throw Error(plateTwoStateRule(r)?'两态手机图版需保留同页的两个图片与说明组及同一切换入口。组别、初始状态或端别设置不再符合；原稿未改。':plateBad)
}
function platePreviewState(){
 const j=platePending;
 return j?.owner===doc&&j.rev===rev&&j.page===pg()&&(j.route?unresolvedPlateRoute(doc,j.page)?.link.id===j.route.id:j.order.length===j.family.text.length)?j:null
}
function plateUsedRule(p){
 const j=preview&&platePreviewState();
 if(j?.page===p&&j.running)return j.route?{...doc.plateLayout,route:j.route}:plateRule(j.family,j.order);
 const r=doc?.plateLayout;return r?.page===p.id?r:null
}
function twoStatePlateGeometry(f,r,w){
 if(!Number.isFinite(w)||w<320||w>480)return null;
 const ref=390,k=w/ref,min=320/ref,slot=354,data=new Map();let y=24;
 const measure=o=>{
  const h=paragraphHeight({...o,w:slot*min,size:o.size,lh:o.lh,paragraph:true,pointFit:false});
  return Number.isFinite(h)&&h>=0&&h<920?Math.ceil((Math.max(h,o.lh)+4)/min):NaN;
 };
 const putText=(o,at,h)=>{if(!Number.isFinite(h))return false;data.set(o.id,{x:18*k,y:at*k,w:slot*k,h:h*k,size:o.size,lh:o.lh,spacing:o.spacing??0,paragraph:true,pointFit:false});return true};
 for(const id of r.order){const t=f.text.find(o=>o.id===id),h=measure(t);if(!putText(t,y,h))return null;y+=h+10}
 const route=r.route&&f.text.find(o=>o.id===r.route.id);
 if(route&&r.route.position==='before-plate'){const h=measure(route);if(!putText(route,y,h))return null;y+=h+10}
 const triggerHeight=measure(f.trigger);if(!putText(f.trigger,y,triggerHeight))return null;y+=triggerHeight+16;
 const photoHeight=Math.max(...f.pairs.map(a=>slot*a.photo.h/a.photo.w)),captionHeight=Math.max(...f.pairs.map(a=>measure(a.caption)));
 if(!Number.isFinite(photoHeight)||photoHeight<30||photoHeight>1400||!Number.isFinite(captionHeight))return null;
 for(const a of f.pairs){
  data.set(a.photo.id,{x:18*k,y:y*k,w:slot*k,h:slot*a.photo.h/a.photo.w*k});
  if(!putText(a.caption,y+photoHeight+14,captionHeight))return null;
 }
 let bottom=y+photoHeight+14+captionHeight;
 if(route&&r.route.position==='after-plate'){const h=measure(route);bottom+=16;if(!putText(route,bottom,h))return null;bottom+=h}
 const end=(bottom+24)*k;
 return end<=5400?{f,data,end}:null;
}
function platePhoneState(p,d,w){
 const r=d===2&&plateUsedRule(p);return plateTwoStateRule(r)&&w>=320&&w<=480?r:null;
}
function platePhoneScene(p,scene,d,w,draw){
 const r=platePhoneState(p,d,w),pending=r&&unresolvedPlateRoute(doc,p,r),f=r&&(pending?.f||storedPlateFamily(doc,p,r));if(!f)return null;
 const index=new Map(scene.map((o,i)=>[o.id,{o,i}]).filter(k=>k[0]!==pending?.link.id));
 const keys=[...r.order,...(r.route?.position==='before-plate'?[r.route.id]:[]),r.trigger,...f.pairs.flatMap(a=>[a.photo.id,a.caption.id]),...(r.route?.position==='after-plate'?[r.route.id]:[])];
 return keys.length===index.size&&keys.every(id=>index.has(id))?keys.map(id=>{const k=index.get(id);return draw(k.o,k.i)}).join(''):null;
}
function platePhoneUnit(n){
 const num=Number(n);if(!num)return '0px';const px=Number((num*320/390).toFixed(6)),vw=(num*100/390).toFixed(6);
 return (num>0?'max(':'min(')+px+'px,'+vw+'vw)';
}
function platePhoneStyleHTML(html){
 return html.replace(/style="([^"]*)"/g,(_,value)=>'style="'+value.split(';').map(rule=>
  /^(font-size|line-height|letter-spacing):/.test(rule)?rule:rule.replace(/(-?[0-9.]+)px/g,(_,n)=>platePhoneUnit(n))).join(';')+'"');
}
function plateGeometry(project,p,rule,w,editorPending=false){
 const f=storedPlateFamily(project,p,rule)||(editorPending?unresolvedPlateRoute(project,p,rule)?.f:null);
 if(!f)return null;if(plateTwoStateRule(rule))return twoStatePlateGeometry(f,rule,w);if(w!==390)return null;
 const margin=18,boxW=w-margin*2,gap=12,photo=f.image,k=boxW/photo.w,data=new Map();let y=24;
 function letters(o,x,y,w,size){
  if(w<100||size<15)return null;
  const lh=Math.ceil(size*Math.max(1.19,o.lh/o.size)),style={...o,x,y,w,size,lh,paragraph:true,pointFit:false};
  const h=Math.max(lh,paragraphHeight(style));
  if(!Number.isFinite(h)||h>980)return null;
  const v={x,y,w,h,size,lh,paragraph:true,pointFit:false};data.set(o.id,v);return v
 }
 for(const [i,id] of rule.order.entries()){
  const o=f.text.find(n=>n.id===id),size=Math.min(i===0?47:24,Math.max(17,o.size)),layout=letters(o,margin,y,boxW,size);
  if(!layout)return null;y+=layout.h+(i===0?gap:8)
 }
 const image={x:margin,y:y+8,w:boxW,h:round(photo.h*k)};data.set(photo.id,image);
 const move=o=>({x:round(image.x+(o.x-photo.x)*k),y:round(image.y+(o.y-photo.y)*k),w:round(o.w*k),h:round(o.h*k)});
 const leader=move(f.leader),panel=move(f.panel),inset=8;
 if(leader.w<1||leader.x+leader.w>image.x+image.w||panel.x+panel.w>image.x+image.w+.05)return null;
 data.set(f.leader.id,leader);
 const note=letters(f.note,panel.x+inset,panel.y+inset,panel.w-inset*2,Math.max(15,Math.min(17,f.note.size)));
 if(!note)return null;
 panel.h=Math.max(panel.h,note.h+inset*2);data.set(f.panel.id,panel);
 const trigger=letters(f.trigger,margin,Math.ceil(Math.max(image.y+image.h,panel.y+panel.h))+gap,boxW,Math.min(23,Math.max(18,f.trigger.size)));
 if(!trigger||trigger.y+trigger.h>6200)return null;
 return {data,end:trigger.y+trigger.h+20,f}
}
function plateOutputProblem(project){
 const r=project?.plateLayout;if(!r)return '';
 const p=project.pages.find(o=>o.id===r.page),pending=unresolvedPlateRoute(project,p,r);
 if(pending)return plateRouteReadiness(pending);
 if(!p||!plateGeometry(project,p,r,width(2)))return '手机图版的字或说明底板放不进画面，请保留原稿再检查。';
 const f=storedPlateFamily(project,p,r),two=plateTwoStateRule(r);
 try{for(const photo of two?f.pairs.map(a=>a.photo):[f.image])v1NativeRaster(photo.source)}catch(e){return e.message}
 const targets=new Set(f.trigger.visitorToggle.targets),first=new Set(f.trigger.visitorToggle.first||[]);
 for(const [d,w] of [[0,width(0)],[1,width(1)],[2,width(2)],...(two?[[2,320],[2,480]]:[])]){
  if(two&&d===2&&!plateGeometry(project,p,r,w))return '手机 '+w+' px，原字号说明或图片放不进图版；不下载。';
  composePage(p,d,undefined,w);const plan=tapPlan(p,d,w).visibility.sources.get(r.trigger);
  if(!plan||plan.targets.length!==targets.size||plan.targets.some(t=>!targets.has(t.o.id))||
     two&&(!plan.first||plan.first.length!==first.size||plan.first.some(id=>!first.has(id))))return deviceNames[d]+'的原生显示关系无法保全，不下载。';
 }
 return ''
}
const plateAuthoringContext=()=>!!doc&&!preview&&!bench&&!partEdit&&!master&&!editing&&!drafts.size&&dev<=2;
function plateSelectedFamily(){
 if(!plateAuthoringContext()||doc.schema!=='webcraft-study-1')return null;
 const f=plateFamily(doc,pg());return f&&(f.pairs?f.pairs.some(a=>sel.includes(a.photo.id)):sel.includes(f.image.id))?f:null;
}
function currentPlateTriggerFamily(o=one(),rule=o?.visitorToggle){
 if(!plateAuthoringContext()||compare||doc.schema!=='webcraft-study-1'||sel.length!==1||one()!==o||!rule?.first||rule!==o.visitorToggle)return null;
 const f=twoStatePlateFamily(doc,pg());return f?.trigger===o?f:null;
}
function plateTriggerOffer(o,rule){
 const f=currentPlateTriggerFamily(o,rule);if(!f)return '';
 const name=o=>esc(itemName(o)),pair=(p,lead)=>'<p><b>'+lead+'</b>'+name(p.photo)+' ＋ '+name(p.caption)+'</p>';
 return div('clipRoleContext plateTriggerOffer','<strong>手机图版</strong>'+
  '<p><b>标题：</b>'+f.text.map(name).join('、')+'</p>'+pair(f.pairs[0],'先显示：')+pair(f.pairs[1],'切换后：')+
  '<p><b>入口：</b>'+name(f.trigger)+'<br>桌面和平板不改。</p>'+
  (scope==='all'?B('plateSelect','layout-template','选入 '+f.selected.size+' 层并设置顺序','subaction','选入这些图层并设置手机阅读顺序，不写入原稿','data-plate-from-trigger'):
    '<p>先切到「所有屏幕」，再选入这些图层。</p>'));
}
function plateSelectionHandoff(){
 const f=plateSelectedFamily();if(!f||!f.ids.filter(id=>id!==f.trigger.id).every(id=>sel.includes(id))||sel.some(id=>!f.selected.has(id)))return '';
 return div('hint',scope==='all'?'图版和说明不必建框。到右栏「手机图版」试排，保留原来的显示按钮。':'图版和说明不必建框。切到「所有屏幕」，再到右栏「手机图版」试排。');
}
function currentSavedTwoStatePlate(){
 if(!plateAuthoringContext()||compare||dev!==2)return null;
 const p=pg(),r=doc.plateLayout;return plateTwoStateRule(r)&&r.page===p.id?storedPlateFamily(doc,p,r):null;
}
function savedPlateStateLocator(){
 const family=currentSavedTwoStatePlate();if(!family)return '';
 const rows=family.pairs.map(a=>{
  const state=a.initial?'初始画面':'切换后',caption=itemName(a.caption),asset=itemName(a.photo);
  return '<div class="plateStateLocator"><p><b>'+state+'：</b>'+esc(caption)+'</p>'+
   pair(B('plateLocate:'+a.photo.id,'image','定位原图','subaction',state+' · 定位 '+asset),
    B('plateLocate:'+a.caption.id,'type','定位说明','subaction',state+' · 定位 '+caption+'（正文各屏共用）'))+'</div>'
 }).join('');
 return group('手机图版','<p class="hint">只定位原图层，不切换初始画面。说明正文各屏共用。</p>'+rows);
}
function locateSavedPlateMember(k,el){
 const f=currentSavedTwoStatePlate();if(!f||!el.closest('#right .plateStateLocator'))return;
 const o=f.pairs.flatMap(x=>[x.photo,x.caption]).find(n=>n.id===k);
 if(!o||o.locked||resolved(o).hidden||!sceneItems().includes(o))return;
 workShellView='object';selected(o.id);if(one()!==o)return;
 const well=$('#well');if(well&&treeSelectionOffscreen(o,well))reveal(o);
 const next=o.kind==='text'?$('#right [data-a=editText]'):$('#right [data-choice=fit],#right [data-a=resetFit]');
 if(next?.getClientRects().length){next.focus({preventScroll:true});return}
 const title=$('#right .target strong');if(title){title.tabIndex=-1;title.focus({preventScroll:true})}
}
function plateRoutePanel(selected=null){
 if(!plateAuthoringContext()||compare)return '';
 const n=unresolvedPlateRoute(doc,pg());if(!n||selected&&selected!==n.link)return '';
 const j=platePreviewState(),position=j?.route?.position;
 const note='<p><strong>'+esc(itemName(n.link))+'</strong> → '+esc(n.target.name)+'</p>'+ 
  '<p class="hint" role="status">手机仍显示已确认的图版，新链接尚未加入。桌面位置与明暗切换不改。</p>';
 const body=j?.route?'<p>选择手机阅读位置。原有标题和两种画面的顺序不变。</p>'+Object.entries(plateRouteSlots).map(([key,name])=>
   B('plateRoutePosition:'+key,'',name,'subaction','手机阅读位置 · '+name,'aria-pressed="'+String(position===key)+'"')).join('')+
   '<p><small>'+esc(position?'已选：'+plateRouteSlots[position]:'尚未选择位置')+'</small></p>'+
   B('plateTrial','play','按此顺序试排手机','subaction','',position?'':'disabled')+B('plateRouteCancel','','取消设置','subaction'):
  B('plateRoutePrepare','layout-template','设置手机阅读顺序','subaction');
 return group('手机图版',div('clipRoleContext',note+body))
}
function plateRouteAction(a,k,el){
 if(!plateAuthoringContext()||compare||!el.closest('#right'))return false;
 const n=unresolvedPlateRoute(doc,pg());if(!n)return false;
 let j=platePreviewState();
 if(a==='plateRoutePrepare'){
  platePending={owner:doc,page:pg(),rev,route:{id:n.link.id,position:null},running:false};render();$('#right [data-a^="plateRoutePosition:"]')?.focus({preventScroll:true});return true
 }
 if(!j?.route)return false;
 if(a==='plateRouteCancel'){platePending=null;render();$('#right [data-a="plateRoutePrepare"]')?.focus({preventScroll:true});return true}
 if(a==='plateRoutePosition'&&Object.hasOwn(plateRouteSlots,k)){
  j.route={id:n.link.id,position:k};render();$('#right [data-a="plateRoutePosition:'+k+'"]')?.focus({preventScroll:true});return true
 }
 if(a!=='plateTrial'||!Object.hasOwn(plateRouteSlots,j.route.position))return false;
 const r={...doc.plateLayout,route:j.route};
 if(![320,390,480].every(w=>plateGeometry(doc,pg(),r,w)))return notice('这处链接不能在受支持的手机宽度保原字号排下，未改变工程。'),true;
 j.running=true;beginVisitor(pg(),390);return true
}
function plateInspector(){
 if(!plateAuthoringContext())return '';
 const pending=plateRoutePanel();if(pending)return pending;
 if(doc.plateLayout?.page===pg().id)return savedPlateStateLocator()||group('手机图版','<p class="hint">'+(plateTwoStateRule(doc.plateLayout)?'两种画面在手机共用一个图位：原图、各态说明和同一入口仍可编辑。桌面与平板保留原位置。':'这份副本只重新安排手机阅读；原图版、说明和显示按钮仍可编辑。')+'</p>');
 const f=plateSelectedFamily();if(!f)return '';
 const full=sel.length===f.selected.size&&sel.every(id=>f.selected.has(id));
 if(scope!=='all')return group('手机图版','<p class="hint">切到「所有屏幕」可明确选择整组试排。只改变副本的手机阅读。</p>');
 if(!full)return group('手机图版','<p class="hint">'+(f.pairs?'保留两个现有的图片与说明组、原切换入口。将同页标题一起纳入手机阅读，宽屏不改。':'把原图、说明组、页面文字和「'+esc(itemName(f.trigger))+'」一起纳入。不会拆开实际显示关系。')+'</p>'+
  B('plateSelect','','选择这些图版与文字','subaction'));
 const j=platePreviewState();
 if(!j)return group('手机图版',B('platePrepare','layout-template','设置手机阅读顺序','subaction'));
 const rows=j.order.map((id,i)=>{
  const name=esc(itemName(pg().layers.find(o=>o.id===id)).slice(0,28));
  return '<li class="orderedSectionRow"><span>'+name+'</span>'+B('plateMove:'+i+':-1','arrow-up','','icon','提前 '+name,i?'':'disabled')+
   B('plateMove:'+i+':1','arrow-down','','icon','延后 '+name,i+1<j.order.length?'':'disabled')+'</li>'
 }).join('');
 return group('手机图版','<p class="hint">'+(f.pairs?'按下列顺序阅读标题，然后是「'+esc(itemName(f.trigger))+'」、图片和本态说明。':'先读下列文字，再看图版和说明按钮。')+'桌面不改。</p><ol aria-label="手机图版阅读顺序">'+rows+'</ol>'+
  (f.pairs?'<p class="hint">先显示：'+esc(itemName(f.pairs[0].caption))+'<br>再切换：'+esc(itemName(f.pairs[1].caption))+'</p>':'')+
  B('plateTrial','play','按此顺序试排手机','subaction'))
}
function plateAction(a,k,z,el){
 if(a==='plateLocate')return locateSavedPlateMember(k,el);
 if(a==='plateSave')return savePlateLayout(el);
 if(plateRouteAction(a,k,el))return;
 if(preview||scope!=='all'||!el.closest('#right'))return;
 const fromTrigger=a==='plateSelect'&&el.hasAttribute('data-plate-from-trigger'),f=fromTrigger?currentPlateTriggerFamily():plateSelectedFamily();
 if(!f||doc.schema!=='webcraft-study-1')return;
 const prepare=()=>{platePending={owner:doc,page:pg(),rev,family:f,order:f.text.map(o=>o.id),running:false};render('plateTrial')};
 if(a==='plateSelect'){
  platePending=null;sel=pg().layers.map(o=>o.id);groupFocus=null;special='';
  if(fromTrigger){prepare();$('#right [data-a=plateTrial]')?.focus({preventScroll:true})}else render('platePrepare');
  return
 }
 if(sel.length!==f.selected.size||sel.some(id=>!f.selected.has(id)))return;
 if(a==='platePrepare'){prepare();return}
 const j=platePreviewState();if(!j)return;
 if(a==='plateMove'){const i=+k,d=+z,to=i+d;if(Number.isInteger(i)&&[-1,1].includes(d)&&j.order[to]&&j.order[i]){[j.order[i],j.order[to]]=[j.order[to],j.order[i]];render('plateTrial')}return}
 const r=plateRule(f,j.order);
 if(!plateGeometry(doc,pg(),r,width(2)))return notice('说明底板放不进手机图版，未改变工程。');
 j.running=true;beginVisitor(pg(),390)
}
async function savePlateLayout(el){
 const j=platePreviewState();
 if(!j?.running||!visitorContext()||!el.closest('.previewShell')||plateSaving)return;
 const before=snapshot(),draft=clone(doc);draft.id=id();draft.name=doc.name.slice(0,37)+(j.route?' · 图版链接副本':' · 手机图版副本');draft.time=Date.now();
 if(!j.route){draft.plateBase=draft.schema;draft.schema=plateSchema;draft.plateLayout=null}
 const next=clone(draft);next.plateLayout=clone(plateUsedRule(j.page));
 plateSaving=true;el.disabled=true;
 try{validate(next);if(new Blob([JSON.stringify(next)]).size>80000000)throw Error('WCP size');await storage('add',next)}
 catch(e){plateSaving=false;if(el.isConnected)el.disabled=false;return notice('没有建立副本，原工程未修改。')}
 plateSaving=false;if(platePreviewState()!==j||!preview){if(platePending===j)platePending=null;return notice('已独立保存手机图版副本；原工程未修改。')}
 leaveVisitor();platePending=null;
 before.doc=draft;recoverySession=null;doc=next;beginRecovery(next);past=[before];future=[];rev=++savedRev;dirty=false;
 rememberSavedEditorPage(next.id,j.page.id);render();notice('已启用手机图版副本；原工程未修改。')
}


function orderedUnitShell(o){
 return o?.kind==='frame'&&o.contentFrame===true&&treeNative(o,true)&&!o.locked&&!o.responsiveColumn&&
  !o[treeRule]&&!o[pairField]&&[o,...Object.values(o.variants||{})].every(q=>q&&(q.color??o.color)==='transparent'&&
  (q.opacity??o.opacity)===100&&!(q.r??o.r)&&Object.keys(q.variants||{}).every(k=>/^[012]$/.test(k)));
}
function orderedUnitPartValues(project,frame,leaves){
 const key=frame.part,parts=project.parts,part=parts?.[key],tree=part?.tree;
 if(!v1SiteId.test(key||'')||part?.root!==key||!Array.isArray(tree)||tree.length!==leaves.length+1||
    Object.keys(part).sort().join(',')!=='name,root,source,tree')return null;
 const oldRoot=tree.find(n=>n.kind==='frame'&&n.part===key&&!n.parent),list=[frame,...leaves],effective=new Map();
 if(!oldRoot||new Set(list.map(n=>n.part)).size!==list.length||new Set(tree.map(n=>n.part)).size!==tree.length)return null;
 for(const n of list){
  const source=parts[n.part],original=tree.find(m=>m.part===n.part),root=n===frame;
  if(!source||source.root!==key||!original||original.kind!==n.kind||
     (root?original!==oldRoot:original.parent!==oldRoot.id)||
     Object.keys(source).sort().join(',')!==(root?'name,root,source,tree':'name,root,source'))return null;
  const sourceKeys=n.kind==='text'?'link,text':n.kind==='image'?'link,source':'link';
  const localOkay=!n.local||n.kind==='text'&&Object.keys(n.local).every(k=>k==='text')||
   n.kind==='image'&&Object.keys(n.local).join(',')==='source'&&!!treeTargetRaster(n.local);
  if(!source.source||Object.keys(source.source).sort().join(',')!==sourceKeys||source.source.link!=null||n.link!=null||
     !localOkay||
     Object.values(n.variants||{}).some(v=>v&&['text','source','link'].some(k=>Object.hasOwn(v,k))))return null;
  const v={...n,...componentValues(n,project)};delete v.part;delete v.local;
  const origin={...original,...source.source};delete origin.part;
  if(!treeNative(v,root)||!treeNative(origin,root)||
     (n.kind==='text'&&(typeof v.text!=='string'||!v.text.trim()||v.text.length>4000)))return null;
  effective.set(n.id,v)
 }
 return effective
}
function orderedUnitPhoneOffset(project,frame,o){
 const ratio=390/project.width,q=o.variants?.[2]||{},root=frame.variants?.[2]||{};
 return ['x','y'].every(k=>Math.abs((q[k]??round(o[k]*ratio))-(root[k]??round(frame[k]*ratio))-(o[k]-frame[k])*ratio)<=.26)
}
function orderedUnitReuseIntent(project,page,o){
 const j=orderedUnitsOnPage(page),units=j&&orderedUnitRuleFamily(project,page,j.root,j.rule);
 const unit=units?.find(u=>u.f===o||u.leaves.includes(o));
 if(!unit)return null;
 const stop=reason=>({reason});
 if(unit.f!==o)return stop('请选择完整的图文子框再创建部件；不会拆开已确认的阅读顺序。');
 if(o.part)return stop('这个内容块已有部件原版；可在部件库复用。');
 if(!unit.leaves.some(n=>n.kind==='image')||unit.leaves.some(n=>n.link!=null||photoLinkOf(n,page,project)))
  return stop('此处只接收一整块无站内链接、无额外图片关联的原生图文；已保留现有排版。');
 return {unit}
}
function orderedUnitFamily(project,p,frames,root=null){
 if(!p||!frames||frames.length!==2||project.custom||p.art||p.groupMasks?.length||p.nestedClipGroup||
  (project.schema!=='webcraft-study-1'&&!(hasResponsiveColumnSchema(project)&&project.responsiveColumnBase==='webcraft-study-1'))||
  frames.filter(f=>f.part).length>1||frames.some(f=>(f.parent??null)!==(root?.id??null)||!v1SiteId.test(f.id)))return null;
 const ids=new Set([...(root?[root.id]:[]),...frames.map(f=>f.id)]);
 const units=[];
 for(const f of frames){
  const leaves=treeChildren(p,f).slice().sort((a,b)=>a.y-b.y);
  if(leaves.length<2||leaves.length>8||!leaves.some(o=>o.kind==='text'))return null;
  const effective=f.part&&orderedUnitPartValues(project,f,leaves);
  if(f.part&&!effective||!orderedUnitShell(effective?effective.get(f.id):f))return null;
  for(const [i,o] of leaves.entries()){
   const v=effective?effective.get(o.id):o;
   if(ids.has(o.id)||!v1SiteId.test(o.id)||!treeNative(v)||!['text','image'].includes(o.kind)||o.locked||o.ratio||
    treeChildren(p,o).length||Object.keys(o.variants||{}).some(k=>!/^[012]$/.test(k))||
    ![o.x,o.y,o.w,o.h].every(Number.isFinite)||o.w<=0||o.h<=0||
    o.x<f.x-.1||o.y<f.y-.1||o.x+o.w>f.x+f.w+.15||o.y+o.h>f.y+f.h+.15||
    i>0&&o.y<leaves[i-1].y+leaves[i-1].h-.1)return null;
   const local=o.variants?.[2]||{};
   if(['source','placement'].some(k=>Object.hasOwn(local,k))||(['x','y'].some(k=>Object.hasOwn(local,k))&&(!effective||!orderedUnitPhoneOffset(project,f,o))))return null;
   if(o.kind==='text'&&(!v.text?.trim()||o.bg&&o.bg!=='transparent'||!['size','lh'].every(k=>Number.isFinite(o[k])&&o[k]>0)))return null;
   if(o.kind==='image'&&(!orderedSectionRawPhoto(v)||o.link!=null))return null;
   if(o.link!=null&&(!Number.isInteger(o.link)||!project.pages[o.link]))return null;
   if(Object.values(o.variants||{}).some(v=>Object.hasOwn(v,'link')))return null;
   ids.add(o.id);
  }
  const firstText=leaves.find(o=>o.kind==='text'),name=f.name||itemName(effective?.get(firstText.id)??firstText);
  units.push({f,leaves,name,...(effective?{effective}:{})});
 }
 if(!units.some(u=>u.leaves.some(o=>o.kind==='image'))||p.layers.length!==ids.size||
  p.layers.some(o=>!ids.has(o.id)||clipboardStates(o).some(v=>v.tapMotion||v.visitorToggle||
   clipboardInternalRefs(v).some(k=>ids.has(k))))||p.groups?.some(g=>g.members.some(k=>ids.has(k))))return null;
 return {units,ids}
}
// A bounded native editorial composition, independent of the link-driven three-column site.
const orderedRegionTextKeys=new Set('id kind name parent text x y w h size lh spacing font weight color align opacity rotation r italic underline paragraph pointFit placement bg'.split(' '));
function orderedRegionPlainText(o){
 return o.kind==='text'&&v1SiteId.test(o.id)&&treeNative(o)&&!o.locked&&!o.link&&o.opacity===100&&!o.r&&
  o.placement==null&&(!o.bg||o.bg==='transparent')&&
  Object.keys(o).every(k=>orderedRegionTextKeys.has(k))&&typeof o.text==='string'&&o.text.trim()&&o.text.length<=2000&&
  /^#[0-9a-f]{6}$/i.test(o.color)&&['x','y','w','h','size','lh'].every(k=>Number.isFinite(o[k]))&&
  o.w>0&&o.h>0&&o.size>0&&o.lh>0
}
function orderedRegionRead(o,d,project){
 const base={...o},ratio=[project.width,768,390][d]/project.width;
 if(d)for(const k of geo)if(typeof base[k]==='number')base[k]=round(base[k]*ratio);
 return pointGeometry({...base,...o.variants?.[d]})
}
function orderedTextRegionFamily(project,p,frames,root=null){
 if(!p||project.pages.length!==1||project.pages[0].id!==p.id||project.width!==1440||project.custom||p.art||p.sizes||p.groups?.length||
    p.groupMasks?.length||p.nestedClipGroup||!(project.schema==='webcraft-study-1'||hasResponsiveColumnSchema(project)&&project.responsiveColumnBase==='webcraft-study-1')||
    frames.length!==3||treeSideProjectPaper(project,p).kind!=='solid'||frames.some(f=>!orderedUnitShell(f)||(f.parent??null)!==(root?.id??null)||!v1SiteId.test(f.id)))return null;
 const ids=new Set([...(root?[root.id]:[]),...frames.map(f=>f.id)]),units=[];
 for(const f of frames){
  const leaves=treeChildren(p,f).slice().sort((a,b)=>a.y-b.y);
  if(leaves.length<2||leaves.length>8||leaves.some((o,i)=>ids.has(o.id)||!orderedRegionPlainText(o)||treeChildren(p,o).length||
    o.x<f.x-.1||o.y<f.y-.1||i>0&&o.y<=leaves[i-1].y+.1))return null;
  for(const n of leaves)ids.add(n.id);
  units.push({f,leaves,name:f.name||itemName(leaves[0]),textRegion:true})
 }
 const foreign=p.layers.filter(o=>!ids.has(o.id));
 if(foreign.length>4||foreign.some(o=>o.parent||!orderedRegionPlainText(o))||
   [0,1,2].some(d=>foreign.some(o=>{const a=orderedRegionRead(o,d,project),top=Math.min(...frames.map(f=>orderedRegionRead(f,d,project).y));
    return !Number.isFinite(a.y+a.h)||a.y+a.h>top-2})))return null;
 // The only interleaved foreign ink is a separate, provably above-header
 // family. Existing reparenting must still prove exact three-screen positions.
 return {ids,units,foreign}
}
// The optional mobile heading names exactly the two independent authored
// top-level text objects, never a group, child, or arbitrary outside layer.
function orderedRegionHeadingChoice(foreign){
 if(foreign?.length!==2)return null;
 const h=foreign.slice().sort((a,b)=>a.y-b.y);
 return h[0].y+h[0].h<=h[1].y+.05?h:null
}
function orderedUnitRuleFamily(project,p,root,rule){
 const f=rule.strip?orderedTextRegionFamily(project,p,treeChildren(p,root),root):orderedUnitFamily(project,p,treeChildren(p,root),root);if(!f||!rule.blocks)return null;
 if(rule.heading&&!sameField(rule.heading,orderedRegionHeadingChoice(f.foreign)?.map(n=>n.id)))return null;
 const units=rule.order.map((id,i)=>{
  const u=f.units.find(x=>x.f.id===id);
  return u&&sameField(u.leaves.map(o=>o.id),rule.blocks[i])?u:null
 });
 return units.includes(null)?null:units;
}
// A plain image in the already validated linked unit, not a free smart object,
 // linked-photo peer, or part original in the source-editing workspace.
function orderedUnitLocalPicture(project,page,o){
 if(o?.kind!=='image'||!o.part||!page.layers.includes(o))return false;
 const record=orderedUnitsOnPage(page);
 return !!(record?.root.responsiveColumn===record.rule&&orderedUnitRuleFamily(project,page,record.root,record.rule)
  ?.some(u=>u.effective&&u.leaves.includes(o)))
}
function orderedUnitOrigin(root){return rawResolved(root,2)}
function orderedUnitInput(u){
 return u.leaves.map((o,i)=>{
  const local=o.variants?.[2]||{},v={...(u.effective?.get(o.id)??o),...local};
  // Point text may still carry the obsolete raw width from its creation.
  if(o.kind==='text'&&v.pointFit&&!v.paragraph&&local.w==null)v.w=pointGeometry({...v,pointFit:true,paragraph:false}).w;
  const gap=Math.max(0,round(o.y-(i?u.leaves[i-1].y+u.leaves[i-1].h:u.f.y)));
  return {o,v,x:Math.max(0,round(o.x-u.f.x)),gap,fixed:Number.isFinite(local.w),fixedHeight:Number.isFinite(local.h)}
 })
}
// Use the same numeric envelope as the native object inspector, but
// constrain this opt-in column to legible line boxes and exactly two members.
const validOrderedHeadingType=t=>Array.isArray(t)&&t.length===2&&t.every(v=>v&&
 Object.keys(v).sort().join(',')==='lh,size'&&treeNumber(v.size,4,650)&&treeNumber(v.lh,v.size,1000));
function orderedRegionHeadingPlan(project,p,root,r){
 if(!r.heading)return null;
 const rows=r.heading.map(id=>p.layers.find(o=>o.id===id));
 const v=rows.map(o=>orderedRegionRead(o,2,project)),left=Math.min(...v.map(n=>n.x)),top=v[0].y;
 // Keep the existing relation to the first zone on this paper. Widening and
 // wrapping use real fixed author text sizes, not the old free-paper scale.
 return {left,top,after:round(orderedUnitOrigin(root).y-(v[1].y+v[1].h)),rows:rows.map((o,i)=>{
  const authored=orderedRegionRead(o,0,project),type=r.headingType?.[i];
  return {o,v:type?{...authored,...type,h:type.lh}:authored,x:round(v[i].x-left),gap:i?round(Math.max(0,v[i].y-v[0].y-v[0].h)):0}
 })}
}
function orderedUnitGeometry(project,p,root,r,w,authorDraft){
 const units=orderedUnitRuleFamily(project,p,root,r);if(!units)return {error:'子画框或真实阅读顺序已变，不能安全试排。'};
 const start=orderedUnitOrigin(root),data=new Map(),room=round(w-start.x-16);let y=start.y;
 if(room<100)return {error:'画板宽度不足，不能完整显示内容块。'};
 const ids=new Set([root.id,...units.flatMap(u=>[u.f.id,...u.leaves.map(n=>n.id)])]),foreign=r.strip?p.layers.filter(o=>!ids.has(o.id)):[];
 const heading=orderedRegionHeadingPlan(project,p,root,r);
 if(heading){
  y=heading.top;
  if(heading.left<0||heading.top<0||heading.after<2)return {error:'手机页首与三区的原间距无法保留。'};
  for(const {o,v,x,gap} of heading.rows){
   const width=round(Math.min(v.w,w-heading.left-x-16)),style={...v,text:authorDraft?.o===o?authorDraft.value:v.text,w:width,paragraph:true};
   const h=Math.max(v.h,paragraphHeight(style));y+=gap;
   if(width<40||!Number.isFinite(h)||h<1||y+h>10000)return {error:'「'+itemName(o).slice(0,25)+'」的原字号页首在这个宽度放不下。'};
   data.set(o.id,{x:round(heading.left+x),y:round(y),w:width,h,paragraph:true,size:v.size,lh:v.lh});
   y+=h
  }
  y+=heading.after
 }else if(r.strip&&foreign.some(o=>{const v=rawResolved(o,2);return (v.y+v.h)*Math.max(1,w/390)>start.y-2}))return {error:'本端页首将碰到第一个内容区域，已保留原画面。'};
 const startY=y;
 for(const u of units){
  const by=orderedUnitInput(u),strip=r.strip===u.f.id,available=strip?room:Math.min(u.f.w,room),top=y;
  let cursor=0,rowHeight=0;
  for(const [i,node] of by.entries()){
   if(!strip||!i)continue;
   const {o,v}=node,item=orderedRegionStripItem(v);
   if(!item||item.w>available+.01)return {error:'「'+itemName(o).slice(0,24)+'」放不进这一端的整项横排，不会拆字或缩字号。'};
  }
  for(const [i,{o,v,x,gap,fixed,fixedHeight}] of by.entries()){
   if(strip&&i){
    const item=orderedRegionStripItem(v);
    if(i===1)y+=orderedRegionStripGap;
    if(cursor+item.w>available+.005){y+=rowHeight+orderedRegionStripGap;cursor=rowHeight=0}
    data.set(o.id,{x:round(start.x+cursor),y:round(y),w:item.w,h:item.h,paragraph:false,size:v.size,lh:v.lh});
    cursor+=item.w+orderedRegionStripGap;rowHeight=Math.max(rowHeight,item.h);continue
   }
   const leafWidth=round(Math.min(v.w,available-x));
   if(leafWidth<25||fixed&&leafWidth<v.w-.05)return {error:'「'+itemName(o).slice(0,24)+'」的手机宽度放不下；未缩小已指定尺寸。'};
   y+=gap;
   const pic=o.kind==='image',type=pic?v:{...v,text:authorDraft?.o===o?authorDraft.value:v.text,size:v.size,lh:v.lh,paragraph:true,w:leafWidth},
    height=pic?(fixedHeight?v.h:round(v.h*leafWidth/v.w)):Math.max(v.h,paragraphHeight(type));
   if(!Number.isFinite(height)||height<=0||y+height>10000||pic&&fixedHeight&&leafWidth<v.w-.05)return {error:'「'+itemName(o).slice(0,24)+'」不能保留原取景尺寸。'};
   data.set(o.id,{x:start.x+x,y:round(y),w:leafWidth,h:height,...(pic?{}:{paragraph:true,size:v.size,lh:v.lh})});
   y+=height;
  }
  if(strip)y+=rowHeight;
  data.set(u.f.id,{x:start.x,y:round(top),w:available,h:round(y-top)});
  y+=r.gap
 }
 const bottom=round(y-r.gap);
 data.set(root.id,{x:start.x,y:startY,w:room,h:round(bottom-startY)});
 return {data,units,start,bottom,foreign,heading}
}
const orderedRegionStripGap=12;
function orderedRegionStripItem(v){
 if(!v.text.trim()||/[\r\n]/.test(v.text))return null;
 const n=pointGeometry({...v,pointFit:true,paragraph:false});
 return {w:n.w,h:Math.max(v.h,v.lh)}
}
function orderedUnitsOnPage(p){
 const root=p?.layers?.find(o=>orderedSectionRules.get(o)?.blocks||o.responsiveColumn?.enabled&&o.responsiveColumn.blocks);
 return root?{root,rule:orderedSectionRules.get(root)??root.responsiveColumn}:null
}

const hasOrderedBlockUnits=project=>hasResponsiveColumnSchema(project)&&project.pages.some(p=>p.layers.some(o=>o.responsiveColumn?.blocks));
function validateOrderedBlockEdits(project){
 if(!hasOrderedBlockUnits(project))return;
 validateResponsiveColumnVersion(project);
 for(const p of project.pages){const b=orderedUnitsOnPage(p);if(!b?.rule.blocks)continue;
  for(const w of [320,390]){const q=orderedUnitGeometry(project,p,b.root,b.rule,w);if(q.error)throw Error(q.error+' 未改原来的两块排版。')}
 }
}
const sectionWidthLimit=420,sectionGap=18;
function orderedSectionProjectOkay(project,page,overlay=false){
 if(hasPlateLayout(project))return !!page&&!overlay&&plateTwoStateRule(project.plateLayout)&&page.id!==project.plateLayout.page&&
  (project.plateBase==='webcraft-study-1'||plateSeparateOrderedBase(project));
 const type=hasResponsiveColumnSchema(project)?project.responsiveColumnBase:project.schema;
 return type==='webcraft-study-1'||type===photoLinkSchema&&hasPhotoLinks(project)&&project.photoLinkBase==='webcraft-study-1'||
  overlay&&type===frameAxisSchema&&project.frameAxisBase==='webcraft-study-1'&&!!v1CarriedPhonePages(project,page?.id);
}
// A deliberately small paint-only branch: one plain rectangle behind the flow.
function orderedSectionOverlay(p,o,frame,rows){
 if(!o||o.kind!=='rect'||o.role||o.locked||!treeNative(o)||o.ratio||o.staticBoard!=null||
    (o.parent??null)!==(frame?.id??null)||p.layers.some(n=>n.parent===o.id)||deviceOnlyRoot(o,p)||figureContainsLayer(o,p)||
    rows.some(n=>p.layers.indexOf(n)<=p.layers.indexOf(o)))return false;
 const look='id kind parent name x y w h r opacity rotation color placement variants hidden locked stroke'.split(' '),
  variant='x y w h r opacity rotation color placement hidden locked stroke'.split(' ');
 return Object.keys(o).every(k=>look.includes(k))&&Object.entries(o.variants||{}).every(([d,v])=>/^[012]$/.test(d)&&!Array.isArray(v)&&v&&Object.keys(v).every(k=>variant.includes(k)))&&
  [o,...Object.values(o.variants||{})].every(x=>{
   const v={...o,...x};return [v.x,v.y,v.w,v.h,v.opacity].every(Number.isFinite)&&
    v.w>0&&v.h>0&&v.opacity>0&&v.opacity<=100&&!v.r&&!v.rotation&&!v.stroke&&!v.hidden&&!v.locked&&!v.placement?.id&&
    typeof v.color==='string'&&/^#[0-9a-f]{6}$/i.test(v.color)
  })
}
function orderedSectionOverlayFits(o,f,w,slot){
 return o&&f&&[o.x,o.y,o.w,o.h,slot].every(Number.isFinite)&&
  o.x>=f.x-.05&&o.y>=f.y-.05&&o.x+o.w<=Math.min(w,f.x+slot)+.05&&o.y+o.h<=f.y+f.h+.05
}
function orderedSectionLeaves(p,rows,frame=null){
 if(!orderedSectionProjectOkay(doc,p,rows.some(n=>n.kind==='rect'))||rows.length<2||rows.length>12||!rows.some(o=>o.kind==='text')||
    !rows.some(o=>o.kind==='image')||p.groupMasks?.length||p.nestedClipGroup)return false;
 const ids=new Set([...rows.map(o=>o.id),...(frame?[frame.id]:[])]);
 if(ids.size!==rows.length+(frame?1:0)||p.groups?.some(g=>g.members.some(id=>ids.has(id))))return false;
 const overlay=rows.filter(o=>o.kind==='rect'),flow=rows.filter(o=>o.kind!=='rect');
 if(overlay.length>1||overlay.length&&!orderedSectionOverlay(p,overlay[0],frame,flow))return false;
 return flow.every(o=>
  (o.parent??null)===(frame?.id??null)&&['text','image'].includes(o.kind)&&
  responsiveColumnDevices.every(d=>columnSimple(p,o,rawResolved(o,d)))&&
  (o.kind!=='image'||!photoLinkOf(o,p)||linkablePhoto(o,p)))&&
  !p.layers.some(o=>clipboardStates(o).some(v=>clipboardInternalRefs(v).some(key=>ids.has(key))||
   ids.has(v.visitorToggle?.target)||ids.has(v.visitorToggle?.closer)));
}
function orderedSectionAuthorFrame(o,saved=null){
 if(!o||o.kind!=='frame'||o.parent||!o.contentFrame||o.part||o.style||o.own||o.local||o.locked||o.responsiveColumn&&o.responsiveColumn!==saved||
    o[treeRule]||o[pairField]||doc.custom||separateBoards())return false;
 return responsiveColumnDevices.every(d=>{const v=rawResolved(o,d);return !v.hidden&&!v.rotation&&
     !v.r&&!v.stroke&&!v.shadow&&!paintList(v).some(x=>x.enabled)&&v.opacity===100&&
     v.color==='transparent'&&frameAxisMode(v)==='free'})
}
function orderedSectionFamily(o,p=pg()){
 if(bench||master||preview||partEdit||dev>2||editing||drafts.size||currentVirtualGroup()||sel.length!==1)return null;
 const saved=o?.responsiveColumn;
 const canResume=saved?.blocks&&saved.enabled&&isOrderedSectionRule(saved)&&hasResponsiveColumnSchema(doc);
 if(!orderedSectionAuthorFrame(o,canResume?saved:null))return null;
 if(canResume){
  const units=orderedUnitRuleFamily(doc,p,o,saved);
  const family=saved.strip&&orderedTextRegionFamily(doc,p,treeChildren(p,o),o);
  return units?{rows:units.map(u=>u.f),blocks:{units},overlay:null,saved,regions:!!saved.strip,
   headingChoice:family&&orderedRegionHeadingChoice(family.foreign)}:null
 }
 const rows=columnChildren(p,o),regions=orderedTextRegionFamily(doc,p,rows,o);
 if(regions)return {rows:regions.units.slice().sort((a,b)=>a.f.x-b.f.x).map(u=>u.f),blocks:regions,overlay:null,regions:true};
 const blocks=orderedUnitFamily(doc,p,rows,o);
 if(blocks)return {rows:blocks.units.slice().sort((a,b)=>a.f.x-b.f.x).map(u=>u.f),blocks,overlay:null};
 if(!orderedSectionLeaves(p,rows,o))return null;
 return {rows:rows.filter(n=>n.kind!=='rect'),overlay:rows.find(n=>n.kind==='rect')??null};
}
function orderedSectionProjectFrame(p,o,v,d,w){
 const rule=orderedSectionRules.get(o)??(isOrderedSectionRule(o.responsiveColumn)&&o.responsiveColumn.enabled?o.responsiveColumn:null);if(!rule||d>2||rule.blocks)return null;
 const outer=Math.min(v.w,rule.maxWidth??Infinity,w-v.x-16);
 if(outer>=rule.at||outer<80||!Number.isFinite(outer))return null;
 const overlay=rule.overlay&&p.layers.find(n=>n.id===rule.overlay);
 if(rule.overlay&&!orderedSectionOverlayFits(overlay&&rawResolved(overlay,d),v,w,outer))return null;
 if(columnChildren(p,o).some(n=>n!==overlay&&Number.isFinite(n.variants?.[d]?.w)&&n.variants[d].w>outer+.05))return null;
 return {...v,w:outer,flow:true,frameAxis:'column',stackGap:rule.gap,treeInlinePadding:0,treeBlockPadding:0,
    responsiveLayout:rule,orderedSectionOrder:rule.order,orderedSectionOverlay:rule.overlay};
}
// A saved, plain ordered section reads native text metrics in shared CSS pixels.
 // Rows use their own values, not the free canvas projection; keep that edit basis exact.
function orderedSectionTypography(o,p=pg()){
 if(!doc||preview||bench||master||partEdit||!hasResponsiveColumnSchema(doc)||o?.kind!=='text'||!o.parent||o.part||o.style||o.own||o.local)return null;
 const frame=p?.layers.find(n=>n.id===o.parent&&n.kind==='frame'&&!n.parent&&n.contentFrame),rule=frame?.responsiveColumn;
 if(!p?.layers.includes(o)||!rule?.enabled||!isOrderedSectionRule(rule)||rule.blocks||rule.overlay||!rule.order.includes(o.id))return null;
 const base=rawResolved({...o,variants:undefined},0);
 return {size:base.size,lh:base.lh};
}
// On the active narrow canvas a plain paragraph's displayed width is the
// parent's offer, not the shared free text box. The only editable width here is a local preference.
function orderedSectionPhoneLine(o,v=o&&resolved(o)){
 if(dev!==2||!v?.paragraph||v.hidden||!canSetLine(o,v)||!orderedSectionTypography(o))return null;
 const page=pg(),frame=page.layers.find(n=>n.id===o.parent),rule=frame.responsiveColumn,ref=rawResolved(frame,2);
 const cap=Math.min(ref.w,rule.maxWidth),current=Math.min(cap,width(2)-ref.x-16);
 if(!Number.isFinite(current)||current<80||current>=rule.at)return null;
 const band=orderedSectionSiteBands(page).find(b=>b.d===2),minimum=band&&Math.min(cap,band.lo-ref.x-16);
 const max=band&&band.lo<=band.hi&&Number.isFinite(minimum)&&minimum>=80?Math.floor((minimum+1e-8)*10)/10:null;
 return {max,low:band?.lo,fixed:o.variants?.[2]?.w};
}
function orderedSectionPhoneLineProblem(line,value){
 if(scope!=='device')return '手机实际行宽由画框决定。可切到「仅手机」设固定行宽，或回桌面改共用文字框。';
 if(line.max==null)return '此处没有可核验的手机宽度，未改行宽。';
 if(!Number.isFinite(value)||value<1)return '请输入 1 至 '+line.max+' px 的手机固定行宽。';
 return round(value)>line.max?line.low+' px 窄屏可用 '+line.max+' px。未改手机行宽。':'';
}
function orderedFixedArtRoot(p){
 return p.layers.find(o=>isOrderedSectionRule(o.responsiveColumn)&&o.responsiveColumn.enabled&&o.responsiveColumn.overlay)
}
function orderedSectionSnapshot(p,d,w){
 composePage(p,d,undefined,w);
 return new Map(p.layers.map(o=>[o.id,resolved(o,d,w)]));
}
function orderedSectionView(j,d,w){
 const key=d+':'+w,cached=j.ordered.cache.get(key);if(cached)return cached;
 const p=j.page,next=j.plan.previewPage,r=rawResolved(j.frame,d),width=Math.min(r.w,w-r.x-16),out=(p,text,narrow=false)=>{
  const value={p,text,narrow};j.ordered.cache.set(key,value);return value
 };
 if(j.ordered.blocks){
  if(d!==2)return out(p,'保留自由版式');
  const f=next.layers.find(o=>o.id===j.frame.id),rule=orderedSectionRules.get(f),q=orderedUnitGeometry(doc,next,f,rule,w);
  return q.error?out(p,q.error+' 保留原画面。'):out(next,j.ordered.regions?'三区按确认顺序排列 · 原字号':'两块按确认顺序排列 · 原字号',true)
 }
 if(width>=j.ordered.at)return out(p,'保留自由版式');
 if(!Number.isFinite(width)||width<80)return out(p,'框内宽不足，保留原画面');
 const decoration=j.ordered.overlay&&p.layers.find(n=>n.id===j.ordered.overlay);
 if(decoration&&!orderedSectionOverlayFits(rawResolved(decoration,d),r,w,width))return out(p,'「'+itemName(decoration).slice(0,26)+'」超出这个画框的固定范围，保留原画面');
 const family=new Set([j.frame.id,...j.ordered.order,...(decoration?[decoration.id]:[])]);
 const fixed=p.layers.find(o=>family.has(o.id)&&o!==j.frame&&Number.isFinite(o.variants?.[d]?.w)&&o.variants[d].w>width+.05);
 if(fixed)return out(p,'「'+itemName(fixed).slice(0,28)+'」保留的宽度 '+fixed.variants[d].w+' px 放不下；当前 '+round(width)+' px，未缩小。');
 const projectedFrame=next.layers.find(o=>o.id===j.frame.id);
 const prev=orderedSectionSnapshot(p,d,w),cur=orderedSectionSnapshot(next,d,w),shape=orderedSectionProjectFrame(next,projectedFrame,rawResolved(projectedFrame,d),d,w);
 if(!shape?.orderedSectionOrder)return out(p,'现有画框不能安全试排，保留原画面');
 const fields=['x','y','w','h','hidden','link','source','focus','focusY','fit'];
 for(const outside of p.layers.filter(o=>!family.has(o.id))){
  const a=prev.get(outside.id),b=cur.get(outside.id);
  if(fields.some(k=>a[k]!==b[k])||j.ordered.order.some(id=>!columnIntersects(prev.get(id),a)&&columnIntersects(cur.get(id),b)))
   return out(p,'会碰到框外「'+itemName(outside).slice(0,26)+'」，保留原画面');
 }
 for(const id of j.ordered.order){
  const n=cur.get(id),o=p.layers.find(t=>t.id===id);
  if(!n||n.x<-.05||n.x+n.w>w+.05||n.y<-.05||
     n.kind==='image'&&(n.fit!==prev.get(id).fit||n.focus!==prev.get(id).focus||n.focusY!==prev.get(id).focusY||
       !linkablePhoto(o,p)))return out(p,'「'+itemName(o).slice(0,26)+'」不能完整显示，保留原画面。');
 }
 return out(next,'按已选顺序排列 · 框内 '+round(width)+' px',true)
}
function orderedSectionPaint(host,j,d,w,mirror){
 const {p}=orderedSectionView(j,d,w);
 composePage(p,d,undefined,w);
 const html=pageArt(p,d,true,'',false,w);
 host.innerHTML=mirror?html.replaceAll('data-obj=','data-mirror='):html
}
function orderedSectionHeight(j,d,w){
 const {p}=orderedSectionView(j,d,w);composePage(p,d,undefined,w);return heightFor(p,d,w)
}
function orderedSectionInspector(j){
 const output=$('#right [data-section-status]');if(!output)return;
 output.replaceChildren(...(j.view.pair??[j.view.device]).map(d=>{
  const w=columnTrialWidth(j,d),node=document.createElement('p');node.textContent=deviceNames[d]+' '+w+' px：'+orderedSectionView(j,d,w).text;
  return node
 }))
}
function orderedSectionEditTask(o=one()){
 const j=currentColumnPreparation(o);return j?.ordered?.saved&&!j.plan.previewPage?j:null
}
function focusSavedOrderedSection(j,action){
 if(!j?.ordered?.saved)return;
 const btn=$('#right [data-a="'+action+'"]:not(:disabled)');
 if(action==='orderedSectionPrepare'){const body=$('#right .insBody');if(body)body.scrollTop=j.ordered.rightScroll??0}
 if(btn){btn.scrollIntoView({block:'nearest',inline:'nearest'});btn.focus({preventScroll:true})}
}
function orderedHeadingTypeDraft(defaults,j){
 if(!j.ordered.heading)return {value:undefined};
 const rows=j.ordered.headingTypeDraft?.map(v=>({
  size:v.size===''?NaN:Number(v.size),lh:v.lh===''?NaN:Number(v.lh)
 }));
 if(!validOrderedHeadingType(rows))return {reason:'字号须为 4–650 px；行距不小于字号，且不能超过 1000 px。'};
 const value=rows.map(v=>({size:round(v.size),lh:round(v.lh)}));
 return {value:sameField(value,defaults)?undefined:value}
}
const orderedHeadingDefaults=rows=>rows?.map(n=>({size:n.size,lh:n.lh}));
function orderedHeadingTypeControls(rows,j,typo){
 if(!rows)return '';
 const input=(i,k,title,name)=>'<label class="field"><span>'+title+'</span><input type="number" inputmode="decimal" step="0.1" min="4" max="'+
  (k==='size'?650:1000)+'" aria-label="'+esc(name+' · 手机'+title)+'" data-section-heading-metric="'+i+':'+k+'" value="'+esc(j.ordered.headingTypeDraft?.[i]?.[k]??'')+'"><em>px</em></label>';
 return '<div data-section-heading-type'+(j.ordered.heading?'':' hidden')+'>'+
  rows.map((n,i)=>{const name=itemName(n);return '<p class="hint">'+esc(name)+'</p>'+pair(input(i,'size','字号',name),input(i,'lh','行距',name))}).join('')+
  '<p class="hint" data-section-heading-type-issue role="status"'+(typo.reason?'':' hidden')+'>'+esc(typo.reason||'')+'</p></div>'
}
function orderedSectionPanel(o){
 const hasBlocks=!!o?.responsiveColumn?.blocks;
 if(!hasBlocks&&isOrderedSectionRule(o?.responsiveColumn))return group('内容排列',label('此段随宽排版 · 共用顺序')+'<p class="hint">框内低于 '+o.responsiveColumn.at+' px 时按已确认的内容顺序排列；宽处保原位置。图片仍共用原图。</p>'+(o.responsiveColumn.overlay?'<p class="hint">'+esc('固定装饰：'+itemName(pg().layers.find(n=>n.id===o.responsiveColumn.overlay)).slice(0,26)+'；不参加排版。')+'</p>':''));
 const family=orderedSectionFamily(o),j=currentColumnPreparation(o);
 if(hasBlocks&&(!family?.saved||!j?.ordered))return group('内容排列',label(o.responsiveColumn.strip?'三区随手机宽':'两块随手机宽')+
   '<p class="hint">手机按确认顺序上下排列；桌面和平板仍用原位置。</p>'+
   (family?.saved?(scope==='all'?B('orderedSectionPrepare','layout-template','修改手机阅读顺序','subaction'):
     '<p class="hint">切到「所有屏幕」后可修改手机阅读顺序。</p>'):''));
 if(!family){
  const p=doc&&pg(),rows=o?.contentFrame&&!o.parent&&p&&columnChildren(p,o),decoration=rows&&rows.find(n=>n.kind==='rect');
  if(decoration&&doc.schema===frameAxisSchema&&!orderedSectionProjectOkay(doc,p,true))return group('内容排列','<p class="hint">其他页有不能与此段共同保全的手机排布；没有改任何页面。</p>');
  return decoration&&rows.some(n=>n.kind==='image')&&rows.some(n=>n.kind==='text')?group('内容排列','<p class="hint">'+esc('「'+itemName(decoration).slice(0,26)+'」暂不能固定在流内内容后方；须是同框内无交互的单个原生纯色形状。')+'</p>'):''
 }
 if(!j?.ordered){
  if(j||scope!=='all'||doc.schema==='webcraft-study-1'&&family.rows.length<=4&&!family.overlay&&!family.blocks&&freshColumnFrame(o))return '';
  return group('内容排列',label('自由 · 保留原位置')+B('orderedSectionPrepare','layout-template',family.regions?'试排三区':family.blocks?'试排两块':'试排此段','subaction'));
 }
 const saved=j.ordered.saved,regions=j.ordered.regions,heading=j.ordered.heading,typo=orderedHeadingTypeDraft(orderedHeadingDefaults(family.headingChoice),j),
  firstHeading=!!(saved&&heading&&(!saved.heading||typo.value&&!saved.headingType)),
  changed=!saved||!sameField(saved.order,j.ordered.order)||saved.strip&&saved.strip!==j.ordered.strip||
   !sameField(saved.heading,heading)||!sameField(saved.headingType,typo.value);
 if(j.plan.previewPage)return group(j.ordered.blocks?railTaskName(itemName(o),o.id):'内容排列',div('columnReview',(j.ordered.blocks?'':'<strong>此段随宽排版 · 只试排</strong>')+
    '<p class="hint">'+(regions?(heading?(typo.value?'手机页首按本次设置的字号和行距换行，三区随其高度整体下移；桌面和平板保留原位置。':'手机页首按原字号换行，三区随其高度整体下移；桌面和平板保留原位置。'):'手机按确认顺序安排三区；桌面和平板保留原位置。'):j.ordered.blocks?'桌面和平板保留原位置；手机按你确认的两块顺序排列，文字保字号，图片保取景。':'宽处保留原位置。窄处按你确认的内容顺序排列；图片仍共用原图，已有取景不变。')+'</p>'+
    (j.ordered.overlay?'<p class="hint">固定装饰不参与阅读顺序，也不占内容高度。</p>':'')+
    '<div class="hint" data-section-status role="status"></div>'+
    '<p class="hint">'+(firstHeading?'首用手机页首会保存在新版副本，原工程保留。':saved?(regions?'应用只更新本页手机布局，宽屏与真实图层不变。':'应用只更新此画框的手机阅读顺序，桌面、平板和其他页面不变。'):'启用只作用于这个画框，在副本中保存；不会重排宽处或其它页面。')+'</p>'+
    div('taskLine',B('orderedSectionEdit','arrow-left','返回改顺序','subaction')+B('columnCancel','','退出试排','quiet')+
      B('orderedSectionEnable',saved&&!firstHeading?'check':'file-plus',firstHeading?'在副本中应用手机页首':saved?'应用此顺序':'在副本中启用','primary','',columnPending||!changed?'disabled':''))),
    j.ordered.blocks?railTaskScope(regions?'三区 · 只试排':'两块 · 只试排','试排只看画框布局，不写工程。'):'',j.ordered.blocks?'railTrialTask':'');
 const rows=j.ordered.order.map((key,i)=>{
  const x=j.page.layers.find(n=>n.id===key),unit=family.blocks?.units.find(u=>u.f===x),name=unit?.name||itemName(x);
  const button=(way,title,disable)=>B('orderedSectionMove:'+i+':'+way,way<0?'arrow-up':'arrow-down','','icon',title+' '+name,disable?'disabled':'');
  return '<li class="orderedSectionRow" data-section-order-id="'+esc(key)+'"><span title="'+esc(name)+'">'+esc(name)+'</span>'+
   button(-1,'提前',i===0)+button(1,'延后',i===j.ordered.order.length-1)+'</li>'+(unit?'<li class="hint">'+unit.leaves.map(n=>esc(itemName(unit.effective?.get(n.id)??n).slice(0,22))).join(' → ')+'</li>':'');
 }).join('');
 return group(saved?railTaskName(itemName(o),o.id):'内容排列',div('orderedSectionSetup',
  '<strong>'+ (regions?'三区阅读顺序':j.ordered.blocks?'两块阅读顺序':'内容顺序')+'</strong><p class="hint">'+(j.ordered.ambiguous?'原位置有交叠，请手动确认下列顺序，不会按坐标猜。':'这是窄时从上到下的顺序，不改图层叠放。')+' 宽处保留原位置。</p>'+
  (family.overlay?'<label class="inline"><input type="checkbox" data-section-overlay'+(j.ordered.overlay?' checked':'')+'> 固定「'+esc(itemName(family.overlay).slice(0,26))+'」，不参加排版</label>':'')+
  '<ol aria-label="窄时内容顺序">'+rows+'</ol>'+
  (regions?'<label class="inline">选择横排索引 <select aria-label="选择横排索引" data-section-strip><option value="">请选择一块</option>'+family.blocks.units.map(u=>'<option value="'+esc(u.f.id)+'"'+(u.f.id===j.ordered.strip?' selected':'')+'>'+esc(u.name)+'</option>').join('')+'</select></label>'+
    '<p class="hint">手机保留该块的第一条作小标题，其余文字整项横排；其他块不拆开。未纳入的页首保持原位。</p>':'')+
  (family.headingChoice?'<label class="inline"><input type="checkbox" data-section-heading'+(heading?' checked':'')+'> 设置手机页首</label>'+
   '<p class="hint">'+family.headingChoice.map(n=>'「'+esc(itemName(n).slice(0,32))+'」').join(' → ')+'。只改变手机；三区整体为这两行留位。</p>':'')+
  orderedHeadingTypeControls(family.headingChoice,j,typo)+
  (family.blocks?(saved?'':'<label class="inline"><input type="checkbox" data-section-blocks'+(j.ordered.fitBlocks?' checked':'')+'> 手机让'+(regions?'三区':'两块')+'按可用宽排</label><p class="hint">只在手机按可用宽排列，原尺寸和桌面版式不改。每块保留自己的内容，上列为块内顺序。</p>'):'<p class="hint">框内宽低于 '+j.ordered.at+' px 时按此顺序排，保留已有字号和取景。</p>')+
  div('taskLine',B('columnCancel','','取消','quiet')+B('orderedSectionRun','layout-template','按此顺序试排','primary','',family.overlay&&!j.ordered.overlay||family.blocks&&!j.ordered.fitBlocks||regions&&!j.ordered.strip||typo.reason?'disabled':''))),
  saved?railTaskScope('仅手机顺序','只改这个框的手机阅读顺序，桌面、平板及其他页不变。'):'',saved?'railTrialTask':'')
}
function refreshOrderedHeadingControls(j,f){
 const t=orderedHeadingTypeDraft(orderedHeadingDefaults(f.headingChoice),j),pane=$('#right [data-section-heading-type]'),run=$('#right [data-a="orderedSectionRun"]');
 if(pane){pane.hidden=!j.ordered.heading;const status=$('[data-section-heading-type-issue]',pane);status.hidden=!t.reason;status.textContent=t.reason||''}
 if(run)run.disabled=!j.ordered.strip||!j.ordered.fitBlocks||!!t.reason
}
document.addEventListener('input',e=>{
 const el=e.target;if(!el.matches?.('#right [data-section-heading-metric]'))return;
 const o=one(),j=orderedSectionEditTask(o),f=j&&orderedSectionFamily(o);if(!f?.headingChoice||!j.ordered.heading)return;
 const [i,k]=el.dataset.sectionHeadingMetric.split(':');
 if(!['0','1'].includes(i)||!['size','lh'].includes(k)||!j.ordered.headingTypeDraft?.[i])return;
 j.ordered.headingTypeDraft[i][k]=el.value;refreshOrderedHeadingControls(j,f)
});
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||!e.target.matches?.('#right [data-section-heading-metric]')||!orderedSectionEditTask())return;
 e.preventDefault();e.stopImmediatePropagation();cancelResponsiveColumn()
},true);
document.addEventListener('change',e=>{
 const el=e.target;if(!el.matches?.('#right :is(input[data-section-overlay],input[data-section-blocks],input[data-section-heading],select[data-section-strip])'))return;
 const o=one(),j=currentColumnPreparation(o),f=orderedSectionFamily(o);
 if(f?.headingChoice&&j?.ordered?.saved&&!j.plan.previewPage&&scope==='all'&&el.matches('[data-section-heading]')){
  j.ordered.heading=el.checked?f.headingChoice.map(n=>n.id):undefined;refreshOrderedHeadingControls(j,f);return
 }
 if(f?.regions&&j?.ordered?.regions&&!j.plan.previewPage&&scope==='all'&&el.matches('[data-section-strip]')){
  j.ordered.strip=f.blocks.units.some(u=>u.f.id===el.value)?el.value:'';
  const run=$('#right [data-a="orderedSectionRun"]');if(run)run.disabled=!j.ordered.strip||!j.ordered.fitBlocks;return
 }
 if(f?.blocks&&j?.ordered?.blocks&&!j.ordered.saved&&!j.plan.previewPage&&scope==='all'&&el.matches('[data-section-blocks]')){
  j.ordered.fitBlocks=el.checked;const run=$('#right [data-a="orderedSectionRun"]');if(run)run.disabled=!el.checked||!!j.ordered.regions&&!j.ordered.strip;return
 }
 if(!j?.ordered||j.plan.previewPage||!f?.overlay||scope!=='all')return;
 j.ordered.overlay=el.checked?f.overlay.id:null;
 const run=$('#right [data-a="orderedSectionRun"]');if(run)run.disabled=!j.ordered.overlay
});
function orderedSectionAction(a,k,z,el){
 const o=one(),family=orderedSectionFamily(o),j=currentColumnPreparation(o);
 if(scope!=='all'||!el.closest('#right')||!family)return;
 if(a==='orderedSectionPrepare'){
  const p=pg(),saved=family.saved;
  let settings;
  if(saved){
   // Reopening is a draft of the stored intent, not another inference from wide positions.
   settings={saved,at:saved.at,gap:saved.gap,order:saved.order.slice(),blocks:true,fitBlocks:true,...(saved.strip?{regions:true,strip:saved.strip,heading:saved.heading?.slice(),headingTypeDraft:(saved.headingType??orderedHeadingDefaults(family.headingChoice))?.map(v=>({size:String(v.size),lh:String(v.lh)}))}:{}),rightScroll:$('#right .insBody')?.scrollTop??0};
  }else{
   const geometry=orderedSectionSnapshot(p,2,width(2));
   const rows=family.rows.slice().sort((a,b)=>geometry.get(a.id).y-geometry.get(b.id).y),ambiguous=rows.some((n,i)=>i>0&&columnIntersects(geometry.get(n.id),geometry.get(rows[i-1].id)));
   settings={at:sectionWidthLimit,gap:sectionGap,order:(ambiguous||family.blocks?family.rows:rows).map(n=>n.id),ambiguous:!family.blocks&&ambiguous,...(family.blocks?{blocks:true,fitBlocks:false,...(family.regions?{regions:true,strip:''}:{})}:{})};
  }
  columnPreparation={owner:doc,page:p,frame:o,rev,device:dev,plan:{},ordered:{...settings,cache:new Map()},
   view:{device:dev,pair:compare?duo.slice():null,singles:new Map(),cameras:new Map()}};
  render('orderedSectionRun');focusSavedOrderedSection(columnPreparation,'orderedSectionMove:0:1');return
 }
 if(!j?.ordered)return;
 if(a==='orderedSectionEdit'&&j.plan.previewPage){
  j.plan={};j.ordered.cache.clear();render('orderedSectionRun');focusSavedOrderedSection(j,'orderedSectionMove:0:1');return
 }
 if(j.plan.previewPage)return;
 if(a==='orderedSectionMove'){
  const i=+k,step=+z,next=i+step,order=j.ordered.order;
  if(!Number.isInteger(i)||![1,-1].includes(step)||!order[i]||!order[next])return;
  [order[i],order[next]]=[order[next],order[i]];
  const follow='orderedSectionMove:'+next+':'+(order[next+step]?step:-step);
  render(follow);focusSavedOrderedSection(j,follow);return
 }
 if(a==='orderedSectionRun'){
  if(family.overlay&&j.ordered.overlay!==family.overlay.id||family.blocks&&!j.ordered.fitBlocks||family.regions&&!j.ordered.strip)return;
  const present=new Set(family.rows.map(o=>o.id));
  if(j.ordered.order.length!==present.size||new Set(j.ordered.order).size!==present.size||j.ordered.order.some(id=>!present.has(id)))return;
  const headingType=orderedHeadingTypeDraft(orderedHeadingDefaults(family.headingChoice),j);
  if(headingType.reason)return;
  const p=clone(j.page),f=p.layers.find(n=>n.id===j.frame.id);
  orderedSectionRules.set(f,{at:j.ordered.at,gap:j.ordered.gap,order:j.ordered.order.slice(),overlay:j.ordered.overlay,...(family.regions?{strip:j.ordered.strip,...(j.ordered.heading?{heading:j.ordered.heading.slice(),...(headingType.value?{headingType:headingType.value}:{})}:{})}:{}),...(family.blocks?{blocks:j.ordered.order.map(id=>family.blocks.units.find(u=>u.f.id===id).leaves.map(o=>o.id))}:{})});
  j.plan={previewPage:p};j.ordered.cache.clear();render('orderedSectionEdit');focusSavedOrderedSection(j,'orderedSectionEdit')
 }
}

// Stored section rules use the old column envelope with a precisely typed additional order.
function isOrderedSectionRule(rule){
 const keys=rule?.headingType?'at,axis,blocks,enabled,gap,heading,headingType,maxWidth,order,strip':rule?.heading?'at,axis,blocks,enabled,gap,heading,maxWidth,order,strip':rule?.strip?'at,axis,blocks,enabled,gap,maxWidth,order,strip':rule?.blocks?'at,axis,blocks,enabled,gap,maxWidth,order':rule?.overlay?'at,axis,enabled,gap,maxWidth,order,overlay':'at,axis,enabled,gap,maxWidth,order';
 return !!rule&&typeof rule==='object'&&!Array.isArray(rule)&&Object.keys(rule).sort().join()===keys&&
   rule.axis==='column'&&typeof rule.enabled==='boolean'&&treeNumber(rule.at,160,1400)&&
   treeNumber(rule.maxWidth,120,2400)&&treeNumber(rule.gap,0,120)&&Array.isArray(rule.order)&&
   rule.order.length>=2&&rule.order.length<=12&&new Set(rule.order).size===rule.order.length&&
   rule.order.every(id=>typeof id==='string'&&v1SiteId.test(id))&&
   (!Object.hasOwn(rule,'headingType')||!!rule.heading&&validOrderedHeadingType(rule.headingType))&&
   (!Object.hasOwn(rule,'heading')||!!rule.strip&&Array.isArray(rule.heading)&&rule.heading.length===2&&new Set(rule.heading).size===2&&
    rule.heading.every(id=>typeof id==='string'&&v1SiteId.test(id)&&!rule.order.includes(id)))&&
   (!Object.hasOwn(rule,'strip')||typeof rule.strip==='string'&&rule.order.includes(rule.strip)&&!!rule.blocks)&&
    (!Object.hasOwn(rule,'blocks')||rule.order.length===(rule.strip?3:2)&&Array.isArray(rule.blocks)&&rule.blocks.length===rule.order.length&&rule.blocks.every(ids=>
    Array.isArray(ids)&&ids.length>=2&&ids.length<=8&&new Set(ids).size===ids.length&&ids.every(id=>typeof id==='string'&&v1SiteId.test(id))))&&
   (!Object.hasOwn(rule,'overlay')||typeof rule.overlay==='string'&&v1SiteId.test(rule.overlay)&&!rule.order.includes(rule.overlay));
}
function orderedSectionRawPhoto(o){
 return o.kind==='image'&&typeof o.source==='string'&&plainFramePhoto(o)&&
  !Object.values(o.variants||{}).some(v=>!v||Object.hasOwn(v,'source'));
}
function validateOrderedSection(project,page,frame,rule){
 const fail=()=>{throw Error('分段随宽排版需要完整、单独的原生画框和内容顺序。原稿未被覆盖。')};
 if(!isOrderedSectionRule(rule)||!hasResponsiveColumnSchema(project)||!orderedSectionProjectOkay(project,page,!!rule.overlay)||project.custom||
    frame.kind!=='frame'||frame.parent||frame.part||frame.style||frame.own||frame.local||frame.locked||
    !frame.contentFrame||frame.color!=='transparent'||page.groupMasks?.length||page.nestedClipGroup||
    !v1SiteId.test(frame.id)||!v1SiteId.test(page.id))fail();
 if(rule.blocks){if(!orderedUnitRuleFamily(project,page,frame,rule))fail();return}
 const all=columnChildren(page,frame),overlay=rule.overlay&&all.find(n=>n.id===rule.overlay),rows=all.filter(n=>n!==overlay),ids=new Set(rows.map(n=>n.id));
 if(rule.overlay&&!orderedSectionOverlay(page,overlay,frame,rows))throw Error('固定装饰须在内容后方，且为同框内无交互的原生纯色形状。原稿未被覆盖。');
 if(rows.length!==rule.order.length||ids.size!==rule.order.length||rule.order.some(id=>!ids.has(id))||
    !rows.some(o=>o.kind==='text')||!rows.some(orderedSectionRawPhoto)||
    page.groups?.some(g=>g.members.some(id=>id===frame.id||ids.has(id))))fail();
 const known=new Set([frame.id,...ids,...(overlay?[overlay.id]:[])]);
 if(overlay&&page.groups?.some(g=>g.members.includes(overlay.id)))fail();
 if(page.layers.some(o=>clipboardStates(o).some(v=>clipboardInternalRefs(v).some(id=>known.has(id))||
   known.has(v.visitorToggle?.target)||known.has(v.visitorToggle?.closer))))fail();
 for(const n of rows){
  if(n.part||n.style||n.own||n.local||n.role||n.ratio||n.staticBoard!=null||
      page.layers.some(v=>v.parent===n.id)||Object.keys(n.variants||{}).some(d=>!/^[012]$/.test(d)))fail();
  for(const v of clipboardStates(n))if(v.hidden||v.locked||v.rotation||v.link!=null&&
    (n.kind!=='text'||!Number.isInteger(v.link)||!project.pages[v.link]||project.pages[v.link]===page)||
    v.clipPathRef||v.motion||v.tapMotion||v.visitorToggle||v.maskArea||v.mask&&v.mask!=='none')fail()
  if(n.kind==='image'&&!orderedSectionRawPhoto(n)||n.kind==='text'&&!n.text?.trim()||!['image','text'].includes(n.kind))fail()
 }
}
// Page copies keep the authored public route, but use a new local identity for every section child.
function remapCopiedOrderedSection(project,original,copy,ids){
 const refuse=()=>{throw Error('此页只能复制完整的普通随宽图文段落；未创建副本，原页未改。')};
 const roots=original.layers.filter(o=>Object.hasOwn(o,columnField)),source=roots[0],rule=source?.[columnField];
 if(roots.length!==1||!isOrderedSectionRule(rule)||!rule.enabled||rule.blocks||rule.overlay||original.layers.length!==rule.order.length+1||
    ids.size!==original.layers.length||new Set(ids.values()).size!==ids.size)refuse();
 validateOrderedSection(project,original,source,rule);
 const target=copy.layers.find(o=>o.id===ids.get(source.id)),order=rule.order.map(k=>ids.get(k));
 if(!target||order.some(k=>!k||!copy.layers.some(o=>o.id===k&&o.parent===target.id)))refuse();
 target[columnField]={...target[columnField],order};
 validate({...project,pages:[...project.pages,copy]})
}
const hasOrderedSections=project=>hasResponsiveColumnSchema(project)&&project.pages.some(p=>p.layers.some(o=>isOrderedSectionRule(o.responsiveColumn)&&o.responsiveColumn.enabled));
let orderedSectionSavePending=false;
async function enableOrderedSection(el){
 const j=currentColumnTrial();
 if(!j?.ordered||!orderedSectionFamily(j.frame)||scope!=='all'||orderedSectionSavePending||!el.closest('#right .columnReview'))return;
 const saved=j.ordered.saved,headingType=orderedHeadingTypeDraft(orderedHeadingDefaults(orderedSectionFamily(j.frame)?.headingChoice),j);
 if(headingType.reason)return;
 if(saved&&(j.frame.responsiveColumn!==saved||sameField(saved.order,j.ordered.order)&&(!saved.strip||saved.strip===j.ordered.strip)&&sameField(saved.heading,j.ordered.heading)&&sameField(saved.headingType,headingType.value)))return;
 const keep=()=>currentColumnTrial()===j&&doc===j.owner&&rev===j.rev;
 for(const d of responsiveColumnDevices){
  const w=width(d),v=orderedSectionView(j,d,w);
  if((j.ordered.blocks?d===2:Math.min(rawResolved(j.frame,d).w,w-rawResolved(j.frame,d).x-16)<j.ordered.at)&&!v.narrow)return notice(deviceNames[d]+'：'+v.text)
 }
 const effective=orderedSectionRules.get(j.plan.previewPage.layers.find(o=>o.id===j.frame.id));
 const settings=saved?{...saved,order:j.ordered.order.slice(),blocks:effective.blocks,...(saved.strip?{strip:effective.strip}:{})}:
  {axis:'column',enabled:true,maxWidth:Math.min(2400,Math.max(120,j.frame.w)),gap:j.ordered.gap,at:j.ordered.at,order:j.ordered.order.slice(),...(j.ordered.overlay?{overlay:j.ordered.overlay}:{}),...(j.ordered.blocks?{blocks:effective.blocks}: {}),...(j.ordered.regions?{strip:effective.strip}:{})};
 if(saved?.strip){
  delete settings.heading;delete settings.headingType;
  if(effective.heading)settings.heading=effective.heading.slice();
  if(effective.headingType)settings.headingType=clone(effective.headingType);
 }
 const saveHeadingCopy=!!(settings.heading&&saved&&(!saved.heading||settings.headingType&&!saved.headingType));
 if(hasResponsiveColumnSchema(doc)&&!saveHeadingCopy){
  try{validateOrderedSection(doc,j.page,j.frame,settings)}catch(e){return notice(e.message)}
  columnPreparation=null;change(()=>{j.frame.responsiveColumn=settings});
  if(saved)focusSavedOrderedSection(j,'orderedSectionPrepare');
  return
 }
 const before=snapshot(),draft=clone(before.doc);
 draft.id=id();draft.name=doc.name.slice(0,38)+' · 分段随宽副本';draft.time=Date.now();delete draft.template;
 if(!hasResponsiveColumnSchema(draft)){
  if(hasPlateLayout(draft)){draft.responsiveColumnBase=draft.plateBase;draft.plateBase=responsiveColumnSchema}
  else{draft.responsiveColumnBase=draft.schema;draft.schema=responsiveColumnSchema}
 }
 const next=clone(draft);
 next.pages.find(p=>p.id===j.page.id).layers.find(n=>n.id===j.frame.id).responsiveColumn=settings;
 orderedSectionSavePending=columnPending=true;render();
 try{validate(next);if(new Blob([JSON.stringify(next)]).size>80000000)throw Error('WCP size');await storage('add',next)}
 catch{const active=keep();orderedSectionSavePending=columnPending=false;if(active)render('orderedSectionEnable');notice('未能独立保存；原稿未修改。');return}
 const active=keep();orderedSectionSavePending=columnPending=false;
 if(!active)return notice('分段随宽副本已保存，原稿未改。');
 before.doc=draft;columnPreparation=null;columnEnvelope=null;recoverySession=null;
 carryOrderedPageReview(j.owner,next,j.page.id,j.frame.id);
 doc=next;beginRecovery(next);past=[before];future=[];rev=++savedRev;dirty=false;clearPointTypeRun();
 rememberSavedEditorPage(next.id,j.page.id);render();notice('已在副本中启用此段，原稿保留。')
}
