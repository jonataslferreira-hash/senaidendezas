import {test,expect} from '@playwright/test';
import {mockAccounts} from './auth-fixture.js';
import {Y,writeLesson,encode,decode,readLesson} from '../../src/collaboration-core.js';
import {newLesson} from '../../src/lessons.js';
import {canvasFromSlide} from '../../src/canvas-data.js';
import {decodeRealtime} from './realtime-fixture.js';
import {unpackLesson} from '../../src/file-codec.js';

test('sair de um slide compartilhado mostra o salvamento pendente e retorna após persistir',async({page})=>{
 const users=await mockAccounts(page),group='31313131-3131-4131-8131-313131313131',id='42424242-4242-4242-8242-424242424242',revision='53535353-5353-4353-8353-535353535353',remoteRevision='64646464-6464-4464-8464-646464646464';
 const lesson=newLesson(),doc=new Y.Doc();lesson.slides=lesson.slides.map(canvasFromSlide);writeLesson(doc,lesson);
 let row={id,group_id:group,revision,version:1,title:lesson.title};let publishAttempts=0,publishPending=false,releasePublish;const delayedPublish=new Promise(resolve=>releasePublish=resolve);
 await page.route('https://qkpgiwjsqtocvjmqinii.supabase.co/rest/v1/**',async route=>{
  const request=route.request(),url=new URL(request.url()),name=url.pathname.split('/').pop();
  if(name==='sl_group_documents')return route.fulfill({json:url.searchParams.has('id')?row:[row]});
  if(name==='sl_groups')return route.fulfill({json:[{id:group,owner_id:users[1].id}]});
  if(name==='sl_collaborators')return route.fulfill({json:[{user_id:users[0].id,display_name:'Ana',role:'editor'}]});
  if(name==='sl_person_profile')return route.fulfill({json:[]});
  if(name==='sl_publish_group_doc'){
   publishAttempts++;publishPending=true;await delayedPublish;const args=request.postDataJSON();
   if(publishAttempts===1){files.set(`/groups/${group}/${remoteRevision}`,Buffer.from(JSON.stringify({format:'sl-yjs-v1',state:encode(Y.encodeStateAsUpdate(doc))})));row={...row,revision:remoteRevision,version:row.version+1};return route.fulfill({status:409,json:{code:'40001',message:'Versão mudou'}});}
   if(args.p_expected_version!==row.version)return route.fulfill({status:409,json:{code:'40001',message:'Versão mudou'}});
   row={...row,revision:args.p_revision,title:args.p_title,version:row.version+1};return route.fulfill({json:row});
  }
  return route.fulfill({json:null});
 });
 const files=new Map([[`/groups/${group}/${revision}`,Buffer.from(JSON.stringify({format:'sl-yjs-v1',state:encode(Y.encodeStateAsUpdate(doc))}))]]);
 await page.route('https://storage-lab-files.lagujf.workers.dev/**',async route=>{
  const request=route.request(),path=new URL(request.url()).pathname;
  if(request.method()==='PUT'){files.set(path,request.postDataBuffer());return route.fulfill({json:{ok:true}});}
  if(request.method()==='DELETE'){files.delete(path);return route.fulfill({json:{ok:true}});}
  const file=files.get(path);return file?route.fulfill({body:file,contentType:'application/octet-stream'}):route.fulfill({status:404,json:{error:'not_found'}});
 });
 await page.routeWebSocket('wss://qkpgiwjsqtocvjmqinii.supabase.co/**',ws=>ws.onMessage(raw=>{
  const [joinRef,ref,topic,event,payload]=decodeRealtime(raw);
  ws.send(JSON.stringify([joinRef,ref,topic,'phx_reply',{status:'ok',response:{postgres_changes:(payload?.config?.postgres_changes||[]).map((filter,index)=>({...filter,id:index}))}}]));
  if(event==='phx_join')ws.send(JSON.stringify([null,null,topic,'presence_state',{}]));
 }));
 await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));
 try{
  await page.goto('/?page=editor&collab='+id);
  const text=page.getByLabel('Texto do elemento',{exact:true});await expect(text).toBeVisible();await text.fill('Texto salvo antes de sair');await expect(page.locator('.save-state')).toContainText('Alterações por salvar');
  await page.getByRole('button',{name:'Voltar',exact:true}).click();await expect.poll(()=>publishPending).toBe(true);
  const progress=page.locator('[data-group-opening-dialog]');await expect(progress).toHaveJSProperty('open',true);await expect(progress).toContainText('Salvando antes de sair');await expect(page.locator('.studio-editor')).toBeVisible();
  releasePublish();await expect(page.locator('.studio-library')).toBeVisible();expect(row.version).toBe(3);expect(publishAttempts).toBe(2);await expect(progress).toHaveCount(0);
  const packed=await unpackLesson(new Blob([files.get(`/groups/${group}/${row.revision}`)])),saved=new Y.Doc();Y.applyUpdate(saved,decode(packed.state));expect(readLesson(saved).slides[0].elements.some(element=>element.text==='Texto salvo antes de sair')).toBe(true);saved.destroy();
 }finally{releasePublish();doc.destroy();}
});
