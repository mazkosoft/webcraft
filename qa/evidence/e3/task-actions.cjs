const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const fs=require('node:fs/promises'),path=require('node:path');
(async()=>{const b=await chromium.launch({headless:true,channel:process.env.WEBCRAFT_CHANNEL||'chrome'});try{
 const p=await b.newPage({viewport:{width:1440,height:900}}),l=s=>p.locator(s);
 await p.goto(process.env.STUDIO_URL);await l('#source-folder').setInputFiles(path.resolve('qa/evidence/e0-e1/art-studio'));
 await l('#source-frame[data-preview-ready=true]').waitFor();await l('[data-dom-select="#hero"]').click();await l('.edit-target-summary[data-target-key="#hero"]').waitFor();
 await l('button[data-category=layout]').click();
 const scroller=l('.source-inspector'),rows=[];
 const visibility=loc=>loc.evaluate(e=>{const r=e.getBoundingClientRect(),clip=e.closest('.source-inspector').getBoundingClientRect();return r.top>=clip.top&&r.bottom<=clip.bottom+.5&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));});
 const scroll=()=>scroller.evaluate(e=>e.scrollTop);
 const trace=async(name,steps)=>{
  const presses=[],start=await scroll();
  for(const [step,locator] of steps){const visibleWithoutScroll=await visibility(locator);await locator.click();presses.push({step,visibleWithoutScroll,scrollAfter:await scroll()});}
  rows.push({name,start,presses,pointerActions:presses.length});
 };
 const center=l('[data-layout-align="4"]'),alignment=l('[data-layout-fold=alignment]');
 const open=await alignment.getAttribute('aria-expanded')==='true';
 await trace('在已打开布局的所选 Grid 上使子项居中',open?[['点九宫格中心',center]]:[['展开对齐与分布',alignment],['点九宫格中心',center]]);
 const result=await p.frameLocator('#source-frame').locator('#hero').evaluate(e=>new Promise((ok,no)=>{let i=0;const tick=()=>{const s=getComputedStyle(e);if(s.justifyItems==='center'&&s.alignItems==='center')ok([s.justifyItems,s.alignItems]);else if(++i>120)no(Error('Grid alignment not applied'));else requestAnimationFrame(tick);};tick();}));
 rows[0].computed=result;
 await scroller.evaluate(e=>e.scrollTop=0);
 const gap=l('[data-layout-gap-preset="24"]');
 await trace('在已打开布局的所选 Grid 上设统一间距 24px',[['点 24 预设',gap]]);
 const effective=await p.frameLocator('#source-frame').locator('#hero').evaluate(e=>new Promise((ok,no)=>{let i=0;const tick=()=>{const s=getComputedStyle(e);if(s.columnGap==='24px'&&s.rowGap==='24px')ok([s.columnGap,s.rowGap]);else if(++i>120)no(Error('Grid spacing not applied'));else requestAnimationFrame(tick);};tick();}));
 rows[1].computed=effective;
 await fs.writeFile(process.env.OUT,JSON.stringify(rows,null,2)+'\n');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
