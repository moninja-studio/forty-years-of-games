import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, type HostInstance } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { CONSOLE, type ConsolePart } from '../data/balance';
import { Confetti } from './Confetti';
import { COVER_ASPECT, coverHeight } from './GameCover';
import { COLORS, FONTS, LINE, SKILL_COLOR, SKILL_TINT, USE_NATIVE_DRIVER } from './theme';
import { toothedRound, usePulse } from './Shine';

/**
 * جهازك على الرف (3ب، خطوة 2): دكّانك نفسه صار جهاز. مظلته فوق، وشاشته هي الشبّاك، وتحتها المعالج والسماعة، ويده موصولة بسلك.
 * يتركّب قدّامك: خط متقطع ← جسم خام فيه أماكن ← كل قطعة بلونها ← يكتمل فتنزل مظلته المخططة ويصحى وجهه.
 */

/** الرسمة على عرض 100، وطولها مثل الغلاف. */
const TALL = 100 * COVER_ASPECT;
type PartId = ConsolePart['id'];

const PAD = 'M27 101H73C86 101 92 111 91.5 119.5C91 127 82 127.5 77 121.5L73.5 118H26.5L23 121.5C18 127.5 9 127 8.5 119.5C8 111 14 101 27 101z';
/** حدود كل قطعة: منها وسطها وقت الطيران، وقصّها لحالها على اللوحة. */
const SPOTS: Record<PartId, { x: number; y: number; w: number; h: number }> = {
  screen: { x: 16, y: 25, w: 68, h: 36 },
  chip: { x: 16, y: 66, w: 32, h: 24 },
  speaker: { x: 55, y: 65, w: 26, h: 26 },
  pad: { x: 8, y: 101, w: 84, h: 25 },
};
const GLASS = { x: 22, y: 30.5, w: 56, h: 25 };
const SCALLOP = 94 / 5;
/** المظلة: 5 شرايط نهايتها مدوّرة. */
const strip = (i: number) => `M${3 + i * SCALLOP} 3H${3 + (i + 1) * SCALLOP}V13a${SCALLOP / 2} ${SCALLOP / 2} 0 0 1 ${-SCALLOP} 0z`;
const AWNING = [0, 1, 2, 3, 4].map(strip);

/** شكل القطعة: نفسه للمكان الفاضي وللقطعة المركّبة. */
function Shape({ id, ...paint }: { id: PartId; fill: string; stroke: string; strokeWidth: number; strokeDasharray?: string }) {
  const { x, y, w, h } = SPOTS[id];
  const pen = { ...paint, strokeLinejoin: 'round' as const };
  if (id === 'pad') return <Path d={PAD} {...pen} />;
  if (id === 'speaker') return <Circle cx={x + w / 2} cy={y + h / 2} r={w / 2} {...pen} />;
  if (id === 'chip') return <Rect x={x + 5} y={y + 1} width={w - 10} height={h - 2} rx={3} {...pen} />;
  return <Rect x={x} y={y} width={w} height={h} rx={7} {...pen} />;
}

/** القطعة المركّبة: لون تخصصها، وتفصيلها. line = لون الحد (أبيض على لوحة الحبر). */
function Fitted({ id, color, line = COLORS.ink }: { id: PartId; color: string; line?: string }) {
  return (
    <>
      {id === 'chip' && <Path d="M16 71.5H48M16 78H48M16 84.5H48" stroke={line} strokeWidth={3.4} strokeLinecap="round" />}
      <Shape id={id} fill={color} stroke={line} strokeWidth={4} />
      {id === 'chip' && <Rect x={27} y={73} width={10} height={10} rx={2} fill={COLORS.card} />}
      {id === 'screen' && (
        <>
          <Rect x={GLASS.x} y={GLASS.y} width={GLASS.w} height={GLASS.h} rx={4} fill={COLORS.ink} />
          <Path d="M29 48L39 37M37 49L43 42.5" stroke={COLORS.track} strokeWidth={3.4} strokeLinecap="round" />
        </>
      )}
      {id === 'speaker' && (
        <>
          <Circle cx={68} cy={78} r={7} fill={COLORS.ink} />
          <Circle cx={68} cy={78} r={2.6} fill={COLORS.card} />
        </>
      )}
      {id === 'pad' && (
        <>
          <Path d="M23.5 110.5H36.5M30 104V117" stroke={COLORS.card} strokeWidth={4.6} strokeLinecap="round" />
          <Circle cx={65} cy={112.5} r={4} fill={COLORS.card} />
          <Circle cx={76} cy={108.5} r={4} fill={COLORS.card} />
        </>
      )}
    </>
  );
}

/** من وين تطير القطعة: مكان الإفلات من نص قاعدة الخانة (يمين موجب، وتحت موجب). */
export interface DropPoint {
  dx: number;
  dy: number;
}

/** طبقة من الرسمة: كلها بنفس المقاس، فتركب على بعض. */
const Layer = ({ size, children }: { size: number; children: ReactNode }) => (
  <Svg width={size} height={coverHeight(size)} viewBox={`0 0 100 ${TALL}`} style={StyleSheet.absoluteFill} pointerEvents="none">
    {children}
  </Svg>
);

function Part({ part, size, fresh, from }: { part: ConsolePart; size: number; fresh: boolean; from?: DropPoint | null }) {
  const { x, y, w, h } = SPOTS[part.id];
  // تطير من تحت الإصبع لمكانها: كبيرة وترجع لقدّها
  const land = useRef(new Animated.Value(fresh ? 0 : 1)).current;
  useEffect(() => {
    if (fresh) Animated.spring(land, { toValue: 1, speed: 10, bounciness: 9, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [fresh, land]);
  // وسط القطعة داخل الرسمة: منه تنحسب المسافة، وحوله تكبر
  const [cx, cy] = [((x + w / 2) * size) / 100, ((y + h / 2) * size) / 100];
  const start = from ? { x: from.dx + size / 2 - cx, y: from.dy + coverHeight(size) - cy } : { x: 0, y: 0 };
  const slide = (by: number) => land.interpolate({ inputRange: [0, 1], outputRange: [by, 0] });
  return (
    <Animated.View testID={`part-${part.id}`} style={[StyleSheet.absoluteFill, { transformOrigin: [cx, cy, 0], transform: [{ translateX: slide(start.x) }, { translateY: slide(start.y) }, { scale: land.interpolate({ inputRange: [0, 1], outputRange: [1.9, 1] }) }] }]}>
      <Layer size={size}>
        <Fitted id={part.id} color={SKILL_COLOR[part.skill]} />
      </Layer>
    </Animated.View>
  );
}

/** القطعة لحالها، جنب اسمها على اللوحة وأنت شايل كيسها. */
export function PartIcon({ part, size }: { part: ConsolePart; size: number }) {
  const { x, y, w, h } = SPOTS[part.id];
  // المعالج والسماعة أقصر من الشاشة واليد: ياخذون نفس الارتفاع تقريباً
  const width = w > 50 ? size : size * 0.78;
  return (
    <Svg width={width} height={(width * (h + 6)) / (w + 6)} viewBox={`${x - 3} ${y - 3} ${w + 6} ${h + 6}`} pointerEvents="none">
      <Fitted id={part.id} color={SKILL_COLOR[part.skill]} line={COLORS.card} />
    </Svg>
  );
}

/**
 * الجهاز لحاله. 0 = خط متقطع، و1 إلى 3 = جسم خام وقطعه، و4 = مدهون وصاحي.
 * wake = 0 كامل ونايم و1 صاحي (لحظة الاكتمال)، وبدونه صاحي على طول.
 */
export function ConsoleArt({ parts, size, from, wake }: { parts: number; size: number; from?: DropPoint | null; wake?: Animated.Value | 'asleep' }) {
  const [had] = useState(parts);
  const whole = parts >= CONSOLE.PARTS.length;
  const awake = whole && wake !== 'asleep';
  const t = typeof wake === 'object' ? wake : null;
  const raw = parts === 0;
  const outline = raw ? { stroke: COLORS.inkSoft, strokeWidth: 3.6, strokeDasharray: '7 5' } : { stroke: COLORS.ink, strokeWidth: 4 };
  return (
    <View style={{ width: size, height: coverHeight(size) }}>
      <Layer size={size}>
        {parts >= CONSOLE.PARTS.length && <Path d="M50 90V104" stroke={COLORS.ink} strokeWidth={4.5} />}
        <Rect x={9} y={10} width={82} height={84} rx={8} fill={whole ? COLORS.card : COLORS.slot} strokeLinejoin="round" {...outline} />
        {!awake || t ? <Path d={AWNING.join('')} fill={raw ? COLORS.slot : COLORS.track} stroke={raw ? COLORS.inkSoft : COLORS.ink} strokeWidth={3} strokeLinejoin="round" /> : null}
        {CONSOLE.PARTS.map((part, i) => {
          if (i < parts) return null;
          // المكان الجاي منوّر بلون تخصصه، واللي بعده باهت: العين تعرف وش تشتري
          const next = i === parts;
          return <Shape key={part.id} id={part.id} fill={next ? SKILL_TINT[part.skill] : raw ? 'none' : COLORS.track} stroke={next ? COLORS.ink : COLORS.inkSoft} strokeWidth={next ? 3.4 : 2.4} strokeDasharray={next ? '6 4' : '4 4'} />;
        })}
      </Layer>
      {awake && (
        <Animated.View style={[StyleSheet.absoluteFill, t && { transformOrigin: [size / 2, size * 0.03, 0], transform: [{ scaleY: t }] }]}>
          <Layer size={size}>
            {AWNING.map((d, i) => (
              <Path key={d} d={d} fill={i % 2 ? COLORS.card : COLORS.brand} stroke={COLORS.ink} strokeWidth={3} strokeLinejoin="round" />
            ))}
          </Layer>
        </Animated.View>
      )}
      {CONSOLE.PARTS.slice(0, parts).map((part, i) => (
        <Part key={part.id} part={part} size={size} fresh={i >= had} from={from} />
      ))}
      {awake && (
        <Animated.View testID="console-face" style={[StyleSheet.absoluteFill, t && { opacity: t.interpolate({ inputRange: [0, 0.35, 0.36, 0.55, 0.56, 1], outputRange: [0, 0, 1, 1, 0.4, 1], extrapolate: 'clamp' }) }]}>
          <Layer size={size}>
            <Rect x={GLASS.x} y={GLASS.y} width={GLASS.w} height={GLASS.h} rx={4} fill={COLORS.glow} />
            <Circle cx={38} cy={39.5} r={3.8} fill={COLORS.ink} />
            <Circle cx={62} cy={39.5} r={3.8} fill={COLORS.ink} />
            <Path d="M42 46.5q8 7 16 0" fill="none" stroke={COLORS.ink} strokeWidth={3.6} strokeLinecap="round" />
          </Layer>
        </Animated.View>
      )}
    </View>
  );
}

export interface ConsoleSlotView {
  parts: number;
  /** تحت الجهاز على الخشبة: «0 من 4»، أو سعر القطعة الجاية، أو «جهازك جاهز». */
  label: string;
  /** الرصيد يكفي: السعر يلمع. */
  payable?: boolean;
  /** كيس يقدر يشتري بيدك: الجهاز ينبض «هنا». */
  target?: boolean;
  over?: boolean;
  /** يعرّف بنفسه: ينبض مع سطر «اجمع 4 قطع». */
  hello?: boolean;
  /** وين انفلت آخر كيس: منه تطير القطعة. */
  from?: DropPoint | null;
  /** لحظة الاكتمال (ConsoleHero): 'asleep' = القطعة الأخيرة تركب وهو نايم، و'out' = طلع من الرف. */
  moment?: 'asleep' | 'out' | null;
  onView?(view: HostInstance | null): void;
  /** معه الأربع: لمسته تختار «اصنع جهازك». */
  onPress?(): void;
}

/** مكان الجهاز على الرف: الخانة كلها هدف الكيس. */
export function ConsoleSlot({ view: { parts, label, target, over, hello, from, moment, onView, onPress }, cover }: { view: ConsoleSlotView; cover: number }) {
  const pop = useRef(new Animated.Value(1)).current;
  const out = moment === 'out';
  const [seen] = useState(() => ({ parts, out }));
  useEffect(() => {
    // ركبت قطعة، أو رجع للرف بعد احتفاله
    const back = seen.out && !out;
    if (seen.parts === parts && !back) {
      seen.out = out;
      return;
    }
    seen.parts = parts;
    seen.out = out;
    pop.setValue(0.82);
    Animated.spring(pop, { toValue: 1, speed: 12, bounciness: 20, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [out, parts, pop, seen]);
  return (
    <View ref={onView} collapsable={false} testID="console" accessibilityLabel={`جهازك: ${parts} من ${CONSOLE.PARTS.length}. ${label}`} style={[styles.slot, target && styles.slotTarget, target && over && styles.slotOver]}>
      {onPress && <Pressable testID="console-pick" accessibilityRole="button" accessibilityLabel="اصنع جهازك" onPress={onPress} style={styles.slotPress} />}
      <Animated.View style={{ pointerEvents: 'none', transformOrigin: 'bottom', opacity: out ? 0 : 1, transform: [{ scale: pop }] }}>
        <Beat on={!!(target || hello)}>
          <ConsoleArt parts={parts} size={cover} from={from} wake={moment ? 'asleep' : undefined} />
        </Beat>
      </Animated.View>
    </View>
  );
}

/** نبضة «هنا». نفس الشجرة دايماً: لو الرسمة تنركب من جديد وقت الإفلات، القطعة تطلع في مكانها بدون ما تطير. */
function Beat({ on, children }: { on: boolean; children: ReactNode }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on) return;
    const to = (toValue: number) => Animated.timing(pulse, { toValue, duration: 300, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER });
    const loop = Animated.loop(Animated.sequence([to(1), to(0)]));
    loop.start();
    return () => {
      loop.stop();
      pulse.setValue(0);
    };
  }, [on, pulse]);
  return <Animated.View style={{ transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] }) }] }}>{children}</Animated.View>;
}

/** مسار «جهازك جاهز!»: نص قاعدة الجهاز على الرف، ونص المكان اللي يحتفل فيه، ومقاسيه. */
export interface HeroPath {
  from: { x: number; y: number };
  to: { x: number; y: number };
  small: number;
  big: number;
}

/** القطعة الأخيرة تركب أول، وبعدها يطلع، ويقعد لين تشوفه، ويرجع. */
const HERO = { wait: 620, out: 440, stay: 1900, back: 380 };

/**
 * «جهازك جاهز!»: هدف اللعبة. الجهاز يطلع من الرف لنصه ويكبر، ومظلته تنزل ووجهه يصحى، ووراه نجمة ضو وقصاصات، وينط مرتين ويرجع مكانه.
 * ما ياخذ لمسات: اللاعب يكمّل لعبه لو ما يبي ينتظر.
 */
export function ConsoleHero({ path: { from, to, small, big }, onOut, onBack }: { path: HeroPath; onOut(): void; onBack(): void }) {
  const [shown, setShown] = useState(false);
  const go = useRef(new Animated.Value(0)).current;
  const wake = useRef(new Animated.Value(0)).current;
  const rays = useRef(new Animated.Value(0)).current;
  const hop = useRef(new Animated.Value(0)).current;
  const paper = useRef(new Animated.Value(0)).current;
  const spin = usePulse(1600);
  const calls = useRef({ onOut, onBack });
  calls.current = { onOut, onBack };
  useEffect(() => {
    const move = (v: Animated.Value, toValue: number, duration: number, easing: (n: number) => number) => Animated.timing(v, { toValue, duration, easing, useNativeDriver: USE_NATIVE_DRIVER });
    const jump = () => Animated.sequence([move(hop, 1, 150, Easing.out(Easing.quad)), move(hop, 0, 170, Easing.in(Easing.quad))]);
    const show = Animated.sequence([
      move(go, 1, HERO.out, Easing.out(Easing.back(1.5))),
      Animated.parallel([
        move(wake, 1, 380, Easing.out(Easing.back(1.8))),
        move(rays, 1, 320, Easing.out(Easing.back(1.6))),
        move(paper, 1, 1500, Easing.linear),
        Animated.sequence([Animated.delay(420), jump(), Animated.delay(60), jump()]),
        Animated.delay(HERO.stay),
      ]),
      Animated.parallel([move(rays, 0, 200, Easing.in(Easing.quad)), move(go, 0, HERO.back, Easing.inOut(Easing.quad))]),
    ]);
    const timer = setTimeout(() => {
      setShown(true);
      calls.current.onOut();
      show.start(({ finished }) => finished && calls.current.onBack());
    }, HERO.wait);
    return () => {
      clearTimeout(timer);
      show.stop();
    };
  }, [go, hop, paper, rays, wake]);
  if (!shown) return null;
  const h = coverHeight(big);
  const burst = Math.round(h * 1.34);
  const slide = (by: number) => go.interpolate({ inputRange: [0, 1], outputRange: [by, 0] });
  return (
    <View testID="console-hero" style={[styles.hero, { left: to.x, top: to.y }]}>
      <Animated.View style={{ position: 'absolute', left: -burst / 2, top: -burst / 2, opacity: rays.interpolate({ inputRange: [0, 0.1], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ scale: rays.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }, { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['-6deg', '6deg'] }) }] }}>
        <Svg width={burst} height={burst} pointerEvents="none">
          <Path d={toothedRound(burst, 16, burst * 0.075)} fill={COLORS.glow} stroke={COLORS.ink} strokeWidth={LINE} strokeLinejoin="round" />
        </Svg>
      </Animated.View>
      <Animated.View
        style={{
          position: 'absolute',
          left: -big / 2,
          top: -h / 2,
          transformOrigin: 'bottom',
          transform: [
            { translateX: slide(from.x - to.x) },
            { translateY: slide(from.y - to.y - h / 2) },
            { translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -14] }) },
            { scale: go.interpolate({ inputRange: [0, 1], outputRange: [small / big, 1] }) },
          ],
        }}
      >
        <ConsoleArt parts={CONSOLE.PARTS.length} size={big} wake={wake} />
      </Animated.View>
      <View testID="console-party" style={styles.party}>
        <Confetti t={paper} spread={1.5} />
      </View>
    </View>
  );
}

/** النص تحت الجهاز على خشبة الرف. */
export function ConsoleTag({ label, payable, small }: { label: string; payable?: boolean; small: boolean }) {
  return (
    <View style={[styles.tag, payable && styles.tagPayable]}>
      <Text testID="console-label" numberOfLines={1} style={[styles.tagText, small && styles.tagTextSmall, payable && styles.tagTextPayable]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { alignSelf: 'stretch', height: '100%', alignItems: 'center', justifyContent: 'flex-end', borderRadius: 8 },
  slotPress: { ...StyleSheet.absoluteFill },
  slotTarget: { backgroundColor: COLORS.glow },
  slotOver: { borderWidth: LINE, borderColor: COLORS.ink },
  hero: { position: 'absolute', width: 0, height: 0, pointerEvents: 'none' },
  party: { position: 'absolute', left: 0, top: -30 },
  tag: { paddingHorizontal: 4, borderRadius: 5 },
  tagPayable: { borderWidth: 1.5, borderColor: COLORS.ink, backgroundColor: COLORS.glow },
  tagText: { fontFamily: FONTS.text, fontSize: 12.5, lineHeight: 17, color: COLORS.onBrand },
  tagTextSmall: { fontSize: 11.5 },
  tagTextPayable: { color: COLORS.ink },
});
