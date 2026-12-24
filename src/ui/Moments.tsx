/**
 * اللحظتين الكبار في الدكّان: عصر جديد ينزل، والمحل ينفتح. الاثنين فوق الرف، يطلعون لحالهم، وما ياخذون لمسات:
 * اللاعب يقدر يسحب ويضغط وهم قدّامه.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Era } from '../data/balance';
import { eraSkills } from '../engine/run';
import { Confetti } from './Confetti';
import { feel } from './feel';
import { DISC_SPINE, DiscCase, FloppyBody } from './GameBox';
import { gameForm } from './GameCover';
import { GenreIcon } from './icons';
import { Tape } from './Risk';
import { HitStamp } from './Shelf';
import { TaskSquare } from './TaskTile';
import { COLORS, COVER_TONES, ERA_NAME, FONTS, GENRE_NAME, LINE, MOTION, SHOP, SKILL_NAME, USE_NATIVE_DRIVER, HQ_NAME, fixture, hardShadow } from './theme';

const linear = Easing.linear;

/** طلعة سريعة: تخلص قبل ما الجهاز يطلع من الرف (HERO.wait في Console.tsx). */
const LEAVE_MS = 200;

/** ينزل من فوق، ويقعد stay، ويطلع. onLand لحظة ما يوصل. leave = فيه لحظة أكبر تبي نفس المكان: يطلع فوراً (أو ما ينزل أصلاً). */
function useDrop(delay: number, stay: number, leave: boolean, onLand: () => void) {
  const t = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const [gone, setGone] = useState(false);
  const land = useRef(onLand);
  const cancel = useRef(() => {});
  useEffect(() => {
    const go = (toValue: number, duration: number, easing: (n: number) => number) => Animated.timing(t, { toValue, duration, easing, useNativeDriver: USE_NATIVE_DRIVER });
    const rest = Animated.sequence([Animated.delay(stay), go(0, 260, Easing.in(Easing.quad))]);
    const fall = Animated.sequence([Animated.delay(delay), go(1, 460, Easing.out(Easing.back(1.5)))]);
    const boom = setTimeout(() => {
      land.current();
      Animated.timing(burst, { toValue: 1, duration: 1500, easing: linear, useNativeDriver: USE_NATIVE_DRIVER }).start();
    }, delay + 230);
    fall.start(({ finished }) => finished && rest.start((end) => end.finished && setGone(true)));
    cancel.current = () => {
      clearTimeout(boom);
      fall.stop();
      rest.stop();
    };
    return cancel.current;
    // مرة وحدة
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!leave) return;
    cancel.current();
    Animated.timing(t, { toValue: 0, duration: LEAVE_MS, easing: Easing.in(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }).start(() => setGone(true));
  }, [leave, t]);
  return { t, burst, gone };
}

/** قصاصات من جهتين. */
function Party({ burst, width, top }: { burst: Animated.Value; width: number; top: number }) {
  return (
    <>
      {[0.12, 0.88].map((x) => (
        <View key={x} style={{ position: 'absolute', left: width * x, top }}>
          <Confetti t={burst} spread={1.7} fall={260} />
        </View>
      ))}
    </>
  );
}

/** الجديد في العصر ينبض على إيقاع: واحد، اثنين. */
function Beat({ order, children }: { order: number; children: ReactNode }) {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const beat = Animated.sequence([
      Animated.delay(order * 280),
      Animated.timing(v, { toValue: 1.16, duration: 90, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.timing(v, { toValue: 1, duration: 190, easing: Easing.in(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.delay(280 * (1 - order)),
    ]);
    const loop = Animated.loop(beat);
    loop.start();
    return () => loop.stop();
  }, [order, v]);
  return <Animated.View style={[styles.item, { transform: [{ scale: v }] }]}>{children}</Animated.View>;
}

/** ألوان أنواع العصر الجديد: خطوط على راس الملصق. */
const STRIPE = { racing: COVER_TONES.racing[0].ground, adventure: COVER_TONES.adventure[0].far, puzzle: COVER_TONES.puzzle[0].ground, rhythm: COVER_TONES.rhythm[0].ground, rpg: COVER_TONES.rpg[0].far };
/** تحت هذا الرف (320) اللافتة الكاملة تغطيه وتنزل على اللوحة: مكانها لافتة قصيرة بعمودين، تطلع فوقه شوي وتترك نصه التحتي. */
const BANNER_MIN = 205;
const SHORT_H = 98;
const SHORT_UP = 12;

/**
 * العصر الجديد ينزل على شكل لعبته (فلوبي، أو علبة قرص): على ملصقها السنة واسم العصر، والجديد فيه (التخصص والنوع والمهام الأطول).
 * short = جهازك تحتها يبي يبان (قطعته الجديدة، أو جاهز ينصنع): اللافتة القصيرة حتى على الرف الطويل.
 * room = ارتفاع الرف: ما تزيد عنه. وإذا كان أقصر من BANNER_MIN: السنة على اليمين، واسم العصر والجديد جنبها.
 */
export function EraBanner({ from, era, year, width, room, short, leave, onLand }: { from: Era; era: Era; year: number; width: number; room: number; short: boolean; leave: boolean; onLand(): void }) {
  const { t, burst, gone } = useDrop(MOTION.eraDelay, MOTION.eraStay, leave, () => {
    feel.era(era.id);
    onLand();
  });
  if (gone) return null;
  const low = short || room < BANNER_MIN;
  const h = low ? SHORT_H : Math.round(Math.min(room, 262));
  const bigger = false; // الألعاب تكبر كل 3 سنين مو مع العصر (GROWTH)، وخبرها على لوحة الدكّان
  const w = low ? width - 8 : Math.round(Math.min(width - 12, h * (bigger ? 1.35 : 1.2)));
  const plate = Math.round(h * (low ? 0.12 : 0.14));
  /** القرص الطالع فوق العلبة. */
  const peek = Math.round(h * 0.11);
  const roomy = h > 225;
  const skills = eraSkills(era).filter((s) => !eraSkills(from).includes(s));
  const genres = era.genres.map((g) => g.genre).filter((g) => !from.genres.some((x) => x.genre === g));
  const floppy = gameForm(year) === 'floppy';
  const icon = low ? (bigger ? 18 : 23) : bigger ? 26 : roomy ? 34 : 28;
  const items = (
    <View style={[styles.items, bigger && styles.itemsMany, low && styles.itemsLow, low && bigger && styles.itemsLowMany]}>
      {skills.map((s) => (
        <Beat key={s} order={0}>
          <TaskSquare skill={s} size={icon} />
          <Text style={[styles.itemText, low && bigger && styles.itemTextLow]}>{SKILL_NAME[s].task}</Text>
        </Beat>
      ))}
      {genres.map((g) => (
        <Beat key={g} order={1}>
          <GenreIcon genre={g} size={icon} color={COLORS.ink} hole={COLORS.card} />
          <Text style={[styles.itemText, low && bigger && styles.itemTextLow]}>{GENRE_NAME[g]}</Text>
        </Beat>
      ))}
      {bigger && <Text style={[styles.itemText, low && bigger && styles.itemTextLow]}>مهام أكبر</Text>}
    </View>
  );
  return (
    <View testID="era-banner" style={[styles.over, { width, height: room }, low && { top: -SHORT_UP }]}>
      {/* ورا الفلوبي: «صوت» و«إيقاع» أهم كلمتين، وما لازم قصاصة تمر فوقهم */}
      <Party burst={burst} width={width} top={h * 0.4} />
      <Animated.View
        style={{
          width: w,
          height: h,
          transform: [
            { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [-h - 170, 0] }) },
            { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['-9deg', '-1.5deg'] }) },
          ],
        }}
      >
        <View style={[styles.floppyShade, !floppy && { top: peek + 12, borderRadius: 7 }]} />
        {floppy ? <FloppyBody w={w} h={h} plate={plate} /> : <DiscCase w={w} h={h} peek={peek} />}
        <View style={[styles.label, { marginTop: (floppy ? plate + 8 : peek + 10) - (low ? 3 : 0) }, low && styles.labelLow, !floppy && { marginRight: Math.round(w * (DISC_SPINE + 0.018)) + 9, marginBottom: 10, borderRadius: 4 }]}>
          <View style={[styles.stripes, low && styles.stripesLow]}>
            {era.genres.map(({ genre }) => (
              <View key={genre} style={[styles.stripe, { backgroundColor: STRIPE[genre] }]} />
            ))}
          </View>
          {low ? (
            <View style={styles.lowRow}>
              <Text style={[styles.eraYear, styles.eraYearLow, bigger && styles.eraYearLowMany]}>{year}</Text>
              <View style={styles.lowWords}>
                <Text style={[styles.eraName, styles.eraNameLow]} numberOfLines={1}>
                  {ERA_NAME[era.id]}
                </Text>
                {items}
              </View>
            </View>
          ) : (
            <>
              <Text style={[styles.eraYear, roomy && styles.eraYearBig]}>{year}</Text>
              <Text style={[styles.eraName, roomy && styles.eraNameBig]} numberOfLines={1}>
                {ERA_NAME[era.id]}
              </Text>
              {items}
            </>
          )}
        </View>
      </Animated.View>
    </View>
  );
}

/** «آخر فرصة»: تنزل مع الليل، وعليها الطريقين مرسومين: ختم ضربة ونور، أو شبّاك نازل. */
export function LastSign({ width, room, leave, onLand }: { width: number; room: number; leave: boolean; onLand(): void }) {
  const { t, gone } = useDrop(420, MOTION.lastStay, leave, () => {
    feel.lastChance();
    onLand();
  });
  if (gone) return null;
  const h = Math.min(room - 6, 172);
  const w = Math.min(width - 14, 330);
  const art = Math.round(h * 0.3);
  return (
    <View testID="last-sign" accessibilityLabel="آخر فرصة: تضرب فتنجو، ما تضرب تفلس" style={[styles.over, { width, height: room }]}>
      <Animated.View
        style={[
          styles.last,
          { width: w, height: h, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [-room - 190, 0] }) }, { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['8deg', '-2deg'] }) }] },
        ]}
      >
        <Tape width={w} height={11} />
        <Text style={[styles.lastTitle, { fontSize: h * 0.25, lineHeight: h * 0.33 }]}>آخر فرصة</Text>
        <View style={styles.lastWays}>
          <View style={styles.lastWay}>
            <View style={{ height: art, justifyContent: 'center' }}>
              <HitStamp cover={art * 2.1} />
            </View>
            <Text style={styles.lastText}>تنجو</Text>
          </View>
          <Text style={styles.lastOr}>أو</Text>
          <View style={styles.lastWay}>
            <Svg width={art * 1.3} height={art} viewBox="0 0 52 40" pointerEvents="none">
              <Path d="M4 4H48V38H4z" fill={COLORS.brand} stroke={COLORS.card} strokeWidth={3} strokeLinejoin="round" />
              <Path d="M5 12H47M5 20H47M5 28H47" stroke={COLORS.ink} strokeWidth={2.6} />
              <Path d="M20 34H32" stroke={COLORS.card} strokeWidth={3.4} strokeLinecap="round" />
            </Svg>
            <Text style={styles.lastText}>تفلس</Text>
          </View>
        </View>
        <Tape width={w} height={11} />
      </Animated.View>
    </View>
  );
}

/** مكتب صغير على اللافتة: عندك (أبيض)، أو جديد (متقطع وعليه زائد، ينزل بعد شوي). */
function DeskMark({ fresh, order, size }: { fresh: boolean; order: number; size: number }) {
  const pop = useRef(new Animated.Value(fresh ? 0 : 1)).current;
  useEffect(() => {
    if (!fresh) return;
    const a = Animated.sequence([Animated.delay(620 + order * 170), Animated.spring(pop, { toValue: 1, speed: 14, bounciness: 18, useNativeDriver: USE_NATIVE_DRIVER })]);
    a.start();
    return () => a.stop();
  }, [fresh, order, pop]);
  return (
    <Animated.View style={[styles.mark, { width: size, height: size * 1.2, transform: [{ scale: pop }] }, fresh && styles.markFresh]}>
      {fresh ? <Text style={[styles.plus, { fontSize: size * 0.8, lineHeight: size }]}>+</Text> : <View style={[styles.markDot, { width: size * 0.5, height: size * 0.5, borderRadius: size }]} />}
    </Animated.View>
  );
}

/** «المحل لك!» أو «الدور لك!»: لافتة معلّقة تنزل فوق الرف (خشب للمحل، وحديد للدور)، وعليها مكاتبك: اللي كان عندك واللي زاد. */
export function MoveInSign({ hq, before, after, width, room, leave, onLand }: { hq: number; before: number; after: number; width: number; room: number; leave: boolean; onLand(): void }) {
  const { t, burst, gone } = useDrop(260, MOTION.dealStay, leave, () => {
    feel.sign(hq);
    onLand();
  });
  if (gone) return null;
  const roomy = room > 225;
  const h = Math.min(room - 26, roomy ? 190 : 150);
  return (
    <View testID="move-in" style={[styles.over, { width, height: room }]}>
      <Animated.View
        style={{
          alignItems: 'center',
          transformOrigin: 'top',
          transform: [
            { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [-room - 130, 0] }) },
            { rotate: t.interpolate({ inputRange: [0, 0.6, 1], outputRange: ['5deg', '-3deg', '0deg'] }) },
          ],
        }}
      >
        <View style={styles.ropes}>
          <View style={styles.rope} />
          <View style={styles.rope} />
        </View>
        <View style={[styles.board, { width: width * 0.84, height: h, backgroundColor: fixture(hq) }]}>
          <View style={styles.boardFrame}>
            <Text style={[styles.boardTitle, roomy && styles.boardTitleBig]}>ال{HQ_NAME[hq]} لك!</Text>
            <View style={[styles.marks, after > 5 && styles.marksTight]}>
              {Array.from({ length: after }, (_, i) => (
                <DeskMark key={i} fresh={i >= before} order={i - before} size={after > 5 ? 26 : roomy ? 36 : 30} />
              ))}
            </View>
          </View>
        </View>
      </Animated.View>
      <Party burst={burst} width={width} top={h * 0.5} />
    </View>
  );
}

/** المكان الجديد ينكشف من النص: جدارين ينفتحون لبرا. children = خلفية المحل كاملة. t من 0 إلى 1. */
export function OpeningWalls({ t, children }: { t: Animated.Value; children: ReactNode }) {
  const { width } = useWindowDimensions();
  return (
    <Animated.View
      style={[
        styles.walls,
        {
          width: t.interpolate({ inputRange: [0, 1], outputRange: [0, width + 16] }),
          marginLeft: t.interpolate({ inputRange: [0, 1], outputRange: [0, -(width + 16) / 2] }),
        },
      ]}
    >
      <View style={[styles.wallsInner, { width, marginLeft: -width / 2 }]}>{children}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  last: { alignItems: 'center', justifyContent: 'space-between', borderRadius: 14, borderWidth: LINE, borderColor: COLORS.card, backgroundColor: COLORS.ink, overflow: 'hidden' },
  lastTitle: { fontFamily: FONTS.display, color: COLORS.card },
  lastWays: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18 },
  lastWay: { alignItems: 'center', minWidth: 78 },
  lastOr: { fontFamily: FONTS.text, fontSize: 15, lineHeight: 21, color: COLORS.track },
  lastText: { fontFamily: FONTS.text, fontSize: 17, lineHeight: 25, color: COLORS.card },
  over: { position: 'absolute', top: 0, left: 0, zIndex: 3, alignItems: 'center', pointerEvents: 'none', direction: 'rtl' },
  floppyShade: { position: 'absolute', left: 6, right: -2, top: 16, bottom: -8, borderRadius: 14, backgroundColor: SHOP.shade },
  label: { flex: 1, marginHorizontal: 12, marginBottom: 12, alignItems: 'center', justifyContent: 'space-evenly', borderRadius: 7, backgroundColor: COLORS.card, overflow: 'hidden' },
  labelLow: { marginBottom: 7 },
  stripes: { alignSelf: 'stretch', flexDirection: 'row', height: 11, marginBottom: 2 },
  stripe: { flex: 1 },
  eraYear: { fontFamily: FONTS.display, fontSize: 54, lineHeight: 58, color: COLORS.ink },
  eraYearBig: { fontSize: 72, lineHeight: 78 },
  eraYearLow: { fontSize: 38, lineHeight: 48 },
  eraNameLow: { fontSize: 18, lineHeight: 26 },
  lowRow: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  // عصر فيه جديد كثير (2001): كل شي أصغر شوي عشان يكفيه سطر
  eraYearLowMany: { fontSize: 30, lineHeight: 42 },
  itemsLowMany: { gap: 6 },
  itemTextLow: { fontSize: 13, lineHeight: 19 },
  lowWords: { alignItems: 'center' },
  itemsLow: { gap: 9, marginBottom: 0 },
  stripesLow: { height: 7, marginBottom: 0 },
  eraName: { fontFamily: FONTS.display, fontSize: 20, lineHeight: 27, color: COLORS.ink },
  eraNameBig: { fontSize: 24, lineHeight: 33 },
  items: { flexDirection: 'row', gap: 20, marginBottom: 7 },
  itemsMany: { gap: 11, alignItems: 'center' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  itemText: { fontFamily: FONTS.text, fontSize: 16, lineHeight: 24, color: COLORS.ink },

  ropes: { flexDirection: 'row', gap: 150, height: 12 },
  rope: { width: LINE, height: 16, backgroundColor: COLORS.ink },
  board: {
    padding: 6,
    borderRadius: 12,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    boxShadow: hardShadow(6),
  },
  boardFrame: { flex: 1, alignItems: 'center', justifyContent: 'space-evenly', borderRadius: 7, borderWidth: 2, borderColor: COLORS.card },
  boardTitle: { fontFamily: FONTS.display, fontSize: 38, lineHeight: 48, color: COLORS.card },
  boardTitleBig: { fontSize: 50, lineHeight: 62 },
  marks: { flexDirection: 'row', gap: 8 },
  marksTight: { gap: 5 },
  mark: { alignItems: 'center', justifyContent: 'center', borderRadius: 7, borderWidth: 2, borderColor: COLORS.ink, backgroundColor: COLORS.card },
  markFresh: { borderColor: COLORS.card, borderStyle: 'dashed', backgroundColor: 'transparent' },
  markDot: { backgroundColor: COLORS.brand, borderWidth: 2, borderColor: COLORS.ink },
  plus: { fontFamily: FONTS.display, color: COLORS.card },

  walls: { position: 'absolute', top: 0, bottom: 0, left: '50%', overflow: 'hidden', borderLeftWidth: 6, borderRightWidth: 6, borderColor: COLORS.ink, pointerEvents: 'none' },
  wallsInner: { position: 'absolute', top: 0, bottom: 0, left: '50%' },
});
