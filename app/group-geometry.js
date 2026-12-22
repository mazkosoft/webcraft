'use strict';
// A structure original has no scene parent, paint, text or device coordinates.
// Project only the geometry of explicit members into the existing original
// workspace. The page layers remain the sole input to visitors and exports.
const groupStructure=(()=>{
 const axes=['x','y','w','h'], boxKeys=new Set([...axes,'kind','pathData']);
 const masters=p=>p.structureOriginals||[];
 const find=(p,id)=>masters(p).find(s=>s.id===id);
 const links=(p,id)=>p.pages.flatMap(page=>pageGroups(page).filter(g=>g.structure?.original===id).map(group=>({page,group})));
 const equal=(a,b)=>Math.abs(a-b)<.0001;
 const point=(o,x,y)=>({kind:o.kind,x:round(o.x-x),y:round(o.y-y),w:o.w,h:o.h,
  ...(o.kind==='path'?{pathData:clone(o.pathData)}:{})});
 function validShape(s){
  return s&&['rect','circle','path'].includes(s.kind)&&axes.every(k=>Number.isFinite(s[k])&&Math.abs(s[k])<50000)&&
   s.w>0&&s.h>0&&Object.keys(s).every(k=>boxKeys.has(k))&&
   (s.kind==='path'?reusablePureClosedPath({...s,opacity:100,color:'#000000'}):!Object.hasOwn(s,'pathData'))
 }
 function validateOriginals(p,keyOk){
  if(p.structureOriginals===undefined&&!p.pages.some(q=>q.groups?.some(g=>g.structure!==undefined)))return;
  const originals=masters(p),used=new Set(),refs=new Map();
  const fail=()=>{throw Error('普通组的结构原版或成员对应关系无效')};
  if(!Array.isArray(originals)||separateBoards(p))fail();
  for(const s of originals){
   if(!s||!svgExact(s,['id','name','shapes'])||typeof s.id!=='string'||!keyOk(s.id)||refs.has(s.id)||
      typeof s.name!=='string'||!s.name.trim()||s.name.length>80||!Array.isArray(s.shapes)||s.shapes.length<2||
      s.shapes.length>200||!s.shapes.every(validShape))fail();
   refs.set(s.id,s)
  }
  for(const page of p.pages){
   const byId=new Map(page.layers.map(o=>[o.id,o]));
   for(const g of pageGroups(page)){
    if(g.structure===undefined)continue;
    const link=g.structure,s=refs.get(link?.original);
    if(!s||!svgExact(link,['original','ids'])||!Array.isArray(link.ids)||link.ids.length!==s.shapes.length||
       new Set(link.ids).size!==link.ids.length||link.ids.some((id,i)=>!g.members.includes(id)||byId.get(id)?.kind!==s.shapes[i].kind))fail();
    used.add(s.id)
   }
  }
  if(used.size!==refs.size)fail()
 }
 function prune(){
  if(!doc.structureOriginals)return;
  const keys=new Set(doc.pages.flatMap(q=>pageGroups(q).map(g=>g.structure?.original)));
  doc.structureOriginals=masters(doc).filter(s=>keys.has(s.id));
  if(!doc.structureOriginals.length)delete doc.structureOriginals
 }
 // No relaxed component eligibility. In particular, a text label is not
 // re-based to the desktop shell: none of its fields enter the shared model.
 function inspect(project,page,g){
  if(!g||separateBoards(project))return null;
  const keys=new Set(g.members),members=page.layers.filter(o=>keys.has(o.id));
  if(members.length!==keys.size||members.some(o=>!['rect','circle','path','text'].includes(o.kind)||
    o.parent||o.part||o.desktopPart||o.phonePart||o.staticBoard!=null||o.locked||o.hidden||o.local||
    clipboardStates(o).some(v=>v.rotation||v.placement?.id||v.link!=null||v.clipPathRef||v.maskArea||v.mask&&v.mask!=='none'||
    v.tapMotion||v.hitOwner||v.visitorToggle||v.motion))||
    page.layers.some(o=>keys.has(o.parent)||clipboardStates(o).some(v=>clipboardInternalRefs(v).some(k=>keys.has(k)))))return null;
  const shapes=members.filter(o=>o.kind!=='text');
  if(shapes.length<2||shapes.length>200||shapes.some(o=>!axes.every(k=>Number.isFinite(o[k]))||o.w<=0||o.h<=0||
    o.kind==='path'&&(!standalonePath(o,page)||!reusablePureClosedPath(o)||Object.entries(o.variants||{}).some(([d,q])=>
     !q||Object.hasOwn(q,'pathData')&&(!devicePathCapable(project)||!/^[0-3]$/.test(d)||!devicePathShapeSlot(o,+d,project)||
      !pathTopology(o.pathData,q.pathData))||!reusablePureClosedPath({...o,...q})))))return null;
  const x=Math.min(...shapes.map(o=>o.x)),y=Math.min(...shapes.map(o=>o.y));
  const data=shapes.map(o=>point(o,x,y));
  return data.every(validShape)?{shapes,data,labels:members.length-shapes.length}:null
 }
 // Matching by geometry is a preflight for a manual link only. After linking,
 // immutable layer IDs, never stack order, identify every member.
 function matches(plan,s){
  return plan&&plan.data.length===s.shapes.length&&plan.data.every((o,i)=>{
   const f=s.shapes[i],first=s.shapes[0],origin=plan.data[0];
   return o.kind===f.kind&&equal(o.w,f.w)&&equal(o.h,f.h)&&sameField(o.pathData,f.pathData)&&
    equal(o.x-origin.x,f.x-first.x)&&equal(o.y-origin.y,f.y-first.y)
  })
 }
 const current=()=>!bench&&!master&&!preview&&!partEdit&&!editing&&!compare&&!drafts.size&&!separateBoards();
 function bind(g,plan,s){
  g.structure={original:s.id,ids:plan.shapes.map(o=>o.id)}
 }
 function create(){
  const g=currentVirtualGroup(),project=doc,page=pg(),version=rev;
  if(!current()||!g||g.structure||!inspect(doc,page,g))return;
  promptText('创建结构原版 · 只关联此组',g.name==='组'?'图形结构':g.name,name=>{
   if(!current()||doc!==project||pg()!==page||version!==rev||currentVirtualGroup()!==g||g.structure)return;
   const plan=inspect(doc,page,g);if(!plan)return;
   const s={id:id(),name,shapes:plan.data};
   change(()=>{(doc.structureOriginals??=[]).push(s);bind(g,plan,s)});
   notice('已关联当前组，其他页面保持独立')
  })
 }
 function attach(key){
  const g=currentVirtualGroup(),s=find(doc,key);
  if(!current()||!g||g.structure||!s)return;
  const plan=inspect(doc,pg(),g);
  if(!matches(plan,s))return notice('结构已变化，未关联');
  change(()=>bind(g,plan,s));notice('已关联「'+s.name+'」 · 保留本页内容和各屏位置')
 }
 function detach(){
  const g=currentVirtualGroup();if(!current()||!g?.structure)return;
  change(()=>{delete g.structure;prune()});notice('此组已独立，画面不变')
 }
 function uses(s,p=doc){return links(p,s.id).map(ref=>ref.page.name)}
 function groupPanel(g){
  if(!current())return '';
  const s=find(doc,g.structure?.original),plan=inspect(doc,pg(),g);
  if(!plan&&!s)return '';
  const n=g.structure?.ids.length||plan.shapes.length,t=g.members.length-n;
  const info=div('geoRoles',label((s?'已关联 ':'可关联 ')+n+' 个图形的结构')+
   label((t?t+' 条文字、':'')+'配色与各屏覆盖不变'));
  if(s)return group('结构原版',div('geoOriginal',I('link-2')+'<strong>'+esc(s.name)+'</strong>'+label(uses(s).length+' 处','dim'))+
    info+B('structureEdit','pen-tool','编辑结构原版','geoAction','编辑结构原版 · 所有屏幕',plan?'':'disabled')+
    (!plan?label('当前组含不支持的设置，原版暂不可改','dim'):''),
    ico('structureDetach','unlink','解除本组的结构关联，保留当前画面'));
  const choices=masters(doc).filter(o=>matches(plan,o));
  const options=choices.map(o=>B('structureBind:'+o.id,'link-2','关联「'+esc(o.name)+'」','geoAction','仅关联此组 · '+o.name+' · '+uses(o).join('、'))).join('');
  return group('共享结构',info+options+B('structureNew','plus','创建结构原版',choices.length?'geoSecondary':'geoAction','从本组创建结构原版，其他页不变'))
 }
 function memberPanel(o){
  if(!current()||sel.length!==1)return '';
  const g=groupContaining(o.id),s=find(doc,g?.structure?.original);
  if(!s||!g.structure.ids.includes(o.id))return '';
  return div('refActions geoHere',label(scope==='all'?'本页 · 所有屏幕':'本页 · 仅'+deviceNames[dev])+B('structureEdit','link-2','编辑结构原版','','编辑「'+s.name+'」 · '+uses(s).length+' 处'))
 }
 function edit(){
  const g=currentVirtualGroup()||groupContaining(one()?.id),s=find(doc,g?.structure?.original);
  if(!s||!current())return;
  const refs=links(doc,s.id);
  if(!refs.every(r=>inspect(doc,r.page,r.group)))return notice('关联组含锁定、嵌套或不支持的图层，暂不能更新结构');
  const targets=g.structure.ids.map(key=>items().find(o=>o.id===key));
  const list=s.shapes.map((q,i)=>{
   const t=targets[i],v=rawResolved(t,0);
   const ordinal=targets.slice(0,i+1).filter(n=>n.kind===q.kind).length;
   return shape(q.kind,q.x,q.y,q.w,q.h,{name:t.name||itemName(t)+' '+ordinal,color:v.color,r:v.r||0,opacity:v.opacity,
    ...(q.pathData?{pathData:clone(q.pathData)}:{})})
  });
  const index=targets.indexOf(one());
  const chosen=currentVirtualGroup()?list.find(o=>o.kind==='path'):list[index];
  enterOriginalSession(list,{key:s.id,name:s.name,root:'',uses:refs.length,geometry:true},(chosen||list[0]).id);
  if(one()?.kind==='path')startPathEdit(one())
 }
 function impact(){
  const {context,key}=partEdit,refs=links(context.doc,key);
  const row=({page,group})=>{
   const local=deviceNames.filter((_,d)=>page.layers.some(o=>group.structure.ids.includes(o.id)&&o.variants?.[d]?.pathData));
   return div('menuAction',I('file',14)+esc(page.name)+(local.length?'<small>'+local.join('、')+'锚点保留</small>':''))
  };
  return div('impact',div('blockhead','<strong>关联位置</strong>'+label(refs.length+' 处','count'))+
   div('affected',refs.map(row).join('')))
 }
 function inspector(o,v){
  const title=div('target',I(v?kindIcon[v.kind]:'layers',15)+'<strong>'+esc(v?itemName(v):'结构原版')+'</strong>');
  const scope=group('共用结构',div('geoRoles',label('尺寸、相对位置与路径锚点')+label('文字、填色和各屏覆盖不变')));
  if(!o||sel.length!==1)return title+scope;
  const fields=pair(field('x',v.x,'X'),field('y',v.y,'Y'))+pair(field('w',v.w,'W'),field('h',v.h,'H'));
  const path=v.kind==='path'?(pathEditingLayer(o)?div('geoHint','拖动锚点改形 · Esc 返回移动'):pathEditControl(v)):'';
  return title+div('insBody',group('变换',fields+path,'','transformBlock')+scope)
 }
 // Stage the entire update before leaving the studio. A failed preflight
 // keeps the draft on the artboard and cannot half-update a later page.
 function prepare(session,list){
  const {context,key,initial}=session,project=context.doc,s=find(project,key);
  if(!s||initial.length!==list.length)throw Error('结构原版只调整原有图形，请撤销增删');
  const old=s.shapes,next=old.map((q,i)=>{
   const a=initial[i],b=list[i];
   if(!b||a.id!==b.id||a.kind!==b.kind||
      Object.keys({...a,...b}).some(k=>!boxKeys.has(k)&&!sameField(a[k],b[k])))
    throw Error('仅可修改尺寸、相对位置和锚点，请撤销其他改动');
   const f={...q};
   for(const k of axes)if(!equal(a[k],b[k]))f[k]=round(q[k]+b[k]-a[k]);
   if(q.kind==='path')f.pathData=clone(b.pathData);
   if(!validShape(f))throw Error('轮廓须闭合且不越出路径边界');
   return f
  });
  if(sameField(old,next))return null;
  const draft=clone(project);
  for(const {page,group:g} of links(draft,key)){
   const plan=inspect(draft,page,g);
   if(!plan||!sameField(plan.shapes.map(o=>o.id).sort(),g.structure.ids.slice().sort()))throw Error('「'+page.name+'」的组结构已改变，未更新');
   for(const [i,layerId] of g.structure.ids.entries()){
    const n=page.layers.find(o=>o.id===layerId),a=old[i],b=next[i];
    if(n.kind!==a.kind)throw Error('图层对应关系已失效');
    // Absolute device coordinates never enter a master. Change base coordinates
    // by the edit delta, preserving local translations and all sparse overrides.
    for(const k of axes){
     if(equal(a[k],b[k]))continue;
     if((k==='w'||k==='h')&&!equal(n[k],a[k]))throw Error('「'+page.name+'」已有独立尺寸，请先恢复或解除关联');
     n[k]=round(n[k]+b[k]-a[k])
    }
    if(!sameField(a.pathData,b.pathData)){
     if(!sameField(n.pathData,a.pathData))throw Error('「'+page.name+'」已有独立锚点，请先恢复或解除关联');
     n.pathData=clone(b.pathData)
    }
   }
  }
  find(draft,key).shapes=next;
  validate(draft);
  return draft
 }
 function action(a,k){
  if(a==='structureNew')create();
  else if(a==='structureBind')attach(k);
  else if(a==='structureEdit')edit();
  else if(a==='structureDetach')detach();
  else return false;
  return true
 }
 return {action,groupPanel,memberPanel,impact,inspector,prepare,prune,validateOriginals}
})();
