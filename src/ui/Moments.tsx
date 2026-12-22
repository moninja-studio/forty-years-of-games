/**
 * اللحظتين الكبار في الدكّان: عصر جديد ينزل، والمحل ينفتح. الاثنين فوق الرف، يطلعون لحالهم، وما ياخذون لمسات:
 * اللاعب يقدر يسحب ويضغط وهم قدّامه.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { Era } from '../data/balance';
import { eraSkills } from '../engine/run';
import { Confetti } from './Confetti';
import { feel } from './feel';
import { DISC_SPINE, DiscCase, FloppyBody } from './GameBox';
import { gameForm } from './GameCover';
import { GenreIcon } from './icons';
import { TaskSquare } from './TaskTile';
import { COLORS, COVER_TONES, ERA_NAME, FONTS, GENRE_NAME, LINE, MOTION, SHOP, SKILL_NAME, USE_NATIVE_DRIVER, HQ_NAME, fixture, hardShadow } from './theme';

const linear = Easing.linear;

/** ينزل من فوق، ويقعد stay، ويطلع. onLand لحظة ما يوصل. */
function useDrop(delay: number, stay: number, onLand: () => void) {
  const t = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const [gone, setGone] = useState(false);
  const land = useRef(onLand);
  useEffect(() => {
    const go = (toValue: number, duration: number, easing: (n: number) => number) => Animated.timing(t, { toValue, duration, easing, useNativeDriver: USE_NATIVE_DRIVER });
    const rest = Animated.sequence([Animated.delay(stay), go(0, 260, Easing.in(Easing.quad))]);
    const fall = Animated.sequence([Animated.delay(delay), go(1, 460, Easing.out(Easing.back(1.5)))]);
    const boom = setTimeout(() => {
      land.current();
      Animated.timing(burst, { toValue: 1, duration: 1500, easing: linear, useNativeDriver: USE_NATIVE_DRIVER }).start();
    }, delay + 230);
    fall.start(({ finished }) => finished && rest.start((end) => end.finished && setGone(true)));
    return () => {
      clearTimeout(boom);
      fall.stop();
      rest.stop();
    };
    // مرة وحدة
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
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
/** أقل ارتفاع يكفي كلامها. الرف على 320 ممكن يكون أقصر، فتنزل على اللوحة تحته شوي. */
const BANNER_MIN = 172;

/**
 * العصر الجديد ينزل على شكل لعبته (فلوبي، أو علبة قرص): على ملصقها السنة واسم العصر، والجديد فيه (التخصص والنوع والمهام الأطول).
 * room = ارتفاع الرف: يغطيه، وما يزيد عنه إلا إذا كان أقصر من BANNER_MIN.
 */
export function EraBanner({ from, era, year, width, room, onLand }: { from: Era; era: Era; year: number; width: number; room: number; onLand(): void }) {
  const { t, burst, gone } = useDrop(MOTION.eraDelay, MOTION.eraStay, () => {
    feel.era(era.id);
    onLand();
  });
  if (gone) return null;
  const h = Math.round(Math.max(BANNER_MIN, Math.min(room, 262)));
  const low = h < 205;
  const bigger = era.taskLength > from.taskLength;
  const w = Math.round(Math.min(width - 12, h * (low ? 1.6 : bigger ? 1.35 : 1.2)));
  const plate = Math.round(h * 0.14);
  /** القرص الطالع فوق العلبة. */
  const peek = Math.round(h * 0.11);
  const roomy = h > 225;
  const skills = eraSkills(era).filter((s) => !eraSkills(from).includes(s));
  const genres = era.genres.map((g) => g.genre).filter((g) => !from.genres.some((x) => x.genre === g));
  const floppy = gameForm(year) === 'floppy';
  const icon = bigger ? 26 : roomy ? 34 : 28;
  return (
    <View testID="era-banner" style={[styles.over, { width, height: room }]}>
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
        <View style={[styles.label, { marginTop: floppy ? plate + 8 : peek + 10 }, !floppy && { marginRight: Math.round(w * (DISC_SPINE + 0.018)) + 9, marginBottom: 10, borderRadius: 4 }]}>
          <View style={styles.stripes}>
            {era.genres.map(({ genre }) => (
              <View key={genre} style={[styles.stripe, { backgroundColor: STRIPE[genre] }]} />
            ))}
          </View>
          <Text style={[styles.eraYear, roomy && styles.eraYearBig, low && styles.eraYearLow]}>{year}</Text>
          <Text style={[styles.eraName, roomy && styles.eraNameBig]} numberOfLines={1}>
            {ERA_NAME[era.id]}
          </Text>
          <View style={[styles.items, bigger && styles.itemsMany]}>
            {skills.map((s) => (
              <Beat key={s} order={0}>
                <TaskSquare skill={s} size={icon} />
                <Text style={styles.itemText}>{SKILL_NAME[s].task}</Text>
              </Beat>
            ))}
            {genres.map((g) => (
              <Beat key={g} order={1}>
                <GenreIcon genre={g} size={icon} color={COLORS.ink} hole={COLORS.card} />
                <Text style={styles.itemText}>{GENRE_NAME[g]}</Text>
              </Beat>
            ))}
            {bigger && <Text style={styles.itemText}>مهام أكبر</Text>}
          </View>
        </View>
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
export function MoveInSign({ hq, before, after, width, room, onLand }: { hq: number; before: number; after: number; width: number; room: number; onLand(): void }) {
  const { t, burst, gone } = useDrop(260, MOTION.dealStay, () => {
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
  over: { position: 'absolute', top: 0, left: 0, zIndex: 3, alignItems: 'center', pointerEvents: 'none', direction: 'rtl' },
  floppyShade: { position: 'absolute', left: 6, right: -2, top: 16, bottom: -8, borderRadius: 14, backgroundColor: SHOP.shade },
  label: { flex: 1, marginHorizontal: 12, marginBottom: 12, alignItems: 'center', justifyContent: 'space-evenly', borderRadius: 7, backgroundColor: COLORS.card, overflow: 'hidden' },
  stripes: { alignSelf: 'stretch', flexDirection: 'row', height: 11, marginBottom: 2 },
  stripe: { flex: 1 },
  eraYear: { fontFamily: FONTS.display, fontSize: 54, lineHeight: 58, color: COLORS.ink },
  eraYearBig: { fontSize: 72, lineHeight: 78 },
  eraYearLow: { fontSize: 40, lineHeight: 42 },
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
