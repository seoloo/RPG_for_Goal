# screen-time (iOS native module, 예정)

Expo Modules API로 만드는 Swift 모듈 + 앱 확장(extension) 2개.
**유료 Apple Developer 계정($99/년)이 있어야** Family Controls capability를 켤 수 있다.
무료(Personal Team) 계정에서는 Xcode가 이 capability를 거부한다.

## 구성

| 대상 | 프레임워크 | 역할 |
| --- | --- | --- |
| `ScreenTimeModule.swift` (앱 본체) | FamilyControls | `AuthorizationCenter.shared.requestAuthorization(for: .individual)`로 권한 요청, `FamilyActivityPicker`로 딴짓 앱 선택 |
| `DeviceActivityMonitor` 확장 | DeviceActivity | 공부 시간대 스케줄 등록, 선택한 앱 사용이 N분 넘으면 `eventDidReachThreshold` 콜백 → App Group에 이벤트 기록 |
| `ShieldConfiguration` 확장 (선택) | ManagedSettings | 공부 세션 중 선택한 앱을 **차단 화면**으로 가림 |
| 잠금 감지 | UIKit | `protectedDataWillBecomeUnavailable` = 화면 잠금(허용) vs 앱 전환(패널티) 구분 |

## JS 쪽 계약

`src/platform/tracking/ios.ts`의 `ScreenTimeModule` 인터페이스를 그대로 구현한다.
- `authorizationStatus()` / `requestAuthorization()` → `'approved' | 'denied' | 'notDetermined'`
- `startMonitoring()` / `stopMonitoring()`

## 제약 (설계에 반영됨)

- iOS는 실제 앱 이름/번들ID를 앱에 주지 않는다(opaque token). 그래서 서버에는
  `ios:screen-time-selection` 같은 키로 "선택한 딴짓 앱 중 하나를 N분 사용"만 보고한다.
- 확장 프로그램은 메모리/네트워크 제약이 커서, App Group에 기록 → 본 앱이 열릴 때 `report_activity`로 전송한다.
- 권한이 해제되면(`authorizationStatus != approved`) 앱이 다음 실행 때 감지해 서버에 알리고 패널티를 받는다.
