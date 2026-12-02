import {basicLayouts} from './basic-layouts.js';

export const guidedTemplates = Object.freeze({
 blank: {name:'空白网页',description:'自己画出每一块内容。'},
 personal: {name:'个人主页',description:'用自我介绍和常用链接开启对话。',brand:'我的主页',sections:['页头','自我介绍','常用链接','联系'],surface:'#f5efe5',ink:'#302927',accent:'#d9ab80',font:'Georgia, serif'},
 portfolio: {name:'设计师作品集',description:'以作品和设计经历为主。',brand:'作品集',sections:['作品导航','设计介绍','精选项目','合作联系'],surface:'#e2e7ec',ink:'#182b3c',accent:'#99b4d5',font:'Arial, sans-serif'},
 retro: {name:'Web 2.0 / Y2K',description:'用鲜明色彩和网络徽章做一张复古主页。',brand:'我的网络空间',sections:['站点招牌','访客留言','友情链接','站点信息'],surface:'#dcefc1',ink:'#223400',accent:'#b3d16d',font:'Verdana, sans-serif'},
 brand: {name:'品牌展示',description:'用开场和主张介绍自己的品牌。',brand:'品牌名称',sections:['品牌标识','品牌主张','产品与服务','合作渠道'],surface:'#eee3dd',ink:'#402623',accent:'#dbb3a3',font:'Georgia, serif'},
 event: {name:'活动宣传',description:'突出时间、地点和参与方式。',brand:'活动名称',sections:['活动名称','活动开场','时间与地点','报名方式'],surface:'#f4df87',ink:'#241e31',accent:'#edbfae',font:'Arial, sans-serif'},
 editorial: {name:'杂志式网站',description:'以刊头、专题和文章组织内容。',brand:'杂志刊头',sections:['刊头','本期专题','最新文章','关于刊物'],surface:'#f1eee7',ink:'#181818',accent:'#bfc6ab',font:'Georgia, serif'}
});

export const guidedPalettes=Object.freeze({
 paper:{name:'纸张与黑墨',surface:'#f5f2e9',ink:'#24221e',accent:'#dfd4a9',font:'Georgia, serif'},
 midnight:{name:'深夜蓝',surface:'#1a2537',ink:'#f2f0e9',accent:'#334a69',font:'Arial, sans-serif'},
 signal:{name:'荧光信号',surface:'#edf2d4',ink:'#242d18',accent:'#c5e46e',font:'Verdana, sans-serif'}
});

export const guidedTemplateContent=Object.freeze({
 personal:['近况','在做的项目','常用链接'],
 portfolio:['品牌设计','印刷与出版','网页实验'],
 retro:['站点日志','交换链接','收藏徽章'],
 brand:['品牌理念','产品与服务'],
 event:['时间','地点','参与方式'],
 editorial:['专题报道','编辑手记','栏目索引']
});

const quickStarts=[
 ['single','单栏','作品或介绍，从上到下'],
 ['two','双栏','图与文字等宽并排'],
 ['sidebar','侧栏','目录在左，正文在右'],
 ['gallery','作品网格','图片与卡片的集合']
];
function starterPreview(id,layout){
 const preview=document.createElement('span');preview.className='guided-template-preview structure-template-preview';preview.dataset.template=id;preview.setAttribute('aria-hidden','true');
 preview.style.setProperty('--layout-columns',layout.columns);
 const bar=document.createElement('i'),grid=document.createElement('i'),foot=document.createElement('i');
 bar.className='template-masthead';grid.className='template-contents';foot.className='template-footer';
 for(const _ of layout.items)grid.append(document.createElement('i'));
 preview.append(bar,grid,foot);return preview;
}
export function showStructureStarts({onChoose}){
 const dialog=document.createElement('dialog');dialog.className='guided-template-picker quick-structure-picker';
 dialog.setAttribute('aria-labelledby','choose-structure-title');
 dialog.innerHTML='<form method="dialog"><header><h2 id="choose-structure-title">选择基础版式</h2><button type="submit" value="cancel">取消</button></header><p>在这张空白页上搭结构。网站样式仍保留，你可以随时回去编辑。</p><fieldset data-template-layout><legend>选择页面结构</legend></fieldset></form>';
 const group=dialog.querySelector('fieldset');
 for(const [id,name,description] of quickStarts){
  const button=document.createElement('button');button.type='submit';button.value=id;button.className='quick-starter-card';
  const title=document.createElement('strong');title.textContent=name;
  const detail=document.createElement('small');detail.textContent=description;
  button.append(starterPreview(id,basicLayouts[id]),title,detail);
  group.append(button);
 }
 dialog.addEventListener('close',()=>{
  const value=dialog.returnValue;dialog.remove();
  if(quickStarts.some(([id])=>id===value))onChoose(value);
 },{once:true});
 document.body.append(dialog);dialog.showModal();
}

export function showGuidedTemplates({onChoose,onWebsite,websites=[],startMode=null,onBlank}){
 const dialog=document.createElement('dialog');dialog.className='guided-template-picker';
 dialog.setAttribute('aria-labelledby','guided-template-heading');
 dialog.innerHTML='<form method="dialog"><header><h2 id="guided-template-heading">选择建站起点</h2><button type="submit" value="cancel" aria-label="关闭模板选择">×</button></header><nav aria-label="模板类型"><button type="button" data-template-tab="layout" aria-pressed="true">基础布局</button><button type="button" data-template-tab="website" aria-pressed="false">完整网站</button></nav><fieldset data-template-layout><legend>选择页面布局</legend></fieldset><fieldset data-template-website hidden><legend>我的完整网站模板</legend></fieldset><footer><label>视觉风格 <select data-template-palette aria-label="视觉风格"><option value="">中性基础</option></select></label><button type="submit" value="start">创建网站</button></footer></form>';
 const options=dialog.querySelector('[data-template-layout]'),complete=dialog.querySelector('[data-template-website]');
 const palette=dialog.querySelector('[data-template-palette]'),submit=dialog.querySelector('[value=start]');
 if(startMode){
  dialog.dataset.v10CreateProject='';
  dialog.querySelector('h2').textContent='新建网页';
  const nav=dialog.querySelector('nav');
  nav.setAttribute('aria-label','项目起点');
  const blank=document.createElement('button');blank.type='button';blank.dataset.templateTab='blank';nav.prepend(blank);
  const texts={blank:['空白','自由绘制，不预设结构'],layout:['基础版式','从可编辑的页面骨架开始'],website:['完整模板','复用完整的可编辑网站']};
  for(const b of nav.querySelectorAll('button')){
   const [title,note]=texts[b.dataset.templateTab];
   const preview=document.createElement('span');preview.className='create-mode-preview';preview.setAttribute('aria-hidden','true');
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 72 48');
   const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',{blank:'M11 7h50v34H11z',layout:'M11 7h50v34H11zM11 15h50M35 15v19M11 34h50',website:'M11 7h50v34H11zM11 15h50M26 15v19M47 15v19M11 34h50'}[b.dataset.templateTab]);svg.append(path);preview.append(svg);
   const heading=document.createElement('strong');heading.textContent=title;
   const detail=document.createElement('small');detail.textContent=note;b.replaceChildren(preview,heading,detail);
  }
  const nameRow=document.createElement('label');nameRow.className='create-project-name';nameRow.append('项目名称');
  const name=document.createElement('input');name.name='project-name';name.maxLength=100;name.placeholder='未命名网页';name.autofocus=true;nameRow.append(name);nav.before(nameRow);
  const styleRow=document.createElement('label');styleRow.className='create-project-style';const styles=document.createElement('input');styles.type='checkbox';styles.name='style-first';
  styleRow.append(styles,'先设计网站样式（可随时切换）');
  const guideRow=document.createElement('label');guideRow.className='create-project-style';guideRow.dataset.optionalTemplateGuide='';
  const guide=document.createElement('input');guide.type='checkbox';guide.name='template-guide';guideRow.append(guide,'打开建站指引');
  const sampleRow=document.createElement('label');sampleRow.className='create-project-style';sampleRow.dataset.optionalLayoutSample='';
  const sample=document.createElement('input');sample.type='checkbox';sample.name='layout-samples';
  sampleRow.append(sample,'添加可编辑示例文字');dialog.querySelector('footer').before(styleRow,guideRow,sampleRow);
  submit.textContent='创建';

 }
 let tab=startMode||'layout';
 for(const [id,look] of Object.entries(guidedPalettes))palette.add(new Option(look.name,id));
 for(const [id,layout] of Object.entries(basicLayouts)){
  const label=document.createElement('label'),input=document.createElement('input'),preview=starterPreview(id,layout),name=document.createElement('strong'),description=document.createElement('small');
  input.type='radio';input.name='starter';input.value=id;input.checked=id==='single';
  name.textContent=layout.name;description.textContent=layout.description;
  label.append(input,preview,name,description);options.append(label);
 }
 for(const [i,site] of websites.entries()){
  const label=document.createElement('label'),input=document.createElement('input'),name=document.createElement('strong'),description=document.createElement('small');
  input.type='radio';input.name='full-site';input.value=site.id;input.checked=i===0;
  name.textContent=site.name;description.textContent=site.pages+' 页 · '+(site.steps?'含自定义建站指引':'另存为独立项目');
  label.append(input,name,description);complete.append(label);
 }
 if(!websites.length){
  const empty=document.createElement('p');empty.className='complete-template-empty';
  empty.textContent='还没有完整网站模板。打开你设计好的项目，从「文件」选择「保存为网站模板」，即可复用各页面、资源和自定义指引。';
  complete.append(empty);
 }
 function update(){
  options.hidden=tab!=='layout';complete.hidden=tab!=='website';
  const sample=dialog.querySelector('[data-optional-layout-sample]');if(sample)sample.hidden=tab!=='layout';
  palette.closest('label').hidden=tab!=='layout';submit.disabled=tab==='website'&&!websites.length;
  for(const button of dialog.querySelectorAll('[data-template-tab]'))button.setAttribute('aria-pressed',String(button.dataset.templateTab===tab));
  const look=guidedPalettes[palette.value]||{surface:'#fff',ink:'#262626',accent:'#e1e5ea'};
  for(const key of ['surface','ink','accent'])options.style.setProperty('--template-'+key,look[key]);
 }
 for(const button of dialog.querySelectorAll('[data-template-tab]'))button.onclick=()=>{tab=button.dataset.templateTab;update();};
 palette.onchange=update;complete.addEventListener('change',update);update();
 dialog.addEventListener('close',()=>{
  const choice=dialog.returnValue==='start'&&dialog.querySelector(tab==='layout'?'input[name=starter]:checked':'input[name=full-site]:checked')?.value;
  const confirmed=dialog.returnValue==='start';
  dialog.remove();
  if(!confirmed)return;
  const options={name:dialog.querySelector('[name=project-name]')?.value.trim(),styleFirst:!!dialog.querySelector('[name=style-first]')?.checked,example:!!dialog.querySelector('[data-optional-layout-sample]:not([hidden]) input:checked'),guide:!!dialog.querySelector('[data-optional-template-guide]:not([hidden]) input:checked')};
  if(tab==='blank')onBlank?.(options);
  else if(choice){if(tab==='layout')onChoose(choice,guidedPalettes[palette.value],options);else onWebsite(choice,options);}
 },{once:true});
 document.body.append(dialog);dialog.showModal();
}
