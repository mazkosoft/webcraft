'use strict';
let pointLayerMenu=null;
let pointLayerPreview=null;
let pointOriginalPointer=null;
const drafts=new Map();
let photoPick=null,photoPlacement=null;
const menu=(a,n,t,key='')=>B(a,n,esc(t)+(key?'<small>'+esc(key)+'</small>':''),'menuAction',t);
function promptText(title,initial,callback,detail=''){
 dialog(dialogHead(title)+(detail?'<p>'+esc(detail)+'</p>':'')+`<form class="prompt"><input aria-label="${esc(title)}" value="${esc(initial)}" maxlength="80" required><footer>${B('cancel','','取消')}<button class="primary" type="submit">确定</button></footer></form>`);
 const f=$('.prompt input');f.select();$('.prompt').onsubmit=e=>{e.preventDefault();if(!f.value.trim())return;modal.close();callback(f.value.trim())}
}
function modalInfo(t,copy){dialog(dialogHead(t)+'<p>'+copy+'</p>')}
function treeSelectionOffscreen(o,well){
 const node=well.querySelector('#board [data-obj="'+o.id+'"]');if(!node)return false;
 const object=node.getBoundingClientRect(),pane=well.getBoundingClientRect();
 // Only expose a layer with no usable vertical slice; ordinary left-tree
 // selection is not an instruction to center what the author can already see.
 const visible=Math.min(object.bottom,pane.bottom)-Math.max(object.top,pane.top);
 return object.height>0&&visible+.5<Math.min(24,object.height)
}
function selected(k,add=false,paperCommit=null){
 if(k&&!sceneItems().some(o=>o.id===k&&!resolved(o).hidden))return;
 if(!k&&!add)allowCrossDevicePaperCommit(paperCommit);
 groupFocus=null;if(photoPlacement)clearPhotoPlacement();
 if(typeof activeIsolatedGroup==='function'){const iso=activeIsolatedGroup();if(iso&&(!k||!iso.members.includes(k)))isolatedGroup=null}
 if(add)sel=sel.includes(k)?sel.filter(x=>x!==k):[k,...sel];else sel=k?[k]:[];
 if(master&&(one()?.style!==master||sel.length!==1))master=special='';
 if(special==='type'&&one()?.kind!=='text')special='';
 if(!sel.length||sel.length>1)special='';
 if(!sel.length)master='';if(one()){let t=one(),depth=0;while(t?.parent&&depth++<items().length){foldedParents.delete(t.parent);t=items().find(x=>x.id===t.parent)}}
 tool='select';render();
}
function device(d,explicitWorkspaceHandoff=false){setupDevice(d,false,explicitWorkspaceHandoff)}
function takeComparisonDevice(d,explicitDeviceButton=false){
 const prior=compare&&!preview&&!bench&&!master&&!partEdit&&!separateBoards()&&d!==dev&&duo.includes(d)&&sel.length===1?sel[0]:null;
 const owner=doc,page=pg(),textNotice=currentCrossDeviceTextNotice(),inspectText=!!textNotice?.issues.includes(d);
 // An explicit click on the affected screen can bring back the exact authored layer.
 if(inspectText&&textNotice.paperCommit&&!sel.length){
  const o=boardScene(page,d).find(n=>n===textNotice.o);
  if(o&&!rawResolved(o,d).hidden){groupFocus=null;sel=[o.id]}
 }
 if(explicitDeviceButton)suspendTreeArrangementForPaper(d);
 setupDevice(d,false,explicitDeviceButton);
 if(prior&&doc===owner&&pg()===page&&compare&&dev===d&&sel.length===1&&sel[0]===prior){
  const o=one();if(o?.id===prior&&!o.locked&&!resolved(o).hidden&&comparisonLayerOutside(o))reveal(o)
 }
 if(inspectText&&doc===owner&&pg()===page&&dev===d&&one()===textNotice.o)$('.top [data-a="dev:'+d+'"]')?.focus({preventScroll:true})
}
function switchPage(i){pi=i;sel=[];pan=[0,0];zoom=0;master=special='';if(typeof isolatedGroup!=='undefined')isolatedGroup=null;section='layers';render()}
const writable=()=>compareClipReadOnlyGroup()||currentVirtualGroup()&&!virtualGroupCanMove(currentVirtualGroup())?[]:sceneItems().filter(o=>sel.includes(o.id)&&!o.locked&&!resolved(o).hidden&&!compareClipReadOnlySource(o));
function set(k,v){if(!writable().length)return;change(()=>writable().forEach(o=>write(o,k,v)),k)}
function selectionDuplicateLabel(label){const list=groupSelection();return !bench&&!separateBoards()&&list.length&&!list.some(o=>deviceOnlyRoot(o))?label+' · 所有设备':label}
let pathCopyOwner=null,pathCopyCustom=null;
const vectorCopyBaseKeys=new Set(['id','kind','name','x','y','w','h','r','opacity','rotation','color','source','fit','focus','focusY','placement','svgCompound','nativeHole','variants','parent','hidden','locked']);
const vectorCopyDeviceKeys=new Set(['x','y','w','h','r','opacity','rotation','hidden']);
function independentVectorCopyAllowed(list,fromClipboard=false){
 if(list.length!==1||!doc||scope!=='all'||preview||bench||master||partEdit||separateBoards()||!hasCompoundSvgSchema(doc))return false;
 if(fromClipboard&&(pathCopyOwner!==doc.id||pathCopyCustom!==doc.custom))return false;
 const o=list[0];
 if(!hasSvgCompound(o)||o.kind!=='image'||o.parent||o.locked||o.hidden||Object.keys(o).some(k=>!vectorCopyBaseKeys.has(k))||
  Object.values(o.variants||{}).some(q=>!q||Object.keys(q).some(k=>!vectorCopyDeviceKeys.has(k))))return false;
 if(o.svgCompound?.type===svgContourSetType&&!hasContourSvgSchema(doc))return false;
 if(o.svgCompound?.type===svgPathSetType&&!hasPathSetSvgSchema(doc))return false;
 try{return staticSvgImage.is(o.source)&&o.source===compoundSvgSource(o.svgCompound)}catch{return false}
}

// A clipped image and its private outline must arrive together. Keep the
// outline editable; never flatten pixels or retain a cross-page layer ID.
const expandedMaskClipboards=new WeakSet();
function maskCopyContext(){return doc&&scope==='all'&&!preview&&!bench&&!master&&!partEdit&&!compare&&!separateBoards()}
function maskCopyRefs(o){return [o,...Object.values(o.variants||{})].map(v=>v?.clipPathRef).filter(Boolean)}
function maskCopyPlan(list){
 const ids=new Set(list.map(o=>o.id));
 if(!list.some(o=>maskCopyRefs(o).some(r=>!ids.has(r.id))))return {list};
 const target=list.length===1&&list[0],ref=target?.clipPathRef;
 if(!maskCopyContext()||target?.kind!=='image'||!ref||!pathRefShape(ref))return null;
 const source=items().find(o=>o.id===ref.id);
 if(!source||!usableVectorMaskSource(source)||[target,source].some(o=>
  o.parent||o.part||o.style||o.own||o.local||o.locked||o.hidden||deviceOnlyRoot(o)||
  Object.keys(o.variants||{}).length||o.tapMotion||o.visitorToggle||o.link!=null
 ))return null;
 if(maskCopyRefs(source).length)return null;
 return {list:items().filter(o=>o===target||o===source),primary:target.id}
}
function maskCopyBlocked(){return notice('未复制：请在普通页面的「所有屏幕」范围内一起选中图片和裁切路径。')}

function duplicates(c=groupSelection()){if(c?.some(o=>o.responsiveColumn||treeActiveTarget(o)))return notice('随排版画框暂不复制，工程副本会保留。');if(groupMaskLabTouches(c.map(o=>o.id)))return notice('请先移除组路径蒙版再复制，避免只复制一部分。');
 if(!c?.length)return;const stored=c===copyBuffer;
 if(stored&&expandedMaskClipboards.has(c)&&(!maskCopyContext()||pathCopyOwner!==doc.id||pathCopyCustom!==doc.custom))
  return notice('这组裁切请在原工程的普通页面、所有屏幕范围内粘贴。');
 const crop=maskCopyPlan(c);if(!crop)return maskCopyBlocked();
 const primaryIndex=crop.primary?crop.list.findIndex(o=>o.id===crop.primary):-1;
 if(c.some(hasSvgCompound)&&!independentVectorCopyAllowed(c,c===copyBuffer))return notice('未复制：仅可在当前工程的普通页面、所有屏幕范围内复制单个独立矢量。');if(c.some(hasMeasuredFlow)&&c===copyBuffer&&pathCopyOwner!==doc.id)return notice('试排过的正文画框请在本项目内复制。');if(figureCopyBlocked(c))return notice('图件位与其图层暂不支持复制。');if(c.some(hasFrameAxis)&&(bench||separateBoards()||c===copyBuffer&&(pathCopyOwner!==doc.id||pathCopyCustom!==doc.custom)))return notice('横纵布局画框暂仅在原工程的普通页面复制。');if(c.some(hasStackGaps)&&(bench||separateBoards()||c===copyBuffer&&(pathCopyOwner!==doc.id||pathCopyCustom!==doc.custom)))return notice('带端别项间距的画框请在原工程的普通页面复制。');if(c.some(hasPathOverrides)&&(bench||separateBoards()||c===copyBuffer&&(pathCopyOwner!==doc.id||pathCopyCustom!==doc.custom)))return notice("端别路径目前只能在同一项目保留版式复制。");if(c.some(o=>deviceOnlyRoot(o)))return notice("桌面专用部件暂不支持拆散复制。");const nodes=cloneTree(crop.list,18,18,true);
 const groupCopy=stored||crop.primary?null:copiedOrdinaryGroup(currentVirtualGroup(),crop.list,nodes);
 if(separateBoards())for(const o of nodes){o.staticBoard=dev;delete o.variants;if(o.clipPathRef?.id==null)delete o.clipPathRef}change(()=>{sel=primaryIndex>=0?[nodes[primaryIndex].id]:nodes.filter(o=>!o.parent).map(o=>o.id);items().push(...nodes);if(groupCopy){(pg().groups??=[]).push(groupCopy);selectVirtualGroup(groupCopy.id,false)}if(nodes.some(hasPathOverrides))stampDevicePathSchema();if(nodes.some(o=>staticSvgImage.is(o.source)))stampSvgImages();if(nodes.some(hasStackGaps))stampStackGapSchema();if(nodes.some(hasFrameAxis))stampFrameAxisSchema();master='';extend()})
}
function copySelectedObjects(){if(groupMaskLabTouches(groupSelection().map(o=>o.id)))return notice('请先移除组路径蒙版再复制，避免只复制一部分。');
 const nodes=groupSelection();if(nodes.some(o=>o.responsiveColumn||treeActiveTarget(o))){copyBuffer=null;return notice('随排版画框暂不复制，工程副本会保留。')}if(nodes.some(hasSvgCompound)&&!independentVectorCopyAllowed(nodes)){copyBuffer=null;return notice('未复制：先选择所有屏幕范围内的单个独立矢量。')}if(figureCopyBlocked(nodes)){copyBuffer=null;return notice('图件位与其图层暂不支持复制。');}if(nodes.some(o=>deviceOnlyRoot(o)))return notice('桌面专用部件暂不支持拆散复制。');
 const crop=maskCopyPlan(nodes);if(!crop){copyBuffer=null;return maskCopyBlocked()}
 copyBuffer=clone(crop.list);if(crop.primary)expandedMaskClipboards.add(copyBuffer);
 pathCopyOwner=doc.id;pathCopyCustom=doc.custom;rememberLinkedClipboard(nodes);
 return notice(crop.primary?'已复制图片和裁切路径，可切换页面粘贴':'已复制，可切换页面粘贴')
}
// Delete follows the displayed device scope. Only an explicit shared edit
// removes nodes that other layouts still use.
function hideSelectedOnCurrentDevice(set){
 const scene=sceneItems(),byId=new Map(scene.map(o=>[o.id,o])),selected=new Set(set.map(o=>o.id));
 const roots=set.filter(o=>{
  const seen=new Set([o.id]);
  for(let k=o.parent;k&&!seen.has(k);k=byId.get(k)?.parent){if(selected.has(k))return false;seen.add(k)}
  return true
 });
 const hidden=descendantSet(roots.map(o=>o.id));
 for(const o of scene){
  const ref=rawResolved(o).clipPathRef;if(!ref)continue;
  const source=byId.get(ref.id);
  if(hidden.has(o.id)&&(!pathRefShape(ref)||!maskSourceShape(source)))
   return notice('未更改：找不到完整的蒙版来源。请先核对蒙版路径。');
  if(hidden.has(ref.id)&&!hidden.has(o.id))
   return notice('未更改：这条路径仍在裁切未选中的图片。请一起选择裁切图片，或只隐藏图片。')
 }
 change(()=>{for(const o of roots)setLayerVisibility(o,true,dev,true);master=special=''});
 notice('仅在'+deviceNames[dev]+'隐藏 · 可点图层眼睛恢复')
}
function selectionRemovalLabel(){return bench?'删除图层':separateBoards()?'从此画板删除':layerVisibilityLocal()?'仅在'+deviceNames[dev]+'隐藏':'从工程删除'}
function removeSelectedObjects(){if(groupMaskLabTouches(groupSelection().map(o=>o.id)))return notice('请先从普通组移除路径蒙版，再删除这些图层。');
 const set=writable();if(!set.length)return;
 if(set.some(o=>figureContainsLayer(o)&&o.parent))return notice('请从关联画框恢复原版图件，不单独删除图件位图层。');
 if(master&&!bench)return notice('先返回对象编辑，再移除图层。');
 if(layerVisibilityLocal()&&!separateBoards())return hideSelectedOnCurrentDevice(set);
 const owners=set.map(o=>deviceOnlyRoot(o));
 if(owners.some(root=>root&&!set.includes(root)))return notice('请选择整件桌面专用部件再删除。');
 change(()=>{const s=descendantSet(set.map(o=>o.id));forgetVirtualMembers(s);forgetBodyInsetTargets(pg(),s);forgetPhotoLinks(pg(),s);pg().layers=items().filter(o=>!s.has(o.id));if(owners.some(Boolean))stampDesktopSchema();sel=[];special=master=''})
}
function placeGuidedDestination(x,y,para,job){
 const board=$('#board')?.getBoundingClientRect(),well=$('#well')?.getBoundingClientRect(),here=width();
 const box=d=>{
  const t=guideDestinationType(job.path,d),paper=width(d),ratio=paper/here,mobile=d===2,local=d===dev;
  const margin=mobile?16:Math.min(20,paper*.035);
  const right=Math.max(1,(local&&board&&well?clamp((well.right-board.left)/scale,0,paper):paper)-margin);
  const lo=mobile?Math.min(margin,Math.max(0,right-t.size*2)):0;
  const pos=(para?.x??x)*ratio,preferred=mobile&&!local?Math.min(pos,paper*.35):pos;
  const left=round(clamp(preferred,lo,Math.max(lo,right-t.size*4)));
  const wanted=local&&para?.w?para.w:t.size*32,w=Math.max(1,Math.floor(Math.min(wanted,right-left)));
  const vertical=height(d)/height();
  const top=round(clamp(para?para.y*vertical:y*vertical-t.size*.55,0,Math.max(0,height(d)-t.lh)));
  return {...t,x:left,y:top,w,h:Math.max(t.lh,local?(para?.h??0):0)}
 };
 const active=box(dev);
 if(active.w<active.size*2){notice('可用纸面太窄，缩小画布后再放这段说明。');return render()}
 if(parentAt(active.x+active.w/2,active.y+active.h/2,new Set())){notice('用「写说明」在空白纸面放一段文字。');return render()}
 const o=text('输入文字',active.x,active.y,active.size,{...active,color:newTextInk(),paragraph:true,placement:null});
 job.path.explicitDestinationIntro={page:pg().id,id:o.id};
 newItem(o,false,null,{desktop:dev===0?active:box(0),phone:dev===2?active:box(2)});startEdit(o)
}
function guidedHomePhone(o,job){
 const d=2,p=pg(),paper=width(d),k=paper/width(0),margin=16,headline=job.kind==='title';
 const size=headline?28:17,lh=headline?34:24;
 const x=round(clamp(o.x*k,margin,Math.max(margin,paper-margin-size*4)));
 const w=Math.floor(Math.max(1,Math.min(paper-margin-x,o.paragraph?Math.max(size*4,o.w*k):paper))),h=lh;
 let y=round(clamp(o.y*k,margin,Math.max(margin,height(d)-lh)));
 if(!headline){
  const key=job.path.explicitHomeTitle?.id||job.path.writtenLessonTitle?.get(p.id),source=key&&lessonLayer(p,key);
  if(source){
   composePage(p,d);
   const v=resolved(source,d),desk=rawResolved(source,0);
   if(v.kind==='text'&&!v.hidden&&v.opacity>0&&x+w>v.x&&x<v.x+v.w&&o.y>=desk.y)
    y=Math.max(y,Math.ceil(v.y+v.h+16))
  }
 }
 return {x,y,w,h,size,lh,paragraph:true}
}
function placeCanvasText(x,y,z,para,intro=false){
 if(intro?.kind==='destination')return placeGuidedDestination(x,y,para,intro);
 const seed=para&&!intro?null:pointTypeSeed();
 const make=(size,style)=>text('输入文字',para?para.x:x,para?para.y:round(y-size*.55),size,{w:para?para.w:size*5,h:para?para.h:size*1.32,placement:null,...(para?{paragraph:true}:separateBoards()?{}:{pointFit:true}),color:newTextInk(),weight:600,...style});
 const o=intro?.kind==='home'?make(24,{weight:400,lh:32,...(seed?.font?{font:seed.font}:{})}):make(z),reuse=!intro&&seed&&make(seed.size,seed);
 // Don't leak an open-canvas rhythm into a frame or change which parent receives the text.
 const inFrame=n=>parentAt(n.x+1,n.y+n.h/2,new Set());
 const use=reuse&&!inFrame(o)&&!inFrame(reuse);
 // A device-local rhythm is an override, not a change to other screens' defaults.
 const local=use&&scope==='device',next=use&&!local?reuse:o;
 const here=pg(),homeGuide=intro?.kind==='home'||intro?.kind==='title';
 if(intro?.kind==='home')intro.path.explicitHomeIntro={page:here.id,id:next.id};
 if(intro?.kind==='title')intro.path.explicitHomeTitle={page:here.id,id:next.id};
 const phone=homeGuide?guidedHomePhone(next,intro):null;
 if(newItem(next,!intro,local?{...seed,y:reuse.y,w:reuse.w,h:reuse.h}:null,phone?{phone}:null)===false)return;
 if(phone)intro.path.initialPhoneText={id:next.id,page:here.id,rev,phone:JSON.stringify(next.variants[2])};
 startEdit(next)
}
function plainCanvasFrame(kind){return kind==='frame'&&!bench&&!(doc.defaults&&doc.styles.panel)}
function defaultCanvasShape(kind,x,y){
 return shape(kind,x,y,dev===2?148:340,dev===2?98:200,plainCanvasFrame(kind)?{color:'transparent',contentFrame:true}:kind==='rect'?{color:'#e8ecf0',r:10}:{color:'#dce3ec'})
}
function keyPlaceFirstCanvas(kind){
 const board=$('#board').getBoundingClientRect(),well=$('#well').getBoundingClientRect();
 const center=(min,max,l,r)=>round((Math.max(min,l)+Math.min(max,r)-2*min)/(2*scale));
 const x=center(board.left,board.right,well.left,well.right),y=center(board.top,board.bottom,well.top,well.bottom);
 if(kind==='text'){const intro=guideIntroPlacement;if(intro&&!guideIntroArmed(intro)){clearGuideIntroPlacement();return render(guideIntroButton(intro?.kind))}const z=intro&&intro.kind!=='title'?24:dev===2?28:56;if(intro)clearGuideIntroPlacement(false);return placeCanvasText(clamp(x-z*2,0,width()-z),clamp(y,z,height()-z),z,null,intro)}
 const w=dev===2?148:340,h=dev===2?98:200;
 newItem(defaultCanvasShape('frame',clamp(x-w/2,0,Math.max(0,width()-w)),clamp(y-h/2,0,Math.max(0,height()-h))))
}
function newItem(o,pointTool=false,pointTypeOverride=null,introBoards=null){
 if(separateBoards())o.staticBoard=dev;
 else if(dev){const k=doc.width/width();o.variants={[dev]:{}};for(let f of geo)if(typeof o[f]==='number'){o.variants[dev][f]=o[f];o[f]=round(o[f]*k)}}
 if(pointTypeOverride)Object.assign(((o.variants??={})[dev]??={}),pointTypeOverride);
 // Both native device layouts belong to this one new tutorial paragraph.
 if(introBoards){Object.assign(o,introBoards.desktop);Object.assign(((o.variants??={})[2]??={}),introBoards.phone)}
 const r=resolved(o),parent=parentAt(r.x+(r.pointFit?1:r.w/2),r.y+r.h/2,new Set());
 if(treeActiveTarget(parent)){notice('这个已启用的框目前只保现有内容；未新增图层。');return false}
 if(doc.defaults&&!bench&&o.kind==='frame'&&doc.styles.panel)o.style='panel';
 const old=snapshot();push(old);if(staticSvgImage.is(o.source))stampSvgImages();items().push(o);applyParent(o,parent);finishAuthorCommit(old);if(pointTool)markPointType(o);section='layers';master=special='';selected(o.id);if(o.kind==='image')lessonAck('content',{id:o.id})
}
let finishInlineEdit=null,cancelledInlineText=null;
function inlineDraftFor(o){
 const j=cancelledInlineText;
 return j&&o===j.object&&doc===j.owner&&pg()===j.page&&dev===j.device&&scope===j.scope&&partEdit===j.part&&
  bench===j.bench&&rev===j.rev&&resolved(o).text===j.original?j:null
}
function inlineTextButton(className,text,shortcut=''){
 const b=document.createElement('button');b.type='button';b.className=className;b.textContent=text;
 if(shortcut){const k=document.createElement('kbd');k.textContent=shortcut;k.setAttribute('aria-hidden','true');b.append(k)}
 return b
}
function placeInlineTextBar(bar,el){
 const host=bar.parentElement;if(!host||!el.isConnected)return;
 const box=el.getBoundingClientRect(),area=host.getBoundingClientRect(),w=bar.offsetWidth,h=bar.offsetHeight,edge=8;
 if(box.bottom<=area.top||box.top>=area.bottom||box.right<=area.left||box.left>=area.right){bar.style.visibility='hidden';return}
 const x=clamp(box.left-area.left,edge,Math.max(edge,area.width-w-edge));
 const below=box.bottom-area.top+7,above=box.top-area.top-h-7;
 const y=below+h<=area.height-edge?below:above>=edge?above:clamp(below,edge,Math.max(edge,area.height-h-edge));
 bar.style.visibility='';bar.style.left=Math.round(x)+'px';bar.style.top=Math.round(y)+'px'
}
function inlineSelectionFocus(o){
 const el=$('#board [data-obj="'+o.id+'"]');if(!el)return;
 el.tabIndex=-1;el.focus({preventScroll:true})
}
function drawInlineRecovery(){
 const well=$('#well');if(!well||editing)return;
 $('.inlineTextRecovery',well)?.remove();
 if(sel.length!==1)return;
 const o=one(),j=inlineDraftFor(o);if(!j||preview||tool!=='select')return;
 const el=$('#board [data-obj="'+o.id+'"]');if(!el)return;
 const bar=document.createElement('div');bar.className='inlineTextActions inlineTextRecovery';
 const status=document.createElement('span');status.className='inlineCancelStatus';status.textContent='已取消';
 const recover=inlineTextButton('inlineTextRecover','恢复刚才输入');
 recover.onclick=()=>{if(inlineDraftFor(one())===j)startEdit(o,true)};
 bar.append(status,recover);well.append(bar);placeInlineTextBar(bar,el)
}
function startEdit(o,restore=false){
 if(!o||o.kind!=='text'||o.locked||master||editing)return;
 const el=$('#board [data-obj="'+o.id+'"]'),well=$('#well');if(!el||!well)return;
 const owner=doc,ownerPage=pg(),ownerDev=dev,ownerScope=scope,ownerPart=partEdit,ownerBench=bench,original=resolved(o).text;
 const scopeHost=$('.scopeLabel'),oldScope=scopeHost?.innerHTML,kept=()=>doc===owner&&pg()===ownerPage&&dev===ownerDev&&scope===ownerScope&&partEdit===ownerPart&&bench===ownerBench;
 const recovered=restore&&inlineDraftFor(o);if(restore&&!recovered)return;
 const initialLesson=lessonActivePath(),initialPhone=initialLesson?.initialPhoneText;
 const firstPhone=initialPhone?.id===o.id&&initialPhone.page===ownerPage.id&&initialPhone.rev===rev?initialPhone:null;
 if(recovered)cancelledInlineText=null;
 $('.inlineTextRecovery',well)?.remove();
 // The paint layers are suspended during native typing. Never make transparent
 // text or its caret disappear in that editing-only state.
 if(getComputedStyle(el).webkitTextFillColor==='rgba(0, 0, 0, 0)')
  el.dataset.inlineEditInk=['#141414','#000000'].includes(newTextInk())?'dark':'light';
 el.textContent=recovered?recovered.value:original;el.contentEditable='plaintext-only';editing=el;el.spellcheck=false;coach();
 const bar=document.createElement('div');bar.className='inlineTextActions';bar.setAttribute('role','group');bar.setAttribute('aria-label','文字编辑');
 const apply=inlineTextButton('inlineTextApply','完成','Enter'),cancel=inlineTextButton('inlineTextCancel','取消','Esc');
 bar.append(apply,cancel);well.append(bar);
 let composing=false;
 const place=()=>placeInlineTextBar(bar,el),onInput=()=>{liveParagraph(el,o);place()};
 el.oninput=onInput;if(recovered)onInput();else place();
 const sizing=new ResizeObserver(place);sizing.observe(el);sizing.observe(well);
 if(scopeHost)scopeHost.innerHTML='<span class="masterScope">内容 · '+scopeText()+'</span>';if(lessonActivePath())lessonRefresh();
 el.focus({preventScroll:true});
 const rng=document.createRange();rng.selectNodeContents(el);if(recovered)rng.collapse(false);
 const selection=getSelection();selection.removeAllRanges();selection.addRange(rng);
 const done=(cancelled,inPlace=false)=>{
  if(editing!==el)return;
  if(firstPhone&&initialLesson.initialPhoneText===firstPhone)delete initialLesson.initialPhoneText;
  const val=draftValue(el),same=kept();
  editing=null;finishInlineEdit=null;sizing.disconnect();bar.remove();el.removeEventListener('blur',blur);
  el.oninput=el.onkeydown=el.oncompositionstart=el.oncompositionend=null;
  delete el.dataset.inlineEditInk;
  if(!same)return;
  const changed=val!==original&&!!val.trim();
  if(cancelled&&changed){
   cancelledInlineText={owner,page:ownerPage,device:ownerDev,scope:ownerScope,part:ownerPart,bench:ownerBench,object:o,original,value:val,rev};
  }else if(!cancelled&&inlineDraftFor(o))cancelledInlineText=null;
  let glyphFallback=false;
  if(!cancelled&&changed){
   glyphFallback=!ownerBench&&!ownerPart&&glyphStrokeNewTextFallback(ownerPage,o,val);
   let crossing=null;try{crossing=crossDeviceTextBefore(o,ownerPage,val)}catch{}
   const old=snapshot();push(old);preserveFixedPartsForText(ownerPage,o,val);
   if(firstPhone&&firstPhone.rev===old.rev&&JSON.stringify(o.variants?.[2])===firstPhone.phone){
    // Use the real ink width for a short title instead of exposing a blank
    // wide link rectangle. A longer title keeps its safe wrapping cap.
    const phone=o.variants[2],measure=pointGeometry({...rawResolved(o,2),text:val,pointFit:true,paragraph:false});
    phone.w=Math.max(1,Math.min(phone.w,Math.ceil(measure.w)))
   }
   setContent(o,val);if(!o.name)delete o.name;finishAuthorCommit(old);
   try{rememberCrossDeviceText(crossing)}catch{crossDeviceTextNotice=null}
  }
  if(!cancelled&&guide===2)guide=3;
  if(inPlace){
   el.removeAttribute('contenteditable');el.removeAttribute('spellcheck');
   if(scopeHost?.isConnected)scopeHost.innerHTML=oldScope;
   refreshInlineText(o,el);syncCrossDeviceTextMarks();if(lessonActivePath())lessonRefresh()
  }else{
   render();
   const restore=cancelled&&changed&&$('.inlineTextRecover');
   if(restore)restore.focus({preventScroll:true});else inlineSelectionFocus(o)
  }
  if(glyphFallback)notice('文字已保留；内外描边暂按居中预览。导出前请改为居中或关闭该层。',5200);
 };
 const blur=e=>{if(!bar.contains(e.relatedTarget))done(false,true)};
 finishInlineEdit=done;el.addEventListener('blur',blur);
 bar.addEventListener('focusout',e=>{if(e.relatedTarget!==el&&!bar.contains(e.relatedTarget))done(false,true)});
 bar.addEventListener('pointerdown',e=>{if(e.button===0)e.preventDefault()});
 apply.onclick=()=>done(false);cancel.onclick=()=>done(true);
 bar.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();done(true)}});
 el.oncompositionstart=()=>{composing=true};el.oncompositionend=()=>{composing=false};
 el.onkeydown=e=>{
  if(e.isComposing||composing||e.keyCode===229)return;
  if(e.key==='Tab'&&!e.shiftKey){e.preventDefault();e.stopPropagation();apply.focus({preventScroll:true});return}
  if(e.key==='Escape'||(e.key==='Enter'&&!e.shiftKey)){e.preventDefault();e.stopPropagation();done(e.key==='Escape')}
 }
}
function confirmLeave(cb){
 if(drafts.size){if(!confirm('未应用的正文不会保存。放弃这些草稿？'))return;drafts.clear()}if(!dirty)return cb();dialog(dialogHead('保留这次修改？')+'<p>保存后，可以从本机项目继续设计。</p><footer>'+B('drop','','不保存')+B('cancel','','取消')+B('saveLeave','','保存并返回','primary')+'</footer>');
 $('[data-a=drop]').onclick=async()=>{if(await discardCurrentRecovery()){modal.close();cb()}};$('[data-a=saveLeave]').onclick=async()=>{await save();if(!dirty){modal.close();cb()}}
}
function colorPopup(el,k){
 if(k==='color'&&openBasicFillColor(el))return;
 if(!doc||preview||!['color','bg','edge','ink','page'].includes(k))return;
 if(!globalThis.openBasePaint)return notice('颜色面板尚未加载，请稍后重试');
 const page=pg(),o=one(),owner=doc,device=dev,range=scope,style=master,original=partEdit,workspaceMode=bench,revision=rev,targets=writable();
 if(k!=='page'&&(!o||!targets.length))return;
 const authored=k==='page'?page.bg:inspected(o)[k],canClear=k==='color'&&o?.kind==='frame'&&!workspaceMode,empty=canClear&&authored==='transparent';
 const origin=el.getAttribute('aria-label'),dock=el.closest('#right,.floating'),lane=el.closest('.proBody')?'.proBody':el.closest('.insBody')?'.insBody':'',panel=floating;
 const kept=(sameRevision=false)=>doc===owner&&pg()===page&&!preview&&dev===device&&scope===range&&master===style&&partEdit===original&&bench===workspaceMode&&
  (!sameRevision||rev===revision)&&(k==='page'||one()===o&&targets.length===writable().length&&writable().every((x,i)=>x===targets[i]));
 const focusTarget=()=>{
  if(!kept()||floating!==panel)return null;
  if(el.isConnected&&el.getClientRects().length)return el;
  const host=dock?.id?document.getElementById(dock.id):dock?.classList.contains('floating')?$('.floating'):null;
  if(!host)return null;
  const list=$$( (lane?lane+' ':'')+'[data-a="color:'+k+'"]',host).filter(t=>t.getAttribute('aria-label')===origin&&t.getClientRects().length);
  return list.length===1?list[0]:null
 };
 const workspace=()=>{const host=focusTarget()?.closest('#right');return paintWorkspaceArea(host&&(!host.querySelector(':scope>.pro')||host.querySelector(':scope>.railAppearance'))?host:null)};
 const baseStyle=style&&owner.styles?.[style];
 const directShared=k==='color'&&o?.style===style&&['rect','circle'].includes(o.kind)&&
  paperHex(baseStyle?.values?.color)&&!bench&&!partEdit&&!separateBoards()&&!compare;
 const token={};
 const validShared=()=>directShared&&kept(true)&&owner.styles?.[style]===baseStyle;
 const clear=()=>{
  let had=false;
  if(sharedFillColorDraft?.token===token){sharedFillColorDraft=null;had=true}
  if(livePropColorDraft?.token===token){livePropColorDraft=null;had=true}
  return had
 };
 const restore=(had)=>{if(had&&doc===owner&&!preview)paint()};
 let opened=false,picked=false;
 const title=k==='bg'&&o?.kind==='text'?'文字框底色':k==='color'&&o?.kind==='text'?'文字颜色':origin||'颜色';
 globalThis.openBasePaint({color:paperHex(authored)?authored:'#ffffff',alpha:empty?0:1,alphaEnabled:false,hexDigits:6,presets:swatches,
  placementSession:k==='color'?materialPickerSession():null,
  clearLabel:canClear?'无填充':null,title,subject:o?itemName(o):null,workspace,focusTarget,
  preview:({hex})=>{
   if(!opened)return;
   picked=true;
   if(validShared()&&paperHex(hex)){sharedFillColorDraft={token,style,device,valid:validShared,hex};paint()}
   else if(k!=='page'&&kept(true)&&paperHex(hex)){livePropColorDraft={token,field:k,device,ids:new Set(targets.map(n=>n.id)),valid:()=>kept(true),hex};paint()}
  },
  cancel:()=>restore(clear()),
  apply:({hex,clear:emptyColor})=>queueMicrotask(()=>{
   const had=clear();
   if(!kept(true)){restore(had);return}
   if(emptyColor){if(canClear&&(!empty||targets.length>1))set('color','transparent');return}
   if(!picked||!paperHex(hex)||directShared&&(!validShared()||hex.toLowerCase()===authored.toLowerCase())){restore(had);return}
   if(k==='page')pageTint(hex);else set(k,hex)
  })
 });
 opened=true
}
let styleMasterReturn=null;
function styleMasterReturnSession(r=styleMasterReturn){
 if(!r||doc!==r.owner||dev!==r.device||scope!==r.scope||master!==r.key||section!=='styles'||
  preview||bench||partEdit||compare||focusMode||!doc.styles[r.key]||!doc.pages.includes(r.page)||
  r.layer.style!==r.key||r.layer.locked||rawResolved(r.layer).hidden||!boardScene(r.page,r.device).includes(r.layer))return false;
 const place=r.visit||r;
 return pg()===place.page&&sel.length===1&&one()===place.layer&&place.layer.style===r.key&&
  !place.layer.locked&&!resolved(place.layer).hidden
}
function currentStyleMasterReturn(r=styleMasterReturn){return !r?.visit&&styleMasterReturnSession(r)}
function cullStyleMasterReturn(){if(styleMasterReturn&&!styleMasterReturnSession())styleMasterReturn=null}
function styleMasterOriginRow(p,o){
 const r=styleMasterReturn;
 return !!r?.visit&&r.page===p&&r.layer===o&&styleMasterReturnSession(r)
}
function returnStyleOrigin(){
 const r=styleMasterReturn;if(!r?.visit||!styleMasterReturnSession(r))return;
 const i=doc.pages.indexOf(r.page),well=$('#well'),view=r.view;
 const sameView=width()===view.deviceWidth&&well?.clientWidth===view.width&&well?.clientHeight===view.height;
 r.visit=null;pi=i;sel=[r.layer.id];pan=sameView?view.pan.slice():[0,0];zoom=sameView?view.zoom:0;render();
 if(currentStyleMasterReturn(r))$('#left [data-a="showRef:'+i+':'+CSS.escape(r.layer.id)+'"]')?.focus({preventScroll:true})
}
function openStyle(k,entry='shelf'){
 const matches=o=>o.style===k&&!o.locked&&!o.hidden;
 const target=(one()&&matches(one())?one():items().find(matches))||refs(k).find(matches);
 if(!target)return notice('先给可编辑的对象套用这个样式');
 const list=$('#left '+authorScrollPanels[0]),focus=document.activeElement,well=$('#well');
 const returnToTree=focus?.dataset.a==='select:'+target.id&&list?.contains(focus);
 styleMasterReturn=entry!=='shelf'&&!master&&!bench&&!partEdit&&!preview&&!compare&&!focusMode&&section==='layers'&&
  sel.length===1&&target===one()&&pg().layers.includes(target)&&!resolved(target).hidden&&list?.getClientRects().length
  ?{owner:doc,page:pg(),device:dev,scope,key:k,layer:target,section,scroll:list.scrollTop,
    width:list.clientWidth,height:list.clientHeight,contentHeight:list.scrollHeight,
    view:{pan:pan.slice(),zoom,deviceWidth:width(),width:well?.clientWidth,height:well?.clientHeight},
    focus:returnToTree?'tree':entry==='inspector'?'inspector':null}:null;
 pi=doc.pages.findIndex(p=>p.layers.includes(target));sel=[target.id];master=k;special='';section='styles';tool='select';render()
}
function finishSharedStyle(){
 const r=currentStyleMasterReturn()?styleMasterReturn:null;styleMasterReturn=null;master=special='';
 if(r)section=r.section;
 render();
 if(!r||doc!==r.owner||pg()!==r.page||one()!==r.layer||section!==r.section)return;
 const list=$('#left '+authorScrollPanels[0]);
 // Restore after the normal selection reveal, only in the original-sized pane.
 if(list&&list.clientWidth===r.width&&list.clientHeight===r.height&&list.scrollHeight===r.contentHeight)list.scrollTop=r.scroll;
 const id=CSS.escape(r.layer.id),key=CSS.escape(r.key);
 const target=r.focus==='tree'?list?.querySelector('[data-a="select:'+id+'"]'):
   r.focus==='inspector'?$('#right .bind [data-a="master:'+key+'"]'):null;
 if(!target?.getClientRects().length)return;
 if(r.focus==='tree'){const q=target.getBoundingClientRect(),b=list.getBoundingClientRect();if(q.top<b.top||q.bottom>b.bottom)return}
 target.focus({preventScroll:true})
}
// Creating an original is never a local layout operation.
const sharedStyleScopeHint='创建共享样式前，请先切到「所有屏幕」。';
const sharedStyleNeedsAll=()=>!bench&&scope==='device';
function sharedStyleCreateEntry(shelf=false){
 if(!sharedStyleNeedsAll())return shelf?ico('newStyle','plus','从选区创建样式'):menu('newStyle','plus','保存为视觉样式');
 return shelf?ico('newStyle','plus',sharedStyleScopeHint,'','aria-disabled="true"'):
  B('newStyle','plus','保存为视觉样式<small>需所有屏幕</small>','menuAction',sharedStyleScopeHint,'aria-disabled="true"');
}
function createSharedStyle(){
 if(sharedStyleNeedsAll())return notice(sharedStyleScopeHint);
 const o=one();if(!o||o.locked)return notice('先选一个对象');
 const owner=doc,page=pg(),device=dev,range=scope,version=rev,inBench=bench;
 return promptText('创建跨屏幕的共享样式',itemName(o).slice(0,18),name=>{
  if(sharedStyleNeedsAll())return notice(sharedStyleScopeHint);
  if(owner!==doc||page!==pg()||device!==dev||range!==scope||version!==rev||inBench!==bench||o!==one()||o.locked)return;
  const key=id();
  change(()=>{
   // The current camera and sparse device values are not the shared original.
   const actual=inBench?resolved(o):rawResolved({...o,variants:undefined},0),values={};
   for(const f of sty)if(actual[f]!=null)values[f]=inBench&&dev&&geo.includes(f)?round(actual[f]*doc.width/width()):clone(actual[f]);
   doc.styles[key]={name,kind:o.kind,values};o.style=key;delete o.own;
   section='styles';master=special=''
  });
  if(o.style===key&&doc.styles[key])lessonAck('reuse',{id:o.id,style:key})
 },inBench?'':'从共用外观创建。各屏已有的单独排版会保留。')
}
function installStyle(k){
 if(!one()||one().locked)return notice('先选中一个可编辑对象');
 const kind=doc.styles[k].kind||refs(k)[0]?.kind;
 const targets=writable().filter(o=>o.kind===kind&&o.style!==k);
 if(targets.length){change(()=>{for(const o of targets)o.style=k;master=''});for(const o of targets)lessonAck('reuse',{id:o.id,style:k})}
}
function resetSharedStyleOverrides(o){
 const fields=Object.keys(doc.styles[o.style].values);
 for(const f of fields){
  if(o.own)delete o.own[f];
  for(const q of Object.values(o.variants||{}))delete q[f]
 }
 if(o.own&&!Object.keys(o.own).length)delete o.own;
}
function reorder(i){let o=one();if(!o||o.locked||deviceOnlyRoot(o))return;
 if(treeActiveTarget(o))return notice(responsiveTreeOrderHint(o));
 if(o.parent&&items().find(n=>n.id===o.parent)?.responsiveColumn?.enabled&&wouldReorderSharedReading(o,i))return notice(sharedReadingOrderHint);
 change(()=>{items().splice(items().indexOf(o),1);items().splice(clamp(i,0,items().length),0,o)})}
const sharedReadingOrderHint='共用顺序 · 切到所有屏幕';
const responsiveRootNestingHint='随排版画框暂不能放入其他画框。';
function layerReorderIndex(list,from,to,kind){
 const old=list.indexOf(from),at=list.indexOf(to);
 return at-(old<at?1:0)+(kind==='above'?1:0)
}
function wouldReorderSharedReading(o,index){
 if(scope!=='device'||bench||master||separateBoards()||!o?.parent)return false;
 const list=items(),at=list.indexOf(o),dest=clamp(index,0,list.length-1);
 if(at<0||at===dest)return false;
 const crossed=(dest<at?list.slice(dest,at):list.slice(at+1,dest+1)).filter(n=>n.parent===o.parent);
 if(!crossed.length)return false;
 const frame=list.find(n=>n.id===o.parent);
 if(frame?.kind!=='frame'||!freeStackLineage(frame)||deviceOnlyRoot(o))return false;
 // The edit changes the common array. Check even when this screen is free,
 // if any visible standard screen is actually affected as a column.
 const screens=[0,1,2];if(dev===3||doc.custom)screens.push(3);
 return screens.some(d=>{
  const box=rawResolved(frame,d);
  if((!box.flow||frameAxisMode(box)!=='column')&&!frame.responsiveColumn?.enabled||box.hidden||rawResolved(o,d).hidden)return false;
  let parent=frame.parent;
  while(parent){const up=list.find(n=>n.id===parent);if(!up||rawResolved(up,d).hidden)return false;parent=up.parent}
  return crossed.some(peer=>!rawResolved(peer,d).hidden)
 })
}
function layerOrderMenu(o,a,n,label){
 return wouldReorderSharedReading(o,a==='front'?items().length:0)
  ?B(a,n,esc(label)+'<small>'+esc(sharedReadingOrderHint)+'</small>','menuAction blockedReadingOrder',label+' · '+sharedReadingOrderHint,'disabled'):menu(a,n,label)
}

function photoBox(at,vector){
 const ratio=width()/1440,k=vector?Math.min(1,width()/vector.w,height()/vector.h):0,w=round(vector?vector.w*k:1000*ratio),h=round(vector?vector.h*k:630*ratio);
 const b=$('#board')?.getBoundingClientRect(),area=$('#well')?.getBoundingClientRect();
 const viewport=b&&area?(area.top+area.height/2-b.top)/scale:height()*.5;
 const x=round(clamp((at?.x??width()/2)-(at?.corner?0:w/2),0,width()-w)),y=round(clamp((at?.y??viewport)-(at?.corner?0:h/2),0,Math.max(0,height()-h)));
 return {x,y,w,h}
}
function insertPhoto(src,name,at){
 const {x,y,w,h}=at?.box||photoBox(at),o=img(src,x,y,w,h,name);
 if(at?.complete)o.fit='contain';
 // An explicitly picked point on the paper is not implicit paragraph following.
 // Real content frames still own the layout of their members.
 if(at?.corner)o.placement=null;
 // A deliberately arranged second canvas is not a scaled copy of this one.
 // If placement would cover its content, keep the new image below it until composed.
 const placements=[];
 if(!bench&&!separateBoards())for(const d of [0,1,2,3]){
  if(d===dev||d===3&&!doc.custom||!items().some(t=>t.variants?.[d]||dev&&t.variants?.[dev]))continue;
  composePage(pg(),d);
  const k=width(d)/width(),Y=y*k,H=h*k,X=x*k,W=w*k;
  const peers=sceneItems(d).filter(t=>!t.hidden).map(t=>resolved(t,d));
  if(!peers.some(r=>r.y+r.h>Y&&r.y<Y+H&&r.x+r.w>X&&r.x<X+W))continue;
  const gap=Math.max(18,Math.min(42,Math.round(width(d)*.05))),top=Math.ceil(Math.max(0,...peers.map(r=>r.y+r.h))+gap);
  placements.push({d,top,end:Math.ceil(top+H+gap)})
 }
 if(newItem(o)===false)return;
 if(placements.length){
  for(const {d,top,end} of placements){
   ((o.variants??={})[d]??={}).y=top;
   if(end>designHeight(pg(),d))(pg().sizes??={})[d]=end
  }
  render()
 }
}
function samePhotoContext(p){return !!p&&doc===p.doc&&pg()===p.page&&dev===p.dev&&scope===p.scope&&compare===p.compare&&!bench&&!preview}
// A file may still be decoding when the artist clicks or starts a drag.
 // Keep only that gesture in paper coordinates. No placeholder layer or undo
 // entry exists until the normal import checks and the gesture both finish.
function finishPhotoPick(job,media){
 if(photoPick!==job||!samePhotoContext(job))return;
 if(media)job.media=media;
 if(!job.media||job.drawing)return;
 const {intent}=job;
 const placement=photoPlacement={doc,page:pg(),dev,scope,compare,fromStarter:job.fromStarter,...job.media};
 photoPick=null;tool='image';
 if(intent&&job.revision===rev){
  const {start,end,dragged}=intent;
  placement.box=dragged?photoDragBox(start,end,placement.aspect):photoBox(start,placement.vector||placement.svgFrame);
  placement.sized=!!dragged;
  if(placement.box.w>=1&&placement.box.h>=1){commitPhotoPlacement(placement);return}
  placement.sized=false;placement.box=job.media.box
 }
 render();$('#board')?.focus({preventScroll:true})
}
function earlyPhotoGesture(e,job){
 const start=photoPaperPoint(e);if(!start||job.drawing||job.intent)return;
 job.drawing=true;
 gesture(e,()=>{},(dragged,cancel,up)=>{
  if(photoPick!==job||!samePhotoContext(job))return;
  job.drawing=false;
  if(cancel){cancelPhotoPlacement();return}
  const end=photoPaperPoint(up);
  if(end)job.intent={start,end,dragged};
  finishPhotoPick(job)
 },6)
}
function clearPhotoPlacement(){
 photoPick=photoPlacement=null;if(tool==='image')tool='select'
}
function syncPhotoPlacement(){
 if(photoPick&&!samePhotoContext(photoPick))photoPick=null;
 if(photoPlacement&&(!samePhotoContext(photoPlacement)||tool!=='image'))clearPhotoPlacement()
}
function armPhotoPick(fromStarter=false){
 clearPhotoPlacement();photoPick={doc,page:pg(),dev,scope,compare,fromStarter};
 $('#placePicture').click()
}
function paintPhotoPlacement(){
 const p=photoPlacement,board=$('#board');if(!board||!samePhotoContext(p))return;
 board.tabIndex=0;board.setAttribute('aria-label',(p.vector?'待放路径':p.fullSvg?'待放完整 SVG':'待放图片')+'：方向键移动，Enter 放置，Esc 取消');
 let ghost=$('.photoPlacementGhost',board);
 if(!ghost){
  ghost=document.createElement(p.vector?'div':'img');ghost.className='bbox photoPlacementGhost';
  ghost.setAttribute('aria-hidden','true');
  if(p.vector)ghost.innerHTML=pathMarkup(p.vector,p.vector.color,'none',0,'butt','miter','');else{ghost.alt='';ghost.draggable=false;ghost.src=p.src}
  board.append(ghost)
 }
 ghost.hidden=!!p.outside;
 const {x,y,w,h}=p.box;ghost.style.cssText='left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px;'
}
function photoPaperPoint(e){
 const board=$('#board');if(!board||!e.target.closest('#board'))return null;
 const box=board.getBoundingClientRect(),x=(e.clientX-box.left)/scale,y=(e.clientY-box.top)/scale;
 if(x<0||y<0||x>width()||y>height())return null;
 return {x,y,corner:true}
}
function commitPhotoPlacement(p){
 if(photoPlacement!==p||!samePhotoContext(p))return;
 const placement={box:p.box,corner:true,complete:p.sized||p.fullSvg};clearPhotoPlacement();
 if(p.vector){const {x,y,w,h}=placement.box;newItem(shape('path',x,y,w,h,{name:p.name,pathData:p.vector.pathData,color:p.vector.color,placement:null}));return}
 insertPhoto(p.src,p.name,placement);if(p.fullSvg)notice(p.editableProjection?'已导入可编辑 SVG 轮廓 · 原文件未改':svgStrokeHint(one())?'已置入完整 SVG · 一个作品图层':'已置入完整 SVG · 可改此图的描边颜色');
}
function cancelPhotoPlacement(){
 const fromStarter=(photoPlacement||photoPick)?.fromStarter;clearPhotoPlacement();render();
 (fromStarter&&$('.starter [data-a="tool:image"]')||$('.toolstrip [data-a="tool:image"]'))?.focus({preventScroll:true})
}
function photoDragBox(start,end,aspect){
 const dx=end.x-start.x,dy=end.y-start.y,w=Math.min(Math.abs(dx),Math.abs(dy)*aspect),h=w/aspect;
 return {x:round(dx<0?start.x-w:start.x),y:round(dy<0?start.y-h:start.y),w:round(w),h:round(h)}
}
document.addEventListener('pointermove',e=>{
 if(!samePhotoContext(photoPlacement)||photoPlacement.dragging||held)return;
 const point=photoPaperPoint(e);if(!point)return;
 photoPlacement.box=photoBox(point,photoPlacement.vector||photoPlacement.svgFrame);paintPhotoPlacement()
});
const isSVGArtwork=f=>f.type==='image/svg+xml'||String(f.name).toLowerCase().endsWith('.svg');
async function readWebcraftSVG(f){
 if(f.size>staticSvgImage.maximum)throw Error('请选择 2 MB 内的 SVG');
 const bytes=new Uint8Array(await f.arrayBuffer());
 try{return {vector:readPurePathSVG(new TextDecoder('utf-8',{fatal:true}).decode(bytes)),complete:null}}
 catch{
  try{return {vector:null,complete:await staticSvgImage.read(bytes)}}
  catch(originalError){
   const projected=staticSvgImage.projectAsciiIsoCompound(bytes);
   if(!projected)throw originalError;
   const complete=await staticSvgImage.read(projected),editable=compoundSvgTemplate(complete.src);
   if(editable?.type!==svgContourSetType||editable.paths.length!==1||splitSvgContours(editable.paths[0].data.commands).length!==2)throw originalError;
   return {vector:null,complete,editableProjection:true}
  }
 }
}
const rasterArtwork=f=>!!f&&['image/png','image/gif','image/jpeg','image/webp'].includes(f.type)&&f.size<=12000000;
const readRasterArtwork=f=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('无法读取这张图片'));r.readAsDataURL(f)});
let homeArtworkTicket=0;
$('#startArtwork').addEventListener('change',async e=>{
 const f=e.target.files[0];e.target.value='';if(!f||doc)return;
 const ticket=++homeArtworkTicket,home=homeMode,stillHere=()=>ticket===homeArtworkTicket&&!doc&&!modal.open&&homeMode===home;
 try{
  const svg=isSVGArtwork(f),name=f.name.slice(0,f.name.lastIndexOf('.')>0?f.name.lastIndexOf('.'):f.name.length).slice(0,75)||'未命名网页';
  if(!svg&&!rasterArtwork(f))throw Error('请选择 PNG、JPEG、GIF、WebP（12 MB 内）或 SVG（2 MB 内）');
  const media=svg?await readWebcraftSVG(f):null;
  const source=svg?media.complete?.src:await readRasterArtwork(f);
  if(!stillHere())return;
  const first=project(name,[page('首页')]),v=media?.vector||media?.complete;
  if(v){const k=Math.min(1,first.width/v.w,first.height/v.h);
   if(round(v.w*k)<1||round(v.h*k)<1)throw Error('SVG 的长宽比超出当前画板可放置的尺寸')
  }
  launch(first,0,false,false,true);
  if(media?.vector){const {x,y,w,h}=photoBox(undefined,v);
   newItem(shape('path',x,y,w,h,{name,pathData:v.pathData,color:v.color,placement:null}))
  }else if(svg)insertPhoto(source,name,{box:photoBox(undefined,v),complete:true,corner:true});
  else insertPhoto(source,f.name);
 }catch(err){if(stillHere())notice(err.message)}
});
const placeInput=$('#placePicture');
placeInput.addEventListener('cancel',()=>{photoPick=null});
placeInput.addEventListener('change',async e=>{
 const p=photoPick,f=e.target.files[0];e.target.value='';
 if(!samePhotoContext(p)||!f)return;
 p.loading=true;p.revision=rev;
 if(isSVGArtwork(f)){
  try{
   const {vector,complete,editableProjection}=await readWebcraftSVG(f);
   if(photoPick!==p||!samePhotoContext(p))return;
   const v=vector||complete,box=photoBox(undefined,v);if(box.w<1||box.h<1)throw Error('SVG 的长宽比超出当前画板可放置的尺寸');
   clearTimeout(toastTimer);$('#toast').hidden=true;
   const name=f.name.replace(/\.svg$/i,'').slice(0,75)||'SVG';
   finishPhotoPick(p,{vector,src:complete?.src,fullSvg:!!complete,editableProjection,svgFrame:complete?{w:v.w,h:v.h}:null,aspect:v.w/v.h,name,box})
  }catch(err){if(photoPick===p){photoPick=null;notice(err.message)}}
  return
 }
 if(!/^image\/(png|gif|jpeg|webp)$/.test(f.type)||f.size>12000000){photoPick=null;return notice('请选择 12 MB 内的 PNG、JPEG、GIF 或 WebP，或 2 MB 内的受支持 SVG')}
 let src,aspect;
 try{
  src=await new Promise((yes,no)=>{const r=new FileReader();r.onload=()=>yes(r.result);r.onerror=no;r.readAsDataURL(f)});
  const image=new Image();image.src=src;await image.decode();aspect=image.naturalWidth/image.naturalHeight;
  if(!Number.isFinite(aspect)||aspect<=0)throw Error('Invalid raster dimensions')
 }catch{if(photoPick===p){photoPick=null;notice('无法打开这张图片')}return}
 if(photoPick!==p||!samePhotoContext(p))return;
 finishPhotoPick(p,{src,aspect,name:f.name,box:photoBox()})
});
function supplemental(a,el){
 if(a==='keys'){dialog(dialogHead('快捷键')+[...mainTools.map(t=>[t[2],t[3]]),['编辑文字','双击文字图层'],['组内隔离编辑','双击普通组 / Esc 退出'],['原位复制拖动','Alt + 拖动图层'],['选择多个对象','Shift + 单击 / 空白处拖框'],['编组 / 解组','Ctrl + G / Ctrl + Shift + G'],['复制 / 粘贴外观','Ctrl + Alt + C / Ctrl + Alt + V'],['复制选区','Ctrl + D'],['撤销 / 重做','Ctrl + Z / Ctrl + Shift + Z'],['平移画布','空格 + 拖动'],['适应窗口','Ctrl + 0'],['专注模式 / 预览','Tab / P'],['保存到本机','Ctrl + S'],['退出当前操作','Esc']].map(([s,k])=>div('keyRow',s+label(k))).join(''));return true}
 if(a==='about'){modalInfo('Webcraft · 静态网页可视化编辑器','纯离线、零外链依赖的可视化静态网页编辑器，支持三端独立响应排版、光学玻璃材质与样式预设、联动部件复用，以及静态 HTML/CSS ZIP 一键导出。');return true}
 if(a==='start'||a==='mine'||a==='templates'){home(a);return true}
 if(a==='new'){startDialog();return true}
 if(a==='open'){$('#document').click();return true}

 if(a==='cancel'){modal.close();return true}
 if(a==='create'){launch(project($('#projName').value.trim()||'未命名网页',[page('首页')]),+$('.choice.on').dataset.a.split(':')[1],false,false,true);return true}
 if(a==='imageStart'){++homeArtworkTicket;$('#startArtwork').click();return true}
 return false
}

function openNativePageLink(el,focus=false){
 popup(el,'<h4>链接到站内页面</h4>'+doc.pages.map((p,i)=>menu('to:'+i,'file',p.name)).join('')+menu('to:none','unlink','取消链接'),true);
 if(focus)pop.querySelector('button')?.focus({preventScroll:true});
}
function applyNativePageLink(k){
 if(k!=='none'&&writable().length&&doc.pages[+k]){const p=pg().id,target=doc.pages[+k].id,changed=writable().filter(o=>resolved(o).link!==+k);set('link',+k);for(const o of changed)lessonAck('links',{page:p,id:o.id,target});return}
 return set('link',null);
}
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-a]'),link=e.target.closest('[data-jump]');
 const nativePageLink=el&&pop.contains(el)&&el.dataset.a.startsWith('to:');
 if(columnTrialClick(el))return;
 if(preview&&link){e.preventDefault();return followVisitorLink(link)}
 if(!el){if(!pop.contains(e.target)&&!vectorMaskNativeClick(e))dismiss();return}
 const [a,k,v]=el.dataset.a.split(':');if(a==='pageRail')return togglePageRail(el);if(a==='attachPathMask')return linkVectorMask(k,el);if(a==='maskSelectedPair')return applySelectedVectorMask(el);if(a==='replaceSide')return replaceReferenceSide(+k,el);if(a==='showPointLayers')return showPointLayers(el);if(a==='pickPointLayer')return pickPointLayer(k,el);if(a==='groupMaskExperiment'&&openGroupMaskLabChoice(el))return;if(a==='labMaskBack'&&closeGroupMaskLabChoice())return;if(pointLayerMenu&&pop.contains(el)&&!preparePointLayerCommand(a))return;const choice=pop.contains(el)?dockedChoice:null;if(!['acceptColor'].includes(a))dismiss();if(choice)queueMicrotask(()=>focusDockedChoiceOrigin(choice,a==='addFx'||a==='pastePaint'));
 if(protectedStaticAction(a,k))return;
 if(groupStructure.action(a,k))return;
 if(typeof modernMotionCommand==='function'&&modernMotionCommand(a,k))return;
 if(a==='openCodeWorkbench'){if(typeof openCodeWorkbench==='function')openCodeWorkbench();return}
 if(a==='openCssStudio'){if(typeof openCssStudioDialog==='function')openCssStudioDialog(k||'kits');return}
 if(a==='appendCssClass'){
  const o=one();if(!o||o.locked||!k)return;
  const parts=String(o.cssClass||'').split(/\s+/).filter(Boolean);
  for(const tok of k.split(/\s+/).filter(Boolean))if(!parts.includes(tok))parts.push(tok);
  change(()=>{o.cssClass=parts.join(' ').slice(0,160);if(o.variants)for(const q of Object.values(o.variants))if(q)delete q.cssClass});
  return
 }
 if(a==='cycleCanvasCursor'){if(typeof cycleCanvasCursorPref==='function')cycleCanvasCursorPref();return}
 if(globalThis.staticHTMLAction?.(a)||portableAction(a,el)||sharedLayoutAction(a,k)||figureSlotAction(a)||studioCommand(a,k,el)||pageAction(a,k,el)||craftAction(a,k)||siteCommands(a,k,el)||customExtrasAction(a,k,v,el)||supplemental(a,el)||fxCommands(a,k,el))return;
 switch(a){
 case 'recoveryOpen':return useRecovery(+k);
 case 'recoveryDiscard':return confirmRecoveryDiscard(+k);
 case 'recoveryDiscardYes':modal.close();return useRecovery(+k,true);
 case 'sample':return launch(samples[k]);
 case 'sampleCat':sampleCategory=k||'all';return home(homeMode);
 case 'recent':{const selected=saved[k];if(selected&&!selected.template){
   const resume=lessonReturnId===selected.id,local=!isLegacyProject(selected);lessonReturnId=null;
   launch(selected,0,false,local,false,true,null,local&&!resume?savedEditorPage(selected):null);
   if(resume&&doc.id===selected.id){const t=lessonMemory.get(doc.id);if(t)t.reopened=true;startLessonPath()}
  }return}
 case 'remove':{const selected=saved[k];if(!selected||selected.template||isLegacyProject(selected))return;return promptText('输入“删除”以移除本机副本','',async t=>{if(t==='删除'){await storage('delete',selected.id);home(homeMode)}})}
 case 'startDev':$$('.choice').forEach(c=>c.classList.toggle('on',c===el));return
 }
 if(!doc)return;
 switch(a){
 case 'home':return confirmLeave(()=>home());
 case 'save':return save();
 case 'file':return popup(el,menu('saveTemplate','layout-template','存为个人模板')+menu('rename','pencil','重命名')+(separateBoards()?'':menu('openSiteSettings','settings-2','站点设置'))+menu('save','save','保存到本机','Ctrl S')+menu('backup','file-down',hasProtectedVisualSchema(doc)||hasPhotoLinks(doc)||hasPaperViewportSchema(doc)||hasFrameAxisSchema(doc)||hasBodyInsetSchema(doc)||hasMeasuredFlowSchema(doc)||physicalEditorSchema(doc)===stackGapSchema||devicePathCapable(doc)||doc.schema===sharedLayoutsSchema?'下载可编辑工程 · 需新版':'下载可编辑工程')+(lessonEditorHelpAvailable()?menu('searchTutorial','circle-help','搜索教程'):'')+(separateBoards()?'':pathMenu())+menu('publishHelp','globe','发布与更新指引')+'<hr>'+menu('keys','keyboard','快捷键')+menu('home','house','返回主页'));
 case 'searchTutorial':return openLessonEditorHelp();
 case 'rename':return promptText('项目名称',doc.name,s=>change(()=>doc.name=s));
 case 'plateSelect':case 'platePrepare':case 'plateMove':case 'plateTrial':case 'plateSave':case 'plateLocate':case 'plateRoutePrepare':case 'plateRoutePosition':case 'plateRouteCancel':return plateAction(a,k,v,el);
 case 'scope':return popup(el,'<h4>样式与位置的修改范围</h4>'+menu('local',devices[dev],'仅'+deviceNames[dev],scope==='device'?'当前':'')+menu('global','layers','所有屏幕',scope==='all'?'当前':'')+'<p>仅当前屏幕可单独调整位置与样式。文字、图片和图层归属各屏共用，移入画框也会影响其他屏幕。「所有屏幕」会统一当前参数。</p>');
 case 'local':case 'global':if(a==='global')resumeTreeArrangementInAllScreens();scope=a==='local'?'device':'all';return render();
 case 'compare':return toggleComparison();
 case 'pairDevice':return takeComparisonDevice(+k,true);
 case 'editText':return startEdit(one());
 case 'screens':return popup(el,tabScreen());
 case 'visitorWidth':return askVisitorWidth();
 case 'dev':if(preview)return changeVisitorDevice(+k);return takeComparisonDevice(+k,true);
 case 'tab':{
  const resources=k==='styles',focusShelf=()=>$('#left .tabs [data-a="tab:styles"]')?.focus({preventScroll:true});
  if(resources&&v==='project'&&section===k&&!master){focusShelf();return}
  if(master)special='';master='';section=k;render();
  if(resources)focusShelf();
  return
 }
 case 'undo':return historyStep();case 'redo':return historyStep(true);
 case 'preview':{const source=lessonActive(5)&&el.closest('.tour')?doc.pages.find(p=>p.id===lesson.current.page):pg();if(source)return beginVisitor(source);return}
 case 'exitPreview':return leaveVisitor();case 'editVisitedPage':return leaveVisitor(true);
 case 'editVisitorDevice':return editVisitedPhone();
 case 'svgStrokeRetouch':return openSvgStroke(el);
 case 'setupOrder':return editTreeSetupOrder(el);
 case 'treeFixLink':return beginTreeLinkFix(k,el);
 case 'treeReturnSetup':return returnTreeLinkFix(el);
 case 'applyTreePortfolio':return applyTreePortfolio(el);
 case 'previewGalleryOrder':return treeGallerySetup(el);
 case 'galleryBack':return treeGalleryReviewBack(el);
 case 'galleryApply':return treeGalleryApply(el);
 case 'treePreviewEdit':return returnTreePreviewToSetup(el);
  case 'treePrepare':return prepareResponsiveTree();
 case 'pairPrepare':return prepareEditorialPair();case 'pairSetupCancel':return cancelEditorialSetup();case 'pairPreview':return beginEditorialPreview();case 'v1PairPreview':return beginV1EditorialPreview();case 'v1PairEnable':return v1EnableLayout(el);case 'v1TextPageFit':return v1ToggleTextPage(el);case 'v1TextPageEnable':return v1EnableTextPageTrial(el);case 'v1SavedPairFit':return v1ToggleSavedPairFit(el);case 'pairEdit':return returnEditorialPreview(el);
 case 'treeSetupCancel':return cancelTreeArrangement();
 case 'treeRunPreview':return beginTreeArrangementPreview();
 case 'treeOrder':return commitResponsiveOrder(k);
 case 'outerTreeOrder':return beginOuterOrderChange(k,v);
 case 'outerOrderCancel':return clearOuterOrderDraft();
 case 'outerOrderApply':return acceptOuterOrderChange();
 case 'mixedTrialVisit':return openMixedTrialVisitor(el);case 'mixedTrialClose':return closeMixedSetup();case 'mixedTrialStart':return mixedTrialStart(el);case 'columnPrepare':{const f=one(),m=mixedTrialInfo(f);return m?beginMixedColumn(f,m):prepareResponsiveColumn()}case 'columnCancel':return cancelResponsiveColumn();
 case 'orderedSectionEnable':return enableOrderedSection(el);
 case 'orderedSectionPrepare':case 'orderedSectionRun':case 'orderedSectionEdit':case 'orderedSectionMove':return orderedSectionAction(a,k,v,el);
 case 'columnEnable':return enableResponsiveColumn();case 'columnMode':return toggleResponsiveColumn(k==='follow');
 case 'phoneTypePreview':return openPhoneType();case 'phoneTypeApply':return applyPhoneType();
 case 'pickFavicon':$('#faviconPick')?.click();return;
 case 'clearFavicon':if(doc.favicon){change(()=>{delete doc.favicon});if(typeof refreshOpenSiteSettings==='function')refreshOpenSiteSettings('meta')}return;
 case 'export':return activeMixedVisitor()?undefined:exportDialog();case 'zip':return ship(false);case 'backup':return backup();case 'backupWithoutPhotoLinks':return downloadPortablePhotoCopy();
 case 'pageList':return popup(el,doc.pages.map((p,i)=>menu('page:'+i,'file',p.name)).join('')+'<hr>'+menu('pageAdd','plus','新建页面'));
 case 'page':if(preview){const p=doc.pages[+k];if(p)beginVisitor(p);return}lessonStoryPageChoice(pg(),doc.pages[+k]);return switchPage(+k);
 case 'pageAdd':return promptText('新建页面','页面 '+(doc.pages.length+1),s=>{const source=pg().id,old=snapshot();push(old);const p=freshPage(s);doc.pages.push(p);recordRecovery(old);switchPage(doc.pages.length-1);lessonAck('page',{page:p.id,source})});
 case 'pageMenu':{
  const idx=+k;
  return popup(el,menu('renamePage:'+idx,'pencil','重命名页面')+menu('pageCopy:'+idx,'copy','复制页面')+(separateBoards()?'':menu('openSiteSettings:meta:'+idx,'settings-2','页面标题与站点设置'))+(doc.pages.length>1?'<hr>'+menu('pageDelete:'+idx,'trash-2','删除页面'):''));
 }
 case 'pageDelete':{
  const idx=+k;
  if(!Number.isInteger(idx)||!doc.pages[idx])return;
  if(doc.pages.length<=1)return notice('至少保留一个页面');
  change(()=>{
   doc.pages.splice(idx,1);
   for(const p of doc.pages){
    for(const o of p.layers){
     const fix=obj=>{if(obj&&Number.isInteger(obj.link)){if(obj.link===idx)obj.link=null;else if(obj.link>idx)obj.link--}};
     fix(o);
     for(const q of Object.values(o.variants||{}))fix(q);
    }
   }
   pi=clamp(pi>idx?pi-1:pi,0,doc.pages.length-1);
   sel=[];special='';openDetail='';
  });
  return notice('已删除页面');
 }
 case 'renamePage':return promptText('页面名称',doc.pages[k??pi].name,s=>change(()=>doc.pages[k??pi].name=s));
 case 'pageCopy':{
  const original=doc.pages[k??pi];if(!original)return;
  if(original.layers.some(o=>o[treeRule]))return notice('此页含随排版外框，暂不支持复制整页。可下载可编辑工程保留它。');
  if(groupMaskLabPageHas(original))return notice('试验版暂不能复制含组路径蒙版的页面。');
  if(original.layers.some(o=>figureDefinition(doc,o)))return notice('含图件位的页面暂不支持直接复制。');
  if(desktopRoots(original).length||phoneRoots(original).length)return notice('含桌面专用部件的页面暂不支持直接复制。');
  const p=clone(original),ids=new Map(original.layers.map(o=>[o.id,id()]));p.id=id();p.name+=' 副本';delete p.referenceGuides;
  p.layers=cloneTree(original.layers,0,0,false,ids);copyVirtualMembership(original,p);
  if(original.layers.some(o=>isOrderedSectionRule(o[columnField])))try{remapCopiedOrderedSection(doc,original,p,ids)}catch(e){return notice(e.message,6500)}
  const old=snapshot();push(old);doc.pages.push(p);recordRecovery(old);return switchPage(doc.pages.length-1)
 }
 case 'groupMaskExperiment':case 'labMaskSet':case 'labMaskToggle':case 'labMaskRemove':return groupMaskLabEdit(a,k,el);case 'selectGroup':{if(e.shiftKey&&toggleMixedAuthorGroup(k))return;const railBack=el.hasAttribute('data-rail-task-return');if(nestedClipSelect(k)){if(railBack&&document.activeElement===document.body)$('#right .railTaskTarget strong')?.focus({preventScroll:true});return}const keep=el.closest('[data-clip-row],#right .clipRoleContext');selectVirtualGroup(k);if(keep)clipWorkspaceFocus();return}
 case 'clipWorkspaceMode':case 'clipWorkspaceFold':return clipWorkspaceNavigate(a,el);
 case 'nestedClipChoose':case 'nestedClipSet':case 'nestedClipToggle':case 'nestedClipRemove':return nestedClipChoice(a,k,el);
 case 'nestedClipFold':{
  if(!$('#left')?.contains(el)||nestedClipForPage()?.r.id!==k)return;
  if(expandedGroups.has(k))expandedGroups.delete(k);else expandedGroups.add(k);
  render();$('#left [data-a="nestedClipFold:'+CSS.escape(k)+'"]')?.focus({preventScroll:true});return
 }
 case 'groupInnerShadowAdd':case 'groupInnerShadowColor':case 'groupInnerShadowToggle':case 'groupInnerShadowRemove':case 'groupInnerShadowSingle':return groupInnerShadowAction(a,el);
 case 'groupShadowAdd':case 'groupShadowToggle':case 'groupShadowRemove':case 'groupShadowColor':return groupShadowAction(a,el);
 case 'foldGroup':if(expandedGroups.has(k))expandedGroups.delete(k);else expandedGroups.add(k);render();return;
 case 'punchHole':return punchHole();
 case 'finishHole':{
  if(!punchedPath(one())||!pathEditingLayer(one()))return;
  const which=pathEditing.contour;
  pathGesture=pathEditing=null;render();
  $('#right [data-a="compoundContour:'+which+'"]')?.focus({preventScroll:true});return
 }
 case 'frameSelection':return frameSelectedObjects();
 case 'setLayoutMode':{
  const o=one();if(!o||o.kind!=='frame'||o.locked)return;
  if(!['free','row','column','grid'].includes(k))return;
  const setShared=(obj,key,val)=>{
   if(val===undefined)delete obj[key];else obj[key]=val;
   if(obj.variants)for(const q of Object.values(obj.variants))if(q&&Object.hasOwn(q,key))delete q[key];
  };
  change(()=>{
   if(k==='free'){
    setShared(o,'layoutMode',undefined);setShared(o,'flow',false);
   }else{
    setShared(o,'layoutMode',k);setShared(o,'flow',true);
    if(!Number.isFinite(o.flowGap))setShared(o,'flowGap',16);
    if(!Number.isFinite(o.flowPad))setShared(o,'flowPad',16);
    if(k==='grid'&&!Number.isFinite(o.gridCols))setShared(o,'gridCols',3);
    if(o.phoneStack===undefined)setShared(o,'phoneStack',true);
    if(o.frameFitH===undefined)setShared(o,'frameFitH',true);
   }
  });
  notice(k==='free'?'已切换为自由定位':'已启用「'+({row:'横排',column:'纵排',grid:'网格'}[k])+'」响应式布局');
  return
 }
 case 'setLayoutCols':{
  const o=one(),n=clamp(Math.round(+k),2,4);
  if(o?.kind==='frame'&&!o.locked)change(()=>{o.gridCols=n;if(o.variants)for(const q of Object.values(o.variants))if(q)delete q.gridCols});
  return
 }
 case 'setLayoutAlign':{
  const o=one();
  if(o?.kind==='frame'&&!o.locked&&['start','center','end','between'].includes(k))change(()=>{o.flowAlign=k;if(o.variants)for(const q of Object.values(o.variants))if(q)delete q.flowAlign});
  return
 }
 case 'toggleLayoutPhoneStack':{
  const o=one();
  if(o?.kind==='frame'&&!o.locked)change(()=>{const next=resolved(o).phoneStack===false;o.phoneStack=next;if(o.variants)for(const q of Object.values(o.variants))if(q)delete q.phoneStack});
  return
 }
 case 'toggleLayoutFitH':{
  const o=one();
  if(o?.kind==='frame'&&!o.locked)change(()=>{const next=resolved(o).frameFitH===false;o.frameFitH=next;if(o.variants)for(const q of Object.values(o.variants))if(q)delete q.frameFitH});
  return
 }
 case 'setScrollBox':{
  const o=one();
  if(o?.kind==='frame'&&!o.locked&&['none','y','x','both'].includes(k)){
   change(()=>{
    if(k==='none'){delete o.scrollBox;delete o.scrollSkin}
    else{o.scrollBox=k;if(!o.scrollSkin)o.scrollSkin='slim';o.frameFitH=false}
    if(o.variants)for(const q of Object.values(o.variants))if(q){delete q.scrollBox;delete q.scrollSkin}
   });
   notice(k==='none'?'已关闭区域内滚动':'已启用区域内滚动（按 P 预览可滚轮滚动内部内容）');
  }
  return
 }
 case 'setScrollSkin':{
  const o=one();
  if(o?.kind==='frame'&&!o.locked&&['slim','classic','hidden','retro98'].includes(k)){
   change(()=>{o.scrollSkin=k;if(o.variants)for(const q of Object.values(o.variants))if(q)delete q.scrollSkin});
  }
  return
 }
 case 'pickHoverImage':{
  const o=one();if(!o||o.kind!=='image'||o.locked)return;
  sourceId={hoverSwap:o.id,owner:doc,page:pg()};
  return $('#picture').click()
 }
 case 'clearHoverImage':{
  const o=one();if(!o||o.kind!=='image'||o.locked)return;
  change(()=>{delete o.hoverSource;delete o.activeSource;delete o.hoverSwapFade;if(o.variants)for(const q of Object.values(o.variants))if(q){delete q.hoverSource;delete q.activeSource;delete q.hoverSwapFade}});
  notice('已移除悬停切换图');return
 }
 case 'pickActiveImage':{
  const o=one();if(!o||o.kind!=='image'||o.locked)return;
  sourceId={activeSwap:o.id,owner:doc,page:pg()};
  return $('#picture').click()
 }
 case 'clearActiveImage':{
  const o=one();if(!o||o.kind!=='image'||o.locked)return;
  change(()=>{delete o.activeSource;if(o.variants)for(const q of Object.values(o.variants))if(q)delete q.activeSource});
  notice('已移除按下切换图');return
 }
 case 'toggleHoverSwapFade':{
  const o=one();if(!o||o.kind!=='image'||o.locked)return;
  change(()=>{o.hoverSwapFade=o.hoverSwapFade===false?true:false});return
 }
 case 'applyTiledPreset':{
  if(typeof makeTiledPatternPng!=='function'||typeof TILED_PATTERN_PRESETS==='undefined')return;
  const spec=TILED_PATTERN_PRESETS.find(x=>x.id===k);if(!spec)return;
  const png=makeTiledPatternPng(k);if(!png)return;
  applyPaper({kind:'image',source:png,color:spec.bg,fit:'tile',anchor:'top',opacity:100,pixelW:24,pixelH:24,params:{tile:{zoom:spec.zoom,x:0,y:0}}});
  notice('已应用平铺底纹「'+spec.label+'」');return
 }
 case 'childLayoutFill':{
  const o=one();
  if(o?.parent&&!o.locked)change(()=>{o.layoutFill=k==='1';if(o.variants)for(const q of Object.values(o.variants))if(q)delete q.layoutFill});
  return
 }
 case 'childLayoutAbs':{
  const o=one();
  if(o?.parent&&!o.locked)change(()=>{o.layoutAbsolute=!resolved(o).layoutAbsolute;if(o.variants)for(const q of Object.values(o.variants))if(q)delete q.layoutAbsolute});
  return
 }
 case 'wrapAutoLayout':{
  if(!doc||bench||master||preview||sel.length<2)return;
  const nodes=items().filter(o=>sel.includes(o.id)&&!o.locked&&!resolved(o).hidden);
  if(nodes.length<2)return;
  const boxes=nodes.map(o=>({o,v:resolved(o)}));
  const minX=Math.min(...boxes.map(b=>b.v.x)),minY=Math.min(...boxes.map(b=>b.v.y));
  const maxX=Math.max(...boxes.map(b=>b.v.x+b.v.w)),maxY=Math.max(...boxes.map(b=>b.v.y+b.v.h));
  const spanX=maxX-minX,spanY=maxY-minY;
  const mode=spanX>=spanY*1.15?(nodes.length>=3?'grid':'row'):'column';
  const pad=16,gap=16;
  const f=shape('frame',Math.max(0,round(minX-pad)),Math.max(0,round(minY-pad)),round(Math.min(width(),spanX+pad*2)),round(spanY+pad*2),{
   name:'响应式容器',color:'transparent',contentFrame:true,r:12,
   layoutMode:mode,flow:true,flowGap:gap,flowPad:pad,flowAlign:'start',phoneStack:true,frameFitH:true,
   ...(mode==='grid'?{gridCols:Math.min(3,nodes.length)}:{})
  });
  change(()=>{
   const list=items(),firstIdx=Math.min(...nodes.map(o=>list.indexOf(o)));
   list.splice(Math.max(0,firstIdx),0,f);
   for(const o of nodes){
    const curG=groupContaining(o.id);
    if(curG&&!curG.structure&&!groupMaskLabOwnsGroup(curG))curG.members=curG.members.filter(id=>id!==o.id);
    o.parent=f.id;
   }
   pruneVirtualGroups(pg());
   foldedParents.delete(f.id);
   sel=[f.id];groupFocus=null;
  });
  notice('已用响应式容器包裹 · 可随时切换横排 / 纵排 / 网格');
  return
 }
 case 'groupResizeMode':if(['resize','scale'].includes(k)){groupResizeMode=k;render()}return;
 case 'groupRadius':if(k==='dec')adjustGroupMacroRadius('delta',-2);else if(k==='inc')adjustGroupMacroRadius('delta',2);else if(k==='pill')adjustGroupMacroRadius('pill');else if(k==='sharp')adjustGroupMacroRadius('sharp');return;
 case 'groupRegular':return makeVirtualGroup();
 case 'ungroupRegular':if(typeof isolatedGroup!=='undefined')isolatedGroup=null;return dissolveNestedClipGroup()||dissolveVirtualGroup();
 case 'enterGroupIso':{const g=currentVirtualGroup();if(g)enterGroupIsolation(g);return}
 case 'ejectGroupParent':{const g=currentVirtualGroup();if(g?.parentGroup){reparentPlainGroup(g.id,null);notice('已移出外层组')}return}
 case 'ejectFromFrame':{const o=one();if(o?.parent&&!o.locked){change(()=>{applyParent(o,null);sel=[o.id]});notice('已移出画框')}return}
 case 'ejectFromGroup':{const o=one();if(o&&ejectLayerFromGroup(o.id))notice('已移出当前分组');return}
 case 'ungroupOwner':{const o=one(),g=o&&groupContaining(o.id);if(g){if(typeof isolatedGroup!=='undefined')isolatedGroup=null;dissolveVirtualGroup(g);notice('已取消编组')}return}
 case 'exitGroupIsolation':return exitGroupIsolation(true);
 case 'saveGroupPart':return saveGroupPart();
 case 'saveMaskPart':return saveSelectedMaskPart();
 case 'renameGroup':{if(compareClipReadOnlyGroup())return notice(compareClipReadOnlyNote);const g=currentNestedClipGroup()||currentVirtualGroup();return g&&promptText('组名称',g.name,name=>change(()=>g.name=name))}
 case 'select':{
  const editSize=!e.shiftKey&&e.target.closest('.layerSize');
  const clipRow=el.closest('[data-clip-row],#right .clipRoleContext');
  const previousReveal=e.shiftKey||compare||bench||master;
  const now=Date.now(),fromTree=!!el.closest('[data-layer]');
  const isDoubleTap=fromTree&&!e.shiftKey&&!editSize&&!clipRow&&globalThis._lastLayerTap?.id===k&&now-globalThis._lastLayerTap.time<460;
  globalThis._lastLayerTap=fromTree&&!e.shiftKey?{id:k,time:now}:null;
  if(editSize&&special==='look'&&!floating)special='';
  selected(k,e.shiftKey);const o=one(),well=$('#well');
  if(!clipRow&&o&&well&&projectHeight()>well.clientHeight&&(previousReveal||o.id===k&&treeSelectionOffscreen(o,well)))reveal(o);
   if(clipRow&&!editSize)clipWorkspaceKeepFocus('select',k);
  if(editSize&&o?.id===k){
   const field=$('#right [data-val="size"]')||$('.pro.floating [data-val="size"]');
   if(field){field.scrollIntoView({block:'nearest'});field.focus({preventScroll:true});field.select()}
  }
  if(isDoubleTap&&o?.id===k&&!o.locked){
   globalThis._lastLayerTap=null;
   if(o.kind==='text')startEdit(o);
   else if(o.kind==='embed'&&typeof openEmbedCodeDialog==='function')openEmbedCodeDialog(o);
  }
  return
 }
 case 'lock':{const o=items().find(t=>t.id===k),keep=el.closest('[data-clip-row]');if(!o||groupMaskLabSourceStateBlocked(o,!o.locked)||groupMaskMemberRequireCopy(o,'locked',!o.locked,false))return;change(()=>{o.locked=!o.locked;if(o.locked)sel=sel.filter(s=>s!==k);master=special=''});if(keep)clipWorkspaceKeepFocus(a,k);return}
 case 'hide':{const keep=el.closest('[data-clip-row]');toggleLayerVisibility(k);if(keep&&!modal.open)clipWorkspaceKeepFocus(a,k);return}
 case 'find':popup(el,'<div class="search"><input placeholder="搜索图层" aria-label="搜索图层"></div><section></section>');{const inp=$('input',pop);inp.focus();inp.oninput=()=>{$('section',pop).innerHTML=sceneItems().filter(o=>onStaticBoard(o)&&itemName(o).includes(inp.value)).map(o=>menu('select:'+o.id,kindIcon[o.kind],itemName(o))).join('')||'<p>没有匹配图层</p>'};return}
 case 'tool':{
  clearGuideIntroPlacement(false);if(master){master=special='';render()}
  const fromStarter=!!el.closest('.starter');
  if(k==='image'&&!bench&&!preview&&(fromStarter||el.closest('.toolstrip'))&&!editing)return armPhotoPick(fromStarter);
  clearPhotoPlacement();if(k==='image'){sourceId='';return $('#picture').click()}
  tool=k;render();if(firstCanvasIntent())$('#board')?.focus({preventScroll:true});return
 }
 case 'asset':{const photo=imageShelf()[k];return insertPhoto(photo.src,photo.label||'置入图像')}
 case 'curatedPhoto':{
  if(typeof bundled==='undefined'||!bundled[k])return;
  const meta=(typeof CURATED_OFFLINE_PHOTOS!=='undefined'&&CURATED_OFFLINE_PHOTOS.find(p=>p.key===k))||{label:'策展摄影'};
  insertPhoto(k,meta.label);
  const placed=one();
  if(placed&&placed.kind==='image'){placed.lightbox=true;placed.r=10;render()}
  notice('已置入「'+meta.label+'」（已自动开启点击查看大图灯箱）');
  return
 }
 case 'assetMenu':return assetMenu(el,k);
 case 'photoPeers':return photoPeerMenu(el);
 case 'joinPhoto':return joinPhoto(el);
 case 'unlinkPhoto':return leavePhotoLink();
 case 'replaceSharedPhoto':{
  const o=one(),group=photoLinkOf(o),key=photoAssetKey(o);
  if(key){if(!boundPhotoEditable(o))return;sourceId={boundPhoto:key,o,owner:doc,page:pg(),revision:rev};return $('#picture').click()}
  if(!group||!photoEditAllowed(o)||!photoGroupWritable(group))return;
  sourceId={group,o,owner:doc,page:pg(),revision:rev};
  return $('#picture').click()
 }
 case 'swapSharedPhoto':return swapSharedPhoto(one(),imageShelf()[k]?.src);
 case 'swapAsset':{const photo=imageShelf()[k];return replaceHere(one(),photo.src,photo.label)}
 case 'swapOrigin':{const o=one(),part=doc.parts?.[o?.part],photo=imageShelf()[k];if(part&&!o.locked&&photo?.src&&!part.source.svgCompound&&!part.source.photoAssetRef&&part.source.source!==photo.src)change(()=>{rememberSource(part.source.source,part.name);part.source.source=photo.src});return}
 case 'centerCrop':return change(()=>{write(one(),'focus',50);write(one(),'focusY',50)});
 case 'resetFit':{const image=$('#board .selected img');if(image?.naturalWidth)return change(()=>write(one(),'h',round(resolved(one()).w*image.naturalHeight/image.naturalWidth)));return}
 case 'replace':{
  const o=one();
  if(photoAssetRecord(o))return notice('这处使用部件的共用原图。各处可分别取景，换图请用「换共用图」。');
  if(photoLinkOf(o))return notice('请选「换共用图」，或先解除图片关联。');
  if(hasSvgCompound(o)||linkedVectorModel(o))return notice('要替换此矢量，请置入新图片并明确移除旧对象。');
  sourceId=!bench&&!partEdit&&!master&&orderedUnitLocalPicture(doc,pg(),o)?
   {orderedLocal:true,owner:doc,page:pg(),revision:rev,device:dev,scope,compare,duo:duo.slice(),o,source:componentValues(o).source}:o.id;
  return $('#picture').click()
 }
 case 'fit':if(compare)for(const d of duo)cameras.delete(cameraKey(d));pan=[0,0];zoom=0;return paint();
 case 'in':case 'out':if(compare)return pairedZoom(dev,a==='in'?1.2:1/1.2);zoom=clamp(scale*(a==='in'?1.2:1/1.2),.08,5);return paint();
 case 'focus':focusMode=!focusMode;return render();
 case 'grid':if(bench)showGrid=!showGrid;else guidesOn=!guidesOn;return paint();
 case 'vertical':variant=variant==='rail'?'vertical':'rail';return render();
 case 'moreTools':return popup(el,menu('insertEmbed','code-xml','插入 HTML 代码块')+menu('openSiteCode','code-xml','站点 <head> / <body> 代码')+'<hr>'+menu('restorePanel','panel-right','恢复专业面板停靠')+menu('snapping','grid-3x3',snapping?'关闭吸附':'启用吸附')+menu('vertical','panel-left',variant==='rail'?'工具栏放到左侧':'工具栏放到底部')+menu('grid','grid-3x3',bench?(showGrid?'隐藏网格':'显示网格'):(guidesOn?'隐藏分栏':'显示分栏'))+menu('focus','maximize','专注模式','Tab')+menu('keys','keyboard','快捷键'));
 case 'panelMenu':case 'objMenu':return objectMenu(el,null,e.detail===0&&document.activeElement===el);
 case 'copyObject':return copySelectedObjects();
 case 'pasteObject':return pasteObject();
 case 'duplicate':return duplicates();
 case 'delete':return removeSelectedObjects();
 case 'front':case 'back':{const at=a==='front'?items().length:0;if(wouldReorderSharedReading(one(),at))return notice(sharedReadingOrderHint);return reorder(at)}
 case 'renameLayer':return promptText('图层名称',itemName(one()),s=>change(()=>one().name=s));
 case 'copyStyle':return copyFullStyle();
 case 'pasteStyle':return pasteFullStyle();
 case 'arrange':{
  const list=writable();if(list.length<2)return;
  if(list.some(treePositionOwned))return notice('位置由上级排版决定。');
  const boxes=list.map(o=>({o,r:resolved(o)}));
  if(['left','center','right'].includes(k)){
   const x=Math.min(...boxes.map(b=>b.r.x)),r=Math.max(...boxes.map(b=>b.r.x+b.r.w));
   return change(()=>boxes.forEach(b=>write(b.o,'x',round(k==='left'?x:k==='right'?r-b.r.w:(x+r-b.r.w)/2))));
  }
  if(['top','middle','bottom'].includes(k)){
   const y=Math.min(...boxes.map(b=>b.r.y)),bt=Math.max(...boxes.map(b=>b.r.y+b.r.h));
   return change(()=>boxes.forEach(b=>write(b.o,'y',round(k==='top'?y:k==='bottom'?bt-b.r.h:(y+bt-b.r.h)/2))));
  }
  if((k==='distH'||k==='distV')&&boxes.length>=3){
   const axis=k==='distH'?'x':'y',size=k==='distH'?'w':'h';
   const sorted=boxes.slice().sort((a,b)=>a.r[axis]-b.r[axis]);
   const first=sorted[0].r[axis],last=sorted[sorted.length-1].r[axis]+sorted[sorted.length-1].r[size];
   const totalSize=sorted.reduce((s,b)=>s+b.r[size],0);
   const gap=(last-first-totalSize)/(sorted.length-1);
   return change(()=>{let cur=first;for(const b of sorted){write(b.o,axis,round(cur));cur+=b.r[size]+gap}});
  }
  return;
 }
 case 'ratio':return change(()=>one().ratio=!one().ratio);
 case 'align':return set('align',k);
 case 'bold':return set('weight',inspected(one()).weight>=700?400:700);
 case 'italic':case 'underline':return set(a,!inspected(one())[a]);
 case 'color':return colorPopup(el,k);
 case 'special':{
  if(!proTabs.includes(k))proTabs=[k];special=k;fold=false;render();
  const panel=$('.proHeader');if(panel){panel.tabIndex=-1;panel.focus({preventScroll:true})}return
 }
 case 'closePro':{requestedRail='';const rail=railAppearanceKey();if(rail)railAppearanceDismissed=rail;const back=special||'look';special='';render();$('#right [data-a="special:'+back+'"]')?.focus({preventScroll:true});return}
 case 'fold':fold=!fold;return render();
 case 'resetMask':return set('maskArea',maskArea({}));
 case 'openPathEdit':return startPathEdit(one());
 case 'openCompoundPath':return startCompoundPathEdit(one());
 case 'compoundPath':return chooseCompoundPath(Number(k));
 case 'compoundContour':return chooseCompoundContour(Number(k));
 case 'compoundFill':return openCompoundFill(el);
 case 'pathMaskSources':return openVectorMaskSources(el);
 case 'maskSelectedPair':return applySelectedVectorMask(el);
 case 'pathMaskSource':return editOrLocateVectorMask(el);
 case 'unlinkPathMask':{const o=one();if(vectorMaskTargets(o)&&o.clipPathRef)change(()=>delete o.clipPathRef);return}
 case 'float':floating=!floating;fold=false;return render();
 case 'shadow':case 'toggleFx':{const o=one(),on=a==='shadow'||!inspected(o).shadow;return change(()=>{write(o,'shadow',on);if(on){let [y,r]=[[6,22],[16,38],[7,0]][k||0];write(o,'blur',r);write(o,'dy',y);write(o,'dx',+k===2?6:0)}})}
 case 'noBg':return set('bg','transparent');
 case 'preset':return change(()=>{write(one(),'size',+k);write(one(),'lh',+v)});
 case 'applyCopy':{const s=$('#copy').value;if(!s.trim())return notice('请输入正文');drafts.delete(one().id);return set('text',s)}
 case 'discardCopy':drafts.delete(one().id);$('#copy').value=one().text;updateStatus();return;
 case 'link':return openNativePageLink(el,!!treeLinkFixContext());
 case 'to':return withTreeLinkFixWrite(k,nativePageLink,()=>applyNativePageLink(k));
 case 'newStyle':return createSharedStyle();
 case 'useStyle':return openStyle(k);
 case 'applyStyle':return installStyle(k);
 case 'returnStyleOrigin':return returnStyleOrigin();
 case 'showRef':{
 const page=doc.pages[+k],o=page?.layers.find(t=>t.id===v);
 if(!o||!boardScene(page,dev).includes(o))return notice('此部件只在桌面画板出现。');
 if(rawResolved(o).hidden||o.locked)return notice(rawResolved(o).hidden?'此图层已隐藏':'此图层已锁定');
 const r=styleMasterReturn;
 // Only an explicit route through the same master's related list can park the origin.
 if(styleMasterReturnSession(r)&&o.style===r.key&&(page!==r.page||o!==r.layer))r.visit={page,layer:o};
 else styleMasterReturn=null;
 pi=+k;sel=[v];pan=[0,0];zoom=0;return render()
 }
 case 'master':return openStyle(k,'inspector');case 'finishMaster':return finishSharedStyle();
 case 'styleMenu':return popup(el,menu('master:'+one().style,'link','编辑共享原版')+menu('resetStyle','refresh-ccw','还原样式覆盖','所有屏幕')+menu('detach','unlink','解除关联'),true);
 case 'resetStyle':return change(()=>resetSharedStyleOverrides(one()));
 case 'detach':return change(()=>{let o=one();if(o.style==='copy'&&!o.role)o.role='body';Object.assign(o,doc.styles[o.style].values,o.own);delete o.style;delete o.own;master=''});
 case 'overrides':return showDeviceOrigins(el);
 case 'resetDevice':return change(()=>delete one().variants[dev]);
 case 'pauseGuide':guide=-guide;return render();
 case 'skip':guide=guide===4?0:guide+1;return render();
 case 'endGuide':guide=0;guidePos=null;return render()
 }
});
function toggleLayerVisibility(k){
 const o=sceneItems().find(t=>t.id===k);if(!o||preview||!onStaticBoard(o))return;
 if(master&&scope==='device'&&!bench)return notice('先返回对象，再改本屏显隐。');
 const local=layerVisibilityLocal(),next=!layerVisibilityValue(o),ids=descendantSet([o.id]);
 // A frame that owns a path used to crop an outside image is a structural
 // dependency. Refuse that local hide instead of silently editing all screens.
 if(local&&next&&o.kind==='frame'&&items().some(q=>q.clipPathRef?.id&&ids.has(q.clipPathRef.id)&&!ids.has(q.id)))
  return notice('此画框内有其他图层正在使用的蒙版路径，不能只在此屏隐藏。');
 if(groupMaskLabSourceStateBlocked(o,next)||groupMaskMemberRequireCopy(o,'hidden',next,local))return;
 change(()=>{setLayerVisibility(o,next,dev,local);master=special=''})
}
// This menu only advertises a direct, currently available copy. The action
// and Ctrl+D still run the same existing validation and independent clone.
function independentCopyMenuAvailable(sources){
 return !bench&&!master&&!partEdit&&!preview&&!compare&&!separateBoards()&&sources.length>0&&
  (!sources.some(hasSvgCompound)||independentVectorCopyAllowed(sources))&&!figureCopyBlocked(sources)&&
  !sources.some(o=>deviceOnlyRoot(o))&&!!maskCopyPlan(sources)
}
function objectMenu(el,point=null,keyboard=false){
 const side=!el?.isPoint;
 if(compareClipReadOnlySource(point?.pickTop?point.top:one())||!point?.pickTop&&compareClipReadOnlyGroup()){
  const message='<p>'+compareClipReadOnlyNote+'</p>';
  if(point){popup(el,menu('showPointLayers','layers','选择此处图层')+'<hr>'+message,side);activatePointLayerMenu(point,false)}else popup(el,message,side);
  return
 }
 const outer=!point?.pickTop&&currentNestedClipGroup();
 if(outer)return popup(el,nestedClipMenu(outer)+menu('renameGroup','pencil','重命名外层组')+menu('ungroupRegular','layers','解除外层组，保留内组','Ctrl Shift G'),side);
 const virtual=!point?.pickTop&&currentVirtualGroup();
 let body;
 if(virtual){
  const sources=groupSelection();
  const duplicate=!groupMaskLabOwnsGroup(virtual)&&ordinaryGroupCopyEligible(virtual,sources)&&independentCopyMenuAvailable(sources)?
   menu('duplicate','copy-plus',selectionDuplicateLabel('创建独立副本'),'Ctrl D')+'<hr>':'';
  const isoItem=!virtual.structure&&!groupMaskLabOwnsGroup(virtual)?menu('enterGroupIso','folder-open','进入组内编辑','双击画布'):'';
  const ejectParent=virtual.parentGroup&&!virtual.structure?menu('ejectGroupParent','corner-up-left','移出外层组'):'';
  const delGroup=!groupMaskLabOwnsGroup(virtual)?'<hr>'+menu('delete','trash-2','删除整组','Del'):'';
  body=groupMaskLabMenu(virtual)+isoItem+duplicate+(groupPartSnapshot(virtual)?menu('saveGroupPart','layers','存为部件 · 保留原组')+'<hr>':'')+
   menu('renameGroup','pencil','重命名组')+ejectParent+menu('ungroupRegular','layers','取消编组','Ctrl Shift G')+delGroup
 }
 else{
  const nested=!point?.pickTop&&nestedClipSelectionIntent();
  const g=nested?(nested.candidate?menu('groupRegular','layers','建立外层组','Ctrl G'):'<p>'+esc(nested.reason)+'</p>')+'<hr>':
   !point?.pickTop&&canMakeVirtualGroup()?menu('groupRegular','layers','编组','Ctrl G')+'<hr>':'';
  const o=point?.pickTop?point.top:one(),owner=o&&deviceOnlyRoot(o),scoped=point?.pickTop?!!owner:groupSelection().some(n=>deviceOnlyRoot(n));
  const ownerGroup=o&&!point?.pickTop&&sel.length===1?groupContaining(o.id):null;
  const hierarchyOps=(o&&!point?.pickTop&&sel.length===1&&o.parent&&!o.locked&&!treeActiveTarget(o)?menu('ejectFromFrame','corner-up-left','移出画框'):'')+
   (ownerGroup&&!ownerGroup.structure&&!groupMaskLabOwnsGroup(ownerGroup)?menu('ejectFromGroup','corner-up-left','移出当前分组')+menu('ungroupOwner','layers','取消所属编组'):'');
  const local=o?menu('renameLayer','pencil','重命名图层'):'';
  const order=!point?.pickTop&&sel.length===1&&treeActiveTarget(o)?responsiveOrderMenu(o):o&&!owner?layerOrderMenu(o,'front','arrow-up-to-line','置于顶层')+layerOrderMenu(o,'back','arrow-down-to-line','置于底层'):'';
  const copyName=!point?.pickTop&&sel.length===1&&independentCopyMenuAvailable(groupSelection())?'创建独立副本':'创建副本';
  const copy=o&&!scoped?'<hr>'+menu('copyObject','copy','复制','Ctrl C')+menu('duplicate','copy-plus',selectionDuplicateLabel(copyName),'Ctrl D'):'';
  const styleOps=(o&&!point?.pickTop&&sel.length===1&&!o.locked?menu('copyStyle','paintbrush','复制全部外观','Ctrl Alt C'):'')+
   (styleClipboard&&writable().length?menu('pasteStyle','swatch-book','粘贴全部外观','Ctrl Alt V'):'');
   const saveMask=!point?.pickTop&&selectedMaskPartSnapshot()?menu('saveMaskPart','layers','另存为部件（保留原件）'):'';
  const vector=!point&&compoundPicture(o)&&!compoundUsesImageSlot(o)?(scope==='all'?menu('openCompoundPath','pen-tool','编辑矢量'):
    B('openCompoundPath','pen-tool','编辑矢量','menuAction','编辑矢量','disabled aria-describedby="compoundScopeNote"')+'<p id="compoundScopeNote">路径几何各屏共用</p>'):'';
  const frame=!point?frameSelectionMenu():'';
  body=(!point?maskPairMenu():'')+(!point?.pickTop?punchButton(true):'')+(frame?frame+'<hr>':'')+g+(hierarchyOps?hierarchyOps+'<hr>':'')+local+vector+order+copy+(styleOps?'<hr>'+styleOps:'')+saveMask+(copyBuffer?.length?menu('pasteObject','files','粘贴','Ctrl V'):'')+(o&&(!owner||o===owner)?menu('delete','trash-2',selectionRemovalLabel(),'Del'):'')+menu('keys','keyboard','快捷键');
 }
 if(!point){popup(el,body,side);if(keyboard&&virtual&&el.closest('#right'))focusGroupMaskLabPrimary();return}
 // Keep exactly what this right click would have selected for existing commands.
 popup(el,menu('showPointLayers','layers','选择此处图层')+'<hr>'+body,side);
 activatePointLayerMenu(point,false);
}
window.addEventListener('resize',()=>{if(dockedChoice||pointLayerMenu)dismiss();if(!doc)fitThumb();else if(preview)drawPreview();else{if(refreshRailAppearanceOnResize())return;if(!editing)paint();fitThumb();positionFloat();coach();setupCrop();setupPaperCrop()}});
home();

const translationOrigins=(rootsOnly=false)=>(rootsOnly?writable():groupSelection()).map(o=>resolved(o));
const translatedAxis=(origin,axis,delta)=>round(origin[axis]+delta);
function writeTranslationAxis(o,origin,axis,delta,absolute=false){write(o,axis,translatedAxis(origin,axis,delta),absolute)}
function exactLinkedTranslation(axis){
 const o=one();
 // Non-frame part roots also own real descendants. An externally placed/flowing
 // instance keeps its previous layout contract; the existing frame path stays intact.
 if(!o||!['x','y'].includes(axis)||bench||master||separateBoards()||sel.length!==1||o.kind==='frame'||o.parent||!o.part||partRoot(o)!==o.part||!writable().includes(o))return null;
 const members=translationOrigins(),origin=members.find(v=>v.id===o.id);
 return origin&&members.length>1?{members,origin}:null
}
// Linked non-frame parts can have native visible decorations in the paper's
// reading order. The inspector and canvas nudge both speak in composed Y;
// store only a device Y that the existing composer proves produces that result.
function composedLinkedChildTarget(){
 const o=one();
 if(bench||master||partEdit||preview||separateBoards()||scope!=='device'||sel.length!==1||
    !o?.parent||!o.part||!['rect','circle'].includes(o.kind)||!writable().includes(o))return null;
 const p=pg(),owner=p.layers.find(t=>t.id===o.parent),v=rawResolved(o);
 if(owner?.kind!=='rect'||owner.parent||!owner.part||o.part===owner.part||partRoot(owner)!==owner.part||
    partRoot(o)!==owner.part||resolved(owner).hidden||owner.locked||v.rotation||v.placement!==undefined||
    p.layers.some(t=>t.parent===o.id))return null;
 return {o,p,d:dev}
}
function planComposedLinkedChildY({o,p,d},target,exact){
 if(!Number.isFinite(target)||Math.abs(target)>8000)return null;
 const pen=rawResolved(o,d),w=width(d),projection=projectionFor(d,w);
 const rows=p.layers.map(node=>({...node})),item=rows.find(node=>node.id===o.id),trial={...p,layers:rows};
 const project=y=>{
  item.variants={...o.variants,[d]:{...o.variants?.[d],y}};
  composePage(trial,d,undefined,w);
  return projection.get(item)
 };
 const before=project(pen.y);
 if(!before||before.hidden)return null;
 if(round(before.y)===target)return {same:true};
 const originalHeight=heightFor(trial,d,w),unchanged=rows.map(row=>JSON.stringify(projection.get(row)));
 const seen=new Set();
 // Use measured projection deltas, not a fixed offset. Reordering can
 // change the applicable predecessor, so every candidate is re-composed.
 let candidate=exact?.raw??round(pen.y+target-before.y);
 for(let i=0;i<6&&Number.isFinite(candidate)&&Math.abs(candidate)<=8000&&!seen.has(candidate);i++){
  seen.add(candidate);
  const next=project(candidate);
  if(!next||next.hidden)break;
  if(round(next.y)===target&&next.following?.id===before.following?.id&&
     heightFor(trial,d,w)===originalHeight&&
     rows.every((row,index)=>row===item||JSON.stringify(projection.get(row))===unchanged[index])&&
     (!exact||exact.accept(next,rows,projection,trial)))return {raw:candidate};
  if(exact)break;
  candidate=round(candidate+target-next.y)
 }
 return null
}
const reportUnreachableLinkedChildY=()=>notice('当前位置受本屏排布限制，未移动图层。');
const limits={w:[1,6000],h:[1,6000],size:[4,650],lh:[4,1000],spacing:[-100,300],rotation:[-360,360],opacity:[0,100],stroke:[0,120],r:[0,1000],blur:[0,300],pw:[320,3840],ph:[200,7000]};
function boundedNumber(k,v){const [lo,hi]=limits[k]||[-8000,8000];return round(clamp(v,lo,hi))}
function numericEditValues(o){
 const v=inspected(o),shared=scope==='all'&&orderedSectionTypography(o);
 return shared?{...v,...shared}:v
}
function numberChange(k,v,original,linked,framePlan=null){
 v=boundedNumber(k,v);
 if(k==='w'||k==='h'){
  const plan=framePlan||activeFrameScale();
  if(plan){applyFrameScale(plan,v/plan.root[k],plan.root);return}
 }
 if(linked){
  const delta=round(v-linked.origin[k]),list=items();
  for(const a of linked.members){const o=list.find(t=>t.id===a.id);if(o)writeTranslationAxis(o,a,k,delta,k==='y'&&a.id===linked.origin.id)}
  return
 }
 if(k==='pw'){if(!dev&&!separateBoards())doc.width=v;return}if(k==='ph'){(pg().sizes??={})[dev]=v;return}
 for(let o of writable()){
 const old=original?.find(t=>t.id===o.id)||numericEditValues(o);
 if((k==='x'||k==='y')&&o.kind==='frame'&&sel.length===1){const delta=round(v-rawResolved(o)[k]);for(const f of groupSelection())if(f!==o)write(f,k,round(rawResolved(f)[k]+delta))}
 if(k==='w'&&(isLooseText(o,old)||old.pointFit))write(o,'paragraph',true);
 if(o.kind==='frame'&&!old.flow&&!master&&(k==='h'||k==='w'&&o.ratio))write(o,'frameFitH',true); if(o.ratio&&(k==='w'||k==='h')){let f=k==='w'?'h':'w';write(o,f,round(old[f]*v/old[k]))}
 if(o.kind==='text'&&k==='size'){
 const ratio=v/old.size;
 // A drawn or explicitly resized text frame keeps its authored geometry.
 // The paragraph composer grows its displayed height for the type, not its stored box.
 if(!master&&!old.paragraph&&!(scope==='all'&&orderedSectionTypography(o))){write(o,'w',round(old.w*ratio));write(o,'h',round(old.h*ratio))}
 write(o,'lh',round(old.lh*ratio))
 }
 write(o,k,v,k==='y')
 }
}
// A valid position commits synchronously. Preserve the actual same-panel
// destination through its native pointer sequence, not a replayed action.
let railPositionPress=null;
const railPressControl='button[data-a],input[data-val],input[data-layer-val],.railTransform summary';
function railPressSelector(control){
 if(control.matches('summary'))return '.railTransform summary';
 const attr=control.matches('button')?'data-a':control.hasAttribute('data-val')?'data-val':'data-layer-val';
 return control.localName+'['+attr+'="'+CSS.escape(control.getAttribute(attr))+'"]'
}
function setupRailPositionPointer(){
 const host=$('#right > .railAppearance > .proBody'),dock=host&&$('.railTransformDock',host);
 if(!dock)return;
 host.onpointerdown=e=>{
  if(!e.isTrusted||e.button!==0||railPositionPress)return;
  const src=document.activeElement,dest=e.target.closest(railPressControl),key=railAppearanceKey();
  if(!dest||!host.contains(dest)||dest.matches(':disabled,[aria-disabled="true"]')||
     !src?.matches('.railPosition input[data-val]')||!dock.contains(src)||src===dest||
     src.value===src.defaultValue||!sameRailAppearanceContext(key))return;
  const press={src,dest,key,owner:doc,page:pg(),host,id:e.pointerId,commitRev:null};railPositionPress=press;
  const own=()=>press.owner===doc&&pg()===press.page&&host.isConnected&&sameRailAppearanceContext(key);
  const updateView=waitForOverlay=>{
   if(!own()||press.commitRev!==rev)return;
   const opened=$('dialog[open]');
   if(opened){
    if(waitForOverlay)opened.addEventListener('close',()=>requestAnimationFrame(()=>updateView(false)),{once:true});
    return
   }
   if(!pop.hidden){
    // Leave the real menu active, including a chooser docked inside this host.
    if(waitForOverlay){
     const observer=new MutationObserver(()=>{
      if(own()&&!pop.hidden)return;
      observer.disconnect();requestAnimationFrame(()=>updateView(false))
     });
     observer.observe(pop,{attributes:true,attributeFilter:['hidden']})
    }
    return
   }
   const active=document.activeElement;
   if(active!==dest&&active!==document.body&&active!==src)return;
   const keep=active===dest,selector=keep?railPressSelector(dest):'';
   if(keep&&$$(selector,host).length!==1)return;
   const typed=keep&&dest.matches('input'),draft=typed&&dest.value!==dest.defaultValue?dest.value:null,
    caret=draft!==null&&typeof dest.selectionStart==='number'?[dest.selectionStart,dest.selectionEnd,dest.selectionDirection]:null;
   render();if(!keep||!sameRailAppearanceContext(key))return;
   const next=$('#right > .railAppearance > .proBody'),renewed=next&&$$(selector,next);
   if(renewed?.length!==1)return;
   const el=renewed[0];el.focus({preventScroll:true});
   if(draft!==null){el.value=draft;if(caret)el.setSelectionRange(...caret)}
  };
  const finish=event=>{
   if(event.type!=='blur'&&event.pointerId!==press.id)return;
   window.removeEventListener('pointerup',finish,true);window.removeEventListener('pointercancel',finish,true);window.removeEventListener('blur',finish);
   if(railPositionPress===press)railPositionPress=null;
   // Only reconcile the view after native click/default; cancellation never activates.
   if(press.commitRev!==null)requestAnimationFrame(()=>updateView(true))
  };
  window.addEventListener('pointerup',finish,true);window.addEventListener('pointercancel',finish,true);window.addEventListener('blur',finish);
 };
}
function afterRailPositionCommit(input){
 const p=railPositionPress;
 if(!p||input!==p.src||p.owner!==doc||p.page!==pg()||!p.host.isConnected||!sameRailAppearanceContext(p.key))return false;
 p.commitRev=rev;paint();updateStatus();return true
}
function commitStackGap(t,raw){
 const o=one();
 if(t.disabled||!t.isConnected||!gapTarget(o)||scope!=='device'||t.dataset.gapOwner!==o.id||t.dataset.gapPage!==pg().id||+t.dataset.gapDevice!==dev){t.value=t.defaultValue;return}
 const clean=raw==='',value=clean?undefined:round(+raw),old=o.variants?.[dev]?.stackGap;
 if(!clean&&(!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)||!validStackGap(+raw))){t.value=t.defaultValue;return notice('请输入 0 至 '+maxStackGap+' px，或清空恢复自动')}
 if(value===old){t.value=t.defaultValue;return}
 change(()=>{
  if(clean){delete o.variants[dev].stackGap;if(!Object.keys(o.variants[dev]).length)delete o.variants[dev];if(!Object.keys(o.variants).length)delete o.variants}
  else{((o.variants??={})[dev]??={}).stackGap=value;stampStackGapSchema()}
 })
}
// This correction changes only actual selected, independent text on one paper.
function batchSizeContext(){
 if(!doc||scope!=='device'||![0,1,2].includes(dev)||preview||bench||master||partEdit||compare||editing||separateBoards()||currentVirtualGroup()||sel.length<2||sel.length>50)return null;
 const page=pg(),selected=new Set(sel),nodes=sceneItems().filter(o=>selected.has(o.id));
 if(nodes.length!==selected.size||selected.size!==sel.length)return null;
 if(nodes.some(o=>{
  const v=rawResolved(o);
  return !page.layers.includes(o)||o.kind!=='text'||o.parent||o.part||o.style||o.local||o.own||o.role||o.ratio||o.locked||v.hidden||o.staticBoard!=null||deviceOnlyRoot(o)||figureContainsLayer(o)||
   v.link!=null||v.hitOwner||v.placement?.id||v.clipPathRef||v.visitorToggle||v.tapMotion||!Number.isFinite(v.size)||page.layers.some(child=>child.parent===o.id);
 }))return null;
 return {key:JSON.stringify([doc.id,page.id,dev,scope,rev,sel]),nodes}
}
// A new mobile starting point only for a deliberately selected plain column.
// Preview runs on cloned layers; the document/history are untouched until Apply.
const phoneTypeHeight=n=>Math.ceil(n*10)/10;
const phoneTypeLayoutKeys=['size','lh','w','h','paragraph','pointFit','y','x','placement','weight','font','spacing','italic'];
let phoneTypeJob=null;
function phoneTypeSelection(){
 if(!doc||scope!=='device'||dev!==2||width()!==390||visitorDevice(pg(),390)!==2||preview||bench||master||partEdit||compare||editing||
  separateBoards()||tool!=='select'||pathEditing||photoPlacement||drafts.size||currentVirtualGroup()||currentNestedClipGroup()||
  sel.length<2||sel.length>4||pg().layers.length>120)return null;
 const page=pg(),list=page.layers.filter(o=>sel.includes(o.id));
 if(list.length!==sel.length||list.some(o=>{
  const v=resolved(o),base=rawResolved(o);
  return o.kind!=='text'||o.parent||o.part||o.ratio||o.role||o.staticBoard!=null||deviceOnlyRoot(o)||groupContaining(o.id)||
   figureContainsLayer(o)||page.layers.some(x=>x.parent===o.id)||o.locked||v.hidden||v.opacity===0||v.rotation||v.clipPathRef||v.hitOwner||
   v.motion||v.tapMotion||v.visitorToggle||v.stroke||v.shadow||paintList(v).some(e=>e.enabled)||(!v.paragraph&&!v.pointFit)||
   v.placement!=null||!v.text?.trim()||v.text==='输入文字'||v.text.length>400||
   ![v.x,v.y,v.w,v.h].every(Number.isFinite)||v.x<0||v.y<0||v.x>=358||Math.abs(v.y-base.y)>.15;
 }))return null;
 const rows=list.sort((a,b)=>resolved(a).y-resolved(b).y),xs=rows.map(o=>resolved(o).x);
 return Math.max(...xs)-Math.min(...xs)<=8?{owner:doc,page,rev,rows,key:JSON.stringify(sel)}:null;
}
function currentPhoneType(id){
 const j=phoneTypeJob,now=phoneTypeSelection();
 return j&&j.form.isConnected&&modal.open&&now&&j.owner===now.owner&&j.page===now.page&&j.rev===now.rev&&j.key===now.key&&
  (!id||now.rows.some(n=>n.id===id))?j:null
}
function phoneTypePlan(job,title){
 const reject=reason=>({reason}),d=2,w=390,page=job.page,trial=clone(page),right=w-16;
 const ids=new Set(job.rows.map(o=>o.id)),rows=job.rows.map(o=>trial.layers.find(x=>x.id===o.id));
 const fields=['x','y','w','h','hidden','link','hitOwner','visitorName','paragraph','size','lh','weight','font','rotation'];
 function sample(scene,device){
  composePage(scene,device);
  return {height:heightFor(scene,device),layers:new Map(scene.layers.map(o=>[o.id,resolved(o,device)]))};
 }
 const before=sample(trial,d),others=trial.layers.filter(o=>!ids.has(o.id)),deltas=new Map(),fixed=new Set();
 const geom=v=>fields.map(k=>v[k]);
 const same=(a,b)=>JSON.stringify(geom(a))===JSON.stringify(geom(b));
 const box=v=>!v.hidden&&v.opacity!==0&&openingPotentialBox(v);
 const hits=(a,b)=>{const x=box(a),y=box(b);return !!(x&&y&&openingIntersect(x,y))};
 if(document.fonts?.status!=='loaded'||rows.some(o=>{
  const v=before.layers.get(o.id);
  return !document.fonts.check((v.italic?'italic':'normal')+' '+(v.weight||400)+' '+v.size+'px '+cssFont(v.font))
 }))return reject('字体尚未准备好。关闭预览后可以再试。');
 if(rows.some((o,i)=>i&&hits(before.layers.get(o.id),before.layers.get(rows[i-1].id))))
  return reject('这些文字现在有重叠，先手动分开。');
 let bottom=-Infinity,moved=0;
 for(const o of rows){
  const a=before.layers.get(o.id),own=o.variants?.[2]||{};
  if(phoneTypeLayoutKeys.some(k=>Object.hasOwn(own,k))){
   fixed.add(o.id);
   if(a.y<bottom-.05)return reject('会碰到已有手机排版的文字。原位置不变。');
   bottom=a.y+a.h;continue
  }
  const heading=o.id===title,size=heading?28:17,lh=heading?34:24;
  if(!document.fonts.check((a.italic?'italic':'normal')+' '+(a.weight||400)+' '+size+'px '+cssFont(a.font)))
   return reject('字体尚未准备好。关闭预览后可以再试。');
  const ink=pointGeometry({...a,size,lh,pointFit:true,paragraph:false}),usable=right-a.x;
  const paragraph=!!a.paragraph||ink.w>usable;
  if(a.link!=null&&paragraph&&!a.paragraph)return reject('链接文字需要换行，请单独排版。');
  const width=paragraph?(a.link!=null?Math.min(a.w,usable):usable):ink.w;
  const height=phoneTypeHeight(paragraph?Math.max(lh,paragraphHeight({...a,size,lh,w:width})):Math.max(lh,ink.h));
  const y=a.y>=bottom-.05?a.y:phoneTypeHeight(bottom+12);
  if(width<20||a.x+width>right+.15||y+height>before.height+.05)return reject('纸面留不下这些文字。位置不变。');
  const patch=Object.fromEntries(Object.entries({size,lh,w:width,h:height,y,paragraph}).filter(([k,value])=>a[k]!==value));
  if(Object.keys(patch).length){o.variants={...o.variants,[d]:{...own,...patch}};deltas.set(o.id,patch)}
  if(y!==a.y)moved++;bottom=y+height;
 }
 if(!deltas.size)return reject('无需调整。已有手机排版保留。');
 const out=sample(trial,d);
 if(out.height!==before.height)return reject('排版会改变网页高度。位置不变。');
 for(const n of others){
  const a=before.layers.get(n.id),b=out.layers.get(n.id);
  if(!same(a,b))return reject('排版会挪动未选图层。位置不变。');
  if(b.hidden||b.opacity===0)continue;
  // The bounded proof is for plain neighboring boxes. If an effect paints
  // beyond its box, do not promise a collision-free automatic placement.
  if(b.tapMotion||b.visitorToggle||b.shadow||b.stroke||b.clipPathRef||paintList(b).some(e=>e.enabled))
   return reject('有未选图层的效果范围无法确认。位置不变。');
  if(rows.some(o=>hits(out.layers.get(o.id),b)))return reject('排版会盖到未选图层。位置不变。');
 }
 if(rows.some((o,i)=>{
  const a=before.layers.get(o.id),v=out.layers.get(o.id);
  return v.x!==a.x||v.link!==a.link||fixed.has(o.id)&&!same(a,v)||
   (i>0&&(out.layers.get(rows[i-1].id).y>=v.y||hits(out.layers.get(rows[i-1].id),v)))
 }))return reject('不能保留原阅读次序或手机位置。未做调整。');
 for(const device of [0,1]){
  const old=sample(page,device),next=sample(trial,device);
  if(old.height!==next.height||page.layers.some(o=>!same(old.layers.get(o.id),next.layers.get(o.id))))return reject('排版会影响其他屏幕，未做调整。');
 }
 return {deltas,moved,fixed:fixed.size,rows:rows.map(o=>out.layers.get(o.id))};
}
function refreshPhoneType(){
 const form=phoneTypeJob?.form,title=form?.querySelector('input:checked')?.value||'',job=currentPhoneType(title);
 if(!job)return;
 const plan=phoneTypePlan(job,title);job.plan=plan;job.title=title;
 const box=form.querySelector('.phoneTypeSample'),status=form.querySelector('[role=status]'),apply=form.querySelector('[data-a=phoneTypeApply]');
 apply.disabled=!!plan.reason;box.hidden=!!plan.reason;
 status.textContent=plan.reason||((plan.deltas.size+' 项仅手机调整')+(plan.moved?' · '+plan.moved+' 项向下避让':'')+(plan.fixed?' · 保留 '+plan.fixed+' 项已排手机文字':''));
 box.replaceChildren();
 if(plan.reason)return;
 const y=Math.max(0,Math.min(...plan.rows.map(v=>v.y))-12),end=Math.max(...plan.rows.map(v=>v.y+v.h))+12;
 const paper=document.createElement('div');paper.className='phoneTypePaper';paper.style.height=(end-y)+'px';
 const color=pageBackground(job.page,asset,2);
 if(/^#[a-f\d]{3,8}$/i.test(color))paper.style.backgroundColor=color;
 for(const v of plan.rows){
  const n=document.createElement('div');n.className='object text';
  n.style.cssText=styleOf({...v,y:v.y-y})+(v.paragraph?wrapStyle:'');
  n.textContent=v.text;paper.append(n)
 }
 box.append(paper);
}
function openPhoneType(){
 const job=phoneTypeSelection();if(!job)return;
 const radio=(value,name,checked=false)=>'<label><input type="radio" name="phoneTypeTitle" value="'+esc(value)+'"'+(checked?' checked':'')+'><span>'+esc(name)+'</span></label>';
 dialog(dialogHead('手机文字排版')+'<form class="phoneTypeForm"><p>仅改所选文字的手机起点。请指出标题，或全部作为正文。</p>'+
  '<fieldset><legend>哪一项是标题？</legend>'+radio('','全部作为正文',true)+job.rows.map(o=>radio(o.id,itemName(resolved(o)))).join('')+'</fieldset>'+
  '<div class="phoneTypeSample" aria-hidden="true"></div><p role="status"></p><footer>'+B('cancel','','取消')+B('phoneTypeApply','','应用到手机','primary')+'</footer></form>',true);
 job.form=modal.querySelector('.phoneTypeForm');
 phoneTypeJob=job;
 job.form.onchange=refreshPhoneType;
 job.form.onsubmit=e=>e.preventDefault();
 modal.addEventListener('close',()=>{
  if(phoneTypeJob!==job)return;
  phoneTypeJob=null;
  const now=phoneTypeSelection();
  if(!modal.open&&now?.owner===job.owner&&now.page===job.page&&now.key===job.key)
   $('#right [data-a="phoneTypePreview"]')?.focus({preventScroll:true})
 },{once:true});
 refreshPhoneType();
 job.form.querySelector('input:checked')?.focus({preventScroll:true})
}
function applyPhoneType(){
 const title=phoneTypeJob?.title||'',job=currentPhoneType(title);
 if(!job||!job.plan?.deltas||job.plan.reason)return;
 const fresh=phoneTypePlan(job,title);
 if(fresh.reason||JSON.stringify([...fresh.deltas])!==JSON.stringify([...job.plan.deltas])){refreshPhoneType();return}
 modal.close();
 change(()=>{for(const o of job.rows){const patch=fresh.deltas.get(o.id);if(patch)Object.assign(((o.variants??={})[2]??={}),patch)}});
}
function commitBatchSize(input,fromKey=false){
 const job=batchSizeContext(),raw=input.value.trim();
 if(!input.isConnected||job?.key!==input.dataset.batchSize||raw===''){input.value=input.defaultValue;return}
 if(!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)||+raw<limits.size[0]||+raw>limits.size[1]){input.value=input.defaultValue;return notice('请输入 4 至 650 px 的字号')}
 const size=boundedNumber("size",+raw),targets=job.nodes.filter(o=>rawResolved(o).size!==size);
 if(!targets.length){input.value=input.defaultValue;return}
 change(()=>targets.forEach(o=>write(o,"size",size)));
 if(fromKey)$('#right [data-batch-size]')?.focus({preventScroll:true})
}
function commitNumeric(t){
 const k=t.dataset.val,raw=t.value.trim().replace(/\s*(px|°|%)$/,'');if(!k||raw===t.defaultValue)return;
 if(k==='w'&&(one()?.responsiveColumn?.enabled||one()?.[treeRule])){t.value=t.defaultValue;return notice('随排版的宽度请在「共用最大宽」设置。')}
 if(k==='stackGap')return commitStackGap(t,raw);
 const line=k==='w'&&orderedSectionPhoneLine(one());
 if(line){
  if(!t.isConnected)return;
  const num=raw?+raw:NaN,problem=orderedSectionPhoneLineProblem(line,num);
  if(problem){t.value=t.defaultValue;return notice(problem)}
  const value=round(num),o=one();
  if(line.fixed===value){t.value=t.defaultValue;return}
  return change(()=>{write(o,'paragraph',true);write(o,'w',value)},k)
 }
 if(t.dataset.lineWidth){
  const o=one(),state=o&&lineWidthState(o,inspected(o));
  if(state!==t.dataset.lineWidth||!raw){t.value=t.defaultValue;return}
  if(!Number.isFinite(+raw)||+raw<limits.w[0]||+raw>limits.w[1]){t.value=t.defaultValue;return notice('请输入 1 至 6000 px 的行宽')}
  if(state!=='auto'&&boundedNumber(k,+raw)===round(inspected(o).w)){t.value=t.defaultValue;return}
 }
 if(!raw||!Number.isFinite(+raw)){t.value=t.defaultValue;return notice('请输入数值')}
 const num=+raw,start=mobileLayoutBefore(k),linked=exactLinkedTranslation(k);
 const child=k==='y'&&composedLinkedChildTarget(),plan=child&&planComposedLinkedChildY(child,boundedNumber(k,num));
 if(child&&(!plan||plan.same)){t.value=t.defaultValue;if(!plan)reportUnreachableLinkedChildY();return}
 if(linked&&boundedNumber(k,num)===round(linked.origin[k])){t.value=t.defaultValue;return}
 const old=snapshot();push(old);if(child)write(child.o,k,plan.raw);else{if(k==='h'){const cur=one();if(cur?.kind==='frame'&&['row','column','grid'].includes(resolved(cur).layoutMode)&&cur.frameFitH!==false)cur.frameFitH=false}numberChange(k,num,undefined,linked)}finishAuthorCommit(old,k);lessonAckMobile(k,start);if(guide===3&&k==='size'&&num>+t.defaultValue)guide=4;
 t.defaultValue=t.value;if(!afterRailPositionCommit(t))render()
}
document.addEventListener('change',e=>{
 let t=e.target;if(t.hasAttribute('data-responsive-tree')){commitResponsiveTree(t);return}if(t.hasAttribute('data-responsive-column')){commitResponsiveColumn(t);return}if(t.hasAttribute('data-batch-size')){commitBatchSize(t);return}if(t.dataset.val){commitNumeric(t);return}
 if(t.dataset.choice==='mask'&&one()?.kind==='image'&&vectorMaskTargets(one())){chooseVectorMask(t.value,t);return}
 if(visibilityInput(t))return;
 if(t.dataset.choice&&tapConfigure(t))return;
 if(['state','effect'].includes(t.dataset.choice)){set('motion',{...resolved(one()).motion,[t.dataset.choice]:t.value});return}
 if(t.dataset.choice)set(t.dataset.choice,t.dataset.choice==='weight'?Number(t.value):t.value);
 if(t.dataset.range){const old=rangeStart||snapshot();push(old);rangeStart=null;write(one(),t.dataset.range,+t.value);finishAuthorCommit(old);render()}
});
let rangeStart=null;
document.addEventListener('input',e=>{let t=e.target;if(t.id==='sampleSearchInput'){sampleSearchQuery=t.value;if(typeof refreshSampleGridOnly==='function')refreshSampleGridOnly();return}if(t.id==='compSearchInput'){componentSearchQuery=t.value;if(typeof refreshCompShelfOnly==='function')refreshCompShelfOnly();return}if(t.id==='libSearchInput'){const q=t.value.trim().toLowerCase();for(const b of $$('.templateCards button',modal))b.hidden=!!q&&!q.split(/\s+/).every(tok=>(b.dataset.libSearch||'').includes(tok));return}if(t.id==='copy'){if(t.value===one().text)drafts.delete(one().id);else drafts.set(one().id,t.value);updateStatus()}if(t.dataset.range){rangeStart??=snapshot();write(one(),t.dataset.range,+t.value);paint();const f=$('[data-val='+t.dataset.range+']',t.closest('.block'));if(f)f.value=t.value}});
function gesture(e,move,end,threshold=3){
 let x=e.clientX,y=e.clientY,started=false;
 const go=ev=>{let dx=ev.clientX-x,dy=ev.clientY-y;if(!started&&Math.hypot(dx,dy)<threshold)return;started=true;move(dx,dy,ev)};
 const done=(ev,cancel=false)=>{removeEventListener('pointermove',go);removeEventListener('pointerup',up);removeEventListener('pointercancel',abort);removeEventListener('keydown',stop,true);end?.(started,cancel,ev)};
 const up=ev=>done(ev),abort=ev=>done(ev,true),stop=ev=>{if(ev.key==='Escape'){ev.preventDefault();ev.stopImmediatePropagation();abort(ev)}};
 addEventListener('pointermove',go);addEventListener('pointerup',up);addEventListener('pointercancel',abort);addEventListener('keydown',stop,true)
}
let lastHit={},newTextLineTap=null;
// The first canvas click can reveal a resize grip over part of the visible line.
// Only recover a stationary second mouse tap; a real grip drag keeps its old route.
const plainCanvasMouseTap=e=>e.isTrusted&&e.pointerType==='mouse'&&e.isPrimary&&e.button===0&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey;
const tapNear=(q,e)=>plainCanvasMouseTap(e)&&e.pointerId===q.pointer&&Math.hypot(e.clientX-q.x,e.clientY-q.y)<4;
function mixedCanvasMouseRelease(e,hit,board){
 if(sel.length<2||tool!=='select'||!plainCanvasMouseTap(e)||!hit||hit.closest('#board')!==board||
    compare||bench||master||partEdit||editing||pathEditing||drafts.size||separateBoards()||currentVirtualGroup()||currentNestedClipGroup())return null;
 const field=document.activeElement;
 if(field?.matches('#right input')&&field.value!==field.defaultValue)return null;
 const key=hit.dataset.obj,keys=new Set(sel);
 if(!keys.has(key))return null;
 const nodes=sceneItems().filter(o=>keys.has(o.id));
 if(nodes.length!==keys.size||new Set(nodes.map(o=>o.kind)).size<2||
    nodes.some(o=>o.locked||resolved(o).hidden||o.parent!==nodes[0].parent||groupContaining(o.id)||treePositionOwned(o))||
    groupMaskLabTouches(keys))return null;
 const project=doc,page=pg(),device=dev,range=scope,revision=rev,selection=sel;
 // Keep the batch on pointerdown for a real drag. Only a stationary release
 // of that same physical object hands the inspector off to one layer.
 return ev=>{
  if(!tapNear({pointer:e.pointerId,x:e.clientX,y:e.clientY},ev)||doc!==project||pg()!==page||dev!==device||scope!==range||
     rev!==revision||sel!==selection||tool!=='select'||modal.open||editing||pathEditing||$('#board')!==board||
     ev.target?.closest?.('[data-obj]')!==hit)return false;
  lastHit={};selected(key);return true
 }
}
function textLineTapCurrent(q,o){
 return q?.o===o&&one()===o&&doc===q.doc&&pg()===q.page&&dev===q.dev&&scope===q.scope&&sel===q.sel&&rev===q.rev&&
  tool==='select'&&!compare&&!bench&&!master&&!partEdit&&!preview&&!editing&&!modal.open&&q.handle?.isConnected&&q.handle.closest('#board')===$('#board');
}
function finishGesture(snapshot0,cancel,typeField){if(!cancel&&(hasV1LayoutSchema(doc)||hasResponsiveTree(doc)||hasEditorialPairSchema(doc)||hasOrderedBlockUnits(doc)||hasLinkedVectorParts(doc)))try{v1ValidateLayout(doc);validateResponsiveTree(doc);validateEditorialPair(doc);v1AssertStandardFits(doc);validateOrderedBlockEdits(doc);if(hasLinkedVectorParts(doc))validateLinkedVectorParts(doc)}catch(e){cancel=true;notice(e.message)}if(cancel){doc=snapshot0.doc;sel=snapshot0.sel;restoreVirtualFocus(snapshot0.virtualGroup)}else{push(snapshot0);finishAuthorCommit(snapshot0,typeField)}render()}
function measurement(ev,str){
 let hint=$('.measure');if(!hint){hint=document.createElement('div');hint.className='measure';app.append(hint)}
 hint.textContent=str;hint.style.left=clamp(ev.clientX+14,0,innerWidth-150)+'px';hint.style.top=clamp(ev.clientY+14,0,innerHeight-42)+'px'
}
document.addEventListener('pointerdown',e=>{
 const previousTextLineTap=newTextLineTap;newTextLineTap=null;
 pointOriginalPointer=null;
 if(e.button===2){
  // The browser may blur the inspector on right-down, before contextmenu.
  const board=$('#board');
  if(doc&&!modal.open&&pointOriginalRoot()&&pointContextAllowed()&&board?.contains(e.target))
   pointOriginalPointer={owner:doc,stage:partEdit,page:pg(),board,rev,x:e.clientX,y:e.clientY,focus:document.activeElement};
  return
 }
 if(!doc||preview||modal.open)return;
 // Folding the sidebar is not an implicit commit of a still-focused author field.
 if(e.pointerType==='mouse'&&e.button===0&&e.target.closest('#left .pageRailToggle:not(:disabled)')){
  const active=document.activeElement;
  if(active===editing||active?.closest('.pro,.railAppearance')&&active.matches('input:not([readonly]),textarea:not([readonly]),[contenteditable]'))e.preventDefault();
  return
 }
 if(partPointPointer(e)||referencePointer(e)||sharedLayoutPointer(e))return;
 const t=e.target,grip=t.closest('[data-group-handle]');if(grip&&e.button===0)return startGroupScale(e,grip);
 // Inspecting a reference with the pointer must not trigger the editable
 // text's existing blur-to-commit path. Ordinary controls still blur normally.
 if(editing&&e.button===0&&(t.closest('#viewNames [data-a^="pickSide:"]')||referencePicker&&t.closest('#popup [data-a^="replaceSide:"]'))){e.preventDefault();return}
 const control=t.closest('[data-path-control]'),anchor=t.closest('[data-path-anchor]'),grad=t.closest('[data-grad-handle]');if(control&&e.button===0)return dragVectorControl(e,control);if(anchor&&e.button===0)return dragVectorAnchor(e,anchor);if(grad&&e.button===0&&!photoPlacement)return gradientPointer(e,grad);
 if(t.closest('[data-hole-hit]')&&e.button===0&&!held)return dragHole(e);
 const interior=t.closest('[data-compound-path-hit]');
 if(interior&&e.button===0&&!held&&pathEditing?.authority==='compound'&&pathEditingLayer(one())){
  e.preventDefault();e.stopPropagation();chooseCompoundPath(Number(interior.dataset.compoundPathHit),false);return
 }
 if(!t.closest('#popup')&&!t.closest('[data-a]'))dismiss();
 if(t.closest('button,input,select,textarea,[contenteditable=true],[contenteditable=plaintext-only]'))return;
 const head=t.closest('[data-drag]'),scr=t.closest('[data-scrub]');
 if(head){
 e.preventDefault();const isPro=head.dataset.drag==='pro',box=isPro?head.closest('.pro'):head,rect=box.getBoundingClientRect(),old=floating,pos=fxPos,prev=guidePos;
 gesture(e,(x,y,ev)=>{if(isPro){fxPos=[rect.left+x,rect.top+y];if(!floating){floating=true;compactAppearanceWindow=null;render()}positionFloat(true);$('#right').classList.toggle('dockTarget',ev.clientX>$('#right').getBoundingClientRect().left+26)}
 else{guidePos=[clamp(rect.left+x,0,innerWidth-rect.width),clamp(rect.top+y,0,innerHeight-rect.height)];coach()}},(m,c,ev)=>{if(!m)return;if(c){floating=old;fxPos=pos;guidePos=prev}else if(isPro&&ev.clientX>$('#right').getBoundingClientRect().left+26)floating=false;render()});return
 }
 if(scr){
 let input=scr.closest('label').querySelector('input'),k=scr.dataset.scrub;if(input.disabled)return;
 const line=k==='w'&&orderedSectionPhoneLine(one());
 let lineProblem='';
 if(line&&scope!=='device')return;
 const automatic=['auto','fit'].includes(input.dataset.lineWidth),selection=one();
 const old=automatic&&selection?inspected(selection).w:+input.value,step=Number(input.dataset.step||1),snap=snapshot(),before=writable().map(numericEditValues),start=mobileLayoutBefore(k),linked=exactLinkedTranslation(k),framePlan=(k==='w'||k==='h')&&activeFrameScale();let target=old,changed=false;e.preventDefault();
 gesture(e,(dx,dy,ev)=>{if(automatic&&!changed&&Math.abs(dx)<3)return;changed=true;target=round(old+dx*step*(ev.shiftKey?5:ev.altKey?.1:1));if(line&&(lineProblem=orderedSectionPhoneLineProblem(line,target)))return;numberChange(k,target,before,linked,framePlan);input.value=one()?numericEditValues(one())[k]:target;paint()},(m,c)=>{if(!m){input.select();return}if(automatic&&!changed)return;if(!c&&lineProblem){finishGesture(snap,true);notice(lineProblem);return}const unchanged=linked&&boundedNumber(k,target)===round(linked.origin[k])||automatic&&boundedNumber(k,target)===round(old);if(!c&&!unchanged){lessonAckMobile(k,start);if(guide===3&&k==='size'&&+input.value>old)guide=4}finishGesture(snap,c||unchanged,k)});return
 }
 // Universal horizontal scrub for ALL other numeric .field controls (fxNum, hoverFx, stackGap, etc.)
 const numLabel=t.closest('.field > span, .field > em');
 const numInput=numLabel&&numLabel.closest('.field')?.querySelector('input[type="number"]:not(:disabled), input[inputmode="decimal"]:not(:disabled)');
 if(numInput&&!numInput.readOnly&&e.button===0&&e.isPrimary){
  e.preventDefault();
  const startVal=Number(numInput.value)||0;
  const min=numInput.min!==''?Number(numInput.min):-8000,max=numInput.max!==''?Number(numInput.max):8000;
  const baseStep=Number(numInput.step||numInput.dataset.step||1)||1;
  const lk=numInput.dataset.layerVal,hk=numInput.dataset.hfx;
  const snap=(lk||hk)?snapshot():null;
  let lastVal=startVal;
  gesture(e,(dx,dy,ev)=>{
   const mul=ev.shiftKey?5:ev.altKey?.2:1;
   const next=clamp(round(startVal+dx*baseStep*mul),min,max);
   if(next===lastVal)return;
   lastVal=next;numInput.value=String(next);
   const o=one();
   if(lk&&o&&!o.locked){
    if(lk==='ms'&&resolved(o).motion){write(o,'motion',{...resolved(o).motion,ms:next})}
    else{
     const list=clone(paintList(inspected(o))),l=list[fxIndex];
     if(l){
      if(lk==='gradAt'||lk==='gradAlpha'){list[fxIndex]=editableGradient(l);gradientSet(list[fxIndex],lk,next)}
      else if(radialPosKey(l,lk)){const rv=clamp(round(next),0,100);if(rv===50)delete l[lk];else l[lk]=rv}
      else if(radialSizeKey(l,lk))l[lk]=clamp(round(next),10,200);
      else if(l.type==='backdrop'&&lk==='saturate')l.saturate=clamp(round(next),50,250);
      else l[lk]=next;
      write(o,'paints',list);
     }
    }
    paint();
   }else if(hk&&o&&!o.locked&&resolved(o).hoverFx){
    const val=hk==='ms'?Math.round(next):next;
    write(o,'hoverFx',{...resolved(o).hoverFx,[hk]:val});
    paint();
   }
  },(m,c)=>{
   if(!m){numInput.focus({preventScroll:true});numInput.select();return}
   if(snap){
    finishGesture(snap,c||lastVal===startVal);
    if(!c&&lastVal!==startVal&&lk&&!master&&one())lessonAck('appearance',{id:one().id,dev});
   }else if(!c&&lastVal!==startVal){
    numInput.dispatchEvent(new Event('change',{bubbles:true}));
   }
  });
  return;
 }
 const well=t.closest('#well');if(!well||t.closest('#viewNames'))return;
 const undoBeforeText=rev;let finishNotice=null;
 if(editing){finishInlineEdit?.(false,true);if(rev!==undoBeforeText&&tool==='select'&&e.button===0&&!e.shiftKey)finishNotice=currentCrossDeviceTextNotice()}
 e.preventDefault();
 if(tool==='hand'||held||e.button===1){if(compare){const c=readCamera(localPair(e)),x=c.x,y=c.y;gesture(e,(dx,dy)=>{c.x=x+dx;c.y=y+dy;paint()},(m,cancel)=>{if(cancel){c.x=x;c.y=y;paint()}});return}const old=pan;gesture(e,(x,y)=>{pan=[old[0]+x,old[1]+(bench?y:-y)];paint()},(m,c)=>{if(c){pan=old;paint()}});return}
 // Finishing inline text may repaint the reference before this same press
 // takes over its device. Its original path survives that synchronous redraw.
 const pointerPath=compare?e.composedPath():null,reference=pointerPath?.includes($('#other'));
 if(compare&&localPair(e)!==dev&&!reference&&!t.dataset.handle)return;
 if(reference){const k=pointerPath.find(n=>n instanceof Element&&n.hasAttribute('data-mirror'))?.dataset.mirror,d=duo.find(d=>d!==dev);if(e.button===0)suspendTreeArrangementForPaper(d,k);device(d,!k);if(k)selected(k);return}
 if(photoPick?.loading&&samePhotoContext(photoPick)&&e.button===0)return earlyPhotoGesture(e,photoPick);
 if(samePhotoContext(photoPlacement)&&e.button===0){
  const p=photoPlacement,point=photoPaperPoint(e);if(!point)return;
  p.dragging=true;p.box=photoBox(point,p.vector||p.svgFrame);paintPhotoPlacement();
  function resize(end,ev){
   p.outside=!end;
   if(end){p.box=photoDragBox(point,end,p.aspect);measurement(ev,Math.round(p.box.w)+' × '+Math.round(p.box.h))}
   else $('.measure')?.remove();
   paintPhotoPlacement()
  }
  gesture(e,(dx,dy,ev)=>{if(photoPlacement===p&&samePhotoContext(p))resize(photoPaperPoint(ev),ev)},(m,c,ev)=>{
   if(photoPlacement!==p||!samePhotoContext(p))return;
   p.dragging=false;$('.measure')?.remove();
   if(c){cancelPhotoPlacement();return}
   const end=photoPaperPoint(ev);
   if(m&&end){p.box=photoDragBox(point,end,p.aspect);p.sized=p.box.w>=1&&p.box.h>=1}
   if(end&&(!m||p.sized)){commitPhotoPlacement(p);return}
   p.outside=false;p.sized=false;p.box=photoBox(point,p.vector||p.svgFrame);paintPhotoPlacement()
  },6);return
 }
 const board=$('#board'),r=board.getBoundingClientRect(),rx=round((e.clientX-r.x)/scale),x=['frame','rect','circle','path'].includes(tool)?guideSnap('x',0,rx,e):rx,y=round((e.clientY-r.y)/scale),h=t.dataset.handle;
 if(!h&&(x<0||y<0||x>width()||y>height())){if(tool==='path')return;return selected(null,false,finishNotice)}
 if(tool==='path'&&!h)return markPathPoint(e,x,y);
 if(tool==='text'){
  const intro=guideIntroPlacement;
  if(intro&&(!guideIntroArmed(intro)||e.button!==0||!e.isPrimary||!t.closest('#board'))){return}
  const z=intro&&intro.kind!=='title'?24:dev===2?28:56;let area;
 gesture(e,(dx,dy,ev)=>{
 if(intro&&!guideIntroArmed(intro))return;const X=dx/scale,Y=dy/scale,W=round(Math.abs(X)),H=round(Math.max(z*1.25,Math.abs(Y)));
 area=text('',x+Math.min(0,X),y+Math.min(0,Y),z,{w:W,h:H,paragraph:true});paint();board.insertAdjacentHTML('beforeend','<div class="bbox" style="left:'+area.x+'px;top:'+area.y+'px;width:'+W+'px;height:'+H+'px"></div>');measurement(ev,W+' × '+H)
  },(m,c,ev)=>{
   if(intro){
    if(guideIntroPlacement!==intro)return;
    const end=board.getBoundingClientRect(),inside=ev.clientX>=end.left&&ev.clientX<=end.right&&ev.clientY>=end.top&&ev.clientY<=end.bottom;
    if(c||ev.pointerId!==e.pointerId||!inside||!guideIntroArmed(intro)){clearGuideIntroPlacement();return render(guideIntroButton(intro?.kind))}
    clearGuideIntroPlacement(false)
   }
   if(c)return render();placeCanvasText(x,y,z,m&&area?.w>=z?area:null,intro)
  });return
 }
 if(['frame','circle','rect'].includes(tool)){
 const kind=tool,plain=plainCanvasFrame(kind),clear=plain?{color:'transparent',contentFrame:true}:null;let temp;
 gesture(e,(dx,dy,ev)=>{
 const a=guideSnap('x',x,dx/scale,ev),b=dy/scale,W=round(Math.abs(a)),H=ev.shiftKey?W:round(Math.abs(b));
 temp=shape(kind,round(x+Math.min(a,0)),round(b<0?y-H:y),W,H,clear||(kind==='frame'?{color:'#eef2f6',r:12}:kind==='rect'?{color:'#e8ecf0',r:10}:{color:'#dce3ec'}));
 paint();const drawn=object(temp,0,false);board.insertAdjacentHTML('beforeend',plain?drawn.replace('class="object ','class="object structureCue isDrawing '):drawn);measurement(ev,W+' × '+H)
 },(m,c)=>{if(c)return render();let o=m&&temp?{...temp,w:Math.max(1,temp.w),h:Math.max(1,temp.h)}:defaultCanvasShape(kind,x,y);if(guide===1&&kind==='frame')guide=2;newItem(o)});
 return
 }
 const obj=t.closest('[data-obj]'),rawK=h?sel[0]:obj?.dataset.obj;
 const rawObj=!h&&rawK?items().find(q=>q.id===rawK):null;
 const titlebarHost=rawObj&&rawObj.kind==='embed'&&rawObj.parent&&/\b(?:title-bar|aqua-titlebar)\b/.test(rawObj.html||'')?items().find(q=>q.id===rawObj.parent&&q.kind==='frame'&&!q.locked):null;
 const k=titlebarHost&&!sel.includes(rawK)?titlebarHost.id:rawK;
 if(!k){if(e.button===0&&tool==='select'&&t.closest('#board'))return beginMarquee(e,board,finishNotice);selected(null,false,finishNotice);return}
 if(!h&&!sel.includes(k)&&tool==='select'&&e.isTrusted&&e.isPrimary&&e.button===0&&obj?.closest('#board')===board&&
  sceneItems().some(o=>o.id===k&&!resolved(o).hidden))commitAppearanceNumber(document.activeElement,true);
 if(e.shiftKey&&!h){selected(k,true);return}
 const newlySelectedText=!h&&!sel.includes(k)&&!master&&plainCanvasMouseTap(e)&&obj?.closest('#board')===board;
 const iso=typeof activeIsolatedGroup==='function'?activeIsolatedGroup():null;
 const memberGroup=!h&&!master&&!e.shiftKey?groupContaining(k):null;
 const plainMemberGroup=memberGroup&&!memberGroup.structure&&!groupMaskLabOwnsGroup(memberGroup)&&virtualGroupCanMove(memberGroup)?memberGroup:null;
 const now=performance.now();
 const finishMixedTap=!h&&mixedCanvasMouseRelease(e,obj,board);
 const sameBoard=!finishMixedTap&&lastHit.doc===doc&&lastHit.page===pg().id&&lastHit.dev===dev;
 if(sameBoard&&!h&&titlebarHost&&lastHit.titlebarId===rawK&&now-lastHit.time<460){
  lastHit={};selected(rawK);openEmbedCodeDialog(rawObj);return
 }
 if(plainMemberGroup&&(!iso||iso.id!==plainMemberGroup.id)){
  if(iso)isolatedGroup=null;
  if(sameBoard&&lastHit.groupId===plainMemberGroup.id&&now-lastHit.time<460){
   lastHit={};enterGroupIsolation(plainMemberGroup,k);return
  }
  if(currentVirtualGroup()?.id!==plainMemberGroup.id)selectVirtualGroup(plainMemberGroup.id);
 }else if(master){master=special='';selected(k)}else if(!sel.includes(k))selected(k);
 let o=one(),ordinaryGroup=currentVirtualGroup();if(!o||o.locked||ordinaryGroup&&!virtualGroupCanMove(ordinaryGroup))return;
 if(sameBoard&&!ordinaryGroup&&!h&&lastHit.id===k&&now-lastHit.time<460&&editablePathShape(o)&&!o.part){lastHit={};startPathEdit(o);return}if(sameBoard&&!ordinaryGroup&&!h&&lastHit.id===k&&now-lastHit.time<460&&o.kind==='embed'){lastHit={};openEmbedCodeDialog(o);return}if(sameBoard&&!ordinaryGroup&&!h&&lastHit.id===k&&now-lastHit.time<460&&o.kind!=='text'&&focusOrigin(o)){lastHit={};return}if(sameBoard&&!ordinaryGroup&&!h&&lastHit.id===k&&now-lastHit.time<460&&o.kind==='text'){lastHit={};startEdit(o);return}
 lastHit=finishMixedTap?{}:ordinaryGroup?{id:k,groupId:ordinaryGroup.id,time:now,doc,page:pg().id,dev}:{id:k,titlebarId:titlebarHost?rawK:'',time:now,doc,page:pg().id,dev};
 if(!h&&treePositionOwned(o)){gesture(e,()=>{lastHit={}},m=>{if(m)notice('位置由上级排版决定。')});return}
 const recentLineTap=h==='me'&&previousTextLineTap?.handle===t&&sameBoard&&
  now-previousTextLineTap.time<460&&textLineTapCurrent(previousTextLineTap,o)&&tapNear(previousTextLineTap,e)?previousTextLineTap:null;
 const freshLineTap=newlySelectedText&&o.kind==='text'&&!o.parent&&!o.part&&!o.style&&!ordinaryGroup?
  {o,doc,page:pg(),dev,scope,sel,rev,time:now,x:e.clientX,y:e.clientY,pointer:e.pointerId,handle:$('#board .bbox > [data-handle=me]')}:null;
 if(h&&o.kind==='frame'&&startFrameScale(e,h))return;
 const orderedLine=h&&orderedSectionPhoneLine(o);let lineProblem='';
 if(orderedLine&&scope!=='device')return;
 let snap=snapshot(),before=translationOrigins(!!h),target=null,lines=[],referenceLock=null,moving=new Set(before.map(t=>t.id));
 const altDupCand=e.altKey&&!h&&!e.shiftKey&&tool==='select'&&!bench&&!partEdit&&!master&&!compare?groupSelection():null;
 const altDupSafe=!!(altDupCand?.length&&!altDupCand.some(n=>n.responsiveColumn||treeActiveTarget(n)||deviceOnlyRoot(n)||hasSvgCompound(n)||figureCopyBlocked([n]))&&!groupMaskLabTouches(altDupCand.map(n=>n.id))&&maskCopyPlan(altDupCand)?.list?.length===altDupCand.length);
 let altDupPending=altDupSafe,altDupDone=false;
 const fixedFigureParent=figureContainsLayer(o);
 const mayReparent=()=>!fixedFigureParent&&!h&&sel.length===1&&!deviceOnlyRoot(o)&&!(o.part&&o.part!==partRoot(o));
 // A new linked parent blocks the structural edit, not the canvas move.
 // Keep this distinct from open paper, which may detach an existing child.
 const preserveParent=()=>mayReparent()&&target&&target.id!==o.parent&&(!!partRoot(target)||!freeStackLineage(target)&&before.some(n=>{const f=items().find(z=>z.id===n.id);return hasStackGaps(f)||hasFrameAxis(f)}));
 const dropY=new Map(),movedY=new Set();
 gesture(e,(dx,dy,ev)=>{
 lastHit={};dropY.clear();
 if(altDupPending&&!altDupDone&&(Math.abs(dx)>=3||Math.abs(dy)>=3)){
  altDupPending=false;altDupDone=true;
  const cloned=cloneTree(altDupCand,0,0,true);
  if(separateBoards())for(const n of cloned){n.staticBoard=dev;delete n.variants;if(n.clipPathRef?.id==null)delete n.clipPathRef}
  const groupCopy=ordinaryGroup?copiedOrdinaryGroup(ordinaryGroup,altDupCand,cloned):null;
  const idMap=new Map(altDupCand.map((src,idx)=>[src.id,cloned[idx].id]));
  items().push(...cloned);
  if(groupCopy){(pg().groups??=[]).push(groupCopy);selectVirtualGroup(groupCopy.id,false);ordinaryGroup=groupCopy}
  else{sel=sel.map(id=>idMap.get(id)||id)}
  o=items().find(n=>n.id===idMap.get(o.id))||cloned[0];
  before=translationOrigins(false);moving=new Set(before.map(t=>t.id));
 }
 let X=round(dx/scale),Y=round(dy/scale);
 if(!h){const snapEv=altDupDone?{shiftKey:ev.shiftKey,altKey:false}:ev;[X,Y,lines,referenceLock]=snapPoint(before.find(t=>t.id===o.id),X,Y,snapEv,moving);const r=$('#board').getBoundingClientRect();target=sel.length===1&&!deviceOnlyRoot(o)?parentAt((ev.clientX-r.x)/scale,(ev.clientY-r.y)/scale,moving):null}
 for(const a of before){const raw=items().find(z=>z.id===a.id);
 if(h){
 const isEdgeX=h==='e'||h==='w',isEdgeY=h==='n'||h==='s';
 let w=isEdgeY?a.w:Math.max(5,round(a.w+(h.includes('e')?X:-X))),ht=isEdgeX?a.h:Math.max(5,round(a.h+(h.includes('s')?Y:-Y)));
 if(orderedLine&&(lineProblem=orderedSectionPhoneLineProblem(orderedLine,w)))continue;
 if(h==='me'){write(raw,'paragraph',true);write(raw,'w',w);continue}
 if(!isEdgeX&&!isEdgeY&&(a.ratio||ev.shiftKey))ht=round(w*a.h/a.w);
 if(!isEdgeY&&raw.kind==='frame'&&['row','column','grid'].includes(resolved(raw).layoutMode)&&raw.frameFitH!==false)raw.frameFitH=false;
 if((a.pointFit||isLooseText(raw,a)&&!ev.shiftKey)&&Math.abs(X)>2&&!isEdgeY)write(raw,'paragraph',true);
 if(h.includes('w'))write(raw,'x',round(a.x+a.w-w));if(h.includes('n'))write(raw,'y',round(a.y+a.h-ht));if(!isEdgeY)write(raw,'w',w);if(!isEdgeX)write(raw,'h',ht)
 }else{
 const stepY=ev.shiftKey&&(referenceLock?referenceLock==='x':Math.abs(X)>=Math.abs(Y))?0:Y,y=translatedAxis(a,'y',stepY);
 writeTranslationAxis(raw,a,'x',ev.shiftKey&&(referenceLock?referenceLock==='y':Math.abs(Y)>Math.abs(X))?0:X);
 if(stepY||movedY.has(raw.id)){writeTranslationAxis(raw,a,'y',stepY);movedY.add(raw.id)}
 // A deliberate vertical release on the free page is authoritative. A horizontal
 // only gesture, resize, recorded relationship or real parent drop is not.
 if(stepY&&Math.abs(dy)>=3&&!a.placement?.id&&!bench)dropY.set(raw.id,y)
 }}
 paint();let a=resolved(o);const shown=referenceLock?lines.filter(([axis])=>axis===referenceLock):lines,blockedColumn=o.responsiveColumn&&target&&o.parent!==target.id,protectedParent=blockedColumn||preserveParent()||fixedFigureParent&&target&&target.id!==o.parent,hint=marks(shown,protectedParent?null:target,protectedParent?null:o,moving),info=(altDupDone?'   ·   Alt 复制':'')+(blockedColumn?'   ·   暂不能嵌套':protectedParent?'   ·   仅移动':hint),manual=shown.filter(l=>l[2]==='manual').map(([axis,position])=>axis.toUpperCase()+' '+position).join(' / ');measurement(ev,h?a.w+' × '+a.h:'X '+a.x+'   Y '+a.y+info+(manual?' · 参考线 '+manual:''));for(const f of ['x','y','w','h']){let n=$('[data-val='+f+']');if(n&&(n.dataset.lineWidth!=='auto'||a.paragraph))n.value=a[f]}
 },(m,c,ev)=>{
 if(!m&&!c){
  if(finishMixedTap&&finishMixedTap(ev))return;
  if(recentLineTap&&textLineTapCurrent(recentLineTap,o)&&tapNear(recentLineTap,ev)){lastHit={};startEdit(o);return}
  if(freshLineTap&&textLineTapCurrent(freshLineTap,o)&&tapNear(freshLineTap,ev))newTextLineTap=freshLineTap;
 }
 if(m){if(!c){
 if(lineProblem){finishGesture(snap,true);notice(lineProblem);return}
 if(o.responsiveColumn&&target&&o.parent!==target.id){finishGesture(snap,true);notice(responsiveRootNestingHint);return}
 if(mayReparent()&&(treeActiveTarget(o)||treeActiveTarget(target))&&o.parent!==target?.id){finishGesture(snap,true);notice(treeReadonly);return}
 const reparent=mayReparent()&&!preserveParent();
 if(!(reparent&&target)){
  for(const [id,y] of dropY){const item=items().find(q=>q.id===id);if(item&&!item.parent)write(item,'y',y,true)}
  // If the selected object leaves a container, the released page coordinate
  // becomes its first free placement. Children moving with it keep their own context.
  if(reparent&&o.parent&&dropY.has(o.id)){delete o.parent;write(o,'y',dropY.get(o.id),true)}
  if(dropY.size)composeActive()
 }
 if(reparent)applyParent(o,target);else extend()
 }if(!c&&guide===4&&o.kind==='text')guide=5;finishGesture(snap,c)}})
});
document.addEventListener('dblclick',e=>{if(referenceDoubleClick(e))return;let el=e.target.closest('[data-layer]');if(el){const k=el.dataset.layer;selected(k);if(one()?.id===k&&!one().locked){if(one().kind==='text')startEdit(one());else if(one().kind==='embed'&&typeof openEmbedCodeDialog==='function')openEmbedCodeDialog(one())}}});
// The chooser uses existing on-paper hit targets, not hidden layers or inferred glyph pixels.
function pointOriginalRoot(){
 if(!doc||!bench||!partEdit||partEdit.geometry||partEdit.figureDraft||
    partEdit.context.doc.parts?.[partEdit.key]?.figureSlot||pg()!==doc.bench||drafts.size)return null;
 const root=items().find(o=>o.id===partEdit.root);
 return root?.kind==='frame'&&!root.parent&&!root.locked&&!resolved(root).hidden?root:null
}
const pointContextAllowed=()=>!!doc&&!preview&&!master&&!editing&&!compare&&!photoPlacement&&tool==='select'&&!pathEditingLayer(one())&&
 (!bench&&!partEdit||!!pointOriginalRoot());
function pointLayerHits(board,x,y){
 const original=pointOriginalRoot(),scene=new Map(sceneItems().map(o=>[o.id,o])),seen=new Set(),hits=[];
 for(const el of document.elementsFromPoint(x,y)){
  const node=el.closest('[data-obj]');if(!node||!board.contains(node)||seen.has(node))continue;seen.add(node);
  const o=scene.get(node.dataset.obj);
  if(original){
   // Stage hit testing stops at the first unsupported foreground boundary.
   // A frame, crop, nested branch or rotated object must not advertise a
   // guessed target on the far side of it.
   if(!o||o===original||o.parent!==original.id||o.locked||o.part||deviceOnlyRoot(o)||
      !['rect','circle'].includes(o.kind)||node.classList.contains('maskGuideOnly'))break;
  }else if(!o||o.parent||o.locked||o.part||deviceOnlyRoot(o)||!['rect','circle','text'].includes(o.kind)||node.classList.contains('maskGuideOnly'))continue;
  const v=resolved(o),blocked=v.hidden||!(v.opacity>0)||v.clipPathRef||v.mask&&v.mask!=='none'||!/^#[0-9a-f]{6}$/i.test(v.color||'');
  if(original){
   if(blocked||v.rotation||v.hitOwner||!(v.w>0&&v.h>0))break;
   if(o.kind==='circle'){
    const box=node.getBoundingClientRect(),rx=box.width/2,ry=box.height/2;
    if(!rx||!ry||Math.hypot((x-box.left-rx)/rx,(y-box.top-ry)/ry)>1.001)continue
   }
  }else if(blocked)continue;
  if(o.kind==='text'&&(separateBoards()||v.hitOwner||!String(v.text||'').trim()))continue;
  hits.push({o,node,v});
 }
 return hits
}
function newPointLayerMenu(event,k){
 const pointer=pointOriginalPointer;pointOriginalPointer=null;
 const board=$('#board');if(!pointContextAllowed()||!k||!board?.contains(event.target)||event.target.closest('[data-handle],[data-path-anchor],[data-path-control],[data-grad-handle]'))return null;
 const {clientX:x,clientY:y}=event,hits=pointLayerHits(board,x,y);
 if(hits.length<2||hits[0].o.id!==k)return null;
 const root=pointOriginalRoot(),original=root?{stage:partEdit,root,originDevice:partEdit.context.dev,camera:board.style.transform}:null;
 const focus=original&&pointer?.owner===doc&&pointer.stage===partEdit&&pointer.page===pg()&&pointer.board===board&&
  pointer.rev===rev&&Math.abs(pointer.x-x)<=2&&Math.abs(pointer.y-y)<=2&&pointer.focus?.isConnected?pointer.focus:document.activeElement;
 return {owner:doc,page:pg(),device:dev,scope,rev,board,original,sel:[...sel],top:hits[0].o,pickTop:!sel.includes(k),focus,x,y,ids:hits.map(h=>h.o.id)}
}
function samePointLayerMenu(m){
 return !!m&&pointContextAllowed()&&m.owner===doc&&m.page===pg()&&m.device===dev&&m.scope===scope&&m.rev===rev&&m.board===$('#board')&&m.sel.length===sel.length&&m.sel.every((id,i)=>id===sel[i])&&
  (m.original?m.original.stage===partEdit&&m.original.root===pointOriginalRoot()&&m.original.originDevice===partEdit.context.dev&&m.original.camera===m.board.style.transform:!partEdit)
}
function clearPointLayerPreview(){pointLayerPreview?.remove();pointLayerPreview=null}
function clearPointLayerMenu(){
 clearPointLayerPreview();if(!pointLayerMenu)return;
 pointLayerMenu=null;pop.classList.remove('pointLayerMenu');pop.removeAttribute('role');pop.removeAttribute('aria-labelledby');
 pop.removeEventListener('pointerover',previewPointMenuItem);pop.removeEventListener('focusin',previewPointMenuItem);pop.removeEventListener('pointerleave',clearPointLayerPreview)
}
function previewPointMenuItem(e){
 const m=pointLayerMenu,b=e.target.closest('[data-a^="pickPointLayer:"]');
 clearPointLayerPreview();if(!b||!samePointLayerMenu(m))return;
 const id=b.dataset.a.split(':')[1],h=pointLayerHits(m.board,m.x,m.y).find(h=>h.o.id===id);if(!m.ids.includes(id)||!h)return;
 const cue=document.createElement(m.original?'span':'i');cue.className='pointLayerPreview';cue.setAttribute('aria-hidden','true');cue.dataset.pointPreview=id;
 for(const k of ['left','top','width','height','transform','borderRadius'])cue.style[k]=h.node.style[k];
 m.board.append(cue);pointLayerPreview=cue
}
function pointLayerPlace(m){
 const o=pointLayerHits(m.board,m.x,m.y).map(h=>h.node.getBoundingClientRect());if(!o.length)return;
 const max=Math.max(...o.map(r=>r.right)),min=Math.min(...o.map(r=>r.left)),box=pop.getBoundingClientRect();
 const x=max+12+box.width<=innerWidth-8?max+12:min-12-box.width>=8?min-12-box.width:m.x+8;
 pop.style.left=clamp(x,8,innerWidth-box.width-8)+'px';pop.style.top=clamp(m.y+7,8,innerHeight-box.height-8)+'px'
}
function activatePointLayerMenu(m,list){
 pointLayerMenu=m;pop.classList.add('pointLayerMenu');pointLayerPlace(m);
 if(list){pop.setAttribute('role','group');pop.setAttribute('aria-labelledby','pointLayerTitle');pop.addEventListener('pointerover',previewPointMenuItem);pop.addEventListener('focusin',previewPointMenuItem);pop.addEventListener('pointerleave',clearPointLayerPreview)}
 $('button:not(:disabled)',pop)?.focus({preventScroll:true})
}
function showPointLayers(button){
 const m=pointLayerMenu;if(!pop.contains(button)){dismiss();return}
 openPointLayerList(m)
}
function openPointLayerList(m){
 if(!samePointLayerMenu(m)){dismiss();return}
 const hits=pointLayerHits(m.board,m.x,m.y);if(hits.length!==m.ids.length||hits.some((h,i)=>h.o.id!==m.ids[i])){dismiss();return}
 const namesHere=new Map();for(const {o,v} of hits)if(m.original||o.kind==='text'){const n=itemName(v);namesHere.set(n,(namesHere.get(n)||0)+1)}
 const rows=hits.map(({o,v},i)=>{
  const name=itemName(v),duplicate=namesHere.get(name)>1;
  const detail=m.original&&duplicate?' · '+round(v.w)+' × '+round(v.h):o.kind==='text'&&duplicate?' · Y '+round(v.y):'';
  const position=(i===0?'最上层':'第 '+(i+1)+' 层')+detail;
  return '<button class="menuAction pointLayerItem" data-a="pickPointLayer:'+esc(o.id)+'"><span class="pointLayerInk" style="background:'+esc(v.color)+'"></span>'+I(kindIcon[v.kind],14)+'<span>'+esc(name)+'</span><small>'+esc(position)+'</small></button>'
 }).join('');
 const help=m.original?'只列当前原版此处可选的普通图形':'只列此处可选的普通图形与文字';
 dismiss();popup({getBoundingClientRect:()=>({left:m.x,top:m.y,right:m.x,bottom:m.y,x:m.x,y:m.y,width:0,height:0})},'<h4 id="pointLayerTitle">选择此处图层</h4><p>'+help+'</p>'+rows);activatePointLayerMenu(m,true)
}
function pickPointLayer(id,button){
 const m=pointLayerMenu;if(!samePointLayerMenu(m)||!pop.contains(button)||!m.ids.includes(id)){dismiss();return}
 const hits=pointLayerHits(m.board,m.x,m.y);
 if(!hits.some(h=>h.o.id===id)||m.original&&(hits.length!==m.ids.length||hits.some((h,i)=>h.o.id!==m.ids[i]))){dismiss();return}
 dismiss();selected(id);
 $('#left [data-a="select:'+CSS.escape(id)+'"]')?.focus({preventScroll:true})
}
const pointOldCommands=new Set(['renameGroup','ungroupRegular','groupRegular','renameLayer','front','back','copyObject','duplicate','pasteObject','delete']);
function preparePointLayerCommand(action){
 const m=pointLayerMenu;if(!samePointLayerMenu(m)||pointLayerHits(m.board,m.x,m.y)[0]?.o!==m.top){dismiss();return false}
 if(pointOldCommands.has(action)&&m.pickTop){dismiss();selected(m.top.id)}
 return true
}
function closePointLayerMenuByKey(e){
 const m=pointLayerMenu;if(!m)return false;
 const own=samePointLayerMenu(m),focus=m.focus;
 dismiss();if(!own)return true;
 if(focus?.isConnected&&focus!==document.body&&!pop.contains(focus))focus.focus({preventScroll:true});
 else{m.board.tabIndex=-1;m.board.focus({preventScroll:true})}
 if(e.key==='Escape')e.preventDefault();return true
}
function pointLayerKey(e){
 if(!pointLayerMenu||!pop.contains(e.target))return false;
 if(e.key==='Tab'){closePointLayerMenuByKey(e);return true}
 if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return false;
 const opts=$$('button:not(:disabled)',pop);if(!opts.length)return false;
 const i=opts.indexOf(e.target),j=e.key==='Home'?0:e.key==='End'?opts.length-1:i+(e.key==='ArrowUp'?-1:1);
 e.preventDefault();opts[clamp(j,0,opts.length-1)]?.focus();return true
}
document.addEventListener('contextmenu',e=>{
 if(partEdit?.geometry&&e.target.closest('#well,#left')){e.preventDefault();return}
 const cell=e.target.closest('.assetCell');if(cell){e.preventDefault();const a=$('[data-photo]',cell);return assetMenu(a,a.dataset.photo)}
 if(!doc||preview||e.target.closest('textarea,input,[contenteditable]'))return;
 const gRow=e.target.closest('[data-group]');
 if(gRow){
  e.preventDefault();dismiss();
  const gid=gRow.dataset.group;
  if(gid&&currentVirtualGroup()?.id!==gid)selectVirtualGroup(gid,true);
  objectMenu({getBoundingClientRect:()=>({left:e.clientX,top:e.clientY,right:e.clientX,bottom:e.clientY,x:e.clientX,y:e.clientY,width:0,height:0}),isPoint:true},null);
  return
 }
 const k=e.target.closest('[data-obj]')?.dataset.obj||e.target.closest('[data-layer]')?.dataset.layer;
 if(!k&&!e.target.closest('#well'))return;e.preventDefault();dismiss();const point=newPointLayerMenu(e,k);
 // An ambiguous original uses the transient chooser directly. No material
 // moves to the upper layer unless the author explicitly commits that row.
 if(point?.original){openPointLayerList(point);return}
 if(!point&&k&&!sel.includes(k))selected(k);
 objectMenu({getBoundingClientRect:()=>({left:e.clientX,top:e.clientY,right:e.clientX,bottom:e.clientY,x:e.clientX,y:e.clientY,width:0,height:0}),isPoint:true},point)
});

let dragId='',dragGroupId='',dragPhoto,treeDrag=null,treeSlotPreview=null;

function treeBatchLive(token){
 return token&&token.keys&&token.doc===doc&&token.page===pg()&&token.dev===dev&&token.scope===scope&&token.rev===rev&&
   token.compare===compare&&(!compare||sameField(token.duo,duo))&&sameField(token.keys,sel)&&
   !bench&&!master&&!partEdit&&!preview&&!editing&&!pathEditing&&!drafts.size&&!photoPlacement&&tool==='select'
}
function planTreeBatch(token,to){
 if(!treeBatchLive(token))return '选区变了，请重拖';
 if(scope!=='all')return '请切到所有屏幕';
 const p=token.page,list=p.layers,keys=new Set(token.keys),source=list.filter(o=>keys.has(o.id));
 if(!selectionFrameScreens.includes(dev)||separateBoards()||doc.custom||list.length>=240||source.length<2||
    source.length>50||source.length!==keys.size||keys.size!==token.keys.length||!list.includes(to)||
    list.some(o=>Object.keys(o.variants?.[3]||{}).length)||p.sizes?.[3]||currentVirtualGroup()||currentNestedClipGroup())return '此选区不能一起移入';
 const fromParent=source[0].parent??null;
 if(source.some(o=>(o.parent??null)!==fromParent)||(to.parent??null)!==fromParent)return '需与画框同层';
 if(keys.has(to.id)||source.some(o=>o.kind==='frame')||list.some(o=>keys.has(o.parent)))return '需同层普通图层';
 const lineage=[to],byId=new Map(list.map(o=>[o.id,o]));
 for(let n=to;n.parent;){
  n=byId.get(n.parent);
  if(!n||lineage.includes(n)||keys.has(n.id))return '不能改变图层归属';
  lineage.push(n);
 }
 if(lineage.some(o=>o.kind!=='frame'||!o.contentFrame||o.responsiveColumn||treeActiveTarget(o)||
   selectionFrameScreens.some(d=>frameAxisMode(rawResolved(o,d))!=='free')))return '请拖到普通自由画框';
 const related=new Set([...keys,...lineage.map(o=>o.id)]);
 const blocked=o=>o.part||o.style||o.own||o.local||o.role||o.staticBoard!=null||deviceOnlyRoot(o,p)||figureContainsLayer(o,p)||
   photoLinkOf(o,p)||groupMaskLabActiveSource(o,p)||p.nestedClipGroup?.leafId===o.id||p.groups?.some(g=>g.members.includes(o.id));
 if([...source,...lineage].some(o=>blocked(o)||treeActiveTarget(o)))return '含关联／裁切图层';
 const illegible=(o,d)=>{const v=rawResolved(o,d);return v.hidden||v.locked||v.rotation||v.clipPathRef||v.maskArea||
   v.mask&&v.mask!=='none'||v.tapMotion||v.visitorToggle||v.motion||v.nativePressFill||v.placement?.id||
   (keys.has(o.id)?!plainFrameLink(v,p):v.link!=null)};
 if([...source,...lineage].some(o=>selectionFrameScreens.some(d=>illegible(o,d))))return '含锁定／受保护层';
 if(source.some(o=>!['text','rect','circle','image','path'].includes(o.kind)||
    selectionFrameScreens.some(d=>{const v=rawResolved(o,d);return v.kind==='image'&&!plainFramePhoto(v)||
      v.kind==='path'&&!reusablePureClosedPath(v)})))return '仅支持普通图文和路径';
 if(list.some(o=>clipboardStates(o).some(v=>clipboardInternalRefs(v).some(id=>related.has(id)))))return '有其他图层依赖';
 const all=new Set(list.map(o=>o.id)),before=clone(p),after=clone(p);
 for(const o of after.layers)if(keys.has(o.id))o.parent=to.id;
 const inFront=new Set(lineage.map(o=>o.id)),overlap=(a,b)=>Math.min(a[1]+a[3],b[1]+b[3])>Math.max(a[1],b[1])&&
   Math.min(a[2]+a[4],b[2]+b[4])>Math.max(a[2],b[2]);
 for(const d of selectionFrameScreens){
  const a=frameSelectionProjection(before,d,all);
  const moved=a.signature.filter(row=>keys.has(row[0])),outside=a.signature.filter(row=>!row[5]&&!keys.has(row[0])&&!inFront.has(row[0]));
  if(moved.length!==keys.size||moved.some(row=>row[5]||!row.slice(1,5).every(Number.isFinite)))return '有屏幕无法保留选区';
  // A plain frame leaves paint order flat. For this first operation do not
  // reinterpret an overlap with unrelated work even if current pixels agree.
  if(moved.some(row=>outside.some(peer=>overlap(row,peer))))return '与其他图层重叠';
  if(!sameField(a,frameSelectionProjection(after,d,all)))return '各屏原位会变';
 }
 if(source.some(o=>o.kind==='path'&&!plainFramedPhonePath(after.layers.find(n=>n.id===o.id),after)))return '路径本端编辑会变';
 return source
}
function treeBatchIntent(row,e,token,from,to){
 const r=row.getBoundingClientRect();
 if(to.kind!=='frame'||e.clientY<r.top+r.height*.25||e.clientY>r.bottom-r.height*.25)return null;
 if(!treeBatchLive(token))return {from,to,kind:'blocked-batch',note:'选区变了，请重拖'};
 if(!token.plans.has(to))token.plans.set(to,planTreeBatch(token,to));
 const batch=token.plans.get(to);
 return typeof batch==='string'?{from,to,kind:'blocked-batch',note:batch}:
   {from,to,kind:'into-batch',note:'移入 '+batch.length+' 层 · 各屏共用',batch}
}

function stackSlotPlan(from,to,parent,above){
 // Verified formal layout-structure planLayoutDrop: explicit adjacent direct child,
 // complete remaining order, no guessed container. The native tree paints in reverse.
 const p=pg(),list=p.layers,token=treeDrag,boards=[0,1,2];
 if(doc.custom||canExportCustom()||dev===3)boards.push(3);
 if(!token||token.doc!==doc||token.page!==p||token.dev!==dev||token.rev!==rev||
    token.scope!==scope||scope!=='all'||bench||preview||master||separateBoards()||parent.parent||
    !['text','rect','circle','image','path'].includes(from.kind)||from.parent||list.some(o=>o.parent===from.id))return null;
 const children=list.filter(o=>o.parent===parent.id);
 if(!children.includes(to)||children.length>999||children.some(o=>o.kind==='frame'||list.some(n=>n.parent===o.id)))return null;
 const touched=[from,parent,...children],keys=new Set(touched.map(o=>o.id));
 if(touched.some(o=>o.part||deviceOnlyRoot(o))||p.groups?.some(g=>g.members?.some(id=>keys.has(id))))return null;
 for(const d of boards){
  if(!rawResolved(parent,d).flow)return null;
  for(const o of touched){const a=rawResolved(o,d);
   if(a.hidden||a.locked||a.link!=null&&o===parent||a.motion||a.rotation||
      !Number.isFinite(a.w)||!Number.isFinite(a.h)||a.w<=0||a.h<=0||
      a.placement?.id||a.clipPathRef||a.tapMotion||a.visitorToggle)return null
  }
  for(const o of list){const a=rawResolved(o,d);
   if(keys.has(a.placement?.id)||keys.has(a.clipPathRef?.id)||keys.has(a.tapMotion?.target)||
      a.visitorToggle?.targets?.some(id=>keys.has(id)))return null
  }
 }
 const remaining=list.filter(o=>o!==from),anchor=remaining.indexOf(to);
 if(anchor<0)return null;
 return {from,to,parent,index:anchor+(above?1:0),kind:above?'slot-above':'slot-below'}
}
function sameStackSlot(a,b){
 return a&&a.kind===b.kind&&a.from===b.from&&a.to===b.to&&a.parent===b.parent&&a.index===b.index
}
function treeDropIntent(row,e){
 if(dragGroupId){
  const gFrom=pageGroups().find(g=>g.id===dragGroupId&&!g.structure&&!groupMaskLabOwnsGroup(g));
  if(!gFrom)return null;
  const gRow=row?.dataset.group?row:e.target.closest?.('[data-group]');
  if(gRow){
   const gTo=pageGroups().find(g=>g.id===gRow.dataset.group&&!g.structure&&!groupMaskLabOwnsGroup(g));
   if(!gTo||gTo===gFrom||isGroupDescendant(gTo.id,gFrom.id))return null;
   const r=gRow.getBoundingClientRect(),central=e.clientY>=r.top+r.height*.25&&e.clientY<=r.bottom-r.height*.25;
   if(central)return {groupFrom:gFrom,groupTo:gTo,kind:'into-group',note:'嵌套进「'+gTo.name+'」'};
   return {groupFrom:gFrom,groupTo:gTo,kind:e.clientY<r.top+r.height/2?'group-above':'group-below',note:gFrom.parentGroup&&(gFrom.parentGroup!==(gTo.parentGroup||null))?'移到该层':'调整组顺序'};
  }
  const to=row?.dataset.layer&&items().find(o=>o.id===row.dataset.layer);
  if(to&&!to.parent){
   const r=row.getBoundingClientRect();
   const kind=e.clientY<r.top+r.height/2?'group-above-layer':'group-below-layer';
   return {groupFrom:gFrom,to,kind,note:gFrom.parentGroup?'移出外层组':'调整组顺序'};
  }
  return null;
 }
 const from=items().find(o=>o.id===dragId);
 if(!from||from.locked||deviceOnlyRoot(from)||treeActiveTarget(from))return null;
 const gRow=row?.dataset.group?row:null;
 if(gRow){
  const gTo=pageGroups().find(g=>g.id===gRow.dataset.group&&!g.structure&&!groupMaskLabOwnsGroup(g));
  if(!gTo)return null;
  const r=gRow.getBoundingClientRect(),central=e.clientY>=r.top+r.height*.25&&e.clientY<=r.bottom-r.height*.25;
  if(central){
   if(from.responsiveColumn)return {from,groupTo:gTo,kind:'blocked-column'};
   return {from,groupTo:gTo,kind:'into-group',note:'放入分组「'+gTo.name+'」'};
  }
  const kind=e.clientY<r.top+r.height/2?'above-group':'below-group';
  const ejectNote=from.parent?'移出画框':groupContaining(from.id)&&groupContaining(from.id).id!==(gTo.parentGroup||null)?'移出分组':'';
  return {from,groupTo:gTo,kind,note:ejectNote};
 }
 const to=row&&items().find(o=>o.id===row.dataset.layer);
 if(treeDrag?.keys&&from&&to)return treeBatchIntent(row,e,treeDrag,from,to);
 if(!to||from===to||deviceOnlyRoot(to)||treeActiveTarget(to))return null;
 const r=row.getBoundingClientRect(),central=e.clientY>=r.top+r.height*.25&&e.clientY<=r.bottom-r.height*.25;
 if(figureContainsLayer(from)&&central&&to.kind==='frame'&&from.parent!==to.id)return {from,to,kind:'blocked-figure'};
 const parent=!from.parent&&to.parent&&items().find(o=>o.id===to.parent&&o.kind==='frame');
 if(parent&&(!central||to.kind!=='frame')&&[0,1,2,3].some(d=>rawResolved(parent,d).flow)){
  // A child-row drop offered as a structural slot may not fall back to a flat Z reorder.
  if(central||e.clientY<r.top||e.clientY>r.bottom)return null;
  return stackSlotPlan(from,to,parent,e.clientY<r.top+r.height/2)
 }
 if(central&&to.kind==='frame'){
  if(from.responsiveColumn)return {from,to,kind:'blocked-column'};
  // The central zone never silently falls back to sorting an invalid nest.
  if(bench||from.hidden||to.hidden||to.locked||(from.part&&from.part!==partRoot(from))||descendantSet([from.id]).has(to.id)||from.parent===to.id)return null;
  // The established tree middle zone requests nesting, not a Z reorder.
  if(to.part)return partRoot(to)?{from,to,kind:'blocked-link'}:null;
  if(!freeStackLineage(to)&&items().some(o=>(hasStackGaps(o)||hasFrameAxis(o))&&descendantSet([from.id]).has(o.id)))return {from,to,kind:'blocked-link'};
  return {from,to,kind:'into'}
 }
 const kind=e.clientY<r.top+r.height/2?'above':'below';
 if(from.parent&&from.parent===to.parent&&wouldReorderSharedReading(from,layerReorderIndex(items(),from,to,kind)))
  return {from,to,kind:'blocked-shared-order'};
 // Prevent dropping a frame into its own descendant when reparenting via edge drop
 if(to.parent&&descendantSet([from.id]).has(to.parent))return null;
 const reparentNote=(from.parent??null)!==(to.parent??null)?(!to.parent?'移出画框':'移入画框'):
  (groupContaining(from.id)?.id??null)!==(groupContaining(to.id)?.id??null)?(!groupContaining(to.id)?'移出分组':'移入分组'):'';
 return {from,to,kind,note:reparentNote}
}

// Resolve two facing child-row edges and their margin to one stable native slot.
// Keep unrelated rows/panels and the canvas on their existing paths.
function treeDropRoute(row,e){
 if(e.target.closest('[data-clip-branch]'))return {row:null,drop:null};
 const gRow=e.target.closest('[data-group]');
 const targetRow=row||gRow;
 const fallback=()=>{
  if(targetRow)return {row:targetRow,drop:treeDropIntent(targetRow,e)};
  const tree=e.target.closest('#left .layerRows');
  if(!tree)return {row:null,drop:null};
  if(dragGroupId){
   const gFrom=pageGroups().find(g=>g.id===dragGroupId&&g.parentGroup&&!g.structure&&!groupMaskLabOwnsGroup(g));
   if(gFrom)return {row:tree,drop:{groupFrom:gFrom,kind:'group-to-root',note:'移出到顶层'}};
  }
  const from=items().find(o=>o.id===dragId);
  if(from&&!from.locked&&(from.parent||groupContaining(from.id)))return {row:tree,drop:{from,kind:'to-root',note:from.parent?'移出画框到顶层':'移出分组到顶层'}};
  return {row:null,drop:null};
 };
 if(dragGroupId||gRow)return fallback();
 const from=items().find(o=>o.id===dragId),tree=e.target.closest('#left .layerRows');
 if(treeDrag?.keys||!tree||!from||from.parent)return fallback();
 const {clientX:x,clientY:y}=e,viewport=tree.getBoundingClientRect(),near=4;
 if(x<viewport.left||x>viewport.right||y<viewport.top||y>viewport.bottom)return fallback();
 const atY=y=>document.elementFromPoint(x,y)?.closest('[data-layer]');
 const pairs=row?[[row.previousElementSibling,row],[row,row.nextElementSibling]]:[[atY(y-near),atY(y+near)]];
 for(const [upper,lower] of pairs){
  if(!upper?.dataset.layer||!lower?.dataset.layer||upper.nextElementSibling!==lower||
     upper.parentElement!==lower.parentElement||!tree.contains(upper)||!tree.contains(lower))continue;
  const left=items().find(o=>o.id===upper.dataset.layer),right=items().find(o=>o.id===lower.dataset.layer);
  if(!left?.parent||left.parent!==right?.parent)continue;
  const parent=items().find(o=>o.id===left.parent&&o.kind==='frame');
  if(!parent||![0,1,2,3].some(d=>rawResolved(parent,d).flow))continue;
  const a=upper.getBoundingClientRect(),b=lower.getBoundingClientRect();
  if(a.bottom<viewport.top||b.top>viewport.bottom||b.top<a.bottom||b.top-a.bottom>near||
     x<Math.max(a.left,b.left)||x>Math.min(a.right,b.right)||
     y<=a.bottom-a.height*.25||y>=b.top+b.height*.25)continue;
  // The rendered tree is reversed: the visual lower row is the stable anchor.
  return {row:lower,drop:stackSlotPlan(from,right,parent,true)}
 }
 return fallback()
}

function treeDropMark(row,state,note){
 const old=$('#left [data-layer-drop]');if(old&&old===row&&old.dataset.layerDrop===state&&(!note||$('.treeSlotNote',old)?.textContent===note))return;
 if(old){delete old.dataset.layerDrop;old.classList.remove('into-target','rootDropTarget');$('.treeSlotNote',old)?.remove()}
 if(row&&state){
  row.dataset.layerDrop=state;
  const into=['into','into-batch','into-group'].includes(state);
  row.classList.toggle('into-target',into);
  row.classList.toggle('rootDropTarget',state==='to-root'||state==='group-to-root');
  if(note)row.insertAdjacentHTML('beforeend','<span class="treeSlotNote treeBatchNote">'+esc(note)+'</span>');
  else if(state==='blocked-column')row.insertAdjacentHTML('beforeend','<span class="treeSlotNote">'+esc(responsiveRootNestingHint)+'</span>');
  else if(state.startsWith('slot-'))row.insertAdjacentHTML('beforeend','<span class="treeSlotNote" aria-hidden="true">\u63d2\u5165\u753b\u6846 \u00b7 \u5404\u5c4f\u5e55\u5171\u7528</span>')
 }
}
function assetTarget(node){
 const t=node?.closest('#board [data-obj]'),o=t&&items().find(o=>o.id===t.dataset.obj);
 return o?.kind==='image'&&!o.locked&&!master?o:null
}
function photoEditAllowed(o){
 return !!doc&&!bench&&!partEdit&&!master&&!preview&&!separateBoards()&&sel.length===1&&one()===o&&
  !o?.locked&&pg().layers.includes(o)&&linkablePhoto(o,pg())
}
function photoGroupWritable(group){
 if(!group||!photoMembers(group).every(({page,o})=>linkablePhoto(o,page)&&!photoLocked(o,page))){
  notice('有共用图层已锁定或不可编辑，未替换任何图片。');return false
 }
 return true
}
function photoLocked(o,page){
 for(let n=o;n;n=n.parent&&page.layers.find(p=>p.id===n.parent))if(n.locked)return true;
 return false
}
function photoPeerMenu(el){
 const target=one(),key=photoAssetKey(target);if(key&&boundPhotoEditable(target)){const uses=photoAssetUses(key);popup(el,'<h4>共用原图 · '+uses.length+' 处</h4>'+uses.map(({page,o})=>'<div class="photoUsage">'+esc(page.name)+' · '+esc(itemName(o))+(o===target?'（此处）':'')+'</div>').join(''),true);return}
 if(!photoEditAllowed(target))return;
 const group=photoLinkOf(target);
 let html='';
 if(group){
  const members=photoMembers(group);
  html='<h4>共用图片 · '+members.length+' 处 · 各屏幕</h4>'+
   members.map(({page,o})=>'<div class="photoUsage">'+esc(page.name)+' · '+esc(itemName(o))+(o===target?'（此处）':'')+'</div>').join('')+
   '<hr>'+menu('unlinkPhoto','unlink','解除此处关联','保留当前图')
 }else{
  const shown=new Set();
  for(const [i,page] of doc.pages.entries())for(const [j,o] of page.layers.entries()){
   if(target===o||!linkablePhoto(o,page)||photoLocked(o,page))continue;
   const peer=photoLinkOf(o,page);
   if(peer&&shown.has(peer))continue;
   if(peer)shown.add(peer);
   const title=page.name+' · '+itemName(o),usage=peer?' · 已共用 '+peer.length+' 处':'';
   html+=B('joinPhoto:'+i+':'+j,'','<img alt="" src="'+esc(asset(o.source))+'"><span><b>'+esc(page.name)+'</b><span>'+esc(itemName(o)+usage)+'</span></span>',
    'photoPeer','与「'+title+'」共用这张图片，保留此处构图','data-target="'+esc(target.id)+'" data-peer="'+esc(o.id)+'"')
  }
  html=html?'<h4>选择共用源图 · 各处保留自己的构图</h4>'+html:'<p>没有其他可关联的普通图片。智能对象保留原有关联。</p>'
 }
 popup(el,html,true)
}
// Reject undecodable files before touching any member. Keep work within
// the same 80 MB WCP read limit even with retained and repeated originals.
async function decodePhotoSource(source){
 const img=new Image();img.src=asset(source);await img.decode()
}
async function readyPhotoSource(o,source,count){
 const owner=doc,page=pg(),revision=rev,old=o.source;
 const extra=(source.length-old.length)*count+(old.startsWith('data:image/')?old.length:0);
 if(extra>0&&new Blob([JSON.stringify(owner)]).size+extra+1024>80000000){
  notice('换图后工程会超过 80 MB，请改用较小的图片。');return false
 }
 try{
  await decodePhotoSource(source)
 }catch{notice('无法解码这张图片，原图和关联均未改变。');return false}
 if(doc!==owner||rev!==revision||pg()!==page||!photoEditAllowed(o)||o.source!==old){
  notice('编辑对象已变化，未替换图片。');return false
 }
 return true
}
let photoBindingFork=null,photoCopySession='';
function bindPhotoSource(project,page,peerPage,target,peer){
 if(!hasPhotoLinks(project)){
  project.photoLinkBase=editorSchema(project);writeOuterEditorSchema(project,photoLinkSchema);project.photoLinks=[]
 }
 let group=photoLinkOf(peer,peerPage,project);
 if(!group){group=[{page:peerPage.id,layer:peer.id}];project.photoLinks.push(group)}
 group.push({page:page.id,layer:target.id});
 if(target.source!==peer.source)target.source=peer.source
}
function offerPhotoBindingCopy(job,same){
 if(drafts.size||editing)return notice('请先应用正在编辑的文字，再关联图片');
 const name=doc.name.slice(0,42)+' · 关联图片副本';
 photoBindingFork=job;
 const hint=doc.time?'关联图片需要新版工程。旧稿仍保留在本机项目。':'关联图片需要新版工程。将保留当前编辑，并打开一份独立工程。';
 dialog(dialogHead('共用原图')+'<form class="prompt photoBindingFork"><p>'+hint+'</p><strong>'+esc(name)+'</strong><p role="status" hidden></p><footer>'+
  B('cancel','','取消')+'<button type="submit" class="primary">在副本中启用</button></footer></form>');
 const form=$('form.photoBindingFork',modal),submit=$('[type=submit]',form),status=$('[role=status]',form);
 $('[data-a=cancel]',form)?.focus({preventScroll:true});
 form.onsubmit=async e=>{
  e.preventDefault();if(job.pending||photoBindingFork!==job)return;
  if(!same()||drafts.size||editing){submit.disabled=true;status.hidden=false;status.textContent='编辑位置已变化。请取消后重新选择。';return}
  const buttons=$$('button',modal);buttons.forEach(b=>b.disabled=true);
  job.pending=true;form.setAttribute('aria-busy','true');status.hidden=false;status.textContent='正在保全关联副本…';
  let before,copy;
  try{
   before=snapshot();before.doc.id=id();before.doc.name=name;before.doc.time=Date.now();delete before.doc.template;
   copy=clone(before.doc);
   const p=copy.pages[before.pi],peerPage=copy.pages.find(q=>q.id===job.peerPage.id),
    target=p.layers.find(o=>o.id===job.target.id),peer=peerPage.layers.find(o=>o.id===job.peer.id);
   if(target.source!==peer.source)rememberSource(target.source,itemName(job.target),copy);
   bindPhotoSource(copy,p,peerPage,target,peer);
   validate(copy);if(new Blob([JSON.stringify(copy)]).size>80000000)throw Error('Project exceeds WCP size');
   await storage('add',copy)
  }catch{
   job.pending=false;form.removeAttribute('aria-busy');buttons.forEach(b=>b.disabled=false);
   status.textContent='未能创建副本。原稿没有改动，可以重试或取消。';submit.focus({preventScroll:true});return
  }
  if(!same()){
   photoBindingFork=null;if(modal.open)modal.close();notice('关联图片副本已保存在本机项目。');return
  }
  photoBindingFork=null;modal.close();
  // Old recovery timers, if any, retain their own captured project and lease.
  recoverySession=null;doc=copy;beginRecovery(copy);photoCopySession=copy.id;
  clearPointTypeRun();past=[before];future=[];rev=++savedRev;dirty=false;render();
  $('#right [data-a="photoPeers"]')?.focus({preventScroll:true});notice('已打开关联图片副本 · 取景仍独立')
 }
}
modal.addEventListener('cancel',e=>{if(photoBindingFork?.pending)e.preventDefault()});
modal.addEventListener('close',()=>{if(!modal.open&&!photoBindingFork?.pending)photoBindingFork=null});
async function joinPhoto(el){
 const [,i,j]=el.dataset.a.split(':'),peerPage=doc.pages[i],peer=peerPage?.layers[j],target=one();
 if(!photoEditAllowed(target)||photoLocked(target,pg())||target.id!==el.dataset.target||photoLinkOf(target)||
    !linkablePhoto(peer,peerPage)||peer===target||peer.id!==el.dataset.peer||photoLocked(peer,peerPage))return;
 const job={owner:doc,page:pg(),peerPage,target,peer,targetSource:target.source,peerSource:peer.source,revision:rev,dev,scope,pending:false};
 const same=()=>doc===job.owner&&pg()===job.page&&rev===job.revision&&dev===job.dev&&scope===job.scope&&
  photoEditAllowed(target)&&!photoLocked(target,job.page)&&!photoLinkOf(target)&&peerPage.layers[j]===peer&&linkablePhoto(peer,peerPage)&&
  !photoLocked(peer,peerPage)&&target.source===job.targetSource&&peer.source===job.peerSource;
 if(target.source!==peer.source&&!await readyPhotoSource(target,peer.source,1))return;
 if(!same())return;
 if(!hasPhotoLinks(doc)&&photoCopySession!==doc.id)return offerPhotoBindingCopy(job,same);
 change(()=>{
  if(target.source!==peer.source)rememberSource(target.source,itemName(target));
  bindPhotoSource(doc,pg(),peerPage,target,peer)
 });
 notice('已共用图片 · 各自构图保留')
}
function leavePhotoLink(){
 const o=one();if(!photoEditAllowed(o)||!photoLinkOf(o))return;
 change(()=>forgetPhotoLinks(pg(),new Set([o.id])));
 notice('已解除图片关联 · 此处画面保留')
}
function boundPhotoEditable(o){
 return !!o&&one()===o&&pg().layers.includes(o)&&!bench&&!partEdit&&!master&&!preview&&!compare&&!photoLocked(o,pg())&&!!photoAssetRecord(o);
}
async function swapBoundPhoto(o,source){
 if(!boundPhotoEditable(o))return;
 source=bundled[source]||source;
 const key=photoAssetKey(o),record=photoAssetRecord(o),owner=doc,page=pg(),revision=rev;
 if(!source||source===record.source)return;
 if(treeTargetRaster({source})?.mime!=='image/png')return notice('部件共用原图目前只支持静态 PNG，未替换。');
 if(photoAssetUses(key).some(({page,o})=>photoLocked(o,page)))return notice('有共用图被锁定，未替换。');
 const extra=source.length+128;
 if(new Blob([JSON.stringify(owner)]).size+extra>80000000)return notice('换图后工程会超过 80 MB，未替换。');
 try{await decodePhotoSource(source)}catch{return notice('无法读取这张 PNG，原图未改。')}
 if(doc!==owner||pg()!==page||rev!==revision||!boundPhotoEditable(o)||photoAssetRecord(o)!==record)return;
 change(()=>{rememberSource(record.source,record.name);record.source=source});
 notice('已替换共用原图，各处取景不变。');
}
async function swapSharedPhoto(o,source){
 if(photoAssetRecord(o))return swapBoundPhoto(o,source);
 const group=photoLinkOf(o);
 if(!photoEditAllowed(o)||!photoGroupWritable(group)||!source)return;
 if(!isPhotoSource(source))return notice('共用图片只支持 PNG、JPEG、WebP 或 GIF。');
 if(source===o.source||!await readyPhotoSource(o,source,group.length))return;
 const members=photoMembers(group);
 // All readers use the same native source field, including the offline writer.
 // Never publish fit, focus, masks, styles, names or device overrides here.
 change(()=>{
  rememberSource(o.source,itemName(o));
  for(const m of members)m.o.source=source
 });
 notice('已替换 '+members.length+' 处图片 · 构图分别保留')
}
function replaceHere(o,source,name){
 if(!o||o.locked||!source||o.kind!=='image'||master)return;
 if(photoAssetRecord(o))return notice('此处与部件共用原图。请使用「换共用图」，或用 Alt 独立置入。');
 if(photoLinkOf(o))return notice('请从图片素材菜单替换共用图，或先解除此处关联。');
 if(source===resolved(o).source)return;
 change(()=>{rememberSource(resolved(o).source,itemName(o));write(o,'source',source);if(!o.part)o.name=name||o.name;sel=[o.id]})
}
function assetMenu(el,k){
 const o=one(),part=o?.part&&doc.parts?.[o.part];
 popup(el,(o?.kind==='image'&&!o.locked&&!master&&sel.length===1?
 (photoAssetRecord(o)?menu('swapSharedPhoto:'+k,'link-2','换共用原图'):
  photoLinkOf(o)?menu('swapSharedPhoto:'+k,'link-2','替换共用图 · '+photoLinkOf(o).length+' 处'):
   menu('swapAsset:'+k,'refresh-ccw',part?'只换此处图片':'替换选中图片')+(part?menu('swapOrigin:'+k,'link-2','替换共用原图'):''))+'<hr>':'')+
 menu('asset:'+k,'plus','置入独立副本'))
}
let shelfDropOutlineOwner=null;
const shelfDropOutlineSelector='[data-photo-drop-cue]';
function clearShelfDropOutline(){$('#board '+shelfDropOutlineSelector)?.remove()}
function clearDrop(){
 $('.dropTag')?.remove();$('.dropImage')?.classList.remove('dropImage');clearShelfDropOutline()
}
function stopShelfDropOutline(){
 if(!shelfDropOutlineOwner)return;
 shelfDropOutlineOwner=null;clearDrop()
}
function shelfDropPaperIsBlank(){
 return !!doc&&!bench&&!master&&!partEdit&&!preview&&!compare&&!separateBoards()&&!modal.open&&!photoPlacement&&
  !editing&&!drafts.size&&[0,1,2].includes(dev)&&!pg().layers.length;
}
function sameShelfDropOutline(){
 const j=shelfDropOutlineOwner;
 return !!j&&shelfDropPaperIsBlank()&&doc===j.owner&&pg()===j.page&&dev===j.device&&scope===j.scope&&rev===j.rev&&dragPhoto===j.photo;
}
function syncShelfDropOutline(){if(shelfDropOutlineOwner&&!sameShelfDropOutline())stopShelfDropOutline()}
function shelfDropPoint(e,board){
 const b=board.getBoundingClientRect();
 return {x:(e.clientX-b.x)/scale,y:(e.clientY-b.y)/scale};
}
function paintShelfDropOutline(e,board,replacement){
 syncShelfDropOutline();
 if(!shelfDropOutlineOwner||replacement||e.altKey)return clearShelfDropOutline();
 const at=shelfDropPoint(e,board);
 if(![at.x,at.y].every(Number.isFinite)||at.x<0||at.y<0||at.x>width()||at.y>height())return clearShelfDropOutline();
 // Same center point and clamp used by insertPhoto on mouse release.
 const box=photoBox(at),{x,y,w,h}=box;let cue=board.querySelector(shelfDropOutlineSelector);
 if(!cue){cue=document.createElement('div');cue.className='bbox partDropCue';cue.dataset.photoDropCue='';cue.setAttribute('aria-hidden','true');board.append(cue)}
 cue.style.cssText='left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px;';
 return box;
}
function shelfDropEdgeHint(box){
 if(!box)return '';
 const {x,y,w,h}=box,touches=(a,b)=>Math.abs(a-b)<.05;
 const side=touches(x,0)?'左':touches(x+w,width())?'右':'',vertical=touches(y,0)?'上':touches(y+h,height())?'下':'';
 if(!side&&!vertical)return '';
 return ' · 贴'+side+vertical+(side&&vertical?'':'边')+' · '+w+' × '+h+' px';
}

const partDropMime='application/x-webcraft-linked-part';
let dragPart=null,partPointPlacement=null,partPointFrame=0;
function clearPartDropCue(){$('#board [data-linked-part-cue]')?.remove()}
function clearPartDropHint(){$('.dropTag[data-linked-part-hint]')?.remove()}
function stopPartDrop(){dragPart=null;clearPartDropCue();clearPartDropHint()}
function allowsPartDrop(){return !!placementMode(true)&&!photoPlacement}
function validPartDrop(s){return !!s&&allowsPartDrop()&&placementMode(true)===s.draft.mode&&doc===s.doc&&pg()===s.page&&
 dev===s.dev&&rev===s.rev&&doc.parts?.[s.key]===s.part&&
 (!s.controlled||(scope===s.scope&&compare===s.compare&&tool===s.tool&&sameField(sel,s.selected)&&!editing&&!drafts.size&&!sharedLayoutContext()))}
function linkedPlacementText(feedback){
 const name=Number.isInteger(feedback?.device)?deviceNames[feedback.device]+'：':'';
 switch(feedback?.reason){
 case 'scope':return '请先选择部件可使用的修改范围。';
 case 'bounds':return name+'此处放不下部件，请试一个纸面内的位置。';
 case 'extent':return name+'此处会延长页面，未放置。';
 case 'moves':return name+'此处会移开已有内容，未放置。';
 case 'tree':return '这个部件的原版结构无法完整放置。';
 default:return '请在当前编辑的画纸内选择位置。';
 }
}
function partPlacementSession(part,key,grab,feedback){
 const mode=placementMode(true),controlled=!!part?.groupTree||pointPlaceablePart(part,key);
 if(part?.groupTree&&(mode!=='all'||!maskedWorkspace(doc)))return linkedPlacementFailure(feedback,'scope');
 if(!mode||photoPlacement||controlled&&(editing||drafts.size||sharedLayoutContext()))
  return linkedPlacementFailure(feedback,'scope');
 const draft=(part?.groupTree||part?.tree)?.length&&preciseLinkedStart(part,key,mode,pg(),feedback);
 if(!draft)return null;
 return {doc,page:pg(),dev,scope,compare,tool,selected:sel.slice(),rev,key,part,grab,draft,controlled}
}
function linkedPaperPoint(e){
 const board=$('#board');
 if(!board||!e.target?.closest||e.target.closest('#board')!==board)return null;
 const r=board.getBoundingClientRect(),z=r.width/width();
 if(!z)return null;
 const x=(e.clientX-r.left)/z,y=(e.clientY-r.top)/z;
 return x>=0&&y>=0&&x<=width()&&y<=height()?{x,y}:null
}
function closePartPoint(restore=false){
 const s=partPointPlacement;if(!s)return;
 partPointPlacement=null;cancelAnimationFrame(partPointFrame);partPointFrame=0;clearPartDropCue();clearPartDropHint();
 if(s.focusBoard?.isConnected){
  for(const [key,value] of Object.entries(s.boardAttrs)){if(value===null)s.focusBoard.removeAttribute(key);else s.focusBoard.setAttribute(key,value)}
 }
 if(restore&&doc===s.doc&&pg()===s.page&&dev===s.dev&&scope===s.scope)
  $('#left [data-a="placePart:'+CSS.escape(s.key)+'"]')?.focus({preventScroll:true})
}
function syncPartPoint(){if(partPointPlacement&&!validPartDrop(partPointPlacement))closePartPoint()}
function paintPartPoint(){
 const s=partPointPlacement;if(!s||!validPartDrop(s))return;
 const board=$('#board');if(!board)return;
 if(s.focusBoard!==board){
  s.focusBoard=board;s.boardAttrs={'aria-label':board.getAttribute('aria-label'),tabindex:board.getAttribute('tabindex')};
  board.tabIndex=-1;board.setAttribute('aria-label','待放置 '+s.part.name+'。请在纸面指点，也可用方向键移动，Enter 放置，Esc 取消。')
 }
 if(s.plan?.outline)showPartDrop(s.plan)
}
function armPartPoint(key){
 closePartPoint();stopPartDrop();
 const feedback={},part=doc.parts?.[key],s=part&&partPlacementSession(part,key,[0,0],feedback);
 if(!s)return notice(linkedPlacementText(feedback));
 partPointPlacement=s;paintPartPoint();s.focusBoard?.focus({preventScroll:true});
 notice((s.draft.mode==='desktop'?'本页桌面':'本页各设备')+' · 请在纸面选位置，Esc 取消。');
 s.waitToast=toastTimer;
}
function previewPartPoint(s,point){
 if(!validPartDrop(s))return null;
 const feedback={};s.point=point;s.feedback=feedback;
 const plan=point&&preciseLinkedPlan(s.draft,point,s.grab,feedback);
 s.plan=plan||null;if(plan?.outline)showPartDrop(plan);else clearPartDropCue();
 return plan
}
function applyPartPoint(s,point){
 if(partPointPlacement!==s||!validPartDrop(s))return;
 const plan=previewPartPoint(s,point);
 if(!plan)return notice(linkedPlacementText(s.feedback));
 closePartPoint();commitPreciseLinked(plan,true)
 if(rev!==s.rev&&s.waitToast===toastTimer){clearTimeout(toastTimer);$('#toast').hidden=true}
}
function partPointPointer(e){
 const s=partPointPlacement;
 if(!s||e.button!==0||held||!e.target.closest('#well')||!validPartDrop(s))return false;
 e.preventDefault();const point=linkedPaperPoint(e);
 if(!point){previewPartPoint(s,null);notice(linkedPlacementText());return true}
 previewPartPoint(s,point);
 gesture(e,()=>{},(m,c,ev)=>{
  if(partPointPlacement!==s)return;
  if(c){closePartPoint(true);return}
  if(!m)applyPartPoint(s,linkedPaperPoint(ev))
 });
 return true
}
function partPointKey(e){
 const s=partPointPlacement;if(!s||!validPartDrop(s))return false;
 if(e.key==='Escape'){e.preventDefault();closePartPoint(true);return true}
 if(e.target!==s.focusBoard)return false;
 if(e.key==='Tab'){closePartPoint();return false}
 if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)applyPartPoint(s,s.point);return true}
 const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
 if(!delta||e.ctrlKey||e.metaKey||e.altKey)return false;
 e.preventDefault();const step=e.shiftKey?10:1,r=s.focusBoard.getBoundingClientRect(),well=$('#well').getBoundingClientRect(),z=r.width/width();
 const frame=s.draft.boards[s.dev],maxX=Math.max(0,frame.W-frame.box.w),maxY=Math.max(0,frame.H-frame.box.h);
 const origin=s.point||{x:clamp((well.left+well.width/2-r.left)/z,0,maxX),y:clamp((well.top+well.height/2-r.top)/z,0,maxY)};
 previewPartPoint(s,{x:clamp(origin.x+step*delta[0],0,maxX),y:clamp(origin.y+step*delta[1],0,maxY)});
 return true
}
document.addEventListener('pointermove',e=>{
 const s=partPointPlacement;if(!s||held)return;
 const point=linkedPaperPoint(e);cancelAnimationFrame(partPointFrame);
 partPointFrame=requestAnimationFrame(()=>{if(partPointPlacement===s)previewPartPoint(s,point)})
});
window.addEventListener('blur',()=>closePartPoint());
function startPartDrop(e,thumb){
 if(!allowsPartDrop()){
  e.preventDefault();
  if(doc&&!bench&&!preview&&!master&&!separateBoards()&&scope!=='all')notice('切到「所有屏幕」后可拖放部件');
  return
 }
 const key=thumb.dataset.partDrag,part=doc.parts?.[key];
 const r=thumb.getBoundingClientRect(),pw=Number(thumb.dataset.previewW),ph=Number(thumb.dataset.previewH);
 if(!(pw>0&&ph>0)){e.preventDefault();return}
 const sample=thumb.querySelector('.partThumb')?.getBoundingClientRect();
 const grab=sample?[clamp(.5+(e.clientX-sample.left-sample.width/2)/pw,0,1),clamp(.5+(e.clientY-sample.top-sample.height/2)/ph,0,1)]:
  [clamp((e.clientX-r.left-r.width/2+69.5)/pw,0,1),clamp((e.clientY-r.top-r.height/2+38)/ph,0,1)];
 const feedback={},s=partPlacementSession(part,key,grab,feedback);
 if(!s){e.preventDefault();if(feedback.reason||pointPlaceablePart(part,key))notice(linkedPlacementText(feedback));return}
 dragPart=s;
 e.dataTransfer.setData(partDropMime,key);e.dataTransfer.effectAllowed='copy';
 const blank=document.createElement('canvas');blank.width=blank.height=1;e.dataTransfer.setDragImage(blank,0,0)
}
function partDropPoint(e,s,feedback){
 const point=linkedPaperPoint(e);
 if(!point||!validPartDrop(s))return null;
 return preciseLinkedPlan(s.draft,point,s.grab,feedback)
}
function showPartDropHint(e,text){
 let tag=$('.dropTag[data-linked-part-hint]');
 if(!tag){tag=document.createElement('div');tag.className='dropTag';tag.dataset.linkedPartHint='';app.append(tag)}
 tag.textContent=text;tag.style.left=clamp(e.clientX+14,0,Math.max(0,innerWidth-tag.offsetWidth-8))+'px';tag.style.top=clamp(e.clientY+16,0,innerHeight-38)+'px'
}
function showPartDrop(plan){
 const board=$('#board');if(!board||!plan.outline)return;let cue=$('[data-linked-part-cue]',board);
 if(!cue){cue=document.createElement('div');cue.className='bbox partDropCue';cue.dataset.linkedPartCue='';cue.setAttribute('aria-hidden','true');board.append(cue)}
 const a=plan.outline;
 cue.style.cssText='left:'+a.x+'px;top:'+a.y+'px;width:'+a.w+'px;height:'+a.h+'px;'
}
document.addEventListener('dragleave',e=>{if(e.target.closest('#board')&&!e.relatedTarget?.closest?.('#board')){
 if(dragPart){clearPartDropCue();clearPartDropHint()}
 if(shelfDropOutlineOwner)clearDrop()
}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(dragPart)stopPartDrop();if(!e.isComposing)stopShelfDropOutline()}},true);

document.addEventListener('dragstart',e=>{
 const thumb=e.target.closest('[data-part-drag]');
 closePartPoint();stopPartDrop();stopShelfDropOutline();treeDrag=null;treeSlotPreview=null;dragGroupId='';if(thumb){dragId='';dragPhoto=null;startPartDrop(e,thumb);return}
 const gRow=e.target.closest('[data-group]');
 if(gRow&&!e.target.closest('[data-layer]')){
  dragGroupId=gRow.dataset.group||'';dragId='';dragPhoto=null;
  if(dragGroupId)e.dataTransfer.setData('text/plain','group:'+dragGroupId);
  return
 }
 dragId=e.target.closest('[data-layer]')?.dataset.layer||'';
 const keys=sel.length>1&&sel.includes(dragId)?sel.slice():null;
 if(dragId&&!keys){const layer=items().find(o=>o.id===dragId);if(treeActiveTarget(layer)){dragId='';e.preventDefault();notice(responsiveTreeOrderHint(layer));return}}
 if(dragId&&e.target.closest('[data-clip-branch]')){dragId='';e.preventDefault();return}
 if(dragId&&items().some(o=>o.id===dragId&&resolved(o).hidden)){dragId='';e.preventDefault();return}
 if(dragId){treeDrag={doc,page:pg(),dev,scope,rev,compare,duo:compare?duo.slice():null,keys,plans:keys?new Map():null};e.dataTransfer.setData('text/plain',dragId)}
 const photo=e.target.closest('[data-photo]');
 if(photo){
  dragPhoto=imageShelf()[+photo.dataset.photo];e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData('text/plain',dragPhoto.label||'图片');
  if(shelfDropPaperIsBlank()&&isPhotoSource(dragPhoto.src))shelfDropOutlineOwner={owner:doc,page:pg(),device:dev,scope,rev,photo:dragPhoto}
 }
});
document.addEventListener('dragover',e=>{
 if(dragPart){
  const feedback={},plan=partDropPoint(e,dragPart,feedback);
  if(!plan){clearPartDropCue();e.dataTransfer.dropEffect='none';if(feedback.reason)showPartDropHint(e,linkedPlacementText(feedback));else clearPartDropHint();return}
  clearPartDropHint();e.preventDefault();e.dataTransfer.dropEffect='copy';showPartDrop(plan);return
 }
 if(!doc||preview)return;
 let l=e.target.closest('[data-layer]');if((l||e.target.closest('[data-group]')||e.target.closest('#left .layerRows'))&&(dragId||dragGroupId)||e.target.closest('#well'))e.preventDefault();
 if((dragId||dragGroupId)&&!dragPhoto){const {row,drop}=treeDropRoute(l,e);if(drop&&!l)e.preventDefault();treeSlotPreview=drop?.parent||drop?.batch?drop:null;treeDropMark(row,drop?.kind,drop?.note);if(e.dataTransfer)e.dataTransfer.dropEffect=drop&&!drop.kind.startsWith('blocked-')?'move':'none'}
 if(!dragPhoto)return;
 const board=e.target.closest('#board');if(!board){clearDrop();return}
 e.dataTransfer.dropEffect='copy';
 const o=e.altKey?null:assetTarget(e.target);
 const hit=o?e.target.closest('[data-obj]'):null;
 const edgeHint=shelfDropEdgeHint(paintShelfDropOutline(e,board,o));
 if(hit!==$('.dropImage')){$('.dropImage')?.classList.remove('dropImage');hit?.classList.add('dropImage')}
 let tag=$('.dropTag');
 if(!tag){tag=document.createElement('div');tag.className='dropTag';app.appendChild(tag)}
 tag.textContent=o?((photoLinkOf(o)||photoAssetRecord(o))?'共用图片 · 松开选择操作':'替换此处 · Alt 另放'):'置入副本'+edgeHint;
 let x=e.clientX+14,y=e.clientY+16;
 tag.style.whiteSpace=edgeHint?'nowrap':'';
 if(edgeHint){
  const w=tag.offsetWidth,h=tag.offsetHeight;
  if(x+w>innerWidth-8)x=Math.max(8,e.clientX-14-w);
  if(y+h>innerHeight-8)y=Math.max(8,e.clientY-16-h);
 }
 tag.style.left=x+'px';tag.style.top=y+'px'
});
document.addEventListener('drop',e=>{
 if(dragPart||e.dataTransfer?.types.includes(partDropMime)){
  e.preventDefault();const s=dragPart,plan=s&&e.dataTransfer.getData(partDropMime)===s.key?partDropPoint(e,s):null;
  stopPartDrop();if(plan)commitPreciseLinked(plan,s.controlled);return
 }
 if(!doc||preview)return;const l=e.target.closest('[data-layer]'),route=(dragId||dragGroupId)&&!dragPhoto?treeDropRoute(l,e):null;if(!l&&!route?.drop&&!e.target.closest('#well'))return;e.preventDefault();
 if(dragPhoto){
  const photo=dragPhoto;dragPhoto=null;stopShelfDropOutline();clearDrop();const board=e.target.closest('#board');if(!board)return;
  const o=e.altKey?null:assetTarget(e.target);
  if(o&&(photoLinkOf(o)||photoAssetRecord(o))){
   const index=imageShelf().findIndex(a=>a.src===photo.src);if(index<0)return;
   sel=[o.id];special='';render();const button=$('[data-a=photoPeers]');
   if(button)assetMenu(button,index);return
  }
  if(o)return replaceHere(o,photo.src,photo.label);
  insertPhoto(photo.src,photo.label,shelfDropPoint(e,board));return
 }
 if(dragGroupId){
  const drop=route?.drop;dragGroupId='';treeDropMark();
  if(!drop||drop.kind.startsWith('blocked-'))return;
  const gFrom=drop.groupFrom;
  if(drop.kind==='into-group'){reparentPlainGroup(gFrom.id,drop.groupTo.id);return}
  if(drop.kind==='group-to-root'){reparentPlainGroup(gFrom.id,null);return}
  const memberSet=new Set(allGroupMemberIds(gFrom));
  change(()=>{
   if(drop.kind==='group-above'||drop.kind==='group-below'){
    const dstParent=drop.groupTo.parentGroup||null;
    if(dstParent)gFrom.parentGroup=dstParent;else delete gFrom.parentGroup;
    const dstIds=new Set(allGroupMemberIds(drop.groupTo));
    const list=items(),moving=list.filter(o=>memberSet.has(o.id)),rest=list.filter(o=>!memberSet.has(o.id));
    const dstIdxs=rest.map((o,idx)=>dstIds.has(o.id)?idx:-1).filter(idx=>idx>=0);
    if(dstIdxs.length){
     const pos=drop.kind==='group-above'?Math.max(...dstIdxs)+1:Math.min(...dstIdxs);
     rest.splice(pos,0,...moving);pg().layers=rest;
    }
   }else if(drop.kind==='group-above-layer'||drop.kind==='group-below-layer'){
    delete gFrom.parentGroup;
    const list=items(),moving=list.filter(o=>memberSet.has(o.id)),rest=list.filter(o=>!memberSet.has(o.id));
    const at=rest.indexOf(drop.to);
    if(at>=0){rest.splice(at+(drop.kind==='group-above-layer'?1:0),0,...moving);pg().layers=rest}
   }
   pruneVirtualGroups(pg());
   selectVirtualGroup(gFrom.id,false);
  });
  return
 }
 if((l||route?.drop)&&dragId){
   const drop=route?.drop,offered=treeSlotPreview,source=dragId,token=treeDrag;dragId='';treeDrag=null;treeSlotPreview=null;treeDropMark();if(!drop)return;
   const {from,to,kind}=drop;
   if(kind.startsWith('blocked-'))return;
   if(kind==='into-batch'){
    if(e.dataTransfer.getData('text/plain')!==source||offered?.batch!==drop.batch||offered.to!==to)return;
    const checked=planTreeBatch(token,to);if(typeof checked==='string'){notice(checked);return}
    change(()=>{for(const o of checked)o.parent=to.id;foldedParents.delete(to.id)});return
   }
   if(kind==='into-group'){
    moveLayerToPlainGroup(from.id,drop.groupTo.id);return
   }
   if(kind==='to-root'){
    change(()=>{
     const curG=groupContaining(from.id);
     if(curG&&!curG.structure&&!groupMaskLabOwnsGroup(curG))curG.members=curG.members.filter(k=>k!==from.id);
     if(from.parent)applyParent(from,null);
     const list=items(),idx=list.indexOf(from);
     if(idx>0){list.splice(idx,1);list.unshift(from)}
     pruneVirtualGroups(pg());
     sel=[from.id];groupFocus=null;
    });
    notice('已移出到顶层');return
   }
   if(kind==='above-group'||kind==='below-group'){
    const gTo=drop.groupTo,dstIds=new Set(allGroupMemberIds(gTo)),dstParentG=gTo.parentGroup?pageGroups().find(x=>x.id===gTo.parentGroup&&!x.structure&&!groupMaskLabOwnsGroup(x)):null;
    change(()=>{
     const curG=groupContaining(from.id);
     if(curG&&curG!==dstParentG&&!curG.structure&&!groupMaskLabOwnsGroup(curG))curG.members=curG.members.filter(k=>k!==from.id);
     if(dstParentG&&!dstParentG.members.includes(from.id))dstParentG.members.push(from.id);
     if(from.parent)applyParent(from,null);
     const list=items(),idx=list.indexOf(from);
     if(idx>=0)list.splice(idx,1);
     const dstIdxs=list.map((o,i)=>dstIds.has(o.id)?i:-1).filter(i=>i>=0);
     const pos=dstIdxs.length?(kind==='above-group'?Math.max(...dstIdxs)+1:Math.min(...dstIdxs)):list.length;
     list.splice(clamp(pos,0,list.length),0,from);
     pruneVirtualGroups(pg());
     sel=[from.id];groupFocus=null;
    });
    return
   }
   if(drop.parent){
    if(e.dataTransfer.getData('text/plain')!==source||!sameStackSlot(offered,drop))return;
    change(()=>{const list=items();list.splice(list.indexOf(from),1);from.parent=drop.parent.id;list.splice(drop.index,0,from);sel=[from.id];foldedParents.delete(drop.parent.id);extend();lessonAckPhoto(drop.parent,from)});return
   }
   if(kind==='into'){
    change(()=>{
     const curG=groupContaining(from.id);
     if(curG&&!curG.structure&&!groupMaskLabOwnsGroup(curG))curG.members=curG.members.filter(k=>k!==from.id);
     sel=[from.id];foldedParents.delete(to.id);applyParent(from,to);pruneVirtualGroups(pg())
    });return
   }
   // Edge drop ('above' / 'below'): ALSO update parent & group membership so users can drag out of frames and groups!
   const targetParent=to.parent?items().find(o=>o.id===to.parent):null;
   const fromParentId=from.parent??null,toParentId=to.parent??null;
   const curG=groupContaining(from.id),toG=groupContaining(to.id);
   const reparented=fromParentId!==toParentId;
   const regrouped=(curG?.id??null)!==(toG?.id??null);
   if(reparented||regrouped){
    change(()=>{
     if(regrouped){
      if(curG&&!curG.structure&&!groupMaskLabOwnsGroup(curG))curG.members=curG.members.filter(k=>k!==from.id);
      if(toG&&!toG.structure&&!groupMaskLabOwnsGroup(toG)&&!toParentId&&!toG.members.includes(from.id))toG.members.push(from.id);
     }
     if(reparented)applyParent(from,targetParent);
     const list=items(),old=list.indexOf(from),i=layerReorderIndex(list,from,to,kind);
     if(old>=0&&old!==i){list.splice(old,1);list.splice(clamp(i,0,list.length),0,from)}
     if(targetParent)foldedParents.delete(targetParent.id);
     pruneVirtualGroups(pg());
     sel=[from.id];groupFocus=null;
    });
    if(reparented)notice(toParentId?'已移入画框':'已移出画框');
    return
   }
   const old=items().indexOf(from),i=layerReorderIndex(items(),from,to,kind);
   if(old!==i){selected(from.id);reorder(i)}
 }
 else if(e.dataTransfer.files[0]){sourceId='';loadPicture(e.dataTransfer.files[0])}
});
document.addEventListener('change',e=>{
 const ln=e.target?.dataset?.layoutNum;
 if(ln&&doc&&!preview&&e.target.isConnected){
  const o=one(),n=Number(e.target.value);
  if(o?.kind==='frame'&&!o.locked&&Number.isFinite(n)){
   const val=clamp(round(n),0,ln==='flowPad'?96:120);
   if(val!==resolved(o)[ln]){e.target.blur();change(()=>write(o,ln,val))}
  }
  return
 }
 const gm=e.target?.dataset?.groupMacro;
 if(gm&&doc&&!preview&&e.target.isConnected){
  const n=Number(e.target.value),cur=groupMacroMetrics();
  if(Number.isFinite(n)&&cur){
   if((gm==='w'||gm==='h')&&Math.abs(n-cur[gm])>=0.5){e.target.blur();applyGroupMacroSize(gm,n)}
   else if(gm==='r'&&Math.abs(clamp(round(n),0,300)-(cur.outerR??0))>=0.5){e.target.blur();adjustGroupMacroRadius('set',clamp(round(n),0,300))}
  }
  return
 }
});
document.addEventListener('dragend',()=>{stopPartDrop();stopShelfDropOutline();dragId='';dragGroupId='';dragPhoto=null;treeDrag=null;treeSlotPreview=null;clearDrop();treeDropMark()});
document.addEventListener('wheel',e=>{if(!e.target.closest('#well')||preview||editing)return;e.preventDefault();if(pointLayerMenu)dismiss();if(compare){const d=localPair(e);if(e.ctrlKey||e.metaKey)return pairedZoom(d,Math.exp(-e.deltaY*.002),e);const c=readCamera(d);c.x-=e.deltaX;c.y-=e.deltaY;paint();return}if(e.ctrlKey||e.metaKey){zoom=clamp(scale*Math.exp(-e.deltaY*.002),.08,5)}else{pan=[pan[0]-e.deltaX,pan[1]+(!bench||projectHeight()>$('#well').clientHeight&&!compare?1:-1)*e.deltaY]}paint()},{passive:false});
const trigger=a=>$('[data-a="'+a+'"]')?.click();
// Escape closes the reference chooser before reaching an in-canvas text draft.
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.isComposing&&!pop.hidden&&cancelReferencePicker(e))e.stopImmediatePropagation()},true);
document.addEventListener('keydown',e=>{
 newTextLineTap=null;
 if(e.isComposing||modal.open||e.target.closest('.studio-color-dialog')||!doc)return;if(partPointKey(e))return;if(e.key==='Escape'&&sharedLayoutContext()){e.preventDefault();sharedLayoutCancel();return}if(referenceKey(e))return;if(e.target.id==='copy'){if(e.key==='Escape')trigger('discardCopy');if(e.key==='Enter'&&e.ctrlKey){e.preventDefault();trigger('applyCopy')}return}
 const g=e.target.closest('[data-grad-handle]');if(g&&gradientKey(e,g))return;
 if(e.key==='Escape'&&!pop.hidden){if(closePointLayerMenuByKey(e)||cancelVectorMaskChoice(e)||cancelDockedChoice(e))return;
  const repair=treeLinkFixContext()&&pop.querySelector('[data-a^="to:"]');dismiss();
  if(repair)$('#right [data-a="link"]')?.focus({preventScroll:true});
  return}
 if(e.key==='Escape'&&workShellInteractionEscape(e))return;
 if(e.key==='Escape'&&activeOuterOrderDraft()){e.preventDefault();clearOuterOrderDraft();return}
 if(e.key==='Escape'&&cancelEditorialSetup()){e.preventDefault();return}
 if(e.key==='Escape'&&(currentTreeArrangement(one())||heldTreeArrangement(one()))){e.preventDefault();cancelTreeArrangement();return}
 if(pointLayerKey(e))return;
 if(dockedChoice&&pop.contains(e.target)&&['ArrowUp','ArrowDown','Home','End'].includes(e.key)){const options=$$('button:not(:disabled)',pop),index=options.indexOf(e.target),next=e.key==='Home'?0:e.key==='End'?options.length-1:index+(e.key==='ArrowUp'?-1:1);e.preventDefault();options[clamp(next,0,options.length-1)]?.focus();return}
 if(photoPick?.loading&&e.key==='Escape'){e.preventDefault();cancelPhotoPlacement();return}
 if(samePhotoContext(photoPlacement)){
  if(e.key==='Escape'){
   e.preventDefault();cancelPhotoPlacement();return
  }
  if(e.target=== $('#board')){
   const p=photoPlacement;
   if(e.key==='Enter'){e.preventDefault();commitPhotoPlacement(p);return}
   if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
    const n=e.shiftKey?20:5;e.preventDefault();
    p.box=photoBox({x:p.box.x+(e.key==='ArrowLeft'?-n:e.key==='ArrowRight'?n:0),y:p.box.y+(e.key==='ArrowUp'?-n:e.key==='ArrowDown'?n:0),corner:true},p.vector||p.svgFrame);
    paintPhotoPlacement();return
   }
  }
 }
 if(e.target.matches('input[data-batch-size]')){
  const t=e.target;
  if(e.key==='Enter'){e.preventDefault();commitBatchSize(t,true)}
  else if(e.key==='Escape'){e.preventDefault();t.value=t.defaultValue;t.blur()}
  return
 }
 if(e.target.matches('input[data-val]')){
 let t=e.target;if(e.key==='Enter'){e.preventDefault();t.blur()}if(e.key==='Escape'){t.value=t.defaultValue;t.blur()}
 if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();t.value=round(+t.value*(1)+(e.key==='ArrowUp'?1:-1)*+t.dataset.step*(e.shiftKey?10:1));}
 return
 }
 if(e.target.closest('input,textarea,select,[contenteditable]'))return;
 if((e.key==='Tab'||e.key===' ')&&e.target.matches('.proBasic summary'))return; // Keep the native disclosure's keys out of canvas shortcuts.
 const control=e.target.closest('[data-path-control]');if(control&&pathControlKey(e,control))return;const anchor=e.target.closest('[data-path-anchor]');if(anchor&&pathAnchorKey(e,anchor))return;
 const drawing=currentPathDraft();if(drawing&&['Escape','Enter','Backspace'].includes(e.key)){e.preventDefault();if(e.key==='Escape'){pathDrawing=null;tool='select';render()}else if(e.key==='Enter')finishDrawnPath(false);else{drawing.points.pop();drawing.hover=null;paintVectorTools()}return}
 if(e.key==='Escape'&&pathEditingLayer(one())){
  e.preventDefault();const back=pathEditing.returnTarget,inImage=pathEditing.authority==='compound'&&compoundUsesImageSlot(one());pathEditing=null;
  if(back&&items().some(o=>o.id===back))selected(back);else{render();if(inImage)$(punchedPath(one())?'#right [data-a="compoundContour:1"]':'#right [data-a="openCompoundPath"]')?.focus({preventScroll:true})}return
 }
 if(e.key==='Escape'&&returnVectorMaskLocation()){e.preventDefault();return}
 const m=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
 if(preview){if(k==='enter'&&e.target.matches('[data-jump]')){e.preventDefault();e.target.click();return}if(k==='escape'||k==='p'){e.preventDefault();leaveVisitor()}return}
 if(partEdit?.geometry&&(m&&['s','d','c','v','g'].includes(k)||!m&&(['Backspace','Delete'].includes(e.key)||['r','g','t','o','f','i'].includes(k)))){
  e.preventDefault();notice('在结构原版中调整形状，点「应用」后返回页面');return
 }
 if(m){
 if(!['a','s','z','y','0','b','d','c','v','g','+','=','-'].includes(k))return;e.preventDefault();
 if(k==='a'){const ids=sceneItems().filter(o=>!o.locked&&!o.parent&&!resolved(o).hidden).map(o=>o.id);if(ids.length){groupFocus=null;sel=ids;render();notice('已全选 '+ids.length+' 个图层')}return}
 if(k==='z'||k==='y')return historyStep(e.shiftKey||k==='y');if(k==='s')return partEdit?leavePart(true):save();if(k==='0')return trigger('fit');
 if(k==='g')return e.shiftKey?(dissolveNestedClipGroup()||dissolveVirtualGroup()):makeVirtualGroup();if(k==='d')return duplicates();if(k==='c')return e.altKey?copyFullStyle():copySelectedObjects();if(k==='v')return e.altKey?pasteFullStyle():pasteObject();
 if(k==='b'&&one()?.kind==='text')return set('weight',inspected(one()).weight>=700?400:700);
 if(['+','=','-'].includes(k))trigger(k==='-'?'out':'in');return
 }
 if(k==='escape'&&e.target.closest('#right .railOrderedSetup')&&orderedSectionEditTask()){e.preventDefault();return cancelResponsiveColumn()}
 if(k==='escape'&&guideIntroPlacement){e.preventDefault();const role=guideIntroPlacement.kind;clearGuideIntroPlacement();render(guideIntroButton(role));return}
 if(k==='escape'&&e.target.closest('.pathCard')&&lessonActivePath()?.demoOpen){e.preventDefault();guideAction('lessonDismissDemo');return}
 const firstIntent=firstCanvasIntent();
 if(e.target===$('#board')&&['text','frame'].includes(firstIntent)){
  if(k==='enter'){e.preventDefault();keyPlaceFirstCanvas(firstIntent);return}
  if(k==='escape'){e.preventDefault();tool='select';render();$('.starter [data-a="tool:'+firstIntent+'"]')?.focus({preventScroll:true});return}
 }
 if(k==='escape'){if(focusMode)focusMode=false;else if(special)special='';else if(master)master='';else if(tool!=='select')tool='select';else if(typeof activeIsolatedGroup==='function'&&activeIsolatedGroup())return exitGroupIsolation(true);else{const g=sel.length===1&&groupContaining(sel[0]);if(g&&!currentVirtualGroup())return selectVirtualGroup(g.id);groupFocus=null;sel=[]}render();return}
 if(k==='p'&&!bench){beginVisitor();return}
 if(k==='tab'&&(!e.target.closest('button')||focusMode)){e.preventDefault();focusMode=!focusMode;render();return}
 if(k===' '&&!e.target.closest('button')){held=true;e.preventDefault();return}
 if(k==='delete'||k==='backspace'){e.preventDefault();if(currentVirtualGroup()||currentNestedClipGroup())return;return removeSelectedObjects()}
 if(master&&['delete','backspace','arrowup','arrowdown','arrowleft','arrowright'].includes(k))return notice('按 Esc 返回对象编辑');
 if(k.startsWith('arrow')&&writable().length){
  e.preventDefault();if(writable().some(treePositionOwned))return notice('位置由上级排版决定。');const field=['arrowup','arrowdown'].includes(k)?'y':'x',delta=(k==='arrowdown'||k==='arrowright'?1:-1)*(e.shiftKey?10:1);
  const child=field==='y'&&composedLinkedChildTarget();
  if(child){const plan=planComposedLinkedChildY(child,round(resolved(child.o).y+delta));if(!plan)return reportUnreachableLinkedChildY();if(!plan.same)change(()=>write(child.o,field,plan.raw));return}
  change(()=>(currentVirtualGroup()?groupSelection():writable()).forEach(o=>write(o,field,round(resolved(o)[field]+delta))));return
 }
 let t=mainTools.find(a=>a[3].toLowerCase()===k);if(t?.[0]==='image')$('.toolstrip [data-a="tool:image"]')?.click();else if(t)trigger('tool:'+t[0])
});
window.addEventListener('keyup',e=>{if(e.key===' ')held=false});window.addEventListener('blur',()=>held=false);
window.addEventListener('beforeunload',e=>{if(doc&&(dirty||partEdit?.context.dirty||drafts.size)){e.preventDefault();e.returnValue=''}});
async function replaceOrderedUnitLocalPicture(job,source){
 const {owner,page,o}=job;
 const current=()=>doc===owner&&pg()===page&&rev===job.revision&&dev===job.device&&scope===job.scope&&
  compare===job.compare&&(!compare||duo.every((d,i)=>d===job.duo[i]))&&one()===o&&!preview&&!bench&&!master&&!partEdit&&
  !photoLocked(o,page)&&componentValues(o).source===job.source&&orderedUnitLocalPicture(owner,page,o);
 const stale=()=>notice('编辑对象已变化，未替换这处图片。');
 if(!current())return stale();
 // Use the same passive image parser as the native website preflight.
 if(!treeTargetRaster({source}))return notice('替换此处只支持可读取的本地静态 PNG、JPEG 或 WebP，原图未改。');
 if(source===job.source)return;
 const old=job.source,name=itemName(o);
 const keep=old?.startsWith('data:image/')&&old!==bundled.paper&&old!==bundled.signal&&!owner.retained?.some(v=>v.source===old);
 const extra=source.length-(o.local?.source?.length??0)+(keep?new Blob([JSON.stringify({source:old,name})]).size:0)+64;
 if(extra>0&&new Blob([JSON.stringify(owner)]).size+extra>80000000)
  return notice('换图后工程会超过 80 MB，请改用较小的图片。');
 try{await decodePhotoSource(source)}catch{return notice('无法解码这张图片，原图和关联均未改变。')}
 if(!current())return stale();
 change(()=>{rememberSource(old,name);write(o,'source',source)})
}
async function loadPicture(f){
 const pending=sourceId;sourceId='';
 if(!rasterArtwork(f))return notice(pending?.orderedLocal?'请选择 12 MB 内的本地静态 PNG、JPEG 或 WebP，原图未改。':'请选择 12 MB 内的 PNG、JPEG、GIF 或 WebP');
 let url;try{url=await readRasterArtwork(f)}catch(err){return notice(err.message)}
 if(pending?.orderedLocal)return replaceOrderedUnitLocalPicture(pending,url);
 if(pending?.hoverSwap){
  if(doc!==pending.owner||pg()!==pending.page)return;
  const target=pg().layers.find(x=>x.id===pending.hoverSwap);
  if(target&&target.kind==='image'&&!target.locked){
   change(()=>{target.hoverSource=url;if(target.hoverSwapFade===undefined)target.hoverSwapFade=true;if(target.variants)for(const q of Object.values(target.variants))if(q)delete q.hoverSource});
   notice('已设置悬停切换图（按 P 预览将鼠标移到图片上即可切换）');
  }
  return
 }
 if(pending?.activeSwap){
  if(doc!==pending.owner||pg()!==pending.page)return;
  const target=pg().layers.find(x=>x.id===pending.activeSwap);
  if(target&&target.kind==='image'&&!target.locked){
   change(()=>{target.activeSource=url;if(target.variants)for(const q of Object.values(target.variants))if(q)delete q.activeSource});
   notice('已设置按下切换图');
  }
  return
 }
 if(pending?.boundPhoto){if(doc!==pending.owner||pg()!==pending.page||rev!==pending.revision||one()!==pending.o||photoAssetKey(pending.o)!==pending.boundPhoto)return notice('编辑对象已变化，未换图。');return swapBoundPhoto(pending.o,url)}
 if(pending?.group){
  const {owner,page,revision,group,o}=pending;
  if(doc!==owner||pg()!==page||rev!==revision||one()!==o||photoLinkOf(o)!==group)return notice('编辑对象已变化，没有替换共用图片。');
  return swapSharedPhoto(o,url)
 }
 if(pending.startsWith('part-')){const key=pending.slice(5);if(doc.parts[key]?.source?.photoAssetRef)return notice('请在普通页面使用「换共用图」。');if(doc.parts[key]?.source?.svgCompound)return notice('保留可编辑矢量原版，未替换。');change(()=>{const part=doc.parts[key];rememberSource(part.source.source,part.name);part.source.source=url});return}
 if(pending){const o=items().find(o=>o.id===pending);if(o&&onStaticBoard(o)&&!hasSvgCompound(o)&&!photoLinkOf(o))change(()=>{rememberSource(resolved(o).source,itemName(o));write(o,'source',url);if(!o.part)o.name=f.name})}
 else insertPhoto(url,f.name)
}
$('#picture').oncancel=()=>{sourceId=''};
$('#picture').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f)await loadPicture(f)};

const titleSafe=()=>doc.name.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').slice(0,70)||'Webcraft';
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
function needsStructureVersion(p=doc){return Array.isArray(p?.structureOriginals)&&p.structureOriginals.length>0}
function downloadPortablePhotoCopy(){
 if(hasPhotoSourceParts(doc))return notice('此部件需要保留共用原图。请下载完整工程，旧版请打开保留的原稿。');
 if(!hasPhotoLinks(doc)||bench||partEdit)return;
 let copy;
 try{
  copy=clone(doc);
  // Native source values are already explicitly materialized on every member.
  validatePhotoLinks(copy);writeOuterEditorSchema(copy,copy.photoLinkBase);delete copy.photoLinkBase;delete copy.photoLinks;
  copy.id=id();delete copy.time;copy.name=doc.name.slice(0,36)+' · 图片已独立';validate(copy)
 }catch{return notice('无法生成兼容副本。当前工程没有改动。')}
 modal.close();download(new Blob([JSON.stringify(copy)],{type:'application/json'}),titleSafe()+' - 图片已独立.wcp.json');
 notice('已下载可编辑副本 · 不保留图片关联，当前工程不变')
}
function backup(){if(hasProtectedVisualSchema(doc))try{validate(doc)}catch(e){return notice(e.message,6500)};modal.close();download(new Blob([JSON.stringify(doc)],{type:'application/json'}),titleSafe()+(plateSeparateOrderedBase(doc)?' - 两态手机图版与分页面阅读（需新版）':plateSeparatePathMaskBase(doc)?' - 手机图版与分页面蒙版（需新版）':plateTwoStateRule(doc.plateLayout)?' - 两态手机图版（需新版）':hasV1LayoutSchema(doc)?' - 响应排版（需新版）':hasResponsiveSideWindows(doc)?' - 侧栏三窗口（需新版）':hasOrdinaryGallery(doc)?' - 作品卡（需新版）':hasEditorialPairGutters(doc)?' - 图文与窄屏留白（需新版）':hasEditorialPairSchema(doc)?' - 图文两块（需新版）':hasResponsiveTree(doc)?' - 两层随排版（需新版）':hasResponsiveColumnSchema(doc)?' - 随排版（需新版）':hasNestedClipSchema(doc)?nestedCropHasChildAppearance(doc)?' - 外层裁切与裁后内阴影（需新版）':hasGroupInnerShadowSchema(doc)?' - 外层组与裁后内阴影（需新版）':' - 外层组（需新版）':hasGlyphStrokeSchema(doc)?' - 字形内外描边（需新版）':hasGroupInnerShadowSchema(doc)?' - 裁后内阴影（需新版）':hasGroupShadowSchema(doc)?' - 组外阴影（需新版）':hasGroupMemberStateSchema(doc)?' - 蒙版成员显隐与锁定（需新版）':hasContourStrokeSchema(doc)?' - 轮廓描边（需新版）':hasGroupMaskSchema(doc)?' - 组路径蒙版（需新版）':'')+(hasPhotoSourceParts(doc)?' - 部件共用原图（需新版）':hasPhotoLinks(doc)?' - 共用图片（需新版）':'')+(needsStructureVersion()?' - 结构原版（需新版）':'')+(phonePlacementDocument(doc)?' - 仅手机部件（需新版）':hasPaperViewportSchema(doc)?' - 固定视窗背景（需新版）':hasFigureSlotSchema(doc)?' - 本地图件位（需新版）':hasBodyInsetSchema(doc)?' - 正文上内距（需新版）':hasMeasuredFlowSchema(doc)?' - 正文竖排（需新版）':hasFrameAxisSchema(doc)?' - 横纵布局（需新版）':doc.schema===sharedLayoutsSchema?' - 原生公共版式（需新版）':doc.schema===stackGapSchema?' - 端别项间距（需新版）':hasLinkedVectorParts(doc)?' - 关联可编辑矢量（需新版）':hasCompoundSvgSchema(doc)?' - 可编辑矢量（需新版）':doc.schema===svgImageSchema?' - 完整 SVG（需新版）':doc.schema===devicePathSchema?' - 端别路径（需新版）':'')+'.wcp.json');notice('已请求下载可编辑工程副本')}
function validate(p){
 if(p?.siteTitle!=null&&(typeof p.siteTitle!=='string'||p.siteTitle.length>120))throw Error('网站标题无效');
 if(p?.siteDescription!=null&&(typeof p.siteDescription!=='string'||p.siteDescription.length>300))throw Error('站点简介无效');
 if(p?.favicon!=null&&(typeof p.favicon!=='string'||p.favicon.length>400000||!/^data:image\/(png|jpeg|webp|x-icon|vnd\.microsoft\.icon|svg\+xml);base64,[a-z0-9+/=]+$/i.test(p.favicon)))throw Error('网站图标格式无效');
 if(p?.siteCursor!=null&&!validSiteCursor(p.siteCursor))throw Error('自定义光标数据无效');
 if(p?.customCode!=null&&!validCustomCode(p.customCode))throw Error('站点自定义代码无效');
 if(p?.customOutputPaused!=null&&typeof p.customOutputPaused!=='boolean')throw Error('自定义版式的导出状态无效');
 if(p?.sitePaper!=null&&!validPaperModes(p.sitePaper))throw Error('网站背景模式无效');
 if(p?.siteSurface!=null&&!validPaper(p.siteSurface))throw Error('网站背景无效');
 if(p?.siteColor!=null&&!/^#[0-9a-f]{6}$/i.test(p.siteColor))throw Error('网站底色无效');
 if(!p||!originalProjectSchemas.includes(baseProjectSchema(p))||!Array.isArray(p.pages)||!p.pages.length||p.pages.length>150||!p.styles||typeof p.styles!=='object')throw Error('请选择本原型导出的 .wcp.json 文件');
 if(Object.hasOwn(p,"paperViewportBase")!==hasPaperViewportSchema(p)||!hasPaperViewportSchema(p)&&usesPinnedPaper(p))throw Error("固定视窗背景需要相容的工程格式");
 validatePlateLayout(p);validateOrdinaryGallery(p);v1ValidateLayout(p);validateResponsiveTree(p);validateResponsiveColumnVersion(p);validateEditorialPair(p);
 validateSharedLayouts(p);
 validateBodyInsetLayouts(p);
 const axisSlots=new WeakSet(),orderedAxisSlots=new WeakSet();
 if(!hasFrameAxisSchema(p)&&Object.hasOwn(p,'frameAxisBase'))throw Error('画框排布的工程格式无效');
 if(hasFrameAxisSchema(p)&&separateBoards(p))throw Error('独立静态画板不能保存共用画框排布');
 for(const page of p.pages)for(const item of Array.isArray(page.layers)?page.layers:[]){
  if(!hasFrameAxis(item))continue;
  const own=freeStackLineage(item,page),linked=linkedFrameAxisRoot(p,page,item);
  if(!hasFrameAxisSchema(p)||item.kind!=='frame'||(!own&&!linked)||linked&&Object.hasOwn(item,'frameAxis'))
   throw Error('横纵排布需要本页的普通画框或设备独立的原版实例');
  if(own&&Object.hasOwn(item,'frameAxis'))axisSlots.add(item);
  for(const [d,q] of Object.entries(item.variants||{}))if(q&&Object.hasOwn(q,'frameAxis')){
   if(Array.isArray(q)||!/^[0-3]$/.test(d)||!devicePathShapeSlot(item,+d,p))throw Error('画框的设备排布无效');
   if(orderedPhoneAxis(q.frameAxis)){
    const native=orderedPhoneAxis(q.frameAxis),vector=linked&&native.keepText&&linkedVectorPhoneRows(p,page,item,native);
    if(native.afterLink&&!vector)throw Error('框后链接必须是同页明确选择且目标有效的原生站内链接。');
    if(d!=='2'||!own&&!vector||linked&&!vector||item.parent||item.contentFrame!==true||item.color!=='transparent'||p.sizes?.[3])throw Error('手机阅读顺序需要有效的普通画框或可编辑矢量实例。');
     if(native.keepText&&native.axis==='column'&&!nativePhoneRows(p,page,item,native))throw Error('手机保字号排列只支持未关联的普通文字画框及有效的站内链接。');
     orderedAxisSlots.add(q)
   }
   axisSlots.add(q)
  }
 }

 if(!hasStackGapSchema(p)&&Object.hasOwn(p,'stackGapBase'))throw Error('端别项间距的工程格式无效');
 if(Object.hasOwn(p,'authorDevice')&&savedAuthorDevice(p)===null){const {authorDevice,...content}=p;p=content}
 if(!staticReadBoundary(p))throw Error('静态画板的归属无效，未打开项目');
 if(!validPhonePlacementDocument(p))throw Error('仅手机部件的工程数据无效，未打开项目');
 if(!validDesktopDocument(p))throw Error('桌面专用部件的归属无效，未打开项目');

 const measuredSlots=new WeakSet();
 if(!hasMeasuredFlowSchema(p)&&Object.hasOwn(p,'measuredFlowBase'))throw Error('正文竖排需要新版工程格式');
 for(const page of p.pages)for(const o of Array.isArray(page.layers)?page.layers:[]){
  if(!hasMeasuredFlow(o))continue;
  if(!hasMeasuredFlowSchema(p)||separateBoards(p)||o.kind!=='frame'||o.part||o.desktopPart)throw Error('正文竖排的画框格式无效');
  for(const [slot,q] of Object.entries(o.variants||{}))if(q&&Object.hasOwn(q,'flowMeasuredText')){
   if(Array.isArray(q)||!/^[0-2]$/.test(slot)||q.flowMeasuredText!==true||(Object.hasOwn(q,'frameAxis')?q.frameAxis!=='column':q.flow!==true))throw Error('正文竖排必须是明确的当前设备排布');
   measuredSlots.add(q)
  }
 }
 const gapSlots=new WeakSet();
 for(const page of p.pages){
  if(!Array.isArray(page.layers))continue;
  for(const o of page.layers){
   if(!hasStackGaps(o))continue;
   if(!hasStackGapSchema(p)||separateBoards(p)||o.kind!=='frame'||!freeStackLineage(o,page)||!o.variants||Array.isArray(o.variants))
    throw Error('这类画框不能保存端别项间距');
   for(const [slot,q] of Object.entries(o.variants))if(q&&Object.hasOwn(q,'stackGap')){
    if(Array.isArray(q)||!/^[0-3]$/.test(slot)||!devicePathShapeSlot(o,+slot,p)||!validStackGap(q.stackGap))throw Error('项间距或设备档无效');
    gapSlots.add(q)
   }
  }
 }
 const contourSlots=new WeakMap();
 if(devicePathCapable(p)&&!(svgImageCapable(p)&&separateBoards(p))){
  if(separateBoards(p))throw Error('独立静态画板不使用端别路径文件格式');
  for(const q of p.pages){
   if(!Array.isArray(q.layers))continue;
   const usedMasks=new Set(q.layers.flatMap(o=>[o,...Object.values(o?.variants||{})].map(v=>v?.clipPathRef?.id).filter(Boolean)));
   for(const o of q.layers){
    if(!hasPathOverrides(o))continue;
    if(o.kind!=='path'||o.part||o.clipPathRef||usedMasks.has(o.id)||!editablePathShape(o)||
       Array.isArray(o.variants)||typeof o.variants!=='object')throw Error('该对象不能保存端别路径');
    for(const [k,v] of Object.entries(o.variants)){
     if(!v||!Object.hasOwn(v,'pathData'))continue;
     if(!/^[0-3]$/.test(k)||!devicePathShapeSlot(o,+k,p)||!pathTopology(o.pathData,v.pathData))throw Error('端别路径档或开闭结构无效');
     contourSlots.set(v,o)
    }
   }
  }
 }

 const outlineSlots=contourStrokeValidateProject(p);
 const compoundSlots=new WeakSet(),linkedVectors=validateLinkedVectorParts(p);
 for(const page of p.pages){
  const layers=Array.isArray(page.layers)?page.layers:[],compoundIds=new Set(layers.filter(hasSvgCompound).map(o=>o.id));
  if(!compoundIds.size)continue;
  if(layers.some(o=>[o,...Object.values(o.variants||{})].some(v=>compoundIds.has(v?.clipPathRef?.id))))
   throw Error('多路径矢量不能用作现有单路径裁切的来源。');
  for(const o of layers){
   if(!hasSvgCompound(o))continue;
  if(o.nativeHole===true&&!punchedPath(o))throw Error('挖孔轮廓与复合路径不一致');
  if(!hasCompoundSvgSchema(p)||o.svgCompound?.type===svgPathSetType&&!hasPathSetSvgSchema(p)||o.svgCompound?.type===svgContourSetType&&!hasContourSvgSchema(p)||separateBoards(p)||o.kind!=='image'||o.part||
     Object.values(o.variants||{}).some(v=>Object.hasOwn(v||{},'source'))||o.source!==compoundSvgSource(o.svgCompound))
   throw Error('工程的可编辑矢量格式不相容或与显示图像不一致。');
   compoundSlots.add(o)
  }
 }
 const pressHosts=nativePressHosts(p),glyphSlots=glyphStrokeSlots(p),photoPartSlots=validatePhotoSourceParts(p);
 const keyOk=s=>/^[a-z0-9-]{1,80}$/i.test(s)&&!['prototype','constructor'].includes(s);
 const check=(o,owner)=>{for(const [k,v] of Object.entries(o)){
 if(k==='phonePart'&&(!p.pages.some(q=>q.layers.includes(o))||v!==true||!phonePlacementDocument(p)))throw Error('仅手机标记位置无效');
 if(['layoutV1','layoutV1Base'].includes(k)&&o!==p)throw Error(v1LayoutProblem);
 if(['__proto__','constructor','prototype'].includes(k))throw Error('工程字段无效');
 if(['x','y','w','h','size','spacing','lh','weight','opacity','rotation','blur','focus','focusY','r','dy','dx','stroke'].includes(k)&&!(typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<50000))throw Error('尺寸不正确');
 if(['bg','color','edge','ink'].includes(k)&&!/^(#[a-f0-9]{6}|transparent)$/i.test(v))throw Error('颜色不正确');
 if(k==='midColor'&&['linear','radial'].includes(o.type)&&(!/^#[0-9a-f]{6}$/i.test(v)||!Number.isFinite(o.midAt)||o.midAt<1||o.midAt>99))throw Error('渐变色标无效');
 if(k==='stops'&&['linear','radial'].includes(o.type)&&(!Array.isArray(v)||v.length>8||v.some(s=>!s||!Number.isFinite(s.at)||s.at<1||s.at>99||!/^#[0-9a-f]{6}$/i.test(s.color)||(s.alpha!==undefined&&!(typeof s.alpha==='number'&&Number.isFinite(s.alpha)&&s.alpha>=0&&s.alpha<=100)))))throw Error('渐变色标无效');
 if((k==='startAlpha'||k==='endAlpha')&&['linear','radial'].includes(o.type)&&!(typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100))throw Error('渐变色标透明度无效');
 if((k==='startAt'||k==='endAt')&&['linear','radial'].includes(o.type)&&!(typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100))throw Error('渐变起止位置无效');
 if(k==='gradStyle'&&['linear','radial'].includes(o.type)&&!['linear','radial','conic','reflected','diamond'].includes(v))throw Error('渐变样式无效');
 if(k==='gradMethod'&&['linear','radial'].includes(o.type)&&!['classic','perceptual','smooth'].includes(v))throw Error('渐变方法无效');
 if(k==='layoutMode'&&v!==undefined&&!['free','row','column','grid'].includes(v))throw Error('容器布局模式无效');
 if(k==='flowGap'&&!(typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=120))throw Error('容器间距无效');
 if(k==='flowPad'&&!(typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=96))throw Error('容器内距无效');
 if(k==='flowAlign'&&!['start','center','end','between'].includes(v))throw Error('容器对齐无效');
 if(k==='gridCols'&&!(typeof v==='number'&&Number.isInteger(v)&&v>=2&&v<=4))throw Error('网格列数无效');
 if((k==='phoneStack'||k==='layoutFill'||k==='layoutAbsolute')&&typeof v!=='boolean')throw Error('响应式布局标记无效');
 if((k==='cx'||k==='cy')&&['linear','radial'].includes(o.type)&&!(typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100))throw Error('渐变中心点无效');
 if((k==='rx'||k==='ry')&&o.type==='radial'&&!(typeof v==='number'&&Number.isFinite(v)&&v>=10&&v<=200))throw Error('径向渐变半径无效');
 if(k==='radius'&&o.type==='backdrop'&&!(typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=60))throw Error('背景模糊参数无效');
 if(k==='saturate'&&o.type==='backdrop'&&!(typeof v==='number'&&Number.isFinite(v)&&v>=50&&v<=250))throw Error('背景模糊饱和度无效');
 if(k==='tapMotion'&&!validTapMotion(v))throw Error('点按动效数据无效');
 if(k==='hoverFx'&&!validHoverFx(v))throw Error('悬停与按下状态数据无效');
 if(k==='anim'&&typeof validAnim==='function'&&!validAnim(v))throw Error('现代动效数据无效');
 if(k==='sticky'&&typeof validSticky==='function'&&!validSticky(v))throw Error('滚动固定模式无效');
 if(k==='stickyTop'&&!(typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=400))throw Error('吸顶偏移无效');
 if(k==='anchorTarget'&&v!=null&&(typeof v!=='string'||v.length>120))throw Error('页内锚点无效');
 if(k==='lightbox'&&v!=null&&typeof v!=='boolean')throw Error('图片灯箱开关无效');
 if(k==='scrollBox'&&typeof validScrollBox==='function'&&!validScrollBox(v))throw Error('区域内滚动模式无效');
 if(k==='scrollSkin'&&typeof validScrollSkin==='function'&&!validScrollSkin(v))throw Error('滚动条风格无效');
 if(k==='marquee'&&typeof validMarquee==='function'&&!validMarquee(v))throw Error('循环滚动方向无效');
 if(k==='marqueeSpeed'&&v!=null&&!(typeof v==='number'&&Number.isFinite(v)&&v>=4&&v<=40))throw Error('循环滚动时长无效');
 if(k==='marqueePause'&&v!=null&&typeof v!=='boolean')throw Error('循环滚动暂停开关无效');
 if(k==='hoverSwapFade'&&v!=null&&typeof v!=='boolean')throw Error('悬停换图过渡开关无效');
 if((k==='hoverSource'||k==='activeSource')&&v!=null){
  if(typeof v!=='string'||(!(typeof bundled!=='undefined'&&Object.hasOwn(bundled,v))&&!/^data:image\/(jpeg|png|webp|gif);base64,[a-z0-9+/=]+$/i.test(v)))throw Error('悬停/按下切换图片无效');
 }
 if(k==='siteEffects'&&typeof validSiteEffects==='function'&&!validSiteEffects(v))throw Error('页面特效参数无效');
 if(k==='cssKits'&&typeof validCssKits==='function'&&!validCssKits(v))throw Error('CSS 套件配置无效');
 if(k==='cssKitOverrides'&&typeof validCssKitOverrides==='function'&&!validCssKitOverrides(v))throw Error('CSS 套件编辑覆盖无效');
 if(k==='customCssFiles'&&typeof validCustomCssFiles==='function'&&!validCustomCssFiles(v))throw Error('自定义 CSS 文件无效');
 if(k==='cssClass'&&typeof validCssClass==='function'&&!validCssClass(v))throw Error('自定义 CSS 类名无效');
 if(k==='inlineKit'&&o.kind==='embed'&&typeof v!=='boolean')throw Error('内联套件标记无效');
 if((k==='html'||k==='css'||k==='head'||k==='js')&&o.kind==='embed'&&(typeof v!=='string'||v.length>65536))throw Error('HTML 代码块内容过长或格式无效');
 if(k==='runInEditor'&&o.kind==='embed'&&typeof v!=='boolean')throw Error('HTML 代码块运行开关无效');
 if(k==='nativePressFill'&&(!pressHosts.has(o)||!validNativePressHex(v)))throw Error('按下填色仅适用于普通原生链接区域，且必须是完整的 HEX 颜色');
 if(k==='stateInks'&&(owner!=='visitorToggle'||!validStateInks(v)))throw Error('互动文字颜色仅适用于有效的访客切换。');
 if(k==='visitorToggle'&&!validVisitorVisibility(v))throw Error('访客显示切换数据无效');
 if(k==='frameFitH'&&typeof v!=='boolean')throw Error('高度设置无效'); if(k==='hidden'&&v!=null&&typeof v!=='boolean')throw Error('图层显示状态无效');
 if(k==='frameAxis'&&(!axisSlots.has(o)||!validFrameAxis(v)&&!(orderedAxisSlots.has(o)&&orderedPhoneAxis(v))))throw Error('画框主轴必须属于明确的本页图层和设备范围');
 if(k==='flowMeasuredText'&&!measuredSlots.has(o))throw Error('正文竖排只能属于本页设备画框');
 if(k==='stackGap'&&!gapSlots.has(o))throw Error('项间距必须属于普通画框的明确设备档');
 if(k==='glyphStrokePosition'&&!glyphSlots.has(o))throw Error('字形内外描边只能保存于受支持的新工程外观层。');
 if(k==='contourStroke'&&!outlineSlots.has(o))throw Error('轮廓描边必须保留在新版工程的单一可编辑复合轮廓对象上。');
 if(k==='svgCompound'&&!compoundSlots.has(o)&&!linkedVectors.sources.has(o))throw Error('可编辑矢量只能属于本页图像或有效部件原版');
 if(k==='svgPathFills'&&!linkedVectors.colors.has(o))throw Error('本处矢量填色必须指向有效部件路径');
 if(k==='pathData'){if(o.kind!=='path'&&!contourSlots.has(o))throw Error('只能为路径指定轮廓');pathGeometry(v)}
 if(k==='clipPathRef'&&(o.kind!=='image'||!pathRefShape(v)))throw Error('图像路径引用无效');
 if(k==='maskArea'&&(!v||typeof v!=='object'||Object.entries(v).some(([a,n])=>!['x','y','w','h','stop'].includes(a)||!Number.isFinite(n))))throw Error('蒙版范围无效');
 if(k==='link'&&v!==null&&(!Number.isInteger(v)||!p.pages[v]))throw Error('页面链接无效');
 if(['id','part','parent','style'].includes(k)&&v!=null&&!keyOk(v))throw Error('样式无效');
 if(k==='photoAssetRef'&&!photoPartSlots.has(o))throw Error('共用原图引用只能存在于获准的原生图片或部件。');
 if(k==='source'&&typeof v==='string'){
  if(staticSvgImage.is(v)){if(!svgImageCapable(p))throw Error('SVG 图片必须使用完整 SVG 工程格式');staticSvgImage.verify(v)}
  else if(!(typeof bundled!=='undefined'&&Object.hasOwn(bundled,v))&&!/^(paper|signal|data:image\/(jpeg|png|webp|gif);base64,[a-z0-9+/=]+)$/i.test(v))throw Error('图片无效');
 }
 if(k==='align'&&!['left','center','right'].includes(v)||k==='fit'&&!(owner==='surface'||owner==='siteSurface'||owner==='image')&&!['cover','contain','fill'].includes(v))throw Error('参数无效');
 if(typeof v==='object'&&v!==null)check(v,k)
 }};
 check(p);validateGroupAssets(p);validateFigureSlots(p,keyOk);if(p.retained&&(!Array.isArray(p.retained)||p.retained.some(a=>!a||typeof a.source!=='string')))throw Error('素材数据无效');if(!Number.isFinite(p.width)||p.width<320||p.width>3840||!Number.isFinite(p.height)||p.height<200||p.height>7000)throw Error('页面尺寸无效');
 for(const [k,s] of Object.entries(p.styles))if(!keyOk(k)||!s.values||Object.keys(s.values).some(v=>!sty.includes(v)))throw Error('样式无效');
 for(const page of p.pages){if(page.title!=null&&(typeof page.title!=='string'||page.title.length>120))throw Error('页面标题无效');if(page.referenceGuides!=null&&!validReferenceGuides(page.referenceGuides))throw Error('参考线数据无效');if(page.paperLayout!=null&&!validPaperLayout(page.paperLayout))throw Error('页面背景构图无效');if(page.paper!=null&&!validPaperModes(page.paper))throw Error('页面背景模式无效');if(page.surface!=null&&!validPaper(page.surface))throw Error('页面背景无效');if(!Array.isArray(page.layers)||!/^#[0-9a-f]{6}$/i.test(page.bg))throw Error('页面数据错误');if(!validVirtualMembership(page,keyOk))throw Error('普通组数据无效');for(let o of page.layers)if(!keyOk(o.id)||!Object.hasOwn(names,o.kind)||o.kind==='image'&&!o.source&&!photoAssetRecord(o,p)&&!linkedVectors.images.has(o)||o.kind==='text'&&typeof o.text!=='string')throw Error('图层无效')}
 validatePhotoLinks(p);groupStructure.validateOriginals(p,keyOk);groupMaskLabValidateProject(p,keyOk);groupShadowValidateProject(p,keyOk);validateGroupInnerShadowProject(p,keyOk);validateNestedClipProject(p);v1AssertStandardFits(p);
 return p
}
// Identify the old source-workbench envelope for routing only. Never decode or render its files here.
function legacyWorkbenchBackup(p){
 const record=v=>v&&typeof v==='object'&&!Array.isArray(v),s=p?.project,h=p?.history;
 if(!record(p)||Object.hasOwn(p,'schema')||p.format!=='homepage-studio-backup'||p.version!==1||
    !record(s)||!record(h)||h.format!=='homepage-studio-history'||h.version!==1||
    typeof s.id!=='string'||!/^[a-zA-Z0-9_-]{8,128}$/.test(s.id)||typeof s.name!=='string'||!s.name.trim()||
    typeof s.entry!=='string'||!/\.(?:html|htm)$/i.test(s.entry)||!Array.isArray(s.files)||!s.files.length||s.files.length>5000)return false;
 const journal=l=>Array.isArray(l)&&l.length<=60&&l.every(j=>record(j)&&['file','patch','precision','styles','rename','rebind','m5'].includes(j.kind)&&
  typeof j.path==='string'&&Object.hasOwn(j,'before')&&Object.hasOwn(j,'after'));
 if(!journal(h.undo)||!journal(h.redo))return false;
 const safePath=v=>typeof v==='string'&&v.length<500&&!/[\\\x00-\x1f?#:]/.test(v)&&v.split('/').every(n=>n&&!n.startsWith('.')&&n!=='node_modules'&&n!=='__MACOSX');
 const seen=new Set();
 for(const f of s.files){
  if(!record(f)||!safePath(f.path)||seen.has(f.path)||typeof f.data!=='string'||f.data.length%4||/[^A-Za-z0-9+/=]/.test(f.data))return false;
  const pad=f.data.indexOf('=');
  if(pad!==-1&&pad!==f.data.length-1&&(pad!==f.data.length-2||!f.data.endsWith('==')))return false;
  if(f.path===s.entry&&!f.data)return false;
  seen.add(f.path)
 }
 return seen.has(s.entry)
}
$('#faviconPick').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f||!doc)return;
 if(f.size>262144)return notice('网站图标需小于 256 KB');
 const reader=new FileReader();
 reader.onload=()=>{
  const url=String(reader.result||'');
  if(!/^data:image\/(png|jpeg|webp|x-icon|vnd\.microsoft\.icon|svg\+xml);base64,[a-z0-9+/=]+$/i.test(url))return notice('请选择 PNG / SVG / ICO / WebP / JPEG 图标');
  change(()=>{doc.favicon=url});
  if(typeof refreshOpenSiteSettings==='function')refreshOpenSiteSettings('meta');
  notice('已设置网站图标，导出网站时自动写入')
 };
 reader.readAsDataURL(f);
};
document.addEventListener('change',e=>{
 const meta=e.target?.dataset?.meta;
 if(!meta||!doc||preview||bench)return;
 const val=e.target.value.trim();
 if(meta==='pageTitle'){
  if((pg().title||'')===val)return;
  change(()=>{if(val)pg().title=val.slice(0,120);else delete pg().title})
 }else if(meta==='siteDesc'){
  if((doc.siteDescription||'')===val)return;
  change(()=>{if(val)doc.siteDescription=val.slice(0,300);else delete doc.siteDescription})
 }
});
$('#document').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(isSVGArtwork(f)){notice(doc?'SVG 是素材，请从编辑器底栏置入。':'SVG 是素材，请用「从图片开始」。');return}if(/\.zip$/i.test(f.name)){notice('先解压 ZIP，再打开其中的 HTML。可选择保留原站改图文，或转换为静态可编辑稿。');return}if(/\.html?$/i.test(f.name)){if(!globalThis.openStaticHTML)throw Error('网页导入功能尚未加载，请稍后重试。');return globalThis.openStaticHTML(f)}if(f.size>80000000)throw Error('工程过大');const projectFile=JSON.parse(await f.text());if(legacyWorkbenchBackup(projectFile)){notice('这是旧版 Webcraft 工程备份，本版不能直接恢复。请用旧工作台的「打开与导入 → 恢复项目… → 恢复 JSON 工程备份」。不要当网页导入。',9000);return}launch(validate(projectFile),0,false,false,false,true)}catch(err){notice(err.message)}};
function exportDialog(){deliveryHome('site')}
const staticFiles=(()=>{
 function emitNativeSiteFiles(sidePages=null,orderedPages=null,carried=null){
 const files={},used=new Map(),str=fflate.strToU8,pageName=n=>n?'page-'+(n+1)+'.html':'index.html';
 let faviconTag='';
 if(doc.favicon&&/^data:image\/(png|jpeg|webp|x-icon|vnd\.microsoft\.icon|svg\+xml);base64,/i.test(doc.favicon)){
  const [head,raw]=doc.favicon.split(','),mime=head.slice(5).split(';')[0].toLowerCase();
  const ext=mime.includes('svg')?'svg':mime.includes('icon')?'ico':mime.split('/')[1];
  const fpath='assets/favicon.'+ext;
  files[fpath]=Uint8Array.from(atob(raw),c=>c.charCodeAt(0));
  faviconTag='<link rel="icon" type="'+mime+'" href="'+fpath+'">';
 }
 const headMeta=p=>{
  const title=p.title?.trim()||(p.name+' · '+(doc.siteTitle?.trim()||doc.name));
  const desc=doc.siteDescription?.trim()?'<meta name="description" content="'+esc(doc.siteDescription.trim())+'">':'';
  return '<title>'+esc(title)+'</title>'+desc+faviconTag;
 };
 function placeImage(o){const src=o.source;
 const url=bundled[src]||src;if(used.has(url))return used.get(url);const [mime,raw]=url.split(','),name='assets/image-'+(used.size+1)+'.'+(staticSvgImage.is(url)?'svg':mime.split('/')[1].split(';')[0]);files[name]=Uint8Array.from(atob(raw),c=>c.charCodeAt(0));used.set(url,name);return name}
 function placeTargetRaster(o){
  const asset=treeTargetRaster(o);if(!asset)throw Error(itemName(o)+' · 找不到可验证的本地静态图片，不下载。');
  if(used.has(asset.key))return used.get(asset.key);
  const name=treeRasterName(used.size+1,asset);files[name]=asset.bytes;used.set(asset.key,name);return name
 }
 const cursorCss=typeof siteCursorCSS==='function'?siteCursorCSS(doc,files,'html,body'):'';
 const motionExp=typeof attachMotionExportAssets==='function'?attachMotionExportAssets(doc,files):{needsAny:false,tags:''};
 const siteFxExp=typeof attachSiteEffectsExport==='function'?attachSiteEffectsExport(doc,files):{tags:'',runtime:''};
 const cssStudioExp=typeof attachCssStudioExport==='function'?attachCssStudioExport(doc,files):{links:'',hasAny:false};
 const extraHead=doc.customCode?.head?.trim()||'';
 const extraBody=doc.customCode?.body?.trim()||'';
 for(const [index,p] of doc.pages.entries()){
 if(carried&&!carried.has(p.id))continue;
 const flow=responsiveTreeOnPage(p);
 const css='*{box-sizing:border-box}body{margin:0;background:'+p.bg+'}main.web{position:relative;overflow:hidden;width:100%;display:none}main>.object{white-space:pre}main>.object.embed{white-space:normal}img{width:100%;height:100%;border-radius:inherit;display:block}'+nativeLinkFocusCSS+motionCSS+(hasGlyphStrokeSchema(doc)?glyphStrokeCSS:'')+cursorCss;
 const side=sidePages?.get(p);
 if(side?.title){
  const reading=treeSideTitleStaticMarkup(p,side,pageName,side.reading?.photo||side.reading?.gallery?placeTargetRaster:placeImage),paper=side.paper===p.bg?'':'body{background:'+side.paper+'}';
  files[pageName(index)]=str('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+headMeta(p)+'<style>'+css+paper+reading.css+'</style><main class="web wcLinkedReading">'+reading.html+'</main></html>');
  continue
 }
 if(side){
  const tree=treeSideStaticMarkup(p,side,placeImage,pageName),paper=side.paper===p.bg?'':'body{background:'+side.paper+'}';
  files[pageName(index)]=str('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+headMeta(p)+'<style>'+css+
   paper+'main.web.wcSingleNativeTree{display:flow-root;overflow:visible}'+treeWebsiteCSS+tree.css+'</style><main class="web wcSingleNativeTree">'+tree.html+'</main></html>');
  continue
 }
  const ordered=orderedPages?.get(p);
  if(ordered){
   const section=orderedSectionMarkup(p,ordered,placeImage,pageName);
   files[pageName(index)]=str('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+headMeta(p)+'<style>'+css+section.css+'</style><main class="web orderedSectionWeb">'+section.html+'</main></html>');
   continue
  }
 const views=websiteScenes(p);
 let content='',rules=css,hasTap=false,hasInk=false,hasDismiss=false,hasCompact=false,hasNativePress=false,hasGroupMask=false,hasActionLabels=false,hasHoverFx=false,hasModernAnim=false,hasSpecialFx=false;
 for(const {d,max,key,w} of views){
  contourStrokeWebsiteCheck(p,d,w);
  composePage(p,d,undefined,w);const paper=';background:'+pageBackground(p,source=>placeImage({source}),d,width(d),'vw');
  const pin=pinnedPaper(pageSurface(p)),twoPlate=platePhoneState(p,d,w),h=heightFor(p,d,w);
  content+='<main class="web view'+key+'" style="'+(flow?'min-height:':'height:')+(twoPlate?platePhoneUnit(h)+';min-width:320px':h*100/width(d)+'vw')+(pin?';isolation:isolate':esc(paper))+'">';
  if(pin)content+='<div class="sitePaperPin" aria-hidden="true" style="position:fixed;inset:0;pointer-events:none;z-index:-1'+esc(paper)+'"></div>';
 const pathModels=pagePathModels(p,d,w),taps=tapPlan(p,d,w);hasTap=hasTap||!!taps.triggers.size||!!taps.visibility.sources.size;
 const scene=boardScene(p,d,w),plans=groupMaskLabWebsiteProjection(p,d,w,scene),sources=new Set(plans?.map(a=>a.source.id));const bound=nestedClipBoundSource(p);if(bound)sources.add(bound);hasGroupMask||=!!plans;
 const drawRaw=(o,paintIndex)=>{
 if(flow?.idset.has(o.id))return o===flow.root?(flow.picture?pairWebsiteMarkup(p,flow,d,w,placeImage,pageName):treeWebsiteMarkup(p,flow,d,w,placeImage,pageName)):'';
 if(sources.has(o.id))return '';
 const a=resolved(o,d,w);let html=object(o,d,false,'',false,pathModels,taps,w,key,false,false,true,paintIndex);if(!html)return '';glyphStrokeCheckWebsite(a);
 if(html.startsWith('<div data-wc-ink='))hasInk=true;
 if(html.startsWith('<div data-wc-native-press-fill '))hasNativePress=true;
 if(html.includes(' data-wc-visibility-close='))hasDismiss=true;
 if(html.includes(' wc-hfx'))hasHoverFx=true;
 if(html.includes(' data-wc-reveal=')||html.includes(' data-wc-loop=')||html.includes(' data-wc-parallax=')||html.includes(' data-wc-scroll-fx=')||html.includes(' data-wc-sticky=')||html.includes(' data-wc-scroll-to=')||html.includes(' data-wc-lightbox='))hasModernAnim=true;
 if(html.includes('wc-img-swap')||html.includes('wc-marquee')||html.includes('wc-textfx-')||(o.kind==='frame'&&((o.scrollBox&&o.scrollBox!=='none')||(o.marquee&&o.marquee!=='none'))))hasSpecialFx=true;
 if(html.includes(' data-wc-compact '))hasCompact=true;
if(taps.visibility.sources.get(o.id)?.actionLabels)hasActionLabels=true;
 if(o.kind==='image'){
  html=html.replace('src="'+asset(a.source)+'"','src="'+placeImage(a)+'"');
  if(a.hoverSource)html=html.replace('src="'+asset(a.hoverSource)+'"','src="'+placeImage({source:a.hoverSource})+'"');
  if(a.activeSource)html=html.replace('src="'+asset(a.activeSource)+'"','src="'+placeImage({source:a.activeSource})+'"');
 }
 if(a.link!=null)html=html.replace(/data-jump="[0-9]+" role="link" tabindex="0"/,'').replace(/^<div /,'<a href="'+pageName(a.link)+'" ').replace(/<\/div>$/,'</a>');
 return html
 };
 const draw=(o,paintIndex)=>{const raw=drawRaw(o,paintIndex);return raw?(twoPlate?platePhoneStyleHTML(raw):responsiveUnits(raw,d,'vw')):''};
 const specialHtml=!plans?.length&&!twoPlate&&typeof composeSpecialContainers==='function'?composeSpecialContainers(p,scene,d,w,drawRaw,'vw'):null;
 content+=specialHtml!==null?specialHtml:(plans?.length?groupMaskLabCompose(scene,plans,nativePhoneColumnPaint(p,scene,d,o=>draw(o),'vw'),'vw'):(twoPlate?platePhoneScene(p,scene,d,w,draw):null)??paintNativePhoneColumns(p,scene,d,draw,'vw'));
 content+='</main>';
 const rule='main.web[class]{display:none}main.web.view'+key+'{display:block}';
 rules+=Number.isFinite(max)?'@media(max-width:'+max+'px){'+rule+'}':rule
 }
 const pageEmbedHead=typeof collectEmbedHeads==='function'?collectEmbedHeads(p):'';
 const combinedHead=[cssStudioExp.links,extraHead,pageEmbedHead].filter(Boolean).join('\n');
 const motionScript=typeof exportedMotionScriptTag==='function'?exportedMotionScriptTag(hasModernAnim,motionExp.tags):'';
 files[pageName(index)]=str('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+headMeta(p)+'<style>'+(hasInk?visitorInkCss:'')+(hasDismiss?visitorDismissCss:'')+(hasCompact?visitorCompactCss:'')+(hasNativePress?nativePressCSS:'')+(hasHoverFx?hoverFxCSS:'')+(hasModernAnim&&typeof modernMotionCSS==='string'?modernMotionCSS:'')+(hasSpecialFx&&typeof specialContainerCSS==='string'?specialContainerCSS:'')+rules+(hasGroupMask?groupMaskLabWebsiteWhitespace:'')+(flow?(flow.picture?pairCSS:treeWebsiteCSS):'')+tapFocusCss+visibilityCss+'</style>'+combinedHead+content+(hasTap?'<script>('+mountTapMotion.toString()+')(document,true,('+visibilityRuntimeSource(hasActionLabels)+'))</script>':'')+motionScript+siteFxExp.runtime+extraBody+'</html>')
 }
 return files
 }
 return function staticFiles(project=doc){
  if(project!==doc)throw Error('当前工程已切换，请重新检查再导出。');
  const labelProblem=visitorActionLabelsOutputProblem();if(labelProblem)throw Error(labelProblem);
  if(hasV1LayoutSchema(project))return v1NativeSiteFiles(project,carried=>emitNativeSiteFiles(null,null,carried));
  if(treeSideProtectedOutput(project)){
   const verdict=treeSideLocalZipReport(project);
   if(verdict.error)throw Error(verdict.error);
   const files=emitNativeSiteFiles(verdict.plan);
   treeSideAuditEmittedSite(verdict.plan,files);
   return files;
  }
  permitResponsiveTreeWebsite();assertResponsiveColumnOutput();pairWebsiteGuard();
   groupMaskLabCheckWebsite();validate(doc);
   const plateProblem=plateOutputProblem(doc);if(plateProblem)throw Error(plateProblem);
   for(const p of doc.pages)for(const o of p.layers){
    const rule=nativePhoneRule(o);if(rule?.axis!=='column')continue;
    const rows=nativePhoneRows(doc,p,o,rule),reason=rows&&nativePhoneSpace(p,o,rows);
    if(!rows||reason)throw Error(p.name+' · '+(reason||'手机文字画框不再满足保字号排列要求。'));
   }
  if(hasOrdinaryGallery(project)){
   const report=ordinaryGalleryZipReport(project);if(report.error)throw Error(report.error);
   const files=emitNativeSiteFiles(report.plan);treeOrdinaryGalleryAudit(project,report.plan,files,report.extra);return files
  }
  if(hasOrderedSections(doc)){const report=orderedSectionSiteReport(doc);if(report.error)throw Error(report.error);return emitNativeSiteFiles(null,report.pages)}
  return emitNativeSiteFiles()
 }
})();

