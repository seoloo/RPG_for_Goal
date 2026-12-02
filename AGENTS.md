# AGENTS.md

이 저장소에서 작업하는 모든 사람과 AI 에이전트가 따르는 규칙.
자세한 배경은 `docs/`를 보고, 여기에는 **지켜야 할 것**만 둔다.

## 1. 프로젝트 한 줄 요약

목표(예: 자격증)를 위해 매일 약속한 공부 시간을 채우면 캐릭터가 성장하고, 실패하거나 딴짓하면
HP를 잃는 RPG. iPhone(이후 Android) + Windows PC, Supabase로 연동.

## 2. 절대 원칙

1. **예외 없음.** 사용자가 규칙을 피해 갈 수 있는 기능(당일 목표 하향, 스킵, 면제, 되돌리기)을 만들지 않는다.
   규칙을 바꾸는 설정은 항상 "다음 게임 날부터" 적용한다.
2. **서버가 유일한 진실.** XP/HP/연속일/정산은 `supabase/migrations`의 `app_private` 함수만 바꾼다.
   클라이언트는 보고(heartbeat, activity)만 한다. 클라이언트 시각을 믿지 않는다.
3. **최소 수집.** 창 제목, URL, 화면 내용은 기기 밖으로 보내지 않는다. 서버에는 앱 키와 시각만 간다.

## 3. 저장소 구조와 의존성 방향

```
apps/mobile   Expo (iOS/Android/PWA)
apps/desktop  Tauri v2 (Windows 감시 에이전트)
packages/core 순수 게임 규칙 (의존성 0)
packages/api  Supabase 게이트웨이
supabase/     마이그레이션, RLS, 게임 규칙 함수, Edge Functions
docs/         설계 문서
```

- `apps/* → @rpg/api → @rpg/core` 방향만 허용. 역방향, 앱 간 import 금지.
- `@rpg/core`: React, Supabase, 플랫폼 API, `Date.now()` 같은 부수효과 금지. 순수 함수만.
- `@supabase/supabase-js`는 `packages/api`에서만 import. 앱은 `createApi()`의 저장소만 쓴다.
- 플랫폼별 코드는 `apps/mobile/src/platform/`, `apps/mobile/modules/`, `apps/desktop/src-tauri/src/watcher/`에만.
- 새 플랫폼 = `ActivityTracker`(`packages/core/src/tracking/ports.ts`) 구현 추가. 게임 코드 수정 금지.
- 새 기능은 `apps/mobile/src/features/<기능>/`에 훅/컴포넌트를 모은다. 화면 파일(`app/`)은 조립만.

## 4. 게임 밸런스 변경

- 숫자는 `app_private.balance()`(SQL)와 `packages/core/src/balance.ts`에 **둘 다** 있다. 항상 같은 커밋에서 같이 바꾼다.
- 계산식을 바꾸면 SQL 함수(`settle_goal_day`, `record_activity`, `level_for_xp`)와 core 함수, `packages/core/test`를 함께 수정한다.
- SQL 규칙을 바꾸면 `supabase/tests/*.test.mjs`(PGlite)에 테스트를 추가한다.
- `docs/GAME_DESIGN.md`의 표도 갱신한다.

## 5. 데이터베이스 규칙

- 이미 적용된 마이그레이션 파일은 수정하지 않는다. 항상 새 파일 `YYYYMMDDHHMMSS_<설명>.sql`을 추가한다.
- 새 테이블은 같은 마이그레이션에서: `enable row level security` + 본인 행 `select` 정책 +
  `revoke all ... from anon` + `revoke insert, update, delete, truncate ... from authenticated` +
  `grant select ... to authenticated`. (기본 권한에 기대지 않는다. 이 프로젝트는 새 테이블에 `authenticated`
  SELECT를 자동 부여하지 않아, 빠뜨리면 조회가 RLS 이전에 42501로 막힌다)
- 클라이언트용 함수는 `public`에, `security definer` + `set search_path = ''` + `auth.uid()` 사용 + 받은 ID 소유권 확인.
  생성 후 `revoke all ... from public, anon` → `grant execute ... to authenticated`.
- 내부 함수는 `app_private`에. 절대 클라이언트에 grant하지 않는다.
- 클라이언트가 보낸 시각은 범위 검사 후에만 사용. 기준 시각은 `now()`.

## 6. 보안 규칙

- service role / `sb_secret_` 키는 Edge Function 환경변수에만. 앱 코드, `.env.example`, 로그, 커밋 금지.
- 토큰은 OS 보안 저장소(Keychain/Keystore/Credential Manager)에만 저장. localStorage는 PWA 예외만.
- Tauri: 새 명령은 입력 검증 필수, capability에 필요한 권한만 추가. fs/shell 플러그인 추가 금지.
- 에러 메시지에 DB 원문, 토큰, 개인정보를 노출하지 않는다.

## 7. 코드 스타일

- TypeScript strict, `noUncheckedIndexedAccess`. `any` 금지.
- 코드·주석·식별자는 영어, 문서(`docs/`, 이 파일)와 UI 문구는 한국어.
- 파일 하나에 한 책임. 300줄 넘으면 분리 검토.
- 들여쓰기 2칸(Rust 4칸), LF 줄바꿈 (`.editorconfig`).

## 8. 커밋 / 브랜치

- 커밋 제목: **한국어**, 무엇을 했는지 바로 알 수 있게 짧게(30자 내외). 접두사(`feat:`, `fix:`, `docs:` 등) 사용 안 함.
  예) `세션 heartbeat 기반 공부 시간 인정 추가`, `당일 목표 변경 차단`, `사망 시 연속일 초기화 오류 수정`
- 본문(선택, 한국어): 무엇을 왜 바꿨는지. 한 커밋 = 한 논리적 변경.
- **AI 도구를 공동 작성자(Co-Authored-By 등)로 남기지 않는다.**
- 커밋 전: `pnpm typecheck`, `pnpm test` 통과.

## 9. 명령어

```powershell
pnpm install                            # 의존성 설치
pnpm test                               # 전체 테스트 (core + DB 규칙)
pnpm test:db                            # DB 규칙 테스트만 (PGlite, Docker 불필요)
pnpm typecheck                          # 전체 타입 검사
pnpm mobile                             # Expo 개발 서버
pnpm desktop                            # Tauri 개발 실행
pnpm exec supabase db push --linked     # 클라우드 DB에 새 마이그레이션 적용
pnpm exec supabase db reset             # 로컬 DB에 마이그레이션 재적용 (Docker 필요)
pnpm db:types                           # DB 타입 생성 → packages/api/src/database.types.ts
```

## 10. 알려진 제약

- iOS Screen Time API는 유료 개발자 계정($99/년) 필요. 무료 경로는 단축어 자동화 + PWA.
- iOS는 백그라운드에서 JS가 멈춘다 → 세션 heartbeat는 앱이 화면에 떠 있을 때만 나간다(의도된 설계).
- 스켈레톤 단계라 Expo 의존성 버전은 `*`로 비워 둠 → 첫 설치 때 `pnpm --filter @rpg/mobile align-deps`.
