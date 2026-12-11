import {test,expect} from '@playwright/test';
import {newLesson} from '../../src/lessons.js';
import {newElement} from '../../src/canvas-data.js';
import {createProject} from './project-fixture.js';

const tiny='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aX8AAAAASUVORK5CYII=';
async function openWithElements(page){
 const lesson=newLesson();lesson.title='Controles de elementos';const slide=lesson.slides[0];slide.kind='canvas';slide.elements=[newElement('image',{image:tiny,x:5,y:5,w:25,h:30}),newElement('text',{text:'Texto de teste',x:35,y:5,w:30,h:20}),newElement('shape',{x:70,y:5,w:20,h:20})];
 await page.addInitScript(lesson=>{localStorage.setItem('sl-tour','done');localStorage.setItem('storage-lab-lessons-v1',JSON.stringify([lesson]));},lesson);
 await page.goto('/');await page.getByRole('button',{name:'Editar aula: Controles de elementos'}).click();
}
async function insideViewport(locator,width,height){const box=await locator.boundingBox();expect(box).not.toBeNull();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(width+1);expect(box.y).toBeGreaterThanOrEqual(0);expect(box.y+box.height).toBeLessThanOrEqual(height+1);}

test('barra superior divide histórico e ações e mantém Apresentar junto',async({page})=>{
 await page.setViewportSize({width:384,height:717});await page.addInitScript(()=>{localStorage.setItem('sl-tour','done');localStorage.setItem('sl-auto-save','0')});await page.goto('/');await createProject(page);
 const bar=page.locator('.editor-command-row'),history=bar.locator('.mobile-editor-history'),group=bar.locator('.mobile-right-actions'),play=group.locator('.mobile-present'),options=group.locator('.mobile-editor-actions');
 const [h,g,p,o]=await Promise.all([history,group,play,options].map(n=>n.boundingBox()));expect(h.x).toBeLessThan(10);expect(g.x).toBeGreaterThan(h.x+h.width);expect(Math.abs((p.x+p.width)-(g.x+g.width))).toBeLessThan(1);expect(p.x-(o.x+o.width)).toBeLessThanOrEqual(5);
});

test('ajustes ficam organizados, roláveis e deixam o roteiro na barra inferior',async({page})=>{
 await page.setViewportSize({width:320,height:600});await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');await createProject(page);
 const route=page.locator('.visual-workspace .mobile-toolbar-route'),settings=page.locator('.mobile-inspector-open'),panel=page.locator('.designer-inspector');await settings.click();await expect(panel.getByText('Ajustes do slide')).toBeVisible();await insideViewport(route,320,600);await expect(page.locator('.editor-command-row .mobile-activity-list')).toBeHidden();
 for(const label of ['Fundo','Tema','Áudio','Animações'])await expect(panel.getByRole('button',{name:label,exact:true})).toBeVisible();
 await panel.getByRole('button',{name:'Fundo',exact:true}).click();await expect(panel.locator('[data-setting-tab=background]')).toBeVisible();await panel.getByRole('button',{name:'Tema',exact:true}).click();await expect(panel.locator('[data-setting-tab=theme]')).toBeVisible();
 await route.click();await expect(page.locator('.mobile-stages-dialog')).toBeVisible();await page.getByLabel('Fechar etapas').click();await panel.getByRole('button',{name:'Fechar painel de edição'}).click();await expect(page.locator('.mobile-slide-previews')).toBeVisible();
});

test('imagem, texto e forma têm ações identificadas e campos utilizáveis',async({page})=>{
 await page.setViewportSize({width:384,height:717});await openWithElements(page);const panel=page.locator('.designer-inspector'),route=page.locator('.mobile-toolbar-route');
 for(const type of ['image','text','shape']){
  await page.locator(`.designer-stage [data-type=${type}]`).click();await expect(route).toBeHidden();await expect(page.locator('.editor-command-row .mobile-activity-list')).toBeHidden();await page.locator('[data-designer-action=mobile-object-edit]').click();await insideViewport(page.locator('.mobile-object-tools'),384,717);
  const [inspectorBox,selectedHeadingBox]=await Promise.all([panel.boundingBox(),panel.locator('.designer-selected-heading').boundingBox()]);expect(selectedHeadingBox.y-inspectorBox.y).toBeLessThan(19);
  await expect(panel.locator('.designer-arrange .inspector-action-label').first()).toBeVisible();await expect(panel.getByLabel('Duplicar elemento')).toBeVisible();await expect(panel.getByLabel('Excluir elemento')).toBeVisible();
  if(type==='image'){
   for(const label of ['Trocar imagem','Restaurar enquadramento','Pesquisar imagem livre','Enquadrar imagem','Travar proporção'])await expect(panel.getByLabel(label,{exact:true})).toBeVisible();
   await expect(panel.getByText('Enquadrar',{exact:true})).toBeVisible();await panel.getByLabel('Ajuste na moldura').selectOption('contain');await expect(panel.getByLabel('Ajuste na moldura')).toHaveValue('contain');await panel.getByLabel('Enquadrar imagem').click();await expect(panel.getByLabel('Concluir enquadramento')).toHaveAttribute('aria-pressed','true');
  }
  if(type==='text'){await panel.getByLabel('Texto do elemento').fill('Texto alterado');await expect(page.locator('.designer-stage [data-type=text]')).toContainText('Texto alterado');}
  if(type==='shape'){
   await expect(panel.getByText('Cor da forma')).toBeVisible();await panel.getByLabel('Animação do elemento').click();await panel.getByLabel('Efeito',{exact:true}).selectOption('fadeIn');await expect(panel.getByLabel('Efeito',{exact:true})).toHaveValue('fadeIn');
  }
  await panel.getByRole('button',{name:'Fechar painel de edição'}).click();await page.locator('[data-designer-action=mobile-clear-selection]').click();
 }
});

test('respeita preferência de movimento reduzido nos painéis',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');await createProject(page);
 await page.locator('.mobile-inspector-open').click();await expect(page.locator('.designer-inspector')).toBeVisible();expect(await page.locator('.designer-inspector').evaluate(el=>getComputedStyle(el).animationName)).toBe('none');
 await page.locator('.mobile-editor-actions').click();expect(await page.locator('#editor-actions').evaluate(el=>getComputedStyle(el).animationName)).toBe('none');
});

test('ferramentas do objeto não ficam cortadas no celular estreito',async({page})=>{
 await page.setViewportSize({width:320,height:600});await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');await createProject(page);
 await page.locator('.designer-stage [data-type=text]').first().click();await page.locator('[data-designer-action=mobile-object-edit]').click();
 await expect(page.locator('.mobile-toolbar-route')).toBeHidden();for(const control of await page.locator('.mobile-object-tools button:visible').all())await insideViewport(control,320,600);
 await expect(page.locator('.mobile-object-tools').getByText('Duplicar')).toBeVisible();await expect(page.locator('.mobile-object-tools').getByText('Excluir')).toBeVisible();
});

test('botões do elemento usam ícones lado a lado e painel ocupa a largura',async({page})=>{
 await page.setViewportSize({width:384,height:717});await openWithElements(page);await page.locator('.designer-stage [data-type=image]').click();
 const toolbar=page.locator('.mobile-object-tools');await expect(page.locator('.mobile-toolbar-route')).toBeHidden();
 for(const action of ['mobile-object-edit','duplicate','delete','mobile-clear-selection']){
  const button=toolbar.locator(`[data-designer-action=${action}]`),icon=button.locator('svg'),label=button.locator('span');await expect(icon).toBeVisible();const [i,l,b]=await Promise.all([icon.boundingBox(),label.boundingBox(),button.boundingBox()]);expect(i.x+i.width).toBeLessThanOrEqual(l.x+1);expect(l.x+l.width).toBeLessThanOrEqual(b.x+b.width+1);
 }
 expect(await toolbar.locator('[data-designer-action=mobile-object-edit] svg path').getAttribute('d')).toMatch(/^M4 20/);expect(await toolbar.locator('[data-designer-action=mobile-clear-selection] svg path').getAttribute('d')).toMatch(/^m4 12/);
 await toolbar.locator('[data-designer-action=mobile-object-edit]').click();const panel=page.locator('.designer-inspector'),grid=panel.locator('.designer-arrange');
 const [front,back,lock,duplicate,del,close,box]=await Promise.all([panel.getByLabel('Trazer à frente'),panel.getByLabel('Enviar para trás'),panel.getByLabel('Fixar elemento'),panel.getByLabel('Duplicar elemento'),panel.getByLabel('Excluir elemento'),panel.getByLabel('Fechar painel de edição'),panel].map(n=>n.boundingBox()));
 expect(Math.abs(front.x-back.x)).toBeLessThan(1);expect(back.y).toBeGreaterThan(front.y);expect(Math.abs(lock.x-duplicate.x)).toBeLessThan(1);expect(del.x+del.width).toBeGreaterThan(box.x+box.width-25);expect(close.width).toBeLessThanOrEqual(35);expect(duplicate.y).toBeGreaterThanOrEqual(close.y+close.height-1);
 const audio=panel.locator('details.inspector-audio');await audio.locator('summary').click();await expect(audio.locator('[data-audio-upload]')).toBeAttached();await expect(audio.getByRole('button',{name:'● Gravar'})).toBeVisible();await audio.locator('summary').click();await expect(audio).not.toHaveAttribute('open');
});

test('Mais tem a mesma medida de Roteiro e não mostra seta',async({page})=>{
 await page.setViewportSize({width:320,height:600});await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');await createProject(page);
 const route=page.locator('.mobile-toolbar-route'),more=page.locator('.designer-insert-more.mobile-only-more>summary');const [a,b]=await Promise.all([route.boundingBox(),more.boundingBox()]);expect(Math.abs(a.width-b.width)).toBeLessThan(1);expect(Math.abs(a.height-b.height)).toBeLessThan(1);expect(await more.evaluate(el=>getComputedStyle(el,'::after').content)).toBe('none');await more.click();await expect(page.locator('.mobile-more-grid [data-designer-action=video]')).toBeVisible();
});
