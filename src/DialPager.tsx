import { useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';

import { BIG_BACKGROUND, BigClock } from './BigClock';
import { TIMER_STYLES, TimerDial, isBigStyle, type TimerStyle } from './TimerDial';

type Props = {
  value: TimerStyle;
  onChange(v: TimerStyle): void;
  /** true면 옆으로, false면 위아래로 넘긴다. */
  horizontal: boolean;
  progress: number;
  label: string;
  /** 큰 숫자 디자인에 쓰는 'MM:SS' */
  digits: string;
  accent: string;
  /** 다크 모드 */
  dark?: boolean;
};

const N = TIMER_STYLES.length;
// 앞뒤에 반대쪽 끝 디자인을 하나씩 더 붙여서, 끝에서 넘기면 처음으로 이어지게 한다.
const PAGES: TimerStyle[] = [TIMER_STYLES[N - 1], ...TIMER_STYLES, TIMER_STYLES[0]];

/** 타이머 하나가 한 페이지. 넘기면 그 디자인으로 바뀌고, 끝과 처음이 이어져 있다. */
export function DialPager({ value, onChange, horizontal, progress, label, digits, accent, dark = false }: Props) {
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const index = Math.max(0, TIMER_STYLES.indexOf(value));
  const page = box ? (horizontal ? box.w : box.h) : 0;
  // 폰에서는 화면 폭에 맞춰지고, 아이패드처럼 큰 화면에서는 760까지 커진다.
  const dialSize = box ? Math.min(box.w - 24, box.h - 32, 760) : 0;
  const at = (i: number) => (horizontal ? { x: i * page, y: 0 } : { x: 0, y: i * page });

  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const off = horizontal ? e.nativeEvent.contentOffset.x : e.nativeEvent.contentOffset.y;
    let i = Math.round(off / page);
    // 붙여 둔 복제 페이지에 멈췄으면 진짜 페이지로 몰래 옮긴다.
    if (i === 0) i = N;
    else if (i === N + 1) i = 1;
    scroll.current?.scrollTo({ ...at(i), animated: false });
    const next = TIMER_STYLES[i - 1];
    if (next !== value) onChange(next);
  };

  return (
    <View style={styles.fill} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {box && page > 0 ? (
        <ScrollView
          ref={scroll}
          // 화면을 돌리면 크기가 바뀌므로 새로 만들어 현재 디자인 위치에서 시작한다.
          key={`${horizontal}-${box.w}-${box.h}`}
          horizontal={horizontal}
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          contentOffset={at(index + 1)}
          onMomentumScrollEnd={onEnd}>
          {PAGES.map((v, i) => (
            <View
              key={`${v}-${i}`}
              style={[styles.page, { width: box.w, height: box.h }, isBigStyle(v) && { backgroundColor: BIG_BACKGROUND }]}>
              {isBigStyle(v) ? (
                <BigClock variant={v} text={digits} width={box.w} height={box.h - 24} />
              ) : (
                <TimerDial variant={v} progress={progress} label={label} size={dialSize} accent={accent} dark={dark} />
              )}
            </View>
          ))}
        </ScrollView>
      ) : null}
      <View style={[styles.dots, horizontal ? styles.dotsRow : styles.dotsCol]} pointerEvents="none">
        {TIMER_STYLES.map((v, i) => (
          <View
            key={v}
            style={[styles.dot, (dark || isBigStyle(value)) && styles.dotDark, i === index && { backgroundColor: accent }]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { alignItems: 'center', justifyContent: 'center' },
  dots: { position: 'absolute', gap: 6 },
  dotsRow: { bottom: 4, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center' },
  dotsCol: { right: 10, top: 0, bottom: 0, justifyContent: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#D1D1D6' },
  dotDark: { backgroundColor: '#3A3A3C' },
});
