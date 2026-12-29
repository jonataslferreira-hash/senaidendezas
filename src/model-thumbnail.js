import { HardwareViewer } from './lazy-viewer.js';
import { presentationSlide } from './slide-display.js';

// Uma renderização por modelo, compartilhada pelas miniaturas; não mantém
// dezenas de contextos WebGL abertos enquanto se rola a lista de slides.
export class ModelThumbnails {
 constructor(){this.cache=new Map();this.queue=Promise.resolve();}
 key(element){
  const m=element.customModel;if(element.model!=='custom')return 'builtin:'+element.model;
  // Include the whole inline model in a compact fingerprint, not just its suffix.
  let hash=2166136261;for(const c of m?.data||'')hash=Math.imul(hash^c.charCodeAt(0),16777619);
  return JSON.stringify(['custom',m?.assetId,m?.name,m?.format,m?.data?.length,hash>>>0]);
 }
 image(element){
  const key=this.key(element);if(this.cache.has(key))return this.cache.get(key);
  const result=this.queue.then(async()=>{
   if(element.model==='custom'&&!element.customModel)return '';
   const viewer=new HardwareViewer({defer:true});viewer.el.style.cssText='position:fixed;left:-10000px;top:0;width:320px;height:180px;pointer-events:none';document.body.append(viewer.el);
   try{
    if(element.model==='custom')await viewer.setCustomModel(element.customModel,element.modelLabel);
    else await viewer.setModel(element.model||'ssd',false);
    if(!viewer.renderer||viewer.el.dataset.customLoaded==='error')return '';
    viewer.setPresentation({modelDetailsHidden:true});viewer.resize();viewer.renderer.render(viewer.scene,viewer.camera);
    return viewer.renderer.domElement.toDataURL('image/png');
   }catch{return '';}finally{viewer.dispose();}
  });
  this.queue=result.catch(()=>{});this.cache.set(key,result);if(this.cache.size>80)this.cache.delete(this.cache.keys().next().value);result.then(url=>{if(!url&&this.cache.get(key)===result)this.cache.delete(key);});return result;
 }
 mount(root,slides){
  for(const thumb of root?.querySelectorAll('[data-thumbnail-slide]')||[]){
   const item=slides?.find(s=>s.id===thumb.dataset.thumbnailSlide);if(!item)continue;
   const models=(presentationSlide(item).elements||[]).filter(e=>e.type==='model');
   [...thumb.querySelectorAll('[data-canvas-model]')].forEach(slot=>{const element=models.find(model=>model.id===slot.dataset.canvasModel);if(!element)return;const key=this.key(element);slot.dataset.thumbKey=key;
    this.image(element).then(url=>{if(!url||!slot.isConnected||slot.dataset.thumbKey!==key)return;const img=document.createElement('img');img.src=url;img.alt='';img.className='model-thumbnail-image';slot.replaceChildren(img);});
   });
  }
 }
}
