// Runs before first paint: data-theme on <html> picks the colour set in index.html.
// Setting (aircraftTimeTheme): "light" | "dark" | "auto" = follow the device; unset (first install) = light.
(() => {
  const media = matchMedia('(prefers-color-scheme: dark)');
  const apply = () => {
    let mode = null;
    try { mode = localStorage.getItem('aircraftTimeTheme'); } catch {}
    document.documentElement.dataset.theme = mode === 'dark' || (mode === 'auto' && media.matches) ? 'dark' : 'light';
  };
  apply();
  media.addEventListener?.('change', apply);
  window.applyTheme = apply;
})();
