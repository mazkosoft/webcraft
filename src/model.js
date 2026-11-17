import {shapeVector,validateVector,validateGradient} from './drawing.js';
export const uid = () => globalThis.crypto.randomUUID();
export const clone = value => structuredClone(value);
export const registry = {
 vector:{label:'矢量形状',icon:'star',text:'',w:200,h:160,style:{background:'transparent',borderWidth:0}},
 group:{label:'组合',icon:'layers',text:'',w:320,h:220,style:{background:'transparent',borderWidth:0}},
 text:{label:'文本',icon:'type',text:'写下你的故事。',w:260,h:70},
 heading:{label:'标题',icon:'heading',text:'Hello, internet!',w:440,h:85,style:{fontSize:38,fontWeight:'700'}},
 image:{label:'图片',icon:'image',text:'原创山景',w:320,h:200},
 container:{label:'容器',icon:'box',text:'',w:320,h:220,style:{background:'#eef3ef',borderColor:'#bacabc',borderWidth:1}},
 button:{label:'链接按钮',icon:'link',text:'去我的另一个角落 →',href:'#',w:190,h:42,style:{background:'#e9eee2',borderColor:'#78826c',borderWidth:1,padding:10}},
 divider:{label:'分割线',icon:'minus',text:'',w:400,h:2,style:{background:'#a7b3a2'}},
 badge:{label:'88 × 31 徽章',icon:'badge',text:'HANDMADE WEB',w:88,h:31,style:{background:'#384f36',color:'#e6f2bc',fontSize:10,fontWeight:'700',padding:4,borderWidth:2,borderColor:'#819970'}},
 marquee:{label:'滚动文字',icon:'move',text:'welcome to my little corner of the internet ✿',w:500,h:35,style:{background:'#e9eed7',fontSize:13,padding:8}},
 clock:{label:'数字时钟',icon:'clock',text:'',w:190,h:40,style:{background:'#253b2c',color:'#d6edab',fontSize:22,fontFamily:'monospace',padding:8}},
 sticker:{label:'装饰贴纸',icon:'star',text:'✿',w:90,h:90,style:{fontSize:72,color:'#b5be71',fontFamily:'serif'}}
};
export function createNode(type, values={}) {
 if (!registry[type]) throw new Error('未知组件');
 const d=registry[type];
 return {id:uid(),type,name:d.label,parentId:null,x:60,y:60,w:d.w,h:d.h,text:d.text,href:d.href||'',assetId:'',rotation:0,opacity:1,hidden:false,locked:false,labelColor:'',gradient:null,vector:type==='vector'?shapeVector('rect'):null,
 ...values,style:{color:'#283c30',background:'transparent',fontSize:16,fontFamily:'Georgia, serif',fontWeight:'400',lineHeight:1.5,letterSpacing:0,padding:0,borderWidth:0,borderColor:'#9baa95',borderRadius:0,shadow:'none',...d.style,...values.style}};
}
export function newPage(name='首页',path='index.html') {return {id:uid(),name,path,title:name,description:'我的个人网页',width:960,height:1100,background:'#fafbf5',gradient:null,nodes:[]};}
export function newProject(name='未命名网页') {const page=newPage();return {version:3,id:uid(),name,updatedAt:Date.now(),activePageId:page.id,pages:[page],assets:[],gradientPresets:[],mobileStrategy:'fixed'};}
export class History {
 constructor(value){this.items=[clone(value)];this.index=0;}
 push(value){this.items.splice(this.index+1);this.items.push(clone(value));if(this.items.length>60)this.items.shift();this.index=this.items.length-1;}
 undo(){this.index=Math.max(0,this.index-1);return clone(this.items[this.index]);}
 redo(){this.index=Math.min(this.items.length-1,this.index+1);return clone(this.items[this.index]);}
 /** Keep freeform history across reopening without exhausting IndexedDB with
  * repeated image assets. Older snapshots are trimmed before current state.
  * If even the active project exceeds the budget, keep the project itself but
  * do not pretend that the complete undo stack was persisted. */
 pack({maxItems=20,maxBytes=6*1024*1024}={}){
  const start=Math.max(0,this.index-Math.ceil(maxItems*.7)+1);
  const items=this.items.slice(start,start+maxItems).map(clone);
  let index=this.index-start;
  // Keep both undo and redo branches. Discard distant history before losing
  // the active state; never serialize a history entry that differs from the
  // project we save alongside it.
  while(items.length>1&&JSON.stringify(items).length>maxBytes){
   if(index>0){items.shift();index--;}else items.pop();
  }
  if(JSON.stringify(items).length>maxBytes)return null;
  return {format:'homepage-studio-freeform-history',version:1,items,index};
 }
 static restore(project,data){
  const fallback=()=>new History(project);
  if(data?.format!=='homepage-studio-freeform-history'||data.version!==1||!Array.isArray(data.items)||!Number.isInteger(data.index)||data.index<0||data.index>=data.items.length||data.items.length>60)return fallback();
  try{
   const items=data.items.map(validateProject);
   if(JSON.stringify(items[data.index])!==JSON.stringify(project))return fallback();
   const history=new History(project);history.items=items;history.index=data.index;return history;
  }catch{return fallback();}
 }
}
export const safeHref = value => /^(https?:\/\/|mailto:|#)/i.test(value) || /^[a-z0-9][a-z0-9_-]*\.html(?:#[a-z0-9_-]+)?$/i.test(value);
export function remapPageLinks(project,from,to){for(const page of project.pages)for(const node of page.nodes)if(node.href===from||node.href?.startsWith(from+'#'))node.href=to?to+node.href.slice(from.length):'#';}
const numeric=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
export const styleKeys=['color','background','fontSize','fontFamily','fontWeight','fontStyle','textDecoration','lineHeight','letterSpacing','padding','paddingTop','paddingRight','paddingBottom','paddingLeft','borderWidth','borderColor','borderRadius','shadow','textAlign','objectFit'];
export function validateProject(input) {
 const fail=()=>{throw new Error('项目格式不正确，或包含不支持的内容。');};
 if(!input||![1,2,3].includes(input.version)||typeof input.id!=='string'||typeof input.name!=='string'||!Array.isArray(input.pages)||input.pages.length<1||input.pages.length>30||!Array.isArray(input.assets)||input.assets.length>100)fail();
 const p=newProject(input.name.slice(0,100));p.id=input.id;p.updatedAt=Number.isFinite(input.updatedAt)?input.updatedAt:Date.now();p.pages=[];p.assets=[];p.mobileStrategy=input.mobileStrategy==='stack'?'stack':'fixed';
 if(input.gradientPresets!==undefined){if(!Array.isArray(input.gradientPresets)||input.gradientPresets.length>30)fail();p.gradientPresets=input.gradientPresets.map(preset=>{if(typeof preset.id!=='string'||!/^[a-zA-Z0-9-]+$/.test(preset.id)||!preset.gradient)fail();return {id:preset.id,name:String(preset.name||'渐变').slice(0,100),gradient:validateGradient(preset.gradient)};});}
 const ids=new Set();const paths=new Set();
 for(const a of input.assets){
  if(typeof a.id!=='string'||!/^[a-zA-Z0-9-]+$/.test(a.id)||ids.has(a.id)||typeof a.data!=='string'||!/^data:image\/(png|jpeg|gif|webp);base64,[a-zA-Z0-9+/=]+$/.test(a.data)||a.data.length>14e6)fail();
  ids.add(a.id);p.assets.push({id:a.id,name:String(a.name||'image').slice(0,100),type:a.data.slice(5,a.data.indexOf(';')),data:a.data,width:Number(a.width)||0,height:Number(a.height)||0,size:Number(a.size)||0});
 }
 const nodeIds=new Set(),pageIds=new Set();
 for(const page of input.pages){
  if(typeof page.id!=='string'||!/^[a-zA-Z0-9-]+$/.test(page.id)||pageIds.has(page.id)||!numeric(page.width,240,2400)||!numeric(page.height,200,12000)||!Array.isArray(page.nodes)||page.nodes.length>500||!(/^[a-z0-9][a-z0-9_-]*\.html$/i.test(page.path))||paths.has(page.path))fail();
  pageIds.add(page.id);paths.add(page.path);const q={...newPage(String(page.name).slice(0,100),page.path),id:page.id,width:page.width,height:page.height,title:String(page.title||page.name).slice(0,200),description:String(page.description||'').slice(0,500),background:cleanStyle(page.background||'#ffffff'),nodes:[]};
  for(const n of page.nodes){
   if(!registry[n.type]||typeof n.id!=='string'||!/^[a-zA-Z0-9-]+$/.test(n.id)||nodeIds.has(n.id)||!numeric(n.x,-5000,12000)||!numeric(n.y,-5000,12000)||!numeric(n.w,1,5000)||!numeric(n.h,1,12000)||!numeric(n.rotation,-360,360)||!numeric(n.opacity,0,1)||(n.href&&!safeHref(n.href))||(n.assetId&&!ids.has(n.assetId)))fail();
   nodeIds.add(n.id);const styles={};for(const key of styleKeys)if(n.style?.[key]!==undefined)styles[key]=cleanStyle(n.style[key]);
   if(n.parentId!==undefined&&n.parentId!==null&&typeof n.parentId!=='string')fail();
   q.nodes.push(createNode(n.type,{id:n.id,parentId:n.parentId||null,name:String(n.name||registry[n.type].label).slice(0,100),text:String(n.text||'').slice(0,20000),href:n.href||'',assetId:n.assetId||'',x:n.x,y:n.y,w:n.w,h:n.h,rotation:n.rotation,opacity:n.opacity,hidden:!!n.hidden,locked:!!n.locked,style:styles}));
  }
  q.gradient=validateGradient(page.gradient);q.nodes.forEach((node,i)=>{const original=page.nodes[i];node.gradient=validateGradient(original.gradient);node.vector=node.type==='vector'?validateVector(original.vector):null;if(original.labelColor&&!/^#[a-f\d]{6}$/i.test(original.labelColor))fail();node.labelColor=original.labelColor||'';});
  const local=new Map(q.nodes.map(n=>[n.id,n]));for(const n of q.nodes){const seen=new Set([n.id]);let id=n.parentId,depth=1;while(id){const parent=local.get(id);if(!parent||!['container','group'].includes(parent.type)||seen.has(id)||++depth>12)fail();seen.add(id);id=parent.parentId;}}
  p.pages.push(q);
 }if(!paths.has('index.html'))fail();p.activePageId=p.pages.some(q=>q.id===input.activePageId)?input.activePageId:p.pages[0].id;return p;
}
export function cleanStyle(value){const s=String(value);if(s.length>8192||/[<>;{}\\]|url\s*\(|expression\s*\(|@import/i.test(s))throw new Error('不支持的样式值');return typeof value==='number'?value:s;}
