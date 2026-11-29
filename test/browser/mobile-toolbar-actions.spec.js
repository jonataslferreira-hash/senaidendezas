import {test,expect} from '@playwright/test';
test('barra móvel traz compartilhar e baixar e opções do projeto ficam nos três pontos',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');await page.locator('.lesson-card [data-studio-action=edit]').first().click();
 const bar=page.locator('.mobile-primary-actions');const share=bar.getByLabel('Compartilhar e colaborar'),download=bar.getByLabel('Baixar apresentação');await expect(share).toBeVisible();await expect(download).toBeVisible();
 await share.click();await expect(bar.getByRole('button',{name:'Colaborar'})).toBeVisible();await share.click();await download.click();await expect(bar.getByRole('button',{name:'Baixar PDF'})).toBeVisible();await download.click();
 await page.getByRole('button',{name:'Opções da aula',exact:true}).click();const options=page.locator('#editor-actions');await expect(options.getByRole('button',{name:'Editar título e descrição'})).toBeVisible();await expect(options.getByRole('button',{name:'Baixar JSON'})).toBeVisible();await expect(options.getByRole('button',{name:'Opções do slide'})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
