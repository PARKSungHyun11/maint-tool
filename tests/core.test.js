import { fuelDensityFields, FUEL_DENSITY_FACTOR } from "../lib/core.js";
import assert from "node:assert/strict";
import test from "node:test";

import {
  parseHHMM, formatTypedHHMM, timeCalcInitial, timeCalcReducer, formatDuration,
  advanceConversion,
  calcDuePair,
  computeTokens,
  fmtHMStr,
  formatConvertResult,
  fromGcm3ToUnit,
  getPartsInZone,
  parseFuelInput,
  resolveLocalZone,
  LENGTH_CONVERSION_UNITS,
  lengthValueFromBase,
  lengthValueFromBaseDim,
  makeLengthConversion,
  makeLengthToken,
  makeTimeConversion,
  timeValueFromBase,
  tMins,
  toGcm3,
  toHM,
  toSup,
  zonedDateToUtc,
} from "../lib/core.js";

const pad = (value) => String(value).padStart(2, "0");

// Some assertions below compare strings built with toLocaleString. Skip those
// on a runner whose locale uses a different decimal separator rather than
// pinning the suite to one locale.
const DOT_DECIMAL = (1.5).toLocaleString() === "1.5";

function wall(date, zone) {
  const parts = getPartsInZone(date, zone);
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)} ${pad(parts.hour)}:${pad(parts.minute)}`;
}

test("local due dates remain at 23:59 across DST transitions", () => {
  const cases = [
    ["America/Toronto", "2026-02-15", "D", null, "2026-06-15 23:59"],
    ["Europe/Paris", "2026-03-20", "C", null, "2026-03-30 23:59"],
    ["Australia/Sydney", "2026-09-20", "A", "30", "2026-10-20 23:59"],
    ["America/Santiago", "2026-08-01", "A", "30", "2026-08-31 23:59"],
    ["Europe/London", "2026-03-25", "B", null, "2026-03-28 23:59"],
  ];

  for (const [zone, date, type, days, expected] of cases) {
    const { local } = calcDuePair(type, days, true, date, zone, "LOCAL");
    assert.equal(wall(local, zone), expected, `${zone} ${type} from ${date}`);
  }
});

test("UTC and non-DST calculations keep their established results", () => {
  const utc = calcDuePair("D", null, true, "2026-02-15", "America/Toronto", "UTC").utc;
  assert.equal(wall(utc, "UTC"), "2026-06-15 23:59");

  const seoul = calcDuePair("D", null, true, "2026-02-15", "Asia/Seoul", "LOCAL").local;
  assert.equal(wall(seoul, "Asia/Seoul"), "2026-06-15 23:59");
});

test("maintenance interval types retain their existing day counts", () => {
  const from = (type, days, date) => wall(
    calcDuePair(type, days, true, date, "UTC", "UTC").utc,
    "UTC",
  );

  assert.equal(from("B", null, "2026-01-01"), "2026-01-04 23:59");
  assert.equal(from("C", null, "2026-01-01"), "2026-01-11 23:59");
  assert.equal(from("D", null, "2026-01-01"), "2026-05-01 23:59");
  assert.equal(from("MOI", null, "2026-01-01"), "2026-08-29 23:59");
  assert.equal(from("A", "45", "2026-01-01"), "2026-02-15 23:59");
});

// NEF·MOI is a calendar-day count, not a calendar-year offset: the tab calls
// calcDuePair("A", calculatorConfig.nefMoiDays, …) with a 240-day default the
// owner can change. Counting days needs no leap-day policy — every result is a
// real date, and a 29 FEB in between is simply one of the days counted.
test("NEF·MOI counts calendar days and absorbs leap days", () => {
  const from = (date, zone = "UTC", tz = "UTC") =>
    wall(calcDuePair("A", "240", true, date, zone, tz).utc, zone);

  // 2024 is a leap year, so this span contains 29 FEB; 2026 does not.
  assert.equal(from("2023-07-01"), "2024-02-26 23:59");
  assert.equal(from("2025-07-01"), "2026-02-26 23:59");

  // A 29 FEB start date is itself valid and needs no special handling.
  assert.equal(from("2024-02-29"), "2024-10-26 23:59");

  // Exactly 240 days elapse, leap day included.
  const start = Date.UTC(2023, 6, 1, 23, 59);
  const due = calcDuePair("A", "240", true, "2023-07-01", "UTC", "UTC").utc;
  assert.equal(Math.round((due - start) / 86_400_000), 240);

  // And the count stays on the local calendar across a DST transition.
  assert.equal(from("2026-02-15", "America/Toronto", "LT"), "2026-10-13 23:59");
});

test("today mode is deterministic when a clock is supplied", () => {
  const now = new Date("2026-03-07T12:00:00Z");
  const pair = calcDuePair("C", null, false, "", "America/Toronto", "UTC", now);
  assert.equal(wall(pair.utc, "UTC"), "2026-03-17 23:59");
  assert.equal(wall(pair.local, "America/Toronto"), "2026-03-17 23:59");
});

test("zonedDateToUtc round-trips wall-clock deadlines", () => {
  for (const zone of ["UTC", "Asia/Seoul", "America/Toronto", "Europe/Paris", "Australia/Sydney"]) {
    const instant = new Date(zonedDateToUtc(2026, 5, 15, 23, 59, zone));
    assert.equal(wall(instant, zone), "2026-06-15 23:59", zone);
  }
});

test("centimetres are converted through inches instead of treated as inches", () => {
  assert.ok(Math.abs(makeLengthConversion(254, "cm").baseInch - 100) < 1e-9);
  assert.equal(makeLengthConversion(1, "ft").baseInch, 12);
  assert.equal(makeLengthConversion(5, "inch").baseInch, 5);
});

// These helpers were defined inside app.jsx until this branch, where no Node
// test could reach them. app.jsx also kept its own copies of
// lengthFactorToInch and orderedLengthConversionUnits, so the cm conversion
// path ran through two parallel tables that a fix to either would have split.
test("length conversion agrees across every unit and entry point", () => {
  assert.equal(lengthValueFromBase(12, "ft"), 1);
  assert.equal(lengthValueFromBase(12, "inch"), 12);
  assert.ok(Math.abs(lengthValueFromBase(1, "cm") - 2.54) < 1e-12);

  // makeLengthConversion and makeLengthToken must reduce to the same inches.
  for (const unit of LENGTH_CONVERSION_UNITS) {
    assert.ok(
      Math.abs(makeLengthConversion(7, unit).baseInch - makeLengthToken(7, unit).base) < 1e-9,
      unit,
    );
  }

  // Round-trip: base -> unit -> base holds for every unit.
  for (const unit of LENGTH_CONVERSION_UNITS) {
    const roundTripped = makeLengthConversion(lengthValueFromBase(100, unit), unit).baseInch;
    assert.ok(Math.abs(roundTripped - 100) < 1e-9, unit);
  }

  // Squared units divide by the factor twice.
  assert.equal(lengthValueFromBaseDim(144, "ft", 2), 1);
  assert.ok(Math.abs(lengthValueFromBaseDim(1, "cm", 2) - 6.4516) < 1e-9);
});

test("cycling a conversion visits each unit once and returns to the source", () => {
  let result = makeLengthConversion(12, "inch");
  const seen = [];
  for (let i = 0; i < LENGTH_CONVERSION_UNITS.length; i += 1) {
    seen.push(result.unit);
    assert.ok(LENGTH_CONVERSION_UNITS.includes(result.unit), result.unit);
    result = advanceConversion(result);
  }
  assert.equal(new Set(seen).size, LENGTH_CONVERSION_UNITS.length);
  assert.equal(result.unit, seen[0], "a full cycle returns to where it started");

  const time = makeTimeConversion(90, "min");
  assert.equal(time.unit, "hour");
  assert.equal(advanceConversion(time).unit, "min");
  assert.equal(advanceConversion(null), null);
});

test("durations convert between minutes and hour/minute pairs", () => {
  assert.equal(tMins({ h: 2, m: 30 }), 150);
  assert.deepEqual(toHM(150), { h: 2, m: 30, neg: false });
  assert.deepEqual(toHM(-90), { h: 1, m: 30, neg: true });
  assert.deepEqual(toHM(0), { h: 0, m: 0, neg: false });

  // The UI adds durations as minutes, so this is the path behind 2h30m + 145h.
  assert.deepEqual(toHM(tMins({ h: 2, m: 30 }) + tMins({ h: 145, m: 0 })), {
    h: 147,
    m: 30,
    neg: false,
  });

  assert.equal(timeValueFromBase(90, "hour"), 1.5);
  assert.equal(timeValueFromBase(90, "min"), 90);
});

test("formatting keeps the minute padded and exponents superscripted", () => {
  assert.equal(fmtHMStr({ h: 2, m: 5, neg: false }), "2hour 05min");
  assert.equal(fmtHMStr({ h: 2, m: 5, neg: true }), "-2hour 05min");
  assert.equal(toSup(2), "²");
  assert.equal(toSup(-3), "⁻³");
});

test("a formatted conversion lists every unit with the source last", { skip: !DOT_DECIMAL }, () => {
  assert.equal(formatConvertResult(makeLengthConversion(12, "inch")), "1 ft < 30.48 cm < 12 inch");
  assert.equal(formatConvertResult(makeLengthConversion(1, "ft")), "12 inch < 30.48 cm < 1 ft");
  // fmtRoundedValue rounds to 4 decimals, then toLocaleString shows at most 3
  // fraction digits by default — so 100/12 displays as 8.333, not 8.3333.
  assert.equal(formatConvertResult(makeLengthConversion(254, "cm")), "100 inch < 8.3333 ft < 254 cm");
  assert.equal(formatConvertResult(makeTimeConversion(90, "min")), "1.5 hour");
  assert.equal(formatConvertResult(null), "");
});

test("automatic local timezone follows the device while manual choices remain fixed", () => {
  assert.equal(resolveLocalZone("auto", "Asia/Seoul"), "Asia/Seoul");
  assert.equal(resolveLocalZone("auto", "America/Los_Angeles"), "America/Los_Angeles");
  assert.equal(resolveLocalZone("auto", "Australia/Perth"), "Australia/Perth");
  assert.equal(resolveLocalZone("Asia/Seoul", "America/Los_Angeles"), "Asia/Seoul");
  assert.throws(() => resolveLocalZone("auto", "Invalid/Zone"), RangeError);
  assert.throws(() => resolveLocalZone("auto", ""), RangeError);
});

test("following the local timezone changes its calendar date without changing the UTC deadline", () => {
  const now = new Date("2026-10-14T00:30:00Z");
  const seoul = calcDuePair("C", null, false, "", resolveLocalZone("auto", "Asia/Seoul"), "UTC", now);
  const la = calcDuePair("C", null, false, "", resolveLocalZone("auto", "America/Los_Angeles"), "UTC", now);
  assert.equal(wall(seoul.local, "Asia/Seoul"), "2026-10-24 23:59");
  assert.equal(wall(la.local, "America/Los_Angeles"), "2026-10-23 23:59");
  assert.equal(la.utc.toISOString(), seoul.utc.toISOString());
});

test("computeTokens rejects division by zero and incompatible unit arithmetic instead of returning lhs", () => {
  const num = (v) => ({ type: "scalar", v });
  const op = (v) => ({ type: "op", v });
  const dur = (h, m = 0) => ({ type: "time", h, m });
  const len = (val, unit) => makeLengthToken(val, unit);

  // Division by zero across scalar, length, and time modes
  assert.equal(computeTokens([num(5), op("÷"), num(0)]), null);
  assert.equal(computeTokens([len(10, "inch"), op("÷"), num(0)]), null);
  assert.equal(computeTokens([dur(2, 0), op("÷"), num(0)]), null);

  // Incompatible unit mixing (length + scalar, length + time, time * time, scalar / time)
  assert.equal(computeTokens([len(10, "inch"), op("+"), num(5)]), null);
  assert.equal(computeTokens([num(5), op("+"), len(10, "inch")]), null);
  assert.equal(computeTokens([len(10, "inch"), op("+"), dur(2, 0)]), null);
  assert.equal(computeTokens([dur(2, 0), op("×"), dur(3, 0)]), null);
  assert.equal(computeTokens([num(2), op("÷"), dur(3, 0)]), null);
});

test("computeTokens evaluates scalar × time commutatively", () => {
  const num = (v) => ({ type: "scalar", v });
  const op = (v) => ({ type: "op", v });
  const dur = (h, m = 0) => ({ type: "time", h, m });

  const left = computeTokens([dur(3, 0), op("×"), num(2)]);
  const right = computeTokens([num(2), op("×"), dur(3, 0)]);
  assert.deepEqual(left, { type: "time", h: 6, m: 0, neg: false });
  assert.deepEqual(right, { type: "time", h: 6, m: 0, neg: false });
});

test("fuel density parser rejects malformed or negative inputs and converts cleanly", () => {
  for (const invalid of ["", ".", "-0.8", "0.8..5", "0.8abc", "NaN", "Infinity", null, undefined]) {
    assert.equal(parseFuelInput(invalid), null, `should reject ${invalid}`);
    assert.equal(toGcm3(invalid, "sg"), null, `toGcm3 should reject ${invalid}`);
  }
  assert.equal(parseFuelInput("0.800"), 0.8);
  assert.equal(parseFuelInput(".8"), 0.8);
  assert.equal(toGcm3("800", "kgm3"), 0.8);
  assert.equal(fromGcm3ToUnit(0.8, "kgm3"), "800.0");
  assert.equal(fromGcm3ToUnit(0.8, "sg"), "0.800");
  assert.equal(fromGcm3ToUnit(-0.8, "sg"), "");
});

test('HHMM time calculator normalizes minutes and supports signed chained sums',()=>{
  assert.equal(parseHHMM('175'),135);
  assert.equal(parseHHMM('45'),45);
  assert.equal(parseHHMM('130'),90);
  for(const value of ['1.5','-1','1234567890','a',''])assert.equal(parseHHMM(value),null);
  let s=timeCalcInitial();
  for(const a of [{type:'digit',d:'1'},{type:'digit',d:'3'},{type:'digit',d:'0'},{type:'op',op:'+'},{type:'digit',d:'4'},{type:'digit',d:'5'},{type:'equals'}])s=timeCalcReducer(s,a);
  assert.equal(formatDuration(s.result),'2:15');
  s=timeCalcReducer(s,{type:'op',op:'-'});
  for(const d of '300')s=timeCalcReducer(s,{type:'digit',d});
  s=timeCalcReducer(s,{type:'equals'});assert.equal(formatDuration(s.result),'−0:45');
});


test('time calculator handles subtraction, clear, sign, correction, limits and repeated equals',()=>{
  const run=(actions,start=timeCalcInitial())=>actions.reduce(timeCalcReducer,start);
  const digits=value=>[...value].map(d=>({type:'digit',d}));
  assert.equal(parseHHMM('99'),99);
  assert.equal(parseHHMM('999'),639);
  assert.equal(parseHHMM(['130']),null);
  assert.equal(formatDuration(1500),'25:00');
  assert.equal(formatDuration(-0),'0:00');
  assert.equal(formatDuration(NaN),'Invalid input');
  let s=run([...digits('45'),{type:'op',op:'-'},...digits('130'),{type:'equals'}]);
  assert.equal(s.result,-45);
  assert.equal(timeCalcReducer(s,{type:'equals'}).result,-45);
  assert.equal(timeCalcReducer(s,{type:'sign'}).result,45);
  assert.deepEqual(timeCalcReducer(s,{type:'clear'}),timeCalcInitial());
  s=run([...digits('123'),{type:'back'}]);assert.equal(s.input,'12');
  s=run(digits('1234567890'));assert.equal(s.input,'123456789');
  assert.equal(timeCalcReducer(s,{type:'digit',d:'.'}),s);
  assert.equal(timeCalcReducer(s,{type:'op',op:'*'}),s);
  s=run([...digits('130'),{type:'op',op:'+'},{type:'op',op:'-'},...digits('30'),{type:'equals'}]);assert.equal(s.result,60);
});

test("fuel unit changes always use the entered precision in both directions", () => {
  assert.equal(fuelDensityFields("0.80049", "gcm3", "kgm3").massValue, "800.5");
  assert.equal(fuelDensityFields("0.80049", "gcm3", "gcm3").massValue, "0.80049");
  const pounds = "6.6749";
  assert.equal(fuelDensityFields(pounds, "lbsgal", "kgm3").massValue, (Number(pounds) / FUEL_DENSITY_FACTOR * 1000).toFixed(1));
  assert.equal(fuelDensityFields(pounds, "lbsgal", "kgm3").lbsgal, pounds);
});
test("fuel fields distinguish partial input, zero, invalid values and conversion overflow", () => {
  assert.deepEqual(fuelDensityFields(".", "gcm3", "gcm3"), {massValue:".", lbsgal:"", error:""});
  assert.equal(fuelDensityFields("0", "gcm3", "kgm3").lbsgal, "0.00");
  for (const invalid of ["-2", "0..1", "9".repeat(308)]) {
    const fields = fuelDensityFields(invalid, "gcm3", "gcm3");
    assert.equal(fields.lbsgal, "");
    assert.ok(fields.error);
  }
});

test('time calculator history keeps the whole chain, not the running total',()=>{
  const run=actions=>actions.reduce(timeCalcReducer,timeCalcInitial());
  const plus={type:'op',op:'+'}, minus={type:'op',op:'-'}, d=v=>({type:'digit',d:v});
  // Regression: 1+2+3+4= was recorded as "0:06 + 0:04".
  let s=run([d('1'),plus,d('2'),plus,d('3'),plus,d('4'),{type:'equals'}]);
  assert.equal(s.result,10);
  assert.equal(s.expr,'0:01 + 0:02 + 0:03 + 0:04');
  // Changing the operator before the next value replaces it instead of adding one.
  s=run([d('1'),d('3'),d('0'),plus,minus,d('3'),d('0'),{type:'equals'}]);
  assert.equal(s.expr,'1:30 − 0:30');
  // Continuing from a result starts the chain at that result.
  s=run([d('1'),plus,d('2'),{type:'equals'},plus,d('5'),{type:'equals'}]);
  assert.equal(s.expr,'0:03 + 0:05');
  assert.equal(s.result,8);
});

test('time entry shows the digits as typed until it is committed (466 is 4:66, not 5:06)', () => {
  assert.equal(formatTypedHHMM('466'), '4:66');
  assert.equal(formatTypedHHMM('5'), '0:05');
  assert.equal(formatTypedHHMM('533'), '5:33');
  assert.equal(formatTypedHHMM('466', -1), '−4:66');
  assert.equal(formatTypedHHMM(''), null);
  let s = timeCalcInitial();
  for (const d of '533') s = timeCalcReducer(s, { type:'digit', d });
  s = timeCalcReducer(s, { type:'op', op:'+' });
  for (const d of '466') s = timeCalcReducer(s, { type:'digit', d });
  assert.equal(formatTypedHHMM(s.input), '4:66');
  s = timeCalcReducer(s, { type:'equals' });
  assert.equal(formatDuration(s.result), '10:39');
  assert.equal(s.expr, '5:33 + 5:06');
});

import { FUEL_TYPES, fuelInRange, fuelDensityFields as fdf } from "../lib/core.js";
test("fuel spec ranges flag values outside the selected fuel", () => {
  assert.equal(fuelInRange(0.800, "jeta"), true);
  assert.equal(fuelInRange(0.775, "jeta"), true);
  assert.equal(fuelInRange(0.7749, "jeta"), false);
  assert.equal(fuelInRange(0.774, "jeta"), false);
  assert.equal(fuelInRange(0.841, "jeta"), false);
  assert.equal(fuelInRange(0.760, "jetb"), true);
  assert.equal(fuelInRange(0.845, "jp5"), true);
  assert.equal(fuelInRange(0.800, "unknown"), true);  // falls back to Jet A / A-1
  assert.ok(Math.abs(fdf("800", "kgm3", "kgm3").density - 0.8) < 1e-12);
  assert.ok(Math.abs(fdf("6.68", "lbsgal", "gcm3").density - 6.68 / 8.345404452) < 1e-6);
  assert.equal(Object.keys(FUEL_TYPES).length, 3);
});

test("due date stays on its calendar day where 23:59 does not exist (America/Nuuk)", () => {
  // Nuuk jumps from Saturday 23:00 straight to Sunday 00:00 at the end of March.
  const zone = "America/Nuuk";
  const b = calcDuePair("B", null, true, "2026-03-28", zone, "LOCAL").local;
  assert.deepEqual([getPartsInZone(b, zone).month, getPartsInZone(b, zone).day], [3, 31]);
  const same = calcDuePair("A", "0", true, "2026-03-28", zone, "LOCAL").local;
  assert.equal(getPartsInZone(same, zone).day, 28);
});

test("every IANA zone: start + N days lands on that calendar day around DST seasons", () => {
  for (const zone of Intl.supportedValuesOf("timeZone")) {
    for (const [m0, len] of [[2, 61], [8, 92]]) {
      for (let d = 0; d < len; d += 1) {
        const start = new Date(Date.UTC(2026, m0, 1 + d));
        const due = calcDuePair("B", null, true, start.toISOString().slice(0, 10), zone, "LOCAL").local;
        const p = getPartsInZone(due, zone);
        assert.equal(Date.UTC(p.year, p.month - 1, p.day), Date.UTC(2026, m0, 1 + d + 3), `${zone} ${start.toISOString().slice(0, 10)}`);
      }
    }
  }
});

test("NORMAL calculator: × and ÷ come before + and −", async () => {
  const { computeTokens: c } = await import("../lib/core.js");
  const S = (v) => ({ type: "scalar", v }), O = (v) => ({ type: "op", v });
  const T = (h, m) => ({ type: "time", h, m }), L = (base) => ({ type: "length", unit: "inch", dim: 1, base });
  assert.equal(c([S(2), O("+"), S(3), O("×"), S(4)]).v, 14);
  assert.equal(c([S(10), O("-"), S(6), O("÷"), S(2)]).v, 7);
  assert.equal(c([S(2), O("×"), S(3), O("+"), S(4), O("×"), S(5)]).v, 26);
  assert.equal(c([S(200), O("+"), { type: "scalar", v: 0.1, percent: true }]).v, 220);
  assert.deepEqual(c([T(1, 0), O("+"), T(0, 30), O("×"), S(2)]), { type: "time", h: 2, m: 0, neg: false });
  // Group results are not rounded before they are added: 60/7 + 60/7 = 17.14 → 0:17.
  assert.equal(c([T(1, 0), O("÷"), S(7), O("+"), T(1, 0), O("÷"), S(7)]).m, 17);
  assert.equal(c([L(10), O("+"), L(2), O("×"), S(3)]).value, 16);
  assert.equal(c([S(1), O("+"), S(5), O("÷"), S(0)]), null);
});

test("NORMAL calculator precedence with units and %", async () => {
  const { computeTokens: c, fmtResultStr: f } = await import("../lib/core.js");
  const S = (v) => ({ type: "scalar", v }), O = (v) => ({ type: "op", v }), P = (v) => ({ type: "scalar", v, percent: true });
  const T = (h, m) => ({ type: "time", h, m }), L = (b, unit = "inch") => ({ type: "length", unit, dim: 1, base: b });
  const r = (t) => (c(t) ? f(c(t)) : "Invalid");
  assert.equal(r([S(2), O("+"), S(3), O("×"), P(0.1)]), "2.3");
  assert.equal(r([T(0, 30), O("-"), T(1, 0), O("×"), S(2)]), "-1hour 30min");
  assert.equal(r([L(10), O("-"), L(24, "ft"), O("÷"), S(2)]), "-2inch");
  assert.equal(r([L(12, "ft"), O("+"), L(6), O("÷"), S(2)]), "1.25ft");
  assert.equal(r([S(2), O("×"), L(3), O("+"), S(4), O("×"), L(5)]), "26inch");
  assert.equal(r([T(10, 0), O("÷"), T(2, 0), O("+"), S(1)]), "6");
  assert.equal(r([S(5), O("÷"), S(0), O("×"), S(0)]), "Invalid");
  // `a + n% × b` is (n% of a) × b, like a phone calculator (was 200.2).
  assert.equal(r([S(200), O("+"), P(0.1), O("×"), S(2)]), "240");
  assert.equal(r([S(200), O("-"), P(0.1), O("÷"), S(2)]), "190");
  assert.equal(r([L(10), O("+"), P(0.5), O("×"), S(2)]), "20inch");
  assert.equal(r([T(2, 0), O("+"), P(0.5), O("×"), S(2)]), "4hour 00min");
  assert.equal(r([P(0.1), O("×"), S(2)]), "0.2");
});

test("fuel status uses the original reading across unit changes and all limits", () => {
  for (const [type, {min,max}] of Object.entries(FUEL_TYPES)) {
    for (const [k, inside] of [[min*1000-0.1,false],[min*1000,true],[max*1000,true],[max*1000+0.1,false]]) {
      for (const display of ["kgm3","gcm3"]) {
        assert.equal(fuelInRange(fdf(String(k),"kgm3",display).density,type),inside);
      }
    }
  }
});
