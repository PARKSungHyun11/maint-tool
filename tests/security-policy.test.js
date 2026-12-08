import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {htmlSecurityPolicy} from '../scripts/security-policy.mjs';
test('bundled pages carry CSP without unsafe scripts or broad network access',async()=>{
  const defaultPolicy=htmlSecurityPolicy();
  assert.match(defaultPolicy,/connect-src 'self';/);
  assert.doesNotMatch(defaultPolicy,/unsafe-eval|script-src[^;]*unsafe-inline|\*/);
  const authPolicy=htmlSecurityPolicy(['https://nfhpcsadecvmrlfhjaex.supabase.co','http://insecure.invalid']);
  assert.match(authPolicy,/connect-src 'self' https:\/\/nfhpcsadecvmrlfhjaex\.supabase\.co;/);
  assert.doesNotMatch(authPolicy,/insecure\.invalid|\*/);
  for(const file of ['dist/index.html','dist/privacy.html','dist/support.html','dist/terms.html']) assert.match(await readFile(file,'utf8'),/http-equiv="Content-Security-Policy"/);
});


test('offline legal pages are protected from CDN email rewriting and injected decoder scripts',async()=>{
  const headers=await readFile('_headers','utf8');
  assert.match(headers,/Cache-Control: no-cache, no-transform/);
});
