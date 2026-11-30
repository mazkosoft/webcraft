import {styleCatalog,stylePages} from './css-source.js';
import {managedSiteTheme} from './site-design-theme.js';
import {siteStyleDefaults} from './site-style-defaults.js';
import {sourceHash} from './source-bindings.js';

export const siteGuideSteps=['theme','appearance','components','responsive','interaction','delivery'];
const templateSiteSteps=['theme','appearance','interaction','responsive','components','delivery'];
export const siteGuideStepsFor=progress=>progress?.template?templateSiteSteps:siteGuideSteps;
export const siteGuideDevices=['desktop','tablet','mobile'];
const deliveryItems=['inspection','backup','export'];
const appearanceKeys=new Set(['background','background-color','background-image','border','border-radius','box-shadow','color','font-family','filter','opacity']);

export function createSiteGuide(){
 return {index:0,skipped:[],devices:[],preview:null,delivery:{}};
}
export function normalizeSiteGuide(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||!Number.isInteger(value.index)||value.index<0||value.index>siteGuideSteps.length||
    !Array.isArray(value.skipped)||new Set(value.skipped).size!==value.skipped.length||value.skipped.some(step=>!siteGuideSteps.includes(step))||
    !Array.isArray(value.devices)||new Set(value.devices).size!==value.devices.length||value.devices.some(device=>!siteGuideDevices.includes(device))||
    value.preview!==null&&(typeof value.preview!=='string'||!/^[\da-f]{1,8}$/.test(value.preview))||
    !value.delivery||typeof value.delivery!=='object'||Array.isArray(value.delivery)||
    Object.entries(value.delivery).some(([item,done])=>!deliveryItems.includes(item)||done!==true))
  throw Error('网站实战引导记录格式无效');
 return {index:value.index,skipped:[...value.skipped],devices:[...value.devices],preview:value.preview,delivery:{...value.delivery}};
}
const visible=patch=>patch&&!patch.design?.deleted&&!patch.design?.hidden;
export function interactionStamp(patches){
 const parts=Object.entries(patches||{}).filter(([,patch])=>visible(patch)&&(patch.behavior||patch.motion||Object.keys(patch.states||{}).some(key=>key!=='transitionMs')))
  .map(([key,patch])=>[key,patch.behavior||null,patch.motion||null,patch.states||null]);
 return parts.length?sourceHash(JSON.stringify(parts)):null;
}
export function siteGuideFacts(progress,project){
 const scope=project.patches?.[progress.page]||{},region=scope[progress.region],themeKey=managedSiteTheme(project),site=progress.site;
 const defaults=siteStyleDefaults(project,progress.page);
 const theme=!!(defaults.frame&&defaults.button)||themeKey&&stylePages(project,themeKey).includes(progress.page)&&styleCatalog(project).some(rule=>rule.key===themeKey&&rule.selector==='body'&&rule.css['font-family']?.includes('var(--site-font'));
 const appearance=visible(region)&&(Object.keys(region.css||{}).some(key=>appearanceKeys.has(key))||
  region.design?.gradient||region.design?.background||Object.keys(region.appearance||{}).length);
 const instances=new Map();
 for(const [page,patches] of Object.entries(project.patches||{}))for(const patch of Object.values(patches)){
  const reference=patch.componentRef;
  if(!reference||!visible(patch)||!project.components?.some(master=>master.id===reference.masterId))continue;
  const entry=instances.get(reference.masterId)||{pages:new Set(),override:false};
  entry.pages.add(page);entry.override||=Object.keys(reference.overrides||{}).length>0;
  instances.set(reference.masterId,entry);
 }
 const component=[...instances.values()].some(entry=>entry.pages.size>=2&&entry.override);
 const responsive=siteGuideDevices.every(device=>site.devices.includes(device));
 const interaction=site.preview!==null&&Object.values(project.patches||{}).some(patches=>interactionStamp(patches)===site.preview);
 const facts={theme:!!theme,appearance:!!appearance,components:component,responsive,interaction,delivery:deliveryItems.every(item=>site.delivery[item]===true)};
 return siteGuideStepsFor(progress).map(step=>facts[step]);
}
export function reconcileSiteGuide(progress,project){
 const facts=siteGuideFacts(progress,project),steps=siteGuideStepsFor(progress),index=steps.findIndex((step,i)=>!facts[i]&&!progress.site.skipped.includes(step));
 return {...progress.site,index:index<0?steps.length:index};
}
