# AircraftTime — 로그인 없는 앱 제출 준비

기준일: 2026-11-16. 현재 제품 방향은 **자체 로그인 없음 / 기기 내 저장 / 결제 방식 미정**이다.
이전 계정 기반 출시 체크리스트는 아래 변경으로 대체된다. 과거 검증 보고서는 각 release 폴더에 보존한다.

## 제품과 사용자 흐름

- 앱을 열면 바로 계산한다. UTC/기기 현지 시간, MEL/NEF·MOI, 연료 환산은 유지한다.
- 세 줄 사이드 메뉴와 가장자리에서 메뉴 열기 동작을 제거했다.
- 사용자 요청에 따라 정보 아이콘도 제거했다. 지원·개인정보 웹페이지는 직접 URL과 스토어 등록용으로 유지한다. 계산 탭 간 좌우 넘기기는 유지한다.
- iOS는 웹 화면 전체를 UIKit 안전 영역에 배치해 카메라섬과 헤더 겹침을 방지한다.
- 계산 기록·설정·기존 로컬 초안의 저장 키는 바꾸지 않는다. 기기 간 자동 동기화는 제공하지 않는다.
- 구독/일회성 구매/광고/가격은 미정이며 결제 SDK나 상품을 추가하지 않았다.

## 계정·보안 정리

- 로그인/회원가입/비밀번호 복구/계정 삭제 UI, 인증 초기화와 자동 동기화 경로 제거.
- Supabase, OAuth용 Capacitor App/Browser, 로그인 아이콘 의존성 제거.
- iOS OAuth URL scheme, Keychain 인증 플러그인과 등록 제거. 실제 서버 계정/기존 데이터/키체인 자료를 삭제하지 않는다.
- 로컬 config.js는 기존 파일을 보존하지만 빌드에서 읽지 않는다. 배포 config.js는 구버전 캐시 호환용 빈 객체이며 키/계정 서버 주소를 포함하지 않는다.
- CSP connect-src는 self만 허용. 기존 Firebase 분석 SDK도 제외된 상태 유지.
- iOS PrivacyInfo의 수집 항목은 빈 배열. 설정/파일 API 사용 사유는 유지한다. 웹 호스팅 요청 정보 및 사용자가 보내는 지원 이메일은 개인정보 안내에 설명한다.
- 기존 supabase/ 서버 소스는 과거 참고 자료이며 앱 패키지/웹 배포물에 포함하지 않는다. 서버 삭제/마이그레이션은 실행하지 않는다.

## 빌드와 검증

```sh
pnpm install --frozen-lockfile
pnpm run verify
pnpm run sync
pnpm audit
```

iOS는 기존 Bundle ID `com.parksunghyun.mainttool`을 유지한다. 관련 결과와 스크린샷은 `release/no-login-20261116/`에 기록한다.
기존 개발 프로파일은 2026-11-23 18:09:59 KST 만료이며 App Store 배포 서명과 다르다.

## 남은 제출 항목

- 최종 App Store Connect 등록/배포 서명/Validate/TestFlight와 심사 스크린샷.
- 실제 iPad 및 파일 내보내기 지원 범위 확인.
- 지원 연락처·연령 등급·콘텐츠 권리·수출 규정·개인정보 답변 최종 확정.
- 광고·결제를 도입할 때 결제 방식/가격과 구매 복원·오프라인 권한·개인정보 고지·광고 동의를 별도로 설계/검증.

**Supabase 로그인, RLS, Apple/Google 앱 로그인 및 계정 삭제 서버 검증은 이 로그인 없는 출시의 필수 조건이 아니다.**

## 2026-11-16 최종 이름/레이아웃

- iOS/Android 표시 이름 및 웹 이름: AircraftTime. 승인된 AIRCRAFT / TIME 아이콘 그림 유지.
- iOS/iPad 및 Android 네이티브 세로 고정. iPad 전체 화면 요구(멀티태스킹 제외). PWA manifest portrait 선언은 브라우저 지원에 따름.
- 카메라섬/상태줄 보호 유지, 세로 iPhone 상단 최소 안전 영역 59pt. 불필요한 하단 광고 공간 제거, 홈 제스처 영역 유지.
- Android API36 에뮬레이터: 최종 APK 설치/실행, 런처 이름/아이콘, 계산 1+2=3, 모든 탭과 하단 키패드 표시 확인. Android 실기기는 미검증.
- iPhone 15 Pro: 설치/실행/레이아웃/이름 관찰. release/maint-timer-20261116/iphone.png.
- pnpm verify 50개 통과. Android Debug, iOS Debug 및 서명 없는 Release archive 성공.
- 웹 배포 923b90dc. 실제 주소의 계산/설정 보존/오프라인 안내 페이지 검증 통과.
