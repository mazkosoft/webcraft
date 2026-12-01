const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.env.OUT;
const pages=[
 {path:'index.html',label:'NIGHT INDEX',eyebrow:'01 / INDEPENDENT NIGHT CULTURE',title:'NIGHT INDEX',kicker:'地下声场与视觉档案',body:'在午夜之后，海报、低频和城市的边缘才开始说话。NIGHT INDEX 收集独立舞池的即时视觉与实体印刷。',cards:[['VOL. 01 / UNDERCURRENT','低频、机械感与冷色灯光。第一期刊载两组海报与当晚声音笔记。'],['LOOKING FOR THE AFTERIMAGE','留在灯熄之后的形状。把海报带回工作室，翻到背面再看一次。']]},
 {path:'archive.html',label:'档案',eyebrow:'02 / THE ARCHIVE',title:'声音与海报档案',kicker:'POSTERS · SESSIONS · FIELD NOTES',body:'按视觉线索回看每一个夜晚。从水银般的光到带颗粒的印刷，档案保留作者和场地的原始笔记。',cards:[['01 / 水银之夜','黑底冷银海报。高对比的金属纹理把场地灯和声音混在一起。'],['02 / 消失中的频率','荧光绿的印刷试样和双声道现场笔记。用透明色块保留了过曝区域。']]},
 {path:'visit.html',label:'来访',eyebrow:'03 / COME THROUGH',title:'如何来访',kicker:'场地导览与入场信息',body:'先看当天的入场通知，再从街角沿着深灰色墙面走向地下一层。若是第一次来，可以从末段认识舞池。',cards:[['入场 / DOORS','建议提前二十分钟到达。现场光线很低，入口处会有人协助找到寄存区。'],['友好提醒 / ACCESS','靠入口一侧是较安静的休息区。需要无台阶路线时，请先在门口向工作人员确认。']]}
];
(async()=>{
 await fs.mkdir(out,{recursive:true});
 const b=await chromium.launch({channel:'chrome',headless:true}),p=await b.newPage({viewport:{width:1600,height:1000},locale:'zh-CN',acceptDownloads:true});
 p.setDefaultTimeout(7000);
 const records=[],errors=[],l=s=>p.locator(s),f=p.frameLocator('#source-frame');
 p.on('pageerror',e=>errors.push(e.message));
 const note=(kind,name,value)=>{records.push({kind,name,value});console.log(records.length,kind,name,value??'');};
 const snap=async name=>{await p.mouse.move(3,3);await p.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});};
 const ready=()=>l('#source-frame[data-preview-ready=true]').waitFor();
 const live=()=>p.frames().find(x=>x.parentFrame());
 const key=async n=>'[data-studio-added="'+await n.getAttribute('data-studio-added')+'"]';
 const target=async n=>{const k=await key(n);await click('[data-dom-select='+JSON.stringify(k)+']');await l('.edit-target-summary[data-target-key='+JSON.stringify(k)+']').waitFor();};
 async function reveal(sel){
  const x=l(sel.replaceAll(':visible','')).first();await x.waitFor({state:'attached'});
  const fold=await x.evaluate(e=>e.closest('.layout-section-content[hidden]')?.closest('[data-layout-section]')?.dataset.layoutSection||null);
  if(fold)await l('[data-layout-fold='+fold+']:visible').first().click();
  const ds=await x.evaluate(e=>{const out=[];for(let d=e.parentElement;d;d=d.parentElement)if(d.localName==='details'&&!d.open&&!d.querySelector(':scope>summary')?.contains(e)){d.dataset.qaOpen=String(window.qaOpen=(window.qaOpen||0)+1);out.unshift(d.dataset.qaOpen);}return out;});
  for(const id of ds)await l('[data-qa-open="'+id+'"]>summary').click();
  return x;
 }
 const click=async s=>(await reveal(s)).click();
 const fill=async(s,v)=>{const node=await reveal(s);await node.fill(v);return node;};
 const picker=async v=>{await l('#picker-hex').fill(v);await l('[data-picker=apply]').click();};
 const field=async(s,v)=>{const node=await reveal(s);if(await node.getAttribute('type')==='color'){
  const chip=node.locator('xpath=ancestor::label[1]').locator('.color-chip').first();
  if(await chip.isVisible()){await chip.click();await picker(v);}else await node.fill(v);
 }else{await node.fill(v);await node.press('Tab');}};
 const opt=async(s,v)=>(await reveal(s)).selectOption(v);
 async function category(k){const x=l('button[data-category="'+k+'"]:visible').first();if(await x.getAttribute('aria-selected')!=='true'||k==='interaction')await x.click();}
 async function quick(kind){if(!await l('.dom-quick-add').evaluate(d=>d.open))await click('.dom-quick-add>summary');await click('[data-quick-add="'+kind+'"]');note('visual','插入 '+kind);}
 async function changePage(name){if(await l('#source-entry').inputValue()!==name){await opt('#source-entry',name);await l('#source-frame[src*="/'+name+'"][data-preview-ready=true]').waitFor();}}
 async function region(){
  await f.locator('body').press('Escape');const nodes=f.locator('body > section[data-studio-added]'),n=await nodes.count();
  await quick('section');const node=nodes.nth(n);await node.waitFor();return node;
 }
 async function text(node,value){
  await node.dblclick();const ed=node.locator('xpath=self::*[@contenteditable="true"]');await ed.waitFor();
  await p.keyboard.insertText(value);await ed.press('Control+Enter');await node.getByText(value,{exact:true}).waitFor();note('visual','画布文字',value);
 }
 async function addText(parent,value,style){
  await target(parent);const nodes=parent.locator(':scope > p[data-studio-added]'),n=await nodes.count();
  await quick('paragraph');const node=nodes.nth(n);await node.waitFor();await text(node,value);
  await category('text');
  for(const [prop,val] of Object.entries(style)){
   const s='[data-module=type] [data-css="'+prop+'"]';
   if(prop==='font-weight')await opt(s,val);else await field(s,val);
   note('visual','字符/段落 '+prop,val);
  }
  return node;
 }
 const style=(size,color,family='system-ui',weight='400',line)=>({'font-family':family,'font-size':String(size),'font-weight':weight,'line-height':String(line||Math.ceil(size*1.38)),color});
 async function sectionLayout(node,pad,gap){
  await target(node);await category('layout');
  await click('[data-layout-edit=mode][data-value=column]:visible');
  await field('[data-layout-input=padding-top]:visible',String(pad));
  await click('[data-layout-gap-preset="'+gap+'"]:visible');
  note('visual','纵排 / 联动内边距 / 间距',{pad,gap});
 }
 async function appearance(node,color,radius){
  await target(node);await category('appearance');
  await click('[data-background-mode=solid]');
  await picker(color);
  if(radius)await field('[data-module=effects] [data-css=border-radius]',String(radius));
  note('visual','纯色与圆角',{color,radius});
 }
 async function img(parent,file){
  await target(parent);const box=await parent.boundingBox();
  await parent.dblclick({position:{x:Math.min(500,box.width*.8),y:Math.min(35,box.height*.25)}});
  const before=await f.locator('img[data-studio-added]').count();
  const choose=p.waitForEvent('filechooser');await quick('image');await(await choose).setFiles(path.resolve(__dirname,file));
  const node=f.locator('img[data-studio-added]').nth(before);await node.waitFor();await target(node);
  await category('transform');const flow=l('button[data-layout-mode=flow]:visible').first();await flow.click();
  await node.evaluate(e=>new Promise((resolve,reject)=>{const end=performance.now()+4500;const tick=()=>getComputedStyle(e).position==='static'?resolve():performance.now()>end?reject(Error('image not in flow')):requestAnimationFrame(tick);tick();}));
  await category('layout');await opt('[data-size-constraint]:visible','width');await fill('[data-size-constraint-value]:visible','100%');await click('[data-apply-size-constraint]:visible');
  await opt('[data-size-constraint]:visible','max-width');await fill('[data-size-constraint-value]:visible','850px');await click('[data-apply-size-constraint]:visible');
  await opt('[data-size-constraint]:visible','height');await fill('[data-size-constraint-value]:visible','auto');await click('[data-apply-size-constraint]:visible');
  note('visual','本地图片、回到文档流、宽度100% / 最大850px / 高度自动');
  return node;
 }
 async function save(){await p.keyboard.press('Control+s');await l('#source-save-state[data-state=saved]').waitFor({state:'attached'});note('workflow','保存');}
 async function downloads(sel,name){const pending=p.waitForEvent('download');await click(sel);const dl=await pending.catch(async e=>{throw Error((await l('.export-result').textContent().catch(()=>''))||e.message);});await dl.saveAs(path.join(out,name));note('workflow','下载 '+name);}
 try{
  await p.goto(process.env.STUDIO_URL);await click('#home-new');await ready();
  assert.equal(await f.locator('[data-studio-added]').count(),0);note('workflow','初始空白画布');
  p.once('dialog',d=>d.accept('NIGHT INDEX'));await click('#source-project-name');
  await click('#m5-open');await fill('#m5-new-name','NIGHT INDEX · 共享导航');await click('#m5-create-nav');
  const navID=await l('[data-m5-insert]').first().getAttribute('data-m5-insert');
  await click('[data-m5-insert="'+navID+'"]');await f.locator('body>nav').waitFor();
  for(const x of pages.slice(1)){
   await fill('#m5-page-name',x.label);await fill('#m5-page-slug',x.path.split('.')[0]);
   await opt('#m5-page-mode','shared');await opt('#m5-page-master',navID);await click('#m5-page-create');
   await l('#source-frame[src*="/'+x.path+'"][data-preview-ready=true]').waitFor();
   await f.locator('body>nav').waitFor();note('visual','创建关联页面',x.path);
  }
  await click('[data-m5-pick="'+navID+'"]');await field('#m5-nav-bg','#201c29');await field('#m5-nav-color','#fff1db');
  await fill('#m5-nav-links',pages.map(x=>x.label+'|'+x.path).join('\n'));await click('#m5-nav-save');await f.locator('nav a[href="visit.html"]').waitFor();note('visual','更新共享导航的链接与配色');
  await click('#m5-close');await changePage('archive.html');await target(f.locator('body>nav'));
  await click('#m5-open');await fill('#m5-local-height','74');await click('#m5-height-apply');await click('#m5-close');note('visual','仅档案页导航高度',74);
  for(const [i,x] of pages.entries()){
   await changePage(x.path);
   const hero=await region();await sectionLayout(hero,28,16);await appearance(hero,i===2?'#262230':'#211d30');
   await addText(hero,x.eyebrow,style(12,'#cfe791','monospace','700',18));
   await addText(hero,x.title,style(i===0?45:34,'#fff1da','system-ui','700',i===0?54:44));
   await addText(hero,x.kicker,style(18,'#e3bacc','monospace','700',24));
   await addText(hero,x.body,style(16,'#fff1da','system-ui','400',26));
   if(i<3){
    const asset=['night-index-art.png','night-index-archive.png','night-index-visit.png'][i];
    const poster=await img(hero,asset);note('visual','置入该页独立图像',asset);
    assert.equal(await poster.evaluate(e=>e.naturalWidth),1120);
    if(i===0){
     await target(hero);await quick('button');const button=hero.locator('button[data-studio-added]').last();await button.waitFor();
     await text(button,'切换主海报');await category('interaction');
     await opt('[data-state-picker]','hover');await field('[data-state-prop=background-color]','#cce196');await field('[data-state-prop=color]','#201c29');
     await opt('[data-behavior-layer]',await key(poster));await opt('[data-behavior-action]','toggle-hidden');await click('[data-apply-behavior]');
     note('visual','按钮悬停与点击：按图层指定目标');
     const close=l('[data-panel=professional-interaction] .dock-hide:visible,[data-panel=professional-interaction] .dock-group-close:visible').first();if(await close.isVisible())await close.click();
    }
   }
   const grid=await region();await target(grid);await category('layout');
   await click('[data-layout-edit=mode][data-value=grid]:visible');
   await field('[data-layout-input=auto-columns]:visible','260');await click('[data-layout-auto]:visible');
   await field('[data-layout-input=padding-top]:visible','24');await click('[data-layout-gap-preset="16"]:visible');note('visual','自适应网格 / 260px 最小列宽 / 间距');
   await appearance(grid,'#14131a');
   for(const [j,card] of x.cards.entries()){
    await target(grid);await quick('section');
    const node=grid.locator(':scope > section[data-studio-added]').nth(j);await node.waitFor();
    await sectionLayout(node,20,8);await appearance(node,j===0?'#373044':'#2b293a',12);
    await addText(node,card[0],style(18,'#d0e5a4','monospace','700',24));
    await addText(node,card[1],style(15,'#f4ede2','system-ui','400',24));
    if(j===0){await target(node);await category('layer-effects');await click('.local-shadow-stack [data-css-paint-add="box-shadow"]');note('visual','图层效果：添加投影');}
   }
   const footer=await region();await sectionLayout(footer,20,8);await appearance(footer,'#201c29');
   await addText(footer,['NIGHT INDEX / PUBLICATION NO. 01','NIGHT INDEX / FIELD ARCHIVE','NIGHT INDEX / VENUE GUIDE'][i],style(12,'#cfe791','monospace','700',18));
   if(i===0){
    await target(hero);await category('appearance');await click('[data-background-mode=gradient]');
    await opt('[data-grad-type]:visible','linear');
    for(const [spot,color] of [[0,'#252036'],[1,'#3b304e']]){
     await click('[data-grad-stop=color][data-index="'+spot+'"]:visible');
     const gradColor=l('[data-grad-value=color]:visible');if(await gradColor.count())await field('[data-grad-value=color]:visible',color);
    }
    note('visual','外观渐变（线性）');
   }
   await f.locator('body').press('Escape');await f.locator('body').evaluate(e=>e.ownerDocument.defaultView.scrollTo(0,0));
   await snap('editor-'+i);
  }
  await changePage('index.html');await save();
  await click('#source-close');await click('#home-resume');await ready();
  await f.getByText('地下声场与视觉档案',{exact:true}).waitFor();
  await click('#source-export-top');await opt('#source-export-mode','static');await downloads('[data-export-confirm]','NIGHT-INDEX-static.zip');await click('[data-export-cancel]');
  await downloads('#source-backup','NIGHT-INDEX-editable.json');
  assert.deepEqual(errors,[]);
 }catch(e){await snap('failure').catch(()=>{});throw e;}
 finally{const counts=Object.fromEntries(['visual','advanced','workflow'].map(k=>[k,records.filter(r=>r.kind===k).length]));await fs.writeFile(path.join(out,'actions.json'),JSON.stringify({project:'NIGHT INDEX',counts,records,errors},null,2));await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
