import { createUuid } from './uuid.js';
import {validateCustomFonts} from './custom-fonts.js';
import {normalizeBlocks,blockNames} from './activity-blocks.js';
import {validateGameSettings} from './game-settings.js';
import { slides, defaultQuestions } from './content.js';
import { motherboardSlides, motherboardQuestions } from './motherboard-demo.js';
import { compactLesson } from './assets.js';
import { validateCustomModel } from './model-files.js';
import { isValidModelId } from './model-catalog.js';
import { canvasThemes, colorValue, normalizeElements, normalizeBackground } from './canvas-data.js';
import { validateAudio } from './audio-data.js';
import { openLayouts } from './open-slide-layouts.js';
import { validateGame } from './stage-games.js';
import {isCatalogPhoto} from './catalog-photos.js';

export const LIBRARY_KEY = 'storage-lab-lessons-v1';
// Marca que a migração aditiva da aula “Desvendando a Placa-Mãe” já rodou neste
// navegador, para não recriar a aula se o usuário a excluir depois.
export const MOTHERBOARD_DEMO_MIGRATION_KEY = 'storage-lab-motherboard-demo-migration-v1';
export const MAX_LESSON_BYTES = 48 * 1024 * 1024;
export const difficulties = { 'Fácil': 1000, 'Média': 1500, 'Difícil': 2000 };
export const clone = value => JSON.parse(JSON.stringify(value));
// Soma perguntas de quiz + perguntas/rodadas em jogos ao vivo (Relâmpago, Sobrevivência, Corrida, Cabo de guerra).
export function totalQuestionCount(lesson) {
  let count = Array.isArray(lesson?.questions) ? lesson.questions.length : 0;
  for (const slide of lesson?.slides || []) {
    const g = slide?.game;
    if (!g) continue;
    if (Array.isArray(g.questions)) count += g.questions.length;
    else if (Array.isArray(g.rounds)) count += g.rounds.length;
  }
  return count;
}
const uid = () => createUuid();
const text = (value, max = 6000) => typeof value === 'string' ? value.slice(0, max) : '';

export function imageURL(value) {
  if (!value) return '';
  if (typeof value !== 'string' || value.length > 2_000_000) throw Error('Use uma imagem de até 1,4 MB.');
  if (isCatalogPhoto(value) || /^assets\/slidescarnival\/previews\/[a-z0-9-]+-\d{2}\.webp$/.test(value)) return value;
  if (/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=\r\n]+$/.test(value)) return value;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:') return url.href;
  } catch { /* mensagem abaixo */ }
  throw Error('A imagem precisa ser PNG, JPEG, WebP, GIF ou um link HTTPS.');
}

export function newSlide() {
  return { id: uid(), kind: 'text', mobileFocus:'auto', tag: 'Uma nova ideia', title: 'Novo slide', intro: '', points: [], callout: '', note: '', model: 'ssd', image: '', imageAlt: '', prompt: '', answer: '' };
}
export function validatePoll(poll, draft = false) {
  if (poll == null) return null;
  if (!Array.isArray(poll.options) || poll.options.length < 2 || poll.options.length > 4) throw Error('A enquete precisa de 2 a 4 opções.');
  const result = { text: text(poll.text, 500), options: poll.options.map(o => text(o, 200)) };
  if (!draft && (!result.text.trim() || result.options.some(o => !o.trim()))) throw Error('Preencha a pergunta e todas as opções da enquete.');
  return result;
}
export function newQuestion() {
  return { id: uid(), text: 'Nova pergunta', options: ['Alternativa A', 'Alternativa B', 'Alternativa C', 'Alternativa D'], correct: 0, difficulty: 'Fácil', base: 1000, seconds: 20, explanation: '' };
}
export function newLesson() {
  return { version: 1, id: uid(), title: 'Minha nova aula', description: '',gameSettings:validateGameSettings(),activityOrder:['slides','quiz'],lobbyAudio:null,questionAudio:null,quizAudio:null, updatedAt: Date.now(), slides: [newSlide()], questions: [] };
}
// Foto temporária do cartão, obtida de silvakyle/illit-fanpage (illit/pics/wall1.jpg).
export const MOTHERBOARD_DEMO_THUMBNAIL = './catalog-art/illit.webp';

export function motherboardDemoLesson() {
  return { version: 1, id: 'motherboard-demo', title: 'Desvendando a Placa-Mãe · ASRock G31M-GA', description: 'Um tour pela placa-mãe, dos encaixes ao caminho dos dados, com demonstração 3D interativa.', updatedAt: 0, gameSettings: validateGameSettings(), activityOrder: ['slides','quiz'], lobbyAudio: null, questionAudio: null, quizAudio: null, thumbnail: MOTHERBOARD_DEMO_THUMBNAIL,
    slides: motherboardSlides.map((slide) => ({ ...clone(slide) })),
    questions: motherboardQuestions.map((q, i) => ({ ...clone(q), id: 'motherboard-question-' + i })) };
}

export function demoLesson() {
  return { version: 1, id: 'hdd-ssd-demo', title: 'HDD e SSD: por dentro dos seus dados', description: 'Professor por um dia · Senai · Grupo 4 · 10–12 minutos', updatedAt: 0,gameSettings:validateGameSettings(),activityOrder:['slides','quiz'],lobbyAudio:null,questionAudio:null,quizAudio:null,
    slides: slides.map((slide, i) => ({ ...clone(slide), id: 'hardware-' + i, kind: 'model', mobileFocus:'auto', image: '', imageAlt: '' })),
    questions: defaultQuestions.map((q, i) => ({ ...clone(q), id: 'hardware-question-' + i })) };
}

// Versões antigas podiam anexar o flashcard padrão a um slide comum ao abrir
// uma etapa vazia. Só recuperamos automaticamente o caso inequívoco: cartão
// padrão vazio, slide visual real e pertencente apenas à etapa de slides.
// A atividade original fica guardada e não é descartada.
export function hasStrayEmptyFlashcard(slide, blocks) {
  if (!slide || slide.keepMixedGame || slide.recoveredGame || slide.poll || !Array.isArray(blocks)) return false;
  const owners = blocks.filter(b => Array.isArray(b?.items) && b.items.includes(slide.id));
  if (owners.length !== 1 || owners[0].type !== 'slides') return false;
  const g=slide.game;
  if (!g || g.type !== 'flashcards' || g.text !== 'Flashcards' || !Array.isArray(g.cards) || g.cards.length !== 1) return false;
  if (Object.keys(g).some(k => !['type','text','cards'].includes(k))) return false;
  const card=g.cards[0];
  if (!card || card.front !== '' || card.back !== '' || Object.keys(card).some(k => !['front','back'].includes(k))) return false;
  if (slide.title === 'Flashcards') return false;
  return slide.kind === 'canvas' ? Array.isArray(slide.elements) && slide.elements.length > 0
    : slide.kind === 'document' || slide.kind === 'image' ? Boolean(slide.image || slide.assetId)
    : slide.kind === 'text' ? Boolean(slide.intro?.trim() || slide.points?.some(p => typeof p === 'string' && p.trim()))
    : false;
}

export function validateLesson(input, { draft = false } = {}) {
  if (!input || typeof input !== 'object' || input.version !== 1) throw Error('Este arquivo não é uma aula no formato JSON da plataforma (versão 1).');
  if (JSON.stringify(input).length > MAX_LESSON_BYTES) throw Error('A aula excede o limite de 48 MB. Divida a apresentação.');
  if (!Array.isArray(input.slides) || input.slides.length < 1 || input.slides.length > 80) throw Error('A aula precisa ter de 1 a 80 slides.');
  if (!Array.isArray(input.questions) || input.questions.length > 50) throw Error('O quiz pode ter até 50 perguntas.');
  const title = text(input.title, 140);
  if (!draft && !title.trim()) throw Error('Dê um título para a aula.');
  const result = { version: 1, id: text(input.id, 100) || uid(), title, description: text(input.description, 500), updatedAt: Number(input.updatedAt) || 0, gameSettings:validateGameSettings(input.gameSettings), activityOrder:Array.isArray(input.activityOrder)&&input.activityOrder[0]==='quiz'?['quiz','slides']:['slides','quiz'], lobbyAudio:validateAudio(input.lobbyAudio),questionAudio:validateAudio(input.questionAudio), quizAudio: validateAudio(input.quizAudio) };
  if(typeof input.thumbnail==='string'&&input.thumbnail.length<65000&&/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(input.thumbnail))result.thumbnail=input.thumbnail;
  // Capas integradas do catálogo (ex.: placa-mae.webp) também valem — elas já
  // são servidas junto com o site e não incham a biblioteca salva.
  if(!result.thumbnail&&typeof input.thumbnail==='string'&&isCatalogPhoto(input.thumbnail))result.thumbnail=input.thumbnail;
  if(input.generatedByAI===true)result.generatedByAI=true;
  result.slides = input.slides.map((s, i) => {
    if (!s || !['text', 'image', 'model', 'document', 'canvas'].includes(s.kind)) throw Error('Tipo inválido no slide ' + (i + 1) + '.');
    const title = text(s.title, 200);
    if (!draft && !title.trim()) throw Error('Preencha o título do slide ' + (i + 1) + '.');
    const image = imageURL(s.image);
    const assetId = typeof s.assetId === 'string' && /^asset-[a-f0-9-]{36}$/.test(s.assetId) ? s.assetId : '';
    if (s.assetId && !assetId) throw Error('Referência de imagem inválida no slide ' + (i + 1) + '.');
    if (s.kind === 'document' && !image && !assetId) throw Error('A página importada ' + (i + 1) + ' está sem imagem.');
    if (!draft && s.kind === 'image' && !image) throw Error('Adicione a imagem do slide ' + (i + 1) + '.');
    if (!draft && s.kind === 'image' && !text(s.imageAlt, 500).trim()) throw Error('Descreva a imagem do slide ' + (i + 1) + ' para os alunos.');
    const customModel = validateCustomModel(s.customModel, draft);
    if (s.kind === 'model' && !isValidModelId(s.model)) throw Error('Escolha um modelo 3D válido no slide ' + (i + 1) + '.');
    if (!draft && s.kind === 'model' && s.model === 'custom' && !customModel) throw Error('Envie o modelo 3D do slide ' + (i + 1) + '.');
    const elements = s.kind === 'canvas' ? normalizeElements(s.elements, draft, imageURL) : [];
    const strayFlashcard = hasStrayEmptyFlashcard(s, input.activityBlocks);
    let game;
    try { game = s.game && !strayFlashcard ? validateGame(s.game, draft) : null; }
    catch (error) {
      const block = Array.isArray(input.activityBlocks) ? input.activityBlocks.find(b => b?.items?.includes(s.id)) : null;
      error.message += ` (slide ${i + 1}${block ? `, etapa ${blockNames[block.type] || block.type}` : ''}).`;
      error.lessonSlideId = s.id;
      throw error;
    }
    return { id: text(s.id, 100) || uid(), kind: s.kind, title, mobileFocus: s.mobileFocus==='text'||s.mobileFocus==='auto'||/^element:[a-zA-Z0-9_-]{1,100}$/.test(s.mobileFocus||'')?s.mobileFocus:'auto', audio: validateAudio(s.audio), tag: text(s.tag, 160), intro: text(s.intro), points: Array.isArray(s.points) ? s.points.slice(0, 12).map(p => text(p, 1000)) : [],
      importWarnings:Array.isArray(s.importWarnings)?s.importWarnings.slice(0,40).map(w=>text(w,240)):[],animations:Array.isArray(s.animations)?s.animations.slice(0,100).filter(a=>a&&typeof a.id==='string'&&['appear','fadeIn','fadeOut','floatIn','flyIn','flyOut','splitIn','wipeIn','zoomIn'].includes(a.effect)).map(a=>({id:text(a.id,100),group:Math.max(0,Math.min(100,Math.floor(Number(a.group)||0))),effect:a.effect,duration:Math.max(1,Math.min(30000,Number(a.duration)||500)),delay:Math.max(0,Math.min(120000,Number(a.delay)||0)),direction:text(a.direction,30),orientation:text(a.orientation,30)})):[],poll: validatePoll(s.poll, draft), ...(s.game && !strayFlashcard ? { game } : {}), ...(draft && (s.recoveredGame || strayFlashcard) ? { recoveredGame: validateGame(s.recoveredGame || s.game, true) } : {}), ...(s.keepMixedGame === true ? { keepMixedGame: true } : {}), interaction: ['teacher','sims','models'].includes(s.interaction) ? s.interaction : 'free', transition: ['slide', 'fade', 'zoom', 'rise', 'wipe', 'iris', 'split', 'flip', 'none'].includes(s.transition) ? s.transition : 'slide',
      callout: text(s.callout, 1000), note: text(s.note), prompt: text(s.prompt, 1000), answer: text(s.answer, 3000), comparison: Boolean(s.comparison), model: isValidModelId(s.model) ? s.model : 'ssd', customModel, image, imageAlt: text(s.imageAlt, 500), elements, visualTheme: typeof s.visualTheme==='string'&&Object.hasOwn(canvasThemes,s.visualTheme)?s.visualTheme:'', background: colorValue(s.background, '#171324'), backgroundFill:normalizeBackground(s.backgroundFill), layout:['title','split','spotlight'].includes(s.layout)||openLayouts.has(s.layout)?s.layout:'',
      ...(assetId ? { assetId } : {}), sourceType: ['pdf', 'pptx'].includes(s.sourceType) ? s.sourceType : '', pageWidth: Math.max(1, Math.min(8000, Number(s.pageWidth) || 1600)), pageHeight: Math.max(1, Math.min(8000, Number(s.pageHeight) || 900)) };
  });
  result.questions = input.questions.map((q, i) => {
    if (!q || !Array.isArray(q.options) || q.options.length < 2 || q.options.length > 4) throw Error('A pergunta ' + (i + 1) + ' precisa ter de 2 a 4 alternativas.');
    if (!Number.isInteger(q.correct) || q.correct < 0 || q.correct >= q.options.length) throw Error('Escolha a resposta correta da pergunta ' + (i + 1) + '.');
    if (!Object.hasOwn(difficulties, q.difficulty)) throw Error('Escolha a dificuldade da pergunta ' + (i + 1) + '.');
    const seconds = Number(q.seconds);
    if (!Number.isInteger(seconds) || seconds < 5 || seconds > 300) throw Error('O tempo da pergunta ' + (i + 1) + ' deve ser de 5 a 300 segundos.');
    const options = q.options.map(o => text(o, 500)), questionText = text(q.text, 1500);
    if (!draft && (!questionText.trim() || options.some(o => !o.trim()))) throw Error('Preencha a pergunta ' + (i + 1) + ' e todas as alternativas.');
    return { id: text(q.id, 100) || uid(), text: questionText, options, correct: q.correct, difficulty: q.difficulty, base: difficulties[q.difficulty], seconds, explanation: text(q.explanation, 3000) };
  });
  if(input.customFonts?.length)result.customFonts=validateCustomFonts(input.customFonts);
  if(input.activityBlocks!=null)result.activityBlocks=normalizeBlocks(input.activityBlocks,result);
  if (JSON.stringify(result).length > MAX_LESSON_BYTES) throw Error('A aula excede o limite de 48 MB.');
  return result;
}

export class LessonLibrary {
  constructor(storage = localStorage) {
    this.storage = storage;
    this.warning = '';
    const raw = storage.getItem(LIBRARY_KEY);
    this.storageSnapshot = raw;
    if (raw === null) {
      this.lessons = [demoLesson(), motherboardDemoLesson()];
      this.persist(this.lessons);
      // O seed já inclui a aula; marca a migração como feita.
      try { storage.setItem(MOTHERBOARD_DEMO_MIGRATION_KEY, '1'); } catch { /* sem quota */ }
    } else {
      try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) throw Error();
        this.lessons = parsed.map(lesson => validateLesson(lesson, { draft: true }));
        const oldDemo = this.lessons.findIndex(lesson => lesson.id === 'motherboard-demo' && lesson.updatedAt === 0 && !lesson.slides.some(slide => slide.id === 'mb-desafio' && slide.title === 'Desafio da turma'));
        if (oldDemo !== -1) {
          const upgraded = this.lessons.map((lesson, index) => index === oldDemo ? motherboardDemoLesson() : lesson);
          try { this.persist(upgraded); }
          catch { this.lessons = upgraded; }
        }
        // Migração aditiva: garante a aula de demonstração “Desvendando a
        // Placa-Mãe” ao lado da de HDD/SSD sem tocar em nada do usuário.
        let migrated = null;
        try { migrated = storage.getItem(MOTHERBOARD_DEMO_MIGRATION_KEY); } catch { migrated = 'unavailable'; }
        if (!migrated && !this.lessons.some(lesson => lesson?.id === 'motherboard-demo') && this.lessons.length > 0) {
          const upgraded = [...this.lessons.slice(0, 1), motherboardDemoLesson(), ...this.lessons.slice(1)];
          try { this.persist(upgraded); }
          catch { this.lessons = upgraded; }
        }
        // Capa provisória: quem já tinha a aula no navegador recebe a mesma
        // imagem da capa. Aditivo e só o campo — o resto (inclusive edições
        // feitas pelo usuário) fica intacto.
        const demoIndex = this.lessons.findIndex(lesson => lesson?.id === 'motherboard-demo');
        const previousCover = this.lessons[demoIndex]?.thumbnail;
        if (demoIndex >= 0 && (!previousCover || previousCover === './catalog-art/placa-mae.webp')) {
          const upgraded = [...this.lessons];
          upgraded[demoIndex] = { ...upgraded[demoIndex], thumbnail: MOTHERBOARD_DEMO_THUMBNAIL };
          try { this.persist(upgraded); } catch { this.lessons = upgraded; }
        }
        try { storage.setItem(MOTHERBOARD_DEMO_MIGRATION_KEY, '1'); } catch { /* sem quota: migra de novo depois, sem duplicar */ }
      } catch {
        this.lessons = [];
        this.warning = 'Não foi possível ler a biblioteca salva. Seus dados foram preservados; exporte ou recupere o armazenamento antes de substituí-los.';
      }
    }
  }
  persist(next) {
    if (this.warning) throw Error(this.warning);
    try { const raw=JSON.stringify(next);this.storage.setItem(LIBRARY_KEY, raw);this.storageSnapshot=raw; }
    catch { throw Error('O navegador não conseguiu salvar. Exporte sua aula em JSON para guardar uma cópia; tente reduzir as imagens ou liberar espaço.'); }
    this.lessons = next;
  }
  isCurrent() { try { return this.storage.getItem(LIBRARY_KEY) === this.storageSnapshot; } catch { return false; } }
  save(lesson) {
    const validated = compactLesson(validateLesson({ ...lesson, updatedAt: Date.now() }, { draft: true }));
    const next = this.lessons.filter(l => l.id !== validated.id);
    next.unshift(validated); this.persist(next);
    return clone(validated);
  }
  remove(id) { this.persist(this.lessons.filter(l => l.id !== id)); }
  duplicate(id) {
    const source = this.lessons.find(l => l.id === id);
    if (!source) throw Error('A aula não foi encontrada.');
    return this.save({ ...clone(source), id: uid(), title: source.title + ' (cópia)' });
  }
  import(input) { return this.save({ ...validateLesson(input, { draft: true }), id: uid() }); }
  restoreDemo() {
    const lesson = demoLesson(); lesson.id = uid();
    return this.save(lesson);
  }
}
