# 보안 모델

## 지키려는 것

1. **내 계정과 기록** — 다른 사람이 내 데이터를 읽거나 바꾸지 못하게.
2. **게임 규칙** — 나 자신(충동적인 나)조차 XP/HP를 조작하지 못하게.
3. **내 기기 정보** — 감시 데이터가 최소한만, 안전하게 저장되게.

## 레이어별 방어

### 데이터베이스 (Supabase / Postgres)

- 모든 테이블 RLS 활성화. 기본은 **전부 거부**, 본인 행 `SELECT`만 허용.
- `anon` 역할(로그인 안 한 요청)은 어떤 테이블도 못 읽는다.
- XP/HP/연속일/정산을 바꾸는 함수는 `app_private` 스키마에만 있고, 이 스키마는 Data API에 **노출되지 않는다**.
- 클라이언트가 부를 수 있는 RPC는 `public`에 있는 소수의 함수뿐이며 모두:
  - `SECURITY DEFINER` + `set search_path = ''` (search_path 하이재킹 방지)
  - 사용자 ID를 인자로 받지 않고 `auth.uid()`에서만 가져옴
  - 받은 모든 ID(기기, 목표, 세션)의 소유권을 확인
- 시간은 전부 DB의 `now()`. 클라이언트가 보낸 시각은 활동 기록의 범위(24시간 이내, 미래 불가, 최대 12시간)를 통과해야만 쓴다.
- **PC 감시 앱의 신원**: PC(`windows`/`macos`) 기기는 그 기기를 등록했거나 마지막으로 대신 보고한 로그인 세션
  (JWT `session_id`)에 묶인다(`devices.agent_session`). 다른 세션(폰, 브라우저 콘솔)이 그 PC 이름으로
  `device_ping`·`report_activity`를 보내면 묶임은 옮겨 가지만, 원래 감시 앱이 사라진 것으로 보아 공부 세션·디톡스
  중이면 즉시 `agent_missing` 감점(세션·디톡스당 1회)을 준다. 그래서 감시 앱을 끄고 다른 곳에서 가짜 신호(살아 있음,
  정상 종료)를 보내도 이득이 없다. 세션 밖에서 PC에 다시 로그인하는 것은 무료다.
  공부 중 PC 기기를 `revoke_device`로 폐기해도 같은 감점이다.
  한계: PC의 자격 증명 저장소에서 감시 앱의 토큰을 꺼내 직접 호출하는 것은 막지 못한다(GAME_DESIGN 4장 "한계").
- `stat_events`는 추가만 되는 감사 로그 — 모든 XP/HP 변화의 이유가 남는다. 앱의 캐릭터 탭은
  `get_stat_history()`로 각 변화의 이유(어떤 딴짓 앱 몇 분, 신호 끊김 몇 분, 어느 목표 몇 분 부족)를 보여 준다.
- **최소 수집(서버가 보장)**: `record_activity`는 딴짓으로 분류된 앱만 이름으로 저장하고 나머지는
  `<플랫폼>:other`로 저장한다. 오래된 클라이언트가 이름을 보내도 서버에 남지 않는다.
  예외는 `web:youtube-study`(공부 영상) 하나로, 영상 제목 없이 하루 한도를 세는 데만 쓴다.
  공부 키워드 목록(`study_keywords`)은 본인이 정한 설정이라 서버에 저장한다.
- **리셋 기록**: 리셋 사이트(GAME_DESIGN 3장 "리셋")는 PC가 사이트 이름 없이 `web:reset` 하나로만 보낸다.
  서버는 Windows 기기에서 온 이 키만 받아 `app_private.reset_character`로 처리하고, 기록·화면에는 "리셋"만 남는다.

### 키 관리

| 키 | 위치 | 비고 |
| --- | --- | --- |
| Publishable(anon) 키 | 앱에 포함 | 공개돼도 RLS 때문에 안전. 원래 공개용 |
| Service role / secret 키 | **Edge Function 환경변수에만** | 절대 앱, 저장소, 로그에 넣지 않음. `createApi`는 `sb_secret_`로 시작하는 키를 거부 |
| 사용자 세션 토큰 | iOS Keychain / Android Keystore / Windows 자격 증명 관리자 | localStorage 사용 안 함 (PWA 제외) |
| 단축어용 기기 토큰 | DB에는 SHA-256 해시만 | 원문은 발급 시 1회만 표시, 기기별 폐기 가능 |
| VAPID 개인키 | **Edge Function 비밀값에만** (`VAPID_PRIVATE_KEY`) | 공개키만 앱(`EXPO_PUBLIC_VAPID_PUBLIC_KEY`)에 들어감 |
| 푸시 cron 공유 비밀값 | Edge Function 비밀값(`PUSH_CRON_SECRET`) + Supabase Vault(`push_cron_secret`) | SQL에 하드코딩하지 않음. `send-quota-reminders`는 이 값만 확인하고 DB 접근 권한이 없음 |

### 데스크톱 앱 (Tauri)

- Rust는 OS 접근(포그라운드 창, 자격 증명 저장소, DNS 조회)만 담당. 명령은 7개다.
  - `secret_get/set/delete`: `sb-` 접두사 키만 허용.
  - `minimize_foreground(exe, title)`: 지금 맨 앞 창의 exe와 제목이 받은 값과 정확히 같을 때만 그 창을 최소화한다
    (길이·경로 문자·NUL 검사, 감시 앱 자신의 창은 건드리지 않음).
  - `close_foreground(exe, title)`: 같은 조건에서 그 창에 닫기 요청(`WM_CLOSE`, 창의 X 버튼과 같음)을 보내고 최소화한다.
    리셋 사이트(GAME_DESIGN 3장 "리셋")에만 쓴다. 프로세스를 강제로 끝내는 명령은 없다.
  - `adult_filter_active()`: 인자 없음. 고정된 성인 도메인 하나를 DNS로 조회해 가족용 필터가 켜져 있는지만 돌려준다.
  `ack_offline()`은 인자가 없고, Windows 종료·로그오프·절전 직전에 "정상 오프라인" 신호를 보냈다는 확인만 받는다
  (숨은 최상위 창이 `WM_QUERYENDSESSION`/`WM_POWERBROADCAST`를 받아 최대 3.5초 기다림). 강제 종료는 신호를 못 보내므로 여전히 감점된다.
- Capabilities에 필요한 권한만 명시 (`core:default`, `autostart:allow-enable`, `notification:allow-notify`).
  데스크톱은 알림 권한 요청이 필요 없어 알림 표시 권한 하나만 둔다. 알림 문구에 개인정보는 없다.
- CSP로 Supabase 도메인 외 네트워크 차단, `freezePrototype` 활성화.
- 파일 시스템, 셸 실행 플러그인 없음.

### 모바일 앱

- 네이티브 추적 코드는 `src/platform/tracking`과 `modules/`에만 존재. 나머지 코드는 `ActivityTracker` 인터페이스만 안다.
- 앱은 Supabase 클라이언트를 직접 만지지 않고 `@rpg/api`의 저장소(repository)만 사용.
- 푸시 알림 권한은 사용자가 **알림 켜기**를 눌렀을 때만 요청한다. 서버에는 푸시 구독(엔드포인트, 암호화 키)만 저장되고,
  엔드포인트는 알려진 푸시 서비스(Apple, Google, Mozilla, Microsoft) 주소만 받는다. 알림 문구에 개인정보는 없다.

## 운영 체크리스트

- [ ] 내 계정 생성 후 Supabase 대시보드 → Authentication → **새 가입 비활성화** (남이 내 백엔드에 가입 못 하게)
- [ ] Supabase 대시보드 Security Advisor 경고 0개 유지
- [ ] `.env*` 파일은 커밋 금지 (`.gitignore`에 포함됨). 실수로 올렸다면 키를 즉시 재발급
- [ ] GitHub 저장소 Secret scanning / Dependabot 켜기
- [x] CI(`.github/workflows/ci.yml`): 푸시·PR마다 typecheck, core 테스트, DB 규칙 테스트(PGlite). 토큰은 읽기 전용
- [ ] 새 테이블을 만들면 같은 마이그레이션에서 RLS + 정책 + `revoke` 작성
- [ ] 기기 목록에서 안 쓰는 기기(옛 PC 빌드, 테스트 기기)는 폐기(`revoke_device`)

## 변경할 때마다 (사람이든 AI든)

새 기능이 아래 중 하나라도 건드리면 커밋 전에 확인하고, 해당하면 이 문서를 같은 커밋에서 고친다.

| 건드리는 것 | 확인할 것 |
| --- | --- |
| 기기 밖으로 나가는 데이터 | 앱 키와 시각 말고 새로 나가는 값이 있는가? 있으면 왜 꼭 필요한가? 딴짓이 아닌 앱 이름은 안 나가는가? |
| 새 public RPC | `security definer` + `set search_path = ''` + `auth.uid()` + 받은 ID 소유권 확인 + anon revoke. 다른 사용자로 호출해 빈 결과인지 PGlite로 확인 |
| PC 기기를 살아 있게 만드는 RPC | `last_seen_at`·`went_offline_at`을 바꾸면 먼저 `app_private.claim_agent`를 부른다 |
| 되돌릴 수 없는 동작(리셋 등)의 판별 | 웹페이지가 정하는 값(창 제목)만으로 발동하지 않는가? 검색 결과·기사 제목으로 터지지 않는지 테스트 |
| 새 테이블 | RLS + 본인 행 select + anon revoke + authenticated의 insert/update/delete revoke |
| Tauri 명령 / capability | 입력 검증, 할 수 있는 일이 최소인가(닫기·종료·파일 접근 없음), 권한 하나씩만 추가 |
| 비밀값 | 코드·로그·채팅·커밋에 안 나오는가. 비밀값은 사용자가 직접 넣는다 |
| 화면의 오류 문구 | `errorText()`로 오류 코드만. DB 원문 없음 |
