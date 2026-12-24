/**
 * قطع الدكّان المشتركة بين الشاشات: الجدار والأرضية، والتقويم، والمصاريف، والصندوق (الرصيد)، والشبّاك.
 * كلها SVG وأشكال، وما تاخذ أي لمسة.
 */
import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { yearAt, type Outlook } from '../engine/run';
import { feel } from './feel';
import { gameForm } from './GameCover';
import { fitMoney, moneyParts, useCountTo } from './numbers';
import { AlertIcon, CheckIcon, isGrave, Tape } from './Risk';
import { dateText, monthName } from './words';
import { COLORS, COVER_TONES, FONTS, LINE, MOTION, SHOP, USE_NATIVE_DRIVER, fixture, hardShadow } from './theme';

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

/** ألواح أرضية المحل: خطوط طويلة تبعد لورا، لوح فاتح ولوح غامق، ووصلاتها مو على خط واحد. */
function planksPath(w: number, h: number): { dark: string; seams: string } {
  const vy = -h * 1.5;
  const step = 46;
  const n = Math.ceil((w / 2 / step) * ((h - vy) / -vy)) + 1;
  const x = (i: number, y: number) => (w / 2 + (i * step * (y - vy)) / (h - vy)).toFixed(1);
  let dark = '';
  let seams = '';
  for (let i = -n; i < n; i++) {
    if (i % 2 === 0) dark += `M${x(i, 0)} 0L${x(i + 1, 0)} 0L${x(i + 1, h)} ${h}L${x(i, h)} ${h}z`;
    const y = h * [0.16, 0.62, 0.34, 0.82][((i % 4) + 4) % 4];
    seams += `M${x(i, y)} ${y.toFixed(1)}L${x(i + 1, y)} ${y.toFixed(1)}`;
  }
  return { dark, seams };
}

/** أشكال ورق جدار 1993: مثلث، وموجة، ودوائر، وقوس. كل شكل في مربع 40×40 وله لون. */
const MURAL = [
  (x: number, y: number) => `M${x + 6} ${y + 30}L${x + 20} ${y + 6}L${x + 34} ${y + 30}z`,
  (x: number, y: number) => `M${x + 2} ${y + 14}q5 -9 10 0t10 0t10 0v7q-5 9 -10 0t-10 0t-10 0z`,
  (x: number, y: number) => `M${x + 8} ${y + 20}a12 12 0 1 1 24 0a12 12 0 1 1 -24 0zM${x + 14} ${y + 20}a6 6 0 1 0 12 0a6 6 0 1 0 -12 0z`,
  (x: number, y: number) => `M${x + 4} ${y + 28}a16 16 0 0 1 32 0z`,
  (x: number, y: number) => `M${x + 14} ${y + 6}h9v10h10v9h-10v10h-9v-10h-10v-9h10z`,
];

/** نص الجدار فاضي: هناك أسماء الألعاب والعداد، والأشكال على الجنبين بس. */
const MURAL_CLEAR = 104;

function muralPaths(w: number, h: number): string[] {
  const out = SHOP.mural.map(() => '');
  const [dx, dy] = [74, 62];
  for (let r = 0; r * dy < h; r++)
    for (let c = -1; c * dx < w; c++) {
      const k = r * 3 + c * 2 + 20;
      const x = c * dx + (r % 2 ? 37 : 0);
      if (Math.abs(x + 20 - w / 2) < MURAL_CLEAR) continue;
      out[k % out.length] += MURAL[(r * 2 + c + 10) % MURAL.length](x, r * dy + 4);
    }
  return out;
}

/** لوح الزجاج في البرج. */
const PANE = 98;

/** أسطح المدينة من فوق: [بداية، عرض، ارتفاع من نص الجدار]. تتكرر كل 392 نقطة (4 ألواح). */
const CITY_FAR = [[0, 46, 0.5], [46, 34, 0.68], [98, 52, 0.42], [150, 30, 0.6], [196, 40, 0.76], [240, 54, 0.46], [304, 30, 0.64], [340, 52, 0.54]] as const;
const CITY_NEAR = [[14, 40, 0.34], [70, 48, 0.24], [128, 34, 0.42], [172, 56, 0.2], [236, 38, 0.36], [286, 44, 0.26], [342, 40, 0.4]] as const;

/** جدار البرج زجاج كامل: المدينة تحتك بدرجتين، وعواميد حديد رفيعة تقسم الألواح. */
function towerPaths(w: number, h: number): { far: string; near: string; bars: string } {
  const x0 = w / 2 - PANE * 6;
  const row = (list: readonly (readonly [number, number, number])[]) => {
    let d = '';
    for (let k = 0; k * 392 < w + PANE * 4; k++) for (const [x, bw, up] of list) d += `M${x0 + k * 392 + x} ${h}v${-(h * 0.62 * up).toFixed(0)}h${bw}V${h}z`;
    return d;
  };
  let bars = `M0 ${(h * 0.3).toFixed(0)}H${w}`;
  for (let x = x0 % PANE; x < w; x += PANE) bars += `M${x} 0V${h}`;
  return { far: row(CITY_FAR), near: row(CITY_NEAR), bars };
}

/**
 * جدار الدكّان (أو المحل) وأرضيته، ورا كل شاشة. القياس من تحت، فالمكاتب دايماً واقفة على الأرض مهما كان طول الجوال.
 * المكان (hq): الدكّان بلاط وحافة خضراء، والمحل ألواح طويلة وتلبيس على الجدار وحافة خشب، والدور زجاج على المدينة وسجاد وحافة حديد.
 * والزمن (year): من 1993 الجدار عليه ورق بأشكال ملوّنة. الاثنين مستقلين: ممكن توصل 1999 وأنت في الدكّان.
 */
export const Backdrop = memo(function Backdrop({ hq, year, floor, dado = 0 }: { hq: number; year: number; floor: number; dado?: number }) {
  const { width, height } = useWindowDimensions();
  const shop = hq === 1;
  const tower = hq > 1;
  const wall = height - floor - dado;
  const glass = tower && wall > 0 ? towerPaths(width, wall) : null;
  const planks = shop ? planksPath(width, floor) : null;
  let panels = '';
  if (shop) for (let x = (width / 2) % 38; x < width; x += 38) panels += `M${x} 6V${dado}`;
  return (
    <View style={styles.backdrop}>
      {gameForm(year) !== 'cartridge' && !tower && wall > 0 && (
        <Svg width={width} height={wall} pointerEvents="none">
          {muralPaths(width, wall).map((d, i) => (
            <Path key={i} d={d} fill={SHOP.mural[i]} fillRule="evenodd" />
          ))}
        </Svg>
      )}
      {glass && (
        <Svg width={width} height={wall} pointerEvents="none">
          <Rect width={width} height={wall} fill={SHOP.glass} />
          <Path d={glass.far} fill={SHOP.cityFar} />
          <Path d={glass.near} fill={SHOP.city} />
          <Path d={glass.bars} stroke={COLORS.bg} strokeWidth={7} />
          <Path d={glass.bars} stroke={COLORS.track} strokeWidth={2} />
        </Svg>
      )}
      {dado > 0 && (
        <View style={[styles.dado, { bottom: floor, height: dado }, shop && styles.panelled]}>
          {shop && (
            <Svg width={width} height={dado} pointerEvents="none">
              <Path d={panels} stroke={SHOP.plankDark} strokeWidth={2.5} />
            </Svg>
          )}
        </View>
      )}
      <View style={[styles.floor, { height: floor }, shop && { backgroundColor: SHOP.plank }, tower && { backgroundColor: SHOP.carpet }]}>
        <Svg width={width} height={floor} pointerEvents="none">
          {planks ? (
            <>
              <Path d={planks.dark} fill={SHOP.plankDark} />
              <Path d={planks.seams} stroke={SHOP.shade} strokeWidth={2} />
            </>
          ) : (
            <Path d={floorPath(width, floor)} fill={tower ? SHOP.carpetDark : SHOP.tileDark} />
          )}
        </Svg>
      </View>
      <View style={[styles.skirting, { bottom: floor - LINE, backgroundColor: fixture(hq) }]} />
    </View>
  );
});

/**
 * ورقة التقويم: الشهر فوق والسنة تحته، بنفس المكان والمقاس في كل الشاشات (calendarBox). وقت الشغل تنقلب ورقة كل شهر قدّامك.
 */
export function CalendarPage({ month, width, height }: { month: number; width: number; height: number }) {
  const [shown, setShown] = useState(month);
  const flip = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (shown === month) return;
    if (yearAt(shown) !== yearAt(month)) feel.year();
    const half = (toValue: number, easing: (n: number) => number) =>
      Animated.timing(flip, { toValue, duration: MOTION.page / 2, easing, useNativeDriver: USE_NATIVE_DRIVER });
    const close = half(0, Easing.in(Easing.quad));
    close.start(({ finished }) => {
      if (!finished) return;
      setShown(month);
      half(1, Easing.out(Easing.back(2))).start();
    });
    return () => close.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);
  const top = Math.round(height * 0.46);
  return (
    <View testID="date" accessibilityLabel={`التاريخ ${dateText(month)}`} style={[styles.page, { height, width }]}>
      <Animated.View style={[styles.sheet, { transform: [{ scaleY: flip }] }]}>
        <View style={[styles.pageTop, { height: top }]}>
          <Text style={[styles.pageMonth, { fontSize: height * 0.35, lineHeight: height * 0.44 }]}>{monthName(shown)}</Text>
        </View>
        <View style={styles.pageBody}>
          <Text style={[styles.pageYear, { fontSize: height * 0.48, lineHeight: height - top - LINE * 2 }]}>{yearAt(shown)}</Text>
        </View>
      </Animated.View>
    </View>
  );
}

/** «412 ألف»: الرقم بخط اللافتات، ووحدته أصغر جنبه. */
export function Money({ value, size, color, plus, testID }: { value: number; size: number; color: string; plus?: boolean; testID?: string }) {
  const [n, unit] = moneyParts(value, plus);
  return (
    <Text testID={testID} numberOfLines={1} style={{ fontFamily: FONTS.display, fontSize: size, lineHeight: Math.round(size * 1.4), color, writingDirection: 'rtl' }}>
      {n} <Text style={{ fontFamily: FONTS.text, fontSize: Math.max(11, size * 0.58) }}>{unit}</Text>
    </Text>
  );
}

/** شريط التحذير على حافة خانة المصاريف. */
const TAPE_W = 9;

/**
 * المصاريف في الشهر (رواتب وإيجار)، وتنخصم لما تخلص الشغلة. look = الحال لو سويت اللي بيدك (preview)، أو الحال الحين.
 * خضراء بعلامة صح = الرصيد يغطيها. مثلث وشريط مخطط = الرصيد أقل منها، واللعبة الجاية لازم تغطي الفرق.
 */
export function BillTag({ look, preview, height }: { look: Outlook; preview: boolean; height: number }) {
  const pop = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  const danger = look.risk !== 'none';
  const grave = isGrave(look);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    pop.setValue(1.18);
    Animated.spring(pop, { toValue: 1, speed: 20, bounciness: grave ? 20 : 12, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [look.bill, look.risk, grave, pop]);
  const fine = preview && !danger;
  return (
    <Animated.View
      testID="bill"
      accessibilityLabel={`المصاريف ${preview ? 'تصير ' : ''}${look.bill} ألف في الشهر${danger ? '، والرصيد ما يغطيها' : ''}`}
      style={[styles.bill, { height, transform: [{ scale: pop }] }, fine && styles.billFine, danger && styles.billDanger]}
    >
      {danger && (
        <View style={styles.billTape}>
          <Tape width={TAPE_W} height={height} />
        </View>
      )}
      <Text style={[styles.billLabel, fine && styles.onGreen, danger && styles.inkText]}>{preview ? 'المصاريف تصير' : 'المصاريف'}</Text>
      <View style={styles.billRow}>
        {danger && <AlertIcon size={15} />}
        {fine && <CheckIcon size={15} color={COLORS.onBrand} />}
        <Text style={[styles.billValue, fine && styles.onGreen]}>{look.bill}</Text>
        <Text style={[styles.billUnit, fine && styles.onGreen]}>ألف في الشهر</Text>
      </View>
    </Animated.View>
  );
}

/** عرض الرقم ووحدته في الصندوق: أكبر من كذا يزاحم التقويم. */
const CASH_ROOM = { tight: 76, wide: 78 };

/** الصندوق: شاشة حبر وعليها الرصيد. نفسه في الدكّان والحساب. preview = كم يصير لو أفلتت اللي بيدك (دورة). */
export function CashBox({ value, height, testID, delta, preview }: { value: number; height: number; testID: string; delta?: { id: number; amount: number } | null; preview?: number }) {
  const shown = useCountTo(preview ?? value, MOTION.spend);
  // على 360 لافتة المصاريف وهي تحذّر عريضة، وكانت تطلع من الشاشة: الرصيد يصير سطرين مثل الشاشة القصيرة
  const { width } = useWindowDimensions();
  const tight = height < 40 || width < 375;
  const float = useRef(new Animated.Value(1)).current;
  const id = delta?.id;
  useEffect(() => {
    if (id === undefined) return;
    float.setValue(0);
    Animated.timing(float, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [id, float]);
  return (
    <View>
      <View style={[styles.cash, tight && styles.cashTight, { height }]}>
        <Text style={[styles.cashLabel, tight && styles.cashLabelTight]}>{preview === undefined ? 'الرصيد' : 'يصير'}</Text>
        <Money testID={testID} value={shown} size={fitMoney([preview ?? value], tight ? CASH_ROOM.tight : CASH_ROOM.wide, tight ? 18 : 26)} color={COLORS.card} />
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
          <Money value={delta.amount} size={21} color={COLORS.ink} plus />
        </Animated.View>
      )}
    </View>
  );
}

/**
 * شبّاك على السوق. لو فيه مكتب فاضي ينفتح مكانه باب المرشّحين (CandidateDoor): نفس المستطيل.
 * لون السما يتغير من مشروع لمشروع (صبح، عصر، ليل): الوقت يمشي برا. ومن الدور (hq) تشوف السوق نفسه من فوق.
 */
export const ShopWindow = memo(function ShopWindow({ width, height, day, hq }: { width: number; height: number; day: number; hq: number }) {
  const tone = COVER_TONES.adventure[day % 3];
  const night = day % 3 === 2;
  const paint = { backgroundColor: fixture(hq) };
  return (
    <View style={[styles.window, paint, { width, height }]}>
      <Svg width={width - 14} height={height - 18} viewBox="0 0 100 90" preserveAspectRatio="xMidYMax slice" pointerEvents="none">
        <Rect width={100} height={90} fill={tone.sky} />
        <Circle cx={74} cy={22} r={9} fill={tone.pop} />
        {hq > 1 ? (
          <>
            <Path d="M-5 90V40H12V28H30V48H40V34H52V90zM56 90V44H70V30H86V52H105V90z" fill={tone.far} />
            <Path d="M4 50h4M4 58h4M18 38h4M18 46h4M18 54h4M44 44h4M44 52h4M76 40h4M76 48h4M92 60h4" stroke={night ? tone.light : tone.ground} strokeWidth={4} />
            {/* دكّانك الأول تحت، صغير */}
            <Path d="M-5 90V74H42V66H62V90zM70 90V70H105V90z" fill={tone.ground} stroke={COLORS.ink} strokeWidth={2.4} strokeLinejoin="round" />
            <Path d="M10 90V68H34V90z" fill={COLORS.card} stroke={COLORS.ink} strokeWidth={2.4} strokeLinejoin="round" />
            <Path d="M7 62H37L34 69H10z" fill={COLORS.brand} stroke={COLORS.ink} strokeWidth={2.4} strokeLinejoin="round" />
          </>
        ) : (
          <>
            <Path d="M-5 90V46H14V36H34V52H46V90zM60 90V44H78V54H105V90z" fill={tone.far} />
            <Path d="M28 90V58H72V90z" fill={COLORS.card} stroke={COLORS.ink} strokeWidth={3} strokeLinejoin="round" />
            <Path d="M36 90V78a6 6 0 0 1 12 0V90zM54 90V78a6 6 0 0 1 12 0V90z" fill={COLORS.ink} />
            <Path d="M22 58H78L72 68H28z" fill={COLORS.brand} stroke={COLORS.ink} strokeWidth={3} strokeLinejoin="round" />
            <Path d="M6 58h4M6 66h4M18 60h4M84 62h4M84 70h4M92 62h4" stroke={night ? tone.light : tone.ground} strokeWidth={4} />
          </>
        )}
      </Svg>
      <View style={[styles.windowBarV, paint]} />
      {hq < 2 && <View style={[styles.windowBarH, paint]} />}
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
    borderTopWidth: LINE,
    borderBottomWidth: LINE,
    borderColor: COLORS.ink,
  },
  panelled: { overflow: 'hidden', borderTopWidth: 6, borderTopColor: SHOP.plankDark },
  page: {
    borderRadius: 8,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    overflow: 'hidden',
    boxShadow: hardShadow(3, SHOP.shade),
  },
  sheet: { flex: 1 },
  pageTop: { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.brand },
  pageMonth: { fontFamily: FONTS.text, color: COLORS.onBrand },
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
  // 320: الكلمة فوق الرقم مثل خانة المصاريف، فيبقى بين الثلاثة فراغ حتى مع «1.94 مليون»
  cashTight: { flexDirection: 'column', justifyContent: 'center', minWidth: 92, paddingHorizontal: 9, gap: 0 },
  cashLabelTight: { fontSize: 12, lineHeight: 13, marginBottom: -4 },
  cashLabel: { fontFamily: FONTS.text, fontSize: 14, lineHeight: 22, color: COLORS.track },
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
  bill: {
    minWidth: 92,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    overflow: 'hidden',
  },
  billFine: { backgroundColor: COLORS.brand },
  billDanger: { paddingRight: 8 + TAPE_W },
  billTape: { position: 'absolute', top: 0, bottom: 0, right: 0, borderLeftWidth: 2, borderLeftColor: COLORS.ink },
  inkText: { color: COLORS.ink },
  billRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  billLabel: { fontFamily: FONTS.text, fontSize: 12, lineHeight: 14, color: COLORS.inkSoft },
  billValue: { fontFamily: FONTS.display, fontSize: 17, lineHeight: 17, color: COLORS.ink },
  billUnit: { fontFamily: FONTS.text, fontSize: 12, lineHeight: 16, color: COLORS.inkSoft },
  onGreen: { color: COLORS.onBrand },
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
