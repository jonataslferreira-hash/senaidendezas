import brandUrl from './assets/brand.svg';

// Mostramos apenas etapas que realmente terminaram: renderização, fontes,
// modelos e imagens do slide. Nunca estimamos bytes ou porcentagens de rede.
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
  cancel(){if(this.current){this.current.controller.abort();this.current.node.remove();this.current=null;}}
  async select(index){
    const studio=this.studio, lesson=studio.draft;
    if(!Number.isInteger(index)||index<0||index>=lesson.slides.length||index===studio.index)return;
    this.cancel();
    const controller=new AbortController(),node=document.createElement('div');
    node.className='site-loading slide-loading';node.setAttribute('role','status');node.setAttribute('aria-live','polite');
    node.innerHTML=`<div class="site-loading-content"><div class="site-loading-logo"><span class="site-loading-orbit" aria-hidden="true"></span><img src="${brandUrl}" alt="Storage Lab"></div><div class="site-loading-copy"><strong>Preparando seu slide</strong><span data-loading-detail>Organizando o conteúdo…</span></div><div class="site-loading-bar is-indeterminate" role="progressbar" aria-label="Carregamento do slide"><span></span></div><small data-loading-count>Aguarde um instante</small></div>`;
    document.body.append(node);this.current={controller,node};
    const timer=setTimeout(()=>controller.abort(),15000);
    let incomplete=false;
    try{
      await new Promise(resolve=>requestAnimationFrame(resolve));
      if(controller.signal.aborted||studio.draft!==lesson||studio.view!=='editor')return;
      studio.index=index;studio.designer.selected='';studio.designer.mobilePanel='';studio.designer.mobileLayersOpen=false;
      studio.writeRoute(studio.view,lesson.id,true);studio.callbacks.render();
      const stage=studio.root.querySelector('.designer-stage');
      const images=[...(stage?.querySelectorAll('img[src],img[data-asset-id]')||[])];
      const tasks=[...(studio.designer.loadingTasks||[]),...images.map(image=>waitForImage(image,controller.signal))];
      const total=1+tasks.length,bar=node.querySelector('[role=progressbar]'),fill=bar.querySelector('span'),count=node.querySelector('[data-loading-count]');
      let done=1;
      bar.classList.remove('is-indeterminate');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax',String(total));
      const paint=()=>{bar.setAttribute('aria-valuenow',String(done));bar.setAttribute('aria-valuetext',`${done} de ${total} etapas concluídas`);fill.style.width=`${done/total*100}%`;count.textContent=`${done} de ${total} etapas prontas`;};
      paint();node.querySelector('[data-loading-detail]').textContent='Carregando conteúdo do slide';
      const abort=new Promise(resolve=>controller.signal.addEventListener('abort',()=>resolve('abort'),{once:true}));
      const work=Promise.allSettled(tasks.map(task=>Promise.resolve(task).then(result=>{
        if(Array.isArray(result)&&result.some(item=>item.status==='rejected'))throw Error('Fonte indisponível');
        if(!controller.signal.aborted){done++;paint();}
      })));
      const results=await Promise.race([work,abort]);
      incomplete=results==='abort'||results.some(result=>result.status==='rejected');
      if(this.current?.node===node && incomplete)studio.callbacks.toast('Alguns recursos do slide não terminaram de carregar. Confira a conexão ou o arquivo.');
    }finally{
      clearTimeout(timer);
      if(this.current?.node===node){
        node.classList.add('is-leaving');
        setTimeout(()=>node.remove(),180);
        this.current=null;
      } else node.remove();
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
