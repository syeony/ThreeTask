import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, Path, Text as SvgText } from 'react-native-svg';

/** 사용자가 고를 수 있는 원형 타이머 디자인. */
export const TIMER_STYLES = ['ring', 'disk', 'tomato', 'ticks', 'sunset', 'water', 'bigBlue', 'bigTomato'] as const;
export type TimerStyle = (typeof TIMER_STYLES)[number];

export const TIMER_STYLE_NAMES: Record<TimerStyle, string> = {
  ring: '링',
  disk: '원판',
  tomato: '토마토',
  ticks: '눈금',
  sunset: '노을',
  water: '물',
  bigBlue: '큰 숫자 파랑',
  bigTomato: '큰 숫자 토마토',
};

/** 화면을 검정으로 꽉 채우는 큰 숫자 디자인인지 (BigClock이 그린다) */
export function isBigStyle(v: TimerStyle): v is 'bigBlue' | 'bigTomato' {
  return v === 'bigBlue' || v === 'bigTomato';
}

type Props = {
  variant: TimerStyle;
  /** 남은 비율 0~1 (1 = 막 시작) */
  progress: number;
  /** 가운데 글자. 비우면 숫자 없이 그림만 그린다. */
  label?: string;
  size: number;
  /** 링, 눈금 디자인의 포인트색 */
  accent?: string;
  /** 다크 모드(검정 배경)면 바깥 글자·눈금을 밝게 그린다 */
  dark?: boolean;
};

/** 기본 포인트색: 토마토 빨강 */
const ACCENT = '#F2553C';
const CX = 100;

/** 12시 방향에서 시계 방향으로 deg만큼 간 원 위의 점 */
function polar(r: number, deg: number, cy = CX) {
  const a = (deg * Math.PI) / 180;
  return { x: CX + r * Math.sin(a), y: cy - r * Math.cos(a) };
}

export function TimerDial({ variant, progress, label, size, accent = ACCENT, dark = false }: Props) {
  const ink = dark ? '#F2F2F7' : undefined;
  const p = Math.min(1, Math.max(0, progress));
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      {variant === 'ring' && <Ring p={p} label={label} accent={accent} ink={ink} />}
      {variant === 'disk' && <Disk p={p} label={label} ink={ink} />}
      {variant === 'tomato' && <Tomato p={p} label={label} />}
      {variant === 'ticks' && <Ticks p={p} label={label} accent={accent} />}
      {variant === 'sunset' && <Sunset p={p} label={label} />}
      {variant === 'water' && <Water p={p} label={label} clipId={`water${uid}`} />}
    </Svg>
  );
}

type Part = { p: number; label?: string; accent?: string; ink?: string };

function Label({ text, y, size, color }: { text?: string; y: number; size: number; color: string }) {
  if (!text) return null;
  return (
    <SvgText x={CX} y={y} fontSize={size} fontWeight="700" fill={color} textAnchor="middle">
      {text}
    </SvgText>
  );
}

/** 남은 만큼만 남는 원호 (12시에서 시작) */
function arc(r: number, p: number, cy = CX) {
  const c = 2 * Math.PI * r;
  return {
    strokeDasharray: `${c * p} ${c}`,
    rotation: -90,
    origin: `${CX}, ${cy}`,
  };
}

function Ring({ p, label, accent = ACCENT, ink = '#2B1A12' }: Part) {
  return (
    <>
      <Circle cx={CX} cy={CX} r={80} fill="none" stroke={accent} strokeOpacity={0.16} strokeWidth={12} />
      {p > 0 && (
        <Circle cx={CX} cy={CX} r={80} fill="none" stroke={accent} strokeWidth={12} strokeLinecap="round" {...arc(80, p)} />
      )}
      <Label text={label} y={114} size={38} color={ink} />
    </>
  );
}

function Disk({ p, label, ink = '#2B2B2B' }: Part) {
  const r = 78;
  const end = polar(r, 360 * p);
  return (
    <>
      <G stroke={ink} strokeWidth={3} strokeLinecap="round">
        <Line x1={100} y1={4} x2={100} y2={14} />
        <Line x1={196} y1={100} x2={186} y2={100} />
        <Line x1={100} y1={196} x2={100} y2={186} />
        <Line x1={4} y1={100} x2={14} y2={100} />
      </G>
      <Circle cx={CX} cy={CX} r={84} fill="#F4F4F2" />
      {p >= 0.999 ? (
        <Circle cx={CX} cy={CX} r={r} fill="#E5484D" />
      ) : p > 0 ? (
        <Path d={`M100 100 L100 ${100 - r} A${r} ${r} 0 ${p > 0.5 ? 1 : 0} 1 ${end.x} ${end.y} Z`} fill="#E5484D" />
      ) : null}
      <Circle cx={CX} cy={CX} r={9} fill="#FFFFFF" stroke="#D0D0CC" />
      {/* 원판은 숫자 없이 면적으로 보여준다. 끝났을 때만 글자를 띄운다. */}
      {p === 0 ? <Label text={label} y={112} size={34} color="#2B2B2B" /> : null}
    </>
  );
}

function Tomato({ p, label }: Part) {
  return (
    <>
      <Ellipse cx={100} cy={112} rx={86} ry={80} fill="#F2553C" />
      <Path
        d="M100 40 C91 22 72 22 65 29 C81 31 88 38 95 42 C81 40 70 47 65 54 C81 49 93 49 100 47 C107 49 119 49 135 54 C130 47 119 40 105 42 C112 38 119 31 135 29 C128 22 109 22 100 40 Z"
        fill="#3E9B4F"
      />
      <Circle cx={CX} cy={114} r={54} fill="none" stroke="#FFFFFF" strokeOpacity={0.3} strokeWidth={8} />
      {p > 0 && (
        <Circle cx={CX} cy={114} r={54} fill="none" stroke="#FFFFFF" strokeWidth={8} strokeLinecap="round" {...arc(54, p, 114)} />
      )}
      <Label text={label} y={124} size={28} color="#FFFFFF" />
    </>
  );
}

function Ticks({ p, label, accent = ACCENT }: Part) {
  const lit = Math.ceil(60 * p);
  return (
    <>
      <Circle cx={CX} cy={CX} r={99} fill="#121212" />
      {Array.from({ length: 60 }, (_, i) => {
        const major = i % 5 === 0;
        const a = polar(major ? 70 : 75, i * 6);
        const b = polar(88, i * 6);
        return (
          <Line
            key={i}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={i < lit ? accent : '#333333'}
            strokeWidth={major ? 3.5 : 2}
            strokeLinecap="round"
          />
        );
      })}
      <Label text={label} y={112} size={34} color="#FFFFFF" />
    </>
  );
}

function Sunset({ p, label }: Part) {
  // 시작하면 해가 왼쪽 지평선에서 떠서, 끝날 때 오른쪽으로 진다.
  const elapsed = 1 - p;
  const theta = Math.PI - Math.PI * elapsed;
  const sun = { x: 100 + 70 * Math.cos(theta), y: 128 - 70 * Math.sin(theta) };
  return (
    <>
      <Circle cx={CX} cy={CX} r={99} fill="#1E2140" />
      <Circle cx={150} cy={52} r={1.8} fill="#C9CBEA" />
      <Circle cx={166} cy={76} r={1.2} fill="#C9CBEA" />
      <Circle cx={128} cy={38} r={1.2} fill="#C9CBEA" />
      <Circle cx={60} cy={44} r={1.2} fill="#C9CBEA" />
      <Path d="M30 128 A70 70 0 0 1 170 128" fill="none" stroke="#3B3F6B" strokeWidth={2.5} strokeDasharray="4 6" />
      {elapsed > 0.005 && (
        <Path
          d={`M30 128 A70 70 0 0 1 ${sun.x} ${sun.y}`}
          fill="none"
          stroke="#FFB347"
          strokeWidth={4}
          strokeLinecap="round"
        />
      )}
      <Line x1={12} y1={128} x2={188} y2={128} stroke="#3B3F6B" strokeWidth={2} />
      <Circle cx={sun.x} cy={sun.y} r={13} fill="#FFB347" />
      <Label text={label} y={166} size={30} color="#FFFFFF" />
    </>
  );
}

function Water({ p, label, clipId }: Part & { clipId: string }) {
  const top = 30;
  const bottom = 170;
  const level = bottom - (bottom - top) * p;
  // 시간이 흐르면 물결이 옆으로 흘러간다.
  const shift = ((Date.now() / 40) % 60) - 60;
  const wave = (y: number, amp: number, dx: number) => {
    let d = `M${-60 + dx} ${y}`;
    for (let x = -60 + dx; x < 260; x += 60) d += ` q15 ${-amp} 30 0 t30 0`;
    return `${d} L260 220 L-60 220 Z`;
  };
  return (
    <>
      <Defs>
        <ClipPath id={clipId}>
          <Circle cx={CX} cy={CX} r={70} />
        </ClipPath>
      </Defs>
      <Circle cx={CX} cy={CX} r={84} fill="#EEF6FF" />
      <Circle cx={CX} cy={CX} r={70} fill="#FFFFFF" />
      <G clipPath={`url(#${clipId})`}>
        {p > 0 && <Path d={wave(level, 7, shift)} fill="#4C8DF6" />}
        {p > 0 && <Path d={wave(level + 6, 5, -shift - 30)} fill="#3A78E0" />}
      </G>
      <Circle cx={CX} cy={CX} r={76} fill="none" stroke="#BFD9F5" strokeWidth={5} />
      <Label text={label} y={112} size={34} color="#17366B" />
    </>
  );
}
