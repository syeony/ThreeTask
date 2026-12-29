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
  /** 캡처 화면의 폭 ÷ 높이 */
  aspect: number;
  /** 제목 두 줄: [첫 줄, 강조할 둘째 줄] */
  title: [string, string];
  body: string;
};

const PAGES: Page[] = [
  {
    image: require('../assets/onboarding/widget.jpg'),
    aspect: 750 / 812,
    title: ['잠금화면에서', '바로 체크'],
    body: '잠금화면을 길게 누르고 [사용자화] → 잠금 화면 → 시계 아래 칸에 "토마토마" 위젯을 넣어요. 앱을 열지 않고 바로 체크해요.',
  },
  {
    image: require('../assets/onboarding/plant.jpg'),
    aspect: 750 / 1086,
    title: ['다 하면', '토마토 심기'],
    body: '오늘 할 일을 끝내고 [토마토 심기]를 누르면 토마토밭에 한 칸이 채워져요. 1년 동안 밭을 빨갛게 채워 봐요.',
  },
  {
    image: require('../assets/onboarding/timer.jpg'),
    aspect: 1200 / 500,
    title: ['30분 집중,', '뽀모도로'],
    body: '뽀모도로 탭에서 시작을 누르면 집중 시간이 흘러요. 폰을 눕히면 숫자가 화면 가득 커지고, 끝나면 알람이 울려요.',
  },
];

/** 앱을 켤 때 보여 주는 사용법. 옆으로 밀어 넘기고, 마지막 장에서 [시작하기]를 누르면 닫힌다.
 *  마지막 장의 [다시 보지 않기]를 눌러야만 다음부터 뜨지 않는다 (onDone(true)). */
export function Onboarding({ accent, onDone }: { accent: string; onDone: (dontShowAgain: boolean) => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState(0);
  const scroll = useRef<ScrollViewInstance>(null);
  const last = page === PAGES.length - 1;

  // 그림 자리는 모든 장이 같은 크기라 제목 위치가 흔들리지 않는다. 그림은 비율대로 그 안에 맞춘다.
  const boxW = Math.min(width - 48, 640);
  const boxH = height * 0.44;
  const fit = (aspect: number) => {
    // 가로로 긴 그림(가로 모드 타이머)은 화면 폭을 거의 다 쓴다.
    const w = aspect > 1 ? Math.min(width - 16, 900) : boxW;
    return aspect > w / boxH ? { width: w, height: w / aspect } : { width: boxH * aspect, height: boxH };
  };

  const next = () => {
    if (last) {
      onDone(false);
      return;
    }
    scroll.current?.scrollTo({ x: (page + 1) * width, animated: true });
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.topBar}>
        {last ? null : (
          <Pressable hitSlop={12} onPress={() => onDone(false)}>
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
            <View style={[styles.box, { height: boxH }]}>
              <Image source={p.image} style={[styles.shot, fit(p.aspect)]} resizeMode="cover" />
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
        {/* 마지막 장에서만 보이고, 자리는 늘 잡아 둬서 버튼이 위아래로 움직이지 않게 한다 */}
        <Pressable
          hitSlop={10}
          disabled={!last}
          onPress={() => onDone(true)}
          style={[styles.never, !last && styles.hidden]}>
          <Text style={styles.neverText}>다시 보지 않기</Text>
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
  box: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  shot: { borderRadius: 24 },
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
  never: { marginTop: 14, paddingVertical: 4 },
  neverText: { color: '#8E8E93', fontSize: 14, textDecorationLine: 'underline' },
  hidden: { opacity: 0 },
});
