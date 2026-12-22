import { memo, useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View, type HostInstance } from 'react-native';
import { FEMALE_NAMES } from '../data/names';
import type { Skill } from '../engine/project';
import { SkillIcon, Stars } from './icons';
import { Ring } from './Ring';
import { useFrameValue, type ProjectRunner } from './runner';
import { TaskSquare } from './TaskTile';
import {
  COLORS, FONTS, HARD_SHADOW, LINE, SKILL_COLOR, SKILL_INK, SKILL_NAME, SKILL_TINT, USE_NATIVE_DRIVER, hardShadow,
} from './theme';

/** اللي يحتاجه المكتب من الموظف (Employee داخل المشروع، أو Member بين المشاريع). */
export interface Person {
  id: number;
  name: string;
  skill: Skill;
  stars: number;
}

interface Props {
  /** null = ما فيه مشروع شغّال (الاختيار). */
  runner: ProjectRunner | null;
  employee: Person;
  width: number;
  /** لون المهمة اللي يشتغل عليها الحين (أو null). */
  workingOn?: Skill | null;
  shake?: Animated.Value;
  /** نبضة القبول/التسليم (مقياس، 1 = عادي). */
  pop?: Animated.Value;
  /** موجة الإفلات الصحيح (0..1). */
  ripple?: Animated.Value;
  /** لون المهمة اللي تنسحب الحين (أو null). */
  dragSkill?: Skill | null;
  /** الإصبع فوق هذا المكتب. */
  hovered?: boolean;
  onView?(id: number, view: HostInstance | null): void;
}

/** مكتب ساكن: بدون حركات مشتركة مع شاشة الصناعة. */
const STILL = { zero: new Animated.Value(0), one: new Animated.Value(1) };

export const DESK_PAD_TOP = 10;
const CIRCLE = 64;
const CIRCLE_ICON = 34;
export const DESK_RING = 84;
const RING_STROKE = 6;

/** حلقة الشغل: تتعبى وهو يشتغل. */
function WorkRing({ runner, id }: { runner: ProjectRunner; id: number }) {
  const f = useFrameValue(runner, (r) => {
    const e = r.project.employees[id];
    if (e.taskId === null || e.workNeeded === 0) return 0;
    return Math.min(1, (e.workDone + r.alpha) / e.workNeeded);
  });
  return <Ring size={DESK_RING} stroke={RING_STROKE} fraction={f} color={COLORS.ink} track={COLORS.track} />;
}

export function isFemale(name: string): boolean {
  return FEMALE_NAMES.includes(name);
}

/** «خالد، مبرمج» أو «سلمى، مبرمجة» لقارئ الشاشة. */
export function personLabel({ name, skill }: Person): string {
  return `${name}، ${isFemale(name) ? SKILL_NAME[skill].personF : SKILL_NAME[skill].person}`;
}

/** دائرة الموظف: لون تخصصه وأيقونته. */
export function Avatar({ skill, lifted = false }: { skill: Skill; lifted?: boolean }) {
  return (
    <View style={[styles.circle, { backgroundColor: SKILL_COLOR[skill] }, lifted && styles.lifted]}>
      <SkillIcon skill={skill} size={CIRCLE_ICON} color={SKILL_INK[skill]} />
    </View>
  );
}

function DeskBase({
  runner, employee, width, workingOn = null, shake = STILL.zero, pop = STILL.one, ripple = STILL.zero, dragSkill = null, hovered = false, onView,
}: Props) {
  const viewRef = useRef<HostInstance>(null);
  const skill = employee.skill;
  const color = SKILL_COLOR[skill];
  const busy = workingOn !== null;
  // وقت السحب: المكتب الفاضي من نفس اللون «يرفع نفسه»
  const match = dragSkill !== null && !busy && dragSkill === skill;
  const lift = useRef(new Animated.Value(0)).current;
  const grow = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(lift, { toValue: match ? -6 : 0, speed: 30, bounciness: 8, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [lift, match]);
  useEffect(() => {
    Animated.spring(grow, { toValue: hovered && dragSkill !== null ? 1.06 : 1, speed: 40, bounciness: 6, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [grow, hovered, dragSkill]);

  const rippleScale = ripple.interpolate({ inputRange: [0, 1], outputRange: [1, 1.75] });
  const rippleOpacity = ripple.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 1, 0] });

  return (
    <Animated.View
      ref={viewRef}
      testID={`desk-${employee.id}`}
      accessibilityLabel={personLabel(employee)}
      aria-busy={busy}
      onLayout={() => onView?.(employee.id, viewRef.current)}
      style={[
        styles.desk,
        {
          width,
          backgroundColor: match ? SKILL_TINT[skill] : COLORS.card,
          boxShadow: hardShadow(match ? HARD_SHADOW + 4 : HARD_SHADOW),
          transform: [{ translateX: shake }, { translateY: lift }, { scale: grow }],
        },
      ]}
    >
      <View style={styles.ringWrap}>
        <View style={[StyleSheet.absoluteFill, styles.center, { pointerEvents: 'none' }]}>
          {runner ? (
            <WorkRing runner={runner} id={employee.id} />
          ) : (
            <Ring size={DESK_RING} stroke={RING_STROKE} fraction={0} color={COLORS.ink} track={COLORS.track} />
          )}
        </View>
        {/* موجة القبول: حلقة بلون التخصص بحد حبر تكبر وتختفي */}
        <Animated.View
          style={[styles.ripple, { borderColor: color, opacity: rippleOpacity, transform: [{ scale: rippleScale }] }]}
        >
          <View style={styles.rippleEdge} />
        </Animated.View>
        <Animated.View
          style={[
            styles.circle,
            {
              backgroundColor: color,
              opacity: dragSkill !== null && busy ? 0.4 : 1,
              transform: [{ scale: pop }],
            },
          ]}
        >
          {workingOn ? <TaskSquare skill={workingOn} size={30} /> : <SkillIcon skill={skill} size={CIRCLE_ICON} color={SKILL_INK[skill]} />}
        </Animated.View>
      </View>
      <Text style={styles.name} numberOfLines={1}>
        {employee.name}
      </Text>
      <Stars stars={employee.stars} size={13} />
    </Animated.View>
  );
}

export const Desk = memo(DeskBase);

/** مكتب فاضي: صاحبه في دورة، وبس اسمه ولافتة. */
export function AwayDesk({ person, width, ring = true }: { person: Person; width: number; ring?: boolean }) {
  return (
    <View testID={`away-${person.id}`} accessibilityLabel={`${personLabel(person)}، في دورة`} style={[styles.desk, styles.away, { width }]}>
      <View style={[styles.ringWrap, !ring && styles.noRing]}>
        <View style={styles.sign}>
          <Text style={styles.signText} numberOfLines={1}>
            في دورة
          </Text>
        </View>
      </View>
      <Text style={[styles.name, styles.awayName]} numberOfLines={1}>
        {person.name}
      </Text>
      <Stars stars={person.stars} size={13} />
    </View>
  );
}

/** مكتب في الدكّان (بدون حلقة شغل). empty = صاحبه تحت إصبعك. */
export function ShopDesk({ person, width, empty, tag }: { person: Person; width: number; empty: boolean; tag?: string }) {
  return (
    <View style={[styles.desk, styles.shopDesk, { width }]}>
      <View style={[styles.ringWrap, styles.noRing, { opacity: empty ? 0 : 1 }]}>
        <Avatar skill={person.skill} />
      </View>
      <Text style={styles.name} numberOfLines={1}>
        {person.name}
      </Text>
      <Stars stars={person.stars} size={13} />
      {tag !== undefined && (
        <View style={styles.tag}>
          <Text style={styles.tagText}>{tag}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  desk: {
    borderRadius: 18,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    paddingTop: DESK_PAD_TOP - LINE,
    paddingBottom: 10,
    alignItems: 'center',
  },
  shopDesk: { backgroundColor: COLORS.card, boxShadow: hardShadow() },
  away: { backgroundColor: 'transparent', borderStyle: 'dashed', borderColor: COLORS.inkSoft },
  ringWrap: { width: DESK_RING, height: DESK_RING, alignItems: 'center', justifyContent: 'center' },
  noRing: { height: CIRCLE },
  center: { alignItems: 'center', justifyContent: 'center' },
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ripple: {
    position: 'absolute',
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
    borderWidth: 5,
    pointerEvents: 'none',
  },
  rippleEdge: {
    position: 'absolute',
    top: -6.5,
    left: -6.5,
    right: -6.5,
    bottom: -6.5,
    borderRadius: CIRCLE,
    borderWidth: 1.5,
    borderColor: COLORS.ink,
  },
  lifted: { boxShadow: '0px 12px 0px rgba(20, 48, 42, 0.28)' },
  sign: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: COLORS.ink,
    transform: [{ rotate: '-5deg' }],
  },
  signText: { fontFamily: FONTS.text, fontSize: 14, lineHeight: 20, color: COLORS.card },
  awayName: { color: COLORS.inkSoft },
  tag: {
    position: 'absolute',
    top: -12,
    paddingHorizontal: 7,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.brand,
  },
  tagText: { fontFamily: FONTS.text, fontSize: 12, lineHeight: 18, color: COLORS.onBrand },
  name: { marginTop: 2, fontFamily: FONTS.text, fontSize: 15, lineHeight: 22, color: COLORS.ink, maxWidth: '92%' },
});
