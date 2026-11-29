import {test,expect} from '@playwright/test';
test('política e termos acessíveis pela página inicial e com contato',async({page})=>{
 await page.goto('/');const policy=page.getByRole('link',{name:'Política de Privacidade'});await expect(policy).toHaveAttribute('href','./privacidade.html?versao=rodape-20261117h');await expect(page.locator('.studio-legal-footer img')).toHaveCount(0);await expect(page.locator('.studio-legal-footer')).toContainText('storagelab. Todos os direitos reservados.');await expect(page.locator('.studio-rail').getByRole('button',{name:'Storage Lab, biblioteca'})).toBeVisible();await policy.click();await expect(page.getByRole('heading',{name:'Política de Privacidade'})).toBeVisible();await expect(page.locator('.contact').getByRole('link',{name:'jonarasgames@gmail.com'})).toHaveAttribute('href','mailto:jonarasgames@gmail.com');await page.getByRole('link',{name:'04 Google Classroom e Drive'}).click();await expect(page).toHaveURL(/#s04$/);await expect(page.getByRole('heading',{name:'Google Classroom e Drive'})).toBeInViewport();await page.getByRole('link',{name:'Termos de uso'}).first().click();await expect(page.getByRole('heading',{name:'Termos de Uso'})).toBeVisible();
});
test('documentos sem transbordar no celular',async({page})=>{await page.setViewportSize({width:390,height:844});await page.goto('/privacidade.html');expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);await expect(page.getByRole('heading',{name:'Política de Privacidade'})).toBeVisible();});

test('segue o tema do sistema e mantém animações automáticas',async({page})=>{
 await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});await page.goto('/privacidade.html');await expect(page.locator('html')).toHaveAttribute('data-theme','dark');const toggle=page.getByRole('button',{name:'Mudar para tema claro'});await expect(toggle.locator('.sun')).toBeVisible();await expect(page.locator('.lava i').first()).toHaveCSS('animation-name','bubble-rise');await toggle.click();await expect(page.locator('html')).toHaveAttribute('data-theme','light');await expect(page.getByRole('button',{name:'Mudar para tema escuro'}).locator('.moon')).toBeVisible();await page.reload();await expect(page.locator('html')).toHaveAttribute('data-theme','dark');await page.emulateMedia({colorScheme:'light'});await expect(page.locator('html')).toHaveAttribute('data-theme','light');await expect(page.getByText('TRANSPARÊNCIA · STORAGE LAB')).toHaveCount(0);await expect(page.getByText('Leitura sem complicação')).toHaveCount(0);await expect(page.getByRole('heading',{name:'FICOU ALGUMA DÚVIDA?'})).toBeVisible();
});
test('índice e rodapé funcionam em ambas as telas sem transbordar',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.emulateMedia({colorScheme:'light'});for(const url of ['/privacidade.html','/termos.html']){await page.goto(url);await expect(page.locator('.brand .brand-mark').first()).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);await expect(page.locator('.legal-footer').getByRole('link',{name:'Privacidade'})).toBeVisible();await expect(page.getByText('Nesta página',{exact:true})).toHaveCount(0);}
});

test('respeita a cor salva no perfil, com CSS versionado',async({page})=>{
 await page.addInitScript(()=>{if(!localStorage.getItem('sl-active-profile-theme'))localStorage.setItem('sl-active-profile-theme','ocean');});await page.emulateMedia({colorScheme:'dark'});
 for(const url of ['/privacidade.html','/termos.html']){await page.goto(url);await expect(page.locator('html')).toHaveAttribute('data-palette','ocean');await expect(page.locator('link[rel=stylesheet]')).toHaveAttribute('href',/legal-20261117e\.css/);await expect(page.locator('script[src]')).toHaveAttribute('src',/legal-20261117f\.js/);await expect(page.locator('.brand-mark').first()).toHaveCSS('width','42px');await expect(page.locator('.hero-beaker')).toBeVisible();await expect(page.locator('.hero-orbit')).toHaveCount(0);await expect(page.locator('footer')).toContainText('storagelab. Todos os direitos reservados.');await expect(page.locator('footer')).not.toContainText('em sala de aula');}
 await page.evaluate(()=>localStorage.setItem('sl-active-profile-theme','unknown'));await page.reload();await expect(page.locator('html')).toHaveAttribute('data-palette','violet');
});

test('não depende dos arquivos legais antigos que podem estar no cache',async({page})=>{
 await page.route('**/legal.css',route=>route.fulfill({contentType:'text/css',body:'svg { width: 100vw !important; }'}));
 await page.route('**/legal.js',route=>route.fulfill({contentType:'text/javascript',body:'throw new Error("versão antiga")'}));
 for(const url of ['/privacidade.html','/termos.html']){await page.goto(url);await expect(page.locator('.brand-mark').first()).toHaveCSS('width','42px');await expect(page.locator('.hero')).toHaveCSS('display','flex');await page.locator('[data-theme-toggle]').click();await expect(page.locator('html')).toHaveAttribute('data-theme',/^(light|dark)$/);}
});

test('progresso acompanha a rolagem nos dois documentos',async({page})=>{
 for(const url of ['/privacidade.html','/termos.html']){await page.goto(url);const bar=page.getByRole('progressbar',{name:'Progresso de leitura'});await expect(bar).toHaveAttribute('aria-valuenow','0');await page.evaluate(()=>window.scrollTo(0,(document.documentElement.scrollHeight-innerHeight)/2));await expect.poll(async()=>Number(await bar.getAttribute('aria-valuenow'))).toBeGreaterThan(45);await expect.poll(async()=>Number(await bar.getAttribute('aria-valuenow'))).toBeLessThan(55);await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await expect(bar).toHaveAttribute('aria-valuenow','100');await page.evaluate(()=>window.scrollTo(0,0));await expect(bar).toHaveAttribute('aria-valuenow','0');}
});
test('animações avançam e pausam fora da tela',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});await page.goto('/privacidade.html');const beaker=page.locator('.hero-beaker');const star=page.locator('.spark').first();await expect(beaker).toHaveCSS('animation-name','beaker-bob');await expect(star).toHaveCSS('animation-name','star-appear');await expect(page.locator('.lava i').first()).toHaveCSS('animation-name','bubble-rise');const initial=await beaker.evaluate(e=>getComputedStyle(e).transform);await page.waitForTimeout(450);expect(await beaker.evaluate(e=>getComputedStyle(e).transform)).not.toBe(initial);await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await expect(page.locator('.hero')).toHaveClass(/motion-paused/);await expect(beaker).toHaveCSS('animation-play-state','paused');await page.emulateMedia({reducedMotion:'reduce'});await expect(beaker).toHaveCSS('animation-name','beaker-bob');await expect(star).toHaveCSS('animation-name','star-appear');
});
test('documentos completos e destaque do título',async({page})=>{
 for(const [url,text] of [['/privacidade.html','Privacidade.'],['/termos.html','Uso.']]){await page.goto(url);await expect(page.locator('h1 span')).toHaveText(text);expect((await page.locator('article').innerText()).length).toBeGreaterThan(10000);await expect(page.locator('.hero-beaker rect[width="64"]')).toHaveCount(0);await expect(page.locator('.hero-orbit,.hero-icon')).toHaveCount(0);}
});

test('título tem a mesma cor sólida do lab e as páginas usam o favicon Storage Lab',async({page})=>{
 for(const colorScheme of ['light','dark']){await page.emulateMedia({colorScheme});for(const url of ['/privacidade.html','/termos.html']){await page.goto(url);const highlight=await page.locator('h1 span').evaluate(e=>getComputedStyle(e).color);const lab=await page.locator('header .wordmark > span').evaluate(e=>getComputedStyle(e).color);expect(highlight).toBe(lab);await expect(page.locator('link[rel=icon]')).toHaveAttribute('href','storage-lab-icon.svg');const response=await page.request.get(new URL('storage-lab-icon.svg',page.url()).href);expect(response.ok()).toBeTruthy();expect(await response.text()).toContain('<svg');}}
});

test('gradiente e bolhas animam automaticamente mesmo com movimento reduzido e preferência antiga',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce',colorScheme:'dark'});await page.addInitScript(()=>{localStorage.setItem('sl-active-profile-theme','nebula');localStorage.setItem('sl-legal-motion','off');});
 for(const url of ['/privacidade.html','/termos.html']){await page.goto(url);await expect(page.locator('html')).toHaveAttribute('data-legal-motion','on');await expect(page.locator('[data-motion-toggle]')).toHaveCount(0);await expect(page.locator('.lava i').first()).toHaveCSS('animation-name','bubble-rise');await expect(page.locator('.hero-beaker')).toHaveCSS('animation-name','beaker-bob');const before=await page.locator('.hero').evaluate(e=>getComputedStyle(e,'::before').transform);await page.waitForTimeout(700);expect(await page.locator('.hero').evaluate(e=>getComputedStyle(e,'::before').transform)).not.toBe(before);}
});


test('rodapés mostram direitos autorais com ano atualizado',async({page})=>{
 await page.clock.install({time:new Date('2028-07-15T12:00:00Z')});
 for(const url of ['/','/privacidade.html?versao=rodape-20261117h','/termos.html?versao=rodape-20261117h']){
  await page.goto(url);const footer=page.locator(url==='/'?'.studio-legal-footer':'.legal-footer');
  await expect(footer).toContainText('© 2028 storagelab. Todos os direitos reservados.');
  await expect(footer).toContainText('Ideias que ganham vida');
  await expect(footer.getByRole('link',{name:'Contato'})).toHaveAttribute('href','mailto:jonarasgames@gmail.com');
 }
});
