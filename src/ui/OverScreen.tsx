import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { hitsOf, yearOf, type Run } from '../engine/run';
import { BIG_BUTTON_H, BigButton } from './BigButton';
import { Confetti } from './Confetti';
import { personLabel } from './Desk';
import { feel } from './feel';
import { ShopTop, Stars } from './icons';
import { Figure, figureHeight, type Mood } from './People';
import { Shelf, shelfLayout, Sidewalk } from './Shelf';
import { Backdrop, CashBox } from './ShopParts';
import { stageLayout, type Rect } from './stage';
import { AWNING_H, COLORS, FONTS, LINE, MOTION, SHOP, USE_NATIVE_DRIVER, hardShadow } from './theme';

interface Props {
  run: Run;
  /** ارتفاع الشاشة الفعلي (بدون هوامش النوتش). */
  screenH: number;
  flyFrom: Rect | null;
  onNewRun(): void;
}

/** اسم الموظف ونجومه تحت دائرته. */
const NAME_H = 19 + 13 + 4;

function layoutOf(W: number, H: number, pad: number) {
  const tight = H < 600;
  const small = H < 720;
  const figure = tight ? 38 : small ? 46 : 58;
  return {
    tight,
    inner: W - 2 * pad,
    figure,
    crew: figureHeight(figure) + NAME_H,
    hop: tight ? 6 : 14,
    title: tight ? 60 : 84,
    stats: tight ? 40 : 46,
    top: AWNING_H + (tight ? 2 : 6),
    bottom: tight ? 10 : 18,
    gap: tight ? 7 : 14,
  };
}

/** الفريق واقف مع بعض: هم اللي سوّوا الألعاب. */
function Crew({ run, size, mood, hops, hop = 0 }: { run: Run; size: number; mood: Mood; hops?: readonly Animated.Value[]; hop?: number }) {
  const dark = mood === 'sad';
  return (
    <View style={styles.crew}>
      {run.team.map((m, i) => (
        <View key={m.id} accessibilityLabel={personLabel(m)} style={styles.crewMember}>
          <Animated.View style={{ transform: [{ translateY: hops ? hops[i % hops.length].interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -hop, 0] }) : 0 }] }}>
            <Figure name={m.name} skill={m.skill} size={size} mood={mood} />
          </Animated.View>
          <Text style={[styles.crewName, dark && styles.onNight]} numberOfLines={1}>
            {m.name}
          </Text>
          <Stars stars={m.stars} size={13} color={dark ? COLORS.card : COLORS.ink} empty={dark ? COLORS.track : COLORS.inkSoft} />
        </View>
      ))}
    </View>
  );
}

function Stats({ run, height, dark = false }: { run: Run; height: number; dark?: boolean }) {
  return (
    <View style={styles.stats}>
      <View style={styles.hits}>
        <Text style={[styles.hitsLabel, dark && styles.softOnNight]}>ضرباتك</Text>
        <Text testID="hits" style={[styles.hitsValue, { lineHeight: height }, dark && styles.onNight]}>
          {hitsOf(run)} من {run.shelf.length}
        </Text>
      </View>
      <CashBox testID="final-cash" value={run.cash} height={height} />
    </View>
  );
}

/** كمّلت الجولة: لافتة على الجدار، ورفّك كبير بالنص، وفريقك يحتفل تحته. */
function Finished({ run, screenH, flyFrom, onNewRun }: Props) {
  const { width, height } = useWindowDimensions();
  const { W, pad } = stageLayout(width, height);
  const L = layoutOf(W, screenH, pad);
  const shelf = shelfLayout(L.inner, screenH - L.top - L.title - L.crew - L.stats - BIG_BUTTON_H - L.bottom - 4 * L.gap);
  const banner = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const cheer = useRef(run.shelf.map(() => new Animated.Value(0))).current;

  // آخر غلاف يستقر، وبعده اللافتة تنزل والقصاصات تطلع من وراها، والأغلفة والفريق ينطون وحدة ورا الثانية
  useEffect(() => {
    const landed = flyFrom ? MOTION.shelve + 80 : 200;
    const hang = Animated.sequence([
      Animated.delay(landed),
      Animated.spring(banner, { toValue: 1, speed: 14, bounciness: 10, useNativeDriver: USE_NATIVE_DRIVER }),
    ]);
    hang.start();
    const party = Animated.sequence([
      Animated.delay(landed + 160),
      Animated.stagger(
        120,
        cheer.map((v) => Animated.timing(v, { toValue: 1, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER })),
      ),
    ]);
    party.start();
    const t = setTimeout(() => {
      feel.hit();
      Animated.timing(burst, { toValue: 1, duration: 1500, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER }).start();
    }, landed + 160);
    return () => {
      hang.stop();
      party.stop();
      clearTimeout(t);
    };
    // مرة وحدة
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // الأرضية تبدأ من نص الدوائر: الأسماء والنجوم على البلاط، والحافة الخضراء ما تمر من فوقها
  const floor = L.bottom + BIG_BUTTON_H + L.stats + L.gap * 2 + NAME_H + Math.round(L.figure * 0.45);
  return (
    <View style={styles.root} testID="finished">
      <Backdrop hq={run.hq} floor={floor} dado={L.figure + 34} />
      <ShopTop hq={run.hq} />
      <View style={[styles.column, { width: W, paddingHorizontal: pad, paddingTop: L.top, paddingBottom: L.bottom }]}>
        <Animated.View style={[styles.bannerWrap, { height: L.title, transform: [{ translateY: banner.interpolate({ inputRange: [0, 1], outputRange: [-L.title - 30, 0] }) }] }]}>
          <View style={styles.ropes}>
            <View style={styles.rope} />
            <View style={styles.rope} />
          </View>
          <View style={styles.banner}>
            <Text style={[styles.title, L.tight && styles.titleSmall]}>استوديوك نجح!</Text>
            <Text style={[styles.years, L.tight && styles.yearsSmall]}>
              من {yearOf(0)} إلى {yearOf(run.index)}
            </Text>
          </View>
        </Animated.View>
        <View style={styles.hero}>
          <Shelf games={run.shelf} width={L.inner} layout={shelf} flyFrom={flyFrom} cheer={cheer} />
        </View>
        <View style={{ gap: L.gap }}>
          <Crew run={run} size={L.figure} mood="happy" hops={cheer} hop={L.hop} />
          <Stats run={run} height={L.stats} />
          <View style={styles.center}>
            <BigButton testID="new-run" label="جولة جديدة" onPress={onNewRun} />
          </View>
        </View>
        <View style={[styles.burst, { top: L.top + L.title * 0.6 }]}>
          <Confetti t={burst} spread={2.4} fall={Math.round(screenH * 0.45)} />
        </View>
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
  const L = layoutOf(W, screenH, pad);
  const below = L.crew + L.stats + BIG_BUTTON_H + L.bottom + L.gap * 4;
  const shutterH = Math.round((screenH - AWNING_H - below) * 0.46);
  // الأغلفة تتراكب مع أسفل الشبّاك: مسنودة عليه
  const games = shelfLayout(L.inner - 20, screenH - AWNING_H - shutterH - below, Math.max(run.shelf.length, 2));
  const drop = useRef(new Animated.Value(0)).current;
  const sign = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const fall = Animated.timing(drop, { toValue: 1, duration: MOTION.shutter, easing: Easing.bounce, useNativeDriver: USE_NATIVE_DRIVER });
    fall.start(({ finished }) => {
      if (!finished) return;
      feel.reject();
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
              من {yearOf(0)} إلى {yearOf(run.index)}
            </Text>
          </Animated.View>
        </View>
        <View style={styles.hero}>
          <Sidewalk games={run.shelf} width={L.inner} layout={games} flyFrom={flyFrom} />
        </View>
        <Crew run={run} size={L.figure} mood="sad" />
        <Stats run={run} height={L.stats} dark />
        <View style={styles.center}>
          <BigButton testID="new-run" label="جولة جديدة" onPress={onNewRun} />
        </View>
      </View>
    </View>
  );
}

/** نهاية الجولة: وصلت 1999، أو أفلس الاستوديو. رفّك وفريقك وعدد ضرباتك، وجولة جديدة. */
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
  title: { fontFamily: FONTS.display, fontSize: 32, lineHeight: 42, color: COLORS.onBrand },
  titleSmall: { fontSize: 23, lineHeight: 28 },
  years: { marginTop: -4, marginBottom: 4, fontFamily: FONTS.text, fontSize: 15, lineHeight: 21, color: COLORS.onBrand },
  yearsSmall: { marginTop: -4, marginBottom: 2, fontSize: 13, lineHeight: 17 },
  burst: { position: 'absolute', left: '50%', zIndex: 3, pointerEvents: 'none' },

  crew: { flexDirection: 'row', justifyContent: 'space-evenly' },
  crewMember: { flex: 1, maxWidth: 96, alignItems: 'center', gap: 2 },
  crewName: { fontFamily: FONTS.text, fontSize: 14, lineHeight: 19, color: COLORS.ink },

  stats: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 22 },
  hits: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hitsLabel: { fontFamily: FONTS.text, fontSize: 15, lineHeight: 22, color: COLORS.ink },
  hitsValue: { fontFamily: FONTS.display, fontSize: 28, color: COLORS.ink },
  onNight: { color: COLORS.card },
  softOnNight: { color: COLORS.bg },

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
