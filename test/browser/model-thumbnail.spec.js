import {test,expect} from '@playwright/test';
import {newLesson} from '../../src/lessons.js';
import {createSlideFromTemplate} from '../../src/slide-templates.js';
import {newElement} from '../../src/canvas-data.js';

test('miniatura da lista mostra imagem estática do modelo 3D',async({page})=>{
 const lesson=newLesson(),slide=createSlideFromTemplate('cover');slide.title='Slide com modelo';slide.elements.push(newElement('model',{model:'ssd',x:35,y:15,w:50,h:65}));lesson.slides=[slide];lesson.activityBlocks=[{id:'slides',type:'slides',items:[slide.id]}];
 await page.addInitScript(data=>{localStorage.setItem('sl-tour','done');localStorage.setItem('storage-lab-lessons-v1',JSON.stringify([data]));},lesson);
 await page.goto('/');await page.locator('.lesson-card [data-studio-action=edit]').first().click();const img=page.locator('.outline-item .model-thumbnail-image');await expect(img).toBeVisible();expect(await img.getAttribute('src')).toMatch(/^data:image\/png/);expect(await img.evaluate(e=>e.naturalWidth)).toBeGreaterThan(50);const pixels=await img.evaluate(e=>{const c=document.createElement('canvas');c.width=e.naturalWidth;c.height=e.naturalHeight;const x=c.getContext('2d');x.drawImage(e,0,0);return [...x.getImageData(0,0,c.width,c.height).data].filter((v,i)=>i%4===3&&v>0).length;});expect(pixels).toBeGreaterThan(100);
});

test('barra não sobrepõe estado e mantém opções em uma linha',async({page})=>{
 await page.setViewportSize({width:1366,height:768});const lesson=newLesson(),slide=createSlideFromTemplate('cover');lesson.slides=[slide];lesson.activityBlocks=[{id:'slides',type:'slides',items:[slide.id]}];
 await page.addInitScript(data=>{localStorage.setItem('sl-tour','done');localStorage.setItem('storage-lab-lessons-v1',JSON.stringify([data]));},lesson);
 await page.goto('/');await page.locator('.lesson-card [data-studio-action=edit]').first().click();
 const state=page.locator('.item-identity'), tools=page.locator('.item-tools'), toolbar=page.locator('.designer-toolbar').first();await expect(tools).toBeVisible();const a=await state.boundingBox(),b=await tools.boundingBox();expect(a.x+a.width).toBeLessThanOrEqual(b.x+1);expect(Math.abs(a.y-b.y)).toBeLessThan(20);
 const rows=await toolbar.locator(':scope > *').evaluateAll(es=>es.filter(e=>e.getBoundingClientRect().width>0).map(e=>Math.round(e.getBoundingClientRect().top)));expect(Math.max(...rows)-Math.min(...rows)).toBeLessThan(20);
});

test('temas disponíveis diretamente no painel e aplicados aos slides',async({page})=>{
 const lesson=newLesson(),a=createSlideFromTemplate('cover'),b=createSlideFromTemplate('cover');lesson.slides=[a,b];lesson.activityBlocks=[{id:'slides',type:'slides',items:[a.id,b.id]}];
 await page.addInitScript(data=>{localStorage.setItem('sl-tour','done');localStorage.setItem('storage-lab-lessons-v1',JSON.stringify([data]));},lesson);
 await page.goto('/');await page.locator('.lesson-card [data-studio-action=edit]').first().click();await page.locator('.designer-stage-wrap').click({position:{x:5,y:5}});await page.locator('[data-designer-action=setting-theme]').click();const panel=page.locator('.slide-style-inline');await expect(panel.locator('[data-style-value=ocean]')).toBeVisible();await panel.getByLabel('Aplicar a todos os slides').check();await panel.locator('[data-style-value=ocean]').click();await page.getByRole('button',{name:'Salvar neste dispositivo',exact:true}).first().click();const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('storage-lab-lessons-v1'))[0]);expect(saved.slides.map(s=>s.visualTheme)).toEqual(['ocean','ocean']);
});

test('opções do slide livre ficam no painel do editor',async({page})=>{
 const lesson=newLesson(),slide=createSlideFromTemplate('cover');lesson.slides=[slide];lesson.activityBlocks=[{id:'slides',type:'slides',items:[slide.id]}];await page.addInitScript(data=>{localStorage.setItem('sl-tour','done');localStorage.setItem('storage-lab-lessons-v1',JSON.stringify([data]));},lesson);
 await page.goto('/');await page.locator('.lesson-card [data-studio-action=edit]').first().click();await page.getByLabel('Mais opções da aula').click();await expect(page.getByRole('button',{name:'Opções do slide',exact:true})).toHaveCount(0);await page.getByLabel('Mais opções da aula').click();await page.locator('.designer-stage-wrap').click({position:{x:5,y:5}});
 for(const [tab,selector] of [['background','[data-background-mode]'],['audio','[data-audio-upload=slide]'],['animations','[data-slide-transition]']]){await page.locator(`[data-designer-action=setting-${tab}]`).click();await expect(page.locator(selector)).toBeAttached();}
 await expect(page.locator('.designer-notes')).toBeVisible();await expect(page.locator('.designer-slide-activities')).toBeVisible();
});
