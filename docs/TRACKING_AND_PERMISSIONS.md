# 딴짓 추적과 권한 (그리고 앱스토어 없이 배포하기)

## 요약

| 플랫폼 | 다른 앱 추적 가능? | 방법 | 비용 |
| --- | --- | --- | --- |
| **Windows PC** | ✅ 완전 가능 | 포그라운드 창 감지 (Win32 API, 별도 권한 불필요) | 0원 |
| **Android** | ✅ 거의 완전 | UsageStatsManager + (선택) 접근성 서비스, APK 직접 설치 | 0원 |
| **iPhone (무료)** | ⚠️ 부분 | 단축어(Shortcuts) 자동화: "앱 열림" 시 웹훅 호출 | 0원 |
| **iPhone (유료)** | ✅ 공식 API | Screen Time API (FamilyControls / DeviceActivity / ManagedSettings) | $99/년 |
| macOS | ✅ 가능 | NSWorkspace 포그라운드 앱 (Tauri 에이전트에 추가 예정) | 0원 |

## 1. Windows PC (지금 바로 가능)

- `apps/desktop`: Tauri 앱. 2초마다 `GetForegroundWindow` → 실행 파일 이름 + 창 제목.
- 브라우저는 창 제목으로 사이트를 구분 (`YouTube`, `나무위키` 등) → `web:youtube` 같은 키로 변환.
  **창 제목과 URL은 PC 밖으로 나가지 않는다.** 서버에는 키와 시간만 간다.
  그 키도 **딴짓 목록에 있는 앱만 이름으로** 간다. 나머지는 `win:other` / `web:other`로 바뀐다(PC가 한 번,
  서버 `record_activity`가 한 번 더 바꾼다).
- 기본 딴짓 목록(`public.default_app_rules`, 제목 규칙은 `packages/core/src/tracking/app-key.ts`):
  - 영상·방송: 유튜브, 넷플릭스, 티빙, 웨이브, 쿠팡플레이, 디즈니+, 왓챠, 라프텔, 트위치, 치지직, 숲
  - 커뮤니티·SNS: 인스타그램, 틱톡, X, 페이스북, 스레드, 레딧, 디시인사이드, 에펨코리아, 나무위키, 웹툰
  - PC 앱·게임: 스팀, 에픽게임즈, 배틀넷, 디스코드, 리그 오브 레전드, 발로란트(라이엇 클라이언트), 오버워치,
    메이플스토리, 로스트아크, 배틀그라운드, 로블록스, 원신
  - 창 제목에 "Threads"만 들어간 공부 자료(예: Java 스레드)는 스레드로 보지 않는다.
- 리셋 사이트(성인 사이트, GAME_DESIGN 3장)는 사이트 이름 대신 `web:reset` 하나로만 보낸다. 유예 없이 창을 닫고,
  3초 미만으로 잠깐 열린 것도 보낸다.
- 권한: 일반 사용자 권한이면 충분. 관리자 권한 필요 없음. 단, 앱이 꺼져 있어도 성인 사이트를 막는
  `apps/desktop/scripts/block-sites.ps1`(DNS·브라우저 정책·hosts, 성인 사이트와 X 차단)만 관리자 권한으로 한 번 실행한다.
  감시 앱은 성인 사이트 주소 하나를 조회해 0.0.0.0이 오는지로 차단 여부만 확인하고, 결과는 서버로 보내지 않는다.
- 배포: `pnpm tauri build`로 설치파일(.exe) 생성. 코드 서명이 없으면 SmartScreen 경고가 뜨지만 본인 PC에서는 "추가 정보 → 실행"으로 설치 가능.
- 자동 시작 등록, 창 닫기 = 숨기기, 종료 버튼 없음. 강제 종료하면 서버가 감지해 패널티.
- 나중에 보강: 브라우저 확장(정확한 도메인), 유휴 감지(`GetLastInputInfo`).

## 2. iPhone — 앱스토어 없이 설치하는 방법들

| 방법 | 비용 | 유효기간 | Screen Time API | 비고 |
| --- | --- | --- | --- | --- |
| **PWA** (Safari → 홈 화면에 추가) | 0원 | 무제한 | ❌ | Expo의 웹 빌드를 GitHub Pages/Vercel에 무료 호스팅. 푸시 알림 가능(iOS 16.4+) |
| Xcode + 무료 Apple ID로 직접 설치 | 0원 | **7일마다 재설치** | ❌ (Personal Team은 Family Controls 불가) | 최대 3개 앱 |
| Xcode + 유료 개발자 계정으로 직접 설치 | $99/년 | 1년 | ✅ (개발용 entitlement로 본인 기기 사용 가능) | 앱스토어 출시 불필요 |
| TestFlight | $99/년 | 빌드당 90일 | ✅ 단, 배포용 Family Controls entitlement를 Apple에 별도 신청·승인받아야 함 | |
| AltStore/SideStore | 0원 | 7일 | ❌ | 무료 Apple ID 서명이라 위와 같은 제약 |

### 무료 경로: 단축어 자동화 (추천 1단계)

1. 앱에서 "이 기기용 토큰 발급" → `issue_ingest_token`이 64자 토큰을 **한 번만** 보여준다.
2. iPhone 단축어 앱 → 자동화 → **앱** → YouTube, Instagram 등 선택 → "열릴 때" → **즉시 실행**.
3. 동작: "URL의 콘텐츠 가져오기"
   - URL: `https://<프로젝트>.supabase.co/functions/v1/ingest-event`
   - 메서드 POST, 헤더 `x-device-token: <토큰>`, JSON 본문 `{"app_key": "ios:youtube"}`
4. 앱을 열 때마다 5분 사용으로 간주해 HP를 깎는다.

한계: 단축어 자동화는 본인이 지울 수 있다. 그래서 "공부 세션은 앱이 화면에 떠 있어야만 인정"(heartbeat)과 함께 쓴다.
세션 중에 다른 앱으로 가거나 화면을 잠그면 heartbeat가 끊겨 그 시간은 공부로 인정되지 않는다(HP는 깎지 않는다).
딴짓 앱을 열었다면 단축어 기록으로 따로 감점된다 — 이건 무료로도 확실하게 동작한다.

### 유료 경로: Screen Time API ($99 결정 시)

- `FamilyControls`: `AuthorizationCenter.requestAuthorization(for: .individual)` — 본인 기기 자기 통제용 권한. 사용자가 시스템 팝업에서 허용.
- `FamilyActivityPicker`: 딴짓 앱 선택 (iOS는 실제 앱 이름을 앱에 주지 않고 토큰만 준다).
- `DeviceActivityMonitor` 확장: 선택한 앱을 N분 쓰면 콜백 → 기록 → 서버 전송.
- `ManagedSettings`: 세션 중 딴짓 앱 **차단 화면**. (게임 디자인 아이디어 D)
- 화면 잠금(허용)과 앱 전환(패널티)을 구분할 수 있어 종이책 공부도 자연스러워진다.
- 자세한 구현 계획: `apps/mobile/modules/screen-time/README.md`

## 3. Android (나중에 바꿔도 그대로 동작)

- 같은 Expo 코드베이스에서 APK 빌드 → 파일로 직접 설치(사이드로드). Play 스토어 등록비($25)도 필요 없음.
- 권한
  - `PACKAGE_USAGE_STATS` — 설정 > 사용 정보 접근 허용. 앱별 포그라운드 시간 조회.
  - 접근성 서비스(선택) — 실시간 앱 전환 감지, 차단 오버레이.
  - 포그라운드 서비스 — 세션 중 백그라운드 heartbeat.
- 자세한 구현 계획: `apps/mobile/modules/usage-stats/README.md`

## 4. 데이터 최소화 원칙

| 수집함 | 수집 안 함 |
| --- | --- |
| 딴짓 앱의 키 (`win:steam.exe`, `web:youtube`) | 딴짓이 아닌 앱의 이름(`기타`로만 저장), 창 제목, URL, 검색어 |
| 시작/종료 시각 | 화면 내용, 키 입력 |
| 기기 이름(직접 입력) | 위치, 연락처 |
