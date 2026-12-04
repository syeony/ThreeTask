import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import PomodoroActivity from './widgets/PomodoroActivity';

export type Phase = 'focus' | 'break';

export type PomodoroSession = {
  phase: Phase;
  taskTitle: string;
  startAt: number;
  endAt: number;
  notificationId?: string;
};

export const DURATIONS: Record<Phase, number> = {
  focus: 25 * 60 * 1000,
  break: 5 * 60 * 1000,
};

const STORAGE_KEY = 'threetask/pomodoro/v1';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function loadSession(): Promise<PomodoroSession | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PomodoroSession) : null;
  } catch {
    return null;
  }
}

/**
 * 타이머를 시작한다. 앱은 백그라운드에서 계속 돌 수 없으므로
 * "끝나는 시각"을 저장하고, 끝날 때 로컬 알림이 울리도록 예약한다.
 * iOS에서는 잠금화면/다이내믹 아일랜드에 Live Activity도 띄운다.
 */
export async function startSession(phase: Phase, taskTitle: string): Promise<PomodoroSession> {
  await stopSession();

  const startAt = Date.now();
  const endAt = startAt + DURATIONS[phase];

  let notificationId: string | undefined;
  const perm = await Notifications.requestPermissionsAsync();
  if (perm.granted) {
    notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: phase === 'focus' ? '집중 끝! 🎉' : '쉬는 시간 끝',
        body: phase === 'focus' ? '5분만 쉬었다가 다시 해봐요.' : '다시 한 번 집중해볼까요?',
        sound: true,
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: endAt },
    });
  }

  if (Platform.OS === 'ios') {
    try {
      PomodoroActivity.start({ phase, taskTitle, startAt, endAt }, 'threetask://');
    } catch (e) {
      console.warn('Live Activity를 시작하지 못했어요', e);
    }
  }

  const session = { phase, taskTitle, startAt, endAt, notificationId };
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  return session;
}

export async function stopSession(): Promise<void> {
  const current = await loadSession();
  if (current?.notificationId) {
    await Notifications.cancelScheduledNotificationAsync(current.notificationId).catch(() => {});
  }
  if (Platform.OS === 'ios') {
    try {
      await Promise.all(PomodoroActivity.getInstances().map((a) => a.end('immediate')));
    } catch {
      // 네이티브 모듈이 없는 환경
    }
  }
  await AsyncStorage.removeItem(STORAGE_KEY);
}
