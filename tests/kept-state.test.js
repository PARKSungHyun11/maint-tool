import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readKept, syncKept } from "../src/kept-state.js";
import { timeCalcReducer, timeCalcInitial, calcReducer, initCalc, fmtResultStr } from "../lib/core.js";

const memory = () => {
  const map = new Map();
  return { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: k => map.delete(k) };
};
const any = () => true;

test("work in progress is kept only while the page is hidden", () => {
  const store = memory();
  syncKept("a", { n: 1 }, true, store);
  assert.deepEqual(readKept("a", any, null, store), { n: 1 }); // the page was dropped in the background and loaded again
  syncKept("a", { n: 1 }, false, store);
  assert.equal(readKept("a", any, "empty", store), "empty"); // back on screen: nothing old can return later
});

test("a damaged, foreign or blocked copy falls back instead of stopping the app", () => {
  const store = memory();
  store.setItem("a", "{oops");
  assert.equal(readKept("a", any, "x", store), "x");
  store.setItem("a", JSON.stringify({ other: true }));
  assert.equal(readKept("a", v => Array.isArray(v.tokens), "x", store), "x");
  const blocked = { getItem() { throw new Error("SecurityError"); }, setItem() { throw new Error("QuotaExceeded"); }, removeItem() {} };
  assert.equal(readKept("a", any, "x", blocked), "x");
  assert.doesNotThrow(() => syncKept("a", 1, true, blocked));
  assert.equal(readKept("a", any, "x"), "x"); // no sessionStorage at all (Node)
});

test("a restored calculation continues, including undo", () => {
  const roundTrip = state => { const s = memory(); syncKept("k", state, true, s); return readKept("k", any, null, s); };
  const time = (s, ...keys) => keys.reduce((a, k) => timeCalcReducer(a, k === "=" ? { type: "equals" } : k === "<" ? { type: "back" }
    : "+-".includes(k) ? { type: "op", op: k } : { type: "digit", d: k }), s);
  const t = roundTrip(time(timeCalcInitial(), ..."130", "+", ..."45", "+"));
  assert.equal(time(t, ..."10", "=").result, 145);
  assert.equal(time(t, "<", "=").result, 135); // ⌫ takes back the pending +
  const normal = (s, ...keys) => keys.reduce((a, k) => calcReducer(a, k === "=" ? { type: "EQUALS" } : k === "<" ? { type: "BACKSPACE" }
    : /\d/.test(k) ? { type: "DIGIT", d: k } : k === "inch" ? { type: "LENGTH", unit: k } : { type: "OP", op: k }), s);
  const n = roundTrip(normal(initCalc(), "5", "inch", "+"));
  assert.equal(fmtResultStr(normal(n, "3", "inch", "=").result), "8inch");
  assert.equal(fmtResultStr(normal(n, "<", "×", "2", "=").result), "10inch");
});

test("both start dates, both calculators and the fuel entry are kept", async () => {
  const app = await readFile(new URL("../app.jsx", import.meta.url), "utf8");
  for (const name of ['"time"', '"normal"', '"fuel"', "`start-${tab}`"]) {
    assert.ok(app.includes(`readKept(keptKey(${name})`), name);
    assert.ok(app.includes(`useKept(keptKey(${name})`), name);
  }
  assert.match(app, /useStartDateState\("mel"\)/);
  assert.match(app, /useStartDateState\("moi"\)/);
});
