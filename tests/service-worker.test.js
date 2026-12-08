import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import {createHash, webcrypto} from 'node:crypto';
import test from 'node:test';

function worker(fetcher = async () => { throw new Error('offline'); }, digests = {}) {
  const handlers = {}, stores = new Map(), origin = 'https://app.test';
  const key = value => typeof value === 'string' ? new URL(value, origin).href : value.url;
  const cache = name => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name);
    return {
      async match(request, options = {}) {
        const url = key(request);
        for (const [k, value] of store) {
          if (k === url || (options.ignoreSearch && k.split('?')[0] === url.split('?')[0])) return value.clone();
        }
      },
      async put(request, response) { store.set(key(request), response.clone()); },
      async delete(request) { return store.delete(key(request)); },
      async addAll() {},
    };
  };
  const context = vm.createContext({ URL, Request, Response, Headers, AbortController, crypto:webcrypto,
    setTimeout: (fn, ms) => setTimeout(fn, Math.min(ms, 20)), clearTimeout,
    fetch: fetcher,
    caches: { open: async name => cache(name), keys: async () => [...stores.keys()], delete: async name => stores.delete(name),
      match: async (request, options) => { for (const name of stores.keys()) { const found = await cache(name).match(request, options); if (found) return found; } } },
    self: { registration: { scope: `${origin}/` }, location: { origin }, clients: { claim: async () => {} }, skipWaiting: async () => {},
      addEventListener: (name, fn) => { handlers[name] = fn; } },
  });
  vm.runInContext(readFileSync(new URL('../sw.js', import.meta.url), 'utf8').replace('/*APP_ASSET_DIGESTS*/ {}',JSON.stringify(digests)), context);
  const name = vm.runInContext('CACHE', context);
  return {
    stores, name, handlers,
    seed: (path, body, type = 'application/javascript') => cache(name).put(new URL(path, origin).href, new Response(body, { headers: { 'Content-Type': type } })),
    fetch(path, mode = 'cors') {
      let response;
      const updates = [];
      handlers.fetch({ request: { url: new URL(path, origin).href, method: 'GET', mode },
        respondWith(value) { response = Promise.resolve(value); }, waitUntil(value) { updates.push(Promise.resolve(value).catch(() => {})); } });
      return { response, updates };
    },
  };
}

test('cached app starts immediately even when the network never responds', async () => {
  const w = worker((request, { signal } = {}) => new Promise((resolve, reject) => signal?.addEventListener('abort', () => reject(new Error('aborted')))));
  await w.seed('/app.js', 'cached script');
  const { response, updates } = w.fetch('/app.js?v=new');
  const result = await Promise.race([response, new Promise(resolve => setTimeout(() => resolve(null), 100))]);
  assert.ok(result, 'cached startup was blocked by the network');
  assert.equal(await result.text(), 'cached script');
  await Promise.all(updates);
});

test('runtime failure never substitutes HTML for JavaScript and query navigation works offline', async () => {
  const w = worker();
  await w.seed('/index.html', '<html>offline shell</html>', 'text/html');
  await assert.rejects(w.fetch('/app.js?v=missing').response);
  assert.equal(await (await w.fetch('/?source=homescreen', 'navigate').response).text(), '<html>offline shell</html>');
});

test('private, external and unknown requests bypass the service worker cache', () => {
  const w = worker();
  for (const url of ['https://api.test/private.html', '/auth?code=private', '/?code=private', '/?error=access_denied', '/?error_description=sensitive', '/?state=private', '/private-records.json']) {
    assert.equal(w.fetch(url).response, undefined, url);
  }
});

test('error and HTML responses cannot poison the JavaScript cache', async () => {
  for (const response of [new Response('bad', { status: 503 }), new Response('<html>error</html>', { headers: { 'Content-Type': 'text/html' } })]) {
    const w = worker(async () => response.clone());
    await assert.rejects(w.fetch('/app.js').response);
    assert.equal(w.stores.get(w.name)?.size || 0, 0);
  }
});

test('activation preserves unrelated caches', async () => {
  const w = worker();
  w.stores.set('another-app-cache', new Map());
  w.stores.set('maint-v5-auto-local-time', new Map());
  let done;
  w.handlers.activate({ waitUntil: value => { done = value; } });
  await done;
  assert.ok(w.stores.has('another-app-cache'));
  assert.equal(w.stores.has('maint-v5-auto-local-time'), false);
});


test('privacy and support pages remain available offline', async () => {
  const w = worker();
  for (const page of ['privacy', 'support']) {
    await w.seed(`/${page}.html`, `<html>${page}</html>`, 'text/html');
    assert.equal(await (await w.fetch(`/${page}.html`, 'navigate').response).text(), `<html>${page}</html>`);
  }
});


test('Pages extensionless document URLs resolve to the cached document offline', async () => {
  const w = worker();
  for (const page of ['privacy', 'support']) {
    await w.seed(`/${page}.html`, `<html>${page}</html>`, 'text/html');
    assert.equal(await (await w.fetch(`/${page}`, 'navigate').response).text(), `<html>${page}</html>`);
  }
});
test('uncached support does not silently show the calculator shell', async () => {
  const w = worker();
  await w.seed('/index.html', '<html>calculator</html>', 'text/html');
  await assert.rejects(w.fetch('/support.html', 'navigate').response);
});
test('redirected HTML is normalized before serving cached navigations', async () => {
  const response = new Response('<html>privacy</html>', {headers:{'Content-Type':'text/html'}});
  Object.defineProperty(response,'redirected',{value:true});
  const w=worker(async()=>response);
  const result=await w.fetch('/privacy.html').response;
  assert.equal(result.redirected,false);
  assert.equal(await result.text(),'<html>privacy</html>');
});


test('partial JavaScript and private responses cannot overwrite the public shell cache', async () => {
  for (const response of [
    new Response('truncated script', {status:206,headers:{'Content-Type':'application/javascript'}}),
    new Response('private script', {headers:{'Content-Type':'application/javascript','Cache-Control':'private, no-store'}}),
  ]) {
    const w=worker(async()=>response.clone());
    await w.seed('/app.js','trusted script');
    const r=w.fetch('/app.js'); await r.response; await Promise.all(r.updates);
    assert.equal(await (await w.fetch('/app.js').response).text(),'trusted script');
  }
});
test('cross-origin redirect bodies cannot be laundered into same-origin script cache', async()=>{
  const response=new Response('untrusted script',{headers:{'Content-Type':'application/javascript'}});
  Object.defineProperty(response,'url',{value:'https://untrusted.invalid/script.js'});
  Object.defineProperty(response,'redirected',{value:true});
  const w=worker(async()=>response);
  await assert.rejects(w.fetch('/app.js').response);
});


test('valid-MIME tampered bytes fail integrity and preserve the installed offline script',async()=>{
  const trusted='trusted script';
  const digest=createHash('sha256').update(trusted).digest('hex');
  const w=worker(async()=>new Response('tampered script',{headers:{'Content-Type':'application/javascript'}}),{'app.js':digest});
  await assert.rejects(w.fetch('/app.js').response,/integrity mismatch/);
  await w.seed('/app.js',trusted);
  const r=w.fetch('/app.js');assert.equal(await (await r.response).text(),trusted);await Promise.all(r.updates);
  assert.equal(await (await w.fetch('/app.js').response).text(),trusted);
});

test('a correctly hashed release asset can be installed and compressed fetch headers are normalized',async()=>{
  const body='trusted script';
  const digest=createHash('sha256').update(body).digest('hex');
  const w=worker(async()=>new Response(body,{headers:{'Content-Type':'application/javascript','Content-Encoding':'gzip'}}),{'app.js':digest});
  const response=await w.fetch('/app.js').response;
  assert.equal(await response.text(),body);
  assert.equal(response.headers.has('content-encoding'),false);
});

test('oversized response streams are rejected before cache insertion',async()=>{
  const w=worker(async()=>new Response(new Uint8Array(8*1024*1024+1),{headers:{'Content-Type':'application/javascript'}}));
  await assert.rejects(w.fetch('/app.js').response,/size limit/);
  assert.equal(w.stores.get(w.name)?.size||0,0);
});


test('an altered Cache Storage entry is rejected offline and repaired from a trusted response online',async()=>{
  const body='trusted script';
  const digest=createHash('sha256').update(body).digest('hex');
  const offline=worker(undefined,{'app.js':digest});
  await offline.seed('/app.js','tampered cached script');
  await assert.rejects(offline.fetch('/app.js').response);
  const online=worker(async()=>new Response(body,{headers:{'Content-Type':'application/javascript'}}),{'app.js':digest});
  await online.seed('/app.js','tampered cached script');
  assert.equal(await (await online.fetch('/app.js').response).text(),body);
});

test('Range and credentialed requests bypass the public-shell worker entirely',()=>{
  const w=worker();
  for(const name of ['Range','Authorization']){
    let intercepted=false;
    w.handlers.fetch({request:{method:'GET',url:'https://app.test/app.js',headers:new Headers({[name]:'test'})},respondWith(){intercepted=true},waitUntil(){}});
    assert.equal(intercepted,false);
  }
});
