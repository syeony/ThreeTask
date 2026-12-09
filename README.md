# ThreeTask — 퇴근 후, 딱 3가지만

피곤한 직장인을 위한 "퇴근 후 3가지만 실천하기" 앱.

- **할 일 3개**: 앱에서 오늘 할 일 3가지를 적으면 위젯에 표시됩니다.
- **위젯에서 바로 체크**: 위젯의 체크박스를 누르면 앱이 열리지 않고 위젯 안에서 처리됩니다. (iOS 17+ Interactive Widget)
- **잠금화면 위젯**: 시계 아래 직사각형 칸에도 3가지를 띄우고 바로 체크할 수 있습니다.
- **뽀모도로**: 집중 25분 / 휴식 5분. 잠금화면과 다이내믹 아일랜드에 Live Activity로 남은 시간이 표시되고, 끝나면 로컬 알림이 울립니다.
- 자정이 지나면 할 일 제목은 그대로 두고 체크만 풀립니다.

## 구조

React Native CLI 0.87 (Expo 없음) + iOS 네이티브(Swift).

```
App.tsx                                # 메인 화면 (할 일 3개 + 뽀모도로)
src/native.ts                          # 네이티브 모듈 래퍼 (타입, 안드로이드용 대체 구현)

ios/ThreeTask/ThreeTaskBridge.swift    # RN ↔ iOS 브릿지: 할 일 저장, 위젯 새로고침, 알림, Live Activity
ios/ThreeTask/ThreeTaskBridge.m        # 브릿지를 RN에 노출
ios/Shared/                            # 앱과 위젯이 같이 쓰는 코드
  SharedStore.swift                    #   App Group UserDefaults 저장소, 자정 리셋
  ToggleTaskIntent.swift               #   위젯 체크박스가 실행하는 AppIntent
  PomodoroAttributes.swift             #   Live Activity 데이터
ios/ThreeTaskWidget/                   # 위젯 익스텐션 (SwiftUI)
  ThreeTaskWidget.swift                #   홈 화면(소형·중형) + 잠금화면 위젯
  PomodoroLiveActivity.swift           #   잠금화면 배너 + 다이내믹 아일랜드
```

할 일 데이터는 App Group(`group.com.syeony.threetask`)의 UserDefaults 한 곳에만 있습니다. 앱과 위젯이 같은 데이터를 읽고 쓰기 때문에 따로 동기화할 필요가 없습니다.

## 실행

```bash
npm install
```

```bash
cd ios && bundle install && bundle exec pod install && cd ..
```

```bash
npm start
```

Xcode에서 `ios/ThreeTask.xcworkspace`를 열고 실행하세요. 서명 팀은 `ThreeTask`, `ThreeTaskWidgetExtension` 두 타깃 모두 설정되어 있습니다. 처음 실기기에 빌드할 때 Xcode가 App ID와 App Group을 개발자 계정에 등록합니다.

- 위젯: 홈 화면을 길게 누름 → 편집 → 위젯 추가 → ThreeTask
- 잠금화면 위젯: 잠금화면을 길게 누름 → 사용자화 → 잠금 화면 → 시계 아래 칸 → ThreeTask

## 알려진 제약

- 위젯에서는 글자 입력이 안 되므로 할 일 작성은 앱에서 합니다.
- Android: 앱 화면은 동작하지만 위젯·알림·Live Activity는 아직 없고, 할 일은 메모리에만 저장됩니다.

## 다음 단계 (아이디어)

- 같은 목표를 가진 사람들끼리 방을 만들어 함께 하기 ("코테 1문제만 같이 풀어요! 30분")
