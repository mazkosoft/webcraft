import {styleCatalog,stylePages} from './css-source.js';
import {splitCSSList} from './css-paint-model.js';
import {managedSiteTheme,planSiteTheme} from './site-design-theme.js';

export const siteStyleRoles=Object.freeze({
 frame:'内容框',heading:'标题栏',text:'文字',button:'主按钮',secondary:'次按钮',navigation:'导航'
});
export const siteStyleDefaultPrefix='--webcraft-default-';
const starterAppearance={
 frame:['基础内容框','background-color:#f8f8f8;border:1px solid #d5d5d5;border-radius:8px'],
 heading:['基础标题栏','background-color:#ededed;color:#222;font-weight:700'],
 text:['基础正文','color:#303030;font-family:system-ui,sans-serif;line-height:1.6'],
 button:['基础主按钮','background-color:#343e49;color:#fff;border:1px solid #343e49;border-radius:6px'],
 secondary:['基础次按钮','background-color:#fff;color:#343e49;border:1px solid #a6afb7;border-radius:6px'],
 navigation:['基础导航','background-color:#f5f5f5;color:#333']
};
export const starterSiteStyleNames=Object.freeze(Object.fromEntries(Object.entries(starterAppearance).map(([role,[name]])=>[role,'hs-style-'+name])));
export function starterSiteFiles(project){
 const plan=planSiteTheme(project,[project.entry]);
 if(!plan.linked.length)return project.files;
 const defaults=Object.entries(starterSiteStyleNames).map(([role,name])=>'  '+siteStyleDefaultPrefix+role+': '+name+';').join('\n');
 const rules=Object.entries(starterAppearance).map(([role,[,css]])=>'.'+starterSiteStyleNames[role]+'{'+css+'}').join('\n');
 const encode=text=>String.fromCharCode(...new TextEncoder().encode(text));
 const changed=new Map(plan.after.map(file=>[file.path,file]));
 const stylesheet=changed.get(plan.key);
 if(!stylesheet)return project.files;
 stylesheet.data=btoa(atob(stylesheet.data).replace('}',encode(defaults)+'\n}')+encode('\n'+rules+'\n'));
 return project.files.map(file=>{
  const next=changed.get(file.path);changed.delete(file.path);return next||file;
 }).concat([...changed.values()]);
}
export const namedSiteStyle=rule=>rule?.selector?.startsWith('.hs-style-')?rule.selector.slice('.hs-style-'.length).replace(/::(?:before|after)$/,''):null;

// Some browsers serialize a platform font ending in a digit as a CSS escape.
export function portableSiteFontFamily(value){
 if(!value?.includes('\\'))return value;
 try{return splitCSSList(value).map(part=>{
  if(!part.includes('\\'))return part;
  const decoded=part.replace(/\\([0-9a-f]{1,6})\s?/gi,(token,digits)=>String.fromCodePoint(parseInt(digits,16)));
  const name=decoded.replace(/^(['"])(.*)\1$/,'$2');
  return /^[\p{L}\p{N} _-]+$/u.test(name)?'"'+name+'"':part;
 }).join(', ');}catch{return value;}
}

/** Store defaults beside the existing shared declarations so file history owns both. */
export function siteStyleRules(project){
 const key=managedSiteTheme(project);
 if(!key)return {};
 return Object.fromEntries(styleCatalog(project).flatMap(rule=>rule.key===key&&!rule.conditions.length&&/^\.hs-style-[\p{L}\p{N}_-]+$/u.test(rule.selector)?[[rule.selector.slice(1),rule.css]]:[]));
}

export function siteStyleDefaults(project,page){
 const key=managedSiteTheme(project);
 if(!key||page&&!stylePages(project,key).includes(page))return {};
 const rules=styleCatalog(project).filter(rule=>rule.key===key&&!rule.conditions.length);
 const declarations=rules.find(rule=>rule.selector===':root')?.css||{};
 const result={};
 for(const role of Object.keys(siteStyleRoles)){
  const name=declarations[siteStyleDefaultPrefix+role];
  const rule=typeof name==='string'&&/^[\p{L}\p{N}_-]+$/u.test(name)&&rules.find(item=>item.selector==='.'+name);
  if(rule)result[role]=name;
 }
 return result;
}

function roleOf(patch,kind){
 if(kind==='secondary')return 'secondary';
 const tag=patch.element?.snapshot?.tag||'';
 if(tag==='button')return 'button';
 if(tag==='nav')return 'navigation';
 if(tag==='header'||/^h[1-6]$/.test(tag))return 'heading';
 if(tag==='p'||patch.element?.kind==='text')return 'text';
 if(['section','article','main','div','aside','footer'].includes(tag))return 'frame';
 return '';
}

export function applyDefaultSiteStyle(project,page,patch,kind){
 if(!patch?.element||project.editorStylePage===page)return;
 const name=siteStyleDefaults(project,page)[roleOf(patch,kind)];
 if(!name)return;
 const classes=(patch.attributes?.class||patch.element.snapshot?.attrs?.class||'').split(/\s+/).filter(Boolean);
 (patch.attributes??={}).class=[...new Set([...classes,name])].join(' ');
}
