import {sourcePages,validateSource} from './source-project.js';

export const websiteDIYTopics=Object.freeze({
 theme:'颜色与字体',appearance:'外观',components:'共用组件',responsive:'不同屏幕',interaction:'交互',delivery:'交付'
});

export async function readWebsiteTemplates(db){
 return new Promise((resolve,reject)=>{
  const request=db.transaction('draft','readonly').objectStore('draft').get('site-templates');
  request.onsuccess=()=>resolve(Array.isArray(request.result)?request.result:[]);
  request.onerror=()=>reject(request.error);
 });
}

export async function saveWebsiteTemplate(db,project,name,diy){
 const title=String(name).trim();
 if(!title||title.length>70)throw Error('请填写 1–70 字的模板名称');
 const snapshot=validateSource(structuredClone(project)),id=crypto.randomUUID();
 const details=Object.fromEntries(Object.keys(websiteDIYTopics).flatMap(key=>{
  const value=String(diy[key]??'').trim();
  return value?[ [key,value.slice(0,260)] ]:[];
 }));
 const meta={id,name:title,pages:sourcePages(snapshot).length,steps:Object.keys(details).length};
 await new Promise((resolve,reject)=>{
  const tx=db.transaction('draft','readwrite'),store=tx.objectStore('draft');
  tx.oncomplete=()=>resolve();tx.onabort=tx.onerror=()=>reject(tx.error||Error('本机存储失败'));
  const request=store.get('site-templates');
  request.onsuccess=()=>{
   const previous=Array.isArray(request.result)?request.result:[];
   if(previous.length>=30){tx.abort();return;}
   store.add({name:title,project:snapshot,diy:details},'site-template:'+id);
   store.put([meta,...previous],'site-templates');
  };
 });
}

export function openWebsiteTemplateSave(initialName,onSave){
 const dialog=document.createElement('dialog');
 dialog.className='creation-region-review website-template-save';
 dialog.setAttribute('aria-labelledby','website-template-save-heading');
 dialog.innerHTML='<form><h2 id="website-template-save-heading">保存为网站模板</h2><label>模板名称<input name="name" maxlength="70" required></label><details><summary>给使用者的创作指引</summary><div></div></details><p role="status"></p><footer><button type="button" data-cancel>取消</button><button type="submit">保存副本</button></footer></form>';
 const form=dialog.querySelector('form'),submit=form.querySelector('[type=submit]');
 form.elements.name.value=initialName.slice(0,70);
 for(const [key,title] of Object.entries(websiteDIYTopics)){
  const label=document.createElement('label'),field=document.createElement('textarea');
  label.textContent=title;field.name=key;field.rows=2;field.maxLength=260;
  label.append(field);dialog.querySelector('details>div').append(label);
 }
 form.querySelector('[data-cancel]').onclick=()=>dialog.close();
 form.onsubmit=async event=>{
  event.preventDefault();if(submit.disabled)return;submit.disabled=true;
  const data=Object.fromEntries(new FormData(form));
  try{await onSave(data.name,data);dialog.close();}
  catch(error){form.querySelector('[role=status]').textContent=error.message;submit.disabled=false;}
 };
 dialog.addEventListener('cancel',event=>{if(submit.disabled)event.preventDefault();});
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 document.body.append(dialog);dialog.showModal();form.elements.name.focus();
}
