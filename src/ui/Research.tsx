/**
 * قطع الأبحاث (3ب): اللمبة والمحرك جنب حلقة الوقت، والكيس ونص اللوحة في الدكّان.
 * اللمبة مدوّرة وعلى قرص حبر، والمحرك له فم مفتوح فوق: ولا واحد منهم مربع، فما ينقرون «مهمة».
 */
import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, Text, View, type HostInstance } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { RESEARCH } from '../data/balance';
import { secondsToTicks } from '../engine/project';
import type { Point } from './DragHint';
import { feel } from './feel';
import { LampIcon } from './icons';
import { Ring } from './Ring';
import { useFrameValue, type ProjectRunner } from './runner';
import { COLORS, FONTS, LINE, MOTION, SHOP, USE_NATIVE_DRIVER, hardShadow } from './theme';
import { useFingerDrag } from './useFingerDrag';

export const LAMP = 52;
/** بُعد الأشعة عن قرص اللمبة. */
const RAYS_OUT = 11;
const LAMP_TICKS = secondsToTicks(RESEARCH.LAMP_SECONDS);
/** آخر جزء من عمرها (≈ 1.4 ث): ترمش «باطفي». */
const DYING = 0.31;

/** أشعة قصيرة حول القرص: ضو بحد حبر. */
const Rays = memo(function Rays({ size }: { size: number }) {
  const c = size / 2;
  const d = Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 + Math.PI / 10;
    const at = (r: number) => `${(c + r * Math.sin(a)).toFixed(1)} ${(c - r * Math.cos(a)).toFixed(1)}`;
    return `M${at(c - 8)}L${at(c - 3.2)}`;
  }).join('');
  return (
    <Svg width={size} height={size} pointerEvents="none">
      <Path d={d} stroke={COLORS.ink} strokeWidth={6.2} strokeLinecap="round" />
      <Path d={d} stroke={COLORS.glow} strokeWidth={2.6} strokeLinecap="round" />
    </Svg>
  );
});

/** اللمبة وهي منوّرة: قرص حبر، وحوله كم باقي وتطفي، وأشعة تنبض. وفي آخرها ترمش. */
function LitLamp({ runner }: { runner: ProjectRunner }) {
  const left = useFrameValue(runner, ({ project: { lamps, tick }, alpha }) => (lamps.held || lamps.next >= lamps.at.length ? 1 : Math.max(0, Math.min(1, 1 - (tick + alpha - lamps.at[lamps.next]) / LAMP_TICKS))), 0.012);
  const dying = left < DYING;
  const beat = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const to = (toValue: number, duration: number) => Animated.timing(beat, { toValue, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER });
    // ترمش: تطفي بسرعة وترجع، مو نبضة ناعمة
    const loop = Animated.loop(dying ? Animated.sequence([to(1, 50), Animated.delay(70), to(0, 50), Animated.delay(90)]) : Animated.sequence([to(1, 330), to(0, 330)]));
    beat.setValue(0);
    loop.start();
    return () => loop.stop();
  }, [beat, dying]);
  const flicker = dying ? beat.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) : 1;
  return (
    <>
      <Animated.View style={[styles.rays, { opacity: flicker, transform: [{ scale: dying ? 1 : beat.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1.1] }) }] }]}>
        <Rays size={LAMP + RAYS_OUT * 2} />
      </Animated.View>
      <View style={[styles.socket, styles.socketOn]}>
        <View style={StyleSheet.absoluteFill}>
          <Ring size={LAMP} stroke={5} fraction={left} color={COLORS.glow} track={COLORS.ink} />
        </View>
        <LampIcon size={32} on={false} />
        <Animated.View style={[styles.bulbOver, { opacity: flicker }]}>
          <LampIcon size={32} />
        </Animated.View>
      </View>
    </>
  );
}

/** اللمبة يمين الحلقة: مطفية، أو منوّرة وتنسحب. hidden = تحت الإصبع. ما تنشال وهي تنسحب، وإلا تضيع حركة الإصبع. */
export function LampSpot({ runner, lit, hidden, onGrab, onMove, onDrop, onView }: {
  runner: ProjectRunner;
  lit: boolean;
  hidden: boolean;
  onGrab(view: HostInstance | null): void;
  onMove(dx: number, dy: number, x: number, y: number): void;
  onDrop(x: number, y: number, moved: boolean): void;
  onView(view: HostInstance | null): void;
}) {
  const ref = useRef<HostInstance>(null);
  const pan = useFingerDrag({ onGrab: () => onGrab(ref.current), onMove, onDrop });
  const pop = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!lit) return;
    feel.lampOn();
    pop.setValue(1.45);
    Animated.spring(pop, { toValue: 1, speed: 12, bounciness: 18, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [lit, pop]);
  return (
    <View ref={ref} testID="lamp" aria-disabled={!lit} accessibilityLabel={lit ? 'لمبة منوّرة. اسحبها لموظف فاضي' : 'لمبة مطفية'} onLayout={() => onView(ref.current)} style={styles.lamp} {...pan}>
      {/*
        مكانها يبقى تحت دايم: مطفية هادية، أو فاضي وهي بيدك. كل الرسم ما ياخذ لمسات: يتبدل وقت المسكة،
        ولو كانت اللمسة على قطعة انشالت، المتصفح يضيّع باقي السحب.
      */}
      <View style={[styles.socket, styles.noTouch, hidden && styles.socketEmpty]}>{!lit && !hidden && <LampIcon size={28} on={false} quiet />}</View>
      {lit && !hidden && (
        <Animated.View style={[StyleSheet.absoluteFill, styles.noTouch, { transform: [{ scale: pop }] }]}>
          <LitLamp runner={runner} />
        </Animated.View>
      )}
    </View>
  );
}

/** اللمبة وهي بيدك (أو باليد المتحركة): قرصها معها عشان تنشاف فوق أي لون. */
export function HeldLamp({ size, lifted = false }: { size: number; lifted?: boolean }) {
  return (
    <View style={{ width: size, height: size }}>
      <View style={[styles.held, { borderRadius: size / 2 }, lifted && styles.heldLifted]}>
        <LampIcon size={size * 0.68} />
      </View>
    </View>
  );
}

/** خلّص بحث: لمبته تطلع من مكتبه وتختفي. ما توقف شي ولا تاخذ لمسات. */
export function LampDone({ at, size, onEnd }: { at: Point; size: number; onEnd(): void }) {
  const t = useRef(new Animated.Value(0)).current;
  const end = useRef(onEnd);
  useEffect(() => {
    const go = Animated.timing(t, { toValue: 1, duration: MOTION.lampDone, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER });
    go.start(({ finished }) => finished && end.current());
    return () => go.stop();
  }, [t]);
  const outer = size + RAYS_OUT * 2;
  return (
    <Animated.View
      testID="lamp-done"
      style={{
        position: 'absolute',
        left: at.x - outer / 2,
        top: at.y - outer / 2,
        padding: RAYS_OUT,
        opacity: t.interpolate({ inputRange: [0, 0.65, 1], outputRange: [1, 1, 0] }),
        transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 1.15] }) }, { scale: t.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.6, 1.12, 1] }) }],
      }}
    >
      <View style={StyleSheet.absoluteFill}>
        <Rays size={outer} />
      </View>
      <HeldLamp size={size} />
    </Animated.View>
  );
}

// ----- المحرك -----

/** مقاس رسمة المحرك، ومعها ظلها الصلب. وأكبر عرض له على الشاشة. */
const MACHINE = { w: 72, h: 80 };
const ENGINE_MAX = 78;
const machineHeight = (width: number) => Math.round((width * MACHINE.h) / MACHINE.w);
/** نوافذ الشحنات من اليمين، لكل مستوى: مكانها وحجمها. الشحنات تنقص من اليسار. */
const WINDOWS: readonly { x: readonly number[]; r: number }[] = [
  { x: [36], r: 11 },
  { x: [49, 23], r: 10 },
  { x: [55, 36, 17], r: 8 },
];
/** القمع: حافة عريضة، وتحتها يضيق. والفم الأسود داخلها هو «ارمِ هنا». */
const FUNNEL = 'M12 10H60L46 33H26z';
const RIM = 'M8.5 7H63.5';
const BODY = { x: 5, y: 32, w: 62, h: 39, r: 9 };
const GEAR = { x: 60, y: 27 };
/** ترس بثمان أسنان، وهو نفس الدورة كل 45 درجة. */
const TEETH = Array.from({ length: 4 }, (_, i) => {
  const a = (i * Math.PI) / 4;
  const [x, y] = [9.6 * Math.sin(a), 9.6 * Math.cos(a)];
  return `M${(GEAR.x - x).toFixed(1)} ${(GEAR.y - y).toFixed(1)}L${(GEAR.x + x).toFixed(1)} ${(GEAR.y + y).toFixed(1)}`;
}).join('');
const CHIMNEY = 'M8.5 34V20H17.5V34';

/**
 * المحرك: ماكينة الاستوديو. قمع فوق ترمي فيه، ونافذة لكل شحنة. كل مستوى نافذة زيادة وقطعة زيادة:
 * الثاني ترس، والثالث مدخنة. charges = كم نافذة منوّرة، وصفر = القمع عليه غطا.
 */
export const Machine = memo(function Machine({ level, charges, size, open = false }: { level: number; charges: number; size: number; open?: boolean }) {
  const { x, r } = WINDOWS[level - 1];
  const ink = { stroke: COLORS.ink, strokeWidth: 3, strokeLinejoin: 'round' as const };
  const paint = charges > 0 ? COLORS.brand : COLORS.track;
  return (
    <Svg width={size} height={machineHeight(size)} viewBox={`0 0 ${MACHINE.w} ${MACHINE.h}`} pointerEvents="none">
      {level > 2 && (
        <>
          <Path d={CHIMNEY} fill={COLORS.card} {...ink} />
          <Path d="M6.5 20H19.5" stroke={COLORS.ink} strokeWidth={5} strokeLinecap="round" />
        </>
      )}
      {level > 1 && (
        <>
          <Path d={TEETH} stroke={COLORS.ink} strokeWidth={5.4} />
          <Circle cx={GEAR.x} cy={GEAR.y} r={7.4} fill={COLORS.card} {...ink} />
          <Circle cx={GEAR.x} cy={GEAR.y} r={1.9} fill={COLORS.ink} />
        </>
      )}
      <Rect x={BODY.x} y={BODY.y + 4} width={BODY.w} height={BODY.h} rx={BODY.r} fill={COLORS.ink} {...ink} />
      <Path d={FUNNEL} fill={charges > 0 ? COLORS.card : COLORS.track} {...ink} />
{/* الفم: فاضي ينتظر (حبر)، ومنوّر وأنت شايل مهمة، ومقفول بغطا إذا خلصت الشحنات */}
      <Path d={charges > 0 ? 'M18.5 12H53.5L48 21H24z' : 'M13 10H59'} fill={open ? COLORS.glow : COLORS.ink} stroke={COLORS.ink} strokeWidth={2} strokeLinejoin="round" />
      <Path d={RIM} stroke={COLORS.ink} strokeWidth={charges > 0 ? 8 : 11} strokeLinecap="round" />
      {charges > 0 && <Path d={RIM} stroke={open ? COLORS.glow : COLORS.card} strokeWidth={3} strokeLinecap="round" />}
      <Rect x={BODY.x} y={BODY.y} width={BODY.w} height={BODY.h} rx={BODY.r} fill={paint} {...ink} />
      {x.map((cx, i) => (
        <Circle key={cx} cx={cx} cy={BODY.y + BODY.h / 2} r={r} fill={i < charges ? COLORS.glow : COLORS.ink} {...ink} />
      ))}
      {x.map((cx, i) => i < charges && <Path key={cx} d={`M${cx + 1.6} ${BODY.y + BODY.h / 2 - 5.4}l-4.4 6h4l-2 5`} fill="none" stroke={COLORS.ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />)}
    </Svg>
  );
});

/** ظل محرك المستوى: قطعة وحدة بلون واحد، ونوافذه مفرّغة. */
const MachineShade = memo(function MachineShade({ level, size, color, hole }: { level: number; size: number; color: string; hole: string }) {
  const { x, r } = WINDOWS[level - 1];
  return (
    <Svg width={size} height={machineHeight(size)} viewBox={`0 0 ${MACHINE.w} ${MACHINE.h}`} pointerEvents="none">
      {level > 2 && <Path d={`${CHIMNEY}zM5 18H21V23H5z`} fill={color} stroke={color} strokeWidth={3} strokeLinejoin="round" />}
      {level > 1 && (
        <>
          <Path d={TEETH} stroke={color} strokeWidth={5.4} />
          <Circle cx={GEAR.x} cy={GEAR.y} r={8.4} fill={color} />
        </>
      )}
      <Path d={RIM} stroke={color} strokeWidth={8} strokeLinecap="round" />
      <Path d={FUNNEL} fill={color} stroke={color} strokeWidth={3} strokeLinejoin="round" />
      <Rect x={BODY.x - 1.5} y={BODY.y} width={BODY.w + 3} height={BODY.h + 4} rx={BODY.r} fill={color} />
      {x.map((cx) => (
        <Circle key={cx} cx={cx} cy={BODY.y + BODY.h / 2} r={r} fill={hole} />
      ))}
    </Svg>
  );
});

/** أكبر عرض للمحرك بدون ما يلمس حلقة الوقت: تحت، الحلقة تبعد عنه، فياخذ من مكانها. */
export function engineWidth(side: number, ring: number, bottom: number): number {
  const R = ring / 2;
  for (let w = ENGINE_MAX; w > LAMP; w -= 2) {
    // حافة القمع هي أبعد نقطة لليمين فوق
    const top = bottom + machineHeight(w);
    if (Math.hypot(side + R - w * 0.95, R - top) >= R + 2) return w;
  }
  return LAMP;
}

/** المحرك يسار الحلقة، ونوافذه شحناته: المنوّرة باقية. ripple = رميت عليه مهمة وخلصت (0..1). */
export const EngineSpot = memo(function EngineSpot({ width, charges, total, dragging, lampDrag, hovered, shake, pop, ripple, onView }: {
  width: number;
  charges: number;
  total: number;
  /** مهمة تنسحب الحين. */
  dragging: boolean;
  /** لمبة تنسحب: هذي ما ياخذها. */
  lampDrag: boolean;
  hovered: boolean;
  shake: Animated.Value;
  pop: Animated.Value;
  ripple: Animated.Value;
  onView(view: HostInstance | null): void;
}) {
  const ref = useRef<HostInstance>(null);
  const ready = dragging && charges > 0;
  const refuses = lampDrag || (dragging && charges === 0);
  const h = machineHeight(width);
  const lift = useRef(new Animated.Value(0)).current;
  const grow = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.spring(lift, { toValue: ready ? -5 : 0, speed: 30, bounciness: 8, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [lift, ready]);
  useEffect(() => {
    Animated.spring(grow, { toValue: hovered && ready ? 1.08 : 1, speed: 40, bounciness: 6, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [grow, hovered, ready]);
  return (
    <Animated.View
      ref={ref}
      testID="engine"
      accessibilityLabel={`المحرك: باقي ${charges} من ${total}. اسحب عليه أي مهمة`}
      onLayout={() => onView(ref.current)}
      style={{ width, height: h, transform: [{ translateX: shake }, { translateY: lift }, { scale: grow }] }}
    >
      <Animated.View
        style={[
          styles.puff,
          {
            width,
            height: width,
            borderRadius: width / 2,
            top: (h - width) / 2,
            opacity: ripple.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 1, 0] }),
            transform: [{ scale: ripple.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.5] }) }],
          },
        ]}
      />
      {/* يبلع: ينضغط ويعرض، ويرجع */}
      <Animated.View style={{ opacity: refuses ? 0.45 : 1, transformOrigin: 'bottom', transform: [{ scaleY: pop }, { scaleX: pop.interpolate({ inputRange: [0.8, 1, 1.2], outputRange: [1.14, 1, 0.9] }) }] }}>
        <Machine level={total} charges={charges} size={width} open={ready} />
      </Animated.View>
    </Animated.View>
  );
});

// ----- الدكّان -----

const SACK = 'M21 17C9 24 4.5 36 6 46.5C7 54 14 56.5 30 56.5S53 54 54 46.5C55.5 36 51 24 39 17z';
/** فم الكيس مفتوح ومشدود بحبل. */
const MOUTH = 'M18.5 4.5C22 8 26 5 30 8C34 5 38 8 41.5 4.5L39 17H21z';

/** كيس الفلوس وسعره عليه (بدون سعر: الطرف الطالع من الصندوق). short = الرصيد ما يكفيه: باهت. */
export function Bag({ price, size, lifted = false, short = false }: { price?: number; size: number; lifted?: boolean; short?: boolean }) {
  const fill = short ? COLORS.track : COLORS.card;
  const line = { stroke: COLORS.ink, strokeWidth: 3, strokeLinejoin: 'round' as const };
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 60 60" style={styles.bagArt} pointerEvents="none">
        <Path d={SACK} transform={lifted ? 'translate(0 11)' : 'translate(0 4)'} fill={lifted ? SHOP.shade : COLORS.ink} />
        <Path d={MOUTH} fill={fill} {...line} />
        <Path d={SACK} fill={fill} {...line} />
        <Path d="M19.5 17.5H40.5" stroke={COLORS.ink} strokeWidth={7} strokeLinecap="round" />
        <Path d="M19.5 17.5H40.5" stroke={short ? COLORS.track : COLORS.brand} strokeWidth={2.8} strokeLinecap="round" />
      </Svg>
      {price !== undefined && (
        <View style={[styles.bagPrice, { top: size * 0.33, height: size * 0.6 }]}>
          <Text style={[styles.bagText, { fontSize: size * 0.4, lineHeight: size * 0.56 }]}>{price}</Text>
        </View>
      )}
    </View>
  );
}

/** الكيس وهو يطلع من صندوق الرصيد: يكبر من مكانه. */
export function BagRise({ price, size, short }: { price: number; size: number; short: boolean }) {
  const pop = useRef(new Animated.Value(0.35)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, speed: 26, bounciness: 14, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [pop]);
  return (
    <Animated.View style={{ transform: [{ scale: pop }] }}>
      <Bag price={price} size={size} lifted short={short} />
    </Animated.View>
  );
}

/** لوح منوّر ورا المحرك: على لوحة الحبر حدوده تضيع بدونه. */
const Plate = ({ children }: { children: ReactNode }) => <View style={styles.plate}>{children}</View>;

/** نص اللوحة للأبحاث: كم لمبة وصلت من كم، وظل الاختراع الجاي يتعبى ضو معها. need صفر = خلصت. */
export function ResearchHalf({ level, have, need, tight }: { level: number; have: number; need: number; tight: boolean }) {
  const pop = useRef(new Animated.Value(1)).current;
  const [seen] = useState(() => ({ have }));
  useEffect(() => {
    if (seen.have === have) return;
    seen.have = have;
    pop.setValue(1.35);
    Animated.spring(pop, { toValue: 1, speed: 14, bounciness: 18, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [have, pop, seen]);
  const size = tight ? 32 : 42;
  const h = machineHeight(size);
  const next = Math.min(level + 1, WINDOWS.length);
  return (
    <View testID="research" accessibilityLabel={need ? `الأبحاث: ${have} من ${need}. اسحب الرصيد هنا` : 'خلّصت كل الاختراعات'} style={[styles.half, tight && styles.halfTight]}>
      {need ? (
        <View style={styles.halfWords}>
          <Text style={[styles.halfTitle, tight && styles.halfTitleTight]}>الأبحاث</Text>
          <Text testID="lamps" style={[styles.count, tight && styles.countTight]} numberOfLines={1}>
            {have} من {need}
          </Text>
        </View>
      ) : (
        <Text style={[styles.halfWords, styles.halfTitle, styles.finished, tight && styles.finishedTight]}>خلّصت كل الاختراعات</Text>
      )}
      {need ? (
        <Animated.View style={{ width: size, height: h, transform: [{ scale: pop }] }}>
          <MachineShade level={next} size={size} color={SHOP.steel} hole={COLORS.ink} />
          <View style={[styles.fill, { height: (h * have) / need }]}>
            <View style={styles.fillArt}>
              <MachineShade level={next} size={size} color={COLORS.glow} hole={COLORS.ink} />
            </View>
          </View>
        </Animated.View>
      ) : (
        <Plate>
          <Machine level={next} charges={next} size={tight ? 26 : size} />
        </Plate>
      )}
    </View>
  );
}

/** المحرك وهو يوصل (أو يكبر): ينزل على اللوحة وترجّه، ووراه موجة ضو. */
export function MachineArrives({ level, size }: { level: number; size: number }) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, speed: 9, bounciness: 20, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [pop]);
  return (
    <Animated.View testID="machine-arrives" style={{ transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }, { rotate: pop.interpolate({ inputRange: [0, 1], outputRange: ['-24deg', '0deg'] }) }] }}>
      <Plate>
        <Machine level={level} charges={level} size={size} />
      </Plate>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  lamp: { width: LAMP, height: LAMP },
  noTouch: { pointerEvents: 'none' },
  rays: { position: 'absolute', left: -RAYS_OUT, top: -RAYS_OUT, pointerEvents: 'none' },
  // المطفية تبقى ورا: بدون حد حبر ولا ظل، فما تنقرا شي ينمسك
  socket: { ...StyleSheet.absoluteFill, borderRadius: LAMP / 2, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: COLORS.track, backgroundColor: SHOP.tile },
  socketEmpty: { borderStyle: 'dashed', borderColor: COLORS.inkSoft },
  socketOn: { borderWidth: 0, backgroundColor: COLORS.ink },
  bulbOver: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  held: { flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: LINE, borderColor: COLORS.glow, backgroundColor: COLORS.ink, boxShadow: `0px 0px 0px 2px ${COLORS.ink}` },
  heldLifted: { boxShadow: `0px 0px 0px 2px ${COLORS.ink}, 0px 12px 0px 2px rgba(20, 48, 42, 0.28)` },
  puff: { position: 'absolute', borderWidth: 6, borderColor: COLORS.glow, boxShadow: `0px 0px 0px 2px ${COLORS.ink}`, pointerEvents: 'none' },
  bagArt: { overflow: 'visible' },
  bagPrice: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  bagText: { fontFamily: FONTS.display, color: COLORS.ink },
  half: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 12, borderWidth: LINE, borderColor: COLORS.ink, backgroundColor: COLORS.ink, boxShadow: hardShadow(4, SHOP.shade) },
  halfTight: { gap: 4 },
  halfWords: { alignItems: 'center' },
  halfTitle: { fontFamily: FONTS.text, fontSize: 15, lineHeight: 21, color: COLORS.card, textAlign: 'center' },
  halfTitleTight: { fontSize: 13, lineHeight: 18 },
  finished: { flexShrink: 1, fontSize: 12, lineHeight: 16 },
  finishedTight: { fontSize: 11.5, lineHeight: 16 },
  count: { fontFamily: FONTS.display, fontSize: 18, lineHeight: 27, color: COLORS.card },
  countTight: { fontSize: 14, lineHeight: 22 },
  plate: { flexShrink: 0, paddingHorizontal: 4, paddingTop: 3, paddingBottom: 1, borderRadius: 9, backgroundColor: COLORS.glow },
  fill: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  fillArt: { position: 'absolute', left: 0, bottom: 0 },
});
