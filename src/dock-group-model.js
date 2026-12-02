export const dockSides=['left','right','top','bottom'];
const sides=[...dockSides,'float'];
const finite=(v,f)=>Number.isFinite(Number(v))?Number(v):f;
const safeId=id=>typeof id==='string'&&/^[\w-]{1,120}$/.test(id)&&!['__proto__','constructor','prototype'].includes(id);
export function normalizeDockGroups(value){const out={};for(const [id,g] of Object.entries(value||{})){if(!safeId(id)||!g||typeof g!=='object')continue;out[id]={active:safeId(g.active)?g.active:null,mode:['tabs','stack','icons'].includes(g.mode)?g.mode:null,weight:Math.max(.05,Math.min(20,finite(g.weight,1))),order:finite(g.order,0),collapsed:!!g.collapsed,...(g.manualSize===true?{manualSize:true}:{})};}return out;}
export function dockGroups(state,panelIds,side){const groups=new Map();for(const id of panelIds){const panel=state.panels[id];if(!panel||panel.hidden||panel.side!==side)continue;const group=safeId(panel.group)?panel.group:side;panel.group=group;if(!groups.has(group))groups.set(group,[]);groups.get(group).push(id);}return [...groups].map(([id,ids])=>({id,ids:ids.sort((a,b)=>(state.panels[a].tabOrder??0)-(state.panels[b].tabOrder??0))})).sort((a,b)=>(state.groups[a.id]?.order??(a.id==='left-lower'?1:0))-(state.groups[b.id]?.order??(b.id==='left-lower'?1:0)));}
export function placeDockPanel(state,id,{side,group=null,position='tab',tab=null,tabAfter=false}){const panel=state.panels[id];if(!panel||!sides.includes(side))return false;const others=Object.keys(state.panels).filter(key=>key!==id);const groups=dockGroups(state,others,side);const target=groups.find(g=>g.id===group);let dest;
 if(side==='float'){dest=target?.id||uniqueGroup(state,'float-'+id,[id]);}
 else if(position==='tab'){dest=target?.id||groups.at(-1)?.id||side;}
 else{dest='split-'+id;let n=1;while(others.some(key=>state.panels[key].group===dest))dest='split-'+id+'-'+n++;const order=groups.map(g=>g.id);const index=target?order.indexOf(target.id)+(position==='after'?1:0):order.length;order.splice(index,0,dest);for(const [i,g] of order.entries())(state.groups[g]??={active:null,mode:null,weight:1,collapsed:false}).order=i;}
 const rect=side==='float'&&target&&dest===target.id?{...state.panels[target.ids[0]]}:null;
 panel.side=side;panel.group=dest;panel.collapsed=false;const siblings=dockGroups(state,others,side).find(g=>g.id===dest)?.ids||[];const tabIndex=tab?siblings.indexOf(tab):-1;siblings.splice(tabIndex<0?siblings.length:tabIndex+(tabAfter?1:0),0,id);for(const [index,key]of siblings.entries())state.panels[key].tabOrder=index;const g=state.groups[dest]??={active:null,mode:null,weight:1,order:0,collapsed:false};g.active=id;g.collapsed=false;if(rect)syncFloatRect(state,id,rect);return true;
}

function uniqueGroup(state,base,exclude=[]){let id=base,n=1;while(Object.keys(state.panels).some(k=>!exclude.includes(k)&&state.panels[k].group===id))id=base+'-'+n++;return id;}
export function groupMembers(state,id){const p=state.panels[id];if(!p)return [];return Object.keys(state.panels).filter(k=>state.panels[k].side===p.side&&(state.panels[k].group||state.panels[k].side)===(p.group||p.side)).sort((a,b)=>(state.panels[a].tabOrder??0)-(state.panels[b].tabOrder??0));}
export function syncFloatRect(state,id,rect){const p=state.panels[id];if(p?.side!=='float')return;for(const key of groupMembers(state,id))for(const prop of ['x','y','w','h'])if(Number.isFinite(rect[prop]))state.panels[key][prop]=rect[prop];}
export function placeDockGroup(state,id,{side,group=null,position='tab',tab=null,tabAfter=false}){
 const panel=state.panels[id];if(!panel||!sides.includes(side))return false;
 const source=panel.group||panel.side,ids=groupMembers(state,id);
 const old=state.groups[source]??={active:id,mode:null,weight:1,order:0,collapsed:false};
 const active=ids.includes(old.active)&&!state.panels[old.active].hidden?old.active:id;
 const others=Object.keys(state.panels).filter(k=>!ids.includes(k)),groups=dockGroups(state,others,side),target=groups.find(g=>g.id===group);
 const merge=position==='tab'&&!!target,dest=merge?target.id:source;
 const rect=merge&&side==='float'?{...state.panels[target.ids[0]]}:null;
 if(!merge&&side!=='float'){
  const order=groups.map(g=>g.id),i=target?order.indexOf(target.id)+(position==='after'?1:0):order.length;
  order.splice(i,0,dest);order.forEach((g,i)=>(state.groups[g]??={active:null,mode:null,weight:1,collapsed:false}).order=i);
 }
 const siblings=merge?Object.keys(state.panels).filter(k=>!ids.includes(k)&&state.panels[k].side===side&&state.panels[k].group===dest).sort((a,b)=>(state.panels[a].tabOrder??0)-(state.panels[b].tabOrder??0)):[];
 const index=tab?siblings.indexOf(tab):-1;siblings.splice(index<0?siblings.length:index+(tabAfter?1:0),0,...ids);
 ids.forEach(k=>{const p=state.panels[k];p.side=side;p.group=dest;p.collapsed=false;});
 siblings.forEach((k,i)=>state.panels[k].tabOrder=i);
 const g=state.groups[dest]??={active:null,mode:null,weight:1,order:0,collapsed:false};g.active=active;g.collapsed=false;
 if(side==='float')syncFloatRect(state,active,rect||state.panels[id]);return true;
}
