import { memo, useRef } from 'react';
import { PanResponder, StyleSheet, View, type HostInstance } from 'react-native';
import type { Skill } from '../engine/project';
import { SkillIcon } from './icons';
import { COLORS, HARD_SHADOW, LINE, SKILL_COLOR, SKILL_INK, SKILL_NAME, hardShadow } from './theme';

/** أيقونة التخصص بلون يبان فوق لون المربع. */
export function TaskIcon({ skill, size }: { skill: Skill; size: number }) {
  return <SkillIcon skill={skill} size={size * 0.58} color={SKILL_INK[skill]} />;
}

/**
 * مربع المهمة: قطعة بلاستيك ملوّنة بحد حبر وظل صلب تحتها.
 * lifted = مرفوعة بالإصبع (ظل أبعد وأخف).
 */
export function TaskSquare({ skill, size, lifted = false }: { skill: Skill; size: number; lifted?: boolean }) {
  const big = size >= 40;
  const shadow = lifted ? '0px 12px 0px rgba(20, 48, 42, 0.28)' : hardShadow(big ? HARD_SHADOW : 2);
  return (
    <View
      style={[
        styles.square,
        {
          width: size,
          height: size,
          borderRadius: size * 0.22,
          borderWidth: big ? LINE : 2,
          backgroundColor: SKILL_COLOR[skill],
          boxShadow: shadow,
        },
      ]}
    >
      <TaskIcon skill={skill} size={size} />
    </View>
  );
}

export interface DragHandlers {
  onGrab(taskId: number, view: HostInstance | null): void;
  /** dx,dy = الإزاحة من نقطة البداية. x,y = مكان الإصبع في النافذة. */
  onMove(dx: number, dy: number, x: number, y: number): void;
  /** x,y = مكان الإصبع في النافذة. moved = هل تحرك فعلاً. */
  onDrop(taskId: number, x: number, y: number, moved: boolean): void;
}

interface Props extends DragHandlers {
  taskId: number;
  skill: Skill;
  size: number;
  /** مخفي وهو ينسحب (الشبح هو اللي يتحرك). */
  hidden: boolean;
  /** خلص الوقت وما انعطت: باهتة. */
  dim?: boolean;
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
      onPanResponderMove: (_e, g) => latest.current.onMove(g.dx, g.dy, g.moveX, g.moveY),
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
      accessibilityLabel={`مهمة ${SKILL_NAME[props.skill].task}`}
      onLayout={() => props.onLayoutView?.(props.taskId, viewRef.current)}
      style={{ opacity: props.hidden ? 0 : props.dim ? 0.35 : 1 }}
      {...responder.panHandlers}
    >
      <TaskSquare skill={props.skill} size={props.size} />
    </View>
  );
}

export const TaskTile = memo(TaskTileBase);

const styles = StyleSheet.create({
  square: { alignItems: 'center', justifyContent: 'center', borderColor: COLORS.ink },
});
