import { build } from "esbuild";
import { existsSync } from "node:fs";
import { cp, mkdir, rm, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import vm from "node:vm";
import { htmlSecurityPolicy } from "./security-policy.mjs";
import { publicReleaseConfig } from "./validate-public-config.mjs";

const webAssets = [
  "index.html",
  "manifest.json",
  "privacy.html",
  "support.html",
  "support-ko.html",
  "terms.html",
  "legal.css",
  "sw.js",
  "boot.js",
  "theme.js",
  "icon-aircraft-time-uppercase-192.png",
  "icon-aircraft-time-uppercase-512.png",
  "brand-wordmark.png",
  "watch-preview.png",
  "watch-time.png",
  "watch-nef.png",
  "watch-fuel.png",
  "watch-step-1.png",
  "watch-step-2.jpg",
  "watch-step-3.jpg",
  "league-spartan.woff2",
  "config.js",
  "_headers",
];

function loadValidatedPublicConfig() {
  const rawConfigFile = existsSync("config.js") ? "config.js" : "config.example.js";
  const rawSource = existsSync(rawConfigFile) ? rawConfigFile : null;
  if (!rawSource) return { config: {}, source: "globalThis.__MAINT_TOOL_CONFIG__ = {};\n" };
  return readFile(rawSource, "utf8").then((source) => {
    const sandbox = { globalThis: Object.create(null) };
    vm.runInNewContext(source, sandbox, { timeout: 1000, contextCodeGeneration: { strings: false, wasm: false } });
    const parsed = sandbox.globalThis.__MAINT_TOOL_CONFIG__ || {};
    const cleanConfig = publicReleaseConfig(parsed);
    return {
      source: `globalThis.__MAINT_TOOL_CONFIG__ = ${JSON.stringify(cleanConfig)};\n`,
    };
  });
}

const { source: configSource } = await loadValidatedPublicConfig();
// Offline/no-account product: legacy backend keys and origins never enter the release.

await build({
  entryPoints: ["app.jsx"],
  outfile: "app.js",
  bundle: true,
  loader: { ".html": "text" },
  minify: true,
  format: "iife",
  target: ["safari15", "chrome89"],
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
});

await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });
await cp("app.js", "dist/app.js");
await Promise.all(webAssets.map(async (asset) => {
  if (asset === "config.js") {
    await writeFile("dist/config.js", configSource);
  } else {
    await cp(asset, `dist/${asset}`);
  }
}));

const version = createHash("sha256").update(await readFile("app.js")).update(configSource)
  .update(await readFile("boot.js")).update(await readFile("theme.js")).update(await readFile("sw.js")).update(await readFile("index.html"))
  .update(await readFile("privacy.html")).update(await readFile("support.html")).update(await readFile("support-ko.html"))
  .update(await readFile("terms.html")).update(await readFile("legal.css"))
  .update(await readFile("scripts/security-policy.mjs"))
  .update(await readFile("manifest.json")).update(await readFile("_headers"))
  .update(await readFile("icon-aircraft-time-uppercase-192.png"))
  .update(await readFile("icon-aircraft-time-uppercase-512.png"))
  .update(await readFile("brand-wordmark.png"))
  .update(await readFile("watch-preview.png")).update(await readFile("watch-time.png")).update(await readFile("watch-nef.png")).update(await readFile("watch-fuel.png"))
  .update(await readFile("watch-step-1.png")).update(await readFile("watch-step-2.jpg")).update(await readFile("watch-step-3.jpg"))
  .update(await readFile("league-spartan.woff2"))
  .digest("hex").slice(0, 16);
for (const path of ["dist/index.html", "dist/sw.js"]) {
  await writeFile(path, (await readFile(path, "utf8")).replaceAll("BUILD_ID", version));
}
await writeFile(
  "dist/_headers",
  (await readFile("_headers", "utf8")).replace("CONNECT_SRC", ""),
);

// HTTP headers do not protect bundled WKWebView pages; carry the same policy in HTML.
const htmlPolicy = htmlSecurityPolicy([]);  // no network: the app talks to no server
for (const name of ['index.html', 'privacy.html', 'support.html', 'support-ko.html', 'terms.html']) {
  const path = `dist/${name}`;
  const html = await readFile(path, 'utf8');
  const pagePolicy = name === "index.html" ? htmlPolicy : "default-src 'none'; style-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'";
  await writeFile(path, html.replace('<head>', `<head>\n  <meta http-equiv="Content-Security-Policy" content="${pagePolicy.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}" />`));
}

// Pin the full shell to this release: a valid MIME type is not proof of file integrity.
const assetDigests = {};
for (const name of ['app.js', ...webAssets.filter(name => !['sw.js', '_headers'].includes(name))]) {
  assetDigests[name] = createHash('sha256').update(await readFile(`dist/${name}`)).digest('hex');
}
const swPath = 'dist/sw.js';
const swSource = await readFile(swPath, 'utf8');
if (!swSource.includes('/*APP_ASSET_DIGESTS*/ {}')) throw new Error('Missing service worker integrity placeholder');
await writeFile(swPath, swSource.replace('/*APP_ASSET_DIGESTS*/ {}', JSON.stringify(assetDigests)));
