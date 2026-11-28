async function createProject(page){await page.locator('.create-half').click();await page.getByLabel('Título da aula',{exact:true}).fill('Minha nova aula');await page.getByRole('button',{name:'Criar apresentação',exact:true}).click();}
import {test,expect} from '@playwright/test';
import {newLesson,newSlide,validateLesson} from '../../src/lessons.js';
import {canvasFromSlide} from '../../src/canvas-data.js';
import {unpackLesson} from '../../src/codec-core.js';
import {compressJSONText} from '../../src/codec-core.js';
const token='11111111-1111-4111-8111-111111111111';
test.beforeEach(async({page})=>page.addInitScript(()=>localStorage.setItem('sl-tour','done')));
test('cópia portátil abre sem servidor e sem login',async({page})=>{
  const lesson=newLesson();lesson.slides[0].title='Aula portátil';lesson.slides=lesson.slides.map(canvasFromSlide);
  const packed=await compressJSONText(JSON.stringify(validateLesson(lesson))),encoded=Buffer.from(packed.buffer).toString('base64url');
  let calls=0;await page.route('https://storage-lab-files.lagujf.workers.dev/**',route=>{calls++;return route.abort();});
  await page.goto('/?presentation=portable#deck='+encoded);
  await expect(page.locator('#app')).toHaveAttribute('data-read-only','true');await expect(page.locator('.document-stage')).toContainText('Aula portátil');expect(calls).toBe(0);
});
test('link abre apresentação sem login, não mostra edição e reúne os controles na linha dos slides',async({page})=>{
  const lesson=newLesson();lesson.slides.push(newSlide());lesson.slides[0].title='Primeiro slide';lesson.slides[1].title='Segundo slide';lesson.slides=lesson.slides.map(canvasFromSlide);let authorization;
  await page.route('https://storage-lab-files.lagujf.workers.dev/presentations/'+token,route=>{authorization=route.request().headers().authorization;return route.fulfill({json:validateLesson(lesson)});});
  await page.goto('/?presentation='+token);await expect(page.locator('#app')).toHaveAttribute('data-read-only','true');
  expect(authorization).toBeUndefined();await expect(page.locator('[data-action=edit-current-slide]')).toHaveCount(0);await expect(page.locator('.header-center')).toHaveCount(0);
  await expect(page.locator('.document-top .exit-presentation')).toBeVisible();await expect(page.locator('.document-top [data-action=fullscreen]')).toBeVisible();
  await expect(page.locator('.document-top .eyebrow')).toHaveCount(0);await page.getByLabel('Ir para página',{exact:true}).selectOption('1');
  await expect(page.locator('.document-stage:not(.outgoing-slide)')).toContainText('Segundo slide');
  await page.getByRole('button',{name:'Apresentar em tela cheia',exact:true}).click();await expect(page.locator('#app')).toHaveClass(/is-presenting/);
  await page.mouse.move(150,20);
  await expect(page.locator('.document-top .exit-presentation')).toBeVisible();await page.screenshot({path:'test-results/public-presentation.png',animations:'disabled'});
  await page.getByRole('button',{name:'↩ Sair',exact:true}).click();await expect(page.locator('.studio-library')).toBeVisible();
});

test('dono cria link público sem notas, recupera o link ao reabrir e pode desativá-lo',async({page})=>{
  const uid='22222222-2222-4222-8222-222222222222',user={id:uid,email:'owner@example.com',aud:'authenticated',app_metadata:{},user_metadata:{display_name:'Dono'}};
  const jwt=[Buffer.from('{"alg":"HS256"}').toString('base64url'),Buffer.from(JSON.stringify({sub:uid,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url'),'test'].join('.');
  await page.addInitScript(({user,jwt})=>localStorage.setItem('sb-qkpgiwjsqtocvjmqinii-auth-token',JSON.stringify({user,access_token:jwt,refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+3600})),{user,jwt});
  await page.route('https://qkpgiwjsqtocvjmqinii.supabase.co/**',route=>route.fulfill({json:route.request().url().endsWith('/user')?user:[]}));
  let registry=null;
  await page.route('https://qkpgiwjsqtocvjmqinii.supabase.co/rest/v1/presentation_links**',route=>{const req=route.request();if(req.method()==='POST'){registry=req.postDataJSON();return route.fulfill({status:201,body:''});}if(req.method()==='DELETE'){registry=null;return route.fulfill({status:204,body:''});}if(req.method()==='PATCH'){Object.assign(registry,req.postDataJSON());return route.fulfill({status:204,body:''});}return route.fulfill({json:registry?[registry]:[]});});
  let snapshot,removed=false,writes=0,failSync=false;
  await page.route('https://storage-lab-files.lagujf.workers.dev/presentations**',async route=>{
    expect(route.request().headers().authorization).toContain('Bearer ');
    if(route.request().method()==='DELETE'){removed=true;return route.fulfill({json:{ok:true}});}
    if(route.request().method()==='PUT'&&failSync)return route.fulfill({status:500,json:{error:'failed'}});
    snapshot=await unpackLesson(new Blob([route.request().postDataBuffer()]));if(route.request().method()==='PUT')writes++;return route.fulfill({status:201,json:{token}});
  });
  await page.goto('/');await createProject(page);await page.locator('.designer-stage-wrap').click({position:{x:5,y:5}});
  await page.locator('.designer-notes > summary').click();await page.locator('[data-slide-field=note]').fill('Nota particular que não deve ser publicada.');
  await page.locator('.editor-sharing > summary').click();await page.getByRole('button',{name:'Compartilhar',exact:true}).click();await page.getByRole('button',{name:'Criar link de apresentação',exact:true}).click();
  await expect(page.locator('.publish-direct-link')).toHaveText('https://jonataslferreira-hash.github.io/senaidendezas/?presentation='+token);
  await expect(page.locator('.publish-dialog')).not.toContainText('Aponte a câmera');expect(snapshot.allowCopy).toBe(false);expect(snapshot.lesson.slides[0].note).toBe('');expect(snapshot.lesson.slides[0].kind).toBe('canvas');
  await page.getByRole('button',{name:'Fechar compartilhamento',exact:true}).click();await page.locator('.designer-notes > summary').click();await page.locator('[data-slide-field=prompt]').fill('Texto atualizado no mesmo link');await page.getByRole('button',{name:'Salvar neste dispositivo',exact:true}).first().click();await expect.poll(()=>writes).toBeGreaterThan(0);expect(snapshot.lesson.slides[0].prompt).toBe('Texto atualizado no mesmo link');expect(snapshot.lesson.slides[0].note).toBe('');expect(registry.token).toBe(token);const manualWrites=writes;await page.evaluate(()=>localStorage.setItem('sl-auto-save','1'));await page.locator('.designer-notes > summary').click();await page.locator('[data-slide-field=prompt]').fill('Mudança salva automaticamente');await expect.poll(()=>writes).toBeGreaterThan(manualWrites);expect(snapshot.lesson.slides[0].prompt).toBe('Mudança salva automaticamente');expect(registry.token).toBe(token);await page.evaluate(()=>{for(const key of Object.keys(localStorage))if(key.startsWith('sl-public-presentation:'))localStorage.removeItem(key);});await page.locator('.editor-sharing > summary').click();await page.getByRole('button',{name:'Compartilhar',exact:true}).click();
  await expect(page.locator('.publish-direct-link')).toBeVisible();
  const previousWrites=writes;await page.getByRole('button',{name:'Atualizar link agora'}).click();await expect.poll(()=>writes).toBeGreaterThan(previousWrites);await expect(page.locator('.publish-message')).toContainText('Link atualizado');
  failSync=true;await page.getByRole('button',{name:'Atualizar link agora'}).click();await expect(page.locator('.publish-message')).toContainText('Não foi possível atualizar o link');
  await page.getByRole('button',{name:'Desativar link',exact:true}).click();await expect.poll(()=>removed).toBe(true);await expect.poll(()=>registry).toBeNull();
});

test('não cria link não revogável se o servidor permanente estiver indisponível',async({page})=>{
  const uid='22222222-2222-4222-8222-222222222222',user={id:uid,email:'owner@example.com',aud:'authenticated',app_metadata:{},user_metadata:{display_name:'Dono'}};
  const jwt=[Buffer.from('{"alg":"HS256"}').toString('base64url'),Buffer.from(JSON.stringify({sub:uid,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url'),'test'].join('.');
  await page.addInitScript(({user,jwt})=>localStorage.setItem('sb-qkpgiwjsqtocvjmqinii-auth-token',JSON.stringify({user,access_token:jwt,refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+3600})),{user,jwt});
  await page.route('https://qkpgiwjsqtocvjmqinii.supabase.co/**',route=>route.fulfill({json:route.request().url().endsWith('/user')?user:[]}));
  await page.route('https://storage-lab-files.lagujf.workers.dev/presentations',route=>route.fulfill({status:404,json:{error:'not_found'}}));
  await page.goto('/');await createProject(page);await page.locator('.editor-sharing > summary').click();await page.getByRole('button',{name:'Compartilhar',exact:true}).click();await page.getByRole('button',{name:'Criar link de apresentação',exact:true}).click();
  await expect(page.locator('.publish-message')).toContainText('compartilhamento permanente precisa estar ativo');await expect(page.locator('.publish-direct-link')).toHaveCount(0);
});
test('o dono escolhe permitir salvar cópia ao criar o link',async({page})=>{
 const uid='22222222-2222-4222-8222-222222222222',user={id:uid,email:'owner@example.com',aud:'authenticated',app_metadata:{},user_metadata:{display_name:'Dono'}};
 const jwt=[Buffer.from('{"alg":"HS256"}').toString('base64url'),Buffer.from(JSON.stringify({sub:uid,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url'),'test'].join('.');
 await page.addInitScript(({user,jwt})=>localStorage.setItem('sb-qkpgiwjsqtocvjmqinii-auth-token',JSON.stringify({user,access_token:jwt,refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+3600})),{user,jwt});
 await page.route('https://qkpgiwjsqtocvjmqinii.supabase.co/**',route=>route.fulfill({json:route.request().url().endsWith('/user')?user:[]}));
 let snapshot;await page.route('https://storage-lab-files.lagujf.workers.dev/presentations',async route=>{snapshot=await unpackLesson(new Blob([route.request().postDataBuffer()]));return route.fulfill({status:201,json:{token}});});
 await page.goto('/');await createProject(page);await page.locator('.editor-sharing > summary').click();await page.getByRole('button',{name:'Compartilhar',exact:true}).click();
 await page.locator('[data-publish-copy]').check();await page.getByRole('button',{name:'Criar link de apresentação',exact:true}).click();
 await expect(page.locator('.publish-direct-link')).toBeVisible();expect(snapshot.allowCopy).toBe(true);await expect(page.locator('.publish-dialog')).toContainText('permite salvar uma cópia');
});
test('link curto abre a apresentação após o redirecionamento fixo',async({page})=>{
 const lesson=newLesson();lesson.slides[0].title='Apresentação do link curto';lesson.slides=lesson.slides.map(canvasFromSlide);
 await page.route('https://storage-lab-files.lagujf.workers.dev/presentations/code/K7M2QD',route=>route.fulfill({json:{token},headers:{'access-control-allow-origin':'*'}}));
 await page.route('https://storage-lab-files.lagujf.workers.dev/presentations/'+token,route=>route.fulfill({json:validateLesson(lesson),headers:{'access-control-allow-origin':'*'}}));
 await page.goto('/?page=library#p=K7M2QD');await expect(page.locator('#app')).toHaveAttribute('data-read-only','true');await expect(page.locator('.document-stage')).toContainText('Apresentação do link curto');expect(new URL(page.url()).searchParams.get('p')).toBe('K7M2QD');
});
