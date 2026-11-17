/** A single, presentation-neutral contract for what a design action may change.
 * The canvas, layers and inspector should all explain the same edit target. */
export function describeDesignerScope({keys=[],shared=false,appearancePart=null,matchCount=null,locked=false,readOnly=false,matched=true}={}) {
 const count=Array.isArray(keys)?keys.length:0;
 const mode=shared?'shared':appearancePart?'appearance':count>1?'multiple':count===1?'instance':'empty';
 const scopeLabel={shared:'共享样式',appearance:'对象外观',multiple:'多个对象',instance:'当前对象',empty:'无选择'}[mode];
 const impacted=shared?(Number.isSafeInteger(matchCount)&&matchCount>=0?matchCount:null):count;
 const impactLabel=mode==='shared'?(impacted===null?'修改所有匹配此规则的对象':`预计影响 ${impacted} 个匹配对象`):mode==='appearance'?'只修改当前对象的外观层':mode==='multiple'?`同时修改 ${count} 个选中对象`:mode==='instance'?'只修改当前选中的对象':'在画布中选择对象以开始编辑';
 const reason=readOnly?'此共享样式为只读，不能直接修改':locked?'选中对象已锁定':!matched?'当前对象不属于此共享样式':null;
 return {mode,scopeLabel,impactLabel,impactCount:impacted,editable:(count>0||shared)&&!locked&&!readOnly&&matched,reason};
}

/** Return a selection path only when an actual selected object has matching metadata.
 * An empty selection can compare equal to the absent info selector (undefined).
 * Never read ancestors from null while publishing empty edit context. */
export function selectionAncestors(info,keys=[]){
 if(!info||!Array.isArray(keys)||keys.length!==1||info.selector!==keys[0])return [];
 return Array.isArray(info.ancestors)?info.ancestors:[];
}

/** The document status is separate from object and tool feedback. */
export function describeDocumentStatus({phase='saved',pendingSource=false,conflict=false}={}){
 if(conflict)return {state:'warning',label:'源码与画布存在修改冲突',detail:'请确认要保留哪一份修改'};
 if(pendingSource)return {state:'warning',label:'源码尚未应用',detail:'应用源码后才会进入文档历史'};
 if(phase==='saving')return {state:'saving',label:'正在保存',detail:'修改正写入本地文档'};
 if(phase==='dirty')return {state:'dirty',label:'未保存',detail:'修改待写入本地文档'};
 if(phase==='failed')return {state:'error',label:'保存失败',detail:'请立即导出备份以免丢失数据'};
 return {state:'saved',label:'已保存',detail:'修改已保存到当前浏览器'};
}

/** The 3 edit ranges are a Studio policy, not a claim about the imported
 * project's own @media or @container rules. Always communicate that boundary. */
export function describeViewportScope(width,{local=false}={}){
 const n=Number(width);
 if(!Number.isFinite(n)||n<240||n>3840)throw Error('画布宽度必须在 240–3840px 之间');
 const band=n<=480?'mobile':n<=991?'tablet':'desktop';
 const ranges={mobile:'≤480px',tablet:'481–991px',desktop:'≥992px'};
 return {band,range:ranges[band],label:local?`仅 ${ranges[band]}`:'所有宽度',
  detail:local?`仅当前编辑器宽度档 ${ranges[band]}。导入网页的原始媒体查询仍然保留。`:'修改基础样式，可能影响所有屏幕；原项目自己的媒体查询仍可覆盖它。'};
}
