import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { calcReducer, initCalc, formatTokens, nextDayMinutes, fmtNum, fmtResultStr, fmtRoundedValue } from "../lib/core.js";
import { validCalcHistory } from "../src/saved-state.js";
import { TZ_LIST, matchesTzSearch, findTz, liveTz, deviceZoneOrUtc } from "../src/timezones.js";

const KEYS = { "%": { type: "PERCENT" }, "=": { type: "EQUALS" }, back: { type: "BACKSPACE" } };
const run = (...keys) => keys.reduce((s, k) => calcReducer(s, KEYS[k]
  || (/^[\d.]$/.test(k) ? { type: "DIGIT", d: k } : ["inch", "ft", "cm"].includes(k) ? { type: "LENGTH", unit: k } : { type: "OP", op: k })), initCalc());

test("a leading minus works with percent and with areas", () => {
  assert.equal(run("-", "1", "0", "%", "=").result.v, -0.1); // was 0
  assert.equal(run("-", "8", "0", "%", "×", "5", "=").result.v, -4);
  assert.equal(run("2", "0", "0", "+", "1", "0", "%", "=").result.v, 220);
  assert.equal(fmtResultStr(run("-", "5", "ft", "×", "3", "ft", "=").result), "-15ft²"); // was Invalid calculation
});

test("small dimensions keep their digits", () => {
  assert.equal(fmtRoundedValue(0.0002 / 12), "0.00001667"); // was 0
  assert.equal(fmtRoundedValue(0.001 / 2.54), "0.0003937"); // was 0.0004
  assert.equal(fmtRoundedValue(1 / 12), "0.0833");
  assert.equal(fmtRoundedValue(0), "0");
  assert.equal(formatTokens(run(..."0.0000001", "inch", "+").tokens), "0.0000001inch + "); // was 1e-7inch
});

test("backspace after a length unit restores the number exactly as typed", () => {
  assert.equal(run(..."2.50", "inch", "back").buffer, "2.50");
  const s = run(..."2.50", "inch", "ft", "back");
  assert.equal(s.buffer, "2.50");
  assert.equal(s.unitType, null);
});

test("a long chain of legs stays in the history after a restart", () => {
  const expr = Array(75).fill("1:23").join(" + ");
  assert.equal(validCalcHistory([{ ts: Date.now(), expr, result: "103:45" }]).length, 1);
});

test("older zone names find their list entry and an unknown device zone falls back to UTC", () => {
  assert.equal(findTz("Asia/Calcutta").label, "IST");
  assert.equal(findTz("Asia/Saigon").label, "ICT");
  const original = Intl.DateTimeFormat.prototype.resolvedOptions;
  Intl.DateTimeFormat.prototype.resolvedOptions = () => ({ timeZone: "Etc/Unknown" });
  try { assert.equal(deviceZoneOrUtc(), "UTC"); } finally { Intl.DateTimeFormat.prototype.resolvedOptions = original; }
});

test("the answer stays visible under a long chain and the guide does not save its TIME step", async () => {
  const [html, app] = await Promise.all(["index.html", "app.jsx"].map(p => readFile(p, "utf8")));
  assert.match(html, /\.calc-expression \{[^}]*overflow-y:auto/);
  assert.match(html, /\.calc-display > :first-child \{[^}]*flex-shrink:1000/);
  assert.match(app, /mode=\{guideMode \|\| calcMode\}/);
  assert.doesNotMatch(app, /if \(mode\) setCalcMode/);
});

test("answers too long for the display use powers of ten instead of being cut off", () => {
  const nine = "999999999999999";
  assert.equal(fmtResultStr(run(...nine, "×", ...nine, "=").result), "1 × 10³⁰");
  assert.equal(fmtNum(-1.234e20), "-1.234 × 10²⁰");
  assert.equal(fmtNum(999999999999999), "999,999,999,999,999");
});

test("every listed zone exists and the ones that were missing can be found", () => {
  for (const t of TZ_LIST) assert.doesNotThrow(() => new Intl.DateTimeFormat("en", { timeZone: t.zone }), t.zone);
  assert.equal(new Set(TZ_LIST.map(t => t.zone)).size, TZ_LIST.length);
  const find = q => TZ_LIST.filter(t => matchesTzSearch(t, q)).map(t => t.zone);
  assert.deepEqual(find("DOH"), ["Asia/Qatar"]);
  assert.deepEqual(find("jed"), ["Asia/Riyadh"]);
  assert.deepEqual(find("NYC"), ["America/New_York"]);
  assert.deepEqual(find("피닉스"), ["America/Phoenix"]);
  assert.ok(find("DEN").includes("America/Denver"));
  assert.equal(liveTz(findTz("Europe/Helsinki"), new Date("2026-07-01")).label, "EEST");
});

test("stations and cities crews fly to are found by code, English and Korean name", () => {
  const find = q => TZ_LIST.filter(t => matchesTzSearch(t, q)).map(t => t.zone);
  const cases = {
    "Asia/Ho_Chi_Minh": ["CXR", "나트랑", "phu quoc"], "Asia/Vientiane": ["VTE", "비엔티안", "라오스"], "Asia/Tokyo": ["MYJ", "마쓰야마"],
    "Asia/Manila": ["TAG", "보홀"], "Asia/Shanghai": ["YNJ", "연길", "상해"], "Europe/Berlin": ["LEJ", "라이프치히"], "Europe/Paris": ["TLS", "툴루즈"],
    "America/New_York": ["SDF", "마이애미"], "America/Chicago": ["MEM", "멤피스"], "Asia/Brunei": ["BWN"], "Europe/Dublin": ["SNN", "더블린"], "Pacific/Auckland": ["오클랜드"],
  };
  for (const [zone, queries] of Object.entries(cases)) for (const q of queries) assert.deepEqual(find(q), [zone], q);
  // Every station code belongs to one zone only.
  assert.deepEqual(find("BSL"), ["Europe/Zurich"]);
  const at = (zone, day) => liveTz(findTz(zone), new Date(day)).label;
  assert.deepEqual([at("Europe/Dublin", "2026-01-10"), at("Europe/Dublin", "2026-07-10")], ["GMT", "IST"]);
  assert.deepEqual([at("Asia/Jerusalem", "2026-01-10"), at("Asia/Jerusalem", "2026-07-10")], ["IST", "IDT"]);
  assert.deepEqual([at("Asia/Kolkata", "2026-07-10"), at("Europe/London", "2026-07-10")], ["IST", "BST"]);
});

test("Android keeps the page through setting changes and lets large screens rotate", async () => {
  const read = name => readFile(new URL(`../android/app/src/main/${name}`, import.meta.url), "utf8");
  const [manifest, activity] = await Promise.all([read("AndroidManifest.xml"), read("java/com/parksunghyun/aircrafttimer/MainActivity.java")]);
  const handled = manifest.match(/android:configChanges="([^"]+)"/)[1].split("|");
  // Anything missing here restarts the page and loses the calculation in progress.
  for (const change of ["fontScale", "fontWeightAdjustment", "colorMode", "density", "uiMode", "locale", "layoutDirection", "smallestScreenSize", "touchscreen"]) assert.ok(handled.includes(change), change);
  assert.match(activity, /smallestScreenWidthDp >= 600 \|\| largeDisplay\(\)\s*\? ActivityInfo\.SCREEN_ORIENTATION_UNSPECIFIED : ActivityInfo\.SCREEN_ORIENTATION_PORTRAIT/);
});

test("a stored fuel type is only accepted when it is one of ours, and only iOS pads for the keyboard", async () => {
  const app = await readFile(new URL("../app.jsx", import.meta.url), "utf8");
  assert.match(app, /hasOwnProperty\.call\(FUEL_TYPES, v\)/); // "constructor" used to stop the app from opening
  assert.match(app, /function useKeyboardHeight\(\) \{[\s\S]{0,120}getPlatform\(\)!=="ios"\) return;/);
});

test("a TIME result across midnight also has a next-day reading", () => {
  assert.equal(nextDayMinutes(105 - 1410), 135); // 01:45 − 23:30 → 2:15
  assert.equal(nextDayMinutes(-1), 1439);
  for (const none of [null, 0, 135, -1440, -2000]) assert.equal(nextDayMinutes(none), null);
});

test("the Korean help covers the same sections and pictures as the English one", async () => {
  const read = name => readFile(new URL(`../${name}`, import.meta.url), "utf8");
  const [en, ko] = await Promise.all([read("support.html"), read("support-ko.html")]);
  for (const tag of [/<h2>/g, /<li>/g, /data-ios/g, /<img [^>]*src="[^"]+"/g]) assert.equal(ko.match(tag).length, en.match(tag).length, String(tag));
  for (const src of en.match(/src="[^"]+"/g)) assert.ok(ko.includes(src), src);
  assert.ok(en.includes('href="support-ko.html"') && ko.includes('href="support.html"'));
});

test("the app icon shortcuts are the same on both platforms and the page knows each one", async () => {
  const read = name => readFile(new URL(`../${name}`, import.meta.url), "utf8");
  const [plist, android, app] = await Promise.all([read("ios/App/App/Info.plist"), read("android/app/src/main/res/xml/shortcuts.xml"), read("app.jsx")]);
  const ios = [...plist.matchAll(/ShortcutItemType<\/key>\s*<string>(\w+)/g)].map(m => m[1]);
  const droid = [...android.matchAll(/aircrafttimer:\/\/(\w+)"/g)].map(m => m[1]);
  assert.deepEqual(ios, ["mel", "moi", "fuel"]);
  assert.deepEqual(droid, ios);
  assert.ok(app.includes(`(${ios.join("|")})`));
});

test("the bundle avoids features missing on the oldest supported iPhones", async () => {
  // esbuild cannot translate these. Lookbehind made the first launch fail on iOS 15.0-16.3; the others need 15.4.
  const bundle = await readFile(new URL("../app.js", import.meta.url), "utf8");
  assert.doesNotMatch(bundle, /\(\?<[=!]/);
  assert.doesNotMatch(bundle, /Object\.hasOwn\(|\.at\(-?\d/);
});

test("widget clocks hold more minutes than their refresh interval", async () => {
  for (const file of ["PhoneWidgets", "WatchWidgets"]) {
    const swift = await readFile(new URL(`../ios/App/${file}/Widgets.swift`, import.meta.url), "utf8");
    const minutes = Number(swift.match(/\(0\.\.<(\d+)\)/)[1]), renew = Number(swift.match(/policy: \.after\(start\.addingTimeInterval\((\d+)\)\)/)[1]) / 60;
    assert.ok(minutes >= renew * 2, file);
  }
});
