#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);

function readFlag(name) {
  const idx = args.indexOf(name);
  if (idx === -1) return null;
  return args[idx + 1] ?? "";
}

const help = args.includes("--help") || args.includes("-h");
const preflight = args.includes("--preflight");
const upload = args.includes("--upload");
const saveTeam = args.includes("--save-team");
const skipVerify = args.includes("--skip-verify");
const rawTeamId = (readFlag("--team-id") ?? process.env.APPLE_TEAM_ID ?? "").trim().toUpperCase();
const outDir = resolve(root, readFlag("--out-dir") || "release/ios-appstore");

if (help) {
  console.log(`AircraftTime iOS App Store Release Helper

Usage:
  # 1) Unsigned preflight archive & bundle check (before enrolling in Apple Developer Program)
  pnpm run release:ios:preflight

  # 2) Signed App Store archive + .ipa export (once you have your 10-character Apple Team ID)
  pnpm run release:ios -- --team-id ABCDE12345 --save-team

  # 3) Signed archive + direct upload to App Store Connect (Xcode signed-in or ASC API key)
  pnpm run release:ios -- --team-id ABCDE12345 --upload

Optional environment variables for headless App Store Connect API authentication:
  APPLE_TEAM_ID=ABCDE12345
  ASC_KEY_ID=<Key ID>
  ASC_ISSUER_ID=<Issuer ID>
  ASC_KEY_PATH=/absolute/path/to/AuthKey_<KeyID>.p8
`);
  process.exit(0);
}

if (!preflight && !rawTeamId) {
  console.error(
    "Error: Missing Apple Developer Team ID.\n"
    + "  • Pass --team-id <10-CHAR-TEAM-ID> (or set APPLE_TEAM_ID) to sign & export an App Store .ipa.\n"
    + "  • Or pass --preflight (pnpm run release:ios:preflight) to verify an unsigned Release archive now.",
  );
  process.exit(1);
}

if (rawTeamId && !/^[A-Z0-9]{10}$/.test(rawTeamId)) {
  console.error(`Error: Invalid Apple Team ID "${rawTeamId}". Expected a 10-character alphanumeric ID (e.g., ABCDE12345).`);
  process.exit(1);
}

function run(cmd, cmdArgs, label) {
  console.log(`\n==> ${label}`);
  const res = spawnSync(cmd, cmdArgs, {
    cwd: root,
    stdio: "inherit",
    env: {
      ...process.env,
      PATH: `${process.env.HOME}/.local/bin:${process.env.HOME}/.local/node/bin:/opt/homebrew/bin:/usr/local/bin:${process.env.PATH || ""}`,
    },
  });
  if (res.status !== 0) {
    console.error(`\n[FAILED] ${label} (exit code ${res.status ?? 1})`);
    process.exit(res.status ?? 1);
  }
}

if (saveTeam && rawTeamId) {
  const pbxPath = join(root, "ios/App/App.xcodeproj/project.pbxproj");
  const original = readFileSync(pbxPath, "utf8");
  const updated = original.replace(/DEVELOPMENT_TEAM = [A-Z0-9]+;/g, `DEVELOPMENT_TEAM = ${rawTeamId};`);
  if (updated !== original) {
    writeFileSync(pbxPath, updated, "utf8");
    console.log(`Updated DEVELOPMENT_TEAM = ${rawTeamId} in ios/App/App.xcodeproj/project.pbxproj`);
  }
}

if (!skipVerify) {
  run("pnpm", ["run", "verify"], "Build web bundle and run regression test suite");
}
run("pnpm", ["exec", "cap", "sync", "ios"], "Sync web bundle into iOS Capacitor project");
run("plutil", ["-lint", "ios/App/App/Info.plist", "ios/App/App/PrivacyInfo.xcprivacy"], "Lint iOS Info.plist & PrivacyInfo.xcprivacy");

mkdirSync(outDir, { recursive: true });
const archivePath = join(outDir, preflight ? "AircraftTime-preflight.xcarchive" : "AircraftTime.xcarchive");
rmSync(archivePath, { recursive: true, force: true });

const ascAuthArgs = [];
if (process.env.ASC_KEY_PATH && process.env.ASC_KEY_ID && process.env.ASC_ISSUER_ID) {
  ascAuthArgs.push(
    "-authenticationKeyPath", process.env.ASC_KEY_PATH,
    "-authenticationKeyID", process.env.ASC_KEY_ID,
    "-authenticationKeyIssuerID", process.env.ASC_ISSUER_ID,
  );
}

// The Apple Watch app must ride inside the iPhone app; fail before export if it is missing.
function checkWatchApp() {
  const watchPlist = join(archivePath, "Products/Applications/App.app/Watch/WatchApp.app/Info.plist");
  if (!existsSync(watchPlist)) {
    console.error("Error: Watch/WatchApp.app is missing from archived App.app");
    process.exit(1);
  }
  run("plutil", ["-lint", watchPlist], "Verify archived Apple Watch app Info.plist");
}

if (preflight) {
  run(
    "xcodebuild",
    [
      "-project", "ios/App/App.xcodeproj",
      "-scheme", "App",
      "-configuration", "Release",
      "-destination", "generic/platform=iOS",
      "-archivePath", archivePath,
      "CODE_SIGNING_ALLOWED=NO",
      "clean", "archive",
    ],
    "Create unsigned iOS Release preflight archive",
  );

  const appBundle = join(archivePath, "Products/Applications/App.app");
  if (!existsSync(join(appBundle, "PrivacyInfo.xcprivacy"))) {
    console.error("Error: PrivacyInfo.xcprivacy is missing from archived App.app");
    process.exit(1);
  }
  run("plutil", ["-lint", join(appBundle, "Info.plist"), join(appBundle, "PrivacyInfo.xcprivacy")], "Verify archived bundle plists");
  checkWatchApp();
  console.log(`\n[OK] Preflight archive verified at: ${archivePath}`);
  process.exit(0);
}

run(
  "xcodebuild",
  [
    "-project", "ios/App/App.xcodeproj",
    "-scheme", "App",
    "-configuration", "Release",
    "-destination", "generic/platform=iOS",
    "-archivePath", archivePath,
    `DEVELOPMENT_TEAM=${rawTeamId}`,
    "CODE_SIGN_STYLE=Automatic",
    "-allowProvisioningUpdates",
    ...ascAuthArgs,
    "clean", "archive",
  ],
  `Archive signed Release build for Team ${rawTeamId}`,
);
checkWatchApp();

const exportTemplate = readFileSync(join(root, "ios/App/ExportOptions-AppStore.plist"), "utf8");
const exportOptionsPath = join(outDir, "ExportOptions.plist");
const destination = upload ? "upload" : "export";
writeFileSync(
  exportOptionsPath,
  exportTemplate
    .replace("__TEAM_ID__", rawTeamId)
    .replace("__DESTINATION__", destination),
  "utf8",
);
run("plutil", ["-lint", exportOptionsPath], "Validate generated ExportOptions.plist");

const ipaDir = join(outDir, "ipa");
rmSync(ipaDir, { recursive: true, force: true });
mkdirSync(ipaDir, { recursive: true });

run(
  "xcodebuild",
  [
    "-exportArchive",
    "-archivePath", archivePath,
    "-exportOptionsPlist", exportOptionsPath,
    "-exportPath", ipaDir,
    "-allowProvisioningUpdates",
    ...ascAuthArgs,
  ],
  upload
    ? "Export and upload build directly to App Store Connect"
    : "Export signed App Store .ipa package",
);

console.log(
  upload
    ? `\n[OK] Build uploaded to App Store Connect (Archive: ${archivePath})`
    : `\n[OK] Signed App Store IPA exported to: ${ipaDir}`,
);
