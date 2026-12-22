'use strict';
// An explicitly declared inherited set; the original nodes stay intact in
// storage. The same effective native layer list feeds scene, tree and export.
const figureSlotSchema='webcraft-study-figure-slot-1';
const hasFigureSlotSchema=p=>editorSchema(p)===figureSlotSchema;
const figureSlotsBase=p=>hasFigureSlotSchema(p)?p.figureSlotsBase:editorSchema(p);
function stampFigureSlotSchema(){if(!hasFigureSlotSchema(doc)){doc.figureSlotsBase=editorSchema(doc);writeEditorSchema(doc,figureSlotSchema)}}
const figureScreens=[0,1,2];
function figurePart(p,o){
 if(!o||o.parent||o.kind!=='frame'||typeof o.part!=='string'||!o.part||!p?.parts||!Object.hasOwn(p.parts,o.part))return null;
 const part=p.parts[o.part];return part?.root===o.part?part:null;
}
const figureDefinition=(p,o)=>figurePart(p,o)?.figureSlot;
const figureMaxItems=12;
function figureReferenced(p,ids,except=new Set()){
 return p.layers.some(o=>!except.has(o.id)&&[o,...Object.values(o.variants||{}),o.own].some(v=>v&&(
  ids.has(v.parent)||ids.has(v.clipPathRef?.id)||ids.has(v.placement?.id)||ids.has(v.tapMotion?.target)||
  v.visitorToggle?.targets?.some(k=>ids.has(k)))));
}
function figurePlainValue(v){
 return v&&['rect','circle'].includes(v.kind)&&!v.hidden&&!v.locked&&!v.rotation&&v.opacity>0&&
  !v.style&&!v.desktopPart&&v.staticBoard==null&&!v.clipPathRef&&!v.placement?.id&&!v.local&&!v.source&&v.link==null&&
  !v.pathData&&!v.maskArea&&(!v.mask||v.mask==='none')&&!v.tapMotion&&!v.motion&&!v.visitorToggle&&!v.group&&
  (!v.blend||v.blend==='normal')&&!v.shadow&&!v.stroke&&
  (!v.paints||Array.isArray(v.paints)&&v.paints.length<=4&&v.paints.every(p=>p&&(!p.enabled||
    ['linear','radial','fill'].includes(p.type)&&(!p.mode||p.mode==='normal')&&(!p.target||p.target==='shape'))))&&
  [v.x,v.y,v.w,v.h].every(Number.isFinite)&&v.w>0&&v.h>0;
}
function figureFree(v){return !v.flow&&!v.hidden&&!v.locked&&!v.rotation&&!v.clipPathRef&&!v.placement?.id&&!v.maskArea&&
 (!v.mask||v.mask==='none')&&!v.tapMotion&&!v.motion&&!v.visitorToggle&&v.link==null&&!v.shadow&&!v.stroke;}
function figureDeclaredMembers(p,o,assigned=figureDefinition(doc,o)){
 const src=figurePart(doc,o);if(!src||!assigned||!Array.isArray(assigned.keys))return null;
 const keys=new Set(assigned.keys);
 const defaults=p.layers.filter(n=>n.parent===o.id&&keys.has(n.part));
 if(defaults.length!==keys.size||new Set(defaults.map(n=>n.part)).size!==keys.size||
    defaults.some(n=>!figureScreens.every(d=>figurePlainValue(rawResolved(n,d)))||p.layers.some(m=>m.parent===n.id))||
    !figureScreens.every(d=>figureFree(rawResolved(o,d)))||
    figureReferenced(p,new Set(defaults.map(n=>n.id)))||p.groups?.some(g=>g.members.includes(o.id)||g.members.some(id=>defaults.some(n=>n.id===id))))return null;
 return defaults;
}
function figureEffectiveLayers(p){
 const roots=p.layers.filter(o=>o.figureSwap&&figureDefinition(doc,o));
 if(!roots.length)return p.layers;
 const swaps=new Map(),blocked=new Set();
 for(const root of roots){
  const keys=new Set(figureDefinition(doc,root).keys),returns=new Set(root.figureSwap);
  const original=p.layers.filter(o=>o.parent===root.id&&keys.has(o.part)),alternate=p.layers.filter(o=>returns.has(o.id));
  if(original.length!==keys.size||alternate.length!==returns.size||!original.length||!alternate.length)continue;
  swaps.set(original[0].id,alternate);
  for(const n of [...original,...alternate])blocked.add(n.id)
 }
 return p.layers.flatMap(n=>swaps.get(n.id)||(blocked.has(n.id)?[]:[n]));
}
function figureContainsLayer(n,p=pg()){
 if(!n)return false;
 const own=n.parent&&p.layers.find(o=>o.id===n.parent);
 return !!figureDefinition(doc,n)||!!(own&&(own.figureSwap?.includes(n.id)||figureDefinition(doc,own)?.keys.includes(n.part)))
}
function figureCopyBlocked(nodes){return nodes.some(n=>figureContainsLayer(n)||knownFigureRootKey(n.part))}
function knownFigureRootKey(k){const part=doc.parts?.[k];return !!doc.parts?.[part?.root]?.figureSlot}
function figureRootContext(o){
 return !bench&&!preview&&!compare&&!master&&!partEdit&&!separateBoards()&&!doc.custom&&!o?.desktopPart&&
   o&&dev!==3&&writable().length===1&&figureDefinition(doc,o)&&figureDeclaredMembers(pg(),o);
}
function figureTransferFields(o){
 return Object.entries(o.variants||{}).every(([d,q])=>/^[012]$/.test(d)&&q&&Object.entries(q).every(([f,v])=>['x','y','w','h','r','opacity'].includes(f)&&Number.isFinite(v)||f==='placement'&&v===null));
}
function figureDonors(p){
 if(bench||preview||compare||master||partEdit||separateBoards()||doc.custom||currentVirtualGroup())return null;
 const picked=new Set(sel), nodes=p.layers.filter(o=>picked.has(o.id));
 return nodes.length>=2&&nodes.length===picked.size&&nodes.length<=figureMaxItems&&nodes.every(n=>!n.parent&&!n.part&&!n.style&&
  figureTransferFields(n)&&!Object.hasOwn(n,'own')&&!Object.hasOwn(n,'figureSwap')&&!p.layers.some(o=>o.parent===n.id)&&
  figureScreens.every(d=>figurePlainValue(rawResolved(n,d))))&&!figureReferenced(p,picked)?nodes:null;
}
let figureDonor=null;
function figureDraftChoice(){
 if(!partEdit||sel.length<2||sel.length>figureMaxItems)return null;
 const {context,key,root}=partEdit,source=context.doc.parts[key]?.tree;
 const owners=source?.filter(o=>sel.includes(o.id)),native=items().filter(o=>sel.includes(o.id));
 if(!owners||owners.length!==sel.length||native.length!==sel.length||
   owners.some(o=>o.parent!==root||!o.part||source.some(n=>n.parent===o.id))||
   native.some(o=>o.parent!==root||!figurePlainValue(o)||items().some(n=>n.parent===o.id)))return null;
 return {keys:owners.map(o=>o.part)};
}
function figureSlotMultiControls(){
 if(partEdit){
  return !partEdit.context.doc.parts[partEdit.key]?.figureSlot&&!partEdit.figureDraft&&figureDraftChoice()
   ? B('declareFigureSlot','layers','声明图件位','outline','选定的原生图层成为一个可在各页单独替换的图件位'):''
 }
 return figureDonors(pg())?B('rememberFigure','copy','选作替换图件','outline','以项目中选定的原生形状替换一处图件位；原层不移动'):''
}
function figureSlotControls(o){
 if(partEdit&&o.id===partEdit.root&&(partEdit.figureDraft||partEdit.context.doc.parts[partEdit.key]?.figureSlot))
  return group('图件位',label('原版默认图层'+(partEdit.figureDraft?' · 待应用':'')));
 if(!figureRootContext(o))return '';
 return group('图件位',
    label(o.figureSwap?'本处替换 · 各屏共用':'使用原版图件')+
    (o.figureSwap?B('clearFigureSwap','refresh-ccw','恢复原版图件','outline'):
     figureDonor?.project===doc.id?B('applyFigureSwap','copy','仅替换此处图件','outline','只改此页此关联框，各屏共用；原版与素材不变'):''));
}
const figureSame=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const figureRect=v=>({x:v.x,y:v.y,w:v.w,h:v.h});
const figureInside=(b,o)=>!!b&&!!o&&b.x>=o.x-.15&&b.y>=o.y-.15&&b.x+b.w<=o.x+o.w+.15&&b.y+b.h<=o.y+o.h+.15;
function figurePlan(p,root,donors,source,feedback={}){
 const fail=(reason,d)=>{feedback.reason=reason;feedback.d=d;return null};
 const defaults=figureDeclaredMembers(p,root);
 if(!defaults||root.figureSwap||drafts.size||root.locked||doc.custom||root.desktopPart||separateBoards())return fail('selection');
 if(!source||!donors?.length||donors.some(o=>o.parent||o.part||!figureTransferFields(o)||!figureScreens.every(d=>figurePlainValue(rawResolved(o,d)))))return fail('selection');
 const donorBox=[],targets=[],poses=new Map(),defaultsIds=new Set(defaults.map(o=>o.id));
 for(const d of figureScreens){
  composePage(source,d);const ink=partDropBox(donors,d);
  if(!ink)return fail('source',d);
  donorBox[d]=ink;poses.set(d,donors.map(o=>rawResolved(o,d)));
  composePage(p,d);const slot=partDropBox(defaults,d), frame=resolved(root,d),limit={x:0,y:0,w:width(d),h:heightFor(p,d)};
  if(!slot||!figureInside(slot,frame)||!figureInside(slot,limit))return fail('bounds',d);
  const keep=boardScene(p,d).filter(o=>o!==root&&!defaultsIds.has(o.id)&&!resolved(o,d).hidden);
  const hasConflict=keep.some(o=>{
   const r=resolved(o,d);
   if(r.rotation||r.shadow||r.maskArea||r.clipPathRef||r.motion||r.tapMotion||
      r.paints?.some(f=>f.enabled&&['shadow','outerGlow'].includes(f.type)))return true;
   return linkedBoxesOverlap(slot,figureRect(r));
  });
  if(hasConflict)return fail('overlap',d);
  const k=Math.min(slot.w/ink.w,slot.h/ink.h),at={x:slot.x+(slot.w-ink.w*k)/2,y:slot.y+(slot.h-ink.h*k)/2};
  targets[d]={slot,frame,limit,keep,values:[root,...keep].map(o=>linkedPlacementGeometry(resolved(o,d))),k,at};
 }
 // Independent native leaves, same selected stacking order and actual paint.
 const copied=cloneTree(donors,0,0,true);
 for(const [i,n] of copied.entries()){
  n.parent=root.id;n.placement=null;delete n.variants;
  for(const d of figureScreens){
   const v=poses.get(d)[i],{k,at}=targets[d],b=donorBox[d];
   const pos={x:round(at.x+(v.x-b.x)*k),y:round(at.y+(v.y-b.y)*k),
    w:round(v.w*k),h:round(v.h*k),r:round((v.r||0)*k),opacity:v.opacity};
   if(pos.w<.1||pos.h<.1)return fail('source',d);
   if(!d)Object.assign(n,pos);else (n.variants??={})[d]={...pos,placement:null};
  }
 }
 const testRoot={...root,figureSwap:copied.map(o=>o.id)}, test={...p,layers:[...p.layers.map(o=>o===root?testRoot:{...o}),...copied]};
 for(const d of figureScreens){
  const t=targets[d];composePage(test,d);const fitted=partDropBox(copied,d);
  if(!figureInside(fitted,t.slot)||!figureInside(fitted,t.frame)||heightFor(test,d)!==t.limit.h||
    [root,...t.keep].some((o,i)=>!figureSame(t.values[i],linkedPlacementGeometry(resolved(test.layers.find(n=>n.id===o.id),d)))))
   return fail('moves',d);
 }
 return copied
}
function figureSlotAction(a){
 if(a==='declareFigureSlot'){
  const chosen=figureDraftChoice();if(!chosen||partEdit.figureDraft||partEdit.context.doc.parts[partEdit.key]?.figureSlot)return true;
  partEdit.figureDraft=chosen;notice('已选图件位 · 应用更改后生效');render();return true
 }
 if(a==='rememberFigure'){
  const p=pg(),chosen=figureDonors(p);
  if(chosen){figureDonor={project:doc.id,page:p.id,ids:chosen.map(o=>o.id),values:chosen.map(o=>JSON.stringify(o))};notice('已选替换图件 · 在目标关联框应用')}
  return true
 }
 if(a==='applyFigureSwap'){
  const p=pg(),owner=one(),stored=figureDonor,source=doc.pages.find(p=>p.id===stored?.page),donors=stored?.ids.map(id=>source?.layers.find(n=>n.id===id));
  if(!figureRootContext(owner)||scope!=='all')return notice('请在目标页选中关联画框，并使用「所有屏幕」；未替换。'),true;
  if(owner.figureSwap||stored?.project!==doc.id||!donors?.every((o,i)=>o&&JSON.stringify(o)===stored.values[i]))return notice('源图件已变化；重新选择原生图层后再替换。'),true;
  const f={},next=figurePlan(p,owner,donors,source,f);
  if(!next){
   const prefix=f.d==null?'':deviceNames[f.d]+'：';
   const what=({bounds:'原图区超出画框或纸面',overlap:'原图区与保留内容相交或无法证明分离',moves:'替换会改变其余内容位置或纸长',source:'源图件不是受支持的完整原生层',selection:'图件位或层级不符合替换条件'})[f.reason];
   notice(prefix+what+'。所有屏幕均未替换。');return true
  }
  change(()=>{owner.figureSwap=next.map(o=>o.id);p.layers.push(...next);sel=[owner.id]});
  notice('本处图件已替换 · 所有屏幕；原版未改');return true
 }
 if(a==='clearFigureSwap'){
  const owner=one(),p=pg();
  if(!figureRootContext(owner)||!owner.figureSwap||scope!=='all')return notice('请在「所有屏幕」恢复此处原版图件。'),true;
  const ids=new Set(owner.figureSwap);
  if(figureReferenced(p,ids)||p.groups?.some(g=>g.members.some(id=>ids.has(id))))return notice('本地图层已有其他依赖，尚未恢复。'),true;
  change(()=>{p.layers=p.layers.filter(o=>!ids.has(o.id));delete owner.figureSwap;sel=[owner.id]});
  notice('已恢复此处的原版图件');return true
 }
 return false
}
function validateFigureSlots(p,keyOk){
 const owns=hasFigureSlotSchema(p),defs=new Map(),fail=()=>{throw Error('图件位的原版或实例归属无效，未打开工程。')};
 if(!owns&&Object.hasOwn(p,'figureSlotsBase'))fail();
 for(const [key,def] of Object.entries(p.parts||{})){
  if(!def||!Object.hasOwn(def,'figureSlot'))continue;
  const s=def.figureSlot,root=def.tree?.find(o=>o.part===key&&!o.parent);
  if(!owns||!root||def.root!==key||root.kind!=='frame'||!keyOk(key)||!s||Object.keys(s).length!==1||
     !Array.isArray(s.keys)||s.keys.length<2||s.keys.length>figureMaxItems||new Set(s.keys).size!==s.keys.length||
     s.keys.some(k=>!keyOk(k)||p.parts[k]?.root!==key||def.tree.filter(o=>o.part===k&&o.parent===root.id&&['rect','circle'].includes(o.kind)&&
       !def.tree.some(n=>n.parent===o.id)).length!==1))fail();
  defs.set(key,s.keys)
 }
 if(owns&&(!defs.size||separateBoards(p)||!Object.hasOwn(p,'figureSlotsBase')))fail();
 for(const page of p.pages){
  const layers=page.layers,seen=new Set();
  if(!Array.isArray(layers))continue;
  for(const root of layers){
   if(!Object.hasOwn(root,'figureSwap'))continue;
   const refs=root.figureSwap,keys=defs.get(root.part);
   if(!owns||!keys||!figurePart(p,root)||!Array.isArray(refs)||refs.length<2||
      refs.length>figureMaxItems||new Set(refs).size!==refs.length||keys.some(k=>layers.filter(o=>o.parent===root.id&&o.part===k).length!==1))fail();
   for(const ref of refs){
    if(!keyOk(ref)||seen.has(ref)||layers.filter(n=>n.id===ref).length!==1)fail();
    const n=layers.find(n=>n.id===ref);
    if(n.parent!==root.id||n.part||n.desktopPart||n.staticBoard!=null||!['rect','circle'].includes(n.kind)||layers.some(n=>n.parent===ref))fail();
    seen.add(ref)
   }
  }
 }
}

