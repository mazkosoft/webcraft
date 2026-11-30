/**
 * M6 publish handoff. "Save" is local, "Export ZIP" is a download, and
 * "Publish" means an explicit user action outside Webcraft. Nothing uploads
 * user data automatically or stores a directory permission inside a project.
 */
import {analyzePublishedSite} from './m6-publish-safety.js';
import {siteFolderAvailable,planSiteFolderWrites,writeSiteFolder} from './m6-directory-output.js';

export const publishHelp={
 manualTitle:'Netlify Drop · 首次发布 / 更新',
 manualSteps:[
  '在 Webcraft 完成网页并下载「网站 ZIP」，解压后确认根目录包含 index.html。',
  '首次发布：打开 Netlify Drop，拖入解压后的网站文件夹，不是 Webcraft 原生工程 ZIP。',
  '更新同一个网站：在该 Netlify 项目的 Deploys 页面把更新后的发布文件夹拖入上传区域。',
  '打开线上 URL 检查页面链接、图片、移动端和交互。浏览器中点击「保存」不会自动触发更新。'
 ],
 gitSteps:[
  '把公开的网站输出文件放入独立的 GitHub 仓库目录，原生工程备份与本地个人资源不要提交。',
  'GitHub Desktop 中检查变更文件，Commit，再 Push 到远程仓库。',
  'Netlify 新建项目选择 Import a Git repository，关联这个仓库，发布目录填写输出文件所在目录。',
  '之后从 Webcraft 重新导出并更新同一仓库；每次 Push 后由 Netlify 的持续部署构建和发布。'
 ],
 urls:{
  drop:'https://app.netlify.com/drop',
  manual:'https://docs.netlify.com/start/quickstarts/netlify-drop-quickstart/',
  git:'https://docs.netlify.com/start/quickstarts/deploy-from-repository/'
 }
};
export function mountM6Publish({root,getProject,prepare,openZIP,onChecked=()=>{},toast}){
 const dialog=document.createElement('dialog');dialog.id='m6-publish-dialog';dialog.className='m6-publish-dialog';dialog.setAttribute('aria-labelledby','m6-publish-heading');
 dialog.innerHTML='<header><div><small>M6 / DELIVERY</small><h2 id="m6-publish-heading">发布网站</h2></div><button type="button" id="m6-publish-close">关闭 ×</button></header>'+
 '<p>发布需要你主动交付网站文件。保存只保存在本机浏览器，下载 ZIP 只是导出；Webcraft 不会因保存自动把网站公开到网络。</p>'+
 '<div class="m6-delivery-stages"><section><b>① 保存编辑工程</b><small>仍可撤销和继续编辑 · 不公开</small></section><section><b>② 生成网站文件</b><small>ZIP 或授权的本地发布文件夹</small></section><section><b>③ 上传或连接仓库</b><small>Netlify Drop / GitHub + Netlify · 显式执行</small></section></div>'+
 '<section class="m6-publish-controls"><label>发布网站格式<select id="m6-publish-mode"><option value="hybrid">推荐 · 静态优先 + 高级兼容</option><option value="static">严格独立网页（无法编译则拒绝）</option><option value="runtime">兼容原版页面运行时</option></select></label><div class="m6-publish-actions"><button type="button" id="m6-publish-check">发布前检查</button><button type="button" id="m6-publish-zip">下载网站 ZIP</button><button type="button" id="m6-publish-folder">写入本地发布文件夹</button></div><p id="m6-publish-safety" role="status"></p></section>'+
 '<details class="m6-publish-method" open><summary>手动快速发布 · Netlify Drop</summary><ol id="m6-netlify-steps"></ol><p><a href="https://app.netlify.com/drop" target="_blank" rel="noopener noreferrer">打开 Netlify Drop</a> · <a href="https://docs.netlify.com/start/quickstarts/netlify-drop-quickstart/" target="_blank" rel="noopener noreferrer">官方操作说明</a></p></details>'+
 '<details class="m6-publish-method"><summary>持续更新 · GitHub Desktop + Netlify</summary><ol id="m6-git-steps"></ol><a href="https://docs.netlify.com/start/quickstarts/deploy-from-repository/" target="_blank" rel="noopener noreferrer">Netlify 官方仓库部署指南</a></details>'+
 '<p class="m6-publish-note">写入文件夹需要浏览器权限；不支持时回退到 ZIP。已授权文件夹中的同名文件在覆盖前会再次确认；不会删除旧文件。线上发布必须由你自行完成。</p>';
 root.append(dialog);
 const $=selector=>dialog.querySelector(selector);
 for(const [id,items]of [['#m6-netlify-steps',publishHelp.manualSteps],['#m6-git-steps',publishHelp.gitSteps]]){
  const list=$(id);for(const text of items){const li=document.createElement('li');li.textContent=text;list.append(li);}
 }
 let busy=false,lastHandle=null;
 const report=(text)=>{$('#m6-publish-safety').textContent=text;};
 function mode(){return $('#m6-publish-mode').value;}
 function open(){
  dialog.showModal();busy=false;
  $('#m6-publish-folder').textContent=siteFolderAvailable(window)?
   (lastHandle?'重新写入上次选中的文件夹…':'选择发布文件夹并写入…'):'下载网站 ZIP（浏览器不支持目录写入）';
  report('尚未发布。可以先点击发布前检查，确认资源、脚本与隐私。');
 }
 const begin=async()=>{if(busy)throw Error('另一个发布操作尚未结束');busy=true;};
 function end(){busy=false;$('#m6-publish-check').disabled=false;$('#m6-publish-folder').disabled=false;}
 $('#m6-publish-close').onclick=()=>{if(!busy)dialog.close();};
 $('#m6-publish-zip').onclick=()=>{dialog.close();openZIP();};
 $('#m6-publish-check').onclick=async()=>{
  if(busy)return;busy=true;$('#m6-publish-check').disabled=true;
  report('正在检查实际输出的网站文件及公开资源…');
  try{
   const {files,entry}=await prepare(mode(),{persist:false});
   const audit=analyzePublishedSite(files,{entry});
   if(audit.blockers.length)report('隐私审查阻止交付：'+audit.blockers.map(item=>item.path+' · '+item.reason).slice(0,4).join('；'));
   else{onChecked();report('检查完成：'+audit.files+' 个文件，未检出明显凭证；'+audit.warnings.length+' 项提醒。'+
    (audit.warnings.length?'例如：'+audit.warnings[0].reason+'。':'')+
    '动态脚本、远程服务与素材授权仍需人工确认。');}
  }catch(error){report('检查无法完成：'+error.message);}
  finally{end();}
 };
 $('#m6-publish-folder').onclick=async()=>{
  if(busy)return;
  if(!siteFolderAvailable(window)){
   report('当前浏览器不支持授权目录写入，已转为标准网站 ZIP 导出。');
   dialog.close();openZIP();return;
  }
  busy=true;$('#m6-publish-folder').disabled=true;
  // Browser activation may expire on an await; acquire the handle first,
  // directly inside the click callback, before saving or preparing HTML.
  let handle;
  try{
   handle=await window.showDirectoryPicker({id:'webcraft-site-output',mode:'readwrite'});
  }catch(error){
   report(error?.name==='AbortError'?'已取消选择文件夹；没有写入任何文件。':
    '无法打开发布目录：'+error.message+'。可继续下载网站 ZIP。');
   end();return;
  }
  report('正在保存、检查并准备写入授权的发布目录…');
  try{
   const {files,entry}=await prepare(mode(),{persist:true});
   const plan=planSiteFolderWrites(files,{entry});
   if(plan.safety.warnings.length&&!confirm('发布前检查发现 '+plan.safety.warnings.length+
    ' 项需要人工核对的问题（例如：'+plan.safety.warnings[0].reason+
    '）。确认已经检查相应资源和脚本后，继续写入文件夹吗？')){
    report('已取消；没有写入发布文件。');return;
   }
   const result=await writeSiteFolder(handle,plan,{confirmOverwrite:existing=>
    confirm('授权目录已有 '+existing.length+' 个同名文件。例如：'+existing.slice(0,3).join('、')+
     '。只会覆盖本次网站输出的同名文件，不会删除其他文件。继续吗？'),
    onProgress:({written,total})=>report('已写入 '+written+' / '+total+' 个网站文件…')});
   if(result.cancelled){report('覆盖已取消：原文件保持不变。');return;}
   lastHandle=handle;
   report('网站文件夹写入完成：'+result.written+' 个文件。未向 Netlify 自动上传；请手动上传此文件夹或通过 GitHub Desktop 提交。'+
    (result.existing?' 已更新 '+result.existing+' 个同名文件。':''));
   toast('M6 发布文件夹写入完成，可手动上线');
  }catch(error){report('发布文件夹未完成：'+error.message);}
  finally{end();}
 };
 return {open,destroy(){dialog.remove();}};
}
