'use strict';
const pageScene=()=>bench?'部件画板':pg().name;
const descendantSet=(ids)=>{const s=new Set(ids);for(let i=0;i<items().length;i++){let n=s.size;for(const o of items())if(s.has(o.parent))s.add(o.id);if(s.size===n)break}return s};
function groupSelection(){let s=descendantSet(writable().map(o=>o.id));return items().filter(o=>s.has(o.id))}
function parentAt(x,y,skip){
 return [...sceneItems()].reverse().find(o=>{if(deviceOnlyRoot(o)||(o.kind!=='frame'&&o.id!==partEdit?.root)||o.locked||resolved(o).hidden||skip.has(o.id))return false;let r=resolved(o);return x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h})
}
function extend(){
 if(bench)return;
 const bottom=Math.max(0,...sceneItems().filter(o=>onStaticBoard(o)).map(o=>{let v=resolved(o);return v.y+v.h}));
 if(bottom>height()&&bottom<12000)(pg().sizes??={})[dev]=Math.ceil(bottom+72)
}
function translateTree(o,x,y){
 const s=descendantSet([o.id]);for(let a of items())if(s.has(a.id)){const v=resolved(a);write(a,'x',round(v.x+x));write(a,'y',round(v.y+y))}
}
function snapPoint(a,X,Y,e,moving){
 const candidates=sceneItems().filter(o=>!moving.has(o.id)&&!resolved(o).hidden).map(o=>resolved(o));
 if(!bench&&guidesOn)for(const [x,w] of columnGuides())candidates.push({x,w,y:NaN,h:NaN});
 candidates.push({x:0,y:0,w:width(),h:height()});
 const lock=e.shiftKey?(Math.abs(X)>=Math.abs(Y)?'x':'y'):null;
 const refs=snapping&&!e.altKey?visibleReferences():[];
 const guide=refs.length?precisionGeometry('snap',{box:{...a,x:a.x+X,y:a.y+Y},guides:refs,tolerance:6/scale,axes:lock?[lock]:['x','y']}):null;
 const lines=[];
 for(const [f,size]of [['x','w'],['y','h']]){
 const manual=guide?.lines.find(q=>q.axis===f);
 if(manual){lines.push([f,manual.position,'manual']);if(f==='x')X=guide.x-a.x;else Y=guide.y-a.y;continue;}
 let min=6/scale,adjust=0,target=null;
 if(snapping&&!e.altKey)for(const r of candidates)for(const k of [0,.5,1])for(const j of [0,.5,1]){
 let t=r[f]+r[size]*k,delta=t-(a[f]+a[size]*j+(f==='x'?X:Y));
 if(Math.abs(delta)<min){min=Math.abs(delta);adjust=delta;target=t}
 }
 if(target!==null){lines.push([f,target]);if(f==='x')X+=adjust;else Y+=adjust}
 }
 return [round(X),round(Y),lines,guide?.lines.length?lock:null]
}
function smartDistanceGuides(board,o,moving){
 if(!o||!board)return;
 const skip=moving&&moving.size?moving:new Set([o.id]);
 const list=[...skip].map(k=>sceneItems().find(n=>n.id===k)).filter(Boolean).map(n=>resolved(n));
 if(!list.length)return;
 const ax=Math.min(...list.map(r=>r.x)),ay=Math.min(...list.map(r=>r.y));
 const ar=Math.max(...list.map(r=>r.x+r.w)),ab=Math.max(...list.map(r=>r.y+r.h));
 const a={x:ax,y:ay,w:ar-ax,h:ab-ay,r:ar,b:ab,cx:(ax+ar)/2,cy:(ay+ab)/2};
 const parent=o.parent?sceneItems().find(n=>n.id===o.parent):null;
 const container=parent?resolved(parent):{x:0,y:0,w:width(),h:height()};
 const peers=sceneItems().filter(n=>!skip.has(n.id)&&!resolved(n).hidden&&(n.parent??null)===(o.parent??null)).map(n=>resolved(n));
 let left=null,right=null,top=null,bottom=null;
 for(const p of peers){
  const vOverlap=Math.min(a.b,p.y+p.h)-Math.max(a.y,p.y);
  if(vOverlap>1){
   const cy=(Math.max(a.y,p.y)+Math.min(a.b,p.y+p.h))/2;
   const dl=round(a.x-(p.x+p.w));
   if(dl>0&&dl<=420&&(!left||dl<left.d))left={x:p.x+p.w,y:cy,d:dl,peer:true};
   const dr=round(p.x-a.r);
   if(dr>0&&dr<=420&&(!right||dr<right.d))right={x:a.r,y:cy,d:dr,peer:true};
  }
  const hOverlap=Math.min(a.r,p.x+p.w)-Math.max(a.x,p.x);
  if(hOverlap>1){
   const cx=(Math.max(a.x,p.x)+Math.min(a.r,p.x+p.w))/2;
   const dt=round(a.y-(p.y+p.h));
   if(dt>0&&dt<=420&&(!top||dt<top.d))top={x:cx,y:p.y+p.h,d:dt,peer:true};
   const db=round(p.y-a.b);
   if(db>0&&db<=420&&(!bottom||db<bottom.d))bottom={x:cx,y:a.b,d:db,peer:true};
  }
 }
 // Fall back to container/artboard edge when close or matching opposite side
 const edgeL=round(a.x-container.x),edgeR=round(container.x+container.w-a.r);
 const edgeT=round(a.y-container.y),edgeB=round(container.y+container.h-a.b);
 if(!left&&edgeL>0&&(edgeL<=120||right&&Math.abs(edgeL-right.d)<=1||Math.abs(edgeL-edgeR)<=1))left={x:container.x,y:a.cy,d:edgeL,peer:false};
 if(!right&&edgeR>0&&(edgeR<=120||left&&Math.abs(edgeR-left.d)<=1||Math.abs(edgeL-edgeR)<=1))right={x:a.r,y:a.cy,d:edgeR,peer:false};
 if(!top&&edgeT>0&&(edgeT<=120||bottom&&Math.abs(edgeT-bottom.d)<=1||Math.abs(edgeT-edgeB)<=1))top={x:a.cx,y:container.y,d:edgeT,peer:false};
 if(!bottom&&edgeB>0&&(edgeB<=120||top&&Math.abs(edgeB-top.d)<=1||Math.abs(edgeT-edgeB)<=1))bottom={x:a.cx,y:a.b,d:edgeB,peer:false};
 const eqH=!!(left&&right&&Math.abs(left.d-right.d)<=1);
 const eqV=!!(top&&bottom&&Math.abs(top.d-bottom.d)<=1);
 const emitH=g=>g&&board.insertAdjacentHTML('beforeend',`<span class="distGuide x${eqH?' equal':''}" style="left:${g.x}px;top:${g.y}px;width:${g.d}px"><span class="distVal">${g.d}</span></span>`);
 const emitV=g=>g&&board.insertAdjacentHTML('beforeend',`<span class="distGuide y${eqV?' equal':''}" style="left:${g.x}px;top:${g.y}px;height:${g.d}px"><span class="distVal">${g.d}</span></span>`);
 emitH(left);emitH(right);emitV(top);emitV(bottom);
}
function marks(lines,target,o,moving=null){
 const board=$('#board');
 for(const [k,v,source]of lines)board.insertAdjacentHTML('beforeend',`<span class="snap ${k}" ${source==='manual'?'data-reference-snap="'+k+'"':''} style="${k==='x'?'left':'top'}:${v}px"></span>`);
 if(o)smartDistanceGuides(board,o,moving);
 if(target){const p=resolved(target);board.insertAdjacentHTML('beforeend',`<span class="dropZone" style="left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px"></span>`)}
 if(target&&o){const a=resolved(o),p=resolved(target),gap=round(a.x-p.x);return '   ·   '+itemName(target)+'   左距 '+gap}
 return o?.parent?'   ·   移到页面':''
}
function applyParent(o,p,freeY){
 if(o.responsiveColumn&&p||treeActiveTarget(o)||treeActiveTarget(p))return;
 if(deviceOnlyRoot(o)||deviceOnlyRoot(p))return extend();
 const old=o.parent;if(p)o.parent=p.id;else delete o.parent;
 if(old!==o.parent&&p){
 const tree=descendantSet([o.id]),list=items().filter(t=>tree.has(t.id));
 pg().layers=items().filter(t=>!tree.has(t.id)).concat(list)
 }
 if(!p&&freeY!==undefined){write(o,'y',freeY,true);composeActive()}
 extend();if(old!==o.parent&&p)lessonAckPhoto(p,o)
}
function siteQuickSetup(){
 if(separateBoards()||bench||master||partEdit)return '';
 const cur=doc?.siteCursor||{};
 const defKey=cur.default?.src?'自定义图片':(cur.default?.preset&&cur.default.preset!=='auto'?(typeof SITE_CURSOR_PRESETS!=='undefined'&&SITE_CURSOR_PRESETS.default?.find(x=>x.key===cur.default.preset)?.name)||cur.default.preset:'系统默认');
 const hasCur=defKey!=='系统默认'||!!(cur.pointer?.src||(cur.pointer?.preset&&cur.pointer.preset!=='auto'));
 const hasCode=!!(doc?.customCode?.head?.trim()||doc?.customCode?.body?.trim());
 const statusLine=`<div class="siteQuickMeta"><span>光标：<b>${esc(defKey)}</b></span><span>${doc?.favicon?'已设图标':'未设图标'}${hasCode?' · 已加代码':''}</span></div>`;
 const btns=div('siteQuickRow',
  B('openSiteSettings:cursor','mouse-pointer','自定义光标','siteQuickBtn'+(hasCur?' on':''),'配置全站默认鼠标与悬停手型光标')+
  B('openSiteSettings:meta','globe','图标与代码','siteQuickBtn','设置网站标题、Favicon 与全局代码')
 );
 return group('站点设置与光标',statusLine+btns);
}
function pageSetup(){
 if(partEdit)return group('部件原版',B('select:'+partEdit.root,'frame',esc(partEdit.name),'menuAction'));
 return div('insBody',(plateRoutePanel()||savedPlateStateLocator())+(separateBoards()?'':pageBase()+siteQuickSetup()));
}
function reuseSection(o){
 if(!o||bench||master||o.part||separateBoards())return '';
 const styleBtn=o.style?menu('master:'+o.style,'link','编辑样式原版'):sharedStyleCreateEntry();
 const partBtn=editorialPartIneligible(o)
  ?B('makePart','copy','创建部件原版<small>随工程保留</small>','menuAction editorialPartBlocked',editorialPartSaveNote,'disabled')
  :menu('makePart','copy',o.kind==='image'?'转为智能对象':'创建部件原版');
 const copyBtn=deviceOnlyRoot(o)?'':menu('duplicate','copy-plus',selectionDuplicateLabel('独立复制'));
 const matBtn=materialObject(o)?menu('copyMaterial','copy','复制填充与效果')+(canPasteMaterial(o)?menu('pasteMaterial','files','粘贴独立外观'):''):'';
 return group('保存与复用',styleBtn+partBtn+copyBtn+matBtn);
}
function benchLeft(){if(partEdit)return partLeft();
 return div('tabs',B('leaveBench','arrow-left','返回网页'))+group('网站部件',items().map(o=>B('select:'+o.id,kindIcon[o.kind],roleNames[o.role]||esc(itemName(o)),sel.includes(o.id)?'menuAction on':'menuAction')).join(''))+
 group('配色起点',palette.map(([n,a,b,c],i)=>B('theme:'+i,'',`<span class="palette"><i style="background:${a}"></i><i style="background:${b}"></i><i style="background:${c}"></i></span>${n}`,'menuAction')).join(''))+
 group('用于网站',(tour===1&&!paused?'':B('recordKit','check','保存整套样式','primary'))+'<p class="hint">空框沿用外观。插入整组时，同时带入标题、正文和按钮。</p>')
}
function topWork(){
 return B('openSiteSettings:meta','globe','站点设置','benchBtn','站点设置 · 网站标题、Favicon、自定义光标与特效')+
  B('openCssStudio','palette','CSS 主题','benchBtn','内置复古系统 CSS 套件（98.css / XP.css / 7.css / Mac OS）与导入外部 .css')+
  B('openCodeWorkbench','code-xml','源码','benchBtn','高级源码工作台 · 语法高亮编辑 CSS / JS / HTML 并实时预览')
}
function kitShelf(){
 const parts=Object.entries(doc.parts||{});
 const cards=parts.filter(([k,p])=>!p.root||p.root===k).map(([k,p])=>partTile(k,p)).join('');
 const readyCard=doc.card?B('installCard','plus','插入完整内容框','primary')+B('autoStyle',doc.defaults?'check':'square','新画框套用样式','menuAction'):'';
 const builtIn=typeof aeroModuleShelfUI==='function'?aeroModuleShelfUI(parts):'';
 return group('部件与布局模块',cards+readyCard+builtIn,B('importResourcePack','folder-open','导入','quiet','导入资源包'))+sharedLayoutShelf()
}
function stylePresetShelf(){
 if(typeof AERO_STYLE_PRESETS==='undefined')return '';
 const personal=typeof loadPersonalStylePresets==='function'?loadPersonalStylePresets():[];
 const personalHtml=personal.length?`<div class="presetSubhead">我的个人预设（跨项目）</div><div class="stylePresetGrid">${personal.map(p=>
  `<div class="stylePresetWrap"><button type="button" class="stylePresetCard" data-a="applyStylePreset:${esc(p.key)}" title="套用个人预设，或未选中时创建样块">`+
  `<span class="stylePresetChip${p.create==='orb'?' orb':''}" style="background:${esc(p.chip)};border-color:${esc(p.chipBorder||'#ffffff33')}"></span>`+
  `<span>${esc(p.name)}</span></button><button type="button" class="stylePresetDel" data-a="deletePersonalStylePreset:${esc(p.key)}" title="删除此个人预设" aria-label="删除 ${esc(p.name)}">${I('x',11)}</button></div>`
 ).join('')}</div>`:'';
 const groups=[
  ['glass','玻璃材质'],
  ['graphic','光影与球体'],
  ['palette','协调换色玻璃'],
 ];
 const body=personalHtml+groups.map(([g,title])=>{
  const cards=AERO_STYLE_PRESETS.filter(p=>p.group===g).map(p=>
   `<button type="button" class="stylePresetCard" data-a="applyStylePreset:${p.key}" title="套用到选中图形，或未选中时直接创建样块">`+
   `<span class="stylePresetChip${p.create==='orb'?' orb':''}" style="background:${p.chip};border-color:${p.chipBorder}"></span>`+
   `<span>${esc(p.name)}</span></button>`
  ).join('');
  return `<div class="presetSubhead">${title}</div><div class="stylePresetGrid">${cards}</div>`;
 }).join('');
 return group('光学样式预设',body+'<p class="hint">选中任意图形一键套用，参数全开放可调；点右上角「存当前」可将自定义外观存为跨项目个人预设。</p>',B('savePersonalStylePreset','plus','存当前','quiet','将当前选中图形外观保存为跨项目个人预设'));
}
function kitAuthoring(){
 return div('block',B('enterBench','layout-template',doc.card?'编辑整套样式画板':'设计整套样式画板','outline'))
}
function binding(o){
 if(!o.part||!doc.parts?.[o.part])return '';
 return instanceAccess(o)
}
function stackGapField(o){
 if(!gapTarget(o))return '';
 const value=o.variants?.[dev]?.stackGap,allowed=scope==='device';
 const hint=allowed?'清空可恢复当前设备的自动间距':'先使用顶部的当前设备范围';
 return '<label class="field stackGapField"><span>项间距</span><input data-val="stackGap" data-gap-owner="'+esc(o.id)+'" data-gap-page="'+esc(pg().id)+'" data-gap-device="'+dev+'" data-step="1" value="'+(allowed&&value!=null?value:'')+'" placeholder="'+(allowed?'自动':'仅当前设备')+'" '+(allowed?'':'disabled')+' aria-label="项间距，'+deviceNames[dev]+'，像素" title="'+hint+'" inputmode="decimal"><em>px</em></label>'
}

const frameAxisLabel={free:'自由',column:'竖排',row:'横排'};
const LAYOUT_MODES=[['free','自由'],['row','横排'],['column','纵排'],['grid','网格']];
const LAYOUT_ALIGNS=[['start','起点'],['center','居中'],['end','终点'],['between','两端']];
function effectiveFrameLayoutMode(v){
 if(v?.kind!=='frame')return 'free';
 if(['row','column','grid'].includes(v.layoutMode))return v.layoutMode;
 const legacy=frameAxisMode(v);
 return legacy==='free'?'free':legacy;
}
function childLayoutPanel(o,v){
 if(!o||!o.parent||o.locked||bench||master||partEdit||preview)return '';
 const par=items().find(n=>n.id===o.parent&&n.kind==='frame');
 if(!par)return '';
 const pv=resolved(par),mode=effectiveFrameLayoutMode(pv);
 if(mode==='free')return '';
 const abs=!!v.layoutAbsolute,fill=!!v.layoutFill;
 return group('容器子项 · '+esc(itemName(par)),
  div('layoutChildRow',
   div('segments layoutChildSeg',
    B('childLayoutFill:0','','固定宽',!fill&&!abs?'on':'','保持自身设定的宽度',abs?'disabled':'')+
    B('childLayoutFill:1','','填满容器',fill&&!abs?'on':'','自动撑满容器可用宽度',abs?'disabled':'')
   )
  )+
  `<label class="layoutCheck"><input type="checkbox" data-a="childLayoutAbs"${abs?' checked':''}><span>脱离自动排列（自由定位装饰）</span></label>`,
  label({row:'横排',column:'纵排',grid:'网格'}[mode]||'布局','count'),'layoutChildBlock');
}
function frameArrangement(v){
 if(v.kind!=='frame'||currentVirtualGroup())return '';
 const o=one();
 if(!o||o.locked)return '';
 const authorFrame=o,native=dev===2&&scope==='device'&&(nativePhoneAuthorSlot(authorFrame)||nativePhoneRule(authorFrame));
 if(native&&nativePhoneRule(authorFrame)){
  const pending=nativePhoneOrderMarkup(authorFrame);if(pending)return group('内容排列',pending);
 }
 const subject=o,regions=subject?.kind==='frame'&&orderedSectionFamily(subject)?.regions;
 const legacySpecial=(regions?orderedSectionPanel(subject):'')||mixedColumnPanel(subject)||editorialPairPanel(subject)||pairPartialFramePanel(subject)||responsiveTreePanel(subject)||(subject?.responsiveColumn?responsiveColumnPanel(subject):'');
 if(legacySpecial)return legacySpecial;

 const mode=effectiveFrameLayoutMode(v);
 const kids=pg().layers.filter(n=>n.parent===o.id&&!resolved(n).hidden);
 const modeBtns=div('segments layoutModeBar',LAYOUT_MODES.map(([k,t])=>B('setLayoutMode:'+k,'',t,mode===k?'on':'','切换容器为'+t+'布局')).join(''));
 const sbMode=v.scrollBox||'none',sbSkin=v.scrollSkin||'slim';
 const scrollBoxBlock=
  '<div class="animSub" style="margin-top:8px">区域内滚动 (Scrollbox)</div>'+
  div('segments',[['none','不滚动'],['y','竖向 ↕'],['x','横向 ↔'],['both','双向']].map(([k,t])=>B('setScrollBox:'+k,'',t,sbMode===k?'on':'','设置容器内部滚轮滚动')).join(''))+
  (sbMode!=='none'?'<div class="animSub" style="margin-top:5px">滚动条风格</div>'+div('segments',[['slim','极细'],['classic','经典'],['hidden','隐藏'],['retro98','Win98']].map(([k,t])=>B('setScrollSkin:'+k,'',t,sbSkin===k?'on':'')).join(''))+'<p class="hint">超出画框尺寸的子图层将在预览与导出网页内支持鼠标滚轮滚动。</p>':'');
 if(mode==='free'){
  return group('容器布局与响应式',
   modeBtns+scrollBoxBlock+
   '<p class="hint">'+(kids.length?'当前为自由定位（含 '+kids.length+' 个子图层）。切到横排/纵排/网格即可开启自动排版与手机端响应式折行。':'当前为空画框。可先切换横排/纵排/网格，再把图层拖进此画框自动排版。')+'</p>',
   kids.length?label(kids.length+' 子项','count'):'','layoutCard');
 }
 const gap=Number.isFinite(v.flowGap)?round(v.flowGap):(validStackGap(v.stackGap)?round(v.stackGap):16);
 const pad=Number.isFinite(v.flowPad)?round(v.flowPad):16;
 const align=['start','center','end','between'].includes(v.flowAlign)?v.flowAlign:'start';
 const cols=clamp(Math.round(v.gridCols||3),2,4);
 const phoneStack=v.phoneStack!==false;
 const fitH=v.frameFitH!==false;
 const colsRow=mode==='grid'?div('layoutColsRow','<span>列数</span>'+div('segments',[2,3,4].map(n=>B('setLayoutCols:'+n,'',n+' 列',cols===n?'on':'')).join(''))):'';
 const nums=pair(
  `<label class="field wideField"><span>间距</span><input type="number" min="0" max="120" value="${gap}" data-layout-num="flowGap" aria-label="子项间距 px"><em>px</em></label>`,
  `<label class="field wideField"><span>内距</span><input type="number" min="0" max="96" value="${pad}" data-layout-num="flowPad" aria-label="容器内边距 px"><em>px</em></label>`
 );
 const alignRow=div('segments layoutAlignBar',LAYOUT_ALIGNS.map(([k,t])=>B('setLayoutAlign:'+k,'',t,align===k?'on':'','对齐方式：'+t)).join(''));
 const phoneRow=(mode==='row'||mode==='grid')?`<label class="layoutCheck"><input type="checkbox" data-a="toggleLayoutPhoneStack"${phoneStack?' checked':''}><span>手机端自动单列折行</span></label>`:'';
 const fitRow=sbMode==='none'?`<label class="layoutCheck"><input type="checkbox" data-a="toggleLayoutFitH"${fitH?' checked':''}><span>高度随内容自动撑开</span></label>`:'';
 const activeStatus=sbMode!=='none'?'已启用区域内滚动：画框高度保持固定，子项超出部分可滚轮滚动':dev===2&&phoneStack&&(mode==='row'||mode==='grid')?'当前手机端已自动折行为单列（桌面保持'+({row:'横排',grid:cols+' 列网格'}[mode])+'）':kids.length+' 个子项实时自动排布';
 return group('容器布局与响应式',
  modeBtns+colsRow+nums+alignRow+phoneRow+fitRow+scrollBoxBlock+'<p class="hint" role="status">'+esc(activeStatus)+'</p>',
  label(kids.length+' 子项','count'),'layoutCard');
}
// Visitor links are flattened in board order. For simple native boxes, use the
// existing composed click owner and cut out only layers that really intercept it.
const linkOpeningLimit={neighbors:480,parts:48,occlusions:16};
const openingIntersect=(a,b)=>{
 const x=Math.max(a.x,b.x),y=Math.max(a.y,b.y),r=Math.min(a.r,b.r),b0=Math.min(a.b,b.b);
 return r>x&&b0>y?{x,y,r,b:b0}:null
};
function openingBox(v){
 if(!v||![v.x,v.y,v.w,v.h].every(Number.isFinite)||v.w<=0||v.h<=0)return null;
 const t=(v.rotation||0)*Math.PI/180,w=Math.abs(v.w*Math.cos(t))+Math.abs(v.h*Math.sin(t)),h=Math.abs(v.w*Math.sin(t))+Math.abs(v.h*Math.cos(t));
 return {x:v.x+(v.w-w)/2,y:v.y+(v.h-h)/2,r:v.x+(v.w+w)/2,b:v.y+(v.h+h)/2}
}
function openingSubtract(a,b){
 const i=openingIntersect(a,b);if(!i)return [a];
 return [{x:a.x,y:a.y,r:a.r,b:i.y},{x:a.x,y:i.b,r:a.r,b:a.b},{x:a.x,y:i.y,r:i.x,b:i.b},{x:i.r,y:i.y,r:a.r,b:i.b}].filter(q=>q.r>q.x&&q.b>q.y)
}
const openingMotionGeometry=v=>v.motion&&!v.tapMotion&&v.motion.effect!=='fade';
function openingPotentialBox(v){
 const box=openingBox(v);if(!box||!openingMotionGeometry(v))return box;
 if(v.motion.effect==='lift')return {...box,y:box.y-6};
 const x=v.x+v.w/2,y=v.y+v.h/2,r=Math.hypot(v.w,v.h)*.525;
 return {x:x-r,y:y-r,r:x+r,b:y+r}
}
function openingSimple(v){
 return ['frame','rect','image','text'].includes(v.kind)&&!v.rotation&&!v.r&&!v.clipPathRef&&(!v.mask||v.mask==='none')&&
  !openingMotionGeometry(v)&&(v.kind!=='text'||v.pointFit===true&&!v.paragraph);
}
function linkOpeningPlan(clip,v,layers,index,skip){
 if(!['frame','rect'].includes(v.kind)||!openingSimple(v))return {state:'unknown'};
 const target=openingBox(v),bounds=target&&openingIntersect(clip,target);
 if(!bounds)return {state:'blocked',clipped:true};
 if(layers.length-index>linkOpeningLimit.neighbors)return {state:'unknown'};
 let available=[bounds],blocked=[],count=0;
 for(let i=index+1;i<layers.length&&available.length;i++){
  const m=layers[i];if(m.hidden||m.hitOwner||skip(m))continue;
  const mb=openingPotentialBox(m);if(!mb)continue;
  const cut=openingIntersect(bounds,mb);if(!cut)continue;
  if(!openingSimple(m)||++count>linkOpeningLimit.occlusions)return {state:'unknown'};
  const inner=available.map(q=>openingIntersect(q,cut)).filter(Boolean);
  blocked.push(...inner);
  available=available.flatMap(q=>openingSubtract(q,cut));
  if(available.length+blocked.length>linkOpeningLimit.parts)return {state:'unknown'}
 }
 const clipped=['x','y','r','b'].some(k=>bounds[k]!==target[k]);
 return {state:available.length?(blocked.length||clipped?'partial':'full'):'blocked',bounds,available,blocked,clipped,count}
}

let linkOpeningInspection=null;
const openingSignature=v=>[v.x,v.y,v.w,v.h,v.rotation,v.r,v.link,v.hidden,v.hitOwner].join('|');
function linkOpeningContext(){
 return !!doc&&openDetail==='motion'&&sel.length===1&&!preview&&!partEdit&&!bench&&!master&&!compare&&
  !editing&&!focusMode&&!fold&&!separateBoards()&&tool==='select'&&!photoPlacement;
}
function inspectLinkOpening(){
 if(!linkOpeningContext())return null;
 const o=one(),v=o&&resolved(o);
 if(!v||v.hidden||v.hitOwner||!nativePressKind(v)||!validNativePressLink(v))return null;
 const page=pg(),gap={project:doc,rev,page,screen:dev,o,signature:openingSignature(v)};
 if(!openingSimple(v))return {...gap,state:'unknown'};
 const scene=boardScene(page,dev),at=scene.indexOf(o);
 if(at<0||scene.length-at>linkOpeningLimit.neighbors)return {...gap,state:'unknown'};
 const pathMasks=pagePathModels(page,dev),visibility=tapPlan(page,dev).visibility;
 if(pathMasks?.has(o.id)||visibility.targets.get(o.id)?.initial==='hidden')return {...gap,state:'blocked'};
 const layers=scene.slice(at).map(o=>({...resolved(o),id:o.id}));
 const ready=linkOpeningPlan({x:0,y:0,r:width(),b:height()},v,layers,0,t=>pathMasks?.has(t.id)||visibility.targets.get(t.id)?.initial==='hidden');
 return {...gap,...ready}
}
function currentLinkOpening(){
 const p=linkOpeningInspection;
 return p&&linkOpeningContext()&&p.project===doc&&p.rev===rev&&p.page===pg()&&p.screen===dev&&p.o===one()&&
  p.signature===openingSignature(resolved(p.o))?p:null
}
function linkOpeningHint(o){
 const p=currentLinkOpening();if(!p||p.o!==o)return '';
 const words=p.state==='unknown'?'此处有复杂边界，请到预览确认。':p.state==='blocked'?
  (p.clipped&&!p.bounds?'此链接在网页外。':'初始点击面被遮住。'):p.state==='partial'?
  (p.blocked.length?'斜线处被遮挡，访客点不到这个链接。':'边框有一部分超出网页。'):'虚线内是访客的初始点击范围。';
 return '<small class="hint linkOpeningHint" data-link-opening-status="'+p.state+'">'+words+'</small>'
}
function linkOpeningMarkup(){
 const p=currentLinkOpening(),r=p?.bounds;if(!r||p.state==='unknown')return '';
 const w=r.r-r.x,h=r.b-r.y,rect=(a,classes)=>'<rect class="'+classes+'" x="'+(a.x-r.x)+'" y="'+(a.y-r.y)+'" width="'+(a.r-a.x)+'" height="'+(a.b-a.y)+'"/>';
 return '<svg aria-hidden="true" focusable="false" data-link-opening="'+p.state+'" class="linkOpening" style="left:'+r.x+'px;top:'+r.y+'px;width:'+w+'px;height:'+h+'px" viewBox="0 0 '+w+' '+h+'">'+
  '<defs><pattern id="wc-link-opening-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path class="linkOpeningHatch" d="M0 0v7"/></pattern></defs>'+
  (p.available||[]).map(q=>rect(q,'linkOpeningReachable')).join('')+(p.blocked||[]).map(q=>rect(q,'linkOpeningBlocked')).join('')+
  rect(r,'linkOpeningEdge')+'</svg>'
}

function workShellInteraction(v,o){
 const visibility=!v.motion&&!v.tapMotion&&(v.visitorToggle||(scope==='all'&&o.visitorToggle)),visitorAction=visibility||v.tapMotion,expanded=openDetail==='motion';
 const readOnly=!!visibility&&sharedPlateActionReadOnly(o);
 const action=visibility?(readOnly?'查看两态切换':'切换显示'):v.tapMotion?'点按一次':v.hoverFx?'悬停与按下状态 · 已启用':v.motion?'反馈 · '+(motionEffects.find(s=>s[0]===v.motion.effect)?.[1]||'动效'):v.link!=null?'悬停与动效':'设置悬停或动效';
 // An existing click action owns the pointer activation; remove it explicitly
 // before assigning another action to the same layer.
 const link=(!visitorAction||v.link!=null)?div('workShellVisitorLink','<small>站内链接 · 各屏共用</small>'+nativePageLinkButton(v)):'';
 const details=(readOnly?sharedPlateActionScopeControl():'')+B('details:motion','play',action,'outline workShellMotion',action,'aria-expanded="'+expanded+'"')+
  (expanded?motionUI(v,true):'');
 return group('访客操作',visitorAction?details+link:link+details,'','workShellInteraction');
}
function foldWorkShellMotion(open){
 openDetail=open?'motion':'';render();
 $('#right .workShellInteraction [data-a="details:motion"]')?.focus({preventScroll:true});
}
function workShellInteractionEscape(e){
 if(openDetail!=='motion'||!e.target.closest('#right .workShellInteraction'))return false;
 e.preventDefault();
 if(currentVisibilityDraft(one()))return visibilityCommand('visibilityCancel');
 foldWorkShellMotion(false);return true;
}
function quickPanel(v,hasInk=false,vectorLeading=false,interactionInObject=false){
 const vectors=vectorLeading?'':pathEditControl(v)+compoundPathControls(one());
 return vectors+(hasInk?'':studioMaterials(v))+frameArrangement(v)+treeLinkReturnMarkup(one())+
 (master||interactionInObject?'':div('jump',B('details:motion','play',v.visitorToggle?'动效 · 切换显示':v.tapMotion?'动效 · 点按一次':v.hoverFx?'悬停与按下 · 已启用':v.motion?'动效 · '+motionEffects.find(s=>s[0]===v.motion.effect)[1]:'链接与悬停动效')+I(openDetail==='motion'?'chevron-down':'chevron-right',14))+(openDetail==='motion'?motionUI(v):''))+
 (!bench&&!master&&!v.part&&!separateBoards()?div('jump',B('reuse','copy','保存与复用')+I('chevron-right',14)):'')
}
function inPlace(v){
 const tx=v.kind==='text';
 return (tx?pair(color('bg',v.bg,'文字框底色'),field('r',v.r,'框圆角','px')):'')+pair(color('edge',v.edge||'#151515',tx?'字形描边':'描边'),field('stroke',v.stroke,tx?'字形描边':'描边','px'))+
 (tx?B('noBg','','移除文字框底色','subaction'):'')+
 div('presetRow',B('shadow:0','','柔和投影')+(v.shadow?B('toggleFx','','关闭投影'):''))
}
function projectHeight(){return height()*scale}
function bars(){
 const well=$('#well'),board=$('#board');if(!well||!board)return;
 const r=board.getBoundingClientRect(),p=well.getBoundingClientRect();
 if(!rulers||compare)return;
 for(const axis of ['x','y']){
 const base=axis==='x'?r.x-p.x:r.y-p.y,len=axis==='x'?well.clientWidth:well.clientHeight,step=scale<.38?200:scale<.9?100:50;
 let tags='';for(let i=Math.floor(-base/scale/step)*step;i*scale+base<len;i+=step)tags+=`<span style="${axis==='x'?'left':'top'}:${i*scale+base}px">${i}</span>`;
 well.insertAdjacentHTML('beforeend',div('ruler '+axis,tags));referenceRuler(well.lastElementChild,axis,base,len)
 }
}
function stageExtras(){
 $$('.ruler,.pageEnd,.edgeFold,.overflowTip').forEach(e=>e.remove());bars();drawReferenceStrokes();
 const tall=projectHeight()>$('#well').clientHeight;
 $('#well').classList.toggle('tall',tall);
 if(tall&&!compare){const bar=document.createElement('div');bar.className='ruler scrollTrack';let h=$('#well').clientHeight;bar.style.height=Math.max(25,h*h/projectHeight())+'px';bar.style.top=clamp(pan[1]*h/projectHeight(),0,h-20)+'px';$('#well').append(bar)}
}
function dockHeader(ty){
 const tabset=proTabs.filter(t=>t!=='type'||one()?.kind==='text'),lookTitle=textLayerWorkflow(one())?'图层样式':'外观与效果';
 const showBack=!floating&&!(typeof workShellSubject==='function'&&workShellSubject()&&special==='look'&&!ty);
 return `<div class="proHeader" data-drag="pro">${I('grip-vertical',14)}${showBack?ico('closePro','arrow-left','返回属性'):''}<b>${tabset.length<2?(ty?'字符与段落':lookTitle):tabset.map(t=>B('special:'+t,'',t==='type'?'字符':textLayerWorkflow(one())?lookTitle:'外观',special===t?'on':'')).join('')}</b>${one()?.kind==='text'&&tabset.length<2?ico('combine','plus','组合字符与外观'):''}${ico('float',floating?'panel-right':'panels-top-left',floating?'停靠到右侧':'浮动面板')}${ico('fold',fold?'chevron-down':'minus',fold?'展开':'折叠')}${floating?ico('closePro','x','关闭浮窗'):''}</div>`
}
function rememberPanel(){try{localStorage.setItem('studyPanel2',JSON.stringify({fxPos,floating,panelSize,proTabs,variant,pageRailFolded}))}catch{}}
function workspaceReady(){
 const c=$('.tour');
 if(c){
 const r=$('.stageTop')?.getBoundingClientRect()||{x:0,width:innerWidth,y:6,height:42};
 let [x,y]=tourPos||[r.x+(r.width-c.offsetWidth)/2,r.y+(r.height-c.offsetHeight)/2];
 c.style.left=clamp(x,0,innerWidth-c.offsetWidth)+'px';c.style.top=clamp(y,0,innerHeight-c.offsetHeight)+'px';
 if(!paused){
 const target=['','.target ~ .insBody [data-a="color:bg"]','.shelfScroll [data-a="installCard"]','#board .selected','[data-a="dev:2"]','[data-a="preview"]','[data-a="export"]'][tour];
 if(target)$(tour===5&&!preview?'.tour [data-a="preview"]':tour===4&&pi!==visitIndex()?'.tour [data-a^="page:"]':target)?.classList.add('lead');
 if(tour===5&&preview&&pg().id===lesson.current.page){
  $('.previewSite > [data-lesson-link]')?.classList.add('leadCta')
 }
 }
 }
 const el=$('.pro.floating');
 if(el&&panelSize){el.style.width=clamp(panelSize[0],270,innerWidth-15)+'px';if(!fold)el.style.height=clamp(panelSize[1],270,innerHeight-25)+'px';positionFloat()}
 if(el&&!fold)el.addEventListener('pointerup',()=>{panelSize=[el.offsetWidth,el.offsetHeight];rememberPanel()});
 rememberPanel()
}
function restorePanel(){
 try{let w=JSON.parse(localStorage.getItem('studyPanel2')||'{}');fxPos=w.fxPos||null;floating=!!w.floating;panelSize=w.panelSize;proTabs=w.proTabs||[];variant=w.variant||'rail';pageRailFolded=w.pageRailFolded===true}catch{}
}
document.addEventListener('pointerdown',e=>{
 const h=e.target.closest('[data-drag=tour]');if(!h||e.target.closest('button'))return;
 e.stopImmediatePropagation();e.preventDefault();const r=h.getBoundingClientRect();
 gesture(e,(dx,dy)=>{tourPos=[clamp(r.x+dx,0,innerWidth-r.width),clamp(r.y+dy,0,innerHeight-r.height)];h.style.left=tourPos[0]+'px';h.style.top=tourPos[1]+'px'})
},true)

// Projection only: free coordinates and authored minimum heights stay in the project.
// A paragraph can grow with its contents; a point-text composition need not.
const projected=[0,1,2,3].map(()=>new WeakMap()),pageExtent=[0,1,2,3].map(()=>new WeakMap());
const oppositeBandProjected=[0,1,2,3].map(()=>new WeakMap()),oppositeBandExtent=[0,1,2,3].map(()=>new WeakMap());
const oppositeBand=(d,w)=>desktopBand(w)!==desktopBand(width(d));
const projectionFor=(d,w)=>oppositeBand(d,w)?oppositeBandProjected[d]:projected[d];
const extentFor=(d,w)=>oppositeBand(d,w)?oppositeBandExtent[d]:pageExtent[d];
const heightFor=(p,d,w=width(d))=>Math.max(designHeight(p,d),extentFor(d,w).get(p)||0);
const resolved=(o,d=dev,w=width(d))=>({...rawResolved(o,d),...projectionFor(d,w).get(o)});
const wrapStyle='white-space:pre-wrap;overflow-wrap:anywhere;';
const lineHeights=new Map();
let rulerNode;
function paragraphHeight(v){
 const key=JSON.stringify([v.text,v.w,v.font,v.weight,v.italic,v.size,v.spacing,v.lh]);
 if(lineHeights.has(key))return lineHeights.get(key);
 if(!rulerNode){
  rulerNode=document.createElement('div');rulerNode.setAttribute('aria-hidden','true');
  document.body.append(rulerNode)
 }
 rulerNode.style.cssText=styleOf(v)+wrapStyle+'position:fixed;visibility:hidden;pointer-events:none;transform:none;left:0;top:0;height:auto;display:block;';
 rulerNode.textContent=v.text;
 const h=Math.ceil(rulerNode.getBoundingClientRect().height*10)/10;
 if(lineHeights.size>384)lineHeights.clear();
 lineHeights.set(key,h);rulerNode.textContent='';
 return h
}
const frameFlowPadding=w=>Math.min(24,Math.max(6,round(w*.0375)),w/4);
function minimumLinkedFrameWidth(widths,axis){
 const ink=axis==='row'?widths.reduce((a,b)=>a+b,0):Math.max(0,...widths);
 const spaces=axis==='row'?widths.length+1:2;
 if(!Number.isFinite(ink)||ink<=0)return Infinity;
 const fits=w=>w+.005>=ink+spaces*frameFlowPadding(w);
 let lo=Math.ceil(ink),hi=Math.ceil(ink+24*spaces);
 while(lo<hi){const mid=Math.floor((lo+hi)/2);if(fits(mid))hi=mid;else lo=mid+1}
 return lo;
}
function localPhoneColumnMembers(children,order){
 const direct=new Map(children.map(o=>[o.id,o])),known=new Set(order);
 return [...order.map(id=>direct.get(id)).filter(Boolean),...children.filter(o=>!known.has(o.id))]
}
// A phone column may retain reading order without rewriting the physical paint stack.
function paintReadingScene(scene,d,draw){
 if(d!==2)return scene.map(n=>draw(n)).join('');
 const reading=scene.map(o=>[o,orderedPhoneAxis(o.variants?.[d]?.frameAxis)]).filter(([o,q])=>o.kind==='frame'&&q?.axis==='column');
 if(!reading.length)return scene.map(n=>draw(n)).join('');
 const paintOrder=new Map(scene.map((o,i)=>[o,i])),out=scene.slice();
 for(const [frame,rule] of reading){
  const family=scene.filter(n=>n.parent===frame.id),slots=family.map(n=>paintOrder.get(n));
  localPhoneColumnMembers(family,rule.order).forEach((n,i)=>{out[slots[i]]=n})
 }
 return out.map(n=>draw(n,paintOrder.get(n))).join('')
}
function nativePhoneProjectOutsideLinks(p,d,view,draft){
 if(d!==2)return 0;
 let bottom=0;
 for(const frame of p.layers){
  const rule=nativePhoneRule(frame),a=view.get(frame);
  if(!rule?.afterLink||!a?.phoneNativeColumn||!linkedVectorPhoneRows(doc,p,frame,rule))continue;
  const link=linkedVectorAfterLink(doc,p,frame,rule.afterLink);
  if(!link)continue;
  const raw=rawResolved(link,2),r=nativePhoneTextLayout(link,raw,a.w),y=a.y+a.h+12;
  const h=Math.max(r.h,paragraphHeight({...r,text:draft?.o===link?draft.value:r.text}));
  view.set(link,{...view.get(link),x:a.x,y,w:r.w,h,size:r.size,lh:r.lh,paragraph:true,following:null});
  bottom=Math.max(bottom,y+h)
 }
 return bottom
}
function nativePhoneColumnPaint(p,scene,d,draw,unit){
 if(d!==2)return draw;
 const roots=scene.filter(o=>nativePhoneRule(o)?.axis==='column');
 if(!roots.length)return draw;
 const index=new Map(scene.map((n,i)=>[n.id,i])),replace=new Map(),skip=new Set();
 for(const frame of roots){
  const rule=nativePhoneRule(frame),nodes=nativePhoneRows(doc,p,frame,rule);if(!nodes)continue;
  const a=nativePhoneColumnLayout(frame,rawResolved(frame,2)),at=n=>unit==='vw'?(n*100/width(2)).toFixed(8)+'vw':n+'px';
  const members=localPhoneColumnMembers(nodes,rule.order),after=rule.afterLink&&linkedVectorAfterLink(doc,p,frame,rule.afterLink);
  if(after)members.push(after);
  const css='position:absolute;left:'+at(a.x)+';top:'+at(a.y)+';width:min('+a.cap+'PX,calc(100% - '+at(a.x)+' - 16PX));display:flex;flex-direction:column;align-items:flex-start;gap:'+a.gap+'PX;pointer-events:none'+(rule.insetTop==null?'':';padding-top:'+at(rule.insetTop));
  const html=members.map(o=>{
   const raw=rawResolved(o,2);
   if(frame.part&&o.kind==='image'){
    const z=nativePhoneVectorItem(o,raw,a.w),close=';position:relative;left:auto;top:auto;width:min(100%,'+z.cap+'PX);height:auto;min-height:0;aspect-ratio:'+z.ratio+';flex:none;pointer-events:none';
    return draw(o,index.get(o.id)).replace(/ style="([^"]*)"/,(_,s)=>' style="'+s+close+'" data-native-phone-vector="'+esc(o.id)+'"')
   }
   const t=nativePhoneTextLayout(o,raw,a.w),q=o.variants?.[2]||{};
   const close=';position:relative;left:auto;top:auto;width:'+(Number.isFinite(q.w)?q.w+'PX':raw.paragraph?'100%':'fit-content')+
    ';max-width:100%;height:auto;min-height:'+t.h+'PX;flex:none;font-size:'+t.size+'PX;line-height:'+t.lh+'PX;letter-spacing:'+(raw.spacing||0)+'PX;white-space:pre-wrap;overflow-wrap:anywhere;pointer-events:'+(raw.link==null?'none':'auto');
   return draw(o,index.get(o.id)).replace(/ style="([^"]*)"/,(_,s)=>' style="'+s+close+'" data-native-phone-text="'+esc(o.id)+'"'+(o===after?' data-native-phone-after="'+esc(frame.id)+'"':''))
  }).join('');
  replace.set(nodes[0].id,'<div data-native-phone-column="'+esc(frame.id)+'" style="'+css+'">'+html+'</div>');
  for(const n of members)skip.add(n.id);skip.add(frame.id);
 }
 return (o,i)=>replace.get(o.id)??(skip.has(o.id)?'':draw(o,i))
}
function paintNativePhoneColumns(p,scene,d,draw,unit='px'){
 return paintReadingScene(scene,d,nativePhoneColumnPaint(p,scene,d,draw,unit))
}
function composePage(p,d,draft,actualWidth=width(d)){
 const layers=boardScene(p,d,actualWidth);
 const view=projectionFor(d,actualWidth),children=new Map(),frames=new Set(layers.filter(o=>o.kind==='frame').map(o=>o.id));
 const sideTree=treeSideOnPage(p),side=sideTree?.sideWindows,sidePolicy=sideTree?.root[treeSideField],sideBoxes=side?new Map(side.boxes.map((o,i)=>[o,side.lists[i]])):null;
 // Referenced paths keep their geometric position when their editing eye is off.
 const maskSources=new Set(layers.filter(o=>o.kind==='image'&&o.clipPathRef?.id).map(o=>o.clipPathRef.id));
 for(const o of p.layers)view.delete(o);
 for(const o of layers){
  const parent=frames.has(o.parent)?o.parent:null;
  if(!children.has(parent))children.set(parent,[]);
  children.get(parent).push(o)
 }
 let bottom=0;
 function layout(parent,box,dx=0,dy=0){
  const isScrollClip=!!(box&&box.scrollBox&&box.scrollBox!=='none');
  const savedBottom=bottom;
  // Modern explicit responsive container layout (row / column / grid + gap + padding + align + phoneStack + layoutAbsolute)
  if(box&&['row','column','grid'].includes(box.layoutMode)){
   const input=children.get(parent)||[];
   const isNarrow=d===2||actualWidth<=640;
   const pad=Number.isFinite(box.flowPad)?clamp(box.flowPad,0,96):16;
   const padT=Number.isFinite(box.flowPadTop)?clamp(box.flowPadTop,0,96):pad;
   const gap=Number.isFinite(box.flowGap)?clamp(box.flowGap,0,120):16;
   const innerW=Math.max(40,box.w-pad*2);
   const responsiveFlowMetrics=(o,r)=>{
    if(d===0)return r;
    const base=rawResolved({...o,variants:undefined},0),q=o.variants?.[d]||{};
    const out={...r};
    if(!Object.hasOwn(q,'r')&&Number.isFinite(base.r)&&base.r>0)out.r=round(base.r);
    if(o.kind==='embed'){
     // Preserve authentic OS chrome height (title-bar / status-bar / toolbar / form widgets) on Tablet & Phone!
     if(!Object.hasOwn(q,'h'))out.h=Math.max(18,round(base.h));
     if(!Object.hasOwn(q,'w'))out.w=Math.min(innerW,round(base.w));
     return out;
    }
    if(o.kind==='text'){
     const sz=Object.hasOwn(q,'size')?r.size:(d===1
      ?clamp(round(base.size>=36?base.size*0.78:base.size>=20?base.size*0.92:Math.max(11.5,base.size*0.96)),11,56)
      :clamp(round(base.size>=32?base.size*0.6:base.size>=20?base.size*0.84:Math.max(11.5,base.size*0.94)),11,34));
     const ratio=base.size>0?Math.max(1.3,base.lh/base.size):1.45;
     const isBtn=!!base.bg&&base.bg!=='transparent'&&!base.paragraph&&!base.marquee;
     out.size=sz;
     out.lh=Object.hasOwn(q,'lh')?r.lh:(isBtn?Math.max(24,round(base.h)):round(sz*ratio));
     if(!Object.hasOwn(q,'h')){
      out.h=isBtn?Math.max(24,round(base.h)):Math.max(out.lh,round(base.h*(sz/Math.max(1,base.size))));
     }
     if(!Object.hasOwn(q,'w'))out.w=Math.min(innerW,round(base.w));
     return out;
    }
    if(o.kind==='circle'){
     const side=clamp(round(base.w*(d===1?0.9:0.82)),28,96);
     if(!Object.hasOwn(q,'w'))out.w=side;
     if(!Object.hasOwn(q,'h'))out.h=side;
     return out;
    }
    if(o.kind==='image'){
     const isCompact=(base.w<=160&&base.h<=120);
     if(isCompact){
      if(!Object.hasOwn(q,'w'))out.w=Math.min(innerW,round(base.w));
      if(!Object.hasOwn(q,'h'))out.h=round(base.h);
     }else{
      if(!Object.hasOwn(q,'h'))out.h=base.h<=6?Math.max(1,round(base.h)):(d===1?round(base.h*0.86):clamp(round(base.h*0.72),110,250));
      if(!Object.hasOwn(q,'w'))out.w=Math.min(innerW,round(base.w));
     }
     return out;
    }
    if(o.kind==='rect'||o.kind==='frame'){
     if(!Object.hasOwn(q,'h'))out.h=base.h<=6?Math.max(1,round(base.h)):Math.max(24,round(base.h));
     if(!Object.hasOwn(q,'w'))out.w=Math.min(innerW,round(base.w));
     return out;
    }
    return out;
   };
   const allNodes=input.map(o=>({o,r:responsiveFlowMetrics(o,rawResolved(o,d))})).filter(t=>!t.r.hidden||t.o.kind==='path'&&maskSources.has(t.o.id));
   const absNodes=allNodes.filter(t=>t.r.layoutAbsolute);
   const flowNodes=allNodes.filter(t=>!t.r.layoutAbsolute);
   for(const {o,r} of absNodes){
    let ax=r.x+dx,ay=r.y+dy,aw=r.w,ah=r.h;
    if(r.kind==='frame')ah=layout(o.id,{...r,x:ax,y:ay,w:aw},ax-r.x,ay-r.y);
    view.set(o,{x:round(ax),y:round(ay),w:round(aw),h:round(ah),...(d>0?{size:r.size,lh:r.lh,r:r.r}:{})});
    bottom=Math.max(bottom,ay+ah);
   }
   const align=['start','center','end','between'].includes(box.flowAlign)?box.flowAlign:'start';
   const phoneStack=box.phoneStack!==false;
   const effMode=phoneStack&&isNarrow&&(box.layoutMode==='row'||box.layoutMode==='grid')?'column':box.layoutMode;
   const devExtras=r=>d>0?{...(r.kind==='text'?{size:r.size,lh:r.lh}:{}),...(Number.isFinite(r.r)?{r:r.r}:{})}:{};
   let finalBottom=box.y+padT;
   if(effMode==='column'){
    // On Tablet/Phone, auto-flex the primary body/scroll child inside a fixed-height column window
    // so titlebars & status bars stay flush at top/bottom with ZERO slicing or 150px empty voids!
    let flexIdx=-1,flexAvailH=0;
    if(d>0&&box.frameFitH===false&&!isScrollClip&&flowNodes.length>=2){
     const candidates=flowNodes.map((t,idx)=>({idx,t})).filter(({t})=>t.r.kind==='frame'&&t.r.layoutFill);
     if(candidates.length===1){
      const cIdx=candidates[0].idx;
      const otherH=flowNodes.reduce((s,t,i)=>i===cIdx?s:s+t.r.h,0)+(flowNodes.length-1)*gap;
      const avail=round(box.h-padT-pad-otherH);
      if(avail>=54){flexIdx=cIdx;flexAvailH=avail}
     }
    }
    let curY=box.y+padT;
    for(let idx=0;idx<flowNodes.length;idx++){
     const {o,r}=flowNodes[idx];
     const isPillBtn=r.kind==='text'&&!!r.bg&&r.bg!=='transparent'&&!r.layoutFill;
     const shouldFill=!!r.layoutFill||box.layoutMode==='grid'||(box.layoutMode==='row'&&isNarrow&&phoneStack&&!isPillBtn&&r.kind!=='circle');
     const w=round(shouldFill?innerW:Math.min(r.w,innerW));
     const x=round(align==='center'?box.x+pad+(innerW-w)/2:align==='end'?box.x+pad+innerW-w:box.x+pad);
     const paragraph=r.kind==='text'&&(r.paragraph??(r.link==null&&!r.role&&!r.bg&&!r.marquee));
     let h=idx===flexIdx?flexAvailH:r.h;
     if(paragraph||(!r.marquee&&r.kind==='text'&&d>0&&w<rawResolved({...o,variants:undefined},0).w*0.92)){
      const padV=(r.bg&&r.bg!=='transparent')||(r.stroke>0)?14:0;
      h=Math.max(h,paragraphHeight({...r,w:Math.max(24,w-(padV?20:0)),text:draft?.o===o?draft.value:r.text})+padV);
     }
     if(r.kind==='frame'){
      const childBox=idx===flexIdx?{...r,x,y:curY,w,h:flexAvailH}:{...r,x,y:curY,w};
      h=layout(o.id,childBox,x-r.x,curY-r.y);
     }
     view.set(o,{...devExtras(r),x,y:round(curY),w,h:round(h),paragraph});
     curY+=h+gap;
     finalBottom=Math.max(finalBottom,curY-gap);
     if(!isScrollClip)bottom=Math.max(bottom,curY-gap);
    }
    const contentH=flowNodes.length?finalBottom-box.y+pad:Math.max(24,box.h);
    if(isScrollClip){const hOut=round(Math.max(24,box.h));bottom=Math.max(savedBottom,box.y+hOut);return hOut}
    return round(box.frameFitH!==false?Math.max(24,contentH):Math.max(16,box.h));
   }
   if(effMode==='row'){
    const n=flowNodes.length;
    const fillItems=flowNodes.filter(t=>t.r.layoutFill);
    const totalGap=Math.max(0,(n-1)*gap);
    const fixedSum=flowNodes.filter(t=>!t.r.layoutFill).reduce((s,t)=>s+t.r.w,0);
    const availForFill=Math.max(40,innerW-totalGap-fixedSum);
    const fillW=fillItems.length?Math.max(36,availForFill/fillItems.length):0;
    let widths=flowNodes.map(t=>round(t.r.layoutFill?fillW:Math.min(t.r.w,innerW)));
    let sumW=widths.reduce((s,w)=>s+w,0);
    // On narrow Tablet/Phone rows, scale down proportionally if items exceed innerW so nothing spills out!
    if(d>0&&n>1&&sumW+totalGap>innerW){
     const ratio=Math.max(0.45,(innerW-totalGap)/Math.max(1,sumW));
     widths=widths.map(w=>Math.max(24,round(w*ratio)));
     sumW=widths.reduce((s,w)=>s+w,0);
    }
    const effGap=d>0&&n>1&&sumW+totalGap>innerW?Math.max(2,Math.floor((innerW-sumW)/(n-1))):gap;
    const effTotalGap=Math.max(0,(n-1)*effGap);
    const extra=Math.max(0,innerW-sumW-effTotalGap);
    const stepGap=align==='between'&&n>1&&!fillItems.length?effGap+extra/(n-1):effGap;
    let curX=box.x+pad+(align==='center'&&!fillItems.length?extra/2:align==='end'&&!fillItems.length?extra:0);
    const placed=[];
    let maxH=0;
    for(let idx=0;idx<n;idx++){
     const {o,r}=flowNodes[idx],w=widths[idx],x=round(curX),y0=round(box.y+pad);
     const paragraph=r.kind==='text'&&(r.paragraph??(r.link==null&&!r.role&&!r.bg&&!r.marquee));
     let h=r.h;
     if(paragraph)h=Math.max(h,paragraphHeight({...r,w,text:draft?.o===o?draft.value:r.text}));
     if(r.kind==='frame')h=layout(o.id,{...r,x,y:y0,w},x-r.x,y0-r.y);
     maxH=Math.max(maxH,h);
     placed.push({o,r,x,w,h,paragraph});
     curX+=w+stepGap;
    }
    const fixedRow=box.frameFitH===false;
    const rowH=fixedRow?Math.max(16,box.h):Math.max(24,maxH);
    for(const item of placed){
     let y;
     if(fixedRow){
      const vPad=Math.min(pad,Math.max(0,(rowH-item.h)/2));
      y=align==='end'?round(box.y+rowH-item.h-vPad):align==='start'&&rowH>=maxH+pad*2?round(box.y+pad):round(box.y+Math.max(0,(rowH-item.h)/2));
     }else{
      const dyRow=align==='center'?round((rowH-item.h)/2):align==='end'?round(rowH-item.h):0;
      y=round(box.y+pad+dyRow);
     }
     if(item.r.kind==='frame'&&y!==round(box.y+pad))layout(item.o.id,{...item.r,x:item.x,y,w:item.w},item.x-item.r.x,y-item.r.y);
     view.set(item.o,{...devExtras(item.r),x:item.x,y,w:item.w,h:round(item.h),paragraph:item.paragraph});
     if(!isScrollClip)bottom=Math.max(bottom,y+item.h);
    }
    const contentH=n?maxH+pad*2:Math.max(24,box.h);
    if(isScrollClip){const hOut=round(Math.max(24,box.h));bottom=Math.max(savedBottom,box.y+hOut);return hOut}
    return round(fixedRow?Math.max(16,box.h):Math.max(24,contentH));
   }
   if(effMode==='grid'){
    const cols=clamp(Math.round(box.gridCols||3),2,4);
    const colW=round(Math.max(40,(innerW-gap*(cols-1))/cols));
    let curY=box.y+pad;
    for(let rowStart=0;rowStart<flowNodes.length;rowStart+=cols){
     const slice=flowNodes.slice(rowStart,rowStart+cols);
     let rowMaxH=0;
     const rowPlaced=[];
     for(let c=0;c<slice.length;c++){
      const {o,r}=slice[c],x=round(box.x+pad+c*(colW+gap)),y=round(curY);
      const paragraph=r.kind==='text'&&(r.paragraph??(r.link==null&&!r.role&&!r.bg&&!r.marquee));
      let h=r.h;
      if(paragraph)h=Math.max(h,paragraphHeight({...r,w:colW,text:draft?.o===o?draft.value:r.text}));
      if(r.kind==='frame')h=layout(o.id,{...r,x,y,w:colW},x-r.x,y-r.y);
      rowMaxH=Math.max(rowMaxH,h);
      rowPlaced.push({o,r,x,y,w:colW,h,paragraph});
     }
     for(const item of rowPlaced){
      view.set(item.o,{...devExtras(item.r),x:item.x,y:item.y,w:item.w,h:round(item.h),paragraph:item.paragraph});
      if(!isScrollClip)bottom=Math.max(bottom,item.y+item.h);
     }
     curY+=rowMaxH+gap;
     finalBottom=Math.max(finalBottom,curY-gap);
    }
    const contentH=flowNodes.length?finalBottom-box.y+pad:Math.max(24,box.h);
    if(isScrollClip){const hOut=round(Math.max(24,box.h));bottom=Math.max(savedBottom,box.y+hOut);return hOut}
    return round(box.frameFitH!==false?Math.max(24,contentH):Math.max(16,box.h));
   }
  }
  const stack=box?.flow,row=stack&&box.frameAxis==='row',pad=stack&&!box.pairLayout?(box.treeBlockPadding??frameFlowPadding(box.w)):0,column=box?.responsiveLayout;
  const inline=box?.treeInlinePadding??pad;
  const top=stack&&!row?(box.phoneNativeTop??draft?.bodyInset?.get(parent)??bodyInsetTop(p,parent,d)??pad):pad;
  const fitted=stack&&!row&&box.flowMeasuredText===true&&freeStackLineage(layers.find(o=>o.id===parent),p);
  let cursor=stack?(row?box.x:box.y)+top:0,grow=0,contentBottom=box?.y??0;
  const input=children.get(parent)||[],fixedArt=box?.orderedSectionOverlay&&input.find(o=>o.id===box.orderedSectionOverlay),physical=fixedArt?input.filter(o=>o!==fixedArt):input;
  if(fixedArt){const r=rawResolved(fixedArt,d);view.set(fixedArt,{x:r.x+dx,y:r.y+dy,w:r.w,h:r.h})}
  const source=box?.pairLayout?pairChildren(box):box?.treeLayout&&(['root','aside'].includes(box.responsiveLayout.role)||box?.treeThreeNav)?outerOrderNodes(box,physical):stack&&!row&&(box.orderedSectionOrder||box.phoneReadOrder)?localPhoneColumnMembers(physical,box.orderedSectionOrder||box.phoneReadOrder):physical,offers=box?.pairLayout?pairOffers(box):treeOfferedWidths(box,source,inline);
  const nodes=source.map((o,j)=>{
   if(sideBoxes?.has(o))return {o,r:treeSideValues(o,d)};
   const raw=rawResolved(o,d),tree=projectTreeFrame(p,o,raw,d,actualWidth,offers[j])||pairFrame(p,o,raw,d,actualWidth,offers[j]),shape=tree||nativePhoneColumnProjection(p,o,raw,d)||orderedSectionProjectFrame(p,o,raw,d,actualWidth)||responsiveColumnFrame(p,o,raw,d,actualWidth),r=tree||!column?shape||raw:box?.pairLayout?pairLeaf(o,raw,d,box.w):box?.treeThreeNav?treeNavNativeText(o,responsiveColumnItem(o,raw,d,offers[j]??box.w-2*inline),offers[j]??box.w-2*inline,d):box?.phoneNativeColumn?(box.phoneNativeVector&&o.kind==='image'?nativePhoneVectorItem(o,raw,box.w):nativePhoneTextLayout(o,raw,box.w)):responsiveColumnItem(o,shape||raw,d,offers[j]??box.w-2*inline),fixedY=draft?.fixedPartY?.get(o.id);
   return {o,r:fixedY===undefined?r:{...r,y:fixedY,placement:null}}
  }).filter(t=>!t.r.hidden||t.o.kind==='path'&&maskSources.has(t.o.id));
  // Only continue an existing vertical reading order in the same column.
  // Deliberately overlapping layers and the other column are independent.
  if(!stack)nodes.sort((a,b)=>a.r.y-b.r.y);
  const expanded=[];let i=0;
  for(const {o,r} of nodes){
   const windowChildren=sideBoxes?.get(o);
   let x=r.x+dx,y=r.y+dy,w=r.w,h=r.h,following=null;
   if(row){x=cursor;y=box.y+pad;if((box?.treeLayout||box?.pairLayout)&&offers[i]!=null)w=offers[i]}
   else if(stack){
    x=box.x+inline;y=cursor;
    if(windowChildren)w=treeSideWindowWidth(o,d,sidePolicy,box.w-2*inline,side.textWindows.has(o));
    else if(box?.pairLayout&&pairGutterToken(box.pairLayout,d)&&(r.kind==='image'||o.variants?.[d]?.w!=null))w=r.w;
    else if(fitted&&r.kind==='text'&&r.paragraph===true)w=r.w;
    else {const ink=fitted&&measuredFlowCandidate(r)?measuredFlowInk(r):0;w=Math.min(Math.max(w,ink),box.w-2*inline)}
   }
   else for(const prev of expanded){
    if(Math.min(r.x+r.w,prev.r.x+prev.r.w)<=Math.max(r.x,prev.r.x))continue;
    if(r.placement!==undefined){
     if(r.placement?.id===prev.o.id){following={id:prev.o.id,bottom:prev.bottom};y=prev.bottom+r.placement.gap}
     continue
    }
    const before=y;
    if(prev.r.y+prev.r.h<=r.y+.1)y=Math.max(y,r.y+dy+prev.shift);
    // A template caption resized into the following navigation is still an article.
    // Fit that semantic pair only, never infer relationships from arbitrary layers.
    else if(prev.paragraph&&prev.r.y+prev.r.lh<=r.y&&r.link!=null&&
      (prev.r.style==='copy'&&r.style==='cta'||prev.r.role==='body'&&r.role==='button'))
      y=Math.max(y,prev.bottom+Math.round(prev.r.lh*.9));
    if(y>before)following={id:prev.o.id,bottom:prev.bottom}
   }
   const paragraph=r.kind==='text'&&(r.paragraph??(r.role==='body'||r.style==='copy'||(stack&&!r.role&&r.link==null)));
   if(paragraph)h=Math.max(h,paragraphHeight({...r,w,text:draft?.o===o?draft.value:r.text}));
   if(windowChildren){
    // Move the window and its actual children as one. Local coordinates,
    // authored metrics and image appearance never take the column's width.
    const fit=treeSideWindowLayout(o,windowChildren,d,w,sidePolicy,draft);
    h=fit.h;
    for(const {node,v} of fit.rows)view.set(node,{...v,x:x+v.x,y:y+v.y});
   }else if(r.kind==='frame')h=layout(o.id,{...r,x,y,w},x-r.x,y-r.y);
   if(stack){const mainGap=++i<nodes.length&&validStackGap(box.stackGap)?box.stackGap:pad;cursor=row?x+w+mainGap:y+h+mainGap;
    if(row)contentBottom=Math.max(contentBottom,y+h)}
   const shift=y-r.y-dy+h-r.h;
   if(r.placement!==undefined)bottom=Math.max(bottom,y+h);
   if(r.responsiveLayout)bottom=Math.max(bottom,y+h);
   else if(shift>.01||paragraph){
    expanded.push({o,r,shift,paragraph,bottom:y+h});grow=Math.max(grow,shift);contentBottom=Math.max(contentBottom,y+h);
    bottom=Math.max(bottom,y+h)
   }
   view.set(o,{...(windowChildren?r:{}),x,y,w,h,paragraph,following,...(column&&r.kind==='text'?{size:r.size,lh:r.lh}:{}),...(r.phoneNativeColumn?{phoneNativeColumn:true}:{})})
  }
  if(!box)return;
  if(row)return Math.max(box.pairLayout?1:80,contentBottom-box.y+pad);
  if(stack)return Math.max(box.pairLayout?1:80,cursor-box.y);
  // Legacy free boxes keep their old projection. An explicitly entered free
  // height already includes the available space: grow only to real content.
  return box.frameFitH?Math.max(box.h,round(contentBottom-box.y)):box.h+grow
 }
 layout(null,null);
 bottom=Math.max(bottom,nativePhoneProjectOutsideLinks(p,d,view,draft));
 const rule=v1RuleFor(doc,p);
 if(rule&&d<=2){
  const plan=v1Calculate(doc,p,rule,d,actualWidth,draft);
  if(plan.ok){
   const shell=layers.find(n=>n.id===rule.frame),root=plan.nodes[0];
   view.set(shell,{...view.get(shell),...root.box});bottom=Math.max(bottom,root.box.y+root.box.h);
   if(rule.textBranch){
    const block=layers.find(n=>n.id===rule.textBranch.frame),slot=plan.nodes.find(n=>n.id==='draft-text');
    if(block&&slot)view.set(block,{...view.get(block),...slot.box})
   }
   for(const n of plan.nodes.filter(n=>n.kind!=='container')){
    const target=layers.find(o=>o.id===n.id);
    if(target)view.set(target,{...view.get(target),...n.box,...(n.type?{size:n.type.size,lh:n.type.lh,paragraph:n.type.paragraph}:{})});
   }
  }
 }
 const units=d===2&&actualWidth>=320&&orderedUnitsOnPage(p),region=units&&orderedUnitGeometry(doc,p,units.root,units.rule,actualWidth,draft);
 if(region?.data){for(const o of layers)if(region.data.has(o.id))view.set(o,{...view.get(o),...region.data.get(o.id)});bottom=Math.max(bottom,region.bottom)}
 const narrowText=v1NarrowTextGeometry(doc,p,actualWidth,d,view,layers);
 if(narrowText)for(const {o,v} of narrowText){
  view.set(o,{...view.get(o),w:v.w,h:v.h,paragraph:true,...(narrowText.some(n=>n.keepType)?{y:v.y,size:v.size,lh:v.lh,spacing:v.spacing}:{})});bottom=Math.max(bottom,v.y+v.h)
 }
 const plate=d===2&&plateUsedRule(p),itemPlate=plate&&plateGeometry(doc,p,plate,plateTwoStateRule(plate)?actualWidth:width(2),true);
 if(itemPlate){
  for(const [id,v] of itemPlate.data){const o=layers.find(n=>n.id===id);if(o)view.set(o,{...view.get(o),...v})}
  const held=unresolvedPlateRoute(doc,p,plate)?.link;if(held)view.set(held,{...view.get(held),hidden:true});
  bottom=Math.max(bottom,itemPlate.end)
 }
 const blocked=new Set(layers.filter(o=>rawResolved(o,d).hidden).map(o=>o.id));
 for(let i=0;blocked.size&&i<layers.length;i++){
  const n=blocked.size;
  for(const o of layers)if(blocked.has(o.parent)){
   blocked.add(o.id);view.set(o,{...view.get(o),hidden:true})
  }
  if(n===blocked.size)break
 }
 // Editor layers stay independent. In a visitor's view the linked frame
 // owns hit-testing and one descriptive tab stop, not a stack of proxy links.
 const objectMap=new Map(layers.map(o=>[o.id,o]));
 const names=new Map();
 for(const n of layers){
  const v={...rawResolved(n,d),...view.get(n)};
  if(!n.parent||v.link!=null||v.hidden)continue;
  let owner=objectMap.get(n.parent),depth=0;
  while(owner&&depth++<layers.length){
   const a={...rawResolved(owner,d),...view.get(owner)};
   if(a.link!=null&&a.kind==='frame'){
    // Do not turn content intentionally protruding beyond a frame into a dead area.
    if(v.x>=a.x-.2&&v.y>=a.y-.2&&v.x+v.w<=a.x+a.w+.2&&v.y+v.h<=a.y+a.h+.2){
     view.set(n,{...view.get(n),hitOwner:owner.id});
     if(v.kind==='text'&&v.text){const parts=names.get(owner)||[];parts.push(v.text);names.set(owner,parts)}
    }
    break
   }
   owner=objectMap.get(owner.parent)
  }
 }
 for(const [owner,parts] of names)view.set(owner,{...view.get(owner),visitorName:parts.join(' ')});
 const initial=designHeight(p,d);
 extentFor(d,actualWidth).set(p,bottom>initial?Math.ceil(bottom+Math.min(72,width(d)*.06)):0)
}
// The legacy paper projection can treat a non-frame linked decoration as
// a separate reading item. Keep the original projection for untouched pages,
// and preserve a fixed instance only when this paragraph edit proves it split.
function fixedPartParagraphPlan(p,o,value,d){
 const positions=new Map();
 if(bench||master||partEdit||preview||separateBoards()||p!==pg()||o.parent||o.part||o.kind!=='text'||
    value.trim()===''||value===o.text)return positions;
 const text=rawResolved(o,d);
 if(text.hidden||!(text.paragraph??(text.role==='body'||text.style==='copy')))return positions;
 const w=width(d),scene=boardScene(p,d,w),children=new Map();
 const simple=v=>!v.hidden&&!v.locked&&!v.rotation&&v.link==null&&!v.clipPathRef&&!v.tapMotion&&!v.visitorToggle;
 for(const n of scene)if(n.parent){if(!children.has(n.parent))children.set(n.parent,[]);children.get(n.parent).push(n)}
 const families=scene.flatMap(root=>{
  if(root.kind!=='rect'||root.parent||!root.part||partRoot(root)!==root.part||desktopRoot(root,p))return [];
  const r=rawResolved(root,d),leaves=children.get(root.id);
  if(!simple(r)||r.placement!==null||!leaves?.length||leaves.some(n=>{
   const v=rawResolved(n,d);
   return n.part===root.part||partRoot(n)!==root.part||!['rect','circle'].includes(n.kind)||!simple(v)||
    !Number.isFinite(n.variants?.[d]?.y)||children.has(n.id)||(v.placement!==undefined&&v.placement!==null)
  }))return [];
  return [{root,leaves}]
 });
 if(!families.length)return positions;
 const layers=p.layers.map(n=>({...n})),trial={...p,layers},byId=new Map(layers.map(n=>[n.id,n]));
 const fake=byId.get(o.id),view=projectionFor(d,w);
 const collect=()=>new Map(layers.map(n=>[n.id,view.get(n)]));
 composePage(trial,d,undefined,w);const before=collect();
 const textDraft={o:fake,value};
 composePage(trial,d,textDraft,w);const after=collect(),extent=heightFor(trial,d,w);
 const oldBody=before.get(o.id),newBody=after.get(o.id);
 if(!oldBody||!newBody||round(newBody.h)===round(oldBody.h))return positions;
 const sameBox=(a,b)=>a&&b&&['x','y','w','h'].every(k=>round(a[k])===round(b[k]));
 for(const {root,leaves} of families){
  if(!sameBox(before.get(root.id),after.get(root.id)))continue;
  const planned=[];
  for(const n of leaves){
   const a=before.get(n.id),b=after.get(n.id);
   if(!a||!b||a.hidden||b.hidden||['x','w','h'].some(k=>round(a[k])!==round(b[k])))break;
   if(round(a.y)===round(b.y)&&rawResolved(n,d).placement===null){planned.push(null);continue}
   if(round(a.y)===round(b.y)||a.following?.id!==o.id||b.following?.id!==o.id||
      !Number.isFinite(a.y)||Math.abs(a.y)>8000)break;
   planned.push([n.id,round(a.y)])
  }
  if(planned.length!==leaves.length)continue;
  for(const entry of planned)if(entry)positions.set(...entry)
 }
 if(!positions.size)return positions;
 composePage(trial,d,{...textDraft,fixedPartY:positions},w);
 if(heightFor(trial,d,w)!==extent||layers.some(n=>{
  const actual=view.get(n);
  return positions.has(n.id)?!sameBox(before.get(n.id),actual):JSON.stringify(actual)!==JSON.stringify(after.get(n.id))
 }))positions.clear();
 return positions
}
function preserveFixedPartsForText(p,o,value){
 const plans=[0,1,2,3].map(d=>[d,fixedPartParagraphPlan(p,o,value,d)]);
 for(const [d,positions] of plans){
  if(!positions.size)continue;
  for(const n of p.layers)if(positions.has(n.id))Object.assign(n.variants[d],{y:positions.get(n.id),placement:null})
 }
}
function composeActive(){
 for(const d of compare?duo:[dev])composePage(pg(),d)
}
const sharedCutSimple=v=>!!v&&v.kind==='text'&&v.pointFit===true&&!v.paragraph&&!v.hidden&&!v.hitOwner&&v.opacity===100&&
 !v.rotation&&!v.clipPathRef&&(!v.mask||v.mask==='none')&&v.link==null&&!v.shadow&&!v.stroke&&!v.motion&&!v.tapMotion&&!v.visitorToggle&&
 !paintList(v).some(l=>l.enabled);
const sharedCutText=s=>typeof s==='string'&&s.trim()&&s.length<=400&&!/[\r\n\t]/.test(s);
function measureCrossScreenBand(page,o,d,verify=false){
 const scene=boardScene(page,d);
 if(!scene.includes(o)||visitorDevice(page,width(d))!==d)return null;
 composePage(page,d);
 const v=resolved(o,d),str=String(v.text??'').trimEnd(),ww=width(d);
 if(!sharedCutText(str)||!sharedCutSimple(v)||
 ![v.x,v.y,v.w,v.h].every(Number.isFinite)||v.y<0||v.y+v.h>heightFor(page,d)+.5||v.x<0||v.x>=ww-2)return null;
 if(!document.fonts.check((v.italic?'italic':'normal')+' '+(v.weight||400)+' '+(v.size||16)+'px '+cssFont(v.font)))return null;
 const trimmed=pointGeometry({...v,text:str}),right=v.x+trimmed.w;
 const query={x:v.x,y:v.y,right,edge:ww,h:v.h,fit:right<=ww+.5,over:right>ww+2,body:str};
 if(!query.over||!verify)return query;
 const linkPlan=tapPlan(page,d);
 if(linkPlan.visibility.targets.get(o.id)?.initial==='hidden')return null;
 const here=scene.indexOf(o),near={x:ww-12,r:ww,b:v.y+v.h,y:v.y};
 // Overlays and more complex situations belong in real Visitor Preview.
 if(scene.slice(here+1).some(n=>{
  const q=resolved(n,d);
  if(q.hidden||q.opacity===0||linkPlan.visibility.targets.get(n.id)?.initial==='hidden')return false;
  const box=openingPotentialBox(q);return box&&openingIntersect(near,box)
 }))return null;
 const ruler=document.createElement('div');ruler.style.cssText=styleOf(v)+';visibility:hidden;pointer-events:none;position:fixed;top:0;left:0;transform:none;white-space:pre;display:block;contain:layout style;';ruler.textContent=str;document.body.append(ruler);
 try{
  const chars=[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(str)];const node=ruler.firstChild;
  const a=document.createRange(),last=chars.findLast(g=>/[\p{L}\p{N}\p{S}\p{P}]/u.test(g.segment));if(!node||!last)return {...query,confirmed:false};
  a.selectNodeContents(node);const entire=a.getBoundingClientRect(),box=ruler.getBoundingClientRect();a.setStart(node,last.index);a.setEnd(node,last.index+last.segment.length);
  const tail=a.getBoundingClientRect();return {...query,glyphEnds:v.x+entire.right-box.left,terminalLeft:v.x+tail.left-box.left,
   confirmed:tail.width>1&&v.x+tail.left-box.left>=ww+.5&&v.x+entire.left-box.left<ww-2}
 }finally{ruler.remove()}
}
let crossDeviceTextNotice=null;
function crossDeviceTextBefore(o,page,next){
 if(bench||partEdit||master||compare||preview||separateBoards()||!doc||o.parent||o.part||o.staticBoard!=null||
    ![0,1,2].includes(dev)||sel.length!==1||one()!==o||page.layers.length>240||
    document.fonts?.status!=='loaded'||typeof Intl.Segmenter!=='function'||!sharedCutText(next.trimEnd()))return null;
 const wanted=[];
 for(const d of [0,1,2]){
  if(d===dev)continue;
  const r=rawResolved(o,d);
  if(!sharedCutSimple(r)||r.x<0||r.x>=width(d)-2||r.x+pointGeometry({...r,text:next.trimEnd()}).w<=width(d)+2)continue;
  const before=measureCrossScreenBand(page,o,d);
  if(before?.fit)wanted.push({d,before})
 }
 return wanted.length?{owner:doc,page,o,wanted}:null
}
function rememberCrossDeviceText(job){
 crossDeviceTextNotice=null;
 if(!job||job.owner!==doc||job.page!==pg()||one()!==job.o)return;
 const issues=[];
 for(const {d,before} of job.wanted){
  const now=measureCrossScreenBand(job.page,job.o,d,true);
  if(now?.confirmed&&before.body!==now.body)issues.push(d)
 }
 if(issues.length)crossDeviceTextNotice={owner:doc,page:job.page,o:job.o,rev,issues}
}
function currentCrossDeviceTextNotice(){
 const j=crossDeviceTextNotice;
 if(!j)return null;
 const stillHere=!!doc&&j.owner===doc&&j.page===pg()&&j.rev===rev;
 const ownsSelection=stillHere&&(sel.length===1&&j.o===one()||!sel.length&&j.paperCommit&&j.page.layers.includes(j.o));
 if(!ownsSelection){crossDeviceTextNotice=null;return null}
 return !bench&&!partEdit&&!master&&!preview?j:null
}
// Only the pointer interaction that just confirmed this same text may deselect without losing its notice.
function allowCrossDevicePaperCommit(job){
 const current=currentCrossDeviceTextNotice();
 if(job&&job===current)job.paperCommit=true;
 else if(current?.paperCommit)crossDeviceTextNotice=null
}
function syncCrossDeviceTextMarks(){
 const j=currentCrossDeviceTextNotice();
 for(const d of [0,1,2]){
  const b=$('.top .viewport button[data-a="dev:'+d+'"]');if(!b)continue;
  const warned=j?.issues.includes(d)||false;
  if(!warned&&!b.hasAttribute('data-new-text-cut'))continue;
  b.toggleAttribute('data-new-text-cut',warned);
  const name=deviceNames[d]+(warned?' · 新文字超出页面，查看此层':'');
  b.title=name;b.setAttribute('aria-label',name)
 }
}

function liveParagraph(el,o){
 const view=resolved(o);
 if(!view.paragraph){
  if(view.pointFit)livePointBounds(el,view);
  return
 }
 const value=draftValue(el);
 composePage(pg(),dev,{o,value,fixedPartY:fixedPartParagraphPlan(pg(),o,value,dev)});
 for(const node of $$('#board [data-obj]')){
  const target=sceneItems().find(t=>t.id===node.dataset.obj);if(!target)continue;
  const v=resolved(target);node.style.top=v.y+'px';node.style.height=v.h+'px'
 }
 const rect=$('#board .bbox');if(rect)rect.style.height=resolved(o).h+'px'
}

// Chromium may insert an empty line as a DIV with a placeholder BR.
// Reading innerText counts the placeholder as another intentional line.
function draftValue(el){
 function plain(n){
  if(n.nodeType===3)return n.data;
  if(n.nodeName==='BR')return '\n';
  if(n.childNodes.length===1&&n.firstChild.nodeName==='BR')return '';
  let s='',block=false;
  for(const child of n.childNodes){
   const next=child.nodeName==='DIV'||child.nodeName==='P';
   if(child.previousSibling&&(next||block))s+='\n';
   s+=plain(child);block=next
  }
  return s
 }
 return plain(el).replace(/\n$/,'')
}
function isLooseText(o,v){return o.kind==='text'&&sel.length===1&&!o.ratio&&!o.role&&v.link==null&&o.style!=='copy'}


// Only a person's explicit current-device transition may opt an ordinary stack into measured legacy/auto text.
function measuredFlowCandidate(v){
 return v.kind==='text'&&!v.role&&!v.style&&!v.part&&v.link==null&&!v.ratio&&v.paragraph!==true&&
   (v.pointFit===true||v.paragraph==null)
}
const measuredFlowInk=v=>pointGeometry({...v,pointFit:true,paragraph:false}).w;
function planMeasuredVertical(o){
 const d=dev,p=pg();
 if(![0,1,2].includes(d)||o.parent||o.part||o.style||!o.contentFrame)return null;
 const children=p.layers.filter(n=>n.parent===o.id&&!rawResolved(n,d).hidden);
 if(!children.length||children.length>50||children.some(n=>{
  const v=rawResolved(n,d);
  return v.kind!=='text'||v.part||v.style||v.role||v.link!=null||v.ratio||v.locked||v.rotation||v.stroke||v.shadow||
   v.motion||v.tapMotion||v.visitorToggle||v.clipPathRef||paintList(v).some(q=>q.enabled)||p.layers.some(q=>q.parent===n.id)
 }))return null;
 if(document.fonts?.status==='loading')return {reason:'字体还在载入，请稍后再试垂直排布。'};
 const measured=children.some(n=>measuredFlowCandidate(rawResolved(n,d))),ids=new Set(children.map(n=>n.id));
 const trial={...p,layers:p.layers.map(n=>({...n}))},f=trial.layers.find(n=>n.id===o.id);
 function sample(){
  composePage(trial,d);
  return {height:heightFor(trial,d),frame:resolved(f,d),boxes:new Map(trial.layers.map(n=>[n.id,resolved(n,d)]))}
 }
 const old=sample(),q={...f.variants?.[d]};f.variants={...f.variants,[d]:q};
 if(hasFrameAxis(o))q.frameAxis='column';else q.flow=true;
 if(measured)q.flowMeasuredText=true;
 const next=sample(),inner=next.frame.w-2*frameFlowPadding(next.frame.w);
 if(!Number.isFinite(inner)||inner<=0)return {reason:'画框没有可用于正文的内宽。'};
 const overFixed=children.some(n=>{
  const v=rawResolved(n,d);return v.paragraph===true&&v.w>inner+.05
 });
 if(overFixed)return {reason:'现有固定行宽放不进画框，未改变排列。'};
 if(children.some(n=>{
  const v=rawResolved(n,d);return (v.paragraph===false||v.pointFit===true)&&v.paragraph!==true&&measuredFlowInk(v)>inner+.05
 }))return {reason:'原有单行文字放不进画框，未改变排列。'};
 const interactive=trial.layers.filter(n=>n.id!==f.id&&!ids.has(n.id)&&next.boxes.get(n.id).link!=null&&!next.boxes.get(n.id).hidden);
 const position=r=>['x','y','w','h','link','hidden','rotation'].map(k=>r[k]);
 const overlap=(r,c)=>Math.max(0,Math.min(r.x+r.w,c.x+c.w)-Math.max(r.x,c.x))*Math.max(0,Math.min(r.y+r.h,c.y+c.h)-Math.max(r.y,c.y));
 for(const link of interactive){
  const t=next.boxes.get(link.id),before=old.boxes.get(link.id);
  if(!sameField(position(t),position(before)))return {reason:'新排布会移动独立链接入口，未改变排列。'};
  // Native links use this projected rectangle as the click region; rotate its conservative bounds if needed.
  const rad=(t.rotation||0)*Math.PI/180,c=Math.abs(Math.cos(rad)),s=Math.abs(Math.sin(rad)),w=t.w*c+t.h*s,hh=t.w*s+t.h*c;
  const clickBox={x:t.x+(t.w-w)/2,y:t.y+(t.h-hh)/2,w,h:hh};
  if(children.some(n=>overlap(bodyInsetRect(next.boxes.get(n.id)),clickBox)>overlap(bodyInsetRect(old.boxes.get(n.id)),clickBox)+.1))
   return {reason:'新排布会盖住独立链接入口，未改变排列。'}
 }
 const out=children.some(n=>{
  const r=next.boxes.get(n.id),b=bodyInsetRect(r);
  return b.x<-.05||b.y<-.05||b.x+b.w>width(d)+.05||b.y+b.h>next.height+.05
 });
 if(out)return {reason:'新排布会超出画纸，未改变排列。'};
 return {measured}
}


// Temporary authoring plans bridge native project IDs and the existing browser
// font measurers. This function never hydrates a plan into WCP or swaps global
// editor state; ordinary composePage/preview/website entry points are untouched.
function planAuthoringPage(project,page,request,inProgress){
 const fail=responsiveLayoutPlan.problem;
 if(!project?.pages?.includes(page)||!page.layers||
    project===doc&&request?.owner?.revision!==rev)return fail('stale-draft');
 const nativeKeys=new Set('id kind x y w h r opacity rotation color text size weight lh spacing font align placement pointFit paragraph underline italic link fit name focus focusY source variants hidden parent'.split(' '));
 const overrideKeys=new Set('x y w h r opacity rotation color size weight lh spacing font align placement pointFit paragraph underline italic fit focus focusY hidden'.split(' '));
 const inVirtualGroup=new Set((page.groups||[]).flatMap(g=>g.members||[]));
 const incoming=new Set(),photoSources=new Set((project.photoLinks||[]).flatMap(list=>Array.isArray(list)?list:[]).filter(x=>x.page===page.id).map(x=>x.layer));
 for(const o of page.layers)for(const v of [o,...Object.values(o.variants||{})]){
  for(const key of [v?.placement?.id,v?.clipPathRef?.id,v?.tapMotion?.target,...(v?.visitorToggle?.targets||[])])if(typeof key==='string')incoming.add(key)
 }
 // Native bytes only. Preserve bundled PNG identity, and take other static
 // raster types from the same validated descriptor used by local export.
 const rasterSource=o=>{
  if(o.kind!=='image'||typeof o.source!=='string')return null;
  const bytes=Object.hasOwn(bundled,o.source)?bundled[o.source]:o.source;
  if(typeof bytes!=='string')return null;
  if(/^data:image\/png;base64,[a-z0-9+/]+=*$/i.test(bytes))return bytes;
  return bytes===o.source&&treeTargetRaster(o)?bytes:null
 };
 const requestedFrame=request?.draft?.sourceFrame,textFrame=request?.draft?.sourceTextFrame;
 const frame=requestedFrame&&page.layers.find(o=>o.id===requestedFrame);
 if(requestedFrame&&(!frame||frame.parent||!frame.contentFrame||!treeNative(frame,true)||frame.locked||inVirtualGroup.has(frame.id)||incoming.has(frame.id)))return fail('unsupported-frame',requestedFrame);
 const existing=textFrame&&frame&&editorialExistingFamily(page,frame,project);
 if(textFrame&&(!existing?.ok||existing.textFrame.id!==textFrame))return fail('unsupported-frame',textFrame);
 const composed=project.schema===frameAxisSchema&&project.frameAxisBase==='webcraft-study-1'||hasV1LayoutSchema(project)&&v1ComposedPhoneBase(project);
  const noPaint=(k,v)=>composed&&(k==='stroke'&&v===0||k==='bg'&&v==='transparent'||k==='edge'&&typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v));
  const supported=o=>(frame?o.parent===frame.id||!!existing&&existing.textFrame.id===o.parent:!o.parent)&&!inVirtualGroup.has(o.id)&&!incoming.has(o.id)&&!photoSources.has(o.id)&&
  Object.keys(o).every(k=>nativeKeys.has(k)||noPaint(k,o[k]))&&
  [o,...Object.values(o.variants||{})].every(v=>v&&!v.hidden&&!v.rotation&&!v.placement?.id)&&
  Object.entries(o.variants||{}).every(([i,v])=>/^[012]$/.test(i)&&v&&!Array.isArray(v)&&Object.keys(v).every(k=>overrideKeys.has(k)))&&
  (o.kind==='text'||o.kind==='image'&&o.link==null&&rasterSource(o)&&
   [o,...Object.values(o.variants||{})].every(v=>!v.fit||['cover','contain'].includes(v.fit)));
 const layers=page.layers.map((o,z)=>{
  const {variants,...native}=o;if(inProgress?.o===o&&typeof inProgress.value==='string'&&inProgress.value.trim())native.text=inProgress.value;
  return {id:o.id,z,eligible:supported(o),native:o.kind==='image'?{...native,source:rasterSource(o),sourceRef:o.source}:native,variants};
 });
 return responsiveLayoutPlan.calculate({projectId:project.id,pageId:page.id,pageIds:project.pages.map(p=>p.id),layers},request,{
  paragraph:v=>paragraphHeight({...v,kind:'text'}),
  point:v=>pointGeometry({...v,kind:'text',paragraph:false,pointFit:true})
 })
}
