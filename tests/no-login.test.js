import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as services from '../src/app-services.js';

test('app opens directly into Calc with no login gate, preserves local storage keys, and unifies support email', async () => {
  assert.deepEqual(
    Object.keys(services.localStore).sort(),
    ['account', 'authMeta', 'calculatorSettings', 'currentDraft', 'drafts', 'onboarding'],
  );
  assert.equal(services.serviceConfig.supabaseConfigured, false);
  assert.equal(services.serviceConfig.feedbackEmail, 'msha9163@gmail.com');
  assert.equal(services.signInWithEmail, undefined);
  assert.equal(services.signUpWithEmail, undefined);
  assert.equal(services.signInWithOAuth, undefined);
  assert.equal(services.deleteCurrentAccount, undefined);

  const pkg = JSON.parse(await readFile('package.json', 'utf8'));
  assert.equal(pkg.dependencies['@supabase/supabase-js'], undefined);
  assert.equal(pkg.dependencies['@capacitor/browser'], undefined);
  assert.equal(pkg.dependencies['@capacitor-firebase/analytics'], undefined);
  assert.equal(pkg.scripts['release:ios'], 'node scripts/release-ios.mjs');
  assert.equal(pkg.scripts['release:ios:preflight'], 'node scripts/release-ios.mjs --preflight');

  const [app, privacy, support, configEx] = await Promise.all([
    readFile('app.jsx', 'utf8'),
    readFile('privacy.html', 'utf8'),
    readFile('support.html', 'utf8'),
    readFile('config.example.js', 'utf8'),
  ]);

  assert.doesNotMatch(app, /AuthGateScreen|OAuthProviderButtons|AccountPanel|useOAuthLoginFlow|AUTH_PROVIDERS|Delete account|Continue with Google|Continue with Apple/);
  assert.doesNotMatch(app, /type="email"|type="password"|Forgot password|Offline ready|App information|app-info|park9163@flyasiana\.com|Quick Guide & Support|Menu · Guide & Support/);
  assert.match(app, /function AboutList\(/);
  assert.match(app, /function OnboardingGuide\(/);
  assert.match(app, /function SideMenu\(/);
  assert.match(app, /title: "Menu"/);
  assert.match(app, /shouldTriggerFirstLaunchOnboarding/);
  assert.match(app, /tour-spotlight/);
  assert.match(app, /aria-label="Skip quick guide"/);
  assert.match(app, /aria-label="Open menu"/);
  assert.match(app, /href="privacy\.html"/);
  assert.match(app, /href=\{SUPPORT_PAGE\}/);
  assert.match(app, /msha9163@gmail\.com/);
  assert.doesNotMatch(app, /<footer style=\{\{textAlign:"center"/);

  for (const doc of [privacy, support, configEx]) {
    assert.match(doc, /msha9163@gmail\.com/);
    assert.doesNotMatch(doc, /park9163@flyasiana\.com|Supabase Auth|Continue with Google/);
  }
});

test('calculator settings retain their existing persistent key and zero-day values', async () => {
  const values = new Map([['maintToolCalculatorSettingsV1', JSON.stringify({nefMoiName: 'Existing', nefMoiDays: 0})]]);
  const before = globalThis.localStorage;
  globalThis.localStorage = {getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value)};
  try {
    assert.deepEqual(await services.localStore.calculatorSettings.get(), {nefMoiName: 'Existing', nefMoiDays: 0});
    await services.localStore.calculatorSettings.set({nefMoiName: 'Existing', nefMoiDays: 1});
    assert.equal(JSON.parse(values.get('maintToolCalculatorSettingsV1')).nefMoiDays, 1);
  } finally {
    globalThis.localStorage = before;
  }
});

test('calculator reads the latest copy after a partial storage failure', async () => {
  const key = 'maintToolCalculatorSettingsV1';
  const before = globalThis.localStorage;
  const values = new Map();
  const previousWindow = globalThis.window;
  globalThis.localStorage = {getItem: k => values.get(k) ?? null, setItem: (k,v) => values.set(k,v)};
  globalThis.window = {localStorage: globalThis.localStorage};
  try {
    await services.localStore.calculatorSettings.set({nefMoiName:"Test",nefMoiDays:30});
    const latest = values.get(key);
    const stale = JSON.stringify({nefMoiName:"Old",nefMoiDays:240});
    for (const [native,web] of [[latest,stale],[stale,latest]]) {
      values.set("CapacitorStorage." + key,native);
      values.set(key,web);
      assert.equal((await services.localStore.calculatorSettings.get()).nefMoiDays,30);
    }
  } finally {
    globalThis.localStorage = before;
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});
