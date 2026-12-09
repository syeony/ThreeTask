import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { DURATIONS, TaskBridge, type DayTasks, type Phase, type PomodoroSession } from './src/native';
import { TIMER_STYLES, TIMER_STYLE_NAMES, TimerDial, type TimerStyle } from './src/TimerDial';

type Tab = 'tasks' | 'timer';

const loadTasks = TaskBridge.getTasks;
const saveTasks = (value: DayTasks) => TaskBridge.saveTasks(value).catch(() => {});
const loadSession = TaskBridge.getPomodoro;
const startSession = TaskBridge.startPomodoro;
const stopSession = TaskBridge.stopPomodoro;

const ACCENT = '#FF7A45';
const PLACEHOLDERS = ['예) 빨래하기', '예) 코테 1문제 풀기', '예) 서류 1개 작성하기', '하나 더?', '마지막 하나!'];
/** 기본으로 보이는 칸 수. "할 일 추가"를 누르면 MAX_TASKS까지 늘어난다. */
const BASE_TASKS = 3;
const MAX_TASKS = 5;

function formatMs(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Home />
    </SafeAreaProvider>
  );
}

function Home() {
  const [day, setDay] = useState<DayTasks | null>(null);
  const [session, setSession] = useState<PomodoroSession | null>(null);
  const [phase, setPhase] = useState<Phase>('focus');
  const [focusTaskId, setFocusTaskId] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [extraRows, setExtraRows] = useState(0);
  const [tab, setTab] = useState<Tab>('tasks');
  const [timerStyle, setTimerStyle] = useState<TimerStyle>('ring');
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const insets = useSafeAreaInsets();
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async () => {
    const [tasks, s, style] = await Promise.all([
      loadTasks(),
      loadSession(),
      TaskBridge.getSetting('timerStyle').catch(() => null),
    ]);
    setDay(tasks);
    if (style && (TIMER_STYLES as readonly string[]).includes(style)) setTimerStyle(style as TimerStyle);
    setSession(s);
    if (s) setPhase(s.phase);
  }, []);

  useEffect(() => {
    refresh();
    // 위젯에서 체크하고 앱으로 돌아왔을 때 다시 읽는다.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  useEffect(() => {
    if (!session) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [session]);

  const update = (next: DayTasks, debounce = false) => {
    setDay(next);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    if (debounce) {
      saveTimer.current = setTimeout(() => saveTasks(next), 400);
    } else {
      saveTasks(next);
    }
  };

  if (!day) return <View style={styles.root} />;

  const filled = day.tasks.filter((t) => t.title.trim());
  const doneCount = filled.filter((t) => t.done).length;
  const remaining = session ? session.endAt - now : DURATIONS[phase] * 1000;
  const finished = session != null && remaining <= 0;
  const focusTask = day.tasks.find((t) => t.id === focusTaskId && t.title.trim());
  // 제목이 있는 마지막 칸까지는 항상 보여주고, 추가 버튼으로 연 칸도 보여준다.
  const lastFilled = day.tasks.reduce((acc, t, i) => (t.title.trim() ? i + 1 : acc), 0);
  const rowCount = Math.min(MAX_TASKS, Math.max(BASE_TASKS, lastFilled, BASE_TASKS + extraRows));
  const rows = day.tasks.slice(0, rowCount);

  const onStart = async () => {
    setSession(await startSession(phase, focusTask?.title ?? ''));
    setNow(Date.now());
  };
  const onStop = async () => {
    await stopSession();
    setSession(null);
  };
  const onNext = async () => {
    const next: Phase = session?.phase === 'focus' ? 'break' : 'focus';
    setPhase(next);
    setSession(await startSession(next, session?.taskTitle ?? ''));
    setNow(Date.now());
  };

  const total = (session ? DURATIONS[session.phase] : DURATIONS[phase]) * 1000;
  const progress = session ? Math.max(0, remaining) / total : 1;
  const timerLabel = finished ? (session?.phase === 'focus' ? '끝!' : '다시!') : formatMs(remaining);
  const dialSize = landscape
    ? Math.min(height - insets.top - insets.bottom - 170, width / 2 - 100, 240)
    : Math.min(width - 120, 260);

  const chooseStyle = (next: TimerStyle) => {
    setTimerStyle(next);
    TaskBridge.setSetting('timerStyle', next).catch(() => {});
  };

  // 컴포넌트가 아니라 함수로 그려서, 입력 중에 TextInput이 다시 마운트되지 않게 한다.
  const renderTasks = () => (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.date}>{day.day.replace(/-/g, '. ')}</Text>
        <Text style={styles.title}>퇴근 후, 딱 3가지만</Text>
        <Text style={styles.subtitle}>
          {filled.length === 0
            ? '오늘 집에 가서 할 일을 적어봐요.'
            : doneCount === filled.length
              ? '오늘 할 일 끝! 푹 쉬어요 🎉'
              : `${filled.length}개 중 ${doneCount}개 완료`}
        </Text>

        <View style={styles.card}>
          {rows.map((task, i) => (
            <View key={task.id} style={[styles.row, i > 0 && styles.rowBorder]}>
              <Pressable
                hitSlop={10}
                disabled={!task.title.trim()}
                onPress={() =>
                  update({ ...day, tasks: day.tasks.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)) })
                }
                style={[styles.check, task.done && styles.checkOn, !task.title.trim() && { opacity: 0.3 }]}>
                {task.done ? <Text style={styles.checkMark}>✓</Text> : null}
              </Pressable>
              <TextInput
                value={task.title}
                placeholder={PLACEHOLDERS[i]}
                placeholderTextColor="#B8B8BE"
                maxLength={30}
                returnKeyType="done"
                onChangeText={(text) =>
                  update(
                    { ...day, tasks: day.tasks.map((t) => (t.id === task.id ? { ...t, title: text, done: false } : t)) },
                    true
                  )
                }
                style={[styles.input, task.done && styles.inputDone]}
              />
            </View>
          ))}
          {rowCount < MAX_TASKS ? (
            <Pressable style={[styles.row, styles.rowBorder]} onPress={() => setExtraRows(rowCount - BASE_TASKS + 1)}>
              <Text style={styles.addText}>+ 할 일 추가 ({rowCount}/{MAX_TASKS})</Text>
            </Pressable>
          ) : null}
        </View>
        <Text style={styles.hint}>
          잠금화면 위젯에는 3개, 홈 화면·오늘 보기 위젯에는 {MAX_TASKS}개까지 보여요.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );

  const renderTimer = () => (
    <ScrollView contentContainerStyle={styles.content}>
      {landscape ? null : <Text style={styles.title}>뽀모도로</Text>}
      <View style={[styles.card, styles.timerCard]}>
        <View style={styles.segment}>
          {(['focus', 'break'] as Phase[]).map((p) => (
            <Pressable
              key={p}
              disabled={session != null}
              onPress={() => setPhase(p)}
              style={[styles.segmentItem, phase === p && styles.segmentOn]}>
              <Text style={[styles.segmentText, phase === p && styles.segmentTextOn]}>
                {p === 'focus' ? '집중 25분' : '휴식 5분'}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={[styles.dial, landscape && { marginVertical: 12 }]}>
          <TimerDial variant={timerStyle} progress={progress} label={timerLabel} size={dialSize} />
        </View>

        {landscape ? null : filled.length > 0 && !session ? (
          <View style={styles.chips}>
            {filled.map((t) => (
              <Pressable
                key={t.id}
                onPress={() => setFocusTaskId(focusTaskId === t.id ? null : t.id)}
                style={[styles.chip, focusTaskId === t.id && styles.chipOn]}>
                <Text style={[styles.chipText, focusTaskId === t.id && styles.chipTextOn]} numberOfLines={1}>
                  {t.title}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : session?.taskTitle ? (
          <Text style={styles.focusLabel}>지금: {session.taskTitle}</Text>
        ) : null}

        {!session ? (
          <Pressable style={styles.primary} onPress={onStart}>
            <Text style={styles.primaryText}>시작</Text>
          </Pressable>
        ) : finished ? (
          <View style={styles.buttonRow}>
            <Pressable style={[styles.primary, { flex: 1 }]} onPress={onNext}>
              <Text style={styles.primaryText}>{session.phase === 'focus' ? '5분 쉬기' : '다시 집중'}</Text>
            </Pressable>
            <Pressable style={[styles.secondary, { flex: 1 }]} onPress={onStop}>
              <Text style={styles.secondaryText}>그만하기</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable style={styles.secondary} onPress={onStop}>
            <Text style={styles.secondaryText}>중지</Text>
          </Pressable>
        )}
      </View>

      <Text style={styles.section}>타이머 디자인</Text>
      <View style={styles.styleRow}>
        {TIMER_STYLES.map((v) => (
          <Pressable key={v} onPress={() => chooseStyle(v)} style={styles.styleItem}>
            <View style={[styles.stylePreview, timerStyle === v && styles.stylePreviewOn]}>
              <TimerDial variant={v} progress={0.72} size={44} />
            </View>
            <Text style={[styles.styleName, timerStyle === v && styles.styleNameOn]}>{TIMER_STYLE_NAMES[v]}</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );

  return (
    // 세로일 땐 탭 바가 홈 인디케이터 아래까지 깔리도록 아래 여백은 탭 바가 직접 챙긴다.
    <SafeAreaView style={styles.root} edges={landscape ? ['top', 'bottom', 'left', 'right'] : ['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" />
      {landscape ? (
        // 가로: 탭 없이 왼쪽 뽀모도로, 오른쪽 할 일
        <View style={styles.split}>
          <View style={{ flex: 1 }}>{renderTimer()}</View>
          <View style={styles.splitDivider} />
          <View style={{ flex: 1 }}>{renderTasks()}</View>
        </View>
      ) : (
        <>
          <View style={{ flex: 1 }}>{tab === 'tasks' ? renderTasks() : renderTimer()}</View>
          <View style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
            {(['tasks', 'timer'] as Tab[]).map((t) => {
              const on = tab === t;
              const color = on ? ACCENT : '#A1A1A6';
              return (
                <Pressable key={t} style={styles.tabItem} onPress={() => setTab(t)}>
                  <Svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2}>
                    {t === 'tasks' ? (
                      <>
                        <Path d="M4 6l1.5 1.5L8 5" strokeLinecap="round" strokeLinejoin="round" />
                        <Path d="M4 12l1.5 1.5L8 11" strokeLinecap="round" strokeLinejoin="round" />
                        <Path d="M4 18l1.5 1.5L8 17" strokeLinecap="round" strokeLinejoin="round" />
                        <Path d="M11 6h9M11 12h9M11 18h9" strokeLinecap="round" />
                      </>
                    ) : (
                      <>
                        <Circle cx={12} cy={13} r={8} />
                        <Path d="M12 9v4l2.5 2M10 3h4" strokeLinecap="round" strokeLinejoin="round" />
                      </>
                    )}
                  </Svg>
                  <Text style={[styles.tabText, { color }]}>{t === 'tasks' ? '할 일' : '뽀모도로'}</Text>
                  {t === 'timer' && session && !on ? <View style={styles.tabDot} /> : null}
                </Pressable>
              );
            })}
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F6F5F2' },
  content: { padding: 20, paddingBottom: 60 },
  date: { color: '#8E8E93', fontSize: 14, fontWeight: '600' },
  title: { fontSize: 28, fontWeight: '800', color: '#1C1C1E', marginTop: 4, marginBottom: 4 },
  subtitle: { fontSize: 15, color: '#636366', marginTop: 6, marginBottom: 18 },
  card: { backgroundColor: '#FFF', borderRadius: 18, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E5E5EA' },
  check: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: '#C7C7CC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: ACCENT, borderColor: ACCENT },
  checkMark: { color: '#FFF', fontWeight: '800', fontSize: 15 },
  input: { flex: 1, fontSize: 17, color: '#1C1C1E', paddingVertical: 2 },
  inputDone: { color: '#AEAEB2', textDecorationLine: 'line-through' },
  addText: { color: ACCENT, fontSize: 15, fontWeight: '600', paddingLeft: 38 },
  hint: { color: '#8E8E93', fontSize: 12, marginTop: 8, marginLeft: 4 },
  section: { fontSize: 20, fontWeight: '800', color: '#1C1C1E', marginTop: 28, marginBottom: 12 },
  timerCard: { paddingVertical: 20, alignItems: 'stretch' },
  segment: { flexDirection: 'row', backgroundColor: '#F2F2F7', borderRadius: 10, padding: 3 },
  segmentItem: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  segmentOn: { backgroundColor: '#FFF' },
  segmentText: { color: '#8E8E93', fontWeight: '600' },
  segmentTextOn: { color: '#1C1C1E' },
  dial: { alignItems: 'center', marginVertical: 20 },
  styleRow: { flexDirection: 'row', justifyContent: 'space-between' },
  styleItem: { alignItems: 'center', gap: 6 },
  stylePreview: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  stylePreviewOn: { borderColor: ACCENT },
  styleName: { fontSize: 12, color: '#8E8E93' },
  styleNameOn: { color: ACCENT, fontWeight: '700' },
  split: { flex: 1, flexDirection: 'row' },
  splitDivider: { width: StyleSheet.hairlineWidth, backgroundColor: '#E5E5EA', marginVertical: 20 },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E5EA',
    backgroundColor: '#FBFAF8',
    paddingTop: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', gap: 2, paddingBottom: 4 },
  tabText: { fontSize: 11, fontWeight: '600' },
  tabDot: { position: 'absolute', top: 0, right: '38%', width: 7, height: 7, borderRadius: 4, backgroundColor: ACCENT },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginBottom: 16 },
  chip: { borderWidth: 1, borderColor: '#E5E5EA', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, maxWidth: 160 },
  chipOn: { backgroundColor: '#FFF1EB', borderColor: ACCENT },
  chipText: { color: '#636366', fontSize: 13 },
  chipTextOn: { color: ACCENT, fontWeight: '700' },
  focusLabel: { textAlign: 'center', color: '#636366', marginBottom: 16 },
  buttonRow: { flexDirection: 'row', gap: 10 },
  primary: { backgroundColor: ACCENT, borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  primaryText: { color: '#FFF', fontSize: 17, fontWeight: '700' },
  secondary: { backgroundColor: '#F2F2F7', borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  secondaryText: { color: '#1C1C1E', fontSize: 17, fontWeight: '700' },
});
