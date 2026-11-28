import {toPng} from 'html-to-image';
import {hydrateLesson} from './assets.js';
import {presentationSlide} from './slide-display.js';
import {canvasMarkup,CanvasModels} from './canvas-view.js';
import {loadSlideFonts,slideFontCSS} from './fonts.js';
import {Simulations,paintSimulationExportFrame} from './simulations.js';
import {exportableSlides} from './export-slide-selection.js';
import {customSimMarkup} from './custom-sim.js';
const bytes=url=>Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0));
function save(data,name,type){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
async function modelGif(viewer) {
 const module = await import('gifenc');
 const { GIFEncoder, quantize, applyPalette } = module.GIFEncoder ? module : module.default;
 const { renderer, scene, camera, group } = viewer;
 const source = renderer.domElement, frame = document.createElement('canvas');
 const scale = Math.min(1, 320 / Math.max(source.width, source.height));
 frame.width = Math.max(1, Math.round(source.width * scale));
 frame.height = Math.max(1, Math.round(source.height * scale));
 const ctx = frame.getContext('2d', { willReadFrequently: true });
 const gif = GIFEncoder(), initial = group.rotation.x, frames = 24;
 try {
  for (let index = 0; index < frames; index++) {
   group.rotation.x = initial + index * Math.PI * 2 / frames;
   renderer.render(scene, camera);
   ctx.clearRect(0, 0, frame.width, frame.height);
   ctx.drawImage(source, 0, 0, frame.width, frame.height);
   const pixels = ctx.getImageData(0, 0, frame.width, frame.height).data;
   const format = 'rgba4444';
   const palette = quantize(pixels, 96, { format, oneBitAlpha: true });
   const transparentIndex = palette.findIndex(color => color[3] === 0);
   gif.writeFrame(applyPalette(pixels, palette, format), frame.width, frame.height, {
    palette, delay: 120, repeat: 0, dispose: 2, transparent: transparentIndex >= 0,
    transparentIndex: Math.max(0, transparentIndex)
   });
   if (index % 4 === 3) await new Promise(resolve => setTimeout(resolve, 0));
  }
  gif.finish();
  return gif.bytes();
 } finally { group.rotation.x = initial; }
}
// Captura a própria cena SVG sem controles ou textos de interface. Cada
// quadro usa o motor real da simulação, sem depender do relógio do navegador.
async function simulationGif(node){
 if(!paintSimulationExportFrame(node,0))return null;
 const module=await import('gifenc'),{GIFEncoder,quantize,applyPalette}=module.GIFEncoder?module:module.default;
 const svg=node.querySelector('svg'),box=node.getBoundingClientRect(),ratio=box.width/Math.max(1,box.height);
 const width=Math.max(1,Math.round(Math.min(320,320*ratio))),height=Math.max(1,Math.round(width/ratio));
 const frame=document.createElement('canvas');frame.width=width;frame.height=height;const ctx=frame.getContext('2d',{willReadFrequently:true}),gif=GIFEncoder();
 for(let index=0;index<24;index++){
  paintSimulationExportFrame(node,index*.12);
  const clone=svg.cloneNode(true);clone.setAttribute('xmlns','http://www.w3.org/2000/svg');clone.setAttribute('width',width);clone.setAttribute('height',height);clone.style.color=getComputedStyle(svg).color;
  const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)],{type:'image/svg+xml'}));
  try{const image=await loadImage(url);ctx.clearRect(0,0,width,height);ctx.drawImage(image,0,0,width,height);}finally{URL.revokeObjectURL(url);}
  const pixels=ctx.getImageData(0,0,width,height).data,format='rgba4444',palette=quantize(pixels,96,{format,oneBitAlpha:true}),transparentIndex=palette.findIndex(c=>c[3]===0);
  gif.writeFrame(applyPalette(pixels,palette,format),width,height,{palette,delay:120,repeat:0,dispose:2,transparent:transparentIndex>=0,transparentIndex:Math.max(0,transparentIndex)});
  if(index%4===3)await new Promise(resolve=>setTimeout(resolve,0));
 }
 gif.finish();paintSimulationExportFrame(node,0);return gif.bytes();
}
function cleanSimulation(node){
 for(const child of node.children)if(child.tagName.toLowerCase()!=='svg')child.style.display='none';
 node.style.cssText+=';padding:6%;gap:0;border:0;border-radius:12px;background:#172434!important;color:#f2f7fb!important;opacity:1!important;overflow:hidden';
 const svg=node.querySelector(':scope > svg');if(svg)svg.style.cssText+=';width:100%;height:100%;min-height:0;flex:1 1 auto';
}
const loadImage=src=>new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(Error('Uma imagem não abriu para exportar. Envie a imagem como arquivo no editor.'));image.src=src;});
// Desenha a imagem do slide direto num canvas, com o mesmo enquadramento do
// editor (ajuste, zoom e deslocamento), em vez de depender da captura do HTML:
// era essa captura que deixava as imagens em branco no PPTX.
async function imageElementPng(e,width,height){
 const image=await loadImage(e.image),ratio=Math.max(1,Math.min(2,2400/Math.max(width,height)));
 const canvas=document.createElement('canvas');canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
 const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);
 if(e.imageBackground&&e.imageBackground!=='transparent'){ctx.fillStyle=e.imageBackground;ctx.fillRect(0,0,width,height);}
 const iw=image.naturalWidth||width,ih=image.naturalHeight||height,fit=e.imageFit;
 const base=fit==='fill'?null:fit==='cover'?Math.max(width/iw,height/ih):Math.min(width/iw,height/ih);
 const dw=base?iw*base:width,dh=base?ih*base:height,zoom=Number(e.imageZoom)||1;
 ctx.beginPath();ctx.rect(0,0,width,height);ctx.clip();
 // Mesmo cálculo do CSS: translate(X%,Y%) da caixa e depois scale pelo centro.
 ctx.translate(width/2+(Number(e.imageX)||0)/100*width,height/2+(Number(e.imageY)||0)/100*height);ctx.scale(zoom,zoom);
 ctx.imageSmoothingQuality='high';ctx.drawImage(image,-dw/2,-dh/2,dw,dh);
 return canvas.toDataURL('image/png');
}
async function cropPng(url,x,y,width,height){
 const image=await loadImage(url),canvas=document.createElement('canvas');canvas.width=Math.round(width);canvas.height=Math.round(height);
 canvas.getContext('2d').drawImage(image,-x,-y);
 return canvas.toDataURL('image/png');
}
export async function exportSlides(input,format,onProgress=()=>{},{download=true}={}){
 const hydrated=await hydrateLesson(input,true),pages=format==='png'?hydrated.slides:exportableSlides(hydrated);if(!pages.length)throw Error('Adicione um slide comum para exportar.');const lesson={...hydrated,slides:pages},host=document.createElement('div'),models=new CanvasModels(),simulations=new Simulations();host.className='export-canvas-host';host.setAttribute('aria-hidden','true');host.style.cssText='position:fixed;left:-20000px;top:0;pointer-events:none;z-index:-1;';document.body.append(host);
 const pngOnly=format==='png',pdf=format==='pdf'?await import('pdf-lib'):null,pptx=format==='pptx'?await import('@office-kit/pptx'):null,deck=pdf?await pdf.PDFDocument.create():pptx?.createPresentation(),first=presentationSlide(lesson.slides[0]),ratio=first.pageWidth/first.pageHeight||16/9,deckW=pptx?.inches(13.333333),deckH=deckW/ratio;
 if(pptx)pptx.setSlideSize(deck,{width:deckW,height:Math.round(deckH)});
 try{for(const [index,original]of lesson.slides.entries()){
  onProgress(index,lesson.slides.length);const slide=presentationSlide(original),aspect=slide.pageWidth/slide.pageHeight||16/9,w=Math.min(1280,1280*aspect),h=w/aspect;host.style.width=w+'px';host.style.height=h+'px';
  await loadSlideFonts(slide,lesson.customFonts);host.innerHTML=slide.kind==='document'?`<img src="${slide.image}" style="width:100%;height:100%;object-fit:contain">`:canvasMarkup(slide);await models.mount(slide.kind==='canvas'?host:null,slide);for(const e of slide.elements||[]){if(e.type==='simulation'&&e.simulation==='custom'&&e.customSim?.html){const node=[...host.querySelectorAll('[data-object-id]')].find(n=>n.dataset.objectId===e.id);if(node)node.innerHTML=customSimMarkup(e.customSim,{interactive:false});}}simulations.mount(host);simulations.dispose();
  for(const node of host.querySelectorAll('.simulation-widget[data-simulation]'))cleanSimulation(node);
  await Promise.all([...host.querySelectorAll('img')].map(img=>img.decode().catch(()=>{throw Error('Uma imagem não abriu para exportar. Envie a imagem como arquivo no editor.');})));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const gifs = new Map();
  if(pptx)for(const e of slide.elements||[]){if(e.type!=='simulation'||e.simulation==='custom')continue;const object=[...host.querySelectorAll('[data-object-id]')].find(n=>n.dataset.objectId===e.id),node=object?.querySelector('.simulation-widget[data-simulation]');if(node){const animation=await simulationGif(node);if(animation)gifs.set(e.id,animation);}}
  for (const [id, viewer] of models.viewers) {
   if (!viewer.renderer || viewer.el.dataset.customLoaded === 'error') throw Error('Não foi possível renderizar um modelo 3D para exportação. Confira se ele abre no slide.');
   viewer.resize();
   viewer.detail.remove();
   viewer.el.closest('.canvas-object')?.querySelector('.canvas-explode')?.remove();
   if (pptx) gifs.set(id, await modelGif(viewer));
   else {
    viewer.renderer.render(viewer.scene, viewer.camera);
    const image = new Image();
    image.src = viewer.renderer.domElement.toDataURL('image/png');
    image.style.cssText = viewer.renderer.domElement.style.cssText;
    await image.decode();
    viewer.renderer.domElement.replaceWith(image);
   }
  }
  const fontEmbedCSS=await slideFontCSS(slide,lesson.customFonts),target=host.querySelector('.slide-canvas')||host,options={fontEmbedCSS,pixelRatio:1,width:w,height:h,preferredFontFormat:'woff2',style:{width:w+'px',height:h+'px',transform:'none'}};
  if(pngOnly){
   const name=(slide.title||'Slide').replace(/[^\p{L}\p{N}_ -]/gu,'').slice(0,80)||'Slide';
   const png=await toPng(target,options);
   onProgress(1,1);
   save(bytes(png),name+'.png','image/png');
   return;
  }
  if(pdf){const png=await toPng(target,options),embedded=await deck.embedPng(png),page=deck.addPage([w*.75,h*.75]);page.drawImage(embedded,{x:0,y:0,width:w*.75,height:h*.75});}
  else{
   const out=pptx.addBlankSlide(deck);pptx.setSlideBackground(out,slide.background||'#ffffff');const scale=Math.min(deckW/w,deckH/h),dx=(deckW-w*scale)/2,dy=(deckH-h*scale)/2,map=new Map();
   if(slide.kind==='canvas'&&(slide.visualTheme||slide.backgroundFill?.mode==='gradient')){
    const background=await toPng(target,{...options,filter:node=>!node.classList?.contains('canvas-object')});
    pptx.addSlideImage(out,bytes(background),{x:Math.round(dx),y:Math.round(dy),w:Math.round(w*scale),h:Math.round(h*scale),format:'png',name:'Fundo do slide'});
   }
   if(slide.kind==='document'){const png=await toPng(target,options);pptx.addSlideImage(out,bytes(png),{x:Math.round(dx),y:Math.round(dy),w:Math.round(w*scale),h:Math.round(h*scale),format:'png'});}
   else for(const e of slide.elements){const rect={x:Math.round(dx+e.x/100*w*scale),y:Math.round(dy+e.y/100*h*scale),w:Math.max(1,Math.round(e.w/100*w*scale)),h:Math.max(1,Math.round(e.h/100*h*scale))};let shape;
    if(e.type==='text'){
     // O texto pode passar da caixa no editor (lá ele transborda e continua visível).
     // PowerPoint e Canva cortam o que sobra, então a caixa exportada cresce até caber tudo.
     const textNode=[...host.querySelectorAll('[data-object-id]')].find(n=>n.dataset.objectId===e.id),inner=textNode?.querySelector('.canvas-text');
     if(inner&&textNode.clientHeight){
      const probe=inner.cloneNode(true);probe.style.cssText+=';position:absolute;visibility:hidden;height:auto;min-height:0;max-height:none;inset:auto;width:'+inner.clientWidth+'px';
      inner.parentNode.append(probe);const needed=probe.scrollHeight/textNode.clientHeight*rect.h*1.06;probe.remove();
      if(needed>rect.h){const extra=Math.round(needed-rect.h);if(e.verticalAlign==='center')rect.y-=Math.round(extra/2);else if(e.verticalAlign==='end')rect.y-=extra;rect.h+=extra;}
     }
     shape=pptx.addSlideTextBox(out,{...rect,text:e.text,name:e.role==='title'?'Título':'Texto'});pptx.setShapeTextFormat(shape,{font:lesson.customFonts?.find(f=>f.family===e.fontFamily)?.name||e.fontFamily||'Arial',size:e.fontSize*(w/1280)*scale/914400*72,color:e.color,bold:e.bold,italic:e.italic});pptx.setShapeTextMargins(shape,{top:Math.round((e.textPadding?.[0]||0)*w/1280*scale),right:Math.round((e.textPadding?.[1]||0)*w/1280*scale),bottom:Math.round((e.textPadding?.[2]||0)*w/1280*scale),left:Math.round((e.textPadding?.[3]||0)*w/1280*scale)});pptx.setShapeTextAnchor(shape,e.verticalAlign==='center'?'center':e.verticalAlign==='end'?'bottom':'top');for(let i=0;i<pptx.getShapeParagraphElements(shape).length;i++)pptx.setParagraphAlignment(shape,i,e.align||'left');}
    else if(gifs.has(e.id)) shape=pptx.addSlideImage(out,gifs.get(e.id),{...rect,format:'gif',name:e.type==='simulation'?'Experimento animado':'Modelo 3D'});
    else if(e.type==='image'&&/^data:image\/gif;base64,/i.test(e.image||'')&&!(Number(e.imageZoom||1)!==1||Number(e.imageX)||Number(e.imageY))&&(!e.imageBackground||e.imageBackground==='transparent')){
     const img=await loadImage(e.image),iw=img.naturalWidth,ih=img.naturalHeight;let box={...rect};
     if(e.imageFit!=='fill'&&e.imageFit!=='cover'&&iw&&ih){const k=Math.min(rect.w/iw,rect.h/ih);box.w=Math.round(iw*k);box.h=Math.round(ih*k);box.x+=Math.round((rect.w-box.w)/2);box.y+=Math.round((rect.h-box.h)/2);}
     shape=pptx.addSlideImage(out,bytes(e.image),{...box,format:'gif',name:e.imageAlt||'GIF animado'});
     if(e.imageFit==='cover'&&iw&&ih){const imageRatio=iw/ih,boxRatio=rect.w/rect.h;if(imageRatio>boxRatio){const crop=(1-boxRatio/imageRatio)/2;pptx.setShapeImageCrop(shape,{left:crop,right:crop,top:0,bottom:0});}else{const crop=(1-imageRatio/boxRatio)/2;pptx.setShapeImageCrop(shape,{left:0,right:0,top:crop,bottom:crop});}}
    }
    else if(e.type==='image'&&e.image){shape=pptx.addSlideImage(out,bytes(await imageElementPng(e,Math.max(1,e.w/100*w),Math.max(1,e.h/100*h))),{...rect,format:'png',name:e.imageAlt||'Imagem'});}
    else{
     // Formas e experimentos: fotografa o slide inteiro só com este objeto e
     // recorta a área dele. Fotografar o objeto solto saía deslocado ou vazio.
     if(!target.dataset.exportBare){target.dataset.exportBare='true';target.removeAttribute('data-visual-theme');target.style.setProperty('background','none','important');}
     const node=[...host.querySelectorAll('[data-object-id]')].find(n=>n.dataset.objectId===e.id);
     if(!node)continue;
     const previous=node.style.transform;node.style.transform='none';
     let full;
     try{full=await toPng(target,{...options,filter:item=>!item.classList?.contains('canvas-object')||item===node});}
     finally{node.style.transform=previous;}
     shape=pptx.addSlideImage(out,bytes(await cropPng(full,e.x/100*w,e.y/100*h,Math.max(1,e.w/100*w),Math.max(1,e.h/100*h))),{...rect,format:'png',name:e.imageAlt||e.type});
    }
    if(e.rotation)pptx.setShapeRotation(shape,e.rotation);map.set(e.id,shape);
   }
   let group=-1;for(const animation of slide.animations||[]){const shape=map.get(animation.id);if(!shape)continue;try{pptx.setShapeAnimation(shape,{effect:animation.effect,start:animation.group>0&&animation.group>group?'click':'withPrevious',durationMs:animation.duration,delayMs:animation.delay});group=animation.group;}catch{/* The visual and editable text still export if an effect is unavailable. */}}
  }
  models.mount(null,null);onProgress(index+1,lesson.slides.length);
 }
 const name=((lesson.title||'Aula').replace(/[^\p{L}\p{N}_ -]/gu,'').slice(0,80)||'Aula')+'.'+format,mime=pdf?'application/pdf':'application/vnd.openxmlformats-officedocument.presentationml.presentation';const data=pdf?await deck.save():await pptx.savePresentation(deck);if(download)save(data,name,mime);return {blob:new Blob([data],{type:mime}),name};
 }finally{models.mount(null,null);simulations.mount(null);host.remove();}
}
