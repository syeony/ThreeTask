import { memo, useEffect, useMemo, useRef } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export function dayKey(y: number, m: number, d: number) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${y}-${p(m + 1)}-${p(d)}`;
}

export type Month = { y: number; m: number };

/** 'yyyy-MM-dd' → 그 날짜가 있는 달 (m은 0~11) */
export function monthOf(key: string): Month {
  const [y, m] = key.split('-').map(Number);
  return { y, m: m - 1 };
}

export function addMonths({ y, m }: Month, delta: number): Month {
  const d = new Date(y, m + delta, 1);
  return { y: d.getFullYear(), m: d.getMonth() };
}

type Props = {
  /** 'yyyy-MM-dd' */
  selected: string;
  today: string;
  /** 할 일이 적혀 있는 날짜 (점으로 표시) */
  marked: Set<string>;
  /** 지금 보고 있는 달. 앱에서 들고 있어야 [오늘로] 버튼이 다른 달을 볼 때도 뜬다. */
  month: Month;
  onMonthChange(month: Month): void;
  /** 옆으로 밀기 시작·끝. 미는 동안 화면 세로 스크롤을 멈추는 데 쓴다. */
  onSwipeChange?(active: boolean): void;
  accent: string;
  dark?: boolean;
  onSelect(day: string): void;
};

/** 한 달씩 넘겨 보는 달력. 날짜를 누르면 그날 할 일을 연다. */
export const Calendar = memo(function CalendarView({
  selected,
  today,
  marked,
  month,
  onMonthChange,
  onSwipeChange,
  accent,
  dark = false,
  onSelect,
}: Props) {
  const ink = dark ? styles.inkDark : null;

  const first = new Date(month.y, month.m, 1).getDay();
  const days = new Date(month.y, month.m + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array<null>(first).fill(null),
    ...Array.from({ length: days }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);

  // 달이 바뀌면 넘긴 방향에서 살짝 밀려 들어오게 한다.
  const slide = useRef(new Animated.Value(0)).current;
  const prev = useRef(month);
  useEffect(() => {
    const before = prev.current;
    prev.current = month;
    const diff = (month.y - before.y) * 12 + (month.m - before.m);
    if (!diff) return;
    slide.setValue(Math.sign(diff) * 40);
    Animated.timing(slide, { toValue: 0, duration: 180, useNativeDriver: true }).start();
  }, [month, slide]);

  const latest = useRef({ month, onMonthChange, onSwipeChange });
  latest.current = { month, onMonthChange, onSwipeChange };
  const move = (delta: number) => onMonthChange(addMonths(month, delta));

  // 옆으로 밀어서 이전·다음 달로 넘긴다. 세로 스크롤은 그대로 둔다.
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => latest.current.onSwipeChange?.(true),
        onPanResponderMove: (_, g) => slide.setValue(g.dx * 0.4),
        onPanResponderRelease: (_, g) => {
          const { month: cur, onMonthChange: change, onSwipeChange: swiping } = latest.current;
          swiping?.(false);
          if (Math.abs(g.dx) > 50 || Math.abs(g.vx) > 0.5) {
            change(addMonths(cur, g.dx < 0 ? 1 : -1));
          } else {
            Animated.spring(slide, { toValue: 0, useNativeDriver: true }).start();
          }
        },
        onPanResponderTerminate: () => {
          latest.current.onSwipeChange?.(false);
          Animated.spring(slide, { toValue: 0, useNativeDriver: true }).start();
        },
      }),
    [slide]
  );

  return (
    <View>
      <View style={styles.header}>
        <Text style={[styles.month, ink]}>
          {month.y}년 {month.m + 1}월
        </Text>
        <View style={styles.arrows}>
          <Pressable hitSlop={10} onPress={() => move(-1)}>
            <Text style={[styles.arrow, { color: accent }]}>‹</Text>
          </Pressable>
          <Pressable hitSlop={10} onPress={() => move(1)}>
            <Text style={[styles.arrow, { color: accent }]}>›</Text>
          </Pressable>
        </View>
      </View>
      <Animated.View
        {...pan.panHandlers}
        style={[
          styles.grid,
          {
            transform: [{ translateX: slide }],
            opacity: slide.interpolate({ inputRange: [-60, 0, 60], outputRange: [0.4, 1, 0.4], extrapolate: 'clamp' }),
          },
        ]}>
        {WEEKDAYS.map((w, i) => (
          <View key={w} style={styles.cell}>
            <Text style={[styles.weekday, i === 0 && { color: '#FF6B6B' }]}>{w}</Text>
          </View>
        ))}
        {cells.map((d, i) => {
          if (d == null) return <View key={`e${i}`} style={styles.cell} />;
          const key = dayKey(month.y, month.m, d);
          const isSel = key === selected;
          const isToday = key === today;
          return (
            <Pressable key={key} style={styles.cell} onPress={() => onSelect(key)}>
              <View style={[styles.dayCircle, isSel && { backgroundColor: accent }]}>
                <Text
                  style={[
                    styles.dayText,
                    ink,
                    isToday && { color: accent, fontWeight: '800' },
                    isSel && { color: '#FFF', fontWeight: '800' },
                  ]}>
                  {d}
                </Text>
              </View>
              <View style={[styles.dot, marked.has(key) && { backgroundColor: isSel ? accent : dark ? '#636366' : '#C7C7CC' }]} />
            </Pressable>
          );
        })}
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  month: { fontSize: 18, fontWeight: '800', color: '#1C1C1E' },
  arrows: { flexDirection: 'row', gap: 22, paddingRight: 6 },
  arrow: { fontSize: 28, fontWeight: '600', lineHeight: 30 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '14.28%', alignItems: 'center', paddingVertical: 3 },
  weekday: { fontSize: 12, color: '#8E8E93', fontWeight: '600', paddingBottom: 4 },
  dayCircle: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  dayText: { fontSize: 16, color: '#1C1C1E' },
  inkDark: { color: '#F2F2F7' },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 2 },
});
