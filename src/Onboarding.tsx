import { useRef, useState } from 'react';
import {
  Image,
  type ImageSourcePropType,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Page = {
  image: ImageSourcePropType;
  /** 제목 두 줄: [첫 줄, 강조할 둘째 줄] */
  title: [string, string];
  body: string;
};

const PAGES: Page[] = [
  {
    image: require('../assets/onboarding/widget.jpg'),
    title: ['잠금화면에서', '바로 체크'],
    body: '잠금화면을 길게 누르고 [사용자화] → 잠금 화면 → 시계 아래 칸에 "토마토마" 위젯을 넣어요. 앱을 열지 않고 바로 체크해요.',
  },
  {
    image: require('../assets/onboarding/plant.jpg'),
    title: ['다 하면', '토마토 심기'],
    body: '오늘 할 일을 끝내고 [토마토 심기]를 누르면 토마토밭에 한 칸이 채워져요. 1년 동안 밭을 빨갛게 채워 봐요.',
  },
  {
    image: require('../assets/onboarding/timer.jpg'),
    title: ['30분 집중,', '뽀모도로'],
    body: '뽀모도로 탭에서 [시작]을 누르면 집중 시간이 흘러요. 끝나면 알람이 울리고, 잠금화면에서도 남은 시간이 보여요.',
  },
];

/** 처음 켰을 때 보여 주는 사용법. 옆으로 밀어 넘기고, 마지막 장에서 [시작하기]를 누르면 닫힌다. */
export function Onboarding({ accent, onDone }: { accent: string; onDone: () => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState(0);
  const scroll = useRef<ScrollViewInstance>(null);
  const last = page === PAGES.length - 1;

  // 캡처 화면은 폭:높이 = 750:1150. 화면 높이의 절반 정도, 폭은 화면을 넘지 않게.
  const frameH = Math.min(height * 0.44, ((width - 96) * 1150) / 750);
  const frameW = (frameH * 750) / 1150;

  const next = () => {
    if (last) {
      onDone();
      return;
    }
    scroll.current?.scrollTo({ x: (page + 1) * width, animated: true });
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.topBar}>
        {last ? null : (
          <Pressable hitSlop={12} onPress={onDone}>
            <Text style={styles.skip}>건너뛰기</Text>
          </Pressable>
        )}
      </View>
      <ScrollView
        ref={scroll}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
        style={styles.pager}>
        {PAGES.map((p) => (
          <View key={p.title.join()} style={[styles.page, { width }]}>
            <View style={[styles.frame, { width: frameW, height: frameH }]}>
              <Image source={p.image} style={styles.shot} resizeMode="cover" />
            </View>
            <Text style={styles.title} lineBreakStrategyIOS="hangul-word">
              {p.title[0]}
              {'\n'}
              <Text style={{ color: accent }}>{p.title[1]}</Text>
            </Text>
            <Text style={styles.body} lineBreakStrategyIOS="hangul-word">{p.body}</Text>
          </View>
        ))}
      </ScrollView>
      <View style={styles.dots}>
        {PAGES.map((p, i) => (
          <View
            key={p.title.join()}
            style={[styles.dot, i === page && [styles.dotOn, { backgroundColor: accent }]]}
          />
        ))}
      </View>
      <View style={styles.buttonWrap}>
        <Pressable onPress={next} style={[styles.button, { backgroundColor: accent }]}>
          <Text style={styles.buttonText}>{last ? '시작하기' : '다음'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  topBar: { height: 44, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 24 },
  skip: { color: '#8E8E93', fontSize: 15, fontWeight: '600' },
  pager: { flex: 1 },
  page: { alignItems: 'center', paddingHorizontal: 32, paddingTop: 8 },
  frame: {
    borderRadius: 28,
    borderWidth: 6,
    borderColor: '#2C2C2E',
    overflow: 'hidden',
    backgroundColor: '#111',
  },
  shot: { width: '100%', height: '100%' },
  title: {
    marginTop: 24,
    color: '#FFF',
    fontSize: 30,
    lineHeight: 38,
    fontWeight: '800',
    textAlign: 'center',
  },
  body: {
    marginTop: 14,
    maxWidth: 420,
    color: '#AEAEB2',
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
  },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 18 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#3A3A3C' },
  dotOn: { width: 22 },
  buttonWrap: { paddingHorizontal: 24, alignItems: 'center' },
  button: {
    width: '100%',
    maxWidth: 560,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { color: '#FFF', fontSize: 17, fontWeight: '800' },
});
