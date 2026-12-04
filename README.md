# ThreeTask — 퇴근 후, 딱 3가지만

피곤한 직장인을 위한 "퇴근 후 3가지만 실천하기" 앱.

- **할 일 3개**: 앱에서 오늘 할 일 3가지를 적으면 홈 화면 위젯에 표시됩니다.
- **위젯에서 바로 체크**: 위젯의 체크박스를 누르면 앱이 열리지 않고 위젯 안에서 처리됩니다. (iOS 17+ Interactive Widget)
- **뽀모도로**: 집중 25분 / 휴식 5분. iOS에서는 잠금화면과 다이내믹 아일랜드에 Live Activity로 남은 시간이 표시되고, 끝나면 로컬 알림이 울립니다.
- 자정이 지나면 할 일 제목은 그대로 두고 체크만 풀립니다.

## 기술 스택

- Expo SDK 57 (React Native 0.86), TypeScript
  - SDK 58은 Xcode 27 기준이라 Xcode 26.2에서 `expo-modules-jsi` 빌드가 실패해서 57을 씁니다. Xcode 27로 올리면 58로 업그레이드할 수 있어요.
- [`expo-widgets`](https://docs.expo.dev/versions/v57.0.0/sdk/widgets/) + `@expo/ui/swift-ui`: 위젯과 Live Activity를 JSX로 작성
- 위젯 크기: 홈 화면 소형·중형, 잠금화면 직사각형(`accessoryRectangular`)
- `expo-notifications`: 타이머 종료 알림
- AsyncStorage: 앱 쪽 저장소

```
App.tsx                         # 메인 화면 (할 일 3개 + 뽀모도로)
src/taskStore.ts                # 할 일 저장, 위젯 동기화, 자정 리셋
src/pomodoro.ts                 # 타이머 세션, 알림, Live Activity
src/widgets/ThreeTaskWidget.tsx # 홈 화면 위젯 ('widget' 지시어)
src/widgets/PomodoroActivity.tsx# Live Activity / 다이내믹 아일랜드
```

## 실행

Expo Go에서는 위젯이 동작하지 않아서 개발 빌드가 필요합니다.

```bash
npm install
npx expo run:ios
```

시뮬레이터에서 홈 화면을 길게 눌러 위젯 추가 → "ThreeTask"를 선택하세요.

## 알려진 제약

- 위젯에서는 글자 입력이 안 되므로, 할 일 작성은 앱에서 합니다.
- `'widget'` 함수 안에서는 모듈 상단 값, hooks, import한 유틸을 쓸 수 없습니다. 필요한 값은 함수 안에 두거나 props로 넘깁니다.
- 위젯에서 체크한 상태는 위젯 타임라인에 저장되고, 앱이 켜질 때 `getTimeline()`으로 다시 읽어 합칩니다. (iOS)
- Android: `expo-widgets`가 Jetpack Compose 위젯을 지원하지만 아직 구현하지 않았습니다. Android에는 `getTimeline()`이 없어서 위젯 체크 상태를 앱으로 가져오는 방법을 따로 정해야 합니다.

## 다음 단계 (아이디어)

- 같은 목표를 가진 사람들끼리 방을 만들어 함께 하기 ("코테 1문제만 같이 풀어요! 30분")
