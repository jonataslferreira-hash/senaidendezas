// Cache opcional e limitado: apenas metadados da lista e miniaturas, nunca tokens.
const LIST_PREFIX = 'sl-cloud-list-v1:';
const MAX_ITEMS = 500, MAX_LIST_CHARS = 200000, MAX_AGE = 30 * 86400000;
const MAX_COVERS = 48, MAX_COVER_BYTES = 50000;
const validUid = uid => typeof uid === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(uid);
function listItem(item, uid) {
  if (!item || typeof item.path !== 'string' || !validUid(uid)) return null;
  const r2 = /^r2:[a-zA-Z0-9_-]{1,100}$/.test(item.path);
  const stored = item.path.startsWith(uid + '/lessons/') && /^[a-zA-Z0-9_-]+\/lessons\/[a-zA-Z0-9_-]{1,100}\.json(?:\.gz)?$/.test(item.path);
  if (!r2 && !stored) return null;
  return { path:item.path, id:typeof item.id === 'string' ? item.id.slice(0,100) : '', title:typeof item.title === 'string' ? item.title.slice(0,140) : 'Aula sem título', bytes:Number.isFinite(Number(item.bytes)) ? Math.max(0,Number(item.bytes)) : 0, updatedAt:typeof item.updatedAt === 'string' || typeof item.updatedAt === 'number' ? item.updatedAt : '', generatedByAI: Boolean(item.generatedByAI) };
}
export function readCloudListCache(uid, storage, now = Date.now()) {
  if (!validUid(uid)) return null;
  try {
    storage ??= globalThis.localStorage;
    const raw=storage?.getItem(LIST_PREFIX+uid); if(!raw || raw.length>MAX_LIST_CHARS)return null;
    const data=JSON.parse(raw);if(!Array.isArray(data.items)||!Number.isFinite(data.savedAt)||data.savedAt>now||now-data.savedAt>MAX_AGE)return null;
    return {items:data.items.slice(0,MAX_ITEMS).map(item=>listItem(item,uid)).filter(Boolean),savedAt:data.savedAt};
  } catch { return null; }
}
export function writeCloudListCache(uid, items, storage, now = Date.now()) {
  if(!validUid(uid)||!Array.isArray(items))return false;
  try { storage ??= globalThis.localStorage; const clean=items.slice(0,MAX_ITEMS).map(item=>listItem(item,uid)).filter(Boolean), value=JSON.stringify({savedAt:now,items:clean}); if(value.length>MAX_LIST_CHARS)return false; storage?.setItem(LIST_PREFIX+uid,value);return Boolean(storage); } catch {return false;}
}
export function clearCloudListCache(uid, storage) {
  if(!validUid(uid))return;
  try { storage ??= globalThis.localStorage; storage?.removeItem(LIST_PREFIX+uid); } catch {/* Cache opcional. */}
}
export function createTaskPool(limit=3) {
  let running=0;const queue=[];
  const next=()=>{while(running<limit&&queue.length){const {fn,resolve,reject}=queue.shift();running++;Promise.resolve().then(fn).then(resolve,reject).finally(()=>{running--;next();});}};
  return {run(fn){return new Promise((resolve,reject)=>{queue.push({fn,resolve,reject});next();});}};
}
const coverKey=(uid,item)=>validUid(uid)&&item?.updatedAt ? JSON.stringify([uid,item.path,item.updatedAt]) : '';
let coverDb;
function openCoverDb(){
  if(typeof indexedDB==='undefined')return Promise.reject(Error('IndexedDB indisponível'));
  if(!coverDb)coverDb=new Promise((resolve,reject)=>{const request=indexedDB.open('sl-cloud-covers-v1',1);request.onupgradeneeded=()=>request.result.createObjectStore('covers',{keyPath:'key'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);request.onblocked=()=>reject(Error('IndexedDB bloqueado'));}).catch(error=>{coverDb=null;throw error;});
  return coverDb;
}
export async function readCachedCover(uid,item){
  const key=coverKey(uid,item);if(!key)return null;
  try{const db=await openCoverDb();return await new Promise((resolve,reject)=>{const r=db.transaction('covers').objectStore('covers').get(key);r.onsuccess=()=>resolve(r.result?.blob||null);r.onerror=()=>reject(r.error);});}catch{return null;}
}
export async function writeCachedCover(uid,item,blob){
  const key=coverKey(uid,item);if(!key||!(blob instanceof Blob)||!blob.type.startsWith('image/')||blob.size>MAX_COVER_BYTES)return;
  try{const db=await openCoverDb();await new Promise((resolve,reject)=>{const tx=db.transaction('covers','readwrite'),store=tx.objectStore('covers'),r=store.getAll();r.onsuccess=()=>{const rows=r.result.filter(row=>row.key!==key).sort((a,b)=>a.savedAt-b.savedAt);while(rows.length>=MAX_COVERS)store.delete(rows.shift().key);store.put({key,blob,savedAt:Date.now()});};tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error);});}catch{/* Se o cache falhar, a nuvem continua funcionando. */}
}
