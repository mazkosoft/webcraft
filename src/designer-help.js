const fieldHelp={
 'width':'对象在网页排版中的宽度。填满会随父容器变化；固定宽度不会随屏幕自动缩小。',
 'height':'对象在网页排版中的高度。随内容会由文字、图片和留白撑开。',
 'position':'跟随排版的对象参与排列。自由定位的对象不占排列空间，可能覆盖其他内容。',
 'gap':'容器内直接子项之间的距离，不改变对象本身的大小。',
 'padding':'内容与容器边缘之间的留白。',
 'margin':'对象与外部其他对象之间的空间；自动边距还可以用于居中。',
 'opacity':'整个目标的不透明度，包含它的内容。若只想让背景透明，请调整填充颜色的透明度。',
 'justify-content':'控制子项沿排列方向的位置：横排时控制左右，竖排时控制上下。',
 'align-items':'控制子项在排列方向的垂直方向如何对齐；拉伸会填满该方向的可用空间。',
 'flex-direction':'容器的直接子项沿横向或纵向自动排列。',
 'grid-template-columns':'定义网格有多少列及每列宽度。常用布局请使用可视布局中的列数或自适应列。',
 'overflow':'内容超出边界时，选择继续显示、裁切隐藏，或允许滚动。',
 'box-shadow':'给对象边界增加投影；SVG 路径效果使用轮廓投影。',
 'mix-blend-mode':'目标颜色与其后方颜色如何混合，效果取决于背景。',
 'transform':'CSS 的旋转与缩放表达式。常规调整请使用变换参数或画布把手。',
 'line-height':'同一段文字中相邻两行基线之间的距离。',
 'border-radius':'边框的圆角半径；不会生成额外图层。复杂角部造型请使用实时矢量形状。'
};
const moduleHelp={anchors:'使用A工具选锚点。方点调整位置，圆点调整贝塞尔方向柄；尖角与平滑控制相邻曲线连接。增加锚点会精确细分曲线，删除可撤销。','image-fill':'蒙版轮廓决定显示范围，图片内容独立保留。编辑图片可拖动构图与等比缩放，编辑轮廓返回形状或路径。当前是轮廓剪切，不是灰度透明蒙版。',transform:'改变位置与尺寸。调整尺寸保留内部内容比例；缩放整体会同时缩放文字、图片和装饰。',shape:'实时形状保留边数、角半径和角型。Alt 点击画布角把手切换角型，Shift 拖动只改一个角。转换路径后不再保留这些参数。',paint:'控制矢量路径的填充和描边。无代表完全透明；颜色窗口可精确设置颜色和透明度。',layout:'调整直接子项的排布与容器自适应。切换宽度只预览；选当前宽度档后才写入本档覆盖，可恢复继承。',spacing:'留白在容器内部，外侧间距在容器外部；排列只影响直接子项。',effects:'修改当前目标的填充、边框与效果。先确认编辑的是整体、独立外观，还是共享样式。',advanced:'完整的网页约束参数。优先使用可视布局；未知的源表达式在你主动修改前保持原样。',content:'修改当前文字或图片内容；共享 CSS 只共享样式，不共享文字和图片。',type:'文字样式可独立调整，或通过共享样式统一应用到多个文字对象。'};

export function installDesignerHelp(root){
 const popup=document.createElement('aside');popup.className='designer-help-popup';popup.hidden=true;popup.setAttribute('role','tooltip');popup.id='designer-help-tooltip';root.append(popup);let anchor=null,timer,pinned=false;
 function hide(){clearTimeout(timer);if(anchor)anchor.removeAttribute('aria-describedby');popup.hidden=true;delete popup.dataset.pinned;anchor=null;pinned=false;}
 function show(el,pin=false){const text=el.dataset.help||el.title;if(!text)return;hide();anchor=el;pinned=pin;if(pin)popup.dataset.pinned="true";popup.replaceChildren();const b=document.createElement('strong'),p=document.createElement('p');b.textContent=el.dataset.helpTitle||el.getAttribute('aria-label')||el.textContent.trim().slice(0,40)||'操作说明';p.textContent=text;popup.append(b,p);popup.hidden=false;el.setAttribute('aria-describedby',popup.id);const r=el.getBoundingClientRect(),w=popup.offsetWidth,h=popup.offsetHeight;popup.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left))+'px';popup.style.top=(r.bottom+h+14<innerHeight?r.bottom+7:Math.max(8,r.top-h-7))+'px';}
 function annotate(){for(const module of root.querySelectorAll('[data-module]')){const text=moduleHelp[module.dataset.module],summary=module.querySelector(':scope>summary');if(!text||!summary||summary.querySelector('[data-help-button]'))continue;const b=document.createElement('button');b.type='button';b.className='module-help';b.dataset.helpButton='';b.dataset.help=text;b.setAttribute('aria-label',(summary.querySelector('span:nth-of-type(2)')?.textContent||module.dataset.module)+'说明');b.textContent='?';summary.append(b);}for(const input of root.querySelectorAll('[data-css]')){if(input.dataset.help)continue;const key=input.dataset.css,text=fieldHelp[key]||(key.startsWith('padding-')?'此方向的内容留白。':key.startsWith('margin-')?'此方向的外侧间距。':'');if(text){input.dataset.help=text;input.dataset.helpTitle=input.closest('label')?.querySelector('.numeric-caption')?.textContent||key;}}}
 const over=e=>{const el=e.target.closest('[data-help],button[title]');if(el&&!pinned){clearTimeout(timer);timer=setTimeout(()=>show(el),500);}};
 const out=e=>{if(!pinned&&!popup.contains(e.relatedTarget))hide();};
 const click=e=>{const b=e.target.closest('[data-help-button]');if(b){e.preventDefault();e.stopImmediatePropagation();if(anchor===b&&pinned)hide();else show(b,true);}else if(!popup.contains(e.target))hide();};
 const key=e=>{if(e.key==='Escape'&&!popup.hidden){hide();e.preventDefault();e.stopImmediatePropagation();}};
 root.addEventListener('pointerover',over);root.addEventListener('pointerout',out);root.addEventListener('focusin',over);root.addEventListener('focusout',out);root.addEventListener('click',click,true);root.addEventListener('keydown',key,true);const observer=new MutationObserver(annotate);observer.observe(root,{subtree:true,childList:true});annotate();
 return {handleKey(e){if(e.key==='Escape'&&!popup.hidden){key(e);return true;}return false;},destroy(){observer.disconnect();hide();popup.remove();root.removeEventListener('pointerover',over);root.removeEventListener('pointerout',out);root.removeEventListener('focusin',over);root.removeEventListener('focusout',out);root.removeEventListener('click',click,true);root.removeEventListener('keydown',key,true);}};
}
