const CACHE = 'maint-shell-20261115-BUILD_ID';
// Replaced by the build after all public assets are finalized.
const ASSET_DIGESTS = /*APP_ASSET_DIGESTS*/ {};
const MAX_ASSET_BYTES = 8 * 1024 * 1024;
const BASE = self.registration.scope.endsWith('/')
  ? self.registration.scope.slice(0, -1)
  : self.registration.scope;
const assetUrl = path => new URL(path, `${BASE}/`).pathname;
const STATIC = [
  assetUrl('./'),
  assetUrl('./index.html'),
  assetUrl('./boot.js'),
  assetUrl('./theme.js'),
  assetUrl('./config.js'),
  assetUrl('./app.js'),
  assetUrl('./manifest.json'),
  assetUrl('./privacy.html'),
  assetUrl('./support.html'),
  assetUrl('./support-ko.html'),
  assetUrl('./terms.html'),
  assetUrl('./legal.css'),
  assetUrl('./icon-aircraft-time-uppercase-192.png'),
  assetUrl('./icon-aircraft-time-uppercase-512.png'),
  assetUrl('./brand-wordmark.png'),
  assetUrl('./watch-preview.png'),
  assetUrl('./watch-time.png'),
  assetUrl('./watch-nef.png'),
  assetUrl('./watch-fuel.png'),
  assetUrl('./watch-step-1.png'),
  assetUrl('./watch-step-2.jpg'),
  assetUrl('./watch-step-3.jpg'),
  assetUrl('./league-spartan.woff2')
];
const LEGACY = ['maint-v1', 'maint-v2-actime', 'maint-v3-aircraft-time', 'maint-v4-aircraft-time-uppercase', 'maint-v5-auto-local-time'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(cache => Promise.all(STATIC.map(path =>
    fetchShell(new Request(new URL(path, self.registration.scope).href), path, cache)
  ))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(k => k !== CACHE && (k.startsWith('maint-shell-') || LEGACY.includes(k)))
    .map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

async function fetchShell(request, path, cache) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    let response = await fetch(request, { signal: controller.signal, cache: 'no-cache' });
    response = await verifyAssetResponse(response, path);
    await cache.put(new URL(path, self.registration.scope).href, response.clone());
    return response;
  } finally {
    clearTimeout(timer);
  }
}

async function verifyAssetResponse(response, path) {
  const mime = (response.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  const privateResponse = /(?:^|,)\s*(?:private|no-store)\b/i.test(response.headers.get('Cache-Control') || '');
  const html = path === assetUrl('./') || path.endsWith('.html');
  const javascript = path.endsWith('.js');
  const json = path.endsWith('.json');
  const png = path.endsWith('.png');
  const css = path.endsWith('.css');
  if (response.status !== 200 || response.type === 'opaque' || privateResponse
    || (javascript && !['application/javascript', 'text/javascript', 'application/ecmascript', 'text/ecmascript'].includes(mime))
    || (html && mime !== 'text/html')
    || (json && !['application/json', 'application/manifest+json'].includes(mime))
    || (css && mime !== 'text/css')
    || (png && mime !== 'image/png')) throw new Error('Invalid app asset response');

  if (response.url) {
    const final = new URL(response.url);
    const aliases = html ? [path, path.replace(/\.html$/, '')] : [path];
    if (path === assetUrl('./index.html')) aliases.push(assetUrl('./'));
    if (path === assetUrl('./')) aliases.push(assetUrl('./index.html'));
    if (final.origin !== self.location.origin || !aliases.includes(final.pathname)) {
      throw new Error('Disallowed app asset redirect');
    }
  }

  // Consume with a hard bound before hashing/caching; never trust Content-Length alone.
  const chunks = [];
  let size = 0;
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Empty app asset response');
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_ASSET_BYTES) throw new Error('App asset exceeds size limit');
      chunks.push(value);
    }
  } catch (error) {
    reader.cancel().catch(() => {});
    throw error;
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  if (Object.keys(ASSET_DIGESTS).length) {
    const key = path.slice(new URL(self.registration.scope).pathname.length) || 'index.html';
    const expected = ASSET_DIGESTS[key];
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const actual = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
    if (!expected || actual !== expected) throw new Error('App asset integrity mismatch');
  }
  // Fetch has decoded transfer compression. Synthetic cached responses must say so.
  const headers = new Headers(response.headers);
  for (const key of ['content-encoding', 'content-length', 'transfer-encoding']) headers.delete(key);
  response = new Response(bytes, { status: 200, statusText: response.statusText, headers });
  return response;
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || e.request.headers?.has('range') || e.request.headers?.has('authorization')) return;
  const url = new URL(e.request.url);
  const path = ['privacy', 'support', 'support-ko', 'terms'].some(name => url.pathname === assetUrl(`./${name}`))
    ? `${url.pathname}.html` : url.pathname;
  if (url.origin !== self.location.origin || !STATIC.includes(path)
    || ['code', 'access_token', 'refresh_token', 'token', 'token_hash', 'error', 'error_description', 'state'].some(k => url.searchParams.has(k))) return;

  // The installed release is immutable. A new worker installs the next release.
  e.respondWith(caches.open(CACHE).then(async cache => {
    const key = new URL(path, self.registration.scope).href;
    const cached = await cache.match(key);
    if (cached) {
      try { return await verifyAssetResponse(cached, path); }
      catch { await cache.delete(key); }
    }
    if (e.request.mode === 'navigate' && path === assetUrl('./')) {
      const index = assetUrl('./index.html');
      const indexKey = new URL(index, self.registration.scope).href;
      const shell = await cache.match(indexKey);
      if (shell) {
        try { return await verifyAssetResponse(shell, index); }
        catch { await cache.delete(indexKey); }
      }
    }
    // Fetch the canonical public asset, never a visitor's query or request headers.
    return fetchShell(new Request(key, { credentials: 'omit' }), path, cache);
  }));
});
