import {managedSiteTheme,planSiteTheme} from './site-design-theme.js';
import {sourcePages} from './source-project.js';
import {appendRule,editRule,styleCatalog} from './css-source.js';

/** Keep site CSS, its image and all linked pages in a single reversible edit. */
export function planSiteCursor(project,asset){
 const plan=asset?planSiteTheme(project,sourcePages(project)):null;
 const key=plan?.key||managedSiteTheme(project);
 if(asset&&!plan.linked.length)throw Error('当前网页不能安全使用公共光标样式');
 if(!key)return null;
 const changes=new Map((plan?.after||[]).map(file=>[file.path,file]));
 const staged={...project,files:project.files.map(file=>{
  if(!changes.has(file.path))return {...file};
  const next=changes.get(file.path);changes.delete(file.path);return next;
 }).concat([...changes.values()])};
 if(asset)staged.files.push(asset);
 const selector=':root:where(html)';
 let rule=styleCatalog(staged).find(rule=>rule.key===key&&rule.selector===selector&&!rule.conditions.length);
 if(!rule&&!asset||!asset&&!rule.css.cursor)return null;
 if(!rule)rule=appendRule(staged,key,selector).rule;
 editRule(staged,rule.id,{cursor:asset?'url("'+asset.path+'") 0 0, auto':null});
 const originals=new Map(project.files.map(file=>[file.path,file]));
 const after=staged.files.filter(file=>originals.get(file.path)?.data!==file.data);
 const before=after.map(file=>originals.get(file.path)).filter(Boolean);
 const size=[...before,...after].reduce((total,file)=>total+file.data.length,0);
 if(size>8e6)throw Error('相关页面过大，无法保留完整撤销记录');
 return {kind:'styles',label:asset?'设置网站光标':'清除网站光标',path:project.entry,reloadPreview:true,
  before:{files:before,bindings:plan?.beforeBindings||{}},after:{files:after,bindings:plan?.afterBindings||{}}};
}
