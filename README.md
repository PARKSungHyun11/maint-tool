# AircraftTime

Offline-first aircraft maintenance dispatch utility for iOS, Android, and the
web. The app provides maintenance due-date calculations, UTC/local time views,
time and length arithmetic, and fuel-density conversion in a React/Capacitor
shell.

## Development

```bash
pnpm install
pnpm run dev
pnpm run verify
```

`pnpm run verify` builds the production web bundle and runs the Node regression
suite. Pure date/timezone/unit logic lives in `lib/core.js`; contributors and AI
agents should read [`AGENTS.md`](./AGENTS.md) before changing it.

Native refresh & App Store release commands:

```bash
pnpm run sync
pnpm run open:ios
pnpm run open:android
pnpm run release:ios:preflight
pnpm run release:ios -- --team-id YOURTEAMID --save-team
```

## Web hosting

`pnpm run build` creates `dist/`. Relative manifest and service-worker paths
allow deployment below a project subpath such as `/maint-tool/`.

## Cloudflare Pages

Production domain: `https://actime.pages.dev`. Build with
`pnpm run verify` and publish only `dist/`. `_headers` is copied into the
bundle for Cloudflare Pages. The app has no login or cloud sync. The config asset is an empty compatibility
object; local config.js is not read or published. Native IDs and local storage
keys stay stable. Payment options are undecided.

Before switching domains, export flight logs using **Export / Backup**.
Browser-local records and settings belong to the old origin and do not
automatically appear on the new domain. Keep the old site available until
records are verified on the new site.
