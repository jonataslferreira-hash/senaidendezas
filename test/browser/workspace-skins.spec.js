import { test, expect } from '@playwright/test';
import { mockAccounts } from './auth-fixture.js';
import { styles } from '../../src/personalization.js';

test.beforeEach(async ({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));
});

test('cores, aparência e estilo seguem a ordem do perfil e salvam os novos estilos',async({page})=>{
  const [user]=await mockAccounts(page);
  await page.goto('/');
  for (const style of ['paper','neon']) {
    await page.getByRole('button',{name:'Ana',exact:true}).first().click();
    await page.getByRole('button',{name:/Editar perfil/}).click();
    const form=page.locator('#account-form');
    await expect(form.locator('.profile-swatches + .account-appearance select')).toHaveCount(1);
    await form.locator('[data-profile-theme="prism"]').click();
    await form.locator('select[data-appearance]').selectOption(style==='paper'?'light':'dark');
    await form.locator('#profile-style').selectOption(style);
    await form.getByRole('button',{name:'Salvar perfil'}).click();
    await expect(page.locator('html')).toHaveAttribute('data-ui-style',style);
    expect(user.user_metadata.ui_style).toBe(style);
    await page.keyboard.press('Escape');
  }
});

test('barra de etapas preserva o botão de adicionar sem recorte nos oito estilos',async({page})=>{
  await page.goto('/');
  await page.locator('.lesson-card .card-edit').first().click();
  const add=page.locator('.editor-tabs .add-activity');
  await expect(add).toBeVisible();
  for(const width of [405,1200,1366]){
    await page.setViewportSize({width,height:768});
    for(const [uiStyle] of styles){
      await page.evaluate(uiStyle=>Object.assign(document.documentElement.dataset,{uiStyle,theme:'prism'}),uiStyle);
      await add.scrollIntoViewIfNeeded();
      const check=await add.evaluate(btn=>{
        const strip=btn.parentElement, r=btn.getBoundingClientRect(), box=strip.getBoundingClientRect();
        return {fits:r.left>=box.left-1&&r.right<=box.right+1&&r.top>=box.top-1&&r.bottom<=box.bottom+1,
          radius:getComputedStyle(strip).borderRadius, blur:getComputedStyle(strip).backdropFilter,
          overflow:document.documentElement.scrollWidth-innerWidth};
      });
      expect(check,uiStyle+' '+width).toEqual({fits:true,radius:'0px',blur:'none',overflow:0});
    }
  }
  await add.click();
});
