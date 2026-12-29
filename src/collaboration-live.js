import { createUuid } from './uuid.js';
import { Y, encode, decode, writeLesson, readLesson } from './collaboration-core.js';
import { rpc, getDocument, getSnapshot, putSnapshot, groupRequest } from './collaboration-api.js';
import { validateLesson } from './lessons.js';
import { getPageImage } from './assets.js';
const listItem = (list,id,index) => list instanceof Y.Map ? list.get('items').get(id) : list?.get(index);
export class LiveDocument {
  constructor(studio,row,doc,onStatus) {
    this.studio=studio;this.client=studio.account.client;this.row=row;this.doc=doc;this.onStatus=onStatus;this.uid=studio.account.user.id;
    this.clientId=createUuid();this.version=0;this.savedVersion=0;this.queue=[];this.people=[];this.cursors=new Map();this.cursor=null;this.positionKey='';this.cursorKey='';this.presenceSentAt=0;this.status='Conectando ao grupo…';this.lastConnectedAt=0;
    this.update=(update,origin)=>{
      if(this.closed||origin==='snapshot'||!this.studio.groups.canEdit)return;
      if(origin==='local'){
        this.version++;this.studio.dirty=true;this.status='Alterações por salvar';this.paint();
        if(update.length<24000)rpc(this.client,'sl_broadcast_document',{p_document_id:this.row.id,p_event:'update',p_data:encode(update),p_client:this.clientId}).catch(error=>this.fail(error));
        else this.status='Enviando arquivo ao grupo…';
      }
      clearTimeout(this.saveTimer);this.saveTimer=setTimeout(()=>this.persist().catch(e=>this.fail(e)),origin==='local'?4000:6500);
    };
    doc.on('update',this.update);
  }
  current(){return !this.closed && this.studio.account.user?.id===this.uid;}
  paint(){this.onStatus?.();this.studio.paintSaveButton();const status=this.studio.root.querySelector('.save-state');if(status){status.textContent=this.status;status.classList.toggle('unsaved',this.version!==this.savedVersion);}this.renderCursors();}
  mirrorLibrary(){
    if(!this.studio.library.lessons.some(lesson=>lesson.id===this.studio.draft?.id))return;
    try{this.studio.library.save(this.studio.draft);}catch{/* Local storage capacity must not interrupt group synchronization. */}
  }
  fail(error){if(!this.current())return;this.status=error.message+' · Exporte JSON para guardar uma cópia.';this.paint();}
  escHtml(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  cursorHue(uid){return parseInt(String(uid).slice(0,4),16)%360;}
  renderCursors(){
    const root=this.studio.root;if(!root)return;
    let layer=root.querySelector('.live-cursor-layer');
    const stage=root.querySelector('.designer-stage');
    const slideId=this.studio.tab==='slides'?(this.studio.draft.slides[this.studio.index]?.id||''):'';
    const wanted=[...this.cursors].filter(([uid,c])=>uid!==this.uid&&c.slideId===slideId);
    if(!stage){if(layer)layer.remove();return;}
    if(!layer||layer.parentElement!==stage){if(layer)layer.remove();layer=document.createElement('div');layer.className='live-cursor-layer';layer.setAttribute('aria-hidden','true');stage.appendChild(layer);}
    const photos=this.studio.groups.photos;
    const seen=new Set();
    for(const [uid,c] of wanted){
      seen.add(uid);
      let node=layer.querySelector('[data-cursor-uid="'+CSS.escape(uid)+'"]');
      const hue=this.cursorHue(uid);
      if(!node){
        node=document.createElement('div');node.className='live-cursor';node.dataset.cursorUid=uid;
        node.innerHTML='<svg class="live-cursor-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.9 3.4 19.2 11.5a.75.75 0 0 1-.32 1.43l-4.62.57-2.1 4.4a.75.75 0 0 1-1.38-.55L5.9 4.1a.75.75 0 0 1 0-.7Z" fill="hsl('+hue+' 74% 52%)" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg><span class="live-cursor-tag"><span class="live-cursor-photo"></span><span class="live-cursor-name"></span></span>';
        layer.appendChild(node);
      }
      node.style.left=(c.x*100).toFixed(3)+'%';
      node.style.top=(c.y*100).toFixed(3)+'%';
      node.style.setProperty('--cursor-hue',hue);
      const photo=photos?.get(uid)||'';
      const photoNode=node.querySelector('.live-cursor-photo');
      if(node.dataset.photo!==photo){
        node.dataset.photo=photo;
        photoNode.innerHTML=photo?'<img src="'+this.escHtml(photo)+'" alt="">':this.escHtml(c.name.slice(0,1).toUpperCase());
      }
      const nameNode=node.querySelector('.live-cursor-name');
      if(nameNode.textContent!==c.name)nameNode.textContent=c.name;
    }
    for(const node of layer.children)if(!seen.has(node.dataset.cursorUid))node.remove();
  }
  setEditing(editing){this.editingSlideId=editing?this.studio.draft.slides[this.studio.index]?.id:'';this.trackPosition();}
  presenceName(){return this.studio.account.user?.user_metadata?.display_name||'Colaborador';}
  trackPosition(){
    if(!this.presenceReady||!this.current())return;
    if(!this.channel)return; // reconectando: presença manda de novo quando o canal volta
    const now=Date.now();
    const slideId=this.studio.tab==='slides'?this.studio.draft.slides[this.studio.index]?.id||'':'';
    const editing=Boolean(slideId&&this.editingSlideId===slideId&&this.studio.groups.canEdit);
    const cursor=this.cursor?{x:Math.round(this.cursor.x*1000)/1000,y:Math.round(this.cursor.y*1000)/1000}:null;
    const positionKey=slideId+':'+editing,cursorKey=cursor?cursor.x+','+cursor.y:'-';
    const positionChanged=positionKey!==this.positionKey,cursorChanged=cursorKey!==this.cursorKey;
    if(!positionChanged&&!cursorChanged)return;
    // Mudança só de posição do mouse: no máximo ~3 envios por segundo.
    if(!positionChanged&&cursorChanged&&now-this.presenceSentAt<350){
      clearTimeout(this.presenceTimer);
      this.presenceTimer=setTimeout(()=>{this.positionKey='';this.cursorKey='';this.trackPosition();},360-(now-this.presenceSentAt));
      return;
    }
    this.presenceSentAt=now;this.positionKey=positionKey;this.cursorKey=cursorKey;
    this.channel.track({uid:this.uid,name:this.presenceName(),editing,slideId,cursor}).catch(()=>{this.positionKey='';this.cursorKey='';});
  }
  async connect(){
    if(!this.wake){this.wake=()=>{if(document.hidden||!this.current())return;
      if(!this.realtimeConnected&&this.retries)this.reconnect();
      else if(this.realtimeConnected){this.positionKey='';this.trackPosition();this.recover();}};addEventListener('online',this.wake);document.addEventListener('visibilitychange',this.wake);}
    // Recover published changes even if a Realtime event was missed.
    this.recoveryTimer=setInterval(()=>this.recover(),6000);
    await this.client.realtime.setAuth();if(!this.current())return;
    this.roleChannel=this.client.channel('sl-members:'+this.row.id).on('postgres_changes',{event:'UPDATE',schema:'public',table:'sl_group_members',filter:'group_id=eq.'+this.row.group_id},()=>this.studio.groups.refreshMembers().then(()=>this.studio.callbacks.render()).catch(()=>{})).subscribe();
    const channel=this.channel=this.client.channel('sl-doc-v2:'+this.row.id,{config:{private:true,broadcast:{self:false,ack:true},presence:{key:this.uid}}});
    if(!this.pointerMove){
      this.pointerMove=event=>{
        if(!this.presenceReady||!this.current())return;
        const stage=this.studio.root.querySelector('.designer-stage');
        if(!stage){if(this.cursor){this.cursor=null;this.trackPosition();}return;}
        const rect=stage.getBoundingClientRect();
        const inside=event.clientX>=rect.left&&event.clientX<=rect.right&&event.clientY>=rect.top&&event.clientY<=rect.bottom;
        if(!inside){if(this.cursor){this.cursor=null;this.trackPosition();}return;}
        this.cursor={x:(event.clientX-rect.left)/rect.width,y:(event.clientY-rect.top)/rect.height};
        this.trackPosition();
      };
      this.studio.root.addEventListener('pointermove',this.pointerMove,{passive:true});
      this.pointerLeave=()=>{if(this.cursor){this.cursor=null;this.trackPosition();}};
      this.studio.root.addEventListener('pointerleave',this.pointerLeave);
      this.pointerOut=event=>{if(!event.relatedTarget&&this.cursor){this.cursor=null;this.trackPosition();}};
      document.addEventListener('pointerout',this.pointerOut);
    }
    this.channel.on('broadcast',{event:'update'},({payload})=>{if(payload?.client!==this.clientId&&typeof payload?.data==='string'&&payload.data.length<33000){this.queue.push(payload.data);this.drain();}})
      .on('broadcast',{event:'saved'},()=>this.recover())
      .on('presence',{event:'sync'},()=>{
        const people=Object.values(this.channel.presenceState()).flat().filter(p=>typeof p.uid==='string');
        this.people=people.map(p=>({uid:p.uid,name:String(p.name||'Colaborador').slice(0,60),editing:Boolean(p.editing),slideId:String(p.slideId||'').slice(0,100)}));
        this.cursors=new Map();
        for(const p of people){const c=p.cursor;if(c&&Number.isFinite(c.x)&&Number.isFinite(c.y))this.cursors.set(p.uid,{x:Math.max(0,Math.min(1,c.x)),y:Math.max(0,Math.min(1,c.y)),slideId:String(p.slideId||'').slice(0,100),name:String(p.name||'Colaborador').slice(0,60)});}
        this.paint();
      })
      .subscribe(async status=>{
        if(!this.current()||channel!==this.channel)return;
        if(status==='SUBSCRIBED'){
          this.realtimeConnected=true;this.retries=0;this.lastConnectedAt=Date.now();clearTimeout(this.retryTimer);
          this.status=this.studio.groups.canEdit?'Edição ao vivo conectada':'Acompanhando a aula ao vivo';this.paint();
          this.presenceReady=true;this.trackPosition();
          this.recover();
        }else if(['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status)){
          this.realtimeConnected=false;
          this.presenceReady=false;this.offline();
        }
      });
  }
  // A conexão ao vivo caiu: tenta de novo sozinho (com intervalos maiores a cada vez).
  // Depois de algumas tentativas o aviso some e volta o estado normal de salvamento,
  // porque salvar não depende do tempo real; as tentativas continuam em silêncio.
  offline(){
    if(!this.current())return;
    this.retries=(this.retries||0)+1;
    // Falha transitória (queda rápida ou rate limit do Realtime): não troca o que
    // aparece no botão Salvar enquanto o estado recente ainda for considerado bom.
    const recentlyConnected=this.lastConnectedAt&&(Date.now()-this.lastConnectedAt)<60000;
    if(!(recentlyConnected&&this.retries<=5)){
      this.status=this.retries<=3?'Reconectando ao grupo':this.version!==this.savedVersion?'Alterações por salvar':'Salvo no grupo';
    }
    this.paint();
    clearTimeout(this.retryTimer);this.retryTimer=setTimeout(()=>this.reconnect(),Math.min(30000,1500*2**(this.retries-1)));
  }
  async reconnect(){
    if(!this.current()||this.realtimeConnected||this.reconnecting)return;
    this.reconnecting=true;clearTimeout(this.retryTimer);
    const old=[this.channel,this.roleChannel];this.channel=this.roleChannel=null;clearInterval(this.recoveryTimer);
    try{
      for(const item of old)if(item)await this.client.removeChannel(item).catch(()=>{});
      if(this.current())await this.connect();
    }catch{this.offline();}
    finally{this.reconnecting=false;}
  }
  async recover(){
    if(!this.current()||document.hidden||this.recovering||this.saving||this.composing||this.studio.designer.drag||this.studio.designer.cropPointers?.size)return;
    this.recovering=true;
    try{
      const latest=await getDocument(this.client,this.row.id);
      if(!this.current()||this.saving||this.composing||this.studio.designer.drag||this.studio.designer.cropPointers?.size)return;
      if(latest.version>this.row.version||latest.revision!==this.row.revision)await this.syncRemote(true);
      if(this.current()&&(!this.roleCheckedAt||Date.now()-this.roleCheckedAt>=12000)){
        const role=this.studio.groups.role;
        await this.studio.groups.refreshMembers();
        this.roleCheckedAt=Date.now();
        if(this.current()&&this.studio.groups.role!==role)this.studio.callbacks.render();
      }
    }catch{
      // Only a confirmed loss of membership should end an editing session.
      const allowed=await rpc(this.client,'sl_document_access',{p_document_id:this.row.id}).catch(()=>null);
      const groups=this.studio.groups;
      if(allowed===false&&this.current()&&groups.live===this){
        this.close();groups.live=null;groups.members=[];groups.shareDialog=false;groups.role='';
        groups.documents=groups.documents.filter(row=>row.group_id!==this.row.group_id);
        this.studio.draft=null;this.studio.dirty=false;this.studio.view='library';
        this.studio.writeRoute();this.studio.callbacks.render();
        this.studio.callbacks.toast('Você não tem mais acesso a esta aula.');
      }
    }finally{this.recovering=false;}
  }
  flush(){if(this.current()&&this.studio.groups.canEdit)writeLesson(this.doc,this.studio.draft);}
  async ensurePortable(){
    const pending=[];
    const visit=node=>{if(!node||typeof node!=='object')return;if(node.assetId){const id=node.assetId;pending.push(getPageImage(id).then(data=>{if(node.assetId===id){node[Object.hasOwn(node,'image')?'image':'data']=data;delete node.assetId;}}));}for(const value of Object.values(node))if(value&&typeof value==='object')Array.isArray(value)?value.forEach(visit):visit(value);};
    visit(this.studio.draft);await Promise.all(pending);
  }
  schedule(){if(!this.current()||!this.studio.groups.canEdit)return;this.setEditing(true);clearTimeout(this.editTimer);this.editTimer=setTimeout(()=>this.setEditing(false),1800);queueMicrotask(async()=>{try{await this.ensurePortable();}catch{/* Assets podem falhar; a edição ainda deve fluir em tempo real. */}if(this.current()){try{this.flush();}catch(e){this.fail(e);}}});}
  async drain(){
    if(!this.current())return;
    if(this.studio.designer.drag || this.studio.designer.cropPointers?.size || this.composing){clearTimeout(this.queueTimer);this.queueTimer=setTimeout(()=>this.drain(),60);return;}
    try{await this.ensurePortable();}catch{/* Falha de asset não pode travar o recebimento. */}if(!this.current())return;try{this.flush();}catch{/* O documento remoto ainda assim é aplicado. */}const caret=this.captureCaret();
    try{const queued=this.queue.splice(0);for(const data of queued)Y.applyUpdate(this.doc,decode(data),'remote');if(queued.length)this.project(caret);}
    catch{this.status='Uma alteração não pôde ser aplicada. Recarregue a aula do grupo.';this.paint();}
  }
  captureCaret(){
    const element=document.activeElement;if(!element||!this.studio.root.contains(element))return null;
    const root=this.doc.getMap('root').get('lesson');let node,selector;
    const scope=element.dataset.scope,field=element.dataset.field;
    let contentId;
    if(element.matches('.canvas-text[contenteditable]')){
      contentId=element.closest('[data-object-id]')?.dataset.objectId;
      const slide=listItem(root.get('slides'),this.studio.draft.slides[this.studio.index]?.id,this.studio.index);node=listItem(slide?.get('elements'),contentId,0)?.get('text');
      selector=`[data-object-id="${contentId}"] .canvas-text`;
    }
    if(scope){const source=scope==='lesson'?root:scope==='slide'?listItem(root.get('slides'),this.studio.draft.slides[this.studio.index]?.id,this.studio.index):listItem(root.get('questions'),this.studio.draft.questions[this.studio.questionIndex]?.id,this.studio.questionIndex);node=source?.get(field);}
    if(element.id)selector='#'+CSS.escape(element.id);
    else if(element.dataset.elementField){selector=`[data-element-field="${element.dataset.elementField}"]`;const slide=listItem(root.get('slides'),this.studio.draft.slides[this.studio.index]?.id,this.studio.index);node=listItem(slide?.get('elements'),this.studio.designer.selected,0)?.get(element.dataset.elementField);}
    if(!selector)return null;
    let start=element.selectionStart,end=element.selectionEnd;
    if(contentId){const selection=window.getSelection();if(selection.rangeCount&&element.contains(selection.anchorNode)){const range=selection.getRangeAt(0).cloneRange();range.selectNodeContents(element);range.setEnd(selection.anchorNode,selection.anchorOffset);start=end=range.toString().length;}}
    return{selector,start,end,contentId,...(node instanceof Y.Text&&typeof start==='number'?{anchor:Y.createRelativePositionFromTypeIndex(node,start),head:Y.createRelativePositionFromTypeIndex(node,end)}:{})};
  }
  project(caret){
    if(!this.current())return;
    this.studio.receivingRemote=true;
    try {
    const slideId=this.studio.draft.slides[this.studio.index]?.id;
    this.studio.draft=validateLesson(readLesson(this.doc),{draft:true});
    this.mirrorLibrary();
    this.studio.index=Math.max(0,this.studio.draft.slides.findIndex(s=>s.id===slideId));
    this.studio.questionIndex=Math.max(0,Math.min(this.studio.questionIndex,this.studio.draft.questions.length-1));
    this.studio.designer.derived.clear();this.studio.designer.histories.clear();
    this.studio.callbacks.render();this.renderCursors();
    if(caret){const input=this.studio.root.querySelector(caret.selector);if(input){const start=caret.anchor?Y.createAbsolutePositionFromRelativePosition(caret.anchor,this.doc)?.index:caret.start,end=caret.head?Y.createAbsolutePositionFromRelativePosition(caret.head,this.doc)?.index:caret.end;if(caret.contentId){input.contentEditable='plaintext-only';input.focus({preventScroll:true});if(input.firstChild){const range=document.createRange();range.setStart(input.firstChild,Math.min(start||0,input.firstChild.textContent.length));range.collapse(true);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);}}else{input.focus({preventScroll:true});if(typeof caret.start==='number'&&input.setSelectionRange)try{input.setSelectionRange(start??caret.start,end??caret.end);}catch{}}}}
    this.paint();
    } finally { this.studio.receivingRemote=false; }
  }
  async syncRemote(background=false){
    if(!this.current())throw Error('A conta mudou.');this.flush();
    let latest,payload;
    // Old revisions may have been cleaned up just after metadata was read.
    for(let attempt=0;attempt<3;attempt++){latest=await getDocument(this.client,this.row.id);try{payload=await getSnapshot(this.client,latest);break;}catch(e){if(attempt===2)throw e;}}
    if(!this.current())throw Error('A conta mudou.');
    if(background&&(this.composing||this.studio.designer.drag||this.studio.designer.cropPointers?.size))return;
    const remote=new Y.Doc();Y.applyUpdate(remote,decode(payload.state),'snapshot');
    const caret=this.captureCaret(),before=JSON.stringify(readLesson(this.doc));
    Y.applyUpdate(this.doc,Y.encodeStateAsUpdate(remote),'snapshot');if(latest.version>=this.row.version)this.row=latest;
    const equal=Y.equalSnapshots(Y.snapshot(this.doc),Y.snapshot(remote));remote.destroy();
    if(before!==JSON.stringify(readLesson(this.doc)))this.project(caret);
    return equal;
  }
  persist(){if(!this.studio.groups.canEdit)return Promise.resolve();if(this.saving)return this.saving;if(!this.studio.dirty&&this.version===this.savedVersion)return Promise.resolve();this.saving=this.saveLoop().finally(()=>{this.saving=null;});return this.saving;}
  async saveLoop(){
    clearTimeout(this.saveTimer);try{await this.ensurePortable();}catch{/* Ativo indisponível não pode impedir a sincronização. */}this.flush();
    for(let attempt=0;attempt<4;attempt++){
      if(!this.current())throw Error('A conta mudou.');
      const lesson=readLesson(this.doc),version=this.version;validateLesson(lesson,{draft:true});
      const state=encode(Y.encodeStateAsUpdate(this.doc)),revision=await putSnapshot(this.client,this.row.group_id,{format:'sl-yjs-v1',state});
      if(!this.current()){this.cleanup(revision).catch(()=>{});return;}
      const old=this.row.revision;
      try{this.row=await rpc(this.client,'sl_publish_group_doc',{p_group_id:this.row.group_id,p_doc_id:this.row.id,p_expected_version:this.row.version,p_revision:revision,p_title:lesson.title});}
      catch(error){
        this.cleanup(revision).catch(()=>{});
        if(error.conflict){if(await this.syncRemote(true)){this.mirrorLibrary();this.savedVersion=this.version;this.studio.dirty=false;this.status='Salvo no grupo';this.paint();return;}continue;}
        throw error;
      }
      if(!this.current())return;
      this.cleanup(old).catch(()=>{});this.mirrorLibrary();this.savedVersion=version;this.studio.dirty=this.version!==version;this.status=this.studio.dirty?'Alterações por salvar':'Salvo no grupo';this.paint();
      rpc(this.client,'sl_broadcast_document',{p_document_id:this.row.id,p_event:'saved',p_data:null,p_client:this.clientId}).catch(error=>this.fail(error));
      if(this.studio.dirty){this.saveTimer=setTimeout(()=>this.persist().catch(error=>this.fail(error)),4000);}return;
    }throw Error('O grupo está salvando muitas alterações. Tente salvar novamente.');
  }
  async cleanup(revision){try{await groupRequest(this.client,`/groups/${this.row.group_id}/${revision}`,{method:'DELETE'});}catch{/* Keep recovery possible when cleanup fails. */}}
  close(){this.closed=true;clearTimeout(this.retryTimer);clearTimeout(this.presenceTimer);if(this.pointerMove)this.studio.root.removeEventListener('pointermove',this.pointerMove);if(this.pointerLeave)this.studio.root.removeEventListener('pointerleave',this.pointerLeave);if(this.pointerOut)document.removeEventListener('pointerout',this.pointerOut);if(this.cursorLayer){this.cursorLayer.remove();this.cursorLayer=null;}if(this.wake){removeEventListener('online',this.wake);document.removeEventListener('visibilitychange',this.wake);}clearInterval(this.recoveryTimer);clearTimeout(this.saveTimer);clearTimeout(this.queueTimer);clearTimeout(this.editTimer);if(this.roleChannel)try{this.client.removeChannel(this.roleChannel);}catch{/* já encerrado */}this.doc.off('update',this.update);if(this.channel)try{this.client.removeChannel(this.channel);}catch{/* já encerrado */}try{this.doc.destroy();}catch{/* documento já destruído */}}
}
