import { validCustomSim } from './custom-sim.js';
import { validVideo } from './video-embed.js';
import { createUuid } from './uuid.js';
import { shapeFields } from './shapes.js';
import { validateAudio } from './audio-data.js';
import { validateCustomModel } from './model-files.js';
import { isValidModelId } from './model-catalog.js';
import { openSlideThemes } from './open-slide-themes.js';
import { communitySlideThemes } from './open-community-themes.js';
import { studioSlideThemes } from './studio-slide-themes.js';
import { creativeSlideThemes } from './creative-slide-themes.js';
import { resolveSimulation } from './simulations.js';
export const canvasThemes = {
  midnight: { name: 'Noite violeta', background: '#171324', color: '#f1eaff', accent: '#baa4f4' },
  paper: { name: 'Papel', background: '#f8f6f0', color: '#202332', accent: '#654ca0' },
  sage: { name: 'Verde sálvia', background: '#153b37', color: '#e6fff4', accent: '#a7dfc9' },
  ocean: { name: 'Azul profundo', background: '#122d49', color: '#edf7ff', accent: '#8dcaf7' },
  ember: { name: 'Brasa', background: '#351823', color: '#fff3ec', accent: '#ffb98b' },
  iris: { name: 'Íris', background: '#f1eafa', color: '#312343', accent: '#633b91' },
  glacier: { name: 'Geleira', background: '#e8f4f7', color: '#152f3d', accent: '#136181' },
  sand: { name: 'Areia', background: '#fcf1d9', color: '#382e25', accent: '#8b4522' },
  cosmos: { name: 'Cosmos', background: '#11162f', color: '#f2f1ff', accent: '#b5b8ff' },
  citrus: { name: 'Cítrico', background: '#fff5db', color: '#382d24', accent: '#ae4c26' },
  lagoon: { name: 'Lagoa', background: '#092f3c', color: '#e9fffb', accent: '#83e2cc' },
  rose: { name: 'Rosa antigo', background: '#fff0ee', color: '#392732', accent: '#a23f67' },
  // Combinação pedida com frequência: azul com verde e rosa pastel. As cores
  // extras (tints) alimentam as formas de apoio, então as três aparecem no
  // slide sem prejudicar a leitura do título e do corpo.
  pastel: { name: 'Azul, verde e rosa pastel', background: '#f7fbff', end: '#fdf2f7', color: '#243244', accent: '#2a66c9',
    tints: ['#a8d5ff', '#a9e5c6', '#ffc3da'], heading: 'Segoe UI', body: 'Segoe UI' },
  'candy-cloud': {name:'Nuvem de algodão',background:'#fff4fa',color:'#503551',accent:'#b84786',end:'#f2ecff',tints:['#f5afd3','#b9c4f6','#f9d694']},
  'citrus-party': {name:'Festa cítrica',background:'#fff8e5',color:'#493328',accent:'#dc634a',end:'#fff0d2',tints:['#ffb89e','#f6da79','#b4d4b1']},
  'night-dream': {name:'Sonho noturno',background:'#262046',color:'#fff4fb',accent:'#f2a9d5',end:'#34305b',tints:['#d6a8e8','#89bde6','#f9d89d']},
  ...openSlideThemes,
  ...communitySlideThemes,
  ...studioSlideThemes,
  ...creativeSlideThemes
};
// Mistura duas cores hexadecimais. O editor só aceita #rrggbb, então toda
// transparência visual é feita calculando a cor final.
export function mixHex(from, to, ratio) {
  const parse = hex => [1, 3, 5].map(i => parseInt(String(hex).slice(i, i + 2), 16));
  const [a, b, c] = parse(from), [d, e, f] = parse(to);
  return '#' + [a + (d - a) * ratio, b + (e - b) * ratio, c + (f - c) * ratio]
    .map(value => Math.round(Math.max(0, Math.min(255, value))).toString(16).padStart(2, '0')).join('');
}
export const MAX_CANVAS_ELEMENTS = 120;
export function layoutPanelColor(background, accent) {
  return '#'+[1,3,5].map(offset=>{
    const base=parseInt(background.slice(offset,offset+2),16);
    const tint=parseInt(accent.slice(offset,offset+2),16);
    return Math.round(base*.88+tint*.12).toString(16).padStart(2,'0');
  }).join('');
}
export const creativeFramePrefix = 'creative-frame-';
export const creativeArtPrefix = 'creative-art-';
export const hasCreativeArtwork = slide => slide.elements.some(element =>
  element.id.startsWith(creativeArtPrefix) || element.id.startsWith(creativeFramePrefix));

export function applyCanvasTheme(slide, key) {
  if (!Object.hasOwn(canvasThemes, key)) return false;
  const theme = canvasThemes[key];
  slide.visualTheme = key;
  slide.background = theme.background;
  slide.backgroundFill = theme.end ? { mode: 'gradient', end: theme.end, angle: 135 } : undefined;
  let decorTint = 0;
  for (const element of slide.elements) {
    if (element.locked) continue;
    if (element.type === 'text') {
      const title = element.role === 'title';
      element.color = title ? theme.accent : theme.color;
      const font = title ? theme.heading : theme.body;
      if (font) element.fontFamily = font;
    }
    if (element.type === 'shape') {
      if (element.id.startsWith(creativeArtPrefix)) continue;
      if (element.id.startsWith(creativeFramePrefix)) {
        element.background = element.id.startsWith(creativeFramePrefix + 'line-') ? theme.accent : theme.background;
        element.borderColor = mixHex(theme.background, theme.accent, .26);
        continue;
      }
      const tints = Array.isArray(theme.tints) && theme.tints.length ? theme.tints : [theme.accent];
      // As formas de apoio da IA guardam a cor da paleta: as grandes ficam
      // pastel (misturadas ao fundo) e as linhas finas usam o destaque.
      if (element.id.startsWith('ai-decor-tint-')) {
        const tint = tints[decorTint++ % tints.length];
        const light = parseInt(theme.background.slice(1, 3), 16) > 150;
        element.background = mixHex(theme.background, tint, light ? .55 : .24);
      } else if (element.id.startsWith('ai-decor-accent-')) {
        element.background = theme.accent;
      } else element.background = element.id.startsWith('opf-decor-panel-')
        ? layoutPanelColor(theme.background, theme.accent) : theme.accent;
    }
  }
  return true;
}
export const colorValue = (v, fallback = '#f1eaff') => /^#[0-9a-f]{6}$/i.test(v) ? v : fallback;
export function normalizeBackground(fill) {
  if (fill?.mode==='solid') return {mode:'solid'};
  if (fill?.mode==='gradient') return {
    mode:'gradient', end:colorValue(fill.end,'#36648a'),
    angle:Math.max(0,Math.min(360,Number(fill.angle)||0))
  };
  return undefined;
}
export function slideBackground(slide) {
  const base=colorValue(slide.background,'#171324'), fill=normalizeBackground(slide.backgroundFill);
  return fill?.mode==='gradient'?`linear-gradient(${fill.angle}deg,${base},${fill.end})`:base;
}
const number = (v, fallback) => Number.isFinite(Number(v)) ? Number(v) : fallback;
export const imageZoomValue = value => Math.max(.001, number(value, 1));
export function newElement(type, overrides = {}) {
  return { id: createUuid(), type, simulation:'projectile', x: 8, y: 15, w: type === 'text' ? 65 : 42, h: type === 'text' ? 18 : 60,
    text: 'Escreva sua ideia', role: '', fontSize: 36,fontFamily:'Arial',italic:false,rotation:0,verticalAlign:'start',textPadding:[0,0,0,0], color: '#f1eaff', bold: false, align: 'left', background: '#b7a0e8', image: '', imageAlt: '', imageZoom:1,imageX:0,imageY:0, model: 'ssd', modelLabel: '', modelDescription: '', modelDetailsHidden:false, hidden:false, customModel: null, locked: false, ...overrides };
}
export function normalizeElements(elements, draft, validateImage) {
  if (!Array.isArray(elements) || elements.length > MAX_CANVAS_ELEMENTS) throw Error(`Um slide livre pode ter até ${MAX_CANVAS_ELEMENTS} elementos.`);
  if (elements.filter(e => e.type === 'model').length > 2) throw Error('Use até dois modelos 3D por slide para manter a aula fluida.');
  const ids = new Set();
  return elements.map(e => {
    if (!e || !['text', 'image', 'model', 'shape','simulation','video'].includes(e.type)) throw Error('O slide contém um elemento inválido.');
    const w = Math.max(.1, Math.min(1000, number(e.w, 40))), h = Math.max(.1, Math.min(1000, number(e.h, 20)));
    let id = typeof e.id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(e.id) ? e.id : createUuid();
    if (ids.has(id)) id = createUuid(); ids.add(id);
    const assetId = typeof e.assetId === 'string' && /^asset-[a-f0-9-]{36}$/.test(e.assetId) ? e.assetId : '';
    const image = validateImage(e.image), customModel = validateCustomModel(e.customModel, draft);
    if (!draft && e.type === 'image' && !image && !assetId) throw Error('Carregue a imagem do elemento antes de apresentar.');
    if (!draft && e.type === 'model' && e.model === 'custom' && !customModel) throw Error('Carregue o modelo 3D do elemento antes de apresentar.');
    const customSim = e.type === 'simulation' && e.simulation === 'custom' ? validCustomSim(e.customSim) : null;
    return { ...newElement(e.type), simulation: customSim ? 'custom' : resolveSimulation(e.simulation), ...(customSim ? { customSim } : {}), id, x: Math.max(-1000, Math.min(1000, number(e.x, 8))), y: Math.max(-1000, Math.min(1000, number(e.y, 15))), w, h,
      fontFamily:String(e.fontFamily||'Arial').replace(/["'<>;{}\\]/g,'').slice(0,100),italic:Boolean(e.italic),rotation:Math.max(-360,Math.min(360,number(e.rotation,0))),verticalAlign:e.verticalAlign==='center'?'center':e.verticalAlign==='end'?'end':'start',textPadding:Array.isArray(e.textPadding)&&e.textPadding.length===4?e.textPadding.map(n=>Math.max(0,Math.min(200,number(n,0)))):[0,0,0,0],text: String(e.text || '').slice(0, 6000), role: e.role === 'title' ? 'title' : '', fontSize: Math.max(1, Math.min(512, number(e.fontSize, 36))), color: colorValue(e.color), bold: Boolean(e.bold),
      align: ['left', 'center', 'right'].includes(e.align) ? e.align : 'left', background: colorValue(e.background, '#b7a0e8'), image, imageAlt: String(e.imageAlt || '').slice(0, 500),
      imageZoom: imageZoomValue(e.imageZoom), imageX: number(e.imageX, 0), imageY: number(e.imageY, 0),
      ...(e.type === 'image' ? {
        imageFit: ['cover', 'fill'].includes(e.imageFit) ? e.imageFit : 'contain',
        imageBackground: colorValue(e.imageBackground, 'transparent'),
        imageSource: String(e.imageSource || '').slice(0, 600),
        imageLicense: String(e.imageLicense || '').slice(0, 300),
        imageCredit: String(e.imageCredit || '').slice(0, 120)
      } : {}),
      ...(e.type === 'video' ? { video: validVideo(e.video) } : {}),
      ...(assetId ? { assetId } : {}), model: isValidModelId(e.model) ? e.model : 'ssd', customModel, modelLabel: typeof e.modelLabel === 'string' ? e.modelLabel.slice(0, 120) : '', modelDescription:typeof e.modelDescription==='string'?e.modelDescription.slice(0,500):'', modelDetailsHidden:Boolean(e.modelDetailsHidden), hidden:Boolean(e.hidden), ...(e.type==='shape'?shapeFields(e):{}), ...(e.audio?{audio:validateAudio(e.audio)}:{}), locked: Boolean(e.locked) };
  });
}
export function canvasFromSlide(slide) {
  if (slide.kind === 'canvas') return slide;
  const elements = [];
  if (slide.kind === 'document') elements.push(newElement('image', { id: 'document-page', x: 0, y: 0, w: 100, h: 100, image: slide.image, assetId: slide.assetId, imageAlt: slide.imageAlt, locked: true }));
  else {
    const media = ['image', 'model'].includes(slide.kind);
    elements.push(newElement('text', { role: 'title', text: slide.title, x: 7, y: 12, w: media ? 45 : 85, h: 22, fontSize: 56, bold: true }));
    elements.push(newElement('text', { text: [slide.intro, ...slide.points.map(p => '• ' + p), slide.callout].filter(Boolean).join('\n\n'), x: 7, y: 39, w: media ? 43 : 85, h: 49, fontSize: 27 }));
    if (media) elements.push(newElement(slide.kind, { x: 55, y: 14, w: 39, h: 72, image: slide.image, assetId: slide.assetId, imageAlt: slide.imageAlt, model: slide.model, customModel: slide.customModel }));
  }
  return { ...slide, kind: 'canvas', background: '#171324', elements, image: '', assetId: undefined, customModel: null };
}
