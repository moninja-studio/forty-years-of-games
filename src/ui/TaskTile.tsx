import { memo, useRef } from 'react';
import { PanResponder, StyleSheet, Text, View, type HostInstance } from 'react-native';
import type { Skill } from '../engine/project';
import { SKILL_COLOR, SKILL_INK } from './theme';

/** أيقونة بسيطة للتخصص (الفنان يبدّلها). */
export function TaskIcon({ skill, size }: { skill: Skill; size: number }) {
  const ink = SKILL_INK[skill];
  if (skill === 'code') {
    return <Text style={[styles.codeIcon, { color: ink, fontSize: size * 0.34 }]}>{'</>'}</Text>;
  }
  const d = size * 0.42;
  return (
    <View style={{ width: d, height: d, borderRadius: d / 2, borderWidth: Math.max(2, size * 0.07), borderColor: ink, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: d * 0.3, height: d * 0.3, borderRadius: d, backgroundColor: ink }} />
    </View>
  );
}

/** مربع المهمة: شكله بس، بدون سحب (للشبح واليد والمكاتب). */
export function TaskSquare({ skill, size }: { skill: Skill; size: number }) {
  return (
    <View style={[styles.square, { width: size, height: size, borderRadius: size * 0.18, backgroundColor: SKILL_COLOR[skill] }]}>
      <TaskIcon skill={skill} size={size} />
    </View>
  );
}

export interface DragHandlers {
  onGrab(taskId: number, view: HostInstance | null): void;
  onMove(dx: number, dy: number): void;
  /** x,y = مكان الإصبع في النافذة. moved = هل تحرك فعلاً. */
  onDrop(taskId: number, x: number, y: number, moved: boolean): void;
}

interface Props extends DragHandlers {
  taskId: number;
  skill: Skill;
  size: number;
  /** مخفي وهو ينسحب (الشبح هو اللي يتحرك). */
  hidden: boolean;
  onLayoutView?(taskId: number, view: HostInstance | null): void;
}

function TaskTileBase(props: Props) {
  const latest = useRef(props);
  latest.current = props;
  const viewRef = useRef<HostInstance>(null);

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: () => latest.current.onGrab(latest.current.taskId, viewRef.current),
      onPanResponderMove: (_e, g) => latest.current.onMove(g.dx, g.dy),
      onPanResponderRelease: (_e, g) => {
        const moved = Math.abs(g.dx) + Math.abs(g.dy) > 4;
        latest.current.onDrop(latest.current.taskId, g.moveX, g.moveY, moved);
      },
      onPanResponderTerminate: () => latest.current.onDrop(latest.current.taskId, 0, 0, false),
    }),
  ).current;

  return (
    <View
      ref={viewRef}
      testID={`task-${props.taskId}`}
      accessibilityLabel={props.skill === 'code' ? 'مهمة برمجة' : 'مهمة رسم'}
      onLayout={() => props.onLayoutView?.(props.taskId, viewRef.current)}
      style={{ opacity: props.hidden ? 0 : 1 }}
      {...responder.panHandlers}
    >
      <TaskSquare skill={props.skill} size={props.size} />
    </View>
  );
}

export const TaskTile = memo(TaskTileBase);

const styles = StyleSheet.create({
  square: { alignItems: 'center', justifyContent: 'center' },
  codeIcon: { fontWeight: '800', writingDirection: 'ltr' },
});
