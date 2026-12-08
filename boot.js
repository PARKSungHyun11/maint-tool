(() => {
  const root = document.getElementById('root');
  const updateViewport = () => document.documentElement?.style.setProperty('--app-height', `${window.visualViewport?.height || window.innerHeight}px`);
  updateViewport();
  window.visualViewport?.addEventListener('resize', updateViewport);
  window.addEventListener('resize', updateViewport);
  const recovery = () => {
    if (!root.querySelector('[data-startup]')) return;
    root.querySelector('[data-startup]').dataset.failed = '';
    root.querySelector('[role="status"]').textContent = 'Unable to load Aircraft Timer. Check your connection and try again.';
    root.querySelector('button').hidden = false;
  };
  root.querySelector('button').addEventListener('click', () => location.reload());
  window.addEventListener('error', recovery);
  const load = (src, timeout) => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timer = setTimeout(() => { script.remove(); reject(new Error('Loading timed out')); }, timeout);
    script.src = src;
    script.onload = () => { clearTimeout(timer); resolve(); };
    script.onerror = () => { clearTimeout(timer); reject(new Error('Loading failed')); };
    document.head.appendChild(script);
  });
  const appSrc = document.querySelector('script[data-app-src]').dataset.appSrc;
  load(appSrc, 12000).catch(recovery);
  setTimeout(recovery, 16000);
  if ('serviceWorker' in navigator && window.isSecureContext && !window.Capacitor?.isNativePlatform?.()) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
  }
})();
