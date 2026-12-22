import { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export function dayKey(y: number, m: number, d: number) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${y}-${p(m + 1)}-${p(d)}`;
}

type Props = {
  /** 'yyyy-MM-dd' */
  selected: string;
  today: string;
  /** 할 일이 적혀 있는 날짜 (점으로 표시) */
  marked: Set<string>;
  accent: string;
  dark?: boolean;
  onSelect(day: string): void;
};

/** 한 달씩 넘겨 보는 달력. 날짜를 누르면 그날 할 일을 연다. */
export const Calendar = memo(function CalendarView({ selected, today, marked, accent, dark = false, onSelect }: Props) {
  const ink = dark ? styles.inkDark : null;
  const [sy, sm] = selected.split('-').map(Number);
  const [month, setMonth] = useState({ y: sy, m: sm - 1 });

  // 다른 곳에서 선택 날짜가 바뀌면(예: "오늘로") 그 달로 따라간다.
  useEffect(() => setMonth({ y: sy, m: sm - 1 }), [sy, sm]);

  const first = new Date(month.y, month.m, 1).getDay();
  const days = new Date(month.y, month.m + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array<null>(first).fill(null),
    ...Array.from({ length: days }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);

  const move = (delta: number) =>
    setMonth(({ y, m }) => {
      const d = new Date(y, m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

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
      <View style={styles.grid}>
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
      </View>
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
