// ES2017 syntax only: this file has to run on an outdated Android WebView to say what is wrong.
(() => {
  const root = document.getElementById('root');
  const viewport = window.visualViewport;
  const updateViewport = () => {
    if (document.documentElement) document.documentElement.style.setProperty('--app-height', `${(viewport && viewport.height) || window.innerHeight}px`);
  };
  updateViewport();
  if (viewport) viewport.addEventListener('resize', updateViewport);
  window.addEventListener('resize', updateViewport);
  const recovery = () => {
    if (!root.querySelector('[data-startup]')) return;
    root.querySelector('[data-startup]').dataset.failed = '';
    root.querySelector('[role="status"]').textContent = 'Unable to load Aircraft Timer. Check your connection and try again.';
    root.querySelector('button').hidden = false;
  };
  // CSS inset needs Chrome/WebView 87 or Safari 14.1; without it sheets and menus have no size.
  if (window.CSS && window.CSS.supports && !window.CSS.supports('inset', '0')) {
    recovery();
    root.querySelector('[role="status"]').textContent = 'Aircraft Timer needs a newer web engine. Update "Android System WebView" and "Chrome" in the Play Store, then open the app again.';
  }
  root.querySelector('button').addEventListener('click', () => location.reload());
  if (root.querySelector('button').hidden === false) return;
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
  if ('serviceWorker' in navigator && window.isSecureContext && !(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
  }
})();
