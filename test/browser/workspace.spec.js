import {createProject} from './project-fixture.js';
import {test,expect} from '@playwright/test';
test('editor abre no topo, sem navegação lateral nem metadados fixos; três pontos edita título e descrição',async({page})=>{
  await page.setViewportSize({width:1440,height:950});await page.goto('/');await page.locator('.lesson-card [data-studio-action=edit]').first().scrollIntoViewIfNeeded();
  expect(await page.evaluate(()=>scrollY)).toBeGreaterThan(0);
  await page.locator('.lesson-card [data-studio-action=edit]').first().click();await expect(page.locator('.slide-designer')).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>scrollY)).toBe(0);await expect(page.locator('.studio-rail')).toHaveCount(0);
  await expect(page.locator('.editor-lesson-meta')).toHaveCount(0);await expect(page.locator('.collaboration-bar')).toHaveCount(0);
  await expect(page.locator('.editor-top-actions [data-group-action=share]')).toBeVisible();
  await page.getByLabel('Mais opções da aula',{exact:true}).click();await page.getByRole('button',{name:'Editar título e descrição',exact:true}).click();
  await page.getByLabel('Título da aula',{exact:true}).fill('Aula reorganizada');await page.getByLabel('Descrição',{exact:true}).fill('Descrição editada no menu.');
  await page.getByRole('button',{name:'Salvar alterações',exact:true}).click();await expect(page.locator('.editor-title')).toHaveText('Aula reorganizada');
  await page.getByRole('button',{name:'Salvar aula',exact:true}).click();
  await page.screenshot({path:'test-results/editor-workspace.png',fullPage:true,animations:'disabled'});
  await page.getByRole('button',{name:'Voltar',exact:true}).click();await expect(page.locator('.lesson-card').first()).toContainText('Descrição editada no menu.');
  await page.locator('.lesson-card').first().locator('summary').click();await page.locator('.lesson-card').first().getByRole('button',{name:'Renomear',exact:true}).click();
  await expect(page.getByLabel('Descrição',{exact:true})).toHaveValue('Descrição editada no menu.');
});

test('título da aula edita no próprio cabeçalho e confirma com Enter ou cancela com Escape',async({page})=>{
 await page.setViewportSize({width:1280,height:800});await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');await createProject(page,'Título inicial');
 const title=page.locator('.editor-title-trigger'),input=page.locator('[data-editor-title-input]');
 await expect(title).toHaveText('Título inicial');await title.click();await expect(input).toBeVisible();
 await input.fill('Título atualizado no lugar');await input.press('Enter');await expect(title).toHaveText('Título atualizado no lugar');await expect(page.locator('.studio-dialog')).toHaveCount(0);
 await title.click();await input.fill('Alteração cancelada');await input.press('Escape');await expect(title).toHaveText('Título atualizado no lugar');
});

test('F5 mantém a aula, a etapa e o slide abertos no editor',async({page})=>{
 await page.setViewportSize({width:1280,height:800});await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');await createProject(page,'Aula que permanece aberta');
 await expect(page.locator('.slide-designer')).toBeVisible();
 const slides=page.locator('.editor-outline .outline-item'),count=await slides.count();if(count>1)await slides.nth(1).click();
 const selected=await page.locator('.editor-outline .outline-item.active').getAttribute('data-index');
 const activeBlock=await page.locator('.editor-tabs .block-tab[aria-selected=true]').getAttribute('data-block');
 const before=new URL(page.url());expect(before.searchParams.get('page')).toBe('editor');expect(before.searchParams.get('lesson')).toBeTruthy();expect(before.searchParams.get('edit')).toBeNull();
 await page.reload();await expect(page.locator('.slide-designer')).toBeVisible();await expect(page.locator('.editor-title')).toHaveText('Aula que permanece aberta');
 await expect(page.locator('.editor-outline .outline-item.active')).toHaveAttribute('data-index',selected||'0');
 await expect(page.locator('.editor-tabs .block-tab[aria-selected=true]')).toHaveAttribute('data-block',activeBlock||'');
 const after=new URL(page.url());expect(after.searchParams.get('page')).toBe('editor');expect(after.searchParams.get('slide')).toBe(String(Number(selected||0)+1));
});

test('a etapa ativa recebe contorno pulsante que respeita movimento reduzido',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');await createProject(page);
 const active=page.locator('.editor-command-row .block-tab-wrap:has(> .block-tab[aria-selected=true])');await expect(active).toHaveCount(1);
 await page.evaluate(()=>document.documentElement.dataset.motion='normal');
 await expect.poll(()=>active.evaluate(el=>getComputedStyle(el,'::after').animationName)).toBe('selected-stage-pulse');
 await page.evaluate(()=>document.documentElement.dataset.motion='reduced');
 await expect.poll(()=>active.evaluate(el=>getComputedStyle(el,'::after').animationName)).toBe('none');
});

test('a barra de etapas não desenha uma caixa atrás das cápsulas',async({page})=>{
 await page.setViewportSize({width:405,height:850});await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');await createProject(page);
 const tabs=page.locator('.editor-command-row .editor-tabs');await expect(tabs).toBeVisible();await expect(tabs.locator('.block-tab-wrap').first()).toBeVisible();
 const style=await tabs.evaluate(el=>{const s=getComputedStyle(el);return {background:s.backgroundColor,border:s.borderTopWidth,shadow:s.boxShadow,padding:s.paddingTop};});
 expect(style).toEqual({background:'rgba(0, 0, 0, 0)',border:'0px',shadow:'none',padding:'0px'});
});

test('Spotify aceita o link informado sem login e sem chamar o Worker de colaboração',async({page})=>{
  const requests=[];page.on('request',r=>requests.push(r.url()));
  await page.route('https://open.spotify.com/oembed?*',route=>route.fulfill({json:{title:'ドタバタちょろゴンず',thumbnail_url:'https://image.example/cover.jpg'}}));
  await page.route('https://image.example/**',route=>route.fulfill({status:404}));
  await page.route('https://open.spotify.com/embed/iframe-api/v1',route=>route.fulfill({contentType:'application/javascript',body:`window.onSpotifyIframeApiReady({createController(host,options,callback){window.testSpotify=options.uri;host.textContent='Spotify';callback({addListener(event,fn){if(event==='ready')setTimeout(fn,0);},play(){},pause(){},togglePlay(){},loadUri(){}});}});`}));
  await page.goto('/');await createProject(page);await page.getByRole('button',{name:'Abrir músicas do editor'}).click();
  await expect(page.locator('.music-panel')).not.toContainText('Um ritmo para criar');await expect(page.locator('.music-panel')).not.toContainText('trilha sonora');
  await page.getByRole('button',{name:'Spotify',exact:true}).click();await page.locator('#music-spotify').fill('https://open.spotify.com/intl-pt/track/05TXKw2pxqf8ETIUdvEy6C?si=afb6f2605e044be0');
  await page.getByRole('button',{name:'Adicionar',exact:true}).click();await expect(page.locator('.music-info strong')).toHaveText('ドタバタちょろゴンず');
  expect(requests.some(url=>url.includes('/music/spotify'))).toBe(false);await expect.poll(()=>page.evaluate(()=>window.testSpotify)).toBe('spotify:track:05TXKw2pxqf8ETIUdvEy6C');
});

test('limites visíveis, imagem além do slide, pop-ups acima do canvas e inspector com rolagem própria',async({page})=>{
 await page.setViewportSize({width:1440,height:900});await page.goto('/');await createProject(page);
 const png=Buffer.from(await page.evaluate(()=>{const c=document.createElement('canvas');c.width=400;c.height=300;c.getContext('2d').fillRect(0,0,400,300);return c.toDataURL().split(',')[1];}),'base64');
 await page.locator('#designer-image-file').setInputFiles({name:'pixel.png',mimeType:'image/png',buffer:png});
 await expect(page.locator('.designer-stage .canvas-object[data-type=image]')).toHaveCount(1);
 await page.locator('[data-element-field=x]').fill('-20');await page.locator('[data-element-field=y]').fill('-10');await page.locator('[data-element-field=w]').fill('140');await page.locator('[data-element-field=h]').fill('130');
 await page.getByRole('button',{name:'Salvar neste dispositivo',exact:true}).click();await page.reload();
 await page.locator('[data-designer-action=select]').last().click();await expect(page.locator('[data-element-field=x]')).toHaveValue('-20');await expect(page.locator('[data-element-field=w]')).toHaveValue('140');
 await page.locator('.designer-toolbar [data-style-picker="theme"]').click();
  await page.locator('.slide-style-menu:popover-open [data-style-value="paper"]').click();
 const edge=await page.locator('.canvas-editing .slide-canvas').evaluate(e=>({edge:getComputedStyle(e,'::after').outlineColor,overflow:getComputedStyle(e).overflow,theme:e.dataset.visualTheme}));expect(edge.edge).toBe('rgb(17, 17, 17)');expect(edge.overflow).toBe('visible');expect(edge.theme).toBe('paper');
 expect(await page.locator('.designer-inspector').evaluate(e=>e.scrollHeight>e.clientHeight&&getComputedStyle(e).overflowY==='auto')).toBe(true);
 const title=await page.locator('.editor-title').boundingBox(),player=await page.locator('[data-editor-music]').boundingBox();expect(Math.abs((title.y+title.height/2)-(player.y+player.height/2))).toBeLessThan(25);
 const audio=page.locator('.designer-inspector .inspector-audio');
 await audio.locator('summary').click();await expect(audio).toHaveJSProperty('open',true);
 await audio.locator('summary').click();await expect(audio).toHaveJSProperty('open',false);
 await page.getByRole('button',{name:'Abrir músicas do editor'}).click();expect(await page.locator('.music-panel').evaluate(e=>e.matches(':popover-open'))).toBe(true);await page.getByRole('button',{name:'Fechar músicas',exact:true}).click();
 await expect(page.locator('.item-toolbar .save-state')).toBeVisible();await page.getByRole('button',{name:'Salvar neste dispositivo',exact:true}).click();
 await page.screenshot({path:'test-results/editor-new-bounds.png',animations:'disabled'});
 await page.getByRole('button',{name:'Prévia',exact:true}).click();expect(await page.locator('.canvas-presenting .slide-canvas').evaluate(e=>getComputedStyle(e).overflow)).toBe('hidden');
});

test('ferramentas centrais e slide inteiro visível sem rolar em telas baixas',async({page})=>{
 await page.setViewportSize({width:1440,height:900});await page.goto('/');await createProject(page);
 const tools=await page.locator('.item-tools').boundingBox(),bar=await page.locator('.item-toolbar').boundingBox();expect(Math.abs(tools.x+tools.width/2-bar.x-bar.width/2)).toBeLessThan(3);
 const number=await page.locator('.item-number').boundingBox(),actions=await page.locator('.outline-actions').boundingBox();expect(number.x).toBeLessThan(tools.x);expect(actions.x+actions.width).toBeLessThanOrEqual(number.x);await expect(page.locator('.item-actions')).toHaveCount(0);
 for(const size of [{width:1280,height:720},{width:1700,height:813},{width:1440,height:900}]){
  await page.setViewportSize(size);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));await expect.poll(()=>page.locator('.designer-stage-wrap').evaluate(e=>e.clientHeight)).toBeGreaterThan(100);
  const result=await page.locator('.designer-stage-wrap').evaluate(e=>{e.scrollTop=0;const frame=e.querySelector('.slide-canvas').getBoundingClientRect(),wrap=e.getBoundingClientRect();return {top:frame.top,start:wrap.top,bottom:frame.bottom,limit:wrap.bottom,ratio:frame.width/frame.height,documentHeight:document.documentElement.scrollHeight,viewport:innerHeight};});
  expect(result.top).toBeGreaterThanOrEqual(result.start);expect(result.bottom).toBeLessThanOrEqual(result.limit+1);expect(result.ratio).toBeCloseTo(16/9,2);expect(result.documentHeight).toBeLessThanOrEqual(result.viewport+1);
  await page.locator('.designer-inspector').evaluate(e=>e.scrollTop=e.scrollHeight);expect(await page.locator('.designer-inspector').evaluate(e=>e.scrollTop)).toBeGreaterThan(0);
 }
 await page.screenshot({path:'test-results/editor-fit-slide.png',animations:'disabled'});
});
