import { createUuid } from './uuid.js';
import {routeParams} from './editor-route.js';
import { Y,encode,decode,writeLesson,readLesson } from './collaboration-core.js';
import { LiveDocument } from './collaboration-live.js';
import { rpc,getDocument,getSnapshot,putSnapshot,groupRequest } from './collaboration-api.js';
import { hydrateLesson,archiveImportedPages } from './assets.js';
import { validateLesson } from './lessons.js';
import { canvasFromSlide } from './canvas-data.js';
import { studioIcon } from './studio-icons.js';
import './groups.css';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uuid=/^[a-f0-9-]{36}$/i;
export class GroupsPanel {
  constructor(studio){
    this.studio=studio;this.client=studio.account.client;this.documents=[];this.groups=[];this.lessonIds=new Map();this.resolvedSharedDocuments=new Set();this.sharedLessons=new Map();this.snapshotTasks=new Map();this.photos=new Map();this.message='';this.status='';this.opening=null;this.members=[];this.role='';this.inviteQuery='';this.inviteRole='editor';this.inviteContacts=[];this.inviteMatches=[];this.inviteGeneration=0;this.inviteHighlight=-1;this.inviteSuppressed=false;
    studio.root.addEventListener('click',e=>{const b=e.target.closest('[data-group-action]');if(b&&!b.disabled)this.action(b.dataset.groupAction,b).catch(error=>{this.message=error.message;studio.callbacks.toast(error.message);this.paint();});});
    studio.root.addEventListener('input',e=>{if(e.target.id!=='collaborator-email')return;this.inviteQuery=e.target.value;this.inviteHighlight=-1;this.inviteSuppressed=false;this.paintInviteSuggestions();});
    studio.root.addEventListener('change',e=>{if(e.target.id==='invite-role')this.inviteRole=e.target.value;});
    studio.root.addEventListener('click',e=>{const item=e.target.closest('[data-invite-choice]');if(item)this.selectInviteContact(Number(item.dataset.inviteChoice));});
    studio.root.addEventListener('keydown',e=>{if(e.target.id!=='collaborator-email')return;if(e.key==='Escape'&&this.inviteMatches.length){e.preventDefault();e.stopPropagation();this.inviteMatches=[];this.inviteSuppressed=true;this.paintInviteSuggestions(true);return;}if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(!this.inviteMatches.length)return;e.preventDefault();this.inviteHighlight=this.inviteHighlight<0?(e.key==='ArrowDown'?0:this.inviteMatches.length-1):(this.inviteHighlight+(e.key==='ArrowDown'?1:-1)+this.inviteMatches.length)%this.inviteMatches.length;this.paintInviteSuggestions(true);}else if(e.key==='Enter'&&this.inviteHighlight>=0){e.preventDefault();this.selectInviteContact(this.inviteHighlight);}});
    studio.root.addEventListener('change',e=>{if(!e.target.matches('[data-group-role]'))return;const input=e.target;input.disabled=true;rpc(this.client,'sl_set_collaborator_role',{p_document_id:this.live.row.id,p_user_id:input.dataset.groupRole,p_role:input.value}).then(()=>this.refreshMembers()).then(()=>studio.callbacks.render()).catch(error=>{input.disabled=false;this.message=error.message;this.paint();});});
    studio.root.addEventListener('compositionstart',()=>{if(this.live)this.live.composing=true;});
    studio.root.addEventListener('compositionend',()=>{if(this.live){this.live.composing=false;this.live.schedule();this.live.drain();}});
    studio.root.addEventListener('account-changed',()=>{
      if(this.opening&&this.opening.uid!==studio.account.user?.id){this.opening=null;studio.callbacks.render();}
      if(this.live&&!this.live.current()){try{this.live.close();}catch{/* já encerrada */}this.live=null;studio.draft=null;studio.dirty=false;studio.view='library';studio.callbacks.render();}
      this.inviteGeneration++;this.inviteContacts=[];this.inviteMatches=[];this.inviteQuery='';this.documents=[];this.groups=[];this.lessonIds.clear();this.resolvedSharedDocuments.clear();this.sharedLessons.clear();this.snapshotTasks.clear();this.resume().catch(e=>{this.message=e.message;this.studio.callbacks.toast(e.message);this.paint();});
    });
    queueMicrotask(()=>this.resume().catch(e=>{this.message=e.message;this.studio.callbacks.toast(e.message);this.paint();}));
  }
  get canEdit(){return !this.live||['owner','editor'].includes(this.role);}
  get canComment(){return !this.live||['owner','editor','commenter'].includes(this.role);}
  associationKey(){return 'sl-group-lessons:'+(this.studio.account.user?.id||'');}
  rememberLesson(documentId,lessonId){
    this.lessonIds.set(documentId,lessonId);
    try { localStorage.setItem(this.associationKey(),JSON.stringify([...this.lessonIds])); } catch {}
  }
  isShared(lessonId){
    return this.documents.some(row=>this.lessonIds.get(row.id)===lessonId);
  }
  loadSnapshot(row,uid=this.studio.account.user?.id){
    const key=uid+':'+row.id+':'+row.revision,cached=this.snapshotTasks.get(key);if(cached)return cached;
    const task=getSnapshot(this.client,row).finally(()=>{if(this.snapshotTasks.get(key)===task)this.snapshotTasks.delete(key);});
    this.snapshotTasks.set(key,task);return task;
  }
  async resolveSharedLessons(uid){
    const missing=this.documents.filter(row=>this.sharedLessons.get(row.id)?.revision!==row.revision);
    for(const row of missing){
      if(this.studio.account.user?.id!==uid)return;
      try{
        const current=await getDocument(this.client,row.id),payload=await this.loadSnapshot(current,uid);
        if(this.studio.account.user?.id!==uid)return;
        const doc=new Y.Doc();
        try{
          Y.applyUpdate(doc,decode(payload.state),'snapshot');
          const lesson=readLesson(doc);
          if(typeof lesson?.id==='string'){this.rememberLesson(row.id,lesson.id);this.sharedLessons.set(row.id,{revision:current.revision,lesson});}
          this.resolvedSharedDocuments.add(row.id);
        }finally{doc.destroy();}
      }catch{/* Keep the lesson available; try again after the next library refresh. */}
    }
  }
  async refreshMembers(){if(!this.live)return;const live=this.live;const rows=await rpc(this.client,'sl_collaborators',{p_document_id:live.row.id});if(this.live!==live)return;this.members=Array.isArray(rows)?rows:[];const previousRole=this.role;this.role=this.members.find(m=>m.user_id===this.studio.account.user?.id)?.role||'viewer';for(const p of this.members)this.studio.people.load(p.user_id);if(this.role!==previousRole&&live.realtimeConnected){live.status=this.canEdit?'Edição ao vivo conectada':'Acompanhando a aula ao vivo';live.trackPosition();live.paint();}}
  markup(){
    const cards=this.documents.map(d=>{
      const lesson=this.sharedLessons.get(d.id)?.lesson,cover=lesson?.thumbnail,slides=lesson?.slides?.filter(slide=>!slide.poll).length||0;
      return `<button type="button" class="shared-card" data-group-action="open" data-doc="${esc(d.id)}"><span class="shared-card-art">${cover?`<img src="${esc(cover)}" alt="" loading="lazy">`:`<span class="shared-card-mark">${studioIcon('collaborate')}</span>`}</span><span class="shared-card-copy"><strong>${esc(d.title)}</strong><small>${slides?slides+' slides · ':''}Aula compartilhada</small><span class="shared-card-open">Abrir aula ${studioIcon('next')}</span></span></button>`;
    }).join('');
    return `<section class="shared-page">
      <header class="shared-hero">
        <span class="shared-hero-mark">${studioIcon('collaborate')}</span>
        <div class="shared-hero-copy"><h1>Compartilhados</h1><p>${this.documents.length} ${this.documents.length===1?'aula compartilhada':'aulas compartilhadas'}</p></div>
        <button type="button" class="studio-btn quiet shared-refresh" data-group-action="refresh"><span aria-hidden="true">↻</span> Atualizar</button>
      </header>

      <p role="status" data-group-message class="shared-message">${esc(this.message)}</p>
      ${cards?`<div class="shared-grid">${cards}</div>`:`<div class="shared-empty"><span>${studioIcon('collaborate')}</span><strong>Nenhuma aula compartilhada ainda</strong><p>Abra uma aula no editor e convide alguém pelo e-mail. O convite também aparece no Chat.</p></div>`}
    </section>`;
  }
  editorMarkup(){return `${this.shareDialog?`<dialog class="group-dialog collaboration-dialog" data-group-dialog aria-labelledby="collaboration-title"><header class="dialog-title-row"><h2 id="collaboration-title">Compartilhar aula</h2><button type="button" class="group-close" data-group-action="close" aria-label="Fechar colaboração"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header><p>Convide pelo e-mail da conta ou copie o link após criar o convite.</p><label for="collaborator-email">Convidar alguém</label><input id="collaborator-email" type="text" value="${esc(this.inviteQuery)}" autocomplete="off" maxlength="254" placeholder="Busque um contato ou digite o e-mail" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="invite-suggestions" ${this.busy?'disabled':''}><div id="invite-suggestions" class="invite-suggestions" role="listbox" aria-label="Contatos encontrados" hidden></div><div class="collaboration-invite-actions"><div><label for="invite-role">O que a pessoa pode fazer?</label><select id="invite-role"><option value="editor" ${this.inviteRole==='editor'?'selected':''}>Pode editar</option><option value="commenter" ${this.inviteRole==='commenter'?'selected':''}>Pode comentar</option><option value="viewer" ${this.inviteRole==='viewer'?'selected':''}>Pode visualizar</option></select></div><button type="button" class="studio-btn accent" data-group-action="invite" ${this.busy?'disabled':''}>${this.busy?'Preparando convite…':'Enviar convite'}</button></div><p role="status" data-group-message>${esc(this.message)}</p>${this.inviteLink?`<label for="collaborator-link">Link do convite</label><input id="collaborator-link" readonly value="${esc(this.inviteLink)}"><button type="button" class="studio-btn quiet" data-group-action="copy-link">Copiar convite</button>`:''}${this.members.length?`<section class="member-section"><h3>Quem tem acesso (${this.members.length})</h3><div class="collaborator-list">${this.members.slice().sort((a,b)=>Number(b.role==='owner')-Number(a.role==='owner')).map(p=>`<article>${this.studio.people.avatar(p.user_id,p.display_name)}<div><strong>${esc(p.display_name)}</strong><small>${p.role==='owner'?'Dono':p.role==='editor'?'Pode editar':p.role==='commenter'?'Pode comentar':'Pode visualizar'}</small></div>${p.role==='owner'?'':`<select data-group-role="${p.user_id}" aria-label="Permissão de ${esc(p.display_name)}" ${this.role==='owner'?'':'disabled'}>${[['viewer','Visualizar'],['commenter','Comentar'],['editor','Editar']].map(([v,t])=>`<option value="${v}" ${v===p.role?'selected':''}>${t}</option>`).join('')}</select>${this.role==='owner'?`<button type="button" class="remove-member" data-group-action="remove-member" data-member="${esc(p.user_id)}" aria-label="Remover ${esc(p.display_name)} do grupo">Remover</button>`:''}`}</article>`).join('')}</div></section>`:''}</dialog>`:''}`;}
  async loadInviteContacts(forPresence=false){
    const generation=++this.inviteGeneration,uid=this.studio.account.user?.id;
    try{const rows=await rpc(this.client,'sl_list_contacts');if(generation!==this.inviteGeneration||(!this.shareDialog&&!forPresence)||this.studio.account.user?.id!==uid)return;
      this.inviteContacts=(Array.isArray(rows)?rows:[]).filter(c=>c.status==='accepted'&&typeof c.other_name==='string'&&typeof c.other_email==='string'&&uuid.test(c.other_id||''));
      if(forPresence)this.paint();else this.paintInviteSuggestions();
    }catch{if(generation===this.inviteGeneration&&this.shareDialog){this.inviteContacts=[];this.paintInviteSuggestions();}}
  }
  paintInviteSuggestions(preserve=false){
    const input=this.studio.root.querySelector('#collaborator-email'),box=this.studio.root.querySelector('#invite-suggestions');if(!input||!box)return;
    if(!preserve){const norm=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();const query=norm(this.inviteQuery.trim());this.inviteMatches=!this.inviteSuppressed&&query.length>=2?this.inviteContacts.filter(c=>norm(c.other_name).includes(query)||norm(c.other_email).includes(query)).slice(0,8):[];}
    box.hidden=!this.inviteMatches.length;input.setAttribute('aria-expanded',String(!box.hidden));
    if(this.inviteHighlight>=0&&this.inviteMatches[this.inviteHighlight])input.setAttribute('aria-activedescendant','invite-option-'+this.inviteHighlight);else input.removeAttribute('aria-activedescendant');
    box.innerHTML=this.inviteMatches.map((c,i)=>`<button type="button" id="invite-option-${i}" role="option" aria-selected="${i===this.inviteHighlight}" data-invite-choice="${i}">${this.studio.people.avatar(c.other_id,c.other_name)}<span><strong>${esc(c.other_name)}</strong><small>${esc(c.other_email)}</small></span></button>`).join('');
    for(const c of this.inviteMatches)this.studio.people.load(c.other_id).catch(()=>{});
  }
  selectInviteContact(index){const contact=this.inviteMatches[index],input=this.studio.root.querySelector('#collaborator-email');if(!contact||!input)return;this.inviteQuery=contact.other_email;input.value=contact.other_email;this.inviteSuppressed=true;this.inviteMatches=[];this.inviteHighlight=-1;this.paintInviteSuggestions(true);input.focus();}
  presenceAvatar(p){
    const photo=this.studio.people.get(p.uid).photo||this.photos.get(p.uid);
    const index=this.studio.draft?.slides.findIndex(slide=>slide.id===p.slideId)??-1;
    const email=p.uid===this.studio.account.user?.id?this.studio.account.user.email:this.inviteContacts.find(c=>c.other_id===p.uid)?.other_email;
    const inside=Boolean(p.slideId),label=p.name+(index>=0?' · Slide '+(index+1):'')+(p.editing?' · editando agora':inside?' · acompanhando':'');
    return `<span data-inside-slide="${inside}" data-editing="${Boolean(p.editing)}" data-tip="${esc(p.name+(email?'\n'+email:''))}" aria-label="${esc(label)}" tabindex="0" style="--avatar-hue:${parseInt(p.uid.slice(0,4),16)%360}">${photo?`<img src="${esc(photo)}" alt="">`:esc(p.name.slice(0,1).toUpperCase())}</span>`;
  }
  statusMarkup(){return this.live?`<div class="collaborator-avatars" aria-label="Presença dos colaboradores">${Array.from(new Map([{uid:this.live.uid,name:this.live.presenceName()},...this.live.people].map(p=>[p.uid,p])).values()).map(p=>this.presenceAvatar(p)).join('')}</div>`:'';}
  openingMarkup(){
    if(!this.opening)return '';
    const title=this.opening.title?`“${esc(this.opening.title)}”`:'a aula compartilhada';
    const leaving=this.opening.phase==='exit',heading=leaving?'Salvando antes de sair':`Abrindo ${title}`;
    const detail=leaving?'Sincronizando as últimas alterações…':this.opening.phase==='library'?'Preparando os slides para edição…':this.opening.phase==='accept'?'Aceitando o convite e preparando a aula…':'Carregando slides e conectando o compartilhamento…';
    return `<dialog class="group-opening-overlay" data-group-opening-dialog aria-labelledby="group-opening-title" aria-describedby="group-opening-detail" aria-busy="true"><div class="group-opening-card"><span class="group-opening-spinner" aria-hidden="true"><i></i><b></b><em></em></span><span class="group-opening-copy"><strong id="group-opening-title">${heading}</strong><small id="group-opening-detail" role="status" aria-live="polite">${detail}</small></span></div></dialog>`;
  }
  paint(){
    if(this.live){const item=this.documents.find(d=>d.id===this.live.row.id);if(item)Object.assign(item,this.live.row);}
    const status=this.studio.root.querySelector('[data-collab-status]');if(status)status.innerHTML=this.statusMarkup();
    for(const message of this.studio.root.querySelectorAll('[data-group-message]'))message.textContent=this.message;
    for(const slot of this.studio.root.querySelectorAll('[data-slide-presence]')){
      const people=(this.live?.people||[]).filter(p=>p.uid!==this.live.uid&&p.slideId===slot.dataset.slidePresence);
      slot.innerHTML=people.map(p=>this.presenceAvatar(p)).join('');
    }
    this.loadPhotos();
    this.live?.renderCursors?.();
    if(this.shareDialog)this.paintInviteSuggestions();
    for(const node of this.studio.root.querySelectorAll('[data-person]')){const person=this.studio.people.get(node.dataset.person);if(person.photo&&!node.querySelector('img'))node.innerHTML=`<img src="${esc(person.photo)}" alt="">`;}
  }
  afterRender(){
    const dialog=this.studio.root.querySelector('[data-group-dialog]');
    if(dialog&&!dialog.open){dialog.showModal();dialog.addEventListener('cancel',e=>{e.preventDefault();this.shareDialog=false;this.studio.callbacks.render();});}
    const opening=this.studio.root.querySelector('[data-group-opening-dialog]');
    if(opening&&!opening.open){opening.addEventListener('cancel',e=>e.preventDefault());opening.showModal();}
    this.paint();
  }
  async loadPhotos(){if(!this.live)return;const live=this.live;for(const p of live.people){if(this.photos.has(p.uid))continue;this.photos.set(p.uid,'');try{const response=await groupRequest(this.client,`/groups/${live.row.group_id}/avatars/${p.uid}`),blob=await response.blob();if(this.live!==live||!blob.type.startsWith('image/'))continue;this.photos.set(p.uid,URL.createObjectURL(blob));this.paint();}catch{/* Initial remains visible if there is no photo. */}}}
  async refresh({resolveLessons=true}={}){
    if(!this.studio.account.user){this.message='Entre na conta para acessar suas aulas em equipe.';return;}
    const uid=this.studio.account.user.id;
    // Startup and library refresh may request the same pair of lists at once.
    if(this.listRequest?.uid!==uid){
      const signal=AbortSignal.timeout(15000);
      const task=Promise.all([
        this.client.from('sl_group_documents').select('*').order('updated_at',{ascending:false}).abortSignal(signal),
        this.client.from('sl_groups').select('*').abortSignal(signal)
      ]);
      this.listRequest={uid,task};
    }
    const request=this.listRequest;
    let docs,groups;
    try { [docs,groups]=await request.task; }
    finally { if(this.listRequest===request)this.listRequest=null; }
    if(this.studio.account.user?.id!==uid)return;
    if(docs.error||groups.error||!Array.isArray(docs.data)||!Array.isArray(groups.data)){this.message='A colaboração ainda precisa ser ativada pelo administrador do site.';return;}
    this.documents=docs.data||[];this.groups=groups.data||[];this.message='';this.studio.remote.syncShared(this.documents);
    try {
      const cached=new Map(JSON.parse(localStorage.getItem(this.associationKey())||'[]'));
      for(const row of this.documents)if(cached.has(row.id)&&!this.lessonIds.has(row.id))this.lessonIds.set(row.id,cached.get(row.id));
    } catch {}
    if(this.studio.view==='library')this.studio.refreshCloudPanel();
    if(resolveLessons){
      request.previews ||= this.resolveSharedLessons(uid);
      await request.previews;
    }
  }
  async resume(){
    await this.client.auth.getSession();
    const params=routeParams(),invite=params.get('invite'),id=params.get('collab');
    if(!this.studio.account.user){if(uuid.test(invite||'')){this.message='Entre ou crie uma conta com o e-mail que recebeu o convite.';this.studio.account.show('login');}return;}
    if(this.resuming)return;this.resuming=true;
    try{
      // Um convite e uma rota collab já identificam o documento. Abrimos direto,
      // sem esperar a listagem e a leitura de todas as outras aulas do grupo.
      if(uuid.test(invite||'')){
        const accepting={id:'invite:'+invite,uid:this.studio.account.user.id,title:'',phase:'accept'};
        this.opening=accepting;this.studio.callbacks.render();
        try{
          const result=await rpc(this.client,'sl_accept_invite',{p_token:invite}),row=Array.isArray(result)?result[0]:result;
          if(!row?.id)throw Error('O convite foi aceito, mas não encontrei a aula compartilhada. Peça um novo link ao responsável.');
          await this.open(row);
          const url=new URL(location.href);url.searchParams.delete('invite');history.replaceState(history.state,'',url);
          this.refresh().catch(()=>{});
        }finally{if(this.opening===accepting){this.opening=null;this.studio.callbacks.render();}}
      }else if(uuid.test(id||'')&&!this.live){
        await this.open(id);
        this.refresh().catch(()=>{});
      }else{
        await this.refresh();
        if(['library','shared'].includes(this.studio.view))this.studio.callbacks.render();
      }
    }finally{this.resuming=false;}
  }
  async openLibraryCard(target, load) {
    if (this.opening) return;
    const uid = this.studio.account.user?.id;
    const title = target.closest?.('.lesson-card')?.querySelector('h3')?.textContent || 'Aula';
    const pending = {phase:'library', uid, title};
    this.opening = pending;
    try {
      this.studio.callbacks.render();
      // Let the modal paint before decoding large local documents.
      if (!document.hidden) await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
      if (this.opening === pending && this.studio.account.user?.id === uid) await load();
    } finally {
      if (this.opening === pending) {
        this.opening = null;
        this.studio.root.querySelector('[data-group-opening-dialog]')?.remove();
      }
    }
  }
  async openForLesson(lessonId){
    const uid=this.studio.account.user?.id;
    if(!uid)return false;
    // Prefer the selected document over fetching previews for the entire library.
    const known = () => this.documents.find(row => this.lessonIds.get(row.id) === lessonId);
    let match = known();
    if (!match) {
      await this.refresh({resolveLessons:false});
      if (this.studio.account.user?.id !== uid) throw Error('A conta mudou.');
      match = known();
    }
    if (match) { await this.open(match); return true; }
    for(const row of this.documents){
      if(this.studio.account.user?.id!==uid)throw Error('A conta mudou.');
      if(this.lessonIds.has(row.id))continue;
      const doc=new Y.Doc();
      try{
        const current=await getDocument(this.client,row.id);
        const payload=await this.loadSnapshot(current,uid);
        Y.applyUpdate(doc,decode(payload.state),'snapshot');
        if(this.studio.account.user?.id!==uid)throw Error('A conta mudou.');
        const source=doc.getMap('root').get('lesson')?.get('id');
        if(typeof source==='string')this.rememberLesson(row.id,source);
        if(source===lessonId){await this.enter(current,doc);return true;}
      }catch(error){
        if(this.studio.account.user?.id!==uid)throw error;
      }finally{
        if(this.live?.doc!==doc)doc.destroy();
      }
    }
    return false;
  }
  async open(target){
    const knownRow=target&&typeof target==='object'?target:null,id=knownRow?.id||target;
    if(!uuid.test(id||''))throw Error('O link não identifica uma aula compartilhada válida.');
    if(this.live?.current()&&this.live.row.id===id)return;
    if(this.opening?.id===id&&this.opening.uid===this.studio.account.user?.id)return this.opening.task;
    const opening={id,uid:this.studio.account.user?.id,title:String(knownRow?.title||'').slice(0,140),phase:'open'};
    this.opening=opening;this.message='';this.studio.callbacks.render();
    opening.task=this.openDocument(id,opening,knownRow);
    try{return await opening.task;}
    catch(error){if(this.opening===opening)this.message=error.message;throw error;}
    finally{if(this.opening===opening){this.opening=null;this.studio.callbacks.render();}}
  }
  async openDocument(id,opening,knownRow=null){
    this.studio.slideLoading.cancel();
    if(this.live)await this.stop();
    const uid=opening.uid;if(!uid)throw Error('Entre na conta para colaborar.');
    let row=knownRow?.id===id&&knownRow?.group_id&&knownRow?.revision?knownRow:await getDocument(this.client,id),payload;
    try{payload=await this.loadSnapshot(row,uid);}catch(error){
      const latest=await getDocument(this.client,id);
      if(latest.revision===row.revision&&latest.group_id===row.group_id)throw error;
      row=latest;payload=await this.loadSnapshot(row,uid);
    }
    if(this.studio.account.user?.id!==uid||this.opening!==opening)return;
    const doc=new Y.Doc();
    try{Y.applyUpdate(doc,decode(payload.state),'snapshot');this.enter(row,doc);}
    catch(error){if(this.live?.doc===doc){const live=this.live;this.live=null;live.close();}else doc.destroy();throw error;}
  }
  enter(row,doc){
    const lesson=validateLesson(readLesson(doc),{draft:true});
    this.studio.slideLoading.cancel();this.studio.initialSlideLoad=true;
    this.rememberLesson(row.id,lesson.id);this.documents=this.documents.filter(d=>d.id!==row.id);this.documents.unshift(row);this.studio.remote.syncShared(this.documents);
    this.studio.account.close();this.studio.scrollEditorTop=true;this.studio.draft=lesson;this.studio.view='editor';this.studio.index=0;this.studio.questionIndex=0;this.studio.tab='slides';this.studio.visualMode=true;this.studio.dirty=false;
    this.role='viewer';this.live=new LiveDocument(this.studio,row,doc,()=>this.paint());const live=this.live;
    this.studio.writeRoute('editor',lesson.id,true);this.studio.callbacks.render();
    this.inviteContacts=[];this.loadInviteContacts(true);
    // Desenhe a aula primeiro. Permissões e presença conectam em segundo
    // plano para que uma chamada lenta não deixe o convite preso na tela.
    this.refreshMembers().then(()=>{if(this.live===live)this.studio.callbacks.render();}).catch(error=>{if(this.live===live){this.message=error.message;this.paint();}});
    live.connect().catch(error=>{if(this.live===live){live.fail(error);live.offline();}});
  }
  async createShared(){
    await groupRequest(this.client,'/collaboration/status');
    this.studio.save();const portable=validateLesson(await hydrateLesson(this.studio.draft,true),{draft:true}),doc=new Y.Doc();
    portable.slides=portable.slides.map(canvasFromSlide);writeLesson(doc,portable);
    const group=await rpc(this.client,'sl_create_group',{p_name:portable.title}),id=createUuid();
    const revision=await putSnapshot(this.client,group.id,{format:'sl-yjs-v1',state:encode(Y.encodeStateAsUpdate(doc))});
    const row=await rpc(this.client,'sl_publish_group_doc',{p_group_id:group.id,p_doc_id:id,p_expected_version:0,p_revision:revision,p_title:portable.title});
    this.groups.push(group);await this.enter(row,doc);
  }
  async stop({showProgress=false}={}){if(!this.live)return;const live=this.live,shouldPersist=this.canEdit&&(this.studio.dirty||live.version!==live.savedVersion);this.live=null;let closing=null;
    // Não consulte nem regrave o snapshot se a aula já está sincronizada.
    // Se houver mudanças pendentes, preserve a sincronização antes de encerrar.
    if(shouldPersist&&showProgress){closing={id:'exit:'+live.row.id,uid:live.uid,title:live.row.title,phase:'exit'};this.opening=closing;this.studio.callbacks.render();}
    if(shouldPersist)try{await live.persist();}catch(error){console.error('[colab] Falha ao salvar antes de sair:',error);}
    finally{if(closing&&this.opening===closing)this.opening=null;}
    try{live.close();}catch(error){console.error('[colab] Falha ao fechar a aula ao vivo:',error);}
    for(const photo of this.photos.values())if(photo)URL.revokeObjectURL(photo);this.photos.clear();return;}
  async action(action,button){
    if(action==='refresh'){await this.refresh();this.studio.callbacks.render();return;}
    if(action==='open'){const row=this.documents.find(document=>document.id===button.dataset.doc);await this.open(row||button.dataset.doc);return;}
    if(action==='present'){this.studio.requestPresentationFullscreen();const row=this.documents.find(document=>document.id===button.dataset.doc);await this.open(row||button.dataset.doc);await this.studio.launch(this.studio.draft,false,false);return;}
    if(action==='close'){if(this.busy)return;this.inviteGeneration++;this.shareDialog=false;this.studio.callbacks.render();return;}
    if(action==='share'){
      if(!this.studio.account.user){this.studio.account.show('login');return;}
      if(this.live)await this.refreshMembers();this.shareDialog=true;this.inviteQuery='';this.inviteRole='editor';this.inviteContacts=[];this.inviteMatches=[];this.inviteSuppressed=false;this.inviteHighlight=-1;this.message='';this.inviteLink='';this.studio.callbacks.render();this.loadInviteContacts();return;
    }
    if(action==='copy-link'){try{await navigator.clipboard.writeText(this.inviteLink);this.message='Convite copiado.';}catch{this.message='Copie o link no campo acima.';}this.paint();return;}
    if(action==='copy'){const archived=await archiveImportedPages(validateLesson(await hydrateLesson(this.studio.draft,true),{draft:true}));this.studio.library.import(archived.lesson);this.studio.callbacks.toast('Cópia salva neste navegador.');return;}
    if(action==='remove-member'){
      const live=this.live,member=this.members.find(m=>m.user_id===button.dataset.member);
      if(this.busy||!live||this.role!=='owner'||!member||member.role==='owner'||member.user_id===live.uid)return;
      if(!confirm('Remover '+member.display_name+' do grupo? A pessoa perderá acesso a todas as aulas deste grupo.'))return;
      button.disabled=true;this.busy=true;
      try{
        await rpc(this.client,'sl_remove_collaborator',{p_document_id:live.row.id,p_user_id:member.user_id});
        if(this.live!==live)return;
        live.people=live.people.filter(p=>p.uid!==member.user_id);
        this.inviteLink='';this.message='Acesso removido.';
        await this.refreshMembers();
      }finally{this.busy=false;if(this.live===live)this.studio.callbacks.render();}
      return;
    }
    if(action==='invite'){
      const input=this.studio.root.querySelector('#collaborator-email'),email=input.value.trim();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){this.message='Selecione um contato ou informe o e-mail completo.';this.paint();input.focus();return;}
      if(this.busy)return;const role=this.studio.root.querySelector('#invite-role')?.value||'editor';this.inviteQuery=email;this.inviteRole=role;this.inviteLink='';this.busy=true;this.message='';this.studio.callbacks.render();
      try{
        if(!this.live)await this.createShared();await this.live.persist();
        const response=await groupRequest(this.client,'/collaboration/invite',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({documentId:this.live.row.id,email,role})}),result=await response.json();
        if(!result.link)throw Error('O servidor não retornou o link do convite.');
        this.inviteLink=result.link;
        this.message=result.sent?'Convite criado. O serviço de e-mail aceitou o envio.':
          result.reason==='email_not_configured'?'Envio por e-mail não configurado. Copie o link e compartilhe com a pessoa convidada.':
          result.reason==='email_delivery_failed'?'Falha no envio por e-mail. Copie o link para compartilhar.':
          'Convite criado. Envio por e-mail sem confirmação. Você pode copiar o link.';
      }catch(e){this.message=e.message;}
      finally{this.busy=false;this.studio.callbacks.render();}
    }
  }
}
