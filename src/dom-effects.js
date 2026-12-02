import {renderVisualStateCSS,runVisibilityActions} from './interaction-model.js';
import {applyDOMOrder as defaultDOMOrder} from './layout-structure.js';
// Self-contained: serialized into preview/export. No editor UI is included in exports.
export function applyDOMEffects(patches,rootRelative=false,gradientPaint,imageFillGeometry,applyDOMOrder=defaultDOMOrder,stateRules=renderVisualStateCSS,visibleActions=runVisibilityActions){
 const states=new Map(),created=new Map(),createdKinds=new Map(),snapshotText=new WeakMap(),motions=new Map(),textStates=new Map(),textTargets=new Map(),originalImportedHomes=new Map(),originalContainerOrder=new Map();let queued=false,textEditTarget=null;
 let stateOverrides=new WeakMap(),visualByNode=new Map(),embeddedVisualByNode=new WeakMap();
 const remember=el=>{if(!states.has(el))states.set(el,{styles:new Map(),attrs:new Map(),text:el.textContent,used:new Set()});return states.get(el);};
 const radiusLonghands=['border-top-left-radius','border-top-right-radius','border-bottom-right-radius','border-bottom-left-radius'];
 const style=(el,key,value)=>{const s=remember(el);
  // A shorthand changes its longhands in the live CSSOM. Snapshot all four
  // originals before any radius write, so later per-corner edits never
  // record the shorthand's already-edited value as the original.
  for(const property of key==='border-radius'?radiusLonghands:[key]){
   if(!s.styles.has(property))s.styles.set(property,[el.style.getPropertyValue(property),el.style.getPropertyPriority(property)]);
   s.used.add(property);
  }
  // Inline !important beats even a strong :hover/:active stylesheet rule.
  // Keep ordinary edited values inline, but allow chosen visual states to override.
  const priority=stateOverrides.get(el)?.has(key)?'':'important';
  if(el.style.getPropertyValue(key)!==String(value)||el.style.getPropertyPriority(key)!==priority)el.style.setProperty(key,String(value),priority);};
 const attr=(el,key,value)=>{const s=remember(el);if(!s.attrs.has(key))s.attrs.set(key,el.getAttribute(key));s.used.add('@'+key);if(value===null)el.removeAttribute(key);else if(el.getAttribute(key)!==value)el.setAttribute(key,value);};
 const locate=selector=>{try{const nodes=document.querySelectorAll(selector);return nodes.length===1?nodes[0]:null;}catch{return null;}};
 const ownerSelector=el=>{if(el.dataset.studioAdded)return '[data-studio-added="'+el.dataset.studioAdded+'"]';if(el.id&&document.querySelectorAll('#'+CSS.escape(el.id)).length===1)return '#'+CSS.escape(el.id);if(el.dataset.studioNode)return '[data-studio-node="'+el.dataset.studioNode+'"]';const parts=[];while(el&&el!==document.documentElement){if(el.dataset.studioAdded)return '[data-studio-added="'+el.dataset.studioAdded+'"] > '+parts.join(' > ');const tag=el.localName;parts.unshift(tag+':nth-of-type('+([...el.parentElement.children].filter(n=>n.localName===tag).indexOf(el)+1)+')');el=el.parentElement;}return 'html > '+parts.join(' > ');};
 const seedTextTargets=()=>{for(const el of [document.body,...document.body.querySelectorAll('*')]){if(el.closest('[data-studio-ui]')||['script','style'].includes(el.localName))continue;[...el.childNodes].forEach((node,index)=>{if(node.nodeType!==3)return;const key='@text/'+encodeURIComponent(ownerSelector(el))+'/'+index+'~'+(document.documentElement.dataset.studioSource||'');if(!textTargets.has(key))textTargets.set(key,node);});}};
 const locateText=key=>{try{if(!key.startsWith('@text/'))return null;const i=key.lastIndexOf('/'),[slot,seed]=key.slice(i+1).split('~');if(seed&&seed!==document.documentElement.dataset.studioSource)return null;const el=locate(decodeURIComponent(key.slice(6,i))),node=textTargets.get(key)||el?.childNodes[Number(slot)];return node?.nodeType===3&&node.isConnected&&node.parentElement===el?node:null;}catch{return null;}};

 const nativePaints=new Map(),nativePaintIds=new WeakMap();let nativePaintSequence=0;const paintTouched=new Set();
 function nativePaint(el,target,g){const key=el;let items=nativePaints.get(key);if(!items){items={};nativePaints.set(key,items);}let item=items[target];const type=g.type==='radial'?'radialGradient':'linearGradient';if(!item){const root=el.ownerSVGElement||el;let defs=root.querySelector(':scope > defs');if(!defs){defs=document.createElementNS(root.namespaceURI,'defs');defs.dataset.studioPaint='true';root.prepend(defs);}let ids=nativePaintIds.get(el);if(!ids){ids={};nativePaintIds.set(el,ids);}let id=ids[target];if(!id){do{id='__studio_native_'+(++nativePaintSequence);}while(document.getElementById(id));ids[target]=id;}const node=document.createElementNS(root.namespaceURI,type);node.id=id;node.dataset.studioPaint='true';defs.append(node);item=items[target]={node,defs,id,signature:''};}paintTouched.add(item);const signature=JSON.stringify(g);if(item.signature!==signature){if(item.node.localName!==type){const next=document.createElementNS(el.namespaceURI,type);next.id=item.id;next.dataset.studioPaint='true';item.node.replaceWith(next);item.node=next;}const node=item.node;if(type==='linearGradient'){node.setAttribute('x1',g.start.x);node.setAttribute('y1',g.start.y);node.setAttribute('x2',g.end.x);node.setAttribute('y2',g.end.y);}else{node.setAttribute('cx',g.cx);node.setAttribute('cy',g.cy);node.setAttribute('r',g.radius);}node.replaceChildren(...gradientPaint(g,200,100,true).map(s=>{const stop=document.createElementNS(el.namespaceURI,'stop');stop.setAttribute('offset',s.position);stop.setAttribute('stop-color',s.color);stop.setAttribute('stop-opacity',s.opacity);return stop;}));item.signature=signature;}style(el,target,'url("#'+item.id+'")');}
 const base=new WeakMap(),appearanceIds=new WeakMap();let appearanceSheet=null,appearanceSequence=0;
 // getComputedStyle may retain a percentage calc() instead of reducing it
 // to pixels. Split the two axes only at top-level whitespace.
 function translationParts(value){
  if(!value||value==='none')return ['0px','0px'];
  let depth=0,token='';const parts=[];
  for(const char of value){if(char==='(')depth++;else if(char===')')depth--;
   if(!depth&&/\s/.test(char)){if(token){parts.push(token);token='';}}
   else token+=char;
  }
  if(token)parts.push(token);
  return parts;
 }
 const stateIds=new WeakMap(),stateOwners=new Set(),behaviorBindings=new Map(),behaviorTargetStates=new Map(),behaviorDisplayOverrides=new WeakMap();let stateSheet=null,stateSequence=0;
 function applyInteractiveStates(){
  const active=new Set(),rules=[];
  for(const [el,states] of visualByNode){
   if(!Object.keys(states).length)continue;
   let id=stateIds.get(el);if(!id){id='v'+(++stateSequence);stateIds.set(el,id);}
   if(el.getAttribute('data-studio-state-owner')!==id)el.setAttribute('data-studio-state-owner',id);
   active.add(el);rules.push(stateRules(id,states));
  }
  for(const el of stateOwners)if(!active.has(el)&&el.isConnected)el.removeAttribute('data-studio-state-owner');
  stateOwners.clear();for(const el of active)stateOwners.add(el);
  // Restrict the specificity boost to an explicitly hidden target, so an
  // imported ID-based !important display rule cannot defeat a normal toggle.
  rules.push('[data-studio-toggle-hidden="true"]:is(#__studio_visibility_a,[data-studio-toggle-hidden="true"]):is(#__studio_visibility_b,[data-studio-toggle-hidden="true"]){display:none!important}');
  if(rules.length&&!stateSheet){stateSheet=document.createElement('style');stateSheet.dataset.studioStates='true';document.head.append(stateSheet);}
  if(stateSheet&&stateSheet.textContent!==rules.join('\n'))stateSheet.textContent=rules.join('\n');
  const current=new Set(),currentTargets=new Set();
  for(const [selector,patch]of Object.entries(patches)){
   if(!patch.behavior)continue;const el=locate(selector);if(!el)continue;current.add(el);
   const steps=[patch.behavior,...(patch.behavior.steps||[])];
   for(const step of steps){const target=locate(step.target);if(target)currentTargets.add(target);}
   const signature=JSON.stringify(patch.behavior),before=behaviorBindings.get(el);
   if(before?.signature===signature)continue;
   before?.remove();const behavior=patch.behavior,originalExpanded=el.getAttribute('aria-expanded');
   let expanded=null;
   const eventType=behavior.event==='focus'?'focus':'click';
   const flag='data-studio-toggle-hidden';
   const handler=event=>{
    if(document.documentElement.dataset.studioEditing)return;
    const result=visibleActions(el,event,steps.map(step=>({step,target:locate(step.target)})),flag,target=>{
     if(!behaviorTargetStates.has(target))behaviorTargetStates.set(target,{originalHidden:target.getAttribute('hidden'),originalFlag:target.getAttribute(flag)});
    },target=>{
     const state=behaviorTargetStates.get(target);state.hidden=target.getAttribute('hidden');state.flag=target.getAttribute(flag);
    },behaviorDisplayOverrides);
    if(result!==null)expanded=result;
   };
   el.addEventListener(eventType,handler);behaviorBindings.set(el,{signature,remove:()=>{
    el.removeEventListener(eventType,handler);
    if(expanded!==null&&el.getAttribute('aria-expanded')===expanded){
     if(originalExpanded===null)el.removeAttribute('aria-expanded');else el.setAttribute('aria-expanded',originalExpanded);
    }
   }});
  }
  for(const [el,old] of behaviorBindings)if(!current.has(el)||!el.isConnected){old.remove();behaviorBindings.delete(el);}
  for(const [target,state] of behaviorTargetStates){
   if(target.isConnected&&currentTargets.has(target))continue;
   for(const [attr,last,original] of [['hidden',state.hidden,state.originalHidden],['data-studio-toggle-hidden',state.flag,state.originalFlag]]){
    if(!target.isConnected||target.getAttribute(attr)!==last)continue;
    if(original===null)target.removeAttribute(attr);else target.setAttribute(attr,original);
   }
   behaviorDisplayOverrides.delete(target);behaviorTargetStates.delete(target);
  }
 }

 function applyAppearance(){
  if(appearanceSheet)while(appearanceSheet.sheet.cssRules.length)appearanceSheet.sheet.deleteRule(0);
  for(const [selector,patch]of Object.entries(patches)){const variant=patch.variants?.[innerWidth<=480?'mobile':innerWidth<=991?'tablet':'desktop'],items={...patch.appearance,...variant?.appearance},el=locate(selector);if(!el)continue;
   for(const part of ['before','after']){const item=items[part];if(!item)continue;if(!appearanceSheet){appearanceSheet=document.createElement('style');appearanceSheet.dataset.studioAppearance='true';document.head.append(appearanceSheet);}if(!appearanceIds.has(el))appearanceIds.set(el,'a'+(++appearanceSequence));const id=appearanceIds.get(el);if(el.getAttribute('data-studio-appearance-owner')!==id)el.setAttribute('data-studio-appearance-owner',id);
    const sheet=appearanceSheet.sheet,index=sheet.insertRule(':is(#__studio_appearance_a,[data-studio-appearance-owner="'+id+'"]):is(#__studio_appearance_b,[data-studio-appearance-owner="'+id+'"])::'+part+'{}',sheet.cssRules.length),rule=sheet.cssRules[index];for(const [k,v]of Object.entries(item.css||{}))rule.style.setProperty(k,v,'important');if(item.gradient&&gradientPaint){const css=getComputedStyle(el,'::'+part);rule.style.setProperty('background-image',gradientPaint(item.gradient,parseFloat(css.width)||el.offsetWidth,parseFloat(css.height)||el.offsetHeight),'important');}if(item.hidden)rule.style.setProperty('display','none','important');
   }
  }
 }

 const snapshotHref=value=>rootRelative&&value&&!value.startsWith('#')&&!value.startsWith('//')&&
  !value.startsWith('../')&&!value.startsWith('./')&&!/^[a-z][\w+.-]*:/i.test(value)?
  '../'.repeat(Math.max(0,location.pathname.split('/').length-2))+value.replace(/^\//,''):value;
 const depth=key=>{let n=0;const seen=new Set();while(patches[key]?.element?.parent&&!seen.has(key)&&n<30){seen.add(key);key=patches[key].element.parent;n++;}return n;};
 function matrixFor(el){if(el.namespaceURI==='http://www.w3.org/2000/svg')return el.getScreenCTM();let matrix=new DOMMatrix();for(let p=el;p&&p!==document.documentElement;p=p.parentElement){const css=getComputedStyle(p),m=new DOMMatrix(css.transform==='none'?undefined:css.transform),scale=css.scale==='none'?[1,1]:css.scale.split(' ').map(Number),rotate=css.rotate==='none'?0:parseFloat(css.rotate);matrix=new DOMMatrix().rotate(rotate).scale(scale[0]||1,scale[1]||scale[0]||1).multiply(m).multiply(matrix);}const r=el.getBoundingClientRect(),points=[[0,0],[el.offsetWidth,0],[0,el.offsetHeight],[el.offsetWidth,el.offsetHeight]].map(([x,y])=>new DOMPoint(x,y).matrixTransform(new DOMMatrix([matrix.a,matrix.b,matrix.c,matrix.d,0,0])));return new DOMMatrix([matrix.a,matrix.b,matrix.c,matrix.d,r.x-Math.min(...points.map(p=>p.x)),r.y-Math.min(...points.map(p=>p.y))]);}
 function apply(){
  // Runtime visibility is applied over, not saved into, the current
  // breakpoint/author display declaration. Release it while recomputing CSS.
  for(const target of behaviorTargetStates.keys())behaviorDisplayOverrides.get(target)?.restore();
  queued=false;paintTouched.clear();for(const state of textStates.values())state.used=false;for(const s of states.values())s.used.clear();
  stateOverrides=new WeakMap();
  for(const [selector,patch]of Object.entries(patches).sort((a,b)=>depth(a[0])-depth(b[0]))){
   const variant=patch.variants?.[innerWidth<=480?'mobile':innerWidth<=991?'tablet':'desktop'],e=variant?.svg?{...patch.element,svg:variant.svg}:patch.element;if(!e||e.kind==='group')continue;
   let el=created.get(selector);if(el&&createdKinds.get(selector)!==e.kind){el.remove();created.delete(selector);el=null;}
   if(!el||!el.isConnected){
    if(e.kind==='clone'){
     const original=locate(e.source);if(!original||original.querySelectorAll('*').length>500)continue;el=original.cloneNode(true);
     const originals=[original,...original.querySelectorAll('*')],copies=[el,...el.querySelectorAll('*')];copies.forEach((copy,i)=>{const css=getComputedStyle(originals[i]);for(const key of css)copy.style.setProperty(key,css.getPropertyValue(key));copy.removeAttribute('id');copy.removeAttribute('data-studio-added');copy.querySelectorAll('script').forEach(n=>n.remove());});
    }else if(e.kind==='snapshot'){const ids=new Set(),collect=n=>{if(n.attrs?.id)ids.add(n.attrs.id);n.children?.forEach(collect);};collect(e.snapshot);const build=n=>{if(n.text!==undefined){const text=document.createTextNode(n.text);snapshotText.set(text,n.text);return text;}const node=n.ns==='svg'||['svg','path','rect','circle','ellipse','line','polygon','polyline','g','defs','lineargradient','radialgradient','stop'].includes(n.tag.toLowerCase())?document.createElementNS('http://www.w3.org/2000/svg',n.tag):document.createElement(n.tag);const reference=value=>value.replace(/url\(\s*["']?#([^"')]+)["']?\s*\)/g,(match,id)=>ids.has(id)?'url(#'+e.id+'--'+id+')':match);for(const [k,v]of Object.entries(n.attrs||{}))node.setAttribute(k,k==='id'?e.id+'--'+v:k==='href'&&v.startsWith('#')&&ids.has(v.slice(1))?'#'+e.id+'--'+v.slice(1):(k==='src'||k==='href'&&n.tag==='image')&&n.previewSrc?n.previewSrc:k==='src'&&rootRelative&&!v.startsWith('/')&&!/^(?:[a-z][\w+.-]*:|#)/i.test(v)?'/'+v:k==='href'&&n.tag==='a'?snapshotHref(v):reference(v));for(const [k,v]of Object.entries(n.styles||{}))node.style.setProperty(k,reference(n.stylePreviews?.[k]??v),n.ns==='svg'?'important':'');if(n.pseudo)node.dataset.studioPseudo=n.pseudo;if(n.attrs?.id)node.dataset.studioOriginalId=n.attrs.id.split('--').at(-1);n.children.forEach(c=>node.append(build(c)));return node;};el=build(e.snapshot);}else{const parent=locate(e.parent||'');el=parent?.namespaceURI==='http://www.w3.org/2000/svg'?document.createElementNS('http://www.w3.org/2000/svg',e.kind==='image'?'image':e.kind==='text'?'text':'svg'):document.createElement(e.kind==='image'?'img':'div');}
    if(e.parent&&locate(e.parent)?.namespaceURI==='http://www.w3.org/2000/svg'&&el.namespaceURI!=='http://www.w3.org/2000/svg'){const inner=el;el=document.createElementNS('http://www.w3.org/2000/svg','foreignObject');inner.style.cssText+=';position:absolute!important;left:0!important;top:0!important;width:100%!important;height:100%!important;margin:0!important;';el.append(inner);el.dataset.studioWrapped='true';el.style.overflow='visible';}
    el.dataset.studioAdded=e.id;created.set(selector,el);createdKinds.set(selector,e.kind);document.body.append(el);
    el.style.cssText+=';position:absolute!important;left:'+e.x+'px!important;top:'+e.y+'px!important;width:'+e.w+'px!important;height:'+e.h+'px!important;margin:0!important;box-sizing:border-box!important;';
    if(e.kind==='clone'){const r=el.getBoundingClientRect();el.style.setProperty('left',e.x-r.x+e.x-scrollX+'px','important');el.style.setProperty('top',e.y-r.y+e.y-scrollY+'px','important');}
    if(e.kind==='text'){el.textContent=e.text||'文字';const color=getComputedStyle(locate(e.parent||'')||document.body).color;el.style.cssText+=';font:24px/1.4 system-ui!important;color:'+color+'!important;white-space:pre-wrap!important';}
    if(e.kind==='image'){const src=e.previewSrc||new URL((rootRelative?'/':'')+e.src,location.href).href;if(el.namespaceURI==='http://www.w3.org/2000/svg')el.setAttribute('href',src);else el.src=src;}if(el.namespaceURI==='http://www.w3.org/2000/svg'&&e.parent){el.setAttribute('x','0');el.setAttribute('y',e.kind==='text'?'24':'0');el.setAttribute('width',e.w);el.setAttribute('height',e.h);}
   }
   // Editor-owned absolute artwork is not necessarily recreated on undo/redo.
   // Keep its intrinsic image/vector/text geometry synchronized with the patch
   // before applying design and CSS overrides; otherwise removed design.width
   // can leave an old inline width on a reused node.
   if(['image','vector','text'].includes(e.kind)){
    const state=remember(el);
    for(const [property,value] of Object.entries({left:e.x,top:e.y,width:e.w,height:e.h})){
     const base=value+'px';
     if(state.styles.has(property))state.styles.set(property,[base,'important']);
     if(el.style.getPropertyValue(property)!==base||el.style.getPropertyPriority(property)!=='important')
      el.style.setProperty(property,base,'important');
    }
   }
   if(e.kind==='snapshot'){const updateResources=(node,model)=>{if(node===textEditTarget)return;if(model.text!==undefined){if(node.nodeType===3&&snapshotText.get(node)!==model.text){snapshotText.set(node,model.text);if(node.nodeValue!==model.text)node.nodeValue=model.text;}return;}if(node.nodeType!==1)return;for(const [name,value]of Object.entries(model.stylePreviews||{}))if(node.style.getPropertyValue(name)!==value)node.style.setProperty(name,value,model.ns==='svg'?'important':'');if(model.backgroundSrc){const src=model.backgroundPreview||model.backgroundSrc;node.dataset.studioBackground=model.backgroundSrc;const value='url('+JSON.stringify(src)+')';if(node.style.backgroundImage!==value)node.style.backgroundImage=value;}if(model.attrs?.src||model.tag==='image'&&model.attrs?.href){const key=model.attrs.src?'src':'href',resource=model.attrs[key];node.dataset.studioResource=resource;let src=model.previewSrc||resource;if(rootRelative&&!src.startsWith('/')&&!/^(?:[a-z][\w+.-]*:|#)/i.test(src))src='/'+src;if(node.getAttribute(key)!==src)node.setAttribute(key,src);}if(model.tag==='a'&&model.attrs?.href&&!model.attrs.href.startsWith('#')){const href=snapshotHref(model.attrs.href);if(node.getAttribute('href')!==href)node.setAttribute('href',href);}model.children?.forEach((child,i)=>{if(node.childNodes[i])updateResources(node.childNodes[i],child);});};updateResources(el.dataset.studioWrapped?el.firstElementChild:el,e.snapshot);}
   if(e.kind==='vector'&&el.dataset.vector!==e.svg){el.innerHTML=e.svg;el.dataset.vector=e.svg;}
   if(e.kind==='image'){const src=e.previewSrc||new URL((rootRelative?'/':'')+e.src,location.href).href;if(el.namespaceURI==='http://www.w3.org/2000/svg'){if(el.getAttribute('href')!==src)el.setAttribute('href',src);}else if(el.src!==src)el.src=src;}
  }
  for(const [key,el]of [...created].sort((a,b)=>depth(a[0])-depth(b[0]))){const parentKey=patches[key]?.element?.parent;const parent=parentKey?locate(parentKey):document.body;if(parent&&parent!==el&&!el.contains(parent)&&el.parentElement!==parent)parent.append(el);}
  for(const edge of ['start','end']){
   const regions=Object.entries(patches).filter(([,patch])=>patch.element?.flowEdge===edge)
    .map(([key])=>created.get(key)).filter(node=>node?.parentNode===document.body);
   if(regions.length)applyDOMOrder(document.body,regions,edge);
  }
  // Resolve embedded state scopes only after editor-owned layers exist.
  visualByNode=new Map();embeddedVisualByNode=new WeakMap();
  const snapshotStates=(el,model)=>{
   if(el?.nodeType!==1||!model?.tag||el.localName!==model.tag)return;
   if(model.states){visualByNode.set(el,model.states);embeddedVisualByNode.set(el,model.states);}
   model.children?.forEach((child,index)=>snapshotStates(el.childNodes[index],child));
  };
  for(const [key,patch] of Object.entries(patches))if(patch.element?.kind==='snapshot'){
   const el=created.get(key);
   if(el)snapshotStates(el.dataset.studioWrapped?el.firstElementChild:el,patch.element.snapshot);
  }
  for(const [key,patch] of Object.entries(patches))if(patch.states){
   const el=locate(key);if(el)visualByNode.set(el,patch.states);
  }
  for(const [el,states] of visualByNode)
   stateOverrides.set(el,new Set(Object.values(states).flatMap(css=>Object.keys(css||{}))));
  // Relocate only stable imported HTML nodes explicitly patched in source.
  // The original parent and sibling are kept inside this preview lifecycle,
  // so Undo or deletion of the patch restores the exact authored DOM order.
  const relocatedNow=new Set();
  for(const [key,patch] of Object.entries(patches)){
   const target=patch.domParent?.parent;
   if(!target)continue;
   const el=locate(key),parent=target==='body'?document.body:locate(target);
   if(!el||!parent||el===parent||el.contains(parent)||
      !['body','section','article','main','div','header','footer','nav','aside'].includes(parent.localName)||
      !['section','article','main','div','header','footer','nav','aside','p','h1','h2','h3','h4','h5','h6','img','figure','figcaption','span','ul','ol','li'].includes(el.localName)||
      patch.binding&&(patch.binding.tag!==el.localName||patch.binding.namespace!==el.namespaceURI))continue;
   if(!originalImportedHomes.has(el))originalImportedHomes.set(el,{parent:el.parentNode,next:el.nextSibling});
   relocatedNow.add(el);
   if(el.parentNode!==parent)parent.append(el);
  }
  for(const [el,home] of originalImportedHomes){
   if(relocatedNow.has(el))continue;
   if(home.parent?.isConnected&&el.isConnected){
    if(el.parentNode!==home.parent||home.next?.parentNode===home.parent&&el.nextSibling!==home.next)
     home.next?.parentNode===home.parent?home.parent.insertBefore(el,home.next):home.parent.append(el);
    originalImportedHomes.delete(el);
   }
  }
  for(const [selector,el]of created)if(!patches[selector]?.element){el.remove();created.delete(selector);createdKinds.delete(selector);}
  // Restore the pre-sort order when the patch is removed by undo. Apply the
  // current order only after created and imported nodes reach their parents.
  const orderedContainers=new Set();
  for(const [key,patch] of Object.entries(patches)){
   if(!patch.domOrder)continue;
   const parent=locate(key);
   if(!parent||patch.binding&&(patch.binding.tag!==parent.localName||patch.binding.namespace!==parent.namespaceURI))continue;
   const ordered=patch.domOrder.map(locate).filter(node=>node?.parentNode===parent);
   if(!originalContainerOrder.has(parent))originalContainerOrder.set(parent,{original:Array.from(parent.children),members:new Set()});
   for(const node of ordered)originalContainerOrder.get(parent).members.add(node);
   orderedContainers.add(parent);
   applyDOMOrder(parent,ordered);
  }
  for(const [parent,{original,members}] of originalContainerOrder){
   if(orderedContainers.has(parent))continue;
   if(parent.isConnected)applyDOMOrder(parent,original.filter(node=>node.parentNode===parent&&members.has(node)));
   originalContainerOrder.delete(parent);
  }
  seedTextTargets();const inherited=new Map();
  const visit=(key,hidden,locked,seen=new Set())=>{if(seen.has(key))return;seen.add(key);const p=patches[key],g=p?.element;if(g?.kind==='group'){for(const child of g.members)visit(child,hidden||!!p.design?.hidden,locked||!!p.design?.locked,new Set(seen));}else{const old=inherited.get(key)||{};inherited.set(key,{hidden:hidden||old.hidden,locked:locked||old.locked});}};
  for(const [key,p]of Object.entries(patches))if(p.element?.kind==='group')visit(key,false,false);
  const entries=new Set([...Object.keys(patches),...inherited.keys()]);
  for(const selector of entries){
   const patch=patches[selector]||{};if(selector.startsWith('@text/')){const node=locateText(selector);if(node?.parentElement===textEditTarget)continue;if(node&&(!patch.binding||patch.binding.tag==='#text'&&patch.binding.namespace===node.parentElement.namespaceURI)){if(!textStates.has(node))textStates.set(node,{value:node.nodeValue,used:false});textStates.get(node).used=true;const value=patch.design?.hidden||patch.design?.deleted?'':patch.text??textStates.get(node).value;if(node.nodeValue!==value)node.nodeValue=value;}continue;}if(patch.element?.kind==='group')continue;const el=locate(selector);if(!el||patch.binding&&(patch.binding.tag!==el.localName||patch.binding.namespace!==el.namespaceURI))continue;
   const variant=patch.variants?.[innerWidth<=480?'mobile':innerWidth<=991?'tablet':'desktop'];const s=remember(el),d={...patch.design,...variant?.design},group=inherited.get(selector)||{},properties={...patch,...variant?.properties};
   if(!base.has(el)){const css=getComputedStyle(el);base.set(el,{translate:css.translate,rotate:css.rotate,scale:css.scale});}for(const [name,value]of Object.entries({...patch.attributes,...variant?.attributes,...patch.svgAttrs,...variant?.svgAttrs,...patch.previewSVGAttrs}))attr(el,name,value);const b=base.get(el),cssOverrides={...patch.css,...variant?.css,...patch.previewCSS,...patch.visualMaskCSS};for(const [key,value]of Object.entries(cssOverrides))style(el,key,value);
   if(el!==textEditTarget&&patch.text!==undefined&&!el.children.length){s.used.add('text');if(el.textContent!==patch.text){if(el.childNodes.length===1&&el.firstChild.nodeType===3)el.firstChild.nodeValue=patch.text;else if(!el.childNodes.length)el.append(document.createTextNode(patch.text));}}
   if(patch.src){attr(el,el.namespaceURI==='http://www.w3.org/2000/svg'?'href':'src',patch.previewSrc||new URL((rootRelative?'/':'')+patch.src,location.href).href);attr(el,'srcset',null);}
   for(const key of ['color','background-color'])if(properties[key])style(el,key,properties[key]);
   if(d.width!==undefined){style(el,'width',d.width+'px');if(cssOverrides['min-width']===undefined)style(el,'min-width','0px');if(cssOverrides['max-width']===undefined)style(el,'max-width','none');style(el,'flex-shrink','0');}if(d.height!==undefined){style(el,'height',d.height+'px');if(cssOverrides['min-height']===undefined)style(el,'min-height','0px');if(cssOverrides['max-height']===undefined)style(el,'max-height','none');}
   if(d.x!==undefined||d.y!==undefined){const xy=translationParts(b.translate),sum=(v,delta=0)=>`calc(${v||'0px'} ${delta<0?'-':'+'} ${Math.abs(delta)}px)`;style(el,'translate',[sum(xy[0],d.x),sum(xy[1],d.y),...xy.slice(2)].join(' '));}
   if(d.rotation!==undefined){const angle=b.rotate==='none'?'0deg':b.rotate.split(/\s+/).at(-1);style(el,'rotate',`calc(${angle} + ${d.rotation}deg)`);}
   if(d.scaleX!==undefined||d.scaleY!==undefined){const xy=b.scale==='none'?[1,1]:b.scale.split(/\s+/).map(Number);style(el,'scale',`${(xy[0]||1)*(d.scaleX??1)} ${(xy[1]||xy[0]||1)*(d.scaleY??1)}`);}
   if(d.hidden||d.deleted||group.hidden)style(el,'display','none');else if(d.hidden===false){attr(el,'hidden',null);if(getComputedStyle(el).display==='none')style(el,'display','revert');}
   if(d.z!==undefined){
    style(el,'z-index',d.z);
    // Respect the designer's explicit "follow layout" choice; layer
    // stacking must not wake dormant offsets from a previous free position.
    if(cssOverrides.position!=='static'&&getComputedStyle(el).position==='static')style(el,'position','relative');
   }
   if(d.opacity!==undefined)style(el,'opacity',d.opacity);if(patch.motion?.frames.some(f=>f.opacity!==undefined)&&s.used.has('opacity'))el.style.setProperty('opacity',el.style.opacity,'');
   if(d.fontSize!==undefined)style(el,'font-size',d.fontSize+'px');
   if(d.background)style(el,'background-image',d.background);
   if(d.gradient&&gradientPaint&&!patch.element?.vector){if(el.namespaceURI==='http://www.w3.org/2000/svg')nativePaint(el,'fill',d.gradient);else style(el,'background-image',gradientPaint(d.gradient,el.offsetWidth||200,el.offsetHeight||100));}if(d.strokeGradient&&gradientPaint&&el.namespaceURI==='http://www.w3.org/2000/svg')nativePaint(el,'stroke',d.strokeGradient);
   if(patch.motion){
    style(el,'animation','none');
    const m=patch.motion,signature=JSON.stringify(m);let state=motions.get(el);
    if(!state||state.signature!==signature){state?.animation.cancel();state?.cleanup();for(const animation of el.getAnimations())animation.cancel();style(el,'animation','none');const animation=el.animate(m.frames,{duration:m.duration,delay:m.delay,easing:m.easing,iterations:m.iterations==='infinite'?Infinity:m.iterations,direction:m.direction,fill:'both'});animation.pause();const play=()=>{animation.currentTime=0;animation.play();},leave=()=>animation.reverse();let observer;
     if(m.trigger==='hover'){el.addEventListener('pointerenter',play);el.addEventListener('pointerleave',leave);}if(m.trigger==='click')el.addEventListener('click',play);if(m.trigger==='scroll'){observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))play();});observer.observe(el);}if(m.trigger==='load'&&!document.documentElement.dataset.studioEditing)animation.play();
     motions.set(el,{signature,animation,cleanup(){el.removeEventListener('pointerenter',play);el.removeEventListener('pointerleave',leave);el.removeEventListener('click',play);observer?.disconnect();}});
    }
   }
  }
  // Restore removed overrides without reloading the original application's runtime state.
  for(const [el,s]of states){
   if(!el.isConnected){states.delete(el);continue;}
   for(const [key,[value,priority]]of s.styles)if(!s.used.has(key)){if(value)el.style.setProperty(key,value,priority);else el.style.removeProperty(key);s.styles.delete(key);}
   for(const [key,value]of s.attrs)if(!s.used.has('@'+key)){value===null?el.removeAttribute(key):el.setAttribute(key,value);s.attrs.delete(key);}
   if(el!==textEditTarget&&s.hadText&&!s.used.has('text')&&!el.children.length){if(el.childNodes.length===1&&el.firstChild.nodeType===3)el.firstChild.nodeValue=s.text;else if(!el.childNodes.length)el.append(document.createTextNode(s.text));s.hadText=false;}if(s.used.has('text'))s.hadText=true;
  }
  for(const [key,el]of [...created].sort((a,b)=>depth(a[0])-depth(b[0]))){const e=patches[key]?.element;if(!e?.parent||!e.anchor)continue;const parent=locate(e.parent);if(!parent)continue;if(el.namespaceURI==='http://www.w3.org/2000/svg'){const d=patches[key]?.design||{};if(el.localName!=='text'){el.setAttribute('width',d.width??e.w);el.setAttribute('height',d.height??e.h);}continue;}if(getComputedStyle(el).position!=='absolute')continue;const target=new DOMPoint(e.anchor.x,e.anchor.y).matrixTransform(matrixFor(parent)),op=el.offsetParent;let context;if(!op||op===document.body&&getComputedStyle(op).position==='static'&&['transform','translate','rotate','scale','filter','perspective'].every(k=>getComputedStyle(op)[k]==='none'))context=matrixFor(document.documentElement);else{const css=getComputedStyle(op);context=matrixFor(op).translate((parseFloat(css.borderLeftWidth)||0)-op.scrollLeft,(parseFloat(css.borderTopWidth)||0)-op.scrollTop);}const local=target.matrixTransform(context.inverse()),variant=patches[key]?.variants?.[innerWidth<=480?'mobile':innerWidth<=991?'tablet':'desktop'],css={...patches[key].css,...variant?.css};if(css.left===undefined)style(el,'left',local.x+'px');if(css.top===undefined)style(el,'top',local.y+'px');}
  for(const [node,state]of textStates)if(!state.used&&node.parentElement!==textEditTarget&&node.isConnected&&node.nodeValue!==state.value)node.nodeValue=state.value;
  for(const [el,items]of nativePaints){for(const [target,item]of Object.entries(items))if(!paintTouched.has(item)||!el.isConnected){item.node.remove();if(item.defs.dataset.studioPaint&&!item.defs.children.length)item.defs.remove();delete items[target];}if(!Object.keys(items).length)nativePaints.delete(el);}
  if(imageFillGeometry)for(const [key,el]of created){const p=patches[key],variant=p?.variants?.[innerWidth<=480?'mobile':innerWidth<=991?'tablet':'desktop'],fill=variant&&Object.hasOwn(variant,'imageFill')?variant.imageFill:p?.element?.imageFill,svg=fill&&el.querySelector('svg'),image=svg?.querySelector('[data-vector-image]');if(!image)continue;const v=svg.viewBox.baseVal,b=imageFillGeometry(fill,[v.x,v.y,v.width,v.height],[parseFloat(getComputedStyle(svg).width)||svg.clientWidth||v.width,parseFloat(getComputedStyle(svg).height)||svg.clientHeight||v.height]);for(const [property,value]of Object.entries({x:b.x,y:b.y,width:b.w,height:b.h}))if(image.getAttribute(property)!==String(value))image.setAttribute(property,value);}
  applyAppearance();applyInteractiveStates();
  for(const [target,state] of behaviorTargetStates)if(state.flag==='true')behaviorDisplayOverrides.get(target)?.hide();
  for(const [el,m]of motions)if(!el.isConnected||![...Object.entries(patches)].some(([selector,p])=>p.motion&&locate(selector)===el)){m.animation.cancel();m.cleanup();motions.delete(el);}
 }
 apply();addEventListener('resize',apply);new MutationObserver(records=>{if(records.every(r=>r.target.closest?.('[data-studio-ui]')))return;if(!queued){queued=true;queueMicrotask(apply);}}).observe(document.documentElement,{subtree:true,childList:true,characterData:true});
 apply.setTextEditTarget=el=>{textEditTarget=el;};
 apply.getVisualStates=el=>visualByNode.get(el);
 apply.getEmbeddedVisualStates=el=>embeddedVisualByNode.get(el);
 apply.resetGeometryBase=keys=>{for(const key of keys){const el=locate(key),d=patches[key]?.design||{};if(el&&!['x','y','rotation','scaleX','scaleY'].some(k=>d[k]!==undefined))base.delete(el);}};return apply;
}
