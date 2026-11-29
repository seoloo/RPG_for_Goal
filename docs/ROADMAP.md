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

- [ ] Supabase 프로젝트 생성 → `pnpm exec supabase login` → `pnpm exec supabase link --project-ref <ref>` → `pnpm exec supabase db push --linked`
- [ ] Edge Function 배포: `pnpm exec supabase functions deploy ingest-event --no-verify-jwt`
- [ ] Authentication에서 Email OTP 사용, 내 계정 가입 후 **신규 가입 비활성화**
- [ ] `apps/desktop/.env.local`, `apps/mobile/.env.local` 작성 (`.env.example` 참고)
- [ ] PC 아이콘 생성 `pnpm --filter @rpg/desktop tauri icon <정사각형 png>` → `pnpm desktop`
- [ ] 모바일: `pnpm --filter @rpg/mobile web`으로 PWA 확인 → 정적 호스팅 → iPhone 홈 화면에 추가
- [ ] iPhone 단축어 자동화 설정 (docs/TRACKING_AND_PERMISSIONS.md)

## 2단계: 게임성

- [ ] 캐릭터/수집 도감 화면, 레벨업·사망 연출
- [ ] 게임 디자인 제안(A~H) 중 채택한 것 구현
- [ ] 주간 리포트, 푸시 알림 ("오늘 할당량까지 1시간 남음")

## 3단계: 강한 추적

- [ ] (결정 시 $99) iOS Screen Time 네이티브 모듈 + 차단 모드
- [ ] Android UsageStats 모듈 + APK 배포
- [ ] PC: 브라우저 확장으로 정확한 도메인, 유휴 감지, OS 종료 시 정상 오프라인 신호
- [ ] macOS 포그라운드 감지

## 비용 정리

| 항목 | 비용 |
| --- | --- |
| Supabase 무료 티어 | 0원 (7일간 API 요청이 없으면 일시정지 → 매일 쓰면 문제없음) |
| Windows 앱 | 0원 |
| iPhone PWA + 단축어 | 0원 |
| Android APK 사이드로드 | 0원 |
| iPhone Screen Time API | Apple Developer Program $99/년 (앱스토어 출시는 안 해도 됨) |
