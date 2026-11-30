import test from 'node:test';
import assert from 'node:assert/strict';
import {createSiteGuide,normalizeSiteGuide,siteGuideFacts,reconcileSiteGuide,interactionStamp} from '../src/guided-site-model.js';
import {siteThemeMarker} from '../src/site-design-theme.js';
const file=(path,data)=>({path,data:Buffer.from(data).toString('base64')});
test('site guide computes milestones from actual CSS, appearance, linked masters and interaction data',()=>{
 const region='[data-studio-added="region"]',patch={css:{'background-color':'#fff'},states:{hover:{color:'#000'}}};
 const ref={componentRef:{masterId:'nav',overrides:{design:{height:100}}}};
 const project={files:[
  file('index.html','<link rel="stylesheet" href="webcraft-theme.css">'),
  file('webcraft-theme.css',siteThemeMarker+'\nbody{font-family:var(--site-font)}')],
  components:[{id:'nav'}],patches:{'index.html':{[region]:patch,nav:ref},'work.html':{nav:{...ref}}}};
 const progress={region,page:'index.html',site:{...createSiteGuide(),devices:['desktop','tablet','mobile'],preview:interactionStamp(project.patches['index.html'])}};
 assert.deepEqual(siteGuideFacts(progress,project),[true,true,true,true,true,false]);
 assert.equal(reconcileSiteGuide(progress,project).index,5);
 delete project.patches['work.html'].nav;
 assert.equal(reconcileSiteGuide(progress,project).index,2);
 progress.site.skipped=['components','delivery'];
 assert.equal(reconcileSiteGuide(progress,project).index,6);
 assert.equal(siteGuideFacts(progress,project)[2],false);
});
test('interaction or review evidence cannot be fabricated by changing the visible step',()=>{
 const site=normalizeSiteGuide({...createSiteGuide(),index:6,delivery:{backup:true}});
 assert.equal(reconcileSiteGuide({page:'index.html',site},{files:[]}).index,0);
 assert.throws(()=>normalizeSiteGuide({...site,devices:['mobile','mobile']}));
 assert.throws(()=>normalizeSiteGuide({...site,preview:'unsupported'}));
});
