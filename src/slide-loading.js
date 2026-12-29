import brandUrl from './assets/brand.svg';

// A troca de slide não bloqueia o editor; acompanhamos recursos em segundo
// plano para avisar sobre falhas sem exibir uma tela de carregamento.
function waitForImage(image, signal) {
  return new Promise((resolve, reject) => {
    let observer;
    const finish = (error) => {
      observer?.disconnect();image.removeEventListener('load', loaded);image.removeEventListener('error', failed);signal.removeEventListener('abort', aborted);
      error ? reject(error) : resolve();
    };
    const loaded=()=>finish();
    const failed=()=>finish(Error('Imagem indisponível'));
    const aborted=()=>finish(Error('Carregamento interrompido'));
    if(signal.aborted)return aborted();
    image.addEventListener('load',loaded,{once:true});image.addEventListener('error',failed,{once:true});signal.addEventListener('abort',aborted,{once:true});
    observer=new MutationObserver(()=>{
      if(image.alt?.includes('não está neste navegador') || image.alt?.includes('Não foi possível ler'))failed();
      else if(image.getAttribute('src') && image.complete)image.naturalWidth ? loaded() : failed();
    });
    observer.observe(image,{attributes:true,attributeFilter:['src','alt']});
    if(image.getAttribute('src')&&image.complete)image.naturalWidth?loaded():failed();
  });
}

export class SlideLoading {
  constructor(studio){this.studio=studio;this.current=null;}
  cancel(){if(this.current){const pending=this.current;this.current=null;pending.controller.abort();}}
  async select(index,{force=false}={}){
    const studio=this.studio, lesson=studio.draft;
    if(!lesson||!Number.isInteger(index)||index<0||index>=lesson.slides.length||(!force&&index===studio.index))return;
    this.cancel();
    const controller=new AbortController(),pending={controller,index,lesson,startedAt:performance.now()};this.current=pending;
    let timedOut=false;
    const timer=setTimeout(()=>{timedOut=true;controller.abort();},15000);
    try{
      studio.index=index;studio.designer.selected='';studio.designer.mobilePanel='';studio.designer.mobileLayersOpen=false;
      studio.writeRoute(studio.view,lesson.id,true);studio.callbacks.render();
      const stage=studio.root.querySelector('.designer-stage');
      const images=[...(stage?.querySelectorAll('img[src],img[data-asset-id]')||[])];
      const tasks=[...(studio.designer.loadingTasks||[]),...images.map(image=>waitForImage(image,controller.signal))];
      const abort=new Promise(resolve=>controller.signal.addEventListener('abort',()=>resolve('abort'),{once:true}));
      const work=Promise.allSettled(tasks.map(task=>Promise.resolve(task).then(result=>{
        if(Array.isArray(result)&&result.some(item=>item?.status==='rejected'))throw Error('Fonte indisponível');
      })));
      const results=await Promise.race([work,abort]);
      const incomplete=results==='abort'?timedOut:results.some(result=>result.status==='rejected');
      if(this.current===pending && studio.draft===lesson && studio.view==='editor' && studio.index===index && incomplete)
        studio.callbacks.toast('Alguns recursos do slide não terminaram de carregar. Confira a conexão ou o arquivo.');
    }finally{
      clearTimeout(timer);
      if(this.current===pending){
        // O indicador próprio não pisca em recursos já prontos; ainda assim,
        // permanece visível o suficiente para a troca rápida de slides.
        const remaining=Math.max(0,240-(performance.now()-pending.startedAt));
        if(remaining)await new Promise(resolve=>setTimeout(resolve,remaining));
        if(this.current===pending){
          this.current=null;
          if(studio.draft===lesson&&studio.view==='editor'&&studio.index===index){
            const identity=studio.root.querySelector('.item-identity[data-slide-loading="true"]');
            identity?.removeAttribute('data-slide-loading');identity?.removeAttribute('aria-busy');
            identity?.querySelector('.slide-info-loading')?.remove();
          }
        }
      }
    }
  }
}

// O total de páginas só é conhecido depois da leitura inicial do arquivo.
export function importLoading(controller){
  const node=document.createElement('div');node.className='site-loading import-loading';node.setAttribute('role','status');node.setAttribute('aria-live','polite');
  node.innerHTML=`<div class="site-loading-content"><div class="site-loading-logo"><span class="site-loading-orbit" aria-hidden="true"></span><img src="${brandUrl}" alt="Storage Lab"></div><div class="site-loading-copy"><strong>Preparando seus slides</strong><span data-loading-detail>Abrindo o arquivo…</span></div><div class="site-loading-bar is-indeterminate" role="progressbar" aria-label="Progresso da importação"><span></span></div><small data-loading-count>Preparando arquivo</small><button class="site-loading-cancel" type="button">Cancelar importação</button></div>`;
  document.body.append(node);node.querySelector('button').addEventListener('click',()=>{controller.abort();node.querySelector('button').disabled=true;node.querySelector('[data-loading-detail]').textContent='Cancelando…';});
  const bar=node.querySelector('[role=progressbar]'),fill=bar.querySelector('span'),count=node.querySelector('[data-loading-count]');let total=0;
  return {
    progress(done,pages){
      if(!pages)return;
      total=pages+1;const value=Math.min(Math.max(done,0),pages);
      bar.classList.remove('is-indeterminate');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax',String(total));bar.setAttribute('aria-valuenow',String(value));bar.setAttribute('aria-valuetext',`${value} de ${pages} slides preparados`);fill.style.width=`${value/total*100}%`;
      node.querySelector('[data-loading-detail]').textContent=value<pages?'Preparando slide '+(value+1)+' de '+pages:'Guardando a apresentação…';count.textContent=`${value} de ${pages} slides prontos`;
    },
    complete(){if(total){bar.setAttribute('aria-valuenow',String(total));bar.setAttribute('aria-valuetext','Importação concluída');fill.style.width='100%';count.textContent='Apresentação pronta';}},
    close(){node.classList.add('is-leaving');setTimeout(()=>node.remove(),180);}
  };
}
