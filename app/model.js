'use strict';
const $=(q,r=document)=>r.querySelector(q), $$=(q,r=document)=>Array.from(r.querySelectorAll(q)), app=$('#app'), pop=$('#popup'), modal=$('#modal');
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;'), clone=structuredClone, id=()=>crypto.randomUUID(), round=n=>Math.round(n*10)/10, clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const I=(n,z=16)=>`<svg width="${z}" height="${z}" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[n]||icons.square}</svg>`;
const mark=`<svg width="32" height="28" viewBox="0 0 36 28" aria-hidden="true"><path fill="currentColor" d="M0 3h7l5 14 4-10h5l4 10 4-14h7l-8 22h-6l-4-10-4 10H8Z"/></svg>`;
const plainTip=s=>String(s||'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
const B=(a,n,t='',c='',tip='',attrs='')=>`<button type="button" class="${c}" data-a="${a}" title="${esc(tip||plainTip(t))}" aria-label="${esc(tip||plainTip(t))}" ${attrs}>${n?I(n):''}${t}</button>`;
const ico=(a,n,t,c='',extra='')=>B(a,n,'','icon '+c,t,extra), div=(c,s)=>`<div class="${c}">${s}</div>`;
const asset=n=>n?.startsWith('data:image/')?n:(typeof bundled!=='undefined'&&bundled[n])?bundled[n]:'assets/'+n+'.png', deviceNames=['桌面','平板','手机','自定义'], devices=['monitor','tablet','smartphone','settings-2'], titles=['封面','作品介绍','展场指南'], red='#ed3217';
const shape=(kind,x,y,w,h,extra={})=>({id:id(),kind,x,y,w,h,r:0,opacity:100,rotation:0,color:'#222222',...extra});
const text=(s,x,y,size,extra={})=>shape('text',x,y,Math.ceil(size*Array.from(s).reduce((w,c)=>w+(c.charCodeAt(0)>255?1:.67),0)+12),Math.round(size*1.25),{text:s,size,weight:500,lh:Math.round(size*1.25),spacing:0,font:'Arial',align:'left',...extra});
const img=(source,x,y,w,h,name='图片')=>shape('image',x,y,w,h,{source,name,fit:'cover'}), page=(name,layers=[],bg='#FFFFFF')=>({id:id(),name,bg,layers});
const project=(name,pages,styles={})=>({schema:'webcraft-study-1',id:id(),name,pages,styles,width:1440,height:900});
const asRGB=v=>'#'+v.match(/\d+/g).slice(0,3).map(n=>(+n).toString(16).padStart(2,'0')).join('');
function original(){
 const pages=edition.map(({desktop,mobile},i)=>page(titles[i],desktop.map((v,j)=>{
  const m=mobile[j],pick=a=>({x:a.x,y:a.y,size:a.size,lh:a.lh,w:a.w,h:a.h});
  return text(v.text,v.x,v.y,v.size,{...pick(v),color:asRGB(v.color),font:'system-ui',weight:v.weight,underline:!!v.link,link:v.link?[2,0,1][i]:undefined,variants:{2:pick(m)}})
 })));return project('纸上风速 PAPER WIND',pages)
}
function paper(){
 const pages=edition.map(({desktop:d},i)=>{
  const ink=i===1?'#f8f8f6':'#171715', accent=i===1?'#ff533c':'#dc301c';
  const label=['PAPER WIND','TRACE No.1','VISIT US'][i], draw=(o,m)=>({...o,variants:{2:m}});
  let art=i===0?img('paper',0,0,1440,900,'纸雕 · 风的形状'):i===1?img('signal',525,125,845,590,'振幅图谱'):shape('rect',877,0,563,900,{color:accent,name:'展场色块'});
  return page(titles[i],[
   draw(art,i===0?{x:0,y:0,w:390,h:520,focus:62}:{x:22,y:340,w:346,h:248}),
   draw(text('STUDIO   /   FOLD',64,52,22,{weight:700,spacing:-.6,color:ink,w:280,style:'folio'}),{x:24,y:27,size:13,lh:18,w:162,h:20}),
   draw(text('EXHIBITION     0'+(i+1)+' — 03',1096,52,20,{w:274,align:'right',weight:600,spacing:1,color:i===2?'#ffffff':ink,link:(i+1)%3}),{x:203,y:27,w:162,h:20,size:12,lh:18,color:ink}),
   draw(shape('rect',64,108,1310,2,{name:'页眉分隔线',color:ink}),{x:24,y:59,w:342,h:1}),
   draw(text(d[0].text,58,190,133,{font:'Microsoft YaHei',weight:700,spacing:-7,lh:160,h:164,w:535,color:ink}),{x:19,y:92,w:340,size:65,spacing:-3,lh:76,h:78}),
   draw(text(label,60,357,i===1?76:83,{weight:700,color:accent,spacing:-4,lh:91,w:580,h:92}),{x:22,y:167,size:40,spacing:-2,w:330,lh:48,h:50}),
   draw(text(d[2].text.split('—')[1].trim().replaceAll('     ','  '),66,490,23,{color:ink,weight:500,w:476,spacing:.6}),{x:24,y:604,w:340,h:26,lh:22,size:15}),
   draw(text(d[4].text+'\n'+d[5].text,66,742,27,{weight:500,color:ink,w:590,h:94,lh:44,style:'copy',role:'body'}),{x:24,y:666,size:18,w:320,lh:31,h:70}),
   draw(text(['入场   ↗','封面   ↗','作品   ↗'][i],1160,765,30,{weight:600,w:208,h:68,lh:68,align:'center',color:'#ffffff',bg:i===2?'#191919':accent,r:40,link:[2,0,1][i],style:'cta'}),{x:24,y:764,w:134,h:48,lh:48,size:18})
  ],['#eeeeeb','#121514','#f4f1e9'][i])
 });return project('纸上风速 · 展览网站',pages,{folio:{name:'页眉编号',values:{weight:700}},copy:{name:'展览正文',values:{weight:500}},cta:{name:'导览链接',values:{weight:600}}})
}
function signal(){return project('失频目录 · 影像档案',[page('首页',[img('signal',550,100,830,640,'信号图像'),text('DEAD\nCHANNEL',58,110,104,{lh:93,w:670,h:200,weight:700,spacing:-6,color:'#dbff45'}),text('SIGNAL STUDIES     /     01',64,438,23,{color:'#fafafa',spacing:1.3}),text('Signal survives as a pattern.',62,788,28,{color:'#fafafa',w:640})],'#101412')])}
const samples=[
 ...(globalThis.aeroTemplate?[()=>structuredClone(globalThis.aeroTemplate)]:[]),
 ...(globalThis.cargoLookbookTemplate?[()=>structuredClone(globalThis.cargoLookbookTemplate)]:[]),
 ...(globalThis.bentoStudioTemplate?[()=>structuredClone(globalThis.bentoStudioTemplate)]:[]),
 ...(globalThis.auroraNoirTemplate?[()=>structuredClone(globalThis.auroraNoirTemplate)]:[]),
 ...(globalThis.naviAngelTemplate?[()=>structuredClone(globalThis.naviAngelTemplate)]:[]),
 ...(globalThis.win7AeroTemplate?[()=>structuredClone(globalThis.win7AeroTemplate)]:[]),
 ...(globalThis.win98ArchiveTemplate?[()=>structuredClone(globalThis.win98ArchiveTemplate)]:[]),
 ...(globalThis.winXpLunaTemplate?[()=>structuredClone(globalThis.winXpLunaTemplate)]:[]),
 ...(globalThis.macClassicTemplate?[()=>structuredClone(globalThis.macClassicTemplate)]:[]),
 ...(globalThis.macOsAquaTemplate?[()=>structuredClone(globalThis.macOsAquaTemplate)]:[])
].map(f=>f()), names={image:'图片',text:'文字',rect:'矩形',frame:'画框',circle:'椭圆',path:'路径',embed:'HTML 代码'}, kindIcon={text:'type',rect:'square',image:'image',frame:'frame',circle:'circle',path:'pen-tool',embed:'code-xml'};
let doc,pi=0,dev=0,sel=[],scope='device',section='layers',special='',master='',tool='select',zoom=0,pan=[0,0],focusMode=false,dirty=false,saved=[],past=[],future=[],guide=0,fold=false,floating=false,fxPos=null,variant='rail',savedRev=0,rev=0,held=false;
const pg=()=>bench&&doc.bench?doc.bench:doc.pages[pi], items=()=>pg().layers, one=()=>sceneItems().find(o=>o.id===sel[0]), width=(d=dev)=>[doc.width,768,390,doc.custom||1100][d],height=(d=dev)=>heightFor(pg(),d);
// The view uses a width band distinct from the design board selected for geometry.
const desktopOnlySchema='webcraft-study-desktop-instances-1';
const phonePlacementSchema='webcraft-study-phone-linked-instances-1';
const groupMaskSchema='webcraft-study-group-masks-1';
const contourStrokeSchema='webcraft-study-contour-stroke-1';
const nestedClipSchema='webcraft-study-nested-clip-group-1';
const editorialPairSchema='webcraft-study-editorial-pair-1',editorialPairGutterSchema='webcraft-study-editorial-pair-gutters-1';
const hasEditorialPairGutters=p=>p?.schema===editorialPairGutterSchema;
const hasEditorialPairSchema=p=>p?.schema===editorialPairSchema||hasEditorialPairGutters(p);
const hasNestedClipSchema=p=>p?.schema===nestedClipSchema;
const responsiveTreeSchema='webcraft-study-responsive-tree-1';
const responsiveTreeOrderSchema='webcraft-study-responsive-content-order-1';
const responsiveSideWindowsSchema='webcraft-study-responsive-side-windows-1';
const hasResponsiveSideWindows=p=>p?.schema===responsiveSideWindowsSchema;
const hasResponsiveTreeOrder=p=>(hasResponsiveSideWindows(p)?p.responsiveSideWindowsBase:p?.schema)===responsiveTreeOrderSchema;
const ordinaryGallerySchema='webcraft-study-native-gallery-1',ordinaryGalleryDetailSchema='webcraft-study-native-gallery-2';
const hasOrdinaryGallery=p=>p?.schema===ordinaryGallerySchema||p?.schema===ordinaryGalleryDetailSchema;
const responsiveTreeSchemaBase=p=>hasOrdinaryGallery(p)?p.ordinaryGalleryBase:hasResponsiveTreeOrder(p)?p.responsiveTreeOrderBase:p?.schema;
const hasResponsiveTree=p=>responsiveTreeSchemaBase(p)===responsiveTreeSchema;
const treeProjectBase=p=>hasResponsiveTree(p)?p.responsiveTreeBase:responsiveTreeSchemaBase(p);
const v1LayoutSchema='webcraft-study-responsive-layout-1';
const hasV1LayoutSchema=p=>p?.schema===v1LayoutSchema;
const plateSchema='webcraft-study-native-annotated-plate-1',hasPlateLayout=p=>p?.schema===plateSchema;
// Optional, strictly disjoint visual capability under the existing plate header.
const plateSeparatePathMaskBase=p=>hasPlateLayout(p)&&p.plateBase===groupMaskSchema&&p.groupMaskBase==='webcraft-study-1';
const nestedClipBase=p=>hasPlateLayout(p)?p.plateBase:hasV1LayoutSchema(p)?p.layoutV1Base:hasEditorialPairSchema(p)?p.editorialPairBase:hasNestedClipSchema(p)?p.nestedClipBase:treeProjectBase(p);
const groupShadowSchema='webcraft-study-group-outer-shadow-1';
const glyphStrokeSchema='webcraft-study-glyph-stroke-position-1';
const responsiveColumnSchema='webcraft-study-responsive-column-1';
const hasResponsiveColumnSchema=p=>nestedClipBase(p)===responsiveColumnSchema;
const plateSeparateOrderedBase=p=>hasPlateLayout(p)&&p.plateBase===responsiveColumnSchema&&p.responsiveColumnBase==='webcraft-study-1';
const responsiveColumnBase=p=>hasResponsiveColumnSchema(p)?p.responsiveColumnBase:nestedClipBase(p);
const hasGlyphStrokeSchema=p=>responsiveColumnBase(p)===glyphStrokeSchema;
const groupInnerShadowSchema='webcraft-study-group-result-inner-1';
const visualRootStored=p=>hasGlyphStrokeSchema(p)?p.glyphStrokeBase:responsiveColumnBase(p);
const hasGroupInnerShadowSchema=p=>visualRootStored(p)===groupInnerShadowSchema;
const visualRootSchema=p=>hasGroupInnerShadowSchema(p)?p.groupInnerShadowBase:visualRootStored(p);
const writeVisualRootStored=(p,s)=>{if(hasGlyphStrokeSchema(p))p.glyphStrokeBase=s;else if(hasResponsiveColumnSchema(p))p.responsiveColumnBase=s;else if(hasNestedClipSchema(p))p.nestedClipBase=s;else if(hasResponsiveTree(p))p.responsiveTreeBase=s;else if(hasOrdinaryGallery(p))p.ordinaryGalleryBase=s;else p.schema=s};
const writeVisualRootSchema=(p,s)=>{if(hasGroupInnerShadowSchema(p))p.groupInnerShadowBase=s;else writeVisualRootStored(p,s)};
const hasGroupShadowSchema=p=>visualRootSchema(p)===groupShadowSchema;
const visualFamilySchema=p=>hasGroupShadowSchema(p)?p.groupShadowBase:visualRootSchema(p);
const writeVisualFamilySchema=(p,s)=>{if(hasGroupShadowSchema(p))p.groupShadowBase=s;else writeVisualRootSchema(p,s)};
const groupMemberStateSchema='webcraft-study-mask-member-state-1';
const hasGroupMemberStateSchema=p=>visualFamilySchema(p)===groupMemberStateSchema;
const visualProjectSchema=p=>hasGroupMemberStateSchema(p)?p.groupMemberStateBase:visualFamilySchema(p);
const writeVisualProjectSchema=(p,s)=>{if(hasGroupMemberStateSchema(p))p.groupMemberStateBase=s;else writeVisualFamilySchema(p,s)};
function stampGroupMemberSchema(p){p.groupMemberStateBase=visualFamilySchema(p);writeVisualFamilySchema(p,groupMemberStateSchema)}
const hasContourStrokeSchema=p=>visualProjectSchema(p)===contourStrokeSchema;
const groupedPhysicalSchema=p=>hasContourStrokeSchema(p)?p.contourStrokeBase:visualProjectSchema(p);
const writeGroupedPhysicalSchema=(p,s)=>{if(hasContourStrokeSchema(p))p.contourStrokeBase=s;else writeVisualProjectSchema(p,s)};
const hasGroupMaskSchema=p=>groupedPhysicalSchema(p)===groupMaskSchema;
const hasProtectedVisualSchema=p=>hasPhotoSourceParts(p)||hasLinkedVectorParts(p)||hasPlateLayout(p)||hasOrdinaryGallery(p)||hasV1LayoutSchema(p)||hasEditorialPairSchema(p)||hasResponsiveTree(p)||hasResponsiveColumnSchema(p)||hasNestedClipSchema(p)||hasGlyphStrokeSchema(p)||hasGroupShadowSchema(p)||hasGroupMaskSchema(p)||hasContourStrokeSchema(p);
const groupMaskBaseIsLegacy=p=>typeof p.groupMaskBase==='string'&&p.groupMaskBase!==groupMaskSchema;
const physicalEditorSchema=p=>hasGroupMaskSchema(p)?p.groupMaskBase:groupedPhysicalSchema(p);
const writePhysicalEditorSchema=(p,s)=>{if(hasGroupMaskSchema(p))p.groupMaskBase=s;else writeGroupedPhysicalSchema(p,s)};
const phonePlacementDocument=p=>physicalEditorSchema(p)===phonePlacementSchema;
const photoLinkSchema='webcraft-study-shared-photo-1';
const outerEditorSchema=p=>phonePlacementDocument(p)?p.phonePlacementBase:physicalEditorSchema(p);
const photoSourcePartSchema='webcraft-study-shared-photo-parts-1';
const hasPhotoSourceParts=p=>outerEditorSchema(p)===photoSourcePartSchema;
const hasPhotoLinks=p=>outerEditorSchema(p)===photoLinkSchema||hasPhotoSourceParts(p);
const editorSchema=p=>hasPhotoLinks(p)?p.photoLinkBase:outerEditorSchema(p);
function writeOuterEditorSchema(p,s){if(phonePlacementDocument(p))p.phonePlacementBase=s;else writePhysicalEditorSchema(p,s)}
function writeEditorSchema(p,s){if(hasPhotoLinks(p))p.photoLinkBase=s;else writeOuterEditorSchema(p,s)}
function stampPhonePlacement(){if(!phonePlacementDocument(doc)){doc.phonePlacementBase=physicalEditorSchema(doc);writePhysicalEditorSchema(doc,phonePlacementSchema)}}

const devicePathSchema='webcraft-study-device-paths-1';
const svgImageSchema='webcraft-study-static-svg-images-1';
const svgCompoundSchema='webcraft-study-svg-two-paths-1', svgPathSetSchema='webcraft-study-svg-path-set-1',svgContourSchema='webcraft-study-svg-contours-1';
const stackGapSchema='webcraft-study-stack-gaps-1';
const originalProjectSchemas=['webcraft-study-1',desktopOnlySchema,devicePathSchema,svgImageSchema,svgCompoundSchema,svgPathSetSchema,svgContourSchema];
const sharedLayoutsSchema='webcraft-study-native-shared-layouts-1';

const frameAxisSchema='webcraft-study-frame-axis-1';
const hasFrameAxisSchema=p=>figureSlotsBase(p)===frameAxisSchema;
const editionProjectSchema=p=>hasFrameAxisSchema(p)?p.frameAxisBase:figureSlotsBase(p);
const hasSharedLayoutsSchema=p=>editionProjectSchema(p)===sharedLayoutsSchema;
const sharedLayoutBase=p=>hasSharedLayoutsSchema(p)?p.sharedLayoutsBase:editionProjectSchema(p);
const bodyInsetSchema='webcraft-study-body-top-inset-1';
const hasBodyInsetSchema=p=>sharedLayoutBase(p)===bodyInsetSchema;
const bodyInsetProjectBase=p=>hasBodyInsetSchema(p)?p.bodyInsetBase:sharedLayoutBase(p);
const measuredFlowSchema='webcraft-study-measured-flow-text-1';
const hasMeasuredFlowSchema=p=>bodyInsetProjectBase(p)===measuredFlowSchema;
const innerProjectSchema=p=>hasMeasuredFlowSchema(p)?p.measuredFlowBase:bodyInsetProjectBase(p);
const hasMeasuredFlow=o=>Object.values(o?.variants||{}).some(q=>q&&Object.hasOwn(q,'flowMeasuredText'));
const hasStackGapSchema=p=>innerProjectSchema(p)===stackGapSchema;
const paperViewportSchema="webcraft-study-viewport-paper-1";
const rawProjectBase=p=>hasStackGapSchema(p)?p.stackGapBase:innerProjectSchema(p);
const hasPaperViewportSchema=p=>rawProjectBase(p)===paperViewportSchema;
const baseProjectSchema=p=>hasPaperViewportSchema(p)?p.paperViewportBase:rawProjectBase(p);
const hasContourSvgSchema=p=>baseProjectSchema(p)===svgContourSchema;
const hasPathSetSvgSchema=p=>baseProjectSchema(p)===svgPathSetSchema||hasContourSvgSchema(p);
const hasCompoundSvgSchema=p=>baseProjectSchema(p)===svgCompoundSchema||hasPathSetSvgSchema(p);
const svgImageCapable=p=>baseProjectSchema(p)===svgImageSchema||hasCompoundSvgSchema(p);
const devicePathCapable=p=>baseProjectSchema(p)===devicePathSchema||svgImageCapable(p);
const desktopPresence=p=>baseProjectSchema(p)===desktopOnlySchema||(devicePathCapable(p)&&p.pages.some(q=>desktopRoots(q).length));
function writeEditionSchema(schema,p=doc){if(hasFrameAxisSchema(p))p.frameAxisBase=schema;else if(hasFigureSlotSchema(p))p.figureSlotsBase=schema;else writeEditorSchema(p,schema)}
function writeRawProjectBase(schema){if(hasStackGapSchema(doc))doc.stackGapBase=schema;else if(hasMeasuredFlowSchema(doc))doc.measuredFlowBase=schema;else if(hasBodyInsetSchema(doc))doc.bodyInsetBase=schema;else if(hasSharedLayoutsSchema(doc))doc.sharedLayoutsBase=schema;else writeEditionSchema(schema)}
function setProjectBaseSchema(schema){if(hasPaperViewportSchema(doc))doc.paperViewportBase=schema;else writeRawProjectBase(schema)}
function stampPaperViewportSchema(){if(!hasPaperViewportSchema(doc)){doc.paperViewportBase=baseProjectSchema(doc);writeRawProjectBase(paperViewportSchema)}}
function stampDevicePathSchema(){if(!svgImageCapable(doc))setProjectBaseSchema(devicePathSchema)}
function stampSvgImages(){if(!hasCompoundSvgSchema(doc))setProjectBaseSchema(svgImageSchema)}
function stampCompoundSvgSchema(v){
 if(v.type===svgContourSetType)setProjectBaseSchema(svgContourSchema);
 else if(v.type===svgPathSetType&&!hasContourSvgSchema(doc))setProjectBaseSchema(svgPathSetSchema);
 else if(!hasPathSetSvgSchema(doc))setProjectBaseSchema(svgCompoundSchema)
}
function stampStackGapSchema(){if(hasStackGapSchema(doc))return;doc.stackGapBase=innerProjectSchema(doc);if(hasMeasuredFlowSchema(doc))doc.measuredFlowBase=stackGapSchema;else if(hasBodyInsetSchema(doc))doc.bodyInsetBase=stackGapSchema;else if(hasSharedLayoutsSchema(doc))doc.sharedLayoutsBase=stackGapSchema;else writeEditionSchema(stackGapSchema)}
function stampMeasuredFlowSchema(){if(hasMeasuredFlowSchema(doc))return;doc.measuredFlowBase=bodyInsetProjectBase(doc);if(hasBodyInsetSchema(doc))doc.bodyInsetBase=measuredFlowSchema;else if(hasSharedLayoutsSchema(doc))doc.sharedLayoutsBase=measuredFlowSchema;else writeEditionSchema(measuredFlowSchema)}
function stampBodyInsetSchema(p=doc){if(hasBodyInsetSchema(p))return;p.bodyInsetBase=sharedLayoutBase(p);if(hasSharedLayoutsSchema(p))p.sharedLayoutsBase=bodyInsetSchema;else writeEditionSchema(bodyInsetSchema,p)}
function stampSharedLayoutsSchema(){if(hasSharedLayoutsSchema(doc))return;doc.sharedLayoutsBase=editionProjectSchema(doc);writeEditionSchema(sharedLayoutsSchema)}
function stampFrameAxisSchema(p=doc){if(hasFrameAxisSchema(p))return;p.frameAxisBase=figureSlotsBase(p);if(hasFigureSlotSchema(p))p.figureSlotsBase=frameAxisSchema;else writeEditorSchema(p,frameAxisSchema)}
const validFrameAxis=v=>v==='free'||v==='column'||v==='row';
const hasFrameAxis=o=>!!o&&(Object.hasOwn(o,'frameAxis')||Object.values(o.variants||{}).some(v=>v&&Object.hasOwn(v,'frameAxis')));
const orderedPhoneAxis=x=>x&&typeof x==='object'&&!Array.isArray(x)&&
(Object.keys(x).sort().join(',')==='axis,order'||x.keepText===true&&x.axis==='column'&&(Object.keys(x).sort().join(',')==='axis,keepText,order'||
   Object.keys(x).sort().join(',')==='axis,insetTop,keepText,order'&&Number.isFinite(x.insetTop)&&x.insetTop>=0&&x.insetTop<=6000||
   Object.keys(x).sort().join(',')==='afterLink,axis,insetTop,keepText,order'&&Number.isFinite(x.insetTop)&&x.insetTop>=0&&x.insetTop<=6000&&editorPageUuid(x.afterLink)))&&
 validFrameAxis(x.axis)&&Array.isArray(x.order)&&x.order.length>=2&&x.order.length<=4&&new Set(x.order).size===x.order.length&&x.order.every(editorPageUuid)&&(!x.afterLink||!x.order.includes(x.afterLink))?x:null;
const explicitFrameAxis=x=>validFrameAxis(x)?x:orderedPhoneAxis(x)?.axis;
const frameAxisMode=v=>explicitFrameAxis(v.frameAxis)||(v.flow?'column':'free');
const frameAxisOverride=(o,d)=>{const q=o.variants?.[d];return !!q&&(Object.hasOwn(q,'frameAxis')||typeof q.flow==='boolean')};
const sharedFrameAxis=o=>frameAxisMode({...o,...doc.styles[o.style]?.values,...o.own,...componentValues(o)});
const maxStackGap=240;
const validStackGap=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=maxStackGap;
const hasStackGaps=o=>Object.values(o?.variants||{}).some(q=>q&&Object.hasOwn(q,'stackGap'));
function freeStackLineage(o,page=pg()){
 const seen=new Set();
 while(o){
  if(o.part||o.desktopPart||seen.has(o.id))return false;
  seen.add(o.id);if(!o.parent)return true;
  o=page.layers.find(n=>n.id===o.parent);if(!o||o.kind!=='frame')return false;
 }
 return false
}
// Linked arrangement is an override owned by this page's canonical instance root.
function linkedFrameAxisRoot(p,page,o){
 const source=p?.parts?.[o?.part];
 return !!o&&o.kind==='frame'&&!o.parent&&!o.desktopPart&&o.staticBoard==null&&typeof o.part==='string'&&source?.root===o.part&&
  Array.isArray(source.tree)&&source.tree.some(n=>n.kind==='frame'&&n.part===o.part&&!n.parent)&&
  page.layers.filter(n=>n.id===o.id).length===1;
}
function linkedFrameAxisMembers(o,page=pg()){
 if(!linkedFrameAxisRoot(doc,page,o))return null;
 const source=doc.parts[o.part].tree,root=source.find(n=>n.part===o.part&&!n.parent);
 const children=page.layers.filter(n=>n.parent===o.id),base=source.filter(n=>n.parent===root.id);
 if(children.length<2||children.length!==base.length||source.length!==base.length+1||
  new Set(children.map(n=>n.part)).size!==children.length||
  children.some(n=>!['rect','circle','text'].includes(n.kind)||doc.parts[n.part]?.root!==o.part||
   !base.some(m=>n.part===m.part&&n.kind===m.kind)||page.layers.some(m=>m.parent===n.id)))return null;
 const members=[o,...children];
 if(members.some(n=>[n,...Object.values(n.variants||{}),n.own,doc.styles[n.style]?.values].some(v=>v&&
  (v.clipPathRef||v.placement?.id||v.tapMotion||v.visitorToggle||v.maskArea||v.mask&&v.mask!=='none'||v.rotation))))return null;
 return children;
}
function gapTarget(o){return !!o&&o.kind==='frame'&&!bench&&!master&&!preview&&!separateBoards()&&freeStackLineage(o)&&!o.locked&&!resolved(o).hidden&&!!rawResolved(o).flow&&devicePathShapeSlot(o,dev)}

const pathOverrideAt=(o,d)=>o?.variants?.[d]?.pathData;
const hasPathOverrides=o=>Object.values(o?.variants||{}).some(v=>v&&Object.hasOwn(v,'pathData'));
function standalonePath(o,p=pg()){
 return !!o&&o.kind==='path'&&!o.parent&&!o.part&&!o.style&&!o.desktopPart&&!o.clipPathRef&&
  !p.layers.some(n=>n.parent===o.id||[n,...Object.values(n.variants||{})].some(v=>v?.clipPathRef?.id===o.id||
   v?.tapMotion?.target===o.id||v?.visitorToggle?.targets?.includes(o.id)))&&
  ![o,...Object.values(o.variants||{})].some(v=>v?.tapMotion||v?.visitorToggle||v?.placement?.id)
}
function devicePathShapeSlot(o,d,p=doc){
 return [0,1,2].includes(d)||d===3&&Number.isInteger(p.custom)&&p.custom>=320&&p.custom<=2400&&
  ![p.width,768,390].includes(p.custom)
}
function pathTopology(a,b){
 return a?.commands?.length===b?.commands?.length&&a.commands.every((c,i)=>c.type===b.commands[i]?.type)
}

const desktopBand=w=>w>991;
function desktopRoots(p){return p.layers.filter(o=>o.desktopPart===true)}
function desktopRoot(o,p=pg()){
 if(!o||!p)return null;
 if(o.desktopPart===true)return o;
 if(!o.parent||!desktopRoots(p).length)return null;
 const seen=new Set();let a=o;
 while(a?.parent&&!seen.has(a.id)){seen.add(a.id);a=p.layers.find(x=>x.id===a.parent);if(a?.desktopPart===true)return a}
 return null
}
function phoneRoots(p){return p.layers.filter(o=>o.phonePart===true)}
function phoneRoot(o,p=pg()){
 if(!o||!p)return null;if(o.phonePart===true)return o;
 const seen=new Set();while(o?.parent&&!seen.has(o.id)){seen.add(o.id);o=p.layers.find(n=>n.id===o.parent);if(o?.phonePart===true)return o}
 return null
}
function deviceOnlyRoot(o,p=pg()){return desktopRoot(o,p)||phoneRoot(o,p)}
function boardScene(p,d,actualWidth=width(d)){
 const layers=figureEffectiveLayers(p);
 const outside=new Set([...(desktopBand(actualWidth)?[]:desktopRoots(p)),...(d===2?[]:phoneRoots(p))].map(o=>o.id));if(!outside.size)return layers;
 for(let n=-1;n!==outside.size;){n=outside.size;for(const o of p.layers)if(outside.has(o.parent))outside.add(o.id)}
 return layers.filter(o=>!outside.has(o.id))
}
const sceneItems=(d=dev)=>boardScene(pg(),d);
function stampDesktopSchema(){if(devicePathCapable(doc))return;setProjectBaseSchema(doc.pages.some(p=>desktopRoots(p).length)?desktopOnlySchema:'webcraft-study-1')}
function validDesktopDocument(p){
 const marked=p.pages.some(q=>Array.isArray(q.layers)&&q.layers.some(o=>o&&Object.hasOwn(o,'desktopPart')));
 if(marked!==desktopPresence(p)||p.bench?.layers?.some?.(o=>o?.desktopPart))return false;
 if(Object.values(p.parts||{}).some(a=>a?.tree?.some?.(o=>o?.desktopPart)))return false;
 if(!marked)return true;
 if(separateBoards(p))return false;
 for(const q of p.pages){
  if(!Array.isArray(q.layers)||q.layers.some(o=>!o))return false;
  const keys=new Map(q.layers.map(o=>[o.id,o]));if(keys.size!==q.layers.length)return false;
  const absent=new Set(q.layers.filter(o=>Object.hasOwn(o,"desktopPart")));
  for(const o of absent){const def=p.parts?.[o.part];if(o.desktopPart!==true||o.parent||!def?.tree?.length)return false}
  for(const o of q.layers){
   const owner=desktopRoot(o,q);
   if(owner&&o!==owner&&p.parts?.[o.part]?.root!==owner.part)return false;
   if(owner&&q.groups?.some?.(g=>g?.members?.includes(o.id)))return false;
   for(const state of [o,...Object.values(o.variants||{})]){
    if(!state)continue;
    const deps=[state.clipPathRef?.id,state.tapMotion?.target,state.placement?.id,...(Array.isArray(state.visitorToggle?.targets)?state.visitorToggle.targets:[])];
    if(deps.some(k=>keys.has(k)&&desktopRoot(keys.get(k),q)!==owner))return false
   }
  }
 }
 return true
}
// The legacy reader must reject rather than accidentally show mobile material on desktop.
function validPhonePlacementDocument(p){
 if(Object.hasOwn(p,'phonePlacementBase')!==phonePlacementDocument(p)||
    phonePlacementDocument(p)&&(separateBoards(p)||typeof p.phonePlacementBase!=='string'||p.phonePlacementBase===phonePlacementSchema))return false;
 if(p.bench?.layers?.some?.(o=>Object.hasOwn(o||{},'phonePart'))||Object.values(p.parts||{}).some(v=>Array.isArray(v?.tree)&&v.tree.some(o=>Object.hasOwn(o||{},'phonePart'))))return false;
 for(const q of p.pages){
  if(!Array.isArray(q.layers)||q.layers.some(o=>!o))return false;
  const roots=q.layers.filter(o=>Object.hasOwn(o,'phonePart'));
  if(!roots.length)continue;
  if(!phonePlacementDocument(p)||new Set(q.layers.map(o=>o.id)).size!==q.layers.length)return false;
  const byId=new Map(q.layers.map(o=>[o.id,o]));
  for(const root of roots){
   if(root.phonePart!==true||root.desktopPart||root.parent||!validPhoneSource(p,q,root.part))return false;
   const original=p.parts[root.part].tree,children=q.layers.filter(o=>o.parent===root.id);
   if(children.length!==original.length-1||new Set(children.map(o=>o.part)).size!==children.length||
      children.some(o=>o.phonePart||o.desktopPart||!original.some(n=>n.parent&&n.part===o.part&&n.kind===o.kind)||q.layers.some(n=>n.parent===o.id)))return false
  }
  for(const o of q.layers){
   const owner=phoneRoot(o,q);
   if(owner&&q.groups?.some?.(g=>g?.members?.includes(o.id)))return false;
   for(const v of [o,...Object.values(o.variants||{})]){
    const deps=[v?.clipPathRef?.id,v?.placement?.id,v?.tapMotion?.target,...(Array.isArray(v?.visitorToggle?.targets)?v.visitorToggle.targets:[])];
    if(deps.some(k=>byId.has(k)&&phoneRoot(byId.get(k),q)!==owner))return false
   }
  }
 }
 return true
}
const geo=['x','y','w','h','lh','size','spacing','r','blur','dy','dx','stroke'],sty=['color','size','lh','weight','font','spacing','align','opacity','bg','r','shadow','blur','dy','dx','ink','stroke','edge','italic','underline','paints','motion','blend','mask','maskArea'];
const separateBoards=(p=doc)=>p?.staticBoards==='three-independent-v1';
const onStaticBoard=(o,d=dev)=>!separateBoards()||o?.staticBoard===d;
const scopeText=()=>separateBoards()?'仅'+deviceNames[dev]:'所有屏幕';
function staticReadBoundary(p){
 if(!Object.hasOwn(p,'staticBoards'))return true;
 if(!separateBoards(p)||p.width!==1440||p.custom!=null||p.parts&&Object.keys(p.parts).length||p.bench||Object.keys(p.styles||{}).length)return false;
 for(const pg of p.pages){
  if(!Array.isArray(pg.layers))return false;
  const byKey=new Map(pg.layers.map(o=>[o.id,o]));
  if(byKey.size!==pg.layers.length)return false;
  for(const o of pg.layers){
   if(![0,1,2].includes(o.staticBoard)||o.part!=null||o.style!=null||o.variants!=null||
    o.parent!=null&&byKey.get(o.parent)?.staticBoard!==o.staticBoard||
    o.clipPathRef?.id&&byKey.has(o.clipPathRef.id)&&byKey.get(o.clipPathRef.id)?.staticBoard!==o.staticBoard||
    o.placement?.id&&byKey.get(o.placement.id)?.staticBoard!==o.staticBoard)return false
  }
  for(const group of (pg.groups||[]))if(new Set(group.members.map(id=>byKey.get(id)?.staticBoard)).size!==1)return false
 }
 return true
}
const staticSharedActions=new Set(['global','scope','newStyle','master','useStyle','applyStyle','resetStyle','reuse','enterBench','makePart','glassPart','aquaPillPart','aquaRectPart','pearlPillPart','pearlRectPart','aeroPanelPart','aeroWorkCardPart','placePart','installCard','autoStyle','importResourcePack','confirmResourcePack','recordKit','theme','custom','customOutput','background','inheritTint','setSiteColor','resetPaperGeometry','lessonOpen','lessonResume']);
function protectedStaticAction(a,k){
 return separateBoards()&&(staticSharedActions.has(a)||a.startsWith('paper')||a.startsWith('lesson')||a==='dev'&&+k===3)
}


// Photo-only links are explicit page/layer addresses. The native source stays
// materialized for rendering, copy and export. No geometry is read from a peer.
function photoLinkOf(o,page=pg(),project=doc){
 if(!o||o.kind!=='image'||!page)return;
 return project.photoLinks?.find(group=>group.some(r=>r.page===page.id&&r.layer===o.id))
}
function linkablePhoto(o,page){
 if(o?.kind!=='image'||o.part||o.local||o.desktopPart||o.phonePart||o.staticBoard!=null||o.svgCompound||
    typeof o.source!=='string'||!isPhotoSource(o.source)||o.own&&Object.hasOwn(o.own,'source')||
    Object.values(o.variants||{}).some(v=>!v||Object.hasOwn(v,'source')))return false;
 const visited=new Set();
 for(let n=o;n.parent;){
  if(visited.has(n))return false;
  visited.add(n);n=page.layers.find(t=>t.id===n.parent);
  if(!n||n.part||n.desktopPart||n.phonePart)return false
 }
 return true
}
const isPhotoSource=s=>s==='paper'||s==='signal'||/^data:image\/(?:png|jpeg|gif|webp);base64,/i.test(s);
function photoMembers(group,project=doc){
 return group.map(r=>{
  const page=project.pages.find(q=>q.id===r.page),o=page?.layers.find(n=>n.id===r.layer);
  return {page,o}
 })
}
function validatePhotoLinks(p){
 const enabled=hasPhotoLinks(p);
 const fail=()=>{throw Error('共用图片的来源、成员或工程版本不完整，未打开。请使用完整工程副本。')};
 if(enabled!==Object.hasOwn(p,'photoLinks')||enabled!==Object.hasOwn(p,'photoLinkBase'))fail();
 if(!enabled)return;
 if(separateBoards(p)||!Array.isArray(p.photoLinks)||!p.photoLinks.length&&!hasPhotoSourceParts(p))fail();
 const pages=new Map(),seen=new Set();
 for(const page of p.pages){
  if(!page.id||pages.has(page.id))fail();
  const byId=new Map(page.layers.map(o=>[o.id,o]));if(byId.size!==page.layers.length)fail();
  pages.set(page.id,{page,byId})
 }
 for(const group of p.photoLinks){
  if(!Array.isArray(group)||group.length<2)fail();
  let source;
  for(const ref of group){
   if(!ref||Object.keys(ref).length!==2||typeof ref.page!=='string'||typeof ref.layer!=='string')fail();
   const entry=pages.get(ref.page),o=entry?.byId.get(ref.layer);
   if(!o||seen.has(o)||!linkablePhoto(o,entry.page)||source!==undefined&&o.source!==source)fail();
   seen.add(o);source=o.source
  }
 }
}
function forgetPhotoLinks(page,ids){
 if(!hasPhotoLinks(doc))return;
 doc.photoLinks=doc.photoLinks.map(g=>g.filter(r=>r.page!==page.id||!ids.has(r.layer))).filter(g=>g.length>1);
 if(!doc.photoLinks.length&&!hasPhotoSourceParts(doc)){
  writeOuterEditorSchema(doc,doc.photoLinkBase);delete doc.photoLinkBase;delete doc.photoLinks
 }
}
// Only a promoted group has one stored source; old photoLinks still carry their legacy bytes.
function photoAssetRecord(o,project=doc){
 if(o?.kind!=='image'||!hasPhotoSourceParts(project))return null;
 const ref=o.part?project.parts?.[o.part]?.source?.photoAssetRef:o.photoAssetRef;
 return ref?project.photoPartSources?.[ref]||null:null;
}
function photoAssetKey(o,project=doc){return o?.kind==='image'&&(o.part?project.parts?.[o.part]?.source?.photoAssetRef:o.photoAssetRef)||null}
function photoAssetUses(key,project=doc){
 return project.pages.flatMap(page=>page.layers.filter(o=>photoAssetKey(o,project)===key).map(o=>({page,o})));
}
function photoSourcePartRoot(o,project=doc){
 if(!o||o.kind!=='frame'||!hasPhotoSourceParts(project))return false;
 const rootKey=typeof partEdit!=='undefined'&&partEdit?.root===o.id?partEdit.key:o.part;
 return !!rootKey&&Object.values(project.parts||{}).some(r=>r?.root===rootKey&&Object.hasOwn(r?.source||{},'photoAssetRef'));
}
function validatePhotoSourceParts(p){
 const fields=new WeakSet(),bad=()=>{throw Error('部件的共用原图来源或图层归属无效，未修改工程。')};
 const active=hasPhotoSourceParts(p),own=Object.hasOwn(p,'photoPartSources');
 if(active!==own)bad();if(!active)return fields;
 const records=p.photoPartSources,refs=new Set();
 if(!records||typeof records!=='object'||Array.isArray(records)||!Object.keys(records).length||Object.keys(records).length>32)bad();
 for(const [key,entry] of Object.entries(records)){
  if(!v1SiteId.test(key)||!entry||Object.keys(entry).sort().join(',')!=='name,source'||!portableLabel(entry.name)||!treeTargetRaster(entry)||!entry.source.startsWith('data:image/png;base64,'))bad();
 }
 function bound(n,key){
  if(!n||n.kind!=='image'||!Object.hasOwn(records,key)||Object.hasOwn(n,'source')||
     n.local&&Object.hasOwn(n.local,'source')||n.clipPathRef||n.svgCompound||n.tapMotion||n.visitorToggle||
     n.mask&&n.mask!=='none'||n.maskArea||n.style||Object.hasOwn(n.own||{},'source')||n.desktopPart||n.phonePart||n.staticBoard!=null||
     Object.values(n.variants||{}).some(v=>!v||Object.hasOwn(v,'source')||Object.hasOwn(v,'photoAssetRef')))bad();
 }
 // Authoring lock and visual rotation do not alter shared-photo binding semantics.
 const cleanRoot=(n)=>n?.kind==='frame'&&n.contentFrame===true&&!n.parent&&!n.responsiveColumn&&!n.flow&&!n.frameAxis&&!hasStackGaps(n)&&!hasMeasuredFlow(n)&&!n.desktopPart&&!n.phonePart&&n.staticBoard==null;
 for(const [key,r] of Object.entries(p.parts||{})){
  if(!Object.hasOwn(r?.source||{},'photoAssetRef'))continue;
  const a=r.source.photoAssetRef,root=p.parts?.[r.root],tree=root?.tree,member=tree?.filter(n=>n.part===key),top=tree?.filter(n=>n.part===r.root&&!n.parent);
  if(Object.keys(r.source).sort().join(',')!=='link,photoAssetRef'||r.source.link!==null||
    !Array.isArray(tree)||top.length!==1||!cleanRoot(top[0])||member.length!==1||member[0].parent!==top[0].id||
    tree.length<3||tree.length>7||tree.some(n=>n!==top[0]&&n!==member[0]&&(n.kind!=='text'||n.parent!==top[0].id)))bad();
  bound(member[0],a);fields.add(r.source);refs.add(a);
 }
 for(const page of p.pages)for(const n of page.layers){
  const key=photoAssetKey(n,p);
  if(!key)continue;
  bound(n,key);
  if(n.part){
   const parent=page.layers.find(o=>o.id===n.parent);
   if(Object.hasOwn(n,'photoAssetRef')||!cleanRoot(parent)||parent.part!==p.parts[n.part].root)bad();
  }else{fields.add(n);refs.add(key)}
 }
 if(Object.keys(records).some(k=>!refs.has(k)))bad();
 return fields;
}
function rawResolved(o,d=dev){
 const shared=photoAssetRecord(o,doc);
 const v={...o,...doc.styles[o.style]?.values,...o.own,...componentValues(o),...(shared?{source:shared.source}:{})};
 if(separateBoards())return onStaticBoard(o,d)?v:{...v,hidden:true};
 if(d){let k=width(d)/doc.width;for(const f of geo)if(typeof v[f]==='number')v[f]=round(v[f]*k)}
 const q=o.variants?.[d];
 // Older explicit true/false modes are still a device override. A newer
 // shared horizontal axis must not shadow these sparse, authored values.
 const result={...v,...q,...(o.kind==='frame'&&v.frameFitH&&q&&Object.hasOwn(q,'h')&&!Object.hasOwn(q,'frameFitH')?{frameFitH:false}:{})};
 if(o.kind==='frame'&&(explicitFrameAxis(v.frameAxis)||explicitFrameAxis(q?.frameAxis))){
  const local=d===2&&orderedPhoneAxis(q?.frameAxis),axis=explicitFrameAxis(q?.frameAxis)??(typeof q?.flow==='boolean'?(q.flow?'column':'free'):frameAxisMode(v));
  result.frameAxis=axis;result.flow=axis!=='free';if(local?.axis==='column')result.phoneReadOrder=local.order
 }
 return pointGeometry(result)
}
// Match the existing formal editor: a breakpoint override is sparse; editing
// the common visibility does not erase explicit choices on another screen.
function layerVisibilityLocal(){return !bench&&!master&&scope==='device'}
function layerVisibilityValue(o,d=dev){return layerVisibilityLocal()?!!rawResolved(o,d).hidden:!!o.hidden}
function setLayerVisibility(o,hidden,d=dev,local=layerVisibilityLocal()){
 hidden=!!hidden;
 if(separateBoards()){if(onStaticBoard(o,d))o.hidden=hidden;return}
 if(!local){o.hidden=hidden;return}
 if(hidden!==!!o.hidden){((o.variants??={})[d]??={}).hidden=hidden;return}
 if(o.variants?.[d]){delete o.variants[d].hidden;if(!Object.keys(o.variants[d]).length)delete o.variants[d];if(!Object.keys(o.variants).length)delete o.variants}
}
const itemName=o=>o.name||o.text?.split('\n')[0]||names[o.kind];
// 原版面板读取基础值。画布始终显示每个设备实际生效的值。
const inspected=o=>master&&master===o.style?{...o,...doc.styles[master].values}:resolved(o);
function write(o,k,v,absoluteY=false){
 if(separateBoards()){
  if(!onStaticBoard(o))return;
  if(k==='text'){setContent(o,v);return}
  if(k==='y'&&absoluteY&&!o.parent)o.placement=null;
  o[k]=v;return
 }
 // Direct numeric input fixes authored free placement on the active scope.
 // Gestures still use the existing projected-offset handling.
 if(absoluteY&&k==='y'&&!bench&&!o.parent)write(o,'placement',null);
 // A Y entered on the canvas is already a projected coordinate. Never add the expansion twice.
 if(!absoluteY&&k==='y'&&!bench&&!o.parent){
  const seen=projected[dev].get(o)?.following,peer=seen&&items().find(t=>t.id===seen.id);
  const ref=peer&&deviceOnlyRoot(o)===deviceOnlyRoot(peer)?seen:null;
  if(ref||rawResolved(o).placement!==undefined){
   const gap=ref?round(v-ref.bottom):-1;
   write(o,'placement',scope==='device'&&gap>=0?{id:ref.id,gap}:null)
  }
 }
 if(k==='text'){setContent(o,v);return}
 if(o.part&&['link','source'].includes(k)){(o.local??={})[k]=v;return}
 if(master&&sty.includes(k)){doc.styles[master].values[k]=v;return}
 if(k==='hidden'){setLayerVisibility(o,v);return}
 if(['text','link','locked','name','source'].includes(k)){o[k]=v;return}
 if(!bench&&scope==='device'){((o.variants??={})[dev]??={})[k]=v;return}
 // This ordered semantic flow reads shared text metrics in authored CSS px.
 // A shared typography change does not discard intentionally assigned local sizes.
 if(scope==='all'&&(k==='size'||k==='lh')&&orderedSectionTypography(o)){o[k]=v;return}
 // Validated sidebar windows intentionally use the same authored pixels
 // across papers; editing one on the phone must not back-scale its size.
 const value=dev&&geo.includes(k)&&!treeSideEditFixedPixels(o,k)?round(v*doc.width/width()):v;
 if(o.style&&sty.includes(k))(o.own??={})[k]=value;else o[k]=value;
 for(const q of Object.values(o.variants||{}))delete q[k]
}
// Page resumption is browser-local editor state, not part of the saved project or its undo history.
const savedEditorPageKey='webcraft.author.saved-page.v1',savedEditorPageLimit=24;
const editorPageUuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
function savedEditorPageRows(){
 try{
  const raw=localStorage.getItem(savedEditorPageKey);if(!raw||raw.length>4096)return [];
  const rows=JSON.parse(raw);if(!Array.isArray(rows)||rows.length>savedEditorPageLimit)return [];
  const ids=new Set();return rows.filter(r=>{
   if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).length!==2||!editorPageUuid(r.doc)||!editorPageUuid(r.page)||ids.has(r.doc))return false;
   ids.add(r.doc);return true
  })
 }catch{return []}
}
function savedEditorPage(p){
 const hit=savedEditorPageRows().find(r=>r.doc===p.id);
 return hit&&p.pages.some(page=>page.id===hit.page)?hit.page:null
}
function rememberSavedEditorPage(docId,pageId){
 if(!editorPageUuid(docId)||!editorPageUuid(pageId))return;
 const rows=savedEditorPageRows();
 if(rows[0]?.doc===docId&&rows[0].page===pageId)return;
 try{localStorage.setItem(savedEditorPageKey,JSON.stringify([{doc:docId,page:pageId},...rows.filter(r=>r.doc!==docId)].slice(0,savedEditorPageLimit)))}catch{}
}
const authorDeviceNames=['desktop','tablet','mobile','custom'];
function savedAuthorDevice(p){
 if(!p||!Object.hasOwn(p,'authorDevice')||typeof p.authorDevice!=='string')return null;
 const d=authorDeviceNames.indexOf(p.authorDevice);
 if(d<0||d===3&&(separateBoards(p)||!Number.isInteger(p.custom)||p.custom<320||p.custom>3840))return null;
 return d
}
function authorEditContext(){
 if(!doc||preview||compare||bench||master||partEdit)return null;
 const name=authorDeviceNames[dev];
 if(!name||dev===3&&(separateBoards()||!Number.isInteger(doc.custom)||doc.custom<320||doc.custom>3840))return null;
 return {page:pg()?.id,device:dev,scope}
}
function sameAuthorValue(a,b){
 return a===b||!!a&&!!b&&typeof a==='object'&&typeof b==='object'&&JSON.stringify(a)===JSON.stringify(b)
}
function authorArtworkChanged(before,after){
 if(['bg','paper','surface','paperLayout'].some(k=>!sameAuthorValue(before[k],after[k])))return true;
 const old=before.layers,list=after.layers;
 return old.length!==list.length||old.some((o,i)=>{
  const n=list[i],a=Object.keys(o),b=Object.keys(n);
  return a.length!==b.length||a.some(k=>!Object.hasOwn(n,k)||!sameAuthorValue(o[k],n[k]))
 })
}
// Record only an opted-in ordinary author transaction whose active-page artwork changed.
function rememberAuthorEdit(before){
 const was=before?.authorEdit,now=authorEditContext();
 if(!was||!now||before.doc.id!==doc.id||was.page!==now.page||was.device!==now.device||was.scope!==now.scope)return;
 const old=before.doc.pages[before.pi],page=pg();
 if(old?.id===page.id&&authorArtworkChanged(old,page))doc.authorDevice=authorDeviceNames[now.device]
}
// Point-text continuity lives in this author session and its in-memory undo history, never in WCP.
const pointTypeFields=['font','size','weight','lh','spacing'],pointTypeHistory=new WeakMap();
let pointTypeRun=null,pointTypeEpoch=0;
function pointTypeContext(){
 const c=authorEditContext();
 return c&&!separateBoards()?JSON.stringify([doc.id,c.page,c.device,c.scope,width()]):null
}
function clearPointTypeRun(){if(pointTypeRun){pointTypeRun=null;pointTypeEpoch++}}
function syncPointTypeRun(){if(pointTypeRun&&pointTypeRun.context!==pointTypeContext())clearPointTypeRun()}
function pointTypeSeed(){syncPointTypeRun();return pointTypeRun?.seed}
function plainPointType(o){return o?.kind==='text'&&o.pointFit&&!o.paragraph&&!o.parent&&!o.part&&!o.style&&!o.own&&!o.local&&!o.locked}
function markPointType(o){
 const context=pointTypeContext();if(!context)return;
 syncPointTypeRun();pointTypeRun={context,target:plainPointType(o)?o.id:null,seed:pointTypeRun?.seed}
}
function rememberPointType(before,field){
 if(!pointTypeFields.includes(field)||!pointTypeRun?.target||pointTypeRun.context!==pointTypeContext()||
    sel.length!==1||sel[0]!==pointTypeRun.target||before.sel.length!==1||before.sel[0]!==sel[0])return;
 const old=before.doc.pages[before.pi]?.layers.find(o=>o.id===sel[0]),o=items().find(o=>o.id===sel[0]);
 if(!plainPointType(old)||!plainPointType(o)||!o.text?.trim()||o.text==='输入文字')return;
 const prior=rawResolved(old),next=rawResolved(o);
 if(sameAuthorValue(prior[field],next[field]))return;
 pointTypeRun={...pointTypeRun,seed:Object.fromEntries(pointTypeFields.map(k=>[k,next[k]]))}
}
function snapshot(){
 const s={doc:clone(doc),pi,bench,sel:sel.slice(),virtualGroup:(currentVirtualGroup()||currentNestedClipGroup())?.id,rev,authorEdit:authorEditContext()};
 pointTypeHistory.set(s,{epoch:pointTypeEpoch,run:pointTypeRun});
 return s
}
const markChange=()=>{rev=++savedRev;dirty=true};
function push(s=snapshot()){past.push(s);if(past.length>55)past.shift();future=[];markChange()}
function historyStep(redo=false){
 let stack=redo?future:past;if(!stack.length)return;const before=snapshot();(redo?past:future).push(before);let h=stack.pop();const same=!master&&sel.length===1&&h.sel.length===1&&sel[0]===h.sel[0]&&pi===h.pi&&bench===!!h.bench;
 doc=h.doc;bench=!!h.bench;pi=h.pi;sel=h.sel;rev=h.rev;dirty=true;master='';if(!same||one()?.locked||one()&&rawResolved(one()).hidden)special='';restoreVirtualFocus(h.virtualGroup);const type=pointTypeHistory.get(h);if(type?.epoch===pointTypeEpoch)pointTypeRun=type.run;syncPointTypeRun();recordRecovery(before);render()
}
function finishAuthorCommit(before,typeField){rememberPointType(before,typeField);rememberAuthorEdit(before);recordRecovery(before)}
function change(fn,typeField){
 const old=snapshot();
 if(hasV1LayoutSchema(doc)||hasEditorialPairSchema(doc)||hasNestedClipSchema(doc)||hasResponsiveTree(doc)||hasOrderedBlockUnits(doc)||hasLinkedVectorParts(doc)){
  const section0=section,special0=special,master0=master;
  fn();
  try{v1ValidateLayout(doc);validateNestedClipProject(doc);validateResponsiveTree(doc);validateEditorialPair(doc);v1AssertStandardFits(doc);validateOrderedBlockEdits(doc);if(hasLinkedVectorParts(doc))validateLinkedVectorParts(doc)}catch(e){
   doc=old.doc;pi=old.pi;bench=!!old.bench;sel=old.sel;section=section0;special=special0;master=master0;
   restoreVirtualFocus(old.virtualGroup);render();notice(e.message);return
  }
  push(old)
 }else{push(old);fn()}
 finishAuthorCommit(old,typeField);render()
}
function db(){return new Promise((ok,no)=>{let r=indexedDB.open('webcraft-viewport-study-static-svg-images',1);r.onupgradeneeded=()=>r.result.createObjectStore('docs',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
async function storage(mode,payload){const b=await db();return new Promise((ok,no)=>{let t=b.transaction('docs',mode==='getAll'?'readonly':'readwrite'),s=t.objectStore('docs'),r=mode==='getAll'?s.getAll(IDBKeyRange.bound('',[],false,true)):s[mode](payload);t.oncomplete=()=>{ok(r.result);b.close()};t.onabort=()=>no(t.error)})}

const legacyProjectRows=new WeakSet();
const isLegacyProject=p=>!!p&&legacyProjectRows.has(p);
function readLegacyProjects(name){
 return new Promise(resolve=>{
  const req=indexedDB.open(name);
  // Do not create or upgrade a legacy database even if this origin is new.
  req.onupgradeneeded=()=>req.transaction.abort();
  req.onerror=req.onblocked=()=>resolve([]);
  req.onsuccess=()=>{
   const b=req.result;if(!b.objectStoreNames.contains('docs')){b.close();resolve([]);return}
   const t=b.transaction('docs','readonly'),r=t.objectStore('docs').getAll();
   t.oncomplete=()=>{b.close();resolve(r.result)};t.onabort=()=>{b.close();resolve([])}
  }
 })
}
async function visibleSavedProjects(){
 const [current,previous,legacy]=await Promise.all([storage('getAll'),readLegacyProjects('webcraft-viewport-study-device-paths'),readLegacyProjects('webcraft-viewport-study')]);
 const ids=new Set(current.map(p=>p.id)),valid=p=>{try{return !!validate(p)}catch{return false}};
 const migrated=[];
 for(const p of [...previous,...legacy])if(p?.schema!==svgImageSchema&&!ids.has(p?.id)&&valid(p)){ids.add(p.id);migrated.push(p)}
 for(const p of migrated)legacyProjectRows.add(p);
 return current.filter(valid).concat(migrated).sort((a,b)=>b.time-a.time)
}

async function save(){if(doc?.template)return;const editorPage=!tour&&!lessonActivePath()?authorEditContext()?.page:null;if(partEdit&&!leavePart(true))return;const owner=doc,n=rev,time=Date.now();if(hasProtectedVisualSchema(owner))try{validate(owner)}catch(e){return notice(e.message,6500)};try{await saveWithRecovery(clone({...doc,time}));if(doc===owner&&n===rev){doc.time=time;dirty=false;if(editorPage)rememberSavedEditorPage(owner.id,editorPage);updateStatus();notice('已保存至本机');if(lessonActivePath())lessonRefresh()}}catch{notice('本机存储不可用，请下载工程副本')}}
