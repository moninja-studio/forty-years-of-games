import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, Text, View, type HostInstance } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { CONSOLE, type ConsolePart } from '../data/balance';
import { Confetti } from './Confetti';
import { COVER_ASPECT, coverHeight } from './GameCover';
import { COLORS, FONTS, LINE, SKILL_COLOR, USE_NATIVE_DRIVER } from './theme';
import { usePulse } from './Shine';

/**
 * جهازك على الرف (3ب، خطوة 2): خط متقطع فيه 4 أماكن بألوانها، واللي اشتريته مركّب وملوّن.
 * رسمة بسيطة ومؤقتة لين يجي الفنان. الشكل من عندنا، وما يشبه جهاز حقيقي.
 */

/** الرسمة على عرض 100، وطولها مثل الغلاف. */
const TALL = 100 * COVER_ASPECT;
const SPOTS: Record<ConsolePart['id'], { x: number; y: number; w: number; h: number; r: number }> = {
  screen: { x: 15, y: 13, w: 70, h: 40, r: 7 },
  chip: { x: 15, y: 60, w: 30, h: 24, r: 4 },
  speaker: { x: 52, y: 60, w: 33, h: 24, r: 12 },
  pad: { x: 12, y: 98, w: 76, h: 26, r: 13 },
};

/** تفصيل القطعة المركّبة داخل مكانها. */
function Detail({ id }: { id: ConsolePart['id'] }) {
  const pen = { stroke: COLORS.ink, strokeWidth: 3.5, strokeLinecap: 'round' as const, fill: 'none' };
  if (id === 'screen') return <Path d="M26 41V28M37 41V22M48 41V33" {...pen} strokeWidth={5} />;
  if (id === 'chip') return <Rect x={24} y={67} width={12} height={10} rx={2} fill={COLORS.card} stroke={COLORS.ink} strokeWidth={2.5} />;
  if (id === 'speaker') return <Path d="M62 67v10M68.5 65v14M75 67v10" {...pen} />;
  return (
    <>
      <Path d="M22 111H36M29 104V118" {...pen} stroke={COLORS.card} strokeWidth={4.5} />
      <Circle cx={66} cy={114} r={4.5} fill={COLORS.card} />
      <Circle cx={77} cy={107} r={4.5} fill={COLORS.card} />
    </>
  );
}

/** من وين تطير القطعة: مكان الإفلات من نص قاعدة الخانة (يمين موجب، وتحت موجب). */
export interface DropPoint {
  dx: number;
  dy: number;
}

function Part({ part, size, owned, fresh, from }: { part: ConsolePart; size: number; owned: boolean; fresh: boolean; from?: DropPoint | null }) {
  const { x, y, w, h, r } = SPOTS[part.id];
  // تطير من تحت الإصبع لمكانها: كبيرة وترجع لقدّها
  const land = useRef(new Animated.Value(fresh ? 0 : 1)).current;
  useEffect(() => {
    if (fresh) Animated.spring(land, { toValue: 1, speed: 12, bounciness: 10, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [fresh, land]);
  // وسط القطعة داخل الرسمة: منه تنحسب المسافة، وحوله تكبر
  const [cx, cy] = [((x + w / 2) * size) / 100, ((y + h / 2) * size) / 100];
  const start = from ? { x: from.dx + size / 2 - cx, y: from.dy + coverHeight(size) - cy } : { x: 0, y: 0 };
  const slide = (by: number) => land.interpolate({ inputRange: [0, 1], outputRange: [by, 0] });
  return (
    <Animated.View testID={owned ? `part-${part.id}` : undefined} style={[StyleSheet.absoluteFill, { transformOrigin: [cx, cy, 0], transform: [{ translateX: slide(start.x) }, { translateY: slide(start.y) }, { scale: land.interpolate({ inputRange: [0, 1], outputRange: [1.9, 1] }) }] }]}>
      <Svg width={size} height={coverHeight(size)} viewBox={`0 0 100 ${TALL}`} pointerEvents="none">
        {!owned && <Rect x={x} y={y} width={w} height={h} rx={r} fill={SKILL_COLOR[part.skill]} opacity={0.28} />}
        <Rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={r}
          fill={owned ? SKILL_COLOR[part.skill] : 'none'}
          stroke={owned ? COLORS.ink : SKILL_COLOR[part.skill]}
          strokeWidth={owned ? 4 : 3.5}
          strokeDasharray={owned ? undefined : '7 5'}
        />
        {owned && <Detail id={part.id} />}
      </Svg>
    </Animated.View>
  );
}

/** القطعة لحالها، جنب اسمها على اللوحة وأنت شايل كيسها. */
export function PartIcon({ part, size }: { part: ConsolePart; size: number }) {
  const { x, y, w, h, r } = SPOTS[part.id];
  return (
    <Svg width={size} height={(size * (h + 8)) / (w + 8)} viewBox={`${x - 4} ${y - 4} ${w + 8} ${h + 8}`} pointerEvents="none">
      <Rect x={x} y={y} width={w} height={h} rx={r} fill={SKILL_COLOR[part.skill]} stroke={COLORS.card} strokeWidth={4} />
      <Detail id={part.id} />
    </Svg>
  );
}

/** الجهاز لحاله. اكتمل = جسمه أبيض وحدّه كامل. */
export function ConsoleArt({ parts, size, from }: { parts: number; size: number; from?: DropPoint | null }) {
  const [had] = useState(parts);
  const whole = parts >= CONSOLE.PARTS.length;
  return (
    <View style={{ width: size, height: coverHeight(size) }}>
      <Svg width={size} height={coverHeight(size)} viewBox={`0 0 100 ${TALL}`} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Path d="M50 91V98" stroke={COLORS.ink} strokeWidth={4} opacity={whole ? 1 : 0.5} />
        <Rect x={5} y={4} width={90} height={87} rx={12} fill={whole ? COLORS.card : 'none'} stroke={whole ? COLORS.ink : COLORS.inkSoft} strokeWidth={whole ? 5 : 3.5} strokeDasharray={whole ? undefined : '10 7'} />
      </Svg>
      {CONSOLE.PARTS.map((part, i) => (
        <Part key={`${part.id}${i < parts ? '+' : ''}`} part={part} size={size} owned={i < parts} fresh={i < parts && i >= had} from={from} />
      ))}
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
  onView?(view: HostInstance | null): void;
}

/** مكان الجهاز على الرف: الخانة كلها هدف الكيس. */
export function ConsoleSlot({ view: { parts, label, target, over, hello, from, onView }, cover }: { view: ConsoleSlotView; cover: number }) {
  const pop = useRef(new Animated.Value(1)).current;
  const [seen] = useState(() => ({ parts }));
  /** اكتمل الحين قدّامه (مو جهاز كامل رجع من المحفوظ): قصاصات من الجهاز. */
  const [had] = useState(parts);
  const party = had < CONSOLE.PARTS.length && parts >= CONSOLE.PARTS.length;
  useEffect(() => {
    if (seen.parts === parts) return;
    seen.parts = parts;
    pop.setValue(0.82);
    Animated.spring(pop, { toValue: 1, speed: 12, bounciness: 20, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [parts, pop, seen]);
  return (
    <View ref={onView} collapsable={false} testID="console" accessibilityLabel={`جهازك: ${parts} من ${CONSOLE.PARTS.length}. ${label}`} style={[styles.slot, target && styles.slotTarget, target && over && styles.slotOver]}>
      <Animated.View style={{ transform: [{ scale: pop }] }}>
        {target || hello ? (
          <Beat>
            <ConsoleArt parts={parts} size={cover} from={from} />
          </Beat>
        ) : (
          <ConsoleArt parts={parts} size={cover} from={from} />
        )}
      </Animated.View>
      {party && <Party top={cover / 2} />}
    </View>
  );
}

/** لحظة الاكتمال: دفعة قصاصات وحدة، بعد ما تركب القطعة الأخيرة. */
function Party({ top }: { top: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const burst = Animated.timing(t, { toValue: 1, delay: 260, duration: 1500, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER });
    burst.start();
    return () => burst.stop();
  }, [t]);
  return (
    <View testID="console-party" style={[styles.party, { top }]}>
      <Confetti t={t} spread={1.3} />
    </View>
  );
}

/** نبضة «هنا». */
function Beat({ children }: { children: ReactNode }) {
  const pulse = usePulse(300);
  return <Animated.View style={{ transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] }) }] }}>{children}</Animated.View>;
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
  slotTarget: { backgroundColor: COLORS.glow },
  party: { position: 'absolute', left: '50%', zIndex: 3, pointerEvents: 'none' },
  slotOver: { borderWidth: LINE, borderColor: COLORS.ink },
  tag: { paddingHorizontal: 4, borderRadius: 5 },
  tagPayable: { borderWidth: 1.5, borderColor: COLORS.ink, backgroundColor: COLORS.glow },
  tagText: { fontFamily: FONTS.text, fontSize: 12.5, lineHeight: 17, color: COLORS.onBrand },
  tagTextSmall: { fontSize: 11.5 },
  tagTextPayable: { color: COLORS.ink },
});
