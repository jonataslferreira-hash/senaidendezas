import {test,expect} from '@playwright/test';

test.beforeEach(async({page})=>{await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));});
const openOptions=async page=>{const options=page.locator('.fc-options');if(!await options.evaluate(el=>el.open))await options.locator('summary').click();};

test('flashcards no menu: criar, virar, editar, navegar e manter após recarregar',async({page})=>{
 await page.goto('/');const nav=page.locator('.studio-shell > .studio-rail nav');
 await nav.getByRole('button',{name:'Flashcards'}).click();await expect(nav.getByRole('button',{name:'Flashcards'})).toHaveAttribute('aria-current','page');
 await page.getByRole('button',{name:'+ Criar manualmente'}).click();
 await page.getByLabel('Nome do conjunto').fill('Redes');await page.getByLabel('Frente').fill('O que é IP?');await page.getByLabel('Verso').fill('Um endereço de rede.');
 await page.getByRole('button',{name:'Criar conjunto',exact:true}).click();await expect(page.locator('.fc-face[aria-hidden=false] .fc-card-text')).toHaveText('O que é IP?');
 await page.getByRole('button',{name:'Mostrar resposta'}).click();await expect(page.locator('.fc-face[aria-hidden=false] .fc-card-text')).toHaveText('Um endereço de rede.');
 await openOptions(page);await page.getByRole('button',{name:'Editar cartão'}).click();await page.getByLabel('Verso').fill('Identifica um dispositivo na rede.');await page.getByRole('button',{name:'Salvar cartão'}).click();
 await openOptions(page);await page.getByRole('button',{name:'+ Adicionar cartão'}).click();await page.getByLabel('Frente').fill('O que é DNS?');await page.getByLabel('Verso').fill('Converte nomes em endereços.');await page.getByRole('button',{name:'Salvar cartão'}).click();
 await expect(page.locator('.fc-counter')).toContainText('2 DE 2');await page.getByRole('button',{name:'← Anterior'}).click();await expect(page.locator('.fc-face[aria-hidden=false] .fc-card-text')).toHaveText('O que é IP?');
 await page.reload();await expect(page.getByRole('heading',{name:'Estude no seu ritmo.'})).toBeVisible();await page.getByRole('button',{name:'Estudar Redes'}).click();await page.getByRole('button',{name:'Mostrar resposta'}).click();await expect(page.locator('.fc-face[aria-hidden=false] .fc-card-text')).toHaveText('Identifica um dispositivo na rede.');
});

test('Storage AI gera cartões usando questões válidas e salva separado da aula',async({page})=>{
 const uid='22222222-2222-4222-8222-222222222222',user={id:uid,email:'owner@example.com',aud:'authenticated',app_metadata:{},user_metadata:{display_name:'Professora'}};
 const jwt=[Buffer.from('{"alg":"HS256"}').toString('base64url'),Buffer.from(JSON.stringify({sub:uid,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url'),'test'].join('.');
 await page.addInitScript(({user,jwt})=>localStorage.setItem('sb-qkpgiwjsqtocvjmqinii-auth-token',JSON.stringify({user,access_token:jwt,refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+3600})),{user,jwt});
 await page.route('https://qkpgiwjsqtocvjmqinii.supabase.co/**',route=>route.fulfill({json:route.request().url().endsWith('/user')?user:[]}));
 await page.route('https://storage-lab-files.lagujf.workers.dev/**',route=>route.request().url().endsWith('/storage-ai')?route.continue():route.fulfill({json:[]}));
 let body;await page.route('https://storage-lab-files.lagujf.workers.dev/storage-ai',route=>{body=route.request().postDataJSON();return route.fulfill({json:{questions:[{text:'O que é SSD?',options:['Disco óptico','Armazenamento em memória flash'],correct:1,explanation:'Não tem discos giratórios.'}]}});});
 await page.goto('/');await page.locator('.studio-shell > .studio-rail [data-studio-action=flashcards]').click();await page.getByRole('button',{name:'✦ Criar com Storage AI'}).click();
 await page.getByLabel('Tema').fill('Armazenamento');await page.getByLabel('Quantidade gerada pela IA').selectOption('3');await page.getByRole('button',{name:'✦ Gerar com Storage AI'}).click();
 await expect(page.locator('.fc-face[aria-hidden=false] .fc-card-text')).toHaveText('O que é SSD?');expect(body.activities.questions).toBe(3);expect(body.prompt).toContain('Armazenamento');
 await expect(page.locator('.fc-notice')).toContainText('1 de 3');await page.getByRole('button',{name:'Mostrar resposta'}).click();await expect(page.locator('.fc-face[aria-hidden=false] .fc-card-text')).toContainText('Armazenamento em memória flash');
 await page.reload();await page.getByRole('button',{name:'Estudar Armazenamento'}).click();await expect(page.locator('.fc-face[aria-hidden=false] .fc-card-text')).toContainText('SSD');
});

test('revisão em celular permite acessar e virar o cartão sem corte horizontal',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 await page.getByRole('button',{name:'Abrir menu'}).click();await page.locator('#studio-navigation').getByRole('button',{name:'Flashcards'}).click();
 await page.getByRole('button',{name:'+ Criar manualmente'}).click();await page.getByLabel('Nome do conjunto').fill('Teste');await page.getByLabel('Frente').fill('Pergunta');await page.getByLabel('Verso').fill('Resposta');await page.getByRole('button',{name:'Criar conjunto',exact:true}).click();
 await page.getByRole('button',{name:'Mostrar resposta'}).click();await expect(page.locator('.fc-face[aria-hidden=false] .fc-card-text')).toHaveText('Resposta');
 const dimensions=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width);
});

test('cria cartões das questões da aula sem consumir IA nem mudar a apresentação',async({page})=>{
 let aiCalls=0;await page.route('https://storage-lab-files.lagujf.workers.dev/storage-ai',route=>{aiCalls++;return route.abort();});
 await page.goto('/');const before=await page.evaluate(()=>localStorage.getItem('storage-lab-lessons-v1'));
 await page.locator('.studio-shell > .studio-rail [data-studio-action=flashcards]').click();await page.getByRole('button',{name:'✦ Criar com Storage AI'}).click();
 await page.getByLabel('Aula deste dispositivo').selectOption({label:'HDD e SSD: por dentro dos seus dados'});
 await page.getByRole('button',{name:'Usar questões da aula'}).click();await expect(page.locator('.fc-counter')).toContainText('CARTÃO 1 DE');
 const front=await page.locator('.fc-face[aria-hidden=false] .fc-card-text').innerText();expect(front.length).toBeGreaterThan(5);await page.getByRole('button',{name:'Mostrar resposta'}).click();await expect(page.locator('.fc-face[aria-hidden=false] .fc-card-text')).not.toHaveText(front);
 expect(aiCalls).toBe(0);expect(await page.evaluate(()=>localStorage.getItem('storage-lab-lessons-v1'))).toBe(before);
});

test('exige conta para gerar com IA e mantém o tema ao abrir o login',async({page})=>{
 await page.goto('/?page=flashcards');await page.getByRole('button',{name:'✦ Criar com Storage AI'}).click();
 await page.getByLabel('Tema').fill('Física e energia');await page.getByRole('button',{name:'✦ Gerar com Storage AI'}).click();
 await expect(page.getByRole('dialog',{name:'Entrar na conta'})).toBeVisible();await expect(page.getByLabel('Tema')).toHaveValue('Física e energia');
});

test('o cartão mantém foco ao virar pelo teclado',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('sl-flashcards-v1:guest',JSON.stringify([{id:'deck',title:'Revisão',cards:[{id:'c1',front:'Pergunta',back:'Resposta'}]}])));
 await page.goto('/?page=flashcards');await page.getByRole('button',{name:'Estudar Revisão'}).click();
 const card=page.locator('.fc-card');await card.focus();await page.keyboard.press('Enter');await expect(card).toBeFocused();await expect(card).toContainText('Resposta');await page.keyboard.press('Enter');await expect(card).toContainText('Pergunta');
});

test('progresso, revisão e embaralhar preservam os cartões depois de recarregar',async({page})=>{
 const decks=[{id:'deck',title:'Redes',cards:[{id:'1',front:'O que é IP?',back:'Endereço'},{id:'2',front:'O que é DNS?',back:'Nome'},{id:'3',front:'O que é LAN?',back:'Rede local'}]}];
 await page.addInitScript(decks=>{if(!localStorage.getItem('sl-flashcards-v1:guest'))localStorage.setItem('sl-flashcards-v1:guest',JSON.stringify(decks));},decks);await page.goto('/?page=flashcards');
 await page.getByLabel('Buscar conjunto').fill('outro');await expect(page.getByText('Nenhum conjunto encontrado.')).toBeVisible();await page.getByLabel('Buscar conjunto').fill('redes');await page.getByRole('button',{name:'Estudar Redes'}).click();
 await expect(page.getByRole('progressbar',{name:'Cartões marcados como aprendi'})).toHaveAttribute('aria-valuenow','0');
 await page.getByRole('button',{name:'✓ Aprendi'}).click();await expect(page.getByRole('progressbar',{name:'Cartões marcados como aprendi'})).toHaveAttribute('aria-valuenow','1');await expect(page.locator('.fc-face[aria-hidden=false] .fc-card-text')).toHaveText('O que é DNS?');
 await openOptions(page);await page.getByRole('button',{name:'Para estudar',exact:true}).click();await expect(page.locator('.fc-counter')).toContainText('1 DE 2');await page.getByRole('button',{name:'↻ Preciso revisar'}).click();
 await openOptions(page);await page.getByRole('button',{name:'⇄ Embaralhar'}).click();await expect(page.locator('.fc-notice')).toContainText('ordem original');
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('sl-flashcards-v1:guest')));expect(saved[0].cards.map(c=>c.id)).toEqual(['1','2','3']);expect(saved[0].cards[0].studyStatus).toBe('known');expect(saved[0].cards[1].studyStatus).toBe('review');
 await page.reload();await page.getByRole('button',{name:'Estudar Redes'}).click();await expect(page.getByRole('progressbar',{name:'Cartões marcados como aprendi'})).toHaveAttribute('aria-valuenow','1');await expect(page.locator('.fc-face[aria-hidden=false] .fc-card-text')).toHaveText('O que é IP?');
});

test('controles de estudo responsivos preservam os dados ao reiniciar',async({page})=>{
 await page.setViewportSize({width:320,height:700});await page.addInitScript(()=>{if(!localStorage.getItem('sl-flashcards-v1:guest'))localStorage.setItem('sl-flashcards-v1:guest',JSON.stringify([{id:'deck',title:'Física',cards:[{id:'1',front:'Energia?',back:'Capacidade de realizar trabalho.'}]}]));});await page.goto('/?page=flashcards');await page.getByRole('button',{name:'Estudar Física'}).click();
 await page.getByRole('button',{name:'✓ Aprendi'}).click();await page.reload();await page.getByRole('button',{name:'Estudar Física'}).click();await expect(page.getByRole('progressbar',{name:'Cartões marcados como aprendi'})).toHaveAttribute('aria-valuenow','1');
 await openOptions(page);await page.getByRole('button',{name:'Para estudar',exact:true}).click();await expect(page.getByText('Tudo revisado por enquanto!')).toBeVisible();await page.getByRole('button',{name:'Ver todos os cartões'}).click();page.once('dialog',dialog=>dialog.accept());await openOptions(page);await page.getByRole('button',{name:'Reiniciar progresso'}).click();await expect(page.getByRole('progressbar',{name:'Cartões marcados como aprendi'})).toHaveAttribute('aria-valuenow','0');await expect(page.locator('.fc-face[aria-hidden=false] .fc-card-text')).toHaveText('Energia?');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('atalhos navegam entre cartões sem virar a resposta',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('sl-flashcards-v1:guest',JSON.stringify([{id:'deck',title:'Revisão',cards:[{id:'1',front:'Primeira',back:'Resposta 1'},{id:'2',front:'Segunda',back:'Resposta 2'}]}])));await page.goto('/?page=flashcards');await page.getByRole('button',{name:'Estudar Revisão'}).click();
 await page.locator('.fc-card').focus();await page.keyboard.press('ArrowRight');await expect(page.locator('.fc-face[aria-hidden=false] .fc-card-text')).toHaveText('Segunda');await page.keyboard.press('ArrowLeft');await expect(page.locator('.fc-face[aria-hidden=false] .fc-card-text')).toHaveText('Primeira');
});

test('tela de estudo acompanha tema escuro no celular',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.addInitScript(()=>localStorage.setItem('sl-flashcards-v1:guest',JSON.stringify([{id:'deck',title:'Tema',cards:[{id:'1',front:'Pergunta?',back:'Resposta.'}]}])));await page.goto('/?page=flashcards');await page.evaluate(()=>{document.documentElement.dataset.appearance='dark';document.documentElement.dataset.theme='sunset'});await page.getByRole('button',{name:'Estudar Tema'}).click();await expect(page.locator('.fc-card')).toBeVisible();await page.getByRole('button',{name:'Revelar resposta'}).click();await expect(page.locator('.fc-face[aria-hidden=false] .fc-card-text')).toHaveText('Resposta.');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('escrever e comparar respostas e inverter lados sem alterar os cartões',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.addInitScript(()=>{if(!localStorage.getItem('sl-flashcards-v1:guest'))localStorage.setItem('sl-flashcards-v1:guest',JSON.stringify([{id:'deck',title:'Inglês',cards:[{id:'1',front:'Casa',back:'House'},{id:'2',front:'Gato',back:'Cat'}]}]));});await page.goto('/?page=flashcards');
 await expect(page.getByText('Retome de onde parou e estude no seu ritmo.',{exact:false})).toHaveCount(0);await page.getByRole('button',{name:'Estudar Inglês'}).click();
 await page.getByRole('button',{name:'Escrever antes de revelar'}).click();await page.getByRole('button',{name:'Comparar com o cartão'}).click();await expect(page.locator('[data-fc-comparison]')).toContainText('Escreva sua resposta');
 await page.getByLabel('Sua resposta').fill('home');await page.getByRole('button',{name:'Comparar com o cartão'}).click();await expect(page.locator('[data-fc-comparison]')).toContainText('home');await expect(page.locator('[data-fc-comparison]')).toContainText('House');await expect(page.locator('.fc-face[aria-hidden=false] .fc-card-text')).toHaveText('House');await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow','0');
 await page.getByRole('button',{name:'Próximo →'}).click();await expect(page.getByLabel('Sua resposta')).toHaveValue('');await openOptions(page);await page.getByRole('button',{name:'⇅ Inverter lados'}).click();await expect(page.locator('.fc-face[aria-hidden=false] .fc-card-text')).toHaveText('Cat');await page.getByLabel('Sua resposta').fill('Gato');await page.getByRole('button',{name:'Comparar com o cartão'}).click();await expect(page.locator('[data-fc-comparison]')).toContainText('Pergunta do cartão');await expect(page.locator('.fc-face[aria-hidden=false] .fc-card-text')).toHaveText('Gato');
 const stored=await page.evaluate(()=>localStorage.getItem('sl-flashcards-v1:guest'));expect(stored).not.toContain('home');expect(JSON.parse(stored)[0].cards[0]).toEqual({id:'1',front:'Casa',back:'House'});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('opções secundárias ficam recolhidas e podem ser fechadas pelo teclado ou fora do menu',async({page})=>{
 await page.setViewportSize({width:320,height:700});await page.addInitScript(()=>localStorage.setItem('sl-flashcards-v1:guest',JSON.stringify([{id:'deck',title:'Conjunto',cards:[{id:'1',front:'Frente',back:'Verso'}]}])));await page.goto('/?page=flashcards');await page.getByRole('button',{name:'Estudar Conjunto'}).click();
 const options=page.locator('.fc-options'),summary=options.locator('summary');await expect(options).not.toHaveAttribute('open','');await expect(page.getByRole('button',{name:'Editar cartão'})).toHaveCount(0);
 await summary.click();await expect(options).toHaveAttribute('open','');await expect(page.getByRole('button',{name:'Editar cartão'})).toBeVisible();await page.keyboard.press('Escape');await expect(options).not.toHaveAttribute('open','');await expect(summary).toBeFocused();
 await summary.click();await page.getByRole('heading',{name:'Conjunto'}).click();await expect(options).not.toHaveAttribute('open','');await page.locator('.fc-card').click();await expect(page.locator('.fc-face[aria-hidden=false] .fc-card-text')).toHaveText('Verso');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('estudo em tela baixa mantém os controles à vista e abre a navegação completa sobre o conteúdo',async({page})=>{
 await page.setViewportSize({width:1000,height:670});await page.addInitScript(()=>localStorage.setItem('sl-flashcards-v1:guest',JSON.stringify([{id:'deck',title:'Teste',cards:[{id:'1',front:'Pergunta',back:'Resposta'},{id:'2',front:'Outra pergunta',back:'Outra resposta'}]}])));await page.goto('/?page=flashcards');await page.getByRole('button',{name:'Estudar Teste'}).click();await page.evaluate(()=>scrollTo(0,0));
 const rail=page.locator('.studio-shell>.fc-compact-rail');expect(await rail.evaluate(el=>el.getBoundingClientRect().width)).toBeLessThanOrEqual(70);await expect(rail.getByRole('button',{name:'Flashcards'})).toBeVisible();
 const bottom=await page.getByRole('button',{name:'✓ Aprendi'}).boundingBox();expect(bottom.y+bottom.height).toBeLessThanOrEqual(670);
 const open=rail.getByRole('button',{name:'Abrir menu'});await open.click();const drawer=page.getByRole('dialog',{name:'Menu do Storage Lab'});await expect(drawer).toBeVisible();await expect(open).toHaveAttribute('aria-expanded','true');await expect(drawer.getByRole('button',{name:'Biblioteca de aulas'})).toBeVisible();await page.keyboard.press('Escape');await expect(drawer).not.toBeVisible();await expect(open).toHaveAttribute('aria-expanded','false');await expect(open).toBeFocused();
 await open.click();await drawer.getByRole('button',{name:'Fechar menu'}).click();await expect(drawer).not.toBeVisible();await expect(page.locator('.fc-face[aria-hidden=false] .fc-card-text')).toHaveText('Pergunta');
});

test('cartões longos não são cortados no modo compacto',async({page})=>{
 const long='Conteúdo longo para estudar. '.repeat(45);await page.setViewportSize({width:390,height:700});await page.addInitScript(long=>localStorage.setItem('sl-flashcards-v1:guest',JSON.stringify([{id:'deck',title:'Longo',cards:[{id:'1',front:long,back:long}]}])),long);await page.goto('/?page=flashcards');await page.getByRole('button',{name:'Estudar Longo'}).click();const text=page.locator('.fc-face[aria-hidden=false] .fc-card-text');await expect(text).toHaveText(long);expect(await text.evaluate(el=>el.scrollHeight<=el.clientHeight)).toBe(true);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('cartão maior vira com animação e respeita movimento reduzido',async({page})=>{
 await page.setViewportSize({width:1000,height:670});await page.addInitScript(()=>localStorage.setItem('sl-flashcards-v1:guest',JSON.stringify([{id:'deck',title:'Animação',cards:[{id:'1',front:'Frente',back:'Verso'}]}])));await page.goto('/?page=flashcards');await page.getByRole('button',{name:'Estudar Animação'}).click();const card=page.locator('.fc-card'),inner=page.locator('.fc-card-inner');expect((await card.boundingBox()).height).toBeGreaterThanOrEqual(195);await card.click();await expect(card).toHaveClass(/fc-turning/);await expect(page.locator('.fc-face[aria-hidden=false] .fc-card-text')).toHaveText('Verso');await expect.poll(()=>inner.evaluate(el=>getComputedStyle(el).transitionDuration)).toBe('0.72s');
 await page.evaluate(()=>document.documentElement.dataset.motion='reduced');await expect.poll(()=>inner.evaluate(el=>getComputedStyle(el).transitionDuration)).toBe('0s');await card.click();expect(await card.evaluate(el=>getComputedStyle(el).animationName)).toBe('none');await expect(page.locator('.fc-face[aria-hidden=false] .fc-card-text')).toHaveText('Frente');
});

for(const width of [1000,1440])test(`menu expandido tem a largura da barra normal em ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:720});await page.addInitScript(()=>localStorage.setItem('sl-flashcards-v1:guest',JSON.stringify([{id:'deck',title:'Comparar',cards:[{id:'1',front:'Frente',back:'Verso'}]}])));await page.goto('/');const normal=await page.locator('.studio-shell>.studio-rail').boundingBox();const normalRadii=await page.locator('.studio-shell>.studio-rail').evaluate(rail=>{const style=getComputedStyle(rail);return [style.borderTopLeftRadius,style.borderBottomLeftRadius];});expect(normalRadii).toEqual(['0px','0px']);const normalGeometry=await page.locator('.studio-shell>.studio-rail').evaluate(rail=>{const root=rail.getBoundingClientRect();return ['.studio-wordmark','.lab-logo','nav','.rail-link','.rail-footer'].map(sel=>{const box=rail.querySelector(sel).getBoundingClientRect();return [box.x-root.x,box.y-root.y,box.width,box.height].map(Math.round)});});await page.goto('/?page=flashcards');await page.getByRole('button',{name:'Estudar Comparar'}).click();const card=page.locator('.fc-card'),before=await card.boundingBox();await page.locator('.fc-open-navigation').click();const drawer=page.getByRole('dialog',{name:'Menu do Storage Lab'});await expect(drawer).toBeVisible();await expect.poll(async()=>Math.round((await drawer.boundingBox()).width)).toBe(Math.round(normal.width));const drawerRadii=await drawer.evaluate(dialog=>{const shell=getComputedStyle(dialog),rail=getComputedStyle(dialog.querySelector('.studio-rail'));return [shell.borderTopLeftRadius,shell.borderBottomLeftRadius,rail.borderTopLeftRadius,rail.borderBottomLeftRadius];});expect(drawerRadii).toEqual(['0px','0px','0px','0px']);
 const actualGeometry=await drawer.locator('.studio-rail').evaluate(rail=>{const root=rail.getBoundingClientRect();return ['.studio-wordmark','.lab-logo','nav','.rail-link','.rail-footer'].map(sel=>{const box=rail.querySelector(sel).getBoundingClientRect();return [box.x-root.x,box.y-root.y,box.width,box.height].map(Math.round)});});expect(actualGeometry).toEqual(normalGeometry);
 const brand=drawer.locator('.studio-wordmark>span').first(),close=drawer.getByRole('button',{name:'Fechar menu'});await expect(close).toBeFocused();const logoBox=await brand.boundingBox(),closeBox=await close.boundingBox();expect(logoBox.x+logoBox.width).toBeLessThanOrEqual(closeBox.x);expect(await brand.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);const after=await card.boundingBox();expect(after.x).toBe(before.x);expect(after.width).toBe(before.width);await close.click();await expect(drawer).not.toBeVisible();
});

test('menu de estudo no celular mantém seu botão de fechar funcional',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.addInitScript(()=>localStorage.setItem('sl-flashcards-v1:guest',JSON.stringify([{id:'deck',title:'Menu',cards:[{id:'1',front:'Frente',back:'Verso'}]}])));await page.goto('/?page=flashcards');await page.getByRole('button',{name:'Estudar Menu'}).click();await page.getByRole('button',{name:'Abrir menu'}).click();const drawer=page.getByRole('dialog',{name:'Menu do Storage Lab'});await expect(drawer).toBeVisible();const close=drawer.getByRole('button',{name:'Fechar menu'});await expect(close).toBeVisible();await expect(close).toBeFocused();await close.click();await expect(drawer).not.toBeVisible();
});
