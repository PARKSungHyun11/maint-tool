// Regression tests for the 2026-12-07 calculator / MEL / NEF / Fuel audit.
import test from "node:test";
import assert from "node:assert/strict";
import {
  calcReducer, initCalc, equalsTokens, formatTokens, computeTokens, fmtResultStr, fmtRoundedValue, toHM,
  timeCalcReducer, timeCalcInitial, formatDuration, fuelDensityFields, parseFuelInput,
  FUEL_DENSITY_FACTOR, standaloneConversionSheetFor, zoneAbbreviation, isDstAt, calcDuePair,
} from "../lib/core.js";

const press = (keys, start = initCalc()) => keys.reduce((s, k) => {
  if (/^[0-9.]$/.test(k)) return calcReducer(s, { type:"DIGIT", d:k });
  if (["+", "-", "×", "÷"].includes(k)) return calcReducer(s, { type:"OP", op:k });
  if (["inch", "ft", "cm"].includes(k)) return calcReducer(s, { type:"LENGTH", unit:k });
  return calcReducer(s, { type:{ hour:"HOUR", min:"MIN", "%":"PERCENT", "=":"EQUALS", back:"BACKSPACE", AC:"CLEAR" }[k] });
}, start);
const result = (keys) => fmtResultStr(press([...keys, "="]).result);

test("regular: percent after + / − is relative to the left side", () => {
  assert.equal(result(["2","0","0","+","1","0","%"]), "220");
  assert.equal(result(["2","0","0","-","1","0","%"]), "180");
  assert.equal(result(["2","0","0","×","1","0","%"]), "20");
  assert.equal(result(["2","hour","+","5","0","%"]), "3hour 00min");
  assert.equal(result(["1","0","inch","+","1","0","%"]), "11inch");
});

test("regular: = after a dangling operator uses the expression so far", () => {
  assert.equal(result(["5","+"]), "5");
  assert.deepEqual(equalsTokens(press(["5","+"])).length, 1);
});

test("regular: a leading minus is kept", () => {
  assert.equal(result(["-","5"]), "-5");
  assert.equal(result(["-","2","hour"]), "-2hour 00min");
  assert.equal(result(["-","5","inch"]), "-5inch");
  assert.equal(result(["-","5","inch","+","1","2","inch"]), "7inch");
  assert.equal(press(["0","+","5","inch","="]).result, null, "explicit scalar 0 + length remains invalid");
});

test("regular: time ÷ time is a ratio", () => {
  assert.equal(result(["3","hour","÷","1","hour"]), "3");
});

test("regular: no negative zero from float residue", () => {
  assert.equal(result(["0",".","1","+","0",".","2","-","0",".","3"]), "0");
  assert.equal(result(["0",".","1","inch","+","0",".","2","inch","-","0",".","3","inch"]), "0inch");
});

test("regular: a second hour press does not overwrite the first", () => {
  const s = press(["1","hour","3","0","hour"]);
  assert.equal(s.hPart, 1);
  assert.equal(s.buffer, "30");
});

test("regular: units are refused on a percent entry and after hour", () => {
  const pct = press(["5","%"]);
  for (const k of ["hour", "min", "inch"]) assert.equal(press([k], pct), pct);
  const hr = press(["1","hour","5"]);
  assert.equal(press(["inch"], hr), hr, "inch would silently drop the hour");
  assert.equal(press(["%"], hr), hr);
});

test("regular: digits after min do not extend the minutes", () => {
  const s = press(["1","hour","3","0","min"]);
  assert.equal(press(["5"], s), s);
});

test("regular: backspace undoes hour and min exactly", () => {
  assert.equal(press(["1",".","5","hour","back"]).buffer, "1.5");
  const m = press(["3","0","min","back"]);
  assert.equal(m.hPart, null, "30 must go back to a plain number");
  assert.equal(m.buffer, "30");
  assert.equal(press(["0","inch","back"]).buffer, "0");
});

test("regular: backspace over an operator restores the previous entry", () => {
  const s = press(["5","+","back"]);
  assert.equal(s.buffer, "5");
  assert.equal(s.tokens.length, 0);
  assert.equal(result(["5","+","back","3"]), "53");
});

test("regular: typing after a length keeps the earlier expression", () => {
  const s = press(["1","0","cm","+","5","inch"]);
  assert.equal(press(["2"], s), s);
  assert.equal(press(["2"], press(["5","inch"])).buffer, "2", "a lone length still starts over");
});

test("regular: a second length unit switches the unit", () => {
  assert.equal(press(["5","inch","ft"]).unitType, "ft");
});

test("regular: entries are capped at 15 digits", () => {
  const s = press(Array(20).fill("9"));
  assert.equal(s.buffer.length, 15);
});

test("conversions show four decimals and en-US digits", () => {
  assert.equal(fmtRoundedValue(1 / 2.54), "0.3937");
  const sheet = standaloneConversionSheetFor(press(["2",".","5","4","cm"]));
  assert.deepEqual(sheet.rows.map(r => r.value), ["0.0833", "1"]);
});

test("negative half minutes round like positive ones", () => {
  assert.deepEqual(toHM(-29.5), { h:0, m:30, neg:true });
  assert.deepEqual(toHM(29.5), { h:0, m:30, neg:false });
});

const time = (keys, start = timeCalcInitial()) => keys.reduce((s, k) =>
  timeCalcReducer(s, /^\d$/.test(k) ? { type:"digit", d:k } : k === "=" ? { type:"equals" } : k === "back" ? { type:"back" } : { type:"op", op:k }), start);

test("time: backspace on an empty entry undoes the operator", () => {
  const s = time(["1","3","0","+","back"]);
  assert.equal(s.input, "130");
  assert.equal(s.total, null);
  assert.equal(formatDuration(time(["1","3","0","+","back","5","="]).result), "13:05");
});

test("time: = right after an operator returns the running total", () => {
  const s = time(["1","3","0","+","="]);
  assert.equal(formatDuration(s.result), "1:30");
  assert.equal(s.expr, "1:30");
});

test("time: a leading minus is kept", () => {
  const s = time(["-","3","0","="]);
  assert.equal(formatDuration(s.result), "−0:30");
  assert.equal(s.expr, "0:00 − 0:30");
});

test("fuel: exact gallon and pound definitions", () => {
  assert.ok(Math.abs(FUEL_DENSITY_FACTOR - 8.345404452) < 1e-9);
  assert.equal(fuelDensityFields("0.8", "gcm3", "gcm3").lbsgal, "6.68");
  assert.equal(fuelDensityFields("800", "kgm3", "kgm3").lbsgal, "6.68");
});

test("fuel: comma decimals and blank input", () => {
  assert.equal(parseFuelInput("0,8"), 0.8);
  assert.equal(fuelDensityFields("0,8", "gcm3", "gcm3").lbsgal, "6.68");
  assert.equal(fuelDensityFields("  ", "gcm3", "gcm3").error, "");
});

test("time zone abbreviations follow daylight saving", () => {
  const summer = new Date("2026-07-01T12:00:00Z");
  const winter = new Date("2026-01-15T12:00:00Z");
  assert.equal(zoneAbbreviation("GMT", "Europe/London", summer), "BST");
  assert.equal(zoneAbbreviation("GMT", "Europe/London", winter), "GMT");
  assert.equal(zoneAbbreviation("CET", "Europe/Paris", summer), "CEST");
  assert.equal(zoneAbbreviation("CLT", "America/Santiago", winter), "CLST");
  assert.equal(zoneAbbreviation("KST", "Asia/Seoul", summer), "KST");
  assert.equal(isDstAt(summer, "Asia/Seoul"), false);
});

test("MEL/NEF due dates are unchanged by the audit (DST zone, custom local start)", () => {
  const now = new Date("2026-03-07T12:00:00Z");
  assert.equal(calcDuePair("A", 240, false, "", "America/Los_Angeles", "UTC", now).local.toISOString(), "2026-11-03T07:59:00.000Z");
  assert.equal(calcDuePair("B", null, true, "2026-03-06T00:00", "America/New_York", "LOCAL", now).utc.toISOString(), "2026-03-10T03:59:00.000Z");
});

test("computeTokens still rejects time × time", () => {
  assert.equal(computeTokens([{type:"time",h:1,m:0},{type:"op",v:"×"},{type:"time",h:1,m:0}]), null);
});

test("time: repeated = preserves chain expression instead of overwriting it", () => {
  const after1 = time(["1","3","0","+","4","5","+","2","1","0","="]);
  assert.equal(after1.expr, "1:30 + 0:45 + 2:10");
  assert.equal(formatDuration(after1.result), "4:25");
  const after2 = timeCalcReducer(after1, { type:"equals" });
  assert.equal(after2.expr, "1:30 + 0:45 + 2:10");
  assert.equal(after2.result, after1.result);
});

test("regular: formatTokens renders leading minus cleanly without leading zero", () => {
  assert.equal(formatTokens(equalsTokens(press(["-","5"]))), "−5");
  assert.equal(formatTokens(equalsTokens(press(["-","5","inch","+","1","2","inch"]))), "−5inch + 12inch");
  assert.equal(formatTokens(equalsTokens(press(["1","0","-","3"]))), "10 − 3");
});

test("fuel: huge inputs that would format in scientific notation are rejected cleanly", () => {
  for (const huge of ["999999999999999999999", "1000000000000000"]) {
    const out = fuelDensityFields(huge, "gcm3", "gcm3");
    assert.equal(out.lbsgal, "");
    assert.ok(out.error, `expected overflow error for ${huge}`);
  }
});

test("regular: min right after hour does not lock the digit keys", () => {
  const s = press(["1","2","hour","hour","hour","min","3","0"]);
  assert.equal(s.hPart, 12);
  assert.equal(s.buffer, "30");
  assert.equal(result(["1","2","hour","min","3","0"]), "12hour 30min");
});
