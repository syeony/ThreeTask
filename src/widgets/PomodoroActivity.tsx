import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { font, foregroundStyle, frame, monospacedDigit, padding } from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity } from 'expo-widgets';

export type PomodoroActivityProps = {
  phase: 'focus' | 'break';
  /** 지금 집중하고 있는 할 일 제목 (없으면 빈 문자열) */
  taskTitle: string;
  /** epoch ms */
  startAt: number;
  /** epoch ms */
  endAt: number;
};

const PomodoroActivity = (props: PomodoroActivityProps) => {
  'widget';

  const range = { lower: new Date(props.startAt), upper: new Date(props.endAt) };
  const accent = props.phase === 'focus' ? '#FF7A45' : '#34C759';
  const title = props.phase === 'focus' ? '집중 중' : '쉬는 중';

  const timer = (size: number) => (
    <Text
      timerInterval={range}
      countsDown
      modifiers={[font({ size, weight: 'semibold', design: 'rounded' }), monospacedDigit(), foregroundStyle(accent)]}
    />
  );

  return {
    banner: (
      <HStack spacing={12} modifiers={[padding({ all: 16 })]}>
        <Image systemName={props.phase === 'focus' ? 'flame.fill' : 'cup.and.saucer.fill'} size={28} color={accent} />
        <VStack alignment="leading" spacing={2}>
          <Text modifiers={[font({ textStyle: 'headline' })]}>{title}</Text>
          {props.taskTitle ? (
            <Text modifiers={[font({ textStyle: 'caption' }), foregroundStyle({ type: 'hierarchical', style: 'secondary' })]}>
              {props.taskTitle}
            </Text>
          ) : null}
        </VStack>
        <Spacer />
        {timer(34)}
      </HStack>
    ),
    compactLeading: <Image systemName="timer" color={accent} />,
    compactTrailing: (
      <Text
        timerInterval={range}
        countsDown
        modifiers={[monospacedDigit(), frame({ maxWidth: 52 }), foregroundStyle(accent)]}
      />
    ),
    minimal: <Image systemName="timer" color={accent} />,
    expandedLeading: (
      <HStack spacing={6}>
        <Image systemName="timer" color={accent} />
        <Text modifiers={[font({ textStyle: 'headline' })]}>{title}</Text>
      </HStack>
    ),
    expandedTrailing: timer(22),
    expandedBottom: props.taskTitle ? (
      <Text modifiers={[font({ textStyle: 'subheadline' }), foregroundStyle({ type: 'hierarchical', style: 'secondary' })]}>
        {props.taskTitle}
      </Text>
    ) : (
      <Text> </Text>
    ),
  };
};

export default createLiveActivity<PomodoroActivityProps>('PomodoroActivity', PomodoroActivity);
