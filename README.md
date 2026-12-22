<p align="center">
  <img src="docs/logo.png" width="96" alt="토마토 로고" />
</p>

<h1 align="center">토마토</h1>

<p align="center">
  오늘 할 일 딱 3개만 정하고, 뽀모도로로 하나씩 끝내고, 매일 토마토를 심는 앱.<br/>
  React Native + Swift로 만든 iOS 앱이고, 오픈소스예요. <b>PR은 언제든 환영합니다!</b> 🍅
</p>

<p align="center">
  <img src="docs/screenshots/tasks-dark.png" width="200" alt="오늘 할 일" />
  <img src="docs/screenshots/calendar-grass.png" width="200" alt="캘린더와 1년 토마토밭" />
  <img src="docs/screenshots/timer-big.png" width="200" alt="큰 숫자 타이머" />
</p>

## 이런 앱이에요

### 오늘 할 일, 딱 3개
- 하루에 할 일을 3개 적어요. 여유가 있는 날은 6개까지 늘릴 수 있어요.
- 다 끝내면 **토마토 심기**를 눌러 하루를 마무리해요. 폭죽이 터지고 진동이 울려요.
- 캘린더에서 날짜를 누르면 지난 날 기록을 보거나 앞으로의 할 일을 미리 적어 둘 수 있어요.

### 1년 토마토밭
- 토마토를 심은 날이 GitHub 잔디처럼 한 해에 걸쳐 쌓여요. 그날 끝낸 개수만큼 색이 진해져요.
- 토마토밭 색은 토마토, 초록, 파랑, 보라, 주황, 분홍 중에서 고를 수 있어요.

### 뽀모도로 타이머
<p>
  <img src="docs/screenshots/timer-big.png" width="180" alt="큰 숫자" />
  <img src="docs/screenshots/timer-ring.png" width="180" alt="링" />
  <img src="docs/screenshots/timer-tomato.png" width="180" alt="토마토" />
</p>

- 기본은 30분이에요. **−10분 / +30분** 버튼으로 10분부터 990분까지 조절하고, **30분으로** 버튼으로 바로 되돌려요.
- 타이머 디자인 8가지를 옆으로 넘겨서 골라요.
- 잠금화면과 다이내믹 아일랜드에 Live Activity로 남은 시간이 떠요.
- 끝나면 아이폰 시계 앱처럼 **진짜 알람**이 울려요 (iOS 26 AlarmKit). 그 전 iOS에서는 알림으로 알려 줘요.

### 가로 모드
<img src="docs/screenshots/landscape.png" width="620" alt="가로 모드" />

폰을 눕히면 타이머와 오늘 할 일이 한 화면에 같이 보여요. 책상에 세워 두고 쓰기 좋아요.

### 그 밖에
- **위젯**: 홈 화면(소형·중형)과 잠금화면 위젯에서 앱을 열지 않고 바로 체크해요 (iOS 17+).
- **iCloud 백업**: 할 일, 캘린더, 잔디, 설정이 사용자 본인의 iCloud에 저장돼요. 앱을 지웠다 다시 깔거나 폰을 바꿔도 그대로예요.
- **다크 모드**가 기본이고, 설정(톱니바퀴)에서 끄거나 폰의 시스템 설정을 따르게 할 수 있어요.
- 자정이 지나면 어제 기록은 캘린더로 넘어가고 새 하루가 시작돼요.

## 구조

React Native CLI 0.87 (Expo 없음) + iOS 네이티브(Swift).

```
App.tsx                                # 메인 화면: 할 일, 캘린더, 잔디, 뽀모도로, 설정
src/
  native.ts                            # 네이티브 모듈 래퍼 (타입, 안드로이드용 대체 구현)
  Calendar.tsx, Grass.tsx              # 캘린더, 1년 잔디
  DialPager.tsx, TimerDial.tsx, BigClock.tsx   # 타이머 디자인들
assets/confetti.json                   # 토마토 심기 폭죽 (Lottie)

ios/ThreeTask/ThreeTaskBridge.swift    # RN ↔ iOS 브릿지: 저장, 위젯 새로고침, Live Activity,
                                       #   AlarmKit 알람, iCloud 동기화, 햅틱
ios/ThreeTask/ThreeTaskBridge.m        # 브릿지를 RN에 노출
ios/Shared/                            # 앱과 위젯이 같이 쓰는 코드
  SharedStore.swift                    #   App Group UserDefaults 저장소, 자정 넘김
  ToggleTaskIntent.swift               #   위젯 체크박스가 실행하는 AppIntent
  PomodoroAttributes.swift             #   Live Activity 데이터
ios/ThreeTaskWidget/                   # 위젯 익스텐션 (SwiftUI)
scripts/make-icon.swift                # 앱 아이콘 생성 스크립트
```

데이터는 App Group(`group.com.syeony.threetask`)의 UserDefaults 한 곳에 있어서 앱과 위젯이 같은 데이터를 봐요. iCloud에는 `NSUbiquitousKeyValueStore`로 같은 내용을 한 벌 더 저장해요.

## 직접 빌드하기

필요한 것: Xcode 26 이상, Node 22.11 이상, CocoaPods.

```bash
npm install
```

```bash
cd ios && bundle install && bundle exec pod install && cd ..
```

```bash
npm start
```

Xcode에서 `ios/ThreeTask.xcworkspace`를 열고 실행하세요.

본인 개발자 계정으로 빌드하려면 다음을 바꿔 주세요.
- `ThreeTask`, `ThreeTaskWidgetExtension` 두 타깃의 서명 팀과 번들 ID
- App Group ID (`group.com.syeony.threetask`): 두 타깃의 `.entitlements` 파일과 `ios/Shared/SharedStore.swift`
- iCloud 백업은 유료 개발자 계정이 필요해요. 무료 계정이면 `ios/ThreeTask/ThreeTask.entitlements`에서 `ubiquity-kvstore-identifier` 항목을 지우면 백업 없이 동작해요.

## 기여하기 — PR 환영해요! 🙌

토마토는 오픈소스 프로젝트예요. 버그 제보, 아이디어, 코드 기여 모두 언제든 환영합니다.

- **버그나 아이디어**: [Issues](https://github.com/syeony/ThreeTask/issues)에 편하게 남겨 주세요.
- **코드 기여**: 저장소를 포크해서 브랜치를 만들고 Pull Request를 보내 주세요. 작은 오타 수정도 좋아요.
- PR에는 무엇을, 왜 바꿨는지 한두 줄과 가능하면 스크린샷을 함께 적어 주세요.
- 커밋 메시지는 `feat: …`, `fix: …` 처럼 써 주시면 좋아요 (필수는 아니에요).

특히 이런 기여를 기다리고 있어요.
- Android 위젯과 알림 (지금은 앱 화면만 동작해요)
- 새로운 타이머 디자인
- 같은 목표를 가진 사람들끼리 함께 하는 방 ("코테 1문제 같이 풀어요! 30분")

## 라이선스

[MIT](LICENSE) © syeony

- Nunito 폰트: SIL Open Font License 1.1 (`ios/ThreeTask/Fonts/Nunito-OFL.txt`)
- 폭죽 애니메이션: [LottieFiles](https://lottiefiles.com)의 무료 애니메이션 (Lottie Simple License)

[개인정보 처리방침](PRIVACY.md)
