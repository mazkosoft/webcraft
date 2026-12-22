'use strict';
// Like the formal editor's virtual group.members: this is a page index, not an
// object, a scene parent or an instruction to change the physical paint order.
let groupFocus=null;
const expandedGroups=new Set();
const pageGroups=(p=pg())=>p.groups||[];
function currentVirtualGroup(){
 return doc&&!bench&&!master&&groupFocus?.page===pg().id&&groupFocus.selection===sel?pageGroups().find(g=>g.id===groupFocus.id):undefined
}
function restoreVirtualFocus(key){
 groupFocus=key&&doc&&!bench&&(pageGroups().some(g=>g.id===key)||pg().nestedClipGroup?.id===key)?{page:pg().id,id:key,selection:sel}:null
}
function groupContaining(key){return !bench&&key?pageGroups().find(g=>g.members.includes(key)):undefined}
function activeVirtualMembers(g){const ids=new Set(g.members);return sceneItems().filter(o=>ids.has(o.id))}
function eligibleVirtualNodes(list){
 if(list.length<2||list.some(o=>deviceOnlyRoot(o)||(o.parent??null)!==(list[0].parent??null)))return false;
 const index=new Map(items().map(o=>[o.id,o])),siblings=new Set(list.map(o=>o.id));
 if(list.some(o=>o.part&&o.part!==partRoot(o)))return false;
 const moving=descendantSet([...siblings]);
 for(const o of list){
  let v=o;const seen=new Set();
  while(v){if(v.locked||resolved(v).hidden||seen.has(v.id))return false;seen.add(v.id);v=index.get(v.parent)}
  const container=index.get(o.parent),a=resolved(o);
  if(container&&(resolved(container).flow==='stack'||resolved(container).frameAxis==='row')||a.placement?.id&&!moving.has(a.placement.id))return false;
 }
 return !items().some(o=>moving.has(o.id)&&o.locked)
}
function virtualGroupCanMove(g){
 const list=activeVirtualMembers(g);return list.length===g.members.length&&eligibleVirtualNodes(list)
}
function canMakeVirtualGroup(){
 if(bench||master||currentVirtualGroup()||currentNestedClipGroup()||sel.length<2)return false;if(nestedClipSelection())return true;
 const list=items().filter(o=>sel.includes(o.id));
 return list.length===sel.length&&!list.some(o=>groupContaining(o.id))&&eligibleVirtualNodes(list)
}
function selectVirtualGroup(key,draw=true){
 if(bench)return;
 const g=pageGroups().find(g=>g.id===key);if(!g)return;
 if(photoPlacement)clearPhotoPlacement();
 sel=activeVirtualMembers(g).filter(o=>!resolved(o).hidden).map(o=>o.id);
 master=special='';tool='select';restoreVirtualFocus(key);
 if(draw)render()
}
function makeVirtualGroup(){
 const nested=nestedClipSelectionIntent();if(nested?.candidate)return makeNestedClipGroup(nested.candidate);
 if(nested)return notice(nested.reason);
 if(!canMakeVirtualGroup())return notice('请选择同一层级、可自由移动且未编组的对象');
 const g={id:id(),name:'组',members:items().filter(o=>sel.includes(o.id)).map(o=>o.id)};
 change(()=>{(pg().groups??=[]).push(g);selectVirtualGroup(g.id,false);section='layers'})
}

// Create an organizational frame around existing root objects. The native
// renderer keeps absolute positions and the physical layer order.
const selectionFrameScreens=[0,1,2];
function plainFramePhoto(v){
 if(v.kind!=='image'||typeof v.source!=='string'||hasSvgCompound(v)||staticSvgImage.is(v.source))return false;
 const u=asset(v.source);
 return /^data:image\/png;base64,/i.test(u)||/^assets\/[a-z0-9_-]+\.png$/i.test(u)||
  /^data:image\/(?:jpeg|webp);base64,/i.test(v.source)&&!!treeTargetRaster(v)
}
// This is only a position-preserving organizational frame, not raster input
// for responsive rules, a new mask source, or a shared component.
function plainCompoundFrameLeaf(o,page){
 if(o?.kind!=='image'||!hasSvgCompound(o)||o.nativeHole||o.contourStroke||
    Object.keys(o).some(k=>!['id','kind','name','parent','x','y','w','h','r','opacity','rotation','color','source','fit','focus','focusY','placement','svgCompound','variants'].includes(k))||
    Object.keys(o.variants||{}).some(k=>!/^[012]$/.test(k)||Object.keys(o.variants[k]||{}).some(f=>!['x','y','w','h'].includes(f)))||
    figureContainsLayer(o,page)||page.groups?.some(g=>g.members.includes(o.id))||deviceOnlyRoot(o,page)||
    page.layers.some(v=>v.parent===o.id||clipboardStates(v).some(q=>clipboardInternalRefs(q).includes(o.id))))return false;
 if(!selectionFrameScreens.every(d=>{
   const v=rawResolved(o,d);
   return !v.hidden&&!v.locked&&!v.rotation&&!v.r&&v.opacity===100&&!v.placement?.id&&
    v.fit==='contain'&&(v.focus??50)===50&&(v.focusY??50)===50&&
    [v.x,v.y,v.w,v.h].every(Number.isFinite)&&v.w>0&&v.h>0
 }))return false;
 try{return o.source===compoundSvgSource(o.svgCompound)}catch{return false}
}
function plainCompoundFrameText(o,f,p){
 return o.kind==='text'&&(o.parent??null)===(f?.id??null)&&
  !o.style&&!o.own&&!o.local&&!o.part&&o.staticBoard==null&&!o.role&&!p.groups?.some(g=>g.members.includes(o.id))&&
  typeof o.text==='string'&&!!o.text.trim()&&!p.layers.some(v=>v.parent===o.id)&&
  selectionFrameScreens.every(d=>{
   const v=rawResolved(o,d);
   return !v.hidden&&!v.locked&&!v.rotation&&!v.placement?.id&&v.link==null&&!v.clipPathRef&&
    !v.maskArea&&(!v.mask||v.mask==='none')&&!v.motion&&!v.tapMotion&&!v.visitorToggle
  })
}
function plainCompoundFrameFamily(page,nodes,frame=null){
 const compounds=nodes.filter(hasSvgCompound);
 return nodes.length>=2&&nodes.length<=9&&compounds.length===1&&
  (compounds[0].parent??null)===(frame?.id??null)&&plainCompoundFrameLeaf(compounds[0],page)&&
  nodes.every(o=>o===compounds[0]||plainCompoundFrameText(o,frame,page))
}
function framedCompoundPicture(o,page){
 const f=page.layers.find(n=>n.id===o.parent);
 if(!f||f.kind!=='frame'||!f.contentFrame||f.parent||f.color!=='transparent'||
    Object.keys(f).some(k=>!['id','kind','name','x','y','w','h','r','opacity','rotation','color','placement','contentFrame','variants'].includes(k))||
    Object.keys(f.variants||{}).some(k=>!/^[012]$/.test(k)||Object.keys(f.variants[k]||{}).some(n=>!['x','y','w','h'].includes(n)))||
    page.groups?.some(g=>g.members.includes(f.id))||figureContainsLayer(f,page)||deviceOnlyRoot(f,page))return false;
 if(!plainCompoundFrameFamily(page,page.layers.filter(n=>n.parent===f.id),f))return false;
 return selectionFrameScreens.every(d=>{
  const v=rawResolved(o,d),b=rawResolved(f,d);
  return !b.hidden&&!b.locked&&!b.r&&!b.rotation&&b.opacity===100&&b.color==='transparent'&&!b.placement?.id&&
   v.x>=b.x-.1&&v.y>=b.y-.1&&v.x+v.w<=b.x+b.w+.1&&v.y+v.h<=b.y+b.h+.1
 })
}

function plainFrameLink(v,page){
 return v.link==null||v.kind==='text'&&Number.isInteger(v.link)&&doc.pages[v.link]&&doc.pages[v.link]!==page;
}
// No group or implicit geometry rewrite. These are already three real free
// frame branches with existing native leaf IDs and an authored paint order.
function freeFrameBranchSelection(page,frames,set){
 if(frames.length!==3||frames.some(o=>o.kind!=='frame'||!treeNative(o,true)||o.parent||o[treeRule]||o.responsiveColumn||
   groupContaining(o.id)||figureContainsLayer(o,page)||deviceOnlyRoot(o,page)))return null;
 const children=frames.map(f=>page.layers.filter(o=>o.parent===f.id)),family=children.flat(),branchKeys=new Set([...frames,...family].map(o=>o.id));
 if(family.length<3||family.length>16||children.some(branch=>branch.length===0||branch.length>6)||
   family.some(o=>!treeNative(o)||!['text','image'].includes(o.kind)||o.kind==='image'&&!plainFramePhoto(o)||
    !plainFrameLink(o,page)||groupContaining(o.id)||figureContainsLayer(o,page)||deviceOnlyRoot(o,page)))return null;
 if(branchKeys.size!==frames.length+family.length||page.layers.some(o=>family.some(k=>k.id===o.parent)))return null;
 const first=page.layers.findIndex(o=>branchKeys.has(o.id)),chunk=page.layers.slice(first,first+branchKeys.size);
 if(chunk.length!==branchKeys.size||chunk.some(o=>!branchKeys.has(o.id)))return null;
 if(page.layers.some(o=>clipboardStates(o).some(v=>v.tapMotion||v.visitorToggle||
   clipboardInternalRefs(v).some(k=>branchKeys.has(k)))))return null;
 return {page,nodes:frames,set,branchKeys};
}
function frameSelectionMembers(){
 if(!doc||bench||master||partEdit||preview||separateBoards()||editing||pathEditing||drafts.size||photoPlacement||
    tool!=='select'||!selectionFrameScreens.includes(dev)||doc.custom||currentVirtualGroup()||sel.length<2||sel.length>50)return null;
 const page=pg(),layers=page.layers,set=new Set(sel),nodes=layers.filter(o=>set.has(o.id));
 // A V1 linked text page can explicitly organize existing safe typography
 // without breaking its shared style. All screens still have to prove the
 // same paint geometry/order in planSelectionFrame, as before.
 const v1TextPage=hasV1LayoutSchema(doc)&&doc.layoutV1&&page.id!==doc.layoutV1.page&&
  nodes.length===layers.length&&nodes.every(o=>!o.parent&&v1SiteFlatLeaf(doc,page,o));
 // Like the existing cross-screen composition checks, bound synchronous work.
 if(layers.length>=240||page.sizes?.[3]||layers.some(o=>Object.keys(o.variants?.[3]||{}).length)||set.size!==sel.length||nodes.length!==set.size)return null;
 if(nodes.some(o=>o.kind==='frame')){
  const editorial=editorialSelectedBranches(page,nodes);
  if(editorial)return editorial.ok?{page,nodes,set,branchKeys:editorial.keys}:null;
   const regions=orderedTextRegionFamily(doc,page,nodes);
   if(regions)return {page,nodes,set,branchKeys:regions.ids};
  const units=orderedUnitFamily(doc,page,nodes);
  if(units)return {page,nodes,set,branchKeys:units.ids};
  return freeFrameBranchSelection(page,nodes,set)
 }
 const mixed=mixedLayoutFamily(page,nodes);
 if(mixed)return mixed.ok?{page,nodes,set,mixed}:null;
 // In Compare admit the small native text and static-raster batch only. The same strict
 // ordinary-layer checks and exact three-screen free-frame plan still apply.
 if(compare&&(nodes.length>4||nodes.some(o=>!['text','image'].includes(o.kind)))&&!orderedSectionLeaves(page,nodes))return null;
 const compoundInSelection=nodes.some(hasSvgCompound);
 if(compoundInSelection&&!plainCompoundFrameFamily(page,nodes))return null;
 if(nodes.some(o=>!['text','rect','circle','path','image'].includes(o.kind)||o.parent||o.part||o.style&&!v1TextPage||o.own||o.local||o.staticBoard!=null||
    deviceOnlyRoot(o,page)||figureContainsLayer(o,page)||groupContaining(o.id)||o.role||
    clipboardStates(o).some(v=>v.locked||v.hidden||v.rotation||!plainFrameLink(v,page)||v.kind==='image'&&!(plainFramePhoto(v)||compoundInSelection&&hasSvgCompound(v))||v.clipPathRef||v.maskArea||
       v.mask&&v.mask!=='none'||v.motion||v.tapMotion||v.visitorToggle||v.placement?.id)||
    o.kind==='path'&&!selectionFrameScreens.every(d=>reusablePureClosedPath(rawResolved(o,d)))))return null;
 if(layers.some(o=>set.has(o.parent)||clipboardStates(o).some(v=>clipboardInternalRefs(v).some(k=>set.has(k))||
    v.tapMotion||v.visitorToggle)))return null;
 // Current published visitor behaviors use physical layer positions for IDs;
 // a page with authored linked state is outside this initial safe operation.
 for(const d of selectionFrameScreens)if(layers.some(o=>{const v=rawResolved(o,d);return v.tapMotion||v.visitorToggle||
   clipboardInternalRefs(v).some(k=>set.has(k))}))return null;
 return {page,nodes,set}
}
function frameSelectionProjection(page,d,keys){
 composePage(page,d);const layers=boardScene(page,d);
 const signature=layers.filter(o=>keys.has(o.id)).map(o=>{
  const v=resolved(o,d);return [o.id,v.x,v.y,v.w,v.h,!!v.hidden,v.paragraph??null,v.following??null,v.hitOwner??null,v.visitorName??null]
 });
 return {h:heightFor(page,d),signature}
}
// Explain the same rejected plan; the caller cannot bypass any safety check.
function planSelectionFrame(info,explain){
 const {page,nodes,set,branchKeys}=info,before=clone(page),after=clone(page),oldKeys=new Set(page.layers.map(o=>o.id));
 const values=selectionFrameScreens.map(d=>frameSelectionProjection(before,d,oldKeys));
 const label=k=>{const o=page.layers.find(t=>t.id===k);return o?"「"+itemName(o).slice(0,22)+"」":"选区内图层"};
 const stop=(d,text)=>{explain?.(deviceNames[d]+"："+text);return null};
 const boxes=values.map(({signature,h},d)=>{
  const bounds=branchKeys??set,group=signature.filter(a=>bounds.has(a[0]));
  if(group.length!==bounds.size){
   if(explain)stop(d,label([...bounds].find(k=>!group.some(a=>a[0]===k)))+"不可见。请检查该屏的显示状态。");
   return null
  }
  const unusable=group.find(a=>a[5]||!a.slice(1,5).every(Number.isFinite)||a[3]<1||a[4]<1);
  if(unusable)return stop(d,label(unusable[0])+(unusable[5]?"已隐藏。请检查该屏的显示状态。":"的尺寸无效。请检查该屏的宽和高。"));
  const x=Math.min(...group.map(a=>a[1])),y=Math.min(...group.map(a=>a[2]));
  const r=Math.max(...group.map(a=>a[1]+a[3])),b=Math.max(...group.map(a=>a[2]+a[4]));
  if(x<0||y<0||r>width(d)+.1||b>h+.1){
   if(explain){
    const side=x<0?[a=>a[1]===x,"左侧",-x,width(d),"宽"]:y<0?[a=>a[2]===y,"上方",-y,h,"高"]:
     r>width(d)+.1?[a=>a[1]+a[3]===r,"右侧",r-width(d),width(d),"宽"]:[a=>a[2]+a[4]===b,"下方",b-h,h,"高"];
    const [match,edge,delta,paper,size]=side;
    stop(d,"请把"+label(group.find(match)?.[0])+"移回画板内（"+edge+"超出 "+round(delta)+" px，画板"+size+" "+round(paper)+" px）。");
   }
   return null
  }
  return {x,y,w:round(r-x),h:round(b-y)}
 });
 if(boxes.some(b=>!b))return null;
 const box=boxes[0],frame=shape('frame',box.x,box.y,box.w,box.h,{contentFrame:true,color:'transparent',placement:null,...(branchKeys?{frameFitH:true}:{})});
 after.layers.unshift(frame);for(const o of after.layers)if(set.has(o.id))o.parent=frame.id;
 for(const d of selectionFrameScreens.slice(1)){
  const k=width(d)/width(0),data=Object.fromEntries(Object.entries(boxes[d]).filter(([key,n])=>n!==round(frame[key]*k)));
  if(branchKeys&&Object.hasOwn(data,'h'))data.frameFitH=true;
  if(Object.keys(data).length)((frame.variants??={})[d]=data)
 }
 if(after.layers.some(o=>set.has(o.id)&&o.kind==='path'&&!plainFramedPhonePath(o,after,info.mixed?.g.id)))return null;
 if(!selectionFrameScreens.every(d=>{
  const projected=frameSelectionProjection(after,d,oldKeys),previous=values[d];
  if(sameField(previous,projected))return true;
  if(explain){
   const difference=previous.signature.find((a,i)=>!sameField(a,projected.signature[i]??null));
   stop(d,(difference?label(difference[0])+"的排版":"画板高度")+"会因为建框而改变。请检查该屏的布局，或缩小选区。");
  }
  return false
 }))return null;
 return frame
}
const frameSelectionScopeNote=()=>"点画板宽度旁边的「排版 · 仅"+deviceNames[dev]+"」，切到「所有屏幕」后再建框。";
function disabledFrameSelection(short,note,inInspector=false){
 const reason=inInspector?'frameSelectionPanelReason':'frameSelectionReason';
 return B("frameSelection","frame","用选区建立画框<small>"+esc(short)+"</small>","menuAction","用选区建立画框 · "+short,
  'disabled aria-describedby="'+reason+'"')+'<p id="'+reason+'"'+(inInspector?' class="hint"':'')+'>'+esc(note)+'</p>';
}
function frameSelectionMenu(inInspector=false){
 const info=frameSelectionMembers();
 if(!info){
  const editorial=editorialSelectedBranches(pg(),pg().layers.filter(o=>sel.includes(o.id)));
  if(editorial&&!editorial.ok)return div('hint',esc(editorial.reason));
  const plate=plateSelectionHandoff();if(plate)return plate;
  if(!mixedLayoutAttempt())return '';
  const family=mixedLayoutFamily(pg(),pg().layers.filter(o=>sel.includes(o.id)));
  return family&&!family.ok?div('hint',esc(family.reason)):''
 }
 if(scope!=='all')return disabledFrameSelection('切到所有屏幕',frameSelectionScopeNote(),inInspector);
 let reason;const frame=planSelectionFrame(info,note=>{reason??=note});
 if(frame)return menu('frameSelection','frame','用选区建立画框','保留位置');
 return (inInspector||compare&&(!info.branchKeys||editorialSelectedBranches(info.page,info.nodes)?.ok))?
  disabledFrameSelection('无法保留位置',reason||'选区含不能原位移入的图层。请缩小选区后重试。',inInspector):'';
}
function frameSelectedObjects(){
 if(scope!=='all')return notice(frameSelectionScopeNote);
 const info=frameSelectionMembers();let reason;const frame=info&&planSelectionFrame(info,note=>{reason??=note});
 if(!frame)return notice(reason||'选区不能在各屏保持原位置，未建立画框。');
 change(()=>{
  // Insert the transparent frame behind existing art without reordering it.
  info.page.layers.unshift(frame);
  for(const o of info.nodes)o.parent=frame.id;
  groupFocus=null;sel=[frame.id];section='layers';foldedParents.delete(frame.id);rememberColumnEnvelope(info.page,frame)
 })
}

// A normal group is a selection, not a layout container. Saving a reusable
// component creates a separate real tree and never reparents the page.
function groupPartSnapshot(g=currentVirtualGroup()){if(groupMaskLabOwnsGroup(g))return null;
 if(!g||scope!=='all'||dev!==0||bench||master||partEdit||preview||compare||separateBoards()||editing||drafts.size)return null;
 const layers=items(),selected=new Set(g.members),nodes=layers.filter(o=>selected.has(o.id));
 if(nodes.length<2||nodes.length!==g.members.length||nodes.some(o=>
  (!['rect','circle','text'].includes(o.kind)&&(o.kind!=='path'||!standalonePath(o)||!reusablePureClosedPath(resolved(o,0))))||o.parent||o.part||o.style||o.own||o.local||o.locked||o.hidden||
  o.staticBoard!=null||o.desktopPart||o.rotation||o.link!=null||o.tapMotion||o.visitorToggle||o.motion||
  o.placement?.id||o.clipPathRef||o.mask&&o.mask!=='none'||Object.keys(o.variants||{}).length||
  layers.some(n=>n.parent===o.id)
 ))return null;
 const paths=new Set(nodes.filter(o=>o.kind==='path').map(o=>o.id));
 if(paths.size&&layers.some(o=>clipboardStates(o).some(v=>clipboardInternalRefs(v).some(k=>paths.has(k)))))return null;
 const first=layers.indexOf(nodes[0]);
 if(nodes.some((o,i)=>layers[first+i]!==o))return null;
 const boxes=nodes.map(o=>resolved(o,0));
 if(boxes.some(o=>![o.x,o.y,o.w,o.h].every(Number.isFinite)||o.w<=0||o.h<=0))return null;
 const x=Math.min(...boxes.map(o=>o.x)),y=Math.min(...boxes.map(o=>o.y));
 const w=Math.max(...boxes.map(o=>o.x+o.w))-x,h=Math.max(...boxes.map(o=>o.y+o.h))-y;
 if(w>doc.width||h>height()||w<1||h<1)return null;
 return {nodes,x,y,w,h}
}
// Register a separate original from freshly identified members. No page
// layer, parent, device variant or existing part identity is reassigned.
function registerDetachedPart(plan,name){
 const root=shape('frame',0,0,plan.w,plan.h,{name,color:'transparent',contentFrame:true});
 const children=cloneTree(plan.nodes,-plan.x,-plan.y);for(const o of children)o.parent=root.id;
 createPart([root,...children],root,name);section='styles'
}
function selectedMaskPartSnapshot(){
 if(!doc||sel.length!==2||bench||master||partEdit||preview||compare||editing||drafts.size||separateBoards()||
    scope!=='all'&&dev!==0)return null;
 const layers=items(),set=new Set(sel),nodes=layers.filter(o=>set.has(o.id));
 const target=nodes.find(o=>o.kind==='image'),source=nodes.find(o=>o.kind==='path');
 if(nodes.length!==2||!target||!source||target.clipPathRef?.id!==source.id||!pathRefShape(target.clipPathRef)||
    !maskSourceShape(source)||typeof target.source!=='string'||hasSvgCompound(target)||staticSvgImage.is(target.source))return null;
 if(nodes.some(o=>o.parent||o.part||o.style||o.own||o.local||o.locked||o.hidden||o.staticBoard!=null||
    deviceOnlyRoot(o)||o.rotation||o.link!=null||o.tapMotion||o.visitorToggle||o.motion||o.placement?.id||
    o.mask&&o.mask!=='none'||Object.keys(o.variants||{}).length||layers.some(n=>n.parent===o.id))||
    source.clipPathRef||layers.some(n=>!set.has(n.id)&&clipboardStates(n).some(v=>clipboardInternalRefs(v).some(k=>set.has(k)))))return null;
 const rects=nodes.map(o=>rawResolved(o,0));
 if(rects.some(o=>![o.x,o.y,o.w,o.h].every(Number.isFinite)||o.w<=0||o.h<=0))return null;
 const x=Math.min(...rects.map(o=>o.x)),y=Math.min(...rects.map(o=>o.y));
 const w=Math.max(...rects.map(o=>o.x+o.w))-x,h=Math.max(...rects.map(o=>o.y+o.h))-y;
 if(w>width(0)||h>Math.min(7000,heightFor(pg(),0))||w<1||h<1)return null;
 return {nodes,x,y,w,h,target}
}
function saveSelectedMaskPart(){
 const plan=selectedMaskPartSnapshot();if(!plan)return;
 const owner=doc,page0=pg(),version=rev,screen=dev,range=scope,chosen=sel.slice();
 promptText('另存为部件（保留原件）',itemName(plan.target),name=>{
  if(doc!==owner||pg()!==page0||rev!==version||dev!==screen||scope!==range||!sameField(sel,chosen))return;
  const fresh=selectedMaskPartSnapshot();if(!fresh)return;
  change(()=>registerDetachedPart(fresh,name));
  notice(range==='all'?'已另存，原件不变。只放桌面请切到「仅桌面」，在项目资源选「本页桌面」。':
   '已另存，原件不变。可在项目资源选「本页桌面」落位。')
 })
}
function saveGroupPart(){
 const g=currentVirtualGroup(),plan=groupPartSnapshot(g),owner=doc,page0=pg(),state=rev;
 if(!plan)return;
 promptText('存为部件 · 保留原组',g.name,name=>{
  if(doc!==owner||pg()!==page0||rev!==state||g!==currentVirtualGroup())return;
  const p=groupPartSnapshot(g);if(!p)return;
   change(()=>registerDetachedPart(p,name));
  notice('已存到「部件与样式」，画布上的原组保持独立。')
 })
}
function dissolveVirtualGroup(){if(groupMaskLabOwnsGroup(currentVirtualGroup()))return notice('请先移除路径蒙版，再解开普通组。');
 const g=currentVirtualGroup();if(!g)return;
 change(()=>{pg().groups=pageGroups().filter(o=>o.id!==g.id);if(!pg().groups.length)delete pg().groups;groupStructure.prune();groupFocus=null})
}
function forgetVirtualMembers(keys){
 if(!pg().groups)return;
 pg().groups=pageGroups().map(g=>{
  const next={...g,members:g.members.filter(k=>!keys.has(k))};
  if(g.structure?.ids.some(k=>keys.has(k)))delete next.structure;
  return next
 }).filter(g=>g.members.length>=2);
 if(!pg().groups.length)delete pg().groups;
 groupStructure.prune()
}
function remapVirtualMembership(g,keys,complete=false){
 const members=g.members.map(k=>keys.get(k)).filter(Boolean);
 return members.length>=2&&(!complete||members.length===g.members.length)?{id:id(),name:g.name,members}:null
}
function ordinaryGroupCopyEligible(g,sources){
 if(!g||g.structure||bench||master||partEdit||preview||compare||separateBoards())return false;
 const selected=new Set(sel),members=new Set(g.members),available=new Set(sources.map(o=>o.id));
 if(members.size!==selected.size||[...members].some(k=>!selected.has(k)||!available.has(k)))return false;
 // Keep the earlier duplication rules for parented groups, linked members,
 // and appearance relationships the independent clone cannot safely remap.
 return !sources.some(o=>members.has(o.id)&&o.parent||o.part||o.staticBoard!=null||deviceOnlyRoot(o)||
  Object.values(o.variants||{}).some(v=>v?.clipPathRef))
}
function copiedOrdinaryGroup(g,sources,copies){
 if(sources.length!==copies.length||!ordinaryGroupCopyEligible(g,sources))return null;
 const keys=new Map(sources.map((o,i)=>[o.id,copies[i].id]));
 const copy=remapVirtualMembership(g,keys,true);if(!copy)return null;
 const prefix='副本 · ';copy.name=prefix+copy.name.slice(0,80-prefix.length);return copy
}
function copyVirtualMembership(page0,page1){
 if(!page0.groups?.length)return;
 const keys=new Map(page0.layers.map((o,i)=>[o.id,page1.layers[i]?.id]));
 page1.groups=page0.groups.map(g=>remapVirtualMembership(g,keys)).filter(Boolean);
 if(!page1.groups.length)delete page1.groups
}
function validVirtualMembership(p,keyOk){
 if(p.groups===undefined)return true;
 if(!Array.isArray(p.groups)||p.groups.length>p.layers.length/2)return false;
 const keys=new Set(p.layers.map(o=>o.id)),seen=new Set();
 return p.groups.every(g=>{
  if(!g||typeof g!=='object'||Object.keys(g).some(k=>!['id','name','members','structure'].includes(k))||
    !keyOk(g.id)||keys.has(g.id)||seen.has(g.id)||typeof g.name!=='string'||!g.name.length||g.name.length>80||
    !Array.isArray(g.members)||g.members.length<2||g.members.length>keys.size)return false;
  seen.add(g.id);
  return g.members.every(k=>{if(!keys.has(k)||seen.has(k))return false;seen.add(k);return true})
 })
}
function virtualLayerIndex(exclude=null){
 const groups=pageGroups().filter(g=>g.id!==exclude&&g.members.some(k=>sceneItems().some(o=>o.id===k&&onStaticBoard(o))));
 if(bench||!groups.length)return '';
 const focus=currentVirtualGroup(),index=new Map(items().map(o=>[o.id,o]));
 return '<div class="plainGroups"><div>普通组</div>'+groups.map(g=>{
  const opened=expandedGroups.has(g.id),selectedGroup=g===focus;
  const disclosure=ico('foldGroup:'+g.id,opened?'chevron-down':'chevron-right',opened?'收起组成员':'展开组成员','groupDisclosure','aria-expanded="'+opened+'"');
  const title=esc(g.name),memberCount=g.members.length;
  return '<div class="row plainGroup '+(selectedGroup?'sel':'')+'">'+disclosure+B('selectGroup:'+g.id,g.structure?'link-2':'layers','<span>'+title+'</span><small>'+memberCount+'</small>','groupName',g.name+' · '+memberCount+' 个对象')+'</div>'+
   (opened?g.members.map(key=>{
    const o=index.get(key);if(!o)return '';
    const visible=!resolved(o).hidden,name=itemName(resolved(o));
    return B('select:'+key,kindIcon[o.kind],'<span>'+esc(name)+'</span>','groupMember '+(sel.length===1&&sel[0]===key?'on':''),name,visible?'':'disabled')
   }).join(''):'')
 }).join('')+'</div><div class="paintOrder">实际图层顺序</div>'
}
// One shared local transform for a persistent group or an explicit selection. It never
// changes grouping, flow, contents, links, masks, or the authored other views.
// A path's permitted paint is simple enough to measure exactly. Round strokes
// extend an unrotated centerline by half the real enabled stroke width.
// Dash lengths and nonround open caps / joins need a different ink contract.
function groupPathPaintSafe(v){
 if(!editablePathShape(v)||v.stroke||v.shadow||v.opacity===0||v.blend&&v.blend!=='normal')return false;
 const open=openNativePath(v),paint=paintList(v);
 if(paint.some(l=>l.mode&&l.mode!=='normal'||l.type==='fill'&&open||
    !['fill','stroke'].includes(l.type)||l.type==='stroke'&&(l.pattern!=='solid'||l.join!=='round'||open&&l.cap!=='round'||l.width<.5||l.width>80)))return false;
 return !open&&v.color!=='transparent'||paint.some(l=>l.enabled&&l.alpha>0);
}
function groupPathInk(v){
 const b=projectedPathPaintBounds(v),pad=Math.max(0,...paintList(v).filter(l=>l.enabled&&l.alpha>0&&l.type==='stroke').map(l=>l.width/2));
 return {x:v.x+b.x-pad,y:v.y+b.y-pad,w:b.w+2*pad,h:b.h+2*pad}
}
const groupScaleInScope=()=>dev===2&&scope==='device'&&tool==='select'&&!bench&&!master&&!preview&&!photoPlacement&&!editing;
function groupScaleMembers(){
 if(!groupScaleInScope()||sel.length<2)return null;
 const g=currentVirtualGroup(),explicit=new Set(sel);
 const members=g?activeVirtualMembers(g):sceneItems().filter(o=>explicit.has(o.id));
 // A marquee or Shift-click does not dissolve, expand or assign any group.
 if(g?!virtualGroupCanMove(g):members.length!==sel.length||!eligibleVirtualNodes(members))return null;
 const keys=new Set(members.map(o=>o.id));
 const basic=new Set(['text','rect','circle','path']),paints=new Set(['fill','linear','radial','stroke']);
 if(members.some(o=>{const v=resolved(o);return o.part||o.style||o.parent||deviceOnlyRoot(o)||!basic.has(o.kind)||v.rotation||v.paragraph||v.hitOwner||
   v.clipPathRef||v.mask&&v.mask!=="none"||v.motion||v.tapMotion||v.visitorToggle||v.placement?.id||
   v.kind==='path'&&!groupPathPaintSafe(v)||
   ![v.x,v.y,v.w,v.h].every(Number.isFinite)||v.w<(v.kind==='path'?.1:1)||v.h<(v.kind==='path'?.1:1)||v.kind==='text'&&(!Number.isFinite(v.size)||!Number.isFinite(v.lh)||v.size<4||v.lh<4)||
   paintList(v).some(l=>!paints.has(l.type)||l.type==="stroke"&&!Number.isFinite(l.width))}))return null;
 if(items().some(o=>keys.has(o.parent)||[o,...Object.values(o.variants||{})].some(v=>v&&
   (keys.has(v.placement?.id)||keys.has(v.clipPathRef?.id)||keys.has(v.tapMotion?.target)||v.visitorToggle?.targets?.some?.(k=>keys.has(k))))))return null;
 return members
}
function groupScaleOutline(board,members){
 const paper=board.getBoundingClientRect(),z=paper.width/width();if(!Number.isFinite(z)||z<=0)return null;
 const data=[],boxes=[];
 for(const o of members){
  const v=resolved(o),node=board.querySelector('[data-obj="'+CSS.escape(o.id)+'"]');if(!node)return null;
  boxes.push({x:v.x,y:v.y,w:v.w,h:v.h});data.push({o,v,node});
  if(v.kind==='path')boxes.push(groupPathInk(v));
  if(v.kind==='text'&&v.text?.trim()){
   const walk=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);let child,ink=false;
   while((child=walk.nextNode())){
    if(!child.textContent.trim()||child.parentElement.closest('[aria-hidden=true],svg'))continue;
    const selection=document.createRange();selection.selectNodeContents(child);
    for(const r of selection.getClientRects())if(r.width&&r.height){
     boxes.push({x:(r.left-paper.left)/z,y:(r.top-paper.top)/z,w:r.width/z,h:r.height/z});ink=true
    }
   }
   if(!ink)return null
  }
 }
 const x=Math.min(...boxes.map(r=>r.x)),y=Math.min(...boxes.map(r=>r.y));
 const w=Math.max(...boxes.map(r=>r.x+r.w))-x,h=Math.max(...boxes.map(r=>r.y+r.h))-y;
 if(![x,y,w,h].every(Number.isFinite)||w<6||h<6||x<-.5||y<-.5||x+w>width()+.5||y+h>height()+.5)return null;
 return {x,y,w,h,z,paper,data}
}
function placeGroupScaleBox(box,r){
 Object.assign(box.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'})
}
/* A comparison pane's painted bleed is not authoring paper. */
function comparisonGroupPaper(board,paper=board?.getBoundingClientRect()){
 const well=$('#well'),side=duo.indexOf(dev);
 if(!compare||duo.length!==2||duo[0]===duo[1]||side<0||!well||!paper||board?.parentElement!==well||board!==$('#board'))return null;
 const r=well.getBoundingClientRect(),pane=comparisonPane(well,side),v=window.visualViewport;
 const l=Math.max(paper.left,r.left+pane.L,r.left,0,v?.offsetLeft??0),
       t=Math.max(paper.top,r.top+pane.T,r.top,0,v?.offsetTop??0),
       rr=Math.min(paper.right,r.left+pane.L+pane.W,r.right,innerWidth,(v?.offsetLeft??0)+(v?.width??innerWidth)),
       bb=Math.min(paper.bottom,r.top+pane.T+pane.H,r.bottom,innerHeight,(v?.offsetTop??0)+(v?.height??innerHeight));
 if(![l,t,rr,bb].every(Number.isFinite)||rr-l<=10||bb-t<=10)return null;
 const camerasNow=duo.map(d=>cameras.get(cameraKey(d)));
 if(camerasNow.some(x=>!x))return null;
 return {well,l,t,r:rr,b:bb,stamp:JSON.stringify([duo,dev,l,t,rr,bb,paper.left,paper.top,paper.width,paper.height,board.style.clipPath,scale,
  ...camerasNow.map(x=>[x.x,x.y,x.z,x.cx,x.cy,x.base])])}
}
function comparisonGroupBoxFits(b,a){
 // Four pixels of handle and an inward pixel for outline.
 return b.paper.left+b.x*b.z>=a.l+5&&b.paper.top+b.y*b.z>=a.t+5&&
  b.paper.left+(b.x+b.w)*b.z<=a.r-5&&b.paper.top+(b.y+b.h)*b.z<=a.b-5
}
function comparisonGroupHandleVisible(handle,a){
 const r=handle.getBoundingClientRect();
 return r.width>0&&r.height>0&&r.left>=a.l&&r.top>=a.t&&r.right<=a.r&&r.bottom<=a.b&&
  document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2)===handle
}
function paintGroupScaleBox(board){
 const members=groupScaleMembers(),b=members&&groupScaleOutline(board,members);if(!b)return;
 const paper=compare?comparisonGroupPaper(board,b.paper):null;if(compare&&(!paper||!comparisonGroupBoxFits(b,paper)))return;
 const el=document.createElement('div');el.className='bbox groupScaleBox';el.setAttribute('aria-hidden','true');
 const target=currentVirtualGroup()?'组':'选区';
 el.innerHTML=['nw','ne','sw','se'].map(c=>'<b data-handle="'+c+'" data-group-handle="'+c+'" title="仅手机 · 等比缩放'+target+'"></b>').join('');
 placeGroupScaleBox(el,b);board.append(el);
 if(paper&&Array.from(el.children).some(handle=>!comparisonGroupHandleVisible(handle,paper))){el.remove();return}
 for(const x of $$('.groupMemberBox',board))x.remove()
}
function groupScaleRatios(b,corner){
 const e=corner.endsWith('e'),s=corner.startsWith('s'),x=e?b.x:b.x+b.w,y=s?b.y:b.y+b.h;
 let low=.15,high=Math.min(8,(e?width()-x:x)/b.w,(s?height()-y:y)/b.h);
 for(const {v} of b.data){
  const min=v.kind==='path'?.1:1;
  low=Math.max(low,min/v.w,min/v.h);
  if(v.kind==='path')for(const l of paintList(v)){if(l.type==='stroke'){low=Math.max(low,.5/l.width);high=Math.min(high,80/l.width)}}
  if(v.kind==='text'){low=Math.max(low,4/v.size,4/v.lh);high=Math.min(high,650/v.size,1000/v.lh)}
 }
 return {x,y,low,high,sx:e?1:-1,sy:s?1:-1}
}
function groupScaleValues(v,anchor,k){
 const q={x:round(anchor.x+(v.x-anchor.x)*k),y:round(anchor.y+(v.y-anchor.y)*k)};
 for(const key of ['w','h','size','lh','spacing','r','stroke','blur','dx','dy'])if(Number.isFinite(v[key]))q[key]=round(v[key]*k);
 const appearance=paintList(v);
 if(appearance.some(l=>l.type==='stroke'))q.paints=appearance.map(l=>l.type==='stroke'?{...l,width:round(l.width*k)}:l);
 return q
}
function commitGroupScale(plan,anchor,k){
 const next=plan.data.map(({o,v})=>({o,values:groupScaleValues(v,anchor,k)}));
 change(()=>{for(const {o,values} of next)for(const [key,value] of Object.entries(values))write(o,key,value,key==='y')})
}
function previewGroupScaleMember(node,v,values){
 const proposed={...v,...values},looks=renderLooks(proposed,esc(proposed.text));
 node.style.cssText=styleOf(proposed)+looks.style;
 node.innerHTML=looks.body
}
function startComparisonGroupScale(down,handle,box,board,b,anchor){
 const area=comparisonGroupPaper(board,b.paper);
 if(!area||!comparisonGroupBoxFits(b,area)||!comparisonGroupHandleVisible(handle,area)||
    !down.isTrusted||!down.isPrimary||down.button!==0||held||modal.open)return;
 const onPaper=e=>e.clientX>=area.l&&e.clientX<area.r&&e.clientY>=area.t&&e.clientY<area.b&&
  board.contains(document.elementFromPoint(e.clientX,e.clientY));
 if(!onPaper(down))return;
 const east=anchor.sx>0,south=anchor.sy>0,inset=5,left=(area.l+inset-b.paper.left)/b.z,right=(area.r-inset-b.paper.left)/b.z,
  top=(area.t+inset-b.paper.top)/b.z,bottom=(area.b-inset-b.paper.top)/b.z;
 const high=Math.min(anchor.high,(east?right-anchor.x:anchor.x-left)/b.w,(south?bottom-anchor.y:anchor.y-top)/b.h);
 if(anchor.low>1||high<1)return;
 const owner=doc,page=pg(),g=currentVirtualGroup(),selection=sel,frozen=sel.slice(),stamp=rev,id=down.pointerId;
 const valid=()=>doc===owner&&pg()===page&&g===currentVirtualGroup()&&sel===selection&&sel.length===frozen.length&&sel.every((n,i)=>n===frozen[i])&&
  rev===stamp&&groupScaleInScope()&&!held&&!modal.open&&box.parentElement===board&&handle.parentElement===box&&b.data.every(({node})=>node.parentElement===board)&&
  comparisonGroupPaper(board)?.stamp===area.stamp;
 try{handle.setPointerCapture(id)}catch{return}
 const life=new AbortController(),signal=life.signal,original={box:box.style.cssText,rows:b.data.map(({node})=>({node,style:node.style.cssText,body:node.innerHTML}))};
 let k=1,moved=false,lastBox;
 const cleanup=(commit=false)=>{
  if(signal.aborted)return;
  life.abort();
  if(handle.hasPointerCapture(id))try{handle.releasePointerCapture(id)}catch{}
  // Do not overwrite a node removed/rebuilt by a subsequent action.
  if(board.isConnected){
   for(const r of original.rows)if(r.last&&r.node.parentElement===board){
    if(r.node.style.cssText===r.last[0])r.node.style.cssText=r.style;
    if(r.node.innerHTML===r.last[1])r.node.innerHTML=r.body
   }
   if(lastBox&&box.parentElement===board&&box.style.cssText===lastBox)box.style.cssText=original.box
  }
  if(commit)commitGroupScale(b,anchor,k)
 };
 const same=e=>e.isTrusted&&e.isPrimary&&e.pointerId===id;
 const cancel=()=>cleanup();
 down.preventDefault();dismiss();
 window.addEventListener('pointermove',ev=>{
  if(!same(ev))return;if(!valid()||!onPaper(ev)||ev.pointerType==='mouse'&&ev.buttons!==1)return cancel();
  const dx=ev.clientX-down.clientX,dy=ev.clientY-down.clientY;
  if(!moved&&Math.hypot(dx,dy)<5)return;moved=true;
  k=clamp(1+(anchor.sx*b.w*dx+anchor.sy*b.h*dy)/(b.z*(b.w*b.w+b.h*b.h)),anchor.low,high);
  for(let i=0;i<b.data.length;i++){
   const {node,v}=b.data[i];previewGroupScaleMember(node,v,groupScaleValues(v,anchor,k));
   original.rows[i].last=[node.style.cssText,node.innerHTML]
  }
  placeGroupScaleBox(box,{x:anchor.x+(b.x-anchor.x)*k,y:anchor.y+(b.y-anchor.y)*k,w:b.w*k,h:b.h*k});lastBox=box.style.cssText
 },{signal,capture:true});
 window.addEventListener('pointerup',ev=>{
  if(!same(ev))return;
  cleanup(moved&&valid()&&onPaper(ev)&&Math.abs(k-1)>=.0005)
 },{signal,capture:true});
 window.addEventListener('pointercancel',ev=>{if(ev.pointerId===id)cancel()},{signal,capture:true});
 window.addEventListener('pointerdown',ev=>{if(ev.pointerId!==id)cancel()},{signal,capture:true});
 handle.addEventListener('lostpointercapture',ev=>{if(ev.pointerId===id)cancel()},{signal});
 window.addEventListener('keydown',ev=>{
  if(ev.key==='Escape'){ev.preventDefault();ev.stopImmediatePropagation();cancel()}
 },{signal,capture:true});
 for(const type of ['blur','resize','wheel','scroll'])window.addEventListener(type,cancel,{signal,capture:true,passive:true});
 for(const type of ['resize','scroll'])window.visualViewport?.addEventListener(type,cancel,{signal,passive:true})
}
function startGroupScale(e,handle){
 const box=handle.closest('.groupScaleBox'),board=$('#board'),members=groupScaleMembers();
 const b=members&&groupScaleOutline(board,members);if(!box||!b)return;
 const anchor=groupScaleRatios(b,handle.dataset.groupHandle);if(anchor.low>anchor.high)return;
 if(compare)return startComparisonGroupScale(e,handle,box,board,b,anchor);
 const owner=doc,page=pg(),g=currentVirtualGroup(),selection=sel,frozen=sel.slice(),stamp=rev;
 const valid=()=>doc===owner&&pg()===page&&g===currentVirtualGroup()&&sel===selection&&sel.length===frozen.length&&sel.every((id,i)=>id===frozen[i])&&rev===stamp&&!compare&&groupScaleInScope()&&box.isConnected;
 const stillOnPaper=ev=>ev.clientX>=b.paper.left&&ev.clientX<=b.paper.right&&ev.clientY>=b.paper.top&&ev.clientY<=b.paper.bottom;
 const originals=b.data.map(({node})=>[node,node.style.cssText,node.innerHTML]);
 let k=1;
 e.preventDefault();dismiss();
 gesture(e,(dx,dy)=>{
  if(!valid())return;
  k=clamp(1+(anchor.sx*b.w*dx+anchor.sy*b.h*dy)/(b.z*(b.w*b.w+b.h*b.h)),anchor.low,anchor.high);
  const shift=(x,y)=>[(x-anchor.x)*(k-1),(y-anchor.y)*(k-1)];
  for(const {node,v} of b.data)previewGroupScaleMember(node,v,groupScaleValues(v,anchor,k));
  const [x,y]=shift(b.x,b.y);placeGroupScaleBox(box,{x:b.x+x,y:b.y+y,w:b.w*k,h:b.h*k})
 },(m,cancel,ev)=>{
  for(const [node,style,body] of originals){node.style.cssText=style;node.innerHTML=body}
  if(!valid())return;
  if(!m||cancel||!stillOnPaper(ev)||Math.abs(k-1)<.0005){placeGroupScaleBox(box,b);return}
  commitGroupScale(b,anchor,k)
 },5)
}
function marqueeRoots(keys){
 const byId=new Map(items().map(o=>[o.id,o])),chosen=new Set(keys);
 return [...chosen].filter(key=>{
  let o=byId.get(key);const visited=new Set([key]);if(!o)return false;
  while(o.parent&&!visited.has(o.parent)){if(chosen.has(o.parent))return false;visited.add(o.parent);o=byId.get(o.parent);if(!o)break}
  return true
 })
}
function beginMarquee(e,board,paperCommit=null){
 const initial=e.shiftKey?sel.slice():[],start={x:e.clientX,y:e.clientY},hint=document.createElement('div');
 hint.className='selectionMarquee';hint.setAttribute('aria-hidden','true');
 const rect=ev=>({left:Math.min(start.x,ev.clientX),top:Math.min(start.y,ev.clientY),right:Math.max(start.x,ev.clientX),bottom:Math.max(start.y,ev.clientY)});
 const stillHere=()=>board.isConnected&&board===$('#board')&&!preview&&tool==='select';
 gesture(e,(dx,dy,ev)=>{
  if(!stillHere())return;
  const r=rect(ev),b=board.getBoundingClientRect();
  hint.style.cssText='left:'+((r.left-b.left)/scale)+'px;top:'+((r.top-b.top)/scale)+'px;width:'+((r.right-r.left)/scale)+'px;height:'+((r.bottom-r.top)/scale)+'px';
  if(!hint.isConnected)board.append(hint)
 },(m,c,ev)=>{
  hint.remove();if(c||!stillHere())return;
  if(!m){if(!e.shiftKey)selected(null,false,paperCommit);return}
  allowCrossDevicePaperCommit(null);
  const r=rect(ev),vis=$('#well').getBoundingClientRect(),index=new Map(items().map(o=>[o.id,o]));
  const candidates=[];
  for(const el of $$('[data-obj]',board)){
   const o=index.get(el.dataset.obj);if(!o||o.locked||resolved(o).hidden||el.classList.contains('maskGuideOnly'))continue;
   let p0=o.parent;const seen=new Set();while(p0&&index.has(p0)&&!seen.has(p0)&&!index.get(p0).locked){seen.add(p0);p0=index.get(p0).parent}
   if(p0&&index.get(p0)?.locked)continue;
   const z=el.getBoundingClientRect();
   if(z.width&&z.height&&z.left>=Math.max(r.left,vis.left)-.25&&z.top>=Math.max(r.top,vis.top)-.25&&z.right<=Math.min(r.right,vis.right)+.25&&z.bottom<=Math.min(r.bottom,vis.bottom)+.25)candidates.push(o.id)
  }
  groupFocus=null;sel=marqueeRoots(initial.concat(candidates));master=special='';tool='select';lastHit={};render()
 })
}
