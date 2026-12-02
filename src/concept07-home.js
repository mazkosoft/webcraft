/**
 * Concept 07: modern file workspace built on the original project UI.
 * Keep all existing controls, IDs and event handlers. Use the original icon set.
 */
import {icon as originalIcon} from './icons.js';
export function mountUXPrototypeHome(home) {
  const shell = home.querySelector('.home-shell');
  const brand = shell.querySelector('.home-top');
  const intro = shell.querySelector('.home-intro');
  const importPanel = shell.querySelector('.home-import');
  const recent = home.querySelector('.home-recent');
  const footer = shell.querySelector('.home-footer');
  const create = home.querySelector('#home-new');
  const guided = home.querySelector('#home-guided');
  const resume = home.querySelector('#home-resume');
  home.querySelector('#home-saved').hidden=true;
  home.classList.add('ux-home');
  shell.classList.add('ux-shell');

  const sidebar = document.createElement('aside');
  sidebar.className = 'ux-sidebar';
  const sidebarActions = document.createElement('div');
  sidebarActions.className = 'ux-sidebar-actions';
  create.innerHTML=originalIcon('plus',16)+'<span>新建网页</span>';
  sidebarActions.append(create,guided);

  const sectionCaption = document.createElement('div');
  sectionCaption.className = 'ux-side-caption';
  sectionCaption.textContent = '工作空间';
  const navigation = document.createElement('nav');
  navigation.className = 'ux-navigation';
  navigation.setAttribute('aria-label','主页视图');
  const recentNav = document.createElement('button');
  recentNav.type='button'; recentNav.innerHTML=originalIcon('clock',16)+'<span>最近文件</span>';
  const allNav = document.createElement('button');
  allNav.type='button'; allNav.innerHTML=originalIcon('folder',16)+'<span>所有项目</span>';
  navigation.append(recentNav,allNav);

  const sideHelp = document.createElement('div');
  sideHelp.className = 'ux-side-help';
  sideHelp.innerHTML = '<strong>本地工作空间</strong><span>项目保存在当前浏览器，请按需导出工程备份。</span>';
  sidebar.append(brand, sidebarActions, sectionCaption, navigation, sideHelp);

  const content = document.createElement('div');
  content.className = 'ux-content';
  const topbar = document.createElement('header');
  topbar.className = 'ux-topbar';
  const crumb = document.createElement('div');
  crumb.className = 'ux-crumb';
  crumb.textContent = '文件  /  最近文件';
  const searchLabel = document.createElement('label');
  searchLabel.className = 'ux-search';
  const search = document.createElement('input');
  search.type='search'; search.placeholder='搜索所有项目'; search.setAttribute('aria-label','搜索所有项目');
  searchLabel.append(search);
  topbar.append(crumb, searchLabel);

  const page = document.createElement('div');
  page.className = 'ux-main';
  page.dataset.section = 'recent';
  page.dataset.view = 'grid';

  intro.classList.add('ux-intro');
  intro.querySelector('.home-eyebrow')?.remove();
  intro.querySelector('h1').textContent = '最近文件';
  intro.querySelector('p').textContent = '从上次工作的地方继续，或者创建一个新网页。';
  const introActions = intro.querySelector('.home-primary-actions');
  introActions.append(resume);
  resume.textContent='继续上次编辑';
  const listSection = document.createElement('section');
  listSection.className='ux-library-section';
  const sectionBar=document.createElement('div');
  sectionBar.className='ux-section-bar';
  const projectTitle=document.createElement('h2');
  projectTitle.textContent='最近打开';
  const projectCount=document.createElement('span');
  projectCount.className='ux-project-count';
  const viewBar=document.createElement('div');
  viewBar.className='ux-viewbar';
  const gridButton=document.createElement('button');
  gridButton.type='button';gridButton.innerHTML=originalIcon('grid',16);gridButton.title='缩略图';gridButton.setAttribute('aria-label','缩略图视图');
  const listButton=document.createElement('button');
  listButton.type='button';listButton.innerHTML=originalIcon('align',16);listButton.title='列表';listButton.setAttribute('aria-label','列表视图');
  const allButton=document.createElement('button');
  allButton.type='button';allButton.className='ux-all-link';allButton.textContent='查看全部';
  viewBar.append(gridButton,listButton,allButton);
  sectionBar.append(projectTitle,projectCount,viewBar);
  listSection.append(sectionBar,recent);

  const importSection=document.createElement('section');
  importSection.className='ux-import-section';
  const importHeading=document.createElement('div');
  importHeading.className='ux-import-heading';
  importHeading.innerHTML='<strong>打开与导入</strong><small>从现有网页继续设计</small>';
  guided.innerHTML=originalIcon('help',15)+'<span>跟着做一个网站</span>';
  importSection.append(importHeading,importPanel);
  const footer2=document.createElement('div');footer2.className='ux-footer';footer2.append(footer);
  page.append(intro,listSection,importSection,footer2);
  content.append(topbar,page);
  shell.replaceChildren(sidebar,content);

  const list = recent.querySelector('#home-recent-list');
  let section='recent';
  let mode='grid';
  try{mode=localStorage.getItem('webcraft-ui-demo:view')==='list'?'list':'grid';}catch{}

  function setSection(next){
    section=next;
    page.dataset.section=section;
    recentNav.setAttribute('aria-current',section==='recent'?'page':'false');
    allNav.setAttribute('aria-current',section==='all'?'page':'false');
    const all=section==='all';
    const title=all?'所有项目':'最近文件';
    intro.querySelector('h1').textContent=title;
    crumb.textContent='文件  /  '+title;
    projectTitle.textContent=all?'全部项目':'最近打开';
    intro.querySelector('p').textContent=all?'管理此浏览器中保存的网页工程。':'从上次工作的地方继续，或者创建一个新网页。';
    allButton.hidden=all;
    render();
  }
  function setView(next){
    mode=next;
    page.dataset.view=mode;
    gridButton.setAttribute('aria-pressed',String(mode==='grid'));
    listButton.setAttribute('aria-pressed',String(mode==='list'));
    try{localStorage.setItem('webcraft-ui-demo:view',mode);}catch{}
  }
  recentNav.onclick=()=>{search.value='';setSection('recent');};
  allNav.onclick=()=>{search.value='';setSection('all');};
  allButton.onclick=()=>{search.value='';setSection('all');};
  gridButton.onclick=()=>setView('grid');
  listButton.onclick=()=>setView('list');
  search.addEventListener('input',()=>{if(search.value.trim())setSection('all');else render();});
  search.addEventListener('keydown',e=>{if(e.key==='Escape'){search.value='';render();search.blur();}});

  let empty=null;
  function render(){
    const query=search.value.trim().toLocaleLowerCase();
    let total=0,visible=0,recentCount=0;
    const cards=[...list.querySelectorAll('.home-recent-project')];
    for(const card of cards){
      total++;
      const name=card.querySelector('strong')?.textContent||'';
      const matches=name.toLocaleLowerCase().includes(query);
      const opened=card.hasAttribute('data-last-opened');
      if(opened)recentCount++;
      const show=(section==='all'||opened&&recentCount<=6)&&matches;
      card.hidden=!show;
      if(show)visible++;
      if(!card.querySelector('.ux-preview')){
        const preview=document.createElement('span');
        preview.className='ux-preview';
        preview.setAttribute('aria-hidden','true');
        const placeholder=document.createElement('span');
        placeholder.className='ux-preview-placeholder';
        placeholder.innerHTML=originalIcon('browser',18)+'<span>网页预览不可用</span>';
        preview.append(placeholder);
        card.prepend(preview);
        const content=document.createElement('span'); content.className='ux-file-details';
        for(const child of [...card.children])if(child!==preview)content.append(child);
        card.append(content);
        const opener=content.querySelector('button');
        if(opener)opener.setAttribute('aria-label','打开网页工程：'+name);
      }
    }
    const fallback=list.querySelector(':scope > p');
    if(fallback)fallback.hidden=Boolean(query)&&total>0;
    if(empty){empty.remove();empty=null;}
    if(total>0&&visible===0){
      empty=document.createElement('p');empty.className='ux-empty';
      empty.textContent=query?'没有找到匹配的项目。':'还没有打开记录。已保存的工程仍可从「所有项目」打开。';
      list.append(empty);
    }
    projectCount.textContent=section==='recent'?String(Math.min(recentCount,6))+' 个项目':String(total)+' 个项目';
  }
  setView(mode);
  setSection('recent');
  return {refresh:render};
}