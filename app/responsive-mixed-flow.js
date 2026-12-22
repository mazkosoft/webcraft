'use strict';
// A mixed-frame slice owns only explicitly selected real native layers. A plain
// group is an atomic layout unit, never a new paint/clip parent or a copy.
function mixedLayoutAttempt(p=pg(),selection=sel){
 return p?.groups?.some(g=>g.members?.some(id=>selection.includes(id)))&&selection.length>=2||false
}
function mixedLayoutFamily(p,nodes,frame=null,project=doc){
 if(!p?.layers||!Array.isArray(nodes)||!nodes.length)return null;
 const ids=new Set(nodes.map(o=>o.id));
 const groups=(p.groups||[]).filter(g=>g.members.some(id=>ids.has(id)));
 if(!groups.length)return null;
 const label=(o,why)=>'「'+itemName(o).slice(0,26)+'」'+why;
 const reject=(reason,id)=>({ok:false,reason,id});
 if(ids.size!==nodes.length||groups.length!==1)return reject('一次只可纳入一个现有普通组，未改变图层。');
 const g=groups[0],groupIds=new Set(g.members);
 if(g.structure||groupMaskLabOwnsGroup(g,p))return reject('「'+g.name+'」含关联或路径蒙版，不能作为此类排版项。',g.id);
 if(g.members.some(id=>!ids.has(id)))return reject('请完整选入「'+g.name+'」，不能只移动其中的图层。',g.id);
 const keys=[...groupIds].map(id=>p.layers.findIndex(o=>o.id===id));
 if(g.members.length<2||g.members.length>4||keys.some((z,i)=>z<0||i&&z!==keys[i-1]+1))
  return reject('「'+g.name+'」的成员与其他图层交错，原叠放顺序无法保留。',g.id);
 const siblings=nodes.filter(o=>!groupIds.has(o.id));
 if(!siblings.length||siblings.length>4)return reject('请选中普通组和 1–4 条独立文字。');
 const sameParent=frame?.id??null;
 const plain=o=>{
  if(!o||!treeNative(o)||o.parent!==sameParent&&(o.parent??null)!==sameParent||o.locked||o.ratio||
     deviceOnlyRoot(o,p)||figureContainsLayer(o,p)||Object.hasOwn(o,treeRule)||o.responsiveColumn||o.editorialPair||
     p.layers.some(n=>n.parent===o.id))return false;
  const member=groupIds.has(o.id);
  if(o.kind!=='text'&&(!member||o.kind!=='path'))return false;
  for(const d of responsiveColumnDevices){
   const v=rawResolved(o,d);
   if(v.locked||v.hidden||v.part||v.style||v.own||v.local||v.rotation||v.hitOwner||v.motion||v.tapMotion||v.visitorToggle||
      v.clipPathRef||v.maskArea||v.nativePressFill||(v.mask&&v.mask!=='none')||(v.blend&&v.blend!=='normal')||v.placement?.id||
      v.shadow||v.stroke||v.paints||
      v.link!=null&&(member||!Number.isInteger(v.link)||!project.pages[v.link]||project.pages[v.link]===p)||
      o.kind==='path'&&!reusablePureClosedPath(v)||o.kind==='text'&&!v.text?.trim())return false;
  }
  return true;
 };
 for(const o of nodes)if(!plain(o))return reject(label(o,'含此试排不能保留的关联、样式或端别设置。'),o.id);
 const watch=new Set(ids);if(frame)watch.add(frame.id);
 for(const o of p.layers)for(const v of clipboardStates(o))
  if(v.tapMotion||v.visitorToggle||clipboardInternalRefs(v).some(id=>watch.has(id))||watch.has(v.visitorToggle?.closer))
   return reject(label(o,'与选区有位置或交互依赖，不能原位建立此画框。'),o.id);
 return {ok:true,g,groupIds,siblings,nodes,units:[{id:g.id,title:g.name,members:g.members.slice()},...siblings.map(o=>({id:o.id,title:itemName(o),members:[o.id]}))]};
}
function mixedFramedLayout(p,frame,project=doc){
 if(!frame?.contentFrame||frame.kind!=='frame'||frame.color!=='transparent'||frame.parent||
    !treeNative(frame,true)||frame.locked||frame.responsiveColumn||frame.responsiveTree||frame.editorialPair||
    p.groups?.some(g=>g.members.includes(frame.id)))return null;
 return mixedLayoutFamily(p,p.layers.filter(o=>o.parent===frame.id),frame,project);
}
function toggleMixedAuthorGroup(id){
 const group=pageGroups().find(g=>g.id===id),page=pg();
 if(!group||group.structure||groupMaskLabOwnsGroup(group,page)||!compare||scope!=='all'||bench||master||partEdit||preview||
    group.members.some(k=>!sceneItems().some(o=>o.id===k&&!resolved(o).hidden)))return false;
 const set=new Set(sel),remove=group.members.every(k=>set.has(k));
 for(const k of group.members)if(remove)set.delete(k);else set.add(k);
 sel=[...set];groupFocus=null;special='';tool='select';render();return true
}


let mixedColumnSetup=null;
function mixedTrialInfo(frame){
 if(!doc||!frame||frame!==one()||!pg().layers.includes(frame)||bench||master||partEdit||preview||editing||pathEditing||
    separateBoards()||doc.custom||dev>2||drafts.size||v1RuleFor(doc,pg()))return null;
 return mixedFramedLayout(pg(),frame)
}
function mixedSetupHere(frame){
 const s=mixedColumnSetup;return s?.project===doc&&s.page===pg()&&s.frame===frame&&s.rev===rev&&scope==='all'?s:null
}
function beginMixedColumn(frame,info){
 if(!info?.ok||scope!=='all')return false;
 mixedColumnSetup={project:doc,page:pg(),frame,rev,group:info.g.id,selection:info.units.map(()=>null)};
 columnPreparation=null;render();$('#right select[data-mixed-order]')?.focus({preventScroll:true});return true
}
function mixedColumnPanel(frame){
 const info=mixedTrialInfo(frame);if(!info)return '';
 const status=scope!=='all'?'切到「所有屏幕」可试排；各屏原位置保持。':info.reason;
 if(status)return group('内容排列',label('自由 · 保留原位置')+'<p class="hint" role="status">'+esc(status)+'</p>');
 const s=mixedSetupHere(frame);
 if(!s)return group('内容排列',label('自由 · 保留原位置')+B('columnPrepare','layout-template','试排单列','subaction'));
 const controls=s.selection.map((id,i)=>'<label class="field"><span>第 '+(i+1)+' 项</span><select data-mixed-order="'+i+'" aria-label="内容顺序第 '+(i+1)+' 项"><option value="">选择内容</option>'+
  info.units.map(u=>'<option value="'+esc(u.id)+'"'+(id===u.id?' selected':'')+'>'+esc(u.members.length>1?u.title+' · '+u.members.length+' 个对象':u.title.slice(0,32))+'</option>').join('')+'</select></label>').join('');
 return group('内容排列',div('columnReview','<strong>设置内容顺序</strong><p class="hint">整个普通组只占一项。不会调整框外图层。</p>'+controls+
  '<small data-mixed-setup-status role="status"></small>'+div('taskLine',B('mixedTrialClose','','取消','quiet')+
  B('mixedTrialStart','layout-template','试排单列','primary','','disabled'))))
}
function refreshMixedSetup(){
 const s=mixedSetupHere(one()),unit=s?.selection;if(!unit)return false;
 const enable=unit.every(Boolean)&&new Set(unit).size===unit.length;
 const b=$('#right [data-a="mixedTrialStart"]'),desc=$('#right [data-mixed-setup-status]');
 if(b)b.disabled=!enable;
 if(desc)desc.textContent=!enable&&unit.filter(Boolean).length===unit.length?'每项内容需选择一次。':'';
 return enable
}
document.addEventListener('change',e=>{
 const n=e.target;if(!doc||!n.matches?.('#right select[data-mixed-order]'))return;
 const s=mixedSetupHere(one());if(!s)return;
 const i=Number(n.dataset.mixedOrder);
 if(Number.isInteger(i)&&i>=0&&i<s.selection.length){s.selection[i]=n.value||null;refreshMixedSetup()}
});
function mixedTrialStart(el){
 if(!el.closest('#right .columnReview'))return;
 const frame=one(),info=mixedTrialInfo(frame),s=mixedSetupHere(frame);
 if(!info?.ok||!s||!refreshMixedSetup()||info.g.id!==s.group)return;
 const units=s.selection.map(id=>info.units.find(u=>u.id===id));if(units.some(x=>!x))return;
 mixedColumnSetup=null;
 columnPreparation={owner:doc,page:pg(),frame,rev,device:dev,mixed:{units,group:info.g.id,cache:new Map()},plan:{previewPage:pg()},
  view:{device:dev,pair:compare?duo.slice():null,cameras:new Map(),singles:new Map()}};
 render();$('#right [data-a="columnCancel"]')?.focus({preventScroll:true});
}
function closeMixedSetup(){
 if(!mixedSetupHere(one()))return;
 mixedColumnSetup=null;render();$('#right [data-a="columnPrepare"]')?.focus({preventScroll:true})
}
function mixedTrialProject(j,d,w){
 const m=j?.mixed,key=d+':'+w;
 if(!m||j.owner!==doc||j.page!==pg()||j.rev!==rev)return responsiveLayoutPlan.problem('stale-draft');
 if(m.cache.has(key))return m.cache.get(key);
 const p=j.page,owner={projectId:doc.id,pageId:p.id,revision:rev};
 const standard=width(d);
 composePage(p,d,undefined,standard);
 const field=n=>({x:n.x,y:n.y,w:n.w,h:n.h});
 const drawn=p.layers.map(n=>{
  const a=resolved(n,d,standard);
  return {id:n.id,parent:n.parent,box:field(a),hidden:!!a.hidden,unbounded:!!(a.rotation||a.shadow||a.tapMotion||a.clipPathRef||a.maskArea||
   (a.mask&&a.mask!=='none')||(a.blend&&a.blend!=='normal')||a.paints?.some(l=>l.enabled))};
 });
 const q=responsiveLayoutPlan.scopedColumn({owner,layers:drawn},{owner,width:w,baseWidth:standard,gap:2,
  frame:{id:j.frame.id,box:field(rawResolved(j.frame,d))},units:m.units});
 m.cache.set(key,q);return q
}
function mixedTrialReason(j,q){
 const x=q.diagnostics?.[0],n=x?.id&&j.page.layers.find(o=>o.id===x.id),g=x?.id&&j.mixed.units.find(u=>u.id===x.id);
 const title='「'+(n?itemName(n).slice(0,25):g?g.title:'所选画框')+'」';
 if(x?.code==='authored-width-conflict')return title+'需 '+round(x.need)+' px，可用 '+round(x.available)+' px。保留原位置。';
 if(x?.code==='new-free-layer-overlap')return '试排会覆盖框外的'+title+'。保留原位置。';
 if(x?.code==='unsupported-exterior')return '无法确认框外'+title+'的绘制范围。保留原位置。';
 return title+'的对象结构已经改变。未修改工程。'
}
function mixedTrialPanel(j){
 return group('内容排列',div('columnReview','<strong>单列试排 · 工程未修改</strong>'+
 '<p>'+esc(j.mixed.units.map(u=>u.title.slice(0,22)).join(' → '))+'</p><div data-mixed-status role="status"></div>'+
 '<p class="hint">普通组内部位置不变。要编辑内容，请退出试排。</p>'+
 div('taskLine',B('mixedTrialVisit','play','访客预览','subaction')+B('columnCancel','','退出试排','quiet'))))
}
function mixedTrialInspector(j){
 const r=$('#right [data-mixed-status]');if(!r)return;
 const failed=[];
 r.replaceChildren(...(j.view.pair||[j.view.device]).map(d=>{
  const w=columnTrialWidth(j,d),p=mixedTrialProject(j,d,w),n=document.createElement('p');n.className='hint';
  if(!p.ok)failed.push(deviceNames[d]);n.textContent=deviceNames[d]+' '+w+' px：'+(p.ok?'按所选顺序排列。':mixedTrialReason(j,p));return n
 }));
 const mark=$('.columnTrialHeader [data-v1-paper-label]');if(mark)mark.textContent=failed.length?failed.join('、')+' · 保留原排版':'';
 const b=$('#right [data-a="mixedTrialVisit"]');if(b)b.disabled=!mixedTrialProject(j,j.view.device,columnTrialWidth(j,j.view.device)).ok;
}
function mixedTrialPageHeight(j,d,w){
 const q=mixedTrialProject(j,d,w);
 return Math.max(heightFor(j.page,d,w),q.ok?q.rootBox.y+q.rootBox.h+24:0)
}
function mixedTrialMarkup(j,d,w,visitor=false){
 const p=j.page,q=mixedTrialProject(j,d,w);
 composePage(p,d,undefined,w);
 if(!q.ok)return pageArt(p,d,!visitor,'',visitor,w);
 const art=projectionFor(d,w),by=new Map(p.layers.map(o=>[o.id,o])),prev=new Map();
 try{
  for(const {id,box} of [...q.selected,{id:j.frame.id,box:q.rootBox}]){
   const o=by.get(id),value=art.get(o);prev.set(o,value);art.set(o,{...value,...box})
  }
  return pageArt(p,d,!visitor,'',visitor,w);
 }finally{for(const [o,v] of prev){if(v)art.set(o,v);else art.delete(o)}}
}
function mixedTrialPaint(host,j,d,w,mirror){
 const html=mixedTrialMarkup(j,d,w);
 host.innerHTML=mirror?html.replaceAll('data-obj=','data-mirror='):html
}


function activeMixedVisitor(){
 const j=visitorOrigin?.mixedTrial;
 return preview&&j?.mixed&&doc===j.owner&&pg()===j.page&&rev===j.rev&&columnPreparation===j?j:null
}
function openMixedTrialVisitor(el){
 const j=currentColumnTrial();if(!j?.mixed||!el.closest('#right .columnReview'))return;
 const d=j.view.device,w=columnTrialWidth(j,d);
 if(!mixedTrialProject(j,d,w).ok)return;
 beginVisitor(j.page,w===width(d)?null:w,j);
 $('.previewShell [data-a="exitPreview"]')?.focus({preventScroll:true})
}
