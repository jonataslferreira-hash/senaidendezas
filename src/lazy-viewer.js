// Keep the mount point stable while the 3D engine loads.
export class HardwareViewer {
  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'hardware-view';
  }
  load() {
    return this.loading ||= import('./models.js').then(({ HardwareViewer }) => {
      if (this.disposed) return;
      this.engine = new HardwareViewer({ defer: true, element: this.el });
      this.engine.setCameraKey(this.key);
      return this.engine;
    }).catch(() => {
      this.loading = null;
      this.el.textContent = 'Não foi possível carregar o visualizador 3D.';
    });
  }
  setCameraKey(key) { this.key = key; this.engine?.setCameraKey(key); }
  setModel(...args) {
    if (this.engine) return this.engine.setModel(...args);
    return this.load().then(engine => {
      if (!engine || this.disposed) return;
      engine.setModel(...args);
      engine.resize();
    });
  }
  async setCustomModel(...args) {
    const engine = this.engine || await this.load();
    if (!engine || this.disposed) return;
    await engine.setCustomModel(...args);
    if (!this.disposed) engine.resize();
  }
  setPresentation(value) {
    if (this.engine) return this.engine.setPresentation(value);
    return this.load().then(engine => { if (!this.disposed) engine?.setPresentation(value); });
  }
  get camera() { return this.engine?.camera; }
  get controls() { return this.engine?.controls; }
  get renderer() { return this.engine?.renderer; }
  get scene() { return this.engine?.scene; }
  get detail() { return this.engine?.detail; }
  get customSource() { return this.engine?.customSource; }
  reset() { this.engine?.reset(); }
  resize() { this.engine?.resize(); }
  invalidate() { this.engine?.invalidate(); }
  dispose() { this.disposed = true; this.engine?.dispose(); this.el.remove(); }
}
