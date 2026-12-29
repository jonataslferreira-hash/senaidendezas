import { Flashcards } from './flashcards.js';
import './flashcards.css';
import { reviewMarkup, reviewQuestions } from './review.js';
import { createUuid } from './uuid.js';
import { stageCache } from './stage-keep.js';
import {avatarContent} from './player-avatar.js';
import {StorageAI} from './storage-ai.js';
import {cropLessonCover,projectFields} from './lesson-cover.js';
import {canvasMarkup,CanvasModels} from './canvas-view.js';
import {presentationSlide} from './slide-display.js';
import {routeParams} from './editor-route.js';
import {activityBlocks,normalizeBlocks,isLiveStage,blockNames} from './activity-blocks.js';
import {exportableSlides} from './export-slide-selection.js';
import {StageEditor,stageMiniMarkup} from './stage-editor.js';
import {defaultGame,isGameType,gameNames} from './stage-games.js';
import {ActivityOrder,activityTabs} from './activity-order.js';
import {ChatAudio} from './chat-audio.js';
import {gameSettingsMarkup} from './game-settings-ui.js';
import {quizEditorMarkup,pollEditorMarkup,wireQuizEditor} from './quiz-editor.js';
import {recordAudio} from './record-audio.js';
import {mobileChoice} from './slide-display.js';
import { AccountPresenter } from './account-presenter.js';
import { People } from './people.js';
import {SocialChat} from './social-chat.js';
import {LessonChat} from './chat.js';
import { PresentationSharing } from './public-presentations.js';
import { EditorMusic } from './editor-music.js';
import { modelCameraKey } from './model-camera-state.js';
import { canvasFromSlide } from './canvas-data.js';
import { GroupsPanel } from './groups.js';
import brandUrl from './assets/brand.svg';
import storageAiIconUrl from './assets/storage-ai.svg';
import { Showcase, showcaseMarkup, deviceArt } from './showcase.js';
import { optimizeImage } from './image-optimize.js';
import { Account } from './auth.js';
import { readAutoSavePreference } from './profile.js';
import { studioIcon } from './studio-icons.js';
import { audioEditor } from './audio-editor.js';
import { readAudio, applyAudioPlayback } from './audio-data.js';
import { cloudConfigured, saveCloudLesson, listCloudLessons, readCloudLesson, readCloudCover, deleteCloudLesson } from './cloud-files.js';
import { readCloudListCache, writeCloudListCache, clearCloudListCache, readCachedCover, writeCachedCover, createTaskPool } from './cloud-cache.js';
import { storePages, fillAssetAudio } from './assets.js';
import { LessonLibrary, newLesson, newSlide, newQuestion, clone, validateLesson, imageURL, difficulties, MAX_LESSON_BYTES, totalQuestionCount } from './lessons.js';
import { slideTemplates, deckTemplates, slideTemplateCategories, templateThemeChoices, externalTemplateSites, detectDeckTheme, createSlideFromTemplate, createDeckFromTemplate, previewSlideForTemplate, previewSlideForDeck } from './slide-templates.js';
import { createTemplateStore } from './template-store.js';

import { archiveImportedPages, fillAssetImages, hydrateLesson, removePageAssets } from './assets.js';
// Compare portable content, not device save timestamps or local asset identifiers.
async function cloudFingerprint(lesson) {
  const normalized = validateLesson(lesson, { draft: true });
  delete normalized.updatedAt;
  const bytes = new TextEncoder().encode(JSON.stringify(normalized));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}
const assetImage = (slide, cls = '') => `<img class="${cls}" ${slide.image ? `src="${esc(slide.image)}"` : `data-asset-id="${esc(slide.assetId)}"`} alt="${esc(slide.imageAlt || slide.title)}">`;
import { HardwareViewer } from './lazy-viewer.js';
import { ModelThumbnails } from './model-thumbnail.js';
import { BUILTIN_MODELS, modelOptionsMarkup, modelShortName } from './model-catalog.js';
import { SlideDesigner } from './slide-designer.js';
import { SlideLoading, importLoading } from './slide-loading.js';
import { importModelFiles } from './model-files.js';
import { openOnlineLibrary } from './online-library.js';
import { lessonAssetIds } from './assets.js';
import './designer.css';
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export { totalQuestionCount };
const glyph = (name) => ({ grid: '▦', add: '+', arrow: '↗', slides: '▤', quiz: '✦', play: '▷', edit: '✎', copy: '⧉', more: '···', back: '←', up: '↑', down: '↓', close: '×', download: '↓', image: '▧', model: '◇', text: 'T' }[name] || name);
const button = (action, label, cls = '', attributes = '') => `<button type="button" class="studio-btn ${cls}" data-studio-action="${action}" ${attributes}>${label}</button>`;
const field = (label, key, value, scope, { textarea = false, hint = '', type = 'text', attributes = '' } = {}) => {
  const id = scope + '-' + key;
  return `<div class="editor-field"><label for="${id}">${label}</label>${textarea ? `<textarea id="${id}" data-scope="${scope}" data-field="${key}" ${attributes}>${esc(value)}</textarea>` : `<input id="${id}" type="${type}" data-scope="${scope}" data-field="${key}" value="${esc(value)}" ${attributes}>`}${hint ? `<small>${hint}</small>` : ''}</div>`;
};
const kindLabel = kind => ({ text: 'Texto', image: 'Imagem', model: 'Modelo 3D', document: 'Slide importado', canvas: 'Slide livre' }[kind]);
const EDITOR_RECOVERY_KEY = 'storage-lab-editor-recovery-v1';

export class Studio {
  constructor(root, callbacks) {
    this.root = root; this.callbacks = callbacks; this.showcase = new Showcase(root); this.account = new Account(root, callbacks.render);
    // A busca de imagens usa o Worker do Storage Lab e precisa da sessão da
    // conta. O cliente fica disponível para os módulos que não recebem o
    // studio por parâmetro.
    globalThis.storageLabAccount = this.account;
    this.view = 'library'; this.tab = 'slides'; this.index = 0; this.questionIndex = 0;
    this.dirty = false; this.launching = false; this.dialog = null; this.titleEditing = false; this.titleEditOriginal = '';
    this.gameSettingsOpen = false; this.metaExpanded = false; this.visualMode = false; this.designer = new SlideDesigner(this); this.slideLoading = new SlideLoading(this); this.stages = new StageEditor(this); this.ai=new StorageAI(this); this.cloudCovers=new Map();
    this.importDialog = false; this.importing = null; this.importError = '';
    this.cloudItems = []; this.cloudBusy = false; this.cloudRefreshing=false; this.cloudCacheOnly=false; this.cloudMessage = '';this.cloudLoaded=false;this.cloudRequest=0;this.cloudListRequest=0;this.coverPool=createTaskPool(3);
    this.autoSaveTimer = 0; this.autoSaveCloudPending = false; this.saving = false;
    this.editorRecoveryEnabled = false; this.editorRecoveryTimer = 0;
    document.addEventListener('autosave-preference-changed', () => {
      if (this.autoSaveEnabled() && this.view === 'editor' && this.draft && this.needsSave()) this.scheduleAutoSave(300);
      if (this.view === 'editor') this.callbacks.render();
    });
    root.addEventListener('account-changed', () => { this.reviewCloudItems=[];this.reviewCloudLesson=null;this.reviewMessage='';this.cloudRequest++;this.cloudListRequest++;this.cloudCovers.clear();const cached=this.account.user?.id?readCloudListCache(this.account.user.id):null;this.cloudItems=cached?.items||[];this.cloudCacheOnly=Boolean(cached);this.cloudBusy=false;this.cloudRefreshing=false;this.cloudMessage='';this.cloudLoaded=Boolean(cached);this.refreshCloudPanel();if(this.view==='library'&&this.account.user)this.cloudAction('cloud-refresh',{}, {silent:true}); });
    try { this.library = new LessonLibrary(); }
    catch {
      this.library = Object.create(LessonLibrary.prototype);
      this.library.lessons = []; this.library.warning = 'O armazenamento do navegador está indisponível. Permita o armazenamento para salvar aulas.';
    }
    this.flashcards = new Flashcards(this);
    this.sharing = new PresentationSharing(this);
    this.miniModels = new CanvasModels();
    this.modelThumbnails = new ModelThumbnails();
    this.editorMusic = new EditorMusic(this);
    try{this.cloudLinks=JSON.parse(localStorage.getItem('sl-cloud-links')||'{}');}catch{this.cloudLinks={};}
    this.bindIconHints();
    this.activityOrder=new ActivityOrder(this);this.remote=new AccountPresenter(this);this.people=new People(this);this.groups=new GroupsPanel(this);this.chat=new LessonChat(this);this.chatAudio=new ChatAudio(this);this.social=new SocialChat(this);
    this.templateStore = createTemplateStore({
      render: () => callbacks.render(),
      onRouteChange: () => this.writeRoute('templates', null, false),
      useDeck: async (deckId, theme) => {
        const lesson = this.library.save(await createDeckFromTemplate(deckId, theme ? { theme } : {}));
        this.open(lesson.id);
        callbacks.render();
        callbacks.toast('Apresentação aberta no editor.');
      },
      downloadDeckPptx: async (deckId, theme) => {
        const sample = await createDeckFromTemplate(deckId, theme ? { theme } : {});
        await this.exportVisual(sample, 'pptx');
      },
      onError: error => callbacks.toast(error.message || 'Não foi possível carregar o modelo.')
    });
    root.addEventListener('before-account-change',event=>{event.detail.tasks.push((async()=>{
      if(this.groups.live)await this.groups.live.persist();else if(this.draft&&this.dirty){if(!this.library.isCurrent())throw Error('A biblioteca mudou em outra aba. Baixe suas alterações em JSON antes de recarregar a página.');this.library.save(validateLesson(this.draft,{draft:true}));this.dirty=false;}
    })());});
    wireQuizEditor(root,this,callbacks);
    root.addEventListener('toggle',e=>{if(e.target.matches('.game-settings')&&e.target.isConnected)this.gameSettingsOpen=e.target.open;},true);
    this.restoreRoute();
    if (!new URLSearchParams(location.search).has('presentation') && !routeParams().has('collab') && !['preview', 'present'].includes(new URLSearchParams(location.search).get('page'))) this.writeRoute(this.view, this.draft?.id, true);
    root.addEventListener('click', e => {
      const drawer=this.root.querySelector('#studio-navigation');
      if(drawer?.open&&(e.target===drawer||e.target.closest('#studio-navigation [data-studio-action], #studio-navigation [data-social-action]')))drawer.close();
      const options = root.querySelector('.mobile-editor-actions[aria-expanded=true]');
      if (options && !e.target.closest('.mobile-editor-actions, .editor-top-actions details > summary, [data-studio-action=close-mobile-actions]')) {
        options.setAttribute('aria-expanded', 'false');
      }
      const menu=e.target.closest('.editor-top-actions details,.designer-toolbar details');
      for(const open of root.querySelectorAll('.editor-top-actions details[open],.designer-toolbar details[open]')){
        if(open!==menu)open.open=false;
      }
      const menuAction=e.target.closest('.editor-sharing button,.designer-insert-more button');
      if(menuAction)menuAction.closest('details').open=false;
      const target = e.target.closest('[data-studio-action]');
      if (target && !target.disabled) { this.action(target.dataset.studioAction, target).catch(err => { console.error('[studio] ação falhou:', err); callbacks.toast(err?.message || 'Não foi possível agora. Tente de novo.'); }); return; }
      if (this.view === 'templates' && this.templateStore.handleClick(e.target, root)) return;
    });
    root.addEventListener('keydown',e=>{
      if(!e.target.matches('[data-editor-title-input]'))return;
      if(e.key==='Enter'){e.preventDefault();this.finishInlineTitleEdit(true,e.target,true);}
      else if(e.key==='Escape'){e.preventDefault();this.finishInlineTitleEdit(false,e.target,true);}
    });
    root.addEventListener('focusout',e=>{
      if(e.target.matches('[data-editor-title-input]'))this.finishInlineTitleEdit(true,e.target,false);
    });
    root.addEventListener('click',async e=>{const b=e.target.closest('[data-record-audio]');if(!b)return;try{const file=await recordAudio();if(file)await this.uploadAudio(file,b.dataset.recordAudio);}catch(error){callbacks.toast(error.message);}});
    root.addEventListener('click', e => {
      const preset = e.target.closest('[data-audio-rate-preset]');
      if (!preset || !this.groups.canEdit) return;
      const scope = preset.dataset.audioScope, audio = this.audioTarget(scope);
      if (!audio) return;
      const rate = Math.max(.5, Math.min(2, Number(preset.dataset.audioRatePreset) || 1));
      audio.rate = rate;
      const card = preset.closest('.audio-editor');
      const range = card?.querySelector('[data-audio-rate]');
      if (range) range.value = String(rate);
      this.syncAudioUi(card, scope, audio);
      this.markDirty();
    });
    root.addEventListener('input', e => {
      if (this.view === 'templates' && this.templateStore.handleInput(e.target, root)) return;
      if (e.target.matches('[data-audio-volume],[data-audio-rate]') && this.groups.canEdit) {
        const scope = e.target.dataset.audioVolume || e.target.dataset.audioRate;
        const audio = this.audioTarget(scope);
        if (!audio) return;
        if (e.target.dataset.audioVolume) audio.volume = Math.max(0, Math.min(1, Number(e.target.value)));
        else audio.rate = Math.max(.5, Math.min(2, Number(e.target.value) || 1));
        this.syncAudioUi(e.target.closest('.audio-editor'), scope, audio);
        return;
      }
      this.change(e.target);
    });
    root.addEventListener('change', e => {
      if (this.receivingRemote || !this.root.contains(e.target)) return;
      if (e.target.dataset.audioUpload) this.uploadAudio(e.target.files[0], e.target.dataset.audioUpload).catch(err => callbacks.toast(err.message));
      else if (e.target.matches('[data-slide-audio-trigger]') && this.groups.canEdit) {
        const trigger=e.target.value, slide=this.draft.slides[this.index];
        if(!slide?.audio)return;
        const target=trigger.startsWith('element:')?this.designer.ensure():slide;
        if(trigger!=='auto' && (!target.audio.trigger || target.audio.trigger==='auto')){
          target.audio.loop=false;
          const loop=this.root.querySelector('[data-audio-loop="slide"]');
          if(loop)loop.checked=false;
        }
        target.audio.trigger=trigger;
        this.markDirty();
      }
      else if (e.target.matches('[data-audio-volume],[data-audio-loop],[data-audio-rate],[data-audio-continue]')) {
        if (!this.groups.canEdit) return;
        const {audioVolume,audioLoop,audioRate,audioContinue}=e.target.dataset;
        const scope=audioVolume||audioLoop||audioRate||audioContinue;
        const audio=this.audioTarget(scope);
        if (!audio) return;
        if (audioVolume) audio.volume=Math.max(0,Math.min(1,Number(e.target.value)));
        else if (audioRate) e.target.value=audio.rate=Math.max(.5,Math.min(2,Number(e.target.value)||1));
        else if (audioContinue) audio.continueAcrossSlides=e.target.checked;
        else audio.loop=e.target.checked;
        this.syncAudioUi(e.target.closest('.audio-editor'), scope, audio);
        this.markDirty();
      }
      else if(e.target.matches('[data-lesson-cover-file]'))this.chooseLessonCover(e.target.files[0]).catch(error=>callbacks.toast(error.message));
      else if (e.target.id === 'native-model-files') this.uploadNativeModel(e.target.files).catch(err => callbacks.toast(err.message));
      else if (e.target.id === 'import-slides-file') this.importSlideFile(e.target.files[0]);
      else if (e.target.id === 'import-lesson-file') this.importFile(e.target.files[0]).catch(err => callbacks.toast(err.message));
      else if (e.target.id === 'slide-image-file') this.uploadImage(e.target.files[0]).catch(err => callbacks.toast(err.message));
      else this.change(e.target);
    });
    window.addEventListener('popstate',()=>this.slideLoading.cancel());
    window.addEventListener('beforeunload', e => { if (this.dirty) { e.preventDefault(); e.returnValue = ''; } });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && (this.dialog || (this.importDialog && !this.importing))) {
        if (this.dialog) this.dialog = null;
        else this.importDialog = false;
        callbacks.render();
        return;
      }
      if (this.view === 'templates' && !this.dialog && !this.importDialog && this.templateStore.handleKeydown(e, root)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && this.view === 'editor' && this.root.querySelector('.studio-editor')) {
        e.preventDefault();
        this.saveEditor().catch(error=>callbacks.toast(error.message));
      }
    });
  }
  writeRoute(page = this.view, id = this.draft?.id, replace = false) {
    const url = new URL(location.href);for(const key of ['reload','edit'])url.searchParams.delete(key);url.searchParams.set('page', page);
    if (!['join', 'present'].includes(page)) url.searchParams.delete('s');
    for (const key of ['lesson', 'tab', 'slide', 'block', 'template', 'question']) url.searchParams.delete(key);
    if (page === 'templates' && this.templateStore?.state.detailId) url.searchParams.set('template', this.templateStore.state.detailId);
    if (['editor', 'preview', 'present'].includes(page) && id) url.searchParams.set('lesson', id);
    if (page === 'editor') {
      if(this.draft?.activityBlocks&&this.currentBlock())url.searchParams.set('block',this.currentBlock().id);
      if(this.tab==='quiz') { url.searchParams.set('tab','quiz'); url.searchParams.set('question',String(this.questionIndex+1)); }
      else url.searchParams.set('slide',String(this.index+1));
    }
    url.searchParams.delete('presentation');
    if (this.groups?.live && page === 'editor') url.searchParams.set('collab', this.groups.live.row.id);
    else url.searchParams.delete('collab');
    const cloudEditor=page==='editor' && id===this.draft?.id && this.cloudSession?{...this.cloudSession,draftId:id}:undefined;
    if (url.href === location.href && !replace&&JSON.stringify(history.state?.cloudEditor)===JSON.stringify(cloudEditor)) return;
    history[replace ? 'replaceState' : 'pushState']({ storageLab: true,...(cloudEditor?{cloudEditor}:{}) }, '', url);
  }
  restoreRoute() {
    const params=routeParams(),page=params.get('page'),lessonId=params.get('lesson');
    const hasLocalLesson=this.library.lessons.some(lesson=>lesson.id===lessonId);
    const recovery=page==='editor'&&!hasLocalLesson?this.readEditorRecovery(lessonId):null;
    if (['editor', 'preview', 'present'].includes(page) && (hasLocalLesson || page==='editor'&&recovery)) {
      this.open(lessonId,false,recovery?.lesson);
      this.editorRecoveryEnabled=Boolean(recovery);
      const cloud=history.state?.cloudEditor?.draftId===this.draft.id?history.state.cloudEditor:recovery?.cloudSession;
      if(page==='editor' && cloud?.uid && cloud.path && cloud.remoteId && cloud.fingerprint) { const {draftId,...session}=cloud; this.cloudSession=session; }
      this.tab = params.get('tab') === 'quiz' ? 'quiz' : 'slides';
      const selected=Math.max(0,Math.min(this.draft.slides.length-1,(Number(params.get('slide'))||1)-1));if(params.get('block'))this.selectBlock(params.get('block'));if(!this.draft.activityBlocks||this.currentBlock()?.items.includes(this.draft.slides[selected]?.id))this.index=selected;const question=Math.max(0,Math.min(this.draft.questions.length-1,(Number(params.get('question'))||1)-1));if(this.tab==='quiz'&&this.currentBlock()?.items.includes(this.draft.questions[question]?.id))this.questionIndex=question;
    } else {
      this.view = ['shared','storage-ai','templates','review','flashcards'].includes(page)?page:page === 'join' || (!page && params.has('s')) ? 'join' : 'library';
      if(this.view==='storage-ai')this.ai.freshPending=true;
      if(this.view==='templates'){
        const tplId=params.get('template');
        if(tplId)this.templateStore?.openDetail(tplId);
        else this.templateStore?.openCatalog();
      }
    }
  }
  selectBlock(id){const block=activityBlocks(this.draft).find(b=>b.id===id);if(!block)return;this.blockId=block.id;this.tab=block.type==='quiz'?'quiz':'slides';const list=this.tab==='quiz'?this.draft.questions:this.draft.slides,key=this.tab==='quiz'?'questionIndex':'index',index=list.findIndex(i=>block.items.includes(i.id));if(index>=0)this[key]=index;}
  currentBlock(){const blocks=activityBlocks(this.draft);return blocks.find(b=>b.id===this.blockId)||blocks.find(b=>(b.type==='quiz'?'quiz':'slides')===this.tab);}
  visibleItems(){const quiz=this.tab==='quiz',list=quiz?this.draft.questions:this.draft.slides,block=this.currentBlock();return list.map((item,index)=>({item,index})).filter(({item})=>!this.draft.activityBlocks||block?.items.includes(item.id));}
  audioOwner(scope) {
    if(scope.startsWith('quiz'))return this.draft;
    const slide=this.draft?.slides[this.index];
    return scope.startsWith('element:')?slide?.elements?.find(e=>e.id===scope.slice(8)):slide;
  }
  audioTarget(scope) {
    const owner=this.audioOwner(scope);
    if(scope.startsWith('element:')&&!owner?.audio){
      const slide=this.draft?.slides[this.index];
      return slide?.audio?.trigger===scope?slide.audio:null;
    }
    return owner?.[this.audioField(scope)];
  }
  audioField(scope){return scope==='quiz-lobby'?'lobbyAudio':scope==='quiz-question'?'questionAudio':scope==='quiz'?'quizAudio':'audio';}
  linkCloud(id,path,fingerprint){const uid=this.account.user?.id;if(!uid||!path)return;this.cloudLinks[uid]||={};const previous=this.cloudLinks[uid][id];this.cloudLinks[uid][id]={path,savedAt:Date.now(),...(fingerprint?{fingerprint}:previous?.path===path&&previous.fingerprint?{fingerprint:previous.fingerprint}:{})};try{localStorage.setItem('sl-cloud-links',JSON.stringify(this.cloudLinks));}catch{}}
  cloudFor(lesson){const link=this.cloudLinks[this.account.user?.id]?.[lesson.id];return this.cloudItems.find(item=>item.path===link?.path||item.path==='r2:'+lesson.id||item.id===lesson.id);}
  cloudLessonIds(item){
    const linked=Object.entries(this.cloudLinks[this.account.user?.id]||{})
      .filter(([,link])=>link.path===item.path).map(([id])=>id);
    return [item.id,item.path?.startsWith('r2:')?item.path.slice(3):null,...linked].filter(Boolean);
  }
  unmatchedShared(){
    const listedIds=new Set([
      ...this.library.lessons.map(lesson=>lesson.id),
      ...this.cloudItems.flatMap(item=>this.cloudLessonIds(item))
    ]);
    return this.groups.documents.filter(row=>!listedIds.has(this.groups.lessonIds.get(row.id)));
  }
  libraryCount(){return this.library.lessons.length+this.cloudItems.length+this.unmatchedShared().length;}
  libraryCards(){const cards=this.library.lessons.map((lesson,index)=>this.lessonCard(lesson,index));this.cloudItems.forEach((item,index)=>cards.push(this.cloudCard(item,index)));for(const row of this.unmatchedShared()){
    const lesson=this.groups.sharedLessons.get(row.id)?.lesson,cover=lesson?.thumbnail;
    cards.push(`<article class="lesson-card shared-lesson-card"><div class="lesson-card-art ideas-art">${cover?`<img class="lesson-cover-image" loading="lazy" decoding="async" src="${esc(cover)}" alt="">`:lesson?.slides?.length?`<div class="slide-cover-mini" inert aria-hidden="true">${canvasMarkup(presentationSlide(lesson.slides[0]),{interactive:false})}</div>`:`<div class="shared-card-symbol">${studioIcon('collaborate')}</div>`}${this.coverStorageIcon(true,true,false)}</div><div class="lesson-card-content"><h3>${esc(lesson?.title||row.title||'Aula compartilhada')}</h3><p>${esc(lesson?.description||'Aula da equipe')}</p><div class="lesson-card-meta"><span>${lesson?.slides?.length||0} slides</span><span class="storage-state cloud">Compartilhada</span></div><div class="lesson-card-primary"><button type="button" class="studio-btn card-edit" data-group-action="open" data-doc="${esc(row.id)}">Editar aula ↗</button><button type="button" class="studio-btn card-present" data-group-action="present" data-doc="${esc(row.id)}">▷ Apresentar</button></div></div></article>`);
  }return cards.join('');}
  cloudCard(item,index){
    const attrs=`data-cloud-index="${index}" ${this.cloudBusy?'disabled':''}`;
    const shared=this.cloudLessonIds(item).some(id=>this.groups.isShared(id));
    return `<article class="lesson-card cloud-lesson-card"><div class="lesson-card-art cloud-card-art" data-cloud-cover="${index}"><div class="cloud-cover-placeholder" aria-hidden="true">${studioIcon('cloud')}</div>${this.coverStorageIcon(true,shared,Boolean(item.generatedByAI))}</div><div class="lesson-card-content"><h3>${esc(item.title)}</h3><p>${this.cloudCacheOnly?'Lista salva neste aparelho; acesso à aula depende da nuvem.':'Aula disponível na sua conta.'}</p><div class="lesson-card-meta"><small>${(item.bytes/1048576).toFixed(1)} MB</small><span class="storage-state cloud">${this.cloudCacheOnly?'Lista local':shared?'Compartilhada':'Na nuvem'}</span></div><div class="lesson-card-primary">${button('cloud-open','Editar aula ↗','card-edit',attrs)}${button('cloud-present','▷ Apresentar','card-present',attrs)}${this.cloudMenu(item,true,index)}</div></div></article>`;
  }
  coverStorageIcon(cloud, shared = false, generated = false) {
    const name=[shared?'Compartilhada':'',cloud&&this.cloudCacheOnly?'Nuvem não verificada':cloud||shared?'Na nuvem':'Neste dispositivo',generated?'Gerada por IA':''].filter(Boolean).join(' · ');
    return `<span class="cover-storage ${shared?'cover-shared':''} ${generated?'cover-generated':''}" role="img" aria-label="${name}" title="${name}">${shared?studioIcon('collaborate'):''}${studioIcon(cloud||shared?'cloud':'monitor')}${generated?studioIcon('robot'):''}</span>`;
  }
  watchCloudCovers(){
    this.coverObserver?.disconnect();
    const targets=this.root.querySelectorAll('[data-cloud-cover]');
    if(!targets.length)return;
    this.coverObserver=new IntersectionObserver(entries=>{
      for(const {target,isIntersecting} of entries){
        if(!isIntersecting)continue;
        this.coverObserver?.unobserve(target);
        const item=this.cloudItems[Number(target.dataset.cloudCover)],uid=this.account.user?.id;
        if(!item||!uid)continue;
        const key=uid+':'+item.path+':'+item.updatedAt;
        let task=this.cloudCovers.get(key);
        if(!task){
          task=this.coverPool.run(async()=>{
            if(this.account.user?.id!==uid)return null;
            const cached=await readCachedCover(uid,item);
            if(this.account.user?.id!==uid)return null;
            if(cached)return cached;
            let cover;
            try{cover=await readCloudCover(this.account.client,item.path);}catch{
              const connection=navigator.connection;
              if(!item.bytes||item.bytes>5*1024*1024||this.account.user?.id!==uid||
                connection?.saveData||['slow-2g','2g','3g'].includes(connection?.effectiveType))return null;
              const lesson=validateLesson(await readCloudLesson(this.account.client,item.path),{draft:true});
              const {thumbnailFor}=await import('./cover-render.js');
              const image=await thumbnailFor(lesson);
              cover=image?(await fetch(image)).blob():null;
            }
            if(cover&&this.account.user?.id===uid)writeCachedCover(uid,item,cover);
            return cover;
          }).catch(()=>null);
          if(this.cloudCovers.size>=48)this.cloudCovers.delete(this.cloudCovers.keys().next().value);
          this.cloudCovers.set(key,task);
          task.then(blob=>{if(!blob&&this.cloudCovers.get(key)===task)this.cloudCovers.delete(key);});
        }
        task.then(blob=>{
          if(!blob||!target.isConnected||this.account.user?.id!==uid)return;
          const image=new Image(),url=URL.createObjectURL(blob);
          image.className='lesson-cover-image';image.alt='';
          image.onload=image.onerror=()=>URL.revokeObjectURL(url);
          image.src=url;target.querySelector('.cloud-cover-placeholder')?.replaceWith(image);
        });
      }
    },{rootMargin:'80px'});
    for(const node of targets)this.coverObserver.observe(node);
  }
  cloudMenu(item, menu = true, index = 0) {
    const remove = button('cloud-delete-dialog', 'Excluir da nuvem', 'danger-text', `data-cloud-path="${esc(item.path)}" ${this.cloudCacheOnly?'disabled title="Atualize a lista antes de excluir"':''}`);
    return menu ? `<details class="lesson-menu"><summary aria-label="Mais opções: ${esc(item.title)}">···</summary><div>${button('cloud-cover','Trocar capa','',`data-cloud-index="${index}"`)}${remove}</div></details>` : remove;
  }
  storageBadge(lesson){
    if(this.groups.isShared(lesson.id))return '<span class="storage-state cloud">Compartilhada</span>';
    return '<span class="storage-state device">▣ Neste dispositivo</span>';
  }
  cloudMarkup(){if(!this.account.user)return '';const status=this.cloudMessage||(this.cloudRefreshing||!this.cloudLoaded?(this.cloudCacheOnly?'Exibindo lista salva neste aparelho; atualizando na nuvem…':'Consultando aulas na nuvem…'):(this.cloudCacheOnly?'Mostrando a lista salva neste aparelho; ela pode estar desatualizada.':''));return `<p class="cloud-status" role="status">${esc(/^\d+ aulas? nesta conta\.$|^Nenhuma aula salva na nuvem ainda\.$/.test(status)?'':status)}</p>`;}
  refreshCloudPanel(){const slot=this.root.querySelector('[data-cloud-library]');if(slot)slot.innerHTML=this.cloudMarkup();const grid=this.root.querySelector('[data-library-grid]');const count=this.root.querySelector('[data-library-count]');if(count)count.textContent=this.libraryCount();const refresh=this.root.querySelector('[data-studio-action=cloud-refresh]');if(refresh){refresh.hidden=!this.account.user;refresh.disabled=this.cloudBusy||this.cloudRefreshing;refresh.setAttribute('aria-busy',String(this.cloudBusy||this.cloudRefreshing));}if(grid){const create=grid.querySelector('.create-import-card')?.outerHTML||'';grid.innerHTML=this.libraryCards()+create;fillAssetImages(grid);this.watchCloudCovers();}}
  syncCloudHistory() {
    if(this.view!=='editor'||!this.draft||!this.cloudSession)return;
    history.replaceState({...history.state,cloudEditor:{...this.cloudSession,draftId:this.draft.id}},'',location.href);
    this.persistEditorRecovery();
  }
  readEditorRecovery(id) {
    if(!id)return null;
    try {
      const saved=JSON.parse(sessionStorage.getItem(EDITOR_RECOVERY_KEY)||'null');
      if(saved?.id!==id||saved.lesson?.id!==id)return null;
      return {...saved,lesson:validateLesson(saved.lesson,{draft:true})};
    } catch { return null; }
  }
  persistEditorRecovery() {
    if(!this.editorRecoveryEnabled||!this.draft)return;
    try { sessionStorage.setItem(EDITOR_RECOVERY_KEY,JSON.stringify({id:this.draft.id,lesson:this.draft,cloudSession:this.cloudSession||null})); } catch { /* best effort; keep cloud editor usable when session storage is full */ }
  }
  scheduleEditorRecovery() {
    if(!this.editorRecoveryEnabled)return;
    clearTimeout(this.editorRecoveryTimer);
    this.editorRecoveryTimer=setTimeout(()=>{this.editorRecoveryTimer=0;this.persistEditorRecovery();},250);
  }
  hasCloudCopy(lesson=this.draft) {
    return Boolean(this.account.user?.id && lesson && lesson.id===this.draft?.id && this.cloudSession?.uid===this.account.user.id);
  }
  async saveLocalEditor() {
    if(!this.groups.live){this.save();return;}
    const live=this.groups.live;
    this.saving=true;this.paintSaveButton();
    try {
      await live.persist();
      if(!live.current()||this.groups.live!==live)throw Error('A aula compartilhada mudou. Tente novamente.');
      const {lesson,ids}=await archiveImportedPages(this.draft);
      try{if(!live.current()||this.groups.live!==live)throw Error('A aula compartilhada mudou. Tente novamente.');this.library.save(lesson);this.sharing.queueSync(lesson);}catch(error){await removePageAssets(ids).catch(()=>{});throw error;}
    } finally {
      this.saving=false;this.paintSaveButton();
      const status=document.querySelector('.save-state');
      if(status&&!this.dirty){const label=this.autoSaveEnabled()?'Salvo automaticamente':'Salvo';status.textContent=label;status.classList.remove('unsaved');}
    }
  }
  async saveEditor() {
    if(!this.groups.canEdit||!this.dirty)return;
    await this.saveLocalEditor();
    this.callbacks.toast(this.groups.live?'Aula salva no grupo e no dispositivo.':this.hasCloudCopy()?'Aula salva neste dispositivo. Use “Nuvem” para atualizar a cópia online.':'Aula salva neste dispositivo.');
    this.callbacks.render();
  }
  autoSaveEnabled() {
    return readAutoSavePreference(this.account.user);
  }
  scheduleAutoSave(delay = 1100) {
    if (!this.autoSaveEnabled() || this.view !== 'editor' || !this.draft || !this.groups.canEdit) return;
    clearTimeout(this.autoSaveTimer);
    this.autoSaveTimer = setTimeout(() => { this.autoSaveTimer = 0; this.runAutoSave(); }, delay);
  }
  async runAutoSave() {
    if (!this.autoSaveEnabled() || this.view !== 'editor' || !this.draft || !this.groups.canEdit) return;
    const draftId = this.draft.id;
    try {
      if (this.dirty) {
        await this.saveLocalEditor();
        if (this.draft?.id !== draftId) return;
      }
      if (this.hasCloudCopy() && cloudConfigured && this.account.user && this.needsSave()) {
        if (this.cloudBusy) {
          this.autoSaveCloudPending = true;
          return;
        }
        await this.cloudAction('cloud-save', {}, { silent: true });
      }
      const status = document.querySelector('.save-state');
      if (status && !this.dirty) {
        status.textContent = 'Salvo automaticamente';
        status.classList.remove('unsaved');
      }
    } catch (error) {
      const status=document.querySelector('.save-state');
      if(status){status.textContent='Salvo neste dispositivo · nuvem pendente';status.classList.add('unsaved');}
      this.callbacks.toast(error?.message || 'Não foi possível salvar automaticamente.');
    }
  }
  editorSaveControls() {
    if (this.autoSaveEnabled()) return '';
    const linked = this.hasCloudCopy(), canEdit = this.groups.canEdit, disabled = !canEdit || this.cloudBusy ? 'disabled' : '';
    const dirty = this.dirty, needs = this.needsSave();
    // Quando a aula já tem cópia na nuvem, unifica em um único botão de nuvem
    // que salva simultaneamente neste dispositivo e na nuvem.
    if (linked && cloudConfigured) {
      const label = this.cloudBusy ? 'Salvando…' : needs ? 'Salvar' : 'Salvo';
      return `<div class="editor-save-controls is-unified-cloud">${button('cloud-save', studioIcon('upload') + '<span>' + label + '</span>', 'quiet editor-cloud-save is-unified ' + (needs ? '' : 'is-saved'),
        `aria-label="Salvar neste dispositivo e na nuvem" title="Salvar neste dispositivo e na nuvem" ${disabled || (!needs ? 'disabled' : '')}`)}</div>`;
    }
    const label = this.cloudBusy ? 'Salvando…' : dirty ? 'Salvar' : 'Salvo';
    return `<div class="editor-save-controls">${cloudConfigured ? button('cloud-save', studioIcon('cloud') + '<span>Nuvem</span>', 'quiet editor-cloud-save ' + (linked && !needs ? 'is-saved' : ''),
      `aria-label="Salvar na nuvem" title="Guardar uma cópia na nuvem" ${disabled}`) : ''}${button('save', studioIcon('upload') + '<span>' + label + '</span>', 'quiet ' + (dirty ? '' : 'is-saved'),
      `aria-label="Salvar neste dispositivo" title="Salvar neste dispositivo" ${disabled || (!dirty ? 'disabled' : '')}`)}</div>`;
  }
  needsSave() {
    if(this.dirty)return true;
    const session=this.cloudSession;
    return Boolean(session&&session.uid===this.account.user?.id&&this.draft.updatedAt>session.savedAt);
  }
  paintSaveButton() {
    if (this.autoSaveEnabled()) return;
    for(const button of this.root.querySelectorAll('.editor-save-controls [data-studio-action=save]')){
      const dirty=this.dirty;
      button.classList.toggle('is-saved',!dirty);
      button.disabled=!this.groups.canEdit||this.cloudBusy||!dirty;
      const label=this.cloudBusy?'Salvando…':dirty?'Salvar':'Salvo';
      if(button.textContent!==label)button.innerHTML=studioIcon('upload')+'<span>'+label+'</span>';
    }
    const needs = this.needsSave(), linked = this.hasCloudCopy();
    for(const button of this.root.querySelectorAll('.editor-save-controls [data-studio-action=cloud-save]')){
      if (button.classList.contains('is-unified')) {
        button.classList.toggle('is-saved', !needs);
        button.disabled = !this.groups.canEdit || this.cloudBusy || !needs;
        const label = this.cloudBusy ? 'Salvando…' : needs ? 'Salvar' : 'Salvo';
        if (button.textContent !== label) button.innerHTML = studioIcon('upload') + '<span>' + label + '</span>';
      } else {
        button.classList.toggle('is-saved', linked && !needs);
      }
    }
  }
  async refreshCloud(silent=false,reuseRecent=false){
    if(!this.account.user||this.cloudBusy||this.cloudRefreshing)return;
    // Returning from a slide can reuse a recent successful list. Manual refresh always wins.
    if(reuseRecent && this.cloudLoaded && !this.cloudCacheOnly && this.lastCloudList?.uid===this.account.user.id
      && Date.now()-this.lastCloudList.at < 15000) return;
    const uid=this.account.user.id,request=++this.cloudListRequest,current=()=>this.cloudListRequest===request&&this.account.user?.id===uid;
    this.cloudRefreshing=true;this.cloudMessage='';this.refreshCloudPanel();
    // A lista de aulas não precisa esperar a consulta de grupos compartilhados.
    this.groups.refresh().catch(()=>{});
    try{
      const items=await listCloudLessons(this.account.client);
      if(!current())return;
      this.cloudItems=items;this.cloudLoaded=true;this.cloudCacheOnly=false;this.cloudMessage=items.length?`${items.length} ${items.length===1?'aula':'aulas'} nesta conta.`:'Nenhuma aula salva na nuvem ainda.';
      this.lastCloudList={uid,at:Date.now()};
      writeCloudListCache(uid,items);
    }catch(error){
      if(!current())return;
      this.cloudLoaded=true;const message=error.message||'Não foi possível consultar as aulas.';
      this.cloudMessage=this.cloudCacheOnly?message+' Mostrando a lista salva neste aparelho; ela pode estar desatualizada.':message;
      if(!silent)this.callbacks.toast(this.cloudMessage);
    }finally{
      if(current()){this.cloudRefreshing=false;this.refreshCloudPanel();this.paintSaveButton();}
    }
  }
  async cloudAction(action, target, options = {}) {
    const silent = Boolean(options?.silent);
    if(action==='cloud-refresh'){if(!this.account.user){if(!silent)this.account.show('login');return;}return this.refreshCloud(silent,options.reuseRecent);}
    if (this.cloudBusy) return;
    if (action==='cloud-delete-dialog') {
      const item=this.cloudItems.find(file=>file.path===target.dataset.cloudPath);
      if(item){this.dialog={type:'cloud-delete',item,uid:this.account.user?.id};this.callbacks.render();}
      return;
    }
    if (!this.account.user) { if (!silent) this.account.show('login'); return; }
    const uid = this.account.user.id,request=++this.cloudRequest,current=()=>this.cloudRequest===request&&this.account.user?.id===uid; this.cloudListRequest++;this.cloudRefreshing=false;this.cloudBusy = true; this.cloudMessage = ''; this.refreshCloudPanel();
    const saveButtons=this.root.querySelectorAll('.editor-save-controls button');
    if(action!=='cloud-refresh')for(const button of saveButtons)button.disabled=true;
    try {
      if (action === 'cloud-save') {
        const editorDraft=this.draft;
        await this.saveLocalEditor();
        if(!current() || this.draft!==editorDraft || this.view!=='editor')return;
        const localLesson = validateLesson(await hydrateLesson(this.draft, true), { draft: true });
        const session=this.cloudSession?.uid===uid?this.cloudSession:null;
        const lesson = session ? {...localLesson,id:session.remoteId} : localLesson;
        if(!current())return;
        const fingerprint = await cloudFingerprint(lesson);
        let existingCloud = this.cloudFor(lesson);
        const link = session ? {path:session.path,fingerprint:session.fingerprint} : this.cloudLinks[uid]?.[lesson.id];
        // Mesmo sem metadados locais, verifique se outra máquina já criou o arquivo.
        if(!existingCloud && !link){
          const items=await listCloudLessons(this.account.client);
          if(!current())return;
          existingCloud=items.find(item=>item.path==='r2:'+lesson.id||item.id===lesson.id);
        }
        const path = existingCloud?.path || link?.path;
        if (path) {
          const remote = validateLesson(await readCloudLesson(this.account.client,path), {draft:true});
          const remoteFingerprint = await cloudFingerprint(remote);
          if (!current()) return;
          if (remoteFingerprint !== fingerprint && remoteFingerprint !== link?.fingerprint) {
            throw Error('A aula na nuvem mudou desde que foi aberta. Suas alterações foram guardadas neste dispositivo; abra novamente o cartão da nuvem para ver a versão atual.');
          }
        }
        if(!silent)this.callbacks.toast('Salvando aula neste dispositivo e na nuvem…');
        const {thumbnailFor}=await import('./cover-render.js');
        const cover=await thumbnailFor(lesson).catch(()=>'');
        if(!current())return;
        const stored = await saveCloudLesson(this.account.client, lesson, cover);
        if(!current())return;
        if(!session)this.linkCloud(lesson.id,stored.path,fingerprint);
        if(this.view==='editor' && this.draft===editorDraft){
          this.cloudSession={uid,path:stored.path,remoteId:lesson.id,fingerprint,savedAt:Date.now()};
          this.syncCloudHistory();
        }
        clearCloudListCache(uid);if(this.cloudLoaded)this.cloudCacheOnly=true;
        try{const items=await listCloudLessons(this.account.client);if(!current())return;this.cloudItems=items;this.cloudLoaded=true;this.cloudCacheOnly=false;writeCloudListCache(uid,items);this.cloudMessage=items.length?`${items.length} ${items.length===1?'aula':'aulas'} nesta conta.`:'Aula enviada. Atualize os arquivos para conferir a lista.';}catch{if(!current())return;this.cloudLoaded=true;this.cloudMessage='A aula foi salva, mas a lista não pôde ser atualizada. Clique em Atualizar arquivos.';}
        if(!silent)this.callbacks.toast(stored.coverSynced===false?'Aula salva neste dispositivo e na nuvem. A capa da lista aguarda a atualização do Worker.':'Aula salva neste dispositivo e na nuvem.');
      } else if (action === 'cloud-delete') {
        const dialog=this.dialog;
        if(dialog?.type!=='cloud-delete'||dialog.uid!==uid||this.cloudCacheOnly)return;
        await deleteCloudLesson(this.account.client,dialog.item.path);
        if(!current())return;
        this.cloudItems=this.cloudItems.filter(item=>item.path!==dialog.item.path);
        clearCloudListCache(uid);if(!this.cloudCacheOnly)writeCloudListCache(uid,this.cloudItems);
        for(const [id,link] of Object.entries(this.cloudLinks[uid]||{}))if(link.path===dialog.item.path)delete this.cloudLinks[uid][id];
        try{localStorage.setItem('sl-cloud-links',JSON.stringify(this.cloudLinks));}catch{}
        this.dialog=null;
        this.callbacks.toast('Aula excluída da nuvem.');
      } else if (['cloud-open','cloud-present','cloud-cover'].includes(action)) {
        const item = this.cloudItems[Number(target.dataset.cloudIndex)] || (target.dataset.cloudPath?{path:target.dataset.cloudPath}:null); if (!item) throw Error('Atualize a lista de arquivos.');
        if(action==='cloud-present')this.requestPresentationFullscreen();
        const input = await readCloudLesson(this.account.client, item.path);
        if (!current()) return;
        const parsed = validateLesson(input, { draft: true });
        if(action!=='cloud-cover'&&await this.groups.openForLesson(parsed.id)){
          if(action==='cloud-present'&&current())await this.launch(this.draft,false,false);
          return;
        }
        if(!current())return;
        // Cada cartão abre apenas sua própria origem. A nuvem nunca substitui
        // uma aula da biblioteca local, mesmo quando os IDs antigos coincidem.
        const cloudId=item.path.startsWith('r2:')?item.path.slice(3):parsed.id;
        if(action==='cloud-present'){await this.launch(parsed,false,false);return;}
        if(action==='cloud-cover'){await this.openCoverDialog(parsed,{path:item.path,uid});return;}
        const fingerprint=await cloudFingerprint(parsed);
        const archived=await archiveImportedPages(parsed);
        if(!current()){await removePageAssets(archived.ids).catch(()=>{});return;}
        const working={...archived.lesson,id:createUuid()};
        this.open(working.id,true,working);
        this.cloudSession={uid,path:item.path,remoteId:cloudId,fingerprint,savedAt:Date.now()};this.editorRecoveryEnabled=true;this.syncCloudHistory();
      }
    } catch (error) { if(current()){this.cloudLoaded=true;this.cloudMessage=error.message||'Não foi possível consultar as aulas. Clique em Atualizar arquivos para tentar novamente.';if(!silent)this.callbacks.toast(this.cloudMessage);else if(action==='cloud-save')throw error;} }
    finally {
      if(current()){
        this.cloudBusy = false;
        const pendingAuto = this.autoSaveCloudPending;
        this.autoSaveCloudPending = false;
        if(action==='cloud-refresh' || silent){
          this.refreshCloudPanel();
          this.paintSaveButton();
          const upload=this.root.querySelector('.editor-save-controls [data-studio-action=cloud-save]');
          if(upload)upload.disabled=!this.groups.canEdit || (upload.classList.contains('is-unified') && !this.needsSave());
        } else {
          this.callbacks.render();
        }
        if (pendingAuto && this.autoSaveEnabled()) this.scheduleAutoSave(450);
        if(action==='cloud-cover')this.refreshCloud(true);
      }
    }
  }
  syncAudioUi(card, scope, audio) {
    if (!audio) return;
    // Sem rate escolhido, a trilha entra no slowed padrão (0.85) em vez de 1.0:
    // é o efeito que a turma conhece como "slowed + reverb".
    const rate = Math.max(.5, Math.min(2, Number(audio.rate) || .85));
    const slowed = rate < 0.999;
    const preview = card?.querySelector('[data-audio-preview]');
    if (preview) applyAudioPlayback(preview, audio);
    const volOut = card?.querySelector(`[data-audio-vol-label="${scope}"]`);
    if (volOut) volOut.textContent = `${Math.round((Number(audio.volume) || 0) * 100)}%`;
    const rateOut = card?.querySelector(`[data-audio-rate-label="${scope}"]`);
    if (rateOut) rateOut.textContent = `${rate.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1').replace('.', ',')}×`;
    const tag = card?.querySelector(`[data-audio-speed-tag="${scope}"]`);
    if (tag) tag.textContent = slowed ? 'Slowed · tom grave' : rate > 1.001 ? 'Acelerado' : 'Normal';
    const speedBlock = card?.querySelector('.audio-speed-block');
    if (speedBlock) speedBlock.dataset.slowed = String(slowed);
    for (const chip of card?.querySelectorAll('[data-audio-rate-preset]') || []) {
      const match = Math.abs(Number(chip.dataset.audioRatePreset) - rate) < 0.01;
      chip.classList.toggle('active', match);
      chip.setAttribute('aria-pressed', String(match));
    }
  }
  async uploadAudio(file, scope) {
    if (!file) return;
    if(!this.groups.canEdit)return;
    if(scope.startsWith('element:'))this.designer.ensure();
    const draft=this.draft, slide=draft.slides[this.index], target=this.audioOwner(scope);
    if(!target)return;
    const wasLarge = file.size > 8 * 1024 * 1024;
    const audio=await readAudio(file);
    const [assetId] = await storePages([audio.data]);
    if(this.draft!==draft||!this.groups.canEdit||(!scope.startsWith('quiz')&&(!draft.slides.includes(slide)||(scope.startsWith('element:')&&!slide.elements.includes(target))))){
      await removePageAssets([assetId]).catch(()=>{});
      return;
    }
    if(scope.startsWith('element:')&&slide.audio?.trigger===scope)slide.audio=null;
    target[this.audioField(scope)] = { ...audio, ...(scope.startsWith('element:')?{loop:false}:{}), assetId, data: '', ...(scope==='slide'?{trigger:target.audio?.trigger||'auto'}:{}) };if(scope==='quiz-lobby'||scope==='quiz-question'){draft.gameSettings||={};draft.gameSettings[scope==='quiz-lobby'?'lobby':'questions']='custom';}
    this.markDirty(); this.callbacks.render();
    this.callbacks.toast(wasLarge ? 'Áudio comprimido e adicionado com sucesso!' : 'Áudio adicionado. Use o botão de som ao apresentar.');
  }
  brandMarkup() {
    return `<button class="studio-wordmark" data-studio-action="library" aria-label="Storage Lab, biblioteca"><img class="lab-logo" src="${brandUrl}" alt=""><span>storage<span>lab.</span></span></button>`;
  }
  navigationMarkup() {
    const tabs = [
      ['library', 'library', 'Biblioteca de aulas', 'Biblioteca de aulas'],
      ['templates', 'templates', 'Catálogo', 'Catálogo de apresentações'],
      ['join', 'join', 'Entrar em uma sala', 'Entrar em uma sala'],
      ['shared', 'collaborate', 'Compartilhados', 'Compartilhados'],
      ['review', 'fields', 'Revisar questões', 'Revisar questões'],
      ['flashcards', 'flashcards', 'Flashcards', 'Flashcards'],
      ['storage-ai', 'sparkle', 'Storage AI', 'Storage AI']
    ];
    const links = tabs.map(([action, icon, text, label]) => {
      const active = this.view === action;
      return button(action, studioIcon(icon) + ' ' + text, active ? 'rail-link active' : 'rail-link', `aria-label="${label}" title="${label}"${active ? ' aria-current="page"' : ''}`);
    }).join('');
    return `<nav>${links}<button type="button" class="studio-btn rail-link" data-social-action="open" aria-label="Chat" title="Chat">${studioIcon('chat')} Chat <b data-chat-badge class="chat-badge" ${this.social.badge?'':'hidden'}>${this.social.badge||''}</b></button></nav>`;
  }
  railMarkup(closeButton = '') {
    const brand = this.brandMarkup();
    return `<aside class="studio-rail">${closeButton ? `<div class="ai-rail-brand">${brand}${closeButton}</div>` : brand}
      ${this.navigationMarkup()}
      <div class="rail-footer">

      <div class="rail-quick-actions">
        ${button('new', studioIcon('add') + '<span>Nova aula</span>', 'quiet')}
        ${button('upload-slides', studioIcon('upload') + '<span>Importar slides</span>', 'quiet')}
      </div>
      <div class="rail-profile" data-account-profile>${this.account.profile()}</div>
      </div>
    </aside>`;
  }
  compactFlashcardsRailMarkup() {
    return `<aside class="studio-rail fc-compact-rail"><button type="button" class="ai-nav-toggle fc-open-navigation" data-studio-action="open-navigation" aria-label="Abrir menu" aria-controls="studio-navigation" aria-expanded="false" title="Abrir menu">${studioIcon('sidebar')}</button>${this.navigationMarkup()}<div class="rail-footer"><div class="rail-quick-actions">${button('new',studioIcon('add')+'<span>Nova aula</span>','quiet','aria-label="Nova aula" title="Nova aula"')}${button('upload-slides',studioIcon('upload')+'<span>Importar slides</span>','quiet','aria-label="Importar slides" title="Importar slides"')}</div></div></aside>`;
  }
  // Barra superior do celular: logo, perfil e um único botão que abre o menu
  // lateral. Antes os atalhos ficavam espremidos ao lado da logo e o perfil
  // ocupava uma faixa inteira embaixo, o que empurrava o conteúdo e crescia
  // sem controle ao trocar de tela.
  topbarMarkup() {
    const closeIcon = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    const close = `<button type="button" class="ai-nav-toggle" data-studio-action="close-navigation" aria-label="Fechar menu" title="Fechar menu" autofocus>${closeIcon}</button>`;
    const outsideClose = this.view === 'flashcards' && this.flashcards.screen === 'study' ? `<button type="button" class="ai-nav-toggle fc-drawer-close" data-studio-action="close-navigation" aria-label="Fechar menu" title="Fechar menu">${closeIcon}</button>` : '';
    return `<header class="studio-header studio-topbar"><button type="button" class="ai-nav-toggle" data-studio-action="open-navigation" aria-label="Abrir menu" aria-controls="studio-navigation" aria-expanded="false" title="Abrir menu">${studioIcon('sidebar')}</button>${this.brandMarkup()}<span data-account-profile>${this.account.profile()}</span></header>
      <dialog id="studio-navigation" class="ai-drawer studio-drawer" aria-label="Menu do Storage Lab">${this.railMarkup(close)}${outsideClose}</dialog>`;
  }
  shell(content) {
    const editor = this.view === 'editor';
    const ai = this.view === 'storage-ai';
    const header = editor ? '' : ai ? this.ai.navigationMarkup() : this.topbarMarkup();
    const focusCards=this.view==='flashcards'&&this.flashcards.screen==='study';
    return `<div class="studio-shell ${editor ? 'editor-shell' : ai ? 'ai-shell' : focusCards ? 'fc-focus-shell' : ''}">${editor || ai ? '' : focusCards ? this.compactFlashcardsRailMarkup() : this.railMarkup()}<div class="studio-body">${header}${content}</div></div>${this.dialogMarkup()}${this.importMarkup()}${this.sharing.markup()}${this.groups.openingMarkup()}<div data-remote-dialog>${this.remote.dialog()}</div><div data-account-dialog></div><div data-chat-slot>${this.chat.markup()}</div><div data-social-slot>${this.social.markup()}</div><input type="file" id="import-slides-file" accept=".pdf,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation" hidden>`;
  }
  markup() {
    if (this.view==='ai-generation') return this.shell(this.ai.generationMarkup());
    if (this.view === 'editor') return this.editor();
    if (this.view === 'review') return this.shell(reviewMarkup(this));
    if (this.view === 'flashcards') return this.shell(this.flashcards.markup());
    if (this.view === 'templates') return this.shell(`<main class="studio-templates">${this.templateStore.markup()}</main>`);
    if (this.view === 'join') return this.shell(`<main class="studio-join join-v3">
      <svg class="join-waves" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true"><path d="M-50 360C190 180 295 510 525 340S820 165 1050 315"/><path d="M-50 415C180 235 300 540 520 395S805 215 1050 360"/><path d="M-50 470C185 295 315 605 540 450S840 295 1050 410"/></svg>
      <section class="join-intro">
        <span class="join-eyebrow">${studioIcon('join')} AULA AO VIVO</span>
        <h1>Entre na sala<br>e participe <em>ao vivo.</em></h1>
        <p>Use o código de 6 números que o professor mostrou, ou aponte a câmera para o QR Code da apresentação.</p>
        <ul class="join-steps">
          <li><b>1</b><span>Digite o código</span></li>
          <li><b>2</b><span>Escolha seu nome e avatar</span></li>
          <li><b>3</b><span>Responda pelo dispositivo</span></li>
        </ul>
        <div class="join-mascots" aria-hidden="true">
          ${['🤖','🦊','🚀','🦉','🎮','👾'].map((icon, i) => `<span style="--i:${i}">${icon}</span>`).join('')}
        </div>
      </section>
      ${this.callbacks.joinForm()}
    </main>`);
    if(this.view==='storage-ai')return this.shell(this.ai.createMarkup());
    if(this.view==='shared')return this.shell(`<main class="studio-library shared-library">${this.groups.markup()}</main>`);
    return this.libraryMarkup();
  }
  libraryMarkup() {
    const lessons = this.library.lessons;
    return this.shell(`<main class="studio-library">${this.library.warning ? `<p class="studio-warning" role="alert">${esc(this.library.warning)}</p>` : ''}
      <div data-live-sessions>${this.remote.markup()}</div>${showcaseMarkup()}


      <section class="library-section"><div class="library-section-title"><h2>Minha biblioteca <span data-library-count>${this.libraryCount()}</span></h2><div class="library-actions">${button('open-templates', studioIcon('templates') + ' Catálogo', 'quiet')}<button type="button" data-studio-action="storage-ai" class="studio-btn storage-ai-primary" data-only-touch><img class="storage-ai-btn-icon" src="${storageAiIconUrl}" alt="" aria-hidden="true"><span>Criar com IA</span></button>${button('cloud-refresh',studioIcon('reload'),'quiet editor-icon',`aria-label="Recarregar aulas" title="Recarregar aulas" ${!this.account.user?'hidden':''} ${this.cloudBusy||this.cloudRefreshing?'disabled':''}`)}</div></div><div class="lesson-card-grid" data-library-grid>${this.libraryCards()}<div class="new-lesson-card create-import-card"><button class="create-half" data-studio-action="new"><span>+</span><strong>Nova apresentação</strong><small>Comece em branco ou pelo catálogo</small></button><div class="import-half"><span>↥</span><strong>Já tem o arquivo?</strong><small>Importe slides do computador</small><div>${button('upload-slides', 'Importar PDF / PPTX', 'quiet')}${button('import', 'Importar JSON', 'quiet')}</div></div></div></div></section><div data-cloud-library>${this.cloudMarkup()}</div><footer class="studio-legal-footer"><p class="studio-legal-tagline">© 2026 StorageTeam. Todos os direitos reservados.</p><nav aria-label="Informações do Storage Lab"><a href="./privacidade.html?versao=legal-20261117m">Política de Privacidade</a><a href="./termos.html?versao=legal-20261117m">Termos de Uso</a><a href="mailto:jonarasgames@gmail.com">Contato <span aria-hidden="true">↗</span></a></nav></footer><input type="file" id="import-lesson-file" accept=".json,application/json" hidden></main>`);
  }
  lessonCard(l, index = 0) {
    const model=l.id==='hdd-ssd-demo';
    const motherboardDemo = l.id === 'motherboard-demo';
    const cloud = null;
    const questionTotal = totalQuestionCount(l);
    const firstSlide=l.slides[0];
    const firstSlideImage=firstSlide&&(firstSlide.image||firstSlide.assetId?firstSlide:firstSlide.elements?.find(e=>e.type==='image'&&(e.image||e.assetId)));
    const cover=firstSlideImage&&!l.generatedByAI?{...firstSlideImage,sourceType:firstSlideImage.sourceType||'pdf',imageAlt:firstSlideImage.imageAlt||firstSlide?.title}:null;
    return `<article class="lesson-card" style="--card-index:${Math.min(index, 6)}"><div class="lesson-card-art ${model ? 'hardware-art' : 'ideas-art'}">${l.thumbnail?`<img class="lesson-cover-image" loading="lazy" decoding="async" src="${esc(l.thumbnail)}" alt="${l.thumbnail === './catalog-art/illit.webp' ? 'Grupo ILLIT' : ''}">`:cover?assetImage(cover,'imported-cover lesson-cover-image'):model? `<div aria-hidden="true">${deviceArt()}<span>EXPLORE POR DENTRO</span></div>`:`<div class="slide-cover-mini" inert aria-hidden="true">${canvasMarkup(presentationSlide(l.slides[0]),{interactive:false})}</div>`}${this.coverStorageIcon(Boolean(cloud),this.groups.isShared(l.id),Boolean(l.generatedByAI))}<span class="card-art-number">${String(l.slides.length).padStart(2, '0')}</span></div><div class="lesson-card-content"><h3>${esc(l.title || 'Aula sem título')}</h3><p>${esc(l.description || 'Sem descrição')}</p><div class="lesson-card-meta"><span>${l.slides.length} ${l.slides.length === 1 ? 'slide' : 'slides'}</span><span>${questionTotal} ${questionTotal === 1 ? 'pergunta' : 'perguntas'}</span>${this.storageBadge(l)}</div><div class="lesson-card-primary">${button('edit', 'Editar aula ↗', 'card-edit', `data-id="${esc(l.id)}" aria-label="Editar aula: ${esc(l.title)}"`)}${button(motherboardDemo ? 'preview' : 'present', '▷ Apresentar', 'card-present studio-launch', `data-id="${esc(l.id)}" ${this.launching ? 'disabled' : ''}`)}<details class="lesson-menu"><summary aria-label="Mais opções: ${esc(l.title)}">···</summary><div>${motherboardDemo ? button('present', 'Apresentar em sala', '', `data-id="${esc(l.id)}"`) : ''}${button('rename', 'Renomear', '', `data-id="${esc(l.id)}"`)}${button('duplicate', 'Duplicar', '', `data-id="${esc(l.id)}"`)}${button('cover', 'Trocar capa', '', `data-id="${esc(l.id)}"`)}${button('export-pdf','Exportar PDF','',`data-id="${esc(l.id)}"`)}${button('export-pptx','Exportar PPTX','',`data-id="${esc(l.id)}"`)}${cloud?this.cloudMenu(cloud,false):''}${button('delete', cloud?'Excluir do dispositivo':'Excluir aula', 'danger-text', `data-id="${esc(l.id)}"`)}</div></details></div></div></article>`;
  }
  editor() {
    const l = this.draft;
    const questionTotal = totalQuestionCount(l), slidesTotal=exportableSlides(l).length;
    return this.shell(`<main class="studio-editor ${this.metaExpanded ? 'expanded-meta' : ''}">${this.groups.editorMarkup()}<div class="editor-heading"><div class="editor-heading-main">${button('library', studioIcon('chevron'), 'quiet editor-back editor-icon', 'aria-label="Voltar" title="Voltar"')}<div class="editor-title-block"><button type="button" class="editor-title editor-title-trigger" data-studio-action="edit-title" aria-label="Editar título da aula" title="Clique para editar o título" ${this.groups.canEdit?'':'disabled'} ${this.titleEditing?'hidden':''}>${esc(l.title)}</button><input type="text" class="editor-title-input" data-editor-title-input aria-label="Título da aula" maxlength="140" value="${esc(this.titleEditing?this.titleEditOriginal:l.title)}" ${this.titleEditing?'':'hidden'}><span class="editor-heading-meta">${this.groups.live?`<span class="editor-group-presence" data-collab-status>${this.groups.statusMarkup()}</span>`:`<span class="editor-heading-hint">${slidesTotal} ${slidesTotal===1?'slide':'slides'} · ${questionTotal} ${questionTotal===1?'pergunta':'perguntas'}</span>`}</span></div></div><div class="editor-context">${this.editorMusic.headerMarkup()}<span data-account-profile>${this.account.profile()}</span></div></div><div class="editor-command-row"><div class="mobile-editor-history">${this.tab==='slides'&&this.visualMode&&!isLiveStage(this.currentBlock()?.type)?this.designer.historyMarkup():''}</div><div class="mobile-right-actions"><button type="button" class="studio-btn mobile-activity-list" data-studio-action="list-activities" aria-label="Roteiro" title="Roteiro">${studioIcon('sequence')}<span>Roteiro</span></button><div class="mobile-primary-actions">${this.editorSaveControls()}${this.tab==='slides'&&this.visualMode&&!isLiveStage(this.currentBlock()?.type)?`<button type="button" class="studio-btn editor-icon ai-tool" data-storage-ai="toggle" aria-label="storageAI" title="storageAI" aria-pressed="${Boolean(this.ai.open)}" ${this.groups.canEdit?'':'disabled'}>${studioIcon('sparkle')}</button>`:''}${this.tab==='slides'&&isLiveStage(this.currentBlock()?.type)?`<button type="button" class="studio-btn editor-icon ai-tool" data-studio-action="stage-ai-assist" aria-label="Storage AI nesta etapa" title="Storage AI nesta etapa" ${this.groups.canEdit?'':'disabled'}>${studioIcon('sparkle')}</button>`:''}<details class="editor-more editor-download mobile-direct-menu"><summary aria-label="Baixar apresentação" title="Baixar apresentação">${studioIcon('download')}<span class="mobile-action-label">Baixar</span></summary><div>${button('export-pdf','Baixar PDF','quiet')}${button('export-pptx','Baixar PPTX','quiet')}${this.tab==='slides'?button('export-png','Baixar PNG deste slide','quiet'):''}</div></details><details class="editor-more editor-sharing mobile-direct-menu"><summary aria-label="Compartilhar e colaborar" title="Compartilhar e colaborar">${studioIcon('people')}<span class="mobile-action-label">Compartilhar</span></summary><div><button type="button" class="studio-btn quiet" data-group-action="share" aria-label="Colaborar">${studioIcon('collaborate')} Colaborar</button><button type="button" class="studio-btn quiet" data-chat-action="open">${studioIcon('chat')} Chat da aula</button>${button('share-presentation',studioIcon('share')+' Enviar apresentação','quiet')}</div></details></div><div class="editor-tabs" role="tablist" aria-label="Conteúdo da aula">${activityTabs(l,this.tab,this.currentBlock()?.id,this.groups.canEdit)}</div><button type="button" class="studio-btn quiet mobile-editor-actions" data-studio-action="mobile-actions" aria-expanded="false" aria-controls="editor-actions" aria-label="Opções da aula" title="Opções da aula">···</button><div class="editor-top-actions" id="editor-actions"><div class="mobile-actions-heading"><strong>Opções da aula</strong><button type="button" class="studio-btn" data-studio-action="close-mobile-actions" aria-label="Fechar opções">×</button></div><details class="editor-more"><summary aria-label="Mais opções da aula">${studioIcon('more')}<span class="mobile-action-label">Projeto</span></summary><div>${button('rename-draft',studioIcon('edit')+' Renomear','quiet','aria-label="Editar título e descrição"')}${button('export-draft',studioIcon('download')+' Baixar JSON','quiet')}${this.tab==='slides'&&this.currentBlock()?.type==='slides'&&!l.slides[this.index]?.game&&l.slides[this.index]?.recoveredGame&&this.groups.canEdit?button('undo-recover-slide',studioIcon('sequence')+' Restaurar atividade guardada','quiet'):''}${this.tab==='slides'&&!isLiveStage(this.currentBlock()?.type)&&l.slides[this.index]?.kind!=='canvas'?button('toggle-visual',studioIcon('settings')+' '+(this.visualMode?'Opções do slide':'Editor visual'),'quiet'):''}</div></details><div class="mobile-project-options">${button('rename-draft',studioIcon('edit')+' Renomear','quiet','aria-label="Editar título e descrição"')}${button('export-draft',studioIcon('download')+' Baixar JSON','quiet')}${this.tab==='slides'&&!isLiveStage(this.currentBlock()?.type)&&l.slides[this.index]?.kind!=='canvas'?button('toggle-visual',studioIcon('settings')+' '+(this.visualMode?'Opções do slide':'Editor visual'),'quiet'):''}</div><details class="editor-more editor-download"><summary aria-label="Baixar apresentação" title="Baixar apresentação">${studioIcon('download')}<span class="mobile-action-label">Baixar</span></summary><div>${button('export-pdf','Baixar PDF','quiet')}${button('export-pptx','Baixar PPTX','quiet')}${this.tab==='slides'?button('export-png','Baixar PNG deste slide','quiet'):''}</div></details><details class="editor-more editor-sharing"><summary aria-label="Compartilhar e colaborar" title="Compartilhar e colaborar">${studioIcon('people')}<span class="mobile-action-label">Compartilhar</span></summary><div><button type="button" class="studio-btn quiet" data-group-action="share" aria-label="Colaborar">${studioIcon('collaborate')} Colaborar</button><button type="button" class="studio-btn quiet" data-chat-action="open">${studioIcon('chat')} Chat da aula</button>${button('share-presentation',studioIcon('share')+' Enviar apresentação','quiet')}</div></details>${this.tab==='slides'&&this.visualMode&&!isLiveStage(this.currentBlock()?.type)?`<button type="button" class="studio-btn editor-icon ai-tool" data-storage-ai="toggle" aria-label="Storage AI" title="Storage AI" aria-pressed="${Boolean(this.ai.open)}" ${this.groups.canEdit?'':'disabled'}>${studioIcon('sparkle')}<span class="mobile-action-label">storageAI</span></button>`:''}${this.editorSaveControls()}${this.tab==='slides'&&isLiveStage(this.currentBlock()?.type)?`<button type="button" class="studio-btn editor-icon ai-tool" data-studio-action="stage-ai-assist" aria-label="Storage AI nesta etapa" title="Storage AI nesta etapa" ${this.groups.canEdit?'':'disabled'}>${studioIcon('sparkle')}<span class="mobile-action-label">storageAI</span></button>`:''}${button('preview-draft',studioIcon('preview')+'<span class="mobile-action-label">Prévia</span>','quiet editor-icon preview-lesson','aria-label="Prévia" title="Prévia da aula"')}${button('present-draft', 'Apresentar ↗', 'accent studio-launch', this.launching ? 'disabled' : '')}</div>${button('present-draft','▷','accent studio-launch mobile-present','aria-label="Apresentar" title="Apresentar" '+(this.launching?'disabled':''))}</div></div><div class="editor-workspace ${this.visualMode && this.tab === 'slides' ? 'visual-workspace' : ''}"><aside class="editor-outline" data-outline-lesson="${esc(l.id)}"><div class="sequence-controls"><div class="outline-heading"><span>${this.currentBlock()?.type==='poll'?'ENQUETES':isGameType(this.currentBlock()?.type)?blockNames[this.currentBlock().type].toUpperCase():this.tab === 'slides' ? 'SEQUÊNCIA DA AULA' : 'PERGUNTAS'}</span></div><div class="outline-actions">${button(this.tab === 'slides' ? 'add-slide' : 'add-question', this.tab==='slides'?'+ Slide':'+', 'outline-add', `aria-label="${this.tab === 'slides' ? 'Adicionar slide' : 'Adicionar pergunta'}"`)}${this.itemActions(this.tab==='slides'?'slide':'question',this.tab==='slides'?this.index:this.questionIndex,this.tab==='slides'?l.slides.length:l.questions.length)}</div></div><div class="outline-items">${this.visibleItems().map(({item,index:i},position) => `<button class="outline-item ${i === (this.tab === 'slides' ? this.index : this.questionIndex) ? 'active' : ''}" data-studio-action="${this.tab === 'slides' ? 'select-slide' : 'select-question'}" data-index="${i}">${this.tab==='slides'?this.slideThumbnail(item):''}<span>${String(position + 1).padStart(2, '0')}</span><div><strong ${i === (this.tab === 'slides' ? this.index : this.questionIndex) ? 'data-current-label' : ''}>${esc((this.tab === 'slides' ? item.title : item.text) || 'Sem título')}</strong><small>${this.tab === 'slides' ? (item.poll ? 'Enquete' : item.game ? gameNames[item.game.type] : kindLabel(item.kind)) : esc(item.difficulty) + ' · ' + item.seconds + ' s'}</small></div>${this.tab==='slides'&&this.groups.live?`<span class="collaborator-avatars outline-presence" data-slide-presence="${esc(item.id)}"></span>`:''}</button>`).join('')}</div></aside><section class="editor-form-area">${this.slideRecoveryMarkup()}${this.tab==='quiz'?gameSettingsMarkup(l,this.gameSettingsOpen):!this.visualMode&&!isLiveStage(this.currentBlock()?.type)&&l.slides[this.index].kind!=='canvas'?audioEditor(l.slides[this.index].audio,'slide'):''}${this.tab === 'slides' ? this.currentBlock()?.type==='poll'?this.pollBlockEditor():(isGameType(this.currentBlock()?.type)||l.slides[this.index]?.game)?this.stages.markup():(this.visualMode ? this.itemToolbar('slide', this.index, l.slides.length) + this.mobileSlidePreviews() + this.designer.markup(false,false) : this.slideEditor()) + (this.visualMode?'':this.slideActivities()) : this.quizEditor()}</section><aside class="editor-preview-area"><span class="studio-kicker">UM OLHAR DA TURMA</span><div id="editor-mini-preview">${this.previewMarkup()}</div></aside></div></main>`);
  }
  slideRecoveryMarkup() {
    const slide=this.draft?.slides[this.index],block=this.currentBlock();
    if(this.tab!=='slides'||block?.type!=='slides'||!slide)return '';
    if(slide.game){
      const label=gameNames[slide.game.type]||'atividade';
      return `<aside class="slide-recovery" role="note"><strong>Este slide também contém ${esc(label)}.</strong><p>Se a atividade apareceu aqui por engano, restaure o slide. Os dados da atividade ficam guardados nesta aula para desfazer.</p>${this.groups.canEdit&&!slide.recoveredGame?button('recover-slide','Restaurar como slide','quiet'):''}${slide.recoveredGame?'<p>Já existe uma atividade guardada neste slide. Desfaça a restauração anterior antes de trocar novamente.</p>':''}</aside>`;
    }
    return '';
  }
  slideActivities() {
    const s = this.draft.slides[this.index], poll = s.poll || { text: '', options: ['Concordo', 'Ainda tenho dúvidas'] };
    return `<details class="editor-details slide-activities"><summary>▥ Atividades e passagem deste slide</summary>${s.poll ? `<div class="editor-field"><label for="poll-text">Pergunta da enquete</label><input id="poll-text" data-poll-field="text" maxlength="500" value="${esc(poll.text)}"></div><div class="editor-field"><label for="poll-options">Opções (uma por linha, de 2 a 4)</label><textarea id="poll-options" data-poll-field="options" rows="4">${esc(poll.options.join('\n'))}</textarea></div>` : ''}${mobileChoice(s)}<div class="editor-field"><label for="slide-interaction">Experimentos e modelos 3D na sala</label><select id="slide-interaction" data-scope="slide" data-field="interaction">${[['free','Cada aluno mexe no seu'],['sims','Só eu controlo o experimento'],['models','Só eu controlo o modelo 3D'],['teacher','Só eu controlo os dois']].map(([value,label])=>`<option value="${value}" ${(s.interaction||'free')===value?'selected':''}>${label}</option>`).join('')}</select><p class="editor-field-hint">Em “Só eu controlo”, o que você mudar no experimento ou girar no modelo 3D aparece ao vivo na tela de todos, e os alunos só acompanham.</p></div><div class="editor-field"><label for="slide-transition">Transição ao entrar neste slide</label><select id="slide-transition" data-scope="slide" data-field="transition">${[['slide', 'Deslizar'], ['fade', 'Dissolver'], ['zoom', 'Aproximar'], ['rise', 'Subir'], ['wipe', 'Revelar'], ['iris', 'Círculo'], ['split', 'Cortina'], ['flip', 'Virar página'], ['none', 'Sem animação']].map(([value,label]) => `<option value="${value}" ${(s.transition || 'slide') === value ? 'selected' : ''}>${label}</option>`).join('')}</select></div></details>`;
  }
  pollBlockEditor(){return pollEditorMarkup(this.draft.slides[this.index].poll,this.itemToolbar('slide',this.index,this.draft.slides.length,true));}
  itemActions(type,i,total){const position=this.draft.activityBlocks?this.visibleItems().findIndex(v=>v.index===i):i,count=this.draft.activityBlocks?this.visibleItems().length:total;return `${button('move-' + type + '-up', '↑', 'square', `aria-label="Mover ${type === 'slide' ? 'slide' : 'pergunta'} para cima" ${position === 0 ? 'disabled' : ''}`)}${button('move-' + type + '-down', '↓', 'square', `aria-label="Mover ${type === 'slide' ? 'slide' : 'pergunta'} para baixo" ${position >= count - 1 ? 'disabled' : ''}`)}${button('duplicate-' + type, '⧉', 'square', `aria-label="Duplicar ${type === 'slide' ? 'slide' : 'pergunta'}" ${count?'':'disabled'}`)}${button('delete-' + type, '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></svg>', 'square danger-text', `aria-label="Excluir ${type === 'slide' ? 'slide' : 'pergunta'}" ${count?'':'disabled'}`)}`;}
  bindIconHints() {
    let timer, origin, hint, shown = false;
    const clear = () => { clearTimeout(timer); hint?.remove(); hint = null; };
    this.root.addEventListener('pointerdown', event => {
      clear();
      shown = false;
      const control = event.target.closest('.editor-shell :is(button,summary)[aria-label]');
      if (event.pointerType !== 'touch' || !control?.querySelector('svg')) return;
      origin = {x:event.clientX,y:event.clientY};
      timer = setTimeout(() => {
        if (!control.isConnected) return;
        const rect = control.getBoundingClientRect();
        hint = document.createElement('span');
        hint.className = 'editor-icon-hint';
        hint.textContent = control.getAttribute('aria-label');
        hint.style.left = Math.max(82,Math.min(window.innerWidth-82,rect.left+rect.width/2))+'px';
        hint.style.top = (rect.top>44?rect.top-8:rect.bottom+36)+'px';
        document.body.append(hint);
        shown = true;
      }, 550);
    });
    this.root.addEventListener('pointermove', event => {
      if (origin && Math.hypot(event.clientX-origin.x,event.clientY-origin.y)>10) clear();
    });
    for (const type of ['pointerup','pointercancel']) this.root.addEventListener(type, () => {
      origin = null;
      clearTimeout(timer);
      if (hint) { const visible = hint; setTimeout(() => visible.remove(), 800); }
      if (shown) setTimeout(() => { shown = false; }, 400);
    });
    this.root.addEventListener('click', event => {
      if (!shown) return;
      shown = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
  }
  slideThumbnail(item) {
    const slide=presentationSlide(item);
    const content=item.kind==='document'?assetImage(item):canvasMarkup(slide,{interactive:false}).replace(/<button\b[\s\S]*?<\/button>/gi,'');
    return `<div class="slide-thumbnail" data-thumbnail-slide="${esc(item.id)}" style="aspect-ratio:${slide.pageWidth&&slide.pageHeight?slide.pageWidth/slide.pageHeight:16/9}" inert aria-hidden="true">${content}</div>`;
  }
  mobileSlidePreviews() {
    return `<div class="mobile-slide-previews" aria-label="Páginas do slide">${this.visibleItems().map(({item,index},position) =>
      `<div class="mobile-slide-preview">
        <button type="button" data-studio-action="select-slide" data-index="${index}" aria-current="${index===this.index?'page':'false'}" aria-label="${esc(item.title || 'Slide '+(position+1))}">${this.slideThumbnail(item)}<span class="mobile-slide-number">${position+1}</span></button>
      </div>`).join('')}${this.groups.canEdit?button('add-slide','+', 'studio-btn','aria-label="Adicionar slide" title="Adicionar slide"'):''}</div>`;
  }
  itemToolbar(type, i, total, plain = false) {
    const position=this.draft.activityBlocks?this.visibleItems().findIndex(v=>v.index===i):i,count=this.draft.activityBlocks?this.visibleItems().length:total;
    const loading=type==='slide'&&this.tab==='slides'&&this.slideLoading.current?.lesson===this.draft&&this.slideLoading.current.index===i;
    return `<div class="item-toolbar"><div class="item-identity" ${loading?'data-slide-loading="true" aria-busy="true"':''}><span class="item-number">${type === 'slide' ? 'SLIDE' : 'PERGUNTA'} ${String(position + 1).padStart(2, '0')}</span><span class="save-state ${this.dirty ? 'unsaved' : ''}" role="status">${this.groups.live ? esc(this.groups.live.status) : esc(this.saveStateText())}</span>${loading?'<span class="slide-info-loading" role="status" aria-live="polite"><span class="slide-info-loading-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>Carregando slide…</span></span>':''}</div>${!plain&&type==='slide'&&!this.draft.slides[i]?.game&&!this.draft.slides[i]?.poll&&(this.visualMode||this.draft.slides[i].kind==='canvas')?`<div class="item-tools">${this.designer.toolbarMarkup()}</div>`:''}</div>`;
  }
  slideEditor() {
    const s = this.draft.slides[this.index];
    if (s.kind === 'canvas') return this.itemToolbar('slide',this.index,this.draft.slides.length)+this.designer.markup(true,false);
    if (s.kind === 'document') return this.documentEditor(s);
    return `${this.itemToolbar('slide', this.index, this.draft.slides.length)}<div class="editor-field"><label for="slide-kind">Formato do slide</label><select id="slide-kind" data-scope="slide" data-field="kind">${[['text', 'Texto e ideias'], ['image', 'Imagem e explicação'], ['model', 'Modelo 3D interativo']].map(([v, label]) => `<option value="${v}" ${s.kind === v ? 'selected' : ''}>${label}</option>`).join('')}</select></div>
      ${field('Título do slide', 'title', s.title, 'slide', { attributes: 'maxlength="200"' })}${field('Etiqueta', 'tag', s.tag, 'slide', { attributes: 'maxlength="160" placeholder="Ex.: O ponto de partida"' })}${field('Introdução', 'intro', s.intro, 'slide', { textarea: true })}${field('Ideias principais', 'points', s.points.join('\n'), 'slide', { textarea: true, hint: 'Uma ideia por linha. Até 12 tópicos.' })}
      ${s.kind === 'model' ? `<div class="editor-field"><label for="slide-model">Modelo para explorar</label><select id="slide-model" data-scope="slide" data-field="model">${modelOptionsMarkup(s.model, { customLabel: s.customModel?.name || 'Meu modelo enviado' })}</select><small>Use um dos ${BUILTIN_MODELS.length} modelos da biblioteca ou envie um modelo próprio.</small>${button('upload-native-model', '↑ Enviar modelo GLB / GLTF / OBJ', 'quiet')}${button('online-library-model', '⤓ Biblioteca online', 'quiet')}<input type="file" id="native-model-files" accept=".glb,.gltf,.obj,.mtl,.bin,.png,.jpg,.jpeg,.webp,.gif,.ktx2" multiple hidden>${s.customModel ? `<small>${esc(s.customModel.name)}</small>` : ''}<small>GLB é mais prático. Em OBJ/GLTF, selecione também MTL, BIN e texturas. Até 15 MB no total. A biblioteca online baixa modelos gratuitos de NASA e Kenney (CC0).</small><div class="native-model-preview"></div></div>` : ''}
      ${s.kind === 'image' ? `<div class="image-editor">${field('Link da imagem', 'image', s.image.startsWith('data:') ? '' : s.image, 'slide', { type: 'url', attributes: 'placeholder="https://..."', hint: s.image.startsWith('data:') ? 'Imagem incorporada ao arquivo da aula.' : 'Use um link HTTPS ou carregue uma imagem abaixo.' })}<label class="upload-image" for="slide-image-file">↑ Carregar imagem do computador</label><input id="slide-image-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden>${field('Descrição da imagem', 'imageAlt', s.imageAlt, 'slide', { attributes: 'maxlength="500"', hint: 'Descreva o que a turma deve observar. Também ajuda quem usa leitor de tela.' })}${s.image || s.assetId ? button('clear-image', 'Remover imagem', 'link') : ''}</div>` : ''}
      ${field('Destaque', 'callout', s.callout, 'slide', { textarea: true })}${s.comparison ? button('clear-comparison', 'Remover comparação HDD × SSD deste slide', 'link') : ''}<details class="editor-details" ${s.prompt ? 'open' : ''}><summary>↗ Pergunta para discutir com a turma</summary>${field('Pergunta de discussão', 'prompt', s.prompt, 'slide', { textarea: true })}${field('Explicação da discussão', 'answer', s.answer, 'slide', { textarea: true })}</details><details class="editor-details"><summary>▤ Roteiro do apresentador</summary>${field('Notas só para o professor', 'note', s.note, 'slide', { textarea: true, hint: 'As notas não são enviadas aos celulares dos alunos.' })}</details>`;
  }
  quizEditor() {
    if (!this.visibleItems().length) return `<div class="editor-empty"><span>✦</span><h2>O aprendizado vira desafio.</h2><p>Crie perguntas com alternativas, tempo e dificuldade. O quiz é opcional: você também pode encerrar a aula sem ele.</p>${button('add-question', '+ Criar primeira pergunta', 'accent')}</div>`;
    const q = this.draft.questions[this.questionIndex];
    return quizEditorMarkup(q, difficulties, this.itemToolbar('question', this.questionIndex, this.draft.questions.length));
  }
  previewMarkup() {
    if(isGameType(this.currentBlock()?.type)&&this.draft.slides[this.index].game)return stageMiniMarkup(this.draft.slides[this.index]);
    if(this.currentBlock()?.type==='poll'){const p=this.draft.slides[this.index].poll;return `<div class="mini-slide"><span>ENQUETE</span><h3>${esc(p.text)}</h3><div class="mini-answers">${p.options.map((o,i)=>`<p><b>${'ABCD'[i]}</b>${esc(o)}</p>`).join('')}</div></div>`;}
    if (this.tab === 'quiz') {
      const q = this.draft.questions[this.questionIndex];
      return q ? `<div class="mini-slide"><span>✦ QUIZ · ${esc(q.seconds)} s</span><h3>${esc(q.text || 'Sua pergunta')}</h3><div class="mini-answers">${q.options.map((o, i) => `<p><b>${'ABCD'[i]}</b>${esc(o)}</p>`).join('')}</div></div>` : '<div class="mini-slide"><span>✦ SEU QUIZ</span><h3>A próxima descoberta começa com uma pergunta.</h3></div>';
    }
    const s = this.draft.slides[this.index];
    if (s.kind === 'canvas' || s.kind === 'model') return `<div class="mini-canvas-preview" aria-label="Prévia do slide">${canvasMarkup(this.miniSlide(s),{interactive:false})}</div>`;
    if (s.kind === 'document') return `<div class="mini-slide mini-imported"><span>${esc(s.sourceType.toUpperCase())} · ${esc(s.title)}</span>${assetImage(s)}</div>`;
    let media = '';
    try { if (s.kind === 'image' && (s.image || s.assetId)) media = assetImage(s); } catch { media = '<p>Adicione uma imagem válida.</p>'; }
    return `<div class="mini-slide"><span>${esc(s.tag || 'SUA AULA')}</span><h3>${esc(s.title || 'Título do slide')}</h3>${media}${s.kind === 'model' ? `<div class="mini-model">◇<small>${s.model === 'custom' ? esc(s.customModel?.name || 'Envie seu modelo') : esc(modelShortName(s.model))}</small></div>` : ''}<p>${esc(s.intro)}</p><ul>${s.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>${s.prompt ? `<blockquote>${esc(s.prompt)}</blockquote>` : ''}</div>`;
  }
  // O diálogo novo (busca, link, colar) vive em cover-picker.js; aqui só salvamos o resultado.
  async openCoverDialog(lesson, cloud = null) {
    if(!lesson)return;
    try{
      const {pickLessonCover}=await import('./cover-picker.js');
      const thumbnail=await pickLessonCover({current:lesson.thumbnail||'',query:lesson.title||'',toast:this.callbacks.toast});
      if(thumbnail===null)return;
      this.dialog={type:'cover',id:lesson.id,cloud,form:{thumbnail}};
      await this.action('confirm-cover',{dataset:{}});
      this.callbacks.toast(thumbnail?'Capa atualizada.':'Capa removida.');
    }catch(error){this.dialog=null;this.callbacks.toast(error.message||'Não foi possível trocar a capa.');}
  }
  async chooseLessonCover(file) {
    const dialog=this.dialog;
    if(!file||!dialog?.form)return;
    const thumbnail=await cropLessonCover(file);
    if(this.dialog!==dialog||!thumbnail)return;
    dialog.form.thumbnail=thumbnail;
    this.callbacks.render();
  }
  dialogMarkup() {
    if (!this.dialog) return '';
    if (this.dialog.type === 'new-slide') {
      const { theme, deckTheme, category = 'all' } = this.dialog;
      const items = category === 'all' ? slideTemplates : slideTemplates.filter(item => item.id === 'basic' || item.category === category);
      const nativeThemes = templateThemeChoices.filter(item => item.group !== 'open-source' && item.id !== deckTheme);
      const ossThemes = templateThemeChoices.filter(item => item.group === 'open-source' && item.id !== deckTheme);
      return `<div class="modal-backdrop"><section class="studio-dialog template-picker-dialog" role="dialog" aria-modal="true" aria-labelledby="slide-template-title">
        <header class="tpl-head"><div><h2 id="slide-template-title">Novo slide</h2><p>Escolha um layout editável ou comece pelo slide básico do site.</p></div>${button('cancel-dialog', '×', 'quiet tpl-close', 'aria-label="Fechar"')}</header>
        <div class="tpl-toolbar">
          <div class="tpl-cats" role="tablist" aria-label="Categorias de layouts">${slideTemplateCategories.map(cat => `<button type="button" class="tpl-cat ${category === cat.id ? 'active' : ''}" role="tab" aria-selected="${category === cat.id}" data-studio-action="slide-template-category" data-category="${cat.id}">${esc(cat.label)}</button>`).join('')}</div>
          <label class="tpl-theme-select"><span>Visual</span><select data-template-theme aria-label="Tema dos slides"><option value="${esc(deckTheme)}" ${theme === deckTheme ? 'selected' : ''}>Tema da aula atual</option><optgroup label="Storage Lab">${nativeThemes.map(item => `<option value="${esc(item.id)}" ${theme === item.id ? 'selected' : ''}>${esc(item.label)}</option>`).join('')}</optgroup><optgroup label="Open Source (CC0 / MIT)">${ossThemes.map(item => `<option value="${esc(item.id)}" ${theme === item.id ? 'selected' : ''}>${esc(item.label)}</option>`).join('')}</optgroup></select></label>
        </div>
        <div class="tpl-grid">${items.map(tpl => `<button type="button" class="tpl-card ${tpl.id === 'basic' ? 'is-basic' : ''}" data-studio-action="pick-slide-template" data-template="${esc(tpl.id)}"><span class="tpl-thumb">${canvasMarkup(presentationSlide(previewSlideForTemplate(tpl.id, theme)), { interactive: false })}</span><span class="tpl-info"><strong>${esc(tpl.name)}${tpl.badge ? `<em>${esc(tpl.badge)}</em>` : ''}</strong><small>${esc(tpl.description)}</small></span></button>`).join('')}</div>
        <footer class="tpl-foot">${button('cancel-dialog', 'Cancelar', 'quiet')}</footer>
      </section></div>`;
    }
    if(['new','cover'].includes(this.dialog.type)){
      const creating=this.dialog.type==='new',form=this.dialog.form;
      const chosenDeck=form.template||'basic';
      const deckFilter=this.dialog.deckFilter||'all';
      const filteredDecks=deckFilter==='all'?deckTemplates:deckTemplates.filter(deck=>deck.id==='basic'||deck.source===deckFilter);
      const visibleDecks=filteredDecks.slice(0,12);
      const deckPicker=creating?`<section class="deck-tpl-section"><header class="deck-tpl-bar"><span class="deck-tpl-label">Ponto de partida</span><nav class="deck-tpl-filters" role="tablist" aria-label="Filtrar catálogo">${[['all','Destaques'],['native','Storage Lab'],['open-source','Comunidade']].map(([id,label])=>`<button type="button" class="deck-tpl-filter ${deckFilter===id?'active':''}" role="tab" aria-selected="${deckFilter===id}" data-studio-action="new-deck-filter" data-filter="${id}">${label}</button>`).join('')}</nav>${button('open-templates',`Explorar catálogo (${deckTemplates.length}) ↗`,'link deck-gallery-link')}</header><div class="deck-tpl-grid">${visibleDecks.map(deck=>`<button type="button" class="deck-tpl-card ${chosenDeck===deck.id?'active':''}" aria-pressed="${chosenDeck===deck.id}" data-studio-action="select-deck-template" data-template="${esc(deck.id)}"><span class="tpl-thumb">${canvasMarkup(presentationSlide(previewSlideForDeck(deck.id)),{interactive:false})}</span><span class="deck-tpl-meta"><strong>${esc(deck.name)}</strong><small>${deck.slidesCount} ${deck.slidesCount===1?'slide':'slides'}${deck.credit?' · '+esc(deck.credit.license):''}</small></span></button>`).join('')}</div></section>`:'';
      return `<div class="modal-backdrop"><section class="studio-dialog project-dialog ${creating?'has-templates':''}" role="dialog" aria-modal="true" aria-labelledby="project-title">
        <header class="project-dialog-head">
          <div><h2 id="project-title">${creating?'Nova apresentação':'Trocar capa'}</h2>${creating?'<p>Defina um título e escolha começar em branco ou a partir do catálogo.</p>':''}</div>
          ${button('cancel-dialog','×','quiet tpl-close','aria-label="Fechar"')}
        </header>
        <section class="project-dialog-body">
          <section class="project-dialog-fields">
            ${creating?projectFields(form):'<label class="lesson-cover-input">'+studioIcon('upload')+' Escolher capa<input type="file" data-lesson-cover-file accept="image/png,image/jpeg,image/webp,image/gif" hidden></label>'}
            ${form.thumbnail?`<div class="project-cover-preview-row"><img class="lesson-cover-preview" src="${esc(form.thumbnail)}" alt="Prévia da capa">${button('clear-cover','Remover capa','link')}</div>`:''}
          </section>
          ${deckPicker}
        </section>
        <footer class="project-dialog-foot">${button('cancel-dialog','Cancelar','quiet')}${button(creating?'confirm-new':'confirm-cover',creating?'Criar apresentação':'Salvar capa','accent')}</footer>
      </section></div>`;
    }
    if(this.dialog.type==='leave'){
      return `<div class="modal-backdrop"><section class="studio-dialog leave-dialog" role="alertdialog" aria-modal="true" aria-labelledby="studio-dialog-title"><h2 id="studio-dialog-title">Sair sem salvar?</h2><p>Esta aula tem alterações que ainda não foram salvas. Quer mesmo sair?</p><div>${button('cancel-dialog','Continuar editando','quiet')}${button('leave-discard','Sair sem salvar','danger')}${button('leave-save','Salvar e sair','accent')}</div></section></div>`;
    }
    if(this.dialog.type==='cloud-delete'){
      if(this.dialog.uid!==this.account.user?.id)return '';
      return `<div class="modal-backdrop"><section class="studio-dialog" role="dialog" aria-modal="true" aria-labelledby="studio-dialog-title"><h2 id="studio-dialog-title">Excluir da nuvem?</h2><p>“${esc(this.dialog.item.title)}” será removida da sua conta. Cópias no dispositivo continuam disponíveis.</p><div>${button('cancel-dialog','Cancelar','quiet')}${button('cloud-delete','Excluir da nuvem','danger')}</div></section></div>`;
    }
    const l = this.dialog.type === 'rename-draft' ? this.draft : this.library.lessons.find(l => l.id === this.dialog.id);
    if (!l) return '';
    const deleting = this.dialog.type === 'delete';
    if (!deleting && !this.dialog.form) this.dialog.form = { title: l.title, description: l.description || '' };
    return `<div class="modal-backdrop"><section class="studio-dialog" role="dialog" aria-modal="true" aria-labelledby="studio-dialog-title"><h2 id="studio-dialog-title">${deleting ? 'Excluir esta aula?' : 'Renomear aula'}</h2><p>${deleting ? `“${esc(l.title)}” será removida deste navegador. Você pode exportar um JSON antes de excluir.` : 'Título e descrição da aula.'}</p>${!deleting ? '<label for="rename-lesson">Título da aula</label><input id="rename-lesson" maxlength="140" value="' + esc(this.dialog.form.title) + '"><label for="rename-description">Descrição</label><textarea id="rename-description" maxlength="500">' + esc(this.dialog.form.description) + '</textarea>' : ''}<div>${button('cancel-dialog', 'Cancelar', 'quiet')}${button(deleting ? 'confirm-delete' : 'confirm-rename', deleting ? 'Excluir aula' : 'Salvar alterações', deleting ? 'danger' : 'accent')}</div></section></div>`;
  }
  change(input) {
    if (this.receivingRemote || !this.root.contains(input)) return;
    if (this.dialog?.type === 'new-slide' && input.matches('[data-template-theme]')) { this.dialog.theme = input.value; this.callbacks.render(); return; }
    if (this.dialog?.form && ['rename-lesson', 'rename-description'].includes(input.id)) { this.dialog.form[input.id === 'rename-lesson' ? 'title' : 'description'] = input.value; return; }
    if (this.view !== 'editor') return;
    if (input.matches('[data-poll-enabled]')) {
      this.draft.slides[this.index].poll = input.checked ? { text: 'O que você acha desta ideia?', options: ['Concordo', 'Ainda tenho dúvidas'] } : null;
      this.markDirty(); this.callbacks.render(); this.root.querySelector('.slide-activities').open = true; return;
    }
    if (input.dataset.pollField) {
      const poll = this.draft.slides[this.index].poll;
      if (poll) { poll[input.dataset.pollField] = input.dataset.pollField === 'options' ? input.value.split('\n').slice(0,4) : input.value; this.markDirty(); }
      return;
    }
    if(input.dataset.gameSetting){this.draft.gameSettings||={};this.draft.gameSettings[input.dataset.gameSetting]=input.type==='checkbox'?input.checked:input.type==='range'?Number(input.value):input.value;this.markDirty();return;}
    if (!input.dataset.scope) return;
    const scope = input.dataset.scope, key = input.dataset.field;
    const item = scope === 'lesson' ? this.draft : scope === 'slide' ? this.draft.slides[this.index] : this.draft.questions[this.questionIndex];
    if (input.type === 'radio' && !input.checked) return;
    if (key === 'optionCount') {
      const count = Number(input.value);
      item.options = Array.from({ length: count }, (_, i) => item.options[i] ?? 'Alternativa ' + 'ABCD'[i]);
      item.correct = Math.min(item.correct, count - 1);
    } else if (input.dataset.option !== undefined) item.options[Number(input.dataset.option)] = input.value;
    else item[key] = key === 'points' ? input.value.split('\n').filter(p => p.trim()).slice(0, 12) : ['seconds', 'correct'].includes(key) ? Number(input.value) : input.value;
    if (key === 'difficulty') item.base = difficulties[item.difficulty];
    if (key === 'image') delete item.assetId;
    this.markDirty();
    if (key === 'kind' || key === 'optionCount' || key === 'model') this.callbacks.render();
    else {
      const preview = document.querySelector('#editor-mini-preview');
      if (preview) { preview.innerHTML = this.previewMarkup(); fillAssetImages(preview); this.mountMiniPreview(); }
      const label = document.querySelector('[data-current-label]');
      if (label && scope !== 'lesson') label.textContent = (this.tab === 'slides' ? item.title : item.text) || 'Sem título';
      if (key === 'difficulty') document.querySelector('#difficulty-points').textContent = 'Até ' + item.base.toLocaleString('pt-BR') + ' pontos';
    }
  }
  miniSlide(slide){const preview=canvasFromSlide(slide);return slide.kind==='canvas'?preview:{...preview,elements:preview.elements.map((element,i)=>({...element,id:'mini-preview-'+i}))};}
  mountMiniPreview(){const root=this.root.querySelector('#editor-mini-preview .mini-canvas-preview');const slide=this.draft?.slides?.[this.index];if(root&&slide&&root.getClientRects().length)this.miniModels.mount(root,this.miniSlide(slide));else this.miniModels.mount(null,null);}
  // Texto único do estado de salvamento: evita piscar "Alterações não salvas"
  // durante um salvamento em andamento (local, nuvem ou automático).
  saveStateText() {
    if (this.saving || this.cloudBusy) return 'Salvando…';
    if (this.dirty) return this.autoSaveEnabled() ? 'Salvando automaticamente…' : 'Alterações não salvas';
    return 'Salvo';
  }
  markDirty() {
    this.dirty = true; this.paintSaveButton(); this.groups?.live?.schedule(); this.scheduleEditorRecovery();
    const status = document.querySelector('.save-state');
    if (status) { const label = this.saveStateText(); status.textContent = label; status.classList.toggle('unsaved', label !== 'Salvo' && label !== 'Salvo automaticamente'); }
    if (this.autoSaveEnabled()) this.scheduleAutoSave();
  }
  save() {
    if (!this.draft) return;
    if (this.groups?.live) { this.groups.live.schedule(); return; }
    // Persiste sem trocar a referência do draft: substituir por um clone
    // descolava o editor visual do objeto vivo e fazia edições feitas logo
    // após um salvamento automático desaparecerem no re-render.
    if(!this.library.isCurrent())throw Error('A biblioteca mudou em outra aba. Baixe suas alterações em JSON antes de recarregar a página.');
    this.draft.updatedAt = Date.now();
    this.library.save(this.draft);
    this.dirty = false;
    this.sharing.queueSync(this.draft);
  }
  beginInlineTitleEdit() {
    if(!this.draft||!this.groups.canEdit||this.titleEditing)return;
    this.titleEditing=true;
    this.titleEditOriginal=this.draft.title||'';
    this.callbacks.render();
    const input=this.root.querySelector('[data-editor-title-input]');
    input?.focus({preventScroll:true});
    input?.select();
  }
  finishInlineTitleEdit(commit,input,restoreFocus=false) {
    if(!this.titleEditing)return;
    const original=this.titleEditOriginal||this.draft?.title||'';
    const next=(input?.value??original).trim().slice(0,140);
    this.titleEditing=false;
    this.titleEditOriginal='';
    if(commit&&next&&next!==this.draft.title){this.draft.title=next;this.markDirty();}
    else if(commit&&!next&&this.draft)this.draft.title=original;
    const title=this.root.querySelector('.editor-title-trigger');
    const field=this.root.querySelector('[data-editor-title-input]');
    if(title&&field){title.textContent=this.draft?.title||original;title.hidden=false;field.hidden=true;}
    if(restoreFocus)title?.focus({preventScroll:true});
  }
  open(id, navigate = true, source = null) {
    this.slideLoading.cancel();
    this.initialSlideLoad=true;
    this.cloudSession=null;
    clearTimeout(this.editorRecoveryTimer);this.editorRecoveryTimer=0;this.editorRecoveryEnabled=false;
    this.ai.closeEditSession();
    clearTimeout(this.autoSaveTimer);
    this.autoSaveTimer = 0;
    this.autoSaveCloudPending = false;
    this.saving = false;
    this.scrollEditorTop = true;
    this.draft = clone(source || this.library.lessons.find(l => l.id === id));
    this.blockId=''; this.index = 0; this.questionIndex = 0; this.tab = 'slides'; this.visualMode = true; this.designer.selected = ''; this.dirty = false; this.titleEditing=false; this.titleEditOriginal=''; this.view = 'editor';
    if (navigate) this.writeRoute();
  }
  requestPresentationFullscreen() {
    if(!document.fullscreenElement)document.documentElement.requestFullscreen?.().catch(()=>this.callbacks.toast('Use Tela cheia na barra da apresentação.'));
  }
  async launch(lesson, preview, fullscreen = !preview, startIndex, fromEditor = false) {
    if (this.launching) return;
    if(fullscreen)this.requestPresentationFullscreen();
    this.launching = true; this.callbacks.render();
    try {
      if (this.groups.live) await this.groups.live.persist();
      const validated = validateLesson(await hydrateLesson(lesson));
      this.nativeViewer?.dispose(); this.nativeViewer = null; this.designer.models.mount(null, null);
      await (preview ? this.callbacks.preview(validated,{startIndex}) : this.callbacks.present(validated,startIndex,fromEditor));
    }
    finally { this.launching = false; this.callbacks.render(); }
  }
  async exportVisual(lesson,format){
    for(const menu of this.root.querySelectorAll('details.editor-more,details.lesson-menu'))menu.open=false;
    const name=format.toUpperCase(),dialog=document.createElement('dialog');
    dialog.className='export-dialog export-stage';dialog.dataset.format=format;dialog.setAttribute('aria-labelledby','export-stage-title');
    dialog.innerHTML=`<div class="export-art" aria-hidden="true"><span class="export-glow"></span><i class="export-card"></i><i class="export-card"></i><i class="export-card"></i><svg class="export-ring" viewBox="0 0 120 120"><circle cx="60" cy="60" r="52"/><circle class="export-ring-value" cx="60" cy="60" r="52" pathLength="100"/></svg><div class="export-core"><strong data-export-percent>0%</strong><span>${name}</span></div><svg class="export-check" viewBox="0 0 48 48"><path d="M12 25l9 9 16-19"/></svg>${'<b class="export-spark"></b>'.repeat(6)}</div>
      <h2 id="export-stage-title">Montando seu ${name}</h2><p role="status" data-export-status>Preparando os slides…</p>
      <div class="export-bar"><span data-export-bar></span></div><p class="export-tip">Pode levar alguns segundos em aulas com muitas imagens ou modelos 3D.</p><button type="button">Cancelar</button>`;
    document.body.append(dialog);dialog.showModal();
    let cancelled=false,finished=false;
    const status=dialog.querySelector('[data-export-status]'),percent=dialog.querySelector('[data-export-percent]');
    const progress=value=>{const p=Math.max(0,Math.min(100,Math.round(value)));dialog.style.setProperty('--export-progress',String(p));percent.textContent=p+'%';};
    dialog.querySelector('button').onclick=()=>{cancelled=true;status.textContent='Cancelando…';};
    dialog.addEventListener('cancel',e=>{e.preventDefault();if(!finished)cancelled=true;});
    try{
      const {exportSlides}=await import('./export-slides.js');
      await exportSlides(lesson,format,(done,total)=>{if(cancelled)throw new DOMException('Cancelado','AbortError');status.textContent='Slide '+done+' de '+total;progress(total?done/total*96:0);});
      finished=true;progress(100);dialog.dataset.done='true';dialog.querySelector('h2').textContent=name+' pronto!';status.textContent='O download já começou.';dialog.querySelector('button').hidden=true;
      await new Promise(resolve=>setTimeout(resolve,1100));
      this.callbacks.toast('Arquivo '+name+' exportado.');
    }catch(error){if(error.name!=='AbortError')this.callbacks.toast(error.message||'Não foi possível exportar.');}
    finally{dialog.close();dialog.remove();}
  }
  async download(lesson) {
    const content = validateLesson(await hydrateLesson(lesson, true), { draft: true });
    const url = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = (content.title || 'aula').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 80) + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async importFile(file) {
    if (!file) return;
    if (file.size > MAX_LESSON_BYTES * 2) throw Error('O arquivo é grande demais. Use uma aula de até 48 MB.');
    let input;
    try { input = JSON.parse(await file.text()); } catch { throw Error('Não foi possível ler o JSON. Escolha um arquivo exportado pela plataforma.'); }
    const parsed = validateLesson(input, { draft: true });
    if ([parsed.quizAudio,parsed.lobbyAudio,parsed.questionAudio, ...parsed.slides.flatMap(s => [s.audio,...(s.elements||[]).map(e=>e.audio)])].some(a => a?.assetId && !a.data)) throw Error('Este JSON não contém todas as músicas. Exporte novamente a aula no navegador original.');
    if (parsed.slides.some(s => (s.assetId && !s.image) || (s.customModel?.assetId && !s.customModel.data) || s.elements?.some(e => (e.assetId && !e.image) || (e.customModel?.assetId && !e.customModel.data)))) throw Error('Este JSON não contém todas as imagens. Exporte novamente a aula no navegador original.');
    const archived = await archiveImportedPages(parsed);
    let lesson;
    try { lesson = this.library.import(archived.lesson); }
    catch (error) { await removePageAssets(archived.ids).catch(() => {}); throw error; }
    this.open(lesson.id); this.callbacks.render(); this.callbacks.toast('Aula importada. Uma nova cópia foi criada na biblioteca.');
  }
  async uploadImage(file) {
    if (!file) return;
    const draft = this.draft, slide = draft.slides[this.index];
    file = await optimizeImage(file);
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type) || file.size > 1_400_000) throw Error('Escolha PNG, JPEG, WebP ou GIF de até 1,4 MB.');
    const result = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(Error('Não foi possível carregar a imagem.')); reader.readAsDataURL(file); });
    if (this.draft !== draft || !draft.slides.includes(slide)) return;
    slide.image = imageURL(result); delete slide.assetId; this.markDirty(); this.callbacks.render();
  }
  sharePresentation() { this.sharing.show(); }
  afterRender() {
    if(this.view!=='editor'||(this.ai.open&&!this.root.querySelector('.storage-ai-inspector')))this.ai.closeEditSession();
    if (this.scrollEditorTop && this.view === 'editor') { this.scrollEditorTop = false; window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); }
    this.account.afterRender();
    this.remote.paint();
    this.ai.mountCreate();
    const cloudVisible=this.view==='library';
    if(cloudVisible&&this.account.user&&!this.cloudBusy&&!this.cloudRefreshing&&(!this.cloudLoaded||!this.cloudWasVisible))queueMicrotask(()=>{if(this.view==='library'&&this.account.user&&!this.cloudBusy&&!this.cloudRefreshing)this.cloudAction('cloud-refresh',{}, {silent:true,reuseRecent:true});});
    this.cloudWasVisible=cloudVisible;
    this.editorMusic.mountPanel();
    if(this.groups.live&&!this.groups.canEdit){
      for(const node of this.root.querySelectorAll('.designer-workspace,.editor-field,.quiz-options-editor,.slide-activities'))node.inert=true;
      for(const node of this.root.querySelectorAll('.designer-toolbar > :not(.mobile-toolbar-route)'))node.inert=true;
    }
    this.groups.afterRender();this.groups.live?.trackPosition();
    if(this.initialSlideLoad&&this.view==='editor'){
      this.initialSlideLoad=false;
      const lesson=this.draft,index=this.index;
      queueMicrotask(()=>{if(this.view==='editor'&&this.draft===lesson&&this.index===index)this.slideLoading.select(index,{force:true}).catch(error=>this.callbacks.toast(error.message));});
    }
    this.sharing.mount();
    this.showcase.mount();
    if (this.view === 'templates') this.templateStore.mount(this.root);
    else this.templateStore.unmount();
    fillAssetAudio(this.root);
    for (const preview of this.root.querySelectorAll('[data-audio-preview]')) {
      const track = this.audioTarget(preview.dataset.audioPreview);
      if (!track) continue;
      applyAudioPlayback(preview, track);
      if (!preview.dataset.slowedWired) {
        preview.dataset.slowedWired = '1';
        const sync = () => {
          const latest = this.audioTarget(preview.dataset.audioPreview);
          if (latest) applyAudioPlayback(preview, latest);
        };
        preview.addEventListener('play', sync);
        preview.addEventListener('loadedmetadata', sync);
      }
    }
    fillAssetImages(this.root);
    this.watchCloudCovers();
    if(this.dialog?.type==='new'){
      this.root.querySelector('#rename-lesson').value=this.dialog.form.title;
      this.root.querySelector('#rename-description').value=this.dialog.form.description;
    }
    if (this.view === 'editor' && this.tab === 'slides') this.designer.afterRender(); else if (!stageCache()?.node) this.designer.models.mount(null, null); // palco em cache: modelos 3D ficam vivos para reanexo
    this.mountMiniPreview();
    if(this.view==='editor')this.modelThumbnails.mount(this.root,this.draft?.slides);
    this.stages.afterRender();
    this.designer.simulations.mountStatic(this.root);
    const slot = this.root.querySelector('.native-model-preview');
    if (slot) {
      this.nativeViewer ||= new HardwareViewer(); slot.append(this.nativeViewer.el);
      const slide = this.draft.slides[this.index];
      this.nativeViewer.setCameraKey(modelCameraKey({ type: 'model', model: slide.model, customModel: slide.customModel }));
      if (slide.model === 'custom' && slide.customModel) this.nativeViewer.setCustomModel(slide.customModel);
      else this.nativeViewer.setModel(slide.model === 'custom' ? 'ssd' : slide.model, false);
      requestAnimationFrame(() => this.nativeViewer?.resize());
    } else if (this.nativeViewer) { this.nativeViewer.dispose(); this.nativeViewer = null; }
  }
  documentEditor(slide) {
    return `${this.itemToolbar('slide', this.index, this.draft.slides.length)}
      <div class="imported-notice"><span>${esc((slide.sourceType || 'ARQUIVO').toUpperCase())} IMPORTADO</span><p>A página preserva o visual do arquivo. Você pode reordenar, duplicar ou excluir páginas e acrescentar slides, perguntas e notas. Para editar o desenho original, altere o arquivo e importe novamente.</p>${slide.sourceType === 'pptx' ? '<p>Revise a prévia: animações e vídeos não são importados, e fontes ou elementos complexos podem mudar. Para maior fidelidade, exporte o PowerPoint como PDF.</p>' : ''}</div>
      ${field('Título do slide', 'title', slide.title, 'slide', { attributes: 'maxlength="200"' })}
      <div class="imported-page-preview">${assetImage(slide)}</div>
      ${field('Pergunta de discussão', 'prompt', slide.prompt, 'slide', { textarea: true })}
      ${field('Explicação da discussão', 'answer', slide.answer, 'slide', { textarea: true })}
      ${field('Notas só para o professor', 'note', slide.note, 'slide', { textarea: true })}`;
  }
  importMarkup() {
    if (!this.importDialog) return '';
    const job = this.importing;
    const externalShortcuts = !job ? `<section class="import-external-box" aria-label="Sites oficiais com modelos gratuitos">
      <div class="import-external-head"><strong>Precisa de um modelo pronto grátis?</strong><small>Baixe o arquivo <code>.pptx</code> na página oficial de um destes sites e importe acima para editar no Storage Lab:</small></div>
      <div class="import-external-grid">${externalTemplateSites.slice(0, 4).map(site => `<a class="import-ext-link" href="${esc(site.url)}" target="_blank" rel="noopener noreferrer"><span class="import-ext-name">${esc(site.name)}${studioIcon('external')}</span><small>${esc(site.category)}</small></a>`).join('')}</div>
      <div class="import-external-alt">${button('open-templates-from-import', studioIcon('templates') + ` Explorar catálogo de modelos (${deckTemplates.length}) →`, 'link')}</div>
    </section>` : '';
    return `<div class="modal-backdrop"><section class="studio-dialog import-dialog" role="dialog" aria-modal="true" aria-labelledby="import-title"><h2 id="import-title">Traga seus slides</h2><p>Importe um PDF ou PowerPoint (.pptx). Cada página vira um slide para apresentar em tela cheia e acompanhar pelo celular.</p>${job ? `<div class="import-status"><strong>${esc(job.name)}</strong><p id="import-read-status" role="status">Abrindo o arquivo…</p><progress id="import-progress" max="1" aria-label="Progresso da importação"></progress></div>` : `${button('choose-slides', '↑ Escolher PDF ou PPTX', 'accent import-choose')}<p class="import-limits">Até 25 MB e 80 páginas. O arquivo é processado neste navegador.</p>`}${externalShortcuts}
      ${this.importError ? `<p class="studio-warning" role="alert">${esc(this.importError)}</p>` : ''}<div>${button('cancel-import', job ? 'Cancelar importação' : 'Fechar', 'quiet')}</div></section></div>`;
  }
  async importSlideFile(file) {
    if (!file || this.importing) return;
    const controller = new AbortController();
    const loading = importLoading(controller);
    this.importing = { controller, name: file.name }; this.importDialog = true; this.importError = '';
    this.callbacks.render();
    let ids = [], committed = false;
    try {
      const { importSlides } = await import('./import-slides.js');
      const lesson = await importSlides(file, { signal: controller.signal, progress: (done, total) => {
        loading.progress(done,total);
        const status = document.querySelector('#import-read-status'), progress = document.querySelector('#import-progress');
        if (status) status.textContent = total ? 'Preparando slide ' + Math.min(done + 1, total) + ' de ' + total : 'Abrindo o arquivo…';
        if (progress && total) { progress.max = total; progress.value = done; }
      } });
      controller.signal.throwIfAborted();
      const archived = await archiveImportedPages(validateLesson(lesson));
      ids = archived.ids; controller.signal.throwIfAborted();
      const saved = this.library.save(archived.lesson); committed = true;
      this.open(saved.id); this.importDialog = false;loading.complete();
      this.callbacks.toast(saved.slides.length + ' slides importados. Confira a prévia antes de apresentar.');
    } catch (error) {
      if (controller.signal.aborted||error.name==='AbortError') { this.importDialog = false; this.callbacks.toast('Importação cancelada.'); }
      else { this.importError = error.message || 'Não foi possível importar o arquivo. Tente exportá-lo como PDF.'; }
    } finally {
      if (!committed) await removePageAssets(ids).catch(() => {});
      this.importing = null; this.callbacks.render();loading.close();
    }
  }
  async uploadNativeModel(files) {
    const slide = this.draft.slides[this.index], model = await importModelFiles(files);
    if (!model || this.draft.slides[this.index] !== slide) return;
    slide.model = 'custom'; slide.customModel = model; this.markDirty(); this.callbacks.render();
  }
  openOnlineModelLibrary() {
    const slide = this.draft.slides[this.index];
    if (!slide) return;
    openOnlineLibrary({
      onModel: model => {
        if (!model || !this.draft.slides.includes(slide)) return;
        slide.model = 'custom'; slide.customModel = model; this.markDirty(); this.callbacks.render();
      }
    });
  }
  async action(action, target) {
    if (action === 'restart-tour') { document.dispatchEvent(new CustomEvent('start-tour')); return; }
    if (action === 'mobile-actions' || action === 'close-mobile-actions') {
      const toggle = this.root.querySelector('.mobile-editor-actions');
      const open = action === 'mobile-actions' && toggle.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded', String(open));
      if (open) {
        this.designer.closeMobileInspector();
        this.root.querySelector('.mobile-actions-heading button')?.focus();
      } else {
        toggle.focus();
      }
      return;
    }
    if(action==='open-navigation'){const drawer=this.root.querySelector('#studio-navigation');if(drawer&&!drawer.open){target.setAttribute('aria-expanded','true');drawer.addEventListener('close',()=>target.setAttribute('aria-expanded','false'),{once:true});drawer.showModal();const externalClose=drawer.querySelector('.fc-drawer-close');(externalClose?.getClientRects().length?externalClose:drawer.querySelector('[data-studio-action="close-navigation"]'))?.focus();}return;}
    if(action==='close-navigation'){target.closest('dialog')?.close();return;}
    if(this.view==='editor'&&this.groups.live&&!this.groups.canEdit&&!['library','select-slide','select-question','tab-slides','tab-quiz','toggle-visual','list-activities','preview-draft','present-draft','share-presentation','export-draft','stage-ai-assist'].includes(action)){this.callbacks.toast('Sua permissão permite '+(this.groups.role==='commenter'?'comentar':'visualizar')+' esta aula.');return;}
    if(action==='edit-title'){this.beginInlineTitleEdit();return;}
    if (this.importing && action !== 'cancel-import') return;
    if (action === 'cloud-open' && this.account.user)
      return this.groups.openLibraryCard(target, () => this.cloudAction(action, target));
    if (action.startsWith('cloud-')) { await this.cloudAction(action, target); return; }
    const id = target.dataset.id;
    const lookup = () => this.library.lessons.find(l => l.id === id);
    if (['library', 'join', 'shared', 'storage-ai', 'templates', 'review', 'flashcards'].includes(action)) {
      // Sair com mudanças pendentes pede confirmação em vez de decidir sozinho.
      if (this.view==='editor'&&this.dirty&&!this.groups.live&&this.groups.canEdit&&!this.leaveDecided) {
        this.dialog={type:'leave',target:action};this.callbacks.render();return;
      }
      this.leaveDecided=false;
      if (this.groups.live) await this.groups.stop({showProgress:true});
      if (this.dirty) this.save();
      if(action==='storage-ai'&&this.view!=='storage-ai')this.ai.freshPending=true;
      if (action === 'templates') { this.dialog = null; this.importDialog = false; this.templateStore.openCatalog(); }
      this.slideLoading.cancel();this.cloudSession=null;this.view = action; this.writeRoute(); this.callbacks.render();
      if(action==='shared'&&this.account.user){await this.groups.refresh();if(this.view==='shared')this.callbacks.render();}
      return;
    }
    if (action === 'review-open') { this.reviewCloudLesson=null;this.reviewId=id;this.reviewIndex=0;this.reviewChoice=null;this.callbacks.render();return; }
    if (action === 'review-back') { this.reviewCloudLesson=null;this.reviewId='';this.callbacks.render();return; }
    if (action === 'review-cloud-list' || action === 'review-cloud-open') {
      if(!this.account.user){this.account.show('login');return;}
      const uid=this.account.user.id,item=this.reviewCloudItems?.[Number(target.dataset.reviewIndex)];this.reviewBusy=true;this.reviewMessage='';this.callbacks.render();
      try {
        if(action==='review-cloud-list'){const list=await listCloudLessons(this.account.client);if(this.account.user?.id!==uid)return;this.reviewCloudItems=list;this.reviewMessage=list.length?'Selecione uma aula.':'Nenhuma aula salva na conta.';}
        else {if(!item)throw Error('Atualize a lista de aulas.');const lesson=validateLesson(await readCloudLesson(this.account.client,item.path),{draft:true});if(this.account.user?.id!==uid)return;if(!reviewQuestions(lesson).length)throw Error('Esta aula não tem questões completas para revisar.');this.reviewCloudLesson=lesson;this.reviewId='';this.reviewIndex=0;this.reviewChoice=null;}
      }catch(error){if(this.account.user?.id===uid)this.reviewMessage=error.message||'Não foi possível carregar a aula.';}finally{this.reviewBusy=false;this.callbacks.render();}return;
    }
    if (['review-answer','review-prev','review-next','review-retry'].includes(action)) {
      const lesson=this.reviewCloudLesson||this.library.lessons.find(l=>l.id===this.reviewId), questions=lesson?reviewQuestions(lesson):[];
      if(action==='review-answer'&&this.reviewChoice==null){const n=Number(target.dataset.choice);if(Number.isInteger(n)&&n>=0&&n<questions[this.reviewIndex]?.options.length)this.reviewChoice=n;}
      if(action==='review-prev'||action==='review-next'){this.reviewIndex=Math.max(0,Math.min(questions.length-1,(this.reviewIndex||0)+(action==='review-next'?1:-1)));this.reviewChoice=null;}
      if(action==='review-retry')this.reviewChoice=null;
      this.callbacks.render();return;
    }
    if(action==='recover-slide'||action==='undo-recover-slide'){
      const slide=this.draft?.slides[this.index];
      if(this.tab!=='slides'||this.currentBlock()?.type!=='slides'||!slide)return;
      if(action==='recover-slide'&&slide.game&&!slide.recoveredGame){slide.recoveredGame=slide.game;delete slide.game;delete slide.keepMixedGame;this.visualMode=true;this.designer.selected='';this.markDirty();this.callbacks.toast('Slide restaurado. Salve a aula para manter a correção.');}
      else if(action==='undo-recover-slide'&&!slide.game&&slide.recoveredGame){slide.game=slide.recoveredGame;delete slide.recoveredGame;slide.keepMixedGame=true;this.markDirty();this.callbacks.toast('A atividade foi restaurada.');}
      this.callbacks.render();return;
    }
    if(action==='list-activities'){this.activityOrder.list();return;}
    if(action==='add-activity'){this.activityOrder.open();return;}
    if(action==='export-png'){await this.exportVisual({...this.draft,slides:[this.draft.slides[this.index]]},'png');return;}
    if(action==='export-pdf'||action==='export-pptx'){await this.exportVisual(id?lookup():this.draft,action.slice(7));return;}
    if (action === 'share-presentation') { await this.sharePresentation(); return; }
    if (action === 'upload-slides') { this.importDialog = true; this.importError = ''; }
    else if (action === 'open-templates' || action === 'open-templates-from-import') {
      this.dialog = null;
      this.importDialog = false;
      this.templateStore.openCatalog();
      this.view = 'templates';
      this.writeRoute('templates', null, false);
      window.scrollTo?.({ top: 0, behavior: 'instant' });
    }
    else if (action === 'use-deck-template') {
      const lesson = this.library.save(await createDeckFromTemplate(target.dataset.template || 'basic'));
      this.dialog = null;
      this.open(lesson.id);
      this.callbacks.toast('Modelo pronto aberto no editor.');
    }
    else if (action === 'download-deck-pptx') {
      const sample = await createDeckFromTemplate(target.dataset.template || 'basic');
      await this.exportVisual(sample, 'pptx');
      return;
    }
    else if (action === 'choose-slides') { document.querySelector('#import-slides-file').click(); return; }
    else if (action === 'cancel-import') {
      if (this.importing) this.importing.controller.abort();
      else this.importDialog = false;
    }
    else if(action==='new')this.dialog={type:'new',deckFilter:'all',form:{title:'',description:'',thumbnail:'',template:'basic'}};
    else if(action==='new-deck-filter'&&this.dialog?.type==='new'){this.dialog.deckFilter=target.dataset.filter||'all';}
    else if(action==='select-deck-template'&&this.dialog?.type==='new'){this.dialog.form.template=target.dataset.template||'basic';}
    else if(action==='slide-template-category'&&this.dialog?.type==='new-slide'){this.dialog.category=target.dataset.category||'all';}
    else if(action==='pick-slide-template'&&this.dialog?.type==='new-slide'){
      const list=this.draft.slides;
      if(list.length>=80)throw Error('Você chegou ao limite de 80 slides.');
      let item=createSlideFromTemplate(target.dataset.template||'basic',{themeId:this.dialog.theme});
      if(this.groups.live)item=canvasFromSlide(item);
      const next=list.length;
      list.splice(next,0,item); this.index=next;
      if(this.draft.activityBlocks){const block=this.currentBlock();if(block)block.items.push(item.id);this.draft.activityBlocks=normalizeBlocks(this.draft.activityBlocks,this.draft);}
      this.dialog=null;
      this.markDirty();
    }
    else if(action==='confirm-new'){
      const form=this.dialog?.form,title=form?.title.trim();
      if(!title){this.root.querySelector('#rename-lesson').reportValidity();return;}
      const l=this.library.save(await createDeckFromTemplate(form.template||'basic',{title,description:form.description,thumbnail:form.thumbnail}));
      this.dialog=null;this.open(l.id);
    }
    else if(action==='cover')this.openCoverDialog(lookup());
    else if(action==='clear-cover')this.dialog.form.thumbnail='';
    else if(action==='confirm-cover'){
      const cloud=this.dialog?.cloud;
      if(cloud){
        if(cloud.uid!==this.account.user?.id)throw Error('A conta mudou. Tente novamente.');
        const content=validateLesson(await readCloudLesson(this.account.client,cloud.path),{draft:true});
        if(this.dialog.form.thumbnail)content.thumbnail=this.dialog.form.thumbnail;else delete content.thumbnail;
        const {thumbnailFor}=await import('./cover-render.js');
        const cover=await thumbnailFor(content).catch(()=>'');
        if(cloud.uid!==this.account.user?.id)return;
        await saveCloudLesson(this.account.client,content,cover);
        this.dialog=null;await this.refreshCloud(true);return;
      }
      const lesson=this.library.lessons.find(l=>l.id===this.dialog?.id);
      if(!lesson)return;
      const saved=this.library.save({...lesson,thumbnail:this.dialog.form.thumbnail});
      this.dialog=null;
      this.callbacks.render();
      if(this.hasCloudCopy(saved)&&this.account.user){
        const uid=this.account.user.id,{thumbnailFor}=await import('./cover-render.js');
        const cloud=this.cloudFor(saved),link=this.cloudLinks[uid]?.[saved.id];
        const path=cloud?.path||link?.path;
        if(!path)return;
        const content=validateLesson(await readCloudLesson(this.account.client,path),{draft:true});
        if(saved.thumbnail)content.thumbnail=saved.thumbnail;else delete content.thumbnail;
        const cover=await thumbnailFor(content).catch(()=>'');
        if(this.account.user?.id!==uid)return;
        const result=await saveCloudLesson(this.account.client,content,cover);
        if(this.account.user?.id!==uid)return;
        if(!link||lesson.updatedAt<=link.savedAt)this.linkCloud(saved.id,result.path);
        await this.cloudAction('cloud-refresh',{});
        this.callbacks.toast(result.coverSynced===false?'Capa salva. A miniatura na nuvem aguarda a atualização do Worker.':'Capa atualizada na nuvem.');
      }
      return;
    }
    else if (action === 'rename-draft') this.dialog = { type: 'rename-draft', id: this.draft.id };
    else if (action === 'remove-audio') { const scope = target.dataset.audioScope; const owner=this.audioOwner(scope);if(owner)owner[this.audioField(scope)]=null;
      const slide=this.draft.slides[this.index];if(scope.startsWith('element:')&&slide.audio?.trigger===scope)slide.audio=null;
      this.markDirty(); }
    else if (action === 'toggle-visual') { this.visualMode = !this.visualMode; this.designer.interacting = ''; }
    else if (action === 'upload-native-model') { this.root.querySelector('#native-model-files').click(); return; }
    else if (action === 'online-library-model') { this.openOnlineModelLibrary(); return; }
    else if (action === 'stage-ai-assist') { this.stages.aiAssist(); return; }
    else if (action === 'restore-demo') { const l = this.library.restoreDemo(); this.open(l.id); }
    else if (action === 'edit') {
      await this.groups.openLibraryCard(target, async () => {
        if (!await this.groups.openForLesson(id)) this.open(id);
      });
    }
    else if (action === 'save') { await this.saveEditor(); return; }
    else if (action === 'duplicate') { this.library.duplicate(id); this.callbacks.toast('Cópia adicionada à biblioteca.'); }
    else if (action === 'rename' || action === 'delete') this.dialog = { type: action, id };
    else if (action === 'cancel-dialog') this.dialog = null;
    else if (action === 'leave-save' || action === 'leave-discard') {
      const destination=this.dialog?.target||'library';
      this.dialog=null;
      if(action==='leave-discard')this.dirty=false;
      this.leaveDecided=true;
      await this.action(destination,target);
      if(action==='leave-save')this.callbacks.toast('Aula salva neste dispositivo.');
      return;
    }
    else if (action === 'confirm-delete') {
      const deleted = this.library.lessons.find(l => l.id === this.dialog.id);
      this.library.remove(this.dialog.id); this.dialog = null;
      const retained = new Set(this.library.lessons.flatMap(l => lessonAssetIds(l)));
      await removePageAssets(lessonAssetIds(deleted).filter(id => !retained.has(id))).catch(() => {});
    }
    else if (action === 'confirm-rename') {
      const name = document.querySelector('#rename-lesson').value.trim();
      if (!name) throw Error('Digite o novo nome da aula.');
      const description = this.root.querySelector('#rename-description').value.trim();
      if (this.dialog.type === 'rename-draft') { this.draft.title = name; this.draft.description = description; this.markDirty(); }
      else { const l = this.library.lessons.find(l => l.id === this.dialog.id); this.library.save({ ...l, title: name, description }); }
      this.dialog = null;
    }
    else if (action === 'import') { document.querySelector('#import-lesson-file').click(); return; }
    else if (action === 'export') { await this.download(lookup()); return; }
    else if (action === 'export-draft') { await this.download(this.draft); return; }
    else if (['preview', 'present'].includes(action)) {
      const shared=this.groups.documents.find(row=>this.groups.lessonIds.get(row.id)===id);
      if(shared){
        if(action==='present')this.requestPresentationFullscreen();
        await this.groups.open(shared);
        await this.launch(this.draft,action==='preview',false);
      }else await this.launch(lookup(),action==='preview');
      return;
    }
    else if (['preview-draft', 'present-draft'].includes(action)) { this.save(); await this.launch(this.draft, action === 'preview-draft', action === 'present-draft', this.tab==='slides'?this.index:undefined, action==='present-draft'); return; }
    else if (action.startsWith('tab-')) { this.selectBlock(target.dataset.block||activityBlocks(this.draft).find(b=>(b.type==='quiz'?'quiz':'slides')===action.slice(4))?.id); this.writeRoute(); }
    else if (action === 'select-slide') { await this.slideLoading.select(Number(target.dataset.index)); return; }
    else if (action === 'select-question') this.questionIndex = Number(target.dataset.index);
    else if (action === 'clear-comparison') { this.draft.slides[this.index].comparison = false; this.markDirty(); }
    else if (action === 'clear-image') { this.draft.slides[this.index].image = ''; delete this.draft.slides[this.index].assetId; this.markDirty(); }
    else {
      const isSlide = action.includes('slide'), list = isSlide ? this.draft.slides : this.draft.questions, indexKey = isSlide ? 'index' : 'questionIndex', i = this[indexKey];
      if (action === 'add-slide' && !isLiveStage(this.currentBlock()?.type)) {
        if (list.length >= 80) throw Error('Você chegou ao limite de 80 slides.');
        const deckTheme = detectDeckTheme(list, list[this.index]);
        this.dialog = { type: 'new-slide', theme: deckTheme, deckTheme, category: 'all' };
      } else if (action.startsWith('add-') || action.startsWith('duplicate-')) {
        if (list.length >= (isSlide ? 80 : 50)) throw Error('Você chegou ao limite de ' + (isSlide ? '80 slides.' : '50 perguntas.'));
        let item = action.startsWith('add-') ? (isSlide ? newSlide() : newQuestion()) : { ...clone(list[i]), id: createUuid() };
        if(isSlide&&this.currentBlock()?.type==='poll')item.poll||={text:'Qual é a sua opinião?',options:['Concordo','Ainda tenho dúvidas']};if(isSlide&&isGameType(this.currentBlock()?.type)&&action.startsWith('add-')){item.game=defaultGame(this.currentBlock().type);item.title=gameNames[item.game.type];}
        if (isSlide && this.groups.live) item = canvasFromSlide(item);
        const next = action.startsWith('add-') ? list.length : i + 1;
        list.splice(next, 0, item); this[indexKey] = next;if(this.draft.activityBlocks){const block=this.currentBlock();if(block)block.items.push(item.id);}
        if(this.draft.activityBlocks){this.draft.activityBlocks=normalizeBlocks(this.draft.activityBlocks,this.draft);const visible=this.visibleItems();if(visible.length&&!visible.some(({index})=>index===this[indexKey]))this[indexKey]=visible[0].index;}
        this.markDirty();
      } else if (action.startsWith('delete-')) {
        if (isSlide && (list.length === 1||this.draft.activityBlocks&&this.visibleItems().length===1)) throw Error('Mantenha pelo menos um slide na aula.');
        list.splice(i, 1); this[indexKey] = Math.max(0, Math.min(i, list.length - 1));
        if(this.draft.activityBlocks){this.draft.activityBlocks=normalizeBlocks(this.draft.activityBlocks,this.draft);const visible=this.visibleItems();if(visible.length&&!visible.some(({index})=>index===this[indexKey]))this[indexKey]=visible[0].index;}
        this.markDirty();
      } else if (action.startsWith('move-')) {
        const visible=this.visibleItems().map(v=>v.index),at=visible.indexOf(i),next=visible[at+(action.endsWith('up')?-1:1)]??-1;
        if (next < 0 || next >= list.length) return;
        [list[i], list[next]] = [list[next], list[i]]; this[indexKey] = next;
        if(this.draft.activityBlocks){this.draft.activityBlocks=normalizeBlocks(this.draft.activityBlocks,this.draft);const visible2=this.visibleItems();if(visible2.length&&!visible2.some(({index})=>index===this[indexKey]))this[indexKey]=visible2[0].index;}
        this.markDirty();
      } else return;
    }
    if (this.view === 'editor') this.writeRoute(this.view, this.draft.id, true);
    this.callbacks.render();
    if (this.dialog) document.querySelector('#rename-lesson, .studio-dialog button')?.focus();
  }
}
