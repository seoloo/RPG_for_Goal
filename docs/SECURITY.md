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
- `stat_events`는 추가만 되는 감사 로그 — 모든 XP/HP 변화의 이유가 남는다.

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

- Rust는 OS 접근(포그라운드 창, 자격 증명 저장소)만 담당. 명령은 4개다. `secret_get/set/delete`는 `sb-` 접두사 키만 허용.
  `minimize_foreground(exe, title)`는 지금 맨 앞 창의 exe와 제목이 받은 값과 정확히 같을 때만 그 창을 최소화한다
  (길이·경로 문자·NUL 검사, 감시 앱 자신의 창은 건드리지 않음). 창을 닫거나 프로세스를 끝내는 명령은 없다.
- Capabilities에 필요한 권한만 명시 (`core:default`, autostart 2개, `notification:allow-notify`).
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
- [ ] 새 테이블을 만들면 같은 마이그레이션에서 RLS + 정책 + `revoke` 작성
