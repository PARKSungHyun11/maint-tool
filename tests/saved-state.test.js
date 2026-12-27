import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatorSettings,
  parseOnboardingState,
  recordOnboardingDismissal,
  shouldTriggerFirstLaunchOnboarding,
  shouldTriggerFirstLoginOnboarding,
  validCalcHistory,
} from '../src/saved-state.js';
import { parseDayCount, calcDuePair } from '../lib/core.js';
test('corrupt saved history cannot crash rendering and valid records survive', () => {
  const valid={ts:Date.now(),expr:'1+2',result:'3'};
  const oversized={ts:Date.now(),expr:'1'.repeat(5001),result:'3'};
  const withExtra={ts:Date.now(),expr:'2+2',result:'4',extra:'ignored'};
  assert.deepEqual(validCalcHistory([null,{}, {ts:Infinity}, {ts:1,expr:{}}, oversized, withExtra, valid]),[{ts:withExtra.ts,expr:'2+2',result:'4'},valid]);
  assert.deepEqual(validCalcHistory({}),[]);
});
test('zero-day owner setting survives reload and invalid values do not silently become valid intervals', () => {
  assert.equal(calculatorSettings({nefMoiDays:0}).nefMoiDays,0);
  assert.equal(calculatorSettings({nefMoiDays:'0'}).nefMoiDays,0);
  assert.equal(calculatorSettings({nefMoiDays:-1}).nefMoiDays,240);
  for (const value of [-1,10000,'','1.5','3junk',Infinity]) assert.equal(parseDayCount(value),null);
});
test('invalid custom dates cannot roll into a different maintenance date', () => {
  for (const date of ['2026-02-29','2026-04-31','2026-13-01','2026-00-01','2026-01-00','','bad']) {
    for (const zone of ['UTC','America/New_York']) assert.deepEqual(calcDuePair('C',null,true,date,zone,'LOCAL'),{utc:null,local:null});
  }
  assert.ok(calcDuePair('C',null,true,'2028-02-29','America/New_York','LOCAL').local);
  for (const value of ['-1','1.5','3junk']) assert.deepEqual(calcDuePair('A',value,true,'2026-03-07','America/New_York','LOCAL'),{utc:null,local:null});
});

test('first-launch onboarding triggers once per install and respects skip or completion', () => {
  const initial = parseOnboardingState(null);
  assert.equal(shouldTriggerFirstLaunchOnboarding(initial), true);

  const skipped = recordOnboardingDismissal(initial, { skipped: true });
  assert.equal(skipped.skipped, true);
  assert.equal(skipped.completed, false);
  assert.equal(shouldTriggerFirstLaunchOnboarding(skipped), false);

  const completed = recordOnboardingDismissal(initial, { skipped: false });
  assert.equal(completed.completed, true);
  assert.equal(shouldTriggerFirstLaunchOnboarding(completed), false);

  const account = { id: 'user-1', email: 'mech@example.com', provider: 'email' };
  assert.equal(shouldTriggerFirstLoginOnboarding(initial, null), false);
  assert.equal(shouldTriggerFirstLoginOnboarding(initial, account), true);

  const corrupted = parseOnboardingState({ completed: 'yes', seenAccounts: [null, 'id:user-1', 'id:user-1'], updatedAt: 123 });
  assert.deepEqual(corrupted.seenAccounts, ['id:user-1']);
  assert.equal(corrupted.updatedAt, null);
});
