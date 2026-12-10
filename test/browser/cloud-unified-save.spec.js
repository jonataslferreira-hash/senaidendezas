import {test,expect} from '@playwright/test';
import {mockAccounts} from './auth-fixture.js';
import {newLesson} from '../../src/lessons.js';
import {gunzipSync} from 'node:zlib';

async function setup(page){
 await page.setViewportSize({width:390,height:844});
 await mockAccounts(page);
 const lesson=newLesson();lesson.title='Aula de teste';
 await page.addInitScript(lesson=>{localStorage.setItem('sl-tour','done');localStorage.setItem('sl-auto-save','0');if(!localStorage.getItem('storage-lab-lessons-v1'))localStorage.setItem('storage-lab-lessons-v1',JSON.stringify([lesson]));},lesson);
 const state={remote:null,puts:0,fail:false};
 await page.route('https://storage-lab-files.lagujf.workers.dev/lessons**',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  if(path==='/lessons')return route.fulfill({json:state.remote?[{path:'r2:'+lesson.id,id:lesson.id,title:state.remote.title,bytes:100,updatedAt:new Date().toISOString()}]:[]});
  if(path.endsWith('/cover'))return route.fulfill(req.method()==='PUT'?{json:{ok:true}}:{status:404});
  if(req.method()==='PUT'){
   state.puts++;if(state.fail)return route.fulfill({status:503,json:{error:'unavailable'}});
   let bytes=req.postDataBuffer();if(bytes[0]===31)bytes=gunzipSync(bytes);state.remote=JSON.parse(bytes.toString());return route.fulfill({json:{ok:true}});
  }
  return state.remote?route.fulfill({json:state.remote}):route.fulfill({status:404});
 });
 await page.goto('/?page=library');await page.getByRole('button',{name:'Editar aula: Aula de teste'}).click();
 return {lesson,state};
}
async function rename(page,title){
 await page.getByRole('button',{name:'Opções da aula'}).click();await page.locator('#editor-actions').getByRole('button',{name:'Editar título e descrição'}).click();
 await page.getByLabel('Título da aula',{exact:true}).fill(title);await page.getByRole('button',{name:'Salvar alterações',exact:true}).click();
}

test('após salvar na nuvem mantém origem vinculada e um botão salva as duas cópias',async({page})=>{
 const {lesson,state}=await setup(page);const bar=page.locator('.editor-command-row');
 await expect(bar.getByRole('button',{name:'Salvar na nuvem',exact:true})).toBeVisible();await expect(bar.getByRole('button',{name:'Salvar neste dispositivo',exact:true})).toBeVisible();
 await bar.getByRole('button',{name:'Salvar na nuvem',exact:true}).click();
 const unified=bar.getByRole('button',{name:'Salvar neste dispositivo e na nuvem',exact:true});await expect(unified).toBeVisible();await expect(unified).toBeDisabled();
 await expect(bar.getByRole('button',{name:'Salvar na nuvem',exact:true})).toHaveCount(0);await expect(bar.getByRole('button',{name:'Salvar neste dispositivo',exact:true})).toHaveCount(0);
 await expect(page.locator('#toast')).toContainText('Aula salva neste dispositivo e na nuvem.');await expect(page.locator('#toast')).not.toContainText('Compressão');
 await rename(page,'Atualizada nos dois');await expect(unified).toBeEnabled();await unified.click();await expect.poll(()=>state.remote?.title).toBe('Atualizada nos dois');expect(state.remote.id).toBe(lesson.id);
 await expect.poll(()=>page.evaluate(id=>JSON.parse(localStorage.getItem('storage-lab-lessons-v1')).find(l=>l.id===id)?.title,lesson.id)).toBe('Atualizada nos dois');
 await page.reload();await expect(page.locator('.editor-title')).toHaveText('Atualizada nos dois');await expect(page.locator('.editor-command-row').getByRole('button',{name:'Salvar neste dispositivo e na nuvem',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Voltar',exact:true}).click();
 const local=page.locator('.lesson-card:not(.cloud-lesson-card)').filter({hasText:'Atualizada nos dois'}),cloud=page.locator('.cloud-lesson-card').filter({hasText:'Atualizada nos dois'});
 await expect(local).toBeVisible();await expect(cloud).toBeVisible();await local.getByRole('button',{name:/Editar aula:/}).click();
 await expect(page.locator('.editor-command-row').getByRole('button',{name:'Salvar na nuvem',exact:true})).toBeVisible();await page.getByRole('button',{name:'Voltar',exact:true}).click();
 await cloud.getByRole('button',{name:'Editar aula ↗'}).click();await expect(page.locator('.editor-command-row').getByRole('button',{name:'Salvar neste dispositivo e na nuvem',exact:true})).toBeVisible();
});

test('falha na nuvem não promete sucesso nem troca os controles antes de salvar',async({page})=>{
 const {state}=await setup(page);state.fail=true;const bar=page.locator('.editor-command-row');
 await bar.getByRole('button',{name:'Salvar na nuvem',exact:true}).click();await expect(page.locator('#toast')).toContainText('Não foi possível acessar o R2');
 await expect(bar.getByRole('button',{name:'Salvar na nuvem',exact:true})).toBeVisible();await expect(bar.getByRole('button',{name:'Salvar neste dispositivo e na nuvem',exact:true})).toHaveCount(0);expect(state.remote).toBeNull();
 state.fail=false;await bar.getByRole('button',{name:'Salvar na nuvem',exact:true}).click();await expect(bar.getByRole('button',{name:'Salvar neste dispositivo e na nuvem',exact:true})).toBeVisible();
 await rename(page,'Edição após falha');state.fail=true;await bar.getByRole('button',{name:'Salvar neste dispositivo e na nuvem',exact:true}).click();await expect(page.locator('#toast')).toContainText('Não foi possível acessar o R2');
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('storage-lab-lessons-v1')).some(l=>l.title==='Edição após falha'))).toBe(true);expect(state.remote.title).toBe('Aula de teste');await expect(bar.getByRole('button',{name:'Salvar neste dispositivo e na nuvem',exact:true})).toBeEnabled();
 state.fail=false;await bar.getByRole('button',{name:'Salvar neste dispositivo e na nuvem',exact:true}).click();await expect.poll(()=>state.remote?.title).toBe('Edição após falha');
});

test('o botão unificado não sobrescreve alterações feitas na nuvem por outro dispositivo',async({page})=>{
 const {state}=await setup(page);const bar=page.locator('.editor-command-row');await bar.getByRole('button',{name:'Salvar na nuvem',exact:true}).click();
 const unified=bar.getByRole('button',{name:'Salvar neste dispositivo e na nuvem',exact:true});await expect(unified).toBeVisible();await rename(page,'Minha versão');
 state.remote={...state.remote,title:'Versão alterada na nuvem'};const before=state.puts;await unified.click();
 await expect(page.locator('#toast')).toContainText('aula na nuvem mudou');expect(state.puts).toBe(before);expect(state.remote.title).toBe('Versão alterada na nuvem');
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('storage-lab-lessons-v1')).some(l=>l.title==='Minha versão'))).toBe(true);
});
