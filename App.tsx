import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  ActivityIndicator,
  Alert,
  AppState,
  Linking,
  LayoutAnimation,
  Modal,
  PanResponder,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StatusBar,
  useColorScheme,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import LottieView from 'lottie-react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Calendar, monthOf, type Month } from './src/Calendar';
import { DialPager } from './src/DialPager';
import { Onboarding } from './src/Onboarding';
import { GRASS_COLORS, Grass, type GrassColor } from './src/Grass';
import { TaskBridge, todayKey, type DayTasks, type History, type PomodoroSession } from './src/native';
import { TIMER_STYLES, isBigStyle, type TimerStyle } from './src/TimerDial';

type Tab = 'tasks' | 'timer';

const saveDay = (value: DayTasks) => TaskBridge.saveDay(value).catch(() => {});

/** 시작 시간과 "30분 늘리기" 한 번에 늘어나는 시간(분) */
const STEP_MINUTES = 30;
/** 세밀하게 줄일 때 단위 */
const TRIM_MINUTES = 10;
const MIN_MINUTES = 10;
/** 세 자리 분까지 */
const MAX_MINUTES = 990;
/** 심은 뒤 [다시 파내기] 버튼의 흙색 */
const SOIL = '#8B5E3C';

/** 설정 톱니바퀴 아이콘 */
function GearIcon({ color }: { color: string }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx={12} cy={12} r={3} />
      <Path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </Svg>
  );
}

type IconName = 'play' | 'pause' | 'stop' | 'replay';
/** 가로 모드의 동그란 타이머 버튼 아이콘 */
function TimerIcon({ name, color }: { name: IconName; color: string }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      {name === 'play' && <Path d="M8 5.5v13l10.5-6.5z" fill={color} strokeLinejoin="round" />}
      {name === 'pause' && <Path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill={color} />}
      {name === 'stop' && <Path d="M6.5 6.5h11v11h-11z" fill={color} />}
      {name === 'replay' && (
        <Path
          d="M5 12a7 7 0 1 0 2.05-4.95M5 4v4h4"
          fill="none"
          stroke={color}
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </Svg>
  );
}

type Paused = { remainingMs: number; totalMs: number };
const PLACEHOLDERS = ['할 일 작성하기', '할 일 작성하기', '할 일 작성하기', '하나 더?', '조금만 더!', '마지막 하나!'];
/** 기본으로 보이는 칸 수. "할 일 추가"를 누르면 MAX_TASKS까지 늘어난다. */
const BASE_TASKS = 3;
const MAX_TASKS = 6;
/** 별점 요청: 토마토를 이만큼 심은 뒤부터, 한 번 물으면 이 기간은 다시 묻지 않는다 */
const REVIEW_MIN_PLANTS = 3;
const REVIEW_GAP_MS = 120 * 24 * 60 * 60 * 1000;

const WEEKDAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];
function formatDay(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  return `${m}월 ${d}일 ${WEEKDAY_NAMES[new Date(y, m - 1, d).getDay()]}요일`;
}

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
  const [today, setToday] = useState(todayKey());
  const [selected, setSelected] = useState(todayKey());
  const [day, setDay] = useState<DayTasks | null>(null);
  const [history, setHistory] = useState<History>({ days: {}, planted: [] });
  const [session, setSession] = useState<PomodoroSession | null>(null);
  const [now, setNow] = useState(Date.now());
  const [extraRows, setExtraRows] = useState(0);
  const [tab, setTab] = useState<Tab>('tasks');
  const [timerStyle, setTimerStyle] = useState<TimerStyle>('bigTomato');
  /** 다크 모드 설정: 켜기·끄기·시스템 설정 따르기 */
  const [darkPref, setDarkPref] = useState<'on' | 'off' | 'system'>('on');
  const systemScheme = useColorScheme();
  const darkMode = darkPref === 'system' ? systemScheme !== 'light' : darkPref === 'on';
  /** 달력에서 보고 있는 달 */
  const [calMonth, setCalMonth] = useState<Month>(() => monthOf(todayKey()));
  /** 달력을 옆으로 미는 중이면 화면 세로 스크롤을 잠근다 */
  const [calSwiping, setCalSwiping] = useState(false);
  /** 토마토를 심을 때마다 1씩 올려 폭죽 애니메이션을 처음부터 다시 튼다 (0이면 숨김) */
  const [confetti, setConfetti] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  /** 사용법(온보딩). 앱을 켤 때마다 띄우고, [다시 보지 않기]를 누르면 'onboarded' 설정에 적어 그만 띄운다. */
  const [onboarding, setOnboarding] = useState(false);
  /** 할 일 6개(인앱 구매)를 샀는지, 앱스토어 가격 */
  const [pro, setPro] = useState(false);
  const [price, setPrice] = useState<string | null>(null);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [buying, setBuying] = useState(false);
  const [grassColor, setGrassColor] = useState<GrassColor>('red');
  const [minutes, setMinutes] = useState(STEP_MINUTES);
  const [totalMs, setTotalMs] = useState(STEP_MINUTES * 60_000);
  const [paused, setPaused] = useState<Paused | null>(null);
  const [tasksHidden, setTasksHidden] = useState(false);
  const [paneWidth, setPaneWidth] = useState(0);
  const hideScroll = useRef<ScrollViewInstance>(null);
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const insets = useSafeAreaInsets();
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<DayTasks | null>(null);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  /** 입력 중이던 내용을 바로 저장한다 (날짜를 바꾸기 전 등).
   *  글자를 칠 때는 달력 점·잔디(history)를 바로 고치지 않고, 여기서 저장할 때 한 번에 반영한다. */
  const flush = useCallback(async () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const value = pending.current;
    pending.current = null;
    if (!value) return;
    setHistory((h) => ({ ...h, days: { ...h.days, [value.day]: value } }));
    await saveDay(value);
  }, []);

  const refresh = useCallback(async () => {
    await flush();
    const [d, h, s, style, grass, total, pausedJson, darkSetting] = await Promise.all([
      TaskBridge.getDay(selectedRef.current),
      TaskBridge.getHistory(),
      TaskBridge.getPomodoro(),
      TaskBridge.getSetting('timerStyle').catch(() => null),
      TaskBridge.getSetting('themeColor').catch(() => null),
      TaskBridge.getSetting('timerTotal').catch(() => null),
      TaskBridge.getSetting('timerPaused').catch(() => null),
      TaskBridge.getSetting('darkMode').catch(() => null),
    ]);
    TaskBridge.getPro()
      .then((status) => {
        setPro(status.pro);
        if (status.price) setPrice(status.price);
      })
      .catch(() => {});
    // 기본은 다크 모드. 설정에서 끈 적이 있으면('0') 라이트, 'system'이면 폰 설정을 따른다.
    setDarkPref(darkSetting === 'system' ? 'system' : darkSetting === '0' ? 'off' : 'on');
    setToday(todayKey());
    setDay(d);
    setHistory(h);
    setSession(s);
    if (style && (TIMER_STYLES as readonly string[]).includes(style)) setTimerStyle(style as TimerStyle);
    if (grass && grass in GRASS_COLORS) setGrassColor(grass as GrassColor);
    if (s && total && Number(total) > 0) setTotalMs(Number(total));
    try {
      setPaused(pausedJson ? (JSON.parse(pausedJson) as Paused) : null);
    } catch {
      setPaused(null);
    }
  }, [flush]);

  useEffect(() => {
    refresh();
    TaskBridge.getSetting('onboarded')
      .then((v) => {
        if (v !== '1') setOnboarding(true);
      })
      .catch(() => {});
    // 앱을 새로 깔았거나 폰을 바꿨으면 iCloud 백업에서 기록을 되살린다.
    // iCloud 값은 처음 몇 초 늦게 내려올 수 있어 조금 뒤에 한 번 더 확인한다.
    const restore = () =>
      TaskBridge.syncFromCloud()
        .then((restored) => {
          if (restored) refresh();
        })
        .catch(() => {});
    restore();
    const retry = setTimeout(restore, 5000);
    // 잠긴 4~6 위젯을 누르면 threetask://pro 로 열린다 → 결제 화면
    const openFromURL = (url?: string | null) => {
      if (url?.startsWith('threetask://pro')) setPaywallOpen(true);
    };
    Linking.getInitialURL().then(openFromURL).catch(() => {});
    const urlSub = Linking.addEventListener('url', ({ url }) => openFromURL(url));
    // 위젯에서 체크하고 앱으로 돌아왔을 때 다시 읽는다.
    // 홈으로 나갈 때는 입력 중이던 내용을 바로 저장해 위젯이 곧바로 바뀌게 한다.
    // (백그라운드에서는 JS 타이머가 멈춰 0.4초 디바운스 저장이 앱을 다시 열 때까지 밀린다)
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
      else flush();
    });
    return () => {
      sub.remove();
      urlSub.remove();
      clearTimeout(retry);
    };
  }, [refresh, flush]);

  useEffect(() => {
    if (!session) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [session]);

  const update = (next: DayTasks, debounce = false) => {
    setDay(next);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    pending.current = next;
    if (debounce) {
      saveTimer.current = setTimeout(flush, 400);
    } else {
      flush();
    }
  };

  // 달력·잔디는 무거워서, 타이머가 0.25초마다 화면을 새로 그릴 때나 글자를 칠 때 다시 그리지 않도록
  // 넘겨주는 값과 함수를 그대로 유지한다 (Calendar·Grass는 memo).
  const selectDay = useCallback(
    async (key: string) => {
      if (key === selectedRef.current) return;
      await flush();
      setSelected(key);
      setCalMonth(monthOf(key));
      setExtraRows(0);
      setDay(await TaskBridge.getDay(key));
    },
    [flush]
  );
  const chooseGrass = useCallback((next: GrassColor) => {
    setGrassColor(next);
    TaskBridge.setSetting('themeColor', next).catch(() => {});
  }, []);
  const marked = useMemo(
    () =>
      new Set(
        Object.values(history.days)
          .filter((d) => d.tasks.some((t) => t.title.trim()))
          .map((d) => d.day)
      ),
    [history.days]
  );

  if (!day) return <View style={styles.root} />;

  const accent = GRASS_COLORS[grassColor];
  const remaining = session ? session.endAt - now : paused ? paused.remainingMs : minutes * 60_000;
  const finished = session != null && remaining <= 0;
  // 제목이 있는 마지막 칸까지는 항상 보여주고, 추가 버튼으로 연 칸도 보여준다.
  const lastFilled = day.tasks.reduce((acc, t, i) => (t.title.trim() ? i + 1 : acc), 0);
  // 사지 않았으면 3칸까지만 (4~6번째 칸에 남은 기록이 있어도 보이지 않는다).
  const rowLimit = pro ? MAX_TASKS : BASE_TASKS;
  const rowCount = Math.min(rowLimit, Math.max(BASE_TASKS, lastFilled, BASE_TASKS + extraRows));
  const rows = day.tasks.slice(0, rowCount);
  const planted = history.planted.includes(day.day);
  const isFuture = day.day > today;

  const savePaused = (value: Paused | null) => {
    setPaused(value);
    TaskBridge.setSetting('timerPaused', value ? JSON.stringify(value) : '').catch(() => {});
  };
  const run = async (ms: number) => {
    setSession(await TaskBridge.startPomodoro('focus', '', Math.round(ms / 1000)));
    setNow(Date.now());
  };
  const onStart = async (total: number) => {
    setTotalMs(total);
    TaskBridge.setSetting('timerTotal', String(total)).catch(() => {});
    savePaused(null);
    await run(total);
  };
  const onPause = async () => {
    if (!session) return;
    const left = Math.max(0, session.endAt - Date.now());
    await TaskBridge.stopPomodoro();
    setSession(null);
    savePaused({ remainingMs: left, totalMs });
  };
  const onResume = async () => {
    if (!paused) return;
    savePaused(null);
    await run(paused.remainingMs);
  };
  const onStop = async () => {
    await TaskBridge.stopPomodoro();
    setSession(null);
    savePaused(null);
    setMinutes(STEP_MINUTES);
  };

  const shownTotal = session ? totalMs : paused ? paused.totalMs : minutes * 60_000;
  const progress = session || paused ? Math.max(0, remaining) / shownTotal : 1;
  const timerLabel = finished ? '끝!' : formatMs(remaining);
  // 큰 숫자 디자인은 타이머 화면을 검정으로 채우고, 다크 모드는 앱 전체를 검정으로 바꾼다.
  const bigDark = isBigStyle(timerStyle);
  const dark = bigDark || darkMode;
  const darkScreen = darkMode || (bigDark && (landscape || tab === 'timer'));
  const ink = darkMode ? styles.inkDark : null;
  const saveDarkPref = (next: 'on' | 'off' | 'system') => {
    setDarkPref(next);
    TaskBridge.setSetting('darkMode', next === 'system' ? 'system' : next === 'on' ? '1' : '0').catch(() => {});
  };
  const todayMonth = monthOf(today);
  // 다른 날을 골랐거나, 달력에서 다른 달을 보고 있으면 [오늘로]를 보여 준다.
  const awayFromToday = day.day !== today || calMonth.y !== todayMonth.y || calMonth.m !== todayMonth.m;
  const goToday = () => {
    setCalMonth(todayMonth);
    selectDay(today);
  };

  const chooseStyle = (next: TimerStyle) => {
    setTimerStyle(next);
    TaskBridge.setSetting('timerStyle', next).catch(() => {});
  };
  const togglePlant = () => {
    const next = !planted;
    setHistory((h) => ({
      ...h,
      planted: next ? [...h.planted, day.day] : h.planted.filter((d) => d !== day.day),
    }));
    TaskBridge.setPlanted(day.day, next).catch(() => {});
    if (next) {
      setConfetti((c) => c + 1);
      TaskBridge.haptic('success');
      if (day.day === today) maybeAskReview(history.planted.length + 1);
    }
  };
  // 별점은 기분 좋은 순간에 묻는다: 오늘 토마토를 심었고, 지금까지 REVIEW_MIN_PLANTS번 이상 심었을 때.
  // 폭죽이 끝난 뒤에 띄우고, 한 번 물으면 REVIEW_GAP_MS 동안은 다시 묻지 않는다.
  const maybeAskReview = async (plantedCount: number) => {
    if (plantedCount < REVIEW_MIN_PLANTS) return;
    const last = Number((await TaskBridge.getSetting('reviewAskedAt').catch(() => null)) ?? 0);
    if (Date.now() - last < REVIEW_GAP_MS) return;
    await TaskBridge.setSetting('reviewAskedAt', String(Date.now())).catch(() => {});
    setTimeout(() => TaskBridge.requestReview(), 2500);
  };
  const buyPro = async () => {
    setBuying(true);
    try {
      const result = await TaskBridge.purchasePro();
      if (result === 'purchased') {
        setPro(true);
        setPaywallOpen(false);
        setExtraRows(Math.max(extraRows, 1));
        TaskBridge.haptic('success');
      } else if (result === 'pending') {
        Alert.alert('결제 승인을 기다리는 중이에요', '승인되면 자동으로 열려요.');
      }
    } catch {
      Alert.alert('결제하지 못했어요', '잠시 후 다시 시도해 주세요.');
    } finally {
      setBuying(false);
    }
  };
  const restorePro = async () => {
    setBuying(true);
    try {
      const owned = await TaskBridge.restorePro();
      setPro(owned);
      if (owned) setPaywallOpen(false);
      Alert.alert(owned ? '구매를 복원했어요' : '복원할 구매가 없어요');
    } catch {
      Alert.alert('복원하지 못했어요', '잠시 후 다시 시도해 주세요.');
    } finally {
      setBuying(false);
    }
  };

  // 컴포넌트가 아니라 함수로 그려서, 입력 중에 TextInput이 다시 마운트되지 않게 한다.
  const renderTasks = () => (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" scrollEnabled={!calSwiping}>
        <View style={styles.dateRow}>
          <Text style={[styles.date, ink]}>{formatDay(day.day)}</Text>
          <View style={styles.headerRight}>
            {awayFromToday ? (
              <Pressable hitSlop={8} onPress={goToday}>
                <Text style={[styles.todayLink, { color: accent }]}>오늘로</Text>
              </Pressable>
            ) : null}
            <Pressable hitSlop={10} onPress={() => setSettingsOpen(true)} accessibilityLabel="설정">
              <GearIcon color={darkMode ? '#8E8E93' : '#A1A1A6'} />
            </Pressable>
          </View>
        </View>

        <View style={[styles.card, darkMode && styles.cardDark]}>
          {rows.map((task, i) => (
            <View key={task.id} style={[styles.row, i > 0 && styles.rowBorder, i > 0 && darkMode && styles.borderDark]}>
              <Pressable
                hitSlop={10}
                disabled={!task.title.trim()}
                onPress={() =>
                  update({ ...day, tasks: day.tasks.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)) })
                }
                style={[
                  styles.check,
                  darkMode && styles.checkDark,
                  task.done && { backgroundColor: accent, borderColor: accent },
                  !task.title.trim() && { opacity: 0.3 },
                ]}>
                {task.done ? <Text style={styles.checkMark}>✓</Text> : null}
              </Pressable>
              <TextInput
                value={task.title}
                placeholder={PLACEHOLDERS[i]}
                placeholderTextColor={darkMode ? '#5A5A5F' : '#B8B8BE'}
                maxLength={30}
                returnKeyType="done"
                onChangeText={(text) =>
                  update(
                    { ...day, tasks: day.tasks.map((t) => (t.id === task.id ? { ...t, title: text, done: false } : t)) },
                    true
                  )
                }
                // 빈 칸(안내 문구)에는 취소선을 긋지 않는다. iOS 입력칸은 취소선 스타일을 빼기만 하면
                // 이전 취소선이 남아 안내 문구에까지 그어지므로 'none'을 직접 넣어 지운다.
                style={[
                  styles.input,
                  ink,
                  task.done && task.title.trim() ? [styles.inputDone, darkMode && styles.inputDoneDark] : styles.inputPlain,
                ]}
              />
            </View>
          ))}
          {rowCount < MAX_TASKS ? (
            <Pressable
              style={[styles.row, styles.rowBorder, darkMode && styles.borderDark]}
              onPress={() => (pro ? setExtraRows(rowCount - BASE_TASKS + 1) : setPaywallOpen(true))}>
              <Text style={[styles.addText, { color: accent }]}>
                + 할 일 추가 ({rowCount}/{MAX_TASKS})
              </Text>
            </Pressable>
          ) : null}
        </View>

        <Pressable
          disabled={isFuture}
          onPress={togglePlant}
          style={[styles.plant, { backgroundColor: planted ? SOIL : accent }, isFuture && { opacity: 0.35 }]}>
          <Text style={styles.plantText}>{planted ? '다시 파내기' : '토마토 심기'}</Text>
        </Pressable>

        <View style={styles.block}>
          <Calendar
            selected={day.day}
            today={today}
            marked={marked}
            month={calMonth}
            onMonthChange={setCalMonth}
            onSwipeChange={setCalSwiping}
            accent={accent}
            dark={darkMode}
            onSelect={selectDay}
          />
        </View>

        <View style={styles.block}>
          <Grass history={history} today={today} color={grassColor} onColorChange={chooseGrass} dark={darkMode} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );

  const canExtend = minutes < MAX_MINUTES;
  const extend = () => setMinutes(Math.min(MAX_MINUTES, minutes + STEP_MINUTES));
  const canTrim = minutes > MIN_MINUTES;
  const trim = () => setMinutes(Math.max(MIN_MINUTES, minutes - TRIM_MINUTES));
  /** 너무 많이 늘렸을 때 처음 시간(30분)으로 되돌린다 */
  const canReset = minutes !== STEP_MINUTES;
  const resetMinutes = () => setMinutes(STEP_MINUTES);

  // 가로: 버튼을 타이머 왼쪽에 동그란 아이콘으로 세로로 늘어놓아 타이머를 크게 둔다.
  const renderTimerLandscape = () => (
    <View style={styles.timerLandscape}>
      <View style={styles.roundColumn}>
        {session && !finished ? (
          <Pressable style={[styles.round, { backgroundColor: accent }]} onPress={onPause}>
            <TimerIcon name="pause" color="#FFF" />
          </Pressable>
        ) : paused ? (
          <Pressable style={[styles.round, { backgroundColor: accent }]} onPress={onResume}>
            <TimerIcon name="play" color="#FFF" />
          </Pressable>
        ) : (
          <Pressable
            style={[styles.round, { backgroundColor: accent }]}
            onPress={() => onStart(session ? totalMs : minutes * 60_000)}>
            <TimerIcon name={session ? 'replay' : 'play'} color="#FFF" />
          </Pressable>
        )}
        {session || paused ? (
          <Pressable style={[styles.round, styles.roundGhost, dark && styles.ghostDark]} onPress={onStop}>
            <TimerIcon name="stop" color={dark ? '#FFF' : '#3A3A3C'} />
          </Pressable>
        ) : (
          <Pressable
            disabled={!canExtend}
            style={[styles.round, styles.roundGhost, dark && styles.ghostDark, !canExtend && { opacity: 0.35 }]}
            onPress={extend}>
            <Text style={[styles.roundText, dark && styles.textOnDark]}>+{STEP_MINUTES}</Text>
          </Pressable>
        )}
        {!session && !paused ? (
          <Pressable
            disabled={!canTrim}
            style={[styles.round, styles.roundGhost, dark && styles.ghostDark, !canTrim && { opacity: 0.35 }]}
            onPress={trim}>
            <Text style={[styles.roundText, dark && styles.textOnDark]}>−{TRIM_MINUTES}</Text>
          </Pressable>
        ) : null}
        {!session && !paused && canReset ? (
          <Pressable
            accessibilityLabel={`${STEP_MINUTES}분으로 되돌리기`}
            style={[styles.round, styles.roundGhost, dark && styles.ghostDark]}
            onPress={resetMinutes}>
            <TimerIcon name="replay" color={dark ? '#FFF' : '#3A3A3C'} />
          </Pressable>
        ) : null}
      </View>
      <DialPager
        value={timerStyle}
        onChange={chooseStyle}
        horizontal={false}
        progress={progress}
        label={timerLabel}
        digits={formatMs(remaining)}
        dark={darkMode}
        accent={accent}
      />
    </View>
  );

  const renderTimer = () => (
    <View style={styles.timerPane}>
      <DialPager
        value={timerStyle}
        onChange={chooseStyle}
        horizontal
        progress={progress}
        label={timerLabel}
        digits={formatMs(remaining)}
        dark={darkMode}
        accent={accent}
      />
      <View style={styles.buttonRow}>
        {session && !finished ? (
          <Pressable style={[styles.primary, { backgroundColor: accent }]} onPress={onPause}>
            <Text style={styles.primaryText}>잠시 정지</Text>
          </Pressable>
        ) : paused ? (
          <Pressable style={[styles.primary, { backgroundColor: accent }]} onPress={onResume}>
            <Text style={styles.primaryText}>계속하기</Text>
          </Pressable>
        ) : (
          <Pressable
            style={[styles.primary, { backgroundColor: accent }]}
            onPress={() => onStart(session ? totalMs : minutes * 60_000)}>
            <Text style={styles.primaryText}>{session ? '다시 시작' : '시작'}</Text>
          </Pressable>
        )}
        {session || paused ? (
          <Pressable style={[styles.secondary, dark && styles.ghostDark]} onPress={onStop}>
            <Text style={[styles.secondaryText, dark && styles.textOnDark]}>그만하기</Text>
          </Pressable>
        ) : null}
      </View>
      {!session && !paused ? (
        <View style={styles.extendRow}>
          <Pressable hitSlop={8} disabled={!canTrim} onPress={trim}>
            <Text style={[styles.extendText, !canTrim && { opacity: 0.35 }]}>−{TRIM_MINUTES}분</Text>
          </Pressable>
          <Pressable hitSlop={8} disabled={!canExtend} onPress={extend}>
            <Text style={[styles.extendText, !canExtend && { opacity: 0.35 }]}>+{STEP_MINUTES}분</Text>
          </Pressable>
          {canReset ? (
            <Pressable hitSlop={8} onPress={resetMinutes}>
              <Text style={styles.extendText}>{STEP_MINUTES}분으로</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );

  // 가로 모드: 할 일 칸을 오른쪽으로 밀면 숨고, 오른쪽 손잡이를 누르거나 왼쪽으로 밀면 다시 나온다.
  const setHidden = (hidden: boolean) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setTasksHidden(hidden);
  };
  const showPan = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderRelease: (_, g) => {
      if (g.dx < -30 || Math.abs(g.dx) < 10) setHidden(false);
    },
  });

  return (
    // 세로일 땐 탭 바가 홈 인디케이터 아래까지 깔리도록 아래 여백은 탭 바가 직접 챙긴다.
    <SafeAreaView style={[styles.root, darkScreen && styles.rootDark]} edges={landscape ? ['top', 'bottom', 'left', 'right'] : ['top', 'left', 'right']}>
      <StatusBar barStyle={darkScreen ? 'light-content' : 'dark-content'} />
      {landscape ? (
        // 가로: 탭 없이 왼쪽 뽀모도로, 오른쪽 할 일
        <View style={styles.split}>
          <View style={{ flex: 1 }}>{renderTimerLandscape()}</View>
          {tasksHidden ? (
            <Animated.View style={styles.handleArea} {...showPan.panHandlers}>
              <View style={[styles.handle, { backgroundColor: accent }]} />
            </Animated.View>
          ) : (
            <>
              <View style={[styles.splitDivider, darkMode && styles.dividerDark]} />
              {/* 할 일 글자 위에서 밀어도 되도록 네이티브 가로 스크롤로 민다: [빈 칸][할 일] 중 할 일에서 시작 */}
              <View style={[styles.tasksPane, darkMode && styles.rootDark]} onLayout={(e) => setPaneWidth(e.nativeEvent.layout.width)}>
                {paneWidth > 0 ? (
                  <ScrollView
                    ref={hideScroll}
                    horizontal
                    pagingEnabled
                    onContentSizeChange={() => hideScroll.current?.scrollTo({ x: paneWidth, animated: false })}
                    bounces={false}
                    showsHorizontalScrollIndicator={false}
                    contentOffset={{ x: paneWidth, y: 0 }}
                    onMomentumScrollEnd={(e) => {
                      if (e.nativeEvent.contentOffset.x < paneWidth / 2) setHidden(true);
                    }}>
                    <View style={{ width: paneWidth }} />
                    <View style={{ width: paneWidth }}>{renderTasks()}</View>
                  </ScrollView>
                ) : null}
              </View>
            </>
          )}
        </View>
      ) : (
        <>
          <View style={{ flex: 1 }}>{tab === 'tasks' ? renderTasks() : renderTimer()}</View>
          <View style={[styles.tabBar, darkScreen && styles.tabBarDark, { paddingBottom: Math.max(insets.bottom, 8) }]}>
            {(['tasks', 'timer'] as Tab[]).map((t) => {
              const on = tab === t;
              const color = on ? accent : darkScreen ? '#636366' : '#A1A1A6';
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
                  {t === 'timer' && (session || paused) && !on ? (
                    <View style={[styles.tabDot, { backgroundColor: accent }]} />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </>
      )}
      {confetti > 0 ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <LottieView
            key={confetti}
            source={require('./assets/confetti.json')}
            autoPlay
            loop={false}
            resizeMode="cover"
            onAnimationFinish={() => setConfetti(0)}
            style={StyleSheet.absoluteFill}
          />
        </View>
      ) : null}
      <Modal visible={onboarding} animationType="fade" onRequestClose={() => setOnboarding(false)}>
        <Onboarding
          accent={accent}
          onDone={(dontShowAgain) => {
            setOnboarding(false);
            if (dontShowAgain) TaskBridge.setSetting('onboarded', '1').catch(() => {});
          }}
        />
      </Modal>
      <Modal visible={settingsOpen} transparent animationType="fade" onRequestClose={() => setSettingsOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setSettingsOpen(false)}>
          <Pressable style={[styles.sheet, darkMode && styles.sheetDark]} onPress={() => {}}>
            <Text style={[styles.sheetTitle, ink]}>설정</Text>
            <View style={styles.settingRow}>
              <Text style={[styles.settingLabel, ink]}>시스템 설정 따르기</Text>
              <Switch
                value={darkPref === 'system'}
                onValueChange={(on) => saveDarkPref(on ? 'system' : darkMode ? 'on' : 'off')}
                trackColor={{ true: accent, false: undefined }}
              />
            </View>
            <View style={[styles.settingRow, darkPref === 'system' && { opacity: 0.4 }]}>
              <Text style={[styles.settingLabel, ink]}>다크 모드</Text>
              <Switch
                value={darkMode}
                disabled={darkPref === 'system'}
                onValueChange={(on) => saveDarkPref(on ? 'on' : 'off')}
                trackColor={{ true: accent, false: undefined }}
              />
            </View>
            {/* 누를 수 있는 줄: 위에 구분선, 오른쪽 › 표시, 누르는 동안 살짝 어둡게 */}
            <View style={[styles.settingDivider, darkMode && styles.dividerDark]} />
            {pro ? (
              <View style={styles.settingRow}>
                <Text style={[styles.settingLabel, ink]}>할 일 6개</Text>
                <Text style={styles.settingValue}>사용 중</Text>
              </View>
            ) : (
              <Pressable
                style={({ pressed }) => [styles.settingRow, pressed && styles.pressed]}
                onPress={() => {
                  setSettingsOpen(false);
                  setPaywallOpen(true);
                }}>
                <Text style={[styles.settingLabel, { color: accent, fontWeight: '700' }]}>할 일 6개 잠금 해제하기</Text>
                <Text style={[styles.chevron, { color: accent }]}>›</Text>
              </Pressable>
            )}
            <Pressable
              style={({ pressed }) => [styles.settingRow, pressed && styles.pressed]}
              onPress={() => {
                setSettingsOpen(false);
                setOnboarding(true);
              }}>
              <Text style={[styles.settingLabel, ink]}>사용법 보기</Text>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
            {pro ? null : (
              <Pressable
                onPress={restorePro}
                disabled={buying}
                style={({ pressed }) => [styles.settingRow, pressed && styles.pressed]}>
                <Text style={[styles.settingLabel, ink]}>구매 복원</Text>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            )}
          </Pressable>
        </Pressable>
      </Modal>
      <Modal visible={paywallOpen} transparent animationType="fade" onRequestClose={() => setPaywallOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => !buying && setPaywallOpen(false)}>
          <Pressable style={[styles.sheet, darkMode && styles.sheetDark]} onPress={() => {}}>
            <Text style={[styles.sheetTitle, ink]}>할 일을 6개까지</Text>
            {[
              '하루에 할 일을 6개까지 적을 수 있어요',
              '잠금화면 위젯 "오늘 할 일 4~6"을 쓸 수 있어요',
              '한 번만 결제하면 계속 써요 (구독 아님)',
            ].map((line) => (
              <View key={line} style={styles.perk}>
                <Text style={[styles.perkCheck, { color: accent }]}>✓</Text>
                <Text style={[styles.perkText, ink]}>{line}</Text>
              </View>
            ))}
            <Pressable
              disabled={buying}
              onPress={buyPro}
              style={[styles.primary, styles.buyButton, { backgroundColor: accent }, buying && { opacity: 0.6 }]}>
              {buying ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.primaryText}>{price ? `${price}에 열기` : '열기'}</Text>
              )}
            </Pressable>
            <View style={styles.paywallLinks}>
              <Pressable hitSlop={8} disabled={buying} onPress={restorePro}>
                <Text style={styles.extendText}>구매 복원</Text>
              </Pressable>
              <Pressable hitSlop={8} disabled={buying} onPress={() => setPaywallOpen(false)}>
                <Text style={styles.extendText}>나중에</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFF' },
  // 아이패드처럼 넓은 화면에서는 가운데에 폰 폭 정도로만 그려서 늘어져 보이지 않게 한다.
  content: { padding: 20, paddingBottom: 60, width: '100%', maxWidth: 720, alignSelf: 'center' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  inkDark: { color: '#F2F2F7' },
  cardDark: { backgroundColor: '#1C1C1E', borderColor: '#2C2C2E' },
  borderDark: { borderTopColor: '#2C2C2E' },
  checkDark: { borderColor: '#48484A' },
  inputDoneDark: { color: '#636366' },
  dividerDark: { backgroundColor: '#2C2C2E' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 24, paddingBottom: 44 },
  sheetDark: { backgroundColor: '#1C1C1E' },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: '#1C1C1E', marginBottom: 18 },
  settingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 13 },
  settingLabel: { fontSize: 17, color: '#1C1C1E' },
  settingValue: { fontSize: 15, color: '#8E8E93' },
  chevron: { fontSize: 24, lineHeight: 24, color: '#8E8E93', fontWeight: '300' },
  pressed: { opacity: 0.5 },
  settingDivider: { height: StyleSheet.hairlineWidth, backgroundColor: '#E5E5EA', marginVertical: 8 },
  perk: { flexDirection: 'row', gap: 10, paddingVertical: 5 },
  perkCheck: { fontSize: 16, fontWeight: '800' },
  perkText: { flex: 1, fontSize: 16, color: '#1C1C1E' },
  buyButton: { flex: 0, marginTop: 20 },
  paywallLinks: { flexDirection: 'row', justifyContent: 'center', gap: 28, marginTop: 16 },
  dateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, marginBottom: 14 },
  date: { fontSize: 24, fontWeight: '800', color: '#1C1C1E' },
  todayLink: { fontSize: 15, fontWeight: '700' },
  card: { backgroundColor: '#FFF', borderRadius: 18, paddingHorizontal: 16, borderWidth: 1, borderColor: '#EDEDF0' },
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
  checkMark: { color: '#FFF', fontWeight: '800', fontSize: 15 },
  input: { flex: 1, fontSize: 17, color: '#1C1C1E', paddingVertical: 2 },
  inputDone: { color: '#AEAEB2', textDecorationLine: 'line-through' },
  inputPlain: { textDecorationLine: 'none' },
  addText: { fontSize: 15, fontWeight: '600', paddingLeft: 38 },
  plant: { marginTop: 14, borderRadius: 14, height: 52, alignItems: 'center', justifyContent: 'center' },
  plantText: { fontSize: 17, lineHeight: 22, fontWeight: '800', color: '#FFF' },
  block: { marginTop: 32 },
  timerLandscape: { flex: 1, flexDirection: 'row', paddingLeft: 16 },
  roundColumn: { gap: 18, alignItems: 'center', justifyContent: 'center' },
  round: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  roundGhost: { backgroundColor: '#F2F2F7' },
  roundText: { fontSize: 17, fontWeight: '800', color: '#3A3A3C' },
  timerPane: { flex: 1, paddingBottom: 20 },
  tasksPane: { flex: 1, backgroundColor: '#FFF' },
  rootDark: { backgroundColor: '#000' },
  tabBarDark: { backgroundColor: '#000', borderTopColor: '#1C1C1E' },
  ghostDark: { backgroundColor: '#1C1C1E' },
  textOnDark: { color: '#FFF' },
  split: { flex: 1, flexDirection: 'row' },
  splitDivider: { width: StyleSheet.hairlineWidth, backgroundColor: '#E5E5EA', marginVertical: 20 },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E5EA',
    backgroundColor: '#FFF',
    paddingTop: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', gap: 2, paddingBottom: 4 },
  tabText: { fontSize: 11, fontWeight: '600' },
  tabDot: { position: 'absolute', top: 0, right: '38%', width: 7, height: 7, borderRadius: 4, },
  extendRow: { flexDirection: 'row', justifyContent: 'center', gap: 20, marginTop: 12 },
  extendText: { fontSize: 14, color: '#8E8E93', textDecorationLine: 'underline' },
  handleArea: { width: 28, alignItems: 'center', justifyContent: 'center' },
  handle: { width: 5, height: 56, borderRadius: 3, opacity: 0.5 },
  buttonRow: { flexDirection: 'row', gap: 10, marginTop: 16, marginHorizontal: 20 },
  primary: { flex: 1, borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  primaryText: { color: '#FFF', fontSize: 17, fontWeight: '700' },
  secondary: { flex: 1, backgroundColor: '#F2F2F7', borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  secondaryText: { color: '#1C1C1E', fontSize: 17, fontWeight: '700' },
});
