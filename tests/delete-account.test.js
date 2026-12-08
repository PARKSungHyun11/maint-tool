import test from 'node:test';
import assert from 'node:assert/strict';
import { handleDeleteAccount } from '../supabase/functions/delete-account/handler.js';
test('deletion requires POST, confirmation and verified user; ignores spoofed user ID', async () => {
  const deleted=[];
  const admin={auth:{getUser:async token=>token==='valid'?{data:{user:{id:'owner'}}}:{error:true},admin:{deleteUser:async id=>{deleted.push(id);return {};}}}};
  const req=(method,token,body)=>new Request('https://example.invalid', {method,headers:token?{Authorization:`Bearer ${token}`}:{},...(body?{body:JSON.stringify(body)}:{})});
  for(const [request,status] of [[req('GET','valid'),405],[req('POST'),401],[req('POST','valid',{}),400],[req('POST','invalid',{confirm:true}),401]]) assert.equal((await handleDeleteAccount(request,admin)).status,status);
  assert.deepEqual(deleted,[]);
  const response=await handleDeleteAccount(req('POST','valid',{confirm:true,user_id:'victim'}),admin);
  assert.deepEqual(await response.json(),{deleted:true});
  assert.deepEqual(deleted,['owner']);
  const preflight=await handleDeleteAccount(req('OPTIONS'),admin);
  assert.equal(preflight.status,204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),'*');
});
test('deletion never leaks server error details',async()=>{
  const admin={auth:{getUser:async()=>({data:{user:{id:'owner'}}}),admin:{deleteUser:async()=>({error:{message:'secret database detail'}})}}};
  const response=await handleDeleteAccount(new Request('https://example.invalid',{method:'POST',headers:{Authorization:'Bearer valid'},body:JSON.stringify({confirm:true})}),admin);
  assert.equal(response.status,500);
  assert.doesNotMatch(await response.text(),/secret/);
});
