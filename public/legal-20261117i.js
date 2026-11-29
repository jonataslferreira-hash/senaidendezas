(() => {
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  const copyrightYear = document.querySelector('[data-copyright-year]');
  if (copyrightYear) copyrightYear.textContent = String(new Date().getFullYear());
  const button = document.querySelector('[data-theme-toggle]');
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
  // A animação começa perto do centro da tela e é repetida ao voltar ao trecho.
  // Sem JavaScript o destaque já aparece completo. A preferência explícita
  // da página por movimento automático prevalece sobre a configuração do sistema.
  const highlights = document.querySelectorAll('.reading-highlight');
  if ('IntersectionObserver' in window && (root.dataset.legalMotion === 'on' || !window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    const reading = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting && entry.target.classList.contains('highlight-pending')) {
        const highlight = entry.target;
        // Aguardar a pintura do estado inicial permite ver o traço nascer.
        requestAnimationFrame(() => requestAnimationFrame(() => {
          const rect = highlight.getBoundingClientRect();
          if (rect.bottom <= 0 || rect.top >= window.innerHeight) return;
          highlight.classList.replace('highlight-pending', 'highlight-visible');
        }));
      }
    }, { rootMargin: '-15% 0px -25% 0px', threshold: 0 });
    const outside = new IntersectionObserver(entries => {
      for (const entry of entries) if (!entry.isIntersecting) {
        entry.target.classList.remove('highlight-visible');
        entry.target.classList.add('highlight-pending');
      }
    });
    highlights.forEach(highlight => {
      const phrase = highlight.textContent;
      const screenReader = document.createElement('span');
      screenReader.className = 'reading-sr-only';
      screenReader.textContent = phrase;
      const visual = document.createElement('span');
      visual.setAttribute('aria-hidden', 'true');
      const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('pt-BR', {granularity:'grapheme'}) : null;
      const letters = value => segmenter ? Array.from(segmenter.segment(value), item => item.segment) : Array.from(value);
      const count = letters(phrase).length;
      let index = 0;
      for (const part of phrase.split(/(\s+)/u)) {
        if (!part) continue;
        const group = document.createElement('span');
        if (!/^\s+$/u.test(part)) group.className = 'reading-word';
        for (const character of letters(part)) {
          const letter = document.createElement('span');
          letter.className = 'reading-letter';
          letter.style.setProperty('--letter-delay', `${Math.round(index++ * 900 / Math.max(1, count - 1))}ms`);
          letter.textContent = character;
          group.append(letter);
        }
        visual.append(group);
      }
      highlight.replaceChildren(screenReader, visual);
      highlight.classList.add('highlight-letters','highlight-pending');
      reading.observe(highlight); outside.observe(highlight);
    });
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
