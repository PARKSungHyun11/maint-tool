import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("app.jsx sends the six watch settings through WatchSync on iOS", () => {
  const src = readFileSync(new URL("../app.jsx", import.meta.url), "utf8");
  assert.match(src, /registerPlugin\("WatchSync"\)/);
  assert.match(src, /WatchSync\.update\(\{\s*basis,\s*tz: tzSelection,\s*tzLabel: tzOffset\.label,\s*nefMoiDays: moiConfig\.nefMoiDays \?\? -1,\s*nefMoiName: moiConfig\.nefMoiName,\s*densityUnit: massUnit,\s*fuelType\s*\}\)/);
});

test("the iOS app registers the WatchSync plugin", () => {
  const scene = readFileSync(new URL("../ios/App/App/SceneDelegate.swift", import.meta.url), "utf8");
  assert.match(scene, /registerPluginInstance\(WatchSyncPlugin\(\)\)/);
});
