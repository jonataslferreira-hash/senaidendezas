import { googleClassroom } from './google-classroom.js';
import { r2ApiUrl } from './cloud-files.js';
import { packLesson,unpackLesson } from './file-codec.js';
import { validateLesson } from './lessons.js';
import { hydrateLesson } from './assets.js';
import { canvasFromSlide } from './canvas-data.js';
import { activityBlocks } from './activity-blocks.js';
import { exportableSlides } from './export-slide-selection.js';
import { shortPresentationLink } from './room-short-link.js';
import { serviceNetworkMessage } from './service-errors.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const validPublicToken=value=>/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value||'');
// Código curto do link (?p=K7M2QD): sem letras e números parecidos (0/O, 1/I/L).
export const validPublicCode=value=>/^[A-HJKMNP-Z2-9]{6}$/i.test(value||'');
export async function resolvePublicCode(code){
  if(!r2ApiUrl)throw Error('O compartilhamento de apresentações ainda não está configurado.');
  const response=await fetch(r2ApiUrl+'/presentations/code/'+String(code).toUpperCase(),{signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error(response.status===404?'Não encontrei uma apresentação com este código. Confira as letras e os números.':'Não foi possível abrir a apresentação. Tente novamente.');
  const {token}=await response.json();if(!validPublicToken(token))throw Error('Link de apresentação inválido.');
  return token;
}
const MAX_PORTABLE_BYTES=18000;
export function portablePresentation(buffer){
  if(buffer.byteLength>MAX_PORTABLE_BYTES)throw Error('Esta aula tem arquivos grandes. Para compartilhar por link, publique a atualização do Worker (cloudflare/wrangler.toml) e tente novamente.');
  return btoa(String.fromCharCode(...new Uint8Array(buffer))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
function publicDeck(data){return {lesson:validateLesson(data?.publicPresentation===1 ? data.lesson : data),allowCopy:data?.publicPresentation===1 && data.allowCopy===true};}
export async function loadPublicPresentationInfo(token){
  if(token==='portable'){
    const encoded=new URLSearchParams(location.hash.slice(1)).get('deck')||'';
    if(!/^[A-Za-z0-9_-]+$/.test(encoded)||encoded.length>24000)throw Error('O link portátil está incompleto ou é inválido.');
    try{return publicDeck(await unpackLesson(new Blob([Uint8Array.from(atob(encoded.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))])));}catch{throw Error('Não foi possível abrir esta cópia. Peça um novo link de apresentação.');}
  }

  if(!validPublicToken(token))throw Error('Link de apresentação inválido.');
  if(!r2ApiUrl)throw Error('O compartilhamento de apresentações ainda não está configurado.');
  const response=await fetch(r2ApiUrl+'/presentations/'+token,{signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error(response.status===404?'Esta apresentação não está disponível. O link pode ter sido revogado.':'Não foi possível carregar a apresentação. Tente novamente.');
  return publicDeck(await unpackLesson(await response.blob()));
}
export async function loadPublicPresentation(token){return (await loadPublicPresentationInfo(token)).lesson;}
export class PresentationSharing {
  constructor(studio){this.studio=studio;this.open=false;this.busy=false;this.message='';this.link='';
    studio.root.addEventListener('click',e=>{const b=e.target.closest('[data-publish-action]');if(b&&!this.busy)this.action(b.dataset.publishAction).catch(error=>{this.message=error.message;this.problemSlideId=error.lessonSlideId||'';this.busy=false;studio.callbacks.render();});});
    studio.root.addEventListener('account-changed',()=>{this.open=false;this.link='';this.token='';this.code='';});
  }
  show(){if(!this.studio.account.user){this.studio.account.show('login');return;}this.open=true;this.message='';this.problemSlideId='';this.lessonId=this.studio.draft.id;this.uid=this.studio.account.user.id;this.link='';this.token='';this.mode='cloud';this.allowCopy=false;this.registryUnavailable=false;try{const saved=JSON.parse(localStorage.getItem('sl-public-presentation:'+this.uid+':'+this.lessonId)||'null');if(saved&&(validPublicToken(saved.token)||(saved.token==='portable'&&saved.mode==='portable'))){this.token=saved.token;this.link=saved.link;this.mode=saved.mode||'cloud';this.allowCopy=saved.allowCopy===true;this.code=validPublicCode(saved.code)?saved.code:'';if(this.code&&this.mode==='cloud')this.link=this.shortLink();}}catch{}this.busy=true;this.studio.callbacks.render();this.loadRegistry(this.uid,this.lessonId);}
  async registryRead(uid,lesson){const {data,error}=await this.studio.account.client.from('presentation_links').select('token,code,allow_copy').eq('user_id',uid).eq('lesson_id',lesson).maybeSingle();if(error)throw error;return data;}
  async registryInsert(uid,lesson,entry){const {error}=await this.studio.account.client.from('presentation_links').insert({user_id:uid,lesson_id:lesson,token:entry.token,code:entry.code||'',allow_copy:entry.allowCopy===true});if(error)throw error;}
  useRegistry(entry){this.token=entry.token;this.code=validPublicCode(entry.code)?entry.code:'';this.mode='cloud';this.allowCopy=entry.allow_copy===true;const url=this.siteUrl();url.searchParams.set('presentation',this.token);this.link=this.code?this.shortLink():url.href;this.save();}
  async loadRegistry(uid,lesson){
    try{let record=await this.registryRead(uid,lesson);if(!record&&validPublicToken(this.token)){try{await this.registryInsert(uid,lesson,{token:this.token,code:this.code,allowCopy:this.allowCopy});record={token:this.token,code:this.code,allow_copy:this.allowCopy};}catch{record=await this.registryRead(uid,lesson);if(!record)throw Error('Não foi possível guardar o link na conta.');}}
      if(!this.open||this.uid!==uid||this.lessonId!==lesson)return;if(record&&validPublicToken(record.token))this.useRegistry(record);/* Preserve o endereço já divulgado, inclusive links antigos sem código curto. */
    }catch{if(this.uid===uid&&this.lessonId===lesson)this.message='Não foi possível consultar os links salvos na conta. Confira a conexão antes de criar outro link.';this.registryUnavailable=true;}
    finally{if(this.uid===uid&&this.lessonId===lesson){this.busy=false;if(this.open)this.studio.callbacks.render();}}
  }
  // Enfileira versões salvas; não publica notas e não troca o token/código.
  queueSync(draft){
    const uid=this.studio.account.user?.id;if(!uid||!draft?.id)return;
    let snapshot;try{snapshot=structuredClone(draft);}catch{return;}
    const lessonId=draft.id;
    this.syncQueue=(this.syncQueue||Promise.resolve()).catch(()=>{}).then(async()=>{
      if(this.studio.account.user?.id!==uid)return;
      const record=await this.registryRead(uid,lessonId);
      if(!record||!validPublicToken(record.token))return;
      const lesson=validateLesson(await hydrateLesson(snapshot,true));
      lesson.slides=lesson.slides.map(slide=>({...canvasFromSlide(slide),note:''}));
      const packed=await packLesson({publicPresentation:1,allowCopy:record.allow_copy===true,lesson});
      const blob=new Blob([packed.buffer],{type:packed.compressed?'application/gzip':'application/json'});
      if(this.studio.account.user?.id!==uid)return;
      await this.request('/presentations/'+record.token,{method:'PUT',body:blob,headers:{'Content-Type':blob.type}});
      if(this.lessonId===lessonId&&this.uid===uid){this.syncStatus='updated';if(this.open){this.message='Link atualizado com a versão salva.';this.studio.callbacks.render();}}
    }).catch(error=>{
      if(this.studio.account.user?.id!==uid)return;
      this.syncStatus='failed';
      if(this.open&&this.lessonId===lessonId){this.message='Não foi possível atualizar o link. Confira a conexão e a configuração do servidor.';this.studio.callbacks.render();}
      this.studio.callbacks.toast('A aula foi salva, mas o link público não pôde ser atualizado.');
    });
  }
  siteUrl(){const local=/^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/.test(location.hostname)||location.hostname.endsWith('.e2b.app');let base;try{if(local)base=localStorage.getItem('sl-public-url');}catch{}const url=new URL(base||(local?'https://jonataslferreira-hash.github.io/senaidendezas/':location.origin+location.pathname));url.search='';url.hash='';return url;}
  save(){try{localStorage.setItem('sl-public-presentation:'+this.uid+':'+this.lessonId,JSON.stringify({token:this.token,link:this.link,mode:this.mode,code:this.code||'',allowCopy:this.allowCopy}));}catch{}}
  // No Pages, o redirecionamento fixo preserva o código no fragmento;
  // em outras hospedagens usamos o parâmetro ?p=, sem serviços externos.
  shortLink(){const url=this.siteUrl();if(url.origin==='https://jonataslferreira-hash.github.io'&&/^\/senaidendezas\/(?:index\.html)?$/.test(url.pathname))return shortPresentationLink(this.code);url.searchParams.set('p',this.code);return url.href;}
  // Links antigos ganham um código curto na primeira vez que a janela abre.
  async upgradeCode(){const token=this.token;try{const response=await this.request('/presentations/'+token+'/code',{method:'POST'}),result=await response.json();if(this.token!==token||!validPublicCode(result.code))return;this.code=result.code;this.link=this.shortLink();this.save();await this.studio.account.client.from('presentation_links').update({code:this.code}).eq('user_id',this.uid).eq('lesson_id',this.lessonId).eq('token',token);if(this.open)this.studio.callbacks.render();}catch{/* servidor ainda sem códigos curtos: o link longo continua valendo */}}
  markup(){if(!this.open)return '';return `<dialog class="group-dialog publish-dialog" data-publish-dialog aria-labelledby="publish-title"><header class="dialog-title-row"><h2 id="publish-title">Compartilhar apresentação</h2><button type="button" class="group-close" data-publish-action="close" aria-label="Fechar compartilhamento"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header>${this.link?`${this.code?`<div class="publish-code"><span>Código da apresentação</span><strong aria-label="Código ${esc(this.code.split('').join(' '))}">${esc(this.code.slice(0,3))}<i></i>${esc(this.code.slice(3))}</strong><small>ou escreva o link</small><code>${esc(this.link.replace(/^https?:\/\//,''))}</code></div>`:''}<div class="publish-qr" data-publish-qr hidden><img alt="QR Code que abre a apresentação"></div>${this.code?'':`<code class="publish-direct-link">${esc(this.link)}</code>`}<div class="publish-actions"><button type="button" class="studio-btn accent" data-publish-action="copy">Copiar link</button><button type="button" class="studio-btn quiet" data-publish-action="classroom">Google Classroom</button><a class="studio-btn quiet" href="${esc(this.link)}" target="_blank" rel="noopener">Abrir apresentação</a><button type="button" class="studio-btn quiet" data-publish-action="revoke">${this.mode==='portable'?'Remover link deste navegador':'Desativar link'}</button></div><p>${this.allowCopy?'Este link permite salvar uma cópia na conta.':'Este link não oferece a opção de salvar cópia.'}</p><p>Ao salvar, a atualização do link depende da conexão e do servidor.</p>${this.mode==='cloud'?'<button type="button" class="studio-btn quiet" data-publish-action="sync">Atualizar link agora</button>':''}`:`<label class="publish-copy-option"><input type="checkbox" data-publish-copy><span><strong>Permitir salvar uma cópia</strong><small>Pessoas com conta poderão guardar esta apresentação na própria biblioteca.</small></span></label><button type="button" class="studio-btn accent" data-publish-action="create" ${this.busy||this.registryUnavailable?'disabled':''}>${this.busy?'Preparando…':'Criar link de apresentação'}</button>`}<div class="publish-file-options"><strong>Enviar arquivo ao Google Classroom</strong><div><button type="button" class="studio-btn quiet" data-publish-action="file-pdf">Enviar PDF</button><button type="button" class="studio-btn quiet" data-publish-action="file-pptx">Enviar PPTX</button></div></div>${this.mode==='portable'?'<p class="publish-portable-note">Cópia portátil: não depende do servidor. Quem tiver o link continuará com acesso; remover daqui não revoga cópias já enviadas.</p>':''}<p role="status" class="publish-message">${esc(this.message)}</p>${this.problemSlideId?'<button type="button" class="studio-btn quiet" data-publish-action="locate">Ir para o item com erro</button>':''}</dialog>`;}
  // QR Code do link, para abrir a apresentação pelo celular sem digitar nada.
  async paintQR(dialog){
    const box=dialog.querySelector('[data-publish-qr]'),link=this.link;if(!box||!link)return;
    try{
      if(this.qr?.link!==link){const {default:QRCode}=await import('qrcode');this.qr={link,src:await QRCode.toDataURL(link,{width:440,margin:2})};}
      if(!box.isConnected||this.link!==link)return;
      box.querySelector('img').src=this.qr.src;box.hidden=false;
    }catch{/* link grande demais para um QR Code: fica só o texto */}
  }
  mount(){const dialog=this.studio.root.querySelector('[data-publish-dialog]');if(dialog)this.paintQR(dialog);if(dialog&&!dialog.open){dialog.showModal();dialog.addEventListener('cancel',e=>{e.preventDefault();if(!this.busy){this.open=false;this.studio.callbacks.render();}});}}
  async request(path,options){const {data}=await this.studio.account.client.auth.getSession();if(!data.session)throw Error('Entre na conta para compartilhar uma aula.');if(!r2ApiUrl)throw Error('O compartilhamento precisa ser ativado no Worker.');let response;try{response=await fetch(r2ApiUrl+path,{...options,signal:AbortSignal.timeout(30000),headers:{...options?.headers,Authorization:'Bearer '+data.session.access_token}});}catch{throw Error(serviceNetworkMessage('o servidor de compartilhamento'));}if(!response.ok){const error=Error(response.status===404?'O servidor de compartilhamento precisa de atualização.':'Não foi possível compartilhar a apresentação. Confira a conexão e a conta.');error.status=response.status;throw error;}return response;}
  async action(action){
    if(action==='close'){this.open=false;this.studio.callbacks.render();return;}
    if(action==='locate'){
      const slide=this.studio.draft.slides.findIndex(s=>s.id===this.problemSlideId);
      const block=activityBlocks(this.studio.draft).find(b=>b.items.includes(this.problemSlideId));
      if(block)this.studio.selectBlock(block.id);
      if(slide>=0)this.studio.index=slide;
      this.open=false;this.studio.writeRoute();this.studio.callbacks.render();return;
    }
    if(action==='file-pdf'||action==='file-pptx'){
      if(!exportableSlides(this.studio.draft).length)throw Error('Adicione um slide comum para exportar. As atividades interativas não são incluídas no arquivo.');
      const format=action.slice(5),draft=this.studio.draft;
      googleClassroom.open({title:draft.title||'Atividade Storage Lab',link:this.link||'',file:{format,generate:async()=>{const {exportSlides}=await import('./export-slides.js');return exportSlides(draft,format,()=>{},{download:false});}}});return;
    }
    if(action==='classroom'){googleClassroom.open({link:this.link,title:this.studio.draft?.title||'Atividade Storage Lab'});return;}
    if(action==='sync'){this.message='Atualizando link…';this.studio.callbacks.render();await this.studio.saveLocalEditor();return;}
    if(action==='copy'){try{await navigator.clipboard.writeText(this.link);this.message='Link copiado.';}catch{this.message='Copie o link exibido acima.';}this.studio.callbacks.render();return;}
    if(action==='revoke'){if(this.mode!=='portable'){try{await this.request('/presentations/'+this.token,{method:'DELETE'});}catch(e){if(e.status!==404)throw e;}const {error}=await this.studio.account.client.from('presentation_links').delete().eq('user_id',this.uid).eq('lesson_id',this.lessonId).eq('token',this.token);if(error)throw Error('O link foi desativado, mas não foi possível limpar o registro na conta. Tente novamente.');}this.link='';this.token='';this.code='';try{localStorage.removeItem('sl-public-presentation:'+this.uid+':'+this.lessonId);}catch{}this.message=this.mode==='portable'?'Link removido deste navegador. Cópias enviadas continuam funcionando.':'Link desativado.';this.mode='cloud';this.studio.callbacks.render();return;}
    if(action==='create'){
      if(this.registryUnavailable)throw Error('Confira a conexão antes de criar outro link.');
      const uid=this.studio.account.user?.id;this.allowCopy=Boolean(this.studio.root.querySelector('[data-publish-copy]')?.checked);this.busy=true;this.message='';this.problemSlideId='';this.studio.callbacks.render();
      if(this.studio.groups.live)await this.studio.groups.live.persist();
      const lesson=validateLesson(await hydrateLesson(this.studio.draft,true));lesson.slides=lesson.slides.map(s=>({...canvasFromSlide(s),note:''}));
      const packed=await packLesson({publicPresentation:1,allowCopy:this.allowCopy,lesson}),blob=new Blob([packed.buffer],{type:packed.compressed?'application/gzip':'application/json'});
      if(this.studio.account.user?.id!==uid)throw Error('A conta mudou. Abra o compartilhamento novamente.');
      let result,portable='';this.mode='cloud';
      try{const response=await this.request('/presentations',{method:'POST',body:blob,headers:{'Content-Type':blob.type}});result=await response.json();if(!validPublicToken(result.token))throw Error('O servidor retornou um link inválido.');}
      catch(error){if(error.status!==404)throw error;throw Error('O compartilhamento permanente precisa estar ativo no servidor.');}
      if(!portable){try{await this.registryInsert(uid,this.lessonId,{token:result.token,code:result.code,allowCopy:this.allowCopy});}catch(error){let existing;try{existing=await this.registryRead(uid,this.lessonId);}catch{}try{await this.request('/presentations/'+result.token,{method:'DELETE'});}catch{}if(existing&&validPublicToken(existing.token)){this.useRegistry(existing);this.busy=false;this.message='Esta aula já possui um link ativo.';this.studio.callbacks.render();return;}throw Error('Não foi possível guardar o link na conta. Tente novamente.');}}
      this.token=result.token;this.code=!portable&&validPublicCode(result.code)?result.code.toUpperCase():'';
      if(this.code)this.link=this.shortLink();else{const url=this.siteUrl();url.searchParams.set('presentation',result.token);if(portable)url.hash='deck='+portable;this.link=url.href;}
      this.save();
      this.busy=false;this.studio.callbacks.render();
    }
  }
}
