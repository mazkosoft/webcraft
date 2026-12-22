'use strict';
// Everything here opens Codi's existing editPart transaction. No second model.
function identityOf(o) {
 const key=partRoot(o);
 if(!key)return null;
 const master=doc.parts[key], root=master.tree.find(o=>o.part===key);
 return {key,master,root,type:root?.kind==='image'?'智能对象':'部件'}
}
function linkedInstances(key,source=doc){
 return source.pages.flatMap((p,index)=>p.layers.filter(o=>o.part===key).map(o=>({o,index,page:p})))
}
const editorialPartIneligible=o=>!!o&&Object.hasOwn(o,'editorialPair');
const editorialPartSaveNote='图文排版暂不能存为部件。下载可编辑工程可保留排版。';
function objectAccess(o){
 if(bench||master||separateBoards()||o.locked||!['frame','rect','circle','image','path'].includes(o.kind))return '';
 const ref=identityOf(o);
 if(ref)return '';
 if(editorialPartIneligible(o))return '<p class="hint">'+esc(editorialPartSaveNote)+'</p>';
 return B('makePart','layers',o.kind==='image'?'转为智能对象':'创建部件','makeMaster','保留对象，进入原版画布')
}
// Identify this occurrence by its parent chain, never just by a shared part ID.
function contentChanges(page,root,key){
 const ids=new Set([root.id]),members=page.layers.filter(n=>partRoot(n)===key);
 for(let size=-1;size!==ids.size;){
  size=ids.size;for(const n of members)if(ids.has(n.parent))ids.add(n.id)
 }
 return members.filter(n=>ids.has(n.id)&&Object.keys(n.local||{}).length)
}
function changesAt(o,ref){
 const names={text:'原文',link:'原链接',source:'原图',svgPathFills:'原版路径填色'},base=doc.parts[o.part].source;
 const own=Object.keys(o.local||{}).filter(k=>names[k]).map(k=>{
  const original=k==='text'?base.text:k==='link'?(doc.pages[base.link]?.name||'无'):'';
  const title=names[k]+(original?' · '+original:'');
  return B('revertField:'+k,'refresh-ccw',esc('恢复'+title),'localDiff','仅恢复'+title)
 }).join('');
 if(o.part!==ref.key)return own;
 const others=contentChanges(pg(),o,ref.key).filter(t=>t!==o);
 if(!others.length)return own;
 const rows=others.map(t=>{
  const name=t.local.text||itemName(t);
  return B('select:'+t.id,'chevron-right',esc((others.length===1?'单独修改 · ':'')+name),'localDiff','定位单独修改的图层 · '+name)
 }).join('');
 return own+(others.length===1?rows:'<details class="changeList"><summary>'+others.length+' 层单独修改</summary>'+rows+'</details>')
}
function instanceAccess(o){
 const ref=identityOf(o);if(!ref)return '';
 const diff=changesAt(o,ref),y=instanceYFollowState(o),changed=diff||localLook(o).length||y&&!y.following;
 const yRow=y?(y.following?label('手机位置 Y · 跟随原版','localDiff dim'):B('followInstanceY:'+o.id,'refresh-ccw','手机位置 Y（本处） · 跟随原版','localDiff')):'';
 return div('instanceInfo',div('refTitle',I('layers',14)+label(ref.master.name)+ico('partMenu','chevron-down','覆盖与解除关联'))+
 div('refActions',label(changed?'此处有覆盖':'正在改此处')+B('openPart','',ref.type==='智能对象'?'编辑智能对象':'编辑原版'))+yRow+diff)
}
function artTitle(){
 if(partEdit.geometry)return label('结构原版　/　'+partEdit.name,'benchTitle')+label('所有屏幕','applyScope');
 const {key,context,name}=partEdit;
 const type=context.doc.parts[key].tree.find(n=>n.part===key)?.kind==='image'?'智能对象':'部件';
 const device=deviceNames[context.dev]||'当前画布';
 const scopeName=type==='部件'?(context.dev===0?'桌面 · 共用基准':context.dev===1||context.dev===2?device+'画布':device):device;
 return label(type+'原版　/　'+name,'benchTitle')+label(scopeName,'applyScope')
}
function pageStrip(){
 if(partEdit.geometry)return groupStructure.impact();
 const {key,context}=partEdit,refs=linkedInstances(key,context.doc);
 return div('impact',div('blockhead','<strong>使用位置</strong>'+label(refs.length+' 处','count'))+
 div('affected',refs.map(({o,index,page},i)=>B('proof:'+i,'file',esc(page.name)+'<small>'+(contentChanges(page,o,key).length?'内容有改动':'查看效果')+'</small>','menuAction','对照页面效果 · '+page.name)).join('')))
}
// Project against a disposable document using exactly the production-of-this-prototype
// commit operation, then return to the original draft even if projection fails.
function proofCard(index){
 const {context,key,root,initial,tx,ty}=partEdit;
 const draft=clone(items()),prior={doc,pi,dev,bench,sel},d=context.dev;
 if(!draft.some(n=>n.id===root))return notice('请先恢复原版根层');
 const ref=linkedInstances(key,context.doc)[index];
 try{
  doc=clone(context.doc);dev=d;bench=false;pi=ref.index;sel=[];
  const view=()=>{
   composePage(pg(),d);
   const target=resolved(items().find(t=>t.id===ref.o.id),d);
   const w=width(),h=heightFor(pg(),d),z=Math.min(1,Math.min(462,innerWidth*.38)/w,360/Math.min(h,Math.max(580,target.h+96)));
   const size=Math.min(360,h*z),shift=clamp((target.y+target.h*.5)*z-size*.5,0,Math.max(0,h*z-size));
   return `<div class="proofCrop" inert aria-hidden="true" style="width:${w*z}px;height:${size}px"><div style="position:absolute;width:${w}px;height:${h}px;background:${esc(pageBackground(pg(),asset,d))};transform:translateY(-${shift}px) scale(${z});transform-origin:0 0">${pageArt(pg(),d)}</div></div>`
  };
  const before=view();synchroniseParts(key,draft,initial,root,tx,ty);
  const after=view();
  dialog(dialogHead(esc(ref.page.name)+'　·　'+deviceNames[d])+div('proofViews',div('proof','当前网页'+before)+div('proof','应用原版后'+after))+'<footer>'+B('cancel','arrow-left','继续编辑','primary')+'</footer>',true);
  modal.classList.add('proofSheet')
 }finally{({doc,pi,dev,bench,sel}=prior);composeActive()}
}
function sharedPartButton(a,icon,name,component=false){
 if(isPhonePlacementScope())return B(a,icon,'<span>'+esc(name)+'</span><small>暂不能仅放到手机</small>','menuAction linkedInsertAction phoneUnavailable',name+' · 仅支持来自本页的普通交互部件','disabled');
 const mode=placementMode(component),ready=!!mode,status=mode==='desktop'?'本页桌面':ready?'本页各设备':'需所有屏幕';
 return B(a,icon,'<span>'+esc(name)+'</span><small>'+status+'</small>','menuAction linkedInsertAction',name+' · '+sharedPartPlacementTip(component),ready?'':'disabled')
}
function partTile(k,part){
 if(part.groupTree){
  const ready=canPlaceSharedPart()&&maskedWorkspace(doc),nodes=part.groupTree;
  const hint=ready?nodes.length+' 层 · 放置独立组':maskedWorkspace(doc)?'切到「所有屏幕」放置':'需要标准三屏版式';
  const box=partDropBox(nodes,0),z=Math.min(139/box.w,76/box.h);
  const artwork=nodes.map(o=>object(o,0)).join('');
  const thumb='<span class="partThumb"><span inert aria-hidden="true" style="transform:scale('+z+');width:'+box.w+'px;height:'+box.h+'px;margin:'+(-box.h*z/2)+'px 0 0 '+(-box.w*z/2)+'px">'+artwork+'</span></span>';
  const attrs=ready?'draggable="true" data-part-drag="'+esc(k)+'" data-preview-w="'+box.w*z+'" data-preview-h="'+box.h*z+'"':'disabled';
  return B('placePart:'+esc(k),'',thumb+'<b>'+esc(part.name)+'</b><small>'+hint+'</small>','partTile groupAssetTile',part.name+' · '+hint,attrs)
 }
 const refs=linkedInstances(k),component=!!part.tree?.length,mode=placementMode(component);
 const phone=isPhonePlacementScope(),phoneReady=phone&&validPhoneSource(doc,pg(),k),ready=!!mode||phoneReady;
 const note=phone?(phoneReady?'仅手机出现 · 仍关联原版':'暂不能仅放到手机 · 需本页的普通交互部件'):(mode==='desktop'?'本页桌面':ready?'本页全设备':'需所有屏幕');
 if(!component||!refs.length)return sharedPartButton('placePart:'+k,'plus',part.name,component);
 const nodes=part.tree,boxes=nodes.map(n=>rawResolved(n,0));
 const x=Math.min(...boxes.map(n=>n.x)),y=Math.min(...boxes.map(n=>n.y));
 const w=Math.max(1,...boxes.map(n=>n.x+n.w-x)),h=Math.max(1,...boxes.map(n=>n.y+n.h-y)),z=Math.min(139/w,76/h);
 const root=nodes.find(o=>o.part===k),masks=partThumbMasks(part,k);
 return `<div class="partTile${phone?' phonePlaceTile':''}"><button class="partThumb" draggable="true" data-part-drag="${esc(k)}" data-preview-w="${w*z}" data-preview-h="${h*z}" data-a="editTile:${k}" title="编辑原版"><span inert aria-hidden="true" style="transform:scale(${z}) translate(${-x}px,${-y}px);width:${139/z}px;height:${76/z}px">${nodes.map(n=>object(n,0,false,'',false,masks)).join('')}</span></button><div><b>${esc(part.name)}</b><small>${phone?esc(note):`${root?.kind==='image'?'智能对象':'部件'} · ${refs.length} 处 · ${esc(note)}`}</small>${phone?B('placePart:'+k,'plus',phoneReady?'放到手机':'暂不能仅放到手机','linkedAdd',(phoneReady?'放到手机 · ':'')+note,phoneReady?'':'disabled'):ico('placePart:'+k,'plus',sharedPartPlacementTip(component),'linkedAdd',ready?'':'disabled')}</div></div>`
}
function craftAction(a,k){
 if(a==='revertField'){
  const o=one();
  if(o?.local&&(['text','source','link'].includes(k)||k==='svgPathFills'&&vectorInstanceRole(o))&&k in o.local)change(()=>{
   if(k==='source')rememberSource(o.local.source,o.name);
   delete o.local[k];if(!Object.keys(o.local).length)delete o.local
  });
  return true
 }
 if(a==='proof'){proofCard(+k);return true}
 if(a==='editTile'){const target=linkedInstances(k)[0];if(target)editPart(target.o);return true}
 return false
}
function focusOrigin(o){
 if(partEdit||bench||!o)return false;
 if(partRoot(o)){editPart(o);return true}
 if(o.style){openStyle(o.style,'origin');return true}
 return false
}
document.addEventListener('keydown',e=>{
 if(!doc||modal.open||preview||e.target.closest('textarea,input,select,[contenteditable]'))return;
 if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){
  e.preventDefault();if(partEdit)leavePart(true);else focusOrigin(one())
 }
});

function layerSign(o,v){
 if(o.part&&partRoot(o)===o.part)return I('layers',15);
 if(editableVectorIdentity(o))return I('pen-tool',14);
 if(o.kind==='image')return '<img class="treeChip" alt="" src="'+asset(v.source)+'">';
 if(!['circle','rect','frame'].includes(o.kind))return I(kindIcon[o.kind],14);
 const p=paintList(v).find(l=>l.enabled&&['linear','fill','radial'].includes(l.type));
 return '<span class="treeChip" style="background:'+esc(p?paintColor(p):v.color)+';border-radius:'+(o.kind==='circle'?'50%':'3px')+'"></span>'
}

