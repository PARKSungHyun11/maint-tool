import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
test('a script that never loads exposes recovery without clearing saved state', async () => {
  const timers=new Map(),status={textContent:'Loading'},button={hidden:true,addEventListener(){}};
  const root={querySelector:s=>s==='button'?button:s==='[role="status"]'?status:{dataset:{}}};
  const context={setTimeout:(fn,delay)=>{timers.set(delay,fn);return delay},clearTimeout:id=>timers.delete(id),
    window:{addEventListener(){},isSecureContext:false},navigator:{},location:{reload(){}},
    document:{getElementById:()=>root,querySelector:()=>({dataset:{appSrc:'app.js?v=test'}}),createElement:()=>({remove(){}}),head:{appendChild(){}}}};
  vm.runInNewContext(readFileSync(new URL('../boot.js',import.meta.url),'utf8'),context);
  timers.get(12000)();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(button.hidden,false);assert.match(status.textContent,/Unable to load/);
});

test('native bundled startup never registers the PWA service worker',()=>{
 let registrations=0;
 const context={setTimeout:()=>1,clearTimeout(){},window:{Capacitor:{isNativePlatform:()=>true},addEventListener(){},isSecureContext:true},navigator:{serviceWorker:{register(){registrations++;return Promise.resolve()}}},location:{reload(){}},document:{getElementById:()=>({querySelector:()=>({addEventListener(){}})}),querySelector:()=>({dataset:{appSrc:'app.js'}}),createElement:()=>({}),head:{appendChild(){}}}};
 vm.runInNewContext(readFileSync(new URL('../boot.js',import.meta.url),'utf8'),context);
 assert.equal(registrations,0);
});

test('an outdated Android WebView is told what to update instead of hanging on the logo',()=>{
 const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
 for(const name of ['boot.js','theme.js']) assert.doesNotMatch(read(name),/\?\.|\?\?|catch\s*\{/,name);
 const status={textContent:''},button={hidden:true,addEventListener(){}};let scripts=0;
 const context={setTimeout:()=>1,clearTimeout(){},window:{CSS:{supports:()=>false},addEventListener(){}},navigator:{},location:{reload(){}},document:{getElementById:()=>({querySelector:s=>s==='button'?button:s==='[role="status"]'?status:{dataset:{}}}),querySelector:()=>({dataset:{appSrc:'app.js'}}),createElement:()=>({}),head:{appendChild(){scripts++}}}};
 vm.runInNewContext(read('boot.js'),context);
 assert.match(status.textContent,/Android System WebView/);assert.equal(scripts,0);
});
