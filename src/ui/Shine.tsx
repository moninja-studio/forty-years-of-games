/**
 * علامة الجمهور (3ب): نجمة تخفيضات مسننة بلون الضو، نفسها في كل مكان: ورا الغلاف اللامع، وعلى زر «المشروع الجاي»،
 * وفي التقييم. الشكل المسنن هو اللي يقول «لامع» (ينعرف بدون لون)، ومعه لمعة تمر على الغلاف. كل الحركة transform وopacity.
 */
import { memo, useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Genre } from '../engine/run';
import { GenreIcon } from './icons';
import { bonusText } from './words';
import { COLORS, FONTS, LINE, MOTION, USE_NATIVE_DRIVER } from './theme';

export const WANTED = 'الجمهور يبيها';

/** ذهاب ورجوع بدون توقف (0..1). */
export function usePulse(half: number): Animated.Value {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const to = (toValue: number) => Animated.timing(t, { toValue, duration: half, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER });
    const loop = Animated.loop(Animated.sequence([to(1), to(0)]));
    loop.start();
    return () => loop.stop();
  }, [t, half]);
  return t;
}

/** مستطيل حوافه أسنان: depth = طول السن، وstep = عرضه تقريباً. */
function toothedRect(w: number, h: number, depth: number, step: number): string {
  const [x0, y0, x1, y1] = [depth, depth, w - depth, h - depth];
  const side = (ax: number, ay: number, bx: number, by: number, ox: number, oy: number) => {
    const n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / step));
    return Array.from({ length: n }, (_, i) => {
      const at = (k: number) => [ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n];
      const [mx, my] = at(i + 0.5);
      const [ex, ey] = at(i + 1);
      return `L${(mx + ox * depth).toFixed(1)} ${(my + oy * depth).toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}`;
    }).join('');
  };
  return `M${x0} ${y0}${side(x0, y0, x1, y0, 0, -1)}${side(x1, y0, x1, y1, 1, 0)}${side(x1, y1, x0, y1, 0, 1)}${side(x0, y1, x0, y0, -1, 0)}z`;
}

/** نجمة مدوّرة مسننة: للشارات الصغيرة. */
export function toothedRound(size: number, teeth: number, depth: number): string {
  const c = size / 2;
  return `M${Array.from({ length: teeth * 2 }, (_, i) => {
    const r = c - 1.2 - (i % 2 ? depth : 0);
    const a = (i * Math.PI) / teeth;
    return `${(c + r * Math.sin(a)).toFixed(1)} ${(c - r * Math.cos(a)).toFixed(1)}`;
  }).join('L')}z`;
}

/** كم تطلع النجمة برا الغلاف: على قد حجمه، وما تلمس المهام جنبه. */
const burstOut = (cover: number) => Math.round(Math.min(12, Math.max(8, cover * 0.1)));

/** تحت الغلاف خشبة الرف: النجمة ما تطلع من تحتها. */
const BURST_UNDER = 6;

const Burst = memo(function Burst({ width, height, out }: { width: number; height: number; out: number }) {
  const w = width + out * 2;
  const h = height + out + BURST_UNDER;
  return (
    <Svg width={w} height={h} pointerEvents="none">
      <Path d={toothedRect(w, h, out * 0.64, out * 1.7)} fill={COLORS.glow} stroke={COLORS.ink} strokeWidth={LINE} strokeLinejoin="round" />
    </Svg>
  );
});

/** النجمة ورا الغلاف. t = 0 مختفية و1 طالعة كاملة (التقييم)، وبدونها تنبض من البداية (الاختيار). */
export function CoverBurst({ width, height, t }: { width: number; height: number; t?: Animated.Value }) {
  const out = burstOut(width);
  const pulse = usePulse(620);
  return (
    <Animated.View
      testID="glow"
      style={{
        position: 'absolute',
        top: -out,
        left: -out,
        pointerEvents: 'none',
        opacity: t ? t.interpolate({ inputRange: [0, 0.05], outputRange: [0, 1], extrapolate: 'clamp' }) : 1,
        transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] }) }, ...(t ? [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] : [])],
      }}
    >
      <Burst width={width} height={height} out={out} />
    </Animated.View>
  );
}

/** لمعة تمر على الغلاف من طرف لطرف، وترتاح. top = وين يبدأ جسم الغلاف (القرص طالع فوقه). */
export function Sheen({ width, height, top = 0 }: { width: number; height: number; top?: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(500),
        Animated.timing(t, { toValue: 1, duration: MOTION.sheen, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.delay(1500),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [t]);
  return (
    <View style={[styles.sheen, { top, borderRadius: Math.max(6, width * 0.08) }]}>
      <Animated.View
        style={[
          styles.sheenBand,
          {
            width: width * 0.3,
            height: height * 1.4,
            top: -height * 0.2,
            transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-width * 0.75, width * 1.35] }) }, { rotate: '18deg' }],
          },
        ]}
      />
    </View>
  );
}

/** جمهور: ثلاث روس، واللي بالنص رافع يدينه. */
function CrowdIcon({ size }: { size: number }) {
  return (
    <Svg width={size * 1.3} height={size} viewBox="0 0 31 24" pointerEvents="none">
      <Path d="M9.5 3.5L12 11.5M21.5 3.5L19 11.5" stroke={COLORS.ink} strokeWidth={3.2} strokeLinecap="round" />
      <Circle cx={15.5} cy={8.2} r={4} fill={COLORS.ink} />
      <Path d="M9.6 24v-6.5a5.9 5.9 0 0 1 11.8 0V24z" fill={COLORS.ink} />
      <Circle cx={5} cy={13} r={3.3} fill={COLORS.ink} />
      <Circle cx={26} cy={13} r={3.3} fill={COLORS.ink} />
      <Path d="M.4 24v-2.6a4 4 0 0 1 7.4-2V24zM30.6 24v-2.6a4 4 0 0 0-7.4-2V24z" fill={COLORS.ink} />
    </Svg>
  );
}

/** «الجمهور يبيها» جنب اسم النوع. */
export function WantedTag() {
  return (
    <View testID="wanted" style={styles.tag}>
      <CrowdIcon size={12} />
      <Text style={styles.tagText}>{WANTED}</Text>
    </View>
  );
}

/** «الجمهور كان يبيها! × 1.5»: سطر التقييم لحظة ما تنط المبيعات. t = 0..1. */
export function WantedLine({ mult, t }: { mult: number; t: Animated.Value }) {
  return (
    <Animated.View style={[styles.tag, styles.line, { transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }]}>
      <CrowdIcon size={14} />
      <Text testID="boost" style={styles.lineText}>
        الجمهور كان يبيها! × {mult}
      </Text>
    </Animated.View>
  );
}

/** «‎+10٪ جهازك»: كم زادت قطع جهازك على المبيعات. جنب سطر الجمهور، أو جنب النوع. */
export function PartsLine({ parts, t }: { parts: number; t: Animated.Value }) {
  return (
    <Animated.View style={[styles.tag, styles.line, styles.lineSmall, { transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }]}>
      <Text testID="parts-boost" style={styles.lineTextSmall}>
        {bonusText(parts)}
      </Text>
    </Animated.View>
  );
}

const BADGE = 38;

/** النوع اللي يبيه الجمهور في اللعبة الجاية، على زر «المشروع الجاي». نفس النجمة. */
export function WantedIcon({ genre }: { genre: Genre }) {
  const pulse = usePulse(620);
  return (
    <Animated.View testID={`wanted-${genre}`} style={[styles.badge, { transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.09] }) }] }]}>
      <Svg width={BADGE} height={BADGE} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Path d={toothedRound(BADGE, 12, 4)} fill={COLORS.glow} stroke={COLORS.ink} strokeWidth={2.2} strokeLinejoin="round" />
      </Svg>
      {/* فوق النجمة: على الويب المطلق المكان يغطي العادي */}
      <View style={styles.badgeIcon}>
        <GenreIcon genre={genre} size={21} hole={COLORS.glow} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheen: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden', pointerEvents: 'none' },
  sheenBand: { position: 'absolute', left: 0, backgroundColor: 'rgba(255, 255, 255, 0.5)' },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7, borderRadius: 8, borderWidth: 1.5, borderColor: COLORS.ink, backgroundColor: COLORS.glow },
  tagText: { fontFamily: FONTS.text, fontSize: 12.5, lineHeight: 17, color: COLORS.ink },
  // مكان سطر النوع (19) بالضبط: الزيادة تطلع برا بالهامش السالب
  line: { height: 25, marginTop: -5, marginBottom: -4, paddingHorizontal: 10, borderRadius: 9, borderWidth: 2 },
  lineSmall: { paddingHorizontal: 6 },
  lineTextSmall: { fontFamily: FONTS.text, fontSize: 13, lineHeight: 21, color: COLORS.ink },
  lineText: { fontFamily: FONTS.text, fontSize: 15, lineHeight: 21, color: COLORS.ink },
  badge: { width: BADGE, height: BADGE, marginVertical: -4, marginStart: -6, alignItems: 'center', justifyContent: 'center' },
  badgeIcon: { zIndex: 1 },
});
