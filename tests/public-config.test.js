import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePublicConfig, publicReleaseConfig } from '../scripts/validate-public-config.mjs';
test('only HTTPS public config can enter the web bundle', () => {
  assert.doesNotThrow(() => validatePublicConfig({supabaseUrl:'',supabaseAnonKey:''}));
  assert.doesNotThrow(() => validatePublicConfig({supabaseUrl:'https://project.supabase.co',supabaseAnonKey:'sb_publishable_demo'}));
  for (const config of [
    {supabaseUrl:'https://project.supabase.co',supabaseAnonKey:'sb_secret_private'},
    {supabaseUrl:'https://project.supabase.co',supabaseAnonKey:`a.${Buffer.from(JSON.stringify({role:'service_role'})).toString('base64url')}.b`},
    {serviceRoleKey:'private'},
    {supabaseUrl:'https://project.supabase.co:8443',supabaseAnonKey:'sb_publishable_demo'},
    {supabaseUrl:'https://project.supabase.co/unexpected',supabaseAnonKey:'sb_publishable_demo'},
    {supabaseUrl:'https://user:password@project.supabase.co',supabaseAnonKey:'sb_publishable_demo'},
    {supabaseUrl:'http://project.supabase.co',supabaseAnonKey:'public'},
    {supabaseUrl:'https://project.supabase.co',supabaseAnonKey:''},
  ]) assert.throws(() => validatePublicConfig(config));
});


test('offline releases never publish legacy backend keys or permit feedback header injection',()=>{
  assert.deepEqual(publicReleaseConfig({supabaseUrl:'https://project.supabase.co',supabaseAnonKey:'sb_publishable_demo',feedbackEmail:'msha9163@gmail.com'}),{feedbackEmail:'msha9163@gmail.com'});
  for(const email of ['x@example.com?bcc=attacker@example.com','x@example.com\r\nBcc: a@example.com','javascript:alert(1)']){
    assert.throws(()=>publicReleaseConfig({feedbackEmail:email}));
  }
});
