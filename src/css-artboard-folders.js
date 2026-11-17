/** Workspace folders group samples; they never create DOM containers or CSS selectors. */
export function createArtboardFolders({surface,getCards,getState,position,persist,onMove,onOrganize}){
 const document=surface.ownerDocument;const frames=new Map();let stop=null;
 function render(){const groups=new Map(),state=getState();for(const c of getCards().values()){const folder=state.items[c.rule.id]?.folder;if(folder)(groups.get(folder)||groups.set(folder,[]).get(folder)).push(c);}
  for(const [name,node]of frames)if(!groups.has(name)){node.remove();frames.delete(name);}
  for(const [name,cards]of groups){let node=frames.get(name);if(!node){node=document.createElement('div');node.className='css-folder-frame';node.dataset.sampleFolder=name;const grip=document.createElement('button');grip.className='css-folder-grip';grip.title='拖动文件夹整体整理样本，不修改网页位置';node.append(grip);surface.prepend(node);frames.set(name,node);grip.onpointerdown=e=>{
    if(e.button!==0)return;e.preventDefault();e.stopPropagation();stop?.();const start={x:e.clientX,y:e.clientY},members=[...getCards().values()].filter(c=>getState().items[c.rule.id]?.folder===name).map(c=>({c,x:c.x,y:c.y}));let moved=false;
    const move=event=>{const state=getState();let dx=(event.clientX-start.x)/state.zoom,dy=(event.clientY-start.y)/state.zoom;if(state.snap){dx=Math.round(dx/8)*8;dy=Math.round(dy/8)*8;}dx=Math.max(-Math.min(...members.map(v=>v.x)),dx);dy=Math.max(-Math.min(...members.map(v=>v.y)),dy);moved||=!!dx||!!dy;for(const v of members){v.c.x=v.x+dx;v.c.y=v.y+dy;position(v.c);}onMove();};
    const finish=()=>{document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',finish);document.removeEventListener('pointercancel',cancel);stop=null;if(moved){for(const {c}of members)getState().items[c.rule.id]={...getState().items[c.rule.id],x:c.x,y:c.y,selector:c.rule.selector};persist();onOrganize();}},cancel=()=>{for(const v of members){v.c.x=v.x;v.c.y=v.y;position(v.c);}moved=false;finish();onMove();};stop=cancel;document.addEventListener('pointermove',move);document.addEventListener('pointerup',finish,{once:true});document.addEventListener('pointercancel',cancel,{once:true});
   };}
   const x=Math.min(...cards.map(c=>c.x))-8,y=Math.max(0,Math.min(...cards.map(c=>c.y))-24),right=Math.max(...cards.map(c=>c.x+356))+8,bottom=Math.max(...cards.map(c=>c.y+(c.element.offsetHeight||300)))+8;node.style.cssText='left:'+x+'px;top:'+y+'px;width:'+(right-x)+'px;height:'+(bottom-y)+'px';node.querySelector('button').textContent=name+' · '+cards.length;
  }
 }
 return {render,destroy(){stop?.();for(const node of frames.values())node.remove();frames.clear();}};
}
