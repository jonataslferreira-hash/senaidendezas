(() => {
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  const button = document.querySelector('[data-theme-toggle]');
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
