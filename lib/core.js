/**
 * Pure calculation helpers shared by the React app and Node tests.
 * Keep this module free of DOM, React, storage, and native APIs.
 */

// Zones already checked once: building an Intl formatter just to validate a zone is slow, and the app
// re-resolves the device zone every second.
const VALID_ZONES = new Set();

export function resolveLocalZone(selection, deviceZone) {
  const zone = selection === "auto" ? (deviceZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone) : selection;
  if (typeof zone !== "string" || !zone) throw new RangeError("Local timezone is unavailable");
  if (!VALID_ZONES.has(zone)) { new Intl.DateTimeFormat("en", { timeZone: zone }); VALID_ZONES.add(zone); }
  return zone;
}

const PARTS_FORMATTERS = new Map();

function getPartsFormatter(timeZone) {
  if (!PARTS_FORMATTERS.has(timeZone)) {
    PARTS_FORMATTERS.set(timeZone, new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }));
  }
  return PARTS_FORMATTERS.get(timeZone);
}

export function getPartsInZone(date, timeZone) {
  const parts = getPartsFormatter(timeZone).formatToParts(date);
  return Object.fromEntries(
    parts.filter((part) => part.type !== "literal").map((part) => [part.type, Number(part.value)]),
  );
}

export function getOffsetMs(date, timeZone) {
  const parts = getPartsInZone(date, timeZone);
  return Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  ) - date.getTime();
}

export function zonedDateToUtc(year, month, day, hour, minute, timeZone) {
  const wallClockMs = Date.UTC(year, month, day, hour, minute, 0, 0);
  let utcMs = wallClockMs;
  for (let iteration = 0; iteration < 3; iteration += 1) {
    utcMs = wallClockMs - getOffsetMs(new Date(utcMs), timeZone);
  }
  return utcMs;
}

/**
 * Calculate 23:59 due dates in UTC and a selected local timezone.
 *
 * Calendar intervals are applied in the calendar that owns the deadline.
 * Adding a fixed number of milliseconds to a local instant drifts across DST
 * and can display the following date instead of the intended deadline.
 */
export function parseDayCount(value) {
  if (typeof value !== "string" && typeof value !== "number") return null;
  if (!/^[0-9]+$/.test(String(value ?? ""))) return null;
  const days = Number(value);
  return Number.isInteger(days) && days >= 0 && days <= 9999 ? days : null;
}

// Fixed MEL calendar-day intervals (Category A is set per defect) and the NEF·MOI default.
export const MEL_CATEGORY_DAYS = { B: 3, C: 10, D: 120 };
export const NEF_MOI_DEFAULT_DAYS = 240;

export function calcDuePair(
  type,
  customDays,
  useCustom,
  customDateStr,
  localZone = "Asia/Seoul",
  customTz = "UTC",
  now = new Date(),
) {
  const daysMap = { A: parseDayCount(customDays), ...MEL_CATEGORY_DAYS, MOI: NEF_MOI_DEFAULT_DAYS };
  if (!Object.prototype.hasOwnProperty.call(daysMap, type) || daysMap[type] === null) return { utc: null, local: null };

  const days = daysMap[type];
  // Add the interval on the calendar, then take 23:59 of that day in the zone.
  function dueOn(year, month, day, zone) {
    const target = new Date(Date.UTC(year, month, day + days));
    return endOfDayInZone(target.getUTCFullYear(), target.getUTCMonth(), target.getUTCDate(), zone);
  }

  if (useCustom) {
    const match = String(customDateStr || "").match(/^(\d{4})-(\d{2})-(\d{2})(?:T\d{2}:\d{2})?$/);
    if (!match) return { utc: null, local: null };

    const year = parseInt(match[1], 10);
    const month = parseInt(match[2], 10) - 1;
    const day = parseInt(match[3], 10);
    const probe = new Date(Date.UTC(year, month, day));
    if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month || probe.getUTCDate() !== day) {
      return { utc: null, local: null };
    }
    const due = dueOn(year, month, day, customTz === "UTC" ? "UTC" : localZone);
    return { utc: due, local: due };
  }

  const localNow = getPartsInZone(now, localZone);
  return {
    utc: dueOn(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), "UTC"),
    local: dueOn(localNow.year, localNow.month - 1, localNow.day, localZone),
  };
}

// 23:59 of a calendar day in a zone. Where 23:59 does not exist (a DST jump at
// 23:00, e.g. America/Nuuk), use the last minute that still falls on that day
// instead of letting the instant slide into the next day.
export function endOfDayInZone(year, month, day, zone) {
  if (zone === "UTC") return new Date(Date.UTC(year, month, day, 23, 59, 0, 0));
  let ms = zonedDateToUtc(year, month, day, 23, 59, zone);
  const want = Date.UTC(year, month, day);
  for (let i = 0; i < 4; i += 1) {
    const p = getPartsInZone(new Date(ms), zone);
    if (Date.UTC(p.year, p.month - 1, p.day) <= want) break;
    // One minute before the next local midnight, measured with the offset in force after the jump.
    ms = Date.UTC(year, month, day + 1) - (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - ms) - 60000;
  }
  return new Date(ms);
}

export function lengthFactorToInch(unit) {
  if (unit === "ft") return 12;
  if (unit === "cm") return 1 / 2.54;
  return 1;
}

export const LENGTH_CONVERSION_UNITS = ["inch", "ft", "cm"];

export function orderedLengthConversionUnits(sourceUnit) {
  if (!LENGTH_CONVERSION_UNITS.includes(sourceUnit)) return LENGTH_CONVERSION_UNITS;
  return LENGTH_CONVERSION_UNITS.filter((unit) => unit !== sourceUnit).concat(sourceUnit);
}

export function makeLengthConversion(value, unit) {
  const order = orderedLengthConversionUnits(unit);
  return {
    kind: "length",
    baseInch: value * lengthFactorToInch(unit),
    unit: order[0],
    sourceUnit: unit,
  };
}

// ─── Formatting and unit/duration arithmetic ─────────────────────────────────
// These moved out of app.jsx so the Node suite can reach them. They were the
// other half of the conversion path already living here: app.jsx carried its
// own copies of lengthFactorToInch and orderedLengthConversionUnits, so a fix
// to one table silently left the other behind.

export const pad = (n) => String(n).padStart(2, "0");

const MON3 = ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
/** DD-MON-YYYY of `date` in `timeZone` (the app's date style); "—" for a missing date. */
export function fmt29MAR(date, timeZone = "UTC") {
  if (!date || isNaN(date)) return "—";
  const p = getPartsInZone(date, timeZone);
  return `${pad(p.day)}-${MON3[p.month - 1]}-${p.year}`;
}

export function tMins({ h, m, neg }) {
  return (neg ? -1 : 1) * (h * 60 + m);
}

export function toHM(tm) {
  const rounded = Math.sign(tm) * Math.round(Math.abs(tm));
  const neg = rounded < 0;
  const abs = Math.abs(rounded);
  return { h: Math.floor(abs / 60), m: abs % 60, neg };
}

const round10 = (value) => parseFloat(Number(value).toFixed(10)) || 0;

export function fmtNum(value) {
  // Longer than the display: a cut-off number would read as a smaller one.
  if (Math.abs(value) >= 1e16) {
    const [digits, power] = Number(value).toExponential(9).split("e+");
    return `${Number(digits)} × 10${toSup(power)}`;
  }
  return round10(value).toLocaleString("en-US", { maximumFractionDigits: 10 });
}

export function toSup(n) {
  const map = { 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹", "-": "⁻" };
  return String(n).split("").map((ch) => map[ch] ?? ch).join("");
}

export function fmtHMStr({ h, m, neg }) {
  return `${neg ? "-" : ""}${h.toLocaleString("en-US")}hour ${pad(m)}min`;
}

export function fmtLengthStr({ value, unit, dim = 1, neg }) {
  return `${neg ? "-" : ""}${fmtNum(Math.abs(value))}${unit}${dim !== 1 ? toSup(dim) : ""}`;
}

export function fmtResultStr(result) {
  if (!result) return "";
  if (result.type === "scalar") return fmtNum(result.v);
  if (result.type === "length") return fmtLengthStr(result);
  return fmtHMStr(result);
}

export function fmtRoundedValue(value) {
  // Four decimals would turn a small dimension into 0 (0.0002 inch → "0 ft"): keep four digits instead.
  if (value !== 0 && Math.abs(value) < 0.01) return Number(value.toPrecision(4)).toLocaleString("en-US", { maximumFractionDigits: 20 });
  return parseFloat(value.toFixed(4)).toLocaleString("en-US", { maximumFractionDigits: 4 });
}

export function fmtUnitValue(value, unit) {
  return `${fmtRoundedValue(value)} ${unit}`;
}

export function lengthValueFromBase(baseInch, unit) {
  if (unit === "ft") return baseInch / 12;
  if (unit === "cm") return baseInch * 2.54;
  return baseInch;
}

export function lengthValueFromBaseDim(base, unit, dim = 1) {
  return base / Math.pow(lengthFactorToInch(unit), dim);
}

export function makeLengthToken(value, unit) {
  return {
    type: "length",
    value,
    unit,
    dim: 1,
    base: value * lengthFactorToInch(unit),
    display: `${value.toLocaleString("en-US", { useGrouping: false, maximumFractionDigits: 20 })}${unit}`, // never "1e-7inch"
  };
}

export function timeValueFromBase(baseMin, unit) {
  return unit === "hour" ? baseMin / 60 : baseMin;
}

export function makeTimeConversion(baseMin, sourceUnit) {
  return { kind: "time", baseMin, unit: sourceUnit === "min" ? "hour" : "min" };
}

export function advanceConversion(result) {
  if (!result) return null;
  if (result.kind === "length") {
    const order = orderedLengthConversionUnits(result.sourceUnit);
    const idx = order.indexOf(result.unit);
    return { ...result, unit: order[(idx + 1) % order.length], sourceUnit: result.sourceUnit || result.unit };
  }
  if (result.kind === "time") {
    return { ...result, unit: result.unit === "hour" ? "min" : "hour" };
  }
  return result;
}

export function standaloneConversionSheetFor(state) {
  if (state.tokens.length) return null;

  if (state.unitType !== null && state.unitValue !== null) {
    const signedValue = state.negativeEntry ? -state.unitValue : state.unitValue;
    const baseInch = signedValue * lengthFactorToInch(state.unitType);
    const rows = [
      { value:fmtRoundedValue(baseInch / 12), unit:"ft" },
      { value:fmtRoundedValue(baseInch), unit:"inch" },
      { value:fmtRoundedValue(baseInch * 2.54), unit:"cm" },
    ].filter(row => row.unit !== state.unitType);
    return {
      kind:"length",
      source:`${fmtNum(signedValue)}${state.unitType}`,
      rows,
    };
  }

  if (state.hPart !== null) {
    const hours = parseInt(state.hPart) || 0;
    const minutes = parseInt(state.buffer) || 0;
    const baseMin = (state.negativeEntry ? -1 : 1) * (hours * 60 + minutes);
    const source = [
      hours ? `${hours.toLocaleString("en-US")}hour` : "",
      minutes || !hours ? `${minutes.toLocaleString("en-US")}min` : "",
    ].filter(Boolean).join(" ");
    const rows = [
      hours ? { value:fmtRoundedValue(baseMin), unit:"min" } : { value:fmtHMStr(toHM(baseMin)), unit:"" },
      { value:fmtRoundedValue(baseMin * 60), unit:"sec" },
      { value:fmtRoundedValue(baseMin * 60000), unit:"m.sec" },
    ];
    return { kind:"time", source:state.negativeEntry ? `-${source}` : source, rows };
  }

  return null;
}
export function formatConvertResult(result) {
  if (!result) return "";
  if (result.kind === "length") {
    return orderedLengthConversionUnits(result.sourceUnit || result.unit)
      .map((unit) => fmtUnitValue(lengthValueFromBase(result.baseInch, unit), unit))
      .join(" < ");
  }
  if (result.kind === "time") return fmtUnitValue(timeValueFromBase(result.baseMin, result.unit), result.unit);
  return fmtUnitValue(result.value, result.unit);
}

// `a + n%` / `a − n%` adds or removes n% of a; × and ÷ use n% as the fraction n/100.
const percentOf = (left, op, right) => (right.percent && (op === "+" || op === "-") ? left * right.v : right.v);

function applyScalarOp(left, op, right) {
  const rv = percentOf(left, op, right);
  if (op === "+") return left + rv;
  if (op === "-") return left - rv;
  if (op === "×") return left * rv;
  if (op === "÷") return rv === 0 ? null : left / rv;
  return null;
}

// × and ÷ bind tighter than + and −, like a normal calculator: each ×/÷ run is worked out first
// (unrounded), then the results are added and subtracted left to right. `a + n%` keeps its meaning
// because a lone percent term is passed through untouched.
export function computeTokens(tokens) {
  if (!Array.isArray(tokens) || !tokens.length || tokens.length % 2 === 0) return null;
  // "− 10%" starts from 0, and 10% of 0 would silently answer 0: read it as −0.1 instead.
  if (tokens[0]?.leadingZero && tokens[2]?.percent) tokens = tokens.map((t, i) => (i === 2 ? { ...t, percent: false } : t));
  const isMul = (t) => t && t.type === "op" && (t.v === "×" || t.v === "÷");
  const terms = [];
  for (let i = 0; i < tokens.length; ) {
    let j = i;
    while (isMul(tokens[j + 1])) j += 2;
    if (j === i) terms.push(tokens[i]);
    else {
      const run = tokens.slice(i, j + 1);
      // `a + n% × b` means (n% of a) × b, like a phone calculator: turn the leading n% into an amount.
      if (run[0].percent && i > 0) {
        const total = computeChain(terms.slice(0, -1), true);
        if (!total) return null;
        const p = run[0].v;
        run[0] = total.type === "length" ? { ...total, base: total.base * p }
          : total.type === "time" ? { type: "time", h: 0, m: Math.abs(tMins(total) * p), neg: tMins(total) * p < 0 }
          : { type: "scalar", v: total.v * p };
      }
      const term = computeChain(run, true);
      if (!term) return null;
      terms.push(term);
    }
    if (j + 1 < tokens.length) terms.push(tokens[j + 1]);
    i = j + 2;
  }
  return computeChain(terms);
}

// Left to right. `raw` returns an unrounded token that can be fed back in.
function computeChain(tokens, raw = false) {
  if (!Array.isArray(tokens) || !tokens.length || tokens.length % 2 === 0) return null;
  if (!tokens.every((t, i) => {
    if (!t || typeof t !== "object") return false;
    if (i % 2) return t.type === "op" && ["+", "-", "×", "÷"].includes(t.v);
    if (t.type === "scalar") return Number.isFinite(t.v);
    if (t.type === "time") return Number.isFinite(t.h) && Number.isFinite(t.m) && Number.isFinite(tMins(t));
    return t.type === "length" && LENGTH_CONVERSION_UNITS.includes(t.unit)
      && Number.isFinite(t.base) && Number.isInteger(t.dim);
  })) return null;
  const hasLength = tokens.some((t) => t.type === "length");
  const hasTime = tokens.some((t) => t.type === "time");
  if (hasLength && hasTime) return null;

  if (hasLength) {
    let res = tokens[0];
    if (!res) return null;
    for (let i = 1; i < tokens.length - 1; i += 2) {
      const op = tokens[i];
      const right = tokens[i + 1];
      if (!op || !right) break;
      if (res.type === "length" && right.type === "length") {
        if (op.v === "+" || op.v === "-") {
          if (res.dim !== right.dim) return null;
          res = { ...res, base: op.v === "+" ? res.base + right.base : res.base - right.base };
        } else if (op.v === "×") {
          res = { type: "length", unit: res.unit, dim: res.dim + right.dim, base: res.base * right.base };
        } else if (op.v === "÷") {
          if (right.base === 0) return null;
          if (res.dim === right.dim) res = { type: "scalar", v: round10(res.base / right.base) };
          else res = { type: "length", unit: res.unit, dim: res.dim - right.dim, base: res.base / right.base };
        } else {
          return null;
        }
      } else if (res.type === "length" && right.type === "scalar") {
        if (right.percent && (op.v === "+" || op.v === "-")) {
          const delta = res.base * right.v;
          res = { ...res, base: op.v === "+" ? res.base + delta : res.base - delta };
        } else if (op.v === "×") res = { ...res, base: res.base * right.v };
        else if (op.v === "÷") {
          if (right.v === 0) return null;
          res = { ...res, base: res.base / right.v };
        } else {
          return null;
        }
      } else if (res.type === "scalar" && right.type === "length") {
        if (op.v === "×") res = { ...right, base: right.base * res.v };
        else if (res.leadingZero && res.v === 0 && (op.v === "+" || op.v === "-")) {
          res = { ...right, base: op.v === "-" ? -right.base : right.base };
        }
        else return null;
      } else if (res.type === "scalar" && right.type === "scalar") {
        const nextVal = applyScalarOp(res.v, op.v, right);
        if (nextVal === null) return null;
        res = { type: "scalar", v: nextVal };
      } else {
        return null;
      }
    }
    if (res.type === "length") {
      if (!Number.isFinite(res.base)) return null;
      if (raw) return { type: "length", unit: res.unit, dim: res.dim, base: res.base };
      const value = round10(lengthValueFromBaseDim(Math.abs(res.base), res.unit, res.dim));
      return { ...res, value, neg: value !== 0 && res.base < 0 };
    }
    if (res.type === "scalar") {
      if (!Number.isFinite(res.v)) return null;
      return { type: "scalar", v: raw ? res.v : round10(res.v) };
    }
    return res;
  }

  if (!hasTime) {
    if (tokens[0]?.type !== "scalar") return null;
    let res = tokens[0]?.v ?? 0;
    for (let i = 1; i < tokens.length - 1; i += 2) {
      const op = tokens[i];
      const right = tokens[i + 1];
      if (!op || !right) break;
      if (right.type !== "scalar") return null;
      res = applyScalarOp(res, op.v, right);
      if (res === null) return null;
    }
    if (!Number.isFinite(res)) return null;
    return { type: "scalar", v: raw ? res : round10(res) };
  }

  // Time calculation when any time token is present.
  // Track whether the current accumulator is a duration in minutes or a dimensionless scalar
  // so that `2 × 3hour` and `3hour × 2` both yield 6hour 00min, while `2hour + 1` adds 1 hour.
  const first = tokens[0];
  let acc = first.type === "time"
    ? { kind: "time", mins: tMins(first) }
    : { kind: "scalar", v: first.v || 0 };

  for (let i = 1; i < tokens.length - 1; i += 2) {
    const op = tokens[i];
    const right = tokens[i + 1];
    if (!op || !right) break;

    if (op.v === "+" || op.v === "-") {
      const leftMins = acc.kind === "time" ? acc.mins : acc.v * 60;
      const rightMins = right.type === "time" ? tMins(right)
        : right.percent ? leftMins * right.v : (right.v || 0) * 60;
      acc = { kind: "time", mins: op.v === "+" ? leftMins + rightMins : leftMins - rightMins };
    } else if (op.v === "×") {
      if (acc.kind === "time" && right.type === "scalar") {
        acc = { kind: "time", mins: acc.mins * (right.v ?? 0) };
      } else if (acc.kind === "scalar" && right.type === "time") {
        acc = { kind: "time", mins: acc.v * tMins(right) };
      } else if (acc.kind === "scalar" && right.type === "scalar") {
        acc = { kind: "scalar", v: acc.v * (right.v ?? 0) };
      } else {
        return null;
      }
    } else if (op.v === "÷") {
      if (acc.kind === "time" && right.type === "scalar") {
        if (!right.v) return null;
        acc = { kind: "time", mins: acc.mins / right.v };
      } else if (acc.kind === "scalar" && right.type === "scalar") {
        if (!right.v) return null;
        acc = { kind: "scalar", v: acc.v / right.v };
      } else if (acc.kind === "time" && right.type === "time") {
        if (!tMins(right)) return null;
        acc = { kind: "scalar", v: acc.mins / tMins(right) };
      } else {
        return null;
      }
    } else {
      return null;
    }
  }

  // time ÷ time is a plain ratio (3hour ÷ 1hour = 3), not a duration.
  if (acc.kind === "scalar") return Number.isFinite(acc.v) ? { type: "scalar", v: raw ? acc.v : round10(acc.v) } : null;
  const finalMins = acc.mins;
  if (!Number.isFinite(finalMins)) return null;
  if (raw) return { type: "time", h: 0, m: Math.abs(finalMins), neg: finalMins < 0 };
  return { type: "time", ...toHM(finalMins) };
}

// Exact definitions: 1 US gal = 3.785411784 L, 1 lb = 0.45359237 kg (1 g/cm³ = 8.3454 lb/US gal).
export const FUEL_DENSITY_FACTOR = 3.785411784 / 0.45359237;

export function parseFuelInput(value) {
  // Decimal keypads in comma locales type "0,8".
  const s = String(value ?? "").trim().replace(",", ".");
  if (!s || !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function toGcm3(value, unit) {
  const n = parseFuelInput(value);
  if (n === null) return null;
  return unit === "kgm3" ? n / 1000 : n;
}

const FUEL_MAX_VALUE = 1e15;

export function fromGcm3ToUnit(gcm3, unit) {
  if (!Number.isFinite(gcm3) || gcm3 < 0) return "";
  const converted = unit === "kgm3" ? gcm3 * 1000 : gcm3;
  return Number.isFinite(converted) && converted < FUEL_MAX_VALUE ? converted.toFixed(unit === "kgm3" ? 1 : 3) : "";
}

// Always convert from the last edited field, even after the display unit changes.
export function fuelDensityFields(value, sourceUnit, massUnit) {
  const fromUS = sourceUnit === "lbsgal";
  const entered = parseFuelInput(value);
  const fields = { massValue: fromUS ? "" : value, lbsgal: fromUS ? value : "", error: "" };
  if (String(value).trim() === "" || value === "." || value === ",") return fields;
  if (entered === null) {
    fields.error = "Enter a non-negative decimal number.";
    return fields;
  }
  const density = fromUS ? entered / FUEL_DENSITY_FACTOR : toGcm3(value, sourceUnit);
  const pounds = fromUS ? entered : density * FUEL_DENSITY_FACTOR;
  const metric = sourceUnit === massUnit ? value : fromGcm3ToUnit(density, massUnit);
  if (!Number.isFinite(pounds) || pounds >= FUEL_MAX_VALUE || !Number.isFinite(density) || density >= FUEL_MAX_VALUE || metric === "") {
    fields.error = "This value is too large to convert.";
    return fields;
  }
  return { massValue: metric, lbsgal: fromUS ? value : pounds.toFixed(2), error: "", density };
}

// Specification density limits at 15 °C, g/cm³ (ASTM D1655 / DEF STAN 91-091 for Jet A and A-1, JP-8 shares
// them via MIL-DTL-83133; ASTM D6615 for Jet B; MIL-DTL-5624 for JP-5).
export const FUEL_TYPES = {
  jeta: { label: "Jet A / A-1", min: 0.775, max: 0.840 },
  jetb: { label: "Jet B", min: 0.751, max: 0.802 },
  jp5:  { label: "JP-5", min: 0.788, max: 0.845 },
};
// Compare the original density before formatting either display.
export function fuelInRange(density, type) {
  const range = FUEL_TYPES[type] || FUEL_TYPES.jeta;
  return Number.isFinite(density) && density >= range.min && density <= range.max;
}

// HHMM is a duration entry, so overflowing minutes are carried into hours.
export function parseHHMM(value) {
  if (typeof value !== 'string' || !/^\d{1,9}$/.test(value)) return null;
  const n=Number(value);
  return Math.floor(n/100)*60+n%100;
}
// The entry exactly as typed (466 → "4:66"), so the keypad never seems to change the digits.
// parseHHMM still turns it into 5:06 when the value is committed with an operator or =.
export function formatTypedHHMM(input, sign=1) {
  if (typeof input !== 'string' || !/^\d{1,9}$/.test(input)) return null;
  const n=Number(input);
  return `${sign<0&&n>0?'−':''}${Math.floor(n/100)}:${pad(n%100)}`;
}
export function formatDuration(minutes) {
  if (!Number.isSafeInteger(minutes)) return 'Invalid input';
  const n=Math.abs(minutes);
  return `${minutes<0?'−':''}${Math.floor(n/60)}:${pad(n%60)}`;
}
// terms keeps every entered value and operator so the history shows the whole chain
// (0:01 + 0:02 + 0:03 + 0:04), not only the running total; expr is set on the = result.
// prev is the state before the last operator, so ⌫ on an empty entry undoes that operator.
export const timeCalcInitial=()=>({input:'',sign:1,total:null,op:'+',result:null,terms:[],expr:'',prev:null});
const opSymbol=op=>op==='-'?'−':'+';
// 01:45 − 23:30 is −21:45 as a duration; when the end time is on the next day it is 2:15. Null when that reading cannot apply.
export const nextDayMinutes = result => result !== null && result < 0 && result > -1440 ? result + 1440 : null;
export function timeCalcReducer(s,a) {
  if(a.type==='clear')return timeCalcInitial();
  if(a.type==='digit') {
    if(!/^\d$/.test(a.d))return s;
    const old=s.result!==null?'':s.input;
    if(old.length>=9)return s;
    return {...s,input:(old==='0'?'':old)+a.d,sign:s.result!==null?1:s.sign,result:null};
  }
  if(a.type==='back') {
    if(s.result!==null)return timeCalcInitial();
    if(s.input===''&&s.prev)return s.prev;
    return {...s,input:s.input.slice(0,-1)};
  }
  if(a.type==='sign')return s.result!==null?{...s,result:-s.result}:{...s,sign:-s.sign};
  if(a.type!=='op'&&a.type!=='equals')return s;
  if(a.type==='op'&&!['+','-'].includes(a.op))return s;
  if(a.type==='equals'&&s.result!==null)return s;
  const terms=s.terms||[];
  const entry=s.result!==null?s.result:s.input?parseHHMM(s.input)*s.sign:null;
  if(entry===null) {
    if(a.type==='op') {
      // A leading − starts from 0:00 so "− 30 =" gives −0:30 instead of dropping the sign.
      if(s.total===null)return a.op==='-'?{...timeCalcInitial(),total:0,op:'-',terms:['0:00','−'],prev:s}:s;
      return {...s,op:a.op,terms:[...terms.slice(0,-1),opSymbol(a.op)]};
    }
    // "1:30 + =" finishes with the running total rather than ignoring =.
    return s.total===null?s:{...timeCalcInitial(),result:s.total,expr:terms.slice(0,-1).join(' ')};
  }
  const result=s.total===null?entry:s.op==='-'?s.total-entry:s.total+entry;
  if(!Number.isSafeInteger(result))return s;
  const chain=[...terms,formatDuration(entry)];
  return a.type==='op'
    ?{...timeCalcInitial(),total:result,op:a.op,terms:[...chain,opSymbol(a.op)],prev:s}
    :{...timeCalcInitial(),result,expr:chain.join(' ')};
}

// ─── Regular calculator state ────────────────────────────────────────────────
// Moved from app.jsx so the key sequences can be regression-tested.
// undo: the entry before hour/min or a length unit was pressed (⌫ restores it exactly).
// prev: the whole state before the last operator (⌫ on an empty entry restores it).
const MAX_ENTRY_DIGITS = 15;
export const initCalc = () => ({
  tokens:[], buffer:"", hPart:null,
  unitType:null, unitValue:null,
  pendingOp:null, result:null, isResult:false, minExplicit:false,
  undo:null, prev:null,
});

export function finalizeEntry(buffer, hPart) {
  if (hPart !== null) return { type:"time", h:hPart, m:parseInt(buffer)||0 };
  if (buffer !== "" && buffer !== ".") {
    const n = parseFloat(buffer);
    const isPercent = buffer.endsWith("%");
    const cleanDisplay = buffer.endsWith(".") ? buffer.slice(0, -1) : buffer;
    // Treat plain numbers as scalar values unless hour is explicitly selected.
    return { type:"scalar", v:isNaN(n)?0:(isPercent?n/100:n), display:cleanDisplay, ...(isPercent ? { percent:true } : {}) };
  }
  return null;
}

export function finalizeStateEntry(state) {
  if (state.unitType !== null && state.unitValue !== null) return makeLengthToken(state.unitValue, state.unitType);
  return finalizeEntry(state.buffer, state.hPart);
}

// What "=" evaluates: the typed entry is appended and a dangling operator (5 + =) is dropped.
export function equalsTokens(state) {
  const entry = finalizeStateEntry(state);
  const toks = entry ? [...state.tokens, entry] : state.tokens;
  return toks[toks.length - 1]?.type === "op" ? toks.slice(0, -1) : toks;
}

export function renderTok(tok) {
  if (tok.type==="time")   return fmtHMStr(tok);
  if (tok.type==="length") return tok.display ?? fmtLengthStr(tok);
  if (tok.type==="scalar") return tok.display ?? String(tok.v);
  if (tok.type==="op")     return ` ${tok.v === "-" ? "−" : tok.v} `;
  return "";
}

export function formatTokens(tokens) {
  if (!Array.isArray(tokens) || !tokens.length) return "";
  if (tokens[0]?.leadingZero && tokens[1]?.type === "op" && tokens[1].v === "-") {
    return `−${tokens.slice(2).map(renderTok).join("")}`;
  }
  return tokens.map(renderTok).join("");
}

const entryDigits = (buffer) => buffer.replace(/\D/g, "").length;
const fresh = { undo:null };

// A bare number that an hour or length unit can attach to (not empty, not a percent, not already hours).
const takesUnit = (state) => state.buffer!=="" && state.buffer!=="." && !state.buffer.endsWith("%") && state.hPart===null;
const undoSnapshot = (state) => ({ buffer:state.buffer, hPart:state.hPart, minExplicit:state.minExplicit, unitType:null, unitValue:null });

export function calcReducer(state, action) {
  switch(action.type) {
    case "DIGIT": {
      const nextBuf = action.d === "." ? "0." : action.d;
      if (state.isResult) return {...initCalc(), buffer:nextBuf};
      if (state.unitType!==null) {
        // A new number after "5inch" starts over only when nothing else is on screen;
        // otherwise it would silently wipe the earlier part of the expression.
        return state.tokens.length ? state : {...initCalc(), buffer:nextBuf};
      }
      if (state.buffer.endsWith("%") || state.minExplicit) return state;
      if (action.d === ".") {
        if (state.hPart !== null || state.buffer.includes(".")) return state;
        return {...state, ...fresh, buffer:state.buffer===""?"0.":state.buffer+"."};
      }
      if (entryDigits(state.buffer) >= MAX_ENTRY_DIGITS) return state;
      if (state.buffer === "0" && action.d === "0") return state;
      if (state.buffer === "0") return {...state, ...fresh, buffer:action.d};
      return {...state, ...fresh, buffer:state.buffer+action.d};
    }
    case "HOUR": {
      if (!takesUnit(state)) return state;
      const undo = undoSnapshot(state);
      if (state.buffer.includes(".")) {
        const totalMins = Math.round((parseFloat(state.buffer)||0) * 60);
        return {...state, hPart:Math.floor(totalMins/60), buffer:totalMins%60?String(totalMins%60):"", isResult:false, minExplicit:Boolean(totalMins%60), undo};
      }
      return {...state, hPart:parseInt(state.buffer)||0, buffer:"", isResult:false, minExplicit:false, undo};
    }
    case "MIN": {
      if (state.minExplicit || state.buffer.endsWith("%")) return state;
      // An empty min (nothing typed after hour, or nothing at all) would lock every digit key.
      if (state.buffer===""||state.buffer===".") return state;
      const undo = undoSnapshot(state);
      const cleanMin = state.buffer.includes(".") ? String(Math.round(parseFloat(state.buffer)||0)) : state.buffer;
      return {...state, hPart:state.hPart ?? 0, buffer:cleanMin, minExplicit:true, undo};
    }
    case "LENGTH": {
      // Pressing another length unit right after one switches it (5inch → 5ft).
      if (state.unitType!==null && state.buffer==="") return {...state, unitType:action.unit};
      if (!takesUnit(state)) return state;
      const value = parseFloat(state.buffer)||0;
      return {...state, unitType:action.unit, unitValue:value, buffer:"", isResult:false, undo:undoSnapshot(state)};
    }
    case "PERCENT": {
      if (state.buffer==="" || state.buffer===".") return state;
      if (state.hPart!==null || state.buffer.endsWith("%") || isNaN(parseFloat(state.buffer))) return state;
      const cleanBuf = state.buffer.endsWith(".") ? state.buffer.slice(0, -1) : state.buffer;
      return {...state, ...fresh, buffer:`${cleanBuf}%`};
    }
    case "OP": {
      if (state.isResult&&!state.result) return state;
      if (state.isResult&&state.result) {
        const prevTok = state.result.type==="scalar"
          ? {type:"scalar",v:state.result.v,display:fmtNum(state.result.v).replace(/,/g,"")}
          : state.result.type==="length"
            ? {type:"length",value:state.result.value,unit:state.result.unit,dim:state.result.dim,base:state.result.base,display:fmtLengthStr(state.result)}
            : {type:"time",h:state.result.h,m:state.result.m,neg:state.result.neg};
        return {...initCalc(), tokens:[prevTok,{type:"op",v:action.op}], pendingOp:action.op, prev:state};
      }
      const entry=finalizeStateEntry(state);
      const lastTok=state.tokens[state.tokens.length-1];
      let newTok;
      if (!entry&&lastTok?.type==="op") newTok=[...state.tokens.slice(0,-1),{type:"op",v:action.op}];
      else if (entry) newTok=[...state.tokens,entry,{type:"op",v:action.op}];
      else if (lastTok) newTok=[...state.tokens,{type:"op",v:action.op}];
      // A leading − starts from 0 so "− 5 =", "− 2hour =", and "− 5inch =" keep the sign.
      else if (!lastTok && action.op==="-") newTok=[{type:"scalar",v:0,display:"0",leadingZero:true},{type:"op",v:"-"}];
      else return state;
      return {...initCalc(), tokens:newTok, pendingOp:action.op, prev:entry || !lastTok ? state : state.prev};
    }
    case "EQUALS": {
      const finalToks=equalsTokens(state);
      if (!finalToks.length) return state;
      return {...initCalc(), tokens:finalToks, result:computeTokens(finalToks), isResult:true};
    }
    case "CLEAR": return initCalc();
    case "BACKSPACE": {
      if (state.isResult) return initCalc();
      if (state.undo) return {...state, ...state.undo, undo:null};
      if (state.buffer.length>0) return {...state, buffer:state.buffer.slice(0,-1)};
      if (state.hPart!==null) return {...state, buffer:String(state.hPart), hPart:null, minExplicit:false};
      if (state.prev) return state.prev;
      return state.tokens.length ? {...state, tokens:state.tokens.slice(0,-1), pendingOp:null} : state;
    }
    default: return state;
  }
}

// ─── Time zone abbreviations ─────────────────────────────────────────────────
// The list carries standard-time abbreviations; in summer London is BST, not GMT.
// By label, or by zone where the same label changes differently (Ireland is GMT in winter, IST in summer).
const DST_ABBREVIATIONS = { CET:"CEST", EET:"EEST", WET:"WEST", GMT:"BST", IST:"IDT", CLT:"CLST", "Europe/Dublin":"IST" };
export function isDstAt(date, timeZone) {
  const year = new Date(date).getUTCFullYear();
  const standard = Math.min(getOffsetMs(new Date(Date.UTC(year, 0, 1)), timeZone), getOffsetMs(new Date(Date.UTC(year, 6, 1)), timeZone));
  return getOffsetMs(new Date(date), timeZone) > standard;
}
export function zoneAbbreviation(label, timeZone, date = new Date()) {
  const summer = DST_ABBREVIATIONS[timeZone] || DST_ABBREVIATIONS[label];
  return summer && isDstAt(date, timeZone) ? summer : label;
}
