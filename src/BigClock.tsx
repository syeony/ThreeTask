import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, G, Text as SvgText } from 'react-native-svg';

/**
 * 아이폰 스탠바이 시계처럼 화면을 꽉 채우는 큰 숫자 타이머.
 * 숫자가 살짝 겹치고, 겹친 부분은 더 밝은 색으로 빛난다.
 */
export const BIG_PALETTES = {
  bigBlue: { a: '#0A62BE', b: '#55A6EE', overlap: '#5BCBFF', dot: '#E3E8F0' },
  bigTomato: { a: '#E5432E', b: '#FF8A3D', overlap: '#FFC857', dot: '#F4E9E4' },
} as const;
export type BigStyle = keyof typeof BIG_PALETTES;
export const BIG_BACKGROUND = '#000000';

const FONT = 'Nunito-Black';
// Nunito Black 숫자: 폭 0.6em(고정폭), 높이 0.716em
const ADVANCE = 0.6;
const DIGIT_H = 0.716;
/** 이웃한 숫자 중심 사이 거리. ADVANCE보다 작아서 겹친다. */
const STEP = 0.47;
/** 콜론 양옆 숫자 중심까지의 거리 */
const COLON_GAP = 0.37;

type Props = {
  variant: BigStyle;
  /** 'MM:SS' (분은 세 자리일 수도 있다) */
  text: string;
  width: number;
  height: number;
};

type Glyph = { ch: string; x: number; y: number };

export function BigClock({ variant, text, width, height }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const pal = BIG_PALETTES[variant];
  const [mm, ss = ''] = text.split(':');
  const rowWidth = (n: number) => (n - 1) * STEP + ADVANCE;

  // 세로로 긴 화면에선 분과 초를 위아래 두 줄로, 아니면 한 줄에 콜론을 끼워 놓는다.
  const stacked = height > width * 1.15;
  const glyphs: Glyph[] = [];
  const dots: { x: number; y1: number; y2: number }[] = [];
  let F: number;

  if (stacked) {
    const lineGap = 0.06;
    const wf = Math.max(rowWidth(mm.length), rowWidth(ss.length));
    F = Math.min((width * 0.9) / wf, (height * 0.86) / (DIGIT_H * 2 + lineGap));
    const top = (height - F * (DIGIT_H * 2 + lineGap)) / 2;
    [mm, ss].forEach((row, r) => {
      const baseline = top + F * (DIGIT_H * (r + 1) + lineGap * r);
      const start = width / 2 - (rowWidth(row.length) * F) / 2 + (ADVANCE / 2) * F;
      [...row].forEach((ch, i) => glyphs.push({ ch, x: start + i * STEP * F, y: baseline }));
    });
  } else {
    const wf = rowWidth(mm.length) + rowWidth(ss.length) - ADVANCE + COLON_GAP * 2;
    F = Math.min((width * 0.92) / wf, (height * 0.8) / DIGIT_H);
    const baseline = height / 2 + (DIGIT_H / 2) * F;
    let x = width / 2 - (wf * F) / 2 + (ADVANCE / 2) * F;
    [...mm].forEach((ch, i) => glyphs.push({ ch, x: x + i * STEP * F, y: baseline }));
    x += (mm.length - 1) * STEP * F + COLON_GAP * F;
    dots.push({ x, y1: baseline - DIGIT_H * F * 0.72, y2: baseline - DIGIT_H * F * 0.26 });
    x += COLON_GAP * F;
    [...ss].forEach((ch, i) => glyphs.push({ ch, x: x + i * STEP * F, y: baseline }));
  }

  const glyph = (g: Glyph, fill: string) => (
    <SvgText x={g.x} y={g.y} fontSize={F} fontFamily={FONT} fill={fill} textAnchor="middle">
      {g.ch}
    </SvgText>
  );
  // 같은 줄에서 바로 앞 숫자와 겹치는지
  const overlapsPrev = (i: number) => i > 0 && glyphs[i - 1].y === glyphs[i].y && glyphs[i].x - glyphs[i - 1].x < ADVANCE * F;

  return (
    <Svg width={width} height={height}>
      <Defs>
        {glyphs.map((g, i) => (
          <ClipPath key={i} id={`${uid}c${i}`}>
            {glyph(g, '#000')}
          </ClipPath>
        ))}
      </Defs>
      {glyphs.map((g, i) => (
        <G key={i}>
          {glyph(g, i % 2 === 0 ? pal.a : pal.b)}
          {overlapsPrev(i) ? <G clipPath={`url(#${uid}c${i - 1})`}>{glyph(g, pal.overlap)}</G> : null}
        </G>
      ))}
      {dots.map((d, i) => (
        <G key={`d${i}`}>
          <Circle cx={d.x} cy={d.y1} r={F * 0.075} fill={pal.dot} />
          <Circle cx={d.x} cy={d.y2} r={F * 0.075} fill={pal.dot} />
        </G>
      ))}
    </Svg>
  );
}
