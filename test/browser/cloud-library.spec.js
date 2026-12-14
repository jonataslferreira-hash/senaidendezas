import {test,expect} from '@playwright/test';
import {mockAccounts} from './auth-fixture.js';
import {newLesson} from '../../src/lessons.js';
import {gunzipSync} from 'node:zlib';
import {Y, encode, writeLesson} from '../../src/collaboration-core.js';

test('cartão da aula compartilhada na nuvem mostra colaboração e nuvem sem duplicar',async({page})=>{
 await mockAccounts(page);
 const lesson=newLesson();
 lesson.title='Atividade compartilhada';
 const group=crypto.randomUUID(),revision=crypto.randomUUID();
 const document={id:crypto.randomUUID(),group_id:group,revision,version:1,title:lesson.title};
 const doc=new Y.Doc();
 writeLesson(doc,lesson);
 const snapshot={format:'sl-yjs-v1',state:encode(Y.encodeStateAsUpdate(doc))};
 doc.destroy();
 await page.route('https://qkpgiwjsqtocvjmqinii.supabase.co/rest/v1/sl_group_documents**',route=>
  route.fulfill({json:new URL(route.request().url()).searchParams.has('id')?document:[document]}));
 await page.route('https://storage-lab-files.lagujf.workers.dev/lessons',route=>
  route.fulfill({json:[{path:'r2:'+lesson.id,title:lesson.title,bytes:100,updatedAt:new Date().toISOString()}]}));
 await page.route('https://storage-lab-files.lagujf.workers.dev/groups/'+group+'/'+revision,route=>route.fulfill({json:snapshot}));
 await page.goto('/?page=library');
 const card=page.locator('.lesson-card').filter({has:page.getByRole('heading',{name:lesson.title,exact:true})});
 const badge=card.getByRole('img',{name:'Compartilhada · Na nuvem'});
 await expect(badge.locator('svg')).toHaveCount(2);
 await expect(card).toHaveCount(1);
});

test('aula local e aula da nuvem aparecem separadas e abrem suas próprias versões',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await mockAccounts(page);const remote=newLesson();remote.title='Aula na nuvem';const local={...remote,title:'Aula neste aparelho'};let savedRemote=remote;
 await page.addInitScript(lesson=>localStorage.setItem('storage-lab-lessons-v1',JSON.stringify([lesson])),local);
 await page.route('https://storage-lab-files.lagujf.workers.dev/lessons**',async route=>{const request=route.request(),path=new URL(request.url()).pathname;if(path.endsWith('/cover'))return route.fulfill({status:404});if(path==='/lessons')return route.fulfill({json:[{path:'r2:'+remote.id,title:savedRemote.title,bytes:100,updatedAt:new Date().toISOString()}]});if(request.method()==='PUT'){let bytes=request.postDataBuffer();if(bytes[0]===31)bytes=gunzipSync(bytes);savedRemote=JSON.parse(bytes.toString());return route.fulfill({json:{ok:true}});}return route.fulfill({json:savedRemote});});
 await page.goto('/?page=library');const localCard=page.locator('.lesson-card:not(.cloud-lesson-card)').filter({hasText:'Aula neste aparelho'}),cloudCard=page.locator('.cloud-lesson-card').filter({hasText:'Aula na nuvem'});
 await expect(localCard.locator('.storage-state')).toContainText('Neste dispositivo');await expect(cloudCard.locator('.storage-state')).toContainText('Na nuvem');
 await localCard.getByRole('button',{name:/Editar aula:/}).click();await expect(page.locator('.editor-title')).toHaveText('Aula neste aparelho');await page.getByRole('button',{name:'Voltar',exact:true}).click();
 await cloudCard.getByRole('button',{name:'Editar aula ↗'}).click();await expect(page.locator('.editor-title')).toHaveText('Aula na nuvem');await expect(page.getByRole('dialog',{name:'Versões diferentes da aula'})).toHaveCount(0);
 await page.getByLabel('Mais opções da aula',{exact:true}).click();await page.getByRole('button',{name:'Editar título e descrição',exact:true}).click();await page.getByLabel('Título da aula',{exact:true}).fill('Nuvem editada');await page.getByRole('button',{name:'Salvar alterações',exact:true}).click();await page.getByRole('button',{name:'Salvar neste dispositivo e na nuvem',exact:true}).click();await expect.poll(()=>savedRemote.title).toBe('Nuvem editada');expect(savedRemote.id).toBe(remote.id);
 expect(await page.evaluate(id=>JSON.parse(localStorage.getItem('storage-lab-lessons-v1')).find(l=>l.id===id).title,local.id)).toBe('Aula neste aparelho');
 await page.getByRole('button',{name:'Voltar',exact:true}).click();await expect(page.locator('.cloud-lesson-card')).toContainText('Nuvem editada');await expect(localCard).toBeVisible();
 savedRemote={...savedRemote,title:'Nuvem atualizada noutro aparelho'};await page.getByRole('button',{name:'Recarregar aulas'}).click();await page.locator('.cloud-lesson-card [data-studio-action=cloud-open]').click();await expect(page.locator('.editor-title')).toHaveText('Nuvem atualizada noutro aparelho');await expect(page.getByRole('dialog',{name:'Versões diferentes da aula'})).toHaveCount(0);
});
test('salvar HDD e SSD na nuvem atualiza a conta e a aula reaparece ao recarregar',async({page})=>{
 await mockAccounts(page);const files=new Map();let queries=0,releaseFirst;
 const first=new Promise(resolve=>releaseFirst=resolve);
 await page.route('https://storage-lab-files.lagujf.workers.dev/lessons**',async route=>{
  const request=route.request(),path=new URL(request.url()).pathname;
  if(path==='/lessons'){queries++;if(queries===1)await first;return route.fulfill({json:[...files].map(([id,file])=>({path:'r2:'+id,title:file.title,bytes:file.body.length,updatedAt:new Date().toISOString()}))});}
  if(path.endsWith('/cover'))return route.fulfill({status:404,json:{error:'not_found'}});
  const id=path.split('/').pop();if(request.method()==='PUT'){files.set(id,{body:request.postDataBuffer(),title:decodeURIComponent(request.headers()['x-lesson-title'])});return route.fulfill({json:{ok:true}});}
  const file=files.get(id);return route.fulfill({body:file.body,contentType:'application/octet-stream',headers:file.body[0]===31?{'Content-Encoding':'gzip'}:{}});
 });
 await page.goto('/');await expect(page.locator('.cloud-status')).toHaveText('Consultando aulas na nuvem…');await expect(page.locator('[data-cloud-library]')).not.toContainText('Nenhuma aula');releaseFirst();await expect(page.locator('.cloud-status')).toHaveText('');
 await page.locator('.lesson-card [data-studio-action=edit]').first().click();await expect(page.locator('.editor-title')).toContainText('HDD e SSD');
 await page.getByRole('button',{name:'Salvar na nuvem',exact:true}).click();await expect.poll(()=>files.size).toBe(1);await expect(page.getByRole('button',{name:'Salvar neste dispositivo e na nuvem',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Salvar na nuvem',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Voltar',exact:true}).click();await expect(page.locator('.cloud-lesson-card .storage-state')).toContainText('Na nuvem');await expect(page.locator('.cloud-status')).toHaveText('');
 await page.reload();await expect(page.locator('.cloud-lesson-card .storage-state')).toContainText('Na nuvem');await page.getByRole('button',{name:'Editar aula: HDD e SSD: por dentro dos seus dados',exact:true}).click();await expect(page.locator('.editor-title')).toContainText('HDD e SSD');
});

test('falha de consulta não é apresentada como conta sem aulas',async({page})=>{
 await mockAccounts(page);await page.route('https://storage-lab-files.lagujf.workers.dev/lessons',route=>route.fulfill({status:503,json:{error:'storage_unavailable'}}));await page.goto('/');
 await expect(page.locator('.cloud-status')).toContainText('Não foi possível acessar o R2');await expect(page.locator('[data-cloud-library]')).not.toContainText('Nenhuma aula');await expect(page.getByRole('button',{name:'Recarregar aulas',exact:true})).toBeEnabled();
});

test('aula só na nuvem pode ser apresentada e excluída sem criar cópia local', async ({page}) => {
 await mockAccounts(page);
 const lesson=newLesson();
 lesson.title='Aula remota';
 let stored=true;
 await page.route('https://storage-lab-files.lagujf.workers.dev/lessons**', route=>{
  const request=route.request(),path=new URL(request.url()).pathname;
  if(path==='/lessons')return route.fulfill({json:stored?[{path:'r2:'+lesson.id,title:lesson.title,bytes:100}]:[]});
  if(request.method()==='DELETE'){stored=false;return route.fulfill({json:{ok:true}});}
  return route.fulfill({json:lesson});
 });
 await page.goto('/?localSignal');
 const card=page.locator('.cloud-lesson-card');
 await expect(card.getByRole('button',{name:'Editar aula ↗'})).toBeVisible();
 await card.getByRole('button',{name:'Apresentar'}).click();
 await expect(page.locator('.document-stage')).toBeVisible();
 await page.evaluate(()=>document.fullscreenElement && document.exitFullscreen());
 await page.getByRole('button',{name:'Fechar convite'}).click();
 await page.getByRole('button',{name:'↩ Sair',exact:true}).click();
 const local=page.locator('.cloud-lesson-card').filter({hasText:'Aula remota'});
 await local.getByLabel('Mais opções: Aula remota').click();
 await local.getByRole('button',{name:'Excluir da nuvem',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'Excluir da nuvem',exact:true}).click();
 await expect(local).toHaveCount(0);
 expect(stored).toBe(false);
});

test('resultado atrasado da conta anterior não substitui arquivos da conta atual',async({page})=>{
 const users=await mockAccounts(page);let release;const waiting=new Promise(resolve=>release=resolve);
 await page.route('https://storage-lab-files.lagujf.workers.dev/lessons',async route=>{const token=route.request().headers().authorization.split(' ')[1],uid=JSON.parse(Buffer.from(token.split('.')[1],'base64url')).sub;if(uid===users[0].id)await waiting;return route.fulfill({json:[{path:'r2:exemplo',title:uid===users[0].id?'Arquivo da Ana':'Arquivo da Bia',bytes:100,updatedAt:new Date().toISOString()}]});});
 await page.goto('/');await expect(page.locator('.cloud-status')).toHaveText('Consultando aulas na nuvem…');await page.getByRole('button',{name:'Ana',exact:true}).click();await page.getByRole('button',{name:'+ Adicionar outra conta',exact:true}).click();await page.getByLabel('E-mail',{exact:true}).fill('bia@example.com');await page.getByLabel('Senha',{exact:true}).fill('test-password');await page.getByRole('button',{name:'Entrar na conta',exact:true}).click();
 await expect(page.locator('[data-library-grid]')).toContainText('Arquivo da Bia');release();await page.getByRole('button',{name:'Fechar conta',exact:true}).click();await expect(page.locator('[data-library-grid]')).not.toContainText('Arquivo da Ana');await expect(page.locator('[data-library-grid]')).toContainText('Arquivo da Bia');
});

test('falha de rede na atualização automática aparece no painel sem toast inesperado e permite tentar de novo',async({page})=>{
 await mockAccounts(page);await page.route('https://storage-lab-files.lagujf.workers.dev/lessons',route=>route.abort('failed'));
 await page.goto('/',{waitUntil:'domcontentloaded'});
 await expect(page.locator('.cloud-status')).toContainText('Não foi possível conectar à nuvem');
 await expect(page.locator('#toast')).not.toHaveClass(/visible/);
 await page.getByRole('button',{name:'Recarregar aulas',exact:true}).click();
 await expect(page.locator('#toast')).toContainText('Não foi possível conectar à nuvem');
 await expect(page.getByRole('button',{name:'Recarregar aulas',exact:true})).toBeEnabled();
});

test('mostra lista local imediatamente e atualiza em segundo plano sem bloquear abertura',async({page})=>{
 const [user]=await mockAccounts(page);const lesson=newLesson();lesson.title='Aula salva na lista';const uid=user.id, now=Date.now();let release,requests=0;const pending=new Promise(resolve=>release=resolve);
 await page.addInitScript(({uid,lesson,now})=>{localStorage.setItem('sl-tour','done');localStorage.setItem('sl-cloud-list-v1:'+uid,JSON.stringify({savedAt:now,items:[{path:'r2:'+lesson.id,id:lesson.id,title:lesson.title,bytes:100,updatedAt:'2026-01-01'}]}));},{uid,lesson,now});
 await page.route('https://storage-lab-files.lagujf.workers.dev/lessons**',async route=>{const r=route.request(),path=new URL(r.url()).pathname;if(path==='/lessons'){requests++;await pending;return route.fulfill({json:[{path:'r2:'+lesson.id,id:lesson.id,title:'Nome remoto novo',bytes:100,updatedAt:'2026-01-02'}]});}if(path.endsWith('/cover'))return route.fulfill({status:404});return route.fulfill({json:lesson});});
 await page.goto('/');const card=page.locator('.cloud-lesson-card').filter({hasText:'Aula salva na lista'});await expect(card).toBeVisible();await expect(page.locator('.cloud-status')).toContainText('lista salva neste aparelho');await expect(card.getByRole('button',{name:'Editar aula ↗'})).toBeEnabled();await card.getByLabel('Mais opções: Aula salva na lista').click();await expect(card.getByRole('button',{name:'Excluir da nuvem'})).toBeDisabled();await card.getByRole('button',{name:'Editar aula ↗'}).click();await expect(page.locator('.editor-title')).toHaveText('Aula salva na lista');release();expect(requests).toBeGreaterThan(0);
});

test('falha na nuvem mantém lista local com aviso e não confunde contas',async({page})=>{
 const users=await mockAccounts(page);const lesson=newLesson(),uid=users[0].id;
 await page.addInitScript(({uid,id})=>{localStorage.setItem('sl-cloud-list-v1:'+uid,JSON.stringify({savedAt:Date.now(),items:[{path:'r2:'+id,id,title:'Cache privado da Ana',bytes:100,updatedAt:'2026-01-01'}]}));localStorage.setItem('sl-tour','done');},{uid,id:lesson.id});
 await page.route('https://storage-lab-files.lagujf.workers.dev/lessons',route=>route.abort('failed'));
 await page.goto('/');await expect(page.locator('[data-library-grid]')).toContainText('Cache privado da Ana');await expect(page.locator('.cloud-status')).toContainText('pode estar desatualizada');await page.getByRole('button',{name:'Ana',exact:true}).click();await page.getByRole('button',{name:'+ Adicionar outra conta',exact:true}).click();await page.getByLabel('E-mail',{exact:true}).fill('bia@example.com');await page.getByLabel('Senha',{exact:true}).fill('test-password');await page.getByRole('button',{name:'Entrar na conta',exact:true}).click();await expect(page.locator('[data-library-grid]')).not.toContainText('Cache privado da Ana');
});

test('lista de aulas não espera a atualização lenta dos grupos',async({page})=>{
 await mockAccounts(page);let release;const pending=new Promise(resolve=>release=resolve);
 await page.route('https://qkpgiwjsqtocvjmqinii.supabase.co/rest/v1/sl_group_documents**',async route=>{await pending;return route.fulfill({json:[]});});
 await page.route('https://storage-lab-files.lagujf.workers.dev/lessons',route=>route.fulfill({json:[{id:'fast',path:'r2:fast',title:'Resposta rápida',bytes:100,updatedAt:'2026-01-01'}]}));
 await page.goto('/',{waitUntil:'domcontentloaded'});await expect(page.locator('[data-library-grid]')).toContainText('Resposta rápida',{timeout:15000});await expect(page.getByRole('button',{name:'Recarregar aulas'})).toBeEnabled();release();
});

test('lista salva é substituída pela resposta atual e exclusões não voltam no cache',async({page})=>{
 const [user]=await mockAccounts(page);let files=[{path:'r2:old',title:'Aula removida fora',bytes:100,updatedAt:'2026-01-01'}],release;let gate=new Promise(r=>release=r);let block=false;
 await page.route('https://storage-lab-files.lagujf.workers.dev/lessons**',async route=>{const path=new URL(route.request().url()).pathname;if(path==='/lessons'){if(block)await gate;return route.fulfill({json:files});}if(route.request().method()==='DELETE'){files=[];return route.fulfill({json:{ok:true}});}return route.fulfill({status:404});});
 await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');await expect(page.locator('[data-library-grid]')).toContainText('Aula removida fora');await expect.poll(()=>page.evaluate(uid=>JSON.parse(localStorage.getItem('sl-cloud-list-v1:'+uid)||'null')?.items?.length,user.id)).toBe(1);
 files=[];block=true;await page.reload({waitUntil:'domcontentloaded'});await expect(page.locator('[data-library-grid]')).toContainText('Aula removida fora');release();await expect(page.locator('[data-library-grid]')).not.toContainText('Aula removida fora');await expect.poll(()=>page.evaluate(uid=>JSON.parse(localStorage.getItem('sl-cloud-list-v1:'+uid)||'null')?.items?.length,user.id)).toBe(0);
 files=[{path:'r2:delete',title:'Excluir aula',bytes:100,updatedAt:'2026-01-01'}];block=false;await page.getByRole('button',{name:'Recarregar aulas'}).click();const card=page.locator('.cloud-lesson-card').filter({hasText:'Excluir aula'});await expect(card).toBeVisible();await card.getByLabel('Mais opções: Excluir aula').click();await card.getByRole('button',{name:'Excluir da nuvem'}).click();await page.getByRole('dialog').getByRole('button',{name:'Excluir da nuvem'}).click();await expect(card).toHaveCount(0);await expect.poll(()=>page.evaluate(uid=>JSON.parse(localStorage.getItem('sl-cloud-list-v1:'+uid)||'null')?.items?.length,user.id)).toBe(0);
});

test('capas pequenas ficam no cache e mudam quando a versão remota muda',async({page})=>{
 await mockAccounts(page);let version='2026-01-01',covers=0;const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aX8AAAAASUVORK5CYII=','base64');
 await page.route('https://storage-lab-files.lagujf.workers.dev/lessons**',route=>{const path=new URL(route.request().url()).pathname;if(path==='/lessons')return route.fulfill({json:[{path:'r2:thumbnail',title:'Aula com capa',bytes:100,updatedAt:version}]});if(path.endsWith('/cover')){covers++;return route.fulfill({body:png,contentType:'image/png'});}return route.fulfill({status:404});});
 await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');let card=page.locator('.cloud-lesson-card');await card.scrollIntoViewIfNeeded();await expect(card.locator('img.lesson-cover-image')).toBeVisible();await expect.poll(()=>covers).toBe(1);await page.waitForTimeout(300);
 await page.reload();card=page.locator('.cloud-lesson-card');await card.scrollIntoViewIfNeeded();await expect(card.locator('img.lesson-cover-image')).toBeVisible();expect(covers).toBe(1);
 version='2026-01-02';await page.getByRole('button',{name:'Recarregar aulas'}).click();await expect.poll(()=>covers).toBe(2);await expect(card.locator('img.lesson-cover-image')).toBeVisible();
});

test('abrir da nuvem não altera edições locais feitas por outra aba',async({page})=>{
 await mockAccounts(page);const lesson=newLesson();lesson.title='Aula remota';let release,started;const wait=new Promise(r=>release=r),requested=new Promise(r=>started=r);
 await page.route('https://storage-lab-files.lagujf.workers.dev/lessons**',async route=>{const path=new URL(route.request().url()).pathname;if(path==='/lessons')return route.fulfill({json:[{path:'r2:'+lesson.id,title:lesson.title,bytes:100,updatedAt:'2026-01-01'}]});if(path.endsWith('/cover'))return route.fulfill({status:404});started();await wait;return route.fulfill({json:lesson});});
 await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');await page.locator('.cloud-lesson-card').getByRole('button',{name:'Editar aula ↗'}).click();await requested;
 await page.evaluate(lesson=>{const key='storage-lab-lessons-v1',list=JSON.parse(localStorage.getItem(key));list.push({...lesson,title:'Edição local preservada'});localStorage.setItem(key,JSON.stringify(list));},lesson);release();await expect(page.locator('.editor-title')).toHaveText('Aula remota');expect(await page.evaluate(id=>JSON.parse(localStorage.getItem('storage-lab-lessons-v1')).find(l=>l.id===id).title,lesson.id)).toBe('Edição local preservada');await page.getByLabel('Mais opções da aula',{exact:true}).click();await page.getByRole('button',{name:'Editar título e descrição'}).click();await page.getByLabel('Título da aula',{exact:true}).fill('Edição bloqueada');await page.getByRole('button',{name:'Salvar alterações',exact:true}).click();await page.getByRole('button',{name:'Salvar neste dispositivo e na nuvem',exact:true}).click();await expect(page.locator('#toast')).toContainText('biblioteca mudou em outra aba');expect(await page.evaluate(id=>JSON.parse(localStorage.getItem('storage-lab-lessons-v1')).find(l=>l.id===id).title,lesson.id)).toBe('Edição local preservada');
});

test('F5 mantém aberta a aula editada diretamente da nuvem',async({page})=>{
 await mockAccounts(page);const lesson=newLesson();lesson.title='Aula cloud após F5';
 await page.route('https://storage-lab-files.lagujf.workers.dev/lessons**',async route=>{const path=new URL(route.request().url()).pathname;if(path==='/lessons')return route.fulfill({json:[{path:'r2:'+lesson.id,title:lesson.title,bytes:100,updatedAt:new Date().toISOString()}]});if(path.endsWith('/cover'))return route.fulfill({status:404});return route.fulfill({json:lesson});});
 await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/?page=library');await page.locator('.cloud-lesson-card [data-studio-action=cloud-open]').click();
 await expect(page.locator('.editor-title')).toHaveText(lesson.title);const opened=new URL(page.url()),workingId=opened.searchParams.get('lesson');
 expect(opened.searchParams.get('page')).toBe('editor');expect(workingId).toBeTruthy();expect(workingId).not.toBe(lesson.id);
 await page.reload();await expect(page.locator('.slide-designer')).toBeVisible();await expect(page.locator('.editor-title')).toHaveText(lesson.title);
 const reloaded=new URL(page.url());expect(reloaded.searchParams.get('page')).toBe('editor');expect(reloaded.searchParams.get('lesson')).toBe(workingId);
});

test('alteração remota após abertura não é sobrescrita ao salvar',async({page})=>{
 await mockAccounts(page);const lesson=newLesson();lesson.title='Original';let remote=lesson,puts=0;
 await page.route('https://storage-lab-files.lagujf.workers.dev/lessons**',async route=>{const req=route.request(),path=new URL(req.url()).pathname;if(path==='/lessons')return route.fulfill({json:[{path:'r2:'+lesson.id,title:remote.title,bytes:100,updatedAt:new Date().toISOString()}]});if(path.endsWith('/cover'))return route.fulfill({status:404});if(req.method()==='PUT'){puts++;return route.fulfill({json:{ok:true}});}return route.fulfill({json:remote});});
 await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/?page=library');await page.locator('.cloud-lesson-card [data-studio-action=cloud-open]').click();
 await page.getByLabel('Mais opções da aula',{exact:true}).click();await page.getByRole('button',{name:'Editar título e descrição',exact:true}).click();await page.getByLabel('Título da aula',{exact:true}).fill('Minha edição local');await page.getByRole('button',{name:'Salvar alterações',exact:true}).click();remote={...lesson,title:'Edição remota'};
 await page.getByRole('button',{name:'Salvar neste dispositivo e na nuvem',exact:true}).click();await expect(page.locator('#toast')).toContainText('aula na nuvem mudou');expect(puts).toBe(0);expect((await page.evaluate(()=>JSON.parse(localStorage.getItem('storage-lab-lessons-v1')))).some(l=>l.title==='Minha edição local')).toBe(true);
 await page.getByRole('button',{name:'Voltar',exact:true}).click();await page.locator('.cloud-lesson-card [data-studio-action=cloud-open]').click();await expect(page.locator('.editor-title')).toHaveText('Edição remota');await expect(page.getByRole('dialog',{name:'Versões diferentes da aula'})).toHaveCount(0);
});

test('excluir a versão local não remove o cartão nem o conteúdo da nuvem',async({page})=>{
 await mockAccounts(page);const lesson=newLesson();lesson.title='Aula duplicada';let deletes=0;
 await page.addInitScript(lesson=>{localStorage.setItem('sl-tour','done');localStorage.setItem('storage-lab-lessons-v1',JSON.stringify([lesson]));},lesson);
 await page.route('https://storage-lab-files.lagujf.workers.dev/lessons**',route=>{const req=route.request(),path=new URL(req.url()).pathname;if(path==='/lessons')return route.fulfill({json:[{path:'r2:'+lesson.id,title:lesson.title,bytes:100,updatedAt:new Date().toISOString()}]});if(path.endsWith('/cover'))return route.fulfill({status:404});if(req.method()==='DELETE'){deletes++;return route.fulfill({json:{ok:true}});}return route.fulfill({json:lesson});});
 await page.goto('/?page=library');const local=page.locator('.lesson-card:not(.cloud-lesson-card)').filter({hasText:lesson.title}),cloud=page.locator('.cloud-lesson-card').filter({hasText:lesson.title});await expect(cloud).toBeVisible();await local.getByLabel('Mais opções: Aula duplicada').click();await local.getByRole('button',{name:'Excluir aula',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Excluir aula',exact:true}).click();await expect(local).toHaveCount(0);await expect(cloud).toBeVisible();expect(deletes).toBe(0);await cloud.getByRole('button',{name:'Editar aula ↗'}).click();await expect(page.locator('.editor-title')).toHaveText(lesson.title);
});
