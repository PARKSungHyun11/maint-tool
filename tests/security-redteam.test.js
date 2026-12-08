import test from 'node:test';
import assert from 'node:assert/strict';
import {parseDayCount} from '../lib/core.js';
import {calculatorSettings} from '../src/saved-state.js';

test('crafted persisted values cannot coerce an object into a maintenance interval or throw',()=>{
  for(const value of [[3],{toString:null},{toString:3},Object.create(null),null,true]){
    assert.doesNotThrow(()=>parseDayCount(value));
    assert.equal(parseDayCount(value),null);
  }
  assert.doesNotThrow(()=>calculatorSettings(null));
  assert.deepEqual(calculatorSettings(null),{nefMoiName:'NEF·MOI',nefMoiDays:240});
  assert.deepEqual(calculatorSettings({nefMoiDays:{toString:null}}),{nefMoiName:'NEF·MOI',nefMoiDays:240});
  assert.equal(calculatorSettings({nefMoiDays:0}).nefMoiDays,0);
});
