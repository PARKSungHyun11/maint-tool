import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
test('release limits file sharing and exposes privacy without an account menu',async()=>{
 const read=p=>readFile(p,'utf8');
 const paths=await read('android/app/src/main/res/xml/file_paths.xml');
 assert.doesNotMatch(paths,/external-path|path="\."/);
 assert.match(paths,/path="exports\/"/);
 assert.match(await read('src/app-services.js'),/path: `exports\/\$\{(?:safeFilename|filename)\}`/);
 const manifest=await read('android/app/src/main/AndroidManifest.xml');
 assert.match(manifest,/allowBackup="false"/);
 assert.match(manifest,/fullBackupContent="@xml\/backup_rules"/);
 assert.match(manifest,/usesCleartextTraffic="false"/);
 assert.match(await read('android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml'),/<monochrome android:drawable="@mipmap\/ic_launcher_monochrome"\s*\/>/);
 assert.match(await read('android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml'),/<monochrome android:drawable="@mipmap\/ic_launcher_monochrome"\s*\/>/);
 assert.match(await read('app.jsx'),/href="privacy.html"/);
 assert.doesNotMatch(await read('dist/boot.js'),/A\/C TIME/);
 assert.doesNotMatch(await read('support.html'),/A%2FC%20TIME/);
 assert.doesNotMatch(await read('privacy.html'),/flight log drafting/);
});

test('Android native authentication has Internet permission',async()=>{
 const manifest=await readFile('android/app/src/main/AndroidManifest.xml','utf8');
 assert.match(manifest,/<uses-permission android:name="android\.permission\.INTERNET"\s*\/>/);
});
