import {test,expect} from '@playwright/test';
import {createProject} from './project-fixture.js';
import {mockAccounts} from './auth-fixture.js';

async function pinchar(page,context,from=40,to=90){
 const view=await page.locator('.designer-zoom-viewport').boundingBox(),stage=await page.locator('.designer-stage').boundingBox();
 const x=Math.max(view.x+Math.max(from,to)/2+5,Math.min(view.x+view.width-Math.max(from,to)/2-5,stage.x+stage.width/2));
 const y=Math.max(view.y+10,Math.min(view.y+view.height-10,stage.y+stage.height/2));
 const cdp=await context.newCDPSession(page);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:x-from/2,y},{id:2,x:x+from/2,y}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:x-to/2,y},{id:2,x:x+to/2,y}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
}
async function slideScale(page){return Number(await page.locator('.designer-zoom-viewport').evaluate(el=>el.style.getPropertyValue('--zoom-scale')))}

test('barra móvel coloca histórico antes do roteiro e ações sem salvar no menu',async({browser})=>{
 for(const width of [320,390]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true});const page=await context.newPage();
  await page.addInitScript(()=>{localStorage.setItem('sl-tour','done');localStorage.setItem('sl-auto-save','0');});await mockAccounts(page);await page.goto('/');await createProject(page);
  const row=page.locator('.editor-command-row'),undo=row.locator('.mobile-editor-history [data-designer-action=undo]'),redo=row.locator('.mobile-editor-history [data-designer-action=redo]'),route=row.getByRole('button',{name:'Roteiro',exact:true}),save=row.locator('.mobile-primary-actions [data-studio-action=save]'),more=row.getByRole('button',{name:'Opções da aula'});
  await expect(undo).toBeVisible();await expect(route).toBeVisible();await expect(save).toBeVisible();await expect(row.locator('.mobile-primary-actions [data-studio-action=cloud-save]')).toBeVisible();
  const boxes=await Promise.all([undo,redo,route,save,more].map(el=>el.boundingBox()));for(let i=1;i<boxes.length;i++){const prev=boxes[i-1],next=boxes[i];expect(next.y>prev.y+1 || next.x>prev.x).toBe(true);}for(const box of boxes)expect(box.x+box.width).toBeLessThanOrEqual(width+1);
  await expect(save.locator('span')).toBeHidden();expect(await save.locator('svg path').getAttribute('d')).toMatch(/^M12 16V3/);
  await more.click();await expect(row.locator('#editor-actions .editor-save-controls')).toBeHidden();await expect(row.locator('#editor-actions [data-studio-action=save]')).toBeHidden();await expect(row.locator('#editor-actions [data-studio-action=cloud-save]')).toBeHidden();
  await context.close();
 }
});

test('zoom usa somente gestos, aumenta e reduz o slide sem alterar o site',async({browser})=>{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const page=await context.newPage();await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');await createProject(page);
 const viewport=page.locator('.designer-zoom-viewport'),object=page.locator('.designer-stage .canvas-object').first(),before=await object.getAttribute('style');
 await expect(page.locator('[data-slide-zoom],.slide-zoom-controls')).toHaveCount(0);
 await pinchar(page,context,40,100);await expect.poll(()=>slideScale(page)).toBeGreaterThan(2);expect(await page.evaluate(()=>visualViewport.scale)).toBe(1);expect(await object.getAttribute('style')).toBe(before);
 await pinchar(page,context,100,20);await expect.poll(()=>slideScale(page)).toBe(1);await context.close();
});

test('arrastar um elemento ampliado e desfazer continua funcionando no toque',async({browser})=>{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const page=await context.newPage();await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');await createProject(page);
 await pinchar(page,context,40,60);const stage=page.locator('.designer-stage'),object=stage.locator('.canvas-object[data-type=text]').first(),viewport=page.locator('.designer-zoom-viewport');const objectBox=await object.boundingBox(),viewBox=await viewport.boundingBox();
 const x=Math.max(viewBox.x+12,objectBox.x+20),y=Math.max(viewBox.y+12,objectBox.y+20);const before=await object.evaluate(node=>parseFloat(node.style.left));const cdp=await context.newCDPSession(page);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+25,y:y+5,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await expect.poll(()=>object.evaluate(node=>parseFloat(node.style.left))).toBeGreaterThan(before+1);const undo=page.locator('.mobile-editor-history [data-designer-action=undo]');await expect(undo).toBeEnabled();await undo.click();await expect.poll(()=>object.evaluate(node=>parseFloat(node.style.left))).toBeCloseTo(before,1);expect(await slideScale(page)).toBeGreaterThan(1);await context.close();
});

test('pinça iniciada sobre objeto desfaz movimento acidental do primeiro dedo',async({browser})=>{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const page=await context.newPage();await page.addInitScript(()=>{localStorage.setItem('sl-tour','done');localStorage.setItem('sl-auto-save','0');});await page.goto('/');await createProject(page);await page.locator('.designer-stage').scrollIntoViewIfNeeded();
 const object=page.locator('.designer-stage .canvas-object[data-type=text]').first(),box=await object.boundingBox(),before=await object.evaluate(el=>[el.style.left,el.style.top,el.style.width,el.style.height]),viewport=await page.locator('.designer-zoom-viewport').boundingBox(),x=Math.max(viewport.x+15,box.x+20),y=Math.max(viewport.y+15,box.y+15),cdp=await context.newCDPSession(page);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:x+10,y:y+4}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:x+10,y:y+4},{id:2,x:x+50,y:y+4}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:x-10,y:y+4},{id:2,x:x+85,y:y+4}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await expect.poll(()=>slideScale(page)).toBeGreaterThan(1.5);expect(await object.evaluate(el=>[el.style.left,el.style.top,el.style.width,el.style.height])).toEqual(before);await expect(page.locator('.mobile-editor-history [data-designer-action=undo]')).toBeDisabled();await context.close();
});

test('salvamento móvel local e na nuvem continuam disponíveis sem entrar nos três pontos',async({browser})=>{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const page=await context.newPage();await page.addInitScript(()=>{localStorage.setItem('sl-tour','done');localStorage.setItem('sl-auto-save','0');});await mockAccounts(page);let uploads=0;
 await page.route('https://storage-lab-files.lagujf.workers.dev/lessons**',route=>{const request=route.request(),path=new URL(request.url()).pathname;if(path==='/lessons')return route.fulfill({json:[]});if(request.method()==='PUT'){uploads++;return route.fulfill({json:{ok:true}});}return route.fulfill({status:404});});
 await page.goto('/');await createProject(page);await page.locator('.designer-stage .canvas-object[data-type=text]').first().click();await page.locator('[data-designer-action="mobile-object-edit"]').click();await page.getByLabel('Texto do elemento',{exact:true}).fill('Meu conteúdo local');
 const row=page.locator('.mobile-primary-actions');await row.getByRole('button',{name:'Salvar neste dispositivo',exact:true}).click();await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('storage-lab-lessons-v1')).some(l=>JSON.stringify(l).includes('Meu conteúdo local')))).toBe(true);
 await row.getByRole('button',{name:'Salvar na nuvem',exact:true}).click();await expect.poll(()=>uploads).toBeGreaterThan(0);await expect(row.getByRole('button',{name:'Salvar neste dispositivo e na nuvem',exact:true})).toBeVisible();await expect(row.getByRole('button',{name:'Salvar neste dispositivo',exact:true})).toHaveCount(0);await expect(row.getByRole('button',{name:'Salvar na nuvem',exact:true})).toHaveCount(0);await context.close();
});

test('slide amplia na área inteira do editor e permite chegar aos quatro cantos',async({browser})=>{
 const context=await browser.newContext({viewport:{width:390,height:717},isMobile:true,hasTouch:true});const page=await context.newPage();await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');await createProject(page);
 const view=page.locator('.designer-zoom-viewport'),stage=page.locator('.designer-stage'),wrap=page.locator('.designer-stage-wrap');const initial=await stage.boundingBox(),area=await view.boundingBox(),work=await wrap.boundingBox();
 // A área disponível inclui os espaços acima e abaixo do slide, não só sua proporção original.
 expect(area.height).toBeGreaterThan(initial.height+50);expect(area.height).toBeGreaterThan(work.height*.75);
 const cdp=await context.newCDPSession(page),x=initial.x+initial.width/2,y=initial.y+initial.height/2;
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:x-20,y},{id:2,x:x+20,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:x-55,y},{id:2,x:x+55,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 const enlarged=await stage.boundingBox();expect(enlarged.width).toBeGreaterThan(initial.width*2);expect(enlarged.height).toBeGreaterThan(initial.height*2);expect(await page.evaluate(()=>visualViewport.scale)).toBe(1);
 const sizes=await view.evaluate(el=>({width:el.clientWidth,height:el.clientHeight,scrollWidth:el.scrollWidth,scrollHeight:el.scrollHeight}));expect(sizes.scrollWidth).toBeGreaterThan(sizes.width);expect(sizes.scrollHeight).toBeGreaterThan(sizes.height);
 await view.evaluate(el=>{el.scrollLeft=0;el.scrollTop=0});let positions=await view.evaluate(el=>({v:el.getBoundingClientRect().toJSON(),s:el.querySelector('.designer-stage').getBoundingClientRect().toJSON()}));expect(positions.s.left).toBeGreaterThanOrEqual(positions.v.left-1);expect(positions.s.top).toBeGreaterThanOrEqual(positions.v.top-1);
 await view.evaluate(el=>{el.scrollLeft=el.scrollWidth;el.scrollTop=el.scrollHeight});positions=await view.evaluate(el=>({v:el.getBoundingClientRect().toJSON(),s:el.querySelector('.designer-stage').getBoundingClientRect().toJSON()}));expect(positions.s.right).toBeLessThanOrEqual(positions.v.right+1);expect(positions.s.bottom).toBeLessThanOrEqual(positions.v.bottom+1);
 await pinchar(page,context,100,20);const reset=await stage.boundingBox();expect(reset.width).toBeCloseTo(initial.width,0);expect(reset.height).toBeCloseTo(initial.height,0);await context.close();
});

test('dois dedos deslocam a área ampliada sem mover objetos',async({browser})=>{
 const context=await browser.newContext({viewport:{width:390,height:717},isMobile:true,hasTouch:true});const page=await context.newPage();await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');await createProject(page);
 const view=page.locator('.designer-zoom-viewport');await pinchar(page,context,40,120);await view.evaluate(el=>{el.scrollLeft=0;el.scrollTop=0});
 const stage=page.locator('.designer-stage'),object=stage.locator('.canvas-object').first(),before=await object.getAttribute('style'),box=await view.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2,cdp=await context.newCDPSession(page);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:x-35,y:y+20},{id:2,x:x+35,y:y+20}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:x-95,y:y-40},{id:2,x:x-25,y:y-40}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 const offset=await view.evaluate(el=>({x:el.scrollLeft,y:el.scrollTop}));expect(offset.x).toBeGreaterThan(10);expect(offset.y).toBeGreaterThan(10);expect(await object.getAttribute('style')).toBe(before);await context.close();
});

test('pinça de enquadrar imagem continua alterando a imagem, não o zoom do slide',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('sl-tour','done'));await page.goto('/');await createProject(page);await page.locator('[data-designer-action=image]').click();
 const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=200;c.height=150;const ctx=c.getContext('2d');ctx.fillStyle='#4488aa';ctx.fillRect(0,0,200,150);return c.toDataURL().split(',')[1]});
 await page.locator('dialog.image-replacement input[type=file]').setInputFiles({name:'foto.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});await expect(page.locator('dialog.image-replacement')).toHaveCount(0);
 await page.getByRole('button',{name:'Enquadrar imagem',exact:true}).click();await page.setViewportSize({width:390,height:717});
 const image=page.locator('.designer-stage .canvas-object[data-type=image]'),box=await image.boundingBox(),view=await page.locator('.designer-zoom-viewport').boundingBox();const x=Math.max(view.x+50,Math.min(view.x+view.width-50,box.x+box.width/2)),y=Math.max(view.y+30,Math.min(view.y+view.height-30,box.y+box.height/2));
 const before=await image.locator('img').evaluate(el=>el.style.transform),cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:x-15,y},{id:2,x:x+15,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:x-32,y},{id:2,x:x+32,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await expect.poll(()=>image.locator('img').evaluate(el=>el.style.transform)).not.toBe(before);expect(await slideScale(page)).toBe(1);
});
