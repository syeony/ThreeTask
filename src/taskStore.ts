import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import ThreeTaskWidget, { type ThreeTaskWidgetProps, type WidgetTask } from './widgets/ThreeTaskWidget';

export type Task = WidgetTask;
export type DayTasks = ThreeTaskWidgetProps;

const STORAGE_KEY = 'threetask/day-tasks/v1';
export const TASK_COUNT = 3;

export function todayKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function emptyTasks(): Task[] {
  return Array.from({ length: TASK_COUNT }, (_, i) => ({ id: `t${i}`, title: '', done: false }));
}

function normalize(tasks: Task[] | undefined): Task[] {
  const base = emptyTasks();
  return base.map((b, i) => ({ ...b, ...(tasks?.[i] ?? {}), id: b.id }));
}

/**
 * 저장된 할 일을 읽는다.
 * - 날짜가 바뀌었으면 제목은 그대로 두고 체크만 해제한다.
 * - iOS에서는 위젯에서 체크한 상태가 위젯 쪽에만 저장되므로, 위젯 타임라인의 최신 값을 합친다.
 */
export async function loadTasks(): Promise<DayTasks> {
  const today = todayKey();
  let stored: DayTasks | null = null;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    stored = raw ? (JSON.parse(raw) as DayTasks) : null;
  } catch {
    stored = null;
  }

  let tasks = normalize(stored?.tasks);

  if (stored?.day !== today) {
    tasks = tasks.map((t) => ({ ...t, done: false }));
  } else if (Platform.OS === 'ios') {
    tasks = await mergeWidgetState(today, tasks);
  }

  const result = { day: today, tasks };
  await saveTasks(result);
  return result;
}

async function mergeWidgetState(today: string, tasks: Task[]): Promise<Task[]> {
  try {
    const timeline = await ThreeTaskWidget.getTimeline();
    const latest = timeline
      .filter((e) => e.date.getTime() <= Date.now())
      .sort((a, b) => b.date.getTime() - a.date.getTime())[0];
    if (!latest || latest.props.day !== today) return tasks;
    return tasks.map((t) => {
      const w = latest.props.tasks.find((x) => x.id === t.id && x.title === t.title);
      return w ? { ...t, done: w.done } : t;
    });
  } catch {
    return tasks;
  }
}

/** 앱 저장소에 쓰고, 위젯에도 바로 반영한다. */
export async function saveTasks(value: DayTasks): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  try {
    if (Platform.OS === 'ios') {
      // 자정이 지나면 앱을 열지 않아도 위젯의 체크가 풀리도록 다음 날 항목을 미리 예약한다.
      const midnight = new Date();
      midnight.setHours(24, 0, 0, 0);
      ThreeTaskWidget.updateTimeline([
        { date: new Date(), props: value },
        {
          date: midnight,
          props: { day: todayKey(midnight), tasks: value.tasks.map((t) => ({ ...t, done: false })) },
        },
      ]);
    } else {
      ThreeTaskWidget.updateSnapshot(value);
    }
  } catch {
    // 시뮬레이터/웹 등 위젯 네이티브 모듈이 없는 환경
  }
}
