# Working on AircraftTime (`AGENTS.md` / `CLAUDE.md` / `GEMINI.md` Unified SSOT)

This single file is shared by the owner, **Claude Code** (`CLAUDE.md` symlink), **Codex** (`AGENTS.md`), and **Antigravity** (`AGENTS.md` & `GEMINI.md` symlink). Editing any of `AGENTS.md`, `CLAUDE.md`, or `GEMINI.md` edits the exact same file on disk.

## Multi-Agent Zero-Prompt Auto-Resume Protocol (자동 연동 규칙)

1. **시작 시 자동 이어하기 (Auto-Resume on Start)**:
   - 사용자가 `"이어서 작업해줘"` 또는 짧은 지시만 입력하더라도 이전 에이전트에서 무슨 작업을 했는지 되묻지 마라.
   - 세션 시작 즉시 이 파일 하단의 **[`## Live Handoff & Current State`](#live-handoff--current-state)** 섹션을 읽고, 작업 루트(`/Users/parksunghyun/dev/AircraftTime`)에서 `git status --short`와 `git diff --stat`를 실행해 최신 상태를 파악한 뒤 바로 이어서 작업을 수행한다.
2. **종료 시 자동 갱신 (Auto-Update on Finish)**:
   - 코드·리소스·문서 수정, 빌드, 테스트 검증을 수행한 모든 에이전트(Claude Code, Codex, Antigravity)는 최종 응답 전에 반드시 이 파일 하단의 **`## Live Handoff & Current State`** 섹션을 최신 상태(마지막 작업 시각/에이전트, 완료한 변경, 검증 결과 및 증거 경로, 남은 할 일)로 업데이트해야 한다.
   - `CLAUDE.md`와 `GEMINI.md`는 `AGENTS.md`를 가리키는 심볼릭 링크이므로 연결을 끊고 별도 파일로 분리하지 마라.

---

## Product and architecture

**Aircraft Timer** (display name; header `A/C Timer`; Bundle/App ID `com.parksunghyun.aircrafttimer`, changed from `com.parksunghyun.mainttool` → `aircrafttime` → `aircrafttimer` on 2026-12-08 before any store upload, version `1.0.0`) is an offline-first React/Capacitor utility for aircraft maintenance dispatch work. It combines date calculations (`MEL`, `NEF·MOI`), UTC/local time comparison, time/length arithmetic (`Calc.`), and fuel-density conversion (`Fuel`).

| Path | Role |
| --- | --- |
| `app.jsx` | React UI and screen state |
| `lib/core.js` | Pure date, timezone, and unit calculations |
| `src/app-services.js` | Local Preferences and file export helpers |
| `src/saved-state.js` | Saved-state validation |
| `boot.js`, `sw.js` | Visible startup recovery and versioned offline cache |
| `scripts/build.mjs` | esbuild bundle, CSP meta injection, and `dist/` packaging |
| `tests/` | Node regression and static-integrity tests |
| `ios/`, `android/` | Capacitor native projects |

The date returned to a mechanic is safety-relevant. A one-day error is worse than a visible failure, so calculation correctness outranks visual polish.

## Required verification

Node `>=22.13` and `pnpm@11.22.0` (on this Mac, ensure `$HOME/.local/bin:$HOME/.local/node/bin` is on `PATH`). Run before every commit or handoff:

```bash
export PATH="$HOME/.local/bin:$HOME/.local/node/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
cd '/Users/parksunghyun/dev/AircraftTime'
pnpm run verify
```

This builds the production bundle and runs the Node test suite. Native changes also require `pnpm run sync` and the relevant Xcode/Gradle build.

## Rules & Confirmed Product Decisions

1. **Pure calculation core**: Put pure calculation logic in `lib/core.js`, not inside React components. It must be importable by Node tests without DOM, React, storage, or native APIs.
2. **Regression tests**: Every calculation bug fix needs a regression test that demonstrates the old failure and pins the intended result.
3. **DST-safe calendar arithmetic**: Never add `days * 24h` to a local deadline. Add the interval on the target timezone's calendar and convert that wall time to UTC afterward. KST does not expose this DST failure, so tests must cover DST-observing zones.
4. **Maintenance intervals**: Do not change the A/B/C/D or MOI day counts, or the NEF·MOI 240-day default, without owner confirmation. NEF·MOI is a **calendar-day count** (`calcDuePair("A", calculatorConfig.nefMoiDays, …)`), not a year offset.
5. **Approved icon artwork**: `assets/aircraft-time-icon.png` (file name kept; since 2026-12-08 owner decision the lettering reads `AIRCRAFT / TIMER` — R copied from AIRCRAFT, build script `release/icon-timer-20261208/make-timer-icon.swift`, previous TIME artwork `release/icon-timer-20261208/before-aircraft-time-icon.png`; originally `AIRCRAFT / TIME` in app accent orange `#E8642A` on black background — lettering recoloured from white by owner decision 2026-12-04; white original kept at `release/icon-orange-20261204/original-white-aircraft-time-icon.png`) is the approved icon for iOS, Android, and web (`icon-aircraft-time-uppercase-192.png`, `512.png`). Do not redesign the artwork or claim `maskable` without dedicated safe-zone artwork. Regenerate native icons via `swift scripts/prepare-ios-icon.swift` and `swift scripts/prepare-android-icons.swift`.
6. **No Login (100% Immediate Offline Entry), First-Launch-Only Spotlight Onboarding & Unified Contact Email (`msha9163@gmail.com`)**: By owner decision (2026-12-01 / 2026-12-02), all login/account gates (`AuthGateScreen`, `AccountPanel`, Google/Apple OAuth, `@supabase/supabase-js`, `@capacitor/browser`) are **completely removed**. The app opens immediately into `Calc` (`Time` mode) offline with zero network dependency (`PrivacyInfo.xcprivacy` `NSPrivacyCollectedDataTypes` = empty / `Data Not Collected`). Upon first launch after installation **only**, `OnboardingGuide` (`shouldTriggerFirstLaunchOnboarding`, `maintTimerOnboardingV1`) runs an interactive 7-step spotlight tutorial (**English, or Korean when the device language is Korean** — owner decision 2026-12-09, `GUIDE_KO`) across live UI elements (`Header UTC/LT`, `Calc` display & `TIME / REGULAR` pill, `MEL`, `NEF·MOI`, `Fuel`, `≡ Menu`) with `Next →`, `Back`, `Finish`, and `Skip` (`Quick guide` was intentionally removed from `SideMenu` by owner decision — do NOT re-add it). All support, privacy policy, and feedback emails are unified to **`msha9163@gmail.com`**. Firebase Analytics remains removed/deactivated, and future monetization (e.g., banner ads + StoreKit 2 / Google Play Billing ad-removal or subscription) remains undecided and does not require app-level accounts.
7. **Navigation, Palette & Safe Area**: Header and `SideMenu` drawer title show the black two-line `AIRCRAFT / TIMER` wordmark image `brand-wordmark.png` (cut from the approved icon lettering by `release/icon-timer-20261208/make-wordmark.swift`, colour `#2B2B2E`; owner decision 2026-12-08, replaces the `A/C Timer` text) (home-screen app name `Aircraft Timer`), and near-black text/borders across the app, `privacy.html`, and `support.html` are unified to `#2B2B2E` (approved icon artwork unchanged). The 3-line hamburger menu (`≡`) to the left of `A/C Time` (and left-edge swipe on the first tab) opens `SideMenu` (`min(82vw, 296px)` Sample 3 layout: top `CALCULATORS` tool switcher for `Calc` / `MEL` / `{moiLabel}` (`{moiDays}d`) / `Fuel` with active `#2B2B2E` pill highlight + `TIME SETTINGS` (owner decision 2026-12-07: `Date basis` UTC/Local stored in `aircraftTimeDateBasis`, shared by MEL and NEF·MOI, showing live today's date per basis; the local time zone stays in the header ⌄ picker, default Automatic device time zone) + pinned bottom `SUPPORT & LEGAL` 1-depth dock `SupportInfoPanel` containing `Support`, `Privacy policy`, `Terms of use`, `Feedback`, and `A/C Time · Version 1.0.0` — no `Quick guide`, no `Account`, no `Offline ready` card/footer; swipe-left on drawer also closes it). `Calc` uses a compact uppercase `TIME / REGULAR` pill (`20px` visual button height with `::after { inset: -12px 0 }` preserving a 44px touch target), and `MEL` / `NEF·MOI` / `Fuel` use black `#2B2B2E` top card bars (`START DATE` with right-aligned `UTC / {localTz.label}` live-synced pill, `DENSITY` with `g/cm³ / kg/m³`) → bare black arrows (`#2B2B2E`, no circle box) → orange `#E8642A` bottom card bars (`DUE DATE`, `lb/US gal`). On `START DATE`, the white row has a black `#2B2B2E` `TODAY / OTHER` pill on the left and the black date on the right (all elements inside `START DATE` unified in black `#2B2B2E`, no `UTC` badge on `DUE DATE`); on `MEL` Category A, the interval label reads `Set days ›` (with chevron) when unset and the right date column reads `-`. Individual tab bottom footers and the top `i` info icon remain removed. Portrait orientation is locked natively (`Info.plist`, `AndroidManifest.xml`, `manifest.json`). Preserve `SafeAreaViewController` in `ios/App/App/SceneDelegate.swift` (59pt top minimum on portrait home-indicator iPhones only; standard safe area on iPhone SE and iPad) and minimal bottom spacing (`calc-ad-space` removed).
8. **Preserve Git worktree & user data**: Start with `git status --short` and `git diff --stat`. Never run `git reset --hard`, `git clean`, bulk `git restore`, or force-push. Preserve all local storage keys (`maintTimerSelectedTz`, `maintTimerTzMode`, `maintTimerOnboardingV1`, `maintToolCalcHistory`, `maintToolCalculatorSettingsV1`, `maintToolFuelMassUnit`, `maintToolFlightLogDraftsV1`, `maintToolFlightLogCurrentDraftV1`, `maintToolAccountV1`, `maintToolAuthMetaV1`, `aircraftTimeCalcMode`, `aircraftTimeDateBasis`, `aircraftTimeTheme`).
9. **Generated directories**: `ios/App/App/public/`, `android/app/src/main/assets/public/`, `dist/`, and `app.js` are generated by `pnpm run build` / `pnpm run sync`. Edit source files first and regenerate.

---

## Live Handoff & Current State

- **기준일 / 마지막 작업 에이전트**: `2026-12-10 00:56 KST` / **Codex**
- **작업 루트**: `/Users/parksunghyun/dev/AircraftTime` (브랜치 `ios27`, HEAD `65955e4`, 로컬이 origin보다 3개 커밋 앞섬. 인계 확인 전 워크트리 변경 없음.)
- **연동 상태**: `AGENTS.md` 단일 마스터 파일 + `CLAUDE.md -> AGENTS.md`, `GEMINI.md -> AGENTS.md` 심볼릭 링크 구성 완료 (`/Users/parksunghyun/Desktop/AI/WORK/Maint Timer App` 경로에도 동일 링크 배치 완료).

### 최근 완료된 작업 (2026-11-17 Antigravity)
1. **iOS 시작 화면(`Splash.imageset`) 구형 미승인 로고 수정**:
   - `ios/App/App/Assets.xcassets/Splash.imageset/Default@1x~universal~anyany*.png` 6개에 남아 있던 구형 `A/C TIMER` 초록 시계 로고를 `scripts/prepare-ios-icon.swift`를 통해 승인된 `AIRCRAFT / TIME` 중앙 배지(`#F2F4F7` 배경)로 교체. 미참조 템플릿 `splash-2732x2732*.png` 3개는 `release/preflight-20261117/archived-unused-template-resources/ios-splash/`에 분리 보관.
2. **Android 아이콘·Monochrome·백업 규칙·미사용 템플릿 리소스 정리 (Lint 경고 46건 → 11건)**:
   - `scripts/prepare-android-icons.swift`에 `ldpi`(36px) 추가, 원형 클리핑 `ic_launcher_round.png` 및 알파 마스크 `ic_launcher_monochrome.png` 생성.
   - `mipmap-anydpi-v26/ic_launcher.xml` 및 `ic_launcher_round.xml`에 `<monochrome android:drawable="@mipmap/ic_launcher_monochrome" />` 추가.
   - `AndroidManifest.xml`에 `android:fullBackupContent="@xml/backup_rules"` 및 `res/xml/backup_rules.xml` 추가(API 24~30 백업 제외 적용).
   - 구형 로고가 든 미사용 `drawable*/splash.png` 26개 및 미사용 템플릿 리소스를 `release/preflight-20261117/archived-unused-template-resources/android-res/`로 이동.
3. **웹/네이티브 번들 및 문서·내보내기·사이드 메뉴 정리**:
   - 사용자 요청에 따라 개별 탭(`MEL`, `NEF·MOI`, `Fuel`) 하단의 `Privacy policy` / `Support` 푸터를 제거하고, 상단 `Maint Timer` 제목 왼쪽에 3줄 사이드 메뉴 아이콘(`≡`) 및 좌측 엣지 스와이프 드로어(`SideMenu`)를 복원하여 로그인 없는 필수 항목(`Privacy policy`, `Support`, `Feedback`, `Offline ready`, `Version 1.0.0`)만 깔끔하게 구성.
   - `scripts/build.mjs`에서 구형 미사용 `icon-192.png`, `icon-512.png` 복사 제외.
   - `support.html` 메일 제목(`subject=Maint%20Timer%20Support`) 및 `privacy.html`/`support.html`/`README.md`의 구형 명칭·미노출 기능 문구 정리.
   - `src/app-services.js` 내보내기 파일명 `Maint-Timer-*` 통일, `exportLogsAsPdf` 다중 페이지 줄 단위 분할 및 비라틴(한글 등) 캔버스 렌더링 폴백 추가.
   - `app.jsx` 입력창/드롭다운 `aria-label`, `aria-expanded` 접근성 속성 보완.
4. **계산기(`Calc.`)·연료 밀도(`Fuel`) 계산 버그 수정 및 보안 강화**:
   - `lib/core.js`로 `computeTokens`, `FUEL_DENSITY_FACTOR`, `parseFuelInput`, `toGcm3`, `fromGcm3ToUnit`을 이동하고 Node 회귀 테스트(`tests/core.test.js`) 추가.
   - `5 ÷ 0`, `10inch ÷ 0`, `2hour ÷ 0` 등 0으로 나누기 및 `10inch + 5`, `10inch + 2hour`, `2hour × 3hour` 등 비호환 단위 연산이 좌변을 그대로 반환하던 버그를 수정하여 `null` 반환 및 `Invalid calculation` 표시.
   - `2 × 3hour`가 `360hour 00min`으로 잘못 계산되던 버그를 수정해 `3hour × 2`와 동일하게 `6hour 00min`을 반환하도록 수정.
   - `1.5` 입력 후 `hour` 버튼 클릭 시 소수점(`.5` → `30min`)이 버려지던 버그 및 다중 소수점(`1.2.3`) 입력 허용 버그 수정.
   - 연료 밀도 입력에서 `"0.8..5"`, `"0.8abc"`, `"-0.8"` 등 비정상/음수 문자열을 거부하도록 `parseFuelInput` 검증 강화.
   - `src/app-services.js`의 `shareWrittenFile` 파일명 경로 순회 방지(`safeFilename`), `readJson` `"null"` 폴백 보장, `src/saved-state.js`의 `validCalcHistory` 과대 문자열(`> 500`자) 및 불필요 속성 필터링 강화.
   - `privacy.html`·`support.html` 상단 `← Back to Maint Timer` 링크 및 `viewport-fit=cover` Safe Area 여백 추가, `netlify.toml` 보안 헤더 동기화, `.gitignore`에 `android/app/google-services.json` 추가.
5. **선택형 계정 로그인 보안 강화 및 게임형 모션 스포트라이트 튜토리얼(Skip 지원) 구현**:
   - **로그인 검은 화면/Safari 오류 원인 진단 및 방어**: `config.js`에 등록된 `gnqwidcabovqjulscpco.supabase.co` 도메인이 현재 DNS `NXDOMAIN`(Supabase 프로젝트 비활성/삭제) 상태라 Safari가 열리지 못하던 문제를 확인. `signInWithOAuth`에 사전 연결 검사(`checkAuthServerReachable`)를 추가해 미연결 서버일 때 Safari를 띄우지 않고 화면 내 안내 메시지를 표시하도록 수정했으며, iOS 브라우저 모달도 `presentationStyle: "fullscreen"`으로 전환.
   - **계정 보안 보강**: iOS 인증 세션·PKCE 토큰을 평문 `localStorage`에서 Apple Keychain(`AuthKeychainPlugin` in `ios/App/App/SceneDelegate.swift`, `kSecAttrAccessibleWhenUnlockedThisDeviceOnly`, `kSecAttrSynchronizable = false`)으로 격리. 웹 OAuth/복구 URL 파라미터 정리(`scrubWebAuthParams`), 비밀번호 복구 모달(`PasswordRecoveryModal` + `updateCurrentPassword`), 세션 유무 검증(`hasActiveAuthSession`), 네이티브 비밀번호 재설정 `redirectTo`(`OAUTH_CALLBACK_URL`), 2단계 확인 인앱 계정 삭제(`deleteCurrentAccount`) 구현.
   - **게임형 모션 스포트라이트 튜토리얼 (`OnboardingGuide`)**: 팝업 설명서 대신 실제 UI(`Header UTC/LT` → `Calc.` 결과/히스토리 → 단위 키 → `MEL` → `NEF·MOI` → `Fuel` → `≡` 메뉴)를 탭 자동 전환 + 펄싱 스포트라이트 하이라이트(`.tour-spotlight`) + 포인터 말풍선 모션으로 1단계씩 짚어가는 영문 7단계 튜토리얼 구현. 첫 계정 연결 시 자동 시작되며 전 단계 `Skip` 가능(`maintTimerOnboardingV1`), `≡` 메뉴 → `Quick guide`에서 언제든 재실행 가능.
6. **사이드 메뉴 통합·Google/Apple 전용 로그인 개편·자동 이탈/LAST USED 버그 수정 (`SideMenu`, `AccountPanel`, `src/app-services.js`)**:
   - **사이드 메뉴 단순화 및 `Offline ready` 제거**: `Privacy policy`, `Support`, `Feedback`을 단일 `Support & Legal` (`SupportInfoPanel`) 메뉴로 통합하고, 사이드 메뉴 및 계정 화면 내 `Offline ready` 카드·푸터 문구를 제거(`Maint Timer` · `Version 1.0.0`).
   - **Google / Apple 전용 로그인**: 이메일·비밀번호 회원가입/로그인/비밀번호 재설정 UI와 모달을 제거하고 Google·Apple 소셜 로그인(및 인앱 2단계 계정 삭제)만 남김.
   - **로그인 페이지 자동 이탈 원인 해결**: `SideMenu`의 `useEffect([open, onClose])`가 `App`의 1초 시계 틱 재렌더로 전달되는 새 `onClose` 함수 참조에 반응해 `setView("home")`을 재실행하던 버그를 `useEffect([open])` 분리 + `onCloseRef`로 해결하여 로그인/서브 화면이 계속 유지되도록 수정.
   - **`LAST USED` 배지 정확도 수정**: 버튼 탭 시점에 미리 저장하던 코드를 제거하고, `recordConfirmedProvider`를 통해 실제 OAuth(PKCE) 로그인 성공 확인 후에만 `maintToolAuthMetaV1`에 기록하도록 수정.
7. **앱 시작 필수 Google/Apple 로그인 잠금(`AuthGateScreen`) 및 오프라인 세션 유지 개편 (`app.jsx`, `src/app-services.js`, `index.html`, `privacy.html`, `support.html`, `tests/no-login.test.js`)**:
   - **iPhone 로그인 오류 및 구형 `LAST USED` 배지 원인 진단**: `config.js`에 입력된 `gnqwidcabovqjulscpco.supabase.co` 호스트가 DNS `NXDOMAIN` 상태여서 사전 검사(`checkAuthServerReachable`)가 인앱 오류 메시지(`Authentication server could not be reached...`)를 표시한 것이며, 구형 빌드 시절 탭 시점에 기록된 `{ provider: "google" }` 메타 데이터로 인해 `LAST USED` 배지가 남아 있던 상태였음.
   - **앱 시작 필수 로그인 잠금 화면(`AuthGateScreen`) + 공통 `OAuthProviderButtons` + 최소 문구 정리**: 미로그인 시 계산기 탭을 잠그고 승인된 `AIRCRAFT / TIME` 로고, `Maint Timer` 제목, `Continue with Google` / `Continue with Apple` 버튼, `Support` · `Privacy policy` · `Version` 링크만 표시하며 불필요한 설명 문구(시작 화면 부제/각주, `SideMenu`·`SupportInfoPanel`·`AccountPanel` 보조 문구)를 모두 제거. `authChecking` 초기 로딩으로 미인증 화면 깜빡임을 방지.
   - **`LAST USED` 무결성 및 오프라인 재진입**: `recordConfirmedProvider`에서 `confirmed: true`를 함께 기록하고 `getConfirmedLastProvider()`가 이를 검증해 레거시 미확정 기록을 자동 정리. `getLocalSessionAccount()`를 통해 로그인된 기기는 비행기 모드/오프라인에서도 로컬 Keychain/Storage 세션으로 즉시 재진입 가능하며, `getSignedInAccount()`는 명시적 `401`/`403` 시에만 로컬 세션을 비워 오프라인 세션을 보존. `Log out` 또는 `Delete account` 실행 시 즉시 `AuthGateScreen`으로 복귀.
   - **스토어 제출 자료 및 스크린샷 세트 생성 (`STORE_METADATA.md`)**: 필수 로그인/오프라인 사용 기준 심사자 안내 및 5종 규격 불투명 RGB 스크린샷 세트(20장): `release/preflight-20261117/screenshots/`, 상세 점검 보고서: `release/preflight-20261117/REVIEW.md`.

8. **새 Supabase 프로젝트 생성, `delete-account` 배포 및 Provider 사전 검증 강화 (`config.js`, `src/app-services.js`, `netlify.toml`, `tests/security-policy.test.js`)**:
   - **새 Supabase 프로젝트 구축 및 연결 (`supabase_mcp`)**: 기존 비활성 도메인(`gnqwidcabovqjulscpco.supabase.co`) 대신 무료 조직 `msha9163@naver.com's Org`에 새 프로젝트 `Maint Timer` (`nfhpcsadecvmrlfhjaex`, 서울 `ap-northeast-2`) 생성 완료.
   - **URL/Publishable Key 및 Edge Function 자동 반영**: [config.js](config.js)와 [netlify.toml](netlify.toml) CSP를 `https://nfhpcsadecvmrlfhjaex.supabase.co` / `sb_publishable_EU4ZurlA5JePhoyHmqIsZw_OtyP5Pu5`로 갱신하고 `delete-account` Edge Function (`94fd1aba-5178-4d29-b92c-7f39048166f7`, `verify_jwt: true`)을 배포.
   - **Provider 비활성 사전 방어**: `checkAuthServerReachable(5000, { provider })`가 `/auth/v1/settings` 응답의 `external[provider]`가 `false`이면 Safari 창을 띄우기 전에 `"Google/Apple sign-in is not enabled in Supabase Authentication settings yet."` 안내를 인앱으로 표시하도록 보완.

### 최신 검증 결과 및 산출물 경로 (2026-11-17)
- `pnpm run verify`: **56/56 통과**
- `pnpm audit`: **알려진 취약점 0건**
- **운영 웹(`https://actime.autotrade-stock.com`, Cloudflare Pages `actime`) 최신 배포 및 라이브 검증 완료**:
  - 배포 URL: `https://9d62a7ce.actime.pages.dev` (`https://actime.autotrade-stock.com`)
  - `app.js`, `sw.js`, `boot.js`, `config.js` 로컬 `dist/`와 원격 응답 SHA256 바이트 100% 일치, 새 Supabase(`nfhpcsadecvmrlfhjaex.supabase.co`) CSP 헤더 및 라이브 `/auth/v1/settings` 도달·미로그인 `AuthGateScreen` 잠금·Provider 비활성 안내(`LAST USED` 미표시)·오프라인 `privacy.html`/`support.html` 이동·PKCE 로그인 후 `Support & Legal` 그룹/`Offline ready` 제거/영문 스포트라이트 튜토리얼·로그인 상태 오프라인 재실행·0일 설정 보존·미모킹 외부 응답 0건 통과: `release/preflight-20261117/production-result.json`, `release/preflight-20261117/production-offline.png`
- **실제 물리 기기 `SH iPhone 15 Pro` (`00008130-000968D41021401C`) 최신 빌드 재설치 및 실행 완료**:
  - 빌드/설치 로그: `release/preflight-20261117/device-build.log`, `release/preflight-20261117/device-install.log`
  - 실행 확인: `com.parksunghyun.mainttool` 최신 빌드(`nfhpcsadecvmrlfhjaex.supabase.co` 반영) 설치 및 런칭 완료.
- **로컬 브라우저 오프라인/소형 화면(`320×568`)/보안 감사**: `release/preflight-20261117/browser-audit-result.json`, `release/preflight-20261117/auth-gate-screen.png` (**전 항목 PASS**, 페이지 에러 0건)
- **Android Release Lint / AAB / Debug APK**: `./gradlew --no-daemon lintRelease bundleRelease assembleDebug` 성공 (`0 errors, 11 warnings`, `release/preflight-20261117/android-lint.txt`)
  - Unsigned AAB: `/Users/parksunghyun/dev/AircraftTime/release/preflight-20261117/Maint-Timer-unsigned.aab`
- **iOS Unsigned Release Archive**: `/Users/parksunghyun/Library/Developer/Xcode/Archives/2026-11-17/Maint Timer preflight 2026-11-17.xcarchive`
- **iOS Simulator 3종 네이티브 화면 검증(이전 레이아웃/안전 영역 확인)**: `release/preflight-20261117/sim-iphone17pro.png`, `sim-ipadpro13.png`, `sim-iphonese.png`
- **SHA256 해시 기록**: `release/preflight-20261117/SHA256.json`

### 남은 과제 (사용자 진행 또는 수동 확인 사항)
1. **Supabase Authentication Google/Apple Provider 및 Redirect URLs 활성화 (외부 OAuth 콘솔 키 필요)**: `nfhpcsadecvmrlfhjaex` 프로젝트 연결·`delete-account` 배포·URL/Key 반영은 모두 완료되었습니다. 다만 Google Cloud OAuth Client ID/Secret 및 Apple Sign-In Key는 해당 개발자 콘솔 인증이 필요하며 Supabase MCP에 Auth Provider 설정 도구가 없으므로, [Supabase Dashboard → Authentication → Providers / URL Configuration](https://supabase.com/dashboard/project/nfhpcsadecvmrlfhjaex/auth/providers)에서 **Google·Apple 활성화** 및 Redirect URL(`com.parksunghyun.mainttool://login-callback`, `https://actime.autotrade-stock.com`)만 추가하면 즉시 실로그인이 동작합니다(앱 재빌드 불필요).
2. **비행기 모드 수동 확인**: Google/Apple Provider 활성화 후 실서버 로그인을 1회 완료한 뒤 `SH iPhone 15 Pro`에서 비행기 모드를 켜고 앱을 재실행하면 로컬 Keychain 세션 기반 오프라인 진입을 확인할 수 있습니다.
3. **스토어 계정 가입 및 서명/업로드 (사용자 전용 외부 게이트)**:
   - Apple Developer Program 가입 후 `Apple Distribution` 서명 및 App Store Connect 업로드.
   - Google Play Console 가입 후 업로드 키스토어 생성 및 `Maint-Timer-unsigned.aab` 서명·업로드.


### Codex OAuth 설정 이어받기 (2026-11-17 23:33 KST)
- 최신 필수 Google/Apple AuthGate 및 새 Supabase 프로젝트를 유지한 채 설정 작업 시작. git status/diff 및 현재 인증 소스 확인.
- `pnpm run verify` 56/56 통과. 증거: `release/oauth-setup-20261117/verify.log`.
- 사용자 요청에 따라 Chrome 새 탭에 Supabase Providers 대시보드 열기 실행. 브라우저 도구 서버 시작 실패 후 Chrome AppleScript 연결 시도, Chrome이 Apple Events JavaScript 비활성 오류로 자동 조작 차단.
- 사용자에게 Chrome 보기 → 개발자 → Apple Events의 자바스크립트 허용 및 Supabase 본인 로그인 요청 중. 비밀번호/인증코드는 받지 않음.
- 아직 Google/Apple OAuth 클라이언트 생성, Provider 활성화, Redirect URL 저장은 수행/확인하지 않음. 완료로 보고하지 말 것. Apple Developer 가입 상태는 재확인 필요.
- CLAUDE.md/GEMINI.md 심볼릭 링크 보존. 기존 Antigravity 변경은 보존했으며 인증 앱 소스 변경 없음.


### Codex OAuth 콘솔 실제 설정 진행 (2026-11-17 KST)
- Chrome Apple Events JavaScript 허용 및 Supabase 본인 로그인은 사용자 확인 완료. Chrome 사용자 탭을 임의 탐색하지 않고 작업용 새 탭만 조작.
- Supabase `nfhpcsadecvmrlfhjaex` Site URL을 `http://localhost:3000`에서 `https://actime.autotrade-stock.com`으로 저장하고 화면에서 재확인.
- Redirect URLs에 `com.parksunghyun.mainttool://login-callback`, `https://actime.autotrade-stock.com` 두 항목을 추가/저장하고 Total URLs: 2 확인.
- Google Cloud 기존 shiftwork-app의 OAuth 클라이언트는 수정하지 않음. 별도 Google Cloud 프로젝트 `Maint Timer` / project ID `maint-timer` / project number `824332078482` 생성 완료.
- Google 인증 플랫폼 초기 구성: 이름 Maint Timer, 지원/연락 이메일은 현재 Google 계정 선택값 `msha9163@gmail.com`, External audience 선택. 마지막 Google API 사용자 데이터 정책 동의 화면에서 계정 소유자 직접 확인 요청 중. 아직 OAuth 클라이언트/secret 생성 또는 Provider 활성화 완료 아님.
- 다음: 사용자 정책 동의 후 Google 웹 OAuth client 생성(callback `https://nfhpcsadecvmrlfhjaex.supabase.co/auth/v1/callback`), 서버 측 secret을 Supabase Google Provider로 안전하게 전달, 필요 최소 openid/email/profile 및 테스트 사용자/게시 상태 점검. secret을 앱 config/로그/채팅에 노출하지 말 것.
- Apple 유료 Developer Program 현재 가입 상태 답변 요청 중. 미가입이면 Apple Services ID/Key 생성 외부 게이트로 기록.
- 현재 앱 소스 변경 없음. 최신 verify 로그 `release/oauth-setup-20261117/verify.log`.


### Codex Google OAuth 실제 연결 완료 / 사용자 로그인 확인 대기 (2026-11-17 KST)
- Google 사용자 데이터 정책은 사용자가 직접 동의 완료했다고 확인.
- Google Cloud 전용 프로젝트 `maint-timer`에 웹 OAuth 클라이언트 `Maint Timer Supabase` 생성. 승인 redirect URI `https://nfhpcsadecvmrlfhjaex.supabase.co/auth/v1/callback`.
- 생성된 Client ID/Secret을 Supabase Google Provider에 직접 입력·저장. Secret은 프로세스 메모리에서만 전달하고 파일/채팅/로그에 기록하지 않음. Google Provider 화면 `ENABLED` 확인. nonce 검사 생략/이메일 없는 사용자 허용 설정은 켜지 않음.
- Google audience는 External / Testing. `msha9163@gmail.com` 테스트 사용자 1명 등록 확인. 임의 대외 게시 또는 추가 scope 요청 없음.
- 실제 운영 앱 새 탭에서 Continue with Google 클릭 → accounts.google.com 계정 선택 화면 도달 확인. 계정 선택/접근 동의는 사용자 직접 완료 요청 중. 아직 실제 인증 완료/앱 복귀 성공은 미확인.
- Apple Developer Program은 사용자 `아직 미가입` 답변. Apple Services ID/Sign-in Key 발급은 외부 게이트이며 Apple Provider는 활성화하지 않음.
- 앱 소스/키 번들 수정이나 배포 없이 서버 설정으로 적용. Supabase Site URL/redirect 두 항목도 앞선 Codex 기록대로 저장 완료.


### Codex 실로그인 결과 및 네이티브 미해결 (2026-11-17 KST)
- 사용자가 웹 Google 로그인 성공을 확인했고 작업용 Chrome 운영 앱 탭이 actime 도메인 계산 탭으로 복귀한 화면을 직접 확인. Google 서버 연결 및 웹 실로그인 성공.
- 사용자는 설치한 Maint Timer에서 실패한다고 보고. iPhone 재연결 후 native launch 성공. 미러링 OCR로 `Authentication server timed out. Check your internet connection.` 확인. 이는 Google 브라우저 열기 전 `/auth/v1/settings` 5초 preflight timeout 메시지다. 근본 원인은 아직 확정하지 않음.
- 로컬 최신 iOS public config/CSP는 새 nfhpcsadecvmrlfhjaex 호스트를 가리킴. 설치본 동일성이나 기기 네트워크 원인까지 검증한 것은 아님.
- 미러링 창의 크기/위치를 조정하여 읽기 성공했으나 버튼 입력은 도구의 Chrome foreground ownership 오류로 거부됨. 실제 tap이 전달되지 않았음을 로그로 확인. 반복 재시도 중단, 사용자에게 iPhone Google 버튼 한 번 재시도 결과 요청 중.
- Chrome은 포커스 문제 해결 시도 중 일시 숨김 처리. 브라우저 설정/세션을 지우거나 종료하지 않음.
- native Google login / PKCE callback / 오프라인 재진입은 여전히 미검증. 코드 수정·재배포는 하지 않음. Apple 미가입으로 미완료.


### Antigravity iOS 네이티브 타임아웃 수정 및 재배포 (2026-11-18 00:14 KST)
- **iPhone 네이티브 `"Authentication server timed out"` 해결 (`ios/App/App/SceneDelegate.swift`, `src/app-services.js`)**:
  - `SceneDelegate.swift`에 `AuthHttpPlugin`(`URLSession` 직접 요청, `https://*.supabase.co` 전용 호스트 검증)을 추가하고, `src/app-services.js`의 `supabaseFetch`가 iOS 네이티브 Supabase 요청(`/auth/v1/settings`, PKCE `/auth/v1/token`, `/auth/v1/user`, `delete-account`)을 WKWebView `fetch` 대신 네이티브 `URLSession`으로 처리해 CORS `OPTIONS` 프리플라이트 및 WKWebView 네트워크 프로세스 지연을 제거.
  - `checkAuthServerReachable(10000, { provider, allowTimeoutBypass: isNative })`로 타임아웃을 10초로 상향하고, 오프라인(`-1009`/`-1020`/`!navigator.onLine`)·DNS 실패·Provider 비활성은 인앱에서 즉시 안내하되 네이티브 단순 타임아웃 시에는 Safari OAuth 열기를 차단하지 않도록 보완.
- **최신 검증 완료 상태**:
  - `pnpm run verify`: **56/56 통과**, `pnpm audit`: **0건**, `browser-full-audit.mjs`: **PASS**
  - 운영 웹(`https://actime.autotrade-stock.com`): Cloudflare Pages `d5b56cd1` 배포 및 `production-check.mjs` **PASS** (외부 Google 로그인 활성화 확인: `external.google: true`, `external.apple: false`)
  - Android: `./gradlew --no-daemon lintRelease bundleRelease assembleDebug` (**0 errors, 11 warnings**, `release/preflight-20261117/Maint-Timer-unsigned.aab`)
  - iOS: Release 무서명 아카이브 재생성 및 **실기기 `SH iPhone 15 Pro` (`00008130-000968D41021401C`) 재설치·실행 완료**, `SHA256.json` 갱신 완료.
- **남은 실기기/외부 확인 사항**:
  1. **iPhone Google 실로그인 → PKCE 콜백 → 비행기 모드 오프라인 재진입 확인**: `SH iPhone 15 Pro` 최신 빌드에서 `Continue with Google`을 직접 탭해 Google 로그인(`msha9163@gmail.com` 테스터 또는 Google Cloud Audience Publish 시 일반 사용자) 및 `com.parksunghyun.mainttool://login-callback` 복귀, 이후 비행기 모드 재진입을 확인 필요. *(참고: Google Cloud OAuth 앱은 현재 `External / Testing` 상태이므로 `msha9163@gmail.com` 외 계정으로 로그인하려면 Google Auth Platform → Audience에서 `Publish App` 필요)*
  2. **Apple Sign-In & 스토어 계정 (외부 게이트)**: Apple Developer Program 가입 전이므로 Apple Provider(`external.apple: false`)·App Store 서명/Play Console 서명은 가입 후 진행.


### Codex 사용자 실기기 로그인 성공 확인 (2026-11-18 KST)
- 사용자 답변으로 설치한 iPhone Maint Timer의 Google 화면 진입 및 Google 로그인 후 앱 계산 화면 복귀 성공 확인. 이는 사용자 실제 기기 확인이며 Codex 자동화가 최종 동의/로그인까지 관찰한 증거는 아님.
- 최신 파일 재조회 결과 Antigravity 2026-11-18 00:14 KST의 AuthHttpPlugin/10초 검사 및 native timeout bypass 보완이 이미 존재함을 확인. 해당 변경 보존. 이전 Codex 시간 초과 관찰 기록은 이 최신 성공 이전 이력이다. 재발 여부 장기 확인까지 완료된 것은 아님.
- Codex `pnpm run verify` 56/56 통과: `release/oauth-setup-20261117/verify-20261118.log`. 코드/네이티브 소스 수정 및 배포는 이번 확인에서 수행하지 않음.
- 남은 확인: 최종 로그인 상태 완전 종료·재실행 및 비행기 모드 오프라인 재진입. Apple 유료 Developer Program 미가입/Apple Provider 미활성, Google External Testing(등록 테스터만), 스토어 서명/등록 외부 게이트 유지.
- AGENTS 마스터와 CLAUDE/GEMINI 심볼릭 링크 보존.


### Codex 오류 14항목 수정 (2026-11-18 00:49 KST)
- 현재 Git 변경/Antigravity AuthHttp·필수 Google/Apple 로그인·정비 주기·저장 키 보존. 코드 변경: lib/core.js, app.jsx, src/app-services.js, 신규 src/oauth-callback.js.
- 음수 시간 연속 계산/수식 부호/변환값 재사용/반올림 음수0, 불완전 수식/잘못된 피연산자, 역차원 지수 표시, 연료 환산 overflow, 저장 실패 은폐, OAuth 오류 이중 decode/implicit 토큰 주입/무관 딥링크 브라우저 닫기/중복 콜백, 취소된 네이티브 요청 선실행을 수정.
- 신규 실행 회귀 검사 14개. `pnpm run verify` 70/70, audit 0, sync 성공. 증거 `release/bugfix-20261118/verify.log`, audit.json, sync.log, REVIEW.md.
- 로컬 Chromium browser-audit PASS: 모의 OAuth 기반 로그인/온보딩/오프라인/설정 보존/320×568 키패드, pageErrors 없음. 실제 계정/물리 기기 증거 아님.
- iOS unsigned Release archive 성공. 영구 보관 경로와 app.js/config.js/sw.js 최종 번들 일치: release/bugfix-20261118/ios-artifact.json.
- Android 기존 출력 경로는 iCloud 생성 values-bn 2.json 읽기에서 정지. 해당 실행만 종료하고 기존 사용자/생성 파일 삭제 없이 Gradle init script로 /tmp/maint-android-bugfix-20261118 출력 경로에서 재빌드. 최종 결과는 android-isolated-build.log 참조.
- 운영 웹 배포/실기기 재설치/최종 수정본 실제 Google PKCE/오프라인 물리 기기 검증은 이번 작업에서 수행하지 않음. 기존 로그인 성공 기록과 구분. Apple 가입/Google 테스트 모드 제한 유지.
- CLAUDE.md/GEMINI.md는 AGENTS.md 심볼릭 링크 그대로 유지.

- 위 Android 별도 출력 빌드 최종 성공: lintRelease/bundleRelease/assembleDebug, 0 errors, 11 warnings. release/bugfix-20261118/Maint-Timer-unsigned.aab 및 SHA256.json 보존.


### Codex 직접 안정화 검증 (2026-11-18 KST)
- 사용자의 직접 수행 요청에 따라 최신 수정본 실기기 설치/재실행 및 Android 네트워크 차단 검증 수행. 결과/증거: release/stability-20261118/REVIEW.md.
- 추가 오류 수정: Android INTERNET 권한 누락, 네이티브 https://localhost의 구형 PWA serviceworker 캐시가 최신 APK를 가리는 문제. Manifest 권한 추가; MainActivity에서 앱 origin worker/maint shell cache만 해제·필요 시 reload; boot.js native SW 등록 제외. 사용자 저장 데이터/세션 삭제하지 않음.
- verify 72/72 + sync 성공. Android lintRelease/bundleRelease/assembleDebug 성공(0 errors 11 warnings), 최종 unsigned AAB 및 SHA256 보존.
- Android 에뮬레이터 실제 인증 settings HTTP200/Google enabled 확인. Wi-Fi/data 차단 및 실제 fetch 실패 확인 후 테스트 합성 로컬 세션에서 2회 force-stop/재실행, 1+2=3/모든 탭/0일 저장값/계산 기록 유지 통과. 실제 계정 로그인 증거는 아님. 종료 시 테스트 저장 상태 및 네트워크 복원.
- 실제 iPhone15Pro 최신 Debug 설치 및 2회 cold launch 성공. 미러링 캡처에 계산 화면, 업데이트 후 기존 로그인 유지 확인. MEL 화면도 관찰. 입력 도구 좌표 오작동 때문에 iPhone 계산 터치/완전 오프라인 검증은 통과로 표시하지 않음.
- 로컬 Chromium 모의 OAuth/오프라인/소형 화면 감사 PASS. 운영 웹/스토어 배포 없음. CLAUDE/GEMINI 심볼릭 링크 유지.


### Codex 앱명 AircraftTime 변경 (2026-11-18 06:18 KST)
- 사용자 명시 요청: 앱 내부 및 기기 표시 이름을 `AircraftTime`으로 변경. 현재 제품명은 AircraftTime이며 이전 Maint Timer 표기는 역사적 기록이다.
- app.jsx 헤더/로그인/메뉴/오류, index/title/PWA, manifest name/short_name, Capacitor appName, iOS CFBundleDisplayName, Android app_name/title_activity_main, boot/support/privacy/내보내기 제목·파일명·메일 subject 및 현재 README/출시문서 반영. 승인 AIRCRAFT / TIME 아트워크/앱 ID/저장 키 보존.
- verify 72/72, sync, Android assembleDebug/bundleRelease, iOS generic device Debug build 성공. 실제 APK aapt label 및 iOS 빌드 Info.plist AircraftTime 검증. Chromium 로컬 감사 PASS. 증거 release/aircrafttime-20261118/.
- Cloudflare Pages actime 웹 배포 828bf9d8 성공. 실제 manifest name/short_name AircraftTime 및 app.js/boot.js/config.js/sw.js 원격-로컬 바이트 일치 확인(name-verification.json).
- iPhone/Android 실제 연결이 없어 네이티브 재설치는 미완료. iPhone 기존 설치본 홈 이름이 바뀌었다고 주장하지 말 것. 설치용 빌드 /tmp/maint-stability-device/Build/Products/Debug-iphoneos/App.app; Android unsigned AAB release/aircrafttime-20261118/AircraftTime-unsigned.aab.
- 외부 OAuth Google Cloud 프로젝트 내부 이름/Google 동의화면 브랜드/Supabase 프로젝트명은 이번 작업에서 변경하지 않음. 앱 자체 이름 변경과 구분.


### Codex 시간 전용 계산기·PWA·출시 보완 (2026-11-28 KST)
- 최신 사용자 결정: **필수 Google/Apple 로그인 유지** (이번에도 사용자 명시 선택). Apple 5.1.1(v) 심사 위험을 제거했다고 주장하지 말 것. 승인 아이콘/앱 이름 AircraftTime/앱 ID/정비 주기/기존 데이터 키 유지.
- Calc 기본 Time 모드 + Time/Multi 전환/기기별 선택 저장(`aircraftTimeCalcMode`). HHMM 130→1:30, 45→0:45, 사용자가 승인한 분 자동 환산175→2:15. 소수점 제거/큰0, 음수·24시간 초과 기간/연속 계산/모드 왕복 상태 보존. 순수 함수 lib/core.js, UI src/time-calculator.jsx, 기존 Multi 유지. 모드 전환 왕복 상태는 보존하나 앱 완전 종료/탭 컴포넌트 재생성 시 진행 중 Time 수식 영구 저장은 구현하지 않음.
- PWA visualViewport 높이/하단·좌우 safe-area/유연한 grid/계산·모드·메뉴44px/작은 화면 브랜드/포커스/동작 줄이기 보완. onboarding와support 설명 갱신.
- 시작 복원 보조 저장 실패와 Promise 거부 처리/OAuth callback 화면 오류 안내. iOS AuthHttp 정확한 프로젝트 호스트·기본HTTPS포트·HTTP메서드 제한, 리디렉션 거부, ephemeral/no-cache/no-cookies, 브리지·Keychain 크기 제한. config URL/VM시간 제한, OAuth 오류쿼리 SW 캐시 제외. 개인정보 문구 갱신.
- 배포 중 Cloudflare가 privacy/support 메일 링크를 CDN decoder로 바꾸는 것을 실제 응답에서 발견. _headers no-transform 적용 후 원본 바이트 일치. Android 빌드를 막던 `android/app/src/main/res/xml/config 2.xml`은 삭제하지 않고 `release/review-20261128/archived-cloud-conflict/`에 보관.
- 전체 수정·보완39항목 및 미해결 출시 조건: `release/review-20261128/REVIEW.md`. 모든 항목이 App Store 규정 위반이었다는 뜻은 아님.
- 검증: verify **75/75**, pnpm audit --prod 알려진 취약점0. iCloud 파일/메타데이터 정지 때문에 새 의존성의 `/tmp/aircrafttime-release-20261128`에서 검증·sync·native빌드. 원본26개 소스/테스트/잠금파일 동일성 `SOURCE_SHA256.json`, 생성 dist/public/app.js 원본 작업루트 반영. 기존 node_modules/Git worktree 초기화 없음.
- Chromium+WebKit 4해상도(320×568~430×932)×2모드 **16조합 PASS**, 버튼최소44px/계산/모드왕복·선택저장/오프라인reload. **모의 세션**이며 실계정 OAuth나 실제 iPhone/Android 비행기 모드 증거 아님. browser-result.json/PNG/browser-audit.mjs 참고.
- iOS signed Debug build 성공, 실제 iPhone15Pro (`00008130-000968D41021401C`) Wi-Fi 최종 업데이트 설치 및 시스템 launch 성공. 중간 잠금으로 launch 실패 후 최종 성공 로그 보존. 화면/터치 직접 관찰은 미완료. 사용자에게 요청한 최종 화면 확인 답변은 아직 없음. 앱 삭제/데이터 초기화 안 함. 개발 프로필 만료 **2026-12-05 01:18:05 KST**; 영구 설치로 안내하지 말 것.
- Android AGP9.3/Gradle9.5/JBR lintRelease/bundleRelease/assembleDebug 성공 (**0errors/10warnings**). `AircraftTime-unsigned.aab`, `AircraftTime-debug.apk` 보존. 실제 물리Android 검증/스토어 배포서명 아님. iOS 빌드/APK/AAB app.js 동일성 native-bundle-parity.json.
- 운영 Cloudflare Pages actime production/main 최신 배포 **4cfa6005**, https://actime.autotrade-stock.com . 주요8파일(app/index/boot/sw/config/manifest/privacy/support) 원본일치 production-result.json. 최신 deploy.log 참고. 네이티브 실계정 Google/Apple/오프라인 재검증은 별개.
- 남은 출시 게이트: Apple Developer/PlayConsole·Distribution/upload서명, Apple로그인 활성화, Google OAuth 공개상태·심사자 접근, 스토어 개인정보 답변/최신제출스크린샷, 필수 로그인 정책상 위험. 기존 유료가입/Google Testing 기록은 이번에 계정콘솔에서 재확인하지 않음. 서버 권한/RLS 전체 실계정 감사 미완료. 보안문제 전무/스토어승인 가능으로 단정 금지.
- CLAUDE.md/GEMINI.md→AGENTS.md 링크 유지. Git commit/reset/clean/force-push 수행하지 않음.


### Codex 사용자 UI 수정 반영 (2026-11-28, Calc T/M 스위치)
- 사용자 최신 요청: **상단 제목만 A/C Time**, 별도 Time/Multi 행 삭제하고 Calc. 옆 T/M 스위치. 기기 앱 이름/승인 아이콘은 AircraftTime 유지. 필수 로그인도 유지.
- app.jsx: 모드 상태 App으로 이동/기존저장키 유지; Calc 탭과 분리된 작은 role=switch 버튼(중첩button 없음). CalcButton/CALC_KEY/CALC_DISPLAY_STYLE를 Time과 Multi가 공유. 헤더짧은명칭 글자크기20~24px.
- src/time-calculator.jsx: Multi와 동일 색상·폰트·굵기·테두리·누름 효과. Time 4열5행, 넓은AC/Backspace/0; ± 및 설명/예시 제거. 기존순수계산함수·분환산·음수결과 유지. 실제진행수식/값은 표시.
- index.html: 독립모드행 CSS 제거/탭내스위치 CSS; Time 표시창·키패드 공유스타일 적용. support/guide 위치설명 갱신.
- 검증: verify75/75, Chromium/WebKit 4화면×2모드16조합 PASS (스타일7종일치/제목잘림/독립행·±·예시부재/계산/모드왕복·저장/오프라인). 캐시 설치전 offline 전환으로 초기harness 실패가 있었고 serviceWorker.ready/controller 대기 후 최종통과. 모의세션이며 실OAuth 증거 아님.
- sync + iOS signed Debug + Android lintRelease/bundleRelease/assembleDebug 성공. 실제iPhone Wi-Fi 최종설치 및 시스템launch 성공. 화면/터치 직접관찰 아님. APK/AAB/iOS app.js 동일성 확인. 원본루트 변경4소스와 /tmp 검증소스 동일/생성dist/nativepublic 갱신.
- 운영 actime production/main **9778792f** 배포. 8개원격파일 원본일치. 최신증거/스크린샷/소스해시/새APK·unsignedAAB: `release/calc-ui-20261128/REVIEW.md` 및 같은 폴더. 이전 release/review-20261128는 이전 UI 이력.
- 기기 개발서명만료/Apple·Google 계정·실기기 오프라인/스토어심사 조건은 이전 기록과 별개이며 새로 해결했다고 주장하지 않음. AGENTS 마스터/CLAUDE·GEMINI링크 보존. commit/reset/데이터초기화 없음.


### Codex Calc 내부 알약 선택기·초기 회색 (2026-11-28)
- 사용자 최신요청으로 T/M 스위치는 제거. **탭 이름 Calc**, 계산 표시창 왼쪽 위에 작은 **Time Only / Regular** 알약 선택기, **History 시계는 바로 아래**. 기존 외부선택행은 복원하지 않음. 상단 A/C Time/기기AircraftTime/필수 로그인/승인아이콘 유지.
- app.jsx/src/time-calculator.jsx: History 오버레이를 두 모드에서 공유. Time Only의 = 결과를 기존 maintToolCalcHistory에 저장(kind calc). 기존저장키/기록/정비주기 보존. mode선택은 aircraftTimeCalcMode(time/multi) 그대로. Guide/Support 현재 위치와 두모드History 설명 갱신.
- Time Only 초기(입력비어있음/total null/result null) 0:00만 #C4C9D1. 실제입력0·결과0은 정상색, AC/전체삭제 초기화시 회색. 음수결과 빨간색 유지.
- verify75/75, Chromium/WebKit 4화면×2모드16조합 PASS: 알약/History 좌표, 초기·입력·AC 색상, Time History 저장·열기/닫기, 130+45=2:15, 스타일일치, 모드왕복·선택저장, 캐시설치후 오프라인reload. 모의세션/실계정·실기기 오프라인 검증 아님.
- sync/iOS signed Debug/Android lintRelease bundleRelease assembleDebug 성공. 최신 APK/AAB/iOS 번들app.js 동등성 확인. /tmp 검증4소스와 원본루트동등성/생성dist/public 갱신.
- 실제iPhone Wi-Fi 최신업데이트 설치 성공. **최종시스템launch는 Locked 오류**로 차단. 최종화면을 확인했다고 하지 말 것. 이전release의 launch성공과 혼동금지. 사용자가 잠금해제후 앱을 직접 열 수 있음. 삭제/초기화 안 함.
- 운영Pages actime production/main **0414ebec** 배포, 주요8파일 원본일치. 최신기록/초기회색스크린샷/새APK·unsignedAAB: `release/calc-pill-20261128/REVIEW.md` 및 동일폴더.
- AGENTS 마스터/CLAUDE·GEMINI링크 보존. Git commit/reset/clean 없음. 개발서명만료/스토어계정/실계정 OAuth 등 외부조건 해결로 표시하지 않음.


### Codex Time/Regular 우측·키패드 높이 일치 (2026-11-28)
- 사용자 최신결정: 표시창 **왼쪽 위 History**, **오른쪽 위 Time / Regular** 알약을 같은줄에 배치. 이전 Time Only 명칭과 아래History 배치는 이력으로 남기고 현재UI에 적용하지 않음. Calc/A/C Time/기기AircraftTime 유지.
- app.jsx에 공유 displayToolbar, src/time-calculator.jsx도 같은 toolbar 사용. 기존Time/Regular History/선택저장/초기회색0:00/색상·글꼴 유지. Guide/Support 명칭·위치 갱신.
- index.html 키패드 공통 전체높이=Regular6행높이+5간격으로 설정; Regular6행/Time5행 fr배분. **Time키패드를 위로 늘려 Regular와 시작위치·전체높이 일치**. Time각행은 더 높음. 기존 정비계산 코어/저장키/필수로그인 보존.
- verify75/75, Chromium/WebKit 4화면×2모드16조합 PASS. 키패드 전체높이·상단위치1px이내일치, toolbar좌우·수직정렬, 버튼경계/스타일/계산/History/회색/모드선택저장/오프라인 검사. 모의세션이며 실기기비행기모드·실계정 검증 아님.
- sync + iOS signedDebug + Android lintRelease bundleRelease assembleDebug 성공. 실제iPhone Wi-Fi 최종업데이트 설치 및 **시스템launch 성공** (이전calc-pill의Locked기록과 구분). 최종화면/터치 직접관찰 아님.
- 운영 actime production/main **5cea40f6** 배포, 주요8파일 원본일치. 최신증거/초기화면PNG/소스해시/새APK·unsignedAAB: `release/calc-toolbar-20261128/REVIEW.md`. APK/AAB/iOS app.js 동등성 확인. 원본생성dist/nativepublic/app.js 갱신.
- 원본4소스와 /tmp 검증소스 동일. Git 기존변경/AGENTS 마스터/CLAUDE·GEMINI링크 보존. commit/reset/clean/데이터초기화 없음. 개발서명만료·스토어외부게이트는 해결로 표시하지 않음.


### Codex Time/Regular 둥근사각형 (2026-11-28)
- 사용자 요청: 캡슐형을 다른 작은 박스와 어울리는 둥근사각형으로. **외곽R8px/내부선택버튼R6px** 적용(index.html 두 CSS 선언). 우측Time/Regular·좌측History/키패드전체높이·초기회색/계산·로그인 유지.
- verify75/75; Chromium/WebKit 390×844×2모드4조합 PASS, 실제computed radius8/6px 확인. 모의세션. 큰 범위 재검사 대신 이번 CSS 관련 좁은검사 수행.
- sync/iOS signedDebug/Android lintRelease bundleRelease assembleDebug 성공. APK/AAB/iOS app.js 및 **index.html 동등성** 확인. 실제iPhone Wi-Fi 최종설치/시스템launch 성공. 직접화면/터치검증 아님.
- 운영actime production/main **e7134db9** 배포, 8원격파일원본일치. 원본생성dist/nativepublic/app.js 반영, index.html 소스동등성. 최신증거/스크린샷/새APK·unsignedAAB `release/calc-radius-20261128/REVIEW.md`.
- AGENTS/CLAUDE/GEMINI 링크·기존Git작업 보존. commit/reset/초기화 없음. 서명만료·스토어외부게이트 이전기록 유지.


### Claude Code 코드 검토 (2026-11-28, 수정 없음)
- 사용자 요청: 최근 Codex 작업(Calc Time/Regular 모드, 표시창 툴바, 둥근사각형 알약) 검토. **소스/리소스/문서 코드 변경은 하지 않았고** 이 핸드오프 항목만 추가했다. Git commit/reset/clean/force-push 없음. `CLAUDE.md`/`GEMINI.md` 심볼릭 링크 보존.
- **작업 루트에서 `pnpm run verify`가 완료되지 않음 (환경 문제, 재현됨)**: `~/Desktop`가 iCloud Drive FileProvider로 동기화(`FXDetachedDesktopProviderID = com.apple.CloudDocs.iCloudDriveFileProvider`)되어 `node_modules` 읽기가 0% CPU로 블록된다. 측정: `node_modules` 하위 100개 파일 `wc -c`가 60초 내 미완료(동일 작업 `/tmp`에서 25ms), esbuild로 `react` 단독 번들 15.4초, `jspdf`·`@phosphor-icons/react`·`@supabase/supabase-js` 단독 번들 25초 초과 미완, `import('jspdf')` 200초 미완, `pnpm run build`(app.jsx 번들) 240초 미완.
  - 결과로 `node --test tests/*.test.js`는 **57 pass / 0 fail / 3 cancelled**(`tests/pdf.test.js`, `tests/no-login.test.js`, `tests/bugfix-20261118.test.js` — 모두 `src/app-services.js` → `jspdf` import에서 블록). 이전 Codex가 보고한 75/75는 `/tmp/aircrafttime-release-20261128` 복사본 결과이며 **작업 트리 자체는 제자리에서 검증된 적이 없다**.
  - 권장: 저장소를 iCloud 비동기화 경로(예: `~/dev/`)로 이동하거나 최소한 `node_modules`를 iCloud 밖으로 심볼릭 링크. (사용자 결정 사항이므로 이번에 이동하지 않았다.)
- **검토에서 확인한 코드 지적 사항(미수정)**:
  1. 터치 타겟: `index.html`의 `.calc-mode-pill button` `min-height:24px`, `app.jsx` History 버튼 ≈26px. 계산 키패드는 `minmax(44px,…)`/`max(44px,…)`로 44px를 지키는데 이 두 컨트롤만 예외.
  2. 온보딩 스포트라이트 타겟 중복: `data-tour="calc-units"`가 모드 알약(`app.jsx:1389`)과 Regular 키패드 단위 키 5개(`app.jsx:1616~1628`)에 동시에 존재. `measureTourTarget`이 전체 rect 합집합을 쓰므로 Regular 모드에서 표시창+키패드 상단까지 하이라이트된다. 배지 문구도 `Calc · Unit Keys`인데 설명은 Time/Regular 알약 내용.
  3. 탭 전환 시 상태 소실: `app.jsx:2741`의 `key={`${tab}-${animKey}`}` + 조건부 렌더로 `AcTimeTab`/`MelTab`이 언마운트된다. Calc 입력 중(`130 +`)에 MEL을 보고 돌아오면 입력과 MEL 카테고리 선택이 초기화된다.
  4. 죽은 코드: `timeCalcReducer`의 `{type:'sign'}` 분기와 `sign` 상태가 UI에서 전혀 디스패치되지 않음(테스트만 호출). `lib/core.js`의 `fmtHMShort`≡`fmtHMStr`, `fmtLength`≡`fmtUnitValue` 완전 중복, `lengthValueFromBase`≡`lengthValueFromBaseDim(b,u,1)` 중복 — 파일 주석이 경고한 "한쪽만 고치는" 위험 패턴.
  5. 사소: 연산자 입력 후(`total!==null`, 입력 비어있음) Time 표시창 `0:00`이 회색이 아니라 검정. `TimeCalculator`의 `'Invalid input'` 분기는 입력이 항상 숫자라 도달 불가.
- 정비 주기(A/B/C/D/MOI 240일), 승인 아이콘, 앱 이름 AircraftTime, 필수 Google/Apple 로그인, 저장 키는 모두 변경하지 않았고 계산 코어(`calcDuePair` DST 처리, `computeTokens`, `parseHHMM`/`timeCalcReducer` 연쇄·음수·자리올림)에서는 계산 오류를 찾지 못했다.


### Claude Code 터치 타겟 44px + 온보딩 스포트라이트 타겟 수정 (2026-11-28)
- 사용자 요청으로 앞선 검토의 1·2번 항목만 수정. 계산 로직·정비 주기·앱 이름·승인 아이콘·필수 Google/Apple 로그인·저장 키는 건드리지 않았다. Git commit/reset/clean 없음. `CLAUDE.md`/`GEMINI.md` 심볼릭 링크 보존.
- **변경 소스 2개**:
  - [index.html](index.html): `.calc-display-toolbar`에 `min-height:48px`, `.calc-mode-pill button`을 `padding:4px 10px;min-height:24px` → `padding:0 12px;min-height:44px`로 변경. 알약 외곽(`padding:2px`)·radius 8/6px·색상·글자 크기는 그대로.
  - [app.jsx](app.jsx): History 버튼 인라인 스타일을 `padding:"2px 4px"` → `padding:0, justifyContent:"flex-start", minWidth:44, minHeight:44`. Regular 키패드 단위 키 5개(`↺`/`inch`/`ft`/`hour`/`min`)의 `tourId="calc-units"` 제거 → 스포트라이트 타겟이 모드 알약 1개로 고정. 사용하지 않게 된 `CalcButton`의 `tourId` prop과 `data-tour={tourId}` 줄 삭제. `GUIDE_STEPS`의 배지 문구 `Calc · Unit Keys` → `Calc · Mode & History`.
- **검증 (모두 `/tmp/aircrafttime-release-20261128` 복사본에서 실행 — 작업 루트는 iCloud 때문에 빌드/테스트가 끝나지 않음)**:
  - `pnpm run build` **2.3초**, `pnpm test` **75/75 pass / 0 fail / 0 cancelled** (0.54초).
  - Playwright 집중 감사 `release/touch-tooltip-20261128/audit.mjs`: Chromium+WebKit × `320×568`/`390×844`/`430×932` × Time/Regular = **12조합 PASS**. 검사 항목: 툴바 버튼 3개 모두 ≥44×44 (`Open history` 44×44, `Time` 51.4×44, `Regular` 67×44, 툴바 행 48px), `[data-tour="calc-units"]` 노드 수 **정확히 1개**(`calc-mode-pill`), 키패드 키 44px 하한 및 화면 밖 이탈 없음, `130 + 45 = 2:15` 및 History 기록(`1:30 + 0:45`), 툴바가 표시창 카드 안에 유지되고 History가 알약 왼쪽, pageErrors 0건. 증거: `release/touch-tooltip-20261128/result.json`, `chromium-390-toolbar.png`, `webkit-390-toolbar.png`. **모의 OAuth 세션이며 실계정·실기기 증거가 아니다.**
  - 생성물 반영: `/tmp` 빌드의 `app.js`, `dist/app.js`, `dist/index.html`, `dist/sw.js`를 작업 루트에 복사하고 `ios/App/App/public/`·`android/app/src/main/assets/public/`의 `app.js`/`index.html`/`sw.js`도 동일 바이트로 미러링(10개 파일 sha256 일치 확인). **`pnpm run sync`(cap sync)·iOS/Android 빌드·실기기 설치·Cloudflare Pages 배포는 수행하지 않았다.** 운영 웹과 설치된 앱에는 아직 이 변경이 반영되어 있지 않다.
- **추가로 발견한 미해결 문제 — iCloud 충돌 중복 파일 1,057개**: `node_modules` 제외 저장소 전역에 `app 2.js`, `index 2.html`, `sw 2.js`, `config 2.js`, `_headers 2`, `ios/App/App/config 2.xml`, `android/capacitor-cordova-android-plugins/build 2.gradle` 등 iCloud 동기화 충돌 사본이 1,057개 존재하며 **원본과 해시가 다른 낡은 사본**이다(`dist/app.js` `98700cb2…` vs `dist/app 2.js` `019532…`). `dist/`는 Cloudflare Pages publish 디렉터리이자 Capacitor `webDir`이므로 이 사본들이 웹에 배포되고 양쪽 네이티브 번들로 복사된다(앞서 Codex가 격리한 `config 2.xml`·`values-bn 2.json` Android 빌드 중단과 같은 원인). **삭제는 사용자 확인이 필요해 이번에 하지 않았다.**


### Claude Code iCloud 충돌 중복 파일 1,220개 격리 + 재발 방지 테스트 (2026-11-28)
- 사용자 요청으로 iCloud Drive 충돌 사본을 정리. **삭제가 아니라 `release/icloud-duplicates-20261128/tree/` 아래에 원래 상대 경로를 유지한 채 이동(격리)했다.** 되돌리려면 같은 경로로 다시 옮기면 되고, 불필요하다고 판단되면 그 폴더만 통째로 지우면 된다. 원본 파일은 하나도 건드리지 않았다.
- **격리한 1,220개 (이동 전 `git ls-files` 확인 결과 추적 중인 파일 0개 — 저장소 내용 변화 없음, 모두 생성 디렉터리)**:
  - **배포에 실려 나가던 49개**: `dist/` 11개, `ios/App/App/public/` 13개, `android/app/src/main/assets/public/` 13개, `ios/App/App/config 2.xml`·`config 3.xml`·`config 4.xml`, `ios/capacitor-cordova-ios-plugins/` 3개, `android/capacitor-cordova-android-plugins/` 5개, `release/web-audit-20261115/verify 2.log`. `dist/`는 Cloudflare Pages publish 디렉터리이자 Capacitor `webDir`이라 이들이 운영 웹과 양쪽 네이티브 번들로 그대로 복사되고 있었다.
  - **Gradle 빌드 산출물 1,129개**: `android/app/build/intermediates/` 하위(`.gitignore` 대상). 앞서 Android 빌드를 멈춰 세웠던 `values-bn 2.json`과 같은 부류이며 다음 Gradle 빌드에서 재생성된다. 증분 빌드 캐시가 일부 무효화될 수 있다.
  - **옛 증거 폴더의 중첩 node_modules 42개**: `release/web-audit-20261115/node_modules/` 하위 `.bin` 심볼릭 링크 사본.
  - 이동 전 1,220개 전부 대응하는 **원본 파일이 실제로 존재함을 확인**했고, 원본이 없거나 패턴이 애매한 파일은 0개였다.
- **남겨 둔 3개 (의도적 아카이브이므로 건드리지 않음)**: `release/no-login-20261116/generated-duplicates/` 2개, `release/review-20261128/archived-cloud-conflict/config 2.xml`.
- **재발 방지 테스트 추가** — [tests/static.test.js](tests/static.test.js): `no iCloud conflict copies reach the publish directory or the native bundles`. `dist/`, `ios/App/App/public/`, `android/app/src/main/assets/public/`에 `/ \d+(\.|$)/` 패턴 파일이 있으면 실패한다. 기존 자산 검사는 "빠진 파일"만 봐서 여분 사본을 못 잡았다. 음성 대조 확인: `dist/boot 9.js`를 심으면 실패하고 지우면 통과.
- **검증**: 작업 루트에서 jspdf를 import하지 않는 10개 테스트 파일 **57/57 통과(0.29초)**, `/tmp/aircrafttime-release-20261128` 복사본 전체 **76/76 통과**. 정리 후 `dist/` 11개·양쪽 네이티브 `public/` 13개씩으로 정상화되고, 배포 자산 12개의 sha256이 검증된 `/tmp` 빌드와 **전부 일치**함을 재확인했다. `ios/App/App/`에는 `config.xml` 하나만 남았다.
- **근본 원인은 그대로다**: `~/Desktop`가 iCloud Drive 동기화 대상인 한 충돌 사본은 다시 쌓이고 `node_modules` 읽기 정지(빌드·테스트 미완료)도 계속된다. 저장소를 iCloud 비동기화 경로로 옮기는 것이 실제 해결책이며, 이번에도 이동은 하지 않았다.
- `pnpm run sync`(cap sync)·iOS/Android 빌드·실기기 설치·Cloudflare Pages 배포는 이번에도 수행하지 않았다. Git commit/reset/clean/force-push 없음. `CLAUDE.md`/`GEMINI.md` 심볼릭 링크 보존.


### Claude Code 저장소 iCloud 밖으로 이동 (2026-11-28)
- 사용자 승인으로 작업 루트를 iCloud Drive 동기화 대상인 `~/Desktop` 밖으로 옮겼다. **새 작업 루트: `/Users/parksunghyun/dev/AircraftTime`.** 이 파일 상단의 자동 이어하기 규칙·검증 명령·작업 루트 경로 4곳도 모두 새 경로로 갱신했다.
- **옛 경로는 그대로 쓸 수 있다**: `/Users/parksunghyun/Desktop/AI/Maint Timer App` → 새 경로 심볼릭 링크를 남겼다(기존 `AAR Dispatch` 처리와 같은 방식). `~/Desktop/AI/WORK/Maint Timer App/`의 `AGENTS.md`·`CLAUDE.md`·`GEMINI.md` 링크 3개는 새 경로를 직접 가리키도록 다시 걸었다. 저장소 내부 `CLAUDE.md -> AGENTS.md`, `GEMINI.md -> AGENTS.md` 상대 링크는 그대로다.
- **이동 방법 (삭제 없음)**: 1.3GB 전체를 한 번에 옮기려 했더니 iCloud가 파일을 내려받느라 `rename`에서 58분 동안 `downloading:0.0%`로 멈춰 진전이 없었다(원자적 호출이라 중간 상태는 없었고 안전하게 중단). 그래서 **다시 만들 수 있는 대용량 3개를 iCloud 안에서 먼저 분리**했다 — 같은 도메인 내 rename이라 각각 0.006초 이하:
  - `/Users/parksunghyun/Desktop/AI/AircraftTime-leftovers/build` (881M, Xcode iOS 기기 빌드 산출물, `.gitignore` 대상)
  - `.../AircraftTime-leftovers/node_modules` (531M, 이동 후 새 경로에서 재설치했으므로 **이미 불필요**)
  - `.../AircraftTime-leftovers/release-web-audit-20261115-node_modules` (422M, 2026-11-15 증거 폴더에 딸려 있던 의존성)
  남은 515MB(대부분 `.git` 349M + `release/` 증거 + 소스)를 7분 37초 만에 이동 완료. **이 leftovers 폴더는 전부 `.gitignore` 대상이고 재생성 가능하므로 사용자가 원할 때 통째로 지우면 된다. 아무것도 삭제하지 않았다.**
- **효과 (실측)**:
  - `.git` 파일 200개 읽기 **0.70초** (이동 전: `node_modules` 100개 파일이 60초 안에 미완료)
  - `pnpm install --frozen-lockfile` **3.2초** (store는 `~/Library/pnpm/store/v11`, iCloud 밖)
  - **`pnpm run verify` 2.9초, 76/76 pass / 0 fail / 0 cancelled** — 작업 루트 제자리에서 전체 게이트가 통과한 첫 기록이다. 더 이상 `/tmp` 복사본에서 검증할 필요가 없다.
- **무결성 확인**: 새 경로에서 재빌드한 `app.js` 해시(`1adf5972f7ee`)가 이동 전 네이티브 `public/`에 미러링해 둔 번들과 **일치** — 바이트 드리프트 없음. 브랜치 `ios27`, `git status --short` 137건으로 이동 전과 동일하며 이번 세션 변경 4개(`app.jsx`, `index.html`, `tests/static.test.js`, `AGENTS.md`)도 그대로다.
- Xcode DerivedData·Gradle 캐시는 옛 절대 경로를 담고 있어 다음 네이티브 빌드는 평소보다 오래 걸릴 수 있다. `pnpm run sync`(cap sync)·iOS/Android 빌드·실기기 설치·Cloudflare Pages 배포는 이번에도 수행하지 않았다. Git commit/reset/clean/force-push 없음.

- **leftovers 삭제 완료 (2026-11-28, 사용자 승인)**: 위 `~/Desktop/AI/AircraftTime-leftovers/` 1.8GB를 영구 삭제했다(iCloud Drive이므로 다른 기기에서도 사라진다). 삭제 전 폴더 내용이 예상한 3개 디렉터리뿐임을 확인했다. 다만 `build/Maint-Tool-iPhone15Pro-Latest.ipa`(574KB, **2026-07-31** 구형 `Maint Tool` 코드 기준 빌드)는 현재 소스로 재생성할 수 없는 바이너리라 삭제하지 않고 `release/archived-old-ios-build/Maint-Tool-iPhone15Pro-Latest-20260731.ipa`로 보존했다(sha256 `e3ac8ab8cbac…` 동일 확인). 나머지(`build/ios-device` 881M, `node_modules` 531M, `release-web-audit-20261115-node_modules` 422M)는 모두 재생성 가능한 산출물이었다.
- 삭제 후 `pnpm run verify` **76/76 재통과**, 옛 경로 심볼릭 링크·브랜치 `ios27`·`git status --short` 137건 모두 이상 없음.


### Claude Code 터치·툴팁 수정 운영 반영 (2026-11-29)
- 사용자 요청으로 2026-11-28 터치 타겟 44px·온보딩 스포트라이트 수정을 배포. 소스 변경 없음.
- `pnpm run verify` **76/76** (작업 루트 제자리), `pnpm exec cap sync` 성공. `dist/`·iOS·Android `public/app.js` 해시 `1adf5972f7ee` 일치. 로그: `release/touch-tooltip-20261128/verify.log`, `sync.log`.
- **운영 웹 배포 완료**: Cloudflare Pages `actime` production/main **`c8c7be87`** (`https://actime.autotrade-stock.com`). 원격 8개 파일(app/index/boot/sw/config/manifest/privacy/support) sha256이 로컬 `dist/`와 **8/8 일치**. 로그 `release/touch-tooltip-20261128/deploy.log`.
- **iOS signed Debug 빌드 성공**(`ios-build.log`, CFBundleDisplayName `AircraftTime`, 번들 app.js `1adf5972f7ee`). 빌드 위치는 세션 스크래치패드라 재부팅 시 사라질 수 있다.
- **iPhone 설치 미완료**: `SH iPhone 15 Pro`(`00008130-000968D41021401C`)가 `devicectl`에서 `unavailable`(잠김/다른 네트워크/미연결)이라 설치 실패(`iphone-install.log`). 설치된 앱에는 아직 미반영. 개발 프로필 만료 2026-12-05 01:18 KST 기록 유지.
- **GitHub/Codex Cloud 상태**: 원격 `PARKSungHyun11/maint-tool`. 로컬 `ios27`은 `2fd37e2`이고 `origin/claude/github-mobile-project-cleanup-pzbcky`보다 1커밋 뒤(`ae425ab`, 2026-09-17). 2026-11-15 이후 작업(AircraftTime 이름, 필수 로그인, Time 계산기 등)은 **전부 미커밋**(수정 61·삭제 37·신규 38 + `release/` 156MB 미추적, `release/`는 `.gitignore` 대상 아님). Codex Cloud는 GitHub에 푸시된 내용만 보므로 현재는 9월 상태만 보인다. 커밋/푸시는 하지 않았다.
- 2026-11-29 재시도: 사용자 연결 후에도 설치 실패(`CoreDeviceError 4016`). 진단 결과 iPhone은 `paired`·Developer Mode `enabled`지만 `tunnelState: unavailable`, transport 없음, USB에도 iPhone 미검출(1분간 6회 확인). Mac은 Wi-Fi(en0)에 연결되지 않은 상태라 무선 연결도 불가. 데이터 지원 USB 케이블 연결 + 잠금 해제 + "이 컴퓨터 신뢰" 또는 Mac을 iPhone과 같은 Wi-Fi에 연결해야 설치 가능.
- 2026-11-29 2차 재시도: 사용자가 같은 Wi-Fi·잠금 해제 확인. Mac `en0` IP `172.20.6.237`(게이트웨이 `172.20.0.1`)로 Wi-Fi 연결 확인됐으나 CoreDevice `tunnelState: unavailable` 지속(8회/약 1분), 설치 다시 `CoreDeviceError 4016`. 이 네트워크에서 기기 간 탐색이 막혀 있을 가능성(클라이언트 격리 등) — 확정은 못 함. USB 케이블 연결로 설치하는 것이 남은 방법. 빌드는 세션 스크래치패드 `ios-device/.../App.app`(app.js `1adf5972f7ee`).


### Antigravity App Store 출시 준비 패키지 & iOS 규정 보완 (2026-12-01 17:50 KST)
- **작업 루트**: `/Users/parksunghyun/dev/AircraftTime` (현재 브랜치 `ios27`, `CLAUDE.md`/`GEMINI.md` → `AGENTS.md` 링크 보존)
- **iOS 번들/매니페스트 보완 (`ios/App/App/Info.plist`, `ios/App/App/PrivacyInfo.xcprivacy`, `tests/ios-release.test.js`)**:
  - `Info.plist`에 `<key>ITSAppUsesNonExemptEncryption</key><false/>` 추가 및 `tests/ios-release.test.js` 검증 추가(`plutil -lint` OK).
  - `PrivacyInfo.xcprivacy`의 `NSPrivacyCollectedDataTypes`에 인증용 `NSPrivacyCollectedDataTypeEmailAddress` · `NSPrivacyCollectedDataTypeUserID`(`AppFunctionality`, `Linked: true`, `Tracking: false`) 선언 추가.
- **최신 `AircraftTime` 스토어 메타데이터 & 스크린샷 25장 재생성 (`release/appstore-ready-20261201/`)**:
  - `STORE_METADATA.md`: `AircraftTime`(`A/C Time`) 기준 영문/한국어 등록 문구, `Time / Regular` 모드 포함 심사자 안내서, App Privacy/Data Safety 답변표, Age Rating(`4+`), Export Compliance(`false`) 최신화.
  - `capture-screenshots.mjs` + `screenshots/`(25장): `Time` 2:15, `Regular` 4hour 15min, `MEL`, `NEF·MOI`, `Fuel` 화면을 `1320×2868`, `1284×2778`, `2064×2752`, `1080×1920`, `1200×1920` 불투명 RGB(`hasAlpha: no`)로 생성·시각 검수 완료(모의 세션 기반).
- **검증 및 아카이브 결과**:
  - `pnpm run verify`: **76/76 통과**, `pnpm audit --prod`: **취약점 0건**, `cap sync` 완료.
  - iOS Release 무서명 아카이브 생성 및 내부 plist/PrivacyInfo 검증 완료: `/Users/parksunghyun/Library/Developer/Xcode/Archives/2026-12-01/AircraftTime preflight 2026-12-01.xcarchive`
  - 라이브 지원 URL(`https://actime.autotrade-stock.com/privacy`, `/support`) HTTP `200 OK` 및 `AircraftTime` 제목 확인.
  - 증거/해시: `release/appstore-ready-20261201/REVIEW.md`, `SHA256.json`, `ios-archive.log`.
- **남은 외부/정책 출시 차단 사항 (미해결)**:
  1. `nfhpcsadecvmrlfhjaex.supabase.co/auth/v1/settings` 상 `external.apple: false` → App Store 지침 4.8 충족을 위해 Apple Developer 유료 가입 후 Sign in with Apple(Services ID + `.p8` + JWT Secret) 활성화 필수.
  2. Mac 키체인에 `Apple Development`만 존재(`Apple Distribution`·App Store 프로비저닝 프로파일 부재) → 유료 Apple Developer Program 가입 후 배포 서명/App Store Connect 업로드 필요.
  3. Google Cloud OAuth `Testing` 제한 시 심사자 로그인 불가(Publish 또는 테스터 처리 필요) 및 오프라인 유틸리티의 필수 로그인 정책(5.1.1(v) 심사 질문 가능성).


### Antigravity 로그인 완전 제거 · 이메일 일원화(`msha9163@gmail.com`) · Team ID 자동 배포 스크립트 완비 (2026-12-01 22:20 KST)
- **사용자 명시 결정 반영**:
  1. **로그인 기능 완전 제거**: `AuthGateScreen`, `AccountPanel`, `OAuthProviderButtons`, `@supabase/supabase-js`, `@capacitor/browser`, 네이티브 OAuth URL 스킴(`login-callback`), `AuthHttpPlugin`/`AuthKeychainPlugin` 제거. 앱 실행 즉시 `Calc`(`Time` 모드) 진입, 첫 실행 시 7단계 영문 스포트라이트 튜토리얼(`shouldTriggerFirstLaunchOnboarding`, `maintTimerOnboardingV1`, 전 단계 `Skip` 가능) 1회 제공, `≡` 메뉴는 `Quick guide` + `Support & Legal`(`Support`, `Privacy policy`, `Feedback`)만 유지. 기존 로컬 저장 키 전부 보존.
  2. **연락처 이메일 일원화**: `app.jsx`, `config.js`, `config.example.js`, `privacy.html`, `support.html`, `STORE_METADATA.md`의 모든 지원/개인정보/피드백 이메일을 **`msha9163@gmail.com`** 으로 통일.
  3. **iOS 개인정보 매니페스트(`Data Not Collected`) 및 Team ID 1줄 배포 스크립트 완비**: `ios/App/App/PrivacyInfo.xcprivacy`의 `NSPrivacyCollectedDataTypes`를 `<array/>`로 갱신, `scripts/release-ios.mjs` + `ios/App/ExportOptions-AppStore.plist` + `package.json` (`release:ios`, `release:ios:preflight`) 추가. 추후 유료 Apple 개발자 계정 가입 후 `pnpm run release:ios -- --team-id YOURTEAMID --save-team` (또는 `--upload`) 실행만으로 서명·아카이브·IPA 추출/업로드 자동 완료.
  4. **MEL·NEF 문서 기산일 검토 완료**: 사용자 첨부 `AAR A330/A340 FLEET MEL`(`MP-02 P 4~5/6`, `MI-00-05 P 1/2`, `MI-00-07 P 2/6`)에서 Category A/B/C/D 모든 달력일 항목이 **결함 기록 당일 제외(`excluding the day of discovery`, 익일 00:01 기산 ~ 만료일 23:59)** 임을 확인하여 현재 `lib/core.js` `calcDuePair` 계산식과 일치함을 검증(단, `MEB643 NEF LIST` 자체에는 당일 포함/제외 문구가 없고 상위 `MEB624 Defer Procedure` / `MPPM 6.3.4`에 위임되어 있음). 정비 주기 숫자 변경 없음.
- **검증 및 배포 완료 증거**:
  - `pnpm run verify`: **75/75 통과**, `pnpm audit --prod`: **취약점 0건**, `pnpm run sync` 완료.
  - 브라우저 무로그인/온보딩/오프라인 감사(`release/appstore-ready-20261201/nologin-audit.mjs`): **PASS** (`nologin-audit-result.json`).
  - iOS 스토어 검증 무서명 Release 아카이브(`pnpm run release:ios:preflight`): **ARCHIVE SUCCEEDED** (`release/ios-appstore/AircraftTime-preflight.xcarchive`).
  - Android `lintRelease bundleRelease assembleDebug`: **BUILD SUCCESSFUL** (`release/appstore-ready-20261201/AircraftTime-unsigned.aab`, `AircraftTime-debug.apk`).
  - 운영 웹(`https://actime.autotrade-stock.com`, Cloudflare Pages `fa66d4f5`): **배포 완료 및 8개 원격 파일 로컬 `dist/` SHA256 100% 일치** (`release/appstore-ready-20261201/deploy.log`).
- **남은 외부 조치**: 유료 Apple Developer Program 가입 후 `pnpm run release:ios -- --team-id YOURTEAMID --save-team --upload`로 서명/업로드(Sign in with Apple 및 5.1.1(v) 리젝 요인 모두 해소됨), Google Play Console 가입 후 AAB 서명/업로드. `CLAUDE.md`/`GEMINI.md` 심볼릭 링크 보존, Git commit/reset/clean 없음.


### Claude Code UI 정리 (2026-12-02)
- **사용자 결정 (상단 Rules 6·7보다 우선)**: Quick guide는 첫 실행 때만 자동 표시한다. 사이드 메뉴의 `Quick guide` 항목은 제거했고 다시 만들지 않는다. 사이드 메뉴 항목은 `Support & Legal` 하나다. 메뉴 상·하단 제목은 `A/C Time`(홈 화면 앱 이름은 `AircraftTime` 유지).
- Support & Legal 패널 글씨·행 높이 축소 및 정렬(`.support-panel`), `support.html`·`privacy.html` 글씨 축소와 간결한 영문으로 재작성(개인정보 처리 내용은 동일).
- Calc 툴바: Time/Regular 버튼 보이는 높이 28px(터치 44px은 `::after`), 알약과 History 시계를 표시창 테두리에서 위·옆 8px로 이동.
- 검증: 12-01 알약 축소·제목 변경은 75/75 통과 후 iPhone 설치 성공. 이번 12-02 변경분의 verify·설치는 사용자 실행 대기. 운영 웹 미배포.
- 2026-12-02 01:56 KST: 위 UI 정리본 `pnpm run verify` 75/75, iOS 빌드·iPhone 설치·실행 성공(사용자 실행). 화면 확인 대기. 운영 웹 미배포.
- 2026-12-02 추가: Calc 표시창 여백을 시계 원 좌/상 14px, Regular의 r 우/상 약 14px로 조정(알약 테두리 간격 4px, 버튼 높이 20px·좌우 8px, 터치 44px 유지). verify·설치는 사용자 실행 대기.
- 2026-12-02 02:00 KST: 여백 14px 조정본 verify 75/75, iOS 빌드·iPhone 설치·실행 성공(사용자 실행). 화면 확인 대기. 운영 웹 미배포.
- 2026-12-02 추가: MEL·NEF·MOI의 START DATE→DUE DATE 사이에 단방향 아래 화살표(Fuel과 같은 크기·굵기) 추가, 화살표 위아래 간격 10px. verify·설치는 사용자 실행 대기.
- 2026-12-02 추가: Time/Regular 상자를 표시창 위·오른쪽에서 4px → 8px로 띄움(시계 14px 유지). verify·설치는 사용자 실행 대기.
- 2026-12-02: 화살표·Time/Regular 8px 조정본의 설치 명령을 실행했다고 사용자가 알림(출력 미확인). 화면 확인 대기. 운영 웹 미배포.
- 2026-12-02 02:02 KST: 출력 확인 — 화살표·Time/Regular 8px 조정본 verify 75/75, BUILD-OK, iPhone 설치·실행 성공. 화면 확인 대기. 운영 웹 미배포.
- 2026-12-02 추가: Time/Regular 상자 간격 8px → 10px(위·오른쪽). verify·설치는 사용자 실행 대기.
- 2026-12-02: 10px 조정본 설치 명령을 실행했다고 사용자가 알림(출력 미확인). 운영 웹 미배포.
- 2026-12-02 02:03 KST: 출력 확인 — 10px 조정본 verify 75/75, BUILD-OK, iPhone 설치·실행 성공. 화면 확인 대기. 운영 웹 미배포.
- 2026-12-02 추가: 앱·support·privacy의 검정/거의 검정 글씨·테두리(#000·#111·#1C1C1E·#222)를 `#2B2B2E`로 통일하고 기본 글자색도 지정(승인 아이콘 아트워크는 변경 없음). START DATE의 EDIT/TODAY 버튼을 파란 채움 버튼(30px, 12px)으로 강조. verify·설치는 사용자 실행 대기.
- 2026-12-02: 색상·EDIT 버튼 조정본 설치 명령을 실행했다고 사용자가 알림(출력 미확인). 운영 웹 미배포.
- 2026-12-02 02:05 KST: 출력 확인 — 색상·EDIT 조정본 verify 75/75, BUILD-OK, iPhone 설치·실행 성공. 화면 확인 대기. 운영 웹 미배포.
- 2026-12-02 추가: START DATE EDIT/TODAY 버튼 크기 유지, 색만 파랑 → 회색(TEXT_MUTED, 흰 글씨). verify·설치는 사용자 실행 대기.
- 2026-12-02 02:07 KST: 출력 확인 — EDIT 회색 조정본 verify 75/75, BUILD-OK, iPhone 설치·실행 성공. 화면 확인 대기. 운영 웹 미배포.
- 2026-12-02 추가: EDIT/TODAY 버튼을 처음의 작은 크기(10px, padding 2px 8px, radius 5)로 되돌리고 색만 회색(TEXT_MUTED, 흰 글씨) 유지. verify·설치는 사용자 실행 대기.
- 2026-12-02 02:09 KST: 출력 확인 — EDIT 원래 크기·회색 조정본 verify 75/75, BUILD-OK, iPhone 설치·실행 성공. 화면 확인 대기. 운영 웹 미배포.
- 2026-12-02 추가: MEL·NEF·MOI 공통 START DATE 위 간격 20px → 30px(1.5배). verify·설치는 사용자 실행 대기.
- 2026-12-02 02:13 KST: 출력 확인 — START DATE 위 30px 조정본 verify 75/75, BUILD-OK, iPhone 설치·실행 성공. 화면 확인 대기. 운영 웹 미배포.
- 2026-12-02 추가 (사용자 선택: 샘플 C 타임라인): MEL·NEF·MOI의 START→DUE를 점·선 타임라인(`TimelineRow`)으로 변경, 아래 화살표 제거, START 상자는 흰색 얇은 테두리·회색 제목, DUE 상자는 2px 진한 테두리. MEL A의 +DAYS도 선에 포함. esbuild 구문 확인만 했고 verify·설치·화면 확인은 대기.
- 2026-12-02 02:18 KST: 출력 확인 — 타임라인 디자인 적용본 verify 75/75, BUILD-OK, iPhone 설치·실행 성공. 화면 확인 대기. 운영 웹 미배포.
- 2026-12-02 추가 (사용자 선택: A안): START DATE의 `— TODAY` 글씨와 EDIT 버튼을 Calc와 같은 둥근 선택기 `Today / Select`(오른쪽 정렬)로 교체. Select를 다시 누르면 달력 재열림. esbuild 구문 확인만 했고 verify·설치·화면 확인 대기.
- 2026-12-02 추가: START DATE 선택기 문구를 `TODAY / OTHER`로 변경(사용자 지정). verify·설치는 사용자 실행 대기.
- 2026-12-02 02:22 KST: 출력 확인 — TODAY/OTHER 선택기 적용본 verify 75/75, BUILD-OK, iPhone 설치·실행 성공. 화면 확인 대기. 운영 웹 미배포.
- 2026-12-02 추가: Calc의 Time/Regular도 TIME/REGULAR 대문자로 표시해 TODAY/OTHER와 보이는 글씨 크기를 맞춤(두 선택기는 같은 CSS 클래스라 글씨 11px·버튼 20px·상자 24px 동일). verify·설치는 사용자 실행 대기.
- 2026-12-02 02:23 KST: 출력 확인 — TIME/REGULAR 대문자 적용본 verify 75/75, BUILD-OK, iPhone 설치·실행 성공. 화면 확인 대기. 운영 웹 미배포.

### Antigravity 스토어 제출 전 최종 전수 검토·버그 보완·재빌드·운영 배포 완료 (2026-12-02 05:33 KST)
1. **Claude Code UI 개편 보존 및 잠재 버그/불일치 2건 수정 (`app.jsx`, `tests/no-login.test.js`)**:
   - **`DateInput` (`OTHER` 모드) 현지 시간대 라벨 어긋남 수정**: `START DATE → OTHER`에서 현지 시간대(예: `KST`) 선택 후 헤더 시간대를 다른 지역(예: `JST`, `PT`)으로 변경할 때 `DUE DATE`는 새 시간대로 계산되지만 `START DATE` 배지가 `🇯🇵 KST`처럼 구형 문자열을 표시하고 달력 재오픈 시 시간대 선택 강조가 풀리던 버그를 수정(`isUtcCustom` / `isUtcInput` + 동적 `localTzLabel` 동기화).
   - **첫 실행 7단계 퀵 가이드(`GUIDE_STEPS`) 문구 정합화**: `SideMenu`에서 `Quick guide`가 제거된 확정 설계에 맞춰, Step 7 제목/배지의 구형 `"Quick Guide & Support"` 문구를 `"Support & Legal"`(`Menu · Support & Legal`)로 정합화하고 Step 3 영문 문장을 다듬음.
2. **전 플랫폼 동기화·스토어 사전 검증 빌드·25종 스크린샷 재생성·운영 웹 배포 완료**:
   - `pnpm run verify`: **75/75 통과** (`pnpm audit --prod`: **취약점 0건**).
   - 헤드리스 브라우저 감사 (`release/appstore-ready-20261201/nologin-audit.mjs`): 무로그인 진입, 첫 실행 가이드 및 Skip 유지, 컴팩트 알약 `::after` 44px 터치 영역, `OTHER` 현지 시간대 동기화, 오프라인 실행, 외부 요청 0건·오류 0건 **전 항목 PASS** (`nologin-audit-result.json`).
   - 최신 UI 기준 5종 해상도 불투명 RGB 스크린샷 **25장 재생성** (`hasAlpha: no` 전수 확인): `release/appstore-ready-20261201/screenshots/`.
   - 스토어 제출 문서 최신화: `release/appstore-ready-20261201/STORE_METADATA.md`, `REVIEW.md`, `SHA256.json`.
   - iOS 스토어 검증 Release 아카이브 (`pnpm run release:ios:preflight`, `-validate-for-store`): **ARCHIVE SUCCEEDED** (`release/ios-appstore/AircraftTime-preflight.xcarchive`).
   - Android Release Lint / AAB / Debug APK: **0 errors (11 warnings), BUILD SUCCESSFUL** (`release/appstore-ready-20261201/AircraftTime-unsigned.aab`, `AircraftTime-debug.apk`).
   - Cloudflare Pages 운영 웹(`https://e53ef677.actime.pages.dev` → `https://actime.autotrade-stock.com`) 배포 완료: `dist/` ↔ `ios/` ↔ `android/` ↔ 운영 웹 8개 핵심 에셋 **SHA256 8/8 100% 일치** (`app.js`: `377cfbe6e4c899b786bf0bac1c82d70d57debcc257011bd7a9d6c8103316c704`).
3. **남은 단계**: 유료 Apple Developer Program 가입 후 `pnpm run release:ios -- --team-id YOURTEAMID --save-team --upload` 실행 및 Google Play Console 업로드 키스토어 서명·제출만 남아 있음.

### Antigravity 사이드바 Sample 3 (계산 탭 이동 + 하단 지원 1뎁스 분리형) 개편·검증·운영 배포 완료 (2026-12-03 05:36 KST)
1. **사용자 선택 Sample 3 사이드바 구현 (`app.jsx`, `index.html`)**:
   - 기존 2단계 접힘(`Support & Legal >` 서브화면 이동)과 넓은 빈 공간을 제거하고, 슬림 화이트 드로어(`min(82vw, 296px)`) 상단에 **`CALCULATORS` 4개 탭 전환 리스트**(`Calc · TIME · UNIT`, `MEL · Cat A–D`, `{moiLabel} · {moiDays}d` 사용자 커스텀 이름·일수 실시간 반영, `Fuel Density · g/cm³ · lbs/gal`, 활성 탭 `#2B2B2E` 채움 강조)와 하단 고정 영역(`#F8F9FB`)에 **`SUPPORT & LEGAL` 1뎁스 바로가기**(`Support`, `Privacy policy`, `Feedback` + `A/C Time · Version 1.0.0`)를 배치. 드로어 좌측 스와이프 닫기 제스처 및 `::after` 44px 닫기 버튼 터치 영역 포함.
2. **검증 및 전 플랫폼 반영 완료**:
   - `pnpm run verify` **75/75 통과**, `nologin-audit.mjs` **PASS**, iOS `-validate-for-store` Release 아카이브(`release/ios-appstore/AircraftTime-preflight.xcarchive`) 및 Android Release AAB/Debug APK 재빌드 완료.
   - Cloudflare Pages(`https://ebcba139.actime.pages.dev` → `https://actime.autotrade-stock.com`) 배포 및 8/8 에셋 SHA256 100% 일치 확인 (`SHA256.json`). 실기기용 `Debug-iphoneos/App.app` 빌드도 완료(`SH iPhone 15 Pro` 미연결 상태라 설치만 기기 연결 시 실행 가능).


### Codex 방어적 보안 점검 및 사이드 메뉴 보완 (2026-12-03)
- 무로그인 구조 및 Sample 3 유지. 메뉴 모달 의미, 배경 inert, 초점 순환/복귀, Esc 및 단일 키보드 닫기 버튼 적용.
- Vite 루프백과 민감 파일 차단, tar/cross-spawn 패치, 구형 백엔드 설정 배포 제거, CSP 프레임/미디어 차단, 저장 정비 일수 타입 검증. 정비 주기 및 저장 키 보존.
- PWA 배포 파일 SHA-256 고정 및 읽기/복구 검증. 부분/비공개/경계 밖 리디렉션/과대 응답 제외. 공개 읽기 점검에서 설정 파일 내용 노출 미확인. 서버·관리자 계정 내부 감사 범위 아님.
- verify 84/84, 전체 pnpm audit 21→0, 브라우저 메뉴/오프라인 통과. 운영 actime **3562fb2f**, 루트와 에셋 11개 일치, 실제 운영 Chromium 오프라인 재기동/175→2:15/Privacy 통과. 최초 엣지 응답 불일치 후 정상 확인.
- iOS unsigned preflight 및 Android lint/AAB 성공(0 errors/11 warnings). 중요 내장 에셋 dist와 일치. 실기기 설치·검증/스토어 제출은 미실시.
- 상세 기록 `release/security-20261203/REVIEW.md` 및 같은 폴더. Git 기존 작업/CLAUDE.md·GEMINI.md 심볼릭 링크 보존.

### Codex 문서 스크롤·사이드 메뉴·키패드 후보 (2026-12-03)
- Sample 3 사이드 메뉴 본문 전체 스크롤, Terms of use 1뎁스 추가, 지원 행 최소44px. 전역 Keyboard.setScroll 잠금 제거, 지원·개인정보·이용약관 자체 스크롤 및 safe-area.
- 개인정보 로컬 저장/웹 호스팅/문의 보유·삭제 관련 문구 구분. 이용약관은 계산 보조/승인 정비 문서 우선/스토어 라이선스 및 적용 법률상 권리 명시. 확정 전 문의 보유 방침·게시 주체 확인. 문서 CSP 로컬 CSS만 허용, SW 무결성·오프라인에 terms/legal.css 추가.
- 키패드 배치 그대로 Time·Regular 공통 10종 비교용 HTML/PNG를 `release/legal-review-20261203/`에 생성. 실제 계산기 디자인은 사용자 선택 대기.
- verify84/84, 전체 pnpm audit 0건, Chromium/WebKit 320×440·390×844 문서 스크롤/오프라인/비교 전환 통과. sync/iOS unsigned preflight/Android lint·AAB 성공, 주요 번들6개 SHA 바이트 일치. 실제 기기 설치 및 운영 웹 재배포는 미실시. 증거 `release/legal-review-20261203/REVIEW.md`.

### Codex 키패드 재디자인 후보 10종 (2026-12-03)
- 이전 대비 형태·재질·키 표기 위치·눌림의 차이를 확대한 독립 비교 화면 `release/keypad-concepts-20261203/compare.html`. Time 15키, Regular 24키 및 병합 키 배열은 이전 비교와 동일. 두 모드 PNG도 같은 폴더.
- Chromium 320·390·1400px에서 10개 후보의 상대 키 좌표·크기·라벨 일치, 모드 전환, 가로 넘침 없음 확인. verify 84/84. 증거 browser-result.json 및 verify.log.
- 다음 단계는 사용자가 선호하는 후보를 선택하는 것. 앱 소스 수정·운영 배포·설치 없음.

### Codex 조종석 숫자 키패드 시안 (2026-12-03)
- `release/keypad-cockpit-20261203/preview.html`에 Airbus 조종석 숫자판을 참고한 AircraftTime 전용 시안 생성. 차콜 패널, 흰 숫자, 낮은 사각 키, 황색 수정 버튼과 녹색 결과 강조. Time/Regular 키 순서·병합 영역 유지, 표시값은 예시.
- Chromium 320·390·820px 양 모드에서 키 순서·병합, 최소 높이44px, 가로 넘침 없음, 클릭 눌림 확인. time.png / regular.png 및 browser-result.json. verify84/84.
- 사용자 디자인 검토용이며 운영 앱 적용과 배포는 미실시. 문서 스크롤·약관 변경은 기존 검토 상태 유지. AGENTS 마스터와 링크 보존.

### Codex A320 MCDU 참고 시안 수정
- 사용자 지적을 반영해 실제 A320-200 부기장 MCDU 사진(Christoph Paulus, Wikimedia Commons File:CP MCDU.jpg)에서 원형 숫자 키, 사각 기능 키, 회청색 패널을 확인. AircraftTime 앱 자체 레이아웃에 버튼 형태만 반영한 시안 `release/keypad-mcdu-20261203/preview.html` 작성. Time의 0은 넓은 캡, =는 세로 긴 기존 배열. 이전 cockpit 시안은 이력.
- Chromium 320/390/820px 양 모드 키 순서/병합/44px 높이/클릭 효과 검증, verify84/84. 같은 폴더 PNG 및 browser-result.json. 운영 앱 적용과 배포는 디자인 검토 후.

### Codex 쌀집 계산기 키패드 시안 (2026-12-03)
- `release/keypad-desktop-20261203/preview.html`에 독립 시안 생성. 연회색 본체, 연녹색 LCD 예시, 오프화이트 숫자 키, 적색 지우기 키, 진회색 연산 키, 진녹색 결과 키, 누름 깊이 3px. Time/Regular 키 순서·병합 영역 유지.
- Chromium 320·390·820px, Time/Regular의 키 순서·병합 일치, 키 높이 최소 44px, 가로 넘침 없음, 눌림 확인. 같은 폴더 PNG/browser-result.json. pnpm verify 84/84.
- 운영 앱 적용·배포 전 디자인 선택 대기. AGENTS 마스터 및 기존 링크 유지.

### Codex A320 MCDU 디테일 시안 (2026-12-03)
- `release/keypad-a320-detail-20261203/preview.html`에 실제 A320-200 부기장석 MCDU 사진 참고 시안 제작. 회청색 패널, 나사 디테일, 매립 표시창, 원형 숫자 키와 사각 기능 키, 주간/야간 조명 전환. Time/Regular 키 순서·병합 영역, 기존 사각 터치 영역 유지. Time의 길쭉한 0과 높은 = 유지.
- Chromium 320/390/820px 두 모드 키 배열/높이 44px+/가로 넘침/눌림 확인. 390px 주야 전환 및 PNG 4장. browser-result.json, verify.log(84/84).
- 별도 검토용 시안. 실제 앱 적용과 배포는 디자인 검토 후. AGENTS 마스터 및 링크 유지.

### Codex 전 탭 A320 재질 이미지 시안
- 사용자 지시로 샘플 이미지 5종(Calc Time/Regular, MEL, NEF·MOI, Fuel)과 모아보기 1장만 `release/a320-all-tabs-mockups-20261203/`에 저장. 현재 앱을 로컬 브라우저에서 열고 스킨을 임시 주입. 원래 둥근 사각 키 및 병합 영역 유지, 회청색 패널·무광 짙은 키·매립 표시창·연녹 결과 적용.
- Chromium 390×844에서 각 탭 스킨 적용 전후 버튼/입력/Calc 표시창 좌표·크기·모서리 동일 확인. pnpm verify84/84. 실제 앱 소스 수정·스킨 적용·배포·기기 설치 없음. 선택 후 실제 적용 여부 협의.

### Codex 모던 플라이트덱 이미지 시안 (2026-12-03)
- 이전 A320 재질 시안이 오래된 그래픽처럼 보인다는 피드백에 따라 밝은 회청색 바탕, 평면 키, 짙은 남색 표시창, 청록 강조로 정리한 5화면 및 모아보기 PNG를 `release/modern-flight-deck-20261203/`에 저장.
- Chromium 390×844 브라우저에서 임시 스타일만 적용. Calc Time/Regular, MEL, NEF·MOI, Fuel에서 색 적용 전후 버튼/입력/표시창 좌표·크기·모서리 동일 검증. verify84/84. 실제 앱 소스와 운영 UI 변경 없음.

### Codex 키패드 스타일 방향 비교 (2026-12-03)
- 기존 조종석 시안 재검토 요청에 따라 A 미니멀 / B 그래파이트 / C 화이트 패널 3방향의 PNG 비교. `release/keypad-style-directions-20261203/compare.png` 및 각 a/b/c 폴더에 전체 탭 PNG.
- Chromium 390×844에서 방향별 5화면의 스타일 전후 버튼/입력/표시창 위치·크기·모서리 일치 확인, verify84/84. 디자인 선호 확인용으로 실제 앱 및 운영 배포 변경 없음.

### Claude Code 플라이트덱 스타일 시안 10종 (2026-12-03)
- 사용자 요청(구식 게임 느낌이 아닌 최신 글래스 콕핏 느낌)으로 Calc 화면 기준 10종 시안 `release/flightdeck-concepts-20261203/index.html` 및 `flightdeck-concepts.png` 생성. 배치·키 배열은 현재 앱 그대로, 색·서체만 변경. 숫자 서체는 조종석 화면용 공개 서체 B612(Google Fonts). 항공사·제조사 로고나 상표는 사용하지 않음.
- 앱 소스 변경·배포·설치 없음. 사용자 선택 대기. 실제 적용 시 B612를 앱 안에 포함해야 오프라인에서도 표시됨(CSP는 로컬 폰트만 허용).

### Claude Code 키캡 스타일 시안 (2026-12-03)
- 사용자가 보낸 기계식 키보드 사진(따뜻한 연회색 키캡, 오목한 윗면, 주황 esc·검정 del 포인트) 방향으로 전체 UI를 바꾸고 싶다는 요청. 적용 전 확인용 시안 `release/keycap-concept-20261203/index.html`, `keycap-concept.png` 생성: Calc A안(주황 AC·검정 ⌫·주황 =), B안(주황 AC·검정 =), MEL 적용 예. 배치·키 배열은 현재 그대로.
- 앱 소스 변경·배포·설치 없음. 사용자 선택 대기.
- 2026-12-03 추가: 사용자 요청으로 키캡 색을 아이보리 → 화이트에 가까운 크림화이트로 변경한 시안 `release/keycap-concept-20261203/keycap-concept-creamwhite.png` 생성(키 윗면 #FFFFFF→#FAF9F6, 테두리 #ECEAE6, 바탕 #ECEBE8). 앱 소스 변경 없음, 선택 대기.
- 2026-12-03 추가: 사용자가 보낸 숫자 키패드 제품 사진의 색만 사용하는 시안 `release/keycap-concept-20261203/numpad.html`, `numpad-concept.png` 생성. 흰 키캡(#FFFFFF→#F7F7F6), 그래파이트 프레임(#55575C, 키패드·카테고리 받침), 주황(#E36A2E, = 와 선택 카테고리), 선택 탭·TIME·TODAY는 그래파이트 키. UTC 배지 주황·KST 그래파이트로 변경(기존 빨강/파랑). A안 주황 =만, B안 + 그래파이트 AC. 앱 소스 변경 없음, 선택 대기.
- 2026-12-03 추가: 사용자 요청(입체감 크게 축소 + 키캡 사진의 연두색 추가)으로 `release/keycap-concept-20261203/flat.html`, `flat-sage-concept.png` 생성. 평면 흰 키(1px 테두리·1px 아래 선만), 색 4가지: 흰색·그래파이트 #4A4C51·주황 #E5672D·세이지 그린 #8C9C7E(글씨용 #6C805E). A안 주황 =·그래파이트 AC·연두 +−, B안 연두 =·주황 AC, MEL은 선택 카테고리·KST 배지 연두. 앱 소스 변경 없음, 선택 대기.

### Claude Code Editorial UI 시안 5종 (2026-12-03)
- 사용자 레퍼런스(큰 가는 숫자 타이포, 주황·검정·흰색, 알약 버튼, 둥근 카드, 주황 바텀 시트 달력)로 앱 화면 5개 시안 `release/editorial-concept-20261203/index.html`, `editorial-concept.png` 생성: Calc, MEL(검정 마감 카드), NEF·MOI(큰 일수·주황 마감 카드), 날짜 선택 바텀 시트, Fuel(주황 포스터형). 서체 Inter Tight + 마감일 강조 Instrument Serif(Google Fonts). 예시 날짜는 실제 규칙과 맞춤(12/03 C → 12/13 일, 12/01 + 240일 → 2027-07-29 목).
- 앱 소스 변경·배포·설치 없음. 사용자 선택 대기. 실제 적용 시 서체 파일을 앱에 포함해야 오프라인 표시 가능(CSP는 로컬 폰트만 허용).
- 2026-12-03 추가: 사용자 요청으로 서로 다른 컨셉 5종(각 Calc·MEL) `release/editorial-concept-20261203/five-concepts.html`, `five-concepts.png` 생성: 1 오렌지 포스터, 2 에디토리얼 화이트(가는 선 격자), 3 블랙 스테이지(검정+주황 세로 막대), 4 소프트 그레이 카드, 5 실버 & 앰버. 앱 소스 변경 없음, 선택 대기.
- 2026-12-03 추가: 사용자가 Editorial UI 시안(흰색·주황·검정)을 골라 세부 변형 5종(각 Calc·MEL) `release/editorial-concept-20261203/variants.html`, `editorial-variants.png` 생성: A 기본안 다듬기, B 둥근 알약 키, C 웜 크림+세리프, D 검정 상단 띠, E 하단 플로팅 탭. 앱 소스 변경 없음, 선택 대기.
- 2026-12-03 추가: 같은 Editorial 컨셉 추가 변형 5종 `release/editorial-concept-20261203/variants2.html`, `editorial-variants-2.png`: F 라인 미니멀, G 주황 결과 패널, H 한 줄 세그먼트 탭, I 연회색 톤다운, J 다크 버전(A안 반전). 앱 소스 변경 없음, 선택 대기.

### Claude Code 컨셉 H 앱 전체 적용 (2026-12-03)
- 사용자 선택: Editorial 변형 H(한 줄 세그먼트 탭)를 기본으로 기존 앱의 좋은 부분(실시간 UTC/현지 초 시계·시간대 선택, TIME/REGULAR·TODAY/OTHER 알약, START→DUE 점선 타임라인, History, 두 시간대 동시 표시)을 유지해 적용. 변경 파일: `app.jsx`, `index.html`, `src/time-calculator.jsx`(계산 로직 변경 없음).
- 색: 바탕 `#F4F4F2`, 포인트 주황 `#E8642A`(=·AC 테두리·Set date·NEF 저장), UTC 배지 주황 `#D2561E`, 현지 시간 배지 짙은 회색 `#3A3A3C`(기존 빨강/파랑에서 변경). 헤더 흰 띠 제거, 탭은 회색 막대 안 흰 알약, 키는 흰 둥근(20px) 무테, 연산자 회색 글씨, Regular 단위 키 연회색, 결과 숫자 크고 가늘게(최대 92px/300), MEL은 "Category C" 제목+흰 카테고리 키(선택 검정), 날짜 카드 흰 둥근, DUE DATE 검정 카드, 입력칸 흰 둥근, Fuel·NEF 설정 카드 흰 둥근.
- 검증: esbuild 구문 확인, 로컬 브라우저 390×844 미리보기(Calc Time/Regular, MEL, MEL OTHER, NEF·MOI, Fuel) `release/concept-h-20261203/preview.png`. `pnpm run verify`·iPhone 설치·운영 배포는 사용자 실행 대기(개인정보 플러그인이 Claude의 verify 실행 차단). 롤백 원본은 세션 스크래치패드 `*.preH`.
- 2026-12-03 22:55 KST: 출력 확인 — 컨셉 H 적용본 verify 84/84, BUILD-OK, iPhone 설치·실행 성공(사용자 실행). 빌드 경고였던 헤더 제목 letterSpacing 중복 키를 이후 제거(화면 변화 없음, 다음 빌드에 반영). 운영 웹 미배포.
- 2026-12-03 추가: 사용자 피드백(주황이 너무 적게 쓰임, MEL 일수 중복)으로 주황 사용 확대 — 활성 탭 글씨, TIME/REGULAR·TODAY/OTHER 선택, MEL 선택 카테고리와 제목의 카테고리 글자, DUE DATE 라벨·타임라인 점, Fuel 전환 화살표 원. MEL 카테고리 키에서 "3 Days" 등 보조 문구 제거(제목에 이미 표시), 키 높이 52px. 미리보기 `release/concept-h-20261203/preview-orange.png`. verify·설치는 사용자 실행 대기.
- 2026-12-03 추가 (디자인 전수 검토 반영): 시간대 배지의 국기 이모지 제거(UTC를 영국 국기로 표시하던 문제, 국기는 시간대 목록에만 유지), 헤더 시간대 선택 버튼을 작은 흰 원형 ⌄ 로, 헤더 시계 숫자 색을 짙은 회색·600 굵기로(색은 배지에만), 탭 최소 높이 42px, 계산 기록 화면을 페이지와 같은 바탕·흰 둥근 카드로(빈 상태 문구 가독성 향상), 달력 선택일 주황 원·오늘 주황 테두리·주말 색 제거·흰 원형 이동 버튼, Fuel 입력값 28px 가는 숫자, +DAYS 입력 16px 흰 카드, 포커스 테두리·첫 실행 안내(단계 표시·Next 버튼)·사이드 메뉴 선택 항목을 파랑/검정에서 주황으로 통일, 안내 말풍선 검정 테두리 제거. 미리보기 `release/concept-h-20261203/preview-design-review.png`. esbuild 구문 확인만, verify·설치는 사용자 실행 대기.
- 2026-12-03 23:03 KST: 출력 확인 — 디자인 검토 반영본 verify 84/84(빌드 경고 없음), BUILD-OK, iPhone 설치·실행 성공(사용자 실행). 화면 확인 대기. 운영 웹 미배포.
- 2026-12-03 추가: 사용자 요청으로 UTC·현지 시간 배지 앞 국기 이모지 복원(헤더·START·DUE·OTHER 선택 버튼). 헤더 시간대 선택은 ⌄ 원형 버튼 유지. verify·설치는 사용자 실행 대기.
- 2026-12-03 23:04 KST: 출력 확인 — 국기 복원본 verify 84/84, BUILD-OK, iPhone 설치·실행 성공(사용자 실행). 운영 웹 미배포.
- 2026-12-03 추가: Fuel 단위 목록 선택 항목을 주황 글씨·연주황 바탕·주황 체크로 강조, START→DUE 타임라인 간격 18→32px, MEL A의 +DAYS 앞에 빈 원 추가(dot="step"), 화면 위·아래 흰 띠 제거(상단 고정 띠 PAGE_BG, iOS `SceneDelegate.swift` 기본 배경 #F4F4F2, `capacitor.config.json` backgroundColor #F4F4F2). verify·설치는 사용자 실행 대기.
- 2026-12-03 23:56 KST: 출력 확인 — 네 가지 수정본(Fuel 단위 강조·타임라인 간격·+DAYS 원·위아래 흰 띠 제거) verify 84/84, BUILD-OK(네이티브 Swift 변경 포함), iPhone 설치·실행 성공(사용자 실행). 화면 확인 대기. 운영 웹 미배포.
- 2026-12-04 추가: 사용자 레퍼런스 사진(바텀 시트 달력)대로 START DATE `OTHER` 달력을 화면 아래에서 올라오는 시트로 교체 — 어두운 배경(누르면 닫힘, Esc로도 닫힘), `Start date` 제목과 회색 원형 X, UTC/현지 시간대 칩(선택 시 흰 바탕·주황 테두리), 주황 화살표만 있는 월 이동, 회색 요일, 40px 큰 날짜 숫자(선택 주황 원), 하단 `Reset`(회색, TODAY로 복귀)·`Set date`(주황). 날짜 계산 로직 변경 없음. 기존 시트 자동 스크롤 효과는 제거. esbuild 구문 확인 및 미리보기 `release/concept-h-20261203/preview-calendar-sheet.png`. verify·설치는 사용자 실행 대기. 운영 웹 미배포.
- 2026-12-04 00:02 KST: 출력 확인 — 달력 바텀 시트 적용본 verify 84/84, sync, BUILD-OK, iPhone 설치·실행 성공(사용자 실행). 화면 확인 대기. 운영 웹 미배포.
- 2026-12-04 추가 (실기기 피드백): ① iOS 하단 흰/회색 띠 제거 — `SceneDelegate.swift`에서 웹뷰 아래쪽만 화면 끝(`view.bottomAnchor`)까지 늘림(위·좌·우는 안전 영역 유지, 59pt 상단 규칙 유지, 페이지는 `env(safe-area-inset-bottom)`로 자체 여백). `tests/ios-release.test.js` 기대값 갱신. ② Regular 계산기 표시 글씨 1.2배(입력 26→31px, 결과 최대 48→58px, 수식·미리보기 14→17px, 오류 20→24px). Time 계산기 표시도 같은 크기·굵기(700)로 맞춤(입력 31px, `=` 결과 `is-result` 58px). ③ MEL의 `MEL CATEGORY` 문구 삭제. ④ 상단 탭 선택 표시를 흰 알약+주황 글씨 → 짙은 회색(#2B2B2E) 알약+흰 글씨로 강조. MEL 제목과 NEF·MOI 설정 카드 형태 통일 기준은 사용자 결정 대기. 미리보기 `release/concept-h-20261203/preview-fonts-tabs.png`. verify·설치는 사용자 실행 대기.
- 2026-12-04 추가: 사용자 제안(MEL A~D 마감일을 한 화면에 함께 표시)에 대한 시안 3종 `release/mel-all-dates-20261204/index.html`, `mel-all-dates.png` 생성 — 1안 한 시간대씩(UTC/KST 전환), 2안 줄마다 두 시간대, 3안 2×2 카드. 날짜는 `lib/core.js` `calcDuePair`로 계산한 실제 값(시작일 03DEC26 UTC, A는 +5일 예시). 앱 소스 변경 없음, 사용자 선택 대기. 직전의 하단 띠·글씨·탭 수정본은 verify·설치 대기.
- 2026-12-04 추가 (사용자 선택: 1안): MEL 탭을 카테고리 선택 방식에서 한 화면 목록형으로 변경 — START DATE(TODAY/OTHER) 아래 `DUE DATE · 23:59` + `UTC / {현지}` 알약(OTHER 사용 시 입력한 시간대로 고정 표시), A~D 4줄(A는 줄 안에 `+[일수]d` 입력, B 3 / C 10 / D 120 days), 줄 또는 글자 버튼을 누르면 주황 테두리로 강조. 세로 정렬: 줄마다 같은 칸 너비(글자 40px·일수 58px·날짜 4.7em·요일 3.3em, 숫자 tabular-nums, 화면 폭 따라 15~20px) — 헤드리스 측정으로 네 줄의 날짜·요일 시작 위치 동일 확인. 날짜는 기존 `calcDuePair` 그대로(계산 로직 변경 없음), `MEL_DESC`·큰 Category 제목·A~D 선택 키 제거, 첫 실행 안내 MEL 단계 문구 갱신, `DateInput`에 `topGap` 추가(MEL 6px, NEF 30px 유지). 미리보기 `release/mel-all-dates-20261204/preview-app.png`(390 UTC·KST, 320px). verify·설치는 사용자 실행 대기(하단 띠·글씨·탭 수정분 포함).
- 2026-12-04 00:24 KST: 출력 확인 — MEL 목록형(1안)·하단 띠 제거(네이티브 SceneDelegate 포함)·계산기 글씨·탭 강조 수정본 verify 84/84, sync, BUILD-OK, iPhone 설치·실행 성공(사용자 실행). 화면 확인 대기. 운영 웹 미배포.
- 2026-12-04 추가: 실기기에서 MEL A 입력칸이 작고 휴대폰 키보드가 B~D 줄을 가리는 문제 확인. 대안 시안 3종 `release/mel-cat-a-20261204/index.html`, `cat-a-options.png`(1안 바텀 시트+앱 자체 숫자판·마감일 미리보기(추천), 2안 −/+ 스테퍼, 3안 A만 넓은 두 줄 카드). 앱 소스 변경 없음, 사용자 선택 대기.
- 2026-12-04 추가 (사용자 선택: 1안): MEL A 입력을 휴대폰 키보드 입력칸 → 바텀 시트(`MelDaysSheet`)로 교체. A 줄은 `Set days` / `Tap to set ›`(설정 후 `N days`와 마감일), 줄을 누르면 시트: `Category A` 제목·X, 큰 일수 표시, `Due · {시간대} {날짜} 23:59` 미리보기, 앱 자체 숫자판(1~9·Clear·0·⌫, 최대 4자리 = `parseDayCount` 한도 9999), `Cancel`/`Set`, 배경·Esc로 닫힘. 계산은 기존 `calcDuePair` 그대로. 미리보기 `release/mel-cat-a-20261204/preview-app.png`. verify·설치는 사용자 실행 대기.
- 2026-12-04 00:29 KST: 출력 확인 — MEL A 바텀 시트 적용본 verify 84/84, sync, BUILD-OK, iPhone 설치·실행 성공(사용자 실행). 화면 확인 대기. 운영 웹 미배포.
- 2026-12-04 추가: MEL A 줄의 회색 `Set days` 칩이 어색하다는 피드백 — 칩 제거, B~D와 같은 일반 글씨로 미설정 `Specified`(회색) / 설정 후 `N days`(주황, 눌러서 수정 가능 표시). 미리보기 `release/mel-cat-a-20261204/preview-row.png`. verify·설치는 사용자 실행 대기.
- 2026-12-04 00:32 KST: 출력 확인 — MEL A 줄 글씨 정리본 verify 84/84, sync, BUILD-OK, iPhone 설치·실행 성공(사용자 실행). 화면 확인 대기. 운영 웹 미배포.
- 2026-12-04 추가 (사용자 결정): 앱 아이콘 글씨 색을 흰색 → 앱 주황 `#E8642A`로 변경(글자 모양·배치·검정 배경은 그대로, 밝기를 주황 농도로 바꿔 가장자리 부드러움 유지). `assets/aircraft-time-icon.png` 교체(흰 원본 `release/icon-orange-20261204/original-white-aircraft-time-icon.png` 보관, 변환 스크립트 `recolor-icon.swift`), `swift scripts/prepare-ios-icon.swift`(앱 아이콘 1024·알파 없음 + 시작 화면 6장), `swift scripts/prepare-android-icons.swift`(단색 테마 마스크가 주황 글씨에서도 흰색 100%가 되도록 최대 밝기 정규화 추가), 웹 `icon-aircraft-time-uppercase-192/512.png`(sips, 알파 없음) 재생성. 상단 Rule 5 갱신. 미리보기 `release/icon-orange-20261204/preview.png`. `tests/ios-release.test.js` 통과. 전체 verify·설치는 사용자 실행 대기. 운영 웹 미배포.
- 2026-12-04 00:34 KST: 출력 확인 — 주황 글씨 아이콘 적용본 verify 84/84, sync, BUILD-OK, iPhone 설치·실행 성공(사용자 실행). 홈 화면 아이콘 반영 여부는 화면 확인 대기. 운영 웹 미배포.

### Codex Claude UI 사용성·일관성 검토 (2026-12-04)
- 현행 Concept H 위에서 소스를 수정. 키패드 형태·탭 순서·주황 아이콘·정비 주기 유지. 탭 이동 시 계산 입력, MEL A, 날짜, Fuel 값과 스크롤 위치를 메모리에 보존. 밝은 시작 배경·문서 색·탭/사이드 메뉴 명칭·선택 표시·일수 단복수·설정/단위 카드·대화상자 버튼 규칙을 통일.
- 날짜 편집 중에는 모드·시간대·날짜가 계산 결과에 즉시 반영되지 않음. UTC/현지 각 달력의 오늘·요일, 지원 연도 경계, 월/연도 키보드 선택 처리. MEL 헤더의 표시 시간대 준수, Category A 앱/물리 키보드 지원. 날짜·일수·단위 변환·기록 삭제 공통 시트(기본 dialog 및 이전 WebView 대체 경로), 첫 실행 안내 키보드 포커스/크기 측정, 설정 Enter·Esc, 시간대 및 단위 선택 상태·포커스 보강.
- Fuel은 마지막 직접 입력한 숫자와 단위에서 다시 환산해 단위 변경 중 반올림 누적 방지. 잘못된 값·오버플로의 잘못된 결과를 숨기고 오류 표시. UI에 lb/US gal 표기. PER·ADL·CNS 시간대 검색 수정. 기준 https://www.australia.com/en/facts-and-planning/about-australia/time-zones.html .
- 검증과 재현 산출물: `release/ui-review-20261204/`. pnpm verify 86/86, cap sync, Android debug APK 및 iOS Simulator Debug build 성공. Chromium 및 WebKit 각각 100개 기본 + 11개 오프라인·키보드·대체 dialog 점검 통과(320×568, 390×844, 768×1024 및 추가 320×460). 두 엔진 page errors 0. 기본 시나리오와 추가 검사는 interaction-check.mjs / offline-and-keyboard-check.mjs. 앱 화면 비교 tabs.png. iPhone 17 iOS 26.5 시뮬레이터 설치·실행 및 iphone17-simulator.png 캡처. Android AVD 설정이 참조하는 시스템 이미지가 설치되어 있지 않아 Android 런타임 실행 증거 없음. 실기기 설치·운영 웹 배포 없음.

### Codex 실기기 업데이트 (2026-12-04 00:57 KST)
- SH iPhone 15 Pro 기존 AircraftTime에 최신 UI 빌드 덮어 설치 및 OS launch 성공. verify 86/86, sync, Debug iphoneos 서명 및 codesign 검증, dist와 패키지 app.js/index.html 일치 확인. 증거: `release/ui-review-20261204/device-{verify,sync,build,install,launch}.log`. 최종 내장 개발 프로필 만료 2026-12-05 01:18:05 KST. 실제 화면 조작 검증은 이번 설치 범위 밖.

### Codex 실기기 피드백 반영 (2026-12-04 01:10 KST)
- MEL 일수 버튼의 키보드 포커스 링을 행 안쪽으로 변경. MEL·NEF 마감 영역은 시간대 선택, 흰 카드, 날짜·요일 서식을 공유. 직접 지정한 시작일과 단일 활성 시계는 해당 시간대로 고정. Regular는 hour/min/inch/ft 단위 행과 iPhone식 산술 키 배열, ± 및 = 단위 환산. Time/Regular 백스페이스와 AC 외형 통일. 홈·메뉴·상세·법적 문서는 system-ui 사용.
- verify 86/86 및 sync, Chromium·WebKit 320/393px에서 일수 5·9999, 날짜 경계, 단위 환산·부호, 키 배열·폰트 확인. Android Debug APK 및 iOS 개발 서명 빌드 성공, SH iPhone 15 Pro 기존 앱 위에 설치·OS 실행 성공. 내장 프로필 2026-12-05 01:18 KST 만료. 실기기 화면 조작 및 운영 웹 배포 미실시. 증거 release/keypad-deadlines-20261204/ 의 check.mjs, JSON, PNG, 로그.

### Codex 키패드 순서 복원 (2026-12-04 01:17 KST)
- Time과 Regular 키를 직전 배열 변경 전 위치로 복원. Regular 변환 키가 있던 칸까지 % 키를 넓혔고 =로 단위 환산. 기본 계산기 배열에 맞춰 추가했던 ±는 제거. 백스페이스는 원래 크기 26px, 굵기 400, 흰 키에 주황 아이콘.
- pnpm verify 86/86, cap sync, iOS 개발 빌드 및 서명 확인. Chromium·WebKit 320/393px에서 키 순서, 백스페이스 크기·색과 삭제, 시간 계산, = 환산 통과. SH iPhone 15 Pro 업데이트 설치 성공, 실행 요청은 시스템이 잠금으로 거부. 증거 `release/keypad-order-20261204/` 로그.

### Codex Regular 키패드 4열 배치 (2026-12-04 06:03 KST)
- 첫 줄 AC 2칸, 백스페이스 1칸, % 1칸. 2~5행 4열에 ÷ × − +, 마지막 줄 = 2칸. 두 번째 줄 왼쪽에 hour min inch ft를 나란히 배치. Time 배열 유지.
- verify 86/86, Chromium·WebKit 320/393px에서 배치·계산·환산 확인, sync 및 iOS 개발 빌드, SH iPhone 15 Pro 설치·실행 성공. 증거 `release/keypad-grid-20261204/`.

### Codex 시작일 달력 및 월·연도 선택 (2026-12-04 13:52 KST)
- MEL/NEF·MOI 공통 Start date 시트를 수정. 월·연도 좌측, 화살표 우측, 해당 월 날짜만 표시. 일요일 빨강, 토요일 파랑이며 선택한 주말도 해당 색 유지. 월·연도 스크롤 휠, 키보드 화살표, 취소 및 선택 동작. UTC/현지·Use today 유지.
- verify 86/86, sync, Chromium·WebKit 320/393px 양 탭에서 휠·주말 색상·취소·날짜 적용 확인. iOS 시뮬레이터 빌드 성공. 실제 SH iPhone 15 Pro 연결 불가로 설치 대기. 증거 `release/date-picker-20261204/`.

### Codex 참고 이미지 Regular 키 배열 및 cm 입력 (2026-12-04 14:10 KST)
- 사진 기준 6행 4열. 첫 줄 AC/%/cm/백스페이스, 둘째 줄 hour/min/inch/ft, 마지막 줄 0/./=/+. cm는 실제 길이 입력이며 =는 단일 길이 환산 및 산술 계산. Time 배열 유지.
- verify 86/86, cap sync, iOS 시뮬레이터 빌드 성공. Chromium·WebKit 320/393px 배열과 2.54cm→1inch, 10cm+1inch=12.54cm 및 Time 확인. iPhone 오프라인으로 실기기 설치 대기. 증거 `release/keypad-cm-20261204/`.

### Codex SH iPhone 15 Pro 업데이트 (2026-12-05 02:20 KST)
- Wi-Fi 연결에서 최신 소스로 빌드 및 기존 AircraftTime에 업데이트 설치 성공. verify 86/86, sync, codesign, dist와 패키지 app.js/index.html 일치. 자동 발급 프로필 만료 2026-12-12 02:20:11 KST.
- 기기 앱 목록에 AircraftTime 확인. 초기 원격 실행은 iOS Security 사유로 거부되어 기기에서 개발자 확인 안내. 이후 업데이트 설치 경로와 일치하는 앱 프로세스 실행을 실기기에서 확인. 로그 `release/device-20261205/` 및 `process.log`.
- 2026-12-05 추가 (Claude Code, 사용자 요청): 아이콘 글자가 iPhone 홈 화면 크기에서 작아 보인다는 피드백으로 글자 묶음을 그대로 확대(아이콘 폭 대비 74.2%→84.0%, 높이 36.6%→41.5%, 가운데 정렬, 글자 모양 재작도 없음). 확대 전 주황 원본 `release/icon-orange-20261204/orange-before-scale-aircraft-time-icon.png`, 스크립트 `scale-lettering.swift`. iOS 아이콘·시작 화면, Android 전 밀도, 웹 192/512 재생성(알파 없음), `tests/ios-release.test.js` 통과. 홈 화면 60pt 비교 `release/icon-orange-20261204/home-preview.png`. 전체 verify·설치는 사용자 실행 대기. 사용자가 함께 요청한 "설정>소속(그룹·패턴 변경)" 화면은 이 저장소에 없음 — 어느 앱인지 확인 요청 중.
- 2026-12-05 17:05 KST: 출력 확인 — 아이콘 글자 확대본(+ 그 사이 Codex 변경 포함) verify 86/86, sync, BUILD-OK, iPhone 설치·실행 성공(사용자 실행). 홈 화면 아이콘 반영은 화면 확인 대기. "설정>소속" 요청은 사용자가 근무스케줄 앱과 혼동한 것으로 확인 — AircraftTime 작업 아님. 운영 웹 미배포.
- 2026-12-06 추가 (Claude Code): 사용자 피드백(START DATE와 DUE DATE 구분이 잘 안 됨)으로 배경색 시안 10종 `release/start-due-colors-20261206/index.html`, `start-due-colors.png` 생성 — 1 DUE 주황 판넬, 2 START 연회색·DUE 검정 판넬, 3 연주황 START·검정 DUE 목록, 4 점선 START·주황 줄, 5 바닥까지 검정 시트, 6 검정 START·주황 DUE, 7 색 제목 띠, 8 왼쪽 색 막대, 9 주황 START·검정 줄, 10 탑승권(절취선). 날짜는 시작일 06DEC26 기준 실제 규칙(A 5일 예시). 앱 소스 변경 없음, 사용자 선택 대기.
- 2026-12-06 추가 (Claude Code): 사용자 요청으로 색다른 방향 시안 11~20 추가 `release/start-due-colors-20261206/index2.html`, `start-due-colors-2.png` — 11 화면 반 나누기(아래 주황 면), 12 다크 모드, 13 2×2 타일, 14 D-day 배지, 15 영수증, 16 줄마다 시작→마감, 17 세로 연결선, 18 타이포 전용, 19 회색→주황 그라데이션, 20 검정 시작 띠+큰 주황 숫자. 앱 소스 변경 없음, 사용자 선택 대기.
- 2026-12-06 추가 (Claude Code): 사용자 요청으로 7번(색 제목 띠)×10번(탑승권) 혼합 시안 5종 `release/start-due-colors-20261206/index3.html`, `mix-7-10.png` — A 회색/주황 띠+절취선 한 장(흰 본문), B 주황 몸통 티켓, C 검정 스텁+주황 띠·주황 날짜, D 가로 티켓(왼쪽 START 스텁·세로 절취선), E 티켓 두 장+`+ DAYS` 연결. 앱 소스 변경 없음, 사용자 선택 대기.
- 2026-12-06 추가 (Claude Code): 사용자 요청으로 11번(위 회색 START·아래 주황 DUE) 발전 시안 5종 `release/start-due-colors-20261206/index4.html`, `develop-11.png` — 11-a 둥근 시트+손잡이, 11-b 주황 위 흰 줄 카드, 11-c 경계 ↓ 배지, 11-d 선택 카테고리 크게+나머지 3개 작은 타일, 11-e UTC·KST 두 날짜 동시 표시(전환 알약 없음). START는 큰 UTC 날짜+작은 KST 줄. 앱 소스 변경 없음, 사용자 선택 대기.
- 2026-12-06 추가 (Claude Code): 사용자 요청으로 7번(색 제목 띠) 발전 시안 5종 `release/start-due-colors-20261206/index5.html`, `develop-7.png` — 7-a 기본 다듬기(띠 아이콘·연주황 카테고리 글자), 7-b 검정 START 띠+주황 마감 날짜, 7-c START 띠 안에 날짜(아래 줄 KST·선택), 7-d 폴더 탭+같은 색 테두리, 7-e 화면 폭 전체 띠. 앱 소스 변경 없음, 사용자 선택 대기.
- 2026-12-06 추가 (Claude Code, 사용자 선택: 7-e 구성 + 7-a 둥근 가장자리): MEL·NEF·MOI의 START/DUE를 색 제목 띠 카드로 변경. 점·선 `TimelineRow` 삭제. START는 흰 둥근 카드(20px) 위 회색 띠(`#66666A`, 흰 `START DATE` + TODAY/OTHER), DUE는 주황 띠(`#E8642A`, 흰 `DUE DATE · 23:59` + UTC/현지 알약)와 같은 카드 안의 A~D 줄(구분선, 줄 사이 간격 없음). A~D 글자는 상자 없는 주황 굵은 글자, 누르면 주황 채움(기존 강조 유지). 띠 위 알약은 흰 테두리·선택 시 흰 바탕. 새 CSS `.section-card`/`.section-bar`(index.html), 쓰지 않게 된 `.due-heading` 삭제. 계산 로직 변경 없음. 참고: 주황 띠 위 흰 12px 글씨 대비는 약 3.3:1(WCAG 일반 글자 4.5:1 미만). 미리보기 `release/start-due-colors-20261206/preview-app-7e.png`. esbuild 번들 확인만 했고 verify·설치는 사용자 실행 대기. 운영 웹 미배포.
- 2026-12-06 추가 (Claude Code): 사용자 요청으로 START→DUE 왼쪽 세로선 복원. `TimelineRow`를 다시 두고 띠 카드를 감쌈(빈 회색 원·주황 점이 각 카드의 40px 색 띠 세로 가운데, 원·점 사이 2px 선, 카드 간격 14px). MEL·NEF·MOI 공통. 미리보기 `release/start-due-colors-20261206/preview-app-7e-line.png`. esbuild 번들 확인만, verify·설치는 사용자 실행 대기. 운영 웹 미배포.
- 2026-12-06 추가 (Claude Code, 사용자 결정): 세로선(`TimelineRow`) 다시 삭제 — 되살리지 말 것. START 카드와 DUE 카드 사이 간격 14→22px(MEL·NEF·MOI). 미리보기 `release/start-due-colors-20261206/preview-app-7e-gap.png`. esbuild 번들 확인만, verify·설치는 사용자 실행 대기. 운영 웹 미배포.
- 2026-12-06 추가 (Claude Code, 사용자 결정): NEF·MOI 탭 맨 위 설정 카드(`NEF·MOI · 240 calendar days ⌄`, 이름·기본 일수 편집 폼) 삭제 — 다시 만들지 말 것. START 카드 위치를 MEL과 동일하게(`topGap` 6). 이전에 저장된 `maintToolCalculatorSettingsV1`(이름·일수)은 계속 읽어서 적용하며(저장 키 보존), 앱 안에서 바꾸는 화면은 이제 없음. 첫 실행 안내 NEF·MOI 단계는 DUE 카드(`data-tour="moi-card"`)를 가리키고 문구를 "NEF·MOI Due Date / calendar days, 23:59"로 변경. 쓰지 않게 된 편집 폼 CSS와 `parseDayCount` import 삭제(Fuel 단위 카드가 쓰는 `.nef-config-card/summary/name/days`는 유지). `node --test` 86/86. 미리보기 `release/start-due-colors-20261206/preview-app-nef-nocard.png`. verify·설치는 사용자 실행 대기. 운영 웹 미배포.
- 2026-12-06 22:31 KST: 출력 확인 — NEF·MOI 설정 카드 삭제·START 위치 MEL과 통일본(7-e 띠 카드·카드 간격 22px 포함) verify 86/86, sync, BUILD-OK, iPhone 설치·실행 성공(사용자 실행). 화면 확인 대기. 운영 웹 미배포.
- 2026-12-06 추가 (Claude Code, 실기기 피드백): ① OTHER 달력에서 Use today 후 OTHER 버튼에 남던 진한 주황(빨강처럼 보임) 포커스 테두리 제거 — `BottomSheet`가 닫힐 때 키보드 사용자에게만 여는 버튼으로 포커스 복귀(터치는 포커스 해제, 모듈 `keyboardNav` 플래그). ② 날짜 형식 `05-DEC-2026`(4자리 연도, 하이픈), 모든 `(요일)` 제거(`DOW_EN`·요일 포맷터·`.deadline small` 삭제). ③ DUE 띠와 MEL A 시트 미리보기에서 `23:59` 문구 제거(계산은 그대로 23:59, 첫 실행 안내 설명에는 유지). ④ 주황 통일: `--accent-ink`·`--accent-action`·`APP_MUTED_RED`·UTC 배지 테두리·`legal.css` 링크/포커스를 모두 `#E8642A`로(연주황 배경 `#FCEDE5`는 유지). 흰 바탕 위 밝은 주황 글씨는 대비 약 3.2:1. ⑤ START 카드와 DUE 카드 사이에 Fuel과 같은 주황 원형 아래 화살표(`AfterArrow`, 위아래 14px) 추가 — MEL·NEF·MOI. ⑥ Fuel을 같은 띠 카드로: 회색 `DENSITY` 띠 + `g/cm³ / kg/m³` 알약(기존 펼침 단위 목록·`.nef-config-*` CSS 삭제, 저장 키 `maintToolFuelMassUnit` 유지) → 주황 ↕ 원 → 주황 `lb/US gal` 띠 카드. `node --test` 86/86. 미리보기 `release/start-due-colors-20261206/preview-app-arrow-fuel.png`. verify·설치는 사용자 실행 대기. 운영 웹 미배포. 참고: `release/ui-review-20261204/interaction-check.mjs`의 옛 Fuel 단위 버튼 이름은 더 이상 맞지 않음(verify에는 포함 안 됨).
- 2026-12-06 22:39 KST: 출력 확인 — OTHER 테두리·05-DEC-2026 형식·요일/23:59 제거·주황 통일·START→DUE 화살표·Fuel 띠 카드 적용본 verify 86/86, sync, BUILD-OK(Capacitor Keyboard 플러그인 Objective-C 경고 3건은 외부 패키지 것이라 앱 영향 없음), iPhone 설치·실행 성공(사용자 실행). 화면 확인 대기. 운영 웹 미배포.
- 2026-12-06 추가 (Claude Code, 버그 수정): Time 계산기에서 `1+2+3+4=`의 계산 기록이 `0:06 + 0:04 = 0:10`처럼 누적 합계로 저장되던 문제 수정. 원인: `timeCalcReducer` 상태가 누적 합계(`total`)만 갖고 있어 `app.jsx`가 기록 문구를 `total ± 마지막 값`으로 만들었음. `lib/core.js` 상태에 `terms`(입력값·연산자 목록)와 `=` 결과의 `expr`을 추가해 기록이 `0:01 + 0:02 + 0:03 + 0:04`로 남도록 함(연산자 연속 입력 시 마지막 연산자만 교체, 결과에서 이어 계산하면 결과값부터 시작). 계산 결과 로직 변경 없음. 회귀 테스트 `time calculator history keeps the whole chain, not the running total` 추가, `node --test` 87/87. 표시창 윗줄은 기존처럼 누적값만 표시. verify·설치는 사용자 실행 대기.
- 2026-12-06 23:26 KST: 출력 확인 — Time 계산 기록 전체 식 저장 수정본 verify 87/87, sync, BUILD-OK, iPhone 설치·실행 성공(사용자 실행). 화면 확인 대기. 운영 웹 미배포.
- 2026-12-07 (Claude Code, 사용자 요청 "오류 50가지 찾아 수정"): 실제로 재현되는 오류 **40건**을 찾아 수정했다(50건을 채우려고 억지로 만들지 않음). MEL·NEF 날짜 계산(`calcDuePair`, DST 지역 포함)에서는 오류를 찾지 못했고 정비 주기·저장 키는 변경하지 않았다. Regular 계산기 상태 로직(`calcReducer`, `initCalc`, `finalizeEntry`, `finalizeStateEntry`, `renderTok`, 새 `equalsTokens`)을 `app.jsx`에서 `lib/core.js`로 옮겨 테스트 가능하게 함. 
  - Regular: `200 + 10%`=220(이전 200.1)·`−`도 같은 방식, 시간·길이에도 %, `5 + =`→5(이전 Invalid), 맨 앞 `−` 유지(0 − 5), `3hour ÷ 1hour`=3, `-0`/`-0inch` 표시 제거, hour 두 번 누르면 시간 덮어쓰던 문제, %값에 hour/min/inch 붙던 문제, hour 뒤 inch가 시간 버리던 문제, hour 뒤 %, min 뒤 숫자가 분에 계속 붙던 문제, ⌫로 1.5hour 되돌릴 때 .5 손실, ⌫로 30min 되돌려도 시간으로 남던 문제, `0inch` ⌫ 시 0 손실, ⌫로 연산자 지운 뒤 숫자가 붙어 Invalid 되던 문제, 길이 뒤 숫자 입력이 앞 식 전체를 지우던 문제, 길이 단위 바꾸기, 15자리 제한, 음수 결과 빨간색, `0 hour` 표시, 숫자 표기를 기기 지역 대신 en-US로(쉼표 소수점 혼동 방지), 변환값 소수 3자리로 잘리던 것 4자리로, 음수 0.5분 반올림 비대칭.
  - Time: ⌫로 연산자 취소(`prev`), `1:30 + =`→1:30, 맨 앞 `−` 유지(`0:00 − 0:30`), 연산자 뒤 빈 입력 0:00 회색.
  - Fuel: **환산 계수를 정확한 정의값(1 US gal = 3.785411784 L, 1 lb = 0.45359237 kg, 8.3454)으로 수정 — 0.800 g/cm³ 결과가 6.67 → 6.68로 바뀜**(이전 8.3396, 0.07% 낮았음). 쉼표 소수점 `0,8` 허용, 공백 입력 오류 표시 제거.
  - MEL/시간대: Category A 시트에서 기존 값 뒤에 숫자가 이어 붙던 문제(5 → 7 누르면 57), 여름철 시간대 약어(`GMT`→`BST`, `CET`→`CEST`, `EET`→`EEST`, `WET`→`WEST`, 칠레 `CLT`→`CLST`; `zoneAbbreviation` in core), 목록에 없는 기기 시간대가 `LOC`로 보이던 것을 실제 약어로, 시간대 검색이 첫 단어만 찾던 문제(`york`, `lumpur`), 검색칸 14px로 iOS 확대되던 문제(16px), 별칭 오타 `HTK` 삭제.
  - 회귀 테스트 `tests/calc-audit-20261207.test.js` 23개 추가, 기존 `tests/core.test.js` 변환 표기 기대값 `8.333`→`8.3333` 갱신. `node --test` **110/110**. 로컬 브라우저에서 Regular/Time/Fuel/시간대 검색/MEL A 시트 동작 확인. `pnpm run verify`·sync·iPhone 설치는 사용자 실행 대기. 운영 웹 미배포.
- 2026-12-07 사용자 결정: Fuel 환산 계수는 정확한 정의값(8.3454, 0.800 g/cm³ → 6.68 lb/US gal) 유지. 예전 근사값(3.78533/0.4539)으로 되돌리지 말 것.
- 2026-12-07 (Claude Code): 사이드 메뉴·Support & Legal 점검 및 수정. 메뉴 열기/닫기(X·배경·Esc·포커스 복귀), 계산기 전환, Support/Privacy/Terms 링크와 각 문서 안 링크(모두 200), Feedback mailto 확인. 문서에서 "← Back to A/C Time"을 누르면 앱이 처음부터 다시 열려 항상 Calc 탭으로 가던 문제 수정 — 문서로 나가기 전 탭을 `sessionStorage`(`aircraftTimeReturnTab`, 일회용·영구 저장 아님)에 기억해 그 탭으로 복귀. 단 입력 중이던 계산값은 페이지 이동으로 사라짐(문서가 별도 HTML 페이지라서). `legal.css` 글씨 축소(본문 16→14px, 제목 26→20px, 소제목 17→14px, 간격 축소), privacy 하단에 Support·Terms 링크 추가. MEL "Specified"/OTHER 버튼을 누를 때 코드로 포커스를 주던 호출 삭제 + 앱 전체 iOS 탭 하이라이트 제거(`-webkit-tap-highlight-color:transparent`) → 바텀시트 뒤 깜빡임 원인 제거(실기기 확인 필요). 글꼴은 이미 전부 system-ui 한 가지였고, 굵기가 300/450/500/600/650/700/750/800/850로 섞여 다른 글꼴처럼 보이던 것을 400/500/600/700 네 단계로 통일(`index.html`, `app.jsx`; 큰 결과 숫자의 300 → 400). Fuel 단위 확인: 0.800 g/cm³ = 800 kg/m³ = 6.68 lb/US gal(6.70 lb/US gal → 802.8 kg/m³), 라벨 정확. build + `node --test` 110/110. verify·iPhone 설치는 사용자 실행 대기. 운영 웹 미배포.
- 2026-12-07 추가 (Claude Code, 실기기 피드백): Fuel 두 입력칸에서 키보드가 열리면 테두리가 깨지고 키보드를 닫을 수 없던 문제 수정. ① 원인: 입력칸의 사각 포커스 테두리가 둥근 카드(`overflow:hidden`)에 잘림 → `index.html`에서 카드 안 입력칸 테두리를 끄고 둥근 카드 전체에 주황 2px 링(`.section-card:has(.fuel-input:focus)`). ② 원인: iOS 소수점 키패드에는 return 키가 없고 키보드 위 도구 막대도 숨겨져 있었음 → `app.jsx`에서 `Keyboard.setAccessoryBarVisible({isVisible:true})`로 키보드 위 `Done` 막대 표시, 두 입력칸에 `enterKeyHint="done"`·Enter 시 blur. 빈 곳을 눌러도 닫힘(웹 미리보기 확인). build + `node --test` 110/110. 포커스 링·Done 막대는 실기기 확인 필요(브라우저 창 포커스가 없어 화면 확인 못 함). verify·iPhone 설치는 사용자 실행 대기. 운영 웹 미배포.
- 2026-12-07 01:41 KST: 출력 확인 — Fuel 키보드 수정본(+ 사이드 메뉴·문서 글씨·MEL 깜빡임·글꼴 굵기·40건 오류 수정 포함) verify 110/110, sync, SPM 패키지 재수신 후 BUILD-OK, iPhone 설치·실행 성공(사용자 실행). xcodebuild의 "failed with exit code 0" 줄은 외부 Capacitor 플러그인(Filesystem·Keyboard) 경고에 붙은 표시일 뿐 빌드 실패 아님. 화면 확인 대기. 운영 웹 미배포.
- 2026-12-07 추가 (Claude Code, 실기기 피드백): Fuel 포커스 테두리·키보드 Done 정상 동작 사용자 확인. Start date 바텀 시트 높이가 달마다(5주/6주) 바뀌던 문제 수정 — `index.html` `.calendar-grid`에 `grid-template-rows:24px repeat(6,44px)`로 항상 6주 칸 확보. 브라우저 측정: 2026-12~2027-03 모두 달력 영역 426px 동일. 월·연도 휠 화면(334px)은 원래 더 짧아 그대로 둠. build + `node --test` 110/110. verify·설치는 사용자 실행 대기. 운영 웹 미배포.
- 2026-12-07 추가 (Claude Code): 월·연도 휠 화면도 달력과 같은 높이로 — `.calendar-wheel` 220→312px, 위아래 여백 88→134px, 선택 띠 134~178px(`.calendar-jump` 배경). 브라우저 측정: 달력·휠 화면 모두 426px, 선택 항목이 휠 정가운데(오프셋 0), 연도 탭 선택(2029) 정상. build + `node --test` 110/110. verify·설치는 사용자 실행 대기. 운영 웹 미배포.
- 2026-12-07 01:45 KST: 출력 확인 — 달력·월/연도 화면 높이 고정본 verify 110/110, sync, BUILD-OK, iPhone 설치·실행 성공(사용자 실행). 화면 확인 대기. 운영 웹 미배포.
- 2026-12-07 추가 (Claude Code, 실기기 피드백): 월·연도 휠 두 다이얼을 가운데로 모음(`.calendar-jump` 열 1fr 1fr → 120px 140px·가운데 정렬·간격 4px), 항목 세로폭 44→36px(`app.jsx` `CALENDAR_WHEEL_ROW` 36과 CSS 옵션 높이 함께 변경, 여백 138px·선택 띠 138~174px). 시트 높이 426px 유지, 선택값 띠 정가운데, 탭/스크롤 선택 정상(브라우저). build + `node --test` 110/110. verify·설치는 사용자 실행 대기. 운영 웹 미배포.
- 2026-12-07 01:47 KST: 출력 확인 — 월·연도 휠 간격 축소본 verify 110/110, sync, BUILD-OK, iPhone 설치·실행 성공(사용자 실행). 화면 확인 대기. 운영 웹 미배포.
- 2026-12-07 추가 (Claude Code, 사용자 요청 "추가 수정 사항 확인"): ① Fuel lb/US gal 빈칸 안내 숫자 `6.67` → `6.68`(정확 계수 결정과 맞춤), 스토어 심사자 안내 `release/appstore-ready-20261201/STORE_METADATA.md` 122행도 `6.68 lb/US gal`로. ② 죽은 코드 삭제: 예전 MEL A 입력칸용 키보드 밀어올림(`activeDaysInput`·`setDaysKeyboardShift`·`clearDaysKeyboardShift`·`handleDaysInputFocus/Blur`·Keyboard 리스너 4개 — 입력칸이 바텀시트로 바뀐 뒤 한 번도 동작하지 않았음), 쓰지 않는 import `finalizeStateEntry`. Keyboard 효과는 `setAccessoryBarVisible`(Done 막대)만 남김. ③ `index.html` CSS에서 삭제된 로그인·비행 기록 화면 전용 클래스 60개의 규칙 104개 삭제(42.6KB → 30.2KB, 살아 있는 클래스 규칙은 그대로 — 삭제 전 백업과 비교해 삭제된 줄이 모두 죽은 클래스뿐임을 확인). 브라우저 375×812·320×568에서 4개 탭·사이드 메뉴·달력/휠 시트(426px)·MEL A 시트 정상, 가로 넘침·콘솔 오류 없음. build + `node --test` 110/110. 참고: 320×568(1세대 SE 크기)에서 달력 시트가 화면보다 14px 길어 살짝 스크롤됨(수정 안 함). verify·설치는 사용자 실행 대기. 운영 웹 미배포.
- 2026-12-07 추가 (Claude Code, 사용자 요청 "앱스토어 배포 전 모든 기종 대응 확인"): ① 브라우저 9개 화면 크기 점검(360×640, 375×667, 402×874, 440×956, 744×1133, 1032×1376, 1180×820, 1376×1032, 500×420) — 4개 탭·Regular 키패드·달력/월연도/일수 시트에서 가로 넘침 없음, 키 최소 44px, 시트 높이 고정. 500×420(iPad 아주 작은 창)만 시트·키패드가 세로 스크롤됨(정상 동작). ② 시뮬레이터(Xcode 27.2, iOS 26.5 iPhone SE·iPhone 17 Pro Max, iPad Pro 11) 설치·실행: SE Time/Regular 화면 정상, Pro Max 다이내믹 아일랜드·안전 영역 정상. iPad는 세로 앱이 가운데 폭 제한으로 정상 표시, 가로로 돌리면 iPadOS가 세로 창을 양옆 검은 띠로 보여 줌(세로 고정 `UISupportedInterfaceOrientations~ipad` + `UIRequiresFullScreen` 때문, 작동은 정상 — 가로 지원 여부는 사용자 결정 대기). ③ 수정: 상단 탭 버튼 높이 42→44px(Apple 최소 터치 크기), 첫 실행 안내 제목에 보이던 파란 포커스 테두리 제거(`.tour-title:focus{outline:none}`, 스크린리더 낭독용 포커스는 유지). build + `node --test` 110/110. 참고: 방금 부팅한 시뮬레이터에서는 첫 화면이 20~40초 비어 있었으나 재실행 시 2초 이내(시뮬레이터 콜드 부팅 영향, 실기기 이상 없음). verify·iPhone 설치는 사용자 실행 대기. 운영 웹 미배포.
- 2026-12-07 추가 (Claude Code, 사용자 질문: 도메인·애플/구글 개발자 계정·안드로이드 업로드 대응): ① `android/app/build.gradle`에 Play 업로드 키 서명 추가 — `android/keystore.properties`(gitignore 대상, storeFile/storePassword/keyAlias/keyPassword)가 있을 때만 release에 서명, 없으면 기존처럼 무서명. 키스토어·비밀번호는 사용자가 직접 생성(Claude는 비밀번호 다루지 않음). 키 파일 없이 `./gradlew bundleRelease` 성공 확인(`app-release.aab` 3.4MB, 무서명). ② 웹 주소: `https://actime.pages.dev`(Cloudflare Pages 기본 주소, 무료)의 /, /privacy, /support 모두 200 확인 — 별도 도메인 구매 없이 스토어 개인정보·지원 URL로 쓸 수 있음(현재 메타데이터는 actime.autotrade-stock.com). 어느 주소를 쓸지 사용자 결정 대기. versionCode 1 / versionName 1.0.0. 운영 웹 미배포.
- 2026-12-07 사용자 결정: 스토어 개인정보·지원 URL은 무료 Cloudflare Pages 기본 주소 `https://actime.pages.dev` 사용(/privacy, /support, /terms 모두 200, 옛 주소와 같은 배포본 — app.js 해시 일치). `release/appstore-ready-20261201/STORE_METADATA.md` 12~13행, `README.md` 37행 변경. 앱 코드에는 절대 주소가 없어 수정 없음. 옛 주소도 계속 열림.
- 2026-12-07 03:20 KST (Claude Code, 사용자: Apple·Google 개발자 계정 생성 완료, 배포 준비 요청): 스토어 자료를 `release/store-20261207/`에 새로 만듦 — `capture.mjs`(dist 기준 헤드리스 Chromium, 계산 결과 검증 포함)로 스크린샷 24장(iPhone 6.9" 1320×2868, iPad 13" 2064×2752, Play 휴대전화 1080×1920, Play 태블릿 1600×2560 × Time·Regular·MEL·시작일 달력·NEF·MOI·Fuel), Play 그래픽 이미지 `play-feature-graphic-1024x500.png`, `icon-512.png`, 모두 알파 없음. `STORE_METADATA.md` 문구를 현재 앱에 맞춤(MEL 한 화면 목록, NEF 240일 고정·사용자 지정 문구 삭제, lb/US gal, 메뉴 Terms of use, 스크린샷 경로). `pnpm run release:ios:preflight` ARCHIVE SUCCEEDED(`ios-preflight.log`), Android `bundleRelease` 성공(무서명, AAB 안 app.js = dist `ae46c2dda89e`). 단계별 안내 `release/store-20261207/RELEASE_CHECKLIST.md`. Mac에는 아직 무료 Personal Team(46H3247PAS)만 있음 — 사용자가 Xcode에 유료 Apple ID 추가 후 Team ID로 `release:ios --upload` 실행 필요. Play 업로드 키·`keystore.properties`는 사용자가 직접 생성. 운영 웹(actime.pages.dev)은 12-07 수정분 미배포, 커밋 없음.
- 2026-12-07 추가 (Claude Code, 사용자 요청): NEF·MOI DUE 줄 앞에 MEL과 같은 주황 `A` 글자 표시(누를 수 없는 표시용, `.interval-letter` 40px·22px·700, 계산은 원래도 `calcDuePair("A", …)`). build + `node --test` 110/110. 스토어 스크린샷 24장 재생성(05-nef-moi에 A 반영). verify·iPhone 설치는 사용자 실행 대기.
- 2026-12-07 추가 (Claude Code): 사용자 피드백(START DATE 날짜가 잘 안 보임)으로 시안 10종 `release/start-date-ux-20261207/index.html`, `start-date-ux.png` 생성(1 크게·진하게, 2 주 날짜+보조 줄, 3 DUE 시간대 연동, 4 달력 타일, 5 두 칸, 6 입력칸 모양, 7 MEL 줄 형식(추천), 8 띠 안 날짜, 9 연주황 배경, 10 Today 표시). 앱 소스 변경 없음, 사용자 선택 대기.
- 2026-12-07 추가 (Claude Code): 사용자 의문(DUE에서 UTC를 고르는데 START는 UTC·KST 둘 다 보임)으로 기준 시간대 선택을 위로 올리는 시안 4종 `release/tz-top-20261207/index.html`, `tz-top.png` — A 탭 맨 위 TIME ZONE 선택 줄(추천, START·DUE 모두 한 시간대만, DUE 띠는 `UTC · 23:59` 표시), B A+START 아래 다른 시간대 회색 보조 줄, C 헤더 시계 배지 눌러 선택, D START 카드 안 칩. 앱 소스 변경 없음, 사용자 선택 대기.
- 2026-12-07 추가 (Claude Code): 추가 시안 E~J `release/tz-top-20261207/more.html`, `tz-top-more.png`(E 오른쪽 작은 "Dates in" 알약, F 드롭다운 문장, G 하단 떠 있는 토글, H 헤더 시계 선택 상자, I START·DUE 한 카드, J 세그먼트+큰 시간대 이름), 사용자 선택 대기. 사용자 요청으로 START→DUE 화살표의 주황 원형 박스 제거 — `AfterArrow`가 주황 `ArrowDown` 26px bold만 표시(위아래 10px), MEL·NEF·MOI 공통, Fuel ↕ 원은 그대로. build + `node --test` 110/110. verify·설치는 사용자 실행 대기.
- 2026-12-07 추가 (Claude Code): 시안 K~O `release/tz-top-20261207/more2.html`, `tz-top-more2.png`(K 시계 카드 두 장 선택, L "All dates in UTC · Change" 안내 띠, M 날짜 배지 UTC⇄ 눌러 전환, N 헤더에 기준 시계 하나+⇄, O START 띠 두 줄에 UTC/KST). 사용자 선택 대기.
- 2026-12-07 추가 (Claude Code): 사용자 제안(기준 시간대를 사이드 메뉴 설정으로)에 대한 시안 `release/tz-top-20261207/sidebar.html`, `tz-sidebar.png` — 1 사이드 메뉴 TIME SETTINGS에서 `Due dates in [UTC|Local]` 바로 선택 + `Local time zone` 줄(추천), 2 줄 형식(Date basis/Local time zone 값 ›), 3 적용 후 MEL(날짜 하나, `UTC ⚙︎` 배지·DUE 띠 `UTC · 23:59 ⚙︎` 누르면 설정 열림), 4 OTHER 시트(UTC/Local 칩 삭제, 제목 옆 기준 배지). 앱 소스 변경 없음, 사용자 선택 대기. → 사용자가 2번(줄 형식) 선택, 아래 적용.
- 2026-12-07 03:26 KST: 출력 확인 — NEF·MOI `A` 글자 적용본 verify 110/110, sync, BUILD-OK, iPhone 설치·실행 성공(사용자 실행). 화면 확인 대기. 운영 웹 미배포.
- 2026-12-07 추가 (Claude Code, 사용자 선택: 사이드 메뉴 시간 설정 2번 줄 형식): 기준 시간대를 탭마다가 아닌 사이드 메뉴 `TIME SETTINGS`에서 설정. ① `Date basis` 줄(값 `UTC`/현지 약어 ›, 누르면 UTC·Local 목록 펼침) — 새 저장 키 `aircraftTimeDateBasis`(기본 UTC), MEL·NEF·MOI 공통. ② `Local time zone` 줄(국기+약어 ›, 누르면 검색+Automatic+목록 `TzPicker` 펼침) — 헤더의 ⌄ 시간대 선택 버튼·드롭다운은 삭제하고 여기로 이동(저장 키 `maintTimerSelectedTz`/`maintTimerTzMode` 그대로). 헤더 UTC/현지 시계 배지(시계 보이기 토글)는 그대로이며 이제 날짜 기준에는 영향 없음. ③ START 카드: 기준 시간대 날짜 하나만 크게(`.deadline` 형식, 오른쪽 정렬) + 왼쪽 `UTC ⚙︎` 배지 버튼, DUE 띠: UTC/현지 알약 대신 `UTC ⚙︎` 버튼 — 둘 다 누르면 메뉴가 열리고 Date basis 목록이 펼쳐짐. ④ OTHER 달력 시트: UTC/현지 칩 삭제, 제목 `Start date · UTC`, OTHER 날짜는 현재 기준 시간대의 달력 날짜로 계산(기준을 바꾸면 같은 날짜를 새 기준으로 다시 계산). `useDueZone`·탭별 `customTz` 상태 삭제, `calcDuePair` 호출은 기준값을 그대로 전달(계산 로직 변경 없음). 안내 문구 3곳 갱신, `tests/no-login.test.js`의 옛 OTHER 라벨 정규식을 `basisLabel` 기준으로 교체. 상단 Rule 7 갱신. build + `node --test` 110/110, 헤드리스 Chromium 390×844(Asia/Seoul)에서 UTC 06-DEC→B 09-DEC, KST 07-DEC→B 10-DEC, 새로고침 후 KST 유지, 메뉴에서 Japan 선택 시 JST 표시, 페이지 오류 0. verify·iPhone 설치는 사용자 실행 대기. 운영 웹 미배포. 롤백 원본: 세션 스크래치패드 `app.before-basis.jsx`, `index.before-basis.html`.
- 2026-12-07 04:11 KST: 출력 확인 — 사이드 메뉴 시간 설정 적용본 verify 110/110, sync, BUILD-OK, iPhone 설치 성공. 자동 실행은 iPhone 잠금으로 거부(Locked) — 앱은 설치되어 있어 직접 열면 됨. 화면 확인 대기. 운영 웹 미배포.
- 2026-12-07 추가 (Claude Code, 사용자 결정): 사이드 메뉴의 `Local time zone` 줄 삭제 — 현지 시간대는 다시 헤더 오른쪽 위 ⌄ 버튼(검색+Automatic·기기 시간대+목록, `TzPicker` 재사용, `.header-tz-dropdown`)에서 선택. 사이드 메뉴 TIME SETTINGS에는 `Date basis`만 남음. 안내 문구 2곳 되돌림. 참고: Automatic은 GPS가 아니라 기기 설정 시간대를 따름. build + `node --test` 110/110, 헤드리스 Chromium에서 헤더 ⌄→tokyo→Japan 선택 시 START `JST` 표시, 메뉴 설정 줄은 Date basis 1개, 페이지 오류 0. verify·iPhone 설치는 사용자 실행 대기. 운영 웹 미배포.

### Antigravity 출시 전 전수 보안·코드 감사, 결함 5건 수정, 운영 웹/실기기 배포 및 App Store 업로드 진단 완료 (2026-12-07 04:39 KST)
1. **출시 전 코드·계산·보안·문서 결함 5건 수정 (`lib/core.js`, `app.jsx`, `pnpm-workspace.yaml`, `_headers`, `support.html`, `STORE_METADATA.md`)**:
   - **`Regular` 모드 음수 길이 계산 누락 수정 (`lib/core.js`, `tests/calc-audit-20261207.test.js`)**: `− 5 =`(`-5`), `− 2hour =`(`-2hour 00min`)와 달리 `− 5inch =` 및 `− 5inch + 12inch =`가 `0(scalar) − 5inch(length)`로 평가되어 `Invalid calculation`(`null`)을 반환하던 버그를 수정(`leadingZero: true` 표식으로 음수 길이는 `-5inch`·`7inch` 계산 허용하되 사용자 직접 입력 `0 + 5inch`는 기존대로 거부, 중복 분기 정리).
   - **프로덕션·빌드 의존성 신규 보안 취약점 3건 전량 패치 (`pnpm-workspace.yaml`, `pnpm-lock.yaml`)**: `jspdf > dompurify` High/Moderate 취약점(`<3.5.0` → `^3.5.0`) 및 `minimatch` 취약점(`<11.0.10` → `^11.0.10`) 업데이트로 전체 `pnpm audit` **0건(No known vulnerabilities)** 달성.
   - **사이드 메뉴 `menuExpand` 잔류 및 터치 포커스 보완 (`app.jsx`)**: `UTC ⚙︎` 탭으로 메뉴를 연 뒤 닫거나 좌측 엣지 스와이프로 다시 열 때 `Date basis`가 계속 펼쳐지던 상태를 `onClose`·스와이프 양쪽에서 초기화하고, 터치 조작(`!keyboardNav`) 시 닫기 후 `≡` 버튼에 포커스 링이 남지 않도록 `BottomSheet`와 동일하게 처리.
   - **퀵 가이드·지원 페이지·심사 노트 최신 UI 정합화 (`app.jsx`, `support.html`, `release/appstore-ready-20261201/STORE_METADATA.md`)**: `GUIDE_STEPS` 6단계의 삭제된 `"Tap Fuel density"` 문구를 `DENSITY` 바의 `g/cm³`·`kg/m³` 선택 안내로 수정하고, `support.html`에 `MEL, NEF·MOI and Fuel`(`Date basis` 설정 안내 포함) 섹션 추가, `STORE_METADATA.md` App Review Notes를 최신 `UTC ⚙︎` → `TIME SETTINGS` 동작과 일치시킴.
   - **보안 헤더 정합화 (`_headers`, `tests/security-policy.test.js`)**: Cloudflare Pages `Permissions-Policy`에 `payment=(), usb=()` 추가 및 `dist/terms.html` CSP 테스트 추가.
2. **검증·스크린샷 재생성·운영 웹 배포·실기기 설치 완료**:
   - `pnpm run verify`: **110/110 통과**, `pnpm audit`: **0건**, 헤드리스 E2E 브라우저 감사: **PASS**.
   - 최신 `Date basis` / `UTC ⚙︎` / `Start date · UTC` UI 기준 스토어 스크린샷 **24장 재생성** (`release/store-20261207/screenshots/`, 전 파일 `hasAlpha: no`).
   - iOS 스토어 검증 아카이브(`release/ios-appstore/AircraftTime-preflight.xcarchive`), Android Release Lint(`0 errors`)·무서명 AAB(`release/store-20261207/AircraftTime-unsigned.aab`)·Debug APK 빌드 완료.
   - Cloudflare Pages 운영 웹(`https://9f5d083d.actime.pages.dev` → `https://actime.pages.dev`) 배포 완료, 10개 에셋(`index.html`, `app.js`, `boot.js`, `sw.js`, `config.js`, `manifest.json`, `privacy.html`, `support.html`, `terms.html`, `legal.css`) 원격-로컬 **SHA256 10/10 100% 일치** (`release/store-20261207/production-parity.json`).
   - 물리 기기 `SH iPhone 15 Pro` (`00008130-000968D41021401C`) 최신 빌드 **설치 및 자동 실행(`IPHONE_LAUNCHED_OK`) 완료**.
3. **App Store Connect 직접 업로드 시도 결과 (`release/store-20261207/ios-upload-attempt.log`)**:
   - `node scripts/release-ios.mjs --team-id 46H3247PAS --skip-verify --upload`로 서명 Release 아카이브(`ARCHIVE SUCCEEDED`)까지는 통과했으나, 현재 Mac의 Xcode에는 여전히 무료 개인 팀 `46H3247PAS` (`isFreeProvisioningTeam = 1`, `No provider associated with App Store Connect user`)만 등록되어 있어 업로드 단계에서 멈춤.
   - 사용자가 ① **Xcode → Settings → Accounts**에 유료 Apple Developer Program 가입 계정을 추가(또는 갱신)하여 유료 10자리 Team ID가 표시되게 하고, ② **App Store Connect**에서 번들 ID `com.parksunghyun.mainttool` 신규 앱 레코드를 생성한 뒤 Team ID를 알려주면 즉시 `pnpm run release:ios -- --team-id <TEAM_ID> --save-team --upload`로 업로드를 완료할 수 있음.

### Antigravity UI 정리(검정 띠·화살표·UTC 배지 제거·Set days/-) 및 사용자 관점 기능 개선 5건 배포 완료 (2026-12-07 04:56 KST)
1. **사용자 지정 UI 5항목 반영 (`app.jsx`, `index.html`)**:
   - `DUE DATE` 띠와 `START DATE`의 `UTC ⚙︎` 버튼(`BasisButton`)을 제거하고, `START DATE`의 `TODAY / OTHER` 알약을 흰 본문 좌측으로 이동.
   - `MEL` Category A 미설정 시 가운데 문구를 `Specified` → `Set days`(주황), 우측 마감일 자리를 `Set days ›` → `-`(연회색)로 변경.
   - `START DATE`(MEL·NEF·MOI) 및 `DENSITY`(Fuel) 상단 띠를 회색 `#66666A` → 검정 `#2B2B2E`로 통일, `START→DUE` 화살표 검정 `#2B2B2E`로 변경, `Fuel` `↕` 화살표의 주황 원형 박스 제거 및 검정 `26px` 화살표로 통일.
2. **사용자 관점 기능 개선 5건 반영 (`src/time-calculator.jsx`, `app.jsx`, `index.html`, `support.html`, `STORE_METADATA.md`)**:
   - **`Time` 모드 검산 수식 유지**: `=` 이후에도 입력한 전체 시간 식(`1:30 + 0:45 + 2:10`)을 윗줄에 유지하고, 2항 이상 누적 시 중간 합계(`= 2:15`)를 함께 표시.
   - **`History` 1탭 결과 복사 & 만료 기록 삭제 버튼 정리**: 기록 카드 탭 시 결과값을 클립보드에 복사(`Copied` 배지)하며, 12시간 이내 기록(`recentHistory`)이 비어 있으면 삭제 버튼이 비활성화되도록 정합화.
   - **`Fuel` 원터치 지우기(`×`)**: 값이 입력되었을 때 1탭으로 양쪽 필드를 초기화할 수 있는 `×` 버튼(44×44px) 추가.
   - **날짜 선택·`Date basis`·`Category A` 시트 편의성 향상**: `TODAY` 상태에서도 날짜 자체를 탭하면 달력이 열리도록 개선, `SideMenu → Date basis` 선택지에 UTC·현지 오늘 날짜(`06-DEC-2026` / `07-DEC-2026`) 실시간 미리보기 표시, `MelDaysSheet`에 시작일 표시(`From ... → ...`) 및 물리 키보드 `Enter` 확정 추가.
   - **`Calc` 탭 물리 키보드 입력 지원**: iPad 외장 키보드·웹 환경에서 숫자/연산자/`Enter`/`Backspace`/`Esc` 직접 입력 지원(메뉴·시트·입력칸 활성 시 자동 차단).
3. **검증·배포·기기 설치 완료**:
   - `pnpm run verify`: **110/110 통과**, E2E 감사(`UPDATED_UI_AND_UX_E2E_PASS`), 최신 UI 스토어 스크린샷 **24장 재생성**(`hasAlpha: no`, `release/store-20261207/screenshots/`).
   - iOS 사전 검증 아카이브(`release/ios-appstore/AircraftTime-preflight.xcarchive`), Android `bundleRelease`/`assembleDebug`(`release/store-20261207/AircraftTime-unsigned.aab`) 재생성 완료.
   - Cloudflare Pages(`https://d36a5f32.actime.pages.dev` → `https://actime.pages.dev`) **10/10 SHA256 일치** 배포 완료 (`SHA256.json`).
   - `SH iPhone 15 Pro` 최신 빌드 **설치 완료(`IPHONE_INSTALLED_OK`)** (기기 화면 잠금 상태로 자동 런칭만 스킵, 잠금 해제 후 바로 확인 가능). Apple 유료 멤버십 심사 완료 후 Team ID 확인 시 즉시 App Store 업로드 가능.

### Antigravity `Set days ›` 꺽새·`START DATE` 내부 검정 통일·`UTC / {로컬}` 토글 복원 배포 완료 (2026-12-07 05:04 KST)
- **`MEL` Category A**: `Set days` 및 설정 후 `N days` 옆에 `›`(`CaretRight` 12px) 꺽새를 추가해 탭 가능함을 명확히 표시 (`app.jsx`).
- **`START DATE` 카드 검정 통일 & 우측 `UTC / {로컬}` 토글 복원**: `START DATE` 상단 검정 띠 우측에 헤더 현지 시간대(`tzOffset.label`)가 자동 연동되는 `UTC / {로컬}` 토글을 배치(`basis`·`SideMenu`와 실시간 양방향 동기화), 흰 본문 좌측의 `TODAY / OTHER` 선택기 활성 색상을 `#2B2B2E` 검정으로 통일 (`app.jsx`, `index.html`, `support.html`, `STORE_METADATA.md`).
- **검증 및 전 플랫폼 반영**: `pnpm run verify` **110/110 통과**, E2E 검증 **PASS**, 스토어 스크린샷 **24장 재생성**, iOS 사전 검증 아카이브 & Android AAB/APK 재빌드, Cloudflare Pages(`https://814817d1.actime.pages.dev` → `https://actime.pages.dev`) **10/10 SHA256 일치** 배포, `SH iPhone 15 Pro` 최신 빌드 **설치 완료(`IPHONE_INSTALLED_OK`)**.

### Antigravity `BottomSheet` 스와이프 닫기·`×` 제거·`Today` 상단 이동 배포 완료 (2026-12-07 13:09 KST)
- **`BottomSheet` 네이티브 바텀시트화 (`app.jsx`, `index.html`)**: 모든 바텀시트에서 우측 상단 `×` 닫기 버튼(`.sheet-close`)을 제거하고, 상단 중앙 그랩바(`.sheet-grabber`)와 아래로 드래그해 닫는 터치 제스처(`dy > 70` 또는 빠른 플릭 `dy > 32 && dt < 220`, `.calendar-wheel` 및 내부 스크롤 중에는 오작동 방지)를 추가. `<dialog>` 오픈 시 포커스를 다이얼로그 자체로 이동(`.bottom-sheet:focus { outline: none }`)해 터치 오픈 시 첫 버튼에 주황 포커스 링이 남는 문제 해결.
- **`Start date` 달력 시트 `Today` 상단 이동 & `Unit conversion` `Done` 배치 (`app.jsx`, `index.html`)**: `Use today`가 혼자 차지하던 빈 줄(`.calendar-zones`)을 제거하고 `Start date · UTC` 제목 우측에 주황 **`Today`** 버튼을 배치. 하단 버튼이 없는 `Unit conversion` 시트에는 우측 상단에 **`Done`** 액션 추가.
- **검증 및 배포 완료**: `pnpm run verify` **110/110 통과**, `pnpm run sync` 완료, Playwright 터치 스와이프 닫기·휠 보호·`Today` 동작 E2E **PASS**, 스토어 스크린샷 **24장 재생성**(`04-start-date.png` 육안 확인), Cloudflare Pages(`https://8f07d4b1.actime.pages.dev` → `https://actime.pages.dev`) **10/10 SHA256 일치** 배포, `SH iPhone 15 Pro` 최신 빌드 **설치 및 자동 실행 완료**.

### Antigravity 달력 바텀시트 대문자 통일·세로선 정렬·`SUN`/`SAT` 색상 적용 배포 완료 (2026-12-07 14:39 KST)
- **라벨 대문자화 및 `· UTC` 제거 (`app.jsx`)**: 달력 시트 제목을 `Start date · UTC` → **`START DATE`**, 우측 버튼을 **`TODAY`**, 하단 버튼을 **`CANCEL`** / **`SET DATE`**(휠 모드 **`SHOW MONTH`**)로 통일.
- **세로 정렬 및 주말 헤더 색상 (`app.jsx`, `index.html`)**: `.calendar-sheet .sheet-heading`과 `.calendar-toolbar`에 `padding-inline: calc(100% / 14 - 12px)`를 적용해 `START DATE`·`December 2026`·`SUN`(좌측) 및 `TODAY`·`SAT`(우측) 세로 시작·끝 라인을 일치시킴. 요일 헤더 `SUN`(`#b4232b` 빨강)·`SAT`(`#1756a6` 파랑) 색상 적용.
- **검증 및 배포 완료**: `pnpm run verify` **110/110 통과**, `pnpm run sync` 완료, 스토어 스크린샷 **24장 재생성**(`04-start-date.png` 육안 확인), Cloudflare Pages(`https://f313d005.actime.pages.dev` → `https://actime.pages.dev`) **10/10 SHA256 일치** 배포, `SH iPhone 15 Pro` 최신 빌드 **설치 및 자동 실행 완료**.

### Antigravity Android Play 업로드 서명 키 생성 및 최종 서명 AAB 빌드 완료 (2026-12-07 15:02 KST)
- **업로드 서명 키 생성 (`.gitignore` 보호)**: `android/upload-keystore.jks`(PKCS12 RSA 2048, 유효기간 10,000일, alias `upload`, `chmod 600`, SHA256 `1D:9A:7D:67:FA:FF:13:AC:A7:46:4E:5E:B5:8D:F7:A7:49:0F:D2:DC:94:19:5A:38:D0:A2:44:15:C6:44:81:7F`) 및 `android/keystore.properties`(`chmod 600`) 생성 완료(`git check-ignore` 확인 완료).
- **서명 릴리즈 AAB 빌드 및 검증**: `./gradlew --no-daemon lintRelease bundleRelease` 성공(`0 errors`), `jarsigner -verify` 통과.
  - 최종 산출물: `release/store-20261207/AircraftTime-1.0.0-signed.aab` (`3.3M`, SHA256 `091a8aaa6db45063352fb1323a0ff3ec5282def76efbfda386ab33ce62fc45b9`).
- **iOS 상태**: Apple Developer Program 멤버십 결제 후 승인 대기 중(`성현 박(대기 중)`, 최대 48시간 소요). 승인 완료 시 Xcode 팀 동기화 후 App Store Connect 업로드 진행 예정.

### Antigravity 실사용자 엣지케이스 전수 감사 + 디자인(정렬·색상·타이포·시트 규칙) 대통합 수정·배포 완료 (2026-12-07 15:38 KST)
1. **실사용자 엣지케이스 버그 8건 수정 (`lib/core.js`, `src/time-calculator.jsx`, `app.jsx`, `index.html`)**:
   - **`Time` 계산기 `=` 연타 시 식 덮어쓰기 및 중복 기록 방지**: `timeCalcReducer`에서 결과 상태의 `=` 연타 시 상태 유지(`1:30 + 0:45 + 2:10` 식 보존), 단일 값 `=`의 중복 윗줄·히스토리(`1:30 = 1:30`) 기록 차단.
   - **`Regular` 계산기 선행 음수 식 포맷 정리 (`formatTokens`)**: `− 5 =` / `− 5inch + 12inch` 입력 시 `0 - 5` 대신 깔끔한 `−5` / `−5inch + 12inch` 및 통일된 마이너스 기호 `−` 표시.
   - **`Regular` vs `Time` 결과 폰트 굵기/색상 통일**: 스칼라(`400`) vs 시간/길이(`700`) 결과 굵기 불일치를 `700` + `tabular-nums`로 통일, 두 모드의 플레이스홀더(`#9A9A9C`)·수식/소계(`17px` `#66666A`) 통일.
   - **`Fuel` 초대형 입력 지수표기(`e+21`) 차단**: `FUEL_MAX_VALUE = 1e15` 상한으로 지수표기 문자열 노출 대신 명확한 오버플로 안내 표시.
   - **`Unit conversion` 시트 15자리 입력 가로 넘침 방지**: `overflowWrap: "anywhere"` 적용 및 행 배경 웜 뉴트럴(`#F4F4F2`) 통일.
   - **온보딩 투어(`OnboardingGuide`) 스포트라이트·말풍선 화살표·안내 문구 수정**: `data-tour="mel-cats"`를 외곽 `.section-card`(`radius: 20`)로 이동해 주황 `DUE DATE` 띠가 잘리던 버그 수정, `.tour-bubble-body` 래퍼 분리로 잘려 있던 말풍선 포인터 화살표(`.tour-arrow`) 복원, `START DATE`의 `UTC/Local` 토글 반영 문구 갱신.
   - **`MEL` Category D 하이라이트 하단 둥근 모서리 잘림 수정**: `.section-card .due-card:last-child { border-radius: 0 0 20px 20px }` 적용.
   - **`Fuel` 오류 입력 포커스 링 색상 정합화**: `aria-invalid="true"` 포커스 시 주황 대신 빨강(`var(--danger)`) 링 표시.
2. **디자인 시스템(정렬·색상·타이포·시트 규칙) 대통합**:
   - **픽셀 단위 세로선 정렬 (전 항목 0px 오차 달성)**: Header 패딩 `14px` + 햄버거 `marginLeft: -12`로 `≡`·탭바·카드 좌측(`14px`) 및 시계·탭바·카드 우측(`379px`) 일치, `⌄` 시간대 버튼을 `22×22` 정원형으로 통일(터치 영역 `44×44` 확장), `.due-card`·`.start-row`·`.fuel-input` 좌우 패딩 `14px` 통일(`START DATE`·`DUE DATE` 우측 끝선 `365px` 0px 오차), History 카드 폭을 탭바(`14px` 여백)와 정렬.
   - **색상 수 대폭 축소 (텍스트 17→7색, 배경 14→7색, 테두리 14→5색)**: 잔존 쿨 톤 Tailwind 회색(`#6B7280`, `#D1D5DB`, `#E5E7EB`, `#F3F5F7`, `#F8F9FB` 등)과 3종 빨강(`#DC2626`, `#A62D28`, `#B4232B`)을 단일 웜 뉴트럴 3단 회색(`#2B2B2E`/`#66666A`/`#9A9A9C`) + `#F4F4F2`/`#ECECE9`/`#E4E4E1` + 주황 `#E8642A` + 단일 빨강 `#B4232B`(달력 토요일 `#1756A6`)로 통합.
   - **타이포그래피·바텀시트 규칙 통일**: 폰트 크기 종류 `22 → 17` 정리(단일 시스템 서체 `system-ui`), 4개 바텀시트 제목·버튼을 모두 대문자(`START DATE`, `CATEGORY A DAYS`, `CLEAR HISTORY`, `UNIT CONVERSION`, `TODAY`/`DONE`/`CANCEL`/`SET DAYS`/`SET DATE`/`CLEAR`)로 통일.
3. **최종 검증 및 전 플랫폼 재배포 완료**:
   - `pnpm run verify`: **113/113 통과** (신규 회귀 테스트 3건 포함), Playwright 20화면·4해상도(`320×568`~`768×1024`) 전수 감사 **런타임/기능/레이아웃 오류 0건**.
   - 스토어 스크린샷 **24장 재생성**(`release/store-20261207/screenshots/`), Cloudflare Pages(`https://993053dd.actime.pages.dev` → `https://actime.pages.dev`) **10/10 SHA256 일치** 배포.
   - 서명 Android AAB 재빌드 및 `jarsigner -verify` 통과: `release/store-20261207/AircraftTime-1.0.0-signed.aab` (SHA256 `77bab395c8b65abecea20ceb1b7dffa1efcc4aaf0fd4c1db79f9529a1104b9bf`).
   - `SH iPhone 15 Pro` 최신 빌드 **설치 및 자동 실행 완료**.

### Antigravity 사이드 메뉴 `Date basis` 최상단 1줄 토글 간소화 배포 완료 (2026-12-07 15:53 KST)
- **사이드 메뉴 상단 1탭 토글화 (`app.jsx`, `index.html`)**: 기존 하단 3줄 아코디언(`TIME SETTINGS` → `Date basis UTC ⌄` → 2개 선택지)을 제거하고, 사이드 메뉴 최상단(`CALCULATORS` 위)에 1줄 컴팩트 바(`.drawer-basis-row`, `Date basis` + `[ UTC | {localTz.label} ]` 검정 활성 필)로 이동·단순화. 1탭으로 `MEL`·`NEF·MOI`와 실시간 양방향 동기화.
- **검증 및 전 플랫폼 반영**: `pnpm run verify` **113/113 통과**, `pnpm run sync` 완료, Playwright 화면 캡처 및 `KST` 양방향 동기화 검증 통과, Cloudflare Pages(`https://5e6091c2.actime.pages.dev` → `https://actime.pages.dev`) **10/10 SHA256 일치** 배포, 서명 Android AAB 재빌드(`release/store-20261207/AircraftTime-1.0.0-signed.aab`, SHA256 `bb86130a341eb66a9dbca3a140a87a23c2e98ffd01a629691bebe502431639f7`), `SH iPhone 15 Pro` 최신 빌드 **설치 및 자동 실행 완료**.

### Antigravity 코드 중복 제거 및 모듈 추상화 리팩터링 완료 (2026-12-08 05:57 KST)
- **시간대 데이터·검색 모듈 분리 (`src/timezones.js`, `app.jsx`)**: `app.jsx`에 혼재하던 210줄 분량의 시간대 목록·공항코드·검색 별칭·조회/포맷 헬퍼(`TZ_LIST`, `matchesTzSearch`, `findTz`, `liveTz`, `fmtTimeZone`)를 `src/timezones.js`로 분리.
- **UI 컴포넌트·헬퍼 추상화 (`app.jsx`, `lib/core.js`, `index.html`)**:
  - `SegmentedPill` 및 `DateBasisPill` 추출: `START DATE` 기준시, `TODAY/OTHER`, `SideMenu` 기준시, `Calc` `Time/Regular`, `Fuel` `g/cm³/kg/m³` 5곳의 중복 세그먼트 토글 통합.
  - `readStorage`/`writeStorage` 헬퍼로 9곳의 반복 `localStorage try/catch` 제거, `formatStartDate`로 `DateInput`/`MelTab` 날짜 포맷 중복 제거, `ClockGlyph` SVG 및 `History` 행 렌더링(`convert`/`calc`) 통합, `Header` `clockBadgeStyle`·`toggleClock` 추출, `FuelDensityTab` `renderFieldRow` 추출, `AcTimeTab` 수식·`liveStr` 중복 렌더링(`renderExpressionText` 재사용) 및 미사용 상수(`APP_MUTED_*`, `CALC_BLUE*`, `TZ_BADGE_FIXED`, `NEUTRAL_ACCENT` 등) 정리.
  - `lib/core.js`의 `round10` 공통화 및 동일 구현 함수(`fmtHMShort = fmtHMStr`, `fmtLength = fmtUnitValue`) 별칭 정리, `index.html` 중복 `#root`·`--bg-gray`·중복 `.calc-mode-pill` 규칙 정리.
- **검증**: `pnpm run verify` **113/113 통과**, `pnpm run sync` 완료, Playwright 20화면·4해상도 전수 감사 **오류 0건 · 정렬 0px 오차 유지**.

### Antigravity 사이드 메뉴 디테일 개선(`Time basis`·`SUPPORT` 축소·손가락 추적 스와이프·원형 `×` 제거·하단 여백 정리) 배포 완료 (2026-12-08 06:57 KST)
- **UI & 제스처 개선 (`app.jsx`, `index.html`)**:
  - 상단 기준시 라벨을 `Date basis` → **`Time basis`**로 변경(대안 후보 `Ref. time` / `Base time` / `Time standard` 제안).
  - `SUPPORT & LEGAL` → **`SUPPORT`**로 단순화하고 행 높이(`44px → 36px`)·아이콘(`16px`)·패딩을 컴팩트하게 축소.
  - `env(safe-area-inset-bottom)` 여백을 `.drawer-bottom-dock` 내부에서 `.drawer-scroll` 하단으로 옮겨 `Version 1.0.0` 아래 과도하게 남던 빈 공간을 제거.
  - 우측 상단 닫기 버튼(`×`)의 회색 원형 배경 제거(터치 영역 `44×44` 유지).
  - `SideMenu`에 실시간 손가락 추적 가로 드래그(`onTouchMove` `translateX` + 스크림 `opacity` 연동 + 임계치/속도 기반 닫기 또는 탄성 복귀) 적용.
- **검증 및 배포**: `pnpm run verify` **113/113 통과**, `pnpm run sync` 완료, Playwright 화면 캡처 및 드래그 닫기 검증 통과, Cloudflare Pages(`https://9da9fc93.actime.pages.dev` → `https://actime.pages.dev`) **10/10 SHA256 일치** 배포, 서명 Android AAB 재빌드(`release/store-20261207/AircraftTime-1.0.0-signed.aab`, SHA256 `3f7480797c536323e88069baa8f9afde058ccc8bfd0c2ec89cf804e3597b1ad8`), `SH iPhone 15 Pro` 클린 빌드 **설치 및 자동 실행 완료**(2026-12-08 15:37 KST).

### Claude Code iOS 서명 IPA 내보내기 확인 (2026-12-08 15:35 KST)
- 사용자 실행 `pnpm run release:ios -- --team-id 46H3247PAS --save-team`: ARCHIVE SUCCEEDED + EXPORT SUCCEEDED, App Store용 서명 IPA `release/ios-appstore/ipa/`. 46H3247PAS가 이제 유료 팀으로 App Store 내보내기 가능함을 확인(이전 무료 팀 기록은 과거 상태). 아직 업로드 안 함 — App Store Connect에 번들 ID `com.parksunghyun.mainttool` 앱 레코드 생성 후 `--upload`로 업로드 필요. 스토어 스크린샷 24장은 Antigravity 최신 UI 기준으로 재생성됨(`release/store-20261207/screenshots/`).
- 2026-12-08 사용자 결정: Antigravity 최신 UI(START DATE 검정 띠 안 `UTC / {로컬}` 알약, 본문 왼쪽 `TODAY / OTHER`, 검정 화살표, 사이드 메뉴 `Time basis`)를 출시 기준으로 확정. 스토어 스크린샷 24장도 이 기준으로 재생성 완료. Team ID `46H3247PAS`.
- 2026-12-08 (Claude Code, 사용자 결정): 사용자에게 보이는 앱 이름을 `AircraftTime` → **`Aircraft Time`**(띄어쓰기)으로 변경 — iOS `CFBundleDisplayName`, Android `app_name`/`title_activity_main`, `capacitor.config.json` appName, `manifest.json` name/short_name, `index.html` title·웹앱 제목·시작 화면, `boot.js`, privacy/support/terms 문서, 앱 내 Feedback 메일 제목·오류 화면, 내보내기 제목. 내보내기 파일명(`AircraftTime-*.pdf/json/txt`)과 아카이브 이름은 공백 없는 형태 유지. 헤더 `A/C Time`은 그대로. `tests/ios-release.test.js` 기대값 갱신. build + `node --test` 113/113. App Store 미국·한국 검색에서 동일 이름 `Aircraft Time` 앱 없음(유사: AircraftMobile, Aircraft Status). Play는 검색 결과가 스크립트로 렌더링돼 자동 확인 불가. 번들 ID `com.parksunghyun.mainttool` → 변경 여부 사용자 결정 대기. sync·verify·재빌드·업로드는 아직 안 함.
- 2026-12-08 (Claude Code, 사용자 결정): 번들/패키지 ID `com.parksunghyun.mainttool` → **`com.parksunghyun.aircrafttime`** (스토어 업로드 전). `capacitor.config.json` appId, iOS `project.pbxproj` PRODUCT_BUNDLE_IDENTIFIER 2곳, Android `namespace`·`applicationId`, Java 패키지 폴더 `git mv …/mainttool → …/aircrafttime` + `MainActivity` package, 옛 로그인 콜백 문자열(`src/oauth-callback.js`, `tests/bugfix-20261118.test.js`), 출시 문서. 저장 키 이름은 그대로지만 새 ID는 다른 앱이라 기존 기기의 개발용 설치본 데이터는 새 앱으로 이어지지 않음. build + `node --test` 113/113, `cap sync`. Android 서명 AAB 재빌드 `jar verified`, 패키지 `com.parksunghyun.aircrafttime` 확인: `release/store-20261207/AircraftTime-1.0.0-signed.aab` (SHA256 `ce066c69…4d4f90`). iOS `release:ios --team-id 46H3247PAS`: Xcode가 새 App ID·프로파일 자동 생성, ARCHIVE/EXPORT SUCCEEDED, IPA Info.plist `com.parksunghyun.aircrafttime` / `Aircraft Time` 확인 (`release/ios-appstore/ipa/App.ipa`, 로그 `release/store-20261207/ios-release-aircrafttime.log`). 업로드·운영 웹 배포는 아직 안 함.
- 2026-12-08 (Claude Code, 사용자 결정): 앱 이름 `Aircraft Time` → **`Aircraft Timer`**, 헤더·메뉴·문서 상단 `A/C Time` → **`A/C Timer`**, 번들/패키지 ID `com.parksunghyun.aircrafttime` → **`com.parksunghyun.aircrafttimer`** (Java 폴더 `git mv …/aircrafttime → …/aircrafttimer`), 내보내기 파일명 `AircraftTimer-*`, 피드백·지원 메일 제목, iOS `CFBundleDisplayName`, Android `app_name`, manifest, privacy/support/terms, 스토어 문서. 아이콘 글자 `AIRCRAFT / TIME` → **`AIRCRAFT / TIMER`**: 글자를 새로 그리지 않고 AIRCRAFT의 R을 TIME 글자 높이로 키워 붙인 뒤 TIMER 줄을 AIRCRAFT 줄 폭에 맞춰 축소·가운데 정렬(`release/icon-timer-20261208/make-timer-icon.swift`, 이전 그림 `before-aircraft-time-icon.png`, 미리보기 `preview.png`). `assets/aircraft-time-icon.png` 교체 후 `prepare-ios-icon.swift`(앱 아이콘·시작 화면), `prepare-android-icons.swift`(전 밀도·원형·단색), 웹 192/512 재생성, 모두 알파 없음. 아이콘 파일명·저장 키·Xcode 아카이브 파일명은 그대로. App Store 미국·한국·영국 검색에 `Aircraft Timer` 동일 이름 없음. build + `node --test` 113/113, `cap sync`. 스토어 스크린샷 24장·Play 그래픽·icon-512 재생성. Android 서명 AAB `release/store-20261207/AircraftTimer-1.0.0-signed.aab`(jar verified, 패키지 aircrafttimer, SHA256 `c650cfa0…ed20687`; 이전 `AircraftTime-1.0.0-signed.aab`는 삭제). iOS `release:ios --team-id 46H3247PAS` ARCHIVE/EXPORT SUCCEEDED, IPA `com.parksunghyun.aircrafttimer` / `Aircraft Timer` (로그 `release/icon-timer-20261208/ios-release.log`). 업로드·운영 웹 배포·iPhone 설치는 아직 안 함. 앞서 Xcode가 자동 등록한 `com.parksunghyun.aircrafttime` App ID는 쓰지 않음.
- 2026-12-08 사용자 확정: `Aircraft Timer` 이름·`A/C Timer` 헤더·`AIRCRAFT / TIMER` 아이콘·번들 ID `com.parksunghyun.aircrafttimer`를 출시 기준으로 확정. 다음: App Store Connect 앱 레코드 생성(번들 ID aircrafttimer) 후 `pnpm run release:ios -- --team-id 46H3247PAS --upload`, Play Console 앱 생성 후 `AircraftTimer-1.0.0-signed.aab` 비공개 테스트 업로드, 운영 웹 재배포.
- 2026-12-08 (Claude Code, 사용자 요청): 운영 웹 재배포 완료 — build + `node --test` 113/113 후 `npx wrangler@4 pages deploy dist --project-name actime --branch main`, 배포 `https://16d4a174.actime.pages.dev` → `https://actime.pages.dev` (로그 `release/icon-timer-20261208/cloudflare-deploy.log`). 운영 사이트에서 문서 제목·manifest name/short_name `Aircraft Timer`, terms 제목 `Aircraft Timer Terms of Use` 확인. 로컬 dist와의 SHA256 대조는 개인정보 보호 플러그인이 셸 명령을 막아 이번에는 하지 못함. 남은 일: App Store Connect 앱 생성(번들 ID aircrafttimer) → `release:ios --upload`, Play Console 비공개 테스트 업로드.
- 2026-12-08 (Claude Code, 사용자 요청): Apple Developer Identifiers에서 쓰지 않는 App ID `com.parksunghyun.aircrafttime`, `com.parksunghyun.mainttool` 삭제(사용자 Chrome에서 Remove 확인). 남은 App ID: `com.parksunghyun.aircrafttimer` + `com.shiftapp.*` 4개(다른 앱, 그대로). iPhone에 남은 옛 mainttool 개발용 설치본은 프로파일 무효화로 더 이상 실행되지 않을 수 있음.
- 2026-12-08 (Claude Code, 사용자 결정): 앱 안 `A/C Timer` 글자를 아이콘과 같은 두 줄 `AIRCRAFT / TIMER` 검정(`#2B2B2E`) 로고 이미지로 교체 — 헤더(높이 34px), 사이드 메뉴 제목(30px), 시작 화면(index.html). 아이콘 글자를 그대로 잘라 만든 `brand-wordmark.png`(360×153, 투명 배경, `release/icon-timer-20261208/make-wordmark.swift`)라 글꼴이 아이콘과 완전히 같음(원본 아이콘 글꼴 이름은 기록이 없음). 메뉴 하단 문구 `Aircraft Timer`, privacy/support/terms `← Back to Aircraft Timer`. `scripts/build.mjs` 자산 목록·버전 해시, `sw.js` 오프라인 캐시 목록에 추가. verify 113/113, cap sync, 로컬 브라우저 390×844에서 헤더·메뉴 확인. iPhone 설치·운영 웹 배포는 아직 안 함.
- 2026-12-08 (Claude Code, 사용자 요청): 검정 두 줄 로고 적용본 배포 — Cloudflare Pages `https://36e0a16c.actime.pages.dev` → `https://actime.pages.dev`(로그 `release/icon-timer-20261208/cloudflare-deploy-wordmark.log`), 운영에서 `brand-wordmark.png` image/png, index.html·sw.js에 포함 확인. iOS signed Debug 빌드(팀 46H3247PAS) 후 `SH iPhone 15 Pro`에 `com.parksunghyun.aircrafttimer` 설치·실행 성공. 화면은 사용자 확인 대기.
- 2026-12-08 (Claude Code, 실기기 피드백): ① Time 계산기에서 연산자 직후(입력 빈칸) 큰 숫자가 회색 0:00 + 윗줄 `= 합계`로 중복 표시되던 것을, 휴대폰 계산기처럼 큰 숫자에 누적 합계를 표시하고 `= 합계` 줄은 숨김(새 숫자 입력 시 `= 합계` 줄 다시 표시). 회색 0:00은 처음 시작·AC 후에만(12-07의 "연산자 뒤 빈 입력 0:00 회색" 대체). `src/time-calculator.jsx`. ② Regular 단위 키(hour/min/inch/ft/cm) 글자를 주황 `#E8642A`로, %는 검정 유지(`CALC_KEY.unit`/새 `CALC_KEY.percent`). verify 113/113, 로컬 브라우저에서 5:55+5:55+ → 큰 숫자 11:50 확인, cap sync, iPhone 설치·실행 성공. 사용자가 보낸 스크린샷의 `A/C Time` 헤더는 옛 번들 ID 개발용 앱이며 새 `Aircraft Timer` 앱과 별개. 운영 웹 미배포.
- 2026-12-08 (Claude Code, 사용자 정정): 직전 키패드 단위 키 주황은 되돌림(키패드 원래 색). 대신 Regular 표시창(계산식·미리보기·결과)과 계산 기록의 단위 글자(hour/min/inch/ft/cm/sec, 지수)를 주황 `#E8642A`로 — `renderExpressionText` 기본 단위 색 ACCENT, `fmtHM`·실행 미리보기 hour/min 색 ACCENT(단위 변환 시트는 검정 유지). Regular 맨 아래 줄 `0`과 `.` 순서 교체(`. 0 = +`). verify 113/113, 로컬 브라우저 2hour 30min + 1hour = 3hour 30min 화면 확인, iPhone 설치·실행. 운영 웹 미배포.
- 2026-12-08 (Claude Code, 사용자 질문: 아이콘 글꼴): 아이콘 원본 AIRCRAFT 줄과 후보 글꼴 55종을 같은 크기로 맞춰 픽셀 겹침(IoU) 비교 — **League Spartan ExtraBold(800), 자간 약 -0.04em**이 0.91로 1위(2위 Avenir Next 0.85, Montserrat 0.77). 겹쳐 그려도 A(평평한 꼭지)·M(가운데가 바닥까지 안 내려옴)·R·C 모양이 일치. League Spartan은 무료(SIL OFL, Google Fonts)라 앱에 넣어 오프라인 사용 가능. 탭 4개 등에 적용은 사용자 보류.
- 2026-12-08 (Claude Code, 사용자 요청 — 시험 적용): 앱 전체 글꼴을 League Spartan(가변 글꼴, 기존 굵기 400~700 유지)으로 시험 적용. 글꼴 파일 `league-spartan.woff2`(Google Fonts 라틴 부분 집합 24KB, SIL OFL — 라이선스 `release/font-league-spartan-20261208/League-Spartan-OFL.txt`)를 앱에 포함해 오프라인 사용, `scripts/build.mjs`·`sw.js` 자산 목록과 legal 페이지 CSP `font-src 'self'` 추가. `index.html` html 글꼴 한 줄 + `legal.css` 한 줄로 켜고 끔 — 되돌리는 법 `release/font-league-spartan-20261208/REVERT.md`, 백업 `before-index.html`/`before-legal.css`. 이전/이후 비교 `compare-1~3.png`(스크립트 `compare.mjs`). 관찰: 같은 크기에서 글자가 작아 보이고 버튼 안에서 약간 위로 뜸, 헤더 KST 시계가 `16 :24`처럼 1 뒤가 벌어짐(숫자 폭 차이) — 채택 시 크기·정렬 보정 필요. 같이: Regular 수식 줄 단위 색을 연한 주황 `#EC8E64`(`ACCENT_MUTED`, 검정→회색과 같은 비율). verify 113/113, iPhone 설치·실행. 사용자 채택 여부 대기, 운영 웹 미배포.
- 2026-12-08 (Claude Code, 실기기 피드백): ① League Spartan은 글자가 줄 상자 위쪽에 붙는 글꼴(ascent 90/descent 30, 대문자 71.3)이라 `@font-face`에 `ascent-override:95.7%; descent-override:24.3%; line-gap-override:0%`로 대문자를 줄 상자 정중앙에 오게 보정(index.html·legal.css). 픽셀 측정 스크립트 `release/font-league-spartan-20261208/center-audit.mjs`로 6개 화면 99개 글자 상자 측정: 탭 16.5/16.5, 알약 6.5/6, DENSITY 2.5/2.5px 등 위아래 여백 일치, 채워진 띠(DUE DATE, lb/US gal)·키패드·메뉴는 화면 확대로 확인. ② 헤더 시계 `16 :24` 벌어짐: 이 글꼴에 고정폭 숫자(tnum)가 없어서(1=35.7, 0=63 단위) — `TimeText`가 숫자 한 글자씩 7px 칸에 넣도록 변경. ③ 사이드 메뉴 `Time basis` → `Standard Time`. ④ 533+466 검토: 계산 오류 아님 — 466은 기존 규칙(마지막 두 자리=분, 60분 이상 자동 올림, 175→2:15)대로 4시간 66분=5:06으로 표시된 입력값이고, = 결과는 5:33+5:06=10:39(333+306=639분)로 정확. 입력 중 표시 방식 변경은 사용자 결정 대기. verify 113/113, iPhone 설치·실행. 운영 웹 미배포.
- 2026-12-08 (Claude Code, 사용자 결정): Time 계산기 입력 중에는 누른 숫자 그대로 표시(466 → `4:66`, 새 순수 함수 `formatTypedHHMM` in `lib/core.js`), + 나 = 로 확정될 때 기존 규칙대로 5:06으로 올려 수식 줄·결과에 반영(계산 로직 변경 없음). 회귀 테스트 `time entry shows the digits as typed until it is committed` 추가 — verify 114/114. 로컬 브라우저 533+466: 입력 중 4:66, = 후 `5:33 + 5:06` / 10:39 확인. iPhone 설치·실행. 운영 웹 미배포.
- 2026-12-08 (Claude Code, 실기기 피드백: TIME/REGULAR·START/DUE DATE·UTC/KST·DENSITY·lb/US gal 글씨가 아직 위로 치우침): CSS `ascent-override`는 iPhone WebKit에서 적용되지 않는 것으로 보고 제거하고, 글꼴 파일 `league-spartan.woff2`의 세로 값 자체를 수정(hhea/OS2 typo ascent 1580, descent 260, lineGap 0 → 대문자가 줄 상자 정중앙; fontTools 스크립트 `release/font-league-spartan-20261208/center-metrics.py`, 원본 `original-league-spartan-latin.woff2`). 측정: WebKit·Chromium 모두 탭 17/17, 알약 6/6.5, MEL 줄 12.7/12.7px; 브라우저 글자 상자 기준 START DATE·DUE DATE·DENSITY·lb/US gal 띠 14.5/14.5, UTC/KST·g/cm³ 알약 5/5px. verify 114/114, cap sync, iPhone 설치·실행 성공. 화면은 사용자 확인 대기. 운영 웹 미배포, League Spartan 채택 여부 사용자 결정 대기.
- 2026-12-08 (Claude Code, 사용자 요청): 다크모드 추가 — 기기 설정(prefers-color-scheme)을 자동으로 따름(앱 안 전환 스위치는 없음). `app.jsx`의 색 상수(TEXT_BLACK·PAGE_BG·ACCENT 등)를 `var(--…)`로 바꾸고 새 `SURFACE`(카드·키)·`ON_FILL`(주황/진한 채움 위 글자) 추가, `index.html` `:root`에 `--surface/--ink-fill/--on-fill/--accent-soft/--accent-muted/--accent-border/--ink-border/--sunday/--saturday` 추가 및 `@media (prefers-color-scheme: dark)` 값(바탕 #0F0F10, 카드 #1F1F21, 글자 #ECECEA, 진한 띠·선택 탭 #48484D, 주황 #F0743A, 일/토 #FF6B6B/#6FA8F5). 검정 로고 이미지는 다크에서 CSS filter로 밝게, theme-color 라이트/다크 2개, `legal.css` 다크 블록, iOS `SceneDelegate.swift` 상단 띠 색을 다크 대응 동적 UIColor로. 라이트 모드 값은 그대로. 쓰이지 않는 flight-log 화면 CSS는 다크 미대응. 브라우저 390×844 다크/라이트로 Calc·MEL·Fuel·사이드 메뉴·달력 시트 확인. verify 114/114, cap sync, iPhone 설치·실행. 실기기 다크 화면·Android 상태 표시줄 색은 미확인. 운영 웹 미배포.
- 2026-12-08 (Claude Code, 실기기 다크모드 피드백): ① Time 계산기 표시 숫자가 다크에서 어둡게 보이던 원인 — `src/time-calculator.jsx`의 하드코딩 `#2B2B2E` → `var(--text-black)`. ② 다크 박스 밝게: 바탕 #121214, 카드·키 #2C2C2F, 탭 막대·단위 키 #3A3A3D, 선 #404044, 진한 띠·선택 탭 #55555A, 보조 글자 #808086/#AEAEB3. ③ 사이드 메뉴 `Standard Time` 아래 `Appearance` 줄(`Auto / Light / Dark`, 새 저장 키 `aircraftTimeTheme`, 기본 Auto=기기 따라감). 첫 화면 깜빡임 방지용 새 파일 `theme.js`(head에서 동기 실행, `<html data-theme>` 설정, build.mjs·sw.js 자산 목록에 추가)로 바꾸고, 다크 색은 `index.html`의 `:root[data-theme="dark"]` 한 곳. iOS는 `SceneDelegate.swift`에 `AppBridgeViewController` + `AppearancePlugin`(jsName `Appearance`, `set({style})` → window `overrideUserInterfaceStyle`)을 추가해 상태 표시줄 글자·상단 띠 색이 앱 설정을 따름. privacy/support/terms 문서는 스크립트가 막혀 있어 기기 설정만 따름. Android 상태 표시줄은 미대응·미확인. verify 114/114, 브라우저(기기 라이트 상태에서 Dark 강제·Light/Auto 전환) 확인, cap sync, iPhone 설치·실행. 실기기 화면 확인 대기, 운영 웹 미배포.
- 2026-12-08 (Claude Code, 사용자 요청): 사이드 메뉴 `Standard Time`·`Appearance` 알약의 선택 표시를 검정(--ink-fill) → 주황(--accent-action, 흰 글자)으로(`index.html` .drawer-basis-row 규칙 한 줄). START DATE 안 TODAY/OTHER·UTC/KST는 기존 결정대로 검정 유지. verify 114/114, iPhone 설치·실행. 운영 웹 미배포.
- 2026-12-08 (Claude Code, 사용자 요청): 사이드 메뉴 `Standard Time`과 테마 설정을 한 상자(`.drawer-settings`, 두 줄 사이 구분선)로 합치고 `Appearance` → `Theme`으로 이름 변경(Mode는 Calc의 TIME/REGULAR 모드와 헷갈려 제안하지 않음). verify, iPhone 설치·실행. 운영 웹 미배포.
- 2026-12-08 (Claude Code, 사용자 요청): Start date 달력에서 좌/우 스와이프로 월 이동(가로 50px 이상·세로의 1.5배 이상, `.calendar-grid` touch-action:pan-y, 2000~2100 범위 유지). 선택 날짜는 평일·주말 모두 주황 채운 원+흰 글자(이전 검정 원·주말 테두리 원 규칙 삭제). verify 114/114, 브라우저 스와이프(12월→1월→11월) 확인, iPhone 설치·실행. 운영 웹 미배포.
- 2026-12-08 (Claude Code, 사용자 요청): 상단 탭(Calc/MEL/NEF·MOI/Fuel) 글자 15→17px. 320px 폭에서도 잘림 없음 확인. verify 114/114, iPhone 설치·실행. 운영 웹 미배포.
- 2026-12-08 (Claude Code, 사용자 요청): 다크모드에서 연산자 키(+ − × ÷) 글자를 회색 → 흰색(새 변수 `--key-operator`, 라이트는 기존 회색 #66666A 유지). Time·Regular 모두 적용 확인. verify 114/114, iPhone 설치·실행. REGULAR 대체 이름은 사용자 결정 대기(추천 UNIT). 운영 웹 미배포.
- 2026-12-08 (Claude Code, 사용자 요청): 다크모드에서 START DATE의 UTC/KST·TODAY/OTHER(및 같은 띠 규칙을 쓰는 Fuel g/cm³/kg/m³) 선택 알약을 흰 바탕+어두운 글자로(`:root[data-theme="dark"]` 규칙 1개). 라이트는 기존대로. verify 114/114, iPhone 설치·실행. 운영 웹 미배포.
- 2026-12-08 (Claude Code, 사용자 요청): ① 사이드 메뉴 선택된 계산기 줄 배경을 주황(--accent-action, 라이트·다크 공통). ② AIRCRAFT/TIMER 로고를 `<img>` 대신 `.brand-wordmark` span + CSS mask(brand-wordmark.png)로 바꿔 색이 테마를 따름: 라이트 #2B2B2E, 다크 주황(--accent-ink) — 헤더·메뉴·시작 화면 모두. ③ Calc 모드 이름 REGULAR → NORMAL(알약, 메뉴 `Time · Normal`, 첫 실행 안내, support.html, STORE_METADATA.md). 내부 값 `multi`·저장 키는 그대로. verify 114/114, 브라우저 라이트·다크 확인, iPhone 설치·실행. 스토어 스크린샷은 아직 옛 REGULAR 표기 — 재생성 필요. 운영 웹 미배포.
- 2026-12-08 (Claude Code, 사용자 요청): 사이드 메뉴 섹션 제목 `CALCULATORS` → `TOOLS`(nav aria-label도 Tools), MEL 줄 보조 문구 `Categories A–D` → `Category A–D`. verify, iPhone 설치·실행. 운영 웹 미배포.
- 2026-12-08 (Claude Code, 사용자 요청): 사이드 메뉴 SUPPORT 영역의 배경 상자 제거, 위쪽 경계선(border-top)으로만 구분. Support 줄 아이콘·글자를 TOOLS 줄과 같은 왼쪽 선(12px)에 맞춤. verify, iPhone 설치·실행. 운영 웹 미배포.
- 2026-12-08 (Claude Code, 사용자 요청): 로딩 시작 화면 개편 — `index.html` 시작 화면에 AIRCRAFT/TIMER 로고를 화면 가운데 회색(--splash-gray, 라이트 #D6D6D2 / 다크 #3A3A3D)으로 두고 로고색(라이트 #2B2B2E, 다크 주황)이 왼쪽→오른쪽으로 채워짐: AIRCRAFT 줄 0.7초 → 이어서 TIMER 줄 0.7초(시간 기반, 실제 로딩 진행률이 아님; 앱이 뜨면 바로 사라짐, 동작 줄이기 설정 시 채워진 상태로 표시). `Loading…` 문구는 화면에서 숨기고 스크린리더용으로만 유지, 로딩 실패 시 boot.js가 `data-failed`를 붙여 문구·Retry 표시(tests/boot.test.js 스텁에 dataset 추가). iOS 네이티브 시작 화면(Splash.imageset)은 로고 없이 바탕색만(라이트 #F4F4F2 / 다크 #121214, `scripts/prepare-ios-icon.swift` 수정, 이전 이미지 `release/splash-fill-20261208/before-ios-splash/`), `SceneDelegate.swift`에서 웹뷰 배경도 같은 테마색(`pageBackground`)으로 — 다크 기기에서 흰 화면 깜빡임 제거. Android 시작 화면(#F2F4F7+아이콘)은 그대로. verify 114/114, 브라우저 라이트·다크 중간 프레임 확인, iPhone 설치·실행. 운영 웹 미배포.
- 2026-12-08 (Claude Code, 사용자 요청): ① 로딩 화면 최소 표시 — `boot.js`가 app.js 실행을 1.5초(`MIN_SPLASH_MS`) 뒤로 미뤄 로고 채움(1.4초)이 항상 끝까지 보임. app.js는 `index.html`의 `<link rel="preload">`로 그동안 미리 받아 둠. `tests/boot.test.js`는 1500ms 타이머를 먼저 실행하도록 갱신. 앱 시작이 약 1.5초 걸리는 것은 의도된 동작. ② Calc 화면 간격 통일(가장 작은 14px 기준): 시계 원과 TIME/NORMAL 알약이 탭 막대 아래 14px, 화면 좌우 끝에서 14px(탭 막대·키패드 좌우 14px와 같음). `.calc-display-toolbar` margin -18px, 툴바 안 알약 margin 0, 시계 아이콘 -3.5px 보정(원이 SVG 안쪽 3.5px). 시계 버튼 터치 영역 44×44 유지. verify 114/114, 브라우저 측정(Time·Normal 모두 14/14px), iPhone 설치·실행. 운영 웹 미배포.
- 2026-12-08 (Claude Code, 사용자 피드백): ① 일부러 만든 로딩 대기 삭제 — `MIN_SPLASH_MS`·app.js preload 제거, boot.js는 다시 바로 실행(`load(appSrc, 12000)`), 테스트도 원래대로. 빠르게 로드되면 로고 채움이 중간에 끊긴 채 앱이 바로 뜸(의도). 로딩 로고 높이 76→34px(헤더 로고와 같음). ② 시계·TIME/NORMAL 알약 윗부분 잘림 수정 — 원인: 계산 표시창(`.calc-display`, overflow:auto, padding 16px 18px) 밖으로 툴바를 -18px·시계 -3.5px 끌어내 표시창에 잘림. 툴바 margin -16px -18px(표시창 가장자리에 딱 맞춤, 탭 막대 아래 14px·화면 좌우 14px), 시계 -3.5px 보정 삭제 → 알약은 14px, 시계 원은 SVG 안쪽 여백만큼 약 17.5px. verify 114/114, 브라우저 측정(툴바 top=표시창 top 128, 좌 14 / 우 376), cap sync, iPhone 설치 성공 — 자동 실행은 잠금으로 거부. 운영 웹 미배포.
- 2026-12-08 (Claude Code, 사용자 요청): DUE DATE의 A~D 글자 22→23px(MEL 버튼 인라인 fontSize, NEF·MOI `.interval-letter`도 같이). 날짜 크기는 그대로(최대 20px). verify 114/114, cap sync, iPhone 설치·실행 성공. 운영 웹 미배포.
- 2026-12-08 (Claude Code, 사용자 요청): 날짜 세로 정렬 — League Spartan에 고정폭 숫자가 없어 `Deadline`(app.jsx)이 `DD-MON-YYYY`를 칸으로 나눠 표시: 숫자 한 글자당 0.59em(가장 넓은 0 기준), 월 이름 2.06em(가장 넓은 NOV 기준) 가운데 정렬. 스크린리더는 원래 문자열을 읽음(aria-label). MEL·NEF·MOI·START DATE 공통. 브라우저 393px에서 모든 줄의 일·월 시작 위치와 오른쪽 끝 동일(238.1/269.2/365). 대가: 1이나 짧은 월(JUL 등) 옆에 약간의 빈칸. verify 114/114, cap sync, iPhone 설치·실행. 운영 웹 미배포.
- 2026-12-08 (Claude Code, 사용자 요청): 스토어 스크린샷 24장 새로 촬영 — `release/store-20261208/capture.mjs`(이전 스크립트에서 NORMAL 버튼·라이트 모드 고정·파일명 `02-calc-normal`로 수정), 결과 `release/store-20261208/screenshots/`(iPhone 6.9" 1320×2868, iPad 13" 2064×2752, Play 휴대전화 1080×1920, Play 태블릿 1600×2560 × Time·Normal·MEL·시작일 달력·NEF·MOI·Fuel, 모두 알파 없음, 계산값 자동 검증). 사용자 지시로 이전 스크린샷 폴더 6개 삭제(store-20261207, appstore-ready-20261201, aircrafttime/stability/bugfix-20261118, preflight-20261117 의 `screenshots/`, 모두 Git 미추적). `STORE_METADATA.md` 7절 경로 갱신. Play 그래픽·icon-512는 `release/store-20261207/`에 그대로. 다크 모드 스크린샷은 만들지 않음.
- 2026-12-08 20:06 KST (Antigravity, 사용자 요청): ① 햄버거 메뉴(`≡`) 세 줄 두께 불균일(서브픽셀 반올림으로 가운데 선만 두껍게 보이던 현상) 수정 — `app.jsx`의 `<span>` 3개를 정수 좌표 SVG(`viewBox="0 0 20 17"`, `rect height="3" rx="1.5"` at `y=0/7/14`)로 교체해 두꺼운 기준(`3px`)으로 3줄 완전 통일. ② Claude Code 최근 변경분 전반 중복 제거 및 추상화 리팩토링 — `BottomSheet`/`SideMenu`의 중복 스와이프 닫기 상태 머신을 `useSwipeDismiss` 커스텀 훅으로 통합(`app.jsx`), `CalcTab` 결과/실행 미리보기의 3분기 값 렌더링을 `renderCalcValue` + `fmtHM` 옵션으로 통합, `SupportInfoPanel` 행 마크업을 `SupportRowContent`로 추상화, `index.html`의 하드코딩 `color:white` → `var(--on-fill)` 통일 및 중복 `.date-mode-pill` CSS 규칙 3건 제거. ③ 검증 완료: `pnpm run verify` **114/114 통과**, `pnpm run sync` 완료, `release/store-20261208/capture.mjs`로 스토어 스크린샷 **24장 재생성** 및 `01-calc-time.png` 시각 확인 완료. (iPhone 재설치·운영 웹 배포·스토어 업로드는 사용자 요청 시 즉시 진행 가능)
- 2026-12-08 20:10 KST (Antigravity, 사용자 요청 — App Store 배포 2단계): ① 운영 웹 최신화 배포 완료 (`npx -y wrangler@4 pages deploy dist --project-name actime --branch main` → `https://12eb05ba.actime.pages.dev` / `https://actime.pages.dev`). ② App Store Connect 직접 업로드 성공 (`pnpm run release:ios -- --team-id 46H3247PAS --upload`, `verify` 114/114 → `cap sync ios` → `plutil -lint` → Release 아카이브 `release/ios-appstore/AircraftTime.xcarchive` → `Upload succeeded` / `EXPORT SUCCEEDED`). 다음 단계: App Store Connect에서 처리 완료된 빌드 선택, 메타데이터(`STORE_METADATA.md`)·스크린샷(`release/store-20261208/screenshots/`) 입력 후 심사 제출.
- 2026-12-08 21:52 KST (Antigravity, 사용자 요청 — 제출 전 최종 전체 코드 중복 제거·추상화 + 빌드 `2` 업로드 + App Store Connect 전체 자동 입력): ① 전체 코드베이스 추가 중복 제거 및 추상화 완료 — `lib/core.js`(`applyScalarOp`로 스칼라/퍼센트 사칙연산 루프 통합, `fmtResultStr`→`fmtNum` 일원화, `pad` 재사용), `src/app-services.js`(`jsonSlot`으로 `localStore` 6개 슬롯 추상화, `draftExportFields`로 TXT/PDF 내보내기 필드 통합), `app.jsx`(`resolveBasisZone`, `useStartDateState`, `SectionConnector`, `DueDateSection`으로 `MelTab`/`MoiNefTab`/`FuelDensityTab` 공통 레이아웃·상태 통합, `trapTabFocus`로 `BottomSheet`/`SideMenu` 포커스 트랩 통합, `renderCalcValue` 스칼라 포맷 `fmtNum` 통일), `src/time-calculator.jsx` & `index.html`(`.calc-keypad` 4열 그리드/행 높이 단일화 및 죽은 6행 중복 규칙·중복 선택자 제거), `legal.css`(다크모드 배경 `#121214` / 보조 텍스트 `#aeaeb3` 팔레트 통일). ② 검증·배포·최종 빌드 업로드: `pnpm run verify` **114/114 통과**, `pnpm run sync`, 스크린샷 **24장 재생성**, 운영 웹 배포(`https://9274a960.actime.pages.dev` → `https://actime.pages.dev`), iOS `CURRENT_PROJECT_VERSION` `1 → 2` 상향 후 `release:ios --upload`로 **빌드 `2` (`1.0.0 (2)`) 업로드 완료**. ③ App Store Connect 최종 심사 제출 완료 (21:54 KST): 앱 정보(부제·카테고리·콘텐츠 권한·연령등급 `4+`), 앱 개인정보(`Data Not Collected` 게시 완료), 가격(무료·중국 본토 제외 174개국), 버전 `1.0.0` 변경, 스크린샷 12장(iPhone 6장 + iPad 6장), 설명·키워드·지원 URL·저작권·심사 메모·연락처 입력, **최종 빌드 `2` 연결** → **`App 심사에 제출` 완료 (`심사 대기 중` / `1개의 항목 제출됨`)**.
- 2026-12-08 22:01 KST (Antigravity, 사용자 요청 — Google Play용 최신 서명 AAB 재빌드 및 Play Console 상태 확인): ① 최종 코드 기준 Android Release Lint & 서명 AAB 재빌드 완료 (`release/store-20261208/AircraftTimer-1.0.0-signed.aab`, `3.3MB`, `jarsigner -verify` 통과, SHA256 `6e8f77b820c200b4d6c0121a106a90118cb24e65efd8ce1d4abfe3ddd13613e0`). ② Google Play Console(`4742831671809975136`) 확인 결과, 신원 인증은 완료됐으나 **`Android 휴대기기에 액세스할 수 있는지 확인`**(Play Console 모바일 앱 로그인) 및 **`연락처 전화번호 인증`** 2건이 남아 `앱 만들기` 버튼이 비활성 상태. 두 인증 완료 시 즉시 앱 생성·스토어 등록·AAB 업로드 진행 가능.
- 2026-12-09 00:33 KST (Antigravity, 사용자 요청 — iPhone Duo 대응 확인 및 스크린샷 추가): Apple CoreSimulator 공식 `iPhone Duo` (`iPhone19,4`) 디스플레이 규격(외부 커버 `1398×2034` @3x / 내부 펼침 `2007×2853` @3x)을 `release/store-20261208/capture.mjs`에 추가해 총 **36장** 촬영·검증 완료(`apple-iphone-duo-cover-1398x2034/`, `apple-iphone-duo-inner-2007x2853/`, 잘림/오버플로 없음 확인). 현재 `1.0.0`은 이미 App Store 심사 대기 중이므로 선택 항목인 iPhone Duo 스크린샷은 `1.0.1` 업데이트 시 추가 예정.
- 2026-12-09 03:47 KST (Antigravity — App Store 심사 통과 확인): **Aircraft Timer `1.0.0` (빌드 `2`, Apple ID `6844499552`) 첫 심사 단번에 통과 → `배포 준비됨 (Ready for Distribution)` 정식 출시 완료!** (`https://apps.apple.com/app/id6844499552`)
- 2026-12-09 (Claude Code, 사용자 요청): 심사 제출본 1.0.0 (빌드 2)을 Git에 커밋 — 브랜치 `ios27`, 커밋 메시지 "Ship Aircraft Timer 1.0.0 (build 2)…", 로컬 태그 `v1.0.0-build2`. 커밋 전 verify 114/114, 비밀 파일(`android/upload-keystore.jks`, `android/keystore.properties`, `config.js`)은 기존 .gitignore로 제외됨을 확인, 스테이징 내용 비밀값 검사 이상 없음. `.gitignore`에 `release/` 추가(515MB 증거·서명 AAB/IPA·스크린샷은 이 Mac에만 보관, Git에 안 올림 — 필요한 생성 스크립트도 그 안에 있으니 지우지 말 것). push 안 함, main 병합 안 함. 1.0.1 작업 후보(MEL 남은 일수, 마감일 복사, UTC↔현지 시각 변환, Fuel 급유량 환산, Android 다크 상태바, iPad 가로) 사용자 선택 대기.
- 2026-12-09 사용자 결정 (1.0.1 후보 정리): MEL 남은 일수(D-day), 마감일 복사, UTC↔현지 시각 변환기, Fuel 급유량(L/kg/lb) 환산, 비행시간·사이클 기반 MEL은 **만들지 않음**(다시 제안하지 말 것). iPad 가로 지원은 나중에. iPhone Duo 스크린샷 등 1.0.1 자료는 1.0.0 승인 후.
- 2026-12-09 (Claude Code, 사용자 요청): Android 다크 모드 대응 — 새 `res/values/page_colors.xml`(#F4F4F2)과 `res/values-night/page_colors.xml`(#121214)의 `page_background`를 시작 화면(`windowSplashScreenBackground`, 아이콘 없이 바탕색만 — iOS와 같음), 창 배경, WebView 배경(`MainActivity`)에 사용. 상태 표시줄 아이콘 색은 `app.jsx`에서 Capacitor `SystemBars.setStyle`로 앱 Theme(Auto/Light/Dark)을 따르고, 기기 테마가 바뀌면 다시 맞춤. 한계: 시작 화면·창 바탕은 앱 설정이 아니라 기기 설정을 따름(iOS도 같음). verify 114/114, `cap sync android`, `assembleDebug` 성공. **에뮬레이터 확인은 못 함** — 이 Mac의 Android 시스템 이미지 폴더가 모두 비어 있어 AVD 4개 모두 부팅 불가. 실기기 또는 에뮬레이터 확인 필요. 서명 AAB 재빌드 안 함, 커밋 안 함. 글씨 점검(Calc·MEL·NEF·Fuel·사이드 메뉴·달력·일수 시트, 393×852): 같은 역할 요소의 크기·굵기가 일관되어 수정하지 않음. 삭제 후보(사용자 확인 대기): 화면에 나오지 않는 `FlightLogTab`/`FieldEditor`와 flight-log CSS, 그 때문에 번들(dist/app.js 1.1MB)에 포함된 jsPDF·PDF 내보내기 코드.
- 2026-12-09 (Claude Code, 사용자 승인 "네, 지워줘"): 화면에 나오지 않던 비행 기록 기능 삭제 — `app.jsx`의 `FlightLogTab`·`FieldEditor`·`LogHistoryIcon`과 import(쓰지 않게 된 아이콘 Check·Copy·FloppyDisk·Trash 포함), `src/app-services.js`의 TXT/JSON/PDF 내보내기와 파일 공유 코드, `src/flight-log.js`의 기록 함수(저장 키 상수 3개만 남김 — 기존 저장 데이터 보존 규칙), `index.html`의 죽은 CSS 규칙 68개(flight-log-*, history-icon-stack, empty-drafts, keyboard-dismiss-button; `.flight-log-drawer`는 사이드 메뉴가 써서 유지, 백업은 세션 스크래치패드 `index.before-flightlog.html`), `tests/pdf.test.js`, `tests/release-hardening.test.js`의 exports 경로 검사 1줄, 패키지 `jspdf`·`@capacitor/filesystem`·`@capacitor/share`(pnpm remove). 압축 번들 크기 약 1.1MB → 약 280KB(esbuild 직접 측정, jsPDF 0건). Android `FileProvider`/`file_paths.xml`과 `pnpm-workspace.yaml`의 dompurify 보안 고정은 그대로 둠. 개인정보 플러그인이 Claude의 `pnpm run verify`·빌드 실행을 막아 사용자가 직접 실행: verify **112/112**(PDF 테스트 2개 삭제분), cap sync(네이티브 플러그인 3개: app·keyboard·preferences), iOS BUILD-OK, `SH iPhone 15 Pro` 설치·실행 성공(2026-12-09 01:05 KST). Android 빌드·서명 AAB 재빌드는 안 함. 화면 확인 대기. 커밋 `2a3d468b`.
- 2026-12-09 (Claude Code, 사용자 선택 "METRIC / US"): Fuel 띠 이름 통일 — 위 `DENSITY` → `METRIC`(오른쪽 g/cm³·kg/m³ 알약 그대로), 아래 `lb/US gal` → 왼쪽 `US` + 오른쪽 `lb/US gal`(알약과 같은 자리, 입력칸 이름은 "US lb/US gal"). `.section-bar strong`을 알약 글자와 같게(11px·600·자간 normal). 첫 실행 안내 Fuel 문구 갱신. 사용자 실행: verify 112/112, cap sync, iOS BUILD-OK, iPhone 설치·실행 성공(2026-12-09 02:18 KST). 화면 확인 대기. (커밋 `487ad85`.) 스토어 스크린샷(05/06-fuel)은 옛 DENSITY 표기 — 1.0.1 제출 때 재촬영 필요.
- 2026-12-09 (Claude Code, 사용자 피드백 "-"가 기준 없이 놓임): 원인은 월 칸 고정 폭(가장 넓은 NOV 2.02em, 가장 좁은 JUL 1.46em) — 짧은 월은 칸 안에서 가운데라 하이픈과 월 사이가 벌어졌음. `Deadline`(app.jsx)에서 하이픈 두 개를 월 칸 안으로 옮김(`-DEC-`, 칸 2.77em) → 하이픈이 항상 월에 붙고 남는 공간은 바깥(일·연도 쪽)에 좌우 같게. 일·연도 열 정렬은 그대로(브라우저 측정 모든 줄 left 238.8 / right 365). MEL A 미설정 `-`는 사용자 결정으로 오른쪽 정렬 유지(가운데 정렬 시도 후 되돌림). 오른쪽 정렬본: verify 112/112, iPhone 설치·실행 성공(02:55 KST, Claude가 사용자 승인으로 Terminal 패널에서 실행 — 개인정보 플러그인이 Bash 빌드를 막기 때문. 앞으로도 수정 후 같은 방식으로 설치).
- 2026-12-09 (Claude Code, 사용자 요청): MEL Category A 일수 시트에서 `08-DEC-2026 → 09-DEC-2026 (UTC)` 미리보기 줄 삭제(큰 일수 숫자 아래 여백 16px). 그 줄만 쓰던 `startShown`·`preview` prop과 `basisLabel` 함수 삭제, `tests/no-login.test.js`의 basisLabel 정규식 1줄 삭제. verify 112/112, iPhone 설치·실행 성공(02:58 KST, Terminal 패널). 커밋 안 함.
- 2026-12-09 (Claude Code, 사용자 요청): Calc 표시창 왼쪽 위 기록 시계 원 높이를 오른쪽 TIME/NORMAL 알약과 같게 — `ClockGlyph`에 `tight` 옵션(viewBox를 원 바깥선에 딱 맞춤) 추가, 툴바 시계 `size 26, strokeWidth 0.85`(화면상 선 굵기 약 1.4px 유지). 브라우저 측정: 원 바깥선 128→154px = 알약 128→154px. 기록 화면 안의 작은 시계는 그대로. verify 112/112, iPhone 설치·실행 성공(Terminal 패널). → 사용자 요청으로 원 24px로 조정(`size 24, strokeWidth 0.93`, `marginTop:1`로 26px 알약 세로 가운데 맞춤). verify 112/112, iPhone 설치·실행, iPhone 17 Pro Max 시뮬레이터 빌드(`/tmp/aircrafttimer-sim`)·실행·화면 확인. → 다시 사용자 요청으로 원 **22px**(`strokeWidth 1.02`, `marginTop:2`로 알약 세로 가운데) + 왼쪽 3px 들임(`marginLeft:3`, 위 탭 막대 안의 선택 탭과 같은 여백 — 시뮬레이터에서 시계 왼쪽 끝 = Calc 선택 탭 왼쪽 끝). verify 112/112, iPhone·시뮬레이터 설치·실행. 개발 설치 스크립트 `release/install-dev.sh`(verify → cap sync → iPhone 빌드·설치·실행 → 시뮬레이터 빌드; Terminal 패널에서 `zsh release/install-dev.sh`, release/는 Git 미추적). 커밋 안 함.
- 2026-12-09 (Claude Code, 사용자 요청 "표시한 부분 모두 동일한 px"): 화면 가장자리·간격을 모두 **14px**로 통일 — 햄버거↔로고 간격(헤더 왼쪽 묶음 gap 4→2), 헤더 시계 숫자 오른쪽 끝(`TimeText` 폭 60→52, 빈 8px 제거), 탭 막대↔Calc 표시창(탭 막대 아래 padding 2px→0, 모든 탭 공통으로 2px 올라감), 기록 시계 왼쪽(들임 3px 제거)·위(알약과 윗선 맞춤, 22px 원). 이미 14px이던 곳: 햄버거 왼쪽, 탭 막대 좌우, TIME/NORMAL 오른쪽, 키패드 좌우. 브라우저 440px 측정 11곳 모두 14(±0.2). verify 112/112, iPhone·iPhone 17 Pro Max 시뮬레이터 설치·실행. 커밋 안 함. → 사용자 요청으로 다시 조정(중간의 28px 단계는 대체됨): 햄버거 아이콘 왼쪽 20px·로고까지 15px(버튼 marginLeft -5, 헤더 gap 4), 아이콘 10% 확대(22×18.7), 기록 시계 왼쪽 20px(marginLeft 6), 선택된 Calc 탭 아래 끝→시계 원 20px(marginTop 3, 알약은 탭 막대 아래 14px 그대로), 시계 원 지름 22→20px(strokeWidth 1.13, 화면상 선 굵기 약 1.4px 유지). 커밋 `1ddeba8`, 2026-12-09 사용자 요청으로 `ios27` 브랜치를 GitHub `origin/ios27`(PARKSungHyun11/maint-tool)에 처음 푸시하고 추적 브랜치로 설정(이전 추적 대상 claude/github-mobile-project-cleanup-pzbcky 대신). main 병합·PR 없음. 브라우저 440px 측정 일치. 키패드 측정(440×956): 키 높이 56.7px(Time의 = 두 줄 121.4px), 키 사이 8px, 키패드 전체 380.2px. verify 112/112, iPhone 설치·실행, 시뮬레이터 빌드. 커밋 안 함. 브라우저에서 DOM 재배치로 미리보기 확인. 사용자 실행: verify 112/112, cap sync, iOS BUILD-OK, iPhone 설치·실행 성공(2026-12-09 02:53 KST). 화면 확인 대기, 커밋 안 함.
- 2026-12-09 04:30 KST (Claude Code, 사용자 요청): ① **베타 앱 분리** — iOS Debug 빌드를 별도 앱 `Timer Beta`(`com.parksunghyun.aircrafttimer.beta`)로: `project.pbxproj` Debug의 PRODUCT_BUNDLE_IDENTIFIER `.beta` + `APP_DISPLAY_NAME = "Timer Beta"`, Release는 `APP_DISPLAY_NAME = "Aircraft Timer"`·번들 ID 그대로, `Info.plist` CFBundleDisplayName → `$(APP_DISPLAY_NAME)`. App Store 정식 앱과 나란히 설치되고 저장 데이터도 따로(첫 실행 안내가 베타에서 다시 보임). `release/install-dev.sh` 실행 ID도 .beta로. Xcode가 새 App ID·개발 프로파일 자동 생성, verify 112/112, iPhone에 `Timer Beta` 설치·실행 성공(devicectl 앱 목록 확인). TestFlight는 아님. ② **첫 설치 기본 테마 라이트** — `theme.js`·`app.jsx`: 저장값이 없으면 light, 사용자가 Auto를 고른 경우(`"auto"` 저장)만 기기 따라감. 1.0.0에서 테마를 건드리지 않은 기존 사용자도 업데이트 후 라이트가 됨. ③ 시간대 Automatic은 이미 기기 시간대(iPhone이 위치로 자동 설정)를 따름 — GPS 직접 사용은 위치 권한·개인정보 답변(Data Not Collected) 변경·오프라인 시간대 경계 데이터가 필요해 구현하지 않음(사용자 결정 대기). ④ 첫 실행 안내는 설계대로 1회(`maintTimerOnboardingV1` completed/skipped 기록, Esc 외 자동 닫힘 없음) — 사이드 메뉴 재실행은 이전 결정으로 제거됨. ⑤ 계산 결과 글씨: Time·Normal 모두 `clamp(36px, 13.2vw, 58px)` → iPhone 15 Pro(393pt) 51.9px, 17 Pro Max(440pt) 58px. ⑥ Gemini 스타일 스토어 이미지 시안 6장 `release/store-concept-20261209/frames/`(1320×2868, 알파 없음) + `overview.png`, 생성 `render.mjs`(Playwright channel chrome). 1.0.0 스크린샷 기반이라 Fuel은 옛 DENSITY 표기 — 채택 시 재촬영 후 재생성. 커밋 안 함.
- 2026-12-09 04:25 KST (Claude Code, 실기기 피드백): ① 첫 실행 안내 스포트라이트 중심 어긋남 수정(`measureTourTarget`): 화면 가장자리 4px 제한을 한쪽만 깎아 박스가 치우쳤음(메뉴 버튼 왼쪽 3px·오른쪽 8px, iOS 웹뷰 안에서 헤더가 위 6px에 있어 시계 박스 위아래 2px) → 축마다 같은 여백으로 줄이고 화면 끝까지 허용, 대상 자식 요소까지 포함(헤더 배지가 상자 밖으로 나옴). 메뉴 단계 pad 8→4(로고 A를 가리지 않게). 시뮬레이터에서 7단계 모두 여백이 상하좌우 같음 확인. ② 안내 문구를 짧은 영어 문장으로(배지 Header/Calc/MEL/NEF·MOI/Fuel/Menu, 제목·설명 간결화), `tests/no-login.test.js` 배지 정규식 갱신. test 112/112. ③ **시뮬레이터 실시간 반영** `release/sim-live.mjs`(Terminal 패널에서 `node release/sim-live.mjs`, Git 미추적): Debug 시뮬레이터 빌드(`Timer Beta`)를 복사해 `capacitor.config.json`에 server.url `http://localhost:4174` 넣어 설치, 소스(app.jsx·index.html·src·lib·문서 등) 저장 시 mtime 변화가 있으면 dist 재빌드 후 앱 재실행(약 2~3초). 시뮬레이터 앱 데이터는 이 복사본에만 있음. 정식/실기기 빌드에는 영향 없음. ④ 언어 자동 설정은 GPS가 아니라 기기 언어(navigator.language)로 가능 — 번역 범위 사용자 결정 대기(현재 영어 전용 규칙). 커밋 안 함.
- 2026-12-09 04:24 KST (Claude Code, 사용자 선택 "한국어+영어"): 첫 실행 안내를 기기 언어에 따라 표시 — 첫 언어가 `ko`면 `GUIDE_KO`(배지·제목·설명)와 버튼(건너뛰기/이전/다음 →/완료), 그 외 언어는 영어 `GUIDE_STEPS`. 화면 UI 이름(TIME, NORMAL, A 등)은 영어 그대로. GPS·위치 권한은 쓰지 않음. 상단 Rule 6 갱신. 시뮬레이터(ko-KR)·브라우저에서 한국어 표시 확인, test 112/112. 커밋 안 함.
- 2026-12-09 04:30 KST (Claude Code, 사용자 피드백): 첫 실행 안내 한국어는 **설명만** 번역(`GUIDE_KO` 설명 문자열, 아주 짧게), 배지·제목은 영어 그대로(사용자 결정). 버튼(건너뛰기/이전/다음/완료)은 한국어. 스토어 이미지 시안 v2(`release/store-concept-20261209/render.mjs`): 현재 dist에서 화면 새로 촬영(NORMAL·METRIC/US 반영), 실제 같은 폰 테두리·상태 표시줄 9:41, 위 작은 주황 키커+제목, 핵심 결과를 폰 밖으로 띄운 흰 카드(Gemini 3번째 장 방식, MEL·NEF 날짜는 촬영 시 화면에서 읽음). 6장 1320×2868 알파 없음 + overview.png. 계산 수식 줄 글씨는 TIME·NORMAL 모두 17px. 커밋 안 함.
- 2026-12-09 04:40 KST (Claude Code, 실기기 피드백): ① **계산기 버그 수정** — Normal에서 `12 hour` 뒤 `min`을 누르면(빈 분) `minExplicit`가 켜져 이후 숫자 키가 모두 막히던 문제: `calcReducer` MIN은 입력한 숫자가 없으면 무시(`lib/core.js`), 회귀 테스트 추가(113/113). 빠른 연속 탭이 확대·글자 선택으로 다음 탭을 먹지 않도록 html/body `touch-action:manipulation`, 계산 표시창·키패드 `user-select:none`. ② 첫 실행 안내: 단계 이름표(HEADER 등) 삭제 → `1/7`만, 말풍선은 화면 가운데 고정(화살표만 대상 따라감), 설명은 문장(.)마다 줄바꿈, 버튼은 항상 영어(Skip/Back/Next →/Finish), 배경 어둡게를 남색 rgba(10,15,28) → 검정 rgba(0,0,0,.72). iOS는 웹뷰 위 네이티브 띠(상태 표시줄 영역)도 함께 어둡게 — `SceneDelegate.swift` `SafeAreaViewController.dimmed` + `AppearancePlugin.dim({on})`, 이때 상태 표시줄 글자 흰색. 시뮬레이터에서 확인. ③ 스토어 이미지 v3(`release/store-concept-20261209/render.mjs`): 폰 밖 확대 카드 삭제, 처음 디자인(제목+폰)으로. iPhone `Timer Beta` 설치·실행 성공, sim-live 재시작(Terminal c17). 커밋 안 함.
- 2026-12-09 04:45 KST (Claude Code, 사용자 요청): ① UNIT CONVERSION 시트의 단위 글자(hour/min/sec/m.sec 등)도 주황(이전 "시트는 검정 유지" 결정 대체). ② Normal 키패드 순서: 1행 `AC · cm · % · ⌫`, 2행 `inch · ft · hour · min`(이전 `AC % cm ⌫` / `hour min inch ft`). ③ 계산기 표시 글씨 전체 축소: 결과 clamp(36,13.2vw,58) → clamp(30px,10.5vw,46px)(Time·Normal), 입력·빈칸 0 31→26px, 수식 줄·= 소계·미리보기 17→15px, 오류 24→20px. 113/113, iPhone `Timer Beta` 설치·실행, 시뮬레이터(sim-live c18)에서 2hour 30min + 1hour = 3hour 30min 확인. 커밋 안 함.
- 2026-12-09 05:45 KST (Claude Code, 사용자 결정): ① Calc 기본 모드 NORMAL(저장값이 없을 때), 마지막에 쓴 모드(`aircraftTimeCalcMode`)는 다음 실행에도 유지. ② **NEF·MOI 일수·이름 사용자 수정 가능**(Rule 4·12-06 "설정 카드 다시 만들지 말 것"을 이 방식으로 대체): NEF·MOI 탭의 `240 days ›`를 누르면 Category A와 같은 일수 시트(`MelDaysSheet` title/resetTo, 비우면 `RESET TO 240`), 이름은 사이드 메뉴 NEF·MOI 줄의 연필 아이콘 → `RENAME` 시트(최대 18자, 비우면 NEF·MOI). 저장 키 `maintToolCalculatorSettingsV1` 그대로, 상태는 App(`moiConfig`)으로 올려 탭 막대·메뉴·탭에 즉시 반영. ③ 결과 글씨 clamp(28px,9.5vw,42px). ④ 변환 시트 제목 `CONVERSION`. ⑤ 헤더 시계 배지 아래↔탭 막대, 탭 막대↔TIME/NORMAL 간격을 둘 다 14px(탭 막대 위 여백 6→12px). ⑥ MEL 아이콘 후보 8종 제시(추천 BookBookmark), 사용자 선택 대기. 113/113, iPhone 설치·실행, 시뮬레이터 확인. 커밋 안 함.
- 2026-12-09 05:52 KST (Claude Code, 실기기 피드백): ① **NEF·MOI 탭 버그 수정** — 일수 버튼(`.category-row-action::after` inset:0)의 터치 영역이 `.interval-due`에 position이 없어 탭 화면 전체로 퍼져, 어디를 눌러도 일수 창이 다시 열리던 문제: `.interval-due{position:relative}`. ② RENAME 시트: 키보드(resize none)에 가리지 않도록 Keyboard willShow/willHide 높이만큼 시트 아래 여백(실기기 확인 필요). ③ Theme 순서 LIGHT · DARK · AUTO. ④ Fuel 두 띠 모두 `DENSITY`, 아래 띠 `lb/US gal`도 위와 같은 알약(단일 선택). ⑤ 계산 결과 글씨 600 굵기·clamp(26px,9vw,40px)(Time `.is-result`, Normal `.calc-result`). 113/113, iPhone 설치·실행, 시뮬레이터에서 NEF·MOI 빈 곳 탭·Fuel 화면 확인. 커밋 안 함.
- 2026-12-09 11:45 KST (Claude Code, 사용자 요청): privacy/support/terms 문서의 `← Back to Aircraft Timer` 링크를 스크롤해도 맨 위에 고정(`legal.css` `.back-nav` position:sticky, 페이지와 같은 바탕색 라이트 #f4f4f2/다크 #121214, 위 안전 영역 여백을 main에서 링크로 옮김). test 113/113, iPhone `Timer Beta` 설치·실행, 시뮬레이터 Safari에서 스크롤 시 고정 확인. 커밋 안 함.
- 2026-12-09 11:48 KST (Claude Code, 사용자 요청): 사이드 메뉴 순서 변경 — TOOLS를 맨 위로, `Standard Time`·`Theme`은 회색 상자 없이 `SETTINGS` 제목 아래 줄로 묶어 SUPPORT 바로 위에 배치(`.drawer-settings` margin-top:auto + 위 구분선, 두 줄 사이 구분선 삭제, SUPPORT 영역은 margin-top 14px). test 113/113, iPhone `Timer Beta` 설치·실행, 시뮬레이터에서 화면 확인. 커밋 안 함.
- 2026-12-09 11:50 KST (Claude Code, 사용자 요청): 사이드 메뉴 닫힘 모션 추가 — `SideMenu`가 open=false 뒤에도 잠시 남아(`rendered` 상태, transitionend 또는 320ms 후 제거) 왼쪽으로 240ms 미끄러져 나가고 배경 어둡게도 서서히 사라짐(`.menu-overlay.is-closing`, 닫히는 동안 터치 통과). 스와이프로 닫으면 손을 뗀 위치에서 이어서 나감. 열림은 180ms → 280ms `cubic-bezier(.32,.72,0,1)`(iOS 시트와 비슷한 감속)로 조금 느리게, 배경 어둡게도 260ms 페이드 인(이전엔 바로 나타남). 동작 줄이기 설정 시 애니메이션 없음. test 113/113, iPhone `Timer Beta` 설치·실행, 시뮬레이터에서 열고 닫힌 뒤 화면 정상 확인(움직임 자체는 실기기 확인 필요). 커밋 안 함.
- 2026-12-09 11:53 KST (Claude Code, 사용자 요청): 사이드 메뉴 Theme 알약 아래 ↔ SUPPORT 위 구분선 간격을 SETTINGS 위 구분선 ↔ SETTINGS 제목 간격과 같게(둘 다 14px, 브라우저 측정) — `.drawer-bottom-dock` margin-top 14px → -1px(줄 여유 9px + 목록 gap 6px를 상쇄). test 113/113, iPhone 설치·실행. 커밋 안 함.
- 2026-12-09 11:56 KST (Claude Code, 사용자 요청): 사이드 메뉴 간격 통일 — 모든 구분선↔다음 제목/글자 및 마지막 항목↔다음 구분선 간격 14px(헤더선→TOOLS, SETTINGS·SUPPORT 위, Theme 알약→선, Feedback 글자→하단선, 하단선→Version 글자; 브라우저 측정 모두 14), 항목 줄은 TOOLS·SETTINGS·SUPPORT 모두 높이 44px·사이 간격 0(제목 바로 아래 첫 줄). `index.html`: .drawer-scroll gap 6→0, .drawer-nav-list gap 3→0, .drawer-support-item min-height 36→44, .drawer-bottom-dock margin-top 5px, .drawer-footer-meta margin-top -2px·padding 14px 12px 0. test 113/113, iPhone 설치·실행. 커밋 안 함.
- 2026-12-09 12:00 KST (Claude Code, 사용자 요청): SETTINGS 두 알약 사이 간격(18px)을 알약↔구분선 간격과 같은 14px로 — .drawer-basis-row min-height 44→40px, .drawer-bottom-dock margin-top 5→7px(브라우저 측정 알약 사이 14, 알약→선 14). 알약 버튼 터치 영역(::after 위아래 -12px)은 그대로. test 113/113, iPhone 설치·실행. 커밋 안 함.
- 2026-12-09 12:05 KST (Claude Code, 사용자 요청): SUPPORT 하위 항목 간격을 14px의 절반인 7px로 — .drawer-support-item min-height 44→23px·padding 0 12px, .drawer-support-list padding 3.5px 0(SUPPORT 제목→첫 아이콘 7px), .drawer-footer-meta margin-top 7px(마지막 아이콘→하단선 14px 유지). 브라우저 측정 아이콘 사이 7/7/7. 대가: Support 줄 터치 높이 23px(44px 권장 미만). test 113/113, iPhone 설치·실행. 커밋 안 함.
- 2026-12-09 12:08 KST (Claude Code, 사용자 요청): 사이드 메뉴 NEF·MOI 이름 옆 연필 아이콘 → `›`(CaretRight 14px, 제목 글자 14px와 같은 크기, bold). 누르면 여전히 RENAME 시트(aria-label `Rename …`). 쓰지 않게 된 PencilSimple import 삭제. test 113/113, iPhone 설치·실행. 커밋 안 함.
- 2026-12-09 12:12 KST (Claude Code, 사용자 요청): RENAME 시트 간격 — 기준 14px: 좌우 여백, 입력칸→버튼, CANCEL↔SAVE 사이 14; 맨 위(RENAME 글자→입력칸)와 맨 아래(버튼→키보드/화면 아래)는 2배 28px. `.rename-sheet` CSS(padding 0 14px calc(28px + safe-area), actions gap/margin 14, heading margin-bottom 15.25px), 키보드 여백 칸은 키보드 높이 − safe-area(키보드가 이미 홈 표시줄 영역을 덮으므로). 다른 시트(달력·일수 등)는 그대로. 브라우저 측정 일치, 키보드 위 28px는 실기기 확인 필요. test 113/113, iPhone 설치·실행. 커밋 안 함.
- 2026-12-09 12:15 KST (Claude Code, 사용자 선택): 사이드 메뉴 MEL 아이콘 CalendarBlank → BookOpenText(펼친 책). 쓰지 않게 된 CalendarBlank import 삭제. test 113/113, iPhone 설치·실행. 커밋 안 함.
- 2026-12-09 12:25 KST (Claude Code, 사용자 선택): 사이드 메뉴 NEF·MOI 아이콘 Clock → CalendarCheck(기한 체크). Calc 기록 시계(표시창 왼쪽 위·기록 화면 안)를 직접 그린 ClockGlyph → Phosphor `Clock`(사이드 메뉴 원래 NEF·MOI 아이콘과 같은 모양). 표시창 시계는 원 지름 20px·위치(툴바 왼쪽 6px, 위 3px) 그대로 맞춤(size 24.6, margin 3.7/0.7 — 브라우저 측정 원 20px·위치 일치). ClockGlyph 함수 삭제. test 113/113, iPhone 설치·실행. 커밋 안 함.
- 2026-12-09 12:30 KST (Claude Code, 사용자 요청): 사이드 메뉴 TOOLS 글자→Calc 강조 상자 위, 상자 위→아이콘, 상자 왼쪽→아이콘을 모두 13px로(브라우저 측정 4줄 모두 13/13, TOOLS→첫 줄 13). TOOLS 제목만 padding-bottom 13px(`:has(+ .drawer-nav-list)`), TOOLS 줄 왼쪽 padding 12→13px. SETTINGS·SUPPORT 제목 간격은 그대로. test 113/113, iPhone 설치·실행. 커밋 안 함.
- 2026-12-09 12:35 KST (Claude Code, 사용자 요청): Fuel 입력 숫자(0.800/6.68) 왼쪽 들여쓰기 14→22px(fieldStyle padding 12px 14px 12px 22px, 두 칸 공통). test 113/113, iPhone 설치·실행. 커밋 안 함.
- 2026-12-09 사용자 결정 (향후 광고 배너): 광고는 아직 넣지 않으며 화면 아래 빈 공간도 미리 비워 두지 않음. 나중에 하단 배너(AdMob 적응형, 휴대폰 약 50~60pt)를 넣을 때 광고를 받아 오지 못하면(오프라인·비행기 모드·로드 실패) 배너 자리를 숨기고 화면을 원래대로 씀 — 빈 자리를 남기지 말 것. 계산 기능은 광고와 무관하게 오프라인 동작 유지. 광고 도입 시 App Store 개인정보 답변(현재 Data Not Collected)·privacy.html·ATT 검토 필요.
- 2026-12-09 13:09 KST (Antigravity, 사용자 요청 — 1.0.1 제출 전 코드 중복·추상화 최종 검증 및 수정): ① 실제 버그 1건 수정 — `MoiNefTab` 일수 저장 시 `Number(days) || 240`이 `"0"` 입력을 `240`으로 덮어쓰던 버그를 `days === "" ? 240 : Number(days)`로 수정(`0 days` 저장 및 `CLEAR` → `RESET TO 240` 모두 정상 동작). ② 중복 제거·추상화·죽은 코드 정리 — `app.jsx`: `MelTab`·`MoiNefTab`의 동일 일수 선택 버튼을 `DaysPickerTrigger`로 통합, `SideMenu` `TOOLS` 행의 아이콘+제목 마크업(`lead`) 및 `select` 핸들러 중복 통합, 미사용 `useMemo` import·고아 `ClockGlyph` 주석·불필요한 `guideText(item).title` 호출 정리; `index.html`: 죽은 CSS 3건(`.drawer-header>strong`, `.flight-log-drawer>footer`, `.section-bar strong`) 제거 및 5곳에 흩어져 있던 `@media (prefers-reduced-motion: reduce)` 블록을 1개로 통합. ③ 검증 완료: `pnpm run verify` **113/113 통과**, `pnpm run sync` 완료, Playwright E2E 검증 통과(다크 OS 첫 설치 라이트 기본·NORMAL 기본·한국어 7단계 가이드·MEL A/NEF·MOI `0 days` & `RESET TO 240`·사이드 메뉴 이름 변경 및 닫힘 모션, 에러 0건). 제출 전 필수 체크: 버전(`1.0.0` → `1.0.1`), 빌드 번호(`CURRENT_PROJECT_VERSION` 상향), 최신 UI(`NORMAL`·`DENSITY`) 기준 스토어 스크린샷 반영 후 업로드 필요.
- 2026-12-09 12:50 KST (Claude Code, 사용자 요청): 스토어 이미지 시안 v4 (`release/store-concept-20261209/render.mjs`, Git 미추적) — 현재 dist에서 다시 촬영(NORMAL 기본 모드라 TIME 먼저 선택, 새 키패드·DENSITY 띠·새 아이콘 반영), 앱 시계를 상태 표시줄과 같은 09:41 KST로 고정(page.clock, timezone Asia/Seoul, 날짜 08-DEC-2026), MEL Category A를 5일로 채움(13-DEC-2026), 7번째 장 `07-dark`(LIGHT · DARK, "Easy on the eyes / day or night", 다크 MEL + 어두운 배경) 추가. frames 7장 1320×2868 알파 없음 + overview.png. iPad·Play 규격과 실제 App Store 업로드는 아직 안 함. 이전 v3 스크립트는 세션 스크래치패드 render.v3.mjs.
- 2026-12-09 12:55 KST (Claude Code, 사용자 요청): 스토어 이미지 시안에서 1번(앱 아이콘+Time 계산기)을 빼고 6장으로(01-calc-normal ~ 06-dark), render.mjs가 실행 때마다 frames 폴더를 비우고 새로 만듦. 1.0.0 제출용 `release/store-20261208/screenshots/`는 삭제 여부 사용자 확인 대기.
- 2026-12-09 13:00 KST (Claude Code, 사용자 승인): 1.0.0 제출용 스크린샷 폴더 `release/store-20261208/screenshots/`(iPhone·iPad·iPhone Duo·Play 규격, 약 3.9MB, Git 미추적) 영구 삭제. 같은 폴더의 `capture.mjs`와 서명 AAB는 남김(필요하면 capture.mjs로 재촬영 가능). 1.0.1 스토어 이미지는 `release/store-concept-20261209/frames/` 6장(iPhone 6.9")만 있음 — iPad·Play 규격은 아직 없음.
- 2026-12-09 13:20 KST (Claude Code, 사용자 요청): 1.0.1 App Store 등록 문구 정리 `release/store-1.0.1/METADATA.md`(Git 미추적) — 한국어 이름 `Aircraft Timer: MEL 계산기`(23자)·부제 `항공정비 MEL·날짜·시간 계산기`(18자)·키워드 85자, 영어 이름 `Aircraft Timer: MEL Calculator`(30자)·부제 `MEL, time & date calculator`(27자)·키워드 89자, 프로모션 문구·What's New·설명 변경점·스크린샷 6장 목록. 이름·부제·키워드는 새 버전 제출 때만 변경 가능, 홈 화면 앱 이름은 그대로. App Store Connect 입력은 아직 안 함.
- 2026-12-09 13:45 KST (Claude Code, 사용자 요청): ① iPad 13" 스토어 이미지 6장 추가 — `release/store-concept-20261209/render.mjs`가 기기별로 촬영(iPhone 402pt@3x, iPad 834pt@2x, 상태 표시줄 9:41 Tue Dec 8), 결과 `frames/iphone-6.9-1320x2868/`·`frames/ipad-13-2064x2752/` 각 6장(알파 없음), overview.png 2줄. `release/store-1.0.1/METADATA.md` 경로 갱신. ② 출시 전 중복 정리(화면 변화 없음): app.jsx — `fmt29MAR`/`fmt29MARZone` 하나로(`fmt29MAR(date, zone="UTC")`), 고정폭 숫자 칸 `fixedCells`(헤더 시계·마감일 공용), `DueHeading` 인라인, 시트 아래 CANCEL+주 버튼 `SheetActions`(달력·일수·이름 변경·기록 삭제 4곳), `fmtHM` 단위 스타일 `HM_UNIT`; lib/core.js — 변환 시트 sec/m.sec 행 공통화, `takesUnit`·`undoSnapshot`(HOUR·MIN·LENGTH); 로그인 제거 후 남아 있던 `src/oauth-callback.js`와 그 테스트 4개 삭제(git rm). `localStore`의 옛 flight-log/account 슬롯은 tests/no-login.test.js가 저장 키 보존으로 고정하고 있어 그대로 둠. 검증: test 109/109(OAuth 4개 삭제분), 정리 전·후 각각 빌드해 스토어 이미지 12장 픽셀 완전 일치, 이름 변경·기록 삭제 시트 동작 확인(페이지 오류 0), iPhone `Timer Beta` 설치 성공 — 자동 실행은 잠금으로 거부. 롤백 원본 세션 스크래치패드 `pre-dedup/`. 커밋 안 함.
- 2026-12-09 13:33 KST (Claude Code, 사용자 요청): Calc 키패드 글자 크기를 가장 큰 값(= 키 30px)으로 통일 — `CALC_KEY_FS = 30` 하나를 모든 키(숫자 24·단위/AC 20·⌫ 26·연산자 28에서 변경, TIME·NORMAL 공통)가 사용, 굵기는 종류별 그대로. 320/375/393/440 폭 × 두 모드에서 모든 키 30px·넘침 없음(320 NORMAL의 hour/inch 좌우 여유 최소 11px). test 109/109, iPhone `Timer Beta` 설치·실행, 시뮬레이터 확인. 스토어 이미지는 아직 예전 글자 크기 — 제출 전 render.mjs 재실행 필요. 커밋 안 함.
- 2026-12-09 13:38 KST (Claude Code, 사용자 정정): 직전 키패드 30px 통일은 되돌림 — 숫자 24, AC 20, ⌫ 26, 연산자 28, = 30 원래대로(CALC_KEY 정리 전과 동일), 단위 키(cm·%·inch·ft·hour·min)는 20px(브라우저 측정 확인). test 109/109, iPhone 설치·실행. 커밋 안 함.
- 2026-12-09 13:40 KST (Claude Code, 사용자 요청): ⌫ 키 아이콘을 가로로 1.25배 늘림 — `CalcButton`에 `sx`(가로 배율) 옵션 추가, `CALC_KEY.back`에 `sx:1.25`(글자 크기 26px·높이 그대로, TIME·NORMAL 공통). test 109/109, 시뮬레이터 확인, iPhone 설치·실행. 커밋 안 함.
- 2026-12-09 13:43 KST (Claude Code, 사용자 결정): ⌫ 아이콘 가로 늘림(sx 1.25) 되돌림 — CalcButton·CALC_KEY 원래 상태와 동일. 사용자 판단: 원래 모양이 최선.
- 2026-12-09 13:50 KST (Claude Code, 사용자 요청 — 1.0.1 출시): 최종 코드 검토(마지막 커밋 이후 diff 전체) — 새 버그 없음, 중복 정리는 13:45 항목대로. 버전은 이미 1.0.1(iOS 빌드 3, Android versionCode 2). 스토어 이미지 12장(iPhone·iPad) 최종 dist로 재촬영. 1.0.1 커밋 후 `release:ios --upload`로 App Store Connect 업로드, 버전 페이지 입력은 `release/store-1.0.1/METADATA.md` 기준. 심사 제출은 사용자 확인 후.
- 2026-12-09 14:20 KST (Claude Code, 1.0.1 App Store Connect 입력): 커밋 `4b061cb` 기준 아카이브는 성공했지만 업로드가 `EXPORT FAILED`로 실패함 — Xcode의 App Store Connect 계정 로그인 만료("App Store Connect access for 46H3247PAS is required", `release/store-1.0.1/ios-upload.log`). 사용자가 Xcode → Settings → Accounts에서 다시 로그인한 뒤 `pnpm run release:ios -- --team-id 46H3247PAS --upload`를 다시 실행해야 함. App Store Connect 1.0.1(제출 준비 중): 앱 정보의 영어 이름 `Aircraft Timer: MEL Calculator`·부제 `MEL, time & date calculator`, 한국어 현지화 추가(이름 `Aircraft Timer: MEL 계산기`·부제 `항공정비 MEL·날짜·시간 계산기`) 저장. 버전 페이지 영어·한국어 프로모션 텍스트·설명·새 기능·키워드(두 언어 모두 MEL 포함)·한국어 지원 URL 저장. 스크린샷: iPhone 6.9"·iPad 13" 1.0.0 이미지를 삭제하고 새 6장씩으로 교체(영어; 한국어는 별도 이미지 없이 기본 언어 이미지를 씀). 남은 일: 빌드 3 업로드 → 버전에서 빌드 선택 → 사용자 확인 후 심사 제출. CDL 키워드는 앱 기능이 아니라 넣지 않음(사용자 결정 대기).
- 2026-12-09 14:06 KST (Claude Code): 사용자가 Xcode에 다시 로그인한 뒤 재업로드 성공 — `Upload succeeded` / `EXPORT SUCCEEDED` (1.0.1 빌드 3, 로그 `release/store-1.0.1/ios-upload.log`). App Store Connect의 빌드 처리가 끝나야 버전 페이지에서 빌드를 고를 수 있음. 빌드 선택과 심사 제출은 아직 안 함.
- 2026-12-09 14:13 KST (Claude Code, 사용자 승인 "네, 제출해줘"): 1.0.1에 빌드 3을 붙이고 App Store 심사에 제출함 — 상태 **심사 대기 중**. 처음 제출 때 한국어 현지화의 개인정보 처리방침 URL이 비어 있어 막혔으므로 `https://actime.pages.dev/privacy`를 넣음(앱 개인정보 → 한국어). 출시 방식은 1.0.0 설정 그대로(바꾸지 않음).
- 2026-12-09 (Claude Code, 사용자 결정): Apple Watch 앱 설계 시작 — 네 기능(TIME·MEL·NEF·MOI·Fuel) 모두, 시계 단독 동작 + iPhone 설정 동기화(기준 시간대·현지 시간대·NEF 일수·이름), 시작일은 START 누르면 watchOS 기본 날짜 선택 + TODAY. 네이티브 SwiftUI watchOS 타깃이며 계산은 Swift 이식 + JS 기준값 대조 테스트. 설계 문서 `docs/superpowers/specs/2026-12-09-apple-watch-design.md` (커밋 안 함, 사용자 검토 대기). 코드 작업 없음.
- 2026-12-09 (Claude Code): Apple Watch 구현 계획 `docs/superpowers/plans/2026-12-09-apple-watch.md` 작성(9개 작업: WatchCore Swift 패키지 날짜·TIME·Fuel 이식 + JS 기준값 대조 `swift test`, Xcode watchOS 타깃 추가(GUI), 4화면, WatchSync 플러그인, 1.1.0 준비). 계획만 썼고 코드·커밋 없음.
- 2026-12-09 (Claude Code, Apple Watch 구현 Task 1~3 완료, 서브에이전트 + 검토): `ios/WatchCore` Swift 패키지 — DueDate(날짜 5,520개 경우: 서머타임·자정 전환·시간대별 자정 직전/직후), TimeCalc(키 입력 17가지), Fuel(942개) 모두 JS(`lib/core.js`)와 일치. `scripts/gen-watch-fixtures.mjs` → `ios/WatchCore/Tests/WatchCoreTests/Fixtures/core-parity.json`, `tests/watch-fixtures.test.js`(기준값 최신 여부), `package.json` 스크립트 `gen:watch-fixtures`·`test:watch`, `.gitignore`에 `ios/WatchCore/.build/`. 검증: `swift test` 5개 통과, `node --test` 110/110. 커밋 안 함. 진행 기록(git 무시) `.superpowers/sdd/2026-12-09-apple-watch/progress.md`. 다음: Task 4 — 사용자가 Xcode에서 watchOS 타깃 추가(계획 문서 Task 4 Step 1) 후 이어서 진행.
- 2026-12-09 (Claude Code, Apple Watch Task 4~8 + 사용자 UI 피드백): `scripts/add-watch-target.rb`(xcodeproj gem)로 watchOS 타깃 `WatchApp` 추가(번들 ID Release `com.parksunghyun.aircrafttimer.watchkitapp` / Debug `.beta.watchkitapp`, watchOS 10, 팀 46H3247PAS, iPhone 앱에 `Watch/WatchApp.app` 포함, 공유 스킴 `xcshareddata/xcschemes/WatchApp.xcscheme`). 화면 `ios/App/WatchApp/`: TimeView(TIME 키패드 화면 꽉 채움), DueViews(MEL·NEF·MOI — START 누르면 watchOS 날짜 휠 + TODAY/SET 한 줄, 시트 X 없음, A `SET ›`/`+Ndays ›`, B~D `+3days`…, NEF도 MEL 줄 형식 `A +240days 날짜`, 1분마다 오늘 갱신, 날짜 휠은 기준 시간대), FuelView(다이얼, 카드 전환 시 값 유지). iPhone→시계 설정 동기화 `ios/App/App/WatchSyncPlugin.swift`(WCSession applicationContext; 기준 시간대·현지 시간대·NEF 일수·이름; 시계 앱을 나중에 설치해도 재전송) + `app.jsx` iOS 전용 useEffect, `tests/watch-sync.test.js`. 검증: verify 112/112, `swift test` 5개, WatchApp·App 시뮬레이터 빌드, 46mm/42mm 시계 시뮬레이터에서 130+45=2:15·MEL/NEF 날짜·Fuel 0.816→6.81·시작일 변경 확인. **실제 iPhone↔시계 동기화는 아직 미확인**(짝지은 시뮬레이터 설치가 멈춤). 남은 일: Task 9(1.1.0 버전·시계 앱 아이콘 — 아이콘 없으면 App Store 업로드 거절), 전체 최종 검토. 커밋 안 함.
- 2026-12-09 (Claude Code, 사용자 요청: 전체 코드 중복·추상화 정리, 동작 변경 없음): MEL B/C/D 일수·240·`DD-MON-YYYY` 형식을 `lib/core.js`(`MEL_CATEGORY_DAYS`, `NEF_MOI_DEFAULT_DAYS`, `fmt29MAR`)와 `src/saved-state.js`(`DEFAULT_CALCULATOR_SETTINGS`) 한 곳으로 모음, core 별칭 `fmtHMShort`·`fmtLength` 삭제, app.jsx 저장 설정 4개를 `useStoredState`로, 워치 `civil(from:)`→`DueDate.today`, `dueText`, `lbRange`, 쓰지 않는 `basisLabel` 삭제. 워치 기준값 JSON 바이트 동일, verify JS 112/112 + swift 6/6, iOS Release·WatchApp 빌드 성공, 헤드리스 Chrome 393×852 화면·계산 확인(오류 0), sync 완료. 상세 `.superpowers/sdd/2026-12-09-apple-watch/dedup-report.md`. 커밋 안 함.
- 2026-12-09 22:30 KST (Claude Code, 사용자 요청 2차 묶음 + 1.0.1 재지정): **워치** `+Nd` 짧은 표기, Category A 주황, 워치 화면 위 UTC/현지 알약(워치에서 고른 값은 폰이 기준 시간대를 실제로 바꿀 때만 덮어씀 — `watch.phoneBasis`), 동기화 전 현지 라벨 LOCAL, AC·⌫ 폰과 같은 주황, 키패드 모서리 잘림 방지 여백, Fuel 제목 `FUEL DENSITY`·단위 왼쪽/숫자 오른쪽·↕ 화살표만·폰 단위 설정(g/cm³·kg/m³) 따름(kg/m³ JS 대조 기준값 추가). NORMAL 계산기는 시계 화면에 24키가 들어가지 않아 보류. **폰** 사이드 메뉴 SETTINGS에 `Density Unit`(Standard Time과 Theme 사이, Fuel 탭 알약과 같은 상태·저장 키 `maintToolFuelMassUnit`, 워치 동기화 `densityUnit`), Fuel 숫자 오른쪽 정렬(× 왼쪽), 탭 막대 NEF·MOI 길게 누르기(500ms) → RENAME 시트(iOS에서 손 뗄 때 시트가 닫히지 않게 touchend 처리, 다른 탭 첫 탭이 무시되던 문제 수정 — 실기기 확인 필요), 섹션 이름 SUPPORT→`ABOUT`, 아이콘 Question/LockSimple/FileText/EnvelopeSimple, 메뉴 아래 여백 축소. 전체 코드 중복·추상화 정리(`.superpowers/sdd/2026-12-09-apple-watch/dedup-report.md`, 동작 변화 없음). **버전 1.0.1 (빌드 4)** — 사용자가 1.0.1 심사를 취소하고 1.0.1로 재지정; 빌드 1은 이미 올린 빌드 3보다 낮아 App Store가 거절하므로 4 유지(App·WatchApp 4개 설정, APP_VERSION, package.json, Android 1.0.1/versionCode 3). 42mm·46mm 시계 시뮬레이터에서 TIME 130+45=2:15, MEL(시작일 08-DEC → A+6d 14-DEC, B 11-DEC, C 18-DEC, D 07-APR-2027), NEF 240d, Fuel 0.864↔7.21 확인. verify JS 112/112 + swift 6/6, Release·WatchApp 빌드 성공, iPhone `Timer Beta` 설치 성공(자동 실행은 잠금으로 거부). 워치 스토어 스크린샷 4장 `release/store-1.0.1/watch-screenshots/`(46mm 416×496, 알파 없음). 미확인: 실제 iPhone↔워치 동기화·실기기 워치. 커밋·업로드 안 함. 업로드 전 App Store Connect에서 1.0.1 상태(심사 취소로 편집 가능) 확인 필요, 1.0.1 버전 페이지에 Apple Watch 스크린샷 추가 필요.
- 2026-12-09 23:15 KST (Claude Code, 워치 실기기형 피드백 3차): TIME 화면을 시스템 시계 아래(안전 영역)에서 시작해 `TIME` 제목 잘림 해결, 키 높이를 폭의 0.68배 이하(계산기 앱 비율)로 낮추고 남는 공간은 키패드 위로, + − 글자 흰색. 제목은 공용 `ScreenTitle`(15pt semibold 주황) — TIME·MEL·NEF·MOI·FUEL DENSITY 모두 같은 크기. 날짜 휠은 가운데 줄 외 위아래를 어둡게(그라데이션 마스크), TODAY/SET는 공용 `SheetButton`(높이 34, 좌우 여백). Category A 시트는 숫자만 상자 다이얼 + 뒤에 `days`, SET 낮춤. MEL A `set ›`(소문자, +3d와 같은 11pt), UTC/LOCAL 선택 알약 흰 바탕·검정 글자, START 박스 위·아래 간격 동일(7pt). 42mm·46mm 시뮬레이터에서 네 화면 확인, 워치 스토어 스크린샷 4장 재촬영(`release/store-1.0.1/watch-screenshots/`), verify 통과·iPhone `Timer Beta` 설치(자동 실행은 잠금으로 거부). 커밋·업로드 안 함.
- 2026-12-09 23:30 KST (Claude Code, 워치 피드백 4차): 네 화면 제목을 시스템 시계 줄 왼쪽(NavigationStack 툴바 topBarLeading, `screenTitle()`)에 두어 모든 페이지 같은 높이·잘림 없음, 본문 좌우 10pt. TIME 계산식은 결과 위 오른쪽 줄로 복귀. START 띠는 좌우 경계 없이 화면 끝까지(주황 32%, 글자 흰색 13pt) — START 글자는 A~D 글자 열, 날짜는 날짜 열과 정렬(글자 열 왼쪽 정렬). Fuel 카드는 숫자 왼쪽(세로 가운데)·단위 오른쪽 아래, 두 카드 모두 주황 테두리(크라운이 도는 카드는 배경이 더 밝음). 42mm·46mm 확인, 워치 스크린샷 4장 재촬영, iPhone `Timer Beta` 설치(잠금으로 자동 실행 거부). 42mm MEL은 D 줄이 페이지 점에 닿을 만큼 꽉 참(스크롤 가능). 커밋·업로드 안 함.
- 2026-12-09 23:40 KST (Claude Code, 워치 5차): MEL·NEF·MOI 본문을 10pt 위로(알약·START 상승, 42mm 스크롤 흐림에 걸리지 않는 한도), A~D 줄 간격 확대(세로 여백 3→5pt, START 위아래 간격은 동일 유지), Fuel 카드 묶음 10pt 아래로, 숫자 왼쪽 여백 14pt(위아래 보이는 간격과 같게). 42mm·46mm 확인. 워치 스토어 스크린샷은 이번 변경 전 것 — 업로드 전 재촬영 필요. REGULAR(NORMAL) 계산기 워치 기본화는 사용자 결정 대기.
- 2026-12-09 23:50 KST (Claude Code, 사용자 결정 "REGULAR 추가"): 워치 첫 페이지(기본)에 REGULAR 계산기 추가 — 숫자·소수점·+ − × ÷·%·AC·⌫·= (AC % ⌫ ÷ / 789× / 456− / 123+ / 0(2칸) . =), 휴대폰 NORMAL과 같은 규칙(왼쪽부터 순서대로, `a + n%`는 a의 n% 더하기, 소수 10자리 반올림, en-US 쉼표 표시), 단위 키(hour·min·inch·ft·cm)는 없음. 계산 `ios/WatchCore/Sources/WatchCore/RegularCalc.swift`, JS `computeTokens`·`fmtNum`과 409가지 대조(`core-parity.json` regular, `RegularCalcTests`). TIME·REGULAR 화면 공통 배치/키 `ios/App/WatchApp/CalcScreen.swift`, 화면 `RegularView.swift`(둘 다 WatchApp 타깃 등록). 페이지 순서: REGULAR, TIME, MEL, NEF·MOI, Fuel. support.html Apple Watch 문구 갱신. verify JS + swift 8/8, 42mm·46mm 확인(200+10%=220), iPhone 설치(잠금으로 자동 실행 거부). 워치 스토어 스크린샷 재촬영 필요(REGULAR 포함 5장), 커밋·업로드 안 함.
- 2026-12-10 00:05 KST (Claude Code, 사용자 결정): 워치 REGULAR 계산기 삭제(일반 계산은 Apple Watch 기본 계산기 사용) — `RegularCalc.swift`·`RegularCalcTests.swift`·`RegularView.swift`·대조 기준값 regular 부분·support.html 문구 제거, 페이지 순서 TIME → MEL → NEF·MOI → Fuel로 복귀. TIME 키 높이 상한을 폭의 0.68 → 0.76배로(46mm에서 약 12% 높아짐, 42mm는 화면 높이 한계라 그대로). 시스템 시계 숨김은 watchOS에서 불가 확인(`persistentSystemOverlays(.hidden)`을 써도 시계가 남고, 오른쪽 위에 항목을 두면 시계가 가운데로 밀려 겹침) — 되돌림. 워치 스토어 스크린샷 재촬영 필요.
- 2026-12-10 00:15 KST (Claude Code, 워치 피드백): START를 화면 끝까지 이어지는 띠 → 둥근 알약(좌우 8pt 바깥으로, 글자는 A~D·날짜 열 정렬 유지), TIME 키 높이 상한 폭의 0.86배 + 계산 표시를 제목 줄 아래 빈 공간으로 14pt 올림(46mm 키 높아짐), 제목을 시스템 시계와 같은 줄로(-7pt), Fuel 두 카드 같은 색(선택 카드 구분 없음). 42mm·46mm 확인. 워치 스토어 스크린샷 재촬영 필요, 커밋·업로드 안 함.
- 2026-12-10 00:25 KST (Claude Code, 사용자 요청): 워치 제목을 시스템 시계와 같은 밑선으로(`.offset(y: -9.5)`) — 시뮬레이터 화면 픽셀 측정으로 글자 아래 끝 46mm 62/62, 42mm 55/55 일치.
- 2026-12-10 00:40 KST (Claude Code, 사용자 요청): 워치 시스템 시계 뒤에 시계 크기만큼 검은 가림막(`ClockBlock`, 페이지 위에 고정 — 옆 페이지 제목이 넘어올 때 시간과 겹치지 않음; 46mm·42mm에서 빨간색으로 위치 확인 후 검정), MEL·NEF 알약·START 6pt 더 올림(-16), TIME 키 높이 상한 0.95배·표시 -22pt. 워치 스토어 스크린샷 4장 재촬영(`release/store-1.0.1/watch-screenshots/`, 46mm 416×496, 알파 없음: TIME 1:30+0:45=2:15, MEL A+5d, NEF·MOI 240d, Fuel 0.800↔6.68). 1.0.1 (빌드 4) 커밋 및 App Store Connect 업로드 진행.
- 2026-12-10 00:45 KST (Claude Code): 1.0.1 (빌드 4) 커밋 `b7ff5ea`(ios27, push 안 함) 후 `release:ios --upload` **Upload succeeded**(로그 `release/store-1.0.1/ios-upload-build4.log`, Apple Watch 앱 포함). `release/store-1.0.1/METADATA.md` What's New에 Apple Watch·Density Unit 추가(한/영). App Store Connect 브라우저 세션 로그아웃 상태라 버전 페이지 작업(빌드 4 선택, What's New 교체, Apple Watch 스크린샷 4장 업로드)은 사용자 로그인 대기. 심사 제출은 사용자 확인 후.

- 2026-12-10 00:56 KST (Codex 인계 확인): `ios27` HEAD `65955e4` 및 직전 앱 커밋 `b7ff5ea` 확인. 최신 iOS `1.0.1 (4)` 업로드 성공 로그와 워치 스크린샷 4장 확인. 현재 소스 `pnpm run verify` 통과(JS 112/112, WatchCore 6/6), 로그 `/tmp/aircrafttimer-handoff-verify-20261210.log`. App Store Connect 다음 단계는 로그인 및 빌드 처리 확인 후 빌드 4 선택, 한·영 What's New 교체, 워치 스크린샷 등록. 심사 제출은 사용자 확인 후. 실기기 iPhone↔Watch 동기화 및 최신 콘솔 상태 미확인.
