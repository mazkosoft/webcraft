import {openResponsiveComparison} from './responsive-comparison.js';
import {readBoardMetadata} from './css-artboard-model.js';
import {runtimeVersion} from './version.js';
import {prepareProjectBindings} from './source-bindings.js';
import {esc} from './render.js';
import {sourcePath,sourcePages,validateSource,sourceFiles,compilePatches,publicLayoutZones,publicLayoutTargetKeys} from './source-project.js';
import {bindDOMWorkspace} from './dom-workspace.js';
import {zipBytes,readStoredZip} from './zip.js';
import {download} from './export.js';
import {gradientPresetKey,normalizeGradientPresets,initialGradientPresets} from './gradient-presets.js';
import {createCommandPalette} from './command-palette.js';
import {installDesignWorkflow} from './design-workflow.js';
import {packJournal,unpackJournal} from './history-journal.js';
import {createM1SourceAuthorityCopy,readM1SourceAuthorityCopy,readM1SourceExportSnapshot,saveLegacySourceWithoutM1Authority,sourceAuthorityGuardKey,readM1SourceAuthorityForRecovery,saveM1SourceAuthorityCopy,createSourceCheckpoint,restoreSourceCheckpoint,readSourceCheckpointsForExport} from './source-authority-cas.js';
import {previewLegacySourceMigration} from './m1-native-revision-archive.js';
import {openM1CompleteRevisionStore,makeM1CompleteSnapshot} from './m1-complete-revision-store.js';
import {stageM1NativeWorkbenchCopy,mergeM1PresetsSafely} from './m1-native-workbench-copy.js';
import {buildM1NativeRevisionArchive} from './m1-native-revision-archive.js';
import {stageM1WorkbenchSync} from './m1-workbench-sync.js';
import {reconcileM1DualStore} from './m1-dual-store-reconcile.js';
import {stageM1ProvenanceCatchUp} from './m1-provenance-catchup.js';
import {openM1NativeRevisionArchive} from './m1-native-revision-archive.js';
import {stageM1NativeWorkbenchExport,buildM1WorkbenchExportZip} from './m1-native-workbench-export.js';
import {auditM1SourceCommandSnapshot,compareM1LiveAndPersisted} from './m1-command-snapshot-audit.js';
import {planSourcePageSelection,planSourceFileSelection} from './source-page-navigation.js';
import {stageLegacyBackupRestore} from './source-backup-restore.js';
import {buildPortableCheckpointBackup,portableCheckpointFilename} from './source-checkpoint-backup.js';
import {describeDocumentStatus} from './designer-context.js';
import {designSession} from './design-session.js';
import {coalesceAdjustment,canReplayPaintHistory} from './history-intent.js';
import {applySourceHistoryChange} from './source-history-operations.js';
import {scanProjectAssets,scanPublishedSiteAssets} from './project-preflight.js';
import {listProjects} from './storage.js';
import {freeformToSource} from './freeform-to-source.js';
import {installM5Workbench} from './m5-ui.js';
import {stageM5,m5NeedsPreviewReload,replaceComponentMasterArtwork,setHTMLPageGroup,setHTMLPageName,deleteHTMLPage,setHTMLHomepage,setInstanceVisibility,capturePublicLayout,publicLayoutRegions,applyPublicLayout,planPublicLayoutApplication,updatePublicLayoutContent,addPublicLayoutVariant,detachPublicLayoutContent,publicLayoutZoneUsage,editPublicLayoutZone,addInstance} from './m5-project-ops.js';
import {addAuthoredLook,authoredLookDelta,managedLookRule,addMasterDraftBitmaps} from './authored-look.js';
import {editRule} from './css-source.js';
import {createComponentMasterDraft,createPublicLayoutDraft,readComponentMasterArtwork} from './component-master-draft.js';
import {stableStructureSelector} from './native-dom-reparent.js';
import {mountGuidedCreation} from './guided-creation.js';
import {showGuidedTemplates,showStructureStarts} from './guided-templates.js';
import {planSiteTheme} from './site-design-theme.js';
import {planSiteCursor} from './site-cursor.js';
import {starterSiteFiles} from './site-style-defaults.js';
import {mountM6Publish} from './m6-publish-ui.js';
import {requirePublishSafety} from './m6-publish-safety.js';
import {mountUXPrototypeHome} from './concept07-home.js';
import {mountProjectCovers} from './project-covers.js';
import {mountArtboardOverview} from './artboard-overview.js';
import {basicLayouts,buildBasicLayout} from './basic-layouts.js';
import {openWebsiteTemplateSave,readWebsiteTemplates,saveWebsiteTemplate} from './website-templates.js';

const textTypes=/\.(html?|css|[mc]?js|json|txt|svg|md)$/i;
const encode=bytes=>{let s='';for(let i=0;i<bytes.length;i+=32768)s+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(s);};
const decode=data=>new TextDecoder().decode(Uint8Array.from(atob(data),c=>c.charCodeAt(0)));
function pageLabel(project,path){
 if(project.pageNames?.[path])return project.pageNames[path];
 const data=project.files.find(file=>file.path===path)?.data;
 const raw=data&&/<title\b[^>]*>([^<]{1,160})<\/title\s*>/i.exec(decode(data.slice(0,8192)))?.[1];
 if(!raw)return path;
 const text=document.createElement('textarea');text.innerHTML=raw;
 return text.value.trim().replace(/\s+/g,' ')||path;
}

let db;
async function readRecord(key){return new Promise((resolve,reject)=>{const r=db.transaction('draft','readonly').objectStore('draft').get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function storage(mode,value,journal){
 db??=await new Promise((resolve,reject)=>{const r=indexedDB.open('homepage-studio-source',1);r.onupgradeneeded=()=>r.result.createObjectStore('draft');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
 if(mode==='readonly'){const current=await readRecord('current');return typeof current==='string'?readRecord('project:'+current):current;}
 return saveLegacySourceWithoutM1Authority(db,value,journal);
}

/**
 * Create a confirmed M1 native or JSON-backup fork in one source transaction.
 * Never overwrite an existing project ID or partially update current/history.
 * Only the explicitly confirmed new copy is written; original rows survive.
 */
async function storeSourceNewCopy(project,journal){
 const snapshot=validateSource(structuredClone(project));
 if(typeof snapshot.id!=='string'||!snapshot.id)throw new Error('M1 新副本缺少 ID');
 await storage('readonly');
 return createM1SourceAuthorityCopy(db,snapshot,journal);
}

export function bindSourceEditor({saveCanvas,toast}){
 const dialog=document.createElement('dialog');dialog.id='source-workbench';document.body.append(dialog);
 // Close the history popover without dismissing the editor or changing its undo journal.
 dialog.addEventListener('pointerdown',e=>{const menu=dialog.querySelector('#source-history');if(menu?.open&&!menu.contains(e.target))menu.open=false;},true);
 document.addEventListener('keydown',e=>{const menu=dialog.querySelector('#source-history');if(e.key==='Escape'&&dialog.open&&menu?.open){menu.open=false;e.preventDefault();e.stopImmediatePropagation();}},true);const home=document.createElement('main');home.id='studio-home';home.hidden=true;home.innerHTML=`<div class="home-shell"><header class="home-top"><div class="home-logo" aria-hidden="true">W</div><strong>Webcraft</strong><small>DESIGN WORKSPACE · ${runtimeVersion}</small></header><div class="home-layout"><section class="home-intro"><span class="home-eyebrow">MAKE YOUR OWN WEB</span><h1>把网页当成设计稿来创作。</h1><p>从一张空白画布开始，制作可以真正发布的个人网站。使用熟悉的图形工具搭建内容、调整样式，再继续扩展到多个页面。</p><nav class="home-primary-actions"><button id="home-new">＋ 新建空白网页</button><button id="home-guided">开始实战引导</button><button id="home-resume">继续上次编辑</button></nav></section><aside class="home-import"><span class="home-section-kicker">其他开始方式</span><h2>已有网站或文件？</h2><p>可以导入本地网页进行调整。较复杂的外部脚本与结构不保证无损转换。</p><div class="home-import-actions"><button id="home-open">导入网站文件夹</button><button id="home-open-file">导入 HTML 文件</button><button id="home-open-paste">粘贴 HTML 源码</button></div><button class="home-projects" id="home-saved">浏览已保存项目</button></aside></div><footer class="home-footer"><span>本地优先 · 无需账号</span><span>保存可编辑项目，再按需导出网站</span></footer></div>`;document.body.append(home);

 const m6Recent=document.createElement('section');
 m6Recent.className='home-recent';m6Recent.setAttribute('aria-label','最近保存的网页项目');
 m6Recent.innerHTML='<div class="home-recent-heading"><h2>最近项目</h2><small>保存在当前浏览器，不会自动发布或上传</small></div><div id="home-recent-list" class="home-recent-list" role="group" aria-label="最近保存的项目列表"></div>';
 home.querySelector('.home-layout').after(m6Recent);
 const folder=document.createElement('input');folder.type='file';folder.webkitdirectory=true;folder.hidden=true;folder.id='source-folder';document.body.append(folder);
 const singleFile=document.createElement('input');singleFile.type='file';singleFile.accept='.html,.htm,text/html';singleFile.hidden=true;singleFile.id='source-file-input';document.body.append(singleFile);
 const pasteDialog=document.createElement('dialog');pasteDialog.id='source-paste';pasteDialog.setAttribute('aria-labelledby','source-paste-heading');pasteDialog.innerHTML='<h2 id="source-paste-heading">粘贴 HTML</h2><p>把完整 HTML 源码粘贴进来，保存为 index.html。内联样式与脚本会保留；相对路径的外部资源需要之后用文件夹导入补齐。</p><textarea id="source-paste-text" aria-label="要导入的 HTML 源代码" spellcheck="false" placeholder="&lt;!doctype html&gt;…"></textarea><div class="source-paste-actions"><button id="source-paste-import">导入并编辑</button><button id="source-paste-cancel">取消</button></div>';document.body.append(pasteDialog);
 const backupInput=document.createElement('input');backupInput.type='file';backupInput.accept='.json,application/json';backupInput.hidden=true;backupInput.id='source-backup-input';document.body.append(backupInput);
 const backupHome=document.createElement('button');backupHome.type='button';backupHome.id='home-open-backup';
 backupHome.textContent='恢复 JSON 工程备份';backupHome.title='预览验证后创建独立恢复副本，不覆盖原工程';
 home.querySelector('.home-import-actions').append(backupHome);backupHome.onclick=()=>backupInput.click();
 const m1ZipInput=document.createElement('input');m1ZipInput.type='file';m1ZipInput.accept='.zip,application/zip';m1ZipInput.hidden=true;m1ZipInput.id='source-m1-zip-input';document.body.append(m1ZipInput);
 const m1Home=document.createElement('button');m1Home.type='button';m1Home.id='home-open-m1';m1Home.textContent='打开工程或备份 ZIP';m1Home.title='选择工程或检查点备份 ZIP，确认后创建独立可编辑副本';home.querySelector('.home-import-actions').append(m1Home);m1Home.onclick=()=>m1ZipInput.click();
 const m1SavedHome=document.createElement('button');m1SavedHome.type='button';m1SavedHome.id='home-open-m1-saved';
 m1SavedHome.textContent='从本机备份恢复';m1SavedHome.title='查看本浏览器已迁入的工程备份，确认后创建独立可编辑副本';
 home.querySelector('.home-import-actions').append(m1SavedHome);
 // M7: keep the ordinary HTML/file-folder paths primary. Migration and
 // backup recovery remain available, without competing for first-use attention.
 const legacyImports=document.createElement('details');
 legacyImports.className='home-import-advanced';
 legacyImports.innerHTML='<summary>恢复项目…</summary><div class="home-import-advanced-actions"></div>';
 home.querySelector('.home-import-actions').after(legacyImports);
 legacyImports.querySelector('.home-import-advanced-actions').append(backupHome,m1Home,m1SavedHome);
 // Concept07 rearranges original homepage controls without replacing their handlers.
 const homeUX=mountUXPrototypeHome(home);
 const covers=mountProjectCovers(home,async id=>validateSource(await readRecord('project:'+id)));
 let stopTargetFeedback=null;let project=null,session=null,untrustedPreviewSession=null,selected=null,history=[],redo=[],loadTicket=0,switching=false,dirty=false,documentPhase='saved',queue=Promise.resolve(),timer,revision=0,workspace=null,paletteKeyHandler=null,undoClickHandler=null,designFlow=null,commandPalette=null,codeBaseline=null,pendingSelection=null;
 let pendingDocumentTool=null,hasUnpublishedMasterDrafts=()=>false;
 let authorityToken=null; // Confirmed M1 and JSON-backup forks use one CAS source authority.
 let m5Workbench=null,m6Publish=null,guidedCreation=null,activeMaster=null;
 const $=s=>dialog.querySelector(s),status=message=>{if($('#source-status')){$('#source-status').textContent=message;$('#source-status').title=message;}};
 const sourceHasDraft=()=>!!$('#source-code')?.closest('.source-code-panel')?.classList.contains('has-unapplied-code');
 function updateDocumentBadge(){const element=$('#source-save-state');if(!element)return;
  if(activeMaster){
   element.dataset.state=activeMaster.unsaved?'dirty':'saved';
   element.textContent=activeMaster.unsaved?'母版草稿未保存':'母版 · 已保存版本';
   element.title='保存母版后更新已关联的实例；返回网页不会同步草稿。';
   const state=$('[data-master-draft-state]');
   if(state){state.dataset.masterDraftState=activeMaster.unsaved?'dirty':'clean';state.textContent=activeMaster.unsaved?'草稿 · 未同步':'已保存版本';}
   const discard=$('[data-master-discard]');if(discard)discard.hidden=!activeMaster.unsaved;
   return;
  }
  const context=describeDocumentStatus({phase:documentPhase,pendingSource:sourceHasDraft()});
  element.dataset.state=context.state;element.textContent=context.label;element.title=context.detail;}
 function documentState(phase){documentPhase=phase;updateDocumentBadge();}

 const onError=error=>{console.error(error.stack);status(error.message);toast(error.message);};
 async function save(){if(activeMaster)return false;if(!project)return true;clearTimeout(timer);workspace?.capturePageView();documentState('saving');try{validateSource(project);}catch(e){documentState('failed');onError(e);return false;}status('正在保存…');const snapshot=structuredClone(project),journal=packJournal(history,redo),savedRevision=revision;const task=queue.catch(()=>{}).then(async()=>{
  if(snapshot.m1ImportedFrom&&authorityToken?.id!==snapshot.id){
   const existing=await readRecord('m1-source-authority:'+snapshot.id);
   const guard=await readRecord(sourceAuthorityGuardKey(snapshot.id));
   if(existing||guard)throw Error('M1 权威记录或保护标记存在；请重新打开工程，禁止旧版覆盖');
  }
  if(authorityToken?.id===snapshot.id){
   if(authorityToken.invalid)throw Error('此 M1 副本的权威快照已失去一致性，拒绝保存覆盖');
   const saved=await saveM1SourceAuthorityCopy(db,snapshot,journal,authorityToken.token);
   if(project?.id===snapshot.id)authorityToken={id:saved.id,token:saved.token};
  }else await storage('readwrite',snapshot,journal);
 });queue=task;try{await task;if(savedRevision===revision){dirty=false;status('已保存到本地');documentState('saved');}else documentState('dirty');return true;}catch(e){documentState('failed');onError(new Error('本地保存失败，请先导出备份：'+e.message));return false;}}
 async function restoreJournal(){
  const id=project?.id;authorityToken=null;
  try{
   await storage('readonly');
   const authoritative=await readM1SourceAuthorityCopy(db,id);
   if(authoritative){
    if(JSON.stringify(authoritative.project)!==JSON.stringify(project))
     throw Error('加载时 M1 工程快照已被另一个窗口修改');
    authorityToken={id,token:authoritative.token};
   }
   const restored=unpackJournal(await readRecord('history:'+id));
   history=restored.undo;redo=restored.redo;
  }catch(error){
   history=[];redo=[];
   // A broken/stale authority must not silently fall through to legacy writes.
   const marker=await readRecord('m1-source-authority:'+id).catch(()=>null);
   const guard=await readRecord(sourceAuthorityGuardKey(id)).catch(()=>null);
   if(marker||guard){authorityToken={id,invalid:true};onError(new Error('M1 保存冲突：'+error.message+'；请先备份并重新打开工程'));}
  }
 }
 /**
  * Read the exact current production project and history from one IDB
  * readonly transaction. This is a snapshot for an opt-in ZIP only.
  */
  async function readM1ExportSource(){
   if(!project?.id)throw new Error('请先打开一个已保存的网页项目');
   await storage('readonly');
   const id=project.id;
   // D3: project, history, active pointer and optional C1 authority are
   // verified inside ONE production IDB readonly transaction.
   const snapshot=await readM1SourceExportSnapshot(db,id);
   if(authorityToken?.id===id&&!snapshot.authority)
    throw new Error('已打开的 M1 工程权威记录丢失，禁止回退到兼容镜像导出');
   if(snapshot.authority&&
    (authorityToken?.id!==id||authorityToken.invalid||
     authorityToken.token!==snapshot.authority.token))
    throw new Error('当前窗口的 M1 权威修订已过期，请重新打开工程后再导出或同步');
   return snapshot;
  }
 function currentM1Presets(){
  const saved=localStorage.getItem(gradientPresetKey);
  if(saved===null)return initialGradientPresets();
  let decoded;
  try{decoded=JSON.parse(saved);}catch{throw new Error('浏览器渐变预设无法解析，请先备份并修复预设');}
  if(!Array.isArray(decoded))throw new Error('浏览器渐变预设格式不正确');
  return decoded;
 }


 function exactCheckpointJournal(){
  const snapshot=packJournal(history,redo);
  if(JSON.stringify(snapshot.undo)!==JSON.stringify(history)||
   JSON.stringify(snapshot.redo)!==JSON.stringify(redo))
   throw Error('撤销历史超过检查点容量上限，已停止创建或恢复，避免隐式丢失历史记录');
  return snapshot;
 }
 async function createCheckpoint(label){
  try{
   if(!safeFlushCodeEditor().ok)return false;
   await workspace?.flush();
   exactCheckpointJournal();
   if((dirty||documentPhase!=='saved')&&!await save())return false;
   const current=structuredClone(project),journal=exactCheckpointJournal();
   const token=authorityToken?.id===current.id&&!authorityToken.invalid?authorityToken.token:null;
   const output=await createSourceCheckpoint(db,current,journal,token,label);
   toast('已创建检查点：'+output.checkpoint.label);
   return true;
  }catch(error){
   onError(new Error('检查点创建失败，现有工程未修改：'+error.message));
   return false;
  }
 }
 let exportingCheckpoints=false;
 async function exportPortableCheckpoints(ids=null){
  if(exportingCheckpoints)return;
  exportingCheckpoints=true;
  try{
   if(!safeFlushCodeEditor().ok)return;
   await workspace?.flush();
   exactCheckpointJournal();
   if((dirty||documentPhase!=='saved')&&!await save())return;
   const source=structuredClone(project),journal=exactCheckpointJournal();
   const token=authorityToken?.id===source.id&&!authorityToken.invalid?authorityToken.token:null;
   const stored=await readSourceCheckpointsForExport(db,source,journal,token);
   const selected=ids?stored.filter(item=>ids.includes(item.id)):stored;
   if(!selected.length||ids&&selected.length!==ids.length)
    throw Error('目标检查点已变化或不存在，请刷新检查点列表');
   const presets=currentM1Presets();
   const backups=selected.map(item=>({item,backup:buildPortableCheckpointBackup(item,presets)}));
   if(ids?.length===1){
    const {item,backup}=backups[0];
    download(new Blob([JSON.stringify(backup,null,2)],{type:'application/json'}),
     portableCheckpointFilename(item));
   }else{
    const files={
     'README.txt':'Webcraft 检查点独立备份。可直接在 Webcraft 首页选择「打开 M1 工程 / 检查点 ZIP」，从列表选择历史版本安全恢复；也可解压 checkpoints/ 并通过「恢复 JSON 工程备份」单独打开任何 .hstudio.json。每个版本都会创建独立可编辑工程，不覆盖原文件。'
    };
    backups.forEach(({item,backup},index)=>{
     files['checkpoints/'+portableCheckpointFilename(item,index+1)]=JSON.stringify(backup,null,2);
    });
    // Keep archives within the same 220 MB ZIP import safety envelope.
    // A larger library can still be exported one checkpoint at a time.
    const encoded=new TextEncoder();
    const estimate=Object.entries(files).reduce((total,[name,data])=>
     total+encoded.encode(name).length*2+encoded.encode(data).length+120,22);
    if(estimate>210*1024*1024)
     throw Error('检查点合集超过单个 ZIP 安全大小，请分别导出旧版本 JSON');
    const bytes=zipBytes(files);
    download(new Blob([bytes],{type:'application/zip'}),
     (source.name||'webcraft').replace(/[\\/:*?"<>|]/g,'_').slice(0,46)+'-checkpoints.zip');
   }
   toast('已导出 '+backups.length+' 个检查点，可通过 JSON 备份恢复到其他浏览器');
  }catch(error){onError(new Error('检查点独立备份失败，未修改工程：'+(error?.message||String(error))));}
  finally{exportingCheckpoints=false;}
 }
 async function browseCheckpoints(){
  try{
   if(!safeFlushCodeEditor().ok)return;
   await workspace?.flush();
   exactCheckpointJournal();
   if((dirty||documentPhase!=='saved')&&!await save())return;
  }catch(error){onError(new Error('检查点读取已停止：'+error.message));return;}
  let entries;
  try{entries=await readRecord('checkpoints:'+project.id)||[];
   if(!Array.isArray(entries)||entries.length>6)throw Error('检查点列表损坏');
  }catch(error){onError(new Error('无法读取检查点：'+error.message));return;}
  const picker=document.createElement('dialog');
  picker.id='source-checkpoint-picker';
  picker.className='source-m1-native-preview';
  const heading=document.createElement('h2');
  heading.textContent='文档检查点';picker.append(heading);
  const note=document.createElement('p');
  note.textContent='检查点保存源文件、视觉设计和撤销历史。恢复前将自动保存当前版本为新检查点；两项操作在同一原子事务中完成，失败不覆盖当前工程。最多保留六个检查点。';
  picker.append(note);
  let restoring=false;
  const buttons=[];
  for(const checkpoint of entries){
   const row=document.createElement('div');row.className='checkpoint-row';
   const label=document.createElement('span');
   label.textContent=(checkpoint.label||'未命名')+' · '+new Date(checkpoint.createdAt).toLocaleString('zh-CN');
   row.append(label);
   const small=document.createElement('small');
   const pages=checkpoint.project?.files?.filter(f=>/\.html?$/i.test(f.path)).length||0;
   small.textContent=pages+' 页 / '+(checkpoint.project?.files?.length||0)+' 文件 · 撤销 '+(checkpoint.history?.undo?.length||0);
   row.append(small);
   const button=document.createElement('button');button.type='button';
   button.textContent='恢复此版本';button.dataset.checkpointRestore=checkpoint.id;
   buttons.push(button);
   button.onclick=async()=>{
    if(restoring)return;
    if(!confirm('恢复「'+checkpoint.label+'」？当前版本会被自动创建为「恢复前备份」，恢复失败不会覆盖当前工程。'))return;
    restoring=true;buttons.forEach(item=>item.disabled=true);
    try{
     if(!safeFlushCodeEditor().ok)return;
     await workspace?.flush();
     exactCheckpointJournal();
     if((dirty||documentPhase!=='saved')&&!await save())return;
     // Validate live state and active CAS authority inside the transaction.
     const active=structuredClone(project),journal=exactCheckpointJournal();
     const token=authorityToken?.id===active.id&&!authorityToken.invalid?authorityToken.token:null;
     const committed=await restoreSourceCheckpoint(db,active,journal,token,checkpoint.id);
     // Only switch the live document AFTER the atomic transaction commits.
     project=validateSource(structuredClone(committed.project));
     const restored=unpackJournal(committed.journal);
     history=restored.undo;redo=restored.redo;
     authorityToken=committed.authority?{id:committed.authority.id,token:committed.authority.token}:null;
     selected=null;revision++;dirty=false;documentPhase='saved';
     clearTimeout(timer);
     picker.close();picker.remove();
     await release();
     workbench();
     toast('检查点恢复成功；恢复前的版本已自动备份，可再次恢复');
    }catch(error){
     onError(new Error('检查点恢复失败，原工程保持不变：'+(error?.message||String(error))));
    }finally{restoring=false;buttons.forEach(item=>item.disabled=false);}
   };
   row.append(button);
   const portable=document.createElement('button');portable.type='button';
   portable.dataset.checkpointExport=checkpoint.id;
   portable.textContent='导出此版本 JSON';
   portable.title='导出完整旧版本及撤销历史，可在其他浏览器恢复为独立工程';
   portable.onclick=()=>void exportPortableCheckpoints([checkpoint.id]);
   row.append(portable);picker.append(row);
  }
  if(entries.length){
   const all=document.createElement('button');all.type='button';
   all.id='source-checkpoint-export-all';all.textContent='导出全部检查点 ZIP';
   all.title='每个检查点都是独立 .hstudio.json，解压后可在任意浏览器导入';
   all.onclick=()=>void exportPortableCheckpoints();
   picker.append(all);
  }
  if(!entries.length){
   const empty=document.createElement('p');
   empty.textContent='还没有检查点。请在历史菜单中选择「创建检查点」。';
   picker.append(empty);
  }
  const close=document.createElement('button');
  close.type='button';close.textContent='关闭';close.onclick=()=>{picker.close();picker.remove();};
  picker.append(close);
  picker.addEventListener('cancel',event=>{if(restoring)event.preventDefault();else picker.remove();});
  document.body.append(picker);picker.showModal();
 }

 function changed(){if(activeMaster){activeMaster.unsaved=history.length>0;updateHistory();updateDocumentBadge();return;}revision++;dirty=true;documentState('dirty');clearTimeout(timer);timer=setTimeout(save,600);status('有未保存的修改');updateHistory();$('#source-undo').disabled=!history.length;$('#source-redo').disabled=!redo.length;}
 function record(change,creation){change.label??=change.kind==='file'?'修改源文件 '+change.path:change.kind==='precision'?'调整参考线':'编辑网页对象';const at=Date.now(),merged=coalesceAdjustment(history.at(-1),change,{at,redoCount:redo.length});if(merged)history[history.length-1]=merged;else{history.push({...change,at});if(history.length>60)history.shift();}redo=[];changed();if(change.kind!=='precision')guidedCreation?.observe(change.path,creation);}
 function updateHistory(){const undo=$('#source-undo'),next=$('#source-redo');if(undo)undo.title='撤销 · '+(history.at(-1)?.label||'没有可撤销修改');if(next)next.title='重做 · '+(redo.at(-1)?.label||'没有可重做修改');const list=$('#source-history ol');const summary=$('#source-history>summary');if(summary)summary.textContent='历史'+(history.length?' '+history.length:'');if(list){list.replaceChildren();const recent=[...history].reverse().slice(0,20);for(const [offset,item] of recent.entries()){const index=history.length-1-offset,li=document.createElement('li'),label=document.createElement('span');label.textContent=item.label||'编辑网页对象';li.append(label);if(index<history.length-1){const back=document.createElement('button');back.type='button';back.dataset.historyIndex=String(index);back.textContent='回到此处';back.title='撤销到这次修改之后';li.append(back);}list.append(li);}if(!history.length)list.textContent='尚无修改';}if(undo)undo.disabled=!history.length;if(next)next.disabled=!redo.length;}
 async function release(){if(session){const old=session;session=null;await fetch('/api/source-project/'+old.id,{method:'DELETE'}).catch(()=>{});}}

 function isolatedPreviewURL(){
  const frame=$('#source-frame');
  const testing=project?.runScripts===true&&dialog.dataset.workspaceMode==='preview';
  // Preview has its own loopback port (different origin). Keep a stable frame
  // sandbox for site JS compatibility; the editor quarantines ALL test-frame
  // postMessages below. The edit URL has nonce-only CSP, so site JS stays off.
  frame?.setAttribute('sandbox','allow-scripts allow-same-origin');
  if(testing)untrustedPreviewSession=session.id;
  // A literal '%' or '%20' in a file name is not already a URL escape.
  const path=project.entry.split('/').map(encodeURIComponent).join('/');
  return session.url+'/'+path+(testing?'?webcraft_mode=test':'?webcraft_mode=edit');
 }
 dialog.addEventListener('studio:compare-responsive',()=>{
  if(!project||!workspace)return;
  const activeProject=project,entry=project.entry;
  openResponsiveComparison({root:dialog,runtimeVersion,initialWidth:workspace.viewportWidth(),
   snapshot:async()=>{
    if(sourceHasDraft())throw Error('请先应用源码草稿，再比较网页。');
    await workspace?.flush();
    if(project!==activeProject||project.entry!==entry||!dialog.open)throw Error('当前页面已切换，请重新发起比较。');
    return {...structuredClone(project),runScripts:false};
   },
   compile:(copy,width)=>compilePatches(copy.patches[copy.entry]||{},copy.files,width),
   editAt:width=>workspace?.reviewWidth(width)});
 });
 const previewDisabled=new Map();
 async function refresh({preservePageView=true}={}){
  if(!project)return;
  syncStyleBoardMode();pendingSelection=selected?.page===project.entry?{key:selected.selector,nativeId:selected.nativeId,part:preservePageView?workspace?.appearanceSelection(selected.selector):null}:activeMaster?{key:activeMaster.key}:null;const ticket=++loadTicket,target=project,frame=$('#source-frame'),entry=project.entry,stale=()=>ticket!==loadTicket||project!==target||$('#source-frame')!==frame||!dialog.open;delete frame.dataset.previewReady;workspace?.loading({preservePageView});for(const el of dialog.querySelectorAll('button, #source-entry, #source-scripts')){if(!previewDisabled.has(el))previewDisabled.set(el,el.disabled);el.disabled=true;}status('正在加载原网页…');
  try{
   prepareProjectBindings(target,validateSource);validateSource(target);const response=await fetch('/api/source-project',{method:'POST',headers:{'Content-Type':'application/json',...(session?.id?{'X-Webcraft-Replaces-Preview':session.id}:{})},body:JSON.stringify(target)});
   if(!response.ok){let message='原网页预览需要使用“启动编辑器.bat”启动，请关闭旧服务后重新启动';try{message=(await response.json()).error||message;}catch{}throw new Error(message);}
   const next=await response.json(),discard=()=>next.id?fetch('/api/source-project/'+next.id,{method:'DELETE'}).catch(()=>{}):Promise.resolve();if(stale()){await discard();return;}if(next.runtimeVersion!==runtimeVersion){await discard();throw new Error('预览服务版本过旧或不匹配，请关闭旧启动器，重新运行本目录的启动编辑器.bat');}await release();if(stale()){await discard();return;}session=next;selected=null;$('#source-selection').textContent='属性检查器';$('#source-properties').hidden=true;
   frame.src=isolatedPreviewURL();status('原目录与样式已保留');
  }catch(e){if(!stale())onError(e);}finally{if(!stale()){for(const [el,disabled]of previewDisabled)if(el.isConnected)el.disabled=disabled;previewDisabled.clear();$('#source-undo').disabled=!history.length;$('#source-redo').disabled=!redo.length;$('#source-apply-file').disabled=$('#source-code').disabled;}}
 }
 // Pending source code is a draft, not a silent replacement for visual design changes.
 function flushCodeEditor(){
  const code=$('#source-code'),path=code?.dataset.filePath;
  if(!project||!path||code.disabled)return false;
  // Only flush an actual user-edited source draft. Binding hydration and
  // canvas commands can update the underlying file without changing the
  // visible textarea; those changes must not become a phantom file edit
  // when the user clicks Undo, closes a document, or switches pages.
  if(!code.closest('.source-code-panel')?.classList.contains('has-unapplied-code'))return false;
  const file=project.files.find(item=>item.path===path);if(!file)return false;
  const after=encode(new TextEncoder().encode(code.value));
  if(after===file.data){code.closest('.source-code-panel')?.classList.remove('has-unapplied-code');updateDocumentBadge();codeBaseline=file.data;return false;}
  if(codeBaseline!==null&&file.data!==codeBaseline){
   const proceed=confirm('该文件在源码尚未应用期间，又被画布设计工具修改。\n\n应用源码将覆盖该文件中最新的画布修改（可以撤销）。是否继续？');
   if(!proceed)throw new Error('保留未应用源码。请先复制草稿或撤销画布修改，再继续操作。');
  }
  const before=file.data;file.data=after;record({label:'编辑源文件 · '+path,kind:'file',path,before,after});
  codeBaseline=after;code.closest('.source-code-panel')?.classList.remove('has-unapplied-code');updateDocumentBadge();return true;
 }
 function safeFlushCodeEditor(){try{return{ok:true,changed:flushCodeEditor()};}catch(error){onError(error);return{ok:false,changed:false};}}
 function fileEditor(path,{discard=false}={}){
  const code=$('#source-code');
  if(!discard&&code?.dataset.filePath!==path){const flushed=safeFlushCodeEditor();if(!flushed.ok)return false;}
  const file=project.files.find(item=>item.path===path);if(!file)return false;
  // A preview, shared-style commit or unrelated property edit must not wipe a live source draft.
  if(!discard&&code.dataset.filePath===path&&code.closest('.source-code-panel')?.classList.contains('has-unapplied-code')){
   if(codeBaseline!==file.data)status('源码与画布同时修改了这个文件 · 应用时将确认覆盖范围');
   return true;
  }
  $('#source-file').value=path;const editable=textTypes.test(path)&&file.data.length<3e6;
  code.value=editable?decode(file.data):'此文件为二进制资源或超过源码编辑大小限制。';
  code.disabled=!editable;code.dataset.filePath=path;codeBaseline=file.data;
  code.closest('.source-code-panel')?.classList.remove('has-unapplied-code');updateDocumentBadge();$('#source-apply-file').disabled=!editable;
  return true;
 }
 async function chooseSaved(){if(!safeFlushCodeEditor().ok)return;await workspace?.flush();if(!await save())return;const picker=document.createElement('dialog');picker.id='source-project-picker';picker.innerHTML='<h2>已保存文档</h2><div class="saved-document-list"></div><button class="picker-close">关闭</button>';document.body.append(picker);picker.querySelector('.picker-close').onclick=()=>{picker.close();picker.remove();};picker.addEventListener('cancel',()=>picker.remove());const items=Object.entries(await readRecord('projects')||{}).sort((a,b)=>b[1].updatedAt-a[1].updatedAt);for(const [id,meta]of items){const button=document.createElement('button');button.textContent=meta.name+' · '+new Date(meta.updatedAt).toLocaleString('zh-CN');button.onclick=async()=>{try{const next=validateSource(await readRecord('project:'+id));await release();project=next;await restoreJournal();picker.close();picker.remove();workbench();}catch(error){onError(error);}};picker.querySelector('.saved-document-list').append(button);}if(!items.length)picker.querySelector('.saved-document-list').textContent='还没有保存的文档';picker.showModal();}
 const emptyPageData=()=>encode(new TextEncoder().encode('<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>未命名网页</title><style>html{height:100%}html,body{margin:0;min-height:100%;font-family:Arial,sans-serif;background:#fff}*{box-sizing:border-box}</style></head><body></body></html>'));
 const emptyStyledPageData=starterSiteFiles({entry:'index.html',files:[{path:'index.html',data:emptyPageData()}]})[0].data;
 async function blank(options={}){if(switching||!safeFlushCodeEditor().ok)return false;switching=true;dialog.inert=true;try{await workspace?.flush();if(project&&!await save())return false;await release();project={id:crypto.randomUUID(),name:'未命名网页',entry:'index.html',runScripts:false,patches:{},files:[{path:'index.html',data:emptyPageData()}]};if(basicLayouts[options.layout]){
    project.name=options.name||basicLayouts[options.layout].name+'网页';
    project.patches[project.entry]=buildBasicLayout(options.layout,{name:project.name,palette:options.palette,structure:!!options.structure});
   }
   project.name=options.name||project.name;
   project.files[0].data=encode(new TextEncoder().encode(decode(project.files[0].data).replace('<title>未命名网页</title>',()=>'<title>'+esc(project.name)+'</title>')));
   project.files=starterSiteFiles(project);
   history=[];redo=[];revision++;await save();if(!dialog.open)dialog.showModal();workbench();return true;}finally{switching=false;dialog.inert=false;}}
 let overview=null,openPreparedStyleBoard=null;
 function workbench(){
  // Store visits apart from project saves/authority and from portable project data.
  const openedProjectId=project.id, openedAt=Date.now();
  void storage('readonly').then(()=>new Promise((resolve,reject)=>{
   const tx=db.transaction('draft','readwrite');
   const store=tx.objectStore('draft'),key='home-opened:'+openedProjectId;
   const read=store.get(key);
   read.onsuccess=()=>store.put(Math.max(openedAt,Number(read.result)||0),key);
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  })).catch(()=>{});
  pendingDocumentTool=null;
  const masterDocuments=new Map();
  hasUnpublishedMasterDrafts=()=>[...masterDocuments.values()].some(draft=>draft.unsaved);
  let websiteDocument=null,changingDocument=false;
  overview?.close();overview=null;
  stopTargetFeedback?.();stopTargetFeedback=null;m5Workbench?.destroy();m5Workbench=null;guidedCreation?.destroy();guidedCreation=null;m6Publish?.destroy();m6Publish=null;designFlow?.destroy();workspace?.destroy();covers.clear();home.hidden=true;if(!dialog.open)dialog.showModal();
  dialog.classList.add('source-full');dialog.innerHTML=`<header class="source-header"><div class="header-brand"><strong>Webcraft <small class="workbench-version">${runtimeVersion} · 设计工作区</small></strong></div><div class="header-doc"><button id="source-project-name" title="重命名文档">${esc(project.name)}</button><span id="source-save-state" data-state="saved" aria-live="polite">已保存</span><span id="source-active-target" role="status" title="当前画布所选目标与编辑范围">未选对象</span><span id="source-status" role="status"></span></div><div class="header-actions"><button id="source-new">打开文件夹</button><button id="m5-open" type="button">组件与资源</button><button id="guided-creation-open" type="button">建站指引</button><button id="m6-publish-open" type="button">发布网站</button><button id="source-save" class="doc-primary">保存</button><button id="source-export">导出网站 ZIP</button><div class="project-exit"><button type="button" id="source-home">返回主页</button><button type="button" id="source-close">关闭项目</button></div></div>
  </header>
  <div class="source-controls studio-modebar"><label>页面 <select id="source-entry">${sourcePages(project).map(p=>`<option value="${esc(p)}" title="${esc(p)}" ${p===project.entry?'selected':''}>${esc(pageLabel(project,p))}</option>`).join('')}</select></label><button type="button" id="layout-planning-open">版式规划</button><button type="button" id="m5-new-page" title="创建空白页、选一种布局或复制本页">＋ 新建页面</button><label><input id="source-scripts" type="checkbox" ${project.runScripts?'checked':''}> 仅测试时运行原站脚本</label><label class="design-mode-toggle" hidden><input id="source-select-mode" type="checkbox" checked> 设计模式</label><button id="source-preview-mode" type="button" title="临时停用画布选择，测试页面行为；不会自动开启网站脚本">预览</button><span id="source-mode-feedback" role="status">选择和修改网页对象</span><button id="source-refresh">重新加载</button><button type="button" id="source-compare" title="按住查看当前源文件：临时隐藏画布修改；松开立即恢复，不改变文件和历史" aria-label="按住对比当前源文件">按住看原稿</button><span class="modebar-spacer"></span><button id="source-undo" disabled>撤销</button><button id="source-redo" disabled>重做</button></div>
  <main class="source-layout"><aside class="source-files"><h3>项目文件</h3><input id="source-search" placeholder="搜索文件路径" aria-label="搜索文件路径"><select id="source-file" size="24" aria-label="项目文件">${project.files.map(f=>`<option value="${esc(f.path)}">${esc(f.path)}</option>`).join('')}</select><p>保留原目录；修改只保存到浏览器和导出的 ZIP。</p></aside><section class="source-center"><div class="source-preview"><iframe id="source-frame" title="网页编辑画布" sandbox="allow-scripts allow-same-origin" referrerpolicy="no-referrer"></iframe></div><details class="source-code-panel"><summary>编辑选中文件的源代码</summary><textarea id="source-code" spellcheck="false" aria-label="文件源代码"></textarea><button id="source-apply-file">应用文件并重新加载</button><span>修改前可撤销；此处直接编辑原文件内容。</span></details></section><aside class="source-inspector"><h3>属性</h3><p id="source-selection">属性检查器</p><p id="inspector-empty" class="inspector-empty">未选中对象</p><div id="source-properties" hidden><label id="source-text-row">文字内容<textarea id="source-text" rows="5"></textarea></label><p id="source-text-note"></p><button id="source-text-parent" hidden>选择父元素修改样式</button><label>文字颜色<input id="source-color" type="color"></label><label><span><input id="source-background-enabled" type="checkbox"> 覆盖背景颜色</span><input id="source-background" type="color"></label><label id="source-image-row">图片资源<select id="source-image"><option value="">保持原图</option>${project.files.filter(f=>/\.(png|jpe?g|gif|webp|svg|avif)$/i.test(f.path)).map(f=>`<option>${esc(f.path)}</option>`).join('')}</select></label><label>CSS 类<input id="source-class" type="text" placeholder="多个类名用空格分隔" aria-label="元素CSS类名"></label><button id="source-apply-element">应用元素修改</button></div><p>V 移动 · Shift 多选 · Ctrl T 变换 · 空格抓手。切换至“测试交互”可检验网页行为。</p></aside></main>`;
  stopTargetFeedback=designSession.subscribe(target=>{const indicator=$('#source-active-target');if(!indicator)return;if(target.engine!=='html'||target.documentId!==project?.id){indicator.textContent='未选对象';return;}const scope={shared:'共享样式',appearance:'外观层',multiple:'多选',instance:'当前对象',empty:'未选择'}[target.scope];indicator.textContent=target.keys.length?`${target.name} · ${scope}`:'未选对象';indicator.title=[target.path.join(' / '),target.reason].filter(Boolean).join(' · ')||'画布、图层及属性检查器使用同一对象状态';},{immediate:true});
  $('#source-project-name').onclick=()=>{const name=prompt('文档名称',project.name);if(name?.trim()){project.name=name.trim().slice(0,100);$('#source-project-name').textContent=project.name;changed();save();}};
  let leaving=false;
  const exitDialog=document.createElement('dialog');exitDialog.id='source-leave-dialog';exitDialog.className='source-export-modal';exitDialog.setAttribute('aria-labelledby','source-leave-title');
  exitDialog.innerHTML='<form method="dialog" class="source-export-body"><h2 id="source-leave-title">项目还有未保存的修改</h2><p>保存后可以从主页继续编辑。</p><div class="export-modal-buttons"><button value="stay" autofocus>继续编辑</button><button value="save" data-leave-confirm></button></div></form>';
  dialog.append(exitDialog);
  async function leaveProject(close){
   if(leaving||switching||activeMaster)return;
   if(hasUnpublishedMasterDrafts()&&!confirm('仍有母版草稿未保存。放弃草稿并离开项目？'))return;
   leaving=true;
   try{
    const hadUnsavedChanges=dirty||documentPhase==='failed';
    await workspace?.flush();
    const draft=$('.source-code-panel')?.classList.contains('has-unapplied-code');
    if(hadUnsavedChanges||dirty||draft||documentPhase==='failed'){
     exitDialog.returnValue='stay';
     exitDialog.querySelector('[data-leave-confirm]').textContent=close?'保存并关闭':'保存并返回';
     const choice=new Promise(resolve=>exitDialog.addEventListener('close',()=>resolve(exitDialog.returnValue),{once:true}));
     exitDialog.showModal();
     if(await choice!=='save')return;
    }
    dialog.inert=true;
    if(!safeFlushCodeEditor().ok)return;
    const viewChanged=workspace?.capturePageView();
    if((dirty||draft||viewChanged||documentPhase!=='saved')&&!await save())return;
    m5Workbench?.dismissResourceReview();
    overview?.close();overview=null;await release();designFlow?.destroy();designFlow=null;workspace?.destroy();workspace=null;
    $('#source-frame').src='about:blank';
    stopTargetFeedback?.();stopTargetFeedback=null;designSession.clear('html');
    if(close){project=null;history=[];redo=[];authorityToken=null;dirty=false;pendingSelection=null;}
    dialog.close();hasUnpublishedMasterDrafts=()=>false;
    if(new URLSearchParams(location.search).get('legacy')!=='1'){
     document.querySelector('#app').hidden=true;home.hidden=false;
     home.querySelector('#home-resume').hidden=false;void refreshM6Recent();
     home.querySelector('#home-resume').focus({preventScroll:true});
    }
   }finally{dialog.inert=false;leaving=false;}
  }
  $('#source-home').onclick=()=>leaveProject(false);
  $('#source-close').onclick=()=>leaveProject(true);
  $('#source-new').onclick=async()=>{if(!safeFlushCodeEditor().ok)return;await workspace?.flush();if(await save())folder.click();};
  $('#source-save').onclick=async()=>{if(activeMaster){await applyMasterDocument();return;}const flushed=safeFlushCodeEditor();if(!flushed.ok)return;const changedCode=flushed.changed;documentState('saving');status('正在保存…');await workspace?.flush();if(await save()&&changedCode)await refresh();};$('#source-refresh').onclick=async()=>{if(!safeFlushCodeEditor().ok)return;await refresh();};
  // Dedicated delivery step; the dense document header does not double as a form.
  const exportDialog=document.createElement('dialog');exportDialog.id='source-export-dialog';exportDialog.className='source-export-modal';
  exportDialog.innerHTML=`<form method="dialog" class="source-export-body"><h2>交付网站</h2>
   <p>先把可以确定的编辑写回 HTML/CSS；对于动画、自由图层等复杂能力，明确保留运行时补丁，不会悄悄省略。</p>
   <label>交付格式<select id="source-export-mode"><option value="hybrid" selected>推荐 · 静态优先 + 高级兼容</option><option value="static">严格 · 独立网页（不含编辑器运行时）</option><option value="runtime">兼容 · 全部使用原版编辑运行时</option></select></label>
   <p class="export-mode-description" role="note">静态优先会直接写入可安全编译的文字、颜色、尺寸和部分状态；高级效果保留小型运行时。ZIP 会附带逐项导出报告。</p>
   <p class="export-result" role="status" aria-live="polite"></p>
   <div class="export-modal-buttons"><button type="button" data-export-cancel>关闭</button><button type="button" data-export-confirm>生成网站 ZIP</button></div></form>`;
  dialog.append(exportDialog);
  const exportDetails={hybrid:'静态优先：直接写入支持的 HTML/CSS 修改；高级效果以运行时兼容，附导出报告。',static:'独立网页：编译真实 HTML/CSS 和支持的访客交互，无法转换时停止。',runtime:'原版兼容：保留全部可逆补丁及运行时，适合复杂旧项目。'};
  exportDialog.querySelector('#source-export-mode').onchange=event=>{exportDialog.querySelector('.export-mode-description').textContent=exportDetails[event.target.value];exportDialog.querySelector('.export-result').textContent='';};
  exportDialog.querySelector('[data-export-cancel]').onclick=()=>exportDialog.close();
  $('#source-export').onclick=()=>{const scan=scanProjectAssets(project);exportDialog.querySelector('.export-result').textContent=scan.warnings.length?`资源检查：发现 ${scan.warnings.length} 处未随项目导入的相对资源，例如 ${scan.warnings[0].resolved}。导出会附报告供你核对。`:'资源检查：未发现缺失的字面量本地资源（动态 JS 资源不在检查范围）。';exportDialog.showModal();};

  async function prepareM6SiteFiles(mode,{persist=false}={}){
   if(activeMaster)throw Error('请返回网站文档后导出网站');
   if(!safeFlushCodeEditor().ok)throw Error('源码草稿尚未应用，请先应用或撤销');
   await workspace?.flush();
   if($('#source-select-mode')?.checked!==false||!project.runScripts)await workspace?.verifyBindings();
   if(persist&&!await save())throw Error('本地保存失败，无法安全准备发布文件');
   const files=sourceFiles(project,{mode});
   // Audit the compiled website, not just the source-project file names.
   const sourceAudit=scanProjectAssets(project),publishedAudit=scanPublishedSiteAssets(files);
   const preflight={...publishedAudit,sourceWarnings:sourceAudit.warnings};
   if(preflight.warnings.length||preflight.sourceWarnings.length){
    let filename='homepage-studio-assets-report.json',index=1;
    while(Object.hasOwn(files,filename))filename='homepage-studio-assets-report-'+index++ +'.json';
    files[filename]=new TextEncoder().encode(JSON.stringify(preflight,null,2));
   }
   const entry=project.entry===project.editorStylePage?sourcePages(project)[0]:project.entry;
   const safety=requirePublishSafety(files,{entry});
   return {files,preflight,safety,entry};
  }
  exportDialog.querySelector('[data-export-confirm]').onclick=async()=>{
   const confirm=exportDialog.querySelector('[data-export-confirm]'),result=exportDialog.querySelector('.export-result');
   if(confirm.disabled)return;confirm.disabled=true;result.textContent='正在验证项目并准备导出…';
   try{
    if(!safeFlushCodeEditor().ok){result.textContent='源码草稿尚未应用，已取消导出。';return;}
    await workspace?.flush();
    if($('#source-select-mode')?.checked!==false||!project.runScripts)await workspace?.verifyBindings();
    if(!await save()){result.textContent='本地保存失败。请先下载项目备份。';return;}
    const mode=exportDialog.querySelector('#source-export-mode').value;
    const {files,preflight,safety}=await prepareM6SiteFiles(mode);
    download(new Blob([zipBytes(files)],{type:'application/zip'}),project.name+'-edited.zip');
    guidedCreation?.note('export');
    let counts='兼容模式导出完成';
    if(mode!=='runtime'){
     const reportKey=Object.keys(files).find(k=>/^homepage-studio-export-report(?:-\d+)?\.json$/.test(k));
     if(reportKey){const data=JSON.parse(typeof files[reportKey]==='string'?files[reportKey]:new TextDecoder().decode(files[reportKey]));
      counts=`完成：${data.compiled.length} 项静态修改；${data.warnings.length} 处使用运行时兼容。ZIP 内有逐项报告。`;
     }
    }
    result.textContent=counts+(preflight.warnings.length?` 另有 ${preflight.warnings.length} 处相对资源待核对，报告已附在 ZIP 内。`:'');toast('网站 ZIP 已生成');
   }catch(error){result.textContent='导出已停止：'+error.message;onError(error);}
   finally{confirm.disabled=false;}
  };
  m6Publish=mountM6Publish({root:dialog,getProject:()=>project,prepare:prepareM6SiteFiles,
   openZIP:()=>$('#source-export').click(),onChecked:()=>guidedCreation?.note('inspection'),toast});
  $('#m6-publish-open').onclick=()=>m6Publish.open();
  // Last navigation request wins when multiple file/page switches overlap
  // an asynchronous canvas flush or preview-server reload.
  $('#source-entry').onchange=async e=>{
   const previous=project.entry,request=++pageNavigationTicket,flushed=safeFlushCodeEditor();
   if(!flushed.ok){e.target.value=previous;return;}
   try{
    const plan=planSourcePageSelection(project,$('#source-code').dataset.filePath,e.target.value);
    if(!plan.pageChanged){if(flushed.changed)await refresh();return;}
    // Commit current-page visual gestures before advancing the page pointer.
    await workspace?.flush();
    if(request!==pageNavigationTicket)return;
    project.entry=plan.entry;
    if(plan.fileChanged){
     const option=[...$('#source-file').options].find(item=>item.value===plan.file);
     if(option?.hidden){$('#source-search').value='';for(const item of $('#source-file').options)item.hidden=false;}
     if(!fileEditor(plan.file,{discard:true}))throw Error('页面源码文件不可用');
    }
    overview?.synchronize();changed();await refresh();
   }catch(error){if(project.entry===previous)e.target.value=previous;onError(error);}
  };
  $('#source-scripts').onchange=async e=>{project.runScripts=e.target.checked;changed();updateCanvasMode();await refresh();};
  $('#source-background').oninput=()=>{$('#source-background-enabled').checked=true;};
  const sendCanvasMode=()=>send({type:'source-mode',selecting:$('#source-select-mode').checked,live:dialog.dataset.workspaceMode==='live'});
  let requestedCanvasMode=null;
  function updateCanvasMode(mode){
   const designing=$('#source-select-mode').checked;
   const active=designing?'edit':mode||(dialog.dataset.workspaceMode==='live'?'live':'preview');
   dialog.dataset.workspaceMode=active;dialog.dataset.canvasMode=designing?'design':'test';
   const preview=active==='preview';
   for(const [id,value] of [['source-edit-mode','edit'],['source-live-mode','live'],['source-preview-mode','preview']]){
    const button=$('#'+id);if(button)button.setAttribute('aria-pressed',String(active===value));
   }
   $('#source-mode-feedback').textContent=designing?'选择和修改网页对象':active==='live'?'网页实时运行 · 按 Alt 点选后可调整属性':project.runScripts?'测试网页交互 · 原站脚本已允许':'测试网页交互 · 原站脚本未启用';
   $('#source-mode-feedback').title=active==='live'?'以原生 HTML/CSS 和编辑器交互运行；原站脚本仅在隔离访客预览中运行':designing?'画布工具已启用':'网站脚本必须单独授权，预览不会自动开启';
   for(const panel of dialog.querySelectorAll('.source-inspector,.professional-inspector,.context-quickbar,.context-toolbar,.dom-tools,.left-dock-lower,.left-dock-upper,.workspace-menu-body > details:not(.workbench-options-menu)')){
    if(preview&&!panel.inert){panel.inert=true;panel.dataset.visitorInert='';}
    else if(!preview&&panel.hasAttribute('data-visitor-inert')){panel.inert=false;delete panel.dataset.visitorInert;}
   }
  }
  $('#source-select-mode').onchange=()=>{
   const previous=dialog.dataset.workspaceMode,mode=requestedCanvasMode;requestedCanvasMode=null;
   if(!$('#source-select-mode').checked)workspace?.clearInteractionPreview();
   updateCanvasMode(mode);
   const next=dialog.dataset.workspaceMode;
   if(session&&untrustedPreviewSession===session.id&&next!=='preview'){
    // A script-capable visitor frame never gains the edit bridge on the same
    // preview session, including during the asynchronous transition.
    workspace?.capturePageView();void refresh();
   }else if(project.runScripts&&session&&previous!=='preview'&&next==='preview'){
    workspace?.capturePageView();workspace?.loading();
    delete $('#source-frame').dataset.previewReady;
    $('#source-frame').src=isolatedPreviewURL();
   }else sendCanvasMode();
   if(next==='live')guidedCreation?.noteStyle('live');
  };
  function chooseCanvasMode(mode){
   if(activeMaster&&mode!=='edit')return;
   requestedCanvasMode=mode;
   $('#source-select-mode').checked=mode==='edit';
   $('#source-select-mode').dispatchEvent(new Event('change',{bubbles:true}));
  }
  // Preserve the legacy shortcut that returns from preview when invoked twice.
  $('#source-preview-mode').textContent='预览';
  $('#source-preview-mode').onclick=()=>chooseCanvasMode(dialog.dataset.workspaceMode==='preview'?'edit':'preview');
  updateCanvasMode('edit');


  $('#source-file').onchange=async e=>{
   const prior=$('#source-code').dataset.filePath,request=++pageNavigationTicket,flushed=safeFlushCodeEditor();
   if(!flushed.ok){e.target.value=prior;return;}
   try{
    const plan=planSourceFileSelection(project,e.target.value);
    if(!fileEditor(plan.file,{discard:true}))throw Error('无法打开所选项目文件');
    workspace?.showPanel('source');
    if(plan.pageChanged){
     await workspace?.flush();
     if(request!==pageNavigationTicket)return;
     project.entry=plan.entry;$('#source-entry').value=plan.entry;
     changed();
    }
    if(plan.pageChanged||flushed.changed)await refresh();
   }catch(error){e.target.value=prior;onError(error);}
  };
  $('#source-search').oninput=e=>{for(const option of $('#source-file').options)option.hidden=!option.value.toLowerCase().includes(e.target.value.toLowerCase());};
  $('#source-code').addEventListener('input',()=>{const code=$('#source-code'),f=project?.files.find(f=>f.path===code.dataset.filePath);const edited=!!f&&encode(new TextEncoder().encode(code.value))!==f.data;code.closest('.source-code-panel')?.classList.toggle('has-unapplied-code',edited);status(edited?'源码已修改 · 应用后进入撤销历史':'源码草稿与文件一致');updateDocumentBadge();});
  $('#source-apply-file').onclick=async()=>{const flushed=safeFlushCodeEditor();if(flushed.ok&&flushed.changed)await refresh();};
  $('#source-text-parent').onclick=()=>{if(selected?.owner)send({type:'canvas-command',action:'select',key:selected.owner});};
  $('#source-text').oninput=()=>{$('#source-text').dataset.dirty='true';};
  $('#source-apply-element').onclick=()=>{
   if(!selected)return;const patches=project.patches[selected.page]??={},before=structuredClone(patches),patch={...(patches[selected.selector]||{})};
   if(!$('#source-text').disabled&&$('#source-text').value!==selected.text)patch.text=$('#source-text').value;
   if($('#source-color').value!==$('#source-color').dataset.original)patch.color=$('#source-color').value;
   if($('#source-background-enabled').checked)patch['background-color']=$('#source-background').value;
   if(['img','image'].includes(selected.tag)&&$('#source-image').value)patch.src=$('#source-image').value;
   if($('#source-class').value!==$('#source-class').dataset.original)(patch.attributes??={}).class=$('#source-class').value.trim();delete $('#source-text').dataset.dirty;workspace.editPatch(selected.selector,patch);
  };
  async function replayPaintInCurrentPreview(path){
   const owner=project,at=revision,preview=session,request=crypto.randomUUID();
   const handled=await new Promise(resolve=>{
    const finish=success=>{clearTimeout(timer);paintReplayRequests.delete(request);resolve(success);};
    const timer=setTimeout(()=>finish(false),4000);
    paintReplayRequests.set(request,finish);
    send({type:'source-patches',patches:project.patches[path]||{},historyReplay:request});
   });
   if(handled||project!==owner||project.entry!==path||revision!==at||session!==preview)return;
   await refresh();
  }
  const undo=async forward=>{
   if(!safeFlushCodeEditor().ok)return;
   const from=forward?redo:history,to=forward?history:redo,change=from.at(-1);if(!change)return;
   try{
    if(change.pageMoves)workspace?.capturePageView();
    const effect=applySourceHistoryChange(project,change,{forward});
    from.pop();to.push(change);changed();if(change.kind!=='precision')guidedCreation?.observe(change.path);
    if(effect.kind==='m5'){
     synchronizeM5PageLists();fileEditor(project.entry,{discard:true});
     if(effect.refresh||!session||change.pageMoves)await refresh({preservePageView:!change.pageMoves});else send({type:'source-patches',patches:project.patches[project.entry]||{}});
     m5Workbench?.refresh();return;
    }
    if(effect.refreshFiles)synchronizeM5PageLists();
    fileEditor($('#source-file').value,{discard:true});
    if(effect.refreshStyles){workspace.refreshStyles();if(effect.refreshPatches)send({type:'source-patches',patches:project.patches[project.entry]||{}});return;}
    if(effect.refreshPrecision){workspace.refreshPrecision();return;}
    if(effect.refresh){await refresh();return;}
    if(effect.refreshPatches){
     if(canReplayPaintHistory(change)&&workspace.currentPage()===change.path&&change.path===project.entry&&
        session&&$('#source-select-mode').checked&&$('#source-frame').dataset.previewReady==='true'&&!workspace.pending()){
      await replayPaintInCurrentPreview(change.path);return;
     }
     if(workspace.currentPage()!==change.path){project.entry=change.path;$('#source-entry').value=change.path;}
     // Rebuild from the authoritative patched source. A frame-only message can
     // race the preview reload and leave undo visually stale even when the
     // persisted history was correctly restored.
     await refresh();
    }
   }catch(error){onError(error);}
  };
  $('#source-undo').onclick=()=>undo(false);$('#source-redo').onclick=()=>undo(true);
  if(undoClickHandler)document.removeEventListener('click',undoClickHandler,true);undoClickHandler=event=>{const button=event.target.closest?.('#source-undo,#source-redo');if(button){event.preventDefault();event.stopPropagation();undo(button.id==='source-redo');}};document.addEventListener('click',undoClickHandler,true);
  workspace=bindDOMWorkspace({root:dialog,send,getProject:()=>project,save,toast,commitFiles:(before,after,label,options={})=>{record({label,kind:'styles',path:project.entry,before,after,...(options.reloadPreview?{reloadPreview:true}:{})});if(options.reloadPreview)synchronizeM5PageLists();fileEditor($('#source-file').value);if(options.reloadPreview)void refresh();},commitSiteTheme,commitAuthoredLook,onViewport:measurement=>guidedCreation?.note('viewport',measurement),shouldMeasureViewport:()=>guidedCreation?.needsViewportCheck(),openMaster:openMasterDocument,openComponent:openComponentAction,commitPrecision:(page,before,after)=>record({kind:'precision',path:page,before,after}),commit:(page,before,after,label,creation)=>{record({kind:'patch',path:page,before,after,label},creation);}});

 function synchronizeM5PageLists(){
  const pageSelect=$('#source-entry'),fileSelect=$('#source-file');
  if(!pageSelect||!fileSelect)return;
  const pages=sourcePages(project);
  pageSelect.replaceChildren();
  const groups=new Map();
  for(const path of pages){
   const option=new Option(pageLabel(project,path),path);
   option.title=path;
   const label=project.pageGroups?.[path];
   if(!label){pageSelect.append(option);continue;}
   if(!groups.has(label)){
    const group=document.createElement('optgroup');group.label=label;
    groups.set(label,group);pageSelect.append(group);
   }
   groups.get(label).append(option);
  }
  pageSelect.value=project.entry;
  pageSelect.dispatchEvent(new Event('page-metadata'));
  overview?.synchronize();
  $('#source-page-search')?.dispatchEvent(new Event('input'));
  const old=fileSelect.value;
  fileSelect.replaceChildren(...project.files.map(file=>{
   const option=document.createElement('option');option.value=file.path;option.textContent=file.path;return option;
  }));
  const next=project.files.some(file=>file.path===old)?old:project.entry;
  fileSelect.value=next;
  $('#source-search').value='';
 }
 async function commitSiteTheme(){
  const target=project,currentWorkspace=workspace;
  if(!safeFlushCodeEditor().ok)throw Error('请先处理当前源码草稿');
  await currentWorkspace?.flush();
  if(project!==target||workspace!==currentWorkspace||!dialog.open)throw Error('当前工程已切换，请重新发起连接');
  const plan=planSiteTheme(project,sourcePages(project));
  if(!plan.linked.length)throw Error('当前页面没有可安全连接的网站主题位置');
  if(!plan.after.length)return plan;
  const historySize=[...plan.before,...plan.after].reduce((total,file)=>total+file.data.length,0)+JSON.stringify([plan.beforeBindings,plan.afterBindings]).length;
  if(historySize>8e6)throw Error('此次连接的源文件过大，无法保留完整撤销。可在样式来源中编辑已连接的 CSS 文件。');
  const change={kind:'styles',label:'连接网站主题样式表',path:project.entry,reloadPreview:true,
   before:{files:plan.before,bindings:plan.beforeBindings},after:{files:plan.after,bindings:plan.afterBindings}};
  applySourceHistoryChange(project,change,{forward:true});
  try{validateSource(project);}catch(error){applySourceHistoryChange(project,change);throw error;}
  record(change);synchronizeM5PageLists();fileEditor($('#source-file').value,{discard:true});
  await refresh();return plan;
 }
 async function changeSiteCursor(file){
  const owner=project;
  try{
   if(!safeFlushCodeEditor().ok)return;
   await workspace?.flush();
   let asset=null;
   if(file){
    if(file.size>262144)throw Error('请选择不超过 256 KB 的 PNG 光标');
    const bytes=new Uint8Array(await file.arrayBuffer());
    if(![137,80,78,71,13,10,26,10].every((byte,i)=>bytes[i]===byte))throw Error('光标需要有效的 PNG 文件');
    const bitmap=await createImageBitmap(file),size=Math.max(bitmap.width,bitmap.height);bitmap.close();
    if(size>128)throw Error('光标最大为 128 × 128 像素，推荐 32 × 32');
    asset={path:'assets/webcraft-cursor-'+crypto.randomUUID()+'.png',data:encode(bytes)};
   }
   if(project!==owner||!dialog.open)return;
   const change=planSiteCursor(project,asset);
   if(!change){toast('当前没有自定义网站光标');return;}
   applySourceHistoryChange(project,change,{forward:true});
   try{validateSource(project);}catch(error){applySourceHistoryChange(project,change);throw error;}
   record(change);synchronizeM5PageLists();await refresh();
   toast(file?'网站光标已更新，预览和导出时生效':'已恢复网站原来的光标');
  }catch(error){onError(error);}
 }
 async function commitAuthoredLook({project:owner,page,next,files,bindings,sheet,capture,name,lookClass,css}){
  if(activeMaster||project!==owner||project.entry!==page)throw Error('选区已变化，未保存原版');
  const styleWrite={path:sheet,data:files.find(file=>file.path===sheet)?.data};
  let transaction;
  try{
   transaction=stageM5(project,()=>{
    project.files=files;project.editorBindings=bindings;project.patches[page]=next;
    return addAuthoredLook(project,capture,{name,lookClass,css});
   },{includeStyleDependencies:true,lookStyleWrite:styleWrite});
  }catch(e){
   // Imported SVG/unsafe structures can still be named source CSS, but must
   // never appear to have a reconstructible canvas original.
   if(/^M5 (组件|操作)：/.test(e.message))return false;
   throw e;
  }
  record({kind:'m5',label:'保存外观原版 '+name,path:page,before:transaction.before,after:transaction.after});
  guidedCreation?.noteStyle('save');
  synchronizeM5PageLists();await refresh();
  return true;
 }
 async function commitM5Change(label,mutate,options){
  const sourceDraft=safeFlushCodeEditor();
  if(!sourceDraft.ok)throw Error('请先处理当前 HTML 源码草稿');
  await workspace?.flush();
  workspace?.capturePageView();
  const transaction=stageM5(project,mutate,options);
  if(JSON.stringify(transaction.before)===JSON.stringify(transaction.after))return transaction.output;
  record({kind:'m5',label,path:project.entry,before:transaction.before,after:transaction.after,
   ...(transaction.pageRename?{pageRename:transaction.pageRename}:{}),
   ...(transaction.pageMoves?{pageMoves:transaction.pageMoves}:{})});
  synchronizeM5PageLists();
  fileEditor(project.entry,{discard:true});
  if(sourceDraft.changed||!session||transaction.pageMoves||m5NeedsPreviewReload(transaction.before,transaction.after,workspace?.currentPage()))await refresh({preservePageView:!transaction.pageMoves});
  else send({type:'source-patches',patches:project.patches[project.entry]||{}});
  return transaction.output;
 }
 async function openComponentAction(options){
  if(options!=='visibility'){m5Workbench?.open(typeof options==='string'?{focus:options}:options);return;}
  const target=selected;
  if(!target||target.page!==project.entry)return;
  const patch=project.patches[target.page]?.[target.selector];
  const visible=!!patch?.design?.hidden;
  try{await commitM5Change(visible?'恢复本页显示':'只在本页隐藏',p=>setInstanceVisibility(p,target.page,target.selector,visible));}
  catch(error){onError(error);}
 }
  function publicContentCandidates(){ return (workspace?.publicContentTargets()||[]).filter(item=>stableStructureSelector(item.key)).slice(0,24); }
  function managePublicLayoutZones(path,layout){
   const owner=project,zones=publicLayoutZones(layout);
   const editor=document.createElement('dialog');
   editor.className='source-export-modal';
   editor.setAttribute('aria-label','管理母版正文区');
   editor.innerHTML='<form method="dialog" class="source-export-body"><h2>管理母版正文区</h2><label>正文区<select name="zone" aria-label="正文区"></select></label><p role="status"></p><ul></ul><label>正文区名称<input name="name" maxlength="60"></label><button type="submit" value="rename">重命名正文区</button><label>移除时的内容去向<select name="replacement"></select></label><div class="export-modal-buttons"><button type="button" data-cancel>取消</button><button type="submit" value="remove">移除所选正文区</button></div></form>';
   const form=editor.querySelector('form'),select=form.elements.namedItem('zone'),field=form.elements.namedItem('name'),replacement=form.elements.namedItem('replacement');
   select.append(...zones.map(zone=>new Option(zone.name,zone.id)));
   const showImpact=()=>{
    field.value=zones.find(zone=>zone.id===select.value).name;
    replacement.replaceChildren(new Option('保留原样，改为各页独立正文',''),
     ...zones.filter(zone=>zone.id!==select.value).map(zone=>new Option('迁入「'+zone.name+'」',zone.id)));
    const usage=publicLayoutZoneUsage(owner,layout.id,select.value);
    const count=usage.reduce((total,record)=>total+record.targets.length,0);
    form.querySelector('[role=status]').textContent=usage.length?'影响 '+usage.length+' 个页面中的 '+count+' 个正文区。网页内容及位置都会保留。':'此正文区暂无页面使用。';
    const rows=usage.slice(0,12).map(({page,targets})=>{
     const row=document.createElement('li');row.textContent=pageLabel(owner,page)+'（'+targets.length+' 个正文区）';return row;
    });
    form.querySelector('ul').replaceChildren(...rows);
   };
   select.onchange=showImpact;
   showImpact();
   form.querySelector('[data-cancel]').onclick=()=>editor.close();
   form.onsubmit=async event=>{
    event.preventDefault();
    const button=event.submitter,rename=button.value==='rename';
    button.disabled=true;
    try{
     if(project!==owner||project.entry!==path)throw Error('当前页面已变化，请重新打开');
     await commitM5Change(rename?'重命名母版正文区':'移除母版正文区',p=>editPublicLayoutZone(p,layout.id,select.value,
      rename?{name:field.value}:{replacementId:replacement.value}));
     editor.close();
    }catch(error){onError(error);button.disabled=false;}
   };
   editor.addEventListener('close',()=>editor.remove(),{once:true});
   dialog.append(editor);editor.showModal();
  }
  function previewPublicLayout(path,id){
   const owner=project;
   try{
    const {layout,regions}=planPublicLayoutApplication(project,path,id);
    const preview=document.createElement('dialog');
    preview.className='source-export-modal';
    preview.setAttribute('aria-label','应用公共版式');
    preview.innerHTML='<form method="dialog" class="source-export-body"><h2>应用公共版式</h2><p data-layout-target></p><ul data-layout-regions></ul><fieldset hidden><legend>跟随版式尺寸与边距的正文区</legend></fieldset><p>独立正文保留在原位置。</p><div class="export-modal-buttons"><button type="button" data-cancel>取消</button><button type="submit">应用版式</button></div></form>';
    const candidates=publicContentCandidates();
    const targetFields=preview.querySelector('fieldset');
    const zones=publicLayoutZones(layout);
    targetFields.hidden=!candidates.length||!zones.length;
    const remembered=project.pagePublicLayouts?.[path]===id?project.pagePublicLayoutTargets?.[path]:undefined;
    const mapped=remembered&&publicLayoutTargetKeys(remembered);
    const variantLabel=document.createElement('label');
    variantLabel.textContent='正文版式变体';
    const variantSelect=document.createElement('select');
    variantSelect.name='content-variant';
    variantSelect.append(new Option('沿用默认正文版式',''),...(layout.variants||[]).map(item=>new Option(item.name,item.id)));
    variantSelect.value=project.pagePublicLayouts?.[path]===id?project.pagePublicLayoutVariants?.[path]||'':'';
    variantLabel.append(variantSelect);variantLabel.hidden=!layout.variants?.length;
    targetFields.after(variantLabel);
    for(const entry of candidates){
     if(!zones.length)break;
     const label=document.createElement('label');
     if(zones.length===1){
      const input=document.createElement('input');
      input.type='checkbox';input.name='content-target';input.value=entry.key;
      input.checked=mapped?mapped.includes(entry.key):entry.tag===zones[0].tag;
      label.append(input,' '+entry.name);
     }else{
      const select=document.createElement('select');
      select.dataset.contentTarget=entry.key;
      select.append(new Option('保持此区独立',''),...zones.map(zone=>new Option(zone.name,zone.id)));
      const saved=remembered&&!Array.isArray(remembered)&&Object.entries(remembered).find(([,keys])=>keys.includes(entry.key))?.[0];
      select.value=saved||(mapped&&!mapped.includes(entry.key)?'':zones.find(zone=>zone.tag===entry.tag)?.id||'');
      label.append(entry.name,select);
     }
     targetFields.append(label);
    }
    preview.querySelector('[data-layout-target]').textContent=layout.name+' → '+pageLabel(project,path);
    for(const {master,action,edge} of regions){
     const item=document.createElement('li');
     item.textContent=(action==='keep'?'保留现有 ':edge==='start'?'在正文前加入 ':'在正文后加入 ')+master.name;
     preview.querySelector('[data-layout-regions]').append(item);
    }
    preview.querySelector('[data-cancel]').onclick=()=>preview.close();
    preview.querySelector('form').onsubmit=async event=>{
     event.preventDefault();
     const button=event.submitter;
     button.disabled=true;
     try{
      if(project!==owner||project.entry!==path)throw Error('当前页面已变化，请重新选择版式');
      let targets;
      if(!zones.length)targets={};
      else if(zones.length===1&&candidates.length){
       targets={[zones[0].id]:new FormData(preview.querySelector('form')).getAll('content-target')};
      }else if(candidates.length){
       targets={};
       for(const select of targetFields.querySelectorAll('select[data-content-target]'))
        if(select.value)(targets[select.value]??=[]).push(select.dataset.contentTarget);
      }
      await commitM5Change('应用公共版式',p=>applyPublicLayout(p,path,id,targets,variantSelect.value));
      preview.close();
     }catch(error){onError(error);button.disabled=false;}
    };
    preview.addEventListener('close',()=>preview.remove(),{once:true});
    dialog.append(preview);preview.showModal();
   }catch(error){onError(error);}
  }
  m5Workbench=installM5Workbench({root:dialog,getProject:()=>project,
   getSelection:()=>selected,openMaster:openMasterDocument,previewPublicLayout,pageLabel,capture:key=>workspace?.requestComponentCapture(key),commit:commitM5Change,download,toast});
  $('#m5-new-page').onclick=()=>m5Workbench.open({focus:'new-page'});
  const canStyleToLayout=page=>page==='index.html'&&project.files.find(file=>file.path===page)?.data===emptyStyledPageData&&!Object.keys(project.patches?.[page]||{}).length;
  function pickLayoutAfterStyles(progress){
   const owner=project,page=progress?.page;
   if(!page||!canStyleToLayout(page))return false;
   showStructureStarts({onChoose:async layout=>{
    try{
     if(owner!==project||!canStyleToLayout(page))throw Error('页面已有内容，未替换。你仍可从版式规划添加区域。');
     if(project.entry===project.editorStylePage)await switchWorkspace(false);
     await workspace?.flush();
     if(owner!==project||project.entry!==page||!canStyleToLayout(page))throw Error('当前页面已变化，未替换已有内容');
     const before=project.patches[page]||{};
     const after=buildBasicLayout(layout,{name:project.name,structure:true});
     project.patches[page]=after;record({kind:'patch',path:page,before,after,label:'应用基础版式'});
     await refresh();guidedCreation?.startSiteFromLayout({}, {direct:true});
    }catch(error){onError(error);}
   }});
   return true;
  }
  guidedCreation=mountGuidedCreation({root:dialog,getProject:()=>project,saveProgress:changed,
   dispatch:(action,data)=>workspace?.creationDispatch(action,data),setWorkspace:active=>workspace?.creationMode(active),canStyleToLayout,
   openSiteAction:(action,progress,value)=>{
    if(action==='style-layout')return pickLayoutAfterStyles(progress);
    if(action==='theme'&&project.entry!==project.editorStylePage)$('#source-style-board')?.click();
    if(action==='style-example')$('#source-style-example')?.click();
    if(action==='style-library')workspace?.showPanel('styles');
    if(action==='style-resources')$('#left-tab-resources')?.click();
    if(action==='style-layers'){const quick=$('.dom-quick-add');if(quick)quick.open=true;quick?.querySelector('summary')?.focus();}
    if(action==='style-sync-focus')$('[data-master-save]')?.focus();
    if(action==='style-return-web')$('#source-web-design')?.click();
    if(action==='style-live')$('#source-live-mode')?.click();
    if(action==='style-edit'){
     if(project.entry!==project.editorStylePage||!workspace)return false;
     if(!selected){
      const file=project.files.find(file=>file.path===project.entry);
      if(file?.data!==styleBoardHTML(true))return false;
      workspace.creationDispatch('select',{key:'#sample-primary'});
     }
     workspace.openGuideCategory('appearance');return true;
    }
    if(action==='components')m5Workbench?.open();
    if(action==='appearance'||action==='interaction'){
     if($('#source-select-mode')?.checked===false)$('#source-preview-mode')?.click();
     if(action==='appearance'){
      if(project.entry!==progress.page){
       const entry=$('#source-entry');entry.value=progress.page;entry.dispatchEvent(new Event('change',{bubbles:true}));
       guidedCreation.feedback('已切回版式所在页面。加载后可选择内容区。');return;
      }
      if(progress.region)workspace?.creationDispatch('select',{key:progress.region});
     }
     workspace?.openGuideCategory(action);
    }
    if(action==='responsive'||action==='responsive-width'){
     if(!$('#source-select-mode').checked)$('#source-preview-mode').click();
     if(action==='responsive-width')workspace?.reviewWidth(value);else workspace?.openResponsiveAudit();
    }
    if(action==='interaction-preview')$('#source-preview-mode').click();
    if(action==='mobile-preview'){
     const field=$('#canvas-device');if(field){field.value='mobile';field.dispatchEvent(new Event('change',{bubbles:true}));}
    }
    if(action==='delivery'){
     if(!$('#source-select-mode').checked)$('#source-preview-mode').click();
     m6Publish?.open();
    }
    if(action==='backup')$('#source-backup')?.click();
    if(action==='export')$('#source-export')?.click();
    if(action==='layout'){
     if(project.entry===progress.page){guidedCreation.resume();return;}
     const entry=$('#source-entry');entry.value=progress.page;entry.dispatchEvent(new Event('change',{bubbles:true}));
    }
   }});
  $('#guided-creation-open').onclick=()=>guidedCreation.start(undefined,undefined,project.entry!==project.editorStylePage);
  $('#layout-planning-open').onclick=()=>guidedCreation.openPlanning();
  $('#dom-frame-tool').onclick=event=>workspace?.creationDispatch('guided-arm-region',{quick:true,inside:event.shiftKey||event.detail===0&&$('#dom-frame-tool').dataset.nested==='true'});
  // The DOM workspace installs its own Save handler; keep one authoritative document save action.
  $('#source-save').onclick=async()=>{const flushed=safeFlushCodeEditor();if(!flushed.ok)return;const changedCode=flushed.changed;documentState('saving');status('正在保存…');await workspace.flush();if(await save()&&changedCode)await refresh();};
  const compareButton=$('#source-compare');let comparisonPointer=null;const endCompare=()=>{if(comparisonPointer===null)return;comparisonPointer=null;workspace?.compareOriginal(false);compareButton.setAttribute('aria-pressed','false');compareButton.blur();};compareButton.addEventListener('pointerdown',event=>{if(event.button!==0||comparisonPointer!==null)return;if(!workspace?.compareOriginal(true)){toast('请等待画布完成加载或当前调整结束');return;}comparisonPointer=event.pointerId;compareButton.setPointerCapture(event.pointerId);compareButton.setAttribute('aria-pressed','true');event.preventDefault();});for(const name of ['pointerup','pointercancel','lostpointercapture'])compareButton.addEventListener(name,endCompare);compareButton.addEventListener('keydown',event=>{if((event.code==='Space'||event.code==='Enter')&&comparisonPointer===null){if(!workspace?.compareOriginal(true))return;comparisonPointer='keyboard';compareButton.setAttribute('aria-pressed','true');event.preventDefault();}});compareButton.addEventListener('keyup',event=>{if(comparisonPointer==='keyboard'&&(event.code==='Space'||event.code==='Enter')){endCompare();event.preventDefault();}});compareButton.addEventListener('blur',endCompare);
  const fileMenu=document.createElement('details');fileMenu.className='ws-window-menu';fileMenu.innerHTML='<summary>文件</summary><div class="ws-window-list"><button id="source-blank">新建文档</button><button id="source-project-list">打开已保存文档</button><button id="source-backup-open">打开项目备份</button><button id="source-backup">下载项目备份</button><button id="source-from-freeform" title="把旧自由画布作品复制为可编辑 HTML/CSS 项目，不会覆盖旧作品">导入旧自由画布作品</button></div>';$('.header-brand').append(fileMenu);fileMenu.querySelector('.ws-window-list').insertBefore($('#source-new'),$('#source-project-list'));
  const fileActions=fileMenu.querySelector('.ws-window-list');
  fileActions.append($('#source-save'),$('#source-export'));
  $('.header-actions').after($('.project-exit'));
  for(const [id,title] of [['source-save','保存项目'],['source-new','打开网页文件夹'],['source-export','导出网站'],['source-close','关闭项目']]){
   const button=$('#'+id),text=document.createElement('span');text.textContent=title;
   if(button.querySelector('svg'))button.append(text);
  }
  const advancedFile=document.createElement('details');
  advancedFile.className='file-advanced-actions';advancedFile.innerHTML='<summary>项目备份</summary>';
  for(const id of ['source-backup-open','source-backup'])advancedFile.append($('#'+id));
  fileActions.append(advancedFile);
  const makeMenu=(title,items)=>{
   const menu=document.createElement('details');menu.className='ws-window-menu';
   const summary=document.createElement('summary');summary.textContent=title;
   const list=document.createElement('div');list.className='ws-window-list';list.append(...items);
   menu.append(summary,list);$('.header-actions').append(menu);
   menu.addEventListener('click',event=>{if(event.target.closest('button:not(#source-compare)'))menu.open=false;});
   return list;
  };
  const saveTemplate=document.createElement('button');saveTemplate.type='button';saveTemplate.textContent='保存为网站模板…';
  saveTemplate.onclick=()=>openWebsiteTemplateSave(project.name,async(name,diy)=>{
   if(!safeFlushCodeEditor().ok)throw Error('请先保存正在编辑的内容');
   await workspace?.flush();
   if(!await save())throw Error('项目尚未保存');
   await saveWebsiteTemplate(db,project,name,diy);toast('已保存为网站模板');
  });
  fileActions.insertBefore(saveTemplate,advancedFile);
  const coverAction=document.createElement('button');coverAction.type='button';coverAction.textContent='将当前页设为项目封面';
  coverAction.onclick=async()=>{
   if(!safeFlushCodeEditor().ok)return;
   await workspace?.flush();
   project.projectCover=project.entry;changed();
   if(await save())toast('项目封面已更新');
  };
  fileActions.insertBefore(coverAction,advancedFile);
  const editList=$('[data-edit-menu] .ws-window-list');
  const objectActions=editList?[...editList.querySelectorAll('button')].filter(button=>['group','ungroup','rename','bring-front','send-back'].includes(button.dataset.domAction)):[];
  const objectMenu=makeMenu('对象',[$('#layout-planning-open'),$('.site-design-entry'),$('#m5-open')]);
  const layerMenu=makeMenu('图层',objectActions).closest('details');
  const insertText=document.createElement('button');
  insertText.type='button';insertText.textContent='文字工具';
  insertText.onclick=()=>dialog.querySelector('[data-dom-tool="text"]')?.click();
  const editTypography=document.createElement('button');
  editTypography.type='button';editTypography.textContent='字符与段落';
  editTypography.onclick=()=>{
   workspace?.showPanel('properties');
   dialog.querySelector('.source-inspector [data-category="text"]')?.click();
  };
  const textMenu=makeMenu('文字',[insertText,editTypography]).closest('details');
  textMenu.addEventListener('toggle',()=>{
   if(!textMenu.open)return;
   const textTab=dialog.querySelector('.source-inspector [data-category="text"]');
   editTypography.disabled=!textTab||textTab.disabled||textTab.hidden;
   insertText.disabled=!!dialog.querySelector('[data-dom-tool="text"]')?.disabled;
  });
  objectMenu.previousElementSibling.dataset.guideObjectMenu='';
  const classField=$('#source-class').closest('label');
  $('.workspace-technical-content')?.append(classField);
  const header=$('.source-header');
  header.append($('[data-edit-menu]'),objectMenu.closest('details'));
  header.append($('.workbench-options-menu'));
  const windowMenu=[...header.querySelectorAll('details.ws-window-menu')].find(menu=>menu.firstElementChild.textContent==='窗口');
  if(windowMenu)header.append(windowMenu);
  const view=$('.workbench-options-list');
  if(view){
   view.prepend($('[data-open-responsive-audit]'));view.previousElementSibling.dataset.guideViewMenu='';
   const input=document.createElement('input');input.type='file';input.accept='image/png';input.hidden=true;input.id='source-site-cursor-file';dialog.append(input);
   const configure=document.createElement('button');configure.type='button';configure.textContent='选择网站光标 PNG…';configure.onclick=()=>input.click();
   const reset=document.createElement('button');reset.type='button';reset.textContent='清除自定义网站光标';reset.onclick=()=>void changeSiteCursor(null);
   const toggle=document.createElement('button');toggle.type='button';toggle.id='source-site-cursor-mode';toggle.textContent='画布使用网站光标';toggle.setAttribute('aria-pressed',String(siteCursorOnCanvas));
   toggle.onclick=()=>{
    siteCursorOnCanvas=!siteCursorOnCanvas;toggle.setAttribute('aria-pressed',String(siteCursorOnCanvas));
    try{localStorage.setItem('webcraft:canvas-site-cursor',String(siteCursorOnCanvas));}catch{}
    send({type:'canvas-command',action:'site-cursor',active:siteCursorOnCanvas});
   };
   input.onchange=()=>{const file=input.files[0];input.value='';if(file)void changeSiteCursor(file);};
   view.append(configure,reset,toggle);
  }
  const helpMenu=makeMenu('帮助',[$('#guided-creation-open')]);helpMenu.previousElementSibling.dataset.guideMenu='';header.append(helpMenu.closest('details'),$('.project-exit'));
  fileActions.insertBefore($('#m6-publish-open'),advancedFile);
  const recovery=document.createElement('details');recovery.className='file-advanced-actions';recovery.innerHTML='<summary>高级恢复与诊断</summary>';helpMenu.append(recovery);recovery.append($('#source-from-freeform'));
  fileMenu.addEventListener('click',event=>{if(event.target.closest('button')?.id!=='source-compare'&&event.target.closest('button'))fileMenu.open=false;});
  // M1 migration is a separate, opt-in experiment. Do not replace the live project's import action.
  const m1MigrationMenuItem=document.createElement('button');
  m1MigrationMenuItem.id='source-m1-migration';
  m1MigrationMenuItem.textContent='迁移旧工程 ZIP / JSON（M1 实验）…';
  m1MigrationMenuItem.title='在独立页面检查、确认迁入隔离库并导出新版原生 ZIP；不会修改当前工程';
  m1MigrationMenuItem.onclick=()=>{fileMenu.open=false;window.open('/m1-migration.html','_blank','noopener,noreferrer');};
  recovery.append(m1MigrationMenuItem);
  // Explicit one-way bridge from the ACTUAL source workbench to the isolated
  // M1 complete revision store. No production save callback is replaced.
  const m1Capture=document.createElement('button');
  m1Capture.type='button';m1Capture.id='source-m1-capture';
  m1Capture.textContent='将当前文档复制到 M1 实验库…';
  m1Capture.title='先正常保存当前编辑内容，再只创建一份新的 M1 实验副本（含现有历史/预设），不覆盖已有 M1 工程';
  let m1CaptureRunning=false;
  m1Capture.onclick=async()=>{
   fileMenu.open=false;
   if(!project||m1CaptureRunning)return;
   if(!confirm('将当前文档「'+project.name+'」复制到独立的 M1 实验库？\n\n正式项目仍按原方式保存，不会被替换；同 ID 的实验记录已存在时拒绝覆盖。'))return;
   m1CaptureRunning=true;m1Capture.disabled=true;
   let m1Store;
   try{
    if(!safeFlushCodeEditor().ok)return;
    await workspace?.flush();
    if(!await save())return;
    const preview=previewLegacySourceMigration(structuredClone(project));
    const packed=packJournal(history,redo),journal={undo:packed.undo,redo:packed.redo};
    let presets=[];
    const serialized=localStorage.getItem(gradientPresetKey);
    if(serialized!==null)presets=normalizeGradientPresets(JSON.parse(serialized));
    else presets=initialGradientPresets();
    const revision={format:'webcraft-m1-atomic-snapshot',version:1,
     id:preview.project.id,revision:1,project:preview.project,
     identityLedger:preview.identityLedger,
     receipt:{mode:'initialized',persisted:true,revision:1}};
    const complete=makeM1CompleteSnapshot(revision,{journal,presets,originalArchive:null});
    m1Store=await openM1CompleteRevisionStore();
    await m1Store.importSnapshot(complete);
    toast('已复制当前文档到独立 M1 实验库；可在「迁移旧工程 ZIP / JSON」页面恢复、编辑 CSS 与导出。');
   }catch(error){
    onError(new Error('M1 实验副本未创建（不会覆盖现有工程）：'+(error?.message||String(error))));
   }finally{m1Store?.close();m1CaptureRunning=false;m1Capture.disabled=false;}
  };
  recovery.append(m1Capture);
  const m1NativeOpen=document.createElement('button');m1NativeOpen.type='button';m1NativeOpen.id='source-m1-native-open';
  m1NativeOpen.textContent='以新副本打开 M1 原生 ZIP…';
  m1NativeOpen.title='校验 M1 ZIP、预览版本与历史后，作为新项目打开；原文件和当前文档不被覆盖';
  m1NativeOpen.onclick=()=>{fileMenu.open=false;m1ZipInput.click();};
  recovery.append(m1NativeOpen);
  const m1SavedOpen=document.createElement('button');m1SavedOpen.type='button';m1SavedOpen.id='source-m1-saved-open';
  m1SavedOpen.textContent='打开本机 M1 存档为新副本…';m1SavedOpen.title='检查已保存的 M1 完整修订，手动确认后打开为独立副本，不覆盖当前正式项目';
  m1SavedOpen.onclick=()=>{fileMenu.open=false;void browseM1SavedProjects();};
  recovery.append(m1SavedOpen);
  // Explicit, conservative return path: saved source-workbench commands
  // -> originating M1 v2 revision, preserving the original identity ledger.
  const m1SyncButton=document.createElement('button');m1SyncButton.type='button';
  m1SyncButton.id='source-m1-sync-origin';
  m1SyncButton.textContent='将安全编辑写回来源 M1 存档…';
  m1SyncButton.title='只支持已有 CSS 文件、稳定选择器内的设计属性及参考线；逐条回放历史后 CAS 修订提交，HTML/SVG 结构变化会拒绝';
  let m1SyncBusy=false;
  m1SyncButton.onclick=async()=>{
   fileMenu.open=false;
   if(!project||m1SyncBusy||document.querySelector('#source-m1-sync-review'))return;
   const origin=project.m1ImportedFrom;
   if(origin?.format!=='webcraft-m1-native-revision'||
    typeof origin.sourceProjectId!=='string'||!Number.isSafeInteger(origin.sourceRevision)){
    toast('当前文档不是从 M1 原生工程打开的副本，不能写回来源。可使用「导出 M1 原生工程 ZIP（新身份）」。');
    return;
   }
   m1SyncBusy=true;m1SyncButton.disabled=true;
   let store;
   try{
    if(!safeFlushCodeEditor().ok)return;
    await workspace?.flush();
    if(!await save())return;
    const source=await readM1ExportSource();
    store=await openM1CompleteRevisionStore();
    const base=await store.read(origin.sourceProjectId);
    if(!base)throw new Error('来源 M1 完整存档不在本浏览器的实验库；请保留当前工程并另存新身份 ZIP');
    const staged=stageM1WorkbenchSync(base,source.project,source.journal);
    const picker=document.createElement('dialog');picker.id='source-m1-sync-review';picker.className='source-m1-native-preview';
    const heading=document.createElement('h2');heading.textContent='审核安全编辑并更新来源 M1 存档';picker.append(heading);
    const detail=document.createElement('p');detail.id='source-m1-sync-details';
    detail.textContent='来源工程：'+base.record.project.name+' · 工程 ID：'+base.id+
     ' · 修订 '+base.record.revision+' → '+(base.record.revision+1)+
     ' · 待写入 '+staged.applied+' 个可逆编辑命令（'+staged.kinds.join('、')+'）';
    picker.append(detail);
    const note=document.createElement('p');note.className='source-m1-native-note';
    note.textContent='确认后将在隔离实验库原工程 ID 下以单次原子事务更新内容、撤销历史和修订号；原身份登记、预设和原始 ZIP 备份保持不变。不会自动同步新增/删除的 DOM/SVG、HTML 源码或资源改名。当前正式工作台会保留独立工程 ID。如果担心回滚，请先导出 M1 ZIP 作为外部备份。';
    picker.append(note);
    const downloadOption=document.createElement('label');downloadOption.className='source-m1-sync-download-option';
    const downloadToggle=document.createElement('input');downloadToggle.type='checkbox';downloadToggle.id='source-m1-sync-download';
    downloadOption.append(downloadToggle,document.createTextNode(' 同时下载同一工程 ID、更新后修订的 M1 原生 ZIP'));
    picker.append(downloadOption);
    const controls=document.createElement('div');controls.className='source-m1-native-actions';
    const yes=document.createElement('button');yes.type='button';yes.id='source-m1-sync-confirm';yes.textContent='确认写入来源修订';
    const no=document.createElement('button');no.type='button';no.id='source-m1-sync-cancel';no.textContent='取消';no.className='secondary';
    controls.append(yes,no);picker.append(controls);
    const close=()=>{if(picker.open)picker.close();picker.remove();};
    no.onclick=close;picker.addEventListener('cancel',event=>{if(yes.disabled)event.preventDefault();else picker.remove();});
    yes.onclick=async()=>{
     if(yes.disabled)return;yes.disabled=true;no.disabled=true;
     let currentStore;
     try{
      const latest=await readM1ExportSource();
      if(JSON.stringify(latest)!==JSON.stringify(source))
       throw new Error('正式工作台工程在审核期间已变化；请重新打开同步窗口');
      currentStore=await openM1CompleteRevisionStore();
      const saved=await currentStore.commitWorkbenchCopy(base.id,base.record.revision,source.project,source.journal);
      let downloaded=false;
      if(downloadToggle.checked){
       try{
        const bytes=buildM1NativeRevisionArchive(saved.record,{
         journal:saved.journal,presets:saved.presets,legacyOriginalArchive:saved.originalArchive
        });
        if(bytes.byteLength>220*1024*1024)throw new Error('生成的 ZIP 超过 220 MB 安全上限');
        const label=base.record.project.name.replace(/[<>:"\\/|?*]+/g,'_').slice(0,60)||'webcraft';
        download(new Blob([bytes],{type:'application/zip'}),label+'-m1-r'+saved.record.revision+'.zip');
        downloaded=true;
       }catch(error){toast('M1 修订 '+saved.record.revision+' 已保存，但 ZIP 下载未完成：'+(error?.message||String(error)));}
      }
      close();
      // Cross-database writes cannot be atomic together. Originating M1
      // commit happened first; failure of this local provenance update never
      // rolls back or overwrites the committed M1 revision.
      if(project?.id===source.project.id&&project.m1ImportedFrom?.sourceProjectId===base.id){
       project.m1ImportedFrom.sourceRevision=saved.record.revision;
       changed();
       if(!await save()){
        toast('M1 修订 '+saved.record.revision+' 已保存，但工作台来源标记保存失败。请从最新 M1 存档重新打开副本。');
        return;
       }
      }
      status('来源 M1 存档已更新到修订 '+saved.record.revision+'；身份和撤销历史已保留');
      toast('已写回来源 M1 修订 '+saved.record.revision+'，原工作台副本仍保留'+(downloaded?'；已生成原生 ZIP 下载请求':'') );
     }catch(error){onError(new Error('M1 安全写回未完成：'+(error?.message||String(error))));}
     finally{currentStore?.close();yes.disabled=false;no.disabled=false;}
    };
    document.body.append(picker);picker.showModal();
   }catch(error){onError(new Error('M1 来源安全检查未通过：'+(error?.message||String(error))));}
   finally{store?.close();m1SyncBusy=false;m1SyncButton.disabled=false;}
  };
  recovery.append(m1SyncButton);
  // C2: reconcile two independent M1 stores without silently overwriting
  // either. Read-only reports are available even for stale workbench copies.
  const m1Reconcile=document.createElement('button');m1Reconcile.type='button';
  m1Reconcile.id='source-m1-reconcile';
  m1Reconcile.textContent='检查 M1 来源与工作台存档…';
  m1Reconcile.title='双重只读检查生产工作台权威快照和隔离 M1 来源修订；可下载最新来源 ZIP，不自动合并或覆盖';
  let m1ReconcileBusy=false;
  m1Reconcile.onclick=async()=>{
   fileMenu.open=false;
   if(!project||m1ReconcileBusy||document.querySelector('#source-m1-reconcile-review'))return;
   if(project.m1ImportedFrom?.format!=='webcraft-m1-native-revision'){
    toast('当前文档不是 M1 来源副本；仅具有 M1 来源的正式副本支持双库对账。');
    return;
   }
   m1ReconcileBusy=true;m1Reconcile.disabled=true;
   let nativeStore;
   try{
    await storage('readonly');
    const copyId=project.id;
    // Opening an absent IndexedDB would create it: inspect first to keep
    // reconciliation strictly read-only even when the M1 archive is missing.
    const known=await indexedDB.databases();
    const exists=known.some(item=>item.name==='webcraft-m1-complete-v2-migration-ui');
    if(exists)nativeStore=await openM1CompleteRevisionStore();
    const readSource=()=>readM1SourceAuthorityCopy(db,copyId);
    const readOrigin=async id=>nativeStore?nativeStore.read(id):null;
    const rescue=await readM1SourceAuthorityForRecovery(db,copyId);
    let report;
    try{report=await reconcileM1DualStore({readSource,readOrigin});}
    catch(error){
     if(!rescue||rescue.mirrorStatus==='consistent')throw error;
     const provenance=rescue.record.project.m1ImportedFrom;
     report={status:'mirror-diverged',
      details:'旧版项目或历史镜像与工作台权威快照分叉。禁止自动修复；可单独下载权威快照的全新身份恢复包。',
      canDownloadOrigin:false,canSyncSafely:false,
      sourceId:provenance.sourceProjectId,sourceRevision:provenance.sourceRevision,
      localRevision:rescue.record.revision,originRevision:null};
    }
    let catchupPlan=null;
    if(report.status==='origin-advanced-review'&&report.sourceId&&
     authorityToken?.id===copyId&&!authorityToken.invalid&&
     !dirty&&!sourceHasDraft()&&!workspace?.pending()){
     try{
      const snapshot=await readSource();
      if(snapshot?.token===authorityToken.token&&
       project.m1ImportedFrom.sourceRevision===snapshot.project.m1ImportedFrom.sourceRevision){
       const origin=await readOrigin(report.sourceId);
       if(origin)catchupPlan=stageM1ProvenanceCatchUp(snapshot,origin);
      }
     }catch{/* Lack of exact proof means the action is unavailable. */}
    }
    const dlg=document.createElement('dialog');dlg.id='source-m1-reconcile-review';
    dlg.className='source-m1-native-preview';
    const heading=document.createElement('h2');heading.textContent='M1 双库存档只读对账';dlg.append(heading);
    const statusLine=document.createElement('p');statusLine.id='source-m1-reconcile-status';
    statusLine.textContent='状态：'+report.status+' · '+report.details;dlg.append(statusLine);
    const meta=document.createElement('p');meta.id='source-m1-reconcile-details';
    meta.textContent='正式副本：'+copyId+
     ' · 来源 ID：'+(report.sourceId||project.m1ImportedFrom.sourceProjectId)+
     ' · 副本本地修订：'+(report.localRevision??'未校验')+
     ' · 来源记录修订：'+(report.originRevision??'未找到')+
     ' · 副本标记的来源修订：'+(report.sourceRevision??project.m1ImportedFrom.sourceRevision);
    dlg.append(meta);
    const note=document.createElement('p');note.className='source-m1-native-note';
    note.textContent='此报告分别两次读取两个数据库并检查版本，不代表跨数据库原子快照；不会合并、删除或修改工程。'+
     (dirty||sourceHasDraft()||workspace?.pending()?' 当前工作台有尚未保存的修改：只读报告仅检查已保存快照，请先单独导出备份。':'')+
     ' 发现分叉时请优先保留当前工作台和来源 ZIP，禁止直接覆盖任何一方。权威快照恢复包仅包含已提交的项目和历史，不包含被旧版程序改写的镜像数据，也不包含单独保存在浏览器里的渐变预设。';
    dlg.append(note);
    const buttons=document.createElement('div');buttons.className='source-m1-native-actions';
    const backup=document.createElement('button');backup.type='button';
    backup.id='source-m1-reconcile-download';backup.textContent='下载来源最新版 M1 ZIP';
    backup.disabled=!report.canDownloadOrigin;
    const fork=document.createElement('button');fork.type='button';fork.id='source-m1-reconcile-fork';
    fork.textContent='将来源最新版另开独立副本…';fork.disabled=!report.canDownloadOrigin;
    const cancel=document.createElement('button');cancel.type='button';cancel.id='source-m1-reconcile-close';
    cancel.textContent='关闭';cancel.className='secondary';
    const salvage=document.createElement('button');salvage.type='button';
    salvage.id='source-m1-reconcile-salvage';
    salvage.textContent='下载工作台权威快照（独立 M1 ZIP）';
    salvage.disabled=!rescue?.canExport;
    const catchup=document.createElement('button');catchup.type='button';
    catchup.id='source-m1-reconcile-catchup';
    catchup.textContent='补登记已完成的来源写回…';
    catchup.title='只在来源最近一次回执明确指向本副本且内容和历史完全一致时可用；用户批准后只更新本地来源修订标记';
    catchup.disabled=!catchupPlan;
    buttons.append(backup,fork,salvage,catchup,cancel);dlg.append(buttons);
    let closed=false,busy=false;
    const close=()=>{
     if(closed)return;closed=true;
     if(dlg.open)dlg.close();
     dlg.remove();nativeStore?.close();nativeStore=null;
    };
    cancel.onclick=close;
    dlg.addEventListener('cancel',event=>{if(busy)event.preventDefault();else close();});
    const verifiedZIP=async()=>{
     if(project?.id!==copyId)throw Error('正式工作台已经切换；请重新对账');
     const latest=await reconcileM1DualStore({readSource,readOrigin});
     if(!latest.canDownloadOrigin||latest.status!==report.status||
      latest.sourceId!==report.sourceId||latest.localRevision!==report.localRevision||
      latest.originRevision!==report.originRevision||
      latest.sourceRevision!==report.sourceRevision)
      throw Error('对账结果发生变化，请关闭窗口重新检查');
     const origin=await readOrigin(report.sourceId);
     if(!origin||origin.record.revision!==report.originRevision)
      throw Error('来源存档已变化，拒绝导出过期数据');
     const bytes=buildM1NativeRevisionArchive(origin.record,{
      journal:origin.journal,presets:origin.presets,
      legacyOriginalArchive:origin.originalArchive
     });
     if(bytes.byteLength>220*1024*1024)throw Error('恢复 ZIP 超出 220 MB 安全上限');
     const checked=openM1NativeRevisionArchive(bytes);
     if(checked.record.id!==origin.id||
      checked.record.revision!==origin.record.revision)
      throw Error('恢复 ZIP 校验失败');
     return bytes;
    };
    const verifiedAuthorityZIP=async()=>{
     if(project?.id!==copyId||!rescue?.canExport)
      throw Error('权威快照恢复前工程身份已变更');
     const latest=await readM1SourceAuthorityForRecovery(db,copyId);
     if(!latest?.canExport||latest.record.token!==rescue.record.token||
      latest.record.revision!==rescue.record.revision||
      latest.record.savedAt!==rescue.record.savedAt||
      latest.mirrorStatus!==rescue.mirrorStatus)
      throw Error('正式工作台或旧版镜像在审核期间发生变化，请重新检查');
     const staged=stageM1NativeWorkbenchExport(latest.record.project,
      latest.record.journal,[]);
     const bytes=buildM1WorkbenchExportZip(staged);
     if(bytes.byteLength>220*1024*1024)throw Error('权威快照恢复 ZIP 超过 220 MB');
     return {bytes,newId:staged.record.id};
    };
    salvage.onclick=async()=>{
     if(busy||closed||salvage.disabled)return;
     busy=true;backup.disabled=true;fork.disabled=true;salvage.disabled=true;cancel.disabled=true;
     try{
      const recovered=await verifiedAuthorityZIP();
      download(new Blob([recovered.bytes],{type:'application/zip'}),
       'webcraft-m1-authority-rescue-'+recovered.newId.slice(0,8)+'.zip');
      statusLine.textContent='工作台权威快照已经验证并生成全新身份的 M1 ZIP；两个原数据库及其旧镜像均未修改。';
     }catch(error){statusLine.textContent='权威快照恢复已停止：'+(error?.message||String(error));}
     finally{busy=false;if(!closed){backup.disabled=!report.canDownloadOrigin;
      fork.disabled=!report.canDownloadOrigin;salvage.disabled=!rescue?.canExport;
      catchup.disabled=!catchupPlan;cancel.disabled=false;}}
    };
    const perform=async openCopy=>{
     if(busy||closed)return;busy=true;
     backup.disabled=true;fork.disabled=true;salvage.disabled=true;cancel.disabled=true;
     try{
      const bytes=await verifiedZIP();
      if(openCopy){
       close();
       // The normal M1 import preview always asks for a brand-new ID.
       // A stale unsaved editor cannot be overwritten even by recovery.
       await presentM1NativeCopy(bytes);
      }else{
       const name='webcraft-m1-recovery-r'+report.originRevision+'.zip';
       download(new Blob([bytes],{type:'application/zip'}),name);
       statusLine.textContent='来源 ZIP 已完成生成并提交下载；原副本及来源库未修改。';
      }
     }catch(error){
      statusLine.textContent='恢复已停止：'+(error?.message||String(error));
     }finally{
      busy=false;
      if(!closed){backup.disabled=!report.canDownloadOrigin;
       fork.disabled=!report.canDownloadOrigin;salvage.disabled=!rescue?.canExport;
      catchup.disabled=!catchupPlan;cancel.disabled=false;}
     }
    };
    catchup.onclick=()=>{
     if(!catchupPlan||busy||closed||catchup.disabled)return;
     catchup.disabled=true;
     const notice=document.createElement('p');notice.id='source-m1-reconcile-catchup-note';
     notice.className='source-m1-native-note';
     notice.textContent='请确认：来源 M1 工程 '+catchupPlan.sourceId+
      ' 的修订 '+catchupPlan.fromRevision+' → '+catchupPlan.toRevision+
      ' 已由此副本安全写回，但本地来源标记仍停留在旧修订。'+
      '本操作仅更新正式副本的来源修订标记并生成本地新修订，保留所有文件和撤销历史；不写入、撤销或覆盖隔离 M1 来源。';
     dlg.insertBefore(notice,buttons);
     const yes=document.createElement('button');yes.type='button';
     yes.id='source-m1-reconcile-catchup-confirm';
     yes.textContent='确认只补登记本地来源修订';
     buttons.insertBefore(yes,cancel);
     yes.onclick=async()=>{
      if(busy||closed||yes.disabled)return;
      busy=true;yes.disabled=true;cancel.disabled=true;
      backup.disabled=true;fork.disabled=true;salvage.disabled=true;
      try{
       if(project?.id!==copyId||dirty||sourceHasDraft()||workspace?.pending())
        throw Error('正式工作台有未保存变化或已经切换项目，停止补登记');
       const local=await readSource();
       if(!local||!authorityToken||local.token!==authorityToken.token||
        local.token!==catchupPlan.expectedToken)
        throw Error('工作台权威版本已变化，本窗口没有有效的最新保存权');
       const native=await readOrigin(catchupPlan.sourceId);
       if(!native)throw Error('来源最新修订不存在');
       const checked=stageM1ProvenanceCatchUp(local,native);
       if(checked.copyId!==catchupPlan.copyId||
        checked.fromRevision!==catchupPlan.fromRevision||
        checked.toRevision!==catchupPlan.toRevision||
        checked.expectedToken!==catchupPlan.expectedToken)
        throw Error('来源审核证据已变化，拒绝旧审核继续提交');
       const updated=await saveM1SourceAuthorityCopy(db,checked.project,
        checked.journal,checked.expectedToken);
       project.m1ImportedFrom.sourceRevision=updated.project.m1ImportedFrom.sourceRevision;
       authorityToken={id:updated.id,token:updated.token};
       revision++;dirty=false;documentState('saved');
       catchupPlan=null;
       notice.textContent='已补登记来源修订 '+updated.project.m1ImportedFrom.sourceRevision+
        '；文件及撤销历史未改动。本次对账报告已过期，请关闭窗口重新检查。';
       statusLine.textContent='本地来源标记已恢复一致；未改变隔离 M1 存档。';
       status('M1 来源补登记已保存到本地');
       toast('已安全补登记来源 M1 修订；保留原工程和历史');
       backup.disabled=true;fork.disabled=true;salvage.disabled=true;
      }catch(error){
       statusLine.textContent='补登记已停止：'+(error?.message||String(error));
      }finally{
       busy=false;cancel.disabled=false;
       if(catchupPlan){
        yes.disabled=false;
        backup.disabled=!report.canDownloadOrigin;
        fork.disabled=!report.canDownloadOrigin;
        salvage.disabled=!rescue?.canExport;
       }
      }
     };
    };
    backup.onclick=()=>void perform(false);
    fork.onclick=()=>void perform(true);
    document.body.append(dlg);dlg.showModal();
   }catch(error){
    onError(new Error('M1 双库对账未完成：'+(error?.message||String(error))));
    nativeStore?.close();
   }finally{m1ReconcileBusy=false;m1Reconcile.disabled=false;}
  };
  recovery.append(m1Reconcile);
  // M1-01l: an EXPLICIT export of the currently saved source-workbench
  // document into an independent native M1 project ZIP. No production
  // pointer, auto-save callback or experimental IDB record is replaced.
  const m1NativeExport=document.createElement('button');
  m1NativeExport.type='button';m1NativeExport.id='source-m1-native-export';
  m1NativeExport.textContent='导出 M1 原生工程 ZIP（新身份）…';
  m1NativeExport.title='先保存当前文档，再只读预览并明确确认导出全新 M1 项目 ZIP；保留编辑历史，不覆盖当前项目或实验库';
  let m1ExportBusy=false;
  m1NativeExport.onclick=async()=>{
   fileMenu.open=false;
   if(!project||m1ExportBusy)return;
   if(!safeFlushCodeEditor().ok)return;
   m1ExportBusy=true;m1NativeExport.disabled=true;
   try{
    await workspace?.flush();
    if(!await save())return;
    const source=await readM1ExportSource();
    // An older editor journal could have been trimmed during save; stop
    // rather than claiming the M1 ZIP includes every live undo/redo action.
    if(JSON.stringify(source.journal.undo)!==JSON.stringify(history)||
     JSON.stringify(source.journal.redo)!==JSON.stringify(redo))
     throw new Error('工作台历史与本地存档不完全一致；已停止 M1 导出，请先备份当前文档');
    let staged=stageM1NativeWorkbenchExport(source.project,source.journal,[]);
    const archiveId=staged.record.id;
    const picker=document.createElement('dialog');
    picker.id='source-m1-export-preview';picker.className='source-m1-native-preview';
    const title=document.createElement('h2');title.textContent='导出独立 M1 原生工程 ZIP';picker.append(title);
    const info=document.createElement('p');info.id='source-m1-export-details';
    const refreshSummary=()=>{info.textContent='来源：'+staged.source.name+' · '+staged.source.pages+' 页 / '+staged.source.files+
     ' 文件 · 撤销 '+staged.source.undo+' / 重做 '+staged.source.redo+
     ' · 个人渐变预设 '+staged.source.presets+
     ' · 新工程 ID：'+staged.record.id+' · 新 M1 修订 1';};
    refreshSummary();
    info.setAttribute('aria-live','polite');
    picker.append(info);
    const note=document.createElement('p');note.className='source-m1-native-note';
    note.textContent='导出仅使用已保存的源文件、补丁和撤销/重做历史；为 ZIP 中的新工程生成独立 ID 与身份登记，脚本默认关闭。当前工作台工程及其自动保存、M1 实验库和已有 ZIP 均不会被改写。此新身份不代表自动继承以前 M1 工程的对象 ID；来源原始 ZIP 备份没有保存在本工作台，不能自动嵌入新包。请另存 ZIP 并留好原件。';
    picker.append(note);
    const presetChoice=document.createElement('label');presetChoice.className='source-m1-native-note source-m1-preset-choice';
    const includePresets=document.createElement('input');includePresets.type='checkbox';includePresets.id='source-m1-export-presets';
    presetChoice.append(includePresets,' 同时打包当前浏览器的全部个人渐变预设（默认不分享；画面上已应用的渐变不受影响）');
    picker.append(presetChoice);
    let selectedPresets=[];
    includePresets.onchange=()=>{
     try{
      const presets=includePresets.checked?currentM1Presets():[];
      staged=stageM1NativeWorkbenchExport(source.project,source.journal,presets,{idFactory:()=>archiveId});
      selectedPresets=presets;
      refreshSummary();
     }catch(error){
      includePresets.checked=false;
      onError(new Error('个人渐变预设未选入：'+(error?.message||String(error))));
     }
    };
    const controls=document.createElement('div');controls.className='source-m1-native-actions';
    const yes=document.createElement('button');yes.type='button';yes.id='source-m1-export-confirm';yes.textContent='确认导出新的 M1 ZIP';
    const no=document.createElement('button');no.type='button';no.id='source-m1-export-cancel';no.textContent='取消';no.className='secondary';
    controls.append(yes,no);picker.append(controls);
    const close=()=>{if(picker.open)picker.close();picker.remove();};
    no.onclick=close;
    picker.addEventListener('cancel',event=>{if(yes.disabled){event.preventDefault();return;}picker.remove();});
    yes.onclick=async()=>{
     if(yes.disabled)return;
     yes.disabled=true;no.disabled=true;includePresets.disabled=true;
     try{
      // Re-read project and journal before download. Personal palette changes
      // only affect a preview that explicitly includes them.
      const latest=await readM1ExportSource();
      if(JSON.stringify(latest)!==JSON.stringify(source)||
       (includePresets.checked&&JSON.stringify(currentM1Presets())!==JSON.stringify(selectedPresets)))
       throw new Error('工程或预设自预览后已变化；请重新打开导出窗口以获取最新版本');
      const bytes=buildM1WorkbenchExportZip(staged);
      const name=(staged.source.name||'webcraft').replace(/[<>:"\\/|?*]+/g,'_').trim().slice(0,80)||'webcraft';
      download(new Blob([bytes],{type:'application/zip'}),name+'-m1-'+staged.record.id.slice(0,8)+'.zip');
      close();
      toast('新的 M1 原生 ZIP 已生成下载请求（'+bytes.length+' 字节）；工程 ID 为 '+staged.record.id+'，请保存下载文件。');
     }catch(error){
      onError(new Error('M1 导出失败（当前工程未被修改）：'+(error?.message||String(error))));
     }finally{yes.disabled=false;no.disabled=false;includePresets.disabled=false;}
    };
    document.body.append(picker);picker.showModal();
   }catch(error){onError(new Error('无法准备 M1 原生 ZIP 导出：'+(error?.message||String(error))));}
   finally{m1ExportBusy=false;m1NativeExport.disabled=false;}
  };
  recovery.append(m1NativeExport);
  // M1-01m: diagnostic-only inspection of the currently persisted source
  // snapshot. No save(), flush(), IndexedDB writes or automatic repair.
  const m1AuditButton=document.createElement('button');
  m1AuditButton.type='button';m1AuditButton.id='source-m1-command-audit';
  m1AuditButton.textContent='只读检查工程与撤销历史…';
  m1AuditButton.title='只检查本地已保存工程与撤销/重做命令回放，并比较当前内存工作区；不会保存、修改或修复项目';
  let m1AuditBusy=false;
  m1AuditButton.onclick=async()=>{
   fileMenu.open=false;
   if(m1AuditBusy||!project)return;
   m1AuditBusy=true;m1AuditButton.disabled=true;
   try{
    // Collect live state BEFORE awaiting IDB so a user edit during the
    // asynchronous read becomes an explicit unsaved divergence.
    const live=structuredClone(project),liveJournal={undo:structuredClone(history),redo:structuredClone(redo)};
    const wasPendingCode=sourceHasDraft(),wasPendingCommands=!!workspace?.pending(),wasDirty=dirty;
    const stored=await readM1ExportSource();
    const audit=auditM1SourceCommandSnapshot(stored.project,stored.journal);
    const comparison=compareM1LiveAndPersisted(live,liveJournal,stored.project,stored.journal,
     {pendingCode:wasPendingCode,pendingCommands:wasPendingCommands});
    // If a newer edit happened while auditing, do not misrepresent live
    // state as up-to-date even if the original captured state matched.
    const changedWhileChecking=JSON.stringify(project)!==JSON.stringify(live)||
     JSON.stringify(history)!==JSON.stringify(liveJournal.undo)||
     JSON.stringify(redo)!==JSON.stringify(liveJournal.redo)||
     wasPendingCode!==sourceHasDraft()||wasPendingCommands!==!!workspace?.pending();
    if(changedWhileChecking)comparison.inSync=false;
    const picker=document.createElement('dialog');
    picker.id='source-m1-audit-dialog';picker.className='source-m1-native-preview';
    const title=document.createElement('h2');title.textContent='工程与操作历史 · 只读检查';picker.append(title);
    const summary=document.createElement('p');summary.id='source-m1-audit-summary';
    const statusText={pass:'历史回放一致',fail:'发现需要检查的不一致',
     inconclusive:'受预算限制，无法判定完整历史'}[audit.status]||'无法判定';
    summary.textContent=statusText+' · 已保存的工程文件 '+audit.files+
     ' / 页面 '+audit.pages+' / 补丁对象 '+audit.patches+
     ' · 撤销 '+audit.undo+' / 重做 '+audit.redo+
     ' · 通过回放 '+audit.checked.undo+' 撤销、'+audit.checked.redo+' 重做，'+audit.checked.roundtrips+' 次逆向核对';
    summary.dataset.auditStatus=audit.status;picker.append(summary);
    const liveNote=document.createElement('p');liveNote.id='source-m1-audit-live';
    liveNote.textContent=comparison.inSync&&!wasDirty&&!changedWhileChecking?
     '当前工作区、撤销历史与本地已保存工程快照一致。':
     '注意：当前工作区有待保存/未应用修改，或检查期间内容发生变化；本次历史检查基于已保存快照，没有保存这些草稿。';
    liveNote.dataset.inSync=String(comparison.inSync&&!wasDirty&&!changedWhileChecking);
    picker.append(liveNote);
    const issues=document.createElement('ul');issues.id='source-m1-audit-issues';
    for(const issue of audit.issues){
     const item=document.createElement('li');item.textContent='['+issue.code+'] '+issue.detail;issues.append(item);
    }
    if(!audit.issues.length){
     const item=document.createElement('li');item.textContent='未发现已保存历史回放矛盾。';issues.append(item);
    }
    picker.append(issues);
    const limit=document.createElement('p');limit.className='source-m1-native-note';
    limit.textContent='这是已保存源文件与有限撤销日志的只读一致性诊断。它不会修改历史或文件，也不证明页面渲染与外部 DOM/SVG 对象的永久身份正确。遇到异常请先保留已有 ZIP/JSON 备份，不要直接覆盖旧工程。';
    picker.append(limit);
    const actions=document.createElement('div');actions.className='source-m1-native-actions';
    const reportDownload=document.createElement('button');reportDownload.type='button';
    reportDownload.id='source-m1-audit-download';reportDownload.textContent='下载诊断摘要 JSON';
    reportDownload.title='仅下载诊断结果、计数与同步状态，不包含 HTML/CSS/SVG 源码或素材字节';
    reportDownload.onclick=()=>{
     const body={...audit,
      generatedAt:new Date().toISOString(),
      live:{...comparison,hasPendingLocalEdit:wasDirty||changedWhileChecking}};
     download(new Blob([JSON.stringify(body,null,2)],{type:'application/json'}),
      'webcraft-m1-audit-'+Date.now()+'.json');
    };
    const close=document.createElement('button');close.type='button';close.id='source-m1-audit-close';close.textContent='关闭';
    close.onclick=()=>{picker.close();picker.remove();};
    actions.append(reportDownload,close);picker.append(actions);
    picker.addEventListener('cancel',()=>picker.remove());
    document.body.append(picker);picker.showModal();
    if(audit.status==='fail')status('M1 只读检查：已保存的历史存在不一致，未修改工程');
    else if(audit.status==='inconclusive')status('M1 只读检查：超过回放预算，结果无法判定');
    else if(comparison.inSync&&!wasDirty&&!changedWhileChecking)status('M1 只读检查：已保存的撤销/重做历史核对一致');
    else status('M1 只读检查：已保存历史一致，但工作区有未保存内容');
   }catch(error){onError(new Error('M1 只读诊断失败，未修改工程：'+(error?.message||String(error))));}
   finally{m1AuditBusy=false;m1AuditButton.disabled=false;}
  };
  recovery.append(m1AuditButton);
  const importFolderMenuItem=$('#source-new');
  // Desktop workflow iconifies header buttons. Restore visible text after moving this button into a menu.
  importFolderMenuItem.textContent='导入网站文件夹…';
  importFolderMenuItem.classList.remove('workflow-icon');
  importFolderMenuItem.setAttribute('aria-label','导入网站文件夹');
  importFolderMenuItem.title='选择已解压的 HTML 网站文件夹；ZIP 文件需先解压';
  $('#source-from-freeform').onclick=async()=>{
   fileMenu.open=false;
   try{
    const works=(await listProjects()).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
    if(!works.length){toast('尚未找到旧自由画布作品');return;}
    const picker=document.createElement('dialog');picker.className='source-freeform-picker';
    const title=document.createElement('h2');title.textContent='从自由画布复制为 HTML 项目';picker.append(title);
    const help=document.createElement('p');help.textContent='选择要转换的已保存作品。会创建独立的网页项目，保留旧作品与其历史。转换后可编辑 HTML/CSS，但旧版参数化工具未必能够反向还原。';picker.append(help);
    const list=document.createElement('div');list.className='source-freeform-list';picker.append(list);
    for(const legacy of works){
     const select=document.createElement('button');select.type='button';select.className='source-freeform-item';
     const name=document.createElement('strong');name.textContent=legacy.name||'未命名作品';select.append(name);
     const info=document.createElement('small');info.textContent=(legacy.pages?.length||0)+' 页 · '+new Date(legacy.updatedAt||Date.now()).toLocaleString('zh-CN');select.append(info);
     select.onclick=async()=>{
      if(!confirm('将「'+legacy.name+'」复制为独立的 HTML/CSS 网页项目？旧自由画布作品不会被修改。'))return;
      if(!safeFlushCodeEditor().ok)return;
      select.disabled=true;try{
       await workspace?.flush();if(project&&!await save())return;
       const next=freeformToSource(legacy);
       // First persist the new copy in its own transaction. On quota failure
       // the current page and the legacy source remain open and untouched.
       await storage('readwrite',structuredClone(next),packJournal([],[]));
       await release();project=next;history=[];redo=[];revision++;dirty=false;documentPhase='saved';
       picker.close();workbench();toast('已转换为可编辑 HTML/CSS 网页副本，原作品未修改');
      }catch(error){onError(new Error('旧作品转换失败：'+error.message));}
      finally{select.disabled=false;}
     };list.append(select);
    }
    const cancel=document.createElement('button');cancel.type='button';cancel.className='source-freeform-cancel';cancel.textContent='取消';cancel.onclick=()=>picker.close();picker.append(cancel);
    picker.addEventListener('close',()=>picker.remove(),{once:true});document.body.append(picker);picker.showModal();
   }catch(error){onError(new Error('无法读取旧自由画布作品：'+error.message));}
  };$('#source-project-list').onclick=chooseSaved;$('#source-backup-open').onclick=()=>backupInput.click();$('#source-blank').onclick=blank;$('#source-backup').onclick=async()=>{if(!safeFlushCodeEditor().ok)return;await workspace.flush();await save();let presets=[];try{const stored=localStorage.getItem(gradientPresetKey);presets=stored===null?initialGradientPresets():normalizeGradientPresets(JSON.parse(stored));}catch{}const backup={format:'homepage-studio-backup',version:1,project,presets,history:packJournal(history,redo)};download(new Blob([JSON.stringify(backup)],{type:'application/json'}),project.name+'.hstudio.json');guidedCreation?.note('backup');};
  updateDocumentBadge();
  const historyMenu=document.createElement('details');historyMenu.id='source-history';historyMenu.className='source-history-menu';historyMenu.innerHTML='<summary>历史</summary><div class="history-popover"><div class="history-popover-header"><strong>操作历史</strong><button type="button" data-history-close aria-label="关闭历史记录">关闭 ×</button></div><div class="history-checkpoint-actions"><button type="button" data-checkpoint-create>创建检查点</button><button type="button" data-checkpoint-list>查看检查点</button></div><ol></ol></div>';$('#source-redo').after(historyMenu);historyMenu.querySelector('[data-history-close]').onclick=()=>{historyMenu.open=false;};historyMenu.addEventListener('click',async event=>{if(event.target.closest('[data-checkpoint-create]')){historyMenu.open=false;const label=prompt('检查点名称，例如：布局完成、发布前','手动检查点');if(label?.trim())await createCheckpoint(label);return;}if(event.target.closest('[data-checkpoint-list]')){historyMenu.open=false;await browseCheckpoints();return;}const button=event.target.closest('[data-history-index]');if(!button)return;const index=Number(button.dataset.historyIndex),label=history[index]?.label||'这次修改';historyMenu.open=false;let steps=history.length-1-index;while(steps-->0)await undo(false);toast('已回到：'+label);});updateHistory();
  // Each command keeps its element, handler and shortcut when the shell packs.
  const navigation=document.createElement('details');
  navigation.className='workspace-menu';
  navigation.innerHTML='<summary>菜单</summary><nav class="workspace-menu-body" aria-label="工作区菜单"></nav>';
  const menuBody=navigation.lastElementChild,brand=$('.header-brand'),doc=$('.header-doc'),modebar=$('.studio-modebar');
  const compactActions=document.createElement('div');compactActions.className='workspace-menu-actions';
  const wordmark=document.createElement('span');wordmark.className='workspace-wordmark';
  wordmark.textContent='W.';wordmark.setAttribute('aria-label','Webcraft');
  menuBody.append(wordmark,brand,$('[data-edit-menu]'),objectMenu.closest('details'),layerMenu,textMenu,$('.workbench-options-menu'));
  if(windowMenu)menuBody.append(windowMenu);
  menuBody.append(helpMenu.closest('details'),compactActions);
  header.prepend(doc,navigation,modebar);
  const narrowShell=matchMedia('(max-width:1040px)');
  let styleWorkspaceSwappedTabs=false;
  function syncWorkspaceSidebar(style){
   const pages=$('[data-source-mode=pages]'),styles=$('[data-source-mode=styles]');
   const group=pages?.closest('.dock-group');
   // Never reopen a dock, move a tab or replace an explicit Resources choice.
   // On narrow screens the user opens side docks on demand.
   const paired=!!group&&group.dataset.collapsed==='false'&&pages.getClientRects().length>0&&styles?.closest('.dock-group')===group&&!narrowShell.matches;
   if(style){
    styleWorkspaceSwappedTabs=paired&&pages.getAttribute('aria-selected')==='true';
    if(styleWorkspaceSwappedTabs)styles.click();
   }else{
    if(styleWorkspaceSwappedTabs&&paired&&styles.getAttribute('aria-selected')==='true')pages.click();
    styleWorkspaceSwappedTabs=false;
   }
  }
 async function switchWorkspace(style){
  if((project.entry===project.editorStylePage)===style)return;
  if(!safeFlushCodeEditor().ok)return;
  const target=project,request=++pageNavigationTicket;
  try{
   await workspace?.flush();if(target!==project||request!==pageNavigationTicket)return;
   if(project.entry===project.editorStylePage){
    const pages=sourcePages(project);
    project.entry=pages.includes(project.editorLastWebsitePage)?project.editorLastWebsitePage:pages[0];
   }else{
    project.editorLastWebsitePage=project.entry;
    if(!project.editorStylePage){
     let path='webcraft-style-board.html',index=1;
     while(project.files.some(file=>file.path===path))path=`webcraft-style-board-${index++}.html`;
     project.files=[...project.files,{path,data:styleBoardHTML()}];project.editorStylePage=path;
    }
    project.entry=project.editorStylePage;
   }
   if(!$('#source-select-mode').checked){$('#source-select-mode').checked=true;updateCanvasMode();}
   synchronizeM5PageLists();if(project.entry!==project.editorStylePage)$('#source-entry').value=project.entry;
   fileEditor(project.entry,{discard:true});syncWorkspaceSidebar(style);changed();await refresh();
  }catch(error){onError(error);}
 }
 async function insertStyleBoardExample(){
  if(!project?.editorStylePage||project.entry!==project.editorStylePage||!safeFlushCodeEditor().ok)return;
  const target=project;
  try{
   await workspace?.flush();if(target!==project||target.entry!==target.editorStylePage)return;
   const file=target.files.find(file=>file.path===target.entry);
   if(!file||file.data!==styleBoardHTML())return;
   const before=file.data,after=styleBoardHTML(true);file.data=after;
   record({kind:'file',path:file.path,before,after,label:'插入样式示例框'});
   guidedCreation?.noteStyle('draw');
   fileEditor(file.path,{discard:true});await refresh();
  }catch(error){onError(error);}
 }
  const pageAction=$('#m5-new-page'),previewAction=$('#source-preview-mode'),nameAction=$('#source-project-name'),publishAction=$('#m6-publish-open'),guideAction=$('#guided-creation-open');
  const pageControl=$('#source-entry').closest('label');
  const layoutRoot=$('.source-layout');
  const canvasLayout=document.createElement('details');
  canvasLayout.className='canvas-layout-settings';
  canvasLayout.innerHTML='<summary>版式设置</summary><div><p></p><ul></ul></div>';
  $('.source-center').append(canvasLayout);
  canvasLayout.onkeydown=event=>{
   if(event.key!=='Escape'||!canvasLayout.open)return;
   event.preventDefault();canvasLayout.open=false;canvasLayout.firstElementChild.focus();
  };
  canvasLayout.ontoggle=()=>{
   if(!canvasLayout.open)return;
   const path=project.entry;
   const layouts=project.publicLayouts||[];
   const current=layouts.find(item=>item.id===project.pagePublicLayouts?.[path]);
   canvasLayout.querySelector('p').textContent=current?'当前版式 · '+current.name:'此页使用独立版式';
   const list=canvasLayout.querySelector('ul');list.replaceChildren();
   if(current){
    const row=document.createElement('li'),edit=document.createElement('button');
    edit.type='button';edit.textContent='编辑版式母版';
    edit.onclick=()=>{canvasLayout.open=false;void openMasterDocument(current.id,true);};
    row.append(edit);list.append(row);
    if(publicLayoutZones(current).length){
     const manage=document.createElement('button');
     manage.type='button';manage.textContent='管理母版正文区';
     manage.onclick=()=>{canvasLayout.open=false;managePublicLayoutZones(path,current);};
     row.append(manage);
    }
    const targets=project.pagePublicLayoutTargets?.[path];
    if(!targets||publicLayoutTargetKeys(targets).length){
     const detach=document.createElement('button');
     detach.type='button';detach.textContent='解除本页正文关联';
     detach.onclick=()=>{
      canvasLayout.open=false;
      const confirmation=document.createElement('dialog');
      confirmation.className='source-export-modal';
      confirmation.setAttribute('aria-label','解除本页正文关联');
      confirmation.innerHTML='<form method="dialog" class="source-export-body"><h2>解除本页正文关联</h2><p>正文与共享页眉、导航、页脚都会保留。此页正文今后可以独立调整。</p><label><input type="checkbox" checked> 保留现在的正文尺寸与边距</label><div class="export-modal-buttons"><button value="cancel" autofocus>取消</button><button value="detach">解除关联</button></div></form>';
      const owner=project;
      confirmation.addEventListener('close',()=>{
       const detach=confirmation.returnValue==='detach';
       const keepAppearance=confirmation.querySelector('input').checked;
       confirmation.remove();
       if(detach&&project===owner&&project.entry===path)
        void commitM5Change('解除本页正文关联',p=>detachPublicLayoutContent(p,path,{keepAppearance})).catch(onError);
      },{once:true});
      dialog.append(confirmation);confirmation.showModal();
     };
     row.append(detach);
    }
   }
   for(const layout of layouts){
    const row=document.createElement('li'),button=document.createElement('button');
    button.type='button';button.textContent=layout.name;
    button.onclick=()=>{canvasLayout.open=false;previewPublicLayout(path,layout.id);};
    row.append(button);list.append(row);
   }
   if(!layouts.length){
    const row=document.createElement('li');row.textContent='可在页面面板提取公共版式。';list.append(row);
   }
  };
  const layoutDropZone=document.createElement('div');
  layoutDropZone.className='public-layout-drop-zone';
  layoutDropZone.hidden=true;
  $('.source-center').append(layoutDropZone);
  let draggedResource=null;
  const resourcePanel=$('#left-panel-resources');
  const stylePanel=$('#left-panel-styles');
  const resourceMime='application/x-webcraft-project-resource';
  resourcePanel.addEventListener('dragstart',event=>{
   const assetPath=event.target.closest('[data-asset-drag]')?.dataset.assetDrag;
   if(assetPath){if(activeMaster||project.entry===project.editorStylePage||$('.source-center').classList.contains('is-artboard-overview'))return;draggedResource={id:assetPath,path:project.entry,owner:project,kind:'asset'};event.dataTransfer.setData(resourceMime,assetPath);event.dataTransfer.effectAllowed='copy';layoutDropZone.dataset.resourceKind='asset';layoutDropZone.textContent='放置图片素材';layoutDropZone.hidden=false;return;}
   const layoutId=event.target.closest('[data-public-layout-drag]')?.dataset.publicLayoutDrag;
   const componentCard=event.target.closest('[data-component-drag]');
   const componentId=componentCard?.dataset.componentDrag;
   const layout=project.publicLayouts?.find(item=>item.id===layoutId);
   const component=project.components?.find(item=>item.id===componentId);
   if((!layout&&!component)||activeMaster||project.entry===project.editorStylePage||
      $('.source-center').classList.contains('is-artboard-overview'))return;
   const resource=layout||component;
   const independent=componentCard?.dataset.componentPlacement==='copy'&&component?.template.element.kind==='snapshot';
   draggedResource={id:resource.id,path:project.entry,owner:project,kind:layout?'layout':'component',geometry:component?.template.element,independent};
   event.dataTransfer.setData(resourceMime,resource.id);
   event.dataTransfer.effectAllowed='copy';
   layoutDropZone.dataset.resourceKind=draggedResource.kind;
   layoutDropZone.textContent=layout?'应用「'+layout.name+'」到当前页面 · 保留正文':(independent?'放置独立结构副本「':'放置共享组件「')+component.name+'」';
   layoutDropZone.hidden=false;
  });
  const startStyleDrag=event=>{
   const item=event.target.closest('[data-style-drag]');
   if(!item||activeMaster||project.entry===project.editorStylePage||$('.source-center').classList.contains('is-artboard-overview'))return;
   draggedResource={id:item.dataset.styleDrag,path:project.entry,owner:project,kind:'style'};
   event.dataTransfer.setData(resourceMime,draggedResource.id);
   event.dataTransfer.effectAllowed='copy';
   layoutDropZone.dataset.resourceKind='style';
   layoutDropZone.textContent='拖到对象应用 · 空白处放置 · 按 Shift 流式插入';
   layoutDropZone.hidden=false;
  };
  stylePanel.addEventListener('dragstart',startStyleDrag);
  resourcePanel.addEventListener('dragstart',startStyleDrag);
  const finishResourceDrag=()=>{if(draggedResource&&(draggedResource.kind==='style'||draggedResource.kind==='component'))workspace?.clearResourceDrop();draggedResource=null;layoutDropZone.hidden=true;layoutDropZone.removeAttribute('data-valid-drop');};
  resourcePanel.addEventListener('dragend',finishResourceDrag);
  stylePanel.addEventListener('dragend',finishResourceDrag);
  layoutDropZone.ondragover=event=>{
   if(!draggedResource)return;
   event.preventDefault();
   const point=workspace?.canvasDropPoint(event.clientX,event.clientY);
   event.dataTransfer.dropEffect=draggedResource.kind==='layout'||point?'copy':'none';
   layoutDropZone.toggleAttribute('data-valid-drop',!!point);
   if(draggedResource.kind==='style'&&point)workspace?.previewStyleDrop(event.clientX,event.clientY,event.shiftKey);
   if(draggedResource.kind==='component'&&point){
    if(event.shiftKey&&draggedResource.geometry?.kind==='snapshot'){
     layoutDropZone.dataset.resourceKind='component-flow';workspace?.previewStyleDrop(event.clientX,event.clientY,true);return;
    }
    if(layoutDropZone.dataset.resourceKind==='component-flow')workspace?.clearResourceDrop();
    layoutDropZone.dataset.resourceKind='component';
    const canvas=$('#source-frame'),scale=canvas.getBoundingClientRect().width/canvas.offsetWidth;
    const box=layoutDropZone.getBoundingClientRect();
    const {w,h}=draggedResource.geometry;
    for(const [name,value] of Object.entries({x:event.clientX-box.left,y:event.clientY-box.top,w:w*scale,h:h*scale}))
     layoutDropZone.style.setProperty('--drop-'+name,value+'px');
   }
  };
  layoutDropZone.ondrop=async event=>{
   if(!draggedResource)return;
   event.preventDefault();
   const {id,path,owner,kind,independent}=draggedResource;
   finishResourceDrag();
   if(project!==owner||path!==project.entry||event.dataTransfer.getData(resourceMime)!==id)return;
   if(kind==='layout'){previewPublicLayout(path,id);return;}
   const point=workspace?.canvasDropPoint(event.clientX,event.clientY);
   if(!point)return;
   if(kind==='style'){workspace.dropStyle(id,event.clientX,event.clientY,event.shiftKey);return;}
   if(kind==='asset'){await workspace.insertAsset(id,point);return;}
   try{
    const flowRequested=event.shiftKey&&project.components.find(component=>component.id===id)?.template.element.kind==='snapshot';
    const flow=flowRequested?await workspace.resolveResourceFlowDrop(event.clientX,event.clientY):null;
    if(project!==owner||project.entry!==path)return;
    if(flowRequested&&!flow){onError(Error('此处没有可安全保存的流式落点，未插入组件。'));return;}
    const {key}=await commitM5Change(independent?'放置独立结构副本':'放置共享组件',p=>{
     const result=addInstance(p,path,id,{...point,linked:!independent});
     if(flow){
      const patches=p.patches[path],patch=patches[result.key];
      if(flow.target!=='body')patch.element.parent=flow.target;
      patch.element.x=0;patch.element.y=0;
      patch.css={...patch.css,position:'relative',left:'auto',top:'auto','max-width':'100%'};
      if(flow.order.length>1)(patches[flow.target]??={}).domOrder=flow.order.map(key=>key==='@resource-new'?result.key:key);
     }
     return result;
    });
    if(project===owner&&project.entry===path){
     if($('#source-frame').dataset.previewReady)workspace?.selectLayer(key);
     else pendingSelection={key};
    }
   }catch(error){onError(error);}
  };
  const projectTabs=document.createElement('nav');
  projectTabs.className='project-document-strip';
  projectTabs.setAttribute('aria-label','项目文档');
  const projectTab=document.createElement('div');
  projectTab.className='project-document-tab';
  const closeAction=$('#source-close');
  closeAction.textContent='×';
  closeAction.setAttribute('aria-label','关闭项目');
  projectTab.append(nameAction,closeAction);
  projectTabs.append(projectTab);
  const masterSave=document.createElement('button');
  masterSave.type='button';masterSave.dataset.masterSave='';masterSave.textContent='保存母版';masterSave.hidden=true;
  masterSave.onclick=()=>void applyMasterDocument();
  const documentListButton=document.createElement('button');
  documentListButton.type='button';documentListButton.className='project-document-list-button';
  documentListButton.textContent='文档';documentListButton.hidden=true;
  const documentList=document.createElement('div');
  documentList.id='source-open-documents';documentList.className='project-document-list';
  documentList.setAttribute('popover','auto');
  documentListButton.setAttribute('popovertarget',documentList.id);
  documentListButton.setAttribute('aria-label','查找打开的文档');
  const documentSearch=document.createElement('input');
  documentSearch.type='search';documentSearch.placeholder='查找打开的文档';
  documentSearch.setAttribute('aria-label',documentSearch.placeholder);
  const documentMatches=document.createElement('div');
  documentList.append(documentSearch,documentMatches);
  documentList.addEventListener('toggle',event=>{if(event.newState==='open')documentSearch.focus();});
  documentSearch.oninput=renderDocumentMatches;
  projectTabs.append(documentListButton,documentList);
  const masterHeading=document.createElement('div');
  masterHeading.className='master-document-heading';
  masterHeading.hidden=true;
  const returnToWebsite=document.createElement('button');
  returnToWebsite.type='button';returnToWebsite.textContent='返回网站';
  returnToWebsite.onclick=()=>void switchDocument(null);
  const masterImpact=document.createElement('span');
  const masterDraftState=document.createElement('strong');
  masterDraftState.dataset.masterDraftState='clean';
  masterDraftState.setAttribute('aria-live','polite');
  const discardMaster=document.createElement('button');
  discardMaster.type='button';discardMaster.textContent='丢弃草稿';
  discardMaster.dataset.masterDiscard='';discardMaster.hidden=true;
  discardMaster.onclick=()=>void discardMasterDocument();
  returnToWebsite.title='保留草稿标签，返回网页；不会同步未保存的修改。';
  masterSave.title='将当前草稿作为一个项目操作保存并同步到引用实例。';
  const contentControls=document.createElement('details');
  contentControls.className='master-content-controls';
  contentControls.innerHTML='<summary>正文尺寸与边距</summary><div></div>';
  const contentInputs=new Map();
  for(const [key,title,max] of [['max-width','正文最大宽度',3840],['padding-top','正文上内距',1000],
   ['padding-right','正文右内距',1000],['padding-bottom','正文下内距',1000],['padding-left','正文左内距',1000]]){
   const label=document.createElement('label'),input=document.createElement('input');
   label.textContent=title;input.type='number';input.min='0';input.max=String(max);input.placeholder='继承';
   label.append(input);contentControls.lastElementChild.append(label);
   contentInputs.set(key,input);
   input.onchange=()=>{
   const draft=activeMaster;
   if(!draft?.contentKey)return;
   if(!input.checkValidity()){input.reportValidity();return;}
   const patch={...draft.branch.patches[draft.page][draft.contentKey]},css={...patch.css};
   if(input.value==='')delete css[key];
   else css[key]=input.value+'px';
   if(key==='max-width'){
    if(input.value==='')delete css['margin-inline'];
    else css['margin-inline']='auto';
   }
   workspace.editPatch(draft.contentKey,{...patch,css});
   };
  }
  const saveVariant=document.createElement('button');
  saveVariant.type='button';saveVariant.textContent='另存为正文变体';
  saveVariant.onclick=()=>{
   const name=prompt('正文变体名称');
   if(name?.trim())void applyMasterDocument(name.trim());
  };
  contentControls.lastElementChild.append(saveVariant);
  masterHeading.append(returnToWebsite,masterSave,discardMaster,masterDraftState,masterImpact,contentControls);
  $('.source-header').prepend(masterHeading);
  function renderDocumentMatches(){
   const query=documentSearch.value.trim().toLocaleLowerCase();
   documentMatches.replaceChildren();
   for(const [name,draft] of [[websiteDocument?.project.name||project.name,null],
    ...[...masterDocuments.values()].map(draft=>[draft.name,draft])]){
    if(!name.toLocaleLowerCase().includes(query))continue;
    const button=document.createElement('button');
    button.type='button';button.textContent=name;
    button.setAttribute('aria-current',draft===activeMaster?'true':'false');
    button.onclick=()=>{documentList.hidePopover();void switchDocument(draft);};
    documentMatches.append(button);
   }
   if(!documentMatches.childElementCount)documentMatches.textContent='没有匹配的文档';
  }
  let draggedMaster=null;
  function reorderMaster(from,to){
   const entries=[...masterDocuments],index=entries.findIndex(([id])=>id===from);
   if(index===to||index<0||to<0||to>=entries.length)return;
   const [entry]=entries.splice(index,1);entries.splice(to,0,entry);
   masterDocuments.clear();
   for(const [id,draft] of entries)masterDocuments.set(id,draft);
   renderMasterDocuments();
   projectTabs.querySelector('[data-master-tab="'+from+'"] button')?.focus();
  }
  nameAction.addEventListener('click',event=>{
   if(!activeMaster)return;
   event.stopImmediatePropagation();
   void switchDocument(null);
  },true);
  function renderMasterDocuments(){
   dialog.dataset.masterDocument=String(!!activeMaster);
   // Expose the isolated original's existing root identity to the viewport;
   // public layouts keep the whole-page canvas because they contain regions.
   if(activeMaster&&!activeMaster.layoutId){
    dialog.dataset.originalViewKey=activeMaster.key;
    dialog.dataset.originalViewName=activeMaster.name;
   }else{
    delete dialog.dataset.originalViewKey;
    delete dialog.dataset.originalViewName;
   }
   masterSave.hidden=!activeMaster;
   documentListButton.hidden=!masterDocuments.size;
   masterHeading.hidden=!activeMaster;
   contentControls.hidden=!activeMaster?.contentKey;
   contentControls.open=false;
   if(activeMaster?.contentKey){
    const css=activeMaster.branch.patches[activeMaster.page][activeMaster.contentKey]?.css||{};
    for(const [key,input] of contentInputs)input.value=/^\d+(?:\.\d+)?px$/.test(css[key])?parseFloat(css[key]):'';
   }
   if(activeMaster){
    const project=websiteDocument.project;
    const ids=new Set(activeMaster.regions?.map(region=>region.masterId)||[activeMaster.masterId]);
    const affected=Object.values(project.patches).reduce((count,patches)=>
     count+Object.values(patches).filter(patch=>ids.has(patch.componentRef?.masterId)).length,0);
    masterImpact.textContent=affected?'保存可同步 '+affected+' 个区域实例':'此母版尚未用于网页';
   }
   renderDocumentMatches();
   updateDocumentBadge();
   for(const row of projectTabs.querySelectorAll('[data-master-tab]'))row.remove();
   for(const [id,draft] of masterDocuments){
    const row=document.createElement('div');row.className='project-document-tab';row.dataset.masterTab=id;
    const focus=document.createElement('button');focus.type='button';focus.textContent=draft.name;
    focus.setAttribute('aria-pressed',String(draft===activeMaster));
    focus.title='切换文档 · 拖动排序 · Alt + 左右键排序';
    const index=()=>[...masterDocuments.keys()].indexOf(id);
    focus.onkeydown=event=>{
     if(!event.altKey||!['ArrowLeft','ArrowRight'].includes(event.key))return;
     event.preventDefault();reorderMaster(id,index()+(event.key==='ArrowLeft'?-1:1));
    };
    focus.draggable=true;
    focus.ondragstart=event=>{draggedMaster=id;event.dataTransfer.setData('text/plain',id);event.dataTransfer.effectAllowed='move';};
    focus.ondragend=()=>{draggedMaster=null;};
    row.ondragover=event=>{if(draggedMaster&&draggedMaster!==id)event.preventDefault();};
    row.ondrop=event=>{
     if(!draggedMaster||draggedMaster===id)return;
     event.preventDefault();reorderMaster(draggedMaster,index());draggedMaster=null;
    };
    focus.onclick=()=>void switchDocument(draft);
    const close=document.createElement('button');close.type='button';close.textContent='×';
    close.setAttribute('aria-label','关闭母版 '+draft.name);
    close.onclick=async()=>{
     if(changingDocument)return;
     if(draft===activeMaster)await workspace?.flush();
     if(draft.unsaved&&!confirm('放弃「'+draft.name+'」未保存的修改？'))return;
     if(draft===activeMaster&&!await switchDocument(null))return;
     masterDocuments.delete(id);renderMasterDocuments();
    };
    row.append(focus,close);projectTabs.insertBefore(row,documentListButton);
   }
  }
  function activateDocument(draft){
   m5Workbench?.dismissResourceReview();
   const departing=activeMaster||websiteDocument;
   if(departing)Object.assign(departing,{history,redo,tool:dialog.dataset.activeTool||'cursor'});
   if(draft){
    if(!activeMaster)websiteDocument={project,history,redo,tool:dialog.dataset.activeTool||'cursor'};
    project=draft.branch;history=draft.history;redo=draft.redo;
   }else{
    ({project,history,redo}=websiteDocument);
   }
   activeMaster=draft;selected=null;
   pendingDocumentTool={project,tool:(draft||websiteDocument)?.tool||'cursor'};
   pendingSelection=draft?{key:draft.key}:null;
   renderMasterDocuments();
   updateHistory();
  }
  async function switchDocument(draft){
   if(changingDocument||draft===activeMaster)return false;
   changingDocument=true;
   try{
    if(draft){
     const owner=activeMaster?websiteDocument.project:project;
     const isLayout=!!draft.layoutId,id=draft.layoutId||draft.masterId;
     const current=masterDefinition(owner,id,isLayout);
     if(!current)throw Error('该母版已经从项目中移除');
     if(JSON.stringify(current)!==draft.sourceVersion){
      if(draft.unsaved)throw Error('项目中的母版已变化，请关闭此草稿后重新打开母版');
      Object.assign(draft,isLayout?createPublicLayoutDraft(owner,id):createComponentMasterDraft(owner,id),
       {history:[],redo:[],name:current.name,sourceVersion:JSON.stringify(current)});
     }
    }
    if(!activeMaster&&!safeFlushCodeEditor().ok)return false;
    await workspace?.flush();
    workspace?.capturePageView();
    if(!activeMaster&&!await save())return false;
    overview?.close();
    activateDocument(draft);
    if(draft&&!draft.layoutId)guidedCreation?.noteStyle('original');
    await refresh();
    return true;
   }catch(error){onError(error);return false;}
   finally{changingDocument=false;}
  }
  function masterDefinition(owner,id,isLayout){
   if(!isLayout){
    const master=owner.components?.find(item=>item.id===id);
    return master?.lookClass?{...master,authoredLookCSS:managedLookRule(owner,master.lookClass)?.css}:master;
   }
   const layout=owner.publicLayouts?.find(item=>item.id===id);
   return layout&&{...layout,regions:layout.regionIds.map(id=>owner.components.find(item=>item.id===id))};
  }
  async function openMasterDocument(id,isLayout=false){
   try{
    const owner=websiteDocument?.project||project,master=masterDefinition(owner,id,isLayout);
    if(!master)return;
    let draft=masterDocuments.get(id);
    if(!draft){
     const document=isLayout?createPublicLayoutDraft(owner,id):createComponentMasterDraft(owner,id);
     draft={...document,name:master.name,sourceVersion:JSON.stringify(master),history:[],redo:[],unsaved:false};
     masterDocuments.set(id,draft);
    }
    await switchDocument(draft);
   }catch(error){onError(error);}
  }
  async function discardMasterDocument(){
   if(!activeMaster||changingDocument)return;
   changingDocument=true;
   try{
    await workspace?.flush();
    const draft=activeMaster,owner=websiteDocument.project,layout=!!draft.layoutId,id=draft.layoutId||draft.masterId;
    if(!draft.unsaved&&!sourceHasDraft())return;
    if(!confirm('丢弃「'+draft.name+'」的草稿？网页中的已保存版本不受影响。'))return;
    const definition=masterDefinition(owner,id,layout);
    if(!definition)throw Error('该母版已经从项目中移除');
    const next=layout?createPublicLayoutDraft(owner,id):createComponentMasterDraft(owner,id);
    Object.assign(draft,next,{sourceVersion:JSON.stringify(definition),history:[],redo:[],unsaved:false});
    m5Workbench?.dismissResourceReview();
    project=draft.branch;history=draft.history;redo=draft.redo;selected=null;
    fileEditor(draft.page,{discard:true});renderMasterDocuments();updateHistory();
    await refresh({preservePageView:false});
    toast('已回到母版的已保存版本');
   }catch(error){onError(error);}finally{changingDocument=false;}
  }
  async function applyMasterDocument(variantName){
   if(!activeMaster||changingDocument)return;
   changingDocument=true;
   try{
    await workspace?.flush();
    const draft=activeMaster,owner=websiteDocument.project;
    const definition=masterDefinition(owner,draft.layoutId||draft.masterId,!!draft.layoutId);
    if(JSON.stringify(definition)!==draft.sourceVersion)
     throw Error('项目中的母版已变化，请重新打开母版后编辑');
    if(sourceHasDraft()||history.some(change=>['m5','styles','file'].includes(change.kind)))
     throw Error('母版只保存画布对象和正文区；源文件及项目资源请在网页文档修改。请撤销该项或丢弃草稿后重试。');
    const all=draft.branch.patches[draft.page],unassigned=new Set(Object.keys(all)),changes=[];
    for(const region of draft.regions||[draft]){
     const snapshot=region.baseline.element.kind==='snapshot';
     const locators=snapshot?await workspace.requestComponentCapture(region.key,{master:true}):{};
     const keys=[region.key,...Object.keys(locators).filter(key=>!draft.regions?.some(item=>item.key===key))];
     const patches=Object.fromEntries(keys.filter(key=>Object.hasOwn(all,key)).map(key=>[key,all[key]]));
     for(const key of keys)unassigned.delete(key);
     const root=patches[region.key];
     if(Object.keys(patches).length===1&&root){
      const {binding:rootBinding,...artwork}=root;
      const {binding:baselineBinding,...baseline}=region.baseline;
      if(JSON.stringify(artwork)===JSON.stringify(baseline))continue;
     }
     const artwork=readComponentMasterArtwork({...region,page:draft.page,branch:{patches:{[draft.page]:patches}}},locators);
     if(draft.layoutId){
      const original=owner.components.find(item=>item.id===region.masterId).template.css||{};
      for(const key of Object.keys(region.baseline.css||{})){
       if(artwork.css[key]!==region.baseline.css[key])continue;
       if(Object.hasOwn(original,key))artwork.css[key]=original[key];else delete artwork.css[key];
      }
     }
     changes.push({id:region.masterId,artwork});
    }
    const content=draft.contentKey&&all[draft.contentKey];
    if(draft.contentKey)unassigned.delete(draft.contentKey);
    if(unassigned.size||content&&Object.keys(content).some(key=>!['css','binding'].includes(key)))
     throw Error('正文内容由各网页维护，版式母版只修改正文区的尺寸边距');
    const contentCSS=content?.css||{};
    const contentChanged=draft.layoutId&&JSON.stringify(contentCSS)!==JSON.stringify(definition.contentCSS||{});
    if(variantName&&(!draft.layoutId||changes.length||!contentChanged))
     throw Error('请只修改正文尺寸与边距，再另存正文变体');
    const lookStyleWrite={};
    const transaction=stageM5(owner,()=>{
     addMasterDraftBitmaps(owner,draft.branch,changes.map(item=>item.artwork));
     if(definition?.lookClass&&changes.length){
      const rule=managedLookRule(owner,definition.lookClass);
      if(!rule)throw Error('共享外观规则缺失，不能发布以免覆盖其他来源');
      const update=authoredLookDelta(draft.baseline,changes[0].artwork);
      if(Object.keys(update).length){
       editRule(owner,rule.id,update);
       Object.assign(lookStyleWrite,{path:rule.key,data:owner.files.find(file=>file.path===rule.key)?.data});
      }
     }
     if(variantName){
      const difference=Object.fromEntries(Object.entries(contentCSS).filter(([key,value])=>definition.contentCSS?.[key]!==value));
      if(!Object.keys(difference).length)throw Error('正文变体至少需要一个不同的参数');
      addPublicLayoutVariant(owner,draft.layoutId,variantName,difference);
     }else if(contentChanged)updatePublicLayoutContent(owner,draft.layoutId,contentCSS);
     return changes.reduce((count,{id,artwork})=>count+replaceComponentMasterArtwork(owner,id,artwork),0);
    },{lookStyleWrite});
    draft.unsaved=false;
    activateDocument(null);
    if(changes.length||contentChanged)record({kind:'m5',label:variantName?'保存正文变体 '+variantName:'保存母版 '+draft.name,path:project.entry,before:transaction.before,after:transaction.after});
    if(!await save()){await refresh();return;}
    if(definition?.lookClass&&changes.length)guidedCreation?.noteStyle('sync');
    await refresh();
    toast(definition?.lookClass?'原版已发布 · 关联外观已更新，局部样式不变':'母版已更新 · 同步 '+transaction.output+' 个实例');
   }catch(error){onError(error);}
   finally{changingDocument=false;}
  }
  layoutRoot.before($('.context-quickbar'),projectTabs);
  $('.source-center').prepend($('.object-doc-tabs'));
  const footer=$('.dom-canvas-bar');
  footer.prepend($('#source-save-state'));
  const resourcesButton=document.createElement('button');
  resourcesButton.type='button';
  resourcesButton.className='canvas-resource-browser';
  resourcesButton.textContent='资源浏览器';
  resourcesButton.setAttribute('aria-controls','left-panel-resources');
  resourcesButton.setAttribute('aria-expanded','false');
  resourcesButton.onclick=()=>{
   if(!dialog.dispatchEvent(new CustomEvent('webcraft:toggle-resources',{cancelable:true})))return;
   workspace?.showPanel('resources');
   $('#left-panel-resources input[type="search"]')?.focus({preventScroll:true});
  };
  footer.querySelector('.dom-quick-add').before(resourcesButton);
  const objectInspector=$('.source-inspector'),pageInspector=document.createElement('section');
  pageInspector.className='overview-page-properties';
  pageInspector.hidden=true;
  pageInspector.setAttribute('aria-label','页面属性');
  pageInspector.innerHTML='<h3>页面属性</h3><dl><dt>显示名称</dt><dd data-page-name></dd><dt>网页路径</dt><dd data-page-path></dd><dt>公共版式</dt><dd data-page-layout></dd></dl><button type="button">修改页面显示名称</button>';
  pageInspector.querySelector('button').onclick=()=>void renameDisplayedPage(pageInspector.dataset.entry);
  objectInspector.prepend(pageInspector);
  const pageProperty=(name,value)=>{
   const field=pageInspector.querySelector('[data-page-'+name+']');
   if(field.textContent!==value)field.textContent=value;
  };
  function showOverviewPage(path){
   pageInspector.hidden=!path;
   objectInspector.toggleAttribute('data-inspecting-page',!!path);
   if(!path){delete pageInspector.dataset.entry;return;}
   if(pageInspector.dataset.entry!==path)objectInspector.scrollTop=0;
   pageInspector.dataset.entry=path;
   const layout=project.publicLayouts?.find(item=>item.id===project.pagePublicLayouts?.[path]);
   pageProperty('name',pageLabel(project,path));
   pageProperty('path',path);
   pageProperty('layout',layout?.name||'独立版式');
  }
  overview=mountArtboardOverview({
   center:$('.source-center'),footer,getProject:()=>project,onSelection:showOverviewPage,
   onActive:active=>{
    dialog.toggleAttribute('data-artboard-active',active);
    if(active){
     for(const menu of dialog.querySelectorAll('.quick-more[open],.quick-compact-scope[open],.quick-frame-split[open]'))menu.open=false;
     const palette=$('.quick-appearance-palette:not([hidden])');
     if(palette)palette.querySelector('[data-palette-close]').click();
    }
   },
   savePositions:editorArtboards=>{project.editorArtboards=editorArtboards;changed();},
   getPages:()=>sourcePages(project).map(path=>({path,name:pageLabel(project,path)})),
   navigate:path=>{
    const control=$('#source-entry');
    if(control.disabled||control.value===path)return;
    control.value=path;control.dispatchEvent(new Event('change',{bubbles:true}));
   },
   flush:async()=>{if(!safeFlushCodeEditor().ok)return false;await workspace?.flush();return true;},
   notice:toast
  });
  doc.hidden=true;
  const sections=document.createElement('div');
  sections.className='editor-workspaces';
  sections.setAttribute('role','group');
  sections.setAttribute('aria-label','编辑工作区');
  const styleBoardButton=document.createElement('button');styleBoardButton.type='button';styleBoardButton.id='source-style-board';styleBoardButton.textContent='网站样式';
  const webDesignButton=document.createElement('button');webDesignButton.type='button';webDesignButton.id='source-web-design';webDesignButton.textContent='网页设计';
  openPreparedStyleBoard=()=>switchWorkspace(true);
  styleBoardButton.onclick=()=>void switchWorkspace(true);
  webDesignButton.onclick=()=>void switchWorkspace(false);
  sections.append(styleBoardButton,webDesignButton);
  modebar.prepend(sections);
  const exportAction=document.createElement('button');
  exportAction.type='button';
  exportAction.id='source-export-top';
  exportAction.textContent='导出';
  exportAction.title='导出独立网站';
  exportAction.onclick=()=>$('#source-export').click();
  const canvasModes=document.createElement('div');canvasModes.className='canvas-mode-chooser';
  canvasModes.setAttribute('role','group');canvasModes.setAttribute('aria-label','画布模式');
  for(const [id,label,title] of [['edit','编辑','在画布里选择、绘制和修改'],['live','实时','运行网页；按 Alt 点选对象后可编辑属性']]){
   const button=document.createElement('button');button.type='button';button.id='source-'+id+'-mode';button.textContent=label;button.title=title;
   button.onclick=()=>chooseCanvasMode(id);canvasModes.append(button);
  }
  previewAction.title='以访客身份查看，不编辑对象';canvasModes.append(previewAction);
  sections.after(canvasModes,exportAction);updateCanvasMode();
  dialog.addEventListener('keydown',event=>{
   if(dialog.dataset.workspaceMode!=='preview'||event.target.closest('.canvas-mode-chooser')||['Tab','Escape'].includes(event.key))return;
   if(event.ctrlKey||event.metaKey||!event.altKey&&event.key.length===1){
    event.preventDefault();event.stopImmediatePropagation();
   }
  },{capture:true,signal:(()=>{const control=new AbortController();const life=new MutationObserver(()=>{if(!canvasModes.isConnected){control.abort();life.disconnect();}});life.observe(dialog,{childList:true});return control.signal;})()});

  const pageSection=document.createElement('section');
  pageSection.className='artboard-page-panel';
  pageSection.setAttribute('aria-label','页面画板');
  const pageSelect=$('#source-entry');
  pageSelect.size=4;
  pageSelect.setAttribute('aria-label','选择页面');
  const pageSearch=document.createElement('input');
  pageSearch.type='search';pageSearch.id='source-page-search';pageSearch.placeholder='搜索页面';
  pageSearch.setAttribute('aria-label','搜索页面');
  const emptyPages=document.createElement('span');
  emptyPages.textContent='没有匹配的页面';emptyPages.hidden=true;emptyPages.setAttribute('role','status');
  pageSearch.oninput=()=>{
   const query=pageSearch.value.trim().toLocaleLowerCase();
   let matches=0;
   for(const option of pageSelect.options){
    option.hidden=!!query&&![option.textContent,option.value,project.pageGroups?.[option.value]||''].some(value=>value.toLocaleLowerCase().includes(query));
    if(!option.hidden)matches++;
   }
   for(const group of pageSelect.querySelectorAll('optgroup'))group.hidden=[...group.children].every(option=>option.hidden);
   emptyPages.hidden=matches>0;
   pageSelect.hidden=matches===0;
  };
  const comparisonLabel=document.createElement('label');
  const comparisonToggle=document.createElement('input');
  comparisonToggle.type='checkbox';
  comparisonToggle.id='source-sync-page-views';
  comparisonLabel.title='切换页面时沿用当前设备和观察位置。关闭后恢复各页自己的视图。';
  comparisonLabel.append(comparisonToggle,' 同步页面视图');
  comparisonToggle.onchange=()=>{
   if(!workspace?.synchronizePageViews(comparisonToggle.checked))comparisonToggle.checked=!comparisonToggle.checked;
  };
  const groupEditor=document.createElement('details');
  groupEditor.className='page-group-editor';
  const groupSummary=document.createElement('summary');groupSummary.textContent='页面分组与管理';
  const appliedLayout=document.createElement('p');
  appliedLayout.hidden=true;
  const captureLayout=document.createElement('button');
  captureLayout.type='button';captureLayout.textContent='提取公共版式';
  const selectedNativeRegion=path=>selected?.page===path&&['nav','header','footer'].includes(selected.tag)&&
   !project.patches[path]?.[selected.selector]?.element&&!selected.locked?{key:selected.selector,name:selected.name||selected.tag}:null;
  captureLayout.onclick=()=>{
   const path=pageSelect.value;
   const regions=publicLayoutRegions(project,path);
   const nativeRegion=selectedNativeRegion(path);
   if(nativeRegion)regions.push({id:nativeRegion.key,name:nativeRegion.name+'（复制为母版，保留原 HTML）'});
   if(!regions.length)return;
   const picker=document.createElement('dialog');
   picker.className='source-export-modal';
   picker.setAttribute('aria-label','提取公共版式');
   picker.innerHTML='<form method="dialog" class="source-export-body"><h2>提取公共版式</h2><label>版式名称<input name="name" required maxlength="80"></label><fieldset data-layout-shared><legend>共享区域</legend></fieldset><fieldset data-layout-independent hidden><legend>独立正文区</legend></fieldset><label><input name="link-source" type="checkbox" checked> 将原页面关联到此版式</label><p>正文与未勾选区域保留在原页面。勾选的区域继续与原母版关联。</p><div class="export-modal-buttons"><button type="button" data-cancel>取消</button><button type="submit" data-apply>保存版式</button></div></form>';
   const form=picker.querySelector('form');
   form.elements.name.value=(pageLabel(project,path)+'版式').slice(0,80);
   const fieldset=form.querySelector('[data-layout-shared]');
   const content=form.querySelector('[data-layout-independent]');
   const contentCandidates=publicContentCandidates();
   content.hidden=!contentCandidates.length;
   for(const entry of contentCandidates){
    const label=document.createElement('label'),check=document.createElement('input');
    check.type='checkbox';check.name='content-target';check.value=entry.key;check.checked=entry.tag==='main';
    label.append(check,' '+entry.name);content.append(label);
   }
   for(const region of regions){
    const label=document.createElement('label'),check=document.createElement('input');
    check.type='checkbox';check.name='region';check.value=region.id;check.checked=true;
    label.append(check,' '+region.name);fieldset.append(label);
   }
   const apply=form.querySelector('[data-apply]');
   fieldset.onchange=()=>{apply.disabled=!fieldset.querySelector('input:checked');};
   form.querySelector('[data-cancel]').onclick=()=>picker.close();
   form.onsubmit=async event=>{
    event.preventDefault();
    const data=new FormData(form);
    apply.disabled=true;
    try{
     const ids=data.getAll('region');
     const native=nativeRegion&&ids.includes(nativeRegion.key)?{...nativeRegion,
      artwork:await workspace.requestComponentCapture(nativeRegion.key)}:undefined;
     await commitM5Change('提取公共版式',p=>capturePublicLayout(p,path,data.get('name'),ids,{linkSource:data.has('link-source'),nativeRegion:native,contentTargets:contentCandidates.filter(item=>data.getAll('content-target').includes(item.key))}));
     picker.close();
    }catch(error){onError(error);apply.disabled=false;}
   };
   picker.addEventListener('close',()=>picker.remove(),{once:true});
   dialog.append(picker);picker.showModal();
  };
  const renamePage=document.createElement('button');
  renamePage.type='button';renamePage.textContent='修改页面显示名称';
  renamePage.onclick=()=>void renameDisplayedPage(pageSelect.value);
  async function renameDisplayedPage(path){
   if(!path||path!==project.entry)return;
   const name=prompt('页面显示名称（留空恢复网页标题）',pageLabel(project,path));
   if(name===null)return;
   try{await commitM5Change('修改页面显示名称',p=>setHTMLPageName(p,path,name));}
   catch(error){onError(error);}
  }
  const groupLabel=document.createElement('label');groupLabel.textContent='当前页面所属分组';
  const groupName=document.createElement('input');
  groupName.maxLength=60;groupName.placeholder='留空则移出分组';
  groupLabel.append(groupName);
  const applyGroup=document.createElement('button');applyGroup.type='button';applyGroup.textContent='应用分组';
  const deletePage=document.createElement('button');deletePage.type='button';deletePage.textContent='删除当前页面';
  const setHome=document.createElement('button');setHome.type='button';setHome.textContent='设为网站首页';
  setHome.onclick=async()=>{
   const path=pageSelect.value;
   if(!path||path==='index.html')return;
   const swap=project.files.some(file=>file.path==='index.html');
   const message=swap?'与当前首页交换地址？原首页将移动到 '+path+'，当前页面将使用 index.html。':
    '将当前页面的地址改为 index.html 并用作网站首页？';
   if(!confirm(message))return;
   try{await commitM5Change('设置网站首页',p=>setHTMLHomepage(p,path));syncGroupField();}
   catch(error){onError(error);}
  };
  deletePage.onclick=async()=>{
   const path=pageSelect.value,name=pageLabel(project,path);
   if(!path||!confirm('删除「'+name+'」？项目会保留其他页面，你可以撤销删除。'))return;
   try{await commitM5Change('删除页面 '+name,p=>deleteHTMLPage(p,path));syncGroupField();}
   catch(error){onError(error);}
  };
  groupEditor.append(groupSummary,appliedLayout,renamePage,groupLabel,applyGroup,captureLayout,setHome,deletePage);
  m5Workbench.mountPageTools(groupEditor);
  const syncGroupField=()=>{
   const path=pageSelect.value;
   groupName.value=project.pageGroups?.[path]||'';
   const linked=project.publicLayouts?.find(item=>item.id===project.pagePublicLayouts?.[path]);
   appliedLayout.hidden=!linked;
   appliedLayout.textContent=linked?'当前公共版式 · '+linked.name:'';
   updateCaptureLayout();
   setHome.disabled=!path||path==='index.html'||!/^[-a-z0-9_]+\.html$/i.test(path);
   setHome.title=path==='index.html'?'当前页面已经是网站首页':setHome.disabled?'请选择根目录 HTML 页面':'设置访问根目录时打开的页面';
   deletePage.disabled=!path||/^index\.html?$/i.test(path)||path===project.projectCover||sourcePages(project).length<=1;
   deletePage.title=deletePage.disabled?'保留首页、封面及项目的最后一个页面':'删除后可撤销';
  };
  groupEditor.ontoggle=()=>{if(groupEditor.open)syncGroupField();};
  pageSelect.addEventListener('change',syncGroupField);
  pageSelect.addEventListener('page-metadata',syncGroupField);
  function updateCaptureLayout(){
   const path=pageSelect.value;
   captureLayout.disabled=!publicLayoutRegions(project,path).length&&!selectedNativeRegion(path);
   captureLayout.title=captureLayout.disabled?'可先选择原网页中的页眉、导航或页脚':'保存此页的公共区域，正文保持独立';
  }
  pageSelect.addEventListener('page-selection',updateCaptureLayout);
  applyGroup.onclick=async()=>{
   try{
    await commitM5Change('调整页面分组',p=>setHTMLPageGroup(p,pageSelect.value,groupName.value));
    syncGroupField();
   }catch(error){onError(error);}
  };
  comparisonLabel.className='page-view-sync';
  pageSection.append(pageSearch,pageSelect,emptyPages,pageAction,comparisonLabel,groupEditor);
  pageControl.remove();
  $('#left-panel-pages').append(pageSection);
  if(project.pageGroups)synchronizeM5PageLists();
  const styleExampleButton=document.createElement('button');styleExampleButton.type='button';styleExampleButton.id='source-style-example';styleExampleButton.textContent='插入示例框';
  styleExampleButton.onclick=()=>void insertStyleBoardExample();sections.after(styleExampleButton);
  const saveFrameButton=document.createElement('button');saveFrameButton.type='button';saveFrameButton.id='source-style-capture';saveFrameButton.textContent='保存为内容框';
  saveFrameButton.onclick=()=>m5Workbench.open({focus:'capture'});styleExampleButton.after(saveFrameButton);syncStyleBoardMode();
  function packHeader(){
   const compact=narrowShell.matches;
   if(compact) $('.source-center').append(footer);
   else layoutRoot.after(footer);
   if(compact){
    if(navigation.dataset.compact!=='true')navigation.open=false;
    compactActions.append(publishAction,guideAction,styleExampleButton,saveFrameButton,$('#source-undo'),$('#source-redo'),historyMenu);
   }else{
    navigation.open=true;
    fileActions.insertBefore(publishAction,advancedFile);
    helpMenu.append(guideAction);
    sections.after(styleExampleButton,saveFrameButton);
    modebar.append($('#source-undo'),$('#source-redo'),historyMenu);
   }
   navigation.dataset.compact=String(compact);
   // Return tutorial focus to the visible Menu launcher in compact mode.
   navigation.firstElementChild.toggleAttribute('data-guide-menu',compact);
  }
  narrowShell.addEventListener('change',packHeader);
  const shellEvents=new AbortController();
  const shellLifetime=new MutationObserver(()=>{
   if(navigation.isConnected)return;
   narrowShell.removeEventListener('change',packHeader);shellEvents.abort();shellLifetime.disconnect();
  });
  shellLifetime.observe(dialog,{childList:true});
  navigation.addEventListener('click',event=>{
   if(narrowShell.matches&&event.target.closest('button:not(#source-compare)')&&!event.target.closest('#source-history'))navigation.open=false;
  });
  dialog.addEventListener('pointerdown',event=>{
   if(narrowShell.matches&&navigation.open&&!navigation.contains(event.target))navigation.open=false;
  },{signal:shellEvents.signal});
  packHeader();

  const paletteCommands=[
   {id:'save',label:'保存文档',group:'文件',hint:'Ctrl S',keywords:'保存 save',run:()=>$('#source-save').click()},
   {id:'export',label:'导出网站 ZIP',group:'文件',keywords:'导出 下载 export',run:()=>$('#source-export').click()},
   {id:'export-m1-native',label:'导出 M1 原生工程 ZIP（新身份）',group:'文件',keywords:'工程 ZIP 原生 备份 M1 native export',run:()=>m1NativeExport.click()},
   {id:'audit-m1-history',label:'只读检查工程与撤销历史',group:'文件',keywords:'工程 一致性 检查 历史 诊断 M1 audit',run:()=>m1AuditButton.click()},
   {id:'checkpoint-create',label:'创建文档检查点',group:'文件',keywords:'备份 版本 snapshot checkpoint',run:()=>{const name=prompt('检查点名称','手动检查点');if(name?.trim())void createCheckpoint(name);}},
   {id:'checkpoint-restore',label:'恢复文档检查点',group:'文件',keywords:'恢复 备份 版本 restore checkpoint',run:()=>void browseCheckpoints()},
   {id:'checkpoint-portable',label:'导出所有检查点 ZIP',group:'文件',keywords:'离线 独立 跨浏览器 backup checkpoints archive',run:()=>void exportPortableCheckpoints()},
   {id:'insert-text-now',label:'立即插入文字',group:'编辑',keywords:'文字 文本 插入 quick text',run:()=>workspace?.insertQuick?.('text')},
   {id:'insert-rect-now',label:'立即插入矩形',group:'编辑',keywords:'矩形 图形 插入 quick rect',run:()=>workspace?.insertQuick?.('rect')},
   {id:'new-blank',label:'新建空白文档',group:'文件',keywords:'新建 blank',run:()=>blank()},
   {id:'open-folder',label:'打开 HTML 文件夹',group:'文件',keywords:'导入 打开文件夹',run:()=>folder.click()},
   {id:'open-file',label:'导入单个 HTML 文件',group:'文件',keywords:'导入 单文件 html',run:()=>singleFile.click()},
   {id:'copy-freeform',label:'从自由画布作品创建 HTML 副本',group:'文件',keywords:'旧作品 转换 迁移 freeform',run:()=>$('#source-from-freeform')?.click()},
   {id:'paste-html',label:'粘贴 HTML 源码',group:'文件',keywords:'导入 粘贴 paste',run:()=>{pasteDialog.querySelector('#source-paste-text').value='';pasteDialog.showModal();}},
   {id:'close',label:'关闭文档',group:'文件',run:()=>$('#source-close').click()},
   {id:'undo',label:'撤销',group:'编辑',hint:'Ctrl Z',enabled:()=>history.length>0,run:()=>undo(false)},
   {id:'redo',label:'重做',group:'编辑',hint:'Ctrl Shift Z',enabled:()=>redo.length>0,run:()=>undo(true)},
   {id:'layers',label:'显示图层面板',group:'视图',keywords:'图层 layer',run:()=>workspace.showPanel('layers')},
   {id:'styles',label:'显示样式库',group:'视图',keywords:'样式 css',run:()=>workspace.showPanel('styles')},
   {id:'structure',label:'显示页面结构',group:'视图',keywords:'结构 大纲 outline',run:()=>workspace.showPanel('layers')},
   {id:'code',label:'展开源代码面板',group:'视图',keywords:'源码 html',run:()=>{const panel=$('.source-code-panel');if(panel)panel.open=!panel.open;}},
   {id:'fit',label:'画布适应窗口',group:'视图',keywords:'缩放 适应 zoom',run:()=>$('[data-dom-action="fit"]')?.click()},
   {id:'site',label:'打开网站设计面板',group:'视图',keywords:'网站设计 风格',run:()=>$('.site-design-entry')?.click()},
   ...Array.from(dialog.querySelectorAll('[data-dom-tool]')).map((button,index)=>{const title=button.getAttribute('title')||button.textContent.trim();return{id:'tool-'+index,label:'工具：'+title.split(' (')[0],group:'工具',keywords:'工具 tool '+title,run:()=>button.click()};})
  ];
  commandPalette?.destroy();commandPalette=createCommandPalette({root:dialog,commands:paletteCommands});
  designFlow=installDesignWorkflow(dialog,{showPanel:id=>workspace.showPanel(id),openCommands:()=>commandPalette.open(),focusCanvas:enabled=>workspace.focus(enabled)});
  if(paletteKeyHandler)window.removeEventListener('keydown',paletteKeyHandler);
  paletteKeyHandler=event=>{if(!dialog.open)return;if((event.ctrlKey||event.metaKey)&&!event.shiftKey&&event.key.toLowerCase()==='k'){event.preventDefault();event.stopPropagation();commandPalette.isOpen?commandPalette.close():commandPalette.open();}};
  window.addEventListener('keydown',paletteKeyHandler);
  fileEditor(project.entry);refresh();
 }
 const paintReplayRequests=new Map();
 function send(data){if(switching&&data.type==='canvas-command'&&!['flush','save'].includes(data.action))return;if(data.type==='source-patches'&&!data.compiled)data={...data,patches:compilePatches(data.patches,project?.files,workspace?.viewportWidth()||1440)};if(session&&untrustedPreviewSession!==session.id)$('#source-frame').contentWindow.postMessage(data,session.url);}
 const hex=value=>{const rgb=value.match(/^rgba?\((\d+), (\d+), (\d+)/);return rgb?'#'+rgb.slice(1).map(v=>Number(v).toString(16).padStart(2,'0')).join(''):'#000000';};
 window.addEventListener('message',e=>{
  if(!dialog.open||!session||e.origin!==session.url||e.source!==$('#source-frame')?.contentWindow)return;
  // M6 sandbox boundary: untrusted project JS only runs in test mode, where
  // absolutely no frame message may mutate the editor, including forged
  // source-change, source-ready, clipboard or host-control instructions.
  if(untrustedPreviewSession===session.id||project?.runScripts===true&&dialog.dataset.workspaceMode==='preview')return;
  const d=e.data;
  if(!d||typeof d!=='object'||typeof d.type!=='string'||d.page!==project.entry)return;
  if(d.type==='source-paint-replayed'){paintReplayRequests.get(d.request)?.(true);return;}
  if(d.type==='source-command'&&d.action==='command-palette'){commandPalette?.open();return;}
  try{workspace?.receive(d);}catch(error){onError(error);return;}
  if(d.type==='source-creation-engaged'){guidedCreation?.stopDemo();return;}
  if(d.type==='source-creation-demo'){guidedCreation?.receiveDemo(d);return;}
  if(d.type==='source-creation-gap'){guidedCreation?.receiveGap(d);return;}
  if(d.type==='source-creation-draft'){guidedCreation?.showDraft(d);return;}
  if(d.type==='source-creation-feedback'){guidedCreation?.feedback(d.message);if($('.guided-creation')?.hidden)toast(d.message);return;}
  if(d.type==='source-interaction-checked'){if(d.page===project.entry&&$('#source-select-mode')?.checked===false)guidedCreation?.note('interaction',d.key);return;}
  if(d?.type==='source-selection'){guidedCreation?.coachViewport(d);designFlow?.updateCount(d.selected?.length||0);const capture=$('#source-style-capture');if(capture)capture.disabled=true;}
  if(d?.type==='source-selection'&&(d.selected.length!==1||d.selected[0].startsWith('@group:'))){selected=null;$('#source-properties').hidden=true;}
  if(d?.type==='source-ready'){$('#source-frame').dataset.previewReady='true';m5Workbench?.refresh();updateDocumentBadge();send({type:'source-mode',selecting:$('#source-select-mode').checked,live:dialog.dataset.workspaceMode==='live'});send({type:'canvas-command',action:'site-cursor',active:siteCursorOnCanvas});if(pendingDocumentTool?.project===project){const {tool}=pendingDocumentTool;pendingDocumentTool=null;if([...dialog.querySelectorAll('[data-dom-tool]')].some(button=>button.dataset.domTool===tool))send({type:'canvas-command',action:'tool',tool});}if(pendingSelection){send({type:'canvas-command',action:'select',...pendingSelection});pendingSelection=null;}const unresolved=project.bindingDiagnostics?.[project.entry]?.unresolved||[];status(unresolved.length?`⚠ ${unresolved.length} 个对象绑定需检查，未自动匹配`:dirty?'有未保存的修改':'已保存到本地 · 可继续编辑');$('#source-resources')?.remove();guidedCreation?.resume();}
  if(d?.type==='source-resources'&&Array.isArray(d.missing)){
   let list=$('#source-resources');if(!list){list=document.createElement('details');list.id='source-resources';list.innerHTML='<summary>资源加载诊断</summary><ul></ul>';$('.source-inspector').append(list);}const ul=list.querySelector('ul');ul.replaceChildren();for(const path of d.missing.slice(0,50)){const li=document.createElement('li');li.textContent=String(path).slice(0,500);ul.append(li);}
  }
  if(d?.type!=='source-select'||d.page!==project.entry||typeof d.selector!=='string'||d.selector.length>3000||designSession.get().keys.length!==1||designSession.get().activeKey!==d.selector)return;
  designFlow?.updateSelection(d);guidedCreation?.coachSelection(d);
  const capture=$('#source-style-capture');if(capture)capture.disabled=d.nodeType===3||!!d.locked||!['section','article','div','main','aside'].includes(d.tag);
  if(selected?.selector!==d.selector||selected?.page!==d.page)delete $('#source-text').dataset.dirty;selected=d;m5Workbench?.refresh();$('#source-entry')?.dispatchEvent(new Event('page-selection'));if($('#source-class')!==document.activeElement)$('#source-class').value=d.attributes?.class||'';$('#source-class').dataset.original=d.attributes?.class||'';$('#source-class').disabled=d.nodeType===3||!!d.locked;$('#source-class').closest('label').hidden=d.nodeType===3;$('#source-selection').textContent=d.name||d.design?.name||d.tag;$('#source-properties').hidden=false;$('#source-text').disabled=d.text===null||!!d.runtimeOnly;if($('#source-text')!==document.activeElement&&!$('#source-text').dataset.dirty)$('#source-text').value=d.text===null?'':d.text;$('#source-text').placeholder=d.text===null?'请先选择具体文字图层':'输入文字内容';$('#source-text-note').textContent=d.runtimeOnly?'这是运行时替换的文本；请选择父对象或编辑源码。':d.nodeType===3?'这段文字与父元素共用样式。':d.text===null?'展开容器并选择具体文字节点后编辑。':'';$('#source-text-parent').hidden=!d.owner;
  for(const [id,value]of [['source-color',d.color],['source-background',d.background]]){const el=$('#'+id);el.value=hex(String(value));el.dataset.original=el.value;}
  $('#source-background-enabled').checked=false;
  const isImage=['img','image'].includes(d.tag);
  $('#source-image-row').hidden=!isImage;$('#source-image').value='';
  $('#source-text-row').hidden=isImage;
  $('#source-text-note').hidden=isImage;
  $('#source-apply-element').textContent=isImage?'应用图片属性':'应用元素修改';
  if(project.patches[d.page]?.[d.selector]?.element?.kind==='vector'||d.namespace==='http://www.w3.org/2000/svg'&&!['text','tspan','textPath','image'].includes(d.tag))$('#source-properties').hidden=true;
  for(const el of $('#source-properties').querySelectorAll('input,textarea,select,button'))el.disabled=!!d.locked||(el.id==='source-text'&&(d.text===null||d.runtimeOnly));
 });
 // M1-01k: file picker opens an entirely new workbench document only after
 // all M1/native/legacy checks and an explicit preview+confirmation. The
 // current document stays open and recoverable if validation or storage fails.
 /**
  * Open a complete saved M1 experimental revision directly from its isolated
  * IndexedDB. This is explicitly read-only; the existing ZIP reopening
  * validation and fresh-copy confirmation are reused unchanged.
  */
 let m1SavedBusy=false;
 async function browseM1SavedProjects(){
  if(m1SavedBusy||document.querySelector('#source-m1-saved-picker'))return;
  m1SavedBusy=true;
  let store;
  try{
   store=await openM1CompleteRevisionStore();
   const ids=await store.listIds();
   if(!ids.length){
    toast('当前浏览器没有已迁入的 M1 v2 完整工程。请先从「迁移旧工程 ZIP / JSON」导入原件。');
    return;
   }
   const picker=document.createElement('dialog');
   picker.className='source-m1-native-preview';
   picker.id='source-m1-saved-picker';
   const heading=document.createElement('h2');heading.textContent='从本机 M1 完整存档打开新副本';picker.append(heading);
   const explanation=document.createElement('p');explanation.className='source-m1-native-note';
   explanation.textContent='只读查看隔离实验库中的工程。最终仍会进行原生 ZIP 完整校验和新副本确认；旧 M1 存档、当前正式文档及其它已保存项目都不会被覆盖。';
   picker.append(explanation);
   const label=document.createElement('label');label.textContent='选择已迁入工程';
   const select=document.createElement('select');select.id='source-m1-saved-select';
   select.setAttribute('aria-label','选择 M1 存档工程');
   const hint=document.createElement('option');hint.value='';hint.textContent='请选择工程 ID';select.append(hint);
   for(const id of ids){const option=document.createElement('option');option.value=id;option.textContent=id;select.append(option);}
   label.append(select);picker.append(label);
   const details=document.createElement('p');details.id='source-m1-saved-details';details.setAttribute('role','status');
   details.textContent='还未选择工程，任何记录都不会被修改。';picker.append(details);
   const action=document.createElement('div');action.className='source-m1-native-actions';
   const confirm=document.createElement('button');confirm.type='button';confirm.id='source-m1-saved-next';
   confirm.textContent='校验存档并预览新副本';confirm.disabled=true;
   const cancel=document.createElement('button');cancel.type='button';cancel.id='source-m1-saved-cancel';
   cancel.textContent='取消';cancel.className='secondary';
   action.append(confirm,cancel);picker.append(action);
   let previewToken=0,selectedRecord=null;
   const close=()=>{previewToken++;if(picker.open)picker.close();picker.remove();try{store?.close();}catch{}};
   cancel.onclick=close;
   picker.addEventListener('cancel',event=>{event.preventDefault();close();});
   select.onchange=async()=>{
    const token=++previewToken;
    confirm.disabled=true;
    selectedRecord=null;
    if(!select.value){details.textContent='请选择工程 ID';return;}
    details.textContent='正在只读检查选中工程的完整记录…';
    try{
     const current=await store.read(select.value);
     if(token!==previewToken)return;
     if(!current)throw new Error('存档记录不存在，请重新打开列表');
     selectedRecord={id:current.id,revision:current.record.revision,savedAt:current.savedAt};
     const p=current.record.project;
     details.textContent='名称：'+p.name+' · 修订 '+current.record.revision+
      ' · '+p.files.length+' 文件 · 撤销 '+current.journal.undo.length+
      ' / 重做 '+current.journal.redo.length+' · 预设 '+current.presets.length+
      ' · 原始 ZIP 备份：'+(current.originalArchive?'有':'无');
     confirm.disabled=false;
    }catch(e){details.textContent='无法读取工程：'+(e?.message||String(e));}
   };
   confirm.onclick=async()=>{
    if(confirm.disabled||!selectedRecord||m1ZipBusy)return;
    confirm.disabled=true;cancel.disabled=true;
    try{
     // Re-read under validated store API; if a second tab advanced this
     // revision during preview, refuse instead of silently using stale data.
     const current=await store.read(selectedRecord.id);
     if(!current||current.record.revision!==selectedRecord.revision||
      current.savedAt!==selectedRecord.savedAt)
      throw new Error('选中工程已发生变化，请关闭列表重新检查最新修订');
     const bytes=buildM1NativeRevisionArchive(current.record,{
      journal:current.journal,presets:current.presets,
      legacyOriginalArchive:current.originalArchive
     });
     if(bytes.byteLength>220*1024*1024)
      throw new Error('M1 完整存档超出原生导入 220 MB 安全上限');
     close();
     await presentM1NativeCopy(bytes);
    }catch(e){
     details.textContent='打开已停止：'+(e?.message||String(e));
    }finally{confirm.disabled=false;cancel.disabled=false;}
   };
   document.body.append(picker);
   picker.showModal();
   // Store stays open during this dialog; release it on all close paths,
   // including pressing Escape, never touching production IDB.
   picker.addEventListener('close',()=>{try{store?.close();}catch{}});
  }catch(e){onError(new Error('无法打开本机 M1 完整存档：'+(e?.message||String(e))));}
  finally{
   // Do not close the selected store while user is looking at the dialog.
   // Dialog close event above owns it after successful display.
   if(!document.querySelector('#source-m1-saved-picker'))store?.close();
   m1SavedBusy=false;
  }
 }
 m1SavedHome.onclick=()=>void browseM1SavedProjects();
 let m1ZipBusy=false;
 async function presentM1NativeCopy(bytes){
  if(m1ZipBusy)return;
  m1ZipBusy=true;
  try{
   const staged=stageM1NativeWorkbenchCopy(bytes);
   const picker=document.createElement('dialog');
   picker.id='source-m1-native-preview';
   picker.className='source-m1-native-preview';
   const heading=document.createElement('h2');heading.textContent='以独立副本打开 M1 工程';picker.append(heading);
   const details=document.createElement('p');
   details.id='source-m1-native-details';
   details.textContent='来源：'+staged.source.name+' · M1 修订 '+staged.source.revision+
    ' · '+staged.source.pages+' 页 / '+staged.source.files+' 文件'+
    ' · 撤销 '+staged.source.historyUndo+' / 重做 '+staged.source.historyRedo+
    ' · 预设 '+staged.source.presets+
    ' · 来源包原版备份：'+(staged.source.originalBackup?'有（仅核验）':'没有');
   picker.append(details);
   const missing=new Map();
   for(const warning of scanProjectAssets(staged.project).warnings){
    if(!missing.has(warning.resolved))missing.set(warning.resolved,warning.file);
   }
   if(missing.size){
    const warning=document.createElement('section');warning.id='source-m1-native-missing';warning.className='source-m1-native-note';
    warning.setAttribute('aria-label','缺少本地资源');
    const summary=document.createElement('strong');
    summary.textContent='原始文件中缺少 '+missing.size+' 个本地引用目标';
    const message=document.createElement('p');
    message.textContent='仍可另存独立副本；缺失的图片、字体等不会自动恢复。仅检查原始 HTML、CSS 和 SVG 的本地引用，不检查远程和动态资源。';
    const list=document.createElement('ul');
    for(const [path,from] of [...missing].slice(0,8)){
     const item=document.createElement('li');item.textContent=path+'（引用于 '+from+'）';list.append(item);
    }
    if(missing.size>8){
     const item=document.createElement('li');item.textContent='另有 '+(missing.size-8)+' 项，可打开工程后检查资源。';list.append(item);
    }
    warning.append(summary,message,list);picker.append(warning);
   }
   const note=document.createElement('p');note.className='source-m1-native-note';
   note.textContent='确认后将另存为「'+staged.project.name+'」。项目 ID 会重新生成，HTML/CSS/SVG 及资源字节、设计补丁和可逆历史保留；脚本默认关闭。来源 M1 修订与身份仅用于标注出处，不把旧身份登记冒充新工程身份。原工程、本地旧文档和源 ZIP 均不会被覆盖；原 ZIP 及其中的原版备份字节不会自动写入新工作台，请自行保留。';
   picker.append(note);
   const actions=document.createElement('div');actions.className='source-m1-native-actions';
   const yes=document.createElement('button');yes.id='source-m1-native-confirm';yes.type='button';yes.textContent='确认创建独立副本并打开';
   const no=document.createElement('button');no.id='source-m1-native-cancel';no.type='button';no.textContent='取消';no.className='secondary';
   actions.append(yes,no);picker.append(actions);
   no.onclick=()=>{picker.close();picker.remove();};
   picker.addEventListener('cancel',event=>{if(yes.disabled){event.preventDefault();return;}picker.remove();});
   yes.onclick=async()=>{
    if(yes.disabled)return;
    yes.disabled=true;no.disabled=true;
    switching=true;dialog.inert=true;
    try{
     // Save active production content via the existing authoritative queue
     // before touching the new IDB slot or unloading its preview session.
     if(!safeFlushCodeEditor().ok)return;
     await workspace?.flush();
     if(project&&!await save())return;
     const admitted=await storeSourceNewCopy(staged.project,staged.journal);
     await release();
     project=validateSource(structuredClone(staged.project));
     authorityToken={id:admitted.id,token:admitted.token};
     const recovered=unpackJournal(staged.journal);
     history=recovered.undo;redo=recovered.redo;
     selected=null;revision++;dirty=false;documentPhase='saved';
     try{
      const currentText=localStorage.getItem(gradientPresetKey);
      const current=currentText===null?initialGradientPresets():normalizeGradientPresets(JSON.parse(currentText));
      const imported=mergeM1PresetsSafely(current,staged.presets);
      localStorage.setItem(gradientPresetKey,JSON.stringify(imported.presets));
      if(imported.skipped)toast('M1 副本已保存，但有 '+imported.skipped+' 项预设因无效或超出容量未导入；请保留原 ZIP。');
      else if(imported.renamed)toast('M1 渐变预设与现有 ID 冲突，已安全分配新 ID，不覆盖已有预设。');
     }catch{toast('副本已保存；预设无法写入浏览器。请保留原 M1 ZIP。');}
     picker.close();picker.remove();
     workbench();
     toast('已打开 M1 工程独立副本（来源修订 '+staged.source.revision+'）；历史已恢复，脚本默认禁用。');
    }catch(error){onError(new Error('M1 新副本没有完成打开：'+(error?.message||String(error))));}
    finally{yes.disabled=false;no.disabled=false;switching=false;dialog.inert=false;}
   };
   document.body.append(picker);
   picker.showModal();
  }catch(error){onError(new Error('M1 工程 ZIP 校验失败：'+(error?.message||String(error))));}
  finally{m1ZipBusy=false;}
 }
 async function presentCheckpointZipCopy(archive){
  const items=[...archive].filter(([path])=>/^checkpoints\/[^/]+\.hstudio\.json$/i.test(path));
  if(!items.length)return false;
  if(items.length>6||archive.size!==items.length+1||!archive.has('README.txt'))
   throw Error('检查点 ZIP 目录不完整或包含额外文件，已停止导入');
  const decoder=new TextDecoder('utf-8',{fatal:true}),ids=new Set();
  const versions=items.map(([path,data])=>{
   if(data.length>145*1024*1024)throw Error('检查点版本超过 JSON 导入限制');
   const parsed=JSON.parse(decoder.decode(data)),meta=parsed?.checkpoint;
   if(parsed?.format!=='homepage-studio-backup'||parsed.version!==1||
    typeof meta?.id!=='string'||!meta.id||ids.has(meta.id)||
    typeof meta.label!=='string'||!Number.isFinite(meta.createdAt))
    throw Error('检查点 ZIP 包含无效或重复的版本');
   ids.add(meta.id);
   const staged=stageLegacyBackupRestore(parsed);
   return {meta,staged};
  });
  const picker=document.createElement('dialog');picker.id='source-checkpoint-zip-picker';
  picker.className='source-m1-native-preview';
  const title=document.createElement('h2');title.textContent='选择检查点恢复版本';picker.append(title);
  const note=document.createElement('p');
  note.textContent='已验证 '+versions.length+' 个离线检查点。选择版本后仍需确认，系统才创建独立可编辑工程副本。原工程和其他版本不会被覆盖。';
  picker.append(note);
  for(const {meta,staged} of versions){
   const row=document.createElement('div');row.className='checkpoint-row';
   const info=document.createElement('span');
   info.textContent=meta.label+' · '+new Date(meta.createdAt).toLocaleString('zh-CN')+
    ' · '+staged.source.pages+' 页 / '+staged.source.files+' 文件';
   const button=document.createElement('button');button.type='button';
   button.dataset.checkpointZipSelect=meta.id;button.textContent='预览并恢复';
   button.onclick=()=>{picker.close();picker.remove();void presentLegacyBackupStaged(staged);};
   row.append(info,button);picker.append(row);
  }
  const cancel=document.createElement('button');cancel.type='button';cancel.textContent='取消';
  cancel.id='source-checkpoint-zip-cancel';cancel.onclick=()=>{picker.close();picker.remove();};
  picker.append(cancel);picker.addEventListener('cancel',()=>picker.remove());
  document.body.append(picker);picker.showModal();
  return true;
 }
 m1ZipInput.onchange=async()=>{
  const file=m1ZipInput.files?.[0];m1ZipInput.value='';
  if(!file||m1ZipBusy)return;
  try{
   if(!/\.zip$/i.test(file.name)||!file.size||file.size>220*1024*1024)
    throw new Error('请选择不超过 220 MB 的 M1 工程或检查点备份 ZIP（不能是普通发布网站 ZIP）');
   const bytes=new Uint8Array(await file.arrayBuffer()),archive=readStoredZip(bytes);
   if(archive.has('README.txt')&&[...archive.keys()].some(name=>/^checkpoints\/[^/]+\.hstudio\.json$/i.test(name)))
    await presentCheckpointZipCopy(archive);
   else await presentM1NativeCopy(bytes);
  }catch(error){onError(new Error('工程 / 检查点 ZIP 读取失败：'+(error?.message||String(error))));}
 };
 // Legacy JSON backups now restore as explicitly confirmed, separately
  // identified, atomic copies. A failed validation or write leaves the open
  // project and its previous current pointer intact.
   async function presentLegacyBackupStaged(staged){
    const picker=document.createElement('dialog');picker.id='source-backup-restore-preview';
    picker.className='source-m1-native-preview';
    const heading=document.createElement('h2');heading.textContent='安全恢复 JSON 工程备份';picker.append(heading);
    const details=document.createElement('p');details.id='source-backup-restore-details';
    details.textContent='原工程：'+staged.source.name+' · '+staged.source.pages+' 页 / '+staged.source.files+
     ' 文件 · 撤销 '+staged.source.undo+' / 重做 '+staged.source.redo+
     ' · 预设 '+staged.source.presets;picker.append(details);
    const note=document.createElement('p');note.className='source-m1-native-note';
    note.textContent='将创建独立工程副本，保留 HTML/CSS/SVG、设计修改和完整撤销历史；原文档和原备份不会被覆盖，脚本默认禁用。只有确认后才进行原子保存，保存失败时不会切换工作台。';
    picker.append(note);
    const controls=document.createElement('div');controls.className='source-m1-native-actions';
    const yes=document.createElement('button');yes.type='button';yes.id='source-backup-restore-confirm';yes.textContent='创建恢复副本并打开';
    const no=document.createElement('button');no.type='button';no.id='source-backup-restore-cancel';no.textContent='取消';no.className='secondary';
    controls.append(yes,no);picker.append(controls);
    const close=()=>{if(picker.open)picker.close();picker.remove();};
    no.onclick=close;
    picker.addEventListener('cancel',event=>{if(yes.disabled){event.preventDefault();return;}picker.remove();});
    yes.onclick=async()=>{
     if(yes.disabled)return;
     yes.disabled=true;no.disabled=true;switching=true;dialog.inert=true;
     try{
      if(!safeFlushCodeEditor().ok)return;
      await workspace?.flush();
      if(project&&!await save())return;
      const admitted=await storeSourceNewCopy(staged.project,staged.journal);
      await release();
      project=validateSource(structuredClone(staged.project));
      authorityToken={id:admitted.id,token:admitted.token};
      const recovered=unpackJournal(staged.journal);
      history=recovered.undo;redo=recovered.redo;
      selected=null;revision++;dirty=false;documentPhase='saved';
      try{
       const stored=localStorage.getItem(gradientPresetKey);
       const current=stored===null?initialGradientPresets():normalizeGradientPresets(JSON.parse(stored));
       const merged=mergeM1PresetsSafely(current,staged.presets);
       localStorage.setItem(gradientPresetKey,JSON.stringify(merged.presets));
       if(merged.skipped)toast('部分渐变预设因容量限制未恢复，请保留原 JSON 备份');
       else if(merged.renamed)toast('渐变预设 ID 冲突已自动安全重命名');
      }catch{toast('工程已保存；部分渐变预设无法保存，请保留 JSON 备份');}
      close();workbench();toast('已安全恢复独立副本，历史可撤销，原工程未覆盖');
     }catch(error){
      let committed=false;
      try{committed=!!await readRecord('m1-source-authority:'+staged.project.id);}catch{}
      onError(new Error((committed?
       '恢复副本已保存，但打开失败；可从已保存项目重新进入：':
       '恢复未完成，原工程仍然可用：')+(error?.message||String(error))));
     }
     finally{yes.disabled=false;no.disabled=false;switching=false;dialog.inert=false;}
    };
    document.body.append(picker);picker.showModal();
   }
  let backupRestoreBusy=false;
  backupInput.onchange=async()=>{
   const file=backupInput.files?.[0];backupInput.value='';
   if(!file||backupRestoreBusy)return;
   backupRestoreBusy=true;
   try{
    if(!file.name.toLowerCase().endsWith('.json')||!file.size||file.size>145*1024*1024)
     throw Error('请选择不超过 145 MB 的 Webcraft JSON 工程备份');
    const staged=stageLegacyBackupRestore(JSON.parse(await file.text()));
    await presentLegacyBackupStaged(staged);
   }catch(error){onError(new Error('备份验证失败：'+(error?.message||String(error))));}
   finally{backupRestoreBusy=false;}
  };
 async function importProject(entries,name){
  try{
   if(!safeFlushCodeEditor().ok)return;
   await workspace?.flush();
   if(project&&!await save())return;
   const allowed=entries.filter(f=>sourcePath(f.path));
   if(!allowed.length)throw new Error('没有可编辑的 HTML 或资源文件');
   if(allowed.length>5000||allowed.reduce((n,f)=>n+(f.file?.size??atob(f.data||'').length),0)>100*1024*1024)throw new Error('项目最多 5000 个文件、100 MB');
   const next={id:crypto.randomUUID(),name,files:[],patches:{},runScripts:false};
   for(const {file,path,data}of allowed)next.files.push({path,data:data??encode(new Uint8Array(await file.arrayBuffer()))});
   next.entry=sourcePages(next)[0];
   if(!next.entry)throw new Error('需要至少一个 .html 文件作为入口');
   next.editorStyleBoard=readBoardMetadata(next.files);validateSource(next);
   await release();project=next;revision++;history=[];redo=[];dirty=true;await save();workbench();
  }catch(e){onError(e);}
 }
 folder.onchange=async e=>{const files=Array.from(e.target.files);e.target.value='';if(!files.length)return;status('正在读取文件夹…');await importProject(files.map(f=>({file:f,path:(f.webkitRelativePath||f.name).split('/').slice(f.webkitRelativePath?1:0).join('/')})),files[0].webkitRelativePath?.split('/')[0]||'网页项目');};
 singleFile.onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;status('正在读取 HTML 文件…');await importProject([{file,path:file.name}],file.name.replace(/\.html?$/i,'')||'网页项目');};
 pasteDialog.querySelector('#source-paste-import').onclick=async()=>{const text=pasteDialog.querySelector('#source-paste-text').value.trim();if(!text)return toast('请先粘贴 HTML 源码');pasteDialog.close();status('正在导入粘贴的 HTML…');await importProject([{path:'index.html',data:encode(new TextEncoder().encode(text))}],'粘贴的网页');};
 pasteDialog.querySelector('#source-paste-cancel').onclick=()=>pasteDialog.close(); home.querySelector('#home-new').onclick=()=>showHomeNew('blank');home.querySelector('#home-open').onclick=()=>folder.click();home.querySelector('#home-open-file').onclick=()=>singleFile.click();home.querySelector('#home-open-paste').onclick=()=>{pasteDialog.querySelector('#source-paste-text').value='';pasteDialog.showModal();};home.querySelector('#home-saved').onclick=chooseSaved;home.querySelector('#home-resume').onclick=async()=>{
  if(switching||home.hidden)return;
  switching=true;
  try{
   if(!project){
    const saved=await storage('readonly');
    if(!saved)return;
    project=validateSource(saved);await restoreJournal();
   }
   workbench();
  }catch(error){onError(error);}
  finally{switching=false;}
 };
 dialog.addEventListener('cancel',e=>e.preventDefault());
 // Liveness lease: an abruptly terminated browser cannot send pagehide/DELETE.
 // A background editor still renews this periodically; only abandoned leases
 // may be reclaimed by the server when all eight preview slots are occupied.
 let recoveringPreview=false;
 async function renewPreviewLease(){
  if(!session||!dialog.open||recoveringPreview)return;
  const token=session.id;
  try{
   const result=await fetch('/api/source-project/'+token+'/heartbeat',{method:'POST',cache:'no-store'});
   if(result.status!==404||session?.id!==token||document.visibilityState!=='visible'||switching)return;
   recoveringPreview=true;
   try{await workspace?.flush();if(session?.id===token&&dialog.open)await refresh();}
   finally{recoveringPreview=false;}
  }catch{/* Offline/editor-server errors are shown by the normal reload path. */}
 }
 setInterval(()=>{void renewPreviewLease();},20e3);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void renewPreviewLease();});
 window.addEventListener('pagehide',()=>{if(session){fetch('/api/source-project/'+session.id,{method:'DELETE',keepalive:true}).catch(()=>{});session=null;}});window.addEventListener('pageshow',e=>{if(e.persisted&&project&&dialog.open)refresh();});
 window.addEventListener('beforeunload',e=>{if(dirty||workspace?.pending()||sourceHasDraft()||(dialog.open&&hasUnpublishedMasterDrafts())){e.preventDefault();e.returnValue='';}});

 let pageNavigationTicket=0,siteCursorOnCanvas=false;
 try{siteCursorOnCanvas=localStorage.getItem('webcraft:canvas-site-cursor')==='true';}catch{}
 function syncStyleBoardMode(){
  const active=!!project?.editorStylePage&&project.entry===project.editorStylePage;
  if(active)overview?.close();
  dialog.dataset.siteArtboard=String(active);
  const button=$('#source-style-board');if(!button)return;
  button.setAttribute('aria-pressed',String(active));
  $('#source-web-design')?.setAttribute('aria-pressed',String(!active));
  const example=$('#source-style-example');if(example)example.hidden=!active||project.files.find(file=>file.path===project.entry)?.data!==styleBoardHTML();
  const capture=$('#source-style-capture');if(capture){capture.hidden=!active;capture.disabled=true;}
 }
 function styleBoardHTML(example=false){
  // This optional exercise is authored like any other editable HTML page.
  // Keep the empty document byte-for-byte stable for existing projects.
  const content=example?`<main id="sample-board" style="max-width:720px;margin:22px auto;padding:20px;font:16px/1.5 system-ui,sans-serif;color:#202521">
<h1 style="margin:0 0 16px;font-size:32px">网站样式练习</h1>
<section id="sample-frame" style="border:1px solid #a0a9a0;border-radius:12px;padding:18px;background:#f0f3ed;margin-bottom:16px">
 <header id="sample-heading" style="color:#2b4336"><h2 style="margin:0;font-size:21px">组件与操作</h2></header>
 <p id="sample-copy">先选一个框或按钮，试着改填充或文字。满意后再保存为可复用的外观。</p>
 <button id="sample-primary" type="button" style="background:#2b4336;color:#fff;border:1px solid #2b4336;border-radius:5px;padding:8px 14px">主按钮</button>
 <button id="sample-secondary" type="button" style="background:#fff;color:#2b4336;border:1px solid #a0a9a0;border-radius:5px;padding:8px 14px">次按钮</button>
</section>
<section id="sample-color-palette" style="border-top:1px solid #b1b8ad;padding:10px 0 16px">
 <h2 style="margin:0 0 8px;font-size:21px">颜色角色</h2>
 <div id="sample-swatches" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px">
  <div data-style-swatch id="sample-accent" style="background:#2b4336;color:#fff;padding:12px">强调色</div>
  <div data-style-swatch id="sample-tint" style="background:#ceddcd;color:#202521;padding:12px">辅助色</div>
  <div data-style-swatch id="sample-surface" style="background:#eef0e9;color:#202521;padding:12px">底色</div>
 </div>
</section>
<section id="sample-type-scale" style="border-top:1px solid #b1b8ad;padding:10px 0">
 <h2 id="sample-type-title" style="font-size:25px;font-weight:700;margin:0 0 6px">文字层级</h2>
 <p id="sample-type-body" style="font-size:16px;margin:0 0 4px">正文用来说明主要内容。</p>
 <p id="sample-type-note" style="font-size:13px;color:#505b51;margin:0">注释说明细节，不抢主要内容。</p>
</section>
</main>`:'';
  // Only generated examples are normalized. Their paint must be a low-
  // specificity default so a saved reusable style can replace it, even on a
  // semantic button where type="button" follows its id.
  const exampleRules=[];
  const markup=content.replace(/(<[a-z]+(?: data-style-swatch)? id="([a-z-]+)"(?: type="button")?) style="([^"]+)"/g,
   (_html,start,id,css)=>{exampleRules.push(`:where(#${id}){${css}}`);return start;});
  const rules=exampleRules.join('');
  return encode(new TextEncoder().encode('<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>网站样式画板</title>'+(rules?'<style>'+rules+'</style>':'')+'</head><body>'+markup+'</body></html>'));
 }
 async function refreshM6Recent(){
  const list=home.querySelector('#home-recent-list');if(!list)return;
  try{
   await storage('readonly');
   const recent=Object.entries(await readRecord('projects')||{})
    .filter(([id,meta])=>typeof id==='string'&&meta&&typeof meta.name==='string');
   const visits=Object.fromEntries(await Promise.all(recent.map(async([id])=>[id,await readRecord('home-opened:'+id)])));
   recent.sort((a,b)=>(visits[b[0]]||0)-(visits[a[0]]||0)||(b[1].updatedAt||0)-(a[1].updatedAt||0));
   covers.clear();list.replaceChildren();
   for(const [id,meta]of recent){
    const card=document.createElement('article');card.className='home-recent-project';card.dataset.projectId=id;if(Number.isFinite(visits[id]))card.dataset.lastOpened=String(visits[id]);
    const button=document.createElement('button');button.type='button';button.className='home-project-open';card.append(button);
    const title=document.createElement('strong');title.textContent=meta.name;
    const details=document.createElement('small');
    const opened=visits[id];details.textContent=Number.isFinite(opened)?'上次打开 '+new Date(opened).toLocaleString('zh-CN'):Number.isFinite(meta.updatedAt)?'上次保存 '+new Date(meta.updatedAt).toLocaleString('zh-CN'):'本地已保存';
    button.append(title,details);
    button.onclick=async()=>{
     if(button.disabled)return;button.disabled=true;
     try{
      if(!safeFlushCodeEditor().ok)return;
      await workspace?.flush();if(project&&!await save())return;
      const restored=validateSource(await readRecord('project:'+id));
      await release();project=restored;await restoreJournal();workbench();
     }catch(error){onError(new Error('最近项目打开失败，原工程未覆盖：'+error.message));}
     finally{button.disabled=false;}
    };
    card.addEventListener('click',event=>{
     if(event.defaultPrevented||event.target.closest('button,a,input,select,textarea,summary,[role=menuitem]'))return;
     button.click();
    });
    list.append(card);
   }
   if(!recent.length){const empty=document.createElement('p');empty.textContent='还没有最近项目。从空白画布开始，保存后会显示在这里。';list.append(empty);}
  }catch(error){list.textContent='最近项目暂时不可用：'+error.message;}
  homeUX.refresh();covers.scan();
 }
 const guidedStart=home.querySelector('#home-guided');
 const templateStart=document.createElement('button');
 templateStart.id='home-guided-template';templateStart.type='button';templateStart.textContent='浏览布局与完整模板';guidedStart.after(templateStart);
 const startGuided=async (template,palette)=>{if(await blank())guidedCreation?.start(template,palette,true);};
 const showHomeNew=async startMode=>{
  try{
   await storage('readonly');
   showGuidedTemplates({startMode,websites:await readWebsiteTemplates(db),
    onBlank:async options=>{
     try{if(!await blank(options))return;if(options.guide)guidedCreation?.start(undefined,undefined,true,true);if(options.styleFirst)await openPreparedStyleBoard?.();}
     catch(error){onError(error);}
    },
    onChoose:async(layout,palette,options)=>{
    try{if(!await blank({...options,layout,palette,structure:!options.example}))return;if(options.guide)guidedCreation?.startSiteFromLayout({}, {direct:true});if(options.styleFirst)await openPreparedStyleBoard?.();}
    catch(error){onError(error);}
   },onWebsite:async (id,options)=>{
    if(switching)return;
    switching=true;
    try{
     const record=await readRecord('site-template:'+id);
     if(!record?.project)throw Error('网站模板已不存在');
     const copy=structuredClone(record.project);copy.id=crypto.randomUUID();copy.name=options.name||record.name;
     delete copy.m1ImportedFrom;delete copy.editorGuide;delete copy.editorCreation;
     copy.runScripts=false;
     validateSource(copy);
     if(project&&!await save())return;
     await release();project=copy;history=[];redo=[];authorityToken=null;revision++;
     if(await save()){workbench();if(options.styleFirst)await openPreparedStyleBoard?.();if(options.guide)guidedCreation?.startSiteFromLayout(record.diy);}
    }catch(error){onError(error);}finally{switching=false;}
   }});
  }catch(error){onError(error);}
 };
 templateStart.onclick=()=>showHomeNew('layout');
 guidedStart.onclick=()=>startGuided();
 const open=async()=>{
  if(!await saveCanvas())return;
  if(project){dialog.showModal();workbench();return;}
  let saved;try{saved=await storage('readonly');}catch(e){onError(e);}
  dialog.classList.remove('source-full');dialog.innerHTML=`<h2>打开一个网页</h2><p>文件夹保留完整目录与资源；单个 HTML 适合自包含页面；粘贴适合从别处复制来的源码。</p><p>导入后直接拖动、缩放、旋转和编组网页对象，在同一画布添加文字、形状及 SVG。可信项目可开启原站脚本以生成动态内容。</p><button id="source-open-folder">选择网站文件夹</button><button id="source-open-file">导入单个 HTML 文件</button><button id="source-open-paste">粘贴 HTML 源码</button><button id="source-create-blank">新建空白文档</button><div id="source-saved-list"></div>${saved?'<button id="source-resume">恢复上次原网页项目</button>':''}<button id="source-close">取消</button><p>需要使用“启动编辑器.bat”运行本地服务。项目独立保存在此浏览器，可下载项目备份继续编辑。</p>`;
  const openM1=document.createElement('button');openM1.type='button';openM1.id='source-open-m1';openM1.textContent='打开工程 ZIP（新副本）';$('#source-open-paste').after(openM1);openM1.onclick=()=>m1ZipInput.click();
  $('#source-open-folder').onclick=()=>folder.click();$('#source-open-file').onclick=()=>singleFile.click();$('#source-open-paste').onclick=()=>{pasteDialog.querySelector('#source-paste-text').value='';pasteDialog.showModal();};$('#source-create-blank').onclick=blank;try{const all=await readRecord('projects')||{};for(const [id,meta]of Object.entries(all)){const button=document.createElement('button');button.textContent=meta.name;button.onclick=async()=>{try{project=validateSource(await readRecord('project:'+id));await restoreJournal();workbench();}catch(e){onError(e);}};$('#source-saved-list').append(button);}}catch{}$('#source-close').onclick=()=>dialog.close();if(saved)$('#source-resume').onclick=async()=>{try{project=validateSource(saved);await restoreJournal();workbench();}catch(e){onError(e);}};dialog.showModal();
 };
 open.showHome=async()=>{
  if(!await saveCanvas())return;
  try{const saved=await storage('readonly');if(saved){project=validateSource(saved);await restoreJournal();}}catch(error){onError(error);}
  if(dialog.open)dialog.close();
  home.hidden=false;
  home.querySelector('#home-resume').hidden=!project;
  await refreshM6Recent();
 };
 open.start=async()=>{if(!await saveCanvas())return;let saved;try{saved=await storage('readonly');if(saved)project=validateSource(saved);}catch(error){onError(error);}if(project){await restoreJournal();if(!dialog.open)dialog.showModal();workbench();}else await blank();};open.newDocument=async()=>{if(await saveCanvas())await blank();};return open;
}
