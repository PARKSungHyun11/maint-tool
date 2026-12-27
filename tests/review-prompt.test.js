import test from "node:test";
import assert from "node:assert/strict";
import { recordUse, shouldAsk } from "../src/review-prompt.js";

const DAY = 86400000, t0 = Date.UTC(2026, 11, 1, 12);

test("rating prompt waits for 7 days and 5 days of use, then once per version", () => {
  let s = recordUse(null, t0);
  for (let d = 1; d <= 3; d++) s = recordUse(s, t0 + d * DAY);
  assert.equal(shouldAsk(s, t0 + 8 * DAY, "1.0.2"), false, "only 4 days of use");
  s = recordUse(s, t0 + 3 * DAY + 1000);            // same day twice counts once
  assert.equal(s.days.length, 4);
  s = recordUse(s, t0 + 6 * DAY);
  assert.equal(shouldAsk(s, t0 + 6 * DAY, "1.0.2"), false, "less than 7 days since first use");
  assert.equal(shouldAsk(s, t0 + 7 * DAY, "1.0.2"), true);
  s = { ...s, asked: "1.0.2" };
  assert.equal(shouldAsk(s, t0 + 30 * DAY, "1.0.2"), false, "already asked this version");
  assert.equal(shouldAsk(s, t0 + 30 * DAY, "1.0.3"), true);
});
