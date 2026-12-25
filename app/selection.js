'use strict';
// Like the formal editor's virtual group.members: this is a page index, not an
// object, a scene parent or an instruction to change the physical paint order.
let groupFocus=null;
let isolatedGroup=null;
const expandedGroups=new Set();
const pageGroups=(p=pg())=>p.groups||[];
function currentVirtualGroup(){
 return doc&&!bench&&!master&&groupFocus?.page===pg().id&&groupFocus.selection===sel?pageGroups().find(g=>g.id===groupFocus.id):undefined
}
function activeIsolatedGroup(){
 if(!doc||bench||master||preview||!isolatedGroup||isolatedGroup.doc!==doc||isolatedGroup.page!==pg().id)return undefined;
 const g=pageGroups().find(x=>x.id===isolatedGroup.id);
 if(!g||g.structure||groupMaskLabOwnsGroup(g)){isolatedGroup=null;return undefined}
 return g
}
function enterGroupIsolation(g,memberId=null){
 if(!g||g.structure||groupMaskLabOwnsGroup(g))return;
 isolatedGroup={doc,page:pg().id,id:g.id};
 groupFocus=null;
 expandedGroups.add(g.id);
 const pick=memberId&&g.members.includes(memberId)?memberId:activeVirtualMembers(g).find(o=>!resolved(o).hidden)?.id;
 sel=pick?[pick]:[];
 master=special='';tool='select';
 render();
 notice('已进入组「'+g.name+'」隔离编辑 · 点击空白或按 Esc 退出',2600)
}
function exitGroupIsolation(reselectGroup=true){
 const g=activeIsolatedGroup();
 if(!g)return false;
 isolatedGroup=null;
 if(reselectGroup)selectVirtualGroup(g.id,true);else render();
 return true
}
function restoreVirtualFocus(key){
 groupFocus=key&&doc&&!bench&&(pageGroups().some(g=>g.id===key)||pg().nestedClipGroup?.id===key)?{page:pg().id,id:key,selection:sel}:null
}
function groupContaining(key,p=pg()){return !bench&&key?pageGroups(p).find(g=>g.members.includes(key)):undefined}
function childGroupsOf(gid,p=pg()){return pageGroups(p).filter(g=>g.parentGroup===gid)}
function isGroupDescendant(childId,ancestorId,p=pg()){
 if(!childId||!ancestorId)return false;
 if(childId===ancestorId)return true;
 const byId=new Map(pageGroups(p).map(g=>[g.id,g]));
 let cur=byId.get(childId),depth=0;
 while(cur?.parentGroup&&depth++<50){
  if(cur.parentGroup===ancestorId)return true;
  cur=byId.get(cur.parentGroup);
 }
 return false
}
function allGroupMemberIds(g,p=pg(),seen=new Set()){
 if(!g||seen.has(g.id))return [];
 seen.add(g.id);
 const out=[...(g.members||[])];
 for(const sub of childGroupsOf(g.id,p))out.push(...allGroupMemberIds(sub,p,seen));
 return out
}
function topGroupOf(g,p=pg()){
 const byId=new Map(pageGroups(p).map(x=>[x.id,x]));
 let cur=g,depth=0;
 while(cur?.parentGroup&&byId.has(cur.parentGroup)&&depth++<50)cur=byId.get(cur.parentGroup);
 return cur
}
function activeVirtualMembers(g){const ids=new Set(allGroupMemberIds(g));return sceneItems().filter(o=>ids.has(o.id))}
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
 const allIds=allGroupMemberIds(g),list=activeVirtualMembers(g);
 return list.length===allIds.length&&eligibleVirtualNodes(list)
}
function commonDirectPlainGroup(list){
 const gs=list.map(o=>groupContaining(o.id));
 const first=gs[0];
 if(!first)return gs.every(g=>!g)?null:undefined;
 if(first.structure||groupMaskLabOwnsGroup(first))return undefined;
 return gs.every(g=>g===first)?first:undefined
}
function canMakeVirtualGroup(){
 if(bench||master||currentVirtualGroup()||currentNestedClipGroup()||sel.length<2)return false;if(nestedClipSelection())return true;
 const list=items().filter(o=>sel.includes(o.id));
 if(list.length!==sel.length||!eligibleVirtualNodes(list))return false;
 return commonDirectPlainGroup(list)!==undefined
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
 if(!canMakeVirtualGroup())return notice('请选择同一层级、可自由移动且同属一个分组或未编组的对象');
 const list=items().filter(o=>sel.includes(o.id)),ids=list.map(o=>o.id);
 const owner=commonDirectPlainGroup(list);
 const g={id:id(),name:owner?'子组':'组',members:ids,...(owner?{parentGroup:owner.id}:{})};
 change(()=>{
  if(owner){
   owner.members=owner.members.filter(k=>!ids.includes(k));
   expandedGroups.add(owner.id);
  }
  (pg().groups??=[]).push(g);
  selectVirtualGroup(g.id,false);section='layers'
 })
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
function pruneVirtualGroups(p=pg()){
 if(!p.groups)return;
 let changed=true,guard=0;
 while(changed&&guard++<20){
  changed=false;
  const byId=new Map(p.groups.map(g=>[g.id,g]));
  for(const g of p.groups){
   if(g.parentGroup&&!byId.has(g.parentGroup)){delete g.parentGroup;changed=true}
  }
  const drop=p.groups.find(g=>{
   if(g.structure||groupMaskLabOwnsGroup(g))return false;
   const subs=childGroupsOf(g.id,p);
   return allGroupMemberIds(g,p).length<2||(g.members.length===0&&subs.length===1);
  });
  if(drop){
   const parent=drop.parentGroup?byId.get(drop.parentGroup):null;
   if(parent)parent.members.push(...drop.members);
   for(const sub of childGroupsOf(drop.id,p)){
    if(parent)sub.parentGroup=parent.id;else delete sub.parentGroup;
   }
   p.groups=p.groups.filter(x=>x!==drop);
   changed=true;
  }
 }
 if(!p.groups.length)delete p.groups;
 groupStructure.prune()
}
function dissolveVirtualGroup(target=currentVirtualGroup()){
 if(!target)return;
 if(groupMaskLabOwnsGroup(target))return notice('请先移除路径蒙版，再解开普通组。');
 change(()=>{
  const p=pg(),parent=target.parentGroup?pageGroups(p).find(x=>x.id===target.parentGroup):null;
  if(parent)parent.members.push(...target.members);
  for(const sub of childGroupsOf(target.id,p)){
   if(parent)sub.parentGroup=parent.id;else delete sub.parentGroup;
  }
  p.groups=pageGroups(p).filter(o=>o.id!==target.id);
  if(!p.groups.length)delete p.groups;
  groupStructure.prune();
  groupFocus=null;
  if(parent)selectVirtualGroup(parent.id,false);
 })
}
function ejectLayerFromGroup(layerId){
 const g=groupContaining(layerId);
 if(!g||g.structure||groupMaskLabOwnsGroup(g))return false;
 change(()=>{
  const p=pg(),parent=g.parentGroup?pageGroups(p).find(x=>x.id===g.parentGroup):null;
  g.members=g.members.filter(k=>k!==layerId);
  if(parent)parent.members.push(layerId);
  pruneVirtualGroups(p);
  sel=[layerId];groupFocus=null;
 });
 return true
}
function moveLayerToPlainGroup(layerId,targetGroupId){
 const p=pg(),o=items().find(x=>x.id===layerId);
 if(!o||o.locked)return false;
 const target=targetGroupId?pageGroups(p).find(g=>g.id===targetGroupId&&!g.structure&&!groupMaskLabOwnsGroup(g)):null;
 const cur=groupContaining(layerId,p);
 if(cur===target&&!o.parent)return false;
 if(cur&&(cur.structure||groupMaskLabOwnsGroup(cur)))return false;
 change(()=>{
  if(o.parent)delete o.parent;
  if(cur)cur.members=cur.members.filter(k=>k!==layerId);
  if(target&&!target.members.includes(layerId)){
   target.members.push(layerId);
   expandedGroups.add(target.id);
  }
  pruneVirtualGroups(p);
  sel=[layerId];groupFocus=null;
 });
 return true
}
function reparentPlainGroup(groupId,targetParentId){
 const p=pg(),g=pageGroups(p).find(x=>x.id===groupId&&!x.structure&&!groupMaskLabOwnsGroup(x));
 if(!g)return false;
 if(targetParentId){
  const dst=pageGroups(p).find(x=>x.id===targetParentId&&!x.structure&&!groupMaskLabOwnsGroup(x));
  if(!dst||isGroupDescendant(dst.id,g.id,p))return false;
  if(g.parentGroup===dst.id)return false;
  change(()=>{g.parentGroup=dst.id;expandedGroups.add(dst.id);pruneVirtualGroups(p);selectVirtualGroup(g.id,false)});
  return true
 }
 if(!g.parentGroup)return false;
 change(()=>{delete g.parentGroup;pruneVirtualGroups(p);selectVirtualGroup(g.id,false)});
 return true
}
function forgetVirtualMembers(keys){
 if(!pg().groups)return;
 pg().groups=pageGroups().map(g=>{
  const next={...g,members:g.members.filter(k=>!keys.has(k))};
  if(g.structure?.ids.some(k=>keys.has(k)))delete next.structure;
  return next
 });
 pruneVirtualGroups(pg())
}
function remapVirtualMembership(g,keys,complete=false,groupIds=null){
 const members=g.members.map(k=>keys.get(k)).filter(Boolean);
 const nid=groupIds?groupIds.get(g.id):id();
 const parentGroup=g.parentGroup&&groupIds?groupIds.get(g.parentGroup):undefined;
 if(!complete&&!members.length&&!groupIds)return null;
 return {id:nid,name:g.name,members,...(parentGroup?{parentGroup}:{})};
}
function ordinaryGroupCopyEligible(g,sources){
 if(!g||g.structure||bench||master||partEdit||preview||compare||separateBoards())return false;
 const selected=new Set(sel),members=new Set(allGroupMemberIds(g)),available=new Set(sources.map(o=>o.id));
 if(members.size!==selected.size||[...members].some(k=>!selected.has(k)||!available.has(k)))return false;
 // Keep the earlier duplication rules for parented groups, linked members,
 // and appearance relationships the independent clone cannot safely remap.
 return !sources.some(o=>members.has(o.id)&&o.parent||o.part||o.staticBoard!=null||deviceOnlyRoot(o)||
  Object.values(o.variants||{}).some(v=>v?.clipPathRef))
}
function copiedOrdinaryGroup(g,sources,copies){
 if(sources.length!==copies.length||!ordinaryGroupCopyEligible(g,sources))return null;
 const keys=new Map(sources.map((o,i)=>[o.id,copies[i].id]));
 const flatMembers=allGroupMemberIds(g).map(k=>keys.get(k)).filter(Boolean);
 if(flatMembers.length<2)return null;
 const prefix='副本 · ';
 return {id:id(),name:prefix+g.name.slice(0,80-prefix.length),members:flatMembers};
}
function copyVirtualMembership(page0,page1){
 if(!page0.groups?.length)return;
 const keys=new Map(page0.layers.map((o,i)=>[o.id,page1.layers[i]?.id]));
 const groupIds=new Map(page0.groups.map(g=>[g.id,id()]));
 page1.groups=page0.groups.map(g=>remapVirtualMembership(g,keys,false,groupIds)).filter(Boolean);
 pruneVirtualGroups(page1);
 if(!page1.groups?.length)delete page1.groups
}
function validVirtualMembership(p,keyOk){
 if(p.groups===undefined)return true;
 if(!Array.isArray(p.groups)||p.groups.length>Math.max(1,p.layers.length))return false;
 const keys=new Set(p.layers.map(o=>o.id)),seen=new Set(),groupMap=new Map();
 for(const g of p.groups){
  if(!g||typeof g!=='object'||Object.keys(g).some(k=>!['id','name','members','structure','parentGroup'].includes(k))||
    !keyOk(g.id)||keys.has(g.id)||seen.has(g.id)||typeof g.name!=='string'||!g.name.length||g.name.length>80||
    !Array.isArray(g.members)||g.members.length>keys.size)return false;
  if(g.parentGroup!==undefined&&(typeof g.parentGroup!=='string'||!keyOk(g.parentGroup)||g.parentGroup===g.id))return false;
  seen.add(g.id);groupMap.set(g.id,g);
  for(const k of g.members){if(!keys.has(k)||seen.has(k))return false;seen.add(k)}
 }
 for(const g of p.groups){
  if(g.parentGroup){
   if(!groupMap.has(g.parentGroup)||g.structure||groupMap.get(g.parentGroup).structure)return false;
   let cur=groupMap.get(g.parentGroup),depth=0;
   while(cur){if(cur===g||depth++>50)return false;cur=cur.parentGroup?groupMap.get(cur.parentGroup):null}
  }
  if(allGroupMemberIds(g,p).length<2)return false;
 }
 return true
}
function virtualLayerIndex(exclude=null,excludeIds=[]){
 const skip=new Set(excludeIds||[]);if(exclude)skip.add(exclude);
 const groups=pageGroups().filter(g=>!skip.has(g.id)&&g.members.some(k=>sceneItems().some(o=>o.id===k&&onStaticBoard(o))));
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
let groupResizeMode='resize'; // 'resize' = 约束拉伸（保圆角/高光/字号）, 'scale' = 整体等比缩放（字号/圆角/描边/阴影联动）
const groupScaleInScope=()=>!!doc&&tool==='select'&&!bench&&!master&&!partEdit&&!preview&&!photoPlacement&&!editing;
function groupScaleMembers(){
 if(!groupScaleInScope()||sel.length<2)return null;
 const g=currentVirtualGroup(),explicit=new Set(sel);
 const members=g?activeVirtualMembers(g):sceneItems().filter(o=>explicit.has(o.id));
 if(g?!virtualGroupCanMove(g):members.length!==sel.length||!eligibleVirtualNodes(members))return null;
 const keys=new Set(members.map(o=>o.id));
 const allowed=new Set(['text','rect','circle','frame','image','path','embed']);
 if(members.some(o=>{
  const v=resolved(o);
  return o.locked||v.hidden||!allowed.has(o.kind)||![v.x,v.y,v.w,v.h].every(Number.isFinite)||v.w<(v.kind==='path'?.1:1)||v.h<(v.kind==='path'?.1:1)
 }))return null;
 // Include direct children of frames inside the group only if not already in members
 const full=members.slice();
 for(const o of items()){
  if(!keys.has(o.id)&&o.parent&&keys.has(o.parent)&&!o.locked&&!resolved(o).hidden){
   keys.add(o.id);full.push(o);
  }
 }
 return full
}
function groupScaleOutline(board,members){
 const paper=board.getBoundingClientRect(),z=paper.width/width();if(!Number.isFinite(z)||z<=0)return null;
 const data=[],boxes=[];
 for(const o of members){
  const v=resolved(o),node=board.querySelector('[data-obj="'+CSS.escape(o.id)+'"]');if(!node)return null;
  boxes.push({x:v.x,y:v.y,w:v.w,h:v.h});data.push({o,v,node});
  if(v.kind==='path'&&groupPathPaintSafe(v))boxes.push(groupPathInk(v));
 }
 const x=Math.min(...boxes.map(r=>r.x)),y=Math.min(...boxes.map(r=>r.y));
 const w=Math.max(...boxes.map(r=>r.x+r.w))-x,h=Math.max(...boxes.map(r=>r.y+r.h))-y;
 if(![x,y,w,h].every(Number.isFinite)||w<6||h<6)return null;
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
 const el=document.createElement('div');el.className='bbox groupScaleBox'+(groupResizeMode==='scale'?' scaleMode':' resizeMode');el.setAttribute('aria-hidden','true');
 const target=currentVirtualGroup()?'组':'选区';
 const modeTip=groupResizeMode==='scale'?'等比缩放（联动圆角与字号）':'约束拉伸（保圆角与高光 · 按住 Alt 切换等比缩放）';
 const handles=groupResizeMode==='scale'?['nw','ne','sw','se']:['nw','ne','sw','se','n','s','e','w'];
 el.innerHTML=handles.map(c=>'<b data-handle="'+c+'" data-group-handle="'+c+'" title="'+modeTip+' · '+target+'"></b>').join('');
 placeGroupScaleBox(el,b);board.append(el);
 if(paper&&Array.from(el.children).some(handle=>!comparisonGroupHandleVisible(handle,paper))){el.remove();return}
 for(const x of $$('.groupMemberBox',board))x.remove()
}
function groupScaleRatios(b,corner){
 const e=corner.includes('e'),s=corner.includes('s'),x=e?b.x:b.x+b.w,y=s?b.y:b.y+b.h;
 let low=.15,high=8;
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
 const minDim=v.kind==='path'?.1:1;
 for(const key of ['w','h','size','lh','spacing','r','stroke','blur','dx','dy']){
  if(!Number.isFinite(v[key]))continue;
  let val=round(v[key]*k);
  if(key==='w'||key==='h')val=Math.max(minDim,val);
  else if(key==='size'||key==='lh')val=Math.max(4,val);
  else if(key==='r'||key==='stroke'||key==='blur')val=Math.max(0,val);
  q[key]=val;
 }
 const appearance=paintList(v);
 if(appearance.length){
  let changed=false;
  const nextPaints=appearance.map(l=>{
   if(l.type==='stroke'&&Number.isFinite(l.width)){changed=true;return {...l,width:clamp(round(l.width*k),.5,80)}}
   if(['shadow','inner','glow','contourInner'].includes(l.type)){
    changed=true;
    return {...l,x:clamp(round((l.x||0)*k),-240,240),y:clamp(round((l.y||0)*k),-240,240),radius:clamp(round((l.radius||0)*k),0,200),...(Number.isFinite(l.spread)?{spread:clamp(round(l.spread*k),-100,100)}:{})}
   }
   return l;
  });
  if(changed)q.paints=nextPaints;
 }
 return q
}
function groupResizeValues(v,b,nextBox){
 const kx=nextBox.w/b.w,ky=nextBox.h/b.h;
 const leftIn=v.x-b.x,rightIn=(b.x+b.w)-(v.x+v.w),topIn=v.y-b.y,botIn=(b.y+b.h)-(v.y+v.h);
 const isFullPill=Number.isFinite(v.r)&&v.r>=Math.min(v.w,v.h)/2-1.5&&v.r>0;
 const isSmallDot=(v.kind==='circle'||(Math.abs(v.w-v.h)<=2&&isFullPill))&&v.w<=Math.min(48,b.w*0.32)&&v.h<=Math.min(48,b.h*0.65);
 const isTopStrip=v.kind!=='text'&&v.h<=Math.max(18,b.h*0.38)&&topIn<=Math.max(6,b.h*0.16)&&botIn>=b.h*0.35&&v.w>=b.w*0.45;
 const isBotStrip=v.kind!=='text'&&v.h<=Math.max(18,b.h*0.35)&&botIn<=Math.max(6,b.h*0.16)&&topIn>=b.h*0.45&&v.w>=b.w*0.45;
 const isShell=v.kind!=='text'&&leftIn<=Math.max(8,b.w*0.08)&&rightIn<=Math.max(8,b.w*0.08)&&topIn<=Math.max(8,b.h*0.08)&&botIn<=Math.max(8,b.h*0.08);
 let nx,ny,nw,nh;
 if(isSmallDot){
  const cxRatio=(v.x+v.w/2-b.x)/b.w,cyRatio=(v.y+v.h/2-b.y)/b.h;
  nw=v.w;nh=v.h;
  nx=leftIn<b.w*0.25?nextBox.x+leftIn:rightIn<b.w*0.25?nextBox.x+nextBox.w-rightIn-nw:nextBox.x+cxRatio*nextBox.w-nw/2;
  ny=topIn<b.h*0.25?nextBox.y+topIn:botIn<b.h*0.25?nextBox.y+nextBox.h-botIn-nh:nextBox.y+cyRatio*nextBox.h-nh/2;
 }else if(isTopStrip){
  nx=nextBox.x+leftIn;nw=Math.max(8,nextBox.w-leftIn-rightIn);
  ny=nextBox.y+topIn;nh=v.h<=14?v.h:Math.max(4,round(v.h*Math.min(1.5,Math.max(0.65,ky))));
 }else if(isBotStrip){
  nx=nextBox.x+leftIn;nw=Math.max(8,nextBox.w-leftIn-rightIn);
  nh=v.h<=14?v.h:Math.max(4,round(v.h*Math.min(1.5,Math.max(0.65,ky))));
  ny=nextBox.y+nextBox.h-botIn-nh;
 }else if(isShell){
  nx=nextBox.x+leftIn;ny=nextBox.y+topIn;
  nw=Math.max(8,nextBox.w-leftIn-rightIn);nh=Math.max(8,nextBox.h-topIn-botIn);
 }else if(v.kind==='text'){
  const centeredH=Math.abs(leftIn-rightIn)<=Math.max(8,b.w*0.08);
  const centeredV=Math.abs(topIn-botIn)<=Math.max(8,b.h*0.12);
  nw=Math.max(12,round(v.w*kx));
  nh=v.h;
  nx=centeredH?nextBox.x+(nextBox.w-nw)/2:nextBox.x+leftIn*kx;
  ny=centeredV?nextBox.y+(nextBox.h-nh)/2:nextBox.y+topIn*ky;
 }else{
  nx=nextBox.x+leftIn*kx;ny=nextBox.y+topIn*ky;
  nw=Math.max(4,v.w*kx);nh=Math.max(4,v.h*ky);
 }
 const q={x:round(nx),y:round(ny),w:round(Math.max(1,nw)),h:round(Math.max(1,nh))};
 if(Number.isFinite(v.r)&&v.r>0){
  if(isFullPill)q.r=round(Math.min(q.w,q.h)/2);
  else q.r=round(Math.min(v.r,Math.min(q.w,q.h)/2));
 }
 return q
}
function commitGroupScale(plan,anchor,k){
 const next=plan.data.map(({o,v})=>({o,values:groupScaleValues(v,anchor,k)}));
 change(()=>{for(const {o,values} of next)for(const [key,value] of Object.entries(values))write(o,key,value,key==='y')})
}
function commitGroupResize(plan,nextBox){
 const next=plan.data.map(({o,v})=>({o,values:groupResizeValues(v,plan,nextBox)}));
 change(()=>{for(const {o,values} of next)for(const [key,value] of Object.entries(values))write(o,key,value,key==='y')})
}
function applyGroupMacroSize(axis,val){
 const members=groupScaleMembers(),board=$('#board');
 const b=members&&board&&groupScaleOutline(board,members);
 if(!b||!Number.isFinite(val)||val<12)return;
 if(groupResizeMode==='scale'){
  const k=clamp(axis==='w'?val/b.w:val/b.h,0.15,8);
  if(Math.abs(k-1)<0.0005)return;
  commitGroupScale(b,{x:b.x,y:b.y},k);
 }else{
  const nextBox={x:b.x,y:b.y,w:axis==='w'?round(val):b.w,h:axis==='h'?round(val):b.h};
  commitGroupResize(b,nextBox);
 }
}
function adjustGroupMacroRadius(mode,delta=0){
 const members=groupScaleMembers();if(!members)return;
 const shapes=members.filter(o=>['rect','frame'].includes(o.kind));
 if(!shapes.length)return notice('组内没有可调圆角的矩形或画框');
 const boxes=shapes.map(o=>({o,v:resolved(o)}));
 const outer=boxes.reduce((a,b)=>(b.v.w*b.v.h>a.v.w*a.v.h?b:a),boxes[0]);
 change(()=>{
  for(const {o,v} of boxes){
   const maxR=round(Math.min(v.w,v.h)/2);
   let nextR=v.r||0;
   if(mode==='delta'){
    const ratio=outer.v.r>0&&v.r>0?clamp(v.r/outer.v.r,0.25,1.2):1;
    nextR=clamp(round((v.r||0)+delta*ratio),0,maxR);
   }else if(mode==='pill'){
    const inset=Math.max(0,Math.min(v.x-outer.v.x,v.y-outer.v.y));
    nextR=clamp(round(Math.min(v.w,v.h)/2-inset*0.2),0,maxR);
   }else if(mode==='sharp'){
    nextR=0;
   }else if(mode==='set'){
    // Concentric radius: outer gets delta, inner layers subtract their inset automatically!
    const inset=Math.max(0,Math.round(((v.x-outer.v.x)+(v.y-outer.v.y))/2));
    nextR=clamp(round(delta-inset),0,maxR);
   }
   write(o,'r',nextR);
  }
 });
}
function groupMacroMetrics(){
 const members=groupScaleMembers();if(!members)return null;
 const boxes=members.map(o=>resolved(o));
 const x=Math.min(...boxes.map(r=>r.x)),y=Math.min(...boxes.map(r=>r.y));
 const w=round(Math.max(...boxes.map(r=>r.x+r.w))-x),h=round(Math.max(...boxes.map(r=>r.y+r.h))-y);
 const shapes=members.filter(o=>['rect','frame'].includes(o.kind)).map(o=>resolved(o));
 const outer=shapes.length?shapes.reduce((a,b)=>(b.w*b.h>a.w*a.h?b:a),shapes[0]):null;
 return {w,h,outerR:outer?round(outer.r||0):null,shapeCount:shapes.length,memberCount:members.length}
}
function previewGroupScaleMember(node,v,values){
 const proposed={...v,...values};
 if(proposed.kind==='image'||proposed.kind==='embed'){
  node.style.left=proposed.x+'px';node.style.top=proposed.y+'px';node.style.width=proposed.w+'px';node.style.height=proposed.h+'px';
  if(Number.isFinite(proposed.r))node.style.borderRadius=proposed.r+'px';
  return
 }
 const looks=renderLooks(proposed,esc(proposed.text||''));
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
 const h=handle.dataset.groupHandle||'se';
 const isCorner=h.length===2;
 const anchor=groupScaleRatios(b,h);if(anchor.low>anchor.high)return;
 if(compare)return startComparisonGroupScale(e,handle,box,board,b,anchor);
 const owner=doc,page=pg(),g=currentVirtualGroup(),selection=sel,frozen=sel.slice(),stamp=rev;
 const valid=()=>doc===owner&&pg()===page&&g===currentVirtualGroup()&&sel===selection&&sel.length===frozen.length&&sel.every((id,i)=>id===frozen[i])&&rev===stamp&&!compare&&groupScaleInScope()&&box.isConnected;
 const originals=b.data.map(({node})=>[node,node.style.cssText,node.innerHTML]);
 let k=1,lastNextBox=null,usedScale=groupResizeMode==='scale';
 e.preventDefault();dismiss();
 gesture(e,(dx,dy,ev)=>{
  if(!valid())return;
  const wantScale=isCorner&&(groupResizeMode==='scale'||ev.altKey);
  usedScale=wantScale;
  if(wantScale){
   k=clamp(1+(anchor.sx*b.w*dx+anchor.sy*b.h*dy)/(b.z*(b.w*b.w+b.h*b.h)),anchor.low,anchor.high);
   const shift=(x,y)=>[(x-anchor.x)*(k-1),(y-anchor.y)*(k-1)];
   for(const {node,v} of b.data)previewGroupScaleMember(node,v,groupScaleValues(v,anchor,k));
   const [sx,sy]=shift(b.x,b.y);lastNextBox={x:b.x+sx,y:b.y+sy,w:b.w*k,h:b.h*k};
   placeGroupScaleBox(box,lastNextBox);
   measurement(ev,round(lastNextBox.w)+' × '+round(lastNextBox.h)+' · 等比缩放 '+Math.round(k*100)+'%');
  }else{
   const ddx=dx/b.z,ddy=dy/b.z;
   let nx=b.x,ny=b.y,nw=b.w,nh=b.h;
   if(h.includes('e'))nw=Math.max(16,b.w+ddx);
   if(h.includes('w')){nw=Math.max(16,b.w-ddx);nx=b.x+b.w-nw}
   if(h.includes('s'))nh=Math.max(12,b.h+ddy);
   if(h.includes('n')){nh=Math.max(12,b.h-ddy);ny=b.y+b.h-nh}
   if(isCorner&&ev.shiftKey){
    const ratio=b.w/b.h;
    if(Math.abs(nw/b.w-1)>=Math.abs(nh/b.h-1)){nh=Math.max(12,nw/ratio);if(h.includes('n'))ny=b.y+b.h-nh}
    else{nw=Math.max(16,nh*ratio);if(h.includes('w'))nx=b.x+b.w-nw}
   }
   lastNextBox={x:round(nx),y:round(ny),w:round(nw),h:round(nh)};
   for(const {node,v} of b.data)previewGroupScaleMember(node,v,groupResizeValues(v,b,lastNextBox));
   placeGroupScaleBox(box,lastNextBox);
   measurement(ev,round(lastNextBox.w)+' × '+round(lastNextBox.h)+' · 约束拉伸');
  }
 },(m,cancel)=>{
  measurement();
  for(const [node,style,body] of originals){node.style.cssText=style;node.innerHTML=body}
  if(!valid())return;
  if(!m||cancel||!lastNextBox){placeGroupScaleBox(box,b);return}
  if(usedScale){
   if(Math.abs(k-1)<.0005){placeGroupScaleBox(box,b);return}
   commitGroupScale(b,anchor,k);
  }else{
   if(Math.abs(lastNextBox.w-b.w)<.5&&Math.abs(lastNextBox.h-b.h)<.5){placeGroupScaleBox(box,b);return}
   commitGroupResize(b,lastNextBox);
  }
 },4)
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
