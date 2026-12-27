import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(join(root, path), "utf8");
const manifest = JSON.parse(read("manifest.json"));
const html = read("index.html");
const app = read("app.jsx");
const core = read("lib/core.js");
const serviceWorker = read("sw.js");

function pngSize(path) {
  const buffer = readFileSync(join(root, path));
  assert.deepEqual(
    [...buffer.subarray(0, 8)],
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    `${path} is not a PNG`,
  );
  return `${buffer.readUInt32BE(16)}x${buffer.readUInt32BE(20)}`;
}

test("manifest icon declarations match real PNG dimensions", () => {
  for (const icon of manifest.icons) {
    assert.ok(existsSync(join(root, icon.src)), `missing icon ${icon.src}`);
    if (icon.type === "image/png") assert.equal(pngSize(icon.src), icon.sizes, icon.src);
  }
});

test("only purpose-built files may claim the maskable safe zone", () => {
  for (const icon of manifest.icons) {
    if (String(icon.purpose).split(/\s+/).includes("maskable")) {
      assert.match(icon.src, /maskable/, `${icon.src} is not a dedicated maskable asset`);
    }
  }
  assert.ok(manifest.icons.some((icon) => String(icon.purpose).split(/\s+/).includes("any")));
});

test("the Apple touch icon is a committed PNG", () => {
  const tag = html.match(/<link[^>]+rel="apple-touch-icon"[^>]*>/)?.[0];
  assert.ok(tag, "missing apple-touch-icon");
  const href = tag.match(/href="([^"]+)"/)?.[1];
  assert.match(href, /\.png$/);
  assert.ok(existsSync(join(root, href)), `missing ${href}`);
});

test("the viewport does not disable user zoom", () => {
  const viewport = html.match(/<meta[^>]+name="viewport"[^>]*>/)?.[0] ?? "";
  assert.ok(viewport, "missing viewport metadata");
  assert.doesNotMatch(viewport, /user-scalable\s*=\s*no/i);
  assert.doesNotMatch(viewport, /maximum-scale\s*=\s*1(?:\.0)?/i);
});

test("the app consumes pure calculation helpers instead of redefining them", () => {
  for (const name of ["calcDuePair", "computeTokens", "getOffsetMs", "getPartsInZone", "standaloneConversionSheetFor", "fuelDensityFields"]) {
    assert.match(app, new RegExp(`import[\\s\\S]*?${name}[\\s\\S]*?from \\\"\\./lib/core\\.js\\\"`));
    assert.doesNotMatch(app, new RegExp(`(?:function|const)\\s+${name}\\b`));
  }
});

test("the calculation core stays browser- and framework-independent", () => {
  const executableCore = core
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
  for (const forbidden of ["document.", "window.", "localStorage", "React"]) {
    assert.equal(executableCore.includes(forbidden), false, forbidden);
  }
});

test("every service-worker precache entry exists", () => {
  const staticBlock = serviceWorker.match(/const STATIC = \[([\s\S]*?)\];/)?.[1] ?? "";
  const entries = [...staticBlock.matchAll(/assetUrl\('\.\/([^']*)'\)/g)]
    .map((match) => match[1])
    .filter(Boolean);
  for (const entry of entries) {
    assert.ok(existsSync(join(root, entry)) || (entry === "config.js" && existsSync(join(root, "config.example.js"))), entry);
    if (existsSync(join(root, "dist"))) assert.ok(existsSync(join(root, "dist", entry)), `dist/${entry}`);
  }
});

// The publish directory drifted once: netlify.toml still said "." long after
// the build started emitting dist/, so the deploy served the repository root —
// where config.js is gitignored and 404s, and ios/, android/, src/ and tests/
// are all reachable. These three have to name the same directory.
test("the build output, Netlify publish dir and Capacitor webDir agree", () => {
  const buildScript = read("scripts/build.mjs");
  const outDir = buildScript.match(/await mkdir\("([^"]+)"/)?.[1];
  assert.ok(outDir, "could not find the build output directory in scripts/build.mjs");

  const publishDir = read("netlify.toml").match(/^\s*publish\s*=\s*"([^"]+)"/m)?.[1];
  assert.equal(publishDir, outDir, "netlify.toml publish must be the build output directory");

  const { webDir } = JSON.parse(read("capacitor.config.json"));
  assert.equal(webDir, outDir, "capacitor.config.json webDir must be the build output directory");
});

// A deploy serves only the publish directory, so anything index.html asks for
// has to be copied into it. config.js is the one that bites: it is gitignored,
// and the build substitutes config.example.js for it.
test("the publish directory carries every local asset index.html references", () => {
  const buildScript = read("scripts/build.mjs");
  const outDir = buildScript.match(/await mkdir\("([^"]+)"/)?.[1];
  if (!existsSync(join(root, outDir))) return; // built by `pnpm run verify` before tests

  const referenced = [...html.matchAll(/(?:src|href)="(?!https?:|data:|#|\/\/)([^"?#]+)/g)]
    .map((match) => match[1])
    .filter((path) => !path.startsWith("/"));

  assert.ok(referenced.length > 0, "no local assets found in index.html");
  for (const asset of new Set(referenced)) {
    assert.ok(existsSync(join(root, outDir, asset)), `${outDir}/${asset} is missing from the build`);
  }
});

test('production release uses one version for HTML and service worker with no inline JavaScript', () => {
  if (!existsSync(join(root, 'dist/index.html'))) return;
  const built = read('dist/index.html');
  const version = built.match(/data-app-src="app.js\?v=([a-f0-9]{16})"/)?.[1];
  assert.ok(version, 'missing production asset version');
  assert.ok(read('dist/sw.js').includes(version), 'cache version differs from the HTML');
  assert.doesNotMatch(built, /BUILD_ID/);
  assert.doesNotMatch(built, /<script(?![^>]*\bsrc=)[^>]*>/);
});

test('web security policy blocks script injection, framing, and unused device permissions', () => {
  const headers = read('_headers');
  assert.match(headers, /script-src 'self';/);
  assert.match(headers, /object-src 'none'/);
  assert.match(headers, /frame-ancestors 'none'/);
  assert.match(headers, /Permissions-Policy: camera=\(\), microphone=\(\), geolocation=\(\)/);
});

// iCloud Drive leaves stale conflict copies ("app 2.js", "_headers 2") beside the
// originals. dist/ is both the Netlify publish directory and the Capacitor webDir,
// so those copies deploy to the web and ride into the iOS and Android bundles.
// Nothing else catches them: the asset check above only looks for missing files.
test("no iCloud conflict copies reach the publish directory or the native bundles", () => {
  for (const dir of ["dist", "ios/App/App/public", "android/app/src/main/assets/public"]) {
    if (!existsSync(join(root, dir))) continue;
    const copies = readdirSync(join(root, dir)).filter((name) => / \d+(\.|$)/.test(name));
    assert.deepEqual(copies, [], `${dir} carries iCloud conflict copies`);
  }
});

test("phone, watch and watch complication share the bright orange", () => {
  const orange = html.match(/--accent-ink:\s*#([0-9a-f]{6});/i)?.[1];
  assert.equal(orange, "E8642A");
  assert.equal((html.match(/--accent-ink:/g) || []).length, 1);
  assert.equal((html.match(/--accent-action:/g) || []).length, 1);
  assert.match(html, /--accent-action:\s*var\(--accent-ink\)/);
  const [red, green, blue] = orange.match(/../g);
  const swiftColor = `Color(red: 0x${red} / 255, green: 0x${green} / 255, blue: 0x${blue} / 255)`;
  for (const path of ["ios/App/WatchApp/WatchApp.swift", "ios/App/WatchWidgets/Widgets.swift"]) {
    assert.ok(read(path).includes(swiftColor), path);
  }
  assert.doesNotMatch(read("ios/App/WatchWidgets/Widgets.swift"), /foregroundStyle\(\.orange\)/);
});

test("the split layout uses one breakpoint and swaps panels without the slide animation", () => {
  const app = read("app.jsx");
  const query = app.match(/SPLIT_QUERY = "([^"]+)"/)[1].replace(/: /g, ":");
  assert.ok(html.includes(`@media ${query}{`), "index.html and SPLIT_QUERY disagree");
  assert.match(app, /animation: split \|\| slideDir===0 \? "none"/); // Calc must not move when a side tab is tapped
});

test("the selected TIME/NORMAL pill sets a light text colour on its dark fill", () => {
  assert.match(html, /\.calc-display-toolbar \.calc-mode-pill button\[aria-pressed=true\]\{background:var\(--ink-fill\);color:var\(--on-fill\)\}/);
});
