import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { closeTopLayer } from '../src/back-button.js';

// `open` maps a selector fragment to the name recorded when that control is used.
function screen({ dialogs = [], buttons = {}, tour = false }) {
  const used = [];
  return { used, doc: {
    querySelectorAll: () => dialogs.map(name => ({ dispatchEvent: e => used.push(`${e.type}:${name}`) })),
    querySelector: s => {
      if (s === '.tour-root') return tour ? {} : null;
      const hit = Object.keys(buttons).find(k => s.includes(k));
      return hit ? { click: () => used.push(buttons[hit]) } : null;
    },
  } };
}

test('Android Back closes one layer at a time, topmost first', () => {
  const cases = [
    [{ dialogs: ['about', 'privacy'], buttons: { 'drawer-header': 'menu' } }, true, ['cancel:privacy']],
    [{ buttons: { 'drawer-subpage-bar': 'setting', 'drawer-header': 'menu' } }, true, ['setting']],
    [{ buttons: { 'drawer-header': 'menu', 'history-bar': 'history' } }, true, ['menu']],
    [{ buttons: { 'history-bar': 'history' } }, true, ['history']],
    [{ tour: true, buttons: { 'tour-back-btn': 'step back' } }, true, ['step back']],
    [{ tour: true }, false, []],
    [{}, false, []],
  ];
  for (const [layers, handled, expected] of cases) {
    const { doc, used } = screen(layers);
    assert.equal(closeTopLayer(doc), handled);
    assert.deepEqual(used, expected);
  }
});

test('the app listens for Android Back, and the class names it relies on still exist', async () => {
  const app = await readFile('app.jsx', 'utf8');
  assert.match(app, /addListener\("backButton"/);
  for (const name of ['tour-root', 'tour-back-btn', 'menu-overlay', 'is-closing', 'drawer-subpage-bar', 'drawer-header', 'history-bar', 'calc-panel']) assert.ok(app.includes(name), name);
});

test('help text about Apple Watch is marked so the Android app can leave it out', async () => {
  const doc = await readFile('support.html', 'utf8');
  const rest = doc.replace(/<section id="apple-watch" data-ios>[\s\S]*?<\/section>/, '').replace(/<span data-ios>[\s\S]*?<\/span>/g, '');
  assert.doesNotMatch(rest, /watch|iphone/i);
  assert.match(await readFile('app.jsx', 'utf8'), /querySelectorAll\("\[data-ios\]"\)/);
});

test('the Android UTC widget uses the system clock and needs no permission', async () => {
  const layout = await readFile('android/app/src/main/res/layout/clock_widget.xml', 'utf8');
  assert.equal((layout.match(/android:timeZone="UTC"/g) || []).length, 2);
  const manifest = await readFile('android/app/src/main/AndroidManifest.xml', 'utf8');
  assert.match(manifest, /\.ClockWidget/);
  assert.equal((manifest.match(/uses-permission/g) || []).length, 1);
});
