# 로드맵과 시작 방법

## 0단계: 개발 도구 설치 (PowerShell)

```powershell
winget install OpenJS.NodeJS.LTS
winget install Rustlang.Rustup
winget install Microsoft.VisualStudio.2022.BuildTools --override "--wait --passive --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
npm install -g pnpm
```

Supabase CLI는 `npm install -g`를 **지원하지 않는다**. 저장소의 devDependency로 들어 있으니 따로 설치하지 않고
`pnpm exec supabase ...`로 쓴다. Docker Desktop은 로컬 DB(`supabase start`)를 쓸 때만 필요하고, 클라우드 프로젝트만 쓰면 없어도 된다.

설치 후 터미널을 다시 열고:

```powershell
pnpm install
pnpm --filter @rpg/mobile align-deps
pnpm test
pnpm exec supabase --version
```

`align-deps`는 Expo SDK에 맞는 정확한 버전으로 의존성을 고정한다 (스켈레톤은 버전을 `*`로 비워 둠).

## 1단계: 무료로 돌아가는 최소 버전 (0원)

- [x] Supabase 프로젝트 생성 → `pnpm exec supabase login` → `pnpm exec supabase link --project-ref <ref>` → `pnpm exec supabase db push --linked`
- [x] Edge Function 배포: `pnpm exec supabase functions deploy ingest-event --no-verify-jwt`
- [x] Authentication에서 Email OTP 사용, 내 계정 가입 후 **신규 가입 비활성화**
- [x] `apps/desktop/.env.local`, `apps/mobile/.env.local` 작성 (`.env.example` 참고)
- [x] PC 아이콘 생성 `pnpm --filter @rpg/desktop tauri icon <정사각형 png>` → `pnpm desktop`
- [x] 모바일: `pnpm --filter @rpg/mobile web`으로 PWA 확인 → 정적 호스팅(Cloudflare Pages) → iPhone 홈 화면에 추가
- [x] iPhone 단축어 자동화 설정 (docs/TRACKING_AND_PERMISSIONS.md). 앱 하나당 자동화 하나, 본문 `app_key` 하나

### 1단계에서 겪은 것들 (다시 할 때 참고)

- **이메일 코드가 안 올 때**: Supabase 기본 메일 서버는 템플릿을 수정할 수 없고 발송도 제한적이다.
  외부 SMTP(Resend 무료)를 연결하고, **Magic link or OTP**와 **Confirm sign up** 템플릿 본문에
  `{{ .Token }}`을 넣어야 메일에 숫자 코드가 온다. 도메인 없이 쓰는 `onboarding@resend.dev`는
  Resend에 가입한 본인 이메일로만 보낼 수 있다.
- **테이블 권한**: 새 테이블은 RLS 정책과 별개로 `grant select ... to authenticated`가 있어야 읽힌다
  (없으면 앱에서 오류 코드 `42501`).
- **웹 재배포**: 코드를 바꾼 뒤 아래 두 줄이면 된다. 프로젝트는 `rpg-for-goal`(`rpg-for-goal.pages.dev`).
  `wrangler`는 `pnpm dlx`가 Windows에서 실패하므로 `npx`로 쓴다. 최초 로그인은 `npx wrangler@4 login`.

```powershell
pnpm --filter @rpg/mobile exec expo export --platform web
npx wrangler@4 pages deploy apps/mobile/dist --project-name rpg-for-goal --branch main --commit-dirty=true
```

- **단축어 토큰**: 앱의 "단축어 설정"에서 발급하며 한 번만 보인다. 다시 발급하면 이전 토큰은 즉시 무효이므로
  모든 자동화의 헤더 값을 새 토큰으로 바꿔야 한다. 목표가 없으면 기록은 남아도 HP는 깎이지 않는다.

## 2단계: 게임성

- [x] 캐릭터/수집 도감 화면, 레벨업·사망 연출 (모바일 PWA)
- [x] 게임 디자인 제안 중 A 보스전, B 집중 콤보 구현 (결정 내용은 GAME_DESIGN.md 8장)
- [x] 주간 리포트, 오늘 현황(남은 할당량·여유 시간)
- [x] 홈을 보스만 잡는 방치형 레이드 화면으로 (GAME_DESIGN.md 9장). 전용 아트는 docs/ART_SPEC_RAID.md (Codex 대기)
- [x] 푸시 알림(iPhone Web Push, PWA): 여유(마감까지 남은 시간 − 남은 할당량)가 1시간 이하가 되면 하루 한 번 "오늘 할당량까지 1시간 남음". 캐릭터 탭의 **알림 켜기**. 설정은 아래 "푸시 알림 설정"
- [x] PC(Tauri) Windows 알림: 같은 조건으로 데스크톱 앱에서 띄우기. 앱이 켜져 있는 동안 1분마다 오늘 현황을 확인하고,
  알린 게임 날은 PC에 기억해 다시 켜도 두 번 뜨지 않는다. 설정 없음
- [x] 클라우드 DB에 2단계 마이그레이션 적용, 웹 재배포, 실제 화면 확인

### 푸시 알림 설정 (한 번만)

키 값은 채팅, 저장소, `.env.example`에 붙여 넣지 않는다. 공개키만 앱 환경변수에 들어간다.

1. VAPID 키 생성 (Node 내장 crypto, 다운로드 없음). 출력된 `public`/`private`를 아래에 쓴다.

```powershell
node -e "const c=require('crypto').createECDH('prime256v1');c.generateKeys();console.log('public ',c.getPublicKey('base64url'));console.log('private',c.getPrivateKey('base64url'))"
```

2. Edge Function 비밀값 (`<...>`를 직접 채운다)

```powershell
pnpm exec supabase secrets set VAPID_PUBLIC_KEY=<public> VAPID_PRIVATE_KEY=<private> VAPID_SUBJECT=mailto:<내 이메일>
```

3. cron → 함수 호출용 공유 비밀값. 같은 값을 함수 비밀값과 Vault 두 곳에 넣는다 (service role 키는 쓰지 않음).

```powershell
$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); $s = -join ($b | ForEach-Object { $_.ToString('x2') }); pnpm exec supabase secrets set PUSH_CRON_SECRET=$s; $s | Set-Clipboard
```

   Supabase 대시보드 → SQL Editor에서 (두 번째 값은 클립보드 붙여넣기):

```sql
select vault.create_secret('https://<project-ref>.supabase.co', 'rpg_project_url');
select vault.create_secret('<붙여넣기>', 'push_cron_secret');
```

4. 함수 배포: `pnpm exec supabase functions deploy send-quota-reminders --no-verify-jwt`
5. `apps/mobile/.env.local`에 `EXPO_PUBLIC_VAPID_PUBLIC_KEY=<public>` 추가 → 웹 재배포
6. iPhone: 홈 화면의 앱 → 캐릭터 탭 → **알림 켜기** → 허용

동작: pg_cron `rpg-push-reminders`가 5분마다 `app_private.dispatch_quota_reminders()`를 실행한다. Vault 값이
없으면 아무것도 하지 않는다. 푸시 서비스가 404/410으로 거절한 구독은 다음 실행 때 지운다.

## 3단계: 강한 추적

- [x] 0원 차단: PC 감시 앱이 딴짓 창을 5초 뒤 최소화, iPhone 단축어에 "홈 화면으로 이동" 안내 (GAME_DESIGN.md 3장)
- [ ] (결정 시 $99) iOS Screen Time 네이티브 모듈 + 차단 모드
- [ ] Android UsageStats 모듈 + APK 배포
- [x] PC: OS 종료·로그오프·절전 시 정상 오프라인 신호 (공부 중 PC를 꺼도 감점 없음)
- [ ] PC: 브라우저 확장으로 정확한 도메인, 유휴 감지
- [ ] macOS 포그라운드 감지

## 비용 정리

| 항목 | 비용 |
| --- | --- |
| Supabase 무료 티어 | 0원 (7일간 API 요청이 없으면 일시정지 → 매일 쓰면 문제없음) |
| Windows 앱 | 0원 |
| iPhone PWA + 단축어 | 0원 |
| Android APK 사이드로드 | 0원 |
| iPhone Screen Time API | Apple Developer Program $99/년 (앱스토어 출시는 안 해도 됨) |
