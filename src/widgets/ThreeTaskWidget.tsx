import { Button, HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  buttonStyle,
  containerBackground,
  font,
  foregroundStyle,
  lineLimit,
  strikethrough,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

export type WidgetTask = { id: string; title: string; done: boolean };

export type ThreeTaskWidgetProps = {
  /** 'YYYY-MM-DD' — 위젯에 표시 중인 할 일이 어느 날짜 것인지 */
  day: string;
  tasks: WidgetTask[];
};

// 'widget' 함수 안에서는 모듈 상단의 값(상수 포함)을 참조할 수 없다.
// 위젯 프로세스에서 따로 번들되어 실행되기 때문에, 필요한 값은 모두 함수 안에 둔다.
const ThreeTaskWidget = (props: ThreeTaskWidgetProps, env: WidgetEnvironment) => {
  'widget';

  // 앱을 한 번도 열지 않았으면 props가 비어 있을 수 있다.
  const tasks = (props?.tasks ?? []).filter((t) => t.title.trim().length > 0);
  const doneCount = tasks.filter((t) => t.done).length;
  const compact = env.widgetFamily === 'systemSmall';

  // 잠금화면 위젯 (시계 아래 직사각형 칸). 3줄이 딱 들어간다.
  if (env.widgetFamily === 'accessoryRectangular') {
    if (tasks.length === 0) {
      return (
        <VStack alignment="leading" modifiers={[containerBackground('clear', 'widget'), widgetURL('threetask://')]}>
          <Text modifiers={[font({ textStyle: 'headline' })]}>퇴근 후 3가지</Text>
          <Text modifiers={[font({ textStyle: 'caption' })]}>탭해서 할 일 정하기</Text>
        </VStack>
      );
    }
    return (
      <VStack alignment="leading" spacing={1} modifiers={[containerBackground('clear', 'widget')]}>
        {tasks.map((task) => (
          <Button
            key={task.id}
            target={`toggle-${task.id}`}
            modifiers={[buttonStyle('plain')]}
            onPress={() => ({
              ...props,
              tasks: props.tasks.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)),
            })}>
            <HStack spacing={4}>
              <Image systemName={task.done ? 'checkmark.circle.fill' : 'circle'} size={13} />
              <Text
                modifiers={[
                  font({ size: 14, weight: task.done ? 'regular' : 'semibold' }),
                  lineLimit(1),
                  strikethrough({ isActive: task.done, pattern: 'solid' }),
                  foregroundStyle(
                    task.done
                      ? { type: 'hierarchical', style: 'secondary' }
                      : { type: 'hierarchical', style: 'primary' }
                  ),
                ]}>
                {task.title}
              </Text>
              <Spacer />
            </HStack>
          </Button>
        ))}
      </VStack>
    );
  }

  if (tasks.length === 0) {
    return (
      <VStack
        spacing={6}
        modifiers={[
          containerBackground('systemBackground', 'widget'),
          widgetURL('threetask://'),
        ]}>
        <Image systemName="checklist" size={24} color="#FF7A45" />
        <Text modifiers={[font({ textStyle: 'headline' })]}>퇴근 후 3가지</Text>
        <Text
          modifiers={[
            font({ textStyle: 'caption' }),
            foregroundStyle({ type: 'hierarchical', style: 'secondary' }),
          ]}>
          탭해서 오늘 할 일을 정해요
        </Text>
      </VStack>
    );
  }

  return (
    <VStack
      alignment="leading"
      spacing={compact ? 6 : 8}
      modifiers={[containerBackground('systemBackground', 'widget')]}>
      <HStack>
        <Text modifiers={[font({ textStyle: 'caption', weight: 'bold' }), foregroundStyle('#FF7A45')]}>
          {doneCount === tasks.length ? '오늘 끝! 🎉' : '퇴근 후 3가지'}
        </Text>
        <Spacer />
        <Text
          modifiers={[
            font({ textStyle: 'caption' }),
            foregroundStyle({ type: 'hierarchical', style: 'secondary' }),
          ]}>
          {`${doneCount}/${tasks.length}`}
        </Text>
      </HStack>

      {tasks.map((task) => (
        <Button
          key={task.id}
          target={`toggle-${task.id}`}
          modifiers={[buttonStyle('plain')]}
          // 반환한 값이 위젯의 새 props가 된다. 앱을 열지 않고 위젯 안에서 처리된다.
          onPress={() => ({
            ...props,
            tasks: props.tasks.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)),
          })}>
          <HStack spacing={8}>
            <Image
              systemName={task.done ? 'checkmark.circle.fill' : 'circle'}
              size={compact ? 18 : 20}
              color={task.done ? '#FF7A45' : '#A0A0A8'}
            />
            <Text
              modifiers={[
                font({ textStyle: compact ? 'footnote' : 'subheadline', weight: 'medium' }),
                lineLimit(1),
                strikethrough({ isActive: task.done, pattern: 'solid' }),
                foregroundStyle(
                  task.done
                    ? { type: 'hierarchical', style: 'tertiary' }
                    : { type: 'hierarchical', style: 'primary' }
                ),
              ]}>
              {task.title}
            </Text>
            <Spacer />
          </HStack>
        </Button>
      ))}
      <Spacer />
    </VStack>
  );
};

export default createWidget<ThreeTaskWidgetProps>('ThreeTaskWidget', ThreeTaskWidget);
