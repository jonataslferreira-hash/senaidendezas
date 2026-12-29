export const themes=[
  ['violet','Violeta','#a57bce'],
  ['ocean','Oceano','#3d96b5'],
  ['forest','Floresta','#4b9a72'],
  ['rose','Rosa','#ce6a9e'],
  ['sunset','Pôr do sol','#d98250'],
  ['amber','Dourado','#bd9440'],
  ['teal','Turquesa','#369f99'],
  ['indigo','Índigo','#7379ce'],
  // Gradientes: continuam sendo uma única "cor do espaço" para o perfil.
  ['prism','Maré · Jade e Azul','linear-gradient(135deg,#23b78d,#239bb5,#4169ca)'],
  ['lagoon','Orquídea · Violeta e Rosa','linear-gradient(135deg,#6854cd,#a655bf,#e36e95)'],
  ['ember','Entardecer · Coral e Âmbar','linear-gradient(135deg,#ca4166,#e37554,#eeb956)'],
  ['nebula','Nebulosa · Azul e Lilás','linear-gradient(135deg,#378fc8,#595ec8,#995ac9)']
];
export const styles=[['classic','Clássico'],['glass','Liquid Glass'],['aero','Frutiger Aero'],['minimal','Minimalista'],['editorial','Office'],['arcade','8-Bit'],['paper','Papel'],['neon','Neon']];
// Gradientes antigos foram substituídos: quem usava um deles passa para o novo mais parecido.
const retiredThemes={aurora:'prism',candy:'lagoon',galaxy:'lagoon',citrus:'nebula'};
export const validTheme=value=>{const id=retiredThemes[value]||value;return themes.some(([theme])=>theme===id)?id:'violet';};
export const validStyle=value=>value==='material'?'editorial':styles.some(([id])=>id===value)?value:'classic';
