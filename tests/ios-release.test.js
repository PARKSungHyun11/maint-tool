import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('iOS privacy manifest declares zero collected data and analytics cannot start automatically', async () => {
  const [manifest, project, info, services, config] = await Promise.all([
    'ios/App/App/PrivacyInfo.xcprivacy',
    'ios/App/App.xcodeproj/project.pbxproj',
    'ios/App/App/Info.plist',
    'src/app-services.js',
    'capacitor.config.json',
  ].map(p => readFile(p, 'utf8')));

  for (const reason of ['CA92.1', 'C617.1']) assert.ok(manifest.includes(reason));
  assert.match(manifest, /<key>NSPrivacyCollectedDataTypes<\/key>\s*<array\/>/);
  assert.doesNotMatch(manifest, /NSPrivacyCollectedDataTypeEmailAddress|NSPrivacyCollectedDataTypeUserID/);
  assert.match(project, /PrivacyInfo\.xcprivacy in Resources/);
  assert.match(info, /<key>FIREBASE_ANALYTICS_COLLECTION_DEACTIVATED<\/key>\s*<true\/>/);
  assert.doesNotMatch(services, /setEnabled\(\{ enabled: true/);
  const native = JSON.parse(config);
  assert.equal(native.server?.url, undefined, 'Release must use bundled assets');
  assert.equal(native.server?.cleartext, undefined);
  assert.equal(native.server?.allowNavigation, undefined);
  assert.doesNotMatch(info, /<key>NSAllowsArbitraryLoads<\/key>\s*<true\/>/);
});

test('App Store icon is 1024px and has no PNG alpha channel', async () => {
  const png = await readFile('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png');
  assert.equal(png.readUInt32BE(16), 1024);
  assert.equal(png.readUInt32BE(20), 1024);
  assert.equal(png[25], 2, 'App Store icon must be opaque RGB');
  const splash = await readFile('ios/App/App/Assets.xcassets/Splash.imageset/Default@1x~universal~anyany.png');
  assert.equal(splash.readUInt32BE(16), 2732);
  assert.equal(splash.readUInt32BE(20), 2732);
});

test('unused analytics and auth SDKs are excluded from application dependencies and services', async () => {
  const pkg = JSON.parse(await readFile('package.json', 'utf8'));
  assert.equal(pkg.dependencies.firebase, undefined);
  assert.equal(pkg.dependencies['@capacitor-firebase/analytics'], undefined);
  assert.equal(pkg.dependencies['@supabase/supabase-js'], undefined);
  assert.doesNotMatch(await readFile('src/app-services.js', 'utf8'), /FirebaseAnalytics|@supabase\/supabase-js/);
});

test('iOS web viewport is constrained inside the device safe area without external auth bridges', async () => {
  const scene = await readFile('ios/App/App/SceneDelegate.swift', 'utf8');
  assert.match(scene, /rootViewController = SafeAreaViewController\(\)/);
  assert.match(scene, /let safeArea = view\.safeAreaLayoutGuide/);
  assert.match(scene, /viewSafeAreaInsetsDidChange/);
  assert.match(scene, /max\(0, 59 - baseTop\)/);
  assert.match(scene, /view\.bounds\.height > view\.bounds\.width/);
  assert.doesNotMatch(scene, /supabase\.co|AuthHttpPlugin|AuthKeychainPlugin/);
  for (const edge of ['top', 'leading', 'trailing']) {
    assert.ok(scene.includes(`bridge.view.${edge}Anchor.constraint(equalTo: safeArea.${edge}Anchor)`));
  }
  // The bottom edge runs under the home indicator; the web page pads itself with env(safe-area-inset-bottom).
  assert.ok(scene.includes('bridge.view.bottomAnchor.constraint(equalTo: view.bottomAnchor)'));
});

test('native and web apps use Aircraft Timer, portrait orientation, and turnkey App Store export config', async () => {
  const [info, manifest, config, android, ui, exportPlist, releaseScript] = await Promise.all([
    'ios/App/App/Info.plist',
    'manifest.json',
    'capacitor.config.json',
    'android/app/src/main/AndroidManifest.xml',
    'app.jsx',
    'ios/App/ExportOptions-AppStore.plist',
    'scripts/release-ios.mjs',
  ].map(p => readFile(p, 'utf8')));
  // iPad and the unfolded iPhone Duo rotate (owner decision 2026-12-25); other iPhones are held in portrait by the root view controller.
  const pad = info.match(/UISupportedInterfaceOrientations~ipad<\/key>\s*<array>([\s\S]*?)<\/array>/)[1];
  assert.equal((pad.match(/UIInterfaceOrientation/g) || []).length, 4);
  assert.doesNotMatch(info, /UIRequiresFullScreen/);
  const scene = await readFile(new URL('../ios/App/App/SceneDelegate.swift', import.meta.url), 'utf8');
  assert.match(scene, /guard largeScreen else \{ return \.portrait \}/);
  assert.match(info, /<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/);
  assert.doesNotMatch(info, /login-callback|CFBundleURLTypes/);
  assert.equal(JSON.parse(manifest).orientation, 'portrait');
  assert.equal(JSON.parse(config).appName, 'Aircraft Timer');
  assert.match(android, /screenOrientation="portrait"/);
  assert.doesNotMatch(android, /login-callback/);
  assert.doesNotMatch(ui, /calc-ad-space|A\/C TIME/);
  assert.match(exportPlist, /<string>app-store-connect<\/string>/);
  assert.match(exportPlist, /<string>__TEAM_ID__<\/string>/);
  assert.match(releaseScript, /DEVELOPMENT_TEAM=/);
  assert.match(releaseScript, /-exportArchive/);
});

test("public version matches across platforms and iOS build matches the release metadata", async () => {
  const pbx = await readFile("ios/App/App.xcodeproj/project.pbxproj", "utf8");
  const versions = new Set([...pbx.matchAll(/MARKETING_VERSION = ([\d.]+);/g)].map((m) => m[1]));
  const builds = new Set([...pbx.matchAll(/CURRENT_PROJECT_VERSION = (\d+);/g)].map((m) => m[1]));
  assert.equal(versions.size, 1, "App and WatchApp MARKETING_VERSION differ");
  assert.equal(builds.size, 1, "App and WatchApp CURRENT_PROJECT_VERSION differ");
  const [version] = versions;
  const { iosBuildNumber } = JSON.parse(await readFile("package.json", "utf8"));
  assert.ok(Number.isSafeInteger(iosBuildNumber) && iosBuildNumber > 0);
  assert.equal([...builds][0], String(iosBuildNumber));
  assert.equal(JSON.parse(await readFile("package.json", "utf8")).version, version);
  assert.match(await readFile("app.jsx", "utf8"), new RegExp(`const APP_VERSION = "${version.replace(/\./g, "\\.")}";`));
  assert.match(await readFile("android/app/build.gradle", "utf8"), new RegExp(`versionName "${version.replace(/\./g, "\\.")}"`));
});
