'use strict';
// Disposable editorial-pair slice. Legacy column/three-region rules keep their contracts.
const pairField='editorialPair',pairGap=12,pairSwitchMin=650;
const pairProblem='这组文字与图片不是受支持的两块随排版结构。';
const pairGutterPolicy='outside-first',pairMinLeft=8,pairFreeRight=16;
const pairGutterAllowed=(p,i)=>!!i&&!i.root.parent&&p.layers.every(o=>i.idset.has(o.id));
const pairGutterAssignable=j=>!j.root.parent&&j.page.layers.every(o=>o===j.root||o===j.textFrame||j.rows.includes(o));
function pairGutterToken(i,d){
 if(d!==2||i.k.gutterPolicy!==pairGutterPolicy)return null;
 const min=Math.max(pairWidth(i.picture,d),...i.texts.map(o=>o.variants?.[d]?.w||0));
 return Number.isFinite(min)&&min>=1?{min,minimumWidth:min+pairMinLeft+pairFreeRight}:null
}
function pairOuterStart(i,d,available,authored){
 const t=pairGutterToken(i,d);
 return t&&available>=t.minimumWidth?Math.min(authored,available-t.min-pairFreeRight):authored
}
function pairLeaves(p,o,project=doc){
 if(!o||o.kind!=='frame'||o.parent||!o.contentFrame||o.color!=='transparent'||!treeNative(o,true)||o.locked||!p.layers.includes(o))return null;
 const rows=treeChildren(p,o);
 return pairPlainFamily(p,o,rows,project)&&rows.length===4?rows:null
}
function pairPlainFamily(p,root,rows,project=doc){
 const text=rows.filter(o=>o.kind==='text'),photo=rows.filter(o=>o.kind==='image');
 const realLink=o=>Number.isInteger(o.link)&&project?.pages[o.link]&&project.pages[o.link].id!==p.id;
 return text.length===3&&photo.length===1&&rows.every(o=>!o.locked&&(o.kind==="image"?treeNativeLeafShape(p,o):treeNativeLeaf(p,o)))&&
  text.filter(realLink).length===1&&text.every(o=>o.link==null||realLink(o))&&
  photo[0].link==null&&plainFramePhoto(photo[0])&&
  !p.groups?.some(g=>g.members?.some(k=>k===root.id||rows.some(n=>n.id===k)))
}

function editorialBranchProtection(p,block,photo,outer=null,project=doc){
 const no=(why,o)=>({ok:false,reason:(o?'「'+itemName(o).slice(0,26)+'」':'所选图层')+why});
 const shellKeys='id kind x y w h r opacity rotation color contentFrame placement frameFitH variants parent name locked hidden'.split(' '),
  sparseKeys='x y w h r opacity rotation color placement frameFitH hidden'.split(' ');
 const nativeFrame=o=>o?.kind==='frame'&&o.contentFrame&&!o.locked&&treeNative(o,true)&&
  Object.keys(o).every(k=>shellKeys.includes(k))&&o.color==='transparent'&&o.opacity===100&&
  Object.entries(o.variants||{}).every(([d,v])=>/^[012]$/.test(d)&&v&&!Array.isArray(v)&&
   Object.keys(v).every(k=>sparseKeys.includes(k))&&(v.color??o.color)==='transparent'&&(v.opacity??o.opacity)===100);
 if(!nativeFrame(block))return no('不是能保留原位置的普通文字画框。',block);
 if(photo?.kind!=='image'||(block.parent??null)!==(outer?.id??null)||(photo.parent??null)!==(outer?.id??null)||
    outer&&(!nativeFrame(outer)||outer.parent))return no('必须与另一块处于同一原生层级。',block);
 const text=treeChildren(p,block),rows=[...text,photo],family=[...(outer?[outer]:[]),block,...rows],
  keys=new Set(family.map(o=>o.id)),blockSet=new Set([block.id,...text.map(o=>o.id)]);
 if(keys.size!==family.length||!pairPlainFamily(p,outer??block,rows,project)||text.length!==3||text.some(o=>o.kind!=='text'))
  return no('内需要三个普通原生文字项，其中一项为本工程的有效站内链接。未解开文字框。',block);
 if(p.groups?.some(g=>g.members.some(id=>keys.has(id))))return no('含另有归属的组成员，不能覆盖原关系。',block);
 const outside=p.layers.find(o=>!keys.has(o.id));
 if(outside)return no('还在这两块之外；当前不将外部图层并入图文排版。',outside);
 const physical=p.layers.filter(o=>o!==outer),positions=physical.flatMap((o,i)=>blockSet.has(o.id)?[i]:[]);
 if(positions.length!==blockSet.size||positions.at(-1)-positions[0]+1!==positions.length||
    physical[positions[0]]!==block)
  return no('的图层叠放与图片交错，不能保留原叠放。',block);
 const edge=p.layers.find(o=>clipboardStates(o).some(v=>v.tapMotion||v.visitorToggle||
  clipboardInternalRefs(v).some(id=>keys.has(id))||keys.has(v.visitorToggle?.closer)));
 if(edge)return no('与此选区存在尚不支持的位置或交互依赖。',edge);
 return {ok:true,textFrame:block,photo,rows,keys}
}
function editorialSelectedBranches(p,nodes){
 if(nodes.length!==2)return null;
 const block=nodes.find(o=>o.kind==='frame'),img=nodes.find(o=>o.kind==='image');
 return block&&img?editorialBranchProtection(p,block,img):null
}
function editorialExistingFamily(p,root,project=doc){
 if(!root||root.kind!=='frame'||root.parent)return null;
 const n=treeChildren(p,root);
 if(n.length!==2)return null;
 const block=n.find(o=>o.kind==='frame'),image=n.find(o=>o.kind==='image');
 return block&&image?editorialBranchProtection(p,block,image,root,project):null
}
function pairDraftFamily(p,root,project=doc){
 const legacy=pairLeaves(p,root,project);
 return legacy?{ok:true,rows:legacy,textFrame:null}:editorialExistingFamily(p,root,project)
}
function pairPartialFramePanel(o){
 if(!freshColumnFrame(o))return '';
 const p=pg(),local=treeChildren(p,o);
 if(local.length!==2||!local.some(n=>n.kind==='image')||!local.some(n=>n.kind==='text'))return '';
 const outside=p.layers.filter(n=>n!==o&&n.parent!==o.id);
 if(!outside.length)return '';
 const labelItems=rows=>rows.slice(0,4).map(n=>'「'+itemName(n).slice(0,17)+'」').join('、');
 return group('内容排列',label('自由 · 保留原位置')+div('columnReview',
  '<p class="hint">已放入此框：'+esc(labelItems(local))+'。仍在框外：'+esc(labelItems(outside))+'。</p>'+
  '<p class="hint">目前不能只对这两个对象启用图文试排。不会把框外图层排进来，也不会改成单列。</p>'));
}

function editorialPair(p,root,project=doc){
 const k=root?.[pairField];
 const guarded=k?.gutterPolicy===pairGutterPolicy;
 if(!k||typeof k!=='object'||Object.keys(k).sort().join(',')!==(guarded?'gap,gutterPolicy,image,order,switchAt,text':'gap,image,order,switchAt,text')||
    !treeNumber(k.gap,8,80)||!treeNumber(k.switchAt,pairSwitchMin,1400)||typeof k.text!=='string'||typeof k.image!=='string'||
    !Array.isArray(k.order)||k.order.length!==3||new Set(k.order).size!==3||k.order.some(x=>typeof x!=='string'))return null;
 const [block,picture]=[k.text,k.image].map(id=>p.layers.find(x=>x.id===id));
 if(!root.contentFrame||root.kind!=='frame'||root.parent||root.color!=='transparent'||!treeNative(root,true)||
    !block||block.kind!=='frame'||!block.contentFrame||block.color!=='transparent'||!treeNative(block,true)||
    !picture||picture.kind!=='image'||!plainFramePhoto(picture)||block.parent!==root.id||picture.parent!==root.id||
    treeChildren(p,root).length!==2)return null;
 const assigned=treeChildren(p,block),texts=k.order.map(id=>assigned.find(n=>n.id===id));
 if(assigned.length!==3||texts.some(o=>!o||o.kind!=='text')||!pairPlainFamily(p,root,[...texts,picture],project)||
    !Number.isInteger(texts.at(-1).link)||project.pages[texts.at(-1).link]?.id===p.id)return null;
 const members=[root,block,picture,...texts],idset=new Set(members.map(o=>o.id));
 if(idset.size!==6||p.layers.filter(n=>idset.has(n.id)).length!==6||
   p.groups?.some(g=>g.members?.some(k=>idset.has(k)))||
   p.layers.some(n=>!idset.has(n.id)&&(n.parent&&idset.has(n.parent)||
    clipboardStates(n).some(v=>v.tapMotion||v.visitorToggle||clipboardInternalRefs(v).some(k=>idset.has(k))))))return null;
 const info={root,block,picture,texts,idset,k};
 return !guarded||pairGutterAllowed(p,info)?info:null
}
function validateEditorialPair(p){
 const marked=hasEditorialPairSchema(p);
 if(Object.hasOwn(p,'editorialPairBase')!==marked||marked&&(p.editorialPairBase!=='webcraft-study-1'||p.custom))throw Error(pairProblem);
 const inappropriate=o=>o&&(Object.hasOwn(o,pairField)||Object.values(o.variants||{}).some(v=>v&&Object.hasOwn(v,pairField)));
 if(p.bench?.layers?.some(inappropriate)||Object.values(p.parts||{}).some(q=>q?.tree?.some(inappropriate)))throw Error(pairProblem);
 let n=0;
 for(const page of p.pages){
  if(!Array.isArray(page.layers))continue;
  for(const o of page.layers.filter(inappropriate)){
   if(!Object.hasOwn(o,pairField)||Object.values(o.variants||{}).some(v=>v&&Object.hasOwn(v,pairField))||
      !marked||++n>1||!editorialPair(page,o,p)||
      (o[pairField].gutterPolicy===pairGutterPolicy)!==hasEditorialPairGutters(p))throw Error(pairProblem)
  }
 }
}
function pairRootOf(p,o){
 for(let i=0;o&&i<3;i++,o=p.layers.find(n=>n.id===o.parent))if(o[pairField])return o;
 return null
}
function pairFrame(p,o,v,d,available,offered){
 if(d>2||o.kind!=='frame')return null;
 const r=pairRootOf(p,o),info=r&&editorialPair(p,r);
 if(!info||o!==r&&o!==info.block)return null;
 const rule=info.k,x=o===r?pairOuterStart(info,d,available,v.x):v.x,outer=o===r?Math.min(r.w,available-x-pairFreeRight):offered;
 if(!Number.isFinite(outer)||outer<=0)return null;
 return {...v,x,w:outer,flow:true,frameAxis:o===r&&outer+.00001>=rule.switchAt?'row':'column',
  stackGap:o===r?rule.gap:pairGap,responsiveLayout:rule,pairLayout:info,pairOuter:o===r,pairDevice:d}
}
function pairWidth(o,d){
 const a=rawResolved(o,d);
 return a.kind==='text'&&!a.paragraph&&o.variants?.[d]?.w==null?
   pointGeometry({...a,pointFit:true,paragraph:false}).w:a.w;
}
function pairChildren(box){
 const i=box.pairLayout;
 return box.pairOuter?[i.block,i.picture]:i.texts
}
function pairOffers(box){
 if(!box.pairOuter)return [];
 const i=box.pairLayout,w=pairWidth(i.picture,box.pairDevice);
 return [box.frameAxis==='row'?box.w-box.stackGap-w:box.w,w]
}
function pairLeaf(o,v,d,room){
 const q=o.variants?.[d]||{},w=pairWidth(o,d);
 return v.kind==='text'?{...v,w:q.w??Math.min(w,room),h:v.paragraph?v.lh:v.h}:v
}
function makePairPage(p,root,config){
 const trial=clone(p),r=trial.layers.find(o=>o.id===root.id),rows=pairLeaves(trial,r);
 if(!rows||!config.order.every(k=>rows.some(o=>o.id===k&&o.kind==='text'))||
    !rows.some(o=>o.id===config.image&&o.kind==='image'))return null;
 const b=shape('frame',r.x,r.y,r.w,r.h,{id:config.text,parent:r.id,color:'transparent',contentFrame:true,placement:null});
 if(b.id!==config.text)b.id=config.text;
 trial.layers.splice(trial.layers.indexOf(r)+1,0,b);
 for(const o of rows)if(config.order.includes(o.id))o.parent=b.id;
 r[pairField]=clone(config);
 return trial
}
function pairPlan(page,root,config){
 const trial=makePairPage(page,root,config),r=trial?.layers.find(o=>o.id===root.id),i=r&&editorialPair(trial,r);
 if(!i)return {reason:pairProblem};
 for(const d of [0,1,2]){
  const a=columnSnapshot(trial,d),r=a.get(i.root.id),b=a.get(i.block.id),im=a.get(i.picture.id);
  if(!r||!b||!im||r.x<0||r.y<0||r.x+r.w>width(d)+.05||im.x+im.w>r.x+r.w+.05||
   i.texts.some(o=>{const v=a.get(o.id);return !v||v.x+v.w>b.x+b.w+.05}))return {reason:deviceNames[d]+'上现有文字宽或图片尺寸放不下。自由位置未改。'};
  const prior=columnSnapshot(page,d);
  if(trial.layers.some(n=>!i.idset.has(n.id)&&(!prior.has(n.id)||
    ['x','y','w','h','link','source'].some(k=>prior.get(n.id)[k]!==a.get(n.id)[k])||columnIntersects(r,a.get(n.id)))))
   return {reason:'试排会影响框外图层。自由位置未改。'};
 }
 return {previewPage:trial}
}
const pairCSS='.wcEditorialPair{container-type:inline-size;box-sizing:border-box;min-width:0}.wcPairOverflow{overflow-x:auto}.wcPairGrid,.wcPairText{display:grid;min-width:0;align-items:start;align-content:start;grid-template-columns:minmax(0,1fr)}.wcPairGrid{gap:var(--wc-pair-gap)}.wcPairText{gap:12px}.wcEditorialPair .wcFlowRow{box-sizing:border-box;overflow-wrap:anywhere;white-space:pre-wrap}.wcEditorialPair img{display:block;width:100%;height:100%}.wcEditorialPair a:focus-visible{outline:2px solid #172e2a;outline-offset:3px}';
document.head.insertAdjacentHTML('beforeend','<style>'+pairCSS+'</style>');
function pairWebsiteMarkup(p,i,d,w,srcFor,pageName,record){
 const r=rawResolved(i.root,d),im=rawResolved(i.picture,d),prefix='wc-pair-'+i.root.id+'-d'+d,rule=i.k;
 const min=Math.max(im.w,...i.texts.map(t=>t.variants?.[d]?.w||0));
 const t=pairGutterToken(i,d),paper=prefix+'-available';
 const shift=t?'@container '+paper+' (width >= '+t.minimumWidth+'px){.'+prefix+
  '{--pair-left:min(var(--pair-author-x),calc(100% - '+(t.min+pairFreeRight)+'px))}}':'';
 const q='@container '+prefix+' (width >= '+rule.switchAt+'px){.'+prefix+' .wcPairGrid{grid-template-columns:minmax(0,1fr) '+im.w+'px}}'+shift;
 const text=i.texts.map(x=>pairHTML(x,false)).join('');
 function pairHTML(o,pic){
  const v=resolved(o,d,w),raw=rawResolved(o,d),li=v.link!=null,tag=li?'a':'div',variant=o.variants?.[d]||{};
  const attr=li?(pageName?' href="'+esc(pageName(v.link))+'"':' href="#" data-jump="'+v.link+'" data-visit-object="'+esc(o.id)+'"'):
   record&&!pic?' data-visit-text="'+esc(o.id)+'"':'';
  const dims=pic?'width:'+raw.w+'px;height:'+raw.h+'px;':
     'width:'+((variant.w!=null)?variant.w+'px':'min(100%, '+pairWidth(o,d)+'px)')+';height:auto;min-height:'+(raw.paragraph?raw.lh:raw.h)+'px;';
  const css=styleOf(v)+'position:relative;left:auto;top:auto;display:block;'+dims;
  const content=pic?'<img alt="'+esc(itemName(o))+'" src="'+esc(srcFor?srcFor(v):asset(v.source))+'" draggable="false" style="object-fit:'+esc(v.fit)+';object-position:'+(v.focus??50)+'% '+(v.focusY??50)+'%">':esc(v.text);
  return '<'+tag+' class="wcFlowRow" data-flow-id="'+esc(o.id)+'"'+attr+' style="'+esc(css)+'">'+content+'</'+tag+'>'
 }
 const inside='<div class="wcPairOverflow"><div class="wcPairGrid" style="min-width:'+min+
  'px"><section class="wcPairText" data-flow-id="'+esc(i.block.id)+'">'+text+'</section>'+pairHTML(i.picture,true)+'</div></div></div>';
 const shell='<div class="wcEditorialPair '+esc(prefix)+'" data-flow-id="'+esc(i.root.id)+'" style="container-name:'+esc(prefix);
 if(!t)return '<style>'+q+'</style>'+shell+';margin-left:'+r.x+'px;margin-top:'+r.y+'px;width:min('+i.root.w+'px,calc(100% - '+(r.x+16)+'px));--wc-pair-gap:'+rule.gap+'px">'+inside;
 return '<style>'+q+'</style><div class="wcPairAvailable" style="display:flow-root;container-type:inline-size;container-name:'+esc(paper)+'">'+
  shell+';--pair-author-x:'+r.x+'px;margin-left:var(--pair-left,var(--pair-author-x));width:min('+i.root.w+
  'px,calc(100% - '+pairFreeRight+'px - var(--pair-left,var(--pair-author-x))));margin-top:'+r.y+'px;--wc-pair-gap:'+rule.gap+'px">'+inside+'</div>'
}
function pairWebsiteGuard(){
 if(!hasEditorialPairSchema(doc))return;
 validateEditorialPair(doc);
 for(const page of doc.pages){
  const info=pairOnPage(page);if(!info)continue;
  for(const d of [0,1,2]){
   const all=columnSnapshot(page,d),r=all.get(info.root.id),b=all.get(info.block.id),im=all.get(info.picture.id);
   if(!r||!b||!im||r.x<0||r.y<0||r.x+r.w>width(d)+.05||im.x+im.w>r.x+r.w+.05||
      info.texts.some(o=>all.get(o.id).x+all.get(o.id).w>b.x+b.w+.05)||
      page.layers.some(o=>!info.idset.has(o.id)&&columnIntersects(r,all.get(o.id))))throw Error(page.name+' · 两块随排版放不下现有宽度，未导出。')
  }
 }
}
function pairOnPage(p){const r=p.layers.find(o=>o[pairField]);return r&&editorialPair(p,r)}


// A saved ordinary frame has no session envelope. Resume the same explicit
// pair trial only from the native, page-closed shape it already requires.
function authoringPairFamily(o){
 if(freshColumnFrame(o))return pairDraftFamily(pg(),o);
 if(!o||!doc||!v1PairAuthorSchema(doc,pg())||doc.template||doc.custom||separateBoards()||
   bench||master||partEdit||preview||editing||pathEditing||drafts.size||dev>2||sel.length!==1||one()!==o)return null;
 const p=pg(),family=pairDraftFamily(p,o);
 if(!family?.ok||p.art||p.groups?.length||p.groupMasks?.length||p.nestedClipGroup||p.sizes?.[3]||
    !v1BranchUuid(p.id)||p.layers.some(n=>n.editorialPair||n.responsiveColumn||n[treeRule]))return null;
 const keys=new Set([o.id,...family.rows.map(n=>n.id),...(family.textFrame?[family.textFrame.id]:[])]),
  allowed=new Set([...sideFrameKeys,'frameFitH']),sparse=new Set('x y w h r opacity rotation color placement frameFitH hidden'.split(' '));
 if(keys.size!==p.layers.length||p.layers.some(n=>!keys.has(n.id)||!v1BranchUuid(n.id))||
    doc.pages.some(n=>n!==p&&n.layers.some(x=>keys.has(x.id))))return null;
 const plain=(n,v)=>[v.x??n.x,v.y??n.y,v.w??n.w,v.h??n.h].every(Number.isFinite)&&
   (v.w??n.w)>0&&(v.h??n.h)>0&&(v.opacity??n.opacity)===100&&(v.color??n.color)==='transparent'&&
   !(v.r??n.r)&&!(v.rotation??n.rotation)&&!v.hidden&&!v.placement?.id;
 if(![o,...(family.textFrame?[family.textFrame]:[])].every(n=>plain(n,n)&&Object.keys(n).every(k=>allowed.has(k))&&
    Object.entries(n.variants||{}).every(([d,v])=>/^[012]$/.test(d)&&v&&!Array.isArray(v)&&
     Object.keys(v).every(k=>sparse.has(k))&&plain(n,v))))return null;
 return family
}

let editorialSetup=null;
function pairSetup(o){
 const j=editorialSetup;
 return j&&doc===j.owner&&pg()===j.page&&o===j.root&&one()===o&&dev===j.device&&rev===j.rev&&scope==='all'&&authoringPairFamily(o)?.ok&&
  !editing&&!master&&!partEdit&&!preview?j:null
}
function syncEditorialSetup(){if(editorialSetup&&!pairSetup(one()))editorialSetup=null}
function prepareEditorialPair(){
 const o=one(),family=scope==='all'&&authoringPairFamily(o),prior=currentColumnPreparation(o);
 if(!family?.ok||prior&&(!prior.plan.reason||prior.tree||prior.editorial))return;
 const {rows,textFrame}=family;
 if(prior)columnPreparation=null;
 editorialSetup={owner:doc,page:pg(),root:o,device:dev,rev,rows,textFrame,order:textFrame?rows.filter(n=>n.kind==='text').map(n=>n.id):['','',''],
  image:textFrame?rows.find(n=>n.kind==='image').id:'',gap:'44.7',switchAt:'850'};
 render();$('#right [data-pair-pick="0"]')?.focus()
}
function setupEditorialControl(e){
 const el=e.target,k=el.dataset.pairPick,chooseGutter=el.hasAttribute('data-pair-gutter');
 if(k==null&&!chooseGutter||!doc||!el.closest('#right .editorialPairSetup'))return;
 const j=pairSetup(one());if(!j)return;
 if(chooseGutter)j.gutter=el.checked&&pairGutterAssignable(j);
 else if(k==='image')j.image=el.value;
 else if(k==='gap'||k==='switchAt')j[k]=el.value;
 else j.order[+k]=el.value;
 for(const btn of $$('#right [data-a="pairPreview"]'))btn.disabled=!pairReady(j)
}
document.addEventListener('change',setupEditorialControl);
document.addEventListener('input',e=>{if(e.target.matches('[data-pair-pick]:not(select)'))setupEditorialControl(e)});
function pairReady(j){
 return j.image&&j.order.every(Boolean)&&new Set(j.order).size===3&&treeNumber(+j.gap,8,80)&&treeNumber(+j.switchAt,pairSwitchMin,1400)
}
function pairCanUseNativeTrial(j){
 return !!(j&&j.owner===doc&&j.page===pg()&&v1PairAuthorSchema(doc,j.page)&&pairGutterAssignable(j)&&
   !j.page.layers.some(o=>o.editorialPair||o.responsiveColumn||o.responsiveTreeRule))
}
function beginEditorialPreview(){
 const j=pairSetup(one());if(!j||!pairReady(j))return;
 if(pairCanUseNativeTrial(j))return beginV1EditorialPreview(true);
 if(j.textFrame)return;
 const note=$('#right .pairStatus');
 if(j.gutter&&!pairGutterAssignable(j)){if(note)note.textContent='有框外图层，暂不能收外框留白。';return}
 const config={order:j.order.slice(),image:j.image,text:id(),gap:+j.gap,switchAt:+j.switchAt,...(j.gutter?{gutterPolicy:pairGutterPolicy}:{})};
 const plan=pairPlan(j.page,j.root,config);
 if(plan.reason){const n=$('#right .pairStatus');if(n)n.textContent=plan.reason;return}
 editorialSetup=null;
 columnPreparation={owner:doc,page:pg(),frame:j.root,rev,device:dev,editorial:true,setup:j,config,plan,
  view:{device:dev,pair:compare?duo.slice():null,cameras:new Map(),singles:new Map()}};
 render();$('#right [data-a="columnCancel"]')?.focus({preventScroll:true})
}
function returnEditorialPreview(el){
 const j=currentColumnTrial();if(!j?.editorial||columnPending||!el.closest('#right .columnReview'))return;
 columnPreparation=null;editorialSetup=j.setup;render();$('#right [data-pair-pick="switchAt"]')?.focus()
}
function cancelEditorialSetup(){
 if(!pairSetup(one()))return false;editorialSetup=null;render();$('#right [data-a="pairPrepare"]')?.focus();return true
}
function editorialPairPanel(o){
 if(!o)return '';
 const textPage=v1TextPageControl(o);if(textPage)return textPage;
 const savedLayout=v1SavedInspector(o);if(savedLayout)return savedLayout;
 if(o[pairField])return group('内容排列',label('文字／图片 · 宽并排，窄上下')+'<p class="hint">此框沿用保存时的固定图宽。较窄时'+(o[pairField].gutterPolicy===pairGutterPolicy?'先收外框留白':'仍保原图宽')+'，不会自动改为按框宽。</p>');
 const trial=currentColumnPreparation(o),j=pairSetup(o);
 if(trial?.mechanism)return v1TrialPanel(trial);
 const gutterStatus=t=>{
  if(!t.config.gutterPolicy)return '<small>低于约 360 px 时，固定宽图可能需横向滚动，图像不会缩小。</small>';
  const i=pairOnPage(t.plan.previewPage),token=i&&pairGutterToken(i,2);
  return '<small>窄时先收外框留白；低于 '+(token?Math.ceil(token.minimumWidth):'实际所需')+' px 时保留原宽，可能需要横向滚动。</small>';
 };
 if(trial?.editorial)return group('内容排列',div('columnReview','<strong>宽并排，窄上下 · 先文后图</strong>'+gutterStatus(trial)+
  B('pairEdit','arrow-left','返回修改','subaction','',''+(columnPending?'disabled':'')))+
  div('taskLine',B('columnCancel','','取消','quiet','',''+(columnPending?'disabled':''))+B('columnEnable','file-plus','在副本中启用','primary','',''+(columnPending?'disabled':''))));
 if(!j){
  const family=!trial&&authoringPairFamily(o);
  if(family&&!family.ok)return group('内容排列',label('自由 · 保留原位置')+div('hint',esc(family.reason)));
  if(family?.textFrame)return group('内容排列',label('已有文字框与原图片')+div('hint','保留原文字框、原图与各屏设置。先试排，再决定是否在副本中启用。')+
    (scope==='all'?B('pairPrepare','layout-template','试排图文 · 宽并排，窄时上下','subaction'):'<p class="hint">切到「所有屏幕」可试排。</p>'));
  return family?.ok?group('内容排列',label('自由 · 保留原位置')+
   (scope==='all'?div('editorialChoiceSet',B('pairPrepare','layout-template','试排图文 · 宽并排，窄时上下','subaction')+
    (freshColumnFrame(o)?B('columnPrepare','','试排单列','quiet'):'')):'<p class="hint">切到「所有屏幕」可试排。</p>')):'';
 }
 const native=pairCanUseNativeTrial(j);
 const choose=(k,title,kind,value)=>'<label class="treeSetupRole"><strong>'+title+'</strong><select data-pair-pick="'+k+'" aria-label="'+title+'"><option value="">请选择</option>'+
   j.rows.filter(o=>o.kind===kind).map(o=>'<option value="'+esc(o.id)+'"'+(o.id===value?' selected':'')+'>'+esc(itemName(o))+'</option>').join('')+'</select></label>';
 const num=(k,title)=>'<label class="treeSetupSwitch"><span>'+title+'</span><input inputmode="decimal" data-pair-pick="'+k+'" aria-label="'+title+'" value="'+esc(j[k])+'"><span>px</span></label>';
 return group('内容排列',div('treeArrangementSetup editorialPairSetup',
  (j.textFrame?'<strong>已有文字框的原层序</strong><p class="hint">先确认阅读顺序；以下选择只用于试排，不重排原图层。</p>':'<strong>先读文块，再看图片</strong>')+j.order.map((v,i)=>choose(i,'文字块 · 第 '+(i+1)+' 项','text',v)).join('')+
  choose('image','图片块','image',j.image)+num('switchAt','框内达到此宽并排')+num('gap','块之间的间距')+
  '<label class="inline"><input type="checkbox" data-pair-gutter'+(j.gutter?' checked':'')+(pairGutterAssignable(j)?'':' disabled aria-describedby="pairGutterBlocked"')+'> 窄时先收外框留白</label>'+
  (pairGutterAssignable(j)?'':'<small id="pairGutterBlocked">有框外图层，暂不收外框留白。</small>')+
  '<p class="treeSetupStatus pairStatus" role="status"></p>'+
   '<p class="hint">'+(native?'将在两张画纸上试排框宽。可选择保留原宽，试排不修改工程。':'此框不满足按框宽出站的条件。此处的试排保留原图宽，不自动选择其他出站规则。')+'</p>'+
   div('taskLine',B('pairSetupCancel','','取消','quiet')+B('pairPreview','layout-template',native?'试排图文':'试排固定宽度','primary','',''+(pairReady(j)?'':'disabled')))));
}
