import { memo, useRef } from 'react';
import { Animated, StyleSheet, Text, View, type HostInstance } from 'react-native';
import type { Employee, Skill } from '../engine/project';
import { Ring } from './Ring';
import { useFrameValue, type ProjectRunner } from './runner';
import { TaskSquare } from './TaskTile';
import { COLORS, SKILL_COLOR, SKILL_INK } from './theme';

interface Props {
  runner: ProjectRunner;
  employee: Employee;
  /** لون المهمة اللي يشتغل عليها الحين (أو null). */
  workingOn: Skill | null;
  width: number;
  shake: Animated.Value;
  onView(id: number, view: HostInstance | null): void;
}

const CIRCLE = 64;
const RING = 84;
const RING_STROKE = 6;

/** حلقة الشغل: تتعبى وهو يشتغل. */
function WorkRing({ runner, id, color }: { runner: ProjectRunner; id: number; color: string }) {
  const f = useFrameValue(runner, (r) => {
    const e = r.project.employees[id];
    if (e.taskId === null || e.workNeeded === 0) return 0;
    return Math.min(1, (e.workDone + r.alpha) / e.workNeeded);
  });
  return <Ring size={RING} stroke={RING_STROKE} fraction={f} color={color} track={COLORS.track} />;
}

function DeskBase({ runner, employee, workingOn, width, shake, onView }: Props) {
  const viewRef = useRef<HostInstance>(null);
  const color = SKILL_COLOR[employee.skill];
  return (
    <Animated.View
      ref={viewRef}
      testID={`desk-${employee.id}`}
      accessibilityLabel={`${employee.name}، ${employee.skill === 'code' ? 'مبرمج' : 'رسّام'}`}
      aria-busy={workingOn !== null}
      onLayout={() => onView(employee.id, viewRef.current)}
      style={[styles.desk, { width, transform: [{ translateX: shake }] }]}
    >
      <View style={styles.ringWrap}>
        <View style={[StyleSheet.absoluteFill, styles.center, { pointerEvents: 'none' }]}>
          <WorkRing runner={runner} id={employee.id} color={COLORS.ink} />
        </View>
        <View style={[styles.circle, { backgroundColor: color }]}>
          {workingOn ? (
            <TaskSquare skill={workingOn} size={28} />
          ) : (
            <View style={[styles.idleDot, { borderColor: SKILL_INK[employee.skill] }]} />
          )}
        </View>
      </View>
      <Text style={styles.name} numberOfLines={1}>{employee.name}</Text>
      <Text style={styles.stars}>{'★'.repeat(employee.stars)}</Text>
    </Animated.View>
  );
}

export const Desk = memo(DeskBase);

const styles = StyleSheet.create({
  desk: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
    minHeight: 150,
  },
  ringWrap: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  idleDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 3, opacity: 0.6 },
  name: { marginTop: 6, fontSize: 16, fontWeight: '700', color: COLORS.ink },
  stars: { fontSize: 16, color: COLORS.ink, letterSpacing: 2 },
});
