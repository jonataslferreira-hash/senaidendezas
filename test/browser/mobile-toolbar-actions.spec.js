import {test,expect} from '@playwright/test';
import {mockAccounts} from './auth-fixture.js';
import {createProject} from './project-fixture.js';
test('barra móvel traz compartilhar e baixar e opções do projeto ficam nos três pontos',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');await page.locator('.lesson-card [data-studio-action=edit]').first().click();
 const bar=page.locator('.mobile-primary-actions');const share=bar.getByLabel('Compartilhar e colaborar'),download=bar.getByLabel('Baixar apresentação');await expect(share).toBeVisible();await expect(download).toBeVisible();
 await share.click();await expect(bar.getByRole('button',{name:'Colaborar'})).toBeVisible();await share.click();await download.click();await expect(bar.getByRole('button',{name:'Baixar PDF'})).toBeVisible();await download.click();
 await page.getByRole('button',{name:'Opções da aula',exact:true}).click();const options=page.locator('#editor-actions');await expect(options.getByRole('button',{name:'Editar título e descrição'})).toBeVisible();await expect(options.getByRole('button',{name:'Baixar JSON'})).toBeVisible();await expect(options.getByRole('button',{name:'Opções do slide'})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

for (const width of [320, 360, 390, 430, 768]) {
 test(`barra móvel tem espaçamento e menus utilizáveis em ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:844});
  await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));
  await page.goto('/');
  await page.locator('.lesson-card [data-studio-action=edit]').first().click();
  const bar=page.locator('.editor-command-row');
  const controls=bar.locator('.mobile-editor-history button, .mobile-activity-list, .mobile-primary-actions .editor-save-controls button, .mobile-primary-actions > button, .mobile-direct-menu > summary, .mobile-editor-actions, .mobile-present');
  const boxes=await controls.evaluateAll(nodes=>nodes.filter(n=>{const s=getComputedStyle(n),r=n.getBoundingClientRect();return s.display!=='none' && s.visibility!=='hidden' && r.width>0 && r.height>0;}).map(n=>{const r=n.getBoundingClientRect();return {name:n.getAttribute('aria-label')||n.title||n.textContent.trim(),x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height};}));
  expect(boxes.length).toBeGreaterThanOrEqual(7);
  for(const b of boxes){expect(b.x, b.name).toBeGreaterThanOrEqual(0);expect(b.right,b.name).toBeLessThanOrEqual(width);expect(b.height,b.name).toBeGreaterThanOrEqual(40);}
  const play=boxes.find(b=>b.name==='Apresentar');for(const b of boxes.filter(b=>b!==play))expect(play.y>b.y+1 || (Math.abs(play.y-b.y)<=1&&play.x>b.x),`${width}px apresentar após ${b.name}`).toBe(true);
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
   const a=boxes[i],b=boxes[j];const overlapY=Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y);
   if(overlapY>1){const space=Math.max(a.x,b.x)-Math.min(a.right,b.right);expect(space,`${width}px ${a.name} / ${b.name}`).toBeGreaterThanOrEqual(3);}
  }
  const primary=bar.locator('.mobile-primary-actions');const share=primary.getByLabel('Compartilhar e colaborar');await share.click();await expect(primary.getByRole('button',{name:'Colaborar'})).toBeVisible();await share.click();
  const download=primary.getByLabel('Baixar apresentação');await download.click();await expect(primary.getByRole('button',{name:'Baixar PDF'})).toBeVisible();await download.click();
  await bar.getByRole('button',{name:'Opções da aula'}).click();await expect(page.locator('#editor-actions')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 });
}

test('barra espaçada com salvamento local e na nuvem em telas pequenas',async({browser})=>{
 for(const width of [320,360,390,400,401,414,430,440,441,450,480]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true});const page=await context.newPage();
  await page.addInitScript(()=>{localStorage.setItem('sl-tour','done');localStorage.setItem('sl-auto-save','0')});await mockAccounts(page);await page.goto('/');await createProject(page);
  const bar=page.locator('.editor-command-row');const controls=bar.locator('.mobile-editor-history button, .mobile-activity-list, .mobile-primary-actions .editor-save-controls button, .mobile-primary-actions > button, .mobile-direct-menu > summary, .mobile-editor-actions, .mobile-present');
  const boxes=await controls.evaluateAll(nodes=>nodes.filter(n=>{const s=getComputedStyle(n),r=n.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0;}).map(n=>{const r=n.getBoundingClientRect();return {name:n.getAttribute('aria-label')||n.title||n.textContent.trim(),x:r.x,y:r.y,right:r.right,bottom:r.bottom};}));
  expect(boxes.length).toBe(9);for(const b of boxes){expect(b.x,`${width} ${b.name}`).toBeGreaterThanOrEqual(0);expect(b.right,`${width} ${b.name}`).toBeLessThanOrEqual(width);expect(b.right-b.x,`${width} ${b.name} largura`).toBeLessThanOrEqual(60)}
  const group=await bar.locator('.mobile-right-actions').boundingBox(),history=await bar.locator('.mobile-editor-history').boundingBox();expect(group.x+group.width).toBeGreaterThanOrEqual(width-11);expect(history.x).toBeLessThan(11);expect(group.height).toBeLessThanOrEqual(44);
  const play=boxes.find(b=>b.name==='Apresentar');for(const b of boxes.filter(b=>b!==play))expect(play.y>b.y+1 || (Math.abs(play.y-b.y)<=1&&play.x>b.x),`${width}px apresentar após ${b.name}`).toBe(true);
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i],b=boxes[j];if(Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>1)expect(Math.max(a.x,b.x)-Math.min(a.right,b.right),`${width} ${a.name}/${b.name}`).toBeGreaterThanOrEqual(3)}
  await expect(bar.locator('.mobile-primary-actions [data-studio-action=cloud-save]')).toBeVisible();await expect(bar.locator('.mobile-primary-actions [data-studio-action=save]')).toBeVisible();await context.close();
 }
});

test('botão Apresentar no fim da barra ainda abre a apresentação',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/?localSignal');await createProject(page);
 const play=page.locator('.editor-command-row .mobile-present');await expect(play).toBeVisible();await play.click();await expect(page.locator('.share-modal')).toBeVisible({timeout:20000});await expect(page.getByLabel('Link de convite')).toBeVisible();
});

test('Roteiro fica antes dos ajustes e permanece embaixo com objeto selecionado',async({browser})=>{
 for(const width of [320,360,390,430,768]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true});const page=await context.newPage();
  await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');await createProject(page);
  const top=page.locator('.editor-command-row .mobile-activity-list'),toolbar=page.locator('.visual-workspace .designer-toolbar'),route=toolbar.locator('.mobile-toolbar-route');
  await expect(top).toBeHidden();await expect(route).toBeVisible();
  const controls=await Promise.all([route,toolbar.locator('.mobile-inspector-open'),toolbar.locator('[data-designer-action=add-text]'),toolbar.locator('[data-designer-action=image]'),toolbar.locator('[data-designer-action=shape]'),toolbar.locator('.designer-insert-more > summary')].map(el=>el.boundingBox()));
  for(let i=0;i<controls.length;i++){const box=controls[i];expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(width);expect(box.height).toBeGreaterThanOrEqual(50);if(i)expect(box.x).toBeGreaterThanOrEqual(controls[i-1].x+controls[i-1].width-1);}
  await route.click();await expect(page.locator('.mobile-stages-dialog')).toBeVisible();await page.getByLabel('Fechar etapas').click();
  await page.locator('.designer-stage .canvas-object').first().click();await expect(route).toBeVisible();await expect(top).toBeHidden();await route.click();await expect(page.locator('.mobile-stages-dialog')).toBeVisible();await page.getByLabel('Fechar etapas').click();
  await context.close();
 }
});
