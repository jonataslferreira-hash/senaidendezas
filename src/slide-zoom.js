// Zoom apenas do palco do editor. Não altera o documento nem o zoom da página.
export class SlideZoom {
  constructor(designer) {
    this.designer=designer;this.state={scale:1,x:0,y:0};this.points=new Map();this.gesture=null;this.locked=false;
    const root=designer.studio.root;
    root.addEventListener('pointerdown',event=>this.down(event),true);
    root.addEventListener('pointermove',event=>this.move(event),true);
    root.addEventListener('pointerup',event=>this.end(event),true);
    root.addEventListener('pointercancel',event=>this.end(event),true);
    root.addEventListener('scroll',event=>{const viewport=event.target;if(viewport.matches?.('.designer-zoom-viewport')&&viewport===root.querySelector('.designer-zoom-viewport')){this.state.x=viewport.scrollLeft;this.state.y=viewport.scrollTop;}},true);
    root.addEventListener('click',event=>{
      const button=event.target.closest('[data-slide-zoom]');if(!button)return;
      const viewport=button.closest('.designer-stage-wrap')?.querySelector('.designer-zoom-viewport');if(!viewport)return;
      const action=button.dataset.slideZoom;
      this.set(viewport,action==='reset'?1:this.state.scale*(action==='in'?1.25:.8));
    });
  }
  prepare(lessonId,slideId){
    const key=lessonId+':'+slideId;
    if(key!==this.key){this.key=key;this.state={scale:1,x:0,y:0};this.points.clear();this.gesture=null;this.pan=null;this.locked=false;}
    return `--zoom-scale:${this.state.scale}`;
  }
  afterRender(){
    const viewport=this.designer.studio.root.querySelector('.designer-zoom-viewport');
    if(viewport&&matchMedia('(max-width:900px)').matches){viewport.scrollLeft=this.state.x;viewport.scrollTop=this.state.y;}
  }
  set(viewport,scale,cx,cy){
    const stage=viewport.querySelector('.designer-stage');if(!stage)return;
    const area=viewport.getBoundingClientRect(),before=stage.getBoundingClientRect();
    cx??=area.left+area.width/2;cy??=area.top+area.height/2;
    const fx=(cx-before.left)/before.width,fy=(cy-before.top)/before.height;
    scale=Math.max(1,Math.min(3,scale));this.state.scale=scale;
    viewport.style.setProperty('--zoom-scale',scale);
    const after=stage.getBoundingClientRect();
    viewport.scrollLeft+=after.left+fx*after.width-cx;
    viewport.scrollTop+=after.top+fy*after.height-cy;
    this.state.x=viewport.scrollLeft;this.state.y=viewport.scrollTop;
    const output=viewport.parentElement.querySelector('[data-slide-zoom-value]');if(output)output.textContent=Math.round(scale*100)+'%';
  }
  cancelDrag(){
    const d=this.designer.drag;if(!d)return;
    // Se o primeiro dedo começou a mover um objeto, devolva-o à posição original.
    if(d.moved&&d.visualBefore?.elements){
      for(const previous of d.visualBefore.elements){
        if(!d.moving.some(item=>item.id===previous.id))continue;
        const current=this.designer.original.elements?.find(item=>item.id===previous.id);if(!current)continue;
        for(const key of ['x','y','w','h','imageFit']){
          if(key in previous)current[key]=previous[key];else delete current[key];
        }
        const node=d.stage.querySelector('[data-object-id="'+CSS.escape(previous.id)+'"]');
        if(node)Object.assign(node.style,{left:previous.x+'%',top:previous.y+'%',width:previous.w+'%',height:previous.h+'%'});
        if(node&&previous.type==='image')node.querySelector('img')?.style.setProperty('object-fit',previous.imageFit||'contain');
      }
      // A primeira movimentação pode converter um slide antigo para canvas.
      // Restaure a versão anterior apenas se não houve outra alteração simultânea.
      if(JSON.stringify(d.visualBefore)===JSON.stringify(this.designer.original)){
        this.designer.studio.draft.slides[this.designer.studio.index]=d.before;
        this.designer.studio.dirty=d.dirtyBefore;
        if(!d.dirtyBefore){clearTimeout(this.designer.studio.autoSaveTimer);this.designer.studio.autoSaveTimer=0;}
        this.designer.studio.paintSaveButton();
      }
    }
    d.stage.removeAttribute('data-guide-x');d.stage.removeAttribute('data-guide-y');this.designer.drag=null;this.designer.lastTap=null;
  }
  down(event){
    if(event.pointerType!=='touch'||!matchMedia('(max-width:900px)').matches)return;
    let viewport=event.target.closest('.designer-zoom-viewport');
    // Selecionar o primeiro objeto pode reposicionar o palco enquanto o segundo
    // dedo chega. Aceite a área original do slide dentro da mesma moldura.
    if(!viewport&&this.points.size===1&&this.firstBounds&&event.target.closest('.designer-stage-wrap')===this.firstWrap){
      const r=this.firstBounds;
      if(event.clientX>=r.left&&event.clientX<=r.right&&event.clientY>=r.top&&event.clientY<=r.bottom)viewport=this.firstWrap.querySelector('.designer-zoom-viewport');
    }
    if(!viewport||event.target.closest('button,input,select,textarea,[contenteditable="true"],[contenteditable="plaintext-only"]')||this.designer.cropPointers.size)return;
    if(!this.points.size){this.firstBounds=viewport.getBoundingClientRect();this.firstWrap=viewport.closest('.designer-stage-wrap');}
    this.points.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(this.points.size===1){
      if(this.state.scale>1&&!event.target.closest('.canvas-object')){
        this.pan={viewport,x:event.clientX,y:event.clientY,left:viewport.scrollLeft,top:viewport.scrollTop};
        try{viewport.setPointerCapture(event.pointerId);}catch{/* eventos sintéticos */}
      }
      return;
    }
    if(this.points.size!==2)return;
    this.pan=null;this.cancelDrag();this.locked=true;
    const [a,b]=[...this.points.values()];
    this.gesture={viewport,scale:this.state.scale,distance:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)),cx:(a.x+b.x)/2,cy:(a.y+b.y)/2};
    try{viewport.setPointerCapture(event.pointerId);}catch{/* eventos sintéticos não têm captura */}
    event.preventDefault();event.stopImmediatePropagation();
  }
  move(event){
    if(!this.points.has(event.pointerId))return;
    this.points.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(!this.locked){
      if(this.pan){const p=this.pan;p.viewport.scrollLeft=p.left+p.x-event.clientX;p.viewport.scrollTop=p.top+p.y-event.clientY;this.state.x=p.viewport.scrollLeft;this.state.y=p.viewport.scrollTop;event.preventDefault();event.stopImmediatePropagation();}
      return;
    }
    event.preventDefault();event.stopImmediatePropagation();
    if(this.points.size<2||!this.gesture)return;
    const [a,b]=[...this.points.values()],g=this.gesture;
    const scale=Math.max(1,Math.min(3,g.scale*Math.hypot(b.x-a.x,b.y-a.y)/g.distance));
    const cx=(a.x+b.x)/2,cy=(a.y+b.y)/2;
    // Preserva o ponto sob os dedos e permite navegar pela área de trabalho.
    this.set(g.viewport,scale,g.cx,g.cy);
    g.viewport.scrollLeft+=g.cx-cx;g.viewport.scrollTop+=g.cy-cy;
    this.state.x=g.viewport.scrollLeft;this.state.y=g.viewport.scrollTop;g.cx=cx;g.cy=cy;
  }
  end(event){
    if(!this.points.has(event.pointerId))return;
    this.points.delete(event.pointerId);
    if(!this.points.size)this.pan=null;
    if(this.locked){event.preventDefault();event.stopImmediatePropagation();if(!this.points.size){this.locked=false;this.gesture=null;}}
    if(!this.points.size){this.firstBounds=null;this.firstWrap=null;}
  }
}
