'use strict';
// The display transaction below borrows E8-R interaction-model.js (7823cd6):
// scoped hidden flag, narrowly-owned CSS fallback and precise restoration.
// Webcraft uses fixed same-board node keys, not imported CSS selectors.
function waveVisibility(art,source){
 const dismiss=source.dataset.wcVisibilityClose,closing=dismiss!==undefined,targetButton=closing?source:null;
 if(closing){
  if(!/^[1-9]\d{0,4}$/.test(dismiss))return false;
  source=art.querySelector('[data-wc-visibility-open="'+dismiss+'"]');
  if(!source||source.getAttribute('aria-expanded')!=='true')return false
 }
 const key=source.dataset.wcVisibilityNext;
 if(!/^[1-9]\d{0,4}(?:,[1-9]\d{0,4}){0,7}$/.test(key||''))return false;
 const keys=key.split(','),flag='data-wc-visibility-hidden';
 if(new Set(keys).size!==keys.length)return false;
 const first=source.dataset.wcVisibilityFirst,alternate=first!==undefined;
 const initial=alternate?first.split(','):[];
 if(alternate&&(!initial.length||initial.length>=keys.length||new Set(initial).size!==initial.length||initial.some(k=>!keys.includes(k))))return false;
 const targets=keys.map(k=>art.querySelector('[data-wc-visibility-layer="'+k+'"]'));
 if(targets.some(t=>!t||t===source||source.contains(t)||t.contains(source)||t.closest('a[href],[data-jump]')))return false;
 if(closing&&!targets.includes(targetButton))return false;
 const flagState=alternate?/* state-label:start */source.hasAttribute('data-wc-visibility-action-state')?'data-wc-visibility-action-state':/* state-label:end */'aria-pressed':'aria-expanded';
 const paired=!alternate&&source.hasAttribute('data-wc-visibility-open');
 const show=paired?!closing:source.getAttribute(flagState)!=='true';
 if(paired&&show&&source.getAttribute(flagState)==='true')return true;
 for(const [i,t] of targets.entries()){
  const visible=alternate?(show!==initial.includes(keys[i])):show;
  if(!visible){
   t.toggleAttribute('hidden',true);t.setAttribute(flag,'true');
   if(getComputedStyle(t).display!=='none'){
    const prior=[t.getAttribute('style'),t.style.getPropertyValue('display'),t.style.getPropertyPriority('display')];
    t.style.setProperty('display','none','important');
    t.wcOwnedDisplay=[...prior,t.getAttribute('style')];
   }
  }else{
   t.toggleAttribute('hidden',false);t.removeAttribute(flag);const prior=t.wcOwnedDisplay;
   if(prior){
    if(t.getAttribute('style')===prior[3]){if(prior[0]===null)t.removeAttribute('style');else t.setAttribute('style',prior[0])}
    else if(t.style.getPropertyValue('display')==='none'&&t.style.getPropertyPriority('display')==='important'){
     if(prior[1])t.style.setProperty('display',prior[1],prior[2]);else t.style.removeProperty('display')
    }
    delete t.wcOwnedDisplay
   }
  }
 }
 source.setAttribute(flagState,String(show));/* state-label:start */if(flagState==='data-wc-visibility-action-state'){const label=source.querySelector('[data-wc-action-label-text]');if(label)label.textContent=show?source.dataset.wcAfterActionLabel:source.dataset.wcFirstActionLabel}/* state-label:end */if(closing)source.focus();return true
}
// Semantic state presses are momentary, not the persisted toggle value.
const inkStates={over:'指针悬停',down:'按住时',key:'键盘聚焦'};
function validStateInks(m){return m&&typeof m==='object'&&!Array.isArray(m)&&Object.keys(m).length>0&&Object.entries(m).every(([k,v])=>Object.hasOwn(inkStates,k)&&typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v))}
function plainVisitorInk(v){return !!v&&v.kind==='text'&&/^#[0-9a-f]{6}$/i.test(v.color)&&Number(v.opacity)>0&&!paintList(v).some(k=>k.enabled&&k.target==='glyph')}
function canChooseInk(o){return (scope==='all'?[0,1,2,...(canExportCustom()?[3]:[])]:[dev]).every(d=>plainVisitorInk(resolved(o,d,width(d))))}
const visitorInkCss='@media(hover:hover){.object[data-wc-ink~="over"]:hover{color:var(--wc-ink-over)!important}}.object[data-wc-ink~="key"]:focus-visible{color:var(--wc-ink-key)!important}.object[data-wc-ink~="down"]:active{color:var(--wc-ink-down)!important}';
document.head.insertAdjacentHTML('beforeend','<style>'+visitorInkCss+'</style>');
function visitorInkMarkup(v,rule=v.visitorToggle){const m=rule?.stateInks;if(!validStateInks(m)||!plainVisitorInk(v))return null;
 return {attrs:'data-wc-ink="'+Object.keys(m).join(' ')+'" ',style:Object.entries(m).map(([k,c])=>'--wc-ink-'+k+':'+c+';').join('')}}
// Work on an existing authored rule in place. Inheriting that rule is not a reason to create a device copy.
function inkSlot(o){
 if(scope==='device'&&Object.hasOwn(o.variants?.[dev]||{},'visitorToggle'))
  return {device:dev,rule:o.variants[dev].visitorToggle};
 return {device:null,rule:o.visitorToggle}
}
function inkScope(slot){return slot.device===null?'共用 · 未单设的屏幕沿用':deviceNames[slot.device]+' · 仅本屏幕'}
function inkCanEdit(o,slot){return !!slot.rule&&validVisitorVisibility(slot.rule)&&canConfigureVisibility(o)&&
 (slot.device===null?[0,1,2,...(canExportCustom()?[3]:[])]:[slot.device]).every(d=>plainVisitorInk(resolved(o,d,width(d))))}
function currentInk(j,o){return j?.inkKey&&plainVisitorInk(resolved(o))?(j.stateInks[j.inkKey]||resolved(o).color):null}
function inkGrid(o,m,where){
 const c=resolved(o).color;
 return '<div class="visitorInk"><div class="visitorInkTitle"><strong>操作时的字色</strong><small>'+esc(where)+'</small></div>'+
 '<div class="visitorInkGrid" role="group" aria-label="操作时的字色">'+Object.entries(inkStates).map(([k,title])=>{
 const color=m[k],hint=color||'原色';
 return '<button type="button" class="visitorInkCell" data-a="inkPick:'+k+'" title="'+esc(title+' · '+hint)+'" aria-label="'+esc(title+' · '+hint)+'"><span>'+esc(title.replace('指针','').replace('聚焦','焦点'))+'</span><span class="visitorInkSample"><i style="background:'+esc(color||c)+'"></i>'+esc(hint)+'</span></button>'
 }).join('')+'</div></div>'
}
function inkOnlyActions(j){
 const different=!sameField(j.stateInks,j.inkSlot.rule.stateInks||{}),text=j.inkSlot.device===null?'应用共用字色':'应用本屏字色';
 return pair(B('visibilityCancel','','取消','quiet'),B('visibilityApply','',text,'primary',text,different?'':'disabled'))
}
function inkButton(key){return $('[data-a="inkPick:'+key+'"]')}
function inkCommand(a,key){
 if(a!=='inkPick'||!Object.hasOwn(inkStates,key))return false;
 const o=one();if(!o)return true;
 const j=currentVisibilityDraft(o),slot=j?.inkSlot||inkSlot(o);
 if(j&&!j.inkOnly?!j.inkTargetEditable:!inkCanEdit(o,slot))return true;
 const d=doc,p=pg(),device=dev,follows=scope,board=$('#board [data-obj="'+o.id+'"]'),before=board?.style.color,original=resolved(o).color;
 const active=()=>doc===d&&pg()===p&&dev===device&&scope===follows&&one()===o&&currentVisibilityDraft(one())===j;
 const m=j?.stateInks||slot.rule?.stateInks||{},initial=m[key]||original;
 globalThis.openBasePaint({color:initial,alphaEnabled:false,hexDigits:6,rememberRecent:false,clearLabel:'沿用原字色',
 title:(slot.device===null?'共用 · ':'')+inkStates[key]+'字色',subject:itemName(o),
 focusTarget:()=>doc===d&&pg()===p&&dev===device&&scope===follows&&one()===o?inkButton(key):null,
 preview:({hex})=>{if(active()&&board?.isConnected&&paperHex(hex))board.style.color=hex},
 cancel:()=>{if(active()&&board?.isConnected)board.style.color=before},
 apply:({hex,clear})=>{
  if(!active()||!clear&&!paperHex(hex))return;
  if(!j&&(clear?!Object.hasOwn(m,key):m[key]===hex.toLowerCase())){if(board?.isConnected)board.style.color=before;return}
  const next=j||{doc,page:pg(),dev,scope,id:o.id,inkOnly:true,inkSlot:slot,stateInks:{...m}};
  if(clear)delete next.stateInks[key];else next.stateInks[key]=hex.toLowerCase();
  next.inkKey=key;visibilityDraft=next;render();
  // The picker closes after apply() returns. Restore only to the still-current swatch.
  queueMicrotask(()=>{if(currentVisibilityDraft(one())===next)inkButton(key)?.focus({preventScroll:true})});
 }});return true
}
const visibilityCss='[data-wc-visibility-hidden]{display:none!important}[data-wc-visibility-next]{cursor:pointer}[data-wc-visibility-next]:focus-visible{outline:3px solid currentColor;outline-offset:3px;box-shadow:0 0 0 2px white}';
const visitorCompactCss='[data-wc-compact][aria-expanded="true"] [data-wc-collapsed-text],[data-wc-compact][aria-expanded="false"] [data-wc-expanded-text]{display:none!important}';
const validExpandedLabel=v=>typeof v==='string'&&v.length>0&&v.length<=40&&v===v.trim()&&!/[\u0000-\u001f\u007f]/.test(v);
const editExpandedLabel=v=>String(v).trim().slice(0,40)||'收起';
// Keep the exact legacy website interpreter when it did not opt in.
// Only the optional action-label branches are omitted from its serialization.
const visibilityRuntimeSource=labels=>waveVisibility.toString().replace(labels?/\/\* state-label:(?:start|end) \*\//g:/\/\* state-label:start \*\/[\s\S]*?\/\* state-label:end \*\//g,'');
const validActionLabels=v=>Array.isArray(v)&&v.length===2&&v.every(validExpandedLabel);
const visitorDismissCss='[data-wc-visibility-close]{cursor:pointer}[data-wc-visibility-close]:focus-visible{outline:3px solid currentColor;outline-offset:3px;box-shadow:0 0 0 2px white}';
document.head.insertAdjacentHTML('beforeend','<style>'+visibilityCss+visitorDismissCss+visitorCompactCss+'</style>');
function validVisitorVisibility(v){
 const key=/^[a-z0-9-]{1,80}$/i;
 return v===null||!!(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>k==='targets'||k==='initial'||k==='first'||k==='stateInks'||k==='closer'||k==='expandedLabel'||k==='actionLabels')&&(!Object.hasOwn(v,'stateInks')||validStateInks(v.stateInks))&&Array.isArray(v.targets)&&
  v.targets.length>0&&v.targets.length<=8&&new Set(v.targets).size===v.targets.length&&v.targets.every(k=>typeof k==='string'&&key.test(k)&&!['constructor','prototype'].includes(k.toLowerCase()))&&
  (!Object.hasOwn(v,'expandedLabel')||!Object.hasOwn(v,'first')&&validExpandedLabel(v.expandedLabel))&&
  (!Object.hasOwn(v,'actionLabels')||Object.hasOwn(v,'first')&&validActionLabels(v.actionLabels))&&
  (!Object.hasOwn(v,'closer')||!Object.hasOwn(v,'first')&&v.targets.length>=2&&v.targets.includes(v.closer))&&
  ['shown','hidden'].includes(v.initial)&&(!Object.hasOwn(v,'first')||v.initial==='hidden'&&Array.isArray(v.first)&&v.first.length>0&&
   v.first.length<v.targets.length&&new Set(v.first).size===v.first.length&&v.first.every(k=>v.targets.includes(k))))
}
function freeVisibilityFrame(o,p,d,w){
 const parent=(p.layers||[]).find(f=>f.id===o.parent);
 if(!parent||parent.kind!=='frame'||parent.parent||parent.desktopPart||!onStaticBoard(parent,d))return null;
 const frame=resolved(parent,d,w);
 if(frame.hidden||frame.opacity<=0||frame.link!=null||frame.flow||frame.frameAxis||frame.motion||frame.tapMotion||
    frame.visitorToggle||frame.hitOwner||frame.clipPathRef||frame.mask&&frame.mask!=='none')return null;
 return parent
}
function ordinaryVisibilityFrame(o,p,d,w){
 const parent=freeVisibilityFrame(o,p,d,w);return parent&&!parent.part?parent:null
}
// Original member keys are shared identities, never DOM/object IDs. Resolve each endpoint
// only under the current physical root. This pilot deliberately stops at the original page.
function linkedVisibilityFrame(o,p,d,w){
 const parent=freeVisibilityFrame(o,p,d,w),key=parent?.part;
 if(!key||!o.part||o.desktopPart||doc.parts?.[key]?.root!==key||doc.parts[o.part]?.root!==key)return null;
 const tree=doc.parts[key].tree;if(!Array.isArray(tree)||tree.length<2)return null;
 const root=tree.find(m=>m.part===key&&!m.parent);
 if(!root||root.kind!=='frame'||p.layers.filter(n=>n.id===root.id&&n.part===key&&!n.parent).length!==1||
    tree.some(m=>m!==root&&(m.parent!==root.id||doc.parts[m.part]?.root!==key)))return null;
 return {parent,tree,root,key}
}
function linkedVisibilityRule(o,p,d,w){
 const record=doc.parts?.[doc.parts?.[o.part]?.root];
 if(!Array.isArray(record?.tree))return null;
 const original=record.tree.find(m=>m?.part===o.part),variant=original?.variants?.[d];
 const m=Object.hasOwn(variant||{},'visitorToggle')?variant.visitorToggle:original?.visitorToggle;
 if(!o.parent||!original||!m||!validVisitorVisibility(m))return null;
 const context=linkedVisibilityFrame(o,p,d,w);if(!context)return null;
 const {parent,tree,root,key}=context,source=new Map(),types=new Set();
 if(original.parent!==root.id||original.kind!==o.kind)return null;
 for(const m of tree){
  if(source.has(m.id)||types.has(m.part))return null;
  source.set(m.id,m);types.add(m.part)
 }
 const physical=new Map();
 for(const n of p.layers){
  if(n.parent!==parent.id||!n.part||doc.parts[n.part]?.root!==key)continue;
  if(physical.has(n.part))return null;physical.set(n.part,n)
 }
 if(physical.get(o.part)!==o)return null;
 const map=id=>{
  const from=source.get(id),to=from&&physical.get(from.part);
  return from?.parent===root.id&&to?.kind===from.kind?to.id:null
 };
 const rule={...m,targets:m.targets.map(map),...(m.first?{first:m.first.map(map)}:{}),...(m.closer?{closer:map(m.closer)}:{})};
 return validVisitorVisibility(rule)?rule:null
}
const sameVisibilityFrame=(a,b)=>(a?.parent||null)===(b?.parent||null);
function sceneVisibilitySpot(o,v,p,d,actualWidth=width(d)){
 const w=width(d),h=heightFor(p,d,actualWidth);
 return (!o.part?(!o.parent||ordinaryVisibilityFrame(o,p,d,actualWidth)):linkedVisibilityFrame(o,p,d,actualWidth))&&!o.desktopPart&&!v.hidden&&v.link==null&&!v.hitOwner&&v.w>0&&v.h>0&&
  Math.min(v.x+v.w,w)-Math.max(v.x,0)>v.w*.5&&Math.min(v.y+v.h,h)-Math.max(v.y,0)>v.h*.5
}
function visibilitySubject(o,v,p,d,w){return !!o&&['text','rect','circle','image'].includes(v.kind)&&!v.motion&&!v.tapMotion&&sceneVisibilitySpot(o,v,p,d,w)}
// The renderer still owns the same alpha/runtime transaction. Admit only
// standalone graphical leaves, not structural frames or mask-guide paths.
function graphicVisibilityLocks(layers,d,w){
 const ids=new Set();
 for(const o of layers){
  if(o.clipPathRef?.id)ids.add(o.clipPathRef.id);
  const v=resolved(o,d,w);if(v.tapMotion?.target)ids.add(v.tapMotion.target)
 }
 return ids
}
function visibilityTarget(o,v,p,d,w,graphicLocks){
 if(!o||v.motion||v.tapMotion||v.visitorToggle||!sceneVisibilitySpot(o,v,p,d,w))return false;
 if(v.kind==='text')return true;
 if(!['rect','circle','image','path'].includes(v.kind)||graphicLocks.has(o.id)||v.clipPathRef||
    v.mask&&v.mask!=='none'||!(v.opacity>0))return false;
 return v.kind!=='path'||!!o.pathData&&hasPathClosure(o.pathData)
}
function visibleGroups(p,d,spots,w=width(d),trial=null){
 const rules=[],owners=new Map(),locks=graphicVisibilityLocks([...spots.values()].map(t=>t.o),d,w);
 for(const {o} of spots.values()){
  const v=resolved(o,d,w),m=o.part?linkedVisibilityRule(o,p,d,w):trial?.id===o.id?trial.rule:v.visitorToggle;
  if(!m||!validVisitorVisibility(m)||!visibilitySubject(o,v,p,d,w))continue;
  const to=m.targets.map(k=>spots.get(k));
  if(to.some(t=>!t||t.o===o||!sameVisibilityFrame(o,t.o)||desktopRoot(o,p)!==desktopRoot(t.o,p)||!visibilityTarget(t.o,resolved(t.o,d,w),p,d,w,locks)))continue;
  const closer=m.closer&&spots.get(m.closer);
  if(closer&&!visibilitySubject(closer.o,resolved(closer.o,d,w),p,d,w))continue;
  const compact=m.expandedLabel&&plainVisitorInk(v)?m.expandedLabel:null;
  const actionLabels=m.actionLabels&&visitorActionLabelSubject(o,v)?m.actionLabels:null;
  rules.push({o,rule:m,targets:to,initial:m.initial,first:m.first,closer,compact,actionLabels,openerKey:spots.get(o.id).key});for(const t of to)owners.set(t.key,(owners.get(t.key)||0)+1)
 }
 const sources=new Map(),targets=new Map();
 for(const g of rules){
  if(g.targets.some(t=>owners.get(t.key)!==1))continue;
  sources.set(g.o.id,g);for(const t of g.targets){
   const retained=t===g.closer&&g.compact;
   targets.set(t.o.id,{key:t.key,initial:retained?'hidden':g.first?(g.first.includes(t.o.id)?'shown':'hidden'):g.initial,...(t===g.closer&&!retained?{closer:g.openerKey}:{})})
  }
 }
 return {sources,targets}
}
function visibilityAttrs(o,d,plan){
 const t=plan?.targets.get(o.id),s=plan?.sources.get(o.id),id=k=>'wc-visibility-'+d+'-'+k;
 if(t)return 'id="'+id(t.key)+'" data-wc-visibility-layer="'+t.key+'" '+(t.closer?'data-wc-visibility-close="'+t.closer+'" ':'')+(t.initial==='hidden'?'hidden data-wc-visibility-hidden ':'');
 if(s){
  const inPlay=s.compact?s.targets.filter(t=>t!==s.closer):s.targets;
  const base='data-wc-visibility-next="'+inPlay.map(t=>t.key).join(',')+'" aria-controls="'+inPlay.map(t=>id(t.key)).join(' ')+'" '+(s.compact?'data-wc-compact ':'');
  const state=s.actionLabels?'data-wc-visibility-action-state="false" data-wc-first-action-label="'+esc(s.actionLabels[0])+'" data-wc-after-action-label="'+esc(s.actionLabels[1])+'" ':'aria-pressed="false" ';
  return base+(s.closer&&!s.compact?'data-wc-visibility-open="'+s.openerKey+'" ':'')+(s.first?'data-wc-visibility-first="'+s.targets.filter(t=>s.first.includes(t.o.id)).map(t=>t.key).join(',')+'" '+state:'aria-expanded="'+(s.initial==='shown')+'" ')
 }
 return ''
}
let visibilityDraft=null;
function currentVisibilityDraft(o){
 const j=visibilityDraft;
 return j&&doc===j.doc&&pg()===j.page&&j.dev===dev&&j.scope===scope&&j.id===o?.id?j:null
}
function sharedPlateActionReadOnly(o){
 const r=doc?.plateLayout;
 return scope==='device'&&!!o&&plateTwoStateRule(r)&&r.page===pg()?.id&&r.trigger===o.id&&!!o.visitorToggle?.first;
}
function sharedPlateActionScopeControl(){
 return '<div class="workShellVisitorLink" data-plate-visibility-scope><small role="status">'+
  esc('共用交互 · 仅'+deviceNames[dev]+'只读')+'<br>选「所有屏幕」后编辑。</small>'+
  B('sharedPlateActionScope','layers','打开修改范围','quiet','打开顶部修改范围，不会自动切换')+'</div>';
}
function canConfigureVisibility(o=one()){return !!o&&!o.part&&tapEditing(o)&&!separateBoards()&&!sharedPlateActionReadOnly(o)&&visibilitySubject(o,resolved(o),pg(),dev)}
function visibilityChoices(o){
 const p=pg(),boards=scope==='all'?[0,1,2,...(canExportCustom()?[3]:[])]:[dev];
 const limits=new Map();
 for(const d of boards){composePage(p,d);const layers=boardScene(p,d);limits.set(d,{members:new Set(layers),locks:graphicVisibilityLocks(layers,d,width(d))})}
 const matches=sceneItems().filter(t=>t!==o&&sameVisibilityFrame(o,t)&&boards.every(d=>limits.get(d).members.has(t)&&visibilitySubject(o,resolved(o,d),p,d)&&visibilityTarget(t,resolved(t,d),p,d,width(d),limits.get(d).locks)&&
   !p.layers.some(other=>other!==o&&resolved(other,d).visitorToggle?.targets?.includes(t.id))));
 return matches
}
// A screen can override the common rule (including a deliberate null).
// Compare/edit the slot chosen by the command, not the painted device value.
function visibilityDestination(o){return scope==='all'?o?.visitorToggle:resolved(o).visitorToggle}
function canRemoveVisibility(o){return !!visibilityDestination(o)}
function visibilityScopeNote(o){
 if(scope!=='all')return '';
 const q=o.variants?.[dev];
 if(Object.hasOwn(q||{},'visitorToggle')){
  return deviceNames[dev]+(q.visitorToggle?'仍使用本屏单独设置。':'已单独停用，仍保持停用。')
 }
 return '未单独设置的屏幕会继承。'
}
function compactMasterMember(o,original=partEdit){
 if(!original||original.context.dev!==2||original.context.scope!=='device'||!o||!plainVisitorInk(o))return null;
 const project=original.context.doc,page=project.pages[original.context.pi],key=original.key;
 if(!validPhoneSource(project,page,key))return null;
 const member=project.parts[key].tree.find(n=>n.id===o.id),rule=member?.variants?.[2]?.visitorToggle;
 if(member?.parent!==original.root||!rule?.closer||!validVisitorVisibility(rule))return null;
 return rule
}
function expandedLabelControls(label,master=false,hasCloser=false){
 const suffix=master?'master':'layer';
 return '<label class="toggleStart"><input type="checkbox" data-visitor-compact-'+suffix+' '+(label?'checked':'')+'> 在原处收起</label>'+
 (label?'<label class="toggleStart visitorCloseChoice">展开时文字 <input type="text" maxlength="40" data-visitor-expanded-'+suffix+' value="'+esc(label)+'"></label>':'')+
 (label&&hasCloser?'<small class="hint">另设的收起层仍保留，访客只见同一个入口。</small>':'')
}
function compactMasterControls(o,rule){
 const map=partEdit.compactLabels,selected=map?.has(o.id)?map.get(o.id):rule.expandedLabel||'';
 return div('toggleSettings','<strong>手机 · 关联原版</strong>'+expandedLabelControls(selected,true,true)+
  '<small class="hint">应用原版后，同页实例沿用此开合方式，原文案与位置不变。</small>')
}
// Only the opted-in label is an authored master value. Do not copy a graph or physical IDs back.
function commitMasterCompact(key,labels){
 const tree=doc.parts?.[key]?.tree;
 for(const [id,label] of labels){
  const member=Array.isArray(tree)?tree.find(n=>n.id===id):null,base=member?.variants?.[2]?.visitorToggle;
  if(!base?.closer||!validVisitorVisibility(base)||label&&!validExpandedLabel(label))throw Error('原版开合方式已变化，未写入');
  const next={...base};if(label)next.expandedLabel=label;else delete next.expandedLabel;
  member.variants[2].visitorToggle=next
 }
}
function visitorActionLabelSubject(o,v){
 return !!o&&!o.part&&!o.parent&&plainVisitorInk(v)&&v.link==null&&!v.rotation&&!v.shadow&&!v.stroke&&
  !paintList(v).some(k=>k.enabled);
}
function visitorActionLabelReady(p){
 return [plateSchema,'webcraft-study-1'].includes(doc.schema)&&!responsiveTreeOnPage(p)&&!treeSideTargetActive(p)&&!orderedUnitsOnPage(p);
}
function offerVisitorActionLabels(o){
 return !!o&&visitorActionLabelReady(pg())&&!(doc.plateLayout?.page===pg().id&&scope!=='all')&&visitorActionLabelSubject(o,resolved(o));
}
let visitorActionRuler;
function visitorActionLabelFits(v,text){
 if(![v.w,v.h,v.size,v.lh].every(Number.isFinite)||v.w<=0||v.h<=0)return false;
 if(!visitorActionRuler){
  visitorActionRuler=document.createElement('span');visitorActionRuler.setAttribute('aria-hidden','true');
  document.body.append(visitorActionRuler);
 }
 visitorActionRuler.style.cssText=styleOf(v)+'position:fixed;visibility:hidden;pointer-events:none;left:0;top:0;transform:none;display:block;width:max-content;height:auto;white-space:pre;';
 visitorActionRuler.textContent=text;
 const b=visitorActionRuler.getBoundingClientRect(),ok=b.width<=v.w+.005&&b.height<=v.h+.005;
 visitorActionRuler.textContent='';return ok;
}
function actionLabelViews(p){
 const views=websiteScenes(p).map(({d,w})=>[d,w]);
 if(plateTwoStateRule(doc.plateLayout)&&doc.plateLayout.page===p.id)views.push([2,320],[2,480]);
 return views;
}
function visitorActionLabelProblem(p,o,d,w,trial){
 composePage(p,d,undefined,w);
 try{
  if(!boardScene(p,d,w).includes(o))return '';
  const v=resolved(o,d,w),rule=trial?.rule||v.visitorToggle;
  if(!rule?.actionLabels)return '';
  const where=p.name+' · '+itemName(o)+' · '+deviceNames[d]+' '+w+' px：';
  if(!visitorActionLabelReady(p)||!visitorActionLabelSubject(o,v)||!tapPlan(p,d,w,trial).visibility.sources.get(o.id)?.actionLabels)
   return where+'当前画面不能保留这组动作文字与切换关系。';
  const bad=rule.actionLabels.find(text=>!visitorActionLabelFits(v,text));
  return bad?where+'「'+bad+'」在现有入口放不下。请缩短文字或自行调整入口。':'';
 }finally{if(w!==width(d))composePage(p,d)}
}
function visitorActionLabelsOutputProblem(){
 for(const p of doc.pages)for(const o of p.layers){
  if(![o,...Object.values(o.variants||{})].some(v=>v.visitorToggle?.actionLabels))continue;
  for(const [d,w] of actionLabelViews(p)){const bad=visitorActionLabelProblem(p,o,d,w);if(bad)return bad}
 }
 return '';
}
function visitorActionLabelsDraftProblem(o,j,v){
 if(!j.actionLabels||!j.alternate)return '';
 if(!validActionLabels(j.actionLabels.map(t=>t.trim())))return '请填写两种画面各自的动作文字。';
 if(!offerVisitorActionLabels(o)||!v)return '当前画面不能保留这组动作文字与切换关系。';
 const p=pg();
 for(const [d,w] of actionLabelViews(p)){
  if(scope==='device'?d!==dev:Object.hasOwn(o.variants?.[d]||{},'visitorToggle'))continue;
  const problem=visitorActionLabelProblem(p,o,d,w,{id:o.id,rule:v});
  if(problem)return problem;
 }
 return '';
}
function visitorActionLabelsControls(j){
 const selected=j.actionLabels;
 return '<label class="toggleStart"><input type="checkbox" data-visitor-action-labels '+(selected?'checked':'')+'> 为两种画面分别写动作文字</label>'+
  (selected?'<label class="toggleStart visitorCloseChoice">初次画面中的按钮文字 <input type="text" maxlength="40" data-visitor-action-label="0" value="'+esc(selected[0])+'"></label>'+
   '<label class="toggleStart visitorCloseChoice">切换后画面中的按钮文字 <input type="text" maxlength="40" data-visitor-action-label="1" value="'+esc(selected[1])+'"></label>'+
   '<small class="hint">只改访客见到的按钮文字，原图层文字和位置不变。</small>':'')+
  '<small class="hint" data-visitor-label-problem role="alert" hidden></small>';
}
function showVisitorActionLabelProblem(problem){
 const note=$('[data-visitor-label-problem]');if(note){note.textContent=problem;note.hidden=!problem}else if(problem)notice(problem);
}
function visitorVisibilityUI(v,o,inObject=false){
 if(partEdit){const rule=compactMasterMember(o);return rule?compactMasterControls(o,rule):''}
 const common=scope==='all'&&o?.visitorToggle,linked=!!o?.part,projected=linked?linkedVisibilityRule(o,pg(),dev,width(dev)):null;
 const active=projected||common||v.visitorToggle,j=currentVisibilityDraft(o);
 if(v.motion||v.tapMotion||!active&&!j)return '';
 const note=visibilityScopeNote(o),readOnly=sharedPlateActionReadOnly(o);
 if(!j||j.inkOnly||readOnly){
  const labels=active.targets.filter(k=>k!==active.closer).map(k=>items().find(t=>t.id===k)).filter(Boolean).map(itemName);
  const can=canConfigureVisibility(o);
  const spots=new Map(sceneItems().map((t,i)=>[t.id,{o:t,key:i+1}]));
  const safe=visibleGroups(pg(),dev,spots).sources.has(o.id);
  const outside=active.targets.some(k=>spots.has(k)&&!sameVisibilityFrame(o,spots.get(k).o));
  const relation=linked?'本实例未运行交互。请检查同一页、同一实例中的按钮和目标是否完整可见。':
    outside?'目标不在同一个内容框，已暂停这项交互。移回原框或重新选目标即可恢复。':
    o.parent&&!ordinaryVisibilityFrame(o,pg(),dev,width(dev))?'只支持普通自由内容框。流式内容和多层嵌套暂不执行这项交互。':
    '当前屏幕的目标或按钮不可用。';
  const title=scope==='all'?(common?'共用切换':'本屏切换'):'切换显示';
  return div('toggleSettings',label(active.first?'两种画面交替':title+' · '+(active.initial==='shown'?'初次显示':'初次隐藏'))+
   ((!j&&!linked?plateTriggerOffer(o,active):'')||'<p class="hint">'+esc(safe||common&&!outside&&!o.parent?labels.join('、'):relation)+'</p>')+
   (linked&&safe?'<small class="hint">继承原版交互 · 只影响本实例</small>':'')+
   (active.actionLabels?'<small class="hint">访客动作文字 · '+esc(active.actionLabels.join(' / '))+'</small>':'')+
   (active.expandedLabel?'<small class="hint">在原处收起 · '+esc(active.expandedLabel)+'</small>':active.closer?'<small class="hint">打开与收起分开 · '+esc(itemName(items().find(t=>t.id===active.closer)||{name:'收起图层'}))+'</small>':'')+
   (note?'<small class="hint">'+esc(note)+'</small>':'')+
   (readOnly?(inObject?'':sharedPlateActionScopeControl())+(safe?B('sharedPlateActionVisit','play','试已应用的两态','subaction','访客预览，未修改工程'):''):'')+
   (!readOnly&&safe&&inkCanEdit(o,j?.inkSlot||inkSlot(o))?inkGrid(o,j?.stateInks||(inkSlot(o).rule.stateInks||{}),inkScope(j?.inkSlot||inkSlot(o))):'')+
   (!readOnly&&j?.inkOnly?inkOnlyActions(j):'')+
   (!j&&can?B('visibilityEdit','',scope==='all'?(common?'编辑共用切换':'设为共用切换'):'编辑切换','outline'):'')+
   (!readOnly&&!j&&!linked&&canRemoveVisibility(o)?B('visibilityRemove','minus',scope==='all'?'移除共用切换':'移除切换'):''))
 }
 const choices=visibilityChoices(o),count=choices.filter(t=>j.targets.has(t.id)).length,first=choices.filter(t=>j.targets.has(t.id)&&j.first.has(t.id)).length;
 const submit=scope==='all'?'应用共用切换':'应用切换';
 return div('toggleSettings','<strong>'+(scope==='all'?'共用切换':'切换显示')+'</strong>'+
  '<label class="toggleStart"><input type="checkbox" data-visitor-alternate '+(j.alternate?'checked':'')+'> 两种画面交替</label>'+
  (j.inkTargetEditable?inkGrid(o,j.stateInks,scope==='all'?'共用 · 随切换应用':deviceNames[dev]+' · 随切换应用'):'')+
  '<fieldset class="toggleLayers"><legend>'+(j.alternate?'选入切换的图层':'同时显示或隐藏的图层')+'</legend>'+
  (j.alternate?'<small class="hint">勾选「初次显示」的图层先出现；其余选入的图层点击后出现。</small>':'')+
  (choices.length?choices.map(t=>{
   const picked=j.targets.has(t.id),close=!j.alternate&&t.id===j.closer,name=esc(itemName(t)),key=esc(t.id);
   return '<div class="toggleLayerRow"><label><input type="checkbox" data-visitor-layer="'+key+'" '+(picked?'checked':close?'disabled':'')+'> <span title="'+name+'">'+name+'</span></label>'+
    (close?'<small>收起按钮</small>':j.alternate?'<label><input type="checkbox" data-visitor-first="'+key+'" aria-label="初次显示：'+name+'" '+(picked&&j.first.has(t.id)?'checked ':'')+(picked?'':'disabled')+'> 初次显示</label>':'')+'</div>'
  }).join(''):'<p class="hint">当前范围没有可切换的独立图层。</p>')+
  '</fieldset>'+(j.alternate?'<small class="hint" data-visitor-split-note'+(first>0&&first<count?' hidden':'')+'>两种画面都至少需要一个图层。</small>':
   '<label class="toggleStart">访客初次看到 <select data-visitor-initial><option value="shown" '+(j.initial==='shown'?'selected':'')+'>显示所选图层</option><option value="hidden" '+(j.initial==='hidden'?'selected':'')+'>隐藏所选图层</option></select></label>')+
  (j.alternate&&offerVisitorActionLabels(o)?visitorActionLabelsControls(j):j.alternate&&doc.plateLayout?.page===pg().id&&scope!=='all'?'<small class="hint">手机图版使用共用切换。要编辑两种画面的动作文字，请先选「所有屏幕」。</small>':'')+
  (!j.alternate&&canChooseInk(o)?expandedLabelControls(j.expandedLabel,false,!!j.closer):'')+
  (!j.alternate&&!j.expandedLabel?'<label class="toggleStart visitorCloseChoice">另设收起按钮 <select data-visitor-closer><option value="">无 · 再点入口收起</option>'+choices.filter(t=>['text','rect','circle','image'].includes(t.kind)).map(t=>'<option value="'+esc(t.id)+'" '+(j.closer===t.id?'selected ':'')+(j.targets.has(t.id)?'disabled':'')+'>'+esc(itemName(t))+'</option>').join('')+'</select></label>':'')+
  (note?'<small class="hint">'+esc(note)+'</small>':'')+
  (visibilityDraftCanTry(o,j)?B('visibilityPreview','play','试两种画面','subaction','预览当前页与屏幕，不写入',first>0&&first<count&&count<=8?'':'disabled'):'')+
  pair(B('visibilityCancel','','取消','quiet'),B('visibilityApply','',submit,'primary',submit,count>0&&count+(j.closer&&!j.alternate?1:0)<=8&&(!j.alternate||first>0&&first<count)?'':'disabled')))
}
function visibilityDraftCanTry(o,j){
 if(!o||!j?.alternate||j.inkOnly||dev>2||compare||!canConfigureVisibility(o)||tour||currentColumnTrial())return false;
 if(scope==='all'&&Object.hasOwn(o.variants?.[dev]||{},'visitorToggle'))return false;
 const p=pg(),target=treeSideTargetActive(p);
 return !responsiveTreeOnPage(p)&&!(target&&(dev===2||target.gallery?.length))&&!(dev===2&&orderedUnitsOnPage(p));
}
function visibilityDraftRule(o,j){
 const choices=visibilityChoices(o),options=new Set(choices.map(t=>t.id));
 const v=j.alternate?{targets:[...j.targets],initial:'hidden',first:[...j.first]}:{targets:[...j.targets],initial:j.initial};
 if(!j.alternate&&j.closer){
  if(!v.targets.length||v.targets.includes(j.closer)||!choices.some(t=>t.id===j.closer&&['text','rect','circle','image'].includes(t.kind)))return null;
  v.targets.push(j.closer);v.closer=j.closer;
 }
 if(j.expandedLabel&&!j.alternate&&canChooseInk(o)&&validExpandedLabel(j.expandedLabel))v.expandedLabel=j.expandedLabel;
 if(j.alternate&&j.actionLabels){const texts=j.actionLabels.map(t=>t.trim());if(!validActionLabels(texts)||!offerVisitorActionLabels(o))return null;v.actionLabels=texts}
 if(validStateInks(j.stateInks))v.stateInks={...j.stateInks};
 return validVisitorVisibility(v)&&v.targets.every(k=>options.has(k))?v:null;
}
function tryVisibilityDraft(o,j){
 if(!visibilityDraftCanTry(o,j))return;
 const p=pg(),rule=visibilityDraftRule(o,j),problem=visitorActionLabelsDraftProblem(o,j,rule);
 if(problem){showVisitorActionLabelProblem(problem);return}if(!rule)return;
 if(groupMaskLabTouches([o.id,...rule.targets],p))return notice('裁切组内的目标不能试这项交互。原稿未改。');
 const trial={id:o.id,rule,draft:j,page:p,device:dev};
 composePage(p,dev);
 if(!tapPlan(p,dev,width(),trial).visibility.sources.has(o.id))return notice('当前屏幕的切换入口或目标不可用；原稿未改。');
 beginVisitor(p,null,null,trial);
}
function openVisibilityDraft(o){
 if(!canConfigureVisibility(o))return;
 const m=visibilityDestination(o)||resolved(o).visitorToggle;
 visibilityDraft={doc,page:pg(),dev,scope,id:o.id,targets:new Set((m?.targets||[]).filter(k=>k!==m?.closer)),closer:m?.closer||'',expandedLabel:m?.expandedLabel||'',actionLabels:m?.actionLabels?[...m.actionLabels]:null,initial:m?.initial||'shown',alternate:!!m?.first,first:new Set(m?.first||[]),stateInks:{...(m?.stateInks||{})},inkTargetEditable:canChooseInk(o)&&!!visibilityDestination(o)};
 render();$('[data-visitor-layer]')?.focus({preventScroll:true})
}
function visibilityInput(t){
 if(t.matches('[data-visitor-action-labels],[data-visitor-action-label]')){
  const o=one(),j=currentVisibilityDraft(o);if(!t.isConnected||!j?.alternate||!offerVisitorActionLabels(o))return true;
  if(t.hasAttribute('data-visitor-action-labels')){j.actionLabels=t.checked?['','']:null;render();$('[data-visitor-action-labels]')?.focus({preventScroll:true})}
  else if(j.actionLabels){j.actionLabels[Number(t.dataset.visitorActionLabel)]=t.value;showVisitorActionLabelProblem('')}
  return true;
 }
 if(t.matches('[data-visitor-compact-master],[data-visitor-expanded-master]')){
  const o=one(),base=compactMasterMember(o);if(!base||!t.isConnected)return true;
  const map=partEdit.compactLabels??=new Map(),check=t.hasAttribute('data-visitor-compact-master');
  const existing=map.has(o.id)?map.get(o.id):base.expandedLabel;
  const value=check?(t.checked?existing||'收起':''):editExpandedLabel(t.value);
  if(value===(base.expandedLabel||''))map.delete(o.id);else map.set(o.id,value);
  if(check){render();$('[data-visitor-compact-master]')?.focus({preventScroll:true})}else t.value=value;
  return true
 }
 if(t.matches('[data-visitor-compact-layer],[data-visitor-expanded-layer]')){
  const o=one(),j=currentVisibilityDraft(o);if(!j||j.alternate||!t.isConnected||!canChooseInk(o))return true;
  if(t.hasAttribute('data-visitor-compact-layer')){
   j.expandedLabel=t.checked?j.expandedLabel||'收起':'';render();$('[data-visitor-compact-layer]')?.focus({preventScroll:true})
  }else t.value=j.expandedLabel=editExpandedLabel(t.value);
  return true
 }
 if(!t.matches('[data-visitor-layer],[data-visitor-initial],[data-visitor-alternate],[data-visitor-first],[data-visitor-closer]'))return false;
 const j=currentVisibilityDraft(one());if(!j||!t.isConnected)return true;
 if(t.hasAttribute('data-visitor-alternate')){
  j.alternate=t.checked;if(j.alternate){j.closer='';j.expandedLabel=''}else j.actionLabels=null;render();$('[data-visitor-alternate]')?.focus({preventScroll:true});return true
 }
 if(t.hasAttribute('data-visitor-closer')){
  const v=t.value;if(v&&(j.targets.has(v)||!visibilityChoices(one()).some(q=>q.id===v&&['text','rect','circle','image'].includes(q.kind))))return true;
  j.closer=v;render();$('[data-visitor-closer]')?.focus({preventScroll:true});return true
 }
 if(t.hasAttribute('data-visitor-layer')){
  const key=t.dataset.visitorLayer,slot=t.closest('.toggleLayerRow')?.querySelector('[data-visitor-first]');
  if(t.checked)j.targets.add(key);else {j.targets.delete(key);j.first.delete(key);if(slot)slot.checked=false}
  if(slot)slot.disabled=!t.checked;
  const closeOption=[...($('[data-visitor-closer]')?.options||[])].find(opt=>opt.value===key);if(closeOption)closeOption.disabled=t.checked
 }else if(t.hasAttribute('data-visitor-first')){
  const key=t.dataset.visitorFirst;if(!j.targets.has(key))return true;
  if(t.checked)j.first.add(key);else j.first.delete(key)
 }else if(['shown','hidden'].includes(t.value))j.initial=t.value;
 const count=j.targets.size,good=j.first.size>0&&j.first.size<count;
 const hint=$('[data-visitor-split-note]'),button=$('[data-a="visibilityApply"]'),tryout=$('[data-a="visibilityPreview"]');
 if(hint)hint.hidden=good;
 if(button)button.disabled=!count||count+(j.closer&&!j.alternate?1:0)>8||j.alternate&&!good;
 if(tryout)tryout.disabled=!good||count>8;
 return true
}
function visibilityWrite(o,v){
 if(scope==='device')write(o,'visitorToggle',v);
 else o.visitorToggle=v; // Shared baseline changes do not erase explicit per-device choices.
}
function visibilityCommand(a){
 if(!['visibilityEdit','visibilityCancel','visibilityApply','visibilityRemove','visibilityPreview','sharedPlateActionScope','sharedPlateActionVisit'].includes(a))return false;
 const o=one(),j=currentVisibilityDraft(o),readOnly=sharedPlateActionReadOnly(o);
 if(a==='visibilityCancel'){visibilityDraft=null;render();(j?.inkOnly?inkButton(j.inkKey):$('[data-a="visibilityEdit"],[data-a="motionOn"]'))?.focus({preventScroll:true});return true}
 if(a==='sharedPlateActionScope'||a==='sharedPlateActionVisit'){
  if(!readOnly||!tapEditing(o)||currentColumnTrial())return true;
  if(a==='sharedPlateActionScope'){
   const button=$('.top [data-a="scope"]');button?.focus({preventScroll:true});button?.click();return true;
  }
  const p=pg();composePage(p,dev);
  if(!tapPlan(p,dev).visibility.sources.has(o.id))return true;
  beginVisitor(p);
  if(visitorOrigin){visitorOrigin.sharedPlateActionReturn=o.id;$('.previewShell [data-a="exitPreview"]')?.focus({preventScroll:true})}
  return true;
 }
 if(readOnly)return true;
 if(a==='visibilityEdit'){openVisibilityDraft(o);return true}
 if(!o||o.part||!tapEditing(o)||separateBoards())return true;
 if(a==='visibilityRemove'){if(visibilityDestination(o))change(()=>visibilityWrite(o,null));return true}
 if(!j||!canConfigureVisibility(o))return true;
 if(a==='visibilityPreview'){tryVisibilityDraft(o,j);return true}
 if(j.inkOnly){
  const slot=inkSlot(o),key=j.inkKey;visibilityDraft=null;
  if(slot.rule!==j.inkSlot.rule||slot.device!==j.inkSlot.device||!inkCanEdit(o,slot)){render();return true}
  const v={...slot.rule};if(validStateInks(j.stateInks))v.stateInks={...j.stateInks};else delete v.stateInks;
  if(!sameField(slot.rule,v))change(()=>{if(slot.device===null)o.visitorToggle=v;else o.variants[slot.device].visitorToggle=v});else render();
  inkButton(key)?.focus({preventScroll:true});return true
 }
 const v=visibilityDraftRule(o,j),problem=visitorActionLabelsDraftProblem(o,j,v);
 if(problem){showVisitorActionLabelProblem(problem);return true}if(!v)return true;
 visibilityDraft=null;if(!sameField(visibilityDestination(o),v))change(()=>visibilityWrite(o,v));else render();
 $('[data-a="visibilityEdit"]')?.focus({preventScroll:true});return true
}
function cloneVisibilityFields(o,map){
 for(const state of [o,...Object.values(o.variants||{})]){
  const v=state.visitorToggle;if(!v?.targets)continue;
  state.visitorToggle=v.targets.every(k=>map.has(k))?{...v,targets:v.targets.map(k=>map.get(k)),...(v.first?{first:v.first.map(k=>map.get(k))}:{}),...(v.closer?{closer:map.get(v.closer)}:{})}:null
 }
}
