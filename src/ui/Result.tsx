/**
 * نتيجة اللعبة بعد الحساب: لوحة تنضرب على الشاشة فيها كم خسّرتك أو ربّحتك، وتحتها السبب مرسوم.
 * الخسارة حبر بشريط تحذير، والربح أخضر: يفترقون بالشكل والإضاءة، مو باللون بس. ومعها كيس الكبيرة وين راح.
 */
import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Project, Review } from '../engine/project';
import type { Verdict } from '../engine/run';
import { feel } from './feel';
import { SkillIcon } from './icons';
import { fitMoney } from './numbers';
import { Bag } from './Research';
import { CheckIcon, Tape } from './Risk';
import { Money } from './ShopParts';
import { TaskSquare } from './TaskTile';
import { COLORS, FONTS, LINE, SHOP, SKILL_COLOR, SKILL_INK, USE_NATIVE_DRIVER, hardShadow } from './theme';
import { plateText, verdictText } from './words';

const TAPE = 14;
/** كم مربع ناقص ينرسم بالكثير. العدد كله مكتوب جنبها. */
const SQUARES = 4;

function Cross({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <Path d="M5 5L19 19M19 5L5 19" stroke={COLORS.ink} strokeWidth={5} strokeLinecap="round" />
    </Svg>
  );
}

/** السبب بالرسم: مربعات بقت على الطاولة، أو مربع عند واحد من غير لونه، أو درجات النقاد. */
function CauseArt({ project, cause, size }: { project: Project; cause: NonNullable<Verdict['cause']>; size: number }) {
  if (cause === 'critics')
    return project.review!.critics.map((score, i) => (
      <View key={i} style={[styles.score, { width: size, height: size }]}>
        <Text style={styles.scoreText}>{score}</Text>
      </View>
    ));
  if (cause === 'late')
    return project.tasks
      .filter((t) => t.status !== 'done')
      .slice(0, SQUARES)
      .map((t) => <TaskSquare key={t.id} skill={t.skill} size={size} />);
  const task = project.tasks.find((t) => t.status === 'done' && !t.onSkill);
  const who = project.employees.find((e) => e.id === task?.employeeId);
  if (!task || !who) return null;
  return (
    <>
      <TaskSquare skill={task.skill} size={size} />
      <Cross size={size * 0.6} />
      {/* الموظف دايرة بلون تخصصه، مثل مكتبه */}
      <View style={[styles.person, { width: size + 2, height: size + 2, backgroundColor: SKILL_COLOR[who.skill] }]}>
        <SkillIcon skill={who.skill} size={size * 0.62} color={SKILL_INK[who.skill]} />
      </View>
    </>
  );
}

export function ResultPlate({ saved, verdict, review, project, width, height }: {
  /** ضرب في فرصته الأخيرة. */
  saved: boolean;
  verdict: Verdict;
  review: Review;
  project: Project;
  width: number;
  height: number;
}) {
  const { net, cause } = verdict;
  const lost = net < 0 && !saved;
  const slam = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (lost) feel.lost();
    Animated.timing(slam, { toValue: 1, duration: lost ? 190 : 260, easing: lost ? Easing.in(Easing.cubic) : Easing.out(Easing.back(1.8)), useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [lost, slam]);
  const foot = Math.round(height * 0.38);
  const top = height - foot;
  const cell = foot - 9;
  const size = fitMoney([net], width - 2 * TAPE - 96, Math.min(40, Math.round(top * 0.72)), true);
  return (
    <Animated.View
      testID="verdict"
      accessibilityLabel={verdictText(verdict, review)}
      style={[
        styles.plate,
        { width, height, opacity: slam.interpolate({ inputRange: [0, 0.3], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ scale: slam.interpolate({ inputRange: [0, 1], outputRange: [lost ? 1.5 : 0.7, 1] }) }] },
      ]}
    >
      <View style={[styles.top, !lost && styles.won]}>
        {lost && <Tape width={TAPE} height={top} />}
        <View style={styles.amount}>
          <Text style={[styles.word, saved && styles.savedWord]}>{saved ? 'نجوت!' : lost ? 'خسّرتك' : 'ربّحتك'}</Text>
          <Money testID="verdict-money" value={net} size={size} color={COLORS.card} plus />
        </View>
        {lost && <Tape width={TAPE} height={top} />}
      </View>
      <View style={[styles.foot, { height: foot }]}>
        {lost && cause && <CauseArt project={project} cause={cause} size={cell} />}
        <Text testID="verdict-cause" style={styles.cause} numberOfLines={1}>
          {plateText(verdict, review)}
        </Text>
      </View>
    </Animated.View>
  );
}

/**
 * كيس اللعبة الكبيرة جنب الغلاف: ينتظر النقاد، وبعدها يرجع لك بعلامة صح، أو يطيح ويروح ومكانه فاضي.
 * quiet = اللاعب اختصر العد، فالنتيجة نزلت معه بنفس اللحظة: صوتها يكفي.
 */
export function BagFate({ price, size, fate, quiet }: { price: number; size: number; fate: 'waits' | 'back' | 'gone'; quiet: boolean }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (fate === 'waits') return;
    if (fate === 'back') {
      if (!quiet) feel.bagWon();
      Animated.spring(t, { toValue: 1, speed: 12, bounciness: 18, useNativeDriver: USE_NATIVE_DRIVER }).start();
    } else {
      if (!quiet) feel.bagLost();
      Animated.timing(t, { toValue: 1, duration: 620, easing: Easing.in(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }).start();
    }
    // quiet وقت ما تغيّر مصيره بس
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fate, t]);
  const gone = fate === 'gone';
  const to = (outputRange: number[]) => t.interpolate({ inputRange: [0, 0.25, 1], outputRange });
  return (
    <View testID={`bag-${fate}`} accessibilityLabel={gone ? 'راح الكيس' : fate === 'back' ? 'رجع الكيس' : 'كيس اللعبة الكبيرة'} style={{ width: size, height: size }}>
      {gone && <View style={[styles.hole, { borderRadius: size / 2 }]} />}
      <Animated.View
        style={{
          transform: gone ? [{ translateY: to([0, -14, 460]) }, { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-50deg'] }) }] : [{ scale: to([1, 1.25, 1.08]) }],
          opacity: gone ? t.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }) : 1,
        }}
      >
        <Bag price={price} size={size} />
      </Animated.View>
      {fate !== 'waits' && (
        <View style={[styles.tag, { top: gone ? size / 2 - 12 : -10 }, fate === 'back' && styles.tagBack]}>
          {fate === 'back' && <CheckIcon size={12} color={COLORS.onBrand} />}
          <Text style={styles.tagText}>{gone ? 'راح' : 'رجع'}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  plate: { borderRadius: 14, borderWidth: LINE, borderColor: COLORS.ink, backgroundColor: COLORS.card, overflow: 'hidden', boxShadow: hardShadow(5, SHOP.shade) },
  top: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: COLORS.ink },
  won: { backgroundColor: COLORS.brand },
  amount: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  savedWord: { fontFamily: FONTS.display, fontSize: 28, lineHeight: 38 },
  word: { fontFamily: FONTS.text, fontSize: 18, lineHeight: 25, color: COLORS.card },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, borderTopWidth: 2, borderTopColor: COLORS.ink, backgroundColor: COLORS.card },
  cause: { marginStart: 5, fontFamily: FONTS.text, fontSize: 16, lineHeight: 23, color: COLORS.ink },
  score: { alignItems: 'center', justifyContent: 'center', borderRadius: 5, borderWidth: 2, borderColor: COLORS.ink },
  scoreText: { fontFamily: FONTS.display, fontSize: 14, lineHeight: 18, color: COLORS.ink },
  person: { alignItems: 'center', justifyContent: 'center', borderRadius: 99, borderWidth: 2, borderColor: COLORS.ink },
  hole: { ...StyleSheet.absoluteFill, borderWidth: LINE, borderStyle: 'dashed', borderColor: COLORS.inkSoft },
  tag: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, borderRadius: 8, borderWidth: 2, borderColor: COLORS.card, backgroundColor: COLORS.ink },
  tagBack: { backgroundColor: COLORS.brand },
  tagText: { fontFamily: FONTS.text, fontSize: 14, lineHeight: 19, color: COLORS.card },
});
