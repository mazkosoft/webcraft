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

export function showGuidedTemplates({onChoose,onWebsite,websites=[]}){
 const dialog=document.createElement('dialog');dialog.className='guided-template-picker';
 dialog.setAttribute('aria-labelledby','guided-template-heading');
 dialog.innerHTML='<form method="dialog"><header><h2 id="guided-template-heading">选择建站起点</h2><button type="submit" value="cancel" aria-label="关闭模板选择">×</button></header><nav aria-label="模板类型"><button type="button" data-template-tab="layout" aria-pressed="true">基础布局</button><button type="button" data-template-tab="website" aria-pressed="false">完整网站</button></nav><fieldset data-template-layout><legend>选择页面布局</legend></fieldset><fieldset data-template-website hidden><legend>我的完整网站模板</legend></fieldset><footer><label>视觉风格 <select data-template-palette aria-label="视觉风格"><option value="">中性基础</option></select></label><button type="submit" value="start">创建网站</button></footer></form>';
 const options=dialog.querySelector('[data-template-layout]'),complete=dialog.querySelector('[data-template-website]');
 const palette=dialog.querySelector('[data-template-palette]'),submit=dialog.querySelector('[value=start]');
 let tab='layout';
 for(const [id,look] of Object.entries(guidedPalettes))palette.add(new Option(look.name,id));
 for(const [id,layout] of Object.entries(basicLayouts)){
  const label=document.createElement('label'),input=document.createElement('input'),preview=document.createElement('span'),name=document.createElement('strong'),description=document.createElement('small');
  input.type='radio';input.name='starter';input.value=id;input.checked=id==='single';
  preview.className='guided-template-preview structure-template-preview';preview.dataset.template=id;preview.setAttribute('aria-hidden','true');
  preview.style.setProperty('--layout-columns',layout.columns);
  const bar=document.createElement('i'),grid=document.createElement('i'),foot=document.createElement('i');
  bar.className='template-masthead';grid.className='template-contents';foot.className='template-footer';
  for(const _ of layout.items){const item=document.createElement('i');grid.append(item);}
  preview.append(bar,grid,foot);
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
  palette.closest('label').hidden=tab!=='layout';submit.disabled=tab==='website'&&!websites.length;
  for(const button of dialog.querySelectorAll('[data-template-tab]'))button.setAttribute('aria-pressed',String(button.dataset.templateTab===tab));
  const look=guidedPalettes[palette.value]||{surface:'#fff',ink:'#262626',accent:'#e1e5ea'};
  for(const key of ['surface','ink','accent'])options.style.setProperty('--template-'+key,look[key]);
 }
 for(const button of dialog.querySelectorAll('[data-template-tab]'))button.onclick=()=>{tab=button.dataset.templateTab;update();};
 palette.onchange=update;update();
 dialog.addEventListener('close',()=>{
  const choice=dialog.returnValue==='start'&&dialog.querySelector(tab==='layout'?'input[name=starter]:checked':'input[name=full-site]:checked')?.value;
  dialog.remove();
  if(choice){if(tab==='layout')onChoose(choice,guidedPalettes[palette.value]);else onWebsite(choice);}
 },{once:true});
 document.body.append(dialog);dialog.showModal();
}
