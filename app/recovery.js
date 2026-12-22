
'use strict';
// Recovery lives alongside, but not among, the string-keyed official projects.
// Keep DB v1 and the existing keyPath. A draft wrapper is not an importable WCP.
const legacyRecoveryKinds=['webcraft-recovery-frame-axis-v1','webcraft-recovery-public-layout-v1','webcraft-recovery-stack-gap-v1','webcraft-recovery-v1'],recoveryKind='webcraft-recovery-linked-frame-axis-v1',figureRecoveryKind='webcraft-recovery-figure-slot-v1',recoveryOne=12*1024*1024,recoveryLarge=20*1024*1024,recoveryTotal=24*1024*1024,recoveryCount=6;
let recoverySession=null,recoveryRows=[],recoveryQueue=Promise.resolve();
const recoveryKeys=(kind=recoveryKind)=>IDBKeyRange.bound([kind],[kind,[]],false,true);
function allRecoveryRows(s,done){const kinds=[figureRecoveryKind,recoveryKind,...legacyRecoveryKinds], rows=[];function read(i){if(i===kinds.length){done(rows);return}recoveryRead(s.getAll(recoveryKeys(kinds[i])),a=>{rows.push(...a);read(i+1)})}read(0)}
function queueRecovery(task){const next=recoveryQueue.catch(()=>{}).then(task);recoveryQueue=next;return next}
async function recoveryStore(mode,operation){
 const b=await db();
 return new Promise((ok,no)=>{
  const t=b.transaction('docs',mode),s=t.objectStore('docs');let result;
  t.oncomplete=()=>{b.close();ok(result)};
  t.onabort=()=>{b.close();no(t.error||new Error('本机事务未完成'))};
  operation(s,v=>{result=v})
 })
}
const recoveryRead=(request,fn)=>{request.onsuccess=()=>fn(request.result)};
const currentRecovery=()=>doc&&recoverySession?.project===doc.id?recoverySession:null;
function beginRecovery(project,claimed){
 if(recoverySession?.timer)clearTimeout(recoverySession.timer);
 recoverySession={project:project.id,key:claimed?.id||[hasFigureSlotSchema(project)?figureRecoveryKind:recoveryKind,project.id],owner:claimed?.owner||id(),
  savedTime:project.time??null,token:claimed?.token||null,seen:0,through:0,confirmed:0,error:false,conflict:false,closed:false,timer:0};
}
function recoveryLabel(){
 const s=currentRecovery();if(!dirty||!s)return '';
 if(s.error)return s.token&&!s.conflict?'未保存 · 可恢复较早版本':'未保存 · 未能留下恢复副本';
 return s.token&&s.confirmed===s.seen?'未保存 · 有恢复副本':''
}
function recordRecovery(before){
 const s=currentRecovery();if(!s||s.closed||bench||partEdit||preview||doc.template||!dirty)return;
 if(hasProtectedVisualSchema(doc))try{validate(doc)}catch{clearTimeout(s.timer);s.error=true;updateStatus();return};const payload=JSON.stringify(doc);if(hasFigureSlotSchema(doc)&&s.key[0]!==figureRecoveryKind){s.key=[figureRecoveryKind,s.project];s.token=null;s.confirmed=0}if(before&&payload===JSON.stringify(before.doc))return;
 const seq=++s.seen;clearTimeout(s.timer);
 const shot={seq,payload,bytes:new Blob([payload]).size,name:doc.name,updated:Date.now()};
 if(shot.bytes>recoveryLarge){s.error=true;updateStatus();return}
 s.timer=setTimeout(()=>queueRecovery(()=>writeRecovery(s,shot)).catch(()=>{
  if(!s.closed&&s.seen===seq){s.error=true;if(currentRecovery()===s)updateStatus()}
 }),550)
}
async function writeRecovery(s,shot){
 if(s.closed||shot.seq<=s.through||shot.seq<=s.confirmed)return false;
 if(shot.bytes>recoveryLarge)throw Error('恢复副本超过本机大小上限');
 const record={id:s.key,owner:s.owner,token:id(),...shot};
 const result=await recoveryStore('readwrite',(store,done)=>{
  recoveryRead(store.get(s.key),old=>{
   // A claimed writer can never recreate a row another window cleared or took over.
   if(s.token?old?.owner!==s.owner||old.token!==s.token:!!old){done('conflict');return}
   if(old&&old.seq>=shot.seq){done(false);return}
   recoveryRead(store.get(s.project),saved=>{
    if((saved?.time??null)!==s.savedTime){done('conflict');return}
    allRecoveryRows(store,rows=>{
     // Exclude only this exact, already-owned row. All other drafts keep their
     // slots and bytes, including when a larger snapshot cannot be admitted.
     const kept=old?rows.filter(r=>indexedDB.cmp(r.id,old.id)!==0):rows;
     const size=r=>Number.isInteger(r.bytes)&&r.bytes>=0?r.bytes:recoveryTotal;
     const sum=kept.reduce((n,r)=>n+size(r),0);
     // A single large snapshot may use available headroom in the same budget.
     if(kept.length+1>recoveryCount||sum+shot.bytes>recoveryTotal||shot.bytes>recoveryOne&&kept.some(r=>size(r)>recoveryOne)){done(false);return}
     store.put(record);done(true)
    })
   })
  })
 });
 if(result===true){s.token=record.token;s.confirmed=shot.seq;s.conflict=false}
 else if(result==='conflict')s.conflict=true;
 if(s.seen===shot.seq&&!s.closed){s.error=result!==true;if(currentRecovery()===s)updateStatus()}
 return result===true
}
function saveWithRecovery(next){
 const s=currentRecovery();
 if(!s)return storage('put',next);
 const seq=s.seen;
 return queueRecovery(async()=>{
  const removed=await recoveryStore('readwrite',(store,done)=>{
   recoveryRead(store.get(s.key),row=>{
    store.put(next);
    const own=!!s.token&&row?.owner===s.owner&&row.token===s.token&&row.seq<=seq;
    if(own)store.delete(s.key);done(own)
   })
  });
  s.through=Math.max(s.through,seq);s.savedTime=next.time;
  if(removed){s.token=null;s.confirmed=0}
  if(s.seen===seq)s.error=false;
 })
}
async function discardCurrentRecovery(){
 const s=currentRecovery();if(!s)return true;
 s.closed=true;clearTimeout(s.timer);
 try{
  await queueRecovery(()=>recoveryStore('readwrite',(store,done)=>{
   recoveryRead(store.get(s.key),row=>{if(s.token&&row?.owner===s.owner&&row.token===s.token)store.delete(s.key);done(true)})
  }));
  return true
 }catch{s.closed=false;notice('无法清除恢复副本，仍留在工程中');return false}
}
const recoveryProject=row=>validate(JSON.parse(row.payload));
async function listRecovery(){
 const records=await recoveryStore('readonly',(store,done)=>allRecoveryRows(store,done));
 const rows=records.filter(r=>typeof r?.payload==='string'&&typeof r.token==='string'&&Number.isFinite(r.updated)).sort((a,b)=>b.updated-a.updated);
 const existing=new Set(records.map(row=>JSON.stringify(row.id)));
 const available=rows.filter(row=>{
  // Only count projects the existing recovery action could take as of this read.
  // Keep every legacy/listed row on the shelf so the author can still discard it.
  try{
   const w=recoveryProject(row);if(w.id!==row.id[1])return false;
   const kind=hasFigureSlotSchema(w)?figureRecoveryKind:recoveryKind;
   return row.id[0]===kind||!existing.has(JSON.stringify([kind,row.id[1]]));
  }catch{return false}
 }).length;
 return {rows,available}
}
function recoveryShelf(){
 if(!recoveryRows.length)return '';
 return '<section class="localRecovery" aria-label="未保存的恢复副本"><h3>未保存的恢复副本</h3>'+
 recoveryRows.map((r,i)=>'<div class="recoveryRow"><div><strong>'+esc(r.name||'未命名网页')+'</strong><small>'+esc(new Date(r.updated).toLocaleString('zh-CN'))+' · 只留在此浏览器</small></div>'+
 B('recoveryOpen:'+i,'','恢复未保存副本','outline')+B('recoveryDiscard:'+i,'','丢弃','quiet')+'</div>').join('')+'</section>'
}
let recoveryHomeAction=false;
async function useRecovery(i,discard=false){
 if(doc||recoveryHomeAction)return;
 const row=recoveryRows[i];if(!row)return;
 recoveryHomeAction=true;
 try{
  const w=discard?null:recoveryProject(row);
  const changed=await queueRecovery(()=>recoveryStore('readwrite',(store,done)=>{
   recoveryRead(store.get(row.id),latest=>{
    // Do not open or erase a version this person didn't select.
    if(latest?.token!==row.token){done(null);return}
    if(discard){store.delete(row.id);done(true);return}
    const kind=hasFigureSlotSchema(w)?figureRecoveryKind:recoveryKind;
    const claimed={...latest,id:[kind,latest.id[1]],owner:id(),token:id(),seq:0};
    if(latest.id[0]===kind){store.put(claimed);done(claimed);return}
    // Upgrade an old draft only when the author explicitly opens it. Keep
    // its token fence and do not consume it if a newer draft owns the slot.
    recoveryRead(store.get(claimed.id),other=>{
     if(other){done(null);return}
     store.put(claimed);store.delete(latest.id);done(claimed)
    })
   })
  }));
  if(!changed){notice('恢复副本已更新，请重新选择');await home('mine');return}
  if(discard){await home('mine');return}
  if(!doc)launch(w,0,false,false,false,true,changed)
 }catch{notice('无法处理恢复副本，原工程和正式存档未改动')}
 finally{recoveryHomeAction=false}
}
function confirmRecoveryDiscard(i){
 if(doc||!recoveryRows[i]||recoveryHomeAction)return;
 dialog(dialogHead('丢弃未保存副本？')+'<p>之前保存的项目和原文件不会改变。</p><footer>'+B('cancel','','取消')+B('recoveryDiscardYes:'+i,'','丢弃副本','primary')+'</footer>')
}
