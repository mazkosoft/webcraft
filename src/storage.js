let dbPromise;
function database(){return dbPromise??=new Promise((resolve,reject)=>{const req=indexedDB.open('homepage-studio',1);req.onupgradeneeded=()=>{req.result.createObjectStore('projects',{keyPath:'id'});req.result.createObjectStore('settings');};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function transaction(store,mode,action){const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction(store,mode);let result;const req=action(tx.objectStore(store));req.onsuccess=()=>{result=req.result;};tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('保存被中断'));});}
let queue=Promise.resolve();
export function saveProject(project,history=null){
 const snapshot=structuredClone(project),journal=history?structuredClone(history):null;
 // A single transaction prevents an "active project" pointer from changing
 // without the corresponding document and undo journal being stored.
 const task=queue.catch(()=>{}).then(async()=>{
  const db=await database();await new Promise((resolve,reject)=>{
   const tx=db.transaction(['projects','settings'],'readwrite');
   tx.objectStore('projects').put(snapshot);
   const settings=tx.objectStore('settings');settings.put(snapshot.id,'active');
   if(journal)settings.put(journal,'freeform-history:'+snapshot.id);
   else settings.delete('freeform-history:'+snapshot.id);
   tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('保存被中断'));
  });
 });queue=task;return task;
}
export const loadProjectHistory=id=>transaction('settings','readonly',s=>s.get('freeform-history:'+id));
export const listProjects=()=>transaction('projects','readonly',s=>s.getAll());
export async function deleteProject(id){const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction(['projects','settings'],'readwrite');tx.objectStore('projects').delete(id);tx.objectStore('settings').delete('freeform-history:'+id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
export async function loadActive(){const id=await transaction('settings','readonly',s=>s.get('active'));return id?transaction('projects','readonly',s=>s.get(id)):null;}
