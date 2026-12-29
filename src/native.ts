import { NativeModules, Platform } from 'react-native';

export type Task = { id: string; title: string; done: boolean };
export type DayTasks = { day: string; tasks: Task[] };

export type History = {
  /** 'yyyy-MM-dd' → 그날 할 일 (오늘 포함) */
  days: Record<string, DayTasks>;
  /** [잔디심기]를 누른 날짜 */
  planted: string[];
};

export type Phase = 'focus' | 'break';
export type PomodoroSession = {
  phase: Phase;
  taskTitle: string;
  /** epoch ms */
  startAt: number;
  /** epoch ms */
  endAt: number;
};

export const DURATIONS: Record<Phase, number> = {
  focus: 30 * 60,
  break: 5 * 60,
};

type Bridge = {
  getTasks(): Promise<DayTasks>;
  saveTasks(value: DayTasks): Promise<void>;
  getDay(day: string): Promise<DayTasks>;
  saveDay(value: DayTasks): Promise<void>;
  getHistory(): Promise<History>;
  setPlanted(day: string, planted: boolean): Promise<void>;
  haptic(kind: string): void;
  syncFromCloud(): Promise<boolean>;
  getPomodoro(): Promise<PomodoroSession | null>;
  startPomodoro(phase: Phase, taskTitle: string, durationSeconds: number): Promise<PomodoroSession>;
  stopPomodoro(): Promise<void>;
  getSetting(key: string): Promise<string | null>;
  setSetting(key: string, value: string): Promise<void>;
  getPro(): Promise<ProStatus>;
  purchasePro(): Promise<PurchaseResult>;
  restorePro(): Promise<boolean>;
  requestReview(): void;
};

/** 할 일 6개(인앱 구매) 상태. price는 앱스토어에서 받은 가격 문자열(예: ₩5,000), 못 받으면 null */
export type ProStatus = { pro: boolean; price: string | null };
export type PurchaseResult = 'purchased' | 'cancelled' | 'pending';

/**
 * iOS 네이티브 모듈(ios/ThreeTask/ThreeTaskBridge.swift).
 * 할 일은 App Group 저장소에 있어서 위젯과 같은 데이터를 본다.
 */
const native: Bridge | undefined = NativeModules.ThreeTaskBridge;

export function todayKey(now = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

// 안드로이드 등 네이티브 모듈이 없는 환경에서 쓰는 메모리 저장소
let fallbackTasks: DayTasks = {
  day: todayKey(),
  tasks: [0, 1, 2, 3, 4, 5].map((i) => ({ id: `t${i}`, title: '', done: false })),
};
const emptyDay = (day: string): DayTasks => ({
  day,
  tasks: [0, 1, 2, 3, 4, 5].map((i) => ({ id: `t${i}`, title: '', done: false })),
});
const fallbackDays: Record<string, DayTasks> = {};
const fallbackPlanted = new Set<string>();
let fallbackSession: PomodoroSession | null = null;
const fallbackSettings: Record<string, string> = {};
let fallbackPro = false;

export const TaskBridge = {
  getTasks: (): Promise<DayTasks> => native?.getTasks() ?? Promise.resolve(fallbackTasks),
  saveTasks: (value: DayTasks): Promise<void> => {
    if (native) return native.saveTasks(value);
    fallbackTasks = value;
    return Promise.resolve();
  },
  getDay: (day: string): Promise<DayTasks> => {
    if (native) return native.getDay(day);
    return Promise.resolve(day === fallbackTasks.day ? fallbackTasks : (fallbackDays[day] ?? emptyDay(day)));
  },
  saveDay: (value: DayTasks): Promise<void> => {
    if (native) return native.saveDay(value);
    if (value.day === fallbackTasks.day) fallbackTasks = value;
    else fallbackDays[value.day] = value;
    return Promise.resolve();
  },
  getHistory: (): Promise<History> => {
    if (native) return native.getHistory();
    return Promise.resolve({
      days: { ...fallbackDays, [fallbackTasks.day]: fallbackTasks },
      planted: [...fallbackPlanted],
    });
  },
  setPlanted: (day: string, planted: boolean): Promise<void> => {
    if (native) return native.setPlanted(day, planted);
    if (planted) fallbackPlanted.add(day);
    else fallbackPlanted.delete(day);
    return Promise.resolve();
  },
  /** iCloud 백업에서 복원한다. 폰에 기록이 없을 때만 복원하고, 복원했으면 true */
  syncFromCloud: (): Promise<boolean> => native?.syncFromCloud() ?? Promise.resolve(false),
  /** 짧은 햅틱 진동 */
  haptic: (kind: 'success' | 'light' = 'success') => native?.haptic(kind),
  getPomodoro: (): Promise<PomodoroSession | null> =>
    native?.getPomodoro() ?? Promise.resolve(fallbackSession),
  startPomodoro: (phase: Phase, taskTitle: string, seconds = DURATIONS[phase]): Promise<PomodoroSession> => {
    if (native) return native.startPomodoro(phase, taskTitle, seconds);
    const startAt = Date.now();
    fallbackSession = { phase, taskTitle, startAt, endAt: startAt + seconds * 1000 };
    return Promise.resolve(fallbackSession);
  },
  stopPomodoro: (): Promise<void> => {
    if (native) return native.stopPomodoro();
    fallbackSession = null;
    return Promise.resolve();
  },
  getSetting: (key: string): Promise<string | null> =>
    native?.getSetting(key) ?? Promise.resolve(fallbackSettings[key] ?? null),
  setSetting: (key: string, value: string): Promise<void> => {
    if (native) return native.setSetting(key, value);
    fallbackSettings[key] = value;
    return Promise.resolve();
  },
  getPro: (): Promise<ProStatus> =>
    native?.getPro() ?? Promise.resolve({ pro: fallbackPro, price: null }),
  /** 결제 창을 띄운다 */
  purchasePro: (): Promise<PurchaseResult> => {
    if (native) return native.purchasePro();
    fallbackPro = true;
    return Promise.resolve('purchased');
  },
  /** 구매 복원. 산 기록이 있으면 true */
  restorePro: (): Promise<boolean> => native?.restorePro() ?? Promise.resolve(fallbackPro),
  /** 앱스토어 별점 창 (실제로 뜰지는 iOS가 정한다) */
  requestReview: () => native?.requestReview(),
};

if (!native && Platform.OS === 'ios') {
  console.warn('ThreeTaskBridge 네이티브 모듈을 찾지 못했어요. iOS 앱을 다시 빌드해 주세요.');
}
