import {test,expect} from '@playwright/test';
import {createProject} from './project-fixture.js';
for(const appearance of ['light','dark'])test(`painéis de slide alinhados e utilizáveis: ${appearance}`,async({page})=>{
 await page.setViewportSize({width:1366,height:768});await page.addInitScript(mode=>{localStorage.setItem('sl-tour','done');localStorage.setItem('sl-appearance',mode);},appearance);await page.goto('/');await createProject(page);await page.locator('.designer-stage-wrap').click({position:{x:5,y:5}});
 await page.locator('[data-designer-action=setting-background]').click();const panel=page.locator('[data-setting-tab=background]');await expect(panel).toBeVisible();const metrics=await panel.evaluate(e=>({padding:parseFloat(getComputedStyle(e).paddingLeft),width:e.clientWidth,overflow:e.scrollWidth}));expect(metrics.padding).toBeGreaterThanOrEqual(12);expect(metrics.overflow).toBeLessThanOrEqual(metrics.width+1);await page.locator('[data-background-mode]').selectOption('gradient');await expect(page.locator('[data-background-end]')).toBeVisible();
 await page.locator('[data-designer-action=setting-audio]').click();const actions=page.locator('.slide-setting-panel .audio-source-actions');await expect(actions).toBeVisible();for(const child of await actions.locator('.audio-source-btn').all()){const dims=await child.evaluate(e=>({w:e.clientWidth,sw:e.scrollWidth,h:e.clientHeight,sh:e.scrollHeight}));expect(dims.sw).toBeLessThanOrEqual(dims.w+1);expect(dims.sh).toBeLessThanOrEqual(dims.h+1);}
 await page.locator('[data-designer-action=setting-animations]').click();await page.locator('[data-slide-transition]').selectOption('fade');await expect(page.locator('[data-slide-transition]')).toHaveValue('fade');await expect(page.locator('.inspector-anim-empty')).toBeVisible();
});
test('painéis ficam acessíveis no celular',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');await createProject(page);
 await page.locator('[data-designer-action=mobile-inspector-open]').click();await expect(page.locator('.designer-inspector')).toBeVisible();
 for(const [tab,selector] of [['background','[data-background-mode]'],['audio','.audio-source-actions'],['animations','[data-slide-transition]']]){await page.locator(`[data-designer-action=setting-${tab}]`).click();await expect(page.locator(selector)).toBeVisible();const panel=page.locator(`[data-setting-tab=${tab}]`);const size=await panel.evaluate(e=>({width:e.clientWidth,overflow:e.scrollWidth}));expect(size.overflow).toBeLessThanOrEqual(size.width+1);}
 await page.getByRole('button',{name:'Fechar painel de edição'}).click();
});
