/**
 * قطع الدكّان المشتركة بين الشاشات: الجدار والأرضية، والتقويم، والصندوق (الرصيد)، والشبّاك.
 * كلها SVG وأشكال، وما تاخذ أي لمسة.
 */
import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { Era } from '../data/balance';
import { eraSkills } from '../engine/run';
import { GenreIcon } from './icons';
import { signed, useCountTo } from './numbers';
import { TaskSquare } from './TaskTile';
import { COLORS, COVER_TONES, ERA_NAME, FONTS, GENRE_NAME, LINE, MOTION, SHOP, SKILL_NAME, USE_NATIVE_DRIVER, hardShadow } from './theme';

const SKIRTING = 8;

/** بلاط يبعد لورا: خطوطه تلتقي فوق الأرضية. */
function floorPath(w: number, h: number): string {
  const vy = -h * 1.5;
  const rows = [0, h * 0.2, h * 0.5, h];
  const step = 74;
  const n = Math.ceil((w / 2 / step) * ((h - vy) / -vy)) + 1;
  const x = (i: number, y: number) => (w / 2 + (i * step * (y - vy)) / (h - vy)).toFixed(1);
  let d = '';
  for (let r = 0; r < rows.length - 1; r++) {
    const [a, b] = [rows[r], rows[r + 1]];
    for (let i = -n; i < n; i++) {
      if ((i + r) % 2 !== 0) continue;
      d += `M${x(i, a)} ${a.toFixed(1)}L${x(i + 1, a)} ${a.toFixed(1)}L${x(i + 1, b)} ${b.toFixed(1)}L${x(i, b)} ${b.toFixed(1)}z`;
    }
  }
  return d;
}

/**
 * جدار الدكّان (أو المحل) وأرضيته، ورا كل شاشة. القياس من تحت، فالمكاتب دايماً واقفة على الأرض
 * مهما كان طول الجوال. hq = رقم المقر: حافة المحل السفلى خشب مثل لافتته.
 */
export const Backdrop = memo(function Backdrop({ hq, floor, dado = 0 }: { hq: number; floor: number; dado?: number }) {
  const { width } = useWindowDimensions();
  return (
    <View style={styles.backdrop}>
      {dado > 0 && <View style={[styles.dado, { bottom: floor, height: dado }]} />}
      <View style={[styles.floor, { height: floor }]}>
        <Svg width={width} height={floor} pointerEvents="none">
          <Path d={floorPath(width, floor)} fill={SHOP.tileDark} />
        </Svg>
      </View>
      <View style={[styles.skirting, { bottom: floor - LINE }, hq > 0 && styles.woodSkirting]} />
    </View>
  );
});

/** تقويم الجدار: السنة. لو تغيّرت (from) تنقلب الورقة قدّامك: الزمن يمشي. */
export function YearPage({ year, from = year, height, testID, label }: { year: number; from?: number; height: number; testID: string; label?: string }) {
  const [shown, setShown] = useState(from);
  const flip = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (shown === year) return;
    const half = (toValue: number, easing: (n: number) => number) =>
      Animated.timing(flip, { toValue, duration: MOTION.page / 2, easing, useNativeDriver: USE_NATIVE_DRIVER });
    const close = Animated.sequence([Animated.delay(380), half(0, Easing.in(Easing.quad))]);
    close.start(({ finished }) => {
      if (!finished) return;
      setShown(year);
      half(1, Easing.out(Easing.back(2))).start();
    });
    return () => close.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year]);
  const top = Math.round(height * 0.24);
  const font = height * 0.6;
  return (
    <View style={[styles.page, { height, width: height * 1.72 }]} accessibilityLabel={label}>
      <View style={[styles.pageTop, { height: top }]}>
        <View style={styles.ring} />
        <View style={styles.ring} />
      </View>
      <Animated.View style={[styles.pageBody, { transform: [{ scaleY: flip }] }]}>
        <Text testID={testID} style={[styles.pageYear, { fontSize: font, lineHeight: height - top - LINE * 2 }]}>
          {shown}
        </Text>
      </Animated.View>
    </View>
  );
}

/**
 * المصاريف اللي تنخصم بعد كل لعبة (رواتب وإيجار). preview = كم تصير لو وظّفت اللي بيدك:
 * اللاعب يعرف الراتب الجديد قبل ما يفلت.
 */
export function BillTag({ value, preview, height }: { value: number; preview: number | null; height: number }) {
  const pop = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    pop.setValue(1.18);
    Animated.spring(pop, { toValue: 1, speed: 20, bounciness: 12, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [value, pop]);
  const next = preview !== null;
  return (
    <Animated.View
      testID="bill"
      accessibilityLabel={next ? `المصاريف تصير ${preview} كل لعبة` : `المصاريف ${value} كل لعبة`}
      style={[styles.bill, { height, transform: [{ scale: pop }] }, next && styles.billNext]}
    >
      <Text style={[styles.billLabel, next && styles.billLabelNext]}>{next ? 'المصاريف تصير' : 'المصاريف كل لعبة'}</Text>
      <Text style={[styles.billValue, next && styles.billValueNext]}>{next ? preview : value}</Text>
    </Animated.View>
  );
}

/** الصندوق: شاشة حبر وعليها الرصيد. نفسه في الدكّان والحساب والنهاية. */
export function CashBox({ value, height, testID, delta }: { value: number; height: number; testID: string; delta?: { id: number; amount: number } | null }) {
  const shown = useCountTo(value, MOTION.spend);
  const float = useRef(new Animated.Value(1)).current;
  const id = delta?.id;
  useEffect(() => {
    if (id === undefined) return;
    float.setValue(0);
    Animated.timing(float, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [id, float]);
  return (
    <View>
      <View style={[styles.cash, { height }]}>
        <Text style={styles.cashLabel}>الرصيد</Text>
        <Text testID={testID} style={[styles.cashValue, { fontSize: height * 0.6, lineHeight: height * 0.86 }]}>
          {signed(shown)}
        </Text>
      </View>
      {delta && (
        <Animated.View
          style={[
            styles.delta,
            {
              opacity: float.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 1, 0] }),
              transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [8, -6] }) }],
            },
          ]}
        >
          <Text style={styles.deltaText}>{signed(delta.amount, true)}</Text>
        </Animated.View>
      )}
    </View>
  );
}

/** لافتة العصر الجديد: تنزل فوق الرف، وفيها الجديد (التخصص والنوع)، وتطلع لحالها. ما تاخذ لمسات. */
export function EraBanner({ from, era, year, width }: { from: Era; era: Era; year: number; width: number }) {
  const t = useRef(new Animated.Value(0)).current;
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const go = (toValue: number, duration: number, easing: (n: number) => number) =>
      Animated.timing(t, { toValue, duration, easing, useNativeDriver: USE_NATIVE_DRIVER });
    const show = Animated.sequence([
      Animated.delay(MOTION.eraDelay),
      go(1, 420, Easing.out(Easing.back(1.4))),
      Animated.delay(MOTION.eraStay),
      go(0, 260, Easing.in(Easing.quad)),
    ]);
    show.start(({ finished }) => finished && setGone(true));
    return () => show.stop();
  }, [t]);
  if (gone) return null;
  const skills = eraSkills(era).filter((s) => !eraSkills(from).includes(s));
  const genres = era.genres.map((g) => g.genre).filter((g) => !from.genres.some((x) => x.genre === g));
  return (
    <Animated.View
      testID="era-banner"
      style={[styles.era, { width, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [-260, 0] }) }] }]}
    >
      <Text style={styles.eraYear}>{year}</Text>
      <Text style={styles.eraName}>{ERA_NAME[era.id]}</Text>
      <View style={styles.eraNew}>
        {skills.map((s) => (
          <View key={s} style={styles.eraItem}>
            <TaskSquare skill={s} size={30} />
            <Text style={styles.eraText}>{SKILL_NAME[s].task}</Text>
          </View>
        ))}
        {genres.map((g) => (
          <View key={g} style={styles.eraItem}>
            <GenreIcon genre={g} size={30} color={COLORS.card} hole={COLORS.ink} />
            <Text style={styles.eraText}>{GENRE_NAME[g]}</Text>
          </View>
        ))}
      </View>
    </Animated.View>
  );
}

/**
 * شبّاك على السوق. لو فيه مكتب فاضي ينفتح مكانه باب المرشّحين (CandidateDoor): نفس المستطيل.
 * لون السما يتغير من مشروع لمشروع (صبح، عصر، ليل): الوقت يمشي برا.
 */
export const ShopWindow = memo(function ShopWindow({ width, height, day }: { width: number; height: number; day: number }) {
  const tone = COVER_TONES.adventure[day % 3];
  const night = day % 3 === 2;
  return (
    <View style={[styles.window, { width, height }]}>
      <Svg width={width - 14} height={height - 18} viewBox="0 0 100 90" preserveAspectRatio="xMidYMax slice" pointerEvents="none">
        <Rect width={100} height={90} fill={tone.sky} />
        <Circle cx={74} cy={22} r={9} fill={tone.pop} />
        <Path d="M-5 90V46H14V36H34V52H46V90zM60 90V44H78V54H105V90z" fill={tone.far} />
        <Path d="M28 90V58H72V90z" fill={COLORS.card} stroke={COLORS.ink} strokeWidth={3} strokeLinejoin="round" />
        <Path d="M36 90V78a6 6 0 0 1 12 0V90zM54 90V78a6 6 0 0 1 12 0V90z" fill={COLORS.ink} />
        <Path d="M22 58H78L72 68H28z" fill={COLORS.brand} stroke={COLORS.ink} strokeWidth={3} strokeLinejoin="round" />
        <Path d="M6 58h4M6 66h4M18 60h4M84 62h4M84 70h4M92 62h4" stroke={night ? tone.light : tone.ground} strokeWidth={4} />
      </Svg>
      <View style={styles.windowBarV} />
      <View style={styles.windowBarH} />
      <View style={styles.sill} />
    </View>
  );
});

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  dado: { position: 'absolute', left: 0, right: 0, backgroundColor: SHOP.dado, borderTopWidth: 2, borderTopColor: COLORS.track },
  floor: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: SHOP.tile, overflow: 'hidden', direction: 'ltr' },
  skirting: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: SKIRTING + LINE,
    backgroundColor: COLORS.brand,
    borderTopWidth: LINE,
    borderBottomWidth: LINE,
    borderColor: COLORS.ink,
  },
  woodSkirting: { backgroundColor: SHOP.wood },
  page: {
    borderRadius: 8,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    overflow: 'hidden',
    boxShadow: hardShadow(3, SHOP.shade),
  },
  pageTop: { flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center', backgroundColor: COLORS.brand },
  ring: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.card },
  pageBody: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.card },
  pageYear: { fontFamily: FONTS.display, color: COLORS.ink },
  cash: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 124,
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.ink,
    boxShadow: hardShadow(3, SHOP.shade),
  },
  cashLabel: { fontFamily: FONTS.text, fontSize: 14, lineHeight: 22, color: COLORS.track },
  cashValue: { fontFamily: FONTS.display, color: COLORS.card },
  // تحت الصندوق، فوق حافة الرف
  delta: {
    position: 'absolute',
    alignSelf: 'center',
    top: '78%',
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    pointerEvents: 'none',
  },
  deltaText: { fontFamily: FONTS.display, fontSize: 22, lineHeight: 30, color: COLORS.ink },
  bill: {
    minWidth: 92,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
  },
  billNext: { backgroundColor: COLORS.brand },
  billLabel: { fontFamily: FONTS.text, fontSize: 12, lineHeight: 14, color: COLORS.inkSoft },
  billLabelNext: { color: COLORS.onBrand },
  billValue: { fontFamily: FONTS.display, fontSize: 17, lineHeight: 17, color: COLORS.ink },
  billValueNext: { color: COLORS.onBrand },
  era: {
    position: 'absolute',
    top: 0,
    zIndex: 3, // فوق الخزانة
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: LINE,
    borderColor: COLORS.card,
    backgroundColor: COLORS.ink,
    boxShadow: hardShadow(6, SHOP.shade),
    pointerEvents: 'none',
  },
  eraYear: { fontFamily: FONTS.display, fontSize: 44, lineHeight: 52, color: COLORS.card },
  eraName: { fontFamily: FONTS.display, fontSize: 22, lineHeight: 32, color: COLORS.card },
  eraNew: { flexDirection: 'row', gap: 22, marginTop: 6 },
  eraItem: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  eraText: { fontFamily: FONTS.text, fontSize: 16, lineHeight: 24, color: COLORS.card },
  window: {
    alignItems: 'center',
    paddingTop: 5 - LINE,
    borderRadius: 8,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.brand,
    overflow: 'hidden',
    direction: 'ltr',
    pointerEvents: 'none',
  },
  windowBarV: { position: 'absolute', top: 0, bottom: 10, left: '50%', width: 5, marginLeft: -2.5, backgroundColor: COLORS.brand },
  windowBarH: { position: 'absolute', left: 0, right: 0, top: '40%', height: 5, backgroundColor: COLORS.brand },
  sill: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 9, borderTopWidth: LINE, borderTopColor: COLORS.ink, backgroundColor: COLORS.card },
});
