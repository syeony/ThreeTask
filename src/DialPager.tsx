import { useState } from 'react';
import { ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { TIMER_STYLES, TimerDial, type TimerStyle } from './TimerDial';

type Props = {
  value: TimerStyle;
  onChange(v: TimerStyle): void;
  /** true면 옆으로, false면 위아래로 넘긴다. */
  horizontal: boolean;
  progress: number;
  label: string;
  accent: string;
};

/** 타이머 하나가 한 페이지. 넘기면 그 디자인으로 바뀐다. */
export function DialPager({ value, onChange, horizontal, progress, label, accent }: Props) {
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const index = Math.max(0, TIMER_STYLES.indexOf(value));
  const page = box ? (horizontal ? box.w : box.h) : 0;
  const dialSize = box ? Math.min(box.w - 48, box.h - 40, 320) : 0;

  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const off = horizontal ? e.nativeEvent.contentOffset.x : e.nativeEvent.contentOffset.y;
    const next = TIMER_STYLES[Math.round(off / page)];
    if (next && next !== value) onChange(next);
  };

  return (
    <View style={{ flex: 1 }} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {box && page > 0 ? (
        <ScrollView
          // 화면을 돌리면 크기가 바뀌므로 새로 만들어 현재 디자인 위치에서 시작한다.
          key={`${horizontal}-${box.w}-${box.h}`}
          horizontal={horizontal}
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          contentOffset={horizontal ? { x: index * page, y: 0 } : { x: 0, y: index * page }}
          onMomentumScrollEnd={onEnd}>
          {TIMER_STYLES.map((v) => (
            <View key={v} style={[styles.page, { width: box.w, height: box.h }]}>
              <TimerDial variant={v} progress={progress} label={label} size={dialSize} />
            </View>
          ))}
        </ScrollView>
      ) : null}
      <View style={[styles.dots, horizontal ? styles.dotsRow : styles.dotsCol]} pointerEvents="none">
        {TIMER_STYLES.map((v, i) => (
          <View key={v} style={[styles.dot, i === index && { backgroundColor: accent }]} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { alignItems: 'center', justifyContent: 'center' },
  dots: { position: 'absolute', gap: 6 },
  dotsRow: { bottom: 4, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center' },
  dotsCol: { right: 10, top: 0, bottom: 0, justifyContent: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#D1D1D6' },
});
