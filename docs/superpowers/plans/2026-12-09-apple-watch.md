# Aircraft Timer Apple Watch 앱 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** iPhone 앱과 함께 설치되는 watchOS 앱(TIME·MEL·NEF·MOI·Fuel 4화면)을 만들고, iPhone 설정 4가지를 시계로 동기화한다.

**Architecture:** 계산은 UI 없는 Swift 패키지 `ios/WatchCore`에 두고 Mac에서 `swift test`로 JS 기준값과 대조한다. 화면은 기존 `App.xcodeproj`에 추가한 watchOS SwiftUI 타깃 `WatchApp`이 이 패키지를 쓴다. iPhone 쪽은 Capacitor 플러그인 `WatchSync`가 `WCSession.updateApplicationContext`로 설정을 보낸다.

**Tech Stack:** Swift 6 / SwiftUI (watchOS 10+), Swift Package Manager, WatchConnectivity, Capacitor 플러그인(Swift), Node 22 (기준값 생성), Xcode 27.2.

**Spec:** `docs/superpowers/specs/2026-12-09-apple-watch-design.md`

## Global Constraints

- watchOS 최소 버전 10.0. iOS 앱 최소 버전(15.0)은 바꾸지 않는다.
- 날짜 계산은 `lib/core.js` `calcDuePair`와 결과가 하나도 다르면 안 된다(기준값 대조 테스트가 통과해야 다음 작업 진행).
- MEL 일수 B=3, C=10, D=120, NEF·MOI 기본 240. A·NEF 일수 범위 0~9999. 바꾸지 말 것.
- Fuel 계수는 정의값 `3.785411784 / 0.45359237`(≈8.3454). 근사값 금지.
- 날짜 표시 형식 `DD-MON-YYYY`(예: `08-DEC-2026`), 월은 영어 대문자 3글자.
- 시간 표시: 입력 중 `4:66`처럼 누른 그대로, 확정 값은 `5:06`. 음수는 `−`(U+2212).
- iPhone 저장 키(`aircraftTimeDateBasis`, `maintTimerSelectedTz`, `maintTimerTzMode`, `maintToolCalculatorSettingsV1`)의 이름·형식은 바꾸지 않는다.
- 데이터 수집 없음(Data Not Collected) 유지. 네트워크 요청 금지.
- 강조색 주황 `#E8642A`, 시계 배경은 검정.
- 이 저장소 규칙: **커밋은 사용자가 요청할 때만** 한다. 각 작업 끝의 커밋 단계는 사용자가 허락한 경우에만 실행한다. `git reset --hard`, `git clean` 금지.
- 매 작업 후 `pnpm run verify`가 통과해야 한다(PATH: `export PATH="$HOME/.local/bin:$HOME/.local/node/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"`).

## 파일 구조

| 경로 | 역할 |
| --- | --- |
| `ios/WatchCore/Package.swift` | 계산 패키지(iOS 15 / watchOS 10 / macOS 13) |
| `ios/WatchCore/Sources/WatchCore/DueDate.swift` | 날짜(오늘·일수 더하기·표시) |
| `ios/WatchCore/Sources/WatchCore/TimeCalc.swift` | TIME 계산기 상태(`timeCalcReducer` 이식) |
| `ios/WatchCore/Sources/WatchCore/Fuel.swift` | 비중 환산 |
| `ios/WatchCore/Tests/WatchCoreTests/*.swift` | 기준값 대조 테스트 |
| `ios/WatchCore/Tests/WatchCoreTests/Fixtures/core-parity.json` | JS가 만든 기준값(생성물) |
| `scripts/gen-watch-fixtures.mjs` | 기준값 생성 스크립트 |
| `tests/watch-fixtures.test.js` | 기준값 파일이 최신인지 검사 |
| `ios/App/WatchApp/` | watchOS 앱 화면(SwiftUI) |
| `ios/App/App/WatchSyncPlugin.swift` | iPhone → 시계 설정 전송 |
| `app.jsx` | 설정이 바뀔 때 `WatchSync.update` 호출 |

---

### Task 1: WatchCore 패키지 + 날짜 계산 + 기준값 대조

**Files:**
- Create: `ios/WatchCore/Package.swift`
- Create: `ios/WatchCore/Sources/WatchCore/DueDate.swift`
- Create: `scripts/gen-watch-fixtures.mjs`
- Create: `ios/WatchCore/Tests/WatchCoreTests/DueDateTests.swift`
- Create: `tests/watch-fixtures.test.js`
- Modify: `package.json` (scripts)

**Interfaces:**
- Produces:
  - `public struct CivilDate: Equatable, Hashable { public let year: Int; public let month: Int; public let day: Int }`
  - `public enum DueDate { static func today(in zone: TimeZone, now: Date = Date()) -> CivilDate; static func adding(_ days: Int, to start: CivilDate) -> CivilDate; static func format(_ d: CivilDate) -> String; static let melDays: [String: Int] }`
  - 테스트용 `struct Fixtures`(테스트 타깃 안, `Fixtures.load()`가 `Bundle.module`의 JSON을 읽음)
  - npm 스크립트 `gen:watch-fixtures`, `test:watch`

배경: JS `calcDuePair`는 시작일(오늘 또는 지정일)의 23:59를 기준 시간대에서 잡고, 그 시간대 달력으로 일수를 더한 뒤 같은 시간대로 날짜를 표시한다. 따라서 결과 날짜 = 시작 달력 날짜 + N일이다. 시간대는 "오늘이 며칠인가"에만 영향을 준다. Swift는 이 규칙을 그대로 구현하고, 기준값 테스트로 JS와 같은지 확인한다(서머타임 지역과 자정 전환 지역 포함).

- [ ] **Step 1: 패키지 파일 만들기**

`ios/WatchCore/Package.swift`:

```swift
// swift-tools-version:5.9
import PackageDescription

let package = Package(
    name: "WatchCore",
    platforms: [.iOS(.v15), .watchOS(.v10), .macOS(.v13)],
    products: [.library(name: "WatchCore", targets: ["WatchCore"])],
    targets: [
        .target(name: "WatchCore"),
        .testTarget(name: "WatchCoreTests", dependencies: ["WatchCore"], resources: [.copy("Fixtures")]),
    ]
)
```

- [ ] **Step 2: 기준값 생성 스크립트 작성**

`scripts/gen-watch-fixtures.mjs`:

```js
// Writes the JS results that the Swift WatchCore tests must match exactly.
import { writeFileSync, mkdirSync } from "node:fs";
import { calcDuePair, getPartsInZone } from "../lib/core.js";

const MON3 = ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
const pad = (n) => String(n).padStart(2, "0");
const fmt = (date, zone) => { const p = getPartsInZone(date, zone); return `${pad(p.day)}-${MON3[p.month - 1]}-${p.year}`; };

const ZONES = ["Asia/Seoul", "America/New_York", "Europe/London", "Australia/Sydney",
  "America/Santiago", "America/Havana", "Asia/Beirut", "Pacific/Chatham", "Asia/Kolkata"];
const DAYS = [0, 1, 3, 10, 120, 240, 365, 9999];
const DATES = ["2026-03-07","2026-03-08","2026-03-28","2026-03-29","2026-04-04","2026-04-05",
  "2026-10-03","2026-10-04","2026-10-24","2026-10-25","2026-10-31","2026-11-01",
  "2026-12-31","2028-02-28","2028-02-29"];
const NOWS = ["2026-12-08T14:59:59Z","2026-12-08T15:00:00Z","2026-03-08T06:59:00Z","2026-03-08T07:00:00Z",
  "2026-10-24T23:30:00Z","2026-04-04T13:30:00Z","2026-12-31T23:59:59Z","2027-01-01T00:00:00Z"];

export function buildFixtures() {
  const due = [];
  for (const zone of ZONES) for (const basis of ["UTC", "LOCAL"]) for (const days of DAYS) {
    const shownZone = basis === "UTC" ? "UTC" : zone;
    for (const date of DATES) {
      const pair = calcDuePair("A", days, true, date, zone, basis);
      due.push({ date, zone, basis, days, expected: fmt(basis === "UTC" ? pair.utc : pair.local, shownZone) });
    }
    for (const now of NOWS) {
      const pair = calcDuePair("A", days, false, "", zone, basis, new Date(now));
      due.push({ now, zone, basis, days, expected: fmt(basis === "UTC" ? pair.utc : pair.local, shownZone) });
    }
  }
  return { due };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = new URL("../ios/WatchCore/Tests/WatchCoreTests/Fixtures/", import.meta.url);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL("core-parity.json", dir), JSON.stringify(buildFixtures(), null, 1) + "\n");
}
```

`package.json` `scripts`에 추가:

```json
"gen:watch-fixtures": "node scripts/gen-watch-fixtures.mjs",
"test:watch": "swift test --package-path ios/WatchCore"
```

Run: `pnpm run gen:watch-fixtures`
Expected: `ios/WatchCore/Tests/WatchCoreTests/Fixtures/core-parity.json` 생성, `due` 항목 3,312개(9 zones × 2 basis × 8 days × (15 dates + 8 nows)).

- [ ] **Step 3: 실패하는 Swift 테스트 작성**

`ios/WatchCore/Tests/WatchCoreTests/DueDateTests.swift`:

```swift
import XCTest
@testable import WatchCore

struct Fixtures: Decodable {
    struct Due: Decodable { let date: String?; let now: String?; let zone: String; let basis: String; let days: Int; let expected: String }
    let due: [Due]
    static func load() throws -> Fixtures {
        let url = Bundle.module.url(forResource: "core-parity", withExtension: "json", subdirectory: "Fixtures")!
        return try JSONDecoder().decode(Fixtures.self, from: Data(contentsOf: url))
    }
}

final class DueDateTests: XCTestCase {
    func testMatchesJavaScriptForEveryFixture() throws {
        let iso = ISO8601DateFormatter()
        var failures: [String] = []
        for c in try Fixtures.load().due {
            let zone = c.basis == "UTC" ? TimeZone(identifier: "UTC")! : TimeZone(identifier: c.zone)!
            let start: CivilDate
            if let date = c.date {
                let p = date.split(separator: "-").map { Int($0)! }
                start = CivilDate(year: p[0], month: p[1], day: p[2])
            } else {
                start = DueDate.today(in: zone, now: iso.date(from: c.now!)!)
            }
            let got = DueDate.format(DueDate.adding(c.days, to: start))
            if got != c.expected { failures.append("\(c) → \(got)") }
        }
        XCTAssertTrue(failures.isEmpty, failures.prefix(5).joined(separator: "\n"))
    }

    func testFormat() {
        XCTAssertEqual(DueDate.format(CivilDate(year: 2026, month: 12, day: 8)), "08-DEC-2026")
    }
}
```

Run: `pnpm run test:watch`
Expected: FAIL — `cannot find 'DueDate' in scope`

- [ ] **Step 4: 날짜 구현**

`ios/WatchCore/Sources/WatchCore/DueDate.swift`:

```swift
import Foundation

public struct CivilDate: Equatable, Hashable {
    public let year: Int, month: Int, day: Int
    public init(year: Int, month: Int, day: Int) { self.year = year; self.month = month; self.day = day }
}

public enum DueDate {
    public static let melDays: [String: Int] = ["B": 3, "C": 10, "D": 120]
    public static let nefMoiDefault = 240
    private static let months = ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"]

    private static func gregorian(_ zone: TimeZone) -> Calendar {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = zone
        return c
    }
    private static let utc = gregorian(TimeZone(identifier: "UTC")!)

    /// Today's calendar date in the basis zone (UTC or the local zone).
    public static func today(in zone: TimeZone, now: Date = Date()) -> CivilDate {
        let p = gregorian(zone).dateComponents([.year, .month, .day], from: now)
        return CivilDate(year: p.year!, month: p.month!, day: p.day!)
    }

    /// Calendar-day addition. The deadline is 23:59 of the returned date in the basis zone.
    public static func adding(_ days: Int, to start: CivilDate) -> CivilDate {
        let base = utc.date(from: DateComponents(year: start.year, month: start.month, day: start.day))!
        let p = utc.dateComponents([.year, .month, .day], from: utc.date(byAdding: .day, value: days, to: base)!)
        return CivilDate(year: p.year!, month: p.month!, day: p.day!)
    }

    public static func format(_ d: CivilDate) -> String {
        String(format: "%02d-%@-%d", d.day, months[d.month - 1], d.year)
    }
}
```

- [ ] **Step 5: 테스트 통과 확인**

Run: `pnpm run test:watch`
Expected: PASS (2 tests). 실패하면 JS 규칙과 다른 경우이므로 `DueDate`를 고친다 — 기준값을 고치지 말 것.

- [ ] **Step 6: 기준값 최신 여부 검사(Node)**

`tests/watch-fixtures.test.js`:

```js
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildFixtures } from "../scripts/gen-watch-fixtures.mjs";

test("watch parity fixtures match lib/core.js (run pnpm run gen:watch-fixtures)", () => {
  const onDisk = JSON.parse(readFileSync(new URL("../ios/WatchCore/Tests/WatchCoreTests/Fixtures/core-parity.json", import.meta.url)));
  assert.deepEqual(onDisk, buildFixtures());
});
```

Run: `pnpm run verify`
Expected: 기존 109개 + 1개 PASS.

- [ ] **Step 7: 커밋 (사용자 허락 시에만)**

```bash
git add ios/WatchCore scripts/gen-watch-fixtures.mjs tests/watch-fixtures.test.js package.json
git commit -m "Add WatchCore date calculation checked against lib/core.js"
```

---

### Task 2: TIME 계산기 상태 이식

**Files:**
- Create: `ios/WatchCore/Sources/WatchCore/TimeCalc.swift`
- Modify: `scripts/gen-watch-fixtures.mjs` (`time` 항목 추가)
- Create: `ios/WatchCore/Tests/WatchCoreTests/TimeCalcTests.swift`
- Modify: `ios/WatchCore/Tests/WatchCoreTests/DueDateTests.swift` (`Fixtures`에 `time` 필드)

**Interfaces:**
- Consumes: Task 1 `Fixtures`
- Produces:
  - `public enum TimeKey: Equatable { case digit(Int), plus, minus, equals, back, clear }`
  - `public struct TimeCalcState: Equatable { input: String; total: Int?; op: TimeOp; result: Int?; terms: [String]; expr: String; prev: [TimeCalcState] }` (`prev`는 0개 또는 1개)
  - `public enum TimeCalc { static func reduce(_ s: TimeCalcState, _ key: TimeKey) -> TimeCalcState; static func display(_ s: TimeCalcState) -> TimeDisplay; static func formatDuration(_ minutes: Int) -> String; static func formatTyped(_ input: String) -> String; static func parseHHMM(_ input: String) -> Int? }`
  - `public struct TimeDisplay: Equatable { public let main: String; public let chain: String; public let isPlaceholder: Bool; public let isNegative: Bool }`

JS `timeCalcReducer`에서 `sign` 동작은 화면에 키가 없으므로 이식하지 않는다(항상 +1).

- [ ] **Step 1: 기준값에 키 입력 시퀀스 추가**

`scripts/gen-watch-fixtures.mjs`의 import에 `timeCalcInitial, timeCalcReducer, formatDuration, formatTypedHHMM`을 더하고, `buildFixtures()`가 `{ due, time }`을 돌려주도록 바꾼다:

```js
const SEQS = ["130+45=", "533+466=", "466", "1+2+3+4=", "-30=", "130+=", "130+-45=", "130+45=+15=",
  "130+⌫45=", "999999999+1=", "0045+15=", "2359+1=", "130-245=", "100==", "12⌫3+4=", "C130+45=", "130+45=7"];
function runTime(seq) {
  let s = timeCalcInitial();
  for (const ch of seq) {
    const a = /\d/.test(ch) ? { type: "digit", d: ch } : ch === "+" ? { type: "op", op: "+" } : ch === "-" ? { type: "op", op: "-" }
      : ch === "=" ? { type: "equals" } : ch === "⌫" ? { type: "back" } : { type: "clear" };
    s = timeCalcReducer(s, a);
  }
  // Same rules as src/time-calculator.jsx.
  const main = s.result !== null ? formatDuration(s.result) : s.input ? formatTypedHHMM(s.input) : s.total !== null ? formatDuration(s.total) : "0:00";
  const chain = s.total !== null ? s.terms.join(" ") : s.result !== null && s.expr && s.expr !== formatDuration(s.result) ? s.expr : "";
  return { seq, main, chain, placeholder: s.input === "" && s.result === null && s.total === null };
}
```

그리고 `return { due, time: SEQS.map(runTime) };`.

Run: `pnpm run gen:watch-fixtures && pnpm test`
Expected: PASS (fixture 최신).

- [ ] **Step 2: 실패하는 Swift 테스트**

`DueDateTests.swift`의 `Fixtures`에 추가:

```swift
struct Time: Decodable { let seq: String; let main: String; let chain: String; let placeholder: Bool }
let time: [Time]
```

`ios/WatchCore/Tests/WatchCoreTests/TimeCalcTests.swift`:

```swift
import XCTest
@testable import WatchCore

final class TimeCalcTests: XCTestCase {
    func testMatchesJavaScriptKeySequences() throws {
        for c in try Fixtures.load().time {
            var s = TimeCalcState()
            for ch in c.seq {
                let key: TimeKey
                switch ch {
                case "+": key = .plus
                case "-": key = .minus
                case "=": key = .equals
                case "⌫": key = .back
                case "C": key = .clear
                default: key = .digit(Int(String(ch))!)
                }
                s = TimeCalc.reduce(s, key)
            }
            let d = TimeCalc.display(s)
            XCTAssertEqual(d.main, c.main, c.seq)
            XCTAssertEqual(d.chain, c.chain, c.seq)
            XCTAssertEqual(d.isPlaceholder, c.placeholder, c.seq)
        }
    }
}
```

Run: `pnpm run test:watch` → Expected: FAIL (`TimeCalc` 없음)

- [ ] **Step 3: 구현**

`ios/WatchCore/Sources/WatchCore/TimeCalc.swift`:

```swift
import Foundation

public enum TimeKey: Equatable { case digit(Int), plus, minus, equals, back, clear }
public enum TimeOp: Equatable { case plus, minus
    var symbol: String { self == .minus ? "−" : "+" } }

/// Port of timeCalcReducer in lib/core.js (without the unused sign key).
public struct TimeCalcState: Equatable {
    public var input = ""
    public var total: Int? = nil
    public var op: TimeOp = .plus
    public var result: Int? = nil
    public var terms: [String] = []
    public var expr = ""
    public var prev: [TimeCalcState] = []   // state before the last operator (0 or 1)
    public init() {}
}

public struct TimeDisplay: Equatable {
    public let main: String, chain: String, isPlaceholder: Bool, isNegative: Bool
}

public enum TimeCalc {
    public static func parseHHMM(_ input: String) -> Int? {
        guard (1...9).contains(input.count), input.allSatisfy({ $0.isASCII && $0.isNumber }), let n = Int(input), n >= 0 else { return nil }
        return (n / 100) * 60 + n % 100
    }
    public static func formatDuration(_ minutes: Int) -> String {
        let n = abs(minutes)
        return "\(minutes < 0 ? "−" : "")\(n / 60):\(String(format: "%02d", n % 60))"
    }
    public static func formatTyped(_ input: String) -> String {
        let n = Int(input) ?? 0
        return "\(n / 100):\(String(format: "%02d", n % 100))"
    }

    public static func reduce(_ s: TimeCalcState, _ key: TimeKey) -> TimeCalcState {
        switch key {
        case .clear: return TimeCalcState()
        case .digit(let d):
            let old = s.result != nil ? "" : s.input
            if old.count >= 9 { return s }
            var n = s
            n.input = (old == "0" ? "" : old) + String(d)
            n.result = nil
            return n
        case .back:
            if s.result != nil { return TimeCalcState() }
            if s.input.isEmpty, let p = s.prev.first { return p }
            var n = s; n.input = String(n.input.dropLast()); return n
        case .plus, .minus, .equals:
            let isEquals = key == .equals
            let op: TimeOp = key == .minus ? .minus : .plus
            if isEquals && s.result != nil { return s }
            let entry: Int? = s.result ?? (s.input.isEmpty ? nil : parseHHMM(s.input))
            guard let entry else {
                if !isEquals {
                    guard s.total != nil else {
                        // A leading − starts from 0:00 so "− 30 =" gives −0:30.
                        if op == .minus { var n = TimeCalcState(); n.total = 0; n.op = .minus; n.terms = ["0:00", "−"]; n.prev = [s]; return n }
                        return s
                    }
                    var n = s; n.op = op; n.terms = Array(s.terms.dropLast()) + [op.symbol]; return n
                }
                guard let total = s.total else { return s }
                var n = TimeCalcState(); n.result = total; n.expr = s.terms.dropLast().joined(separator: " "); return n
            }
            let result = s.total.map { s.op == .minus ? $0 - entry : $0 + entry } ?? entry
            let chain = s.terms + [formatDuration(entry)]
            var n = TimeCalcState()
            if isEquals { n.result = result; n.expr = chain.joined(separator: " ") }
            else { n.total = result; n.op = op; n.terms = chain + [op.symbol]; n.prev = [s] }
            return n
        }
    }

    /// Same rules as src/time-calculator.jsx: after an operator the big number shows the running total.
    public static func display(_ s: TimeCalcState) -> TimeDisplay {
        let main: String
        var negative = false
        if let r = s.result { main = formatDuration(r); negative = r < 0 }
        else if !s.input.isEmpty { main = formatTyped(s.input) }
        else if let t = s.total { main = formatDuration(t); negative = t < 0 }
        else { main = "0:00" }
        let chain: String
        if s.total != nil { chain = s.terms.joined(separator: " ") }
        else if let r = s.result, !s.expr.isEmpty, s.expr != formatDuration(r) { chain = s.expr }
        else { chain = "" }
        return TimeDisplay(main: main, chain: chain, isPlaceholder: s.input.isEmpty && s.result == nil && s.total == nil, isNegative: negative)
    }
}
```

- [ ] **Step 4: 통과 확인**

Run: `pnpm run test:watch` → Expected: PASS (3 tests). 다르면 Swift를 JS에 맞춘다.

- [ ] **Step 5: 커밋 (사용자 허락 시에만)**

```bash
git add ios/WatchCore scripts/gen-watch-fixtures.mjs
git commit -m "Port the TIME calculator to WatchCore"
```

---

### Task 3: Fuel 환산 이식

**Files:**
- Create: `ios/WatchCore/Sources/WatchCore/Fuel.swift`
- Modify: `scripts/gen-watch-fixtures.mjs` (`fuel` 항목)
- Modify: `DueDateTests.swift` (`Fixtures.fuel`)
- Create: `ios/WatchCore/Tests/WatchCoreTests/FuelTests.swift`

**Interfaces:**
- Produces: `public enum Fuel { static let factor: Double; static func pounds(fromGcm3 g: Double) -> String; static func gcm3(fromPounds lb: Double) -> String }` — 각각 소수 2자리/3자리 문자열.

- [ ] **Step 1: 기준값 추가**

`gen-watch-fixtures.mjs` import에 `fuelDensityFields` 추가, `buildFixtures()`에:

```js
const fuel = [];
for (let i = 500; i <= 1000; i += 1) { const v = (i / 1000).toFixed(3); fuel.push({ from: "gcm3", value: v, expected: fuelDensityFields(v, "gcm3", "gcm3").lbsgal }); }
for (let i = 400; i <= 840; i += 1) { const v = (i / 100).toFixed(2); fuel.push({ from: "lbsgal", value: v, expected: fuelDensityFields(v, "lbsgal", "gcm3").massValue }); }
return { due, time: SEQS.map(runTime), fuel };
```

Run: `pnpm run gen:watch-fixtures && pnpm test` → PASS

- [ ] **Step 2: 실패하는 테스트**

`Fixtures`에 `struct Fuel: Decodable { let from: String; let value: String; let expected: String }` 와 `let fuel: [Fuel]` 추가.

`FuelTests.swift`:

```swift
import XCTest
@testable import WatchCore

final class FuelTests: XCTestCase {
    func testMatchesJavaScript() throws {
        for c in try Fixtures.load().fuel {
            let v = Double(c.value)!
            let got = c.from == "gcm3" ? Fuel.pounds(fromGcm3: v) : Fuel.gcm3(fromPounds: v)
            XCTAssertEqual(got, c.expected, "\(c.from) \(c.value)")
        }
    }
    func testKnownValue() { XCTAssertEqual(Fuel.pounds(fromGcm3: 0.8), "6.68") }
}
```

Run: `pnpm run test:watch` → FAIL

- [ ] **Step 3: 구현**

`ios/WatchCore/Sources/WatchCore/Fuel.swift`:

```swift
import Foundation

public enum Fuel {
    /// 1 US gal = 3.785411784 L, 1 lb = 0.45359237 kg (same as FUEL_DENSITY_FACTOR in lib/core.js).
    public static let factor = 3.785411784 / 0.45359237

    public static func pounds(fromGcm3 g: Double) -> String { fixed(g * factor, 2) }
    public static func gcm3(fromPounds lb: Double) -> String { fixed(lb / factor, 3) }

    /// Number.prototype.toFixed rounds the exact binary value half away from zero;
    /// %f rounds ties to even, so use Decimal on the exact double to match JS.
    static func fixed(_ x: Double, _ digits: Int) -> String {
        var exact = Decimal(x), rounded = Decimal()
        NSDecimalRound(&rounded, &exact, digits, .plain)
        return String(format: "%.\(digits)f", NSDecimalNumber(decimal: rounded).doubleValue)
    }
}
```

- [ ] **Step 4: 통과 확인**

Run: `pnpm run test:watch` → PASS. 실패하는 값이 있으면 `fixed`만 고친다(예: `Decimal(string: String(x))` 대신 다른 반올림). 기준값은 고치지 않는다.

- [ ] **Step 5: 커밋 (사용자 허락 시에만)**

```bash
git add ios/WatchCore scripts/gen-watch-fixtures.mjs
git commit -m "Port fuel density conversion to WatchCore"
```

---

### Task 4: watchOS 타깃 추가 + 설정 저장소 + 4페이지 뼈대

**Files:**
- Modify: `ios/App/App.xcodeproj/project.pbxproj` (Xcode에서 타깃 추가)
- Create: `ios/App/WatchApp/WatchApp.swift`
- Create: `ios/App/WatchApp/WatchSettings.swift`
- Create: `ios/App/WatchApp/PrivacyInfo.xcprivacy`

**Interfaces:**
- Consumes: `WatchCore`
- Produces:
  - `@MainActor final class WatchSettings: ObservableObject { @Published var basisIsUTC: Bool; @Published var tzIdentifier: String /* "auto" 또는 IANA */; @Published var tzLabel: String; @Published var nefMoiDays: Int; @Published var nefMoiName: String; var basisZone: TimeZone; var basisLabel: String; func apply(_ context: [String: Any]) }`
  - `UserDefaults` 키: `watch.basis`, `watch.tz`, `watch.tzLabel`, `watch.nefMoiDays`, `watch.nefMoiName`
  - 루트 뷰 `ContentView`가 `TimeView`, `MelView`, `NefMoiView`, `FuelView`를 가로 페이지로 보여 줌(Task 5~7에서 채움)

- [ ] **Step 1: Xcode에서 타깃 추가 (수동, Xcode GUI)**

1. `ios/App/App.xcodeproj`를 Xcode로 연다.
2. File → New → Target… → watchOS → **App** → Next.
3. Product Name `WatchApp`, Interface SwiftUI, Language Swift, Watch App for Existing iOS App: `App`, Include Tests 끔 → Finish. 스킴 활성화 묻으면 Activate.
4. `WatchApp` 타깃 → General → Minimum Deployments watchOS **10.0**, Display Name `Aircraft Timer`.
5. Build Settings → `PRODUCT_BUNDLE_IDENTIFIER`: Release `com.parksunghyun.aircrafttimer.watchkitapp`, Debug `com.parksunghyun.aircrafttimer.beta.watchkitapp` (iPhone Debug가 `.beta`라서). Info의 `WKCompanionAppBundleIdentifier`도 Release `com.parksunghyun.aircrafttimer`, Debug `com.parksunghyun.aircrafttimer.beta`(빌드 설정 변수 `$(WATCH_COMPANION_ID)`를 만들어 구성별로 지정).
6. Signing: Team `46H3247PAS`, Automatically manage signing.
7. File → Add Package Dependencies… → Add Local… → `ios/WatchCore` 선택 → `WatchCore`를 `WatchApp` 타깃에 추가.
8. 템플릿이 만든 `ContentView.swift`, `WatchAppApp.swift`는 지우고 Step 2~3 파일로 바꾼다(그룹 경로 `ios/App/WatchApp`).
9. App 타깃의 Build Phases → Embed Watch Content에 `WatchApp.app`이 있는지 확인.

- [ ] **Step 2: 설정 저장소**

`ios/App/WatchApp/WatchSettings.swift`:

```swift
import Foundation
import WatchConnectivity

/// Settings synced from the iPhone (aircraftTimeDateBasis, maintTimerSelectedTz/TzMode,
/// maintToolCalculatorSettingsV1). Defaults apply until the iPhone sends them.
@MainActor
final class WatchSettings: NSObject, ObservableObject, WCSessionDelegate {
    private let store = UserDefaults.standard
    @Published var basisIsUTC: Bool
    @Published var tzIdentifier: String
    @Published var tzLabel: String
    @Published var nefMoiDays: Int
    @Published var nefMoiName: String

    override init() {
        basisIsUTC = (store.string(forKey: "watch.basis") ?? "UTC") != "LOCAL"
        tzIdentifier = store.string(forKey: "watch.tz") ?? "auto"
        tzLabel = store.string(forKey: "watch.tzLabel") ?? ""
        let days = store.object(forKey: "watch.nefMoiDays") as? Int ?? 240
        nefMoiDays = (0...9999).contains(days) ? days : 240
        nefMoiName = store.string(forKey: "watch.nefMoiName") ?? "NEF·MOI"
        super.init()
        if WCSession.isSupported() { WCSession.default.delegate = self; WCSession.default.activate() }
    }

    var localZone: TimeZone {
        tzIdentifier == "auto" ? .current : (TimeZone(identifier: tzIdentifier) ?? .current)
    }
    var basisZone: TimeZone { basisIsUTC ? TimeZone(identifier: "UTC")! : localZone }
    var basisLabel: String {
        if basisIsUTC { return "UTC" }
        if !tzLabel.isEmpty { return tzLabel }
        return localZone.abbreviation() ?? "LOCAL"
    }

    func apply(_ c: [String: Any]) {
        if let b = c["basis"] as? String { basisIsUTC = b != "LOCAL"; store.set(b, forKey: "watch.basis") }
        if let t = c["tz"] as? String, t == "auto" || TimeZone(identifier: t) != nil { tzIdentifier = t; store.set(t, forKey: "watch.tz") }
        if let l = c["tzLabel"] as? String { tzLabel = l; store.set(l, forKey: "watch.tzLabel") }
        if let d = c["nefMoiDays"] as? Int, (0...9999).contains(d) { nefMoiDays = d; store.set(d, forKey: "watch.nefMoiDays") }
        if let n = c["nefMoiName"] as? String, !n.isEmpty, n.count <= 18 { nefMoiName = n; store.set(n, forKey: "watch.nefMoiName") }
    }

    nonisolated func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
        let context = session.receivedApplicationContext
        Task { @MainActor in self.apply(context) }
    }
    nonisolated func session(_ session: WCSession, didReceiveApplicationContext context: [String: Any]) {
        Task { @MainActor in self.apply(context) }
    }
}
```

- [ ] **Step 3: 앱 진입점과 페이지 뼈대**

`ios/App/WatchApp/WatchApp.swift`:

```swift
import SwiftUI
import WatchCore

@main
struct AircraftTimerWatchApp: App {
    @StateObject private var settings = WatchSettings()
    var body: some Scene {
        WindowGroup {
            TabView {
                TimeView()
                MelView()
                NefMoiView()
                FuelView()
            }
            .tabViewStyle(.page)
            .environmentObject(settings)
            .tint(Color.accentOrange)
        }
    }
}

extension Color {
    static let accentOrange = Color(red: 0xE8 / 255, green: 0x64 / 255, blue: 0x2A / 255)
    static let keyGray = Color(white: 0.2)
}

/// Placeholders replaced in Tasks 5–7.
struct TimeView: View { var body: some View { Text("TIME") } }
struct MelView: View { var body: some View { Text("MEL") } }
struct NefMoiView: View { var body: some View { Text("NEF·MOI") } }
struct FuelView: View { var body: some View { Text("FUEL") } }
```

`ios/App/WatchApp/PrivacyInfo.xcprivacy`: `ios/App/App/PrivacyInfo.xcprivacy`를 그대로 복사하고 `WatchApp` 타깃 Resources에 추가.

- [ ] **Step 4: 빌드 확인**

Run: `xcodebuild -project ios/App/App.xcodeproj -scheme WatchApp -destination 'generic/platform=watchOS Simulator' build`
Expected: `** BUILD SUCCEEDED **`. 그리고 `pnpm run verify`, `pnpm run test:watch` PASS.

- [ ] **Step 5: 커밋 (사용자 허락 시에만)**

```bash
git add ios/App/App.xcodeproj ios/App/WatchApp
git commit -m "Add the watchOS target with synced settings and four pages"
```

---

### Task 5: TIME 화면

**Files:**
- Create: `ios/App/WatchApp/TimeView.swift`
- Modify: `ios/App/WatchApp/WatchApp.swift` (자리표시 `TimeView` 삭제)

**Interfaces:**
- Consumes: `TimeCalc.reduce`, `TimeCalc.display`, `TimeKey`, `Color.accentOrange`, `Color.keyGray`

키 배치 `7 8 9 − / 4 5 6 + / 1 2 3 = / AC 0 ⌫` (`=` 두 줄 높이). 키는 칸을 꽉 채우고 간격 3pt — 계산기 앱이 정확하게 눌리는 이유는 키 사이 빈 곳이 거의 없어서다.

- [ ] **Step 1: 화면 작성**

`ios/App/WatchApp/TimeView.swift`:

```swift
import SwiftUI
import WatchCore

struct TimeView: View {
    @State private var state = TimeCalcState()
    private let gap: CGFloat = 3

    var body: some View {
        let d = TimeCalc.display(state)
        VStack(spacing: 2) {
            HStack { Text("TIME").font(.caption2).foregroundStyle(Color.accentOrange); Spacer() }
            Text(d.chain).font(.system(size: 11)).foregroundStyle(.secondary).lineLimit(1).frame(maxWidth: .infinity, alignment: .trailing)
            Text(d.main)
                .font(.system(size: 28, weight: .medium).monospacedDigit())
                .foregroundStyle(d.isPlaceholder ? .secondary : d.isNegative ? .red : .primary)
                .minimumScaleFactor(0.5).lineLimit(1)
                .frame(maxWidth: .infinity, alignment: .trailing)
            GeometryReader { geo in
                let w = (geo.size.width - gap * 3) / 4
                let h = (geo.size.height - gap * 3) / 4
                HStack(alignment: .top, spacing: gap) {
                    VStack(spacing: gap) {
                        row(["7","8","9"], w, h); row(["4","5","6"], w, h); row(["1","2","3"], w, h)
                        HStack(spacing: gap) { key("AC", .clear, w, h, small: true); key("0", .digit(0), w, h); key("⌫", .back, w, h) }
                    }
                    VStack(spacing: gap) {
                        key("−", .minus, w, h, tint: .accentOrange)
                        key("+", .plus, w, h, tint: .accentOrange)
                        key("=", .equals, w, h * 2 + gap, fill: .accentOrange)
                    }
                }
            }
        }
        .padding(.horizontal, 4)
    }

    private func row(_ digits: [String], _ w: CGFloat, _ h: CGFloat) -> some View {
        HStack(spacing: gap) { ForEach(digits, id: \.self) { key($0, .digit(Int($0)!), w, h) } }
    }

    private func key(_ label: String, _ k: TimeKey, _ w: CGFloat, _ h: CGFloat,
                     small: Bool = false, tint: Color = .primary, fill: Color = .keyGray) -> some View {
        Button { state = TimeCalc.reduce(state, k) } label: {
            Text(label).font(.system(size: small ? 13 : 17, weight: .medium))
                .foregroundStyle(tint == .primary && fill == .accentOrange ? .white : tint)
                .frame(width: w, height: h)
                .background(fill, in: Capsule())
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label == "⌫" ? "Delete" : label == "AC" ? "All clear" : label)
    }
}
```

`WatchApp.swift`에서 `struct TimeView` 자리표시 줄을 지운다.

- [ ] **Step 2: 시뮬레이터 확인**

Run: `xcodebuild -project ios/App/App.xcodeproj -scheme WatchApp -destination 'platform=watchOS Simulator,name=Apple Watch Series 11 (46mm)' build`
Expected: BUILD SUCCEEDED. 시뮬레이터에서 `130 + 45 =` → 큰 숫자 `2:15`, 윗줄 `1:30 + 0:45`. `466` → `4:66`. 41mm 시뮬레이터에서도 키가 잘리지 않는지 확인.

- [ ] **Step 3: 커밋 (사용자 허락 시에만)**

```bash
git add ios/App/WatchApp
git commit -m "Add the watch TIME keypad"
```

---

### Task 6: MEL·NEF·MOI 화면 + 시작일 선택 + 일수 선택

**Files:**
- Create: `ios/App/WatchApp/DueViews.swift`
- Modify: `ios/App/WatchApp/WatchApp.swift` (자리표시 `MelView`, `NefMoiView` 삭제)

**Interfaces:**
- Consumes: `DueDate.today/adding/format/melDays`, `CivilDate`, `WatchSettings.basisZone/basisLabel/nefMoiDays/nefMoiName`
- Produces: `StartDateButton`(MEL·NEF 공통), `DaysPicker`

규칙: 시작일은 저장하지 않는다(nil = TODAY). TODAY일 때 시작일은 매번 `DueDate.today(in: basisZone)`. 지정일은 기준 시간대의 달력 날짜로 그대로 쓴다(iPhone OTHER와 같음). 기준 시간대가 바뀌어도 지정한 달력 날짜는 유지한다.

- [ ] **Step 1: 화면 작성**

`ios/App/WatchApp/DueViews.swift`:

```swift
import SwiftUI
import WatchCore

/// START row shared by MEL and NEF·MOI. nil = TODAY (not saved, like the iPhone).
struct StartDateButton: View {
    @Binding var custom: CivilDate?
    let zone: TimeZone
    @State private var picking = false
    @State private var picked = Date()

    var start: CivilDate { custom ?? DueDate.today(in: zone) }

    var body: some View {
        Button { picked = date(from: start); picking = true } label: {
            HStack { Text("START").foregroundStyle(.secondary); Spacer(); Text(DueDate.format(start)) }
                .font(.system(size: 12, weight: .medium).monospacedDigit())
        }
        .sheet(isPresented: $picking) {
            VStack(spacing: 6) {
                Button("TODAY") { custom = nil; picking = false }.tint(.accentOrange)
                DatePicker("Start date", selection: $picked, displayedComponents: .date).labelsHidden()
                Button("SET") { custom = civil(from: picked); picking = false }.buttonStyle(.borderedProminent).tint(.accentOrange)
            }
        }
    }

    private var cal: Calendar { var c = Calendar(identifier: .gregorian); c.timeZone = zone; return c }
    private func date(from d: CivilDate) -> Date { cal.date(from: DateComponents(year: d.year, month: d.month, day: d.day, hour: 12))! }
    private func civil(from date: Date) -> CivilDate {
        let p = cal.dateComponents([.year, .month, .day], from: date)
        return CivilDate(year: p.year!, month: p.month!, day: p.day!)
    }
}

/// Category A / day count picker with the Digital Crown (0–9999).
struct DaysPicker: View {
    let title: String
    @Binding var days: Int?
    @Environment(\.dismiss) private var dismiss
    @State private var value: Double = 5

    var body: some View {
        VStack(spacing: 8) {
            Text(title).font(.caption2).foregroundStyle(.secondary)
            Text("\(Int(value)) days").font(.system(size: 30, weight: .medium).monospacedDigit())
                .focusable()
                .digitalCrownRotation($value, from: 0, through: 9999, by: 1, sensitivity: .medium, isContinuous: false)
            Button("SET") { days = Int(value); dismiss() }.buttonStyle(.borderedProminent).tint(.accentOrange)
        }
        .onAppear { value = Double(days ?? 5) }
    }
}

struct MelView: View {
    @EnvironmentObject private var settings: WatchSettings
    @State private var custom: CivilDate?
    @State private var aDays: Int?
    @State private var editingA = false

    var body: some View {
        let start = custom ?? DueDate.today(in: settings.basisZone)
        ScrollView {
            VStack(spacing: 4) {
                header("MEL", settings.basisLabel)
                StartDateButton(custom: $custom, zone: settings.basisZone)
                Button { editingA = true } label: { dueRow("A", aDays.map { "\($0)d" } ?? "SET", aDays.map { DueDate.format(DueDate.adding($0, to: start)) } ?? "-") }
                    .buttonStyle(.plain)
                ForEach(["B", "C", "D"], id: \.self) { c in
                    let n = DueDate.melDays[c]!
                    dueRow(c, "\(n)d", DueDate.format(DueDate.adding(n, to: start)))
                }
            }
        }
        .sheet(isPresented: $editingA) { DaysPicker(title: "CATEGORY A DAYS", days: $aDays) }
    }
}

struct NefMoiView: View {
    @EnvironmentObject private var settings: WatchSettings
    @State private var custom: CivilDate?

    var body: some View {
        let start = custom ?? DueDate.today(in: settings.basisZone)
        VStack(spacing: 6) {
            header(settings.nefMoiName, settings.basisLabel)
            StartDateButton(custom: $custom, zone: settings.basisZone)
            Spacer()
            Text("+ \(settings.nefMoiDays)d").font(.caption2).foregroundStyle(.secondary)
            Text("DUE").font(.caption2).foregroundStyle(Color.accentOrange)
            Text(DueDate.format(DueDate.adding(settings.nefMoiDays, to: start)))
                .font(.system(size: 22, weight: .medium).monospacedDigit())
            Spacer()
        }
    }
}

func header(_ title: String, _ basis: String) -> some View {
    HStack { Text(title).foregroundStyle(Color.accentOrange); Spacer(); Text(basis).foregroundStyle(.secondary) }
        .font(.caption2)
}

func dueRow(_ letter: String, _ days: String, _ date: String) -> some View {
    HStack {
        Text(letter).font(.system(size: 15, weight: .bold)).foregroundStyle(Color.accentOrange).frame(width: 18)
        Text(days).font(.system(size: 11)).foregroundStyle(.secondary)
        Spacer()
        Text(date).font(.system(size: 13, weight: .medium).monospacedDigit()).foregroundStyle(date == "-" ? .secondary : .primary)
    }
    .padding(.vertical, 5)
}
```

`WatchApp.swift`에서 `MelView`, `NefMoiView` 자리표시 줄을 지운다.

- [ ] **Step 2: 시뮬레이터 확인**

Run: Task 5 Step 2와 같은 `xcodebuild` → BUILD SUCCEEDED.
확인할 것:
- MEL B/C/D가 iPhone 앱(같은 날, 같은 기준 시간대)과 같은 날짜.
- START → 날짜 바꾸고 SET → 네 줄이 모두 바뀜, TODAY → 오늘로 복귀.
- A 누름 → Crown으로 5 → SET → A 줄에 `5d`와 날짜.
- NEF·MOI 기본 `+ 240d`.

- [ ] **Step 3: 커밋 (사용자 허락 시에만)**

```bash
git add ios/App/WatchApp
git commit -m "Add watch MEL and NEF·MOI pages with start-date and day pickers"
```

---

### Task 7: Fuel 화면

**Files:**
- Create: `ios/App/WatchApp/FuelView.swift`
- Modify: `ios/App/WatchApp/WatchApp.swift` (자리표시 `FuelView` 삭제)

**Interfaces:**
- Consumes: `Fuel.pounds(fromGcm3:)`, `Fuel.gcm3(fromPounds:)`

- [ ] **Step 1: 화면 작성**

`ios/App/WatchApp/FuelView.swift`:

```swift
import SwiftUI
import WatchCore

/// Turn the Crown on the selected card; the other card is converted from it (iPhone rule: convert from the last edited field).
struct FuelView: View {
    @State private var g: Double = 0.800
    @State private var lb: Double = 6.68
    @State private var editingPounds = false
    @FocusState private var focused: Bool

    var body: some View {
        VStack(spacing: 8) {
            HStack { Text("FUEL").foregroundStyle(Color.accentOrange); Spacer() }.font(.caption2)
            card("g/cm³", editingPounds ? Fuel.gcm3(fromPounds: lb) : String(format: "%.3f", g), selected: !editingPounds) { editingPounds = false }
            card("lb/US gal", editingPounds ? String(format: "%.2f", lb) : Fuel.pounds(fromGcm3: g), selected: editingPounds) { editingPounds = true }
        }
        .focusable().focused($focused)
        .digitalCrownRotation(editingPounds ? $lb : $g,
                              from: editingPounds ? 4.00 : 0.500, through: editingPounds ? 8.40 : 1.000,
                              by: editingPounds ? 0.01 : 0.001, sensitivity: .low, isContinuous: false)
        .onAppear { focused = true }
    }

    private func card(_ unit: String, _ value: String, selected: Bool, onTap: @escaping () -> Void) -> some View {
        Button(action: onTap) {
            VStack(alignment: .leading, spacing: 2) {
                Text(unit).font(.system(size: 11)).foregroundStyle(.secondary)
                Text(value).font(.system(size: 22, weight: .medium).monospacedDigit())
            }
            .frame(maxWidth: .infinity, alignment: .leading).padding(8)
            .background(Color(white: 0.11), in: RoundedRectangle(cornerRadius: 12))
            .overlay(RoundedRectangle(cornerRadius: 12).stroke(selected ? Color.accentOrange : .clear, lineWidth: 1))
        }
        .buttonStyle(.plain)
    }
}
```

`digitalCrownRotation`이 소수 단계에서 값이 `0.80099999`처럼 흔들리면, 표시 전에 `(g * 1000).rounded() / 1000`, `(lb * 100).rounded() / 100`으로 반올림한 값을 `Fuel`에 넘긴다.

- [ ] **Step 2: 시뮬레이터 확인**

BUILD SUCCEEDED. 0.800 → 6.68, Crown 한 칸 → 0.801 → 6.68/6.69가 iPhone 앱과 같은지 확인. lb 카드 누르고 돌리면 g/cm³이 바뀜.

- [ ] **Step 3: 커밋 (사용자 허락 시에만)**

```bash
git add ios/App/WatchApp
git commit -m "Add the watch Fuel page"
```

---

### Task 8: iPhone → 시계 설정 동기화

**Files:**
- Create: `ios/App/App/WatchSyncPlugin.swift`
- Modify: `ios/App/App/SceneDelegate.swift:85` (플러그인 등록)
- Modify: `app.jsx` (플러그인 등록 + `useEffect`)
- Modify: `tests/no-login.test.js` 또는 새 `tests/watch-sync.test.js`

**Interfaces:**
- Consumes: Task 4 `WatchSettings.apply`가 읽는 키 `basis`, `tz`, `tzLabel`, `nefMoiDays`, `nefMoiName`
- Produces: JS `WatchSync.update({ basis: "UTC"|"LOCAL", tz: "auto"|IANA, tzLabel: string, nefMoiDays: number, nefMoiName: string })`

- [ ] **Step 1: 실패하는 정적 테스트**

`tests/watch-sync.test.js`:

```js
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("app.jsx sends the four watch settings through WatchSync on iOS", () => {
  const src = readFileSync(new URL("../app.jsx", import.meta.url), "utf8");
  assert.match(src, /registerPlugin\("WatchSync"\)/);
  assert.match(src, /WatchSync\.update\(\{\s*basis,\s*tz: tzSelection,\s*tzLabel: tzOffset\.label,\s*nefMoiDays: moiConfig\.nefMoiDays,\s*nefMoiName: moiConfig\.nefMoiName\s*\}\)/);
});

test("the iOS app registers the WatchSync plugin", () => {
  const scene = readFileSync(new URL("../ios/App/App/SceneDelegate.swift", import.meta.url), "utf8");
  assert.match(scene, /registerPluginInstance\(WatchSyncPlugin\(\)\)/);
});
```

Run: `pnpm test` → FAIL 2개

- [ ] **Step 2: iPhone 플러그인**

`ios/App/App/WatchSyncPlugin.swift` (App 타깃에 추가):

```swift
import Capacitor
import WatchConnectivity

/// Sends the settings the watch shares with the phone. The latest context wins, and the
/// watch receives it the next time it wakes. A call before activation is sent once activation completes.
@objc(WatchSyncPlugin)
public class WatchSyncPlugin: CAPPlugin, CAPBridgedPlugin, WCSessionDelegate {
    public let identifier = "WatchSyncPlugin"
    public let jsName = "WatchSync"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise)]
    private var pending: [String: Any]?

    public override func load() {
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    @objc func update(_ call: CAPPluginCall) {
        pending = [
            "basis": call.getString("basis") == "LOCAL" ? "LOCAL" : "UTC",
            "tz": call.getString("tz") ?? "auto",
            "tzLabel": call.getString("tzLabel") ?? "",
            "nefMoiDays": call.getInt("nefMoiDays") ?? 240,
            "nefMoiName": call.getString("nefMoiName") ?? "NEF·MOI",
        ]
        flush()
        call.resolve()
    }

    private func flush() {
        guard WCSession.isSupported(), let ctx = pending else { return }
        let s = WCSession.default
        guard s.activationState == .activated, s.isPaired, s.isWatchAppInstalled else { return }
        try? s.updateApplicationContext(ctx)
        pending = nil
    }

    public func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
        DispatchQueue.main.async { self.flush() }
    }
    public func sessionDidBecomeInactive(_ session: WCSession) {}
    public func sessionDidDeactivate(_ session: WCSession) { WCSession.default.activate() }
}
```

`SceneDelegate.swift` `capacitorDidLoad()`의 `bridge?.registerPluginInstance(AppearancePlugin())` 다음 줄에:

```swift
        bridge?.registerPluginInstance(WatchSyncPlugin())
```

- [ ] **Step 3: app.jsx 호출**

`const Appearance = registerPlugin("Appearance");` 아래에:

```js
// iOS only: shares the date basis, local time zone and NEF·MOI settings with the Apple Watch app.
const WatchSync = registerPlugin("WatchSync");
```

`App` 컴포넌트에서 `const tzOffset = liveTz(findTz(selectedTz));` 아래에:

```js
  useEffect(() => {
    if (Capacitor.getPlatform() !== "ios") return;
    WatchSync.update({ basis, tz: tzSelection, tzLabel: tzOffset.label, nefMoiDays: moiConfig.nefMoiDays, nefMoiName: moiConfig.nefMoiName }).catch(() => {});
  }, [basis, tzSelection, tzOffset.label, moiConfig.nefMoiDays, moiConfig.nefMoiName]);
```

- [ ] **Step 4: 테스트 통과**

Run: `pnpm run verify && pnpm exec cap sync ios`
Expected: 전체 PASS, sync 성공.

- [ ] **Step 5: 짝지은 시뮬레이터로 확인**

iPhone 17 Pro + Apple Watch Series 11 짝 시뮬레이터에 `App` 스킴 실행(시계 앱 함께 설치). iPhone 메뉴에서 Standard Time을 KST로, NEF·MOI 일수 100·이름 `MOI`로 바꾼다 → 시계 화면 머리글 `KST`, NEF 화면 `MOI` `+ 100d`. 시계 앱을 껐다 켜도 유지.

- [ ] **Step 6: 커밋 (사용자 허락 시에만)**

```bash
git add ios/App/App/WatchSyncPlugin.swift ios/App/App/SceneDelegate.swift ios/App/App.xcodeproj app.jsx tests/watch-sync.test.js
git commit -m "Sync the date basis, time zone and NEF·MOI settings to the watch"
```

---

### Task 9: 출시 준비(1.1.0)와 최종 검증

**Files:**
- Modify: `ios/App/App.xcodeproj/project.pbxproj` (`MARKETING_VERSION` 1.1.0, `CURRENT_PROJECT_VERSION` 4 — App·WatchApp 모두)
- Modify: `app.jsx` (`APP_VERSION = "1.1.0"`), `android/app/build.gradle` (versionName 1.1.0, versionCode 3)
- Modify: `support.html` (Apple Watch 한 단락)
- Create: `release/store-1.1.0/watch-screenshots/` (Git 미추적)

- [ ] **Step 1: 버전 올리기** — 위 파일의 값만 바꾼다.
- [ ] **Step 2: support.html**에 단락 추가: "Apple Watch: TIME, MEL, NEF·MOI and Fuel work on the watch without the iPhone. Standard Time, the local time zone and the NEF·MOI name and days follow the iPhone settings."
- [ ] **Step 3: 전체 검증**

```bash
pnpm run verify
pnpm run test:watch
pnpm exec cap sync ios
xcodebuild -project ios/App/App.xcodeproj -scheme App -destination 'generic/platform=iOS' -configuration Release build
```

Expected: 모두 성공.
- [ ] **Step 4: 시계 스크린샷** — Apple Watch Series 11 (46mm) 시뮬레이터에서 4화면을 `xcrun simctl io booted screenshot`으로 찍어 `release/store-1.1.0/watch-screenshots/`에 저장(416×496).
- [ ] **Step 5: 실기기 확인(가능하면)** — 사용자의 Apple Watch에 Debug(`Timer Beta`) 설치 후 TIME 키 정확도와 Crown 동작 확인. 결과를 AGENTS.md 핸드오프에 기록.
- [ ] **Step 6: 커밋 (사용자 허락 시에만)** — App Store 업로드는 사용자 확인 후 `pnpm run release:ios -- --team-id 46H3247PAS --upload`.

---

## 스펙 대비 점검

| 스펙 항목 | 작업 |
| --- | --- |
| 1. 네 화면, 넣지 않는 것 | 5, 6, 7 (NORMAL·기록·안내·테마 없음) |
| 2. 단독 동작 + 설정 4가지 동기화, 기본값 | 4 (`WatchSettings`), 8 |
| 3. 구조, watchOS 10, 번들 ID | 1, 4 |
| 3. 동기화 흐름(플러그인, applicationContext) | 8 |
| 4. 화면 상세(키 배치, 시작일 선택, TODAY, 형식) | 5, 6, 7 |
| 5. JS 기준값 대조 | 1, 2, 3 |
| 6. 개인정보, 1.1.0, 시계 스크린샷 | 4 (PrivacyInfo), 9 |
| 7. 검증 | 각 작업 + 9 |
