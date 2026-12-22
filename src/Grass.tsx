import { memo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';

import type { History } from './native';
import { dayKey } from './Calendar';

/** 고를 수 있는 포인트색 (잔디와 앱 전체). 기본은 토마토 빨강. */
export const GRASS_COLORS = {
  red: '#F2553C',
  green: '#2DA44E',
  blue: '#0969DA',
  purple: '#8250DF',
  orange: '#F0883E',
  pink: '#E85AAD',
} as const;
export type GrassColor = keyof typeof GRASS_COLORS;

const CELL = 12;
const GAP = 3;
const STEP = CELL + GAP;
const EMPTY_LIGHT = '#EBEDF0';
const EMPTY_DARK = '#2C2C2E';
const LEVEL_ALPHA = ['', '55', '8C', 'C4', 'FF'];

/** 완료한 할 일 수 → 진하기 0~4 */
function level(done: number) {
  return Math.min(4, done);
}

type Props = {
  history: History;
  today: string;
  color: GrassColor;
  onColorChange(c: GrassColor): void;
  dark?: boolean;
};

/**
 * 1년치 잔디. [잔디심기]를 누른 날만, 그날 완료한 할 일 수만큼 진하게 칠한다.
 */
export const Grass = memo(function GrassView({ history, today, color, onColorChange, dark = false }: Props) {
  const EMPTY = dark ? EMPTY_DARK : EMPTY_LIGHT;
  const thisYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(thisYear);
  const scroll = useRef<ScrollViewInstance>(null);
  const viewWidth = useRef(0);
  const base = GRASS_COLORS[color];
  const planted = new Set(history.planted);

  // 1월 1일이 들어 있는 주의 일요일부터 12월 31일까지, 한 열이 한 주
  const jan1 = new Date(year, 0, 1);
  const start = new Date(year, 0, 1 - jan1.getDay());
  const daysInYear = new Date(year, 1, 29).getMonth() === 1 ? 366 : 365;
  const weeks = Math.ceil((daysInYear + jan1.getDay()) / 7);

  let plantedCount = 0;
  let todayCol = 0;
  const columns = Array.from({ length: weeks }, (_, c) =>
    Array.from({ length: 7 }, (_, r) => {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + c * 7 + r);
      if (d.getFullYear() !== year) return { key: `x${c}-${r}`, fill: 'transparent', first: false, month: 0 };
      const key = dayKey(d.getFullYear(), d.getMonth(), d.getDate());
      if (key === today) todayCol = c;
      const tasks = history.days[key]?.tasks ?? [];
      const done = tasks.filter((t) => t.done && t.title.trim()).length;
      const lv = planted.has(key) ? level(done) : 0;
      if (lv > 0) plantedCount++;
      return { key, fill: lv > 0 ? base + LEVEL_ALPHA[lv] : EMPTY, first: d.getDate() === 1, month: d.getMonth() };
    })
  );
  const monthLabels = columns.flatMap((col, c) => {
    const first = col.find((cell) => cell.first);
    return first ? [{ c, label: `${first.month + 1}월` }] : [];
  });

  const scrollToToday = () => {
    if (year !== thisYear) return scroll.current?.scrollTo({ x: 0, animated: false });
    const x = todayCol * STEP - viewWidth.current + STEP * 4;
    scroll.current?.scrollTo({ x: Math.max(0, x), animated: false });
  };

  return (
    <View>
      <View style={styles.header}>
        <Text style={[styles.title, dark && styles.inkDark]}>
          {year}년 토마토밭 <Text style={styles.count}>{plantedCount}일</Text>
        </Text>
        <View style={styles.arrows}>
          <Pressable hitSlop={10} onPress={() => setYear(year - 1)}>
            <Text style={[styles.arrow, { color: base }]}>‹</Text>
          </Pressable>
          <Pressable hitSlop={10} disabled={year >= thisYear} onPress={() => setYear(year + 1)}>
            <Text style={[styles.arrow, { color: year >= thisYear ? (dark ? '#3A3A3C' : '#D1D1D6') : base }]}>›</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.board}>
        <View style={styles.weekdays}>
          {['', '월', '', '수', '', '금', ''].map((w, i) => (
            <Text key={i} style={styles.weekday}>
              {w}
            </Text>
          ))}
        </View>
        <ScrollView
          ref={scroll}
          horizontal
          showsHorizontalScrollIndicator={false}
          onLayout={(e) => (viewWidth.current = e.nativeEvent.layout.width)}
          onContentSizeChange={scrollToToday}>
          <View>
            <View style={{ height: 16, width: weeks * STEP }}>
              {monthLabels.map((m) => (
                <Text key={m.c} style={[styles.monthLabel, { left: m.c * STEP }]}>
                  {m.label}
                </Text>
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: GAP }}>
              {columns.map((col, c) => (
                <View key={c} style={{ gap: GAP }}>
                  {col.map((cell) => (
                    <View key={cell.key} style={[styles.cell, { backgroundColor: cell.fill }]} />
                  ))}
                </View>
              ))}
            </View>
          </View>
        </ScrollView>
      </View>

      <View style={styles.footer}>
        <View style={styles.colors}>
          {(Object.keys(GRASS_COLORS) as GrassColor[]).map((c) => (
            <Pressable
              key={c}
              hitSlop={6}
              onPress={() => onColorChange(c)}
              style={[
                styles.swatch,
                { backgroundColor: GRASS_COLORS[c] },
                dark && styles.swatchDark,
                c === color && styles.swatchOn,
                c === color && dark && styles.swatchDark,
              ]}
            />
          ))}
        </View>
        <View style={styles.legend}>
          <Text style={styles.legendText}>적게</Text>
          {[0, 1, 2, 3, 4].map((lv) => (
            <View key={lv} style={[styles.cell, { backgroundColor: lv ? base + LEVEL_ALPHA[lv] : EMPTY }]} />
          ))}
          <Text style={styles.legendText}>많이</Text>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  inkDark: { color: '#F2F2F7' },
  swatchDark: { borderColor: '#000' },
  title: { fontSize: 18, fontWeight: '800', color: '#1C1C1E' },
  count: { fontSize: 15, fontWeight: '600', color: '#8E8E93' },
  arrows: { flexDirection: 'row', gap: 22, paddingRight: 6 },
  arrow: { fontSize: 28, fontWeight: '600', lineHeight: 30 },
  board: { flexDirection: 'row' },
  weekdays: { paddingTop: 16, gap: GAP, marginRight: 4 },
  weekday: { height: CELL, fontSize: 9, lineHeight: CELL, color: '#8E8E93' },
  monthLabel: { position: 'absolute', top: 0, fontSize: 10, color: '#8E8E93' },
  cell: { width: CELL, height: CELL, borderRadius: 3 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  colors: { flexDirection: 'row', gap: 10 },
  swatch: { width: 20, height: 20, borderRadius: 10, borderWidth: 3, borderColor: '#FFF' },
  swatchOn: { borderColor: '#FFF', shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 2, shadowOffset: { width: 0, height: 0 }, transform: [{ scale: 1.2 }] },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  legendText: { fontSize: 10, color: '#8E8E93', marginHorizontal: 2 },
});
