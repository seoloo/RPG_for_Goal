# Hourforge

> 저장소·패키지·사이트 주소는 예전 이름(`RPG_for_Goal`, `rpg-for-goal`)을 그대로 쓴다. 화면에 보이는 이름만 Hourforge.
> PC 앱의 `productName`(설치 폴더, 시작 프로그램 이름)도 `RPG for Goal` 그대로다. 바꾸면 새 폴더에 따로 설치되어
> Windows 시작 때 감시 앱이 두 개 뜬다.

공부 안 하는 나를 위한 RPG.
목표를 정하고 하루 공부 시간을 약속하면, 지킨 날은 캐릭터가 성장하고 수집품이 쌓인다.
약속을 어기거나 딴짓(유튜브, 게임, SNS)을 하면 HP가 깎이고, HP가 0이 되면 죽어서 경험치를 잃는다.
**예외는 없다.** 폰에서도, PC에서도.

## 구성

| 경로 | 내용 |
| --- | --- |
| `apps/mobile` | iPhone/Android/PWA 앱 (Expo) |
| `apps/desktop` | Windows 딴짓 감시 에이전트 (Tauri) |
| `packages/core` | 게임 규칙 (XP, HP, 레벨, 앱 분류) |
| `packages/api` | Supabase 연동 계층 |
| `supabase` | DB 스키마, 보안 정책, 서버 측 게임 규칙 |

## 문서

- [게임 디자인](docs/GAME_DESIGN.md) — 보상/패널티 수치, 안티치트, 추가 아이디어
- [딴짓 추적과 권한](docs/TRACKING_AND_PERMISSIONS.md) — iOS/Android/PC별 방법, 앱스토어 없이 배포
- [아키텍처](docs/ARCHITECTURE.md) — 기술 스택, 디렉터리, 의존성 규칙
- [보안](docs/SECURITY.md) — 위협 모델과 방어
- [로드맵](docs/ROADMAP.md) — 설치 방법, 단계별 계획, 비용
- [AGENTS.md](AGENTS.md) — 작업 규칙

## 빠른 시작

[docs/ROADMAP.md](docs/ROADMAP.md)의 0~1단계를 따른다.
