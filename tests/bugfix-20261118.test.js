import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import * as core from '../lib/core.js';
import {localStore} from '../src/app-services.js';
import {parseNativeOAuthCallback,createOAuthCallbackHandler} from '../src/oauth-callback.js';
const n=v=>({type:'scalar',v});
const op=v=>({type:'op',v});
const callback='com.parksunghyun.aircrafttimer://login-callback';
const source=await readFile('app.jsx','utf8');
const reducer=source.slice(source.indexOf('function calcReducer('),source.indexOf('const CALC_KEY ='));
const context=vm.createContext({...core,initCalc:()=>({tokens:[],buffer:'',hPart:null,unitType:null,unitValue:null})});
vm.runInContext(reducer,context);
test('negative duration stays negative when continuing a result',()=>{
 const next=context.calcReducer({isResult:true,result:{type:'time',h:1,m:0,neg:true}},{type:'OP',op:'+'});
 assert.equal(core.computeTokens([...next.tokens,{type:'time',h:0,m:30}]).neg,true);
 assert.equal(core.tMins(next.tokens[0]),-60);
});
test('negative duration expressions retain their visible sign',()=>assert.equal(core.fmtHMShort({h:1,m:30,neg:true}),'-1hour 30min'));
test('negative converted minutes do not get counted twice',()=>{
 const sheet=core.standaloneConversionSheetFor({tokens:[],unitType:null,hPart:0,buffer:'61',negativeEntry:true});
 assert.equal(sheet.source,'-61min');
 assert.equal(sheet.rows[0].value,'-1hour 01min');
 assert.equal(sheet.rows[1].value,core.fmtRoundedValue(-3660));

});
test('sub-minute rounded zero does not have a negative sign',()=>assert.deepEqual(core.toHM(-0.1),{h:0,m:0,neg:false}));
test('trailing operator cannot silently return a partial result',()=>assert.equal(core.computeTokens([n(2),op('+')]),null));
test('corrupt operands are rejected instead of crashing or coercing strings',()=>{
 for(const tokens of [[null],[n('2'),op('+'),n(3)],[n(1),{type:'scalar',v:'+'},n(2)],[{type:'time',h:NaN,m:0}]])assert.equal(core.computeTokens(tokens),null);
});
test('inverse length dimensions are visible in formatted results',()=>assert.match(core.fmtLengthStr({value:2,unit:'inch',dim:-1}),/inch⁻¹$/));
test('fuel display rejects overflow during kg conversion',()=>assert.equal(core.fromGcm3ToUnit(Number.MAX_VALUE,'kgm3'),''));
test('storage failure is reported when neither backend can save',async()=>{
 const previous=globalThis.localStorage;
 globalThis.localStorage={getItem(){return null},setItem(){throw Error('blocked')}};
 try {await assert.rejects(localStore.calculatorSettings.set({nefMoiDays:240}),/Unable to save/)}finally{globalThis.localStorage=previous}
});
test('OAuth error text is decoded exactly once, including literal percent',()=>{
 assert.throws(()=>parseNativeOAuthCallback(callback+'?error_description=100%25+denied'),{message:'100% denied'});
});
test('OAuth accepts PKCE codes and rejects unsolicited URL bearer tokens',()=>{
 assert.deepEqual(parseNativeOAuthCallback(callback+'?code=ok'),{code:'ok'});
 for(const suffix of ['#access_token=bad&refresh_token=bad','?code=a&code=b','?code='])assert.throws(()=>parseNativeOAuthCallback(callback+suffix),/authorization code/);
});
test('unrelated deep links cannot close the authentication browser',async()=>{
 let closed=0,finished=0;
 const handle=createOAuthCallbackHandler({finish:async()=>{finished++},close:async()=>{closed++}});
 await handle('https://example.com');await handle(callback+'/unrelated?code=a');
 assert.equal(closed,0);assert.equal(finished,0);
});
test('duplicate OAuth delivery exchanges a one-time code only once',async()=>{
 let exchanges=0,closed=0,accounts=0;
 const handle=createOAuthCallbackHandler({finish:async()=>{exchanges++;await new Promise(r=>setTimeout(r,5));return {account:{id:'a'}}},close:async()=>{closed++},onAccount:()=>accounts++});
 await Promise.all([handle(callback+'?code=once'),handle(callback+'?code=once')]);
 assert.equal(exchanges,1);assert.equal(closed,1);assert.equal(accounts,1);
});
