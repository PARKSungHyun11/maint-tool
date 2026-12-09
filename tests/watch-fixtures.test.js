import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildFixtures } from "../scripts/gen-watch-fixtures.mjs";

test("watch parity fixtures match lib/core.js (run pnpm run gen:watch-fixtures)", () => {
  const onDisk = JSON.parse(readFileSync(new URL("../ios/WatchCore/Tests/WatchCoreTests/Fixtures/core-parity.json", import.meta.url)));
  assert.deepEqual(onDisk, buildFixtures());
});
