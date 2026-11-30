export function readPageView(project,path){
 const value=project.editorPageViews?.[path];
 if(!value||typeof value!=='object')return null;
 const {dimensions,view}=value;
 if(!dimensions||!view||!Number.isFinite(dimensions.width)||!Number.isFinite(dimensions.height)||
    dimensions.width<240||dimensions.width>3840||dimensions.height<240||dimensions.height>3000||
    !['desktop','tablet','mobile','landscape','custom'].includes(dimensions.device)||
    !Number.isFinite(view.zoom)||view.zoom<.15||view.zoom>3||
    !Number.isFinite(view.center?.x)||!Number.isFinite(view.center?.y))return null;
 const keys=items=>Array.isArray(items)?items.slice(0,250).filter(key=>typeof key==='string'&&key.length<=3000):[];
 return {
  dimensions:{width:dimensions.width,height:dimensions.height,device:dimensions.device,local:!!dimensions.local},
  view:{fit:!!view.fit,zoom:view.zoom,center:{x:view.center.x,y:view.center.y}},
  documentScroll:{x:Math.max(0,Number.isFinite(value.documentScroll?.x)?value.documentScroll.x:0),
   y:Math.max(0,Number.isFinite(value.documentScroll?.y)?value.documentScroll.y:0)},
  selected:keys(value.selected),collapsed:keys(value.collapsed),
  isolation:[...new Set(keys(value.isolation))].slice(0,24)
 };
}
