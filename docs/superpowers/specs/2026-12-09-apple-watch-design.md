# Aircraft Timer — Apple Watch 앱 설계

- 작성일: 2026-12-09
- 상태: 사용자 검토 대기
- 시안: 대화 안 위젯 `aircraft_timer_watch_screens_v1` (46mm 기준 4화면)

## 1. 목표와 범위

iPhone 앱의 네 기능을 시계에서 바로 쓰게 한다. 각 화면에는 꼭 필요한 정보만 둔다.

| 화면 | 내용 | 입력 방식 |
| --- | --- | --- |
| TIME | HHMM 시간 더하기·빼기 (130+45=2:15) | 4×4 키패드 |
| MEL | 시작일 + A~D 만료일 4줄 | START 누름 → 날짜 선택, A 누름 → Crown으로 일수 |
| NEF·MOI | 시작일 + 만료일 한 줄 | START 누름 → 날짜 선택 |
| Fuel | g/cm³ ↔ lb/US gal | Crown으로 0.001씩 |

넣지 않는 것: NORMAL 계산기(hour/min/inch/ft/cm), 계산 기록(History), 첫 실행 안내, 테마 설정(시계는 항상 어두운 화면), 시계에서 NEF·MOI 일수·이름 바꾸기.

## 2. 방식: 시계 단독 동작 + iPhone 설정 동기화

- 시계 앱만으로 모든 계산이 된다. 비행기 모드나 iPhone이 멀리 있어도 동작한다.
- iPhone에서 바꾼 설정 네 가지가 시계로 넘어간다. 넘어오기 전이나 iPhone 앱을 한 번도 열지 않았으면 기본값을 쓴다.

| 설정 | iPhone 저장 키 | 기본값 |
| --- | --- | --- |
| 기준 시간대 (UTC/현지) | `aircraftTimeDateBasis` | UTC |
| 현지 시간대 | `maintTimerSelectedTz`, `maintTimerTzMode` | 시계의 기기 시간대 |
| NEF·MOI 일수·이름 | `maintToolCalculatorSettingsV1` | 240, NEF·MOI |

- 시계에서 바꾼 값(시작일, MEL A 일수, Fuel 값)은 시계에만 남고 iPhone으로 보내지 않는다.

## 3. 구조

```
ios/App/
  App/                     iPhone 앱 (Capacitor) — WatchSyncPlugin 추가
  WatchApp/                새 watchOS 타깃 (SwiftUI)
    Core/                  계산 (lib/core.js의 Swift 이식) — UI 없음
      DueDate.swift        calcDuePair 이식
      TimeCalc.swift       parseHHMM + timeCalcReducer 이식
      Fuel.swift           toGcm3 / fromGcm3ToUnit 이식
    Views/                 TimeView, MelView, NefMoiView, FuelView, StartDatePicker
    WatchSettings.swift    동기화 받은 설정 + 기본값
```

- watchOS 타깃은 기존 `App.xcodeproj`에 추가한다. iPhone 앱 안에 포함되어 함께 App Store에 올라간다(번들 ID `com.parksunghyun.aircrafttimer.watchkitapp`).
- 최소 버전: watchOS 10 (날짜 선택 화면 `DatePicker`의 날짜 모드에 필요).

### 동기화 흐름

1. iPhone 웹 화면에서 설정이 바뀌면 `app.jsx`가 새 Capacitor 플러그인 `WatchSync.update({...})`를 부른다. 앱을 열 때도 한 번 부른다.
2. `SceneDelegate.swift`에 `AppearancePlugin`과 같은 방식으로 등록한 `WatchSyncPlugin`이 `WCSession.updateApplicationContext`로 보낸다. 마지막 값만 전달되며, 시계가 꺼져 있어도 다음에 켜질 때 받는다.
3. 시계는 받은 값을 `UserDefaults`에 저장하고 화면에 바로 반영한다.
- 웹·Android에서는 플러그인이 없으므로 부르지 않는다(실패해도 무시).

## 4. 화면 상세

- **TIME:** 키 배치 `7 8 9 − / 4 5 6 + / 1 2 3 = / AC 0 ⌫` (`=`는 두 줄 높이). 키는 칸을 꽉 채우고 간격은 3pt. 입력 중에는 누른 숫자 그대로(466 → 4:66), + 나 = 때 iPhone과 같은 규칙으로 올림(5:06).
- **MEL:** 맨 위에 `START 08-DEC-2026`, 그 아래 A~D 4줄. A 미설정이면 날짜 자리 `-`. A 누르면 일수 화면(Crown, 0~9999, `SET`/`CANCEL`).
- **시작일 선택 (MEL·NEF·MOI 공통):** START 누르면 시계 기본 날짜 선택 화면(월·일·년 세 칸, Crown으로 돌림)과 맨 위 `TODAY` 버튼. 고른 날짜는 기준 시간대의 달력 날짜로 본다. 시작일은 저장하지 않는다(앱을 다시 열면 TODAY) — iPhone과 같음.
- **NEF·MOI:** 시작일, `+ 240d`, 큰 만료일 한 줄. 이름은 동기화 받은 이름.
- **Fuel:** 위 g/cm³, 아래 lb/US gal. 선택된 칸을 Crown으로 돌린다. 환산 계수는 iPhone과 같은 정의값(8.3454).
- 날짜 형식은 iPhone과 같은 `DD-MON-YYYY`, 화면 위 오른쪽에 현재 기준 시간대(`UTC`/`KST`).

## 5. 계산 정확성 (가장 중요)

MEL·NEF 날짜는 하루만 틀려도 안 된다. Swift 이식이 JS와 다르게 계산하는 것을 막기 위해:

- `tests/`에 JS로 기준값 파일(`tests/fixtures/core-parity.json`)을 만드는 스크립트를 둔다. 시작일 × 일수 × 시간대 조합(UTC, Asia/Seoul, 서머타임 있는 America/New_York·Europe/London·Australia/Sydney, 전환일 전후 포함)과 TIME·Fuel 입력을 담는다.
- watchOS 타깃의 Swift 단위 테스트가 같은 파일을 읽어 결과가 하나도 다르지 않은지 확인한다.
- `lib/core.js`를 고치면 기준값 파일을 다시 만들고, Swift 테스트가 깨지면 Swift도 고친다.

## 6. 개인정보·출시

- 시계 앱도 데이터를 모으지 않는다. `PrivacyInfo.xcprivacy`를 시계 타깃에도 넣는다(Data Not Collected 유지).
- App Store에는 1.1.0으로 iPhone 앱과 함께 제출. Apple Watch 스크린샷(Series 11/Ultra 규격)을 추가로 만든다.

## 7. 검증

- `pnpm run verify` (JS 테스트 + 기준값 파일 최신 여부)
- watchOS 타깃 Swift 테스트 (기준값 일치)
- watchOS 시뮬레이터에서 네 화면 직접 조작, iPhone 시뮬레이터와 짝지어 설정 동기화 확인
- 가능하면 실제 Apple Watch에 설치해 키 터치 정확도 확인
