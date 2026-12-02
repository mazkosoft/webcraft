// A parameter module has exactly one live DOM owner. Keep its original position
// in the common inspector while its independent window owns the real controls.
export function createProfessionalWindows(inspector,definitions){
 const doc=inspector.ownerDocument,records=new Map();
 for(const [category,title,moduleIds] of definitions){
  const host=doc.createElement('section');host.className='professional-inspector';host.dataset.professional=category;
  host.setAttribute('aria-label',title);
  const entries=moduleIds.map(id=>{const module=inspector.querySelector('[data-module="'+id+'"]');if(!module)return null;const marker=doc.createElement('div');marker.hidden=true;marker.dataset.modulePlaceholder=id;return {module,marker};}).filter(Boolean);
  records.set(category,{host,entries,open:false});
 }
 function syncSelection(available){for(const {host} of records.values()){host.dataset.hasSelection=String(available);for(const body of host.querySelectorAll('.parameter-module-content'))body.inert=!available;}}
 function move(category,open){const r=records.get(category);if(!r||r.open===open)return;r.open=open;
  for(const {module,marker} of r.entries){if(open){module.before(marker);r.host.append(module);module.classList.remove('category-excluded');if(module.tagName==='DETAILS')module.open=true;}else{marker.replaceWith(module);module.querySelector('.parameter-module-content')?.removeAttribute('inert');}}
  syncSelection(inspector.dataset.hasSelection==='true');
  inspector.dispatchEvent(new CustomEvent('professional-placement',{detail:{category,open}}));
 }
 // Default dimensions apply only before the user has saved a workspace layout.
 const sizes={appearance:[348,440],transform:[352,380],text:[350,394],layout:[360,420],'layer-effects':[340,336],interaction:[336,412]};
 return {panels:definitions.map(([category,title])=>({id:'professional-'+category,title,element:records.get(category).host,side:category==='interaction'?'float':'right',...(category==='interaction'?{x:Math.max(20,inspector.ownerDocument.documentElement.clientWidth-680),y:44}:{}),...(sizes[category]?{w:sizes[category][0],h:sizes[category][1]}:{}),group:category==='interaction'?'float-professional-interaction':['appearance','transform'].includes(category)?'right-base-detail':'right-professional',hidden:true,onPlacement:({hidden})=>move(category,!hidden)})),
  attach(category,module,{first=true}={}){const r=records.get(category);if(!r||!module||r.entries.some(e=>e.module===module))return;const marker=doc.createElement('div');marker.hidden=true;if(first)r.entries.unshift({module,marker});else r.entries.push({module,marker});if(r.open){module.before(marker);if(first)r.host.prepend(module);else r.host.append(module);}syncSelection(inspector.dataset.hasSelection==='true');},
  isDetached:category=>!!records.get(category)?.open,
  syncSelection,
  destroy(){for(const key of records.keys())move(key,false);}
 };
}
