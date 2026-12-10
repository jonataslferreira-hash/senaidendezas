(() => {
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  const button = document.querySelector('[data-theme-toggle]');
  const motionSystem = window.matchMedia('(prefers-reduced-motion: reduce)');
  const motionButton = document.querySelector('[data-motion-toggle]');
  let motionChoice = null;
  try { const saved = localStorage.getItem('sl-legal-motion'); if (saved === 'on' || saved === 'off') motionChoice = saved; } catch { /* preferência da aba permanece disponível */ }
  function applyMotion() {
    const value = motionChoice || (motionSystem.matches ? 'off' : 'on');
    root.dataset.legalMotion = value;
    if (motionButton) {
      const label = value === 'on' ? 'Pausar animações' : 'Ativar animações';
      motionButton.setAttribute('aria-label', label);
      motionButton.setAttribute('aria-pressed', String(value === 'on'));
      motionButton.title = label;
      motionButton.querySelector('.motion-label').textContent = label;
      motionButton.querySelector('.motion-icon').textContent = value === 'on' ? 'Ⅱ' : '▶';
    }
  }
  applyMotion();
  motionButton?.addEventListener('click', () => {
    motionChoice = root.dataset.legalMotion === 'on' ? 'off' : 'on';
    try { localStorage.setItem('sl-legal-motion', motionChoice); } catch { /* ainda funciona nesta aba */ }
    applyMotion();
  });
  motionSystem.addEventListener('change', () => { if (!motionChoice) applyMotion(); });
  const themes = new Set(['violet','ocean','forest','rose','sunset','amber','teal','indigo','prism','lagoon','ember','nebula']);
  function applyPalette() {
    let value = 'violet';
    try { value = localStorage.getItem('sl-active-profile-theme') || value; } catch { /* navegador sem armazenamento */ }
    root.dataset.palette = themes.has(value) ? value : 'violet';
  }
  applyPalette();
  window.addEventListener('storage', event => { if (event.key === 'sl-active-profile-theme' || event.key === null) applyPalette(); });
  const progress = document.querySelector('.reading-progress');
  const progressFill = progress?.querySelector('span');
  let frame = 0;
  function updateProgress() {
    frame = 0;
    const max = Math.max(0, root.scrollHeight - window.innerHeight);
    const percent = max ? Math.min(100, Math.max(0, window.scrollY / max * 100)) : 100;
    if (progressFill) progressFill.style.transform = `scaleX(${percent / 100})`;
    progress?.setAttribute('aria-valuenow', String(Math.round(percent)));
  }
  function scheduleProgress() { if (!frame) frame = requestAnimationFrame(updateProgress); }
  window.addEventListener('scroll', scheduleProgress, { passive: true });
  window.addEventListener('resize', scheduleProgress, { passive: true });
  scheduleProgress();
  const hero = document.querySelector('.hero');
  if (hero && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => hero.classList.toggle('motion-paused', !entries[0].isIntersecting));
    observer.observe(hero);
  }
  let chosen = false;
  function setTheme(theme) {
    root.dataset.theme = theme;
    const label = theme === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro';
    if (button) { button.setAttribute('aria-label', label); button.title = label; }
  }
  setTheme(system.matches ? 'dark' : 'light');
  button?.addEventListener('click', () => { chosen = true; setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'); });
  system.addEventListener('change', event => { if (!chosen) setTheme(event.matches ? 'dark' : 'light'); });
})();
