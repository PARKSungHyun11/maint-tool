// Writes the JS results that the Swift WatchCore tests must match exactly.
import { writeFileSync, mkdirSync } from "node:fs";
import { calcDuePair, fmt29MAR, zonedDateToUtc, timeCalcInitial, timeCalcReducer, formatDuration, formatTypedHHMM, fuelDensityFields } from "../lib/core.js";

const ZONES = ["Asia/Seoul", "America/New_York", "Europe/London", "Australia/Sydney",
  "America/Santiago", "America/Havana", "Asia/Beirut", "Pacific/Chatham", "Asia/Kolkata", "America/Nuuk"];
const DAYS = [0, 1, 3, 10, 120, 240, 365, 9999];
const DATES = ["2026-03-07","2026-03-08","2026-03-28","2026-03-29","2026-04-04","2026-04-05",
  "2026-10-03","2026-10-04","2026-10-24","2026-10-25","2026-10-31","2026-11-01",
  "2026-12-31","2028-02-28","2028-02-29"];
const NOWS = ["2026-12-08T14:59:59Z","2026-12-08T15:00:00Z","2026-03-08T06:59:00Z","2026-03-08T07:00:00Z",
  "2026-10-24T23:30:00Z","2026-04-04T13:30:00Z","2026-12-31T23:59:59Z","2027-01-01T00:00:00Z"];

// 2026 DST transition days per zone (month, day), plus an ordinary day.
const TRANSITIONS = {
  "Asia/Seoul": [], "Asia/Kolkata": [],
  "America/Havana": [[3, 8], [11, 1]], "Asia/Beirut": [[3, 29], [10, 25]],
  "America/Santiago": [[4, 5], [9, 6]], "Europe/London": [[3, 29], [10, 25]],
  "America/New_York": [[3, 8], [11, 1]], "Australia/Sydney": [[4, 5], [10, 4]],
  "Pacific/Chatham": [[4, 5], [9, 27]], "America/Nuuk": [[3, 28], [10, 24]],
};
// Instants at local 23:59:59 of the day before, 00:00:00 and 00:00:01 of each day, in the zone.
function zoneNows(zone) {
  const out = [];
  for (const [m, d] of [...TRANSITIONS[zone], [12, 8]]) for (const off of [0, -1]) {
    const day = d + off;
    out.push(new Date(zonedDateToUtc(2026, m - 1, day, 23, 59, zone) + 59000));
    out.push(new Date(zonedDateToUtc(2026, m - 1, day + 1, 0, 0, zone)));
    out.push(new Date(zonedDateToUtc(2026, m - 1, day + 1, 0, 0, zone) + 1000));
  }
  return [...new Set(out.map((x) => x.toISOString().replace(".000Z", "Z")))];
}

const SEQS = ["130+45=", "533+466=", "466", "1+2+3+4=", "-30=", "130+=", "130+-45=", "130+45=+15=",
  "130+⌫45=", "999999999+1=", "0045+15=", "2359+1=", "130-245=", "100==", "12⌫3+4=", "C130+45=", "130+45=7"];
function runTime(seq) {
  let s = timeCalcInitial();
  for (const ch of seq) {
    const a = /\d/.test(ch) ? { type: "digit", d: ch } : ch === "+" ? { type: "op", op: "+" } : ch === "-" ? { type: "op", op: "-" }
      : ch === "=" ? { type: "equals" } : ch === "⌫" ? { type: "back" } : { type: "clear" };
    s = timeCalcReducer(s, a);
  }
  // Same rules as src/time-calculator.jsx.
  const main = s.result !== null ? formatDuration(s.result) : s.input ? formatTypedHHMM(s.input) : s.total !== null ? formatDuration(s.total) : "0:00";
  const chain = s.total !== null ? s.terms.join(" ") : s.result !== null && s.expr && s.expr !== formatDuration(s.result) ? s.expr : "";
  return { seq, main, chain, placeholder: s.input === "" && s.result === null && s.total === null };
}

export function buildFixtures() {
  const due = [];
  for (const zone of ZONES) for (const basis of ["UTC", "LOCAL"]) for (const days of DAYS) {
    const shownZone = basis === "UTC" ? "UTC" : zone;
    for (const date of DATES) {
      const pair = calcDuePair("A", days, true, date, zone, basis);
      due.push({ date, zone, basis, days, expected: fmt29MAR(basis === "UTC" ? pair.utc : pair.local, shownZone) });
    }
    for (const now of [...NOWS, ...zoneNows(zone)]) {
      const pair = calcDuePair("A", days, false, "", zone, basis, new Date(now));
      due.push({ now, zone, basis, days, expected: fmt29MAR(basis === "UTC" ? pair.utc : pair.local, shownZone) });
    }
  }
  const fuel = [];
  for (let i = 500; i <= 1000; i += 1) { const v = (i / 1000).toFixed(3); fuel.push({ from: "gcm3", value: v, expected: fuelDensityFields(v, "gcm3", "gcm3").lbsgal }); }
  for (let i = 400; i <= 840; i += 1) { const v = (i / 100).toFixed(2); fuel.push({ from: "lbsgal", value: v, expected: fuelDensityFields(v, "lbsgal", "gcm3").massValue }); }
  for (let i = 5000; i <= 10000; i += 1) { const v = (i / 10).toFixed(1); fuel.push({ from: "kgm3", value: v, expected: fuelDensityFields(v, "kgm3", "gcm3").lbsgal }); }
  for (let i = 400; i <= 840; i += 1) { const v = (i / 100).toFixed(2); fuel.push({ from: "lbsgal-kg", value: v, expected: fuelDensityFields(v, "lbsgal", "kgm3").massValue }); }
  return { due, time: SEQS.map(runTime), fuel };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = new URL("../ios/WatchCore/Tests/WatchCoreTests/Fixtures/", import.meta.url);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL("core-parity.json", dir), JSON.stringify(buildFixtures(), null, 1) + "\n");
}
