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
 return {panels:definitions.map(([category,title])=>({id:'professional-'+category,title,element:records.get(category).host,side:'right',group:['appearance','transform'].includes(category)?'right-base-detail':'right-professional',hidden:true,onPlacement:({hidden})=>move(category,!hidden)})),
  attach(category,module){const r=records.get(category);if(!r||!module||r.entries.some(e=>e.module===module))return;const marker=doc.createElement('div');marker.hidden=true;r.entries.unshift({module,marker});if(r.open){module.before(marker);r.host.prepend(module);}syncSelection(inspector.dataset.hasSelection==='true');},
  isDetached:category=>!!records.get(category)?.open,
  syncSelection,
  destroy(){for(const key of records.keys())move(key,false);}
 };
}
