/** Shared UI contract derived from the actual selected nodes and editing scope. */
export function describeEditContext({keys=[],part=null,scope='local',matchedKeys=[],locked=false,readOnly=false,info=null}={}){
 const single=keys.length===1,shared=scope==='shared',collective=keys.length>1&&!shared&&!part,editable=(single||collective)&&!locked&&!readOnly;
 const appearance=part?info?.appearance?.find(item=>item.part===part):null;
 const matched=!shared||matchedKeys.includes(keys[0]);
 const geometry=editable&&matched&&info?.nodeType!==3&&(!part||appearance?.geometry?.editable!==false);
 const structure=!shared&&!part&&!locked&&!readOnly;
 const drawing=!shared&&!part;
 const tools={cursor:true,hand:true,zoom:true,gradient:single&&editable&&matched&&!(shared&&info?.namespace==='http://www.w3.org/2000/svg'),text:shared?editable&&matched:drawing,rect:drawing,rounded:drawing,ellipse:drawing,line:drawing,polygon:drawing,pen:drawing,path:single&&editable&&!part};
 const name=single?(info?.name||keys[0]):keys.length?'已选择 '+keys.length+' 个对象':'未选择对象';
 const label=name+(part?' / '+(appearance?.name||'::'+part):'');
 const reason=readOnly?'源规则当前只读':locked?'对象已锁定':!single&&!collective?'选择一个对象后编辑':!matched?'所选对象不属于当前共享样式':part&&appearance?.geometry?.editable===false?'此外观随排版，没有独立变形边界':'';
 return {keys:[...keys],part,scope,label,geometry,structure,editable:editable&&matched,tools,reason};
}
