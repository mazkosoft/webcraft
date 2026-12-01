const layouts={
 single:['单栏','一个主栏依次展示标题、介绍和主要内容。','1fr',['主体内容']],
 two:['双栏','桌面等宽双栏，小屏上下排列。','1fr 1fr',['主要内容','补充内容']],
 three:['三栏','适合并列介绍服务或专题。','1fr 1fr 1fr',['栏目一','栏目二','栏目三']],
 asymmetric:['非对称','宽主栏搭配窄辅助栏，给页面明确重点。','1.8fr 1fr',['首要内容','辅助内容']],
 sidebar:['侧栏','窄栏适合作品目录或资料，主栏用于详细内容。','minmax(0, 1fr) minmax(0, 3fr)',['目录','主内容']],
 gallery:['网格','等尺寸内容卡片，适合展示一组作品。','repeat(3, minmax(0, 1fr))',['作品一','作品二','作品三','作品四','作品五','作品六']],
 fullscreen:['全屏','首屏占据视口的大部分，内容可继续向下阅读。','1fr',['首屏内容']],
 magazine:['杂志','大标题主文和两条补充内容构成阅读顺序。','minmax(0, 2fr) minmax(0, 1fr)',['封面专题','短文一','短文二']],
 mixed:['混合','非对称开场与下方均匀卡片组合。','1.7fr 1fr',['开场','介绍','内容一','内容二','内容三']]
};
export const basicLayouts=Object.freeze(Object.fromEntries(Object.entries(layouts).map(([key,[name,description,columns,items]])=>
 [key,Object.freeze({name,description,columns,items:Object.freeze(items)})])));
const fileStyle={position:'relative',left:'auto',top:'auto',width:'100%',height:'auto','box-sizing':'border-box','min-width':'0'};
const content={
 主体内容:'用这一栏展开网站的主要内容。',目录:'把作品类别或章节放在这里。',辅助内容:'在这里放补充介绍、图像或链接。'
};

export function buildBasicLayout(id,{name='未命名网页',palette={},standalone=true,structure=false}={}){
 const layout=basicLayouts[id];
 if(!layout)throw Error('所选基础布局不可用');
 const patches={};
 const plain=(text)=>[{text}];
 const tones={surface:palette.surface||'#ffffff',ink:palette.ink||'#262626',accent:palette.accent||'#eef0f2',font:palette.font||'system-ui, sans-serif'};
 function add(tag,label,parent,css={},children=[]){
  const id=crypto.randomUUID(),key='[data-studio-added="'+id+'"]';
  patches[key]={element:{kind:'snapshot',id,parent,x:0,y:0,w:640,h:120,snapshot:{tag,attrs:{},styles:{},children}},design:{name:label},css:{...fileStyle,...css}};
  return key;
 }
 const edge='clamp(20px, 5vw, 72px)',rhythm='clamp(16px, 3vw, 36px)';
 const bar={'padding-inline':edge,'padding-block':'20px',color:tones.ink,'font-family':tones.font};
 if(standalone)add('header','页头',undefined,{...bar,'background-color':tones.surface, 'border-bottom':'1px solid #d2d5da',...(structure?{'min-height':'68px'}:{})},structure?[]:plain(name));
 const main=add('main','页面主体',undefined,{'padding-inline':edge,'padding-block':rhythm,...(structure?{}:{'background-color':tones.surface,color:tones.ink,'font-family':tones.font})});
 if(!structure){add('h1','页面标题',main,{margin:'0 0 12px','font-size':'clamp(2rem, 6vw, 4rem)','line-height':'1.08'},plain(name));
 add('p','页面介绍',main,{'margin':'0 0 24px','line-height':'1.6','max-width':'65ch'},plain('介绍这个页面，以及访客能在这里看到什么。'));}
 function section(label,columns,items){
  const grid=add('section',label,main,{display:'grid','grid-template-columns':columns,gap:rhythm,'margin-bottom':rhythm,...(structure?{'max-width':'1200px','margin-inline':'auto'}:{})});
  patches[grid].variants={mobile:{css:{'grid-template-columns':'minmax(0, 1fr)'}}};
  if(['three','gallery'].includes(id))patches[grid].variants.tablet={css:{'grid-template-columns':'repeat(2, minmax(0, 1fr))'}};
  for(const [i,label] of items.entries()){
   const block=add('article',label,grid,{'border-radius':'4px',padding:'clamp(16px, 2.5vw, 32px)','min-height':id==='fullscreen'?'72vh':'144px','background-color':tones.accent});
   if(id==='magazine'&&i===0){patches[block].css['grid-row']='span 2';patches[block].variants={mobile:{css:{'grid-row':'auto'}}};}
   if(!structure){add('h2',label,block,{margin:'0 0 10px','font-size':'1.25em'},plain(label));
   add('p','说明',block,{margin:'0','line-height':'1.55'},plain(content[label]||'在这里加入自己的文字、链接或图片。'));}
  }
 }
 if(id==='mixed'){section('开场',layout.columns,layout.items.slice(0,2));section('内容列表',layouts.three[2],layout.items.slice(2));}
 else section(layout.name+'布局',layout.columns,layout.items);
 if(standalone)add('footer','页脚',undefined,{...bar,'background-color':tones.accent,...(structure?{'min-height':'56px'}:{})},structure?[]:plain('联系与站点信息'));
 return patches;
}

export function nextPageSlug(name,files){
 const stem=String(name).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,42)||'page';
 const paths=new Set(files.map(file=>file.path.toLowerCase()));
 let candidate=stem,index=2;
 while(paths.has(candidate+'.html'))candidate=stem+'-'+index++;
 return candidate;
}
