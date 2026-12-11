// Sets the release version in all six places at once: `pnpm run bump 1.0.9`.
// Rule: the last digit is the iOS build number (1.0.9 → build 9), same for the App and the WatchApp;
// Android versionCode only ever goes up by one.
import { readFileSync, writeFileSync } from "node:fs";

const version = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(version ?? "")) {
  console.error("Usage: pnpm run bump 1.0.9");
  process.exit(1);
}
const build = Number(version.split(".")[2]);
const edit = (path, fn) => writeFileSync(path, fn(readFileSync(path, "utf8")));

edit("ios/App/App.xcodeproj/project.pbxproj", (s) => s
  .replace(/MARKETING_VERSION = [\d.]+;/g, `MARKETING_VERSION = ${version};`)
  .replace(/CURRENT_PROJECT_VERSION = \d+;/g, `CURRENT_PROJECT_VERSION = ${build};`));
edit("package.json", (s) => s.replace(/"version": "[\d.]+"/, `"version": "${version}"`));
edit("app.jsx", (s) => s.replace(/const APP_VERSION = "[\d.]+";/, `const APP_VERSION = "${version}";`));
let code;
edit("android/app/build.gradle", (s) => s
  .replace(/versionCode (\d+)/, (_, n) => `versionCode ${(code = Number(n) + 1)}`)
  .replace(/versionName "[\d.]+"/, `versionName "${version}"`));
console.log(`Version ${version}: iOS build ${build}, Android versionCode ${code}`);
