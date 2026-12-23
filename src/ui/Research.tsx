/**
 * قطع الأبحاث (3ب): اللمبة والمحرك جنب حلقة الوقت، والكيس ونص اللوحة في الدكّان.
 * أشكال مؤقتة ونظيفة: الفنان يعيد رسمها. المقاسات من الوثيقة: اللمبة 52، والمحرك 52 أو أعرض.
 */
import { memo, useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View, type HostInstance } from 'react-native';
import { RESEARCH } from '../data/balance';
import { secondsToTicks } from '../engine/project';
import { feel } from './feel';
import { EngineIcon, LampIcon } from './icons';
import { Ring } from './Ring';
import { useFrameValue, type ProjectRunner } from './runner';
import { COLORS, FONTS, LINE, SHOP, USE_NATIVE_DRIVER, hardShadow } from './theme';
import { useFingerDrag } from './useFingerDrag';

export const LAMP = 52;
/** المحرك يعرض مع المكان، لين هذا. */
const ENGINE_MAX = 72;
const LAMP_TICKS = secondsToTicks(RESEARCH.LAMP_SECONDS);

/** كم باقي وتطفي. */
function LampTimer({ runner }: { runner: ProjectRunner }) {
  const left = useFrameValue(runner, ({ project: { lamps, tick }, alpha }) => (lamps.held || lamps.next >= lamps.at.length ? 1 : Math.max(0, Math.min(1, 1 - (tick + alpha - lamps.at[lamps.next]) / LAMP_TICKS))), 0.01);
  return <Ring size={LAMP} stroke={4} fraction={left} color={COLORS.ink} track={COLORS.track} />;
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
    pop.setValue(1.35);
    Animated.spring(pop, { toValue: 1, speed: 14, bounciness: 16, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [lit, pop]);
  return (
    <View ref={ref} testID="lamp" aria-disabled={!lit} accessibilityLabel={lit ? 'لمبة منوّرة. اسحبها لموظف فاضي' : 'لمبة مطفية'} onLayout={() => onView(ref.current)} style={[styles.lamp, hidden && styles.hidden]} {...pan}>
      <Animated.View style={[styles.bulb, lit && styles.bulbOn, { transform: [{ scale: pop }] }]}>
        <View style={StyleSheet.absoluteFill}>{lit && <LampTimer runner={runner} />}</View>
        <LampIcon size={30} on={lit} />
      </Animated.View>
    </View>
  );
}

/** المحرك يسار الحلقة، وشحناته تحته: المنوّرة باقية. */
export const EngineSpot = memo(function EngineSpot({ width, charges, total, dragging, hovered, shake, pop, onView }: {
  width: number;
  charges: number;
  total: number;
  /** مهمة تنسحب الحين. */
  dragging: boolean;
  hovered: boolean;
  shake: Animated.Value;
  pop: Animated.Value;
  onView(view: HostInstance | null): void;
}) {
  const ref = useRef<HostInstance>(null);
  const w = Math.min(ENGINE_MAX, Math.max(LAMP, width));
  const ready = dragging && charges > 0;
  return (
    <Animated.View
      ref={ref}
      testID="engine"
      accessibilityLabel={`المحرك: باقي ${charges} من ${total}. اسحب عليه أي مهمة`}
      onLayout={() => onView(ref.current)}
      style={[styles.engine, { width: w, transform: [{ translateX: shake }, { scale: pop }] }, ready && styles.engineReady, hovered && styles.engineOver, charges === 0 && styles.engineEmpty]}
    >
      <EngineIcon size={34} color={charges > 0 ? COLORS.ink : COLORS.inkSoft} hole={ready ? COLORS.glow : COLORS.card} />
      <View style={styles.charges}>
        {Array.from({ length: total }, (_, i) => (
          <View key={i} testID={i < charges ? `charge-${i}` : undefined} style={[styles.charge, i < charges && styles.chargeOn]} />
        ))}
      </View>
    </Animated.View>
  );
});

/** كيس الفلوس وسعره عليه. */
export function Bag({ price, size, lifted = false }: { price: number; size: number; lifted?: boolean }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center' }}>
      <View style={[styles.neck, { width: size * 0.42, height: size * 0.2 }]} />
      <View style={[styles.sack, { borderRadius: size * 0.36, boxShadow: lifted ? '0px 12px 0px rgba(20, 48, 42, 0.28)' : hardShadow() }]}>
        <Text style={[styles.sackText, { fontSize: size * 0.36, lineHeight: size * 0.52 }]}>{price}</Text>
      </View>
    </View>
  );
}

/** نص اللوحة للأبحاث: كم لمبة وصلت من كم، وظل الاختراع الجاي. need صفر = خلصت. */
export function ResearchHalf({ have, need, tight }: { have: number; need: number; tight: boolean }) {
  return (
    <View testID="research" accessibilityLabel={need ? `الأبحاث: ${have} من ${need}. اسحب الرصيد هنا` : 'خلّصت كل الاختراعات'} style={styles.half}>
      {need ? (
        <>
          <Text style={[styles.halfTitle, tight && styles.halfTitleTight]}>الأبحاث</Text>
          <View style={styles.halfRow}>
            <EngineIcon size={tight ? 21 : 30} color={SHOP.steel} hole={COLORS.ink} />
            <Text testID="lamps" style={[styles.count, tight && styles.countTight]} numberOfLines={1}>
              {have} من {need}
            </Text>
          </View>
          <View style={styles.bar}>
            <View style={[styles.barFill, { width: `${(100 * have) / need}%` }]} />
          </View>
        </>
      ) : (
        <Text style={[styles.halfTitle, tight && styles.halfTitleTight, styles.finished]}>خلّصت كل الاختراعات</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  lamp: { width: LAMP, height: LAMP },
  hidden: { opacity: 0 },
  bulb: { width: LAMP, height: LAMP, borderRadius: LAMP / 2, alignItems: 'center', justifyContent: 'center', opacity: 0.55 },
  bulbOn: { opacity: 1, backgroundColor: COLORS.card, boxShadow: `0px 0px 0px 3px ${COLORS.glow}` },
  engine: { height: 64, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 12, borderWidth: LINE, borderColor: COLORS.ink, backgroundColor: COLORS.card, boxShadow: hardShadow() },
  engineReady: { backgroundColor: COLORS.glow },
  engineOver: { borderWidth: LINE + 1.5 },
  engineEmpty: { backgroundColor: SHOP.tileDark, boxShadow: hardShadow(1) },
  charges: { flexDirection: 'row', gap: 4 },
  charge: { width: 9, height: 9, borderRadius: 5, borderWidth: 1.5, borderColor: COLORS.ink, backgroundColor: SHOP.tileDark },
  chargeOn: { backgroundColor: COLORS.brand },
  neck: { borderTopLeftRadius: 6, borderTopRightRadius: 6, borderWidth: LINE, borderBottomWidth: 0, borderColor: COLORS.ink, backgroundColor: COLORS.card },
  sack: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', borderWidth: LINE, borderColor: COLORS.ink, backgroundColor: COLORS.card },
  sackText: { fontFamily: FONTS.display, color: COLORS.ink },
  half: { flexGrow: 1, flexBasis: '45%', alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 4, borderRadius: 12, borderWidth: LINE, borderColor: COLORS.ink, backgroundColor: COLORS.ink, boxShadow: hardShadow(4, SHOP.shade) },
  halfTitle: { fontFamily: FONTS.text, fontSize: 15, lineHeight: 21, color: COLORS.card, textAlign: 'center' },
  halfTitleTight: { fontSize: 13, lineHeight: 17 },
  finished: { fontSize: 13, lineHeight: 18 },
  halfRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  count: { fontFamily: FONTS.display, fontSize: 19, lineHeight: 27, color: COLORS.card },
  countTight: { fontSize: 14, lineHeight: 21 },
  bar: { alignSelf: 'stretch', height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: SHOP.steel },
  barFill: { height: '100%', backgroundColor: COLORS.glow },
});
