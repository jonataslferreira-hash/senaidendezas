import {test,expect} from '@playwright/test';
import {newLesson,newSlide} from '../../src/lessons.js';
import {newElement} from '../../src/canvas-data.js';
import {createProject} from './project-fixture.js';

test('troca de slide não bloqueia o editor enquanto a imagem carrega',async({page})=>{
 const lesson=newLesson(),second=newSlide();lesson.title='Aula com imagens';second.kind='canvas';second.title='Slide dois';second.background='#ffffff';second.elements=[newElement('image',{image:'https://example.com/slow-slide.png',imageAlt:'Foto demorada'})];lesson.slides.push(second);
 let release;const wait=new Promise(r=>release=r);const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aX8AAAAASUVORK5CYII=','base64');
 await page.route('https://example.com/slow-slide.png',async route=>{await wait;await route.fulfill({contentType:'image/png',body:png});});
 await page.addInitScript(lesson=>{localStorage.setItem('sl-tour','done');localStorage.setItem('storage-lab-lessons-v1',JSON.stringify([lesson]));},lesson);await page.goto('/');await page.getByRole('button',{name:'Editar aula: Aula com imagens'}).click();
 await page.locator('.outline-item[data-index="1"]').click();await expect(page.locator('.slide-loading')).toHaveCount(0);await expect(page.locator('.item-identity[data-slide-loading="true"]')).toBeVisible();await expect(page.locator('.item-identity[data-slide-loading="true"]')).toHaveCSS('background-image',/linear-gradient/);await expect(page.locator('.slide-info-loading')).toContainText('Carregando slide');await expect(page.locator('.slide-info-loading-dots i')).toHaveCount(3);await expect(page.locator('.outline-item[data-index="1"]')).toHaveClass(/active/);await expect(page.locator('.designer-stage')).toBeVisible();
 release();await expect(page.locator('.designer-stage img')).toHaveJSProperty('naturalWidth',1);await expect(page.locator('.item-identity[data-slide-loading="true"]')).toHaveCount(0);
});

test('celular: música, histórico, camadas e seletor de ícones são acessíveis',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');await createProject(page);
 await page.getByRole('button',{name:'Abrir músicas do editor'}).click();const volume=page.locator('.mp3-vol'),speed=page.locator('.mp3-speed');await expect(volume).toBeVisible();await expect(speed).toBeVisible();const [v,s]=await Promise.all([volume.boundingBox(),speed.boundingBox()]);expect(Math.abs(v.y-s.y)).toBeLessThan(2);expect(s.x).toBeGreaterThan(v.x);await page.getByLabel('Velocidade',{exact:true}).selectOption('1');await expect(page.locator('audio[data-editor-soundtrack]')).toHaveJSProperty('playbackRate',1);await page.getByRole('button',{name:'Fechar músicas'}).click();
 const undo=page.locator('.mobile-editor-history [data-designer-action=undo]'),redo=page.locator('.mobile-editor-history [data-designer-action=redo]');expect((await undo.boundingBox()).width).toBeGreaterThanOrEqual(38);expect((await redo.boundingBox()).width).toBeGreaterThanOrEqual(38);
 const more=page.locator('.designer-insert-more.mobile-only-more summary'),shape=page.locator('.designer-toolbar > [data-designer-action=shape]');const [m,h]=await Promise.all([more.boundingBox(),shape.boundingBox()]);expect(Math.abs(m.height-h.height)).toBeLessThanOrEqual(2);await more.click();await expect(page.locator('.mobile-more-grid [data-designer-action=undo]')).toHaveCount(0);await expect(page.locator('.mobile-more-grid [data-designer-action=redo]')).toHaveCount(0);await more.click();
 await shape.click();const dialog=page.locator('.shape-dialog[open]');await expect(dialog).toBeVisible();await dialog.getByRole('tab',{name:'Ícones'}).click();await dialog.getByLabel('Buscar forma ou ícone').fill('coração');await expect(dialog.getByRole('button',{name:'Coração',exact:true})).toBeVisible();await dialog.getByRole('button',{name:'Coração',exact:true}).click();await expect(dialog).toHaveCount(0);await expect(page.locator('.designer-stage [data-type=shape]')).toBeVisible();
 await page.locator('.designer-stage [data-type=shape]').click();await expect(page.locator('#designer-layers')).toHaveAttribute('data-mobile-open','');await expect(page.locator('#designer-layers button[aria-pressed=true]')).toBeVisible();
});

test('importar slides mostra a marca, progresso verdadeiro e permite cancelar',async({page})=>{
 const {PDFDocument}=await import('pdf-lib');const pdf=await PDFDocument.create();pdf.addPage([320,180]);pdf.addPage([320,180]);const bytes=Buffer.from(await pdf.save());
 await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));let release;const pending=new Promise(resolve=>release=resolve);
 await page.route('**/src/import-slides.js**',async route=>{await pending;await route.continue();});
 await page.goto('/');await page.locator('#import-slides-file').setInputFiles({name:'Aula.pdf',mimeType:'application/pdf',buffer:bytes});
 const loading=page.locator('.import-loading');await expect(loading).toBeVisible();await expect(loading.locator('img')).toHaveAttribute('alt','Storage Lab');await expect(loading.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow');
 await loading.getByRole('button',{name:'Cancelar importação'}).click();release();await expect(loading).toHaveCount(0);await expect(page.locator('.editor-title')).toHaveCount(0);await expect(page.locator('#toast')).toContainText('Importação cancelada');
 await page.locator('#import-slides-file').setInputFiles({name:'Aula.pdf',mimeType:'application/pdf',buffer:bytes});await expect(page.locator('.editor-title')).toHaveText('Aula',{timeout:30000});await expect(page.locator('.import-loading')).toHaveCount(0);await expect(page.locator('.outline-item')).toHaveCount(2);
});

test('importação PPTX mantém acessível a escolha de fontes acima do carregamento',async({page})=>{
 const {pptxFixture}=await import('../document-fixtures.js');await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');await page.locator('#import-slides-file').setInputFiles({name:'apresentacao.pptx',mimeType:'application/vnd.openxmlformats-officedocument.presentationml.presentation',buffer:await pptxFixture()});
 const fonts=page.locator('.pptx-font-dialog');await expect(fonts).toBeVisible({timeout:30000});await expect(page.locator('.import-loading')).toBeVisible();await fonts.getByRole('button',{name:'Aplicar em todos os slides'}).click();await expect(page.locator('.editor-title')).toHaveText('apresentacao',{timeout:30000});await expect(page.locator('.import-loading')).toHaveCount(0);
});

test('seletor permanece navegável em tela estreita, inclusive sem resultados',async({page})=>{
 await page.setViewportSize({width:320,height:600});await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');await createProject(page);await page.locator('.designer-toolbar > [data-designer-action=shape]').click();const dialog=page.locator('.shape-dialog[open]');await dialog.getByRole('tab',{name:'Ícones'}).click();await expect(dialog.getByRole('tab',{name:'Ícones'})).toHaveAttribute('aria-selected','true');await dialog.getByLabel('Buscar forma ou ícone').fill('termo inexistente');await expect(dialog.getByRole('status')).toContainText('Nenhum resultado');
 const box=await dialog.boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(320);expect(box.y+box.height).toBeLessThanOrEqual(600);await dialog.getByRole('button',{name:'Fechar formas e ícones'}).click();await expect(dialog).toHaveCount(0);
});

test('falha de imagem não prende o carregamento nem indica conclusão falsa',async({page})=>{
 const lesson=newLesson(),second=newSlide();lesson.title='Aula com falha';second.kind='canvas';second.elements=[newElement('image',{image:'https://example.com/imagem-falha.png'})];lesson.slides.push(second);let release;const wait=new Promise(r=>release=r);
 await page.route('https://example.com/imagem-falha.png',async route=>{await wait;await route.fulfill({status:404});});await page.addInitScript(lesson=>{localStorage.setItem('sl-tour','done');localStorage.setItem('storage-lab-lessons-v1',JSON.stringify([lesson]));},lesson);await page.goto('/');await page.getByRole('button',{name:'Editar aula: Aula com falha'}).click();await page.locator('.outline-item[data-index="1"]').click();await expect(page.locator('.slide-loading')).toHaveCount(0);release();await expect(page.locator('#toast')).toContainText('Alguns recursos do slide não terminaram de carregar');
});

test('trocar novamente de slide cancela acompanhamento anterior sem bloquear ou avisar incorretamente',async({page})=>{
 const lesson=newLesson(),second=newSlide();lesson.title='Troca rápida';second.kind='canvas';second.elements=[newElement('image',{image:'https://example.com/slow-old.png'})];lesson.slides.push(second);
 let release;const wait=new Promise(r=>release=r);await page.route('https://example.com/slow-old.png',async route=>{await wait;await route.fulfill({status:404}).catch(()=>{});});
 await page.addInitScript(lesson=>{localStorage.setItem('sl-tour','done');localStorage.setItem('storage-lab-lessons-v1',JSON.stringify([lesson]));},lesson);await page.goto('/');await page.getByRole('button',{name:'Editar aula: Troca rápida'}).click();await page.locator('.outline-item[data-index="1"]').click();await expect(page.locator('.outline-item[data-index="1"]')).toHaveClass(/active/);await page.locator('.outline-item[data-index="0"]').click();await expect(page.locator('.outline-item[data-index="0"]')).toHaveClass(/active/);release();await page.waitForTimeout(250);await expect(page.locator('.slide-loading')).toHaveCount(0);await expect(page.locator('#toast')).not.toContainText('Alguns recursos do slide');
});
