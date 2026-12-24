/**
 * لافتة الخطر: «لازم تبيع 71» أو «ما يكفي إلا اللامع». نفس الشكل في كل مكان (اللوحة، والأزرار، والاختيار)، عشان تنعرف من النظرة.
 * الخطر ما يعتمد على اللون: مثلث تنبيه، وكلام، ولما يقوى تنقلب حبر بأطراف مخططة وتهتز.
 */
import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Outlook } from '../engine/run';
import { COLORS, FONTS, USE_NATIVE_DRIVER } from './theme';
import { needText } from './words';

/** مثلث التنبيه. */
export function AlertIcon({ size, color = COLORS.ink, mark = COLORS.card }: { size: number; color?: string; mark?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <Path d="M12 3.4L22 20.4H2z" fill={color} stroke={color} strokeWidth={3} strokeLinejoin="round" />
      <Path d="M12 9.6v4.8M12 17.8v.1" stroke={mark} strokeWidth={3} strokeLinecap="round" />
    </Svg>
  );
}

export function CheckIcon({ size, color = COLORS.ink }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <Path d="M4 13l5.4 5.4L20.4 6.6" stroke={color} strokeWidth={4.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/** شريط تحذير مخطط (حبر وأبيض). */
export function Tape({ width, height }: { width: number; height: number }) {
  let d = '';
  for (let x = -height; x < width + height; x += 10) d += `M${x} ${height}L${x + height} 0h5L${x + 5} ${height}z`;
  return (
    <View style={{ width, height, overflow: 'hidden', backgroundColor: COLORS.card }}>
      <Svg width={width} height={height} pointerEvents="none">
        <Path d={d} fill={COLORS.ink} />
      </Svg>
    </View>
  );
}

/** الخطر القوي: احتمال الإفلاس صار حقيقي (الأرقام في RUN.RISKY_SCORE). */
export const isGrave = ({ risk }: Outlook) => risk === 'last' || risk === 'risky' || risk === 'hit' || risk === 'wanted' || risk === 'short';

export const RISK_H = 21;

/** ما يطلع شي إذا المصاريف مغطّاة. testID ثابت في كل مكان مع لاحقة. */
export function RiskTag({ look, testID, big = false }: { look: Outlook; testID: string; big?: boolean }) {
  const text = needText(look);
  const grave = isGrave(look);
  const pop = useRef(new Animated.Value(1)).current;
  const sway = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!text) return;
    pop.setValue(1.25);
    Animated.spring(pop, { toValue: 1, speed: 18, bounciness: 14, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [text, pop]);
  useEffect(() => {
    if (!grave) {
      sway.setValue(0);
      return;
    }
    const to = (toValue: number, duration: number) => Animated.timing(sway, { toValue, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER });
    const loop = Animated.loop(Animated.sequence([to(1, 70), to(-1, 120), to(1, 120), to(-1, 120), to(0, 70), Animated.delay(1100)]));
    loop.start();
    return () => loop.stop();
  }, [grave, sway]);
  if (!text) return null;
  const h = big ? RISK_H + 5 : RISK_H;
  return (
    <Animated.View
      testID={testID}
      accessibilityLabel={`انتبه، اللعبة الجاية ${text}`}
      style={[
        styles.tag,
        { height: h, borderRadius: h * 0.32, transform: [{ scale: pop }, { rotate: sway.interpolate({ inputRange: [-1, 1], outputRange: ['-3deg', '3deg'] }) }] },
        grave && styles.grave,
      ]}
    >
      {grave && <Tape width={8} height={h} />}
      <AlertIcon size={big ? 17 : 14} color={grave ? COLORS.card : COLORS.ink} mark={grave ? COLORS.ink : COLORS.card} />
      <Text style={[styles.text, big && styles.big, grave && styles.graveText]} numberOfLines={1}>
        {text}
      </Text>
      {grave && <Tape width={8} height={h} />}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    overflow: 'hidden',
  },
  grave: { paddingHorizontal: 0, gap: 5, backgroundColor: COLORS.ink, borderColor: COLORS.card },
  text: { fontFamily: FONTS.text, fontSize: 13, lineHeight: 19, color: COLORS.ink },
  big: { fontSize: 15, lineHeight: 22 },
  graveText: { color: COLORS.card },
});
