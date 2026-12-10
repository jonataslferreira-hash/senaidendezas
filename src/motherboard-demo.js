const ink = '#0b141c';
const paper = '#edf9f5';
const mint = '#74f0c4';
const muted = '#bfd2d2';

function makeSlide({ id, title, tag, lead, cards, note, transition = 'fade', prompt, answer, poll, showModel = false }) {
  const modelId = id + '-model';
  const elements = [];
  const animations = [];
  const add = (key, type, props, animation) => {
    const elementId = id + '-' + key;
    elements.push({ id: elementId, type, ...props });
    if (animation) animations.push({ id: elementId, group: 0, ...animation });
  };
  const text = (key, value, box, style, animation) => add(key, 'text', {
    text: value, fontFamily: 'Arial', verticalAlign: 'center', color: paper, ...box, ...style,
  }, animation);
  const enter = (delay, effect = 'fadeIn') => ({ effect, direction: 'up', duration: 480, delay });

  const headerWidth = showModel ? 48 : 86;
  add('accent', 'shape', { shapeType: 'rectangle', background: mint, x: 5, y: 10, w: 0.45, h: showModel ? 53 : 34 });
  text('tag', tag, { x: 7, y: 8, w: headerWidth, h: 7 }, { fontSize: 18, bold: true, color: mint }, enter(40));
  text('title', title, { x: 7, y: 16, w: headerWidth, h: showModel ? 28 : 16 }, { role: 'title', fontSize: 53, bold: true }, enter(100, 'floatIn'));
  text('lead', lead, { x: 7, y: showModel ? 45 : 34, w: headerWidth, h: showModel ? 18 : 12 }, { fontSize: 24, color: muted }, enter(220));

  const gap = 2;
  const width = (86 - (cards.length - 1) * gap) / cards.length;
  const panelY = showModel ? 69 : 52;
  const panelHeight = showModel ? 23 : 34;
  cards.forEach(([name, body], index) => {
    const x = 7 + index * (width + gap);
    const delay = 320 + index * 115;
    add('panel-' + index, 'shape', {
      shapeType: 'rectangle', x, y: panelY, w: width, h: panelHeight, background: '#142830',
      borderColor: '#36565b', borderWidth: 1, cornerRadius: 14,
    }, enter(delay, 'floatIn'));
    text('name-' + index, name, { x: x + 1.6, y: panelY + 2, w: width - 3.2, h: 9 }, { fontSize: 23, color: mint, bold: true }, enter(delay + 100));
    text('body-' + index, body, { x: x + 1.6, y: panelY + 12, w: width - 3.2, h: panelHeight - 14 }, { fontSize: 20 }, enter(delay + 145));
  });

  add('model', 'model', {
    model: 'motherboard', modelLabel: 'Placa-mãe ASRock G31M-GA',
    x: 56, y: 7, w: 37, h: 60, hidden: !showModel, modelDetailsHidden: showModel,
  });

  return {
    id, kind: 'canvas', title, tag, mobileFocus: 'element:' + modelId, interaction: 'free',
    intro: '', points: [], note, callout: '', prompt: prompt || '', answer: answer || '',
    image: '', imageAlt: '', background: ink,
    backgroundFill: { mode: 'gradient', end: '#163d3e', angle: 140 },
    transition, elements, animations, ...(poll ? { poll } : {}),
  };
}

export const motherboardSlides = [
  {
    id: 'mb-capa', title: 'Desvendando a Placa-Mãe', tag: 'ASRock G31M-GA · SENAI · Grupo 4',
    lead: 'A placa-mãe é a base que conecta processador, memória e armazenamento e permite que eles troquem dados.',
    showModel: true,
    cards: [['LGA 775', 'Soquete do processador'], ['DDR2', 'Memória de trabalho'], ['Intel G31 + ICH7', 'Comunicação entre componentes']],
    note: 'Integrantes: Jonatas Lago, Kaliel Vitor, Murillo José, Rakelly Coelho e Victor Mathias. Turma 103581. O documento identifica a placa recebida como G31M-GA e cita G31M-GS na ficha. Confira a inscrição na placa antes de atribuir especificações à revisão.',
    transition: 'iris',
  },
  {
    id: 'mb-identidade', title: 'O mapa da placa', tag: 'Arquitetura',
    lead: 'No modelo 3D, localizem o soquete, os slots de memória e o dissipador do chipset.',
    cards: [['CPU e soquete', 'O LGA 775 faz o contato elétrico entre o processador e a placa.'], ['Ponte norte · G31', 'Liga a CPU à memória DDR2 e ao PCI Express da placa de vídeo.'], ['Ponte sul · ICH7', 'Gerencia conexões como SATA, USB e PCI.']],
    note: 'Em duplas, uma pessoa aponta as três peças no modelo e a outra explica suas funções. Depois, invertam os papéis. Na plataforma LGA 775, a CPU se comunica com a ponte norte pelo FSB.',
    transition: 'slide',
  },
  {
    id: 'mb-processamento', title: 'CPU e memória DDR2', tag: 'Processamento',
    lead: 'O processador executa instruções. A RAM mantém os dados usados naquele momento.',
    cards: [['Soquete LGA 775', 'Os 775 contatos ficam no soquete. A alavanca mantém a CPU encaixada.'], ['Dois slots DDR2', 'O encaixe tem uma fenda que orienta a instalação do módulo.'], ['Dual Channel', 'Com módulos compatíveis, dois canais aumentam a largura de banda.']],
    note: 'Famílias compatíveis incluem Core 2 Duo e Core 2 Quad, conforme a revisão da placa e a versão da BIOS.',
    transition: 'rise',
  },
  {
    id: 'mb-conectores', title: 'Por onde os dados entram e saem', tag: 'Conectores e expansão',
    lead: 'Cada conexão atende a um tipo de dispositivo.',
    cards: [['SATA', 'Conecta HDs e SSDs SATA. A unidade recebe energia por um cabo separado.'], ['PCI Express', 'O slot x16 pode receber uma placa de vídeo dedicada.'], ['USB e painel frontal', 'Portas traseiras e pinos internos conectam periféricos e o gabinete.']],
    note: 'Os pinos do painel frontal também incluem conexões para o botão de ligar e para os LEDs do gabinete.',
    transition: 'wipe',
  },
  {
    id: 'mb-energia', title: 'O que acontece ao ligar o PC?', tag: 'Energia e inicialização',
    lead: 'A fonte fornece energia e a BIOS prepara o hardware antes de carregar o sistema.',
    cards: [['ATX e CPU', 'O conector ATX alimenta a placa. A CPU tem um conector de energia dedicado.'], ['BIOS e POST', 'O firmware inicializa e verifica componentes, depois procura um dispositivo de boot.'], ['Bateria CR2032', 'Mantém o relógio interno e ajuda a preservar as configurações CMOS.']],
    poll: {
      text: 'A data e a hora voltam a um valor antigo sempre que o PC é tirado da tomada. Qual peça você verificaria primeiro?',
      options: ['Bateria CMOS CR2032', 'Memória DDR2', 'SSD SATA'],
    },
    note: 'Depois da votação, explique que a bateria CR2032 mantém o relógio interno quando a fonte fica sem energia. Uma bateria esgotada é uma causa provável para esse sintoma.',
    transition: 'slide',
  },
  {
    id: 'mb-fim', title: 'Da leitura do arquivo até a tela', tag: 'Os componentes trabalhando juntos',
    lead: 'Ao abrir um arquivo, armazenamento, memória e processador trabalham em sequência.',
    cards: [['1 · SSD ou HD', 'O dispositivo entrega os dados pela conexão SATA.'], ['2 · Memória DDR2', 'Os dados utilizados pelo programa são carregados na RAM.'], ['3 · Processador', 'A CPU processa os dados, e o sistema gráfico exibe o resultado.']],
    note: 'Retome no modelo a posição provável do conector SATA e dos slots DDR2.',
    transition: 'fade',
  },
  {
    id: 'mb-desafio', title: 'Desafio da turma', tag: 'Identifique os componentes da ASRock',
    lead: 'Respondam em voz alta. Depois, apontem cada componente no modelo 3D.',
    cards: [
      ['1 · Processador', 'Qual componente da placa-mãe é responsável por encaixar o processador?'],
      ['2 · Armazenamento', 'Em qual conector da placa entra o cabo de dados de um SSD SATA?'],
      ['3 · Energia', 'Qual componente mantém o relógio interno quando o computador está fora da tomada?'],
    ],
    prompt: 'Já localizaram os três componentes?',
    answer: '1. Soquete LGA 775. 2. Conector SATA. 3. Bateria CMOS CR2032.',
    note: 'A primeira pergunta vem da atividade do grupo. Abra o modelo 3D para conferir as respostas apontando os componentes.',
    transition: 'rise',
  },
].map(makeSlide);

export const motherboardQuestions = [
  { text: 'Qual componente da placa-mãe encaixa o processador?', options: ['Socket LGA 775', 'Slots DDR2', 'Conector SATA', 'Chipset G31'], correct: 0, difficulty: 'Fácil', base: 1000, seconds: 15, explanation: 'O socket LGA 775 recebe a base do processador com 775 contatos e o prende com a alavanca metálica.' },
  { text: 'O que a bateria CMOS mantém funcionando com o computador desligado?', options: ['O cooler do processador', 'O relógio interno e a memória CMOS', 'As memórias DDR2', 'O HD e o SSD'], correct: 1, difficulty: 'Fácil', base: 1000, seconds: 15, explanation: 'A CR2032 alimenta o relógio e ajuda a preservar as configurações CMOS sem energia da fonte.' },
  { text: 'Que tipo de memória encaixa nos slots da placa apresentada?', options: ['DDR3 1600 MHz até 16 GB', 'DDR4 2400 MHz até 32 GB', 'DDR2', 'SIMM FPM de 72 pinos'], correct: 2, difficulty: 'Média', base: 1500, seconds: 20, explanation: 'Os dois slots usam o padrão DDR2. DDR3 e DDR4 têm encaixes e requisitos elétricos diferentes.' },
  { text: 'Qual é a função do chipset G31 na placa-mãe?', options: ['Gerar a imagem da tela', 'Alimentar apenas o processador', 'Fazer a ponte de comunicação entre CPU, memória, armazenamento e periféricos', 'Guardar os arquivos do usuário'], correct: 2, difficulty: 'Média', base: 1500, seconds: 22, explanation: 'O G31 liga a CPU à memória e ao PCI Express. O ICH7 cuida de conexões como SATA e USB.' },
  { text: 'Por que a placa-mãe é essencial para o computador?', options: ['Porque armazena os arquivos do usuário', 'Porque permite a comunicação entre todas as peças', 'Porque resfria o processador', 'Porque aumenta a velocidade da internet'], correct: 1, difficulty: 'Difícil', base: 2000, seconds: 25, explanation: 'Sem a placa-mãe, nenhuma peça conversa com a outra: ela é a espinha dorsal elétrica e lógica do computador.' },
];
