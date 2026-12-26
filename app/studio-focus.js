

// Optional native sample. No service or database write on home load.
let editionRequest,editionDoc;
function loadEditionSample(){return null}
function editionCard(p){
 return '<div class="cards studioFeature"><article class="card"><button data-a="openEdition">'+studioCover(p)+
  '<div class="caption"><small>FOLD　 /　 BOOK FAIR</small><strong>'+esc(p.name)+'</strong><small>两页展览网站 · 桌面、平板与手机</small><span>打开可编辑副本 '+I('arrow-up-right',15)+'</span></div></button></article></div>'
}
let sampleCategory='all',sampleSearchQuery='';
const sampleMetaMap={
 'tpl-cargo-lookbook-v1':['CARGO　 /　 FULL-BLEED EDITORIAL','全幅平面画报作品集 · 首屏随滚缩放 / 跑马灯 / 跟手光点','editorial','cargo 画报 极简 平面 作品集 摄影'],
 'tpl-bento-studio-v1':['BENTO　 /　 FRAMER MODERN PORTFOLIO','现代网格作品集 · 极简 Bento 卡片 / 简历 / 案例网格 / 高级留白','modern','bento 现代 作品集 framer 极简 个人站 卡片'],
 'tpl-aurora-noir-v1':['AURORA NOIR　 /　 SPACEHEY AERO DARK','黑曜石烟熏玻璃个人站（无复古 OS CSS）· 星海翡翠极光 / 兴趣表 / 展品墙','editorial','暗黑 极光 玻璃 aurora dark spacehey 黑色'],
 'tpl-navi-angel-v1':['NAVI ANGEL　 /　 Y2K PEARL HARDWARE','Y2K 珍珠白硬件雕塑三栏站 · 浮雕白壳 / 3D 银珠 / PictoChat 气泡 / LCD','aero','白色 y2k 珍珠白 硬件 navi unicodeangel 晴空'],
 'tpl-win7-aero-v1':['WIN7 PORTAL　 /　 7.CSS · TRANSLUCENT AERO','正版 7.css 真透光毛玻璃门户 · 公告栏 / 13 篇滚动文章 / 4 条绿进度条','retro','win7 7.css 极光 毛玻璃 透明 复古 aero'],
 'tpl-win98-archive-v1':['WIN98 BUNKER　 /　 98.CSS · OVERLAPPING SITE','正版 98.css 无任务栏重叠小站 · 7 枚小窗 / AIM 好友 / 唱盘 / 投票','retro','win98 98.css 复古 重叠 像素 neocities'],
 'tpl-winxp-luna-v1':['WINXP LUNA　 /　 XP.CSS · BLISS PORTAL','正版 XP.css 无任务栏晴空个人志 · 7 枚小组件 / 音乐盒 / 小调查 / 双进度条','retro','winxp xp.css 蓝天 绿野 复古 2003'],
 'tpl-mac-classic-v1':['MAC OS 7　 /　 SYSTEM.CSS · 1-BIT ARCHIVE','正版 system.css 1-Bit 经典黑白志 · 6 枚重叠小窗 / 作品目录 / Happy Mac','retro','mac macos system.css 黑白 1bit 苹果 复古'],
 'tpl-macos-aqua-v1':['MAC OS X　 /　 AQUA · TIGER GLASS PORTAL','经典 Mac OS X 10.4 Aqua 玻璃个人站 · 红黄绿晶球 / 细条纹 / 拉丝金属','retro','macos mac os x aqua 10 tiger 苹果 玻璃 复古'],
 'tpl-shiro-paper-v1':['SHIRO　 /　 PAPER SPINE · MINIMAL INDEX','纸上个人目录 · 居中窄栏阅读脊与细线作品表','modern','极简 纸面 目录 作品集'],
 'tpl-kinetic-editorial-v1':['KINETIC 09　 /　 SWISS BRUTALIST · RELLAX','先锋大字报建筑展刊 · 粗野混凝土实拍与遮罩视差','editorial','建筑 先锋 大字报 视差'],
 'tpl-modern-portfolio-v1':['MODERN　 /　 EDITORIAL PORTFOLIO','3 页联动现代个人作品集 · 首页网格 / 项目详情 / 关于联系','modern','现代 作品集 个人站']
};
function sampleMetaFor(p){
 return sampleMetaMap[p?.id]||['SORA　 /　 FRUTIGER AERO','三端响应晴空玻璃网站 · 桌面、平板与手机','aero','sora 晴空 玻璃 aero 蓝色 y2k'];
}
function aeroFeatureCard(p,index=0){
 const meta=sampleMetaFor(p);
 return '<article class="card"><div class="cardHit" role="button" tabindex="0" data-a="sample:'+index+'">'+studioCover(p)+
  '<div class="caption"><small>'+meta[0]+'</small><strong>'+esc(p.name)+'</strong><small>'+meta[1]+'</small><span>打开可编辑副本 '+I('arrow-up-right',15)+'</span></div></div></article>'
}
function filteredSampleEntries(list){
 const q=sampleSearchQuery.trim().toLowerCase();
 return list.map((p,i)=>({p,i,meta:sampleMetaFor(p)})).filter(({p,meta})=>{
  if(sampleCategory!=='all'&&meta[2]!==sampleCategory)return false;
  if(!q)return true;
  const hay=(p.name+' '+meta[0]+' '+meta[1]+' '+meta[3]+' '+(p.siteDescription||'')+' '+(p.cssKits||[]).join(' ')).toLowerCase();
  return q.split(/\s+/).every(tok=>hay.includes(tok));
 });
}
function renderSampleCardsMarkup(list){
 const shown=filteredSampleEntries(list);
 if(!shown.length)return '<div class="sampleEmpty">没有找到匹配的示例模板，换个关键词或切回「全部」试试。</div>';
 return '<div class="cards studioFeature'+(shown.length>1?' dualFeature':'')+'">'+shown.map(({p,i})=>aeroFeatureCard(p,i)).join('')+'</div>';
}
function refreshSampleGridOnly(){
 const host=$('#sampleGridHost');if(!host)return;
 host.innerHTML=renderSampleCardsMarkup(samples);
 fitThumb();
}
function featuredSamplesGrid(list){
 const indexed=list.map((p,i)=>({p,i,cat:sampleMetaFor(p)[2]}));
 const countOf=c=>c==='all'?indexed.length:indexed.filter(x=>x.cat===c).length;
 const cats=[
  ['all','全部 ('+countOf('all')+')'],
  ['aero','晴空・Y2K ('+countOf('aero')+')'],
  ['editorial','暗黑・画报 ('+countOf('editorial')+')'],
  ['modern','现代极简 ('+countOf('modern')+')'],
  ['retro','复古系统 CSS ('+countOf('retro')+')']
 ].filter(([id])=>id==='all'||countOf(id)>0);
 const toolbar='<div class="sampleToolbar">'+
  '<div class="sampleFilterRow" role="tablist" aria-label="设计示例分类">'+cats.map(([id,lbl])=>`<button type="button" role="tab" aria-selected="${sampleCategory===id}" class="${sampleCategory===id?'on':''}" data-a="sampleCat:${id}">${lbl}</button>`).join('')+'</div>'+
  '<label class="sampleSearchBox">'+I('search',14)+'<input id="sampleSearchInput" type="search" value="'+esc(sampleSearchQuery)+'" placeholder="搜索模板风格（如 Mac / 98 / Cargo / 玻璃）…" aria-label="搜索设计示例"></label>'+
  '</div>';
 return toolbar+'<div id="sampleGridHost">'+renderSampleCardsMarkup(list)+'</div>';
}
// The most recent responsive project is recognizable even before reopening it.
// Both surfaces are rendered from native layers, clipped to their first viewport.
function hasPhoneDesign(p){
 return !isLegacyProject(p)&&!separateBoards(p)&&p.pages?.[0]?.layers.some(o=>Object.keys(o.variants?.[2]||{}).length)
}
function studioCover(p){
 const old=doc;doc=p;
 try{
  const page=p.pages[0],scopeCls=typeof projectCssScopeClasses==='function'?projectCssScopeClasses(p):'';
  const panels=[0,2].map(d=>{
   composePage(page,d);
   const html='<div class="mini'+scopeCls+'" inert aria-hidden="true" style="background:'+esc(pageBackground(page,asset,d))+';width:'+width(d)+'px;height:'+Math.min(heightFor(page,d),lens(d).h)+'px">'+pageArt(page,d)+'</div>';
   return div('studioDevice',html)
  });
  return div('thumb studioCover',panels.join(''))
 }finally{doc=old}
}
function studioLayerMark(o,v,children){
 if(o.part&&partRoot(o)===o.part||!['circle','rect','frame'].includes(o.kind))return layerSign(o,v);
 if(o.kind==='frame'&&!children?.length)return layerSign(o,v);
 const chip=(n,style)=>{
  const coat=paintList(n).find(l=>l.enabled&&['linear','fill','radial'].includes(l.type));
  const bg=esc(coat?paintColor(coat):n.color);
  return '<i style="'+style+';background:'+bg+';transform:rotate('+Number(n.rotation||0)+'deg);border-radius:'+(n.kind==='circle'?'50%':'1px')+'"></i>'
 };
 if(children?.length&&v.w>0&&v.h>0){
  const pieces=children.slice(0,60).reverse().map(n=>resolved(n)).filter(n=>!n.hidden&&['rect','circle','text'].includes(n.kind));
  if(pieces.length)return '<i class="studioGlyph groupGlyph" aria-hidden="true">'+pieces.map(n=>chip(n,'left:'+100*(n.x-v.x)/v.w+'%;top:'+100*(n.y-v.y)/v.h+'%;width:'+100*n.w/v.w+'%;height:'+100*n.h/v.h+'%')).join('')+'</i>'
 }
 const s=16/Math.max(1,v.w,v.h),w=Math.max(2,s*v.w),h=Math.max(2,s*v.h);
 return '<i class="studioGlyph" aria-hidden="true">'+chip(v,'width:'+w+'px;height:'+h+'px;left:'+(18-w)/2+'px;top:'+(18-h)/2+'px')+'</i>'
}
let linkedHover;
function endLinkedHover(){
 if(linkedHover)linkedHover.classList.remove('overArtwork');
 linkedHover=null
}
document.addEventListener('pointerover',e=>{
 const hit=e.target.closest('#board [data-obj]');
 if(!hit||!doc||preview||editing||tool!=='select'||e.buttons)return;
 const row=$('#left .treeRow[data-layer="'+CSS.escape(hit.dataset.obj)+'"]');
 if(!row||row===linkedHover)return;
 endLinkedHover();linkedHover=row;row.classList.add('overArtwork')
});
document.addEventListener('pointerout',e=>{if(linkedHover&&e.target.closest('#board [data-obj]'))endLinkedHover()});

// Scope is changed only in the existing toolbar. This badge describes the
// selected object's saved differences; it never changes the current scope.
const deviceFields=[
 ['size','字号与行距',['size','lh']],['spacing','字距'],['font','字体'],['weight','字重'],['color','填充颜色'],['opacity','不透明度'],
 ['stroke','描边',['stroke','edge']],['paints','外观层'],['r','圆角'],['rotation','旋转'],['align','对齐'],
 ['bg','文字框底色'],['blend','混合模式'],['shadow','投影',['shadow','ink','dx','dy','blur']],['hoverFx','悬停与按下'],
 ['x','横向位置'],['y','纵向位置',['y','placement']],['w','宽度与换行',['w','paragraph','pointFit']],['h','高度']
];
function localGroups(o){
 const q=o.variants?.[dev]||{};
 return deviceFields.flatMap(([id,label,fields=[id]])=>{
  if(!fields.some(k=>Object.hasOwn(q,k)))return [];
  if(figureContainsLayer(o)&&['w','h','x','y','rotation'].includes(id))return [];
  // Linked children and auto layout have specialised geometric restore paths.
  if(['x','y','w','h'].includes(id)&&(o.part||o.parent||o.kind==='frame'||o.kind==='path'||o.ratio||o.placement?.id||q.placement?.id||o.style||o.role))return [];
  return [{id,label,fields}]
 })
}
function deviceOrigin(o){
 if(bench||master||separateBoards())return '';
 return B('overrides',devices[dev],deviceNames[dev]+'单独','studioOrigin','查看'+deviceNames[dev]+'单独设置')
}
function showDeviceOrigins(el){
 const o=one();if(!o||master||bench||o.locked||separateBoards())return;
 const groups=localGroups(o),device=deviceNames[dev];
 const head='<h4>'+device+'单独设置 · '+esc(itemName(o).slice(0,20))+'</h4>';
 const lines=groups.map(g=>menu('resetHere:'+g.id,'rotate-ccw',g.label,'跟随基础')).join('');
 popup(el,head+lines+(lines?'<hr>':'')+menu('resetDevice','refresh-ccw','还原此对象全部'+device+'设置'),true)
}
function resetHere(id){
 const o=one();if(!o||master||bench||o.locked||separateBoards())return;
 const target=localGroups(o).find(g=>g.id===id);if(!target)return;
 change(()=>{
  const q=o.variants[dev];
  for(const key of target.fields)delete q[key];
  if(!Object.keys(q).length)delete o.variants[dev]
 })
}
function paintOrigins(){
 const o=one(),q=o?.variants?.[dev];
 if(!q||sel.length!==1||master||bench||separateBoards())return;
 for(const field of $$('#right [data-val],#right [data-choice],#right [data-a^="color:"],#right .studioLook button')){
  const name=field.dataset.val||field.dataset.choice||(field.dataset.a==='special:look'?'paints':field.dataset.a?.split(':')[1]);
  if(!Object.hasOwn(q,name))continue;
  const mark=field.closest('.pick,.field,button');if(!mark)continue;
  mark.classList.add('studioLocal');mark.title=[mark.title,deviceNames[dev]+'单独设置'].filter(Boolean).join(' · ')
 }
}
function markOccupiedFrames(){
 const frames=$$('#board .structureCue');if(!frames.length)return;
 const parents=new Set(sceneItems().filter(o=>o.parent&&!rawResolved(o).hidden).map(o=>o.parent));
 for(const el of frames)if(parents.has(el.dataset.obj))el.classList.add('occupiedFrame')
}

// Only a self-contained free composition may be resized as one illustration.
// Use the existing group geometry and transaction path. A new device or
// selection resets the temporary choice. The default is always frame resize.
let scaleSubject=null;
function frameKey(){
 const o=one();return o&&o.kind==='frame'&&sel.length===1&&!preview&&!bench&&!master&&scope==='device'?
  JSON.stringify([doc.id,pg().id,dev,o.id]):null
}
function frameScalePlan(){
 const o=one();if(!frameKey()||separateBoards()||o.parent||o.part||o.style||desktopRoot(o)||figureContainsLayer(o))return;
 const root=resolved(o);if(root.rotation||root.flow||root.locked||root.frameFitH||root.w<1||root.h<1)return;
 const members=groupSelection();if(members.length<2)return;
 const data=[];
 for(const node of members){
  const v=rawResolved(node);
  if(node.part||node.style||node.role||v.locked||v.hidden||v.flow||v.placement?.id||v.clipPathRef||v.paragraph||v.hitOwner||v.maskArea||
     node!==o&&(node.parent!==o.id||!['circle','rect','image','text'].includes(v.kind))||
     v.w<=0||v.h<=0||Math.abs(resolved(node).y-v.y)>.1)return;
  data.push({node,v})
 }
 const keys=new Set(members.map(n=>n.id));
 if(items().some(n=>!keys.has(n.id)&&[n,...Object.values(n.variants||{})].some(t=>keys.has(t?.clipPathRef?.id)||keys.has(t?.placement?.id))))return;
 const min=Math.max(.05,...data.map(({v})=>Math.max(.1/v.w,.1/v.h,v.size?4/v.size:0,v.lh?4/v.lh:0)));
 const max=Math.min(8,6000/root.w,6000/root.h,...data.map(({v})=>Math.min(v.size?650/v.size:8,v.lh?1000/v.lh:8)));
 if(min>max)return;
 return {root,data,min,max}
}
function activeFrameScale(){return scaleSubject&&scaleSubject===frameKey()?frameScalePlan():null}
function frameSizeChoice(o){
 if(o.kind!=='frame')return '';
 const plan=frameScalePlan();if(!plan)return '';
 const on=scaleSubject===frameKey();
 return B('scaleContents','',on?'连同内容 ✓':'连同内容','lineMode'+(on?' selected':''),'等比缩放画框与 '+(plan.data.length-1)+' 个子图层 · 仅'+deviceNames[dev],'aria-pressed="'+on+'"')
}
function applyFrameScale(plan,ratio,anchor){
 const k=clamp(ratio,plan.min,plan.max);
 for(const {node,v} of plan.data){
  const q=groupScaleValues(v,anchor,k);
  const paints=paintList(v);
  if(paints.some(l=>['shadow','glow','inner','blur','stroke','contourInner'].includes(l.type))){
   q.paints=paints.map(l=>{
    const p={...l},keys=l.type==='stroke'?['width']:['shadow','inner','glow','blur','contourInner'].includes(l.type)?['x','y','radius','spread']:[];
    for(const key of keys)if(Number.isFinite(p[key]))p[key]=round(p[key]*k);
    return p
   })
  }
  const previous=rawResolved(node);
  for(const [key,val] of Object.entries(q))if(val!==previous[key])write(node,key,val,true)
 }
 return k
}
function startFrameScale(e,h){
 const plan=activeFrameScale();if(!plan)return false;
 const snap=snapshot(),{root:r}=plan,right=h.endsWith('e'),bottom=h.startsWith('s');
 const anchor={x:r.x+(right?0:r.w),y:r.y+(bottom?0:r.h)},start=scale;
 let factor=1;
 gesture(e,(dx,dy,ev)=>{
  const projected=(dx*r.w*(right?1:-1)+dy*r.h*(bottom?1:-1))/(r.w*r.w+r.h*r.h);
  factor=applyFrameScale(plan,1+projected/start,anchor);
  paint();
  const v=resolved(one());measurement(ev,Math.round(factor*100)+'% · '+v.w+' × '+v.h);
  for(const key of ['x','y','w','h']){const t=$('#right [data-val="'+key+'"]');if(t)t.value=v[key]}
 },(m,c)=>{if(m)finishGesture(snap,c||Math.abs(factor-1)<.0001)});
 return true
}

// Shared by the canvas, layout composer, preview and static output. Legacy boxes
// keep their stored dimensions until the designer explicitly chooses auto width.
const pointSizes=new Map();
function pointGeometry(v){
 if(v.kind!=='text'||v.pointFit!==true||v.paragraph)return v;
 const key=JSON.stringify([v.text,v.font,v.size,v.lh,v.weight,v.italic,v.spacing]);
 let size=pointSizes.get(key);
 if(!size){
  const probe=document.createElement('div');
  probe.setAttribute('aria-hidden','true');
  probe.style.cssText=styleOf(v)+';position:fixed;left:0;top:0;display:block;pointer-events:none;visibility:hidden;white-space:pre;transform:none;width:max-content;max-width:none;height:auto;padding:0;border:0;';
  probe.textContent=v.text||' ';
  document.body.append(probe);
  const r=probe.getBoundingClientRect();
  size={w:Math.max(5,Math.ceil(r.width)),h:Math.ceil(r.height)};
  probe.remove();
  if(pointSizes.size>=256)pointSizes.delete(pointSizes.keys().next().value);
  pointSizes.set(key,size)
 }
 return {...v,w:size.w,h:Math.max(v.h||0,size.h)}
}
function livePointBounds(el,v){
 const live=pointGeometry({...v,text:draftValue(el)});
 for(const node of [el,$('#board .bbox')])if(node)Object.assign(node.style,{width:live.w+'px',height:live.h+'px'})
}
function canSetLine(o,v){
 return o?.kind==='text'&&!master&&!separateBoards()&&!o.locked&&!o.role&&!o.ratio&&v.link==null&&o.style!=='copy'
}
function lineControl(o,v){
 if(!canSetLine(o,v))return '';
 const line=orderedSectionPhoneLine(o,v);
 if(line)return scope==='device'&&line.fixed!=null?B('lineMode','','随画框','lineMode','撤去仅手机的固定宽度，保留其他本端设置'):'';
 const fit=v.pointFit&&!v.paragraph;
 return B('lineMode','',fit?'自动行宽':v.paragraph?'固定行宽':'原始宽度','lineMode',fit?'固定当前行宽，超出换行':'让行宽随文字自动伸缩')
}
function lineGrip(o,v){
 const line=orderedSectionPhoneLine(o,v);
 return canSetLine(o,v)&&(!line||scope==='device'&&line.max!=null)?'<b data-handle="me" title="拖动调整行宽，文字自动换行"></b>':''
}

// The first view is an inventory, not an implicit change of editing mode.
let requestedRail='',selectionSubject='';
function studioMaterials(v,inline=false,task=false){
 const layers=paintList(v);
 const scopeName=appearInstancePaintScope(v);
 const glyphWorkflow=textLayerWorkflow(v),title=glyphWorkflow?'图层样式':task?'专业外观':'外观与效果';
 const head=div('jump studioLook'+(inline?' inkHead':''),B('special:look','blend',title+(layers.length?' · '+layers.length:'')+(scopeName?'<small>'+scopeName+'</small>':''),'',(glyphWorkflow?'图层样式':'外观与效果')+(scopeName?'，'+scopeName:''))+I('chevron-right',14));
 const o=one(),canQuick=o&&!o.locked&&!bench&&!master&&!partEdit&&!preview;
 const canShapeQuick=!glyphWorkflow&&canQuick&&['frame','rect','circle','image'].includes(v.kind);
 const canTextQuick=canQuick&&v.kind==='text';
 const quick=canShapeQuick?div('studioQuickFx',[['linear','+ 渐变','添加线性渐变'],['radial','+ 径向','添加径向渐变'],['shadow','+ 投影','添加外投影'],['backdrop','+ 毛玻璃','添加背景模糊（透光毛玻璃）']].map(([k,t,tip])=>B('quickFx:'+k,'',t,'studioQuickBtn',tip)).join('')):
  canTextQuick?div('studioQuickFx cols2',[['textLinear','+ 文字渐变','给字形添加渐变填充'],['textShadow','+ 字形投影','给字形添加外投影']].map(([k,t,tip])=>B('quickFx:'+k,'',t,'studioQuickBtn',tip)).join('')):'';
 if(glyphWorkflow||!layers.length)return head+quick;
 return head+quick+div('studioStack',layers.map((r,i)=>{
  const target=v.kind!=='text'?'':['tone','blur','backdrop'].includes(r.type)?'整体':r.target==='glyph'?'字形':'文字框';
  const name=fxNames[r.type]||'外观';
  const sample='<span class="fxSample" style="background:'+esc(paintColor(r)||'#717171')+'"></span>';
  const filter=['blur','tone','backdrop'].includes(r.type),gradient=['linear','radial'].includes(r.type);
  const chip=filter?'':B((gradient?'studioPaint:':'studioInk:')+i,'',sample,'studioSwatch',(gradient?'编辑':'调整')+target+name+(gradient?'色标':'颜色'));
  const amount=filter||!Number.isFinite(r.alpha)?'':'<label class="studioAmount"><input data-strength="'+i+'" inputmode="decimal" aria-label="'+target+name+'不透明度" value="'+r.alpha+'"><span title="拖动调整不透明度">%</span></label>';
  return div('studioLayer'+(r.enabled?'':' muted'),chip+B('studioPaint:'+i,'',name+'<small>'+target+'</small>','studioName','编辑'+target+name)+amount+ico('toggleLayer:'+i,r.enabled?'eye':'eye-off',(r.enabled?'停用':'启用')+name))
 }).join(''))
}
function studioCommand(a,k,el){
 if(a==='toggleTaskGeometry'){
  const o=one(),host=$('#right .taskInspector');if(!o||!host||!el.isConnected||!host.contains(el))return true;
  if(taskGeometryOpen.has(o.kind))taskGeometryOpen.delete(o.kind);else taskGeometryOpen.add(o.kind);
  render();$('#right [data-a=toggleTaskGeometry]')?.focus({preventScroll:true});return true
 }
 if(a==='openEdition'){if(editionDoc&&!doc)launch(editionDoc);return true}
 if(a==='resetHere'){resetHere(k);return true}
 if(a==='scaleContents'){scaleSubject=scaleSubject===frameKey()?null:frameKey();render();return true}
 if(a==='lineMode'){
  const o=one(),v=o&&inspected(o),line=orderedSectionPhoneLine(o,v);
  if(line){
   if(scope==='device'&&line.fixed!=null)change(()=>{
    const q=o.variants[2];delete q.w;
    if(!Object.keys(q).length){delete o.variants[2];if(!Object.keys(o.variants).length)delete o.variants}
   });
   return true
  }
  if(canSetLine(o,v))change(()=>{
   const fixed=!!v.pointFit&&!v.paragraph;
   write(o,'pointFit',true);write(o,'paragraph',fixed);
   if(fixed)write(o,'w',v.w)
  });
  return true
 }
 if(a==='studioInk'){studioInk(+k,el);return true}
 if(a==='quickFx'){
  const o=one();
  if(!o||o.locked)return true;
  if(o.kind==='text'&&['textLinear','textShadow'].includes(k)){
   if(!proTabs.includes('look'))proTabs=['look'];
   special='look';fold=false;requestedRail='';railAppearanceShown='';fxTarget='glyph';
   if(k==='textLinear'){
    fxIndex=0;
    fxEdit(list=>list.unshift({...newPaint('linear','glyph'),color:'#0b6be8',endColor:'#47c6ff',angle:180,alpha:100}));
    openGradient(true);render();
   }else{
    fxIndex=0;
    fxEdit(list=>list.unshift({...newPaint('shadow','glyph'),color:'#0a3668',alpha:32,x:0,y:2,radius:8}));
    render();
   }
   return true;
  }
  if(!['frame','rect','circle','image'].includes(o.kind)||!['linear','radial','shadow','backdrop'].includes(k))return true;
  if(!proTabs.includes('look'))proTabs=['look'];
  special='look';fold=false;requestedRail='';railAppearanceShown='';
  fxCommands('addFx',k,el);
  return true
 }
 if(a!=='studioPaint')return false;
 const o=one();
 if(!o||o.locked||!paintList(inspected(o))[k])return true;
 railAppearanceDismissed='';requestedRail=railAppearanceKey();
 if(!railAppearanceAvailable()){
  if(!proTabs.includes('look'))proTabs=['look'];
  special='look';fold=false;requestedRail=''
 }
 // Subject changes when entering a rail. Initialise the matching identity first.
 railAppearanceShown=requestedRail;
 currentEffect(inspected(o));fxCommands('fxPick',k,el);
 const body=$('.proBody');
 if(body)body.scrollTop=0;
 $('.fxRow.current button[data-a^="fxPick:"]')?.focus({preventScroll:true});
 return true
}

// Ancestors can be picked without fishing behind a rectangle. Hover does not
// change selection, enter a master or alter the page's stacking order.
function selectionPath(){
 if(sel.length!==1||focusMode||master||separateBoards())return '';
 const stack=[],all=sceneItems();
 let o=one();
 while(o?.parent&&stack.length<all.length){
  o=all.find(t=>t.id===o.parent);
  if(o)stack.unshift(o)
 }
 if(!stack.length){
  // A virtual group is an alternate selection, never a physical parent.
  if(!o||bench||compare||preview||o.parent||o.part||currentVirtualGroup())return '';
  const g=groupContaining(o.id);
  if(!g||g.structure||!virtualGroupCanMove(g)||activeVirtualMembers(g).some(t=>t.parent||t.part))return '';
  const count=g.members.length;
  return div('studioPath',I('chevron-right',12)+B('selectGroup:'+g.id,'',I('layers',13)+'<span>'+esc(g.name)+'</span><small>'+count+'</small>','studioGroupCrumb','选择普通组 · '+g.name+' · '+count+' 个对象'))
 }
 return div('studioPath',stack.slice(-2).map(t=>{
  const name=itemName(t);
  return I('chevron-right',12)+B('select:'+t.id,'',I(kindIcon[t.kind],13)+'<span>'+esc(name)+'</span>','','选择上级 · '+name)
 }).join(''))
}
function showParentCue(e){
 const button=e.target.closest('.studioPath button[data-a^="select:"],.treeRow button[data-a^="select:"]');
 const shaded=e.target.closest('#board [data-wc-shadow-design]>.wcGroupClipInk>.object[data-obj]:not(.selected)');
 if(!button&&!shaded)return;
 const key=button?button.dataset.a.slice(7):shaded.dataset.obj,t=sceneItems().find(t=>t.id===key),board=$('#board');
 if(!t||!board||e.buttons||preview||editing)return;
 clearParentCue();const v=resolved(t),cue=document.createElement('div');if(v.hidden)return;
 cue.className='studioOutline'+(v.kind==='circle'?' round':'');
 Object.assign(cue.style,{left:v.x+'px',top:v.y+'px',width:v.w+'px',height:v.h+'px',transform:'rotate('+v.rotation+'deg)'});
 board.append(cue)
}
function clearParentCue(){ $('#board .studioOutline')?.remove() }
document.addEventListener('pointerover',showParentCue);
document.addEventListener('pointerout',e=>{if(e.target.closest('.studioPath button,.treeRow,#board [data-wc-shadow-design]>.wcGroupClipInk>.object'))clearParentCue()});
document.addEventListener('focusin',showParentCue);
document.addEventListener('focusout',clearParentCue);
function settleSelection(){
 if(scaleSubject&&scaleSubject!==frameKey())scaleSubject=null;
 const key=JSON.stringify([doc.id,pg().id,dev,sel,master,!!bench,special,railAppearanceShown]);
 if(selectionSubject===key)return;
 selectionSubject=key;
 for(const sc of $$('.insBody,.proBody,.studioStack'))sc.scrollTop=0;
 const list=$('#left .layerRows'),row=list?.querySelector('.treeRow.sel');
 if(!row||sel.length!==1)return;
 const r=row.getBoundingClientRect(),b=list.getBoundingClientRect();
 if(r.bottom>b.bottom)list.scrollTop+=r.bottom-b.bottom+5;
 else if(r.top<b.top)list.scrollTop+=r.top-b.top-5
}

// Inline editing uses the same sparse write, undo and picker as the professional
// surface. Drafts affect this canvas only, never the model, export or other views.
let studioDraft=null;
function studioJob(index,field){
 const o=one();if(!o||sel.length!==1||o.locked||preview)return;
 const v=inspected(o),paints=paintList(v),row=paints[index];if(v.hidden||!row)return;
 return {o,page:pg(),owner:doc,rev,dev,scope,master,index,field,paints:clone(paints),initial:row[field]}
}
function studioValid(j){
 return !!j&&doc===j.owner&&one()===j.o&&sel.length===1&&pg()===j.page&&dev===j.dev&&scope===j.scope&&master===j.master&&
  !preview&&rev===j.rev&&!j.o.locked&&JSON.stringify(paintList(inspected(j.o)))===JSON.stringify(j.paints)
}
function studioPreview(v,d,live){
 const draft=studioDraft;
 if(!draft||!live||d!==draft.job.dev||v.id!==draft.job.o.id||!studioValid(draft.job))return v;
 const {index,field,paints}=draft.job,list=clone(paints);
 list[index][field]=draft.value;
 return {...v,paints:list}
}
function studioEdit(j,value,commit=false){
 const valid=studioValid(j);
 if(!commit&&valid&&value!=null){studioDraft={job:j,value};paint();return}
 if(studioDraft?.job===j){studioDraft=null;if(doc===j.owner&&!preview)paint()}
 if(valid&&commit&&value!=null&&value!==j.initial)fxEdit(list=>list[j.index][j.field]=value)
}
function studioInk(index,button){
 const j=studioJob(index,'color');
 if(!j||!globalThis.openEffectPaint)return;
 const target=()=>$('[data-a="studioInk:'+index+'"]');
 globalThis.openEffectPaint({color:j.initial,alphaEnabled:false,title:button.title,subject:itemName(j.o),
  workspace:()=>paintWorkspaceArea($('#right')),focusTarget:()=>one()===j.o?target():null,
  preview:({hex})=>studioEdit(j,hex),cancel:()=>studioEdit(j,null),
  apply:({hex})=>queueMicrotask(()=>studioEdit(j,hex,true))})
}
function readStrength(t){
 const s=t.value.trim().replace(/%$/,'');
 return s&&Number.isFinite(+s)?round(clamp(+s,0,100)):null
}
document.addEventListener('focusin',e=>{
 const t=e.target;if(t.matches('input[data-strength]')){t.job=studioJob(+t.dataset.strength,'alpha');t.select()}
});
document.addEventListener('input',e=>{
 const t=e.target;if(t.job)studioEdit(t.job,readStrength(t))
});
document.addEventListener('keydown',e=>{
 const t=e.target;if(!t.job||!['Enter','Escape','ArrowDown','ArrowUp'].includes(e.key))return;
 e.preventDefault();e.stopImmediatePropagation();
 if(e.key==='Escape')t.value=t.defaultValue;
 if(e.key.startsWith('Arrow')){
  t.value=round(clamp((readStrength(t)??t.job.initial)+(e.key==='ArrowUp'?1:-1)*(e.shiftKey?10:1),0,100));
  studioEdit(t.job,+t.value);return
 }
 t.blur()
},true);
document.addEventListener('focusout',e=>{
 const t=e.target;if(!t.job)return;
 const value=readStrength(t),j=t.job;t.job=null;
 t.value=value??t.defaultValue;studioEdit(j,value,true)
});
document.addEventListener('pointerdown',e=>{
 const handle=e.target.closest('.studioAmount span');if(!handle||e.button!==0)return;
 const input=handle.previousElementSibling,j=studioJob(+input.dataset.strength,'alpha');
 if(!j)return;
 e.preventDefault();
 gesture(e,(dx,dy,ev)=>{
  input.value=round(clamp(j.initial+dx*(ev.shiftKey?5:ev.altKey?.1:1),0,100));
  studioEdit(j,+input.value)
 },(m,c)=>{
  if(c)input.value=input.defaultValue;
  if(m)studioEdit(j,c?null:+input.value,true);
  else input.focus()
 })
});


// A2R: this shell routes to the original inspector and geometry. No document
// state, duplicate edit controls, observers, device commands or paint copies.
let workShellView='object',workShellKey='',workShellDoc='',workShellDrawer='closed';
const workShellSmall=matchMedia('(max-width:1180px)');
function workShellAvailable(trial=currentColumnTrial()){
 return !!doc&&!trial&&!bench&&!master&&!partEdit&&!preview&&!focusMode&&!separateBoards()&&!tour&&variant==='rail'
}
function workShellSubject(){
 const o=one(),v=o&&inspected(o);
 return workShellAvailable()&&o&&sel.length===1&&!o.locked&&!v.hidden&&!currentNestedClipGroup()&&!currentVirtualGroup()&&
  !compareClipReadOnlySource(o)&&['text','image','path','rect','circle','frame','embed'].includes(o.kind)?o:null
}
// Explicit return-to-layout and site repair keep their existing link action and workspace.
function workShellQuickPageLink(o,v){
 return o?.kind==='text'&&!o.part&&!o.style&&!o.role&&!o.own&&!o.local&&!v.hitOwner&&
  !Object.values(o.variants||{}).some(n=>Object.hasOwn(n,'link'))&&writable().includes(o)&&
  !treeLinkFixContext()&&v1AuthorReviewHere()?.issue.kind!=='route';
}
function workShellCurrent(){
 if(!workShellAvailable())return null;
 if(workShellDoc!==doc.id){workShellDoc=doc.id;workShellDrawer='closed';workShellKey=''}
 const o=workShellSubject(),key=o?pg().id+':'+o.id:'';
 if(key!==workShellKey){workShellKey=key;workShellView='object'}
 return {o,view:appearanceTaskActive(o)&&o?'look':o&&treeLinkFixContext()?'reuse':workShellView,drawer:workShellDrawer}
}
function workShellTasks(s){
 if(!s?.o)return '';
 const btn=(key,text,tip)=>'<button type="button" data-work-shell-tab="'+key+'" aria-pressed="'+(s.view===key)+'" title="'+esc(tip)+'">'+text+'</button>';
 return '<nav class="workShellTasks" aria-label="当前对象的工作区">'+
  btn('object','对象','编辑对象内容、填色、排版与变换')+
  btn('look','外观','编辑分层外观、渐变、投影、毛玻璃与蒙版')+
  btn('reuse','交互与复用','设置页面链接、悬停与按下状态、动效与保存复用')+'</nav>'
}
function workShellLayers(s){
 if(!s)return '';
 return '<nav class="workShellLayers" aria-label="图层窗"><button type="button" data-work-shell-layer="toggle" aria-expanded="'+
   (s.drawer!=='closed')+'" aria-controls="left" aria-label="图层" title="展开／收起图层，不移动画布">'+I('layers',16)+'<span>图层</span></button>'+
   '<button type="button" data-work-shell-layer="pin" aria-pressed="'+(s.drawer==='pinned')+'" aria-label="'+
   (s.drawer==='pinned'?'解除固定图层窗':'固定图层窗')+'" title="固定仅覆盖边缘，不改变画布宽度">'+I(s.drawer==='pinned'?'lock':'lock-open',16)+'</button></nav>'
}
function workShellDrawerView(mode){
 const host=$('.editor.workShellBase'),controls=host?.querySelector('.workShellLayers');
 if(!host||!controls||!workShellSmall.matches)return;
 workShellDrawer=mode;host.dataset.workShellDrawer=mode;
 controls.querySelector('[data-work-shell-layer="toggle"]').setAttribute('aria-expanded',String(mode!=='closed'));
 const pin=controls.querySelector('[data-work-shell-layer="pin"]');
 pin.innerHTML=I(mode==='pinned'?'lock':'lock-open',16);pin.setAttribute('aria-pressed',String(mode==='pinned'));pin.setAttribute('aria-label',mode==='pinned'?'解除固定图层窗':'固定图层窗');
}
function workShellAction(key){
 const here=workShellSubject(),root=$('#right');
 if(!here||!root||editing||pathEditing||modal.open)return;
 if(key==='look'){
  workShellView='look';
  if(!proTabs.includes('look'))proTabs=['look'];
  special='look';fold=false;requestedRail='';railAppearanceShown='';
  render();
  $('#right [data-work-shell-tab="look"]')?.focus({preventScroll:true});
  return;
 }
 workShellView=key;
 special='';railAppearanceShown='';railAppearanceDismissed='';
 openDetail=(key==='reuse'?'motion':'');
 render();
 $('#right [data-work-shell-tab="'+key+'"]')?.focus({preventScroll:true})
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-work-shell-tab],button[data-work-shell-layer]');
 if(!b||!b.closest('.editor.workShellBase')||b.disabled)return;
 if(b.dataset.workShellTab)workShellAction(b.dataset.workShellTab);
 else if(workShellSmall.matches&&!modal.open){
  if(b.dataset.workShellLayer==='toggle')workShellDrawerView(workShellDrawer==='closed'?'peek':'closed');
  else if(workShellDrawer!=='closed')workShellDrawerView(workShellDrawer==='pinned'?'peek':'pinned')
 }
});
document.addEventListener('pointerdown',e=>{
 const handle=e.target.closest('.editor.workShellBase .workShellLayers button');
 const input=document.activeElement;
 if(handle&&e.button===0&&workShellSmall.matches&&!modal.open&&
    input?.matches('input,textarea,select,[contenteditable]:not([contenteditable=false])')&&
    input.closest('.editor.workShellBase :is(.stage,#right,.pro.floating)')){
  // A deliberate drawer click is not an implicit commit of the active draft.
  e.preventDefault();return
 }
 if(workShellDrawer!=='peek'||!workShellSmall.matches||e.button!==0||modal.open||!e.target.closest('.editor.workShellBase .stage')||
    e.target.closest('.toolstrip,.stageTop,.inlineTextActions,.shine'))return;
 requestAnimationFrame(()=>{if(workShellDrawer==='peek')workShellDrawerView('closed')})
});
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||workShellDrawer!=='peek'||!workShellSmall.matches||modal.open||!pop.hidden||
    !e.target.closest?.('.editor.workShellBase .workShellLayers'))return;
 e.preventDefault();e.stopImmediatePropagation();workShellDrawerView('closed');
 $('.workShellLayers [data-work-shell-layer="toggle"]')?.focus({preventScroll:true})
},true);
