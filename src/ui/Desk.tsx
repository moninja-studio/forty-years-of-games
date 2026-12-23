import { memo, useEffect, useRef, type ReactNode } from 'react';
import { Animated, StyleSheet, Text, View, type HostInstance } from 'react-native';
import type { Skill } from '../engine/project';
import { LampIcon, SkillIcon, Stars, starStep } from './icons';
import { Avatar, DeskProp, Head } from './People';
import { Ring } from './Ring';
import { useFrameValue, type ProjectRunner } from './runner';
import { deskParts, HEAD_PEEK } from './stage';
import { TaskSquare } from './TaskTile';
import {
  COLORS, FONTS, HARD_SHADOW, LINE, SHOP, SKILL_COLOR, SKILL_INK, SKILL_NAME, SKILL_TINT, USE_NATIVE_DRIVER, hardShadow,
} from './theme';
import { isFemale } from './words';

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
  /** بطاقة قصيرة بدون راس (DeskGrid). */
  compact?: boolean;
  /** لون المهمة اللي يشتغل عليها الحين، أو لمبة (أو null). */
  workingOn?: Skill | 'lamp' | null;
  shake?: Animated.Value;
  /** نبضة القبول/التسليم (مقياس، 1 = عادي). */
  pop?: Animated.Value;
  /** موجة الإفلات الصحيح (0..1). */
  ripple?: Animated.Value;
  /** لون المهمة اللي تنسحب الحين (أو null). */
  dragSkill?: Skill | null;
  /** اللمبة تنسحب الحين: كل فاضي ياخذها. */
  lampDrag?: boolean;
  /** الإصبع فوق هذا المكتب. */
  hovered?: boolean;
  onView?(id: number, view: HostInstance | null): void;
}

/** مكتب ساكن: بدون حركات مشتركة مع شاشة الصناعة. */
const STILL = { zero: new Animated.Value(0), one: new Animated.Value(1) };

const DESK_PAD_TOP = 10;
const COMPACT_PAD_TOP = 6;
/** من حافة المكتب لبداية الدائرة. */
export const deskPadTop = (compact: boolean) => (compact ? COMPACT_PAD_TOP : DESK_PAD_TOP);
const RING_STROKE = 6;
/** المهمة داخل دائرة الموظف: من نسبة الدائرة. */
export const heldSize = (circle: number) => Math.round(circle * 0.47);

const HEAD = 46;
/** الاسم والنجوم على واجهة المكتب. */
const FRONT_H = 2 + 2 + 22 + 13 + 8;
const COMPACT_FRONT_H = 2 + 1 + 15 + 10 + 3;
/** ارتفاع بطاقة المكتب بدون الراس. */
export const deskHeight = (inside: number, compact: boolean) => deskPadTop(compact) + inside + (compact ? COMPACT_FRONT_H : FRONT_H) + LINE;
/** ارتفاع المكتب بحلقة الشغل (الاختيار والصناعة)، من عرضه. */
export const workDeskHeight = (width: number, compact: boolean) => deskHeight(deskParts(width, compact).ring, compact);

/** حلقة الشغل: تتعبى وهو يشتغل. */
function WorkRing({ runner, id, size }: { runner: ProjectRunner; id: number; size: number }) {
  const f = useFrameValue(runner, (r) => {
    const e = r.project.employees[id];
    if (e.workNeeded === 0) return 0;
    return Math.min(1, (e.workDone + r.alpha) / e.workNeeded);
  });
  return <Ring size={size} stroke={RING_STROKE} fraction={f} color={COLORS.ink} track={COLORS.track} />;
}

/** «خالد، مبرمج» أو «سلمى، مبرمجة» لقارئ الشاشة. */
export function personLabel({ name, skill }: Person): string {
  return `${name}، ${isFemale(name) ? SKILL_NAME[skill].personF : SKILL_NAME[skill].person}`;
}

/** الراس والغرض ورا المكتب. الراس ينزل مع ضغطة القبول ويطلع مع نطة التسليم. */
function BehindDesk({ person, width, hop, head = 'here' }: { person: Person; width: number; hop: Animated.Value; head?: 'here' | 'hidden' | 'none' }) {
  const prop = Math.min(32, Math.round(width * 0.3));
  return (
    <>
      {/* المكتب الضيق (5 مكاتب) ما يتسع إلا للراس */}
      {width >= 80 && (
        <View style={[styles.prop, { left: Math.max(4, width * 0.04), top: -Math.round(prop * 0.72) }]}>
          <DeskProp skill={person.skill} size={prop} />
        </View>
      )}
      {head !== 'none' && (
        <Animated.View
          style={[
            styles.head,
            { opacity: head === 'hidden' ? 0 : 1, left: (width - HEAD) / 2, transform: [{ translateY: hop.interpolate({ inputRange: [0.8, 1, 1.12], outputRange: [9, 0, -9] }) }] },
          ]}
        >
          <Head name={person.name} size={HEAD} writer={person.skill === 'story'} />
        </Animated.View>
      )}
    </>
  );
}

/** واجهة المكتب: الاسم والنجوم. */
function DeskFront({ person, width, compact, dim = false, newStar }: { person: Person; width: number; compact: boolean; dim?: boolean; newStar?: Animated.Value }) {
  const size = compact ? 10 : 13;
  return (
    <View style={[styles.front, compact && styles.frontCompact]}>
      <Text style={[styles.name, { fontSize: deskParts(width).name }, compact && styles.nameCompact, dim && styles.nameDim]} numberOfLines={1}>
        {person.name}
      </Text>
      <View>
        <Stars stars={newStar ? person.stars - 1 : person.stars} size={size} />
        {newStar && (
          // النجمة الجديدة لحالها عشان تنط لما توصل
          <Animated.View
            style={{
              position: 'absolute',
              top: 0,
              right: (person.stars - 1) * starStep(size),
              opacity: newStar.interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 1, 1] }),
              transform: [
                { scale: newStar.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0.2, 2.6, 1] }) },
                { rotate: newStar.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '0deg'] }) },
              ],
            }}
          >
            <Stars stars={1} max={1} size={size} />
          </Animated.View>
        )}
      </View>
    </View>
  );
}

function DeskBase({
  runner, employee, width, compact = false, workingOn = null, shake = STILL.zero, pop = STILL.one, ripple = STILL.zero, dragSkill = null, lampDrag = false, hovered = false, onView,
}: Props) {
  const viewRef = useRef<HostInstance>(null);
  const { ring, circle } = deskParts(width, compact);
  const skill = employee.skill;
  const color = SKILL_COLOR[skill];
  const busy = workingOn !== null;
  // وقت السحب: المكتب الفاضي من نفس اللون «يرفع نفسه»
  const dragging = dragSkill !== null || lampDrag;
  const match = !busy && (lampDrag || dragSkill === skill);
  const lift = useRef(new Animated.Value(0)).current;
  const grow = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(lift, { toValue: match ? -6 : 0, speed: 30, bounciness: 8, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [lift, match]);
  useEffect(() => {
    Animated.spring(grow, { toValue: hovered && dragging ? 1.06 : 1, speed: 40, bounciness: 6, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [grow, hovered, dragging]);

  const rippleScale = ripple.interpolate({ inputRange: [0, 1], outputRange: [1, 1.75] });
  const rippleOpacity = ripple.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 1, 0] });

  return (
    <Animated.View
      ref={viewRef}
      testID={`desk-${employee.id}`}
      accessibilityLabel={personLabel(employee)}
      aria-busy={busy}
      onLayout={() => onView?.(employee.id, viewRef.current)}
      style={{ width, transform: [{ translateX: shake }, { translateY: lift }, { scale: grow }] }}
    >
      {!compact && <BehindDesk person={employee} width={width} hop={pop} />}
      <View
        style={[
          styles.desk,
          compact && styles.deskCompact,
          { backgroundColor: !match ? COLORS.card : lampDrag ? COLORS.glow : SKILL_TINT[skill], boxShadow: hardShadow(match ? HARD_SHADOW + 4 : HARD_SHADOW) },
        ]}
      >
        <View style={[styles.ringWrap, { width: ring, height: ring }]}>
          <View style={[StyleSheet.absoluteFill, styles.center, { pointerEvents: 'none' }]}>
            {runner ? (
              <WorkRing runner={runner} id={employee.id} size={ring} />
            ) : (
              <Ring size={ring} stroke={RING_STROKE} fraction={0} color={COLORS.ink} track={COLORS.track} />
            )}
          </View>
          {/* موجة القبول: حلقة بلون التخصص بحد حبر تكبر وتختفي */}
          <Animated.View
            style={[styles.ripple, { width: circle, height: circle, borderRadius: circle / 2, borderColor: color, opacity: rippleOpacity, transform: [{ scale: rippleScale }] }]}
          >
            <View style={styles.rippleEdge} />
          </Animated.View>
          <Animated.View
            style={[
              styles.circle,
              {
                width: circle,
                height: circle,
                borderRadius: circle / 2,
                backgroundColor: color,
                opacity: dragging && busy ? 0.4 : 1,
                transform: [{ scale: pop }],
              },
            ]}
          >
            {workingOn === 'lamp' ? (
              // نفس قرص اللمبة، ولون تخصصه يبقى حوله
              <View style={[styles.research, { width: circle * 0.76, height: circle * 0.76, borderRadius: circle }]}>
                <LampIcon size={circle * 0.54} />
              </View>
            ) : workingOn ? <TaskSquare skill={workingOn} size={heldSize(circle)} /> : <SkillIcon skill={skill} size={circle * 0.53} color={SKILL_INK[skill]} />}
          </Animated.View>
        </View>
        <DeskFront person={employee} width={width} compact={compact} />
      </View>
    </Animated.View>
  );
}

export const Desk = memo(DeskBase);

/** مكتب فاضي: صاحبه في دورة. مكانه محفوظ باسمه، وعليه لافتة. inside = ارتفاع مكان الدائرة. */
export function AwayDesk({ person, width, compact = false, inside = deskParts(width, compact).ring }: { person: Person; width: number; compact?: boolean; inside?: number }) {
  const narrow = width < 80;
  return (
    <View testID={`away-${person.id}`} accessibilityLabel={`${personLabel(person)}، في دورة`} style={{ width }}>
      {!compact && <BehindDesk person={person} width={width} hop={STILL.one} head="none" />}
      <View style={[styles.desk, compact && styles.deskCompact, styles.away]}>
        <View style={[styles.inside, { height: inside }]}>
          <View style={[styles.sign, narrow && styles.signNarrow]}>
            <Text style={[styles.signText, narrow && styles.signTextNarrow]} numberOfLines={1}>
              في دورة
            </Text>
          </View>
        </View>
        <DeskFront person={person} width={width} compact={compact} dim />
      </View>
    </View>
  );
}

/**
 * مكتب ما له صاحب. target = وأنت شايل مرشّح: «هنا». warn = آخر مكتب وفيه تخصص ناقص: أيقونته مكان الزائد،
 * والمكتب بنفس شكل اللي يقبل (التحذير ما يمنع، GDD 3أ).
 */
export function EmptyDesk({ desk, width, compact = false, inside = deskParts(width, compact).ring, target = false, hovered = false, warn = null }: {
  desk: number;
  width: number;
  compact?: boolean;
  inside?: number;
  target?: boolean;
  hovered?: boolean;
  warn?: Skill | null;
}) {
  const spot = Math.min(inside, width - 14);
  return (
    <View testID={`empty-desk-${desk}`} accessibilityLabel="مكتب فاضي" style={{ width }}>
      <View style={[styles.desk, compact && styles.deskCompact, styles.away, target && styles.target, hovered && styles.targetOver]}>
        <View style={[styles.inside, { height: inside }]}>
          <View style={[styles.spot, { width: spot, height: spot, borderRadius: spot / 2 }, target && styles.spotTarget]}>
            {warn ? (
              <View testID={`missing-${warn}`}>
                <TaskSquare skill={warn} size={Math.round(spot * 0.6)} />
              </View>
            ) : (
              <Text style={[styles.plus, { fontSize: spot * 0.6, lineHeight: spot * 0.84 }]}>+</Text>
            )}
          </View>
        </View>
        <View style={[styles.front, styles.emptyFront, compact && styles.emptyFrontCompact]}>
          <Text style={[styles.name, { fontSize: deskParts(width).name }, compact && styles.nameCompact]}>{target ? 'هنا' : 'فاضي'}</Text>
        </View>
      </View>
    </View>
  );
}

/** مكتب في الدكّان (بدون حلقة شغل). empty = صاحبه تحت إصبعك أو في الطريق. */
export function ShopDesk({ person, width, compact, circle, empty, hop = STILL.one, newStar, children }: {
  person: Person;
  width: number;
  compact: boolean;
  /** قطر دائرة الموظف (أصغر على الشاشة الصغيرة). */
  circle: number;
  empty: boolean;
  hop?: Animated.Value;
  newStar?: Animated.Value;
  /** لافتة فوق المكتب («رجع بنجمة»). */
  children?: ReactNode;
}) {
  return (
    <View style={{ width }}>
      {/*
        الموظف يختفي بالشفافية وما ينشال: الإصبع ماسك دائرته، ولو انشالت من الصفحة
        المتصفح يوقف يرسل حركة الإصبع ويضيع السحب.
      */}
      {!compact && <BehindDesk person={person} width={width} hop={hop} head={empty ? 'hidden' : 'here'} />}
      <View style={[styles.desk, compact && styles.deskCompact, styles.shopDesk]}>
        <View style={[styles.inside, { height: circle }]}>
          <Animated.View style={{ opacity: empty ? 0 : 1, transform: [{ scale: hop }] }}>
            <Avatar skill={person.skill} size={circle} />
          </Animated.View>
        </View>
        <DeskFront person={person} width={width} compact={compact} newStar={newStar} />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  desk: {
    borderRadius: 16,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    paddingTop: DESK_PAD_TOP - LINE,
    alignItems: 'center',
  },
  deskCompact: { borderRadius: 12, paddingTop: COMPACT_PAD_TOP - LINE },
  shopDesk: { backgroundColor: COLORS.card, boxShadow: hardShadow() },
  away: { backgroundColor: SHOP.tile, borderStyle: 'dashed', borderColor: COLORS.inkSoft },
  prop: { position: 'absolute' },
  head: { position: 'absolute', top: -HEAD_PEEK },
  target: { borderStyle: 'solid', borderColor: COLORS.brand, backgroundColor: COLORS.card },
  targetOver: { backgroundColor: SHOP.tileDark, borderColor: COLORS.ink },
  ringWrap: { alignItems: 'center', justifyContent: 'center' },
  inside: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  spot: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderStyle: 'dashed', borderColor: COLORS.inkSoft },
  spotTarget: { borderColor: COLORS.brand },
  plus: { fontFamily: FONTS.display, color: COLORS.inkSoft },
  center: { alignItems: 'center', justifyContent: 'center' },
  circle: {
    borderWidth: LINE,
    borderColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  research: { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.ink },
  ripple: {
    position: 'absolute',
    borderWidth: 5,
    pointerEvents: 'none',
  },
  rippleEdge: {
    position: 'absolute',
    top: -6.5,
    left: -6.5,
    right: -6.5,
    bottom: -6.5,
    borderRadius: 99,
    borderWidth: 1.5,
    borderColor: COLORS.ink,
  },
  sign: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: COLORS.ink,
    transform: [{ rotate: '-5deg' }],
  },
  signText: { fontFamily: FONTS.text, fontSize: 14, lineHeight: 20, color: COLORS.card },
  signNarrow: { paddingHorizontal: 4, paddingVertical: 2 },
  signTextNarrow: { fontSize: 12, lineHeight: 17 },
  front: {
    alignSelf: 'stretch',
    alignItems: 'center',
    marginTop: 2,
    paddingBottom: 8,
    borderTopWidth: 2,
    borderTopColor: COLORS.ink,
    borderBottomLeftRadius: 16 - LINE,
    borderBottomRightRadius: 16 - LINE,
    backgroundColor: SHOP.deskFront,
  },
  frontCompact: { marginTop: 1, paddingBottom: 3, borderBottomLeftRadius: 12 - LINE, borderBottomRightRadius: 12 - LINE },
  emptyFrontCompact: { height: COMPACT_FRONT_H - 1 },
  // السطر أعلى من مكانه وهوامشه سالبة: نفس المساحة (15)، بس نقط الياء في «تهاني» ما تنقص
  nameCompact: { lineHeight: 21, marginVertical: -3 },
  emptyFront: { height: FRONT_H - 2, justifyContent: 'center', paddingBottom: 0, backgroundColor: 'transparent', borderTopColor: COLORS.track },
  name: { fontFamily: FONTS.text, lineHeight: 22, color: COLORS.ink, maxWidth: '96%' },
  nameDim: { color: COLORS.inkSoft },
});
