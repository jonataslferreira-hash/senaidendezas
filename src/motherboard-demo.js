// Aula de demonstração “Desvendando a Placa-Mãe” — baseada na atividade
// “LABORATÓRIO DE INVESTIGAÇÃO · DESVENDANDO A PLACA-MÃE” (SENAI, Turma 103581,
// 09/12/2026). Placa investigada pelo grupo: ASRock G31M-GA (LGA 775 · DDR2).
// É um deck em canvas com o modelo 3D da placa-mãe presente em TODOS os
// slides; em dois deles (a missão e a curiosidade) ele fica oculto de propósito.

const S = (id, type, o) => ({ id, type, ...o });
const text = (id, o) => S(id, 'text', o);
const shape = (id, o) => S(id, 'shape', o);
const model = (id, o) => S(id, 'model', { model: 'motherboard', modelLabel: 'Placa-mãe ASRock G31M-GA', ...o });
const base = (id, title, extra = {}) => ({
  id, kind: 'canvas', mobileFocus: 'auto', title,
  tag: '', intro: '', points: [], note: '', callout: '', prompt: '', answer: '',
  image: '', imageAlt: '', interaction: 'free',
  background: '#0d1b33', backgroundFill: { mode: 'gradient', end: '#1a1136', angle: 155 },
  ...extra,
});

const CREAM = '#f6f1ff', MUTED = '#bdb2d8', GOLD = '#ffd166', CYAN = '#8dcaf7',
  CARD = '#16233f', CARD_LINE = '#2c3f63', DIM = '#8f86b3';

export const motherboardSlides = [
  // 01 · CAPA — o modelo entra em cena como protagonista sobre um macro de PCB.
  base('mb-capa', 'Desvendando a Placa-Mãe', {
    transition: 'iris',
    elements: [
      { id: 'mb-capa-backdrop', type: 'image', image: './catalog-art/placa-mae.webp', imageAlt: 'Macro de uma placa-mãe com trilhas douradas e pontos de solda', imageFit: 'cover', x: 0, y: 0, w: 100, h: 100 },
      text('mb-capa-kicker', { text: 'L A B O R A T Ó R I O   D E   I N V E S T I G A Ç Ã O', x: 6, y: 13.5, w: 46, h: 6, fontSize: 15, bold: true, color: CYAN, fontFamily: 'Segoe UI' }),
      text('mb-capa-title', { role: 'title', text: 'Desvendando\na Placa-Mãe', x: 5.6, y: 19, w: 47, h: 40, fontSize: 76, bold: true, color: CREAM, fontFamily: 'Georgia', verticalAlign: 'middle' }),
      text('mb-capa-sub', { text: 'A missão do Grupo 4 com a ASRock G31M-GA: montar, identificar e ensinar a turma a entender como ela funciona.', x: 6, y: 58.5, w: 45, h: 12, fontSize: 16, color: MUTED, fontFamily: 'Segoe UI' }),
      shape('mb-capa-chip-1', { shapeType: 'rectangle', background: CARD, cornerRadius: 15, borderWidth: 1, borderColor: CARD_LINE, x: 6, y: 73.5, w: 12.4, h: 5.6 }),
      text('mb-capa-chip-1t', { text: 'TURMA 103581', x: 6, y: 73.5, w: 12.4, h: 5.6, fontSize: 13, bold: true, color: GOLD, align: 'center', verticalAlign: 'middle' }),
      shape('mb-capa-chip-2', { shapeType: 'rectangle', background: CARD, cornerRadius: 15, borderWidth: 1, borderColor: CARD_LINE, x: 20.1, y: 73.5, w: 9.4, h: 5.6 }),
      text('mb-capa-chip-2t', { text: 'GRUPO 4', x: 20.1, y: 73.5, w: 9.4, h: 5.6, fontSize: 13, bold: true, color: GOLD, align: 'center', verticalAlign: 'middle' }),
      shape('mb-capa-chip-3', { shapeType: 'rectangle', background: CARD, cornerRadius: 15, borderWidth: 1, borderColor: CARD_LINE, x: 31.2, y: 73.5, w: 13.4, h: 5.6 }),
      text('mb-capa-chip-3t', { text: '09 · 12 · 2026', x: 31.2, y: 73.5, w: 13.4, h: 5.6, fontSize: 13, bold: true, color: GOLD, align: 'center', verticalAlign: 'middle' }),
      shape('mb-capa-star', { shapeType: 'star', background: GOLD, borderWidth: 0, x: 47.5, y: 9.5, w: 4.6, h: 7.2, rotation: 12 }),
      shape('mb-capa-star-2', { shapeType: 'star', background: '#8dcaf7', borderWidth: 0, x: 44.5, y: 21, w: 2.2, h: 3.4, rotation: -8 }),
      model('mb-capa-model', { x: 53, y: 4, w: 43, h: 88, modelDetailsHidden: true }),
    ],
    animations: [
      { id: 'mb-capa-backdrop', group: 0, effect: 'fadeIn', duration: 1000, delay: 0 },
      { id: 'mb-capa-kicker', group: 0, effect: 'fadeIn', duration: 420, delay: 60 },
      { id: 'mb-capa-title', group: 0, effect: 'flyIn', direction: 'left', duration: 720, delay: 140 },
      { id: 'mb-capa-sub', group: 0, effect: 'fadeIn', duration: 520, delay: 380 },
      { id: 'mb-capa-model', group: 0, effect: 'zoomIn', duration: 850, delay: 220 },
      { id: 'mb-capa-chip-1', group: 0, effect: 'floatIn', direction: 'up', duration: 500, delay: 430 },
      { id: 'mb-capa-chip-2', group: 0, effect: 'floatIn', direction: 'up', duration: 500, delay: 520 },
      { id: 'mb-capa-chip-3', group: 0, effect: 'floatIn', direction: 'up', duration: 500, delay: 610 },
      { id: 'mb-capa-star', group: 0, effect: 'zoomIn', duration: 600, delay: 700 },
      { id: 'mb-capa-star-2', group: 0, effect: 'zoomIn', duration: 620, delay: 780 },
    ],
  }),

  // 02 · A MISSÃO — tipografia cinematográfica; o modelo fica oculto de propósito.
  base('mb-missao', 'A missão', {
    transition: 'fade',
    elements: [
      shape('mb-missao-ring', { shapeType: 'ellipse', background: '#120e28', borderWidth: 2, borderColor: '#33254f', x: 66, y: -18, w: 46, h: 62 }),
      shape('mb-missao-star', { shapeType: 'star', background: GOLD, x: 86, y: 12, w: 3.4, h: 5.4, rotation: -12 }),
      text('mb-missao-kicker', { text: 'C A P Í T U L O   0 1', x: 7, y: 12, w: 30, h: 5.5, fontSize: 14, bold: true, color: CYAN }),
      text('mb-missao-title', { role: 'title', text: 'Amanhã, vocês\nsão os professores.', x: 6.8, y: 19, w: 60, h: 30, fontSize: 62, bold: true, color: CREAM, fontFamily: 'Georgia', verticalAlign: 'middle' }),
      text('mb-missao-body', { text: 'Hoje a missão é investigar a placa recebida: reconhecer os componentes, descobrir para que servem e preparar uma mini aula de 8 a 10 minutos com a própria placa na mão.', x: 7, y: 51, w: 52, h: 14, fontSize: 16.5, color: MUTED }),
      text('mb-missao-1n', { text: '01', x: 7, y: 69, w: 4.4, h: 9, fontSize: 26, bold: true, color: GOLD, fontFamily: 'Georgia' }),
      text('mb-missao-1t', { text: 'INVESTIGAR a placa e registrar cada peça', x: 12, y: 69.6, w: 26, h: 8, fontSize: 13.5, color: CREAM, verticalAlign: 'middle' }),
      text('mb-missao-2n', { text: '02', x: 40.5, y: 69, w: 4.4, h: 9, fontSize: 26, bold: true, color: GOLD, fontFamily: 'Georgia' }),
      text('mb-missao-2t', { text: 'APRESENTAR identidade e tour pelos componentes', x: 45.5, y: 69.6, w: 26, h: 8, fontSize: 13.5, color: CREAM, verticalAlign: 'middle' }),
      text('mb-missao-3n', { text: '03', x: 74, y: 69, w: 4.4, h: 9, fontSize: 26, bold: true, color: GOLD, fontFamily: 'Georgia' }),
      text('mb-missao-3t', { text: 'ENSINAR a turma — e responder ao desafio', x: 79, y: 69.6, w: 16, h: 8, fontSize: 13.5, color: CREAM, verticalAlign: 'middle' }),
      model('mb-missao-model', { x: 74, y: 14, w: 34, h: 48, hidden: true, modelDetailsHidden: true }),
    ],
    animations: [
      { id: 'mb-missao-kicker', group: 0, effect: 'fadeIn', duration: 380, delay: 60 },
      { id: 'mb-missao-title', group: 0, effect: 'splitIn', orientation: 'horizontal', duration: 820, delay: 120 },
      { id: 'mb-missao-body', group: 0, effect: 'fadeIn', duration: 560, delay: 430 },
      { id: 'mb-missao-1t', group: 0, effect: 'floatIn', direction: 'up', duration: 480, delay: 560 },
      { id: 'mb-missao-2t', group: 0, effect: 'floatIn', direction: 'up', duration: 480, delay: 680 },
      { id: 'mb-missao-3t', group: 0, effect: 'floatIn', direction: 'up', duration: 480, delay: 800 },
    ],
  }),

  // 03 · ROTEIRO — trilha do dia com tempos da atividade.
  base('mb-roteiro', 'Roteiro de hoje', {
    transition: 'slide',
    elements: [
      text('mb-roteiro-kicker', { text: 'C A P Í T U L O   0 2', x: 6, y: 9, w: 30, h: 5.5, fontSize: 13, bold: true, color: CYAN }),
      text('mb-roteiro-title', { role: 'title', text: 'O roteiro de hoje', x: 5.8, y: 14, w: 44, h: 13, fontSize: 52, bold: true, color: CREAM, fontFamily: 'Georgia', verticalAlign: 'middle' }),
      text('mb-roteiro-sub', { text: 'Cinco etapas, um produto: uma placa identificada, um material visual e uma apresentação de 8 a 10 minutos.', x: 6, y: 28, w: 52, h: 7, fontSize: 14, color: MUTED }),
      ...[
        ['01', 'Investigação', 'Observar a placa: fabricante, modelo, socket, slots, conectores e bateria.', '15 min'],
        ['02', 'Pesquisa', 'Registrar a função de pelo menos 8 componentes.', '20 min'],
        ['03', 'Preparação', 'Desenho ou imagem identificada, explicações e a curiosidade.', '30 min'],
        ['04', 'Divisão', 'Dividir as falas e organizar a sequência da miniaula.', '15 min'],
        ['05', 'Ensaio', 'Treinar a apresentação usando a placa como apoio.', '10 min'],
      ].flatMap(([num, title, body, time], i) => [
        shape(`mb-roteiro-card-${i + 1}`, { shapeType: 'rectangle', background: CARD, borderWidth: 1, borderColor: CARD_LINE, cornerRadius: 16, x: 6 + i * 18.35, y: 40, w: 16.2, h: 33 }),
        text(`mb-roteiro-num-${i + 1}`, { text: num, x: 7.6 + i * 18.35, y: 42.5, w: 6, h: 8, fontSize: 26, bold: true, color: GOLD, fontFamily: 'Georgia' }),
        text(`mb-roteiro-time-${i + 1}`, { text: time, x: 12.6 + i * 18.35, y: 43.5, w: 8.4, h: 5.6, fontSize: 12.5, bold: true, color: CYAN, align: 'right', verticalAlign: 'middle' }),
        text(`mb-roteiro-t-${i + 1}`, { text: title, x: 7.6 + i * 18.35, y: 51.5, w: 13.4, h: 6, fontSize: 16.5, bold: true, color: CREAM }),
        text(`mb-roteiro-d-${i + 1}`, { text: body, x: 7.6 + i * 18.35, y: 57.2, w: 13.4, h: 14.5, fontSize: 10.5, color: MUTED }),
      ]),
      text('mb-roteiro-foot', { text: '✦  Produto final: a placa identificada + cartaz, folha ou slides + a apresentação.', x: 6, y: 79.5, w: 88, h: 6, fontSize: 13.5, bold: true, color: GOLD, align: 'center' }),
      model('mb-roteiro-model', { x: 79, y: 2.5, w: 19, h: 22, modelDetailsHidden: true }),
    ],
    animations: [
      { id: 'mb-roteiro-title', group: 0, effect: 'flyIn', direction: 'left', duration: 620, delay: 80 },
      { id: 'mb-roteiro-card-1', group: 0, effect: 'floatIn', direction: 'up', duration: 440, delay: 200 },
      { id: 'mb-roteiro-card-2', group: 0, effect: 'floatIn', direction: 'up', duration: 440, delay: 300 },
      { id: 'mb-roteiro-card-3', group: 0, effect: 'floatIn', direction: 'up', duration: 440, delay: 400 },
      { id: 'mb-roteiro-card-4', group: 0, effect: 'floatIn', direction: 'up', duration: 440, delay: 500 },
      { id: 'mb-roteiro-card-5', group: 0, effect: 'floatIn', direction: 'up', duration: 440, delay: 600 },
      { id: 'mb-roteiro-model', group: 0, effect: 'zoomIn', duration: 700, delay: 350 },
      { id: 'mb-roteiro-foot', group: 0, effect: 'fadeIn', duration: 450, delay: 750 },
    ],
    note: '15 min de investigação + 20 min de pesquisa + 30 min de preparação + 15 min de divisão + 10 min de ensaio. Lembre: o grupo apresenta amanhã.',
  }),

  // 04 · IDENTIDADE — a ficha técnica descoberta na placa.
  base('mb-identidade', 'Quem é você, placa?', {
    transition: 'rise',
    elements: [
      text('mb-ident-kicker', { text: 'C A P Í T U L O   0 3 · A   I D E N T I D A D E', x: 6, y: 8.5, w: 46, h: 5.5, fontSize: 13, bold: true, color: CYAN }),
      text('mb-ident-title', { role: 'title', text: 'Quem é você,\nplaca?', x: 5.8, y: 14, w: 44, h: 26, fontSize: 58, bold: true, color: CREAM, fontFamily: 'Georgia', verticalAlign: 'middle' }),
      ...[
        ['FABRICANTE', 'ASRock'],
        ['MODELO', 'G31M-GA  ·  placa recebida'],
        ['SOCKET', 'LGA 775'],
        ['CHIPSET', 'Intel G31 · FSB até 1600 MHz (OC)'],
        ['MEMÓRIA', '2× DDR2 800 · Dual Channel · até 8 GB'],
        ['PROCESSADORES', 'Core 2 Extreme · Core 2 Quad · Core 2 Duo\nPentium Dual Core · Celeron Dual Core · Celeron'],
      ].flatMap(([label, value], i) => [
        shape(`mb-ident-row-${i + 1}`, { shapeType: 'rectangle', background: CARD, borderWidth: 1, borderColor: CARD_LINE, cornerRadius: 13, x: 6, y: 43 + i * 7.6, w: 46, h: 6.2 }),
        text(`mb-ident-l-${i + 1}`, { text: label, x: 7.4, y: 43 + i * 7.6, w: 12.4, h: 6.2, fontSize: 10, bold: true, color: CYAN, verticalAlign: 'middle' }),
        text(`mb-ident-v-${i + 1}`, { text: value, x: 19.6, y: 43 + i * 7.6, w: 31.6, h: 6.2, fontSize: i === 5 ? 10.5 : 12.5, bold: true, color: CREAM, verticalAlign: 'middle' }),
      ]),
      text('mb-ident-footnote', { text: 'A placa surpreendeu o grupo: FSB 1600 MHz com overclock e até 8 GB de RAM DDR2 num chipset de entrada.', x: 6, y: 88.2, w: 47, h: 6, fontSize: 11, italic: true, color: GOLD }),
      model('mb-ident-model', { x: 55, y: 7, w: 41, h: 82, modelDetailsHidden: false }),
    ],
    animations: [
      { id: 'mb-ident-title', group: 0, effect: 'flyIn', direction: 'left', duration: 620, delay: 80 },
      { id: 'mb-ident-row-1', group: 0, effect: 'wipeIn', duration: 480, delay: 240 },
      { id: 'mb-ident-row-2', group: 0, effect: 'wipeIn', duration: 480, delay: 340 },
      { id: 'mb-ident-row-3', group: 0, effect: 'wipeIn', duration: 480, delay: 440 },
      { id: 'mb-ident-row-4', group: 0, effect: 'wipeIn', duration: 480, delay: 540 },
      { id: 'mb-ident-row-5', group: 0, effect: 'wipeIn', duration: 480, delay: 640 },
      { id: 'mb-ident-row-6', group: 0, effect: 'wipeIn', duration: 480, delay: 740 },
      { id: 'mb-ident-model', group: 0, effect: 'zoomIn', duration: 780, delay: 300 },
    ],
    note: 'A ficha citava o modelo como “G31M-GA” na placa e “G31M-GS” na pesquisa: anote a divergência — é assim que investigação de verdade funciona.',
  }),

  // 05 · TOUR — oito componentes, oito cartões de visita.
  base('mb-tour', 'Tour pelos 8 componentes', {
    transition: 'wipe',
    prompt: 'Qual componente desta placa você apontaria primeiro para um colega?',
    answer: 'O socket LGA 775: é o maior soquete visível e onde o processador se encaixa — 775 contatos banhados a ouro.',
    elements: [
      text('mb-tour-kicker', { text: 'C A P Í T U L O   0 4 · T O U R', x: 6, y: 8, w: 34, h: 5.5, fontSize: 13, bold: true, color: CYAN }),
      text('mb-tour-title', { role: 'title', text: 'Tour pelos 8 componentes', x: 5.8, y: 13, w: 52, h: 11, fontSize: 44, bold: true, color: CREAM, fontFamily: 'Georgia', verticalAlign: 'middle' }),
      ...[
        ['01', 'Socket LGA 775', 'Encaixa o processador'],
        ['02', 'Slots DDR2', 'Recebem as memórias'],
        ['03', 'Chipset G31', 'Gerencia a comunicação'],
        ['04', 'PCI Express', 'Placas de vídeo e expansão'],
        ['05', 'SATA', 'Conecta HDs e SSDs'],
        ['06', 'Bateria CMOS', 'Mantém o relógio interno'],
        ['07', 'BIOS', 'Inicializa o computador'],
        ['08', 'Conector ATX', 'Alimenta a placa-mãe'],
      ].flatMap(([num, name, desc], i) => {
        const col = i < 4 ? 0 : 1, row = i % 4;
        const x = 6 + col * 27, y = 28.5 + row * 15.4;
        return [
          shape(`mb-tour-card-${i + 1}`, { shapeType: 'rectangle', background: CARD, borderWidth: 1, borderColor: CARD_LINE, cornerRadius: 14, x, y, w: 24.6, h: 12.6 }),
          text(`mb-tour-num-${i + 1}`, { text: num, x: x + 1.5, y: y + 1.6, w: 5, h: 6.4, fontSize: 21, bold: true, color: GOLD, fontFamily: 'Georgia' }),
          text(`mb-tour-name-${i + 1}`, { text: name, x: x + 1.5, y: y + 1.2, w: 21.6, h: 5.6, fontSize: 16, bold: true, color: CREAM, align: 'right', verticalAlign: 'middle' }),
          text(`mb-tour-desc-${i + 1}`, { text: desc, x: x + 1.5, y: y + 6.6, w: 21.6, h: 5.4, fontSize: 11.5, color: MUTED, align: 'right', verticalAlign: 'middle' }),
        ];
      }),
      model('mb-tour-model', { x: 60, y: 7, w: 37, h: 84, modelDetailsHidden: false }),
    ],
    animations: [
      { id: 'mb-tour-title', group: 0, effect: 'flyIn', direction: 'left', duration: 600, delay: 80 },
      { id: 'mb-tour-card-1', group: 0, effect: 'floatIn', direction: 'up', duration: 400, delay: 200 },
      { id: 'mb-tour-card-2', group: 0, effect: 'floatIn', direction: 'up', duration: 400, delay: 270 },
      { id: 'mb-tour-card-3', group: 0, effect: 'floatIn', direction: 'up', duration: 400, delay: 340 },
      { id: 'mb-tour-card-4', group: 0, effect: 'floatIn', direction: 'up', duration: 400, delay: 410 },
      { id: 'mb-tour-card-5', group: 0, effect: 'floatIn', direction: 'up', duration: 400, delay: 480 },
      { id: 'mb-tour-card-6', group: 0, effect: 'floatIn', direction: 'up', duration: 400, delay: 550 },
      { id: 'mb-tour-card-7', group: 0, effect: 'floatIn', direction: 'up', duration: 400, delay: 620 },
      { id: 'mb-tour-card-8', group: 0, effect: 'floatIn', direction: 'up', duration: 400, delay: 690 },
      { id: 'mb-tour-model', group: 0, effect: 'zoomIn', duration: 750, delay: 260 },
    ],
    note: 'Aponte cada peça na placa real enquanto apresenta. Gire o modelo 3D para mostrar a parte de baixo e os contatos LGA.',
  }),

  // 06 · COMO TUDO SE CONECTA — o diagrama de blocos do chipset G31.
  base('mb-conexao', 'Como tudo se conecta?', {
    transition: 'fade',
    prompt: 'O que acontece quando a memória e a placa de vídeo precisam “conversar” com o processador?',
    answer: 'A ponte norte do G31 interliga CPU, DDR2 e PCIe x16 em alta velocidade; a ponte sul resolve o resto (SATA, USB, BIOS) com menos urgência — tudo por trilhas e barramentos na placa.',
    elements: [
      text('mb-cnx-kicker', { text: 'C A P Í T U L O   0 5 · O   C A M I N H O   D O S   D A D O S', x: 6, y: 8, w: 60, h: 5.5, fontSize: 13, bold: true, color: CYAN }),
      text('mb-cnx-title', { role: 'title', text: 'Como tudo se conecta?', x: 5.8, y: 13, w: 48, h: 12, fontSize: 48, bold: true, color: CREAM, fontFamily: 'Georgia', verticalAlign: 'middle' }),
      shape('mb-cnx-cpu', { shapeType: 'rectangle', background: '#223a66', borderWidth: 2, borderColor: CYAN, cornerRadius: 16, x: 6, y: 34, w: 22, h: 13 }),
      text('mb-cnx-cpu-t', { text: 'PROCESSADOR\nLGA 775', x: 6, y: 34, w: 22, h: 13, fontSize: 17, bold: true, color: CREAM, align: 'center', verticalAlign: 'middle' }),
      shape('mb-cnx-ram', { shapeType: 'rectangle', background: CARD, borderWidth: 1, borderColor: CARD_LINE, cornerRadius: 14, x: 6, y: 56, w: 22, h: 10 }),
      text('mb-cnx-ram-t', { text: 'MEMÓRIA DDR2\nDual Channel', x: 6, y: 56, w: 22, h: 10, fontSize: 13, bold: true, color: CREAM, align: 'center', verticalAlign: 'middle' }),
      shape('mb-cnx-nb', { shapeType: 'rectangle', background: '#3a2c08', borderWidth: 2, borderColor: GOLD, cornerRadius: 16, x: 36, y: 40, w: 20, h: 12 }),
      text('mb-cnx-nb-t', { text: 'CHIPSET G31\nponte norte · MCH', x: 36, y: 40, w: 20, h: 12, fontSize: 15, bold: true, color: GOLD, align: 'center', verticalAlign: 'middle' }),
      shape('mb-cnx-pcie', { shapeType: 'rectangle', background: CARD, borderWidth: 1, borderColor: CARD_LINE, cornerRadius: 14, x: 36, y: 18.5, w: 20, h: 9 }),
      text('mb-cnx-pcie-t', { text: 'PCIe x16\nplaca de vídeo', x: 36, y: 18.5, w: 20, h: 9, fontSize: 12.5, bold: true, color: CREAM, align: 'center', verticalAlign: 'middle' }),
      shape('mb-cnx-sb', { shapeType: 'rectangle', background: CARD, borderWidth: 2, borderColor: CYAN, cornerRadius: 16, x: 64, y: 40, w: 14, h: 12 }),
      text('mb-cnx-sb-t', { text: 'PONTE SUL\nICH7', x: 64, y: 40, w: 14, h: 12, fontSize: 14, bold: true, color: CYAN, align: 'center', verticalAlign: 'middle' }),
      shape('mb-cnx-arrow-1', { shapeType: 'arrow', background: '#4d618c', x: 27.4, y: 36.5, w: 8.8, h: 6, rotation: 0 }),
      shape('mb-cnx-arrow-2', { shapeType: 'arrow', background: '#4d618c', x: 55.6, y: 42.5, w: 8.8, h: 6 }),
      shape('mb-cnx-arrow-3', { shapeType: 'arrow', background: '#4d618c', x: 45.4, y: 28.5, w: 6, h: 11, rotation: 90 }),
      shape('mb-cnx-sata', { shapeType: 'rectangle', background: CARD, borderWidth: 1, borderColor: CARD_LINE, cornerRadius: 14, x: 64, y: 14, w: 30, h: 9 }),
      text('mb-cnx-sata-t', { text: 'SATA · HDs e SSDs', x: 64, y: 14, w: 30, h: 9, fontSize: 13, bold: true, color: CREAM, align: 'center', verticalAlign: 'middle' }),
      shape('mb-cnx-bios', { shapeType: 'rectangle', background: CARD, borderWidth: 1, borderColor: CARD_LINE, cornerRadius: 14, x: 64, y: 24.5, w: 30, h: 9 }),
      text('mb-cnx-bios-t', { text: 'BIOS · USB · áudio · rede', x: 64, y: 24.5, w: 30, h: 9, fontSize: 13, bold: true, color: CREAM, align: 'center', verticalAlign: 'middle' }),
      shape('mb-cnx-usb', { shapeType: 'rectangle', background: CARD, borderWidth: 1, borderColor: CARD_LINE, cornerRadius: 14, x: 64, y: 57, w: 30, h: 9 }),
      text('mb-cnx-usb-t', { text: 'Painel frontal · USB 2.0', x: 64, y: 57, w: 30, h: 9, fontSize: 13, bold: true, color: CREAM, align: 'center', verticalAlign: 'middle' }),
      text('mb-cnx-caption', { text: 'A placa-mãe usa trilhas elétricas e barramentos para transmitir dados e energia entre o processador, a memória, o armazenamento e os demais dispositivos.', x: 6, y: 71.5, w: 60, h: 9, fontSize: 13.5, italic: true, color: MUTED }),
      model('mb-cnx-model', { x: 70, y: 60, w: 26, h: 34, modelDetailsHidden: true }),
    ],
    animations: [
      { id: 'mb-cnx-title', group: 0, effect: 'fadeIn', duration: 480, delay: 60 },
      { id: 'mb-cnx-cpu', group: 0, effect: 'zoomIn', duration: 480, delay: 180 },
      { id: 'mb-cnx-nb', group: 0, effect: 'zoomIn', duration: 480, delay: 320 },
      { id: 'mb-cnx-sb', group: 0, effect: 'zoomIn', duration: 480, delay: 460 },
      { id: 'mb-cnx-arrow-1', group: 0, effect: 'wipeIn', duration: 380, delay: 300 },
      { id: 'mb-cnx-arrow-2', group: 0, effect: 'wipeIn', duration: 380, delay: 440 },
      { id: 'mb-cnx-pcie', group: 0, effect: 'floatIn', direction: 'down', duration: 420, delay: 520 },
      { id: 'mb-cnx-sata', group: 0, effect: 'floatIn', direction: 'down', duration: 420, delay: 620 },
      { id: 'mb-cnx-caption', group: 0, effect: 'fadeIn', duration: 500, delay: 720 },
    ],
  }),

  // 07 · COMPATIBILIDADE — a parte que salva compras erradas.
  base('mb-compat', 'Compatibilidade', {
    transition: 'slide',
    prompt: 'Como verificar se um processador ou uma memória serve nesta placa antes de comprar?',
    answer: 'No site do fabricante, pesquisando pelo modelo da placa (ASRock G31M-GA): lá está a lista oficial de CPUs e o tipo de memória suportado.',
    elements: [
      text('mb-cmp-kicker', { text: 'C A P Í T U L O   0 6 · C O M P A T I B I L I D A D E', x: 6, y: 8.5, w: 52, h: 5.5, fontSize: 13, bold: true, color: CYAN }),
      text('mb-cmp-title', { role: 'title', text: 'O casamento das peças', x: 5.8, y: 13.5, w: 48, h: 12, fontSize: 50, bold: true, color: CREAM, fontFamily: 'Georgia', verticalAlign: 'middle' }),
      shape('mb-cmp-card-cpu', { shapeType: 'rectangle', background: CARD, borderWidth: 1, borderColor: CARD_LINE, cornerRadius: 18, x: 6, y: 30, w: 42, h: 34 }),
      shape('mb-cmp-chip-cpu', { shapeType: 'icon', iconName: 'chip', background: GOLD, borderWidth: 6, borderColor: GOLD, x: 8.4, y: 33, w: 6.4, h: 8.4 }),
      text('mb-cmp-h-cpu', { text: 'Processadores suportados', x: 16.4, y: 33.4, w: 30, h: 7.4, fontSize: 16.5, bold: true, color: GOLD, verticalAlign: 'middle' }),
      text('mb-cmp-b-cpu', { text: 'Core 2 Extreme · Core 2 Quad\nCore 2 Duo · Pentium Dual Core\nCeleron Dual Core · Celeron', x: 8.6, y: 42.5, w: 37.6, h: 19, fontSize: 15, color: CREAM }),
      shape('mb-cmp-card-ram', { shapeType: 'rectangle', background: CARD, borderWidth: 1, borderColor: CARD_LINE, cornerRadius: 18, x: 6, y: 67.5, w: 42, h: 22 }),
      shape('mb-cmp-chip-ram', { shapeType: 'icon', iconName: 'database', background: CYAN, borderWidth: 6, borderColor: CYAN, x: 8.4, y: 70.5, w: 6.4, h: 8.4 }),
      text('mb-cmp-h-ram', { text: 'Memória suportada', x: 16.4, y: 70.9, w: 30, h: 7.4, fontSize: 16.5, bold: true, color: CYAN, verticalAlign: 'middle' }),
      text('mb-cmp-b-ram', { text: '2× DDR2 800 MHz · Dual Channel\nCapacidade máxima: 8 GB', x: 8.6, y: 78.6, w: 37.6, h: 9.5, fontSize: 14, color: CREAM }),
      text('mb-cmp-tip-t', { text: 'Não achou a resposta? O site do fabricante, pesquisando pelo modelo da placa, traz as listas oficiais.', x: 6, y: 90.6, w: 44, h: 5.4, fontSize: 11, italic: true, color: '#9fd9b6' }),
      model('mb-cmp-model', { x: 53.5, y: 9, w: 42, h: 80, modelDetailsHidden: false }),
    ],
    animations: [
      { id: 'mb-cmp-title', group: 0, effect: 'flyIn', direction: 'left', duration: 600, delay: 80 },
      { id: 'mb-cmp-card-cpu', group: 0, effect: 'floatIn', direction: 'up', duration: 480, delay: 230 },
      { id: 'mb-cmp-card-ram', group: 0, effect: 'floatIn', direction: 'up', duration: 480, delay: 380 },
      { id: 'mb-cmp-model', group: 0, effect: 'zoomIn', duration: 760, delay: 280 },
      { id: 'mb-cmp-tip-t', group: 0, effect: 'fadeIn', duration: 480, delay: 640 },
    ],
  }),

  // 08 · CURIOSIDADE — respiro cinematográfico; modelo oculto de propósito.
  base('mb-curiosidade', 'A curiosidade', {
    transition: 'iris',
    elements: [
      shape('mb-cur-glow', { shapeType: 'ellipse', background: '#241436', x: 20, y: 8, w: 60, h: 80 }),
      shape('mb-cur-bulb', { shapeType: 'icon', iconName: 'bulb', background: GOLD, borderWidth: 7, borderColor: GOLD, x: 44.6, y: 8.5, w: 10.8, h: 13.5 }),
      text('mb-cur-kicker', { text: 'C U R I O S I D A D E', x: 0, y: 24.5, w: 100, h: 5, fontSize: 14, bold: true, color: GOLD, align: 'center' }),
      text('mb-cur-quote', { role: 'title', text: '“A placa-mãe tem uma bateria\nque mantém o relógio funcionando\n— mesmo desligada da tomada.”', x: 8, y: 32, w: 84, h: 34, fontSize: 43, bold: true, italic: true, color: CREAM, fontFamily: 'Georgia', align: 'center', verticalAlign: 'middle' }),
      text('mb-cur-foot', { text: 'A descoberta que mais encantou o Grupo 4 durante a investigação de 09 de dezembro de 2026.', x: 0, y: 70, w: 100, h: 5.5, fontSize: 13, color: MUTED, align: 'center' }),
      text('mb-cur-credit', { text: '— bateria CMOS · CR2032 · ao lado do chipset sul', x: 0, y: 76, w: 100, h: 5, fontSize: 12, bold: true, color: CYAN, align: 'center' }),
      model('mb-cur-model', { x: 40, y: 30, w: 20, h: 34, hidden: true, modelDetailsHidden: true }),
    ],
    animations: [
      { id: 'mb-cur-bulb', group: 0, effect: 'zoomIn', duration: 620, delay: 80 },
      { id: 'mb-cur-kicker', group: 0, effect: 'fadeIn', duration: 400, delay: 260 },
      { id: 'mb-cur-quote', group: 0, effect: 'splitIn', orientation: 'horizontal', duration: 900, delay: 340 },
      { id: 'mb-cur-foot', group: 0, effect: 'fadeIn', duration: 520, delay: 800 },
      { id: 'mb-cur-credit', group: 0, effect: 'fadeIn', duration: 520, delay: 920 },
    ],
  }),

  // 09 · DESAFIO — a pergunta que o grupo fará amanhã.
  base('mb-desafio', 'Desafio para a turma', {
    transition: 'zoom',
    prompt: 'Qual componente da placa-mãe é responsável por encaixar o processador?',
    answer: 'Socket LGA 775 — 775 contatos recebe a base do processador e o prende com a alavanca metálica.',
    elements: [
      text('mb-des-kicker', { text: 'C A P Í T U L O   0 7 · D E S A F I O   D A   T U R M A', x: 6, y: 8.5, w: 56, h: 5.5, fontSize: 13, bold: true, color: CYAN }),
      text('mb-des-title', { role: 'title', text: 'Desafio para\na turma', x: 5.8, y: 14, w: 44, h: 22, fontSize: 56, bold: true, color: CREAM, fontFamily: 'Georgia', verticalAlign: 'middle' }),
      shape('mb-des-question', { shapeType: 'rectangle', background: '#241a44', borderWidth: 2, borderColor: GOLD, cornerRadius: 20, x: 6, y: 38.5, w: 47, h: 14.5 }),
      text('mb-des-q', { text: 'Qual componente da placa-mãe\né responsável por encaixar\no processador?', x: 8, y: 38.5, w: 43, h: 14.5, fontSize: 21.5, bold: true, color: CREAM, verticalAlign: 'middle' }),
      ...[
        ['A', 'Socket LGA 775', true],
        ['B', 'Slots DDR2', false],
        ['C', 'Chipset Intel G31', false],
        ['D', 'Conector ATX 24 pinos', false],
      ].flatMap(([letter, label, correct], i) => [
        shape(`mb-des-opt-${letter}`, { shapeType: 'rectangle', background: correct ? '#173823' : CARD, borderWidth: correct ? 2 : 1, borderColor: correct ? '#4d9a68' : CARD_LINE, cornerRadius: 13, x: 6 + i * 12.35, y: 58, w: 10.7, h: 11 }),
        text(`mb-des-opt-l-${letter}`, { text: letter, x: 6 + i * 12.35, y: 59, w: 10.7, h: 4.4, fontSize: 15, bold: true, color: correct ? '#8ee0ab' : DIM, align: 'center' }),
        text(`mb-des-opt-t-${letter}`, { text: label, x: 6.7 + i * 12.35, y: 63, w: 9.3, h: 5.6, fontSize: 10.5, bold: true, color: correct ? '#c9f2d4' : MUTED, align: 'center', verticalAlign: 'middle' }),
      ]),
      text('mb-des-answer', { text: 'Resposta: Socket LGA 775 — 775 contatos, presa pela alavanca metálica.', x: 6, y: 74.5, w: 48, h: 6, fontSize: 13, bold: true, color: GOLD }),
      text('mb-des-tip', { text: 'Pergunta criada pelo Grupo 4 para a turma de amanhã. 10 segundos de silêncio glorioso antes da resposta, combinado?', x: 6, y: 81, w: 48, h: 6, fontSize: 11, italic: true, color: MUTED }),
      model('mb-des-model', { x: 57, y: 8, w: 38, h: 84, modelDetailsHidden: false }),
    ],
    animations: [
      { id: 'mb-des-title', group: 0, effect: 'flyIn', direction: 'left', duration: 560, delay: 80 },
      { id: 'mb-des-question', group: 0, effect: 'zoomIn', duration: 560, delay: 240 },
      { id: 'mb-des-opt-A', group: 0, effect: 'floatIn', direction: 'up', duration: 380, delay: 400 },
      { id: 'mb-des-opt-B', group: 0, effect: 'floatIn', direction: 'up', duration: 380, delay: 480 },
      { id: 'mb-des-opt-C', group: 0, effect: 'floatIn', direction: 'up', duration: 380, delay: 560 },
      { id: 'mb-des-opt-D', group: 0, effect: 'floatIn', direction: 'up', duration: 380, delay: 640 },
      { id: 'mb-des-answer', group: 0, effect: 'fadeIn', duration: 460, delay: 760 },
      { id: 'mb-des-model', group: 0, effect: 'zoomIn', duration: 720, delay: 220 },
    ],
  }),

  // 10 · ENCERRAMENTO — por que a placa-mãe é essencial?
  base('mb-fim', 'Encerramento', {
    transition: 'flip',
    elements: [
      shape('mb-fim-glow', { shapeType: 'ellipse', background: '#141f3d', x: -14, y: 42, w: 46, h: 58 }),
      text('mb-fim-kicker', { text: 'F I M   D A   I N V E S T I G A Ç Ã O', x: 47.5, y: 9, w: 46, h: 5.5, fontSize: 13, bold: true, color: CYAN }),
      text('mb-fim-title', { role: 'title', text: 'Vocês não vão\nmostrar uma\nplaca-mãe.', x: 47.2, y: 15, w: 46, h: 26, fontSize: 52, bold: true, color: CREAM, fontFamily: 'Georgia', verticalAlign: 'middle' }),
      text('mb-fim-big', { text: 'Vocês vão ensinar.', x: 47.5, y: 42, w: 46, h: 15, fontSize: 64, bold: true, italic: true, color: GOLD, fontFamily: 'Georgia', verticalAlign: 'middle' }),
      text('mb-fim-why', { text: 'Por que a placa-mãe é essencial? Porque ela permite a comunicação entre todas as peças do computador — CPU, memória, armazenamento e periféricos, unidos por trilhas e barramentos.', x: 47.5, y: 57.5, w: 45, h: 13.5, fontSize: 15, color: MUTED }),
      text('mb-fim-hardest', { text: 'Mais difícil de identificar: os conectores menores — os pinos do painel frontal — e as siglas impressas na placa.', x: 47.5, y: 71, w: 45, h: 7, fontSize: 11.5, italic: true, color: DIM }),
      text('mb-fim-credits', { text: 'JONATAS LAGO · KALIEL VITOR · MURILLO JOSÉ\nRAKELLY COELHO · VICTOR MATHIAS', x: 47.5, y: 79.5, w: 45, h: 8.5, fontSize: 12, bold: true, color: CREAM }),
      text('mb-fim-meta', { text: 'SENAI · Turma 103581 · Grupo 4 · 09 de dezembro de 2026', x: 47.5, y: 88.5, w: 45, h: 5, fontSize: 11, color: CYAN }),
      model('mb-fim-model', { x: 1, y: 6, w: 43, h: 82, modelDetailsHidden: false }),
      shape('mb-fim-star', { shapeType: 'star', background: GOLD, x: 6.5, y: 10, w: 4.2, h: 6.6, rotation: -10 }),
    ],
    animations: [
      { id: 'mb-fim-title', group: 0, effect: 'flyIn', direction: 'right', duration: 700, delay: 100 },
      { id: 'mb-fim-big', group: 0, effect: 'splitIn', orientation: 'horizontal', duration: 850, delay: 350 },
      { id: 'mb-fim-why', group: 0, effect: 'fadeIn', duration: 560, delay: 620 },
      { id: 'mb-fim-credits', group: 0, effect: 'fadeIn', duration: 480, delay: 800 },
      { id: 'mb-fim-model', group: 0, effect: 'zoomIn', duration: 820, delay: 240 },
      { id: 'mb-fim-star', group: 0, effect: 'zoomIn', duration: 560, delay: 780 },
    ],
    note: 'Encerre devolvendo a pergunta à turma: “e aí, quem consegue desenhar a placa-mãe de memória?” — exatamente a provocação da atividade original.',
  }),
];

export const motherboardQuestions = [
  { text: 'Qual componente da placa-mãe encaixa o processador?', options: ['Socket LGA 775', 'Slots DDR2', 'Conector SATA', 'Chipset G31'], correct: 0, difficulty: 'Fácil', base: 1000, seconds: 15, explanation: 'O socket LGA 775 recebe a base do processador com 775 contatos e o prende com a alavanca metálica.' },
  { text: 'O que a bateria CMOS mantém funcionando com o computador desligado?', options: ['O cooler do processador', 'As configurações da BIOS e o relógio interno', 'As memórias DDR2', 'O HD e o SSD'], correct: 1, difficulty: 'Fácil', base: 1000, seconds: 15, explanation: 'A CR2032 guarda as configurações da BIOS e o relógio — por isso a data não “zera” ao tirar o PC da tomada.' },
  { text: 'Qual tipo de memória a ASRock G31M-GA suporta?', options: ['DDR3 1600 MHz até 16 GB', 'DDR4 2400 MHz até 32 GB', 'DDR2 800 Dual Channel até 8 GB', 'SIMM FPM de 72 pinos'], correct: 2, difficulty: 'Média', base: 1500, seconds: 20, explanation: 'Dois encaixes DDR2 800 em Dual Channel, com capacidade máxima de 8 GB — nem DDR3, nem DDR4.' },
  { text: 'Qual é a função do chipset G31 na placa-mãe?', options: ['Gerar a imagem da tela', 'Alimentar apenas o processador', 'Fazer a ponte de comunicação entre CPU, memória, armazenamento e periféricos', 'Guardar os arquivos do usuário'], correct: 2, difficulty: 'Média', base: 1500, seconds: 22, explanation: 'O G31 (ponte norte + ICH7 ponte sul) coordena o tráfego entre processador, memória, PCIe, SATA, USB e BIOS.' },
  { text: 'Por que a placa-mãe é essencial para o computador?', options: ['Porque armazena os arquivos do usuário', 'Porque permite a comunicação entre todas as peças', 'Porque resfria o processador', 'Porque aumenta a velocidade da internet'], correct: 1, difficulty: 'Difícil', base: 2000, seconds: 25, explanation: 'Sem a placa-mãe, nenhuma peça conversa com a outra: ela é a espinha dorsal elétrica e lógica do computador.' },
];
