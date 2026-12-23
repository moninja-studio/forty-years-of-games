import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { CLOCK, STUDIO } from '../data/balance';
import { gradeOf, hitsOf, yearAt, type Grade, type Run } from '../engine/run';
import { BIG_BUTTON_H, BigButton } from './BigButton';
import { Confetti } from './Confetti';
import { personLabel } from './Desk';
import { feel } from './feel';
import { ShopTop, Stars } from './icons';
import { money } from './numbers';
import { Figure, figureHeight, type Mood } from './People';
import { finalLayout, Shelf, Sidewalk, sidewalkLayout } from './Shelf';
import { Backdrop } from './ShopParts';
import { stageLayout, type Rect } from './stage';
import { AWNING_H, COLORS, FONTS, LINE, MOTION, SHOP, USE_NATIVE_DRIVER, hardShadow } from './theme';
import { goalText, gradeTitle, hitsLabel, hitsWord } from './words';

interface Props {
  run: Run;
  /** ارتفاع الشاشة الفعلي (بدون هوامش النوتش). */
  screenH: number;
  flyFrom: Rect | null;
  onNewRun(): void;
}

/** اسم الموظف ونجومه تحت دائرته. */
const NAME_H = 19 + 13 + 4;
/** عد الرف كله ما يطول عن كذا. */
const TALLY_MS = 2600;

function layoutOf(W: number, H: number, pad: number, crew: number) {
  const tight = H < 600;
  const small = H < 720;
  // 7 موظفين في صف واحد: الدوائر ما تتلاصق
  const figure = Math.min(tight ? 38 : small ? 46 : 58, Math.floor((W - 2 * pad) / crew) - 5);
  return {
    tight,
    inner: W - 2 * pad,
    figure,
    crew: figureHeight(figure) + NAME_H,
    hop: tight ? 6 : 14,
    title: tight ? 56 : 84,
    /** لوحة الضربات: هذا أقل ارتفاع لها، والزايد في الشاشة كله لها. */
    hits: tight ? 60 : small ? 84 : 112,
    top: AWNING_H + (tight ? 2 : 6),
    bottom: tight ? 10 : 18,
    gap: tight ? 7 : 14,
  };
}

/** الفريق واقف مع بعض: هم اللي سوّوا الألعاب. */
function Crew({ run, size, mood, hops, hop = 0 }: { run: Run; size: number; mood: Mood; hops?: readonly Animated.Value[]; hop?: number }) {
  const dark = mood === 'sad';
  const crowd = run.team.length > 5;
  return (
    <View style={styles.crew}>
      {run.team.map((m, i) => (
        <View key={m.id} accessibilityLabel={personLabel(m)} style={styles.crewMember}>
          <Animated.View style={{ transform: [{ translateY: hops ? hops[i % hops.length].interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -hop, 0] }) : 0 }] }}>
            <Figure name={m.name} skill={m.skill} size={size} mood={mood} />
          </Animated.View>
          <Text style={[styles.crewName, crowd && styles.crewNameSmall, dark && styles.onNight]} numberOfLines={1}>
            {m.name}
          </Text>
          <Stars stars={m.stars} size={crowd ? 10 : 13} color={dark ? COLORS.card : COLORS.ink} empty={dark ? COLORS.track : COLORS.inkSoft} />
        </View>
      ))}
    </View>
  );
}

/**
 * الضربات هي النتيجة: رقم كبير وجنبه وش يوصّلك للعنوان اللي فوق. والرصيد سطر صغير: اللي وفّر وما كبّر رصيده أكبر، ومو هذا المقصود.
 * shown = العداد وهو يزيد مع كل لعبة، وsettled = خلص العد (قبلها الهدف ما يبان، عشان ما يحرق النتيجة). dark = ليل الإفلاس.
 */
function Hits({ run, shown, settled = true, height, width, goal, pop, dark = false }: { run: Run; shown: number; settled?: boolean; height: number; width: number; goal?: string; pop?: Animated.Value; dark?: boolean }) {
  const games = run.shelf.length;
  // 10 وفوق رقمين: ياخذون نص اللوحة على 320 وما يبقى مكان للرصيد
  const digit = Math.round(Math.min(height * 0.98, 150, hitsOf(run) > 9 ? width * 0.31 : Infinity));
  const low = height < 80;
  return (
    <View testID="hits" accessibilityLabel={`${hitsLabel(hitsOf(run), games)}. الرصيد ${money(run.cash)}`} style={[styles.hits, { height, width }, dark && styles.hitsDark]}>
      <Animated.Text
        style={[
          styles.hitsValue,
          // الأرقام في خط العناوين تطلع فوق نص سطرها، فننزّلها لنص اللوحة
          { fontSize: digit, lineHeight: Math.round(digit * 1.1), marginTop: Math.round(digit * 0.17), minWidth: digit * 0.56, transform: [{ scale: pop ? pop.interpolate({ inputRange: [0, 1], outputRange: [1.3, 1] }) : 1 }] },
          dark && styles.onNight,
        ]}
      >
        {shown}
      </Animated.Text>
      <View style={styles.hitsSide}>
        <Text style={[styles.hitsLabel, low ? styles.hitsLabelLow : height > 130 && styles.hitsLabelBig, dark && styles.onNight]}>
          {hitsWord(shown)} من {games}
        </Text>
        <View style={styles.hitsFoot}>
          {goal && <Text style={[styles.goal, low && styles.goalLow, !settled && styles.hidden]}>{goal}</Text>}
          <Text testID="final-cash" style={[styles.cash, low && styles.cashLow, dark && styles.onNight]}>
            الرصيد {money(run.cash)}
          </Text>
        </View>
      </View>
    </View>
  );
}

/** الاحتفال على قد العنوان: كم دفعة قصاصات، ومن وين (نسبة من العرض)، وهل الفريق يظل ينط. */
const PARTY: Record<Grade, { bursts: readonly number[]; loop: boolean }> = {
  legend: { bursts: [0.5, 0.1, 0.9], loop: true },
  success: { bursts: [0.5], loop: false },
  survived: { bursts: [], loop: false },
};

/** كمّلت الجولة: الرف يعد ضرباتك لعبة لعبة، وبعدها تنزل لافتة العنوان، والاحتفال على قده. */
function Finished({ run, screenH, flyFrom, onNewRun }: Props) {
  const { width, height } = useWindowDimensions();
  const { W, pad } = stageLayout(width, height);
  const L = layoutOf(W, screenH, pad, run.team.length);
  const hits = hitsOf(run);
  const grade = gradeOf(hits);
  const party = PARTY[grade];
  const spare = screenH - L.top - L.title - L.crew - BIG_BUTTON_H - L.bottom - 4 * L.gap;
  const shelf = finalLayout(L.inner, spare - L.hits, run.shelf);
  const hitsH = Math.max(L.hits, Math.min(156, spare - shelf.height - L.gap));
  const banner = useRef(new Animated.Value(0)).current;
  const bursts = useRef(party.bursts.map(() => new Animated.Value(0))).current;
  const cheer = useRef(run.shelf.map(() => new Animated.Value(0))).current;
  const pop = useRef(new Animated.Value(1)).current;
  const [shown, setShown] = useState(0);
  const [verdict, setVerdict] = useState(false);

  // آخر غلاف يستقر، والأغلفة تنط وحدة ورا الثانية، وكل ضربة تزيد العداد. وبعد آخر وحدة ينزل العنوان
  useEffect(() => {
    const start = (flyFrom ? MOTION.shelve + 80 : 200) + 120;
    // 25 لعبة بسرعة 12 تاخذ فوق 4 ثواني: العد يسرع، وينتهي بنفس الوقت
    const gap = Math.min(MOTION.tally, TALLY_MS / run.shelf.length);
    const jump = (v: Animated.Value) => Animated.timing(v, { toValue: 1, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER });
    const running: Animated.CompositeAnimation[] = [];
    const go = (a: Animated.CompositeAnimation) => {
      running.push(a);
      a.start();
    };
    go(Animated.sequence([Animated.delay(start), Animated.stagger(gap, cheer.map(jump))]));
    let counted = 0;
    const timers = run.shelf.flatMap((game, i) =>
      game.average < STUDIO.HIT_AVERAGE
        ? []
        : [
            setTimeout(() => {
              setShown((n) => n + 1);
              feel.tally(++counted, hits);
              pop.setValue(0);
              go(Animated.spring(pop, { toValue: 1, speed: 24, bounciness: 14, useNativeDriver: USE_NATIVE_DRIVER }));
            }, start + 180 + i * gap),
          ],
    );
    const end = start + 260 + run.shelf.length * gap;
    timers.push(
      setTimeout(() => {
        setVerdict(true);
        feel.win(grade);
        go(Animated.spring(banner, { toValue: 1, speed: 14, bounciness: grade === 'survived' ? 4 : 12, useNativeDriver: USE_NATIVE_DRIVER }));
        bursts.forEach((b, i) => go(Animated.sequence([Animated.delay(120 + i * 260), Animated.timing(b, { toValue: 1, duration: 1600, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER })])));
        if (party.loop)
          go(
            Animated.loop(
              Animated.sequence([
                Animated.parallel(cheer.map((v) => Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: USE_NATIVE_DRIVER }))),
                Animated.stagger(110, cheer.map(jump)),
                Animated.delay(700),
              ]),
            ),
          );
      }, end),
    );
    return () => {
      timers.forEach(clearTimeout);
      running.forEach((a) => a.stop());
    };
    // مرة وحدة
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // الأرضية تبدأ من نص الدوائر: الأسماء والنجوم على الأرض، والحافة ما تمر من فوقها
  const floor = L.bottom + BIG_BUTTON_H + L.gap + NAME_H + Math.round(L.figure * 0.45);
  const plain = grade === 'survived';
  return (
    <View style={styles.root} testID="finished">
      <Backdrop hq={run.hq} year={yearAt(run.month)} floor={floor} dado={L.figure + 34} />
      <ShopTop hq={run.hq} />
      <View style={[styles.column, { width: W, paddingHorizontal: pad, paddingTop: L.top, paddingBottom: L.bottom }]}>
        <Animated.View style={[styles.bannerWrap, { height: L.title, transform: [{ translateY: banner.interpolate({ inputRange: [0, 1], outputRange: [-L.title - 60, 0] }) }] }]}>
          <View style={styles.ropes}>
            <View style={styles.rope} />
            <View style={styles.rope} />
          </View>
          <View testID={`grade-${grade}`} style={[styles.banner, plain && styles.bannerPlain]}>
            <View style={styles.titleRow}>
              {grade === 'legend' && <Stars stars={1} max={1} size={L.tight ? 20 : 28} color={COLORS.onBrand} />}
              <Text style={[styles.title, L.tight && styles.titleSmall, plain && styles.inkText]}>{gradeTitle(hits)}</Text>
              {grade === 'legend' && <Stars stars={1} max={1} size={L.tight ? 20 : 28} color={COLORS.onBrand} />}
            </View>
            <Text testID="reached" style={[styles.years, L.tight && styles.yearsSmall, plain && styles.inkText]}>وصلت {yearAt(run.month)}</Text>
          </View>
        </Animated.View>
        <View style={styles.center}>
          <Hits run={run} shown={verdict ? hits : shown} settled={verdict} width={Math.min(L.inner, 400)} height={hitsH} goal={goalText(hits, run.shelf.length)} pop={pop} />
        </View>
        <View style={styles.hero}>
          <Shelf games={run.shelf} width={L.inner} layout={shelf} hq={run.hq} flyFrom={flyFrom} cheer={cheer} />
        </View>
        <Crew run={run} size={L.figure} mood="happy" hops={cheer} hop={L.hop} />
        <View style={styles.center}>
          <BigButton testID="new-run" label="جولة جديدة" onPress={onNewRun} />
        </View>
        {bursts.map((b, i) => (
          <View key={i} style={[styles.burst, { left: `${party.bursts[i] * 100}%`, top: L.top + L.title * 0.6 + (i ? 60 : 0) }]}>
            <Confetti t={b} spread={i ? 1.7 : 2.4} fall={Math.round(screenH * 0.45)} />
          </View>
        ))}
      </View>
    </View>
  );
}

const SLAT = 15;

/** الشبّاك الحديد: خطوط أفقية، ومقبض تحت. */
function Shutter({ width, height }: { width: number; height: number }) {
  let d = '';
  for (let y = SLAT; y < height - 12; y += SLAT) d += `M0 ${y}H${width}`;
  return (
    <View style={[styles.shutter, { width, height }]}>
      <Svg width={width} height={height} pointerEvents="none">
        <Path d={d} stroke={SHOP.shutterLine} strokeWidth={3} />
      </Svg>
      <View style={styles.shutterFoot}>
        <View style={styles.handle} />
      </View>
    </View>
  );
}

/** أفلس الاستوديو: من برا وبالليل، والشبّاك ينزل، وألعابك وفريقك على الرصيف. */
function Bankrupt({ run, screenH, flyFrom, onNewRun }: Props) {
  const { width, height } = useWindowDimensions();
  const { W, pad } = stageLayout(width, height);
  const L = layoutOf(W, screenH, pad, run.team.length);
  const hitsH = L.hits - 8;
  const below = L.crew + hitsH + BIG_BUTTON_H + L.bottom + L.gap * 4;
  const shutterH = Math.round((screenH - AWNING_H - below) * (L.tight ? 0.36 : 0.44));
  // الأغلفة تتراكب مع أسفل الشبّاك: مسنودة عليه
  const games = sidewalkLayout(L.inner - 20, screenH - AWNING_H - shutterH - below, run.shelf.length);
  const drop = useRef(new Animated.Value(0)).current;
  const sign = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const fall = Animated.timing(drop, { toValue: 1, duration: MOTION.shutter, easing: Easing.bounce, useNativeDriver: USE_NATIVE_DRIVER });
    feel.shutter();
    fall.start(({ finished }) => {
      if (!finished) return;
      feel.shut();
      Animated.spring(sign, { toValue: 1, speed: 12, bounciness: 14, useNativeDriver: USE_NATIVE_DRIVER }).start();
    });
    return () => fall.stop();
  }, [drop, sign]);

  return (
    <View style={[styles.root, styles.night]} testID="bankrupt">
      <View style={[styles.street, { top: AWNING_H + shutterH }]}>
        <View style={styles.curb} />
      </View>
      {/* داخل الدكّان المنوّر، لين يغطيه الشبّاك */}
      <View style={[styles.front, { top: AWNING_H - 8, width: L.inner, height: shutterH + 8 }]}>
        <Animated.View style={{ transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-shutterH - 8, 0] }) }] }}>
          <Shutter width={L.inner - 2 * LINE} height={shutterH + 8 - LINE} />
        </Animated.View>
      </View>
      <ShopTop hq={run.hq} />
      <View style={[styles.column, { width: W, paddingHorizontal: pad, paddingTop: AWNING_H, paddingBottom: L.bottom }]}>
        <View style={[styles.center, { height: shutterH, justifyContent: 'center' }]}>
          <Animated.View
            style={[
              styles.notice,
              {
                opacity: sign.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }),
                transform: [{ rotate: sign.interpolate({ inputRange: [0, 1], outputRange: ['9deg', '-3deg'] }) }, { scale: sign.interpolate({ inputRange: [0, 1], outputRange: [1.3, 1] }) }],
              },
            ]}
          >
            <Text style={[styles.noticeTitle, L.tight && styles.noticeSmall]}>أفلس الاستوديو</Text>
            <Text style={styles.noticeYears}>
              من {CLOCK.START_YEAR} إلى {yearAt(run.month)}
            </Text>
          </Animated.View>
        </View>
        <View style={styles.hero}>
          <Sidewalk games={run.shelf} width={L.inner} layout={games} flyFrom={flyFrom} />
        </View>
        <Crew run={run} size={L.figure} mood="sad" />
        <View style={styles.center}>
          <Hits run={run} shown={hitsOf(run)} width={Math.min(L.inner, 300)} height={hitsH} dark />
        </View>
        <View style={styles.center}>
          <BigButton testID="new-run" label="جولة جديدة" onPress={onNewRun} />
        </View>
      </View>
    </View>
  );
}

/** نهاية الجولة: وصلت 2008، أو أفلس الاستوديو. رفّك وفريقك وعدد ضرباتك، وجولة جديدة. */
export function OverScreen(props: Props) {
  return props.run.outcome === 'bankrupt' ? <Bankrupt {...props} /> : <Finished {...props} />;
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', backgroundColor: COLORS.bg, overflow: 'hidden' },
  column: { flex: 1, justifyContent: 'space-between' },
  center: { alignItems: 'center' },
  hero: { zIndex: 2 },

  // فوق القصاصات (3) وفوق الرف (2)
  bannerWrap: { alignItems: 'center', zIndex: 4 },
  ropes: { flexDirection: 'row', gap: 150, height: 10 },
  rope: { width: LINE, height: 14, backgroundColor: COLORS.ink },
  banner: {
    alignItems: 'center',
    paddingHorizontal: 22,
    borderRadius: 10,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.brand,
    boxShadow: hardShadow(4),
  },
  bannerPlain: { backgroundColor: COLORS.card },
  inkText: { color: COLORS.ink },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontFamily: FONTS.display, fontSize: 32, lineHeight: 42, color: COLORS.onBrand },
  titleSmall: { fontSize: 23, lineHeight: 28 },
  years: { marginTop: -4, marginBottom: 4, fontFamily: FONTS.text, fontSize: 15, lineHeight: 21, color: COLORS.onBrand },
  yearsSmall: { marginTop: -4, marginBottom: 1, fontSize: 13, lineHeight: 15 },
  burst: { position: 'absolute', left: '50%', zIndex: 3, pointerEvents: 'none' },

  crew: { flexDirection: 'row', justifyContent: 'space-evenly' },
  crewMember: { flex: 1, maxWidth: 96, alignItems: 'center', gap: 2 },
  crewName: { fontFamily: FONTS.text, fontSize: 14, lineHeight: 19, color: COLORS.ink },
  /** 7 على 320: لكل واحد 42 نقطة، وأطول اسم (عبدالعزيز) ياخذ شوي من جيرانه عشان يبقى كامل. */
  crewNameSmall: { fontSize: 11.5, maxWidth: 56, marginHorizontal: -7 },

  hits: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingHorizontal: 8,
    borderRadius: 14,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    boxShadow: hardShadow(4),
  },
  hitsDark: { borderWidth: 0, backgroundColor: 'transparent', boxShadow: 'none' },
  // على الويب النص ينضغط قبل الخانة اللي جنبه: «12» كانت تنكسر على سطرين. الرقم ثابت، والهدف والرصيد هم اللي ينزلون تحت بعض
  hitsValue: { flexShrink: 0, fontFamily: FONTS.display, color: COLORS.brand, textAlign: 'center' },
  hitsSide: { flexShrink: 1, alignItems: 'flex-start', gap: 2 },
  hitsLabel: { fontFamily: FONTS.display, fontSize: 25, lineHeight: 34, color: COLORS.ink },
  hitsLabelLow: { fontSize: 20, lineHeight: 25 },
  hitsLabelBig: { fontSize: 32, lineHeight: 44 },
  hitsFoot: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 9 },
  goal: { paddingHorizontal: 8, borderRadius: 7, overflow: 'hidden', fontFamily: FONTS.text, fontSize: 15, lineHeight: 24, color: COLORS.card, backgroundColor: COLORS.ink },
  goalLow: { fontSize: 13, lineHeight: 19 },
  cash: { fontFamily: FONTS.text, fontSize: 15, lineHeight: 24, color: COLORS.inkSoft },
  cashLow: { fontSize: 13, lineHeight: 19 },
  onNight: { color: COLORS.card },
  hidden: { opacity: 0 },

  night: { backgroundColor: SHOP.night },
  street: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: SHOP.pavement },
  curb: { height: 8, backgroundColor: COLORS.track, borderBottomWidth: LINE, borderTopWidth: LINE, borderColor: COLORS.ink },
  front: {
    position: 'absolute',
    borderWidth: LINE,
    borderTopWidth: 0,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.bg,
    overflow: 'hidden',
  },
  shutter: { backgroundColor: COLORS.brand },
  shutterFoot: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 12,
    alignItems: 'center',
    borderTopWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.brand,
  },
  handle: { width: 44, height: 5, marginTop: 2, borderRadius: 3, backgroundColor: COLORS.ink },
  notice: {
    alignItems: 'center',
    paddingHorizontal: 20,
    borderRadius: 8,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    boxShadow: hardShadow(4),
  },
  noticeTitle: { fontFamily: FONTS.display, fontSize: 34, lineHeight: 46, color: COLORS.ink },
  noticeSmall: { fontSize: 25, lineHeight: 33 },
  noticeYears: { marginTop: -3, marginBottom: 5, fontFamily: FONTS.text, fontSize: 14, lineHeight: 20, color: COLORS.inkSoft },
});
