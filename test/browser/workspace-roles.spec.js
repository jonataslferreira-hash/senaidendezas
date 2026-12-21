import {test,expect} from '@playwright/test';
import {mockAccounts,ids} from './auth-fixture.js';
import {Y,writeLesson,encode} from '../../src/collaboration-core.js';
import {newLesson} from '../../src/lessons.js';
import {canvasFromSlide} from '../../src/canvas-data.js';
import {decodeRealtime} from './realtime-fixture.js';
test('convite aparece no chat, abre como leitor e mostra colaboradores com permissões e fotos',async({page})=>{
 const users=await mockAccounts(page);users[0].user_metadata.avatar_path='r2:avatar';
 const group='33333333-3333-4333-8333-333333333333',id='44444444-4444-4444-8444-444444444444',revision='55555555-5555-4555-8555-555555555555',token='66666666-6666-4666-8666-666666666666';
 const row={id,group_id:group,revision,version:1,title:'Equipe'},lesson=newLesson(),doc=new Y.Doc();lesson.slides=lesson.slides.map(canvasFromSlide);writeLesson(doc,lesson);const presenceState={[ids[0]]:{metas:[{phx_ref:'presence-ana',uid:ids[0],name:'Ana',editing:false,slideId:lesson.slides[0].id}]},[ids[1]]:{metas:[{phx_ref:'presence-bia',uid:ids[1],name:'Bia',editing:true,slideId:lesson.slides[0].id}]}};let accepted=false,acceptancePending=false,releaseAcceptance,releaseSnapshot,releaseMembers;const delayedAcceptance=new Promise(resolve=>releaseAcceptance=resolve),delayedSnapshot=new Promise(resolve=>releaseSnapshot=resolve),delayedMembers=new Promise(resolve=>releaseMembers=resolve);let snapshotPending=false,membersDelayed=false;
 const members=[{user_id:ids[0],display_name:'Ana',role:'viewer'},{user_id:ids[1],display_name:'Bia',role:'owner'}];
 await page.route('https://qkpgiwjsqtocvjmqinii.supabase.co/rest/v1/**',async route=>{const url=new URL(route.request().url()),name=url.pathname.split('/').pop();let data=[];
  if(name==='sl_my_invites')data=accepted?[]:[{token,document_id:id,title:'Equipe',inviter_name:'Bia',role:'viewer'}];
  if(name==='sl_chat_badge')data=accepted?0:1;
  if(name==='sl_accept_invite'){expect(route.request().postDataJSON().p_token).toBe(token);acceptancePending=true;await delayedAcceptance;accepted=true;data=row;}
  if(name==='sl_group_documents')data=url.searchParams.has('id')?row:accepted?[row]:[];
  if(name==='sl_groups')data=accepted?[{id:group,owner_id:ids[1]}]:[];
  if(name==='sl_collaborators'){if(!membersDelayed){membersDelayed=true;await delayedMembers;}data=members;}
  if(name==='sl_person_profile')data=[{display_name:'Bia',avatar_path:'r2:avatar',theme:'rose',ui_style:'glass'}];
  return route.fulfill({json:data});
 });
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
 await page.route('https://storage-lab-files.lagujf.workers.dev/**',async route=>{if(new URL(route.request().url()).pathname.endsWith(revision)){snapshotPending=true;await delayedSnapshot;return route.fulfill({json:{format:'sl-yjs-v1',state:encode(Y.encodeStateAsUpdate(doc))}});}return route.fulfill({contentType:'image/png',body:png});});
 await page.routeWebSocket('wss://qkpgiwjsqtocvjmqinii.supabase.co/**',ws=>ws.onMessage(raw=>{const [j,r,t,e,p]=decodeRealtime(raw);ws.send(JSON.stringify([j,r,t,'phx_reply',{status:'ok',response:{postgres_changes:(p?.config?.postgres_changes||[]).map((f,i)=>({...f,id:i}))}}]));if(e==='phx_join')ws.send(JSON.stringify([null,null,t,'presence_state',presenceState]));}));
 await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');await expect(page.locator('[data-chat-badge]').first()).toHaveText('1');await page.locator('[data-social-action=open]').first().click();await expect(page.locator('.chat-invites')).toContainText('Bia convidou você');await page.getByRole('button',{name:'Aceitar e abrir aula'}).click();
 await expect(page.locator('.chat-status')).toContainText('Aceitando o convite e preparando a aula');await expect(page.locator('[data-social-action="accept-invite"]')).toBeDisabled();await expect.poll(()=>acceptancePending).toBe(true);releaseAcceptance();
 await expect.poll(()=>snapshotPending).toBe(true);await expect(page.locator('.group-opening-overlay')).toContainText('Carregando slides e conectando o compartilhamento');releaseSnapshot();
 await expect.poll(()=>membersDelayed).toBe(true);await expect(page.locator('.slide-designer')).toBeVisible();expect(accepted).toBe(true);await expect(page.locator('.designer-workspace')).toHaveJSProperty('inert',true);await expect(page.locator('[data-account-profile] img')).toBeVisible();await expect(page.locator('.group-opening-overlay')).toHaveCount(0);
 await page.mouse.move(0,0);const anaAvatar=page.locator('.editor-group-presence .collaborator-avatars > span[aria-label^="Ana"]'),biaAvatar=page.locator('.editor-group-presence .collaborator-avatars > span[aria-label^="Bia"]');await expect(anaAvatar).toHaveAttribute('data-inside-slide','true');await expect(anaAvatar).toHaveCSS('border-top-color','rgb(40, 191, 105)');await expect(biaAvatar).toHaveAttribute('data-editing','true');await expect(biaAvatar).toHaveCSS('border-top-color','rgb(242, 184, 61)');expect(await biaAvatar.evaluate(node=>getComputedStyle(node,'::after').content)).toBe('none');releaseMembers();
 await page.locator('.editor-sharing > summary').last().click();await page.getByRole('button',{name:'Colaborar',exact:true}).click();await expect(page.getByLabel('Permissão de Ana')).toHaveValue('viewer');await expect(page.getByLabel('Permissão de Ana')).toBeDisabled();await expect(page.locator('.collaborator-list [data-person="'+ids[1]+'"] img')).toBeVisible();
 await page.screenshot({path:'test-results/collaborator-roles.png',animations:'disabled'});doc.destroy();
});

test('link direto de convite mostra feedback durante a validação e abertura da aula',async({page})=>{
 const users=await mockAccounts(page),group='77777777-7777-4777-8777-777777777777',id='88888888-8888-4888-8888-888888888888',revision='99999999-9999-4999-8999-999999999999',token='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';users[0].user_metadata.avatar_path='r2:avatar';
 const row={id,group_id:group,revision,version:1,title:'Aula pelo convite'},lesson=newLesson(),doc=new Y.Doc();lesson.slides=lesson.slides.map(canvasFromSlide);writeLesson(doc,lesson);let releaseAcceptance,releaseSnapshot,acceptancePending=false,snapshotPending=false,accepted=false;const acceptance=new Promise(resolve=>releaseAcceptance=resolve),snapshot=new Promise(resolve=>releaseSnapshot=resolve);
 await page.route('https://qkpgiwjsqtocvjmqinii.supabase.co/rest/v1/**',async route=>{const url=new URL(route.request().url()),name=url.pathname.split('/').pop();if(name==='sl_accept_invite'){acceptancePending=true;await acceptance;accepted=true;return route.fulfill({json:row});}if(name==='sl_group_documents')return route.fulfill({json:accepted?[row]:[]});if(name==='sl_groups')return route.fulfill({json:accepted?[{id:group,owner_id:users[1]?.id}]:[]});if(name==='sl_collaborators')return route.fulfill({json:[]});return route.fulfill({json:[]});});
 await page.route('https://storage-lab-files.lagujf.workers.dev/**',async route=>{if(new URL(route.request().url()).pathname.endsWith(revision)){snapshotPending=true;await snapshot;return route.fulfill({json:{format:'sl-yjs-v1',state:encode(Y.encodeStateAsUpdate(doc))}});}return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aX8AAAAASUVORK5CYII=','base64')});});
 await page.routeWebSocket('wss://qkpgiwjsqtocvjmqinii.supabase.co/**',ws=>ws.onMessage(raw=>{const [j,r,t,e,p]=decodeRealtime(raw);ws.send(JSON.stringify([j,r,t,'phx_reply',{status:'ok',response:{postgres_changes:(p?.config?.postgres_changes||[]).map((f,i)=>({...f,id:i}))}}]));if(e==='phx_join')ws.send(JSON.stringify([null,null,t,'presence_state',{}]));}));
 try{
  await page.goto('/?invite='+token);await expect(page.locator('.group-opening-overlay')).toContainText('Aceitando o convite e preparando a aula');await expect.poll(()=>acceptancePending).toBe(true);releaseAcceptance();
  await expect.poll(()=>snapshotPending).toBe(true);await expect(page.locator('.group-opening-overlay')).toContainText('Carregando slides e conectando o compartilhamento');releaseSnapshot();
  await expect(page.locator('.slide-designer')).toBeVisible();expect(accepted).toBe(true);await expect(page.locator('.group-opening-overlay')).toHaveCount(0);
 }finally{releaseAcceptance();releaseSnapshot();doc.destroy();}
});
