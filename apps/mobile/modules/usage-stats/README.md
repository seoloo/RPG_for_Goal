# usage-stats (Android native module, 예정)

Expo Modules API로 만드는 Kotlin 모듈. Play 스토어 없이 APK 직접 설치(사이드로드)로 배포하므로 비용 0원.

## 권한

| 권한 | 부여 방법 | 용도 |
| --- | --- | --- |
| `PACKAGE_USAGE_STATS` | 설정 > 사용 정보 접근 허용 (앱에서 `Settings.ACTION_USAGE_ACCESS_SETTINGS` 열기) | `UsageStatsManager.queryEvents()`로 포그라운드 앱 구간 조회 |
| AccessibilityService (선택) | 설정 > 접근성 | 실시간으로 앱 전환 감지 → 세션 중 즉시 경고/차단 오버레이 |
| `FOREGROUND_SERVICE` | 매니페스트 | 공부 세션 동안 백그라운드에서도 heartbeat 유지 |
| Device Admin (선택) | 설정 > 기기 관리자 | 앱 삭제를 한 단계 더 어렵게 |

## JS 쪽 계약

`src/platform/tracking/android.ts`의 `UsageStatsModule` 인터페이스를 구현한다.
- `hasPermission()`, `openPermissionSettings()`
- `querySegments(sinceMs)` → `[{ packageName, startMs, endMs }]` (`ACTIVITY_RESUMED`/`ACTIVITY_PAUSED` 쌍으로 구간 생성)

Play 스토어에 올릴 경우 Accessibility/Usage 권한 사용 사유 심사가 까다로우니, 사이드로드를 기본으로 한다.
