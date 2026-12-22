'use strict';

// One explicitly shared centered effect for the typed two-contour slice.
// No field in the SVG geometry or cached source ever contains this look.
const contourStrokeSeed=Object.freeze({enabled:true,width:3,color:'#191a19'});
function contourStrokeValid(x){
 return svgExact(x,['enabled','width','color'])&&typeof x.enabled==='boolean'&&
  Number.isFinite(x.width)&&x.width>=.5&&x.width<=30&&/^#[0-9a-f]{6}$/.test(x.color)
}
function contourStrokeModel(o,allowLazy=false){
 if(o?.kind!=='image'||o.part)return null;
 try{
  const a=o.svgCompound||(allowLazy?compoundSvgTemplate(o.source):null),part=a?.paths?.[0];
  if(a?.type!==svgContourSetType||a.paths.length!==1||splitSvgContours(part.data.commands).length!==2)return null;
  return a
 }catch{return null}
}
function contourStrokeValidateProject(p){
 const marked=hasContourStrokeSchema(p),slots=new WeakSet();
 if(Object.hasOwn(p,'contourStrokeBase')!==marked||marked&&(typeof p.contourStrokeBase!=='string'||p.contourStrokeBase===contourStrokeSchema||separateBoards(p)))
  throw Error('轮廓描边需要相容的新版工程。');
 if(marked)for(const page of p.pages)for(const o of Array.isArray(page.layers)?page.layers:[])if(Object.hasOwn(o,'contourStroke')&&contourStrokeModel(o)&&contourStrokeValid(o.contourStroke))slots.add(o);
 return slots
}
function contourStrokePlacement(v){
 return v?.fit==='contain'&&(v.focus??50)===50&&(v.focusY??50)===50&&!v.r&&!v.rotation&&!v.clipPathRef&&(!v.mask||v.mask==='none')&&
  Number.isFinite(v.w)&&Number.isFinite(v.h)&&v.w>0&&v.h>0
}
function contourStrokeSubject(){
 const o=one();
 return !!doc&&!partEdit&&!master&&!bench&&!preview&&!compare&&!editing&&!separateBoards()&&sel.length===1&&
  o&&pg().layers.includes(o)&&!o.parent&&!o.style&&!o.local&&!o.own&&!o.locked&&o.staticBoard==null&&
  !deviceOnlyRoot(o)&&!resolved(o).hidden&&contourStrokeModel(o,true)?o:null
}
const contourStrokeCanWrite=o=>scope==='all'&&!!o&&(!!o.contourStroke||[0,1,2].every(d=>contourStrokePlacement(rawResolved(o,d))));
const contourStrokeKey=o=>JSON.stringify([doc.id,pg().id,o.id,dev,scope,rev]);
function contourStrokeAddItem(){
 const o=contourStrokeSubject();if(!o||o.contourStroke||!contourStrokeCanWrite(o))return '';
 return '<hr>'+menu('addContourStroke','pen-tool','轮廓描边','沿曲线居中 · 各屏共用')
}
function contourStrokeControls(v){
 const o=contourStrokeSubject();if(!o||v.id!==o.id||!contourStrokeValid(o.contourStroke))return '';
 const s=o.contourStroke,disabled=contourStrokeCanWrite(o)?'':' disabled';
 const status=scope!=='all'?'请切到「所有屏幕」修改。':[...(groupMaskLabRulesFor(pg())?.values()||[])].some(r=>r.active&&r.source===o.id)?'用作蒙版时只取轮廓几何，关闭裁切可查看源描边。':
 !contourStrokePlacement(v)?'当前构图不显示轮廓描边；恢复「完整显示」、居中且不旋转后可见。':'沿外边和孔边居中，和矩形框描边独立。';
 const paint=B('colorContourStroke','','<span style="background:'+esc(s.color)+'"></span> 颜色','fxColor','轮廓描边颜色',disabled);
 const width='<label class="field"><span>粗细 px</span><input type="number" aria-label="轮廓描边粗细 px" min="0.5" max="30" step="0.1" value="'+s.width+'" data-contour-width="'+esc(contourStrokeKey(o))+'"'+disabled+'></label>';
 return group('轮廓描边',pair(paint,width)+'<small class="dim">'+status+'</small>',ico('toggleContourStroke',s.enabled?'eye':'eye-off',s.enabled?'停用轮廓描边':'启用轮廓描边','',disabled))
}
let contourStrokeDraft=null,contourStrokeFork=null;
function contourStrokeMarkup(v,d,live){
 if(!hasContourStrokeSchema(doc)||!contourStrokePlacement(v)||!contourStrokeValid(v.contourStroke)||!v.contourStroke.enabled)return '';
 const model=contourStrokeModel(v);if(!model)return '';
 const b=compoundEditingBox(v,{authority:'compound',template:model}),s=v.contourStroke;
 const f=n=>n.toFixed(6);
 const ink=live&&d===dev&&contourStrokeDraft?.id===v.id&&contourStrokeDraft.valid()?contourStrokeDraft.color:s.color;
 // Keep decimals fixed before responsiveUnits converts px. Scientific
 // notation from contain roundoff must not become a truncated CSS value.
 const position='position:absolute;pointer-events:none;overflow:visible;left:'+f(b.x-v.x)+'px;top:'+f(b.y-v.y)+'px;width:'+f(b.w)+'px;height:'+f(b.h)+'px;';
 return '<svg class="wcContourStroke" aria-hidden="true" viewBox="0 0 1000 1000" preserveAspectRatio="none" style="'+position+'"><path d="'+expandedContourD(model.paths[0].data)+'" fill="none" stroke="'+ink+'" stroke-linejoin="round" vector-effect="non-scaling-stroke" style="stroke-width:'+f(s.width)+'px"/></svg>'
}
function contourStrokeFocus(action){
 $('#right [data-a="'+action+'"],.pro.floating [data-a="'+action+'"]')?.focus({preventScroll:true})
}
function contourStrokeColor(o,el){
 const picker=globalThis.openBasePaint;if(!picker||!el?.isConnected)return;
 const owner=doc,page=pg(),key=contourStrokeKey(o),initial=o.contourStroke.color;
 const valid=()=>doc===owner&&pg()===page&&contourStrokeCanWrite(o)&&contourStrokeSubject()===o&&contourStrokeKey(o)===key;
 const focusTarget=()=>doc===owner&&pg()===page&&one()===o?$('[data-a=colorContourStroke]'):null;
 const job={id:o.id,valid,color:initial};
 const clear=()=>{if(contourStrokeDraft===job){contourStrokeDraft=null;return true}return false};
 let opened=false;
 picker({color:initial,hexDigits:6,alphaEnabled:false,title:'轮廓描边 · 颜色',subject:itemName(o),focusTarget,
  workspace:()=>paintWorkspaceArea(focusTarget()?.closest('#right')),
  preview:({hex})=>{hex=String(hex).toLowerCase();if(!opened||!valid()||!/^#[0-9a-f]{6}$/.test(hex))return;job.color=hex;contourStrokeDraft=job;paint()},
  cancel:()=>{if(clear()&&valid())paint()},
  apply:({hex})=>queueMicrotask(()=>{const had=clear();hex=String(hex).toLowerCase();
   if(!valid()||!/^#[0-9a-f]{6}$/.test(hex)||hex===initial){if(had&&valid())paint();return}
   change(()=>{o.contourStroke={...o.contourStroke,color:hex}})
  })});
 opened=true
}
function contourStrokeSetMaterial(project,p,o,key){
 const model=contourStrokeModel(o,true);if(!model)throw Error('不再是可编辑的单件双轮廓');
 if(!o.svgCompound){
  o.svgCompound=clone(model);o.source=compoundSvgSource(o.svgCompound);
  const previous=doc;
  try{doc=project;stampCompoundSvgSchema(model)}finally{doc=previous}
 }
 if(key)o.contourStroke={...contourStrokeSeed};
}
function contourStrokeOfferCopy(o){
 if(drafts.size||editing||pathEditing)return notice('请先完成当前文字或路径编辑。');
 const owner=doc,page=pg(),key=contourStrokeKey(o),name=doc.name.slice(0,42)+' · 轮廓描边副本';
 const job=contourStrokeFork={pending:false};
 const same=()=>contourStrokeFork===job&&doc===owner&&pg()===page&&contourStrokeSubject()===o&&contourStrokeCanWrite(o)&&contourStrokeKey(o)===key&&!drafts.size&&!editing&&!pathEditing;
 const message=doc.time?'轮廓描边需要新版工程。旧稿仍留在本机项目。':'轮廓描边需要新版工程。会保留当前编辑并打开独立副本。';
 dialog(dialogHead('启用轮廓描边')+'<form class="prompt contourStrokeFork"><p>'+message+'</p><strong>'+esc(name)+'</strong><p role="status" hidden></p><footer>'+B('cancel','','取消')+
 '<button type="submit" class="primary">在副本中启用</button></footer></form>');
 const form=$('form.contourStrokeFork',modal),submit=$('[type=submit]',form),status=$('[role=status]',form);
 $('[data-a=cancel]',form)?.focus({preventScroll:true});
 form.onsubmit=async e=>{
  e.preventDefault();if(contourStrokeFork!==job||job.pending)return;
  if(!same()){status.hidden=false;status.textContent='编辑位置已变化。请取消后重新选择。';submit.disabled=true;return}
  const buttons=$$('button',modal);buttons.forEach(b=>b.disabled=true);
  job.pending=true;form.setAttribute('aria-busy','true');status.hidden=false;status.textContent='正在保存独立的轮廓描边副本…';
  let before,copy;
  try{
   before=snapshot();
   before.doc.id=id();before.doc.name=name;before.doc.time=Date.now();delete before.doc.template;
   before.doc.contourStrokeBase=visualRootSchema(before.doc);writeVisualRootSchema(before.doc,contourStrokeSchema);
   copy=clone(before.doc);const p=copy.pages[before.pi],source=p.layers.find(a=>a.id===o.id);
   contourStrokeSetMaterial(copy,p,source,true);validate(copy);
   if(new Blob([JSON.stringify(copy)]).size>80000000)throw Error('Project exceeds WCP size');
   await storage('add',copy)
  }catch{
   job.pending=false;form.removeAttribute('aria-busy');buttons.forEach(b=>b.disabled=false);
   status.textContent='未能创建副本。原稿没有改动，可以重试或取消。';submit.focus({preventScroll:true});return
  }
  if(!same()){contourStrokeFork=null;if(modal.open)modal.close();notice('轮廓描边副本已保存在本机项目，原稿没有改动。');return}
  contourStrokeFork=null;modal.close();
  recoverySession=null;doc=copy;beginRecovery(copy);clearPointTypeRun();past=[before];future=[];rev=++savedRev;dirty=false;render();
  contourStrokeFocus('colorContourStroke');notice('已打开轮廓描边副本。旧稿保持原样。')
 }
}
modal.addEventListener('cancel',e=>{if(contourStrokeFork?.pending)e.preventDefault()});
modal.addEventListener('close',()=>{if(!modal.open&&!contourStrokeFork?.pending)contourStrokeFork=null});
function contourStrokeInMemberState(o){
 if(drafts.size||editing||pathEditing)return notice('请先完成当前文字或路径编辑。');
 const project=doc,p=pg(),base=visualProjectSchema(project);
 const apply=(target,page,layer)=>{
  target.contourStrokeBase=base;writeVisualProjectSchema(target,contourStrokeSchema);
  contourStrokeSetMaterial(target,page,layer,true)
 };
 try{
  validate(project);const trial=clone(project),page=trial.pages[pi];
  apply(trial,page,page.layers.find(x=>x.id===o.id));validate(trial)
 }catch{return notice('当前工程不能安全启用轮廓描边，未改动。')}
 change(()=>apply(project,p,o));contourStrokeFocus('colorContourStroke')
}
function contourStrokeAction(a,el){
 if(!['addContourStroke','toggleContourStroke','colorContourStroke'].includes(a))return false;
 const o=contourStrokeSubject();if(!contourStrokeCanWrite(o))return true;
 if(a==='addContourStroke'){
  if(o.contourStroke)return true;
  if(!hasContourStrokeSchema(doc)){if(hasGroupMemberStateSchema(doc)||hasGroupShadowSchema(doc))contourStrokeInMemberState(o);else contourStrokeOfferCopy(o);return true}
  if(pathEditing||drafts.size)return notice('请先完成当前文字或路径编辑。'),true;
  change(()=>contourStrokeSetMaterial(doc,pg(),o,true));contourStrokeFocus('colorContourStroke');return true
 }
 if(!contourStrokeValid(o.contourStroke))return true;
 if(a==='colorContourStroke')contourStrokeColor(o,el);
 else{change(()=>{o.contourStroke={...o.contourStroke,enabled:!o.contourStroke.enabled}});contourStrokeFocus('toggleContourStroke')}
 return true
}
function contourStrokeCommitWidth(input,fromKey=false){
 const o=contourStrokeSubject(),s=o?.contourStroke,text=input.value.trim();
 if(!contourStrokeCanWrite(o)||!s||contourStrokeKey(o)!==input.dataset.contourWidth||!text||!Number.isFinite(+text)||+text<.5||+text>30){
  input.value=input.defaultValue;return
 }
 const width=Math.round(+text*10)/10;if(width===s.width)return;
 change(()=>{o.contourStroke={...s,width}});
 if(fromKey)$('[data-contour-width]')?.focus({preventScroll:true})
}
document.addEventListener('change',e=>{if(e.target.matches('input[data-contour-width]'))contourStrokeCommitWidth(e.target)});
document.addEventListener('keydown',e=>{
 if(!e.target.matches('input[data-contour-width]')||!['Enter','Escape'].includes(e.key)||e.isComposing)return;
 e.preventDefault();e.stopPropagation();const input=e.target;
 if(e.key==='Escape'){input.value=input.defaultValue;input.blur();return}
 contourStrokeCommitWidth(input,true)
});
function contourStrokeWebsiteCheck(p,d,w){
 if(hasContourStrokeSchema(doc)&&p.layers.some(o=>o.contourStroke?.enabled)&&(d>2||w!==width(d)))
  throw Error('未生成网站 ZIP：「'+p.name+'」的轮廓描边暂不支持混合断点或自定义宽度。请保留工程并使用标准版式。')
}
