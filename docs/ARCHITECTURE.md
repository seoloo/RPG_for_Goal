# 아키텍처

## 기술 스택과 선택 이유

| 영역 | 선택 | 이유 |
| --- | --- | --- |
| 모바일 | **Expo (React Native) + TypeScript** | iOS/Android/웹(PWA)을 한 코드로. 나중에 Android로 바꿔도 코드 재사용. 네이티브 모듈(Swift/Kotlin) 추가 가능 |
| PC | **Tauri v2 (Rust + 웹 UI)** | Electron보다 훨씬 가볍고(상주 프로그램에 중요) 권한 모델이 엄격. UI는 같은 TypeScript 패키지 재사용 |
| 백엔드 | **Supabase** (Postgres + Auth + Edge Functions + pg_cron) | 무료 티어로 충분. 규칙을 DB 함수로 두면 모든 기기가 같은 규칙을 강제받음 |
| 공용 로직 | `@rpg/core` (순수 TS) | 계산식·타입·앱 키 정규화. I/O 없음 → 테스트 쉬움 |
| 패키지 관리 | pnpm workspace | 모노레포, 패키지 간 직접 참조 |

## 디렉터리

```
RPG_for_Goal/
├─ AGENTS.md                 # 작업 규칙 (사람/AI 공통)
├─ docs/                     # 설계 문서
├─ packages/
│  ├─ core/                  # 순수 게임 규칙 (의존성 0)
│  │  └─ src/{balance, progression, reward, commitment, day, tracking/}
│  └─ api/                   # Supabase 게이트웨이 (유일하게 supabase-js를 import)
│     └─ src/{client, storage, errors, repositories/}
├─ apps/
│  ├─ mobile/                # Expo 앱
│  │  ├─ app/                # 화면 (expo-router, 파일 = 라우트)
│  │  ├─ src/features/       # 기능별 훅/컴포넌트 (session, character, ...)
│  │  ├─ src/platform/       # 플랫폼 어댑터 (tracking: ios/android/web)
│  │  ├─ src/lib/            # 앱 단위 싱글턴 (api, device)
│  │  └─ modules/            # 네이티브 모듈 (screen-time, usage-stats)
│  └─ desktop/               # Tauri 앱
│     ├─ src/                # UI + services (activity-sync, device)
│     └─ src-tauri/src/      # Rust: watcher/(OS별), secure_store
└─ supabase/
   ├─ migrations/            # 스키마, RLS, 게임 규칙 함수, cron
   ├─ functions/ingest-event # iOS 단축어용 웹훅
   └─ functions/send-quota-reminders # 할당량 알림 Web Push 발송 (DB 접근 없음)
```

## 의존성 방향 (위반 금지)

```
apps/*  ──▶  @rpg/api  ──▶  @rpg/core
   └──────────────────────▶  @rpg/core
```

- `core`는 아무것도 import하지 않는다 (React, Supabase, 플랫폼 API 금지).
- `supabase-js`는 `packages/api`에서만 import한다. 앱은 `createApi()`가 돌려주는 저장소만 쓴다.
- 플랫폼별 코드는 `apps/mobile/src/platform/*`, `apps/mobile/modules/*`, `apps/desktop/src-tauri/src/watcher/*`에만 둔다.
- 새 플랫폼 추가 = `ActivityTracker` 구현 하나 추가. 게임 코드는 건드리지 않는다.

## 데이터 흐름

```
[iPhone 앱]──heartbeat/세션──┐
[단축어]────ingest-event─────┤
[Android]───report_activity──┼──▶ public RPC ──▶ app_private 규칙 ──▶ character_state
[PC 에이전트]─report_activity─┤                         ▲                  stat_events
             └─device_ping───┘                         │
                                          pg_cron (5분마다) run_maintenance
                                          ├─ 끊긴 세션 중단 + 패널티
                                          ├─ PC 에이전트 실종 패널티
                                          └─ 지난 게임 날 정산
                                          pg_cron (5분마다) dispatch_quota_reminders
                                          └─ 여유 ≤ 1시간인 사용자 선정 → pg_net → send-quota-reminders → Web Push
```

## 규칙이 두 군데 있는 이유

게임 숫자는 `supabase/migrations/*_game_rules.sql`의 `app_private.balance()`(진짜)와
`packages/core/src/balance.ts`(미리보기용 사본)에 있다. 화면에 "성공하면 +360 XP"를 보여주려면
클라이언트도 계산식을 알아야 하기 때문. **둘은 항상 같은 커밋에서 같이 바꾼다.**
