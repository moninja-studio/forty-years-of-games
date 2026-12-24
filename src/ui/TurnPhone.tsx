import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { COLORS, FONTS, USE_NATIVE_DRIVER } from './theme';

/** تحت هذا الارتفاع والشاشة بالعرض: الأزرار تطلع برا، فاللعبة ما تنلعب. */
const SHORT = 480;
export const isSideways = (width: number, height: number) => width > height && height < SHORT;

/** «لفّ جوالك»: اللعبة للجوال الواقف. التطبيق مقفول عليه (app.json)، والمتصفح لا. تغطي كل شي، والوقت واقف وراها. */
export function TurnPhone() {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(500),
        Animated.timing(t, { toValue: 1, duration: 520, easing: Easing.inOut(Easing.back(1.4)), useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.delay(1300),
        Animated.timing(t, { toValue: 0, duration: 300, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [t]);
  return (
    <View testID="turn-phone" style={styles.cover}>
      <Animated.View style={{ transform: [{ rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '0deg'] }) }] }}>
        <Svg width={92} height={150} viewBox="0 0 92 150" pointerEvents="none">
          <Rect x={4} y={9} width={84} height={138} rx={14} fill={COLORS.ink} />
          <Rect x={4} y={3} width={84} height={138} rx={14} fill={COLORS.card} />
          <Path d="M5.5 17q0-12.5 12.5-12.5H74q12.5 0 12.5 12.5V28H5.5z" fill={COLORS.brand} />
          <Rect x={4} y={3} width={84} height={138} rx={14} fill="none" stroke={COLORS.ink} strokeWidth={5} />
          <Path d="M5 28H87" stroke={COLORS.ink} strokeWidth={4} />
          <Rect x={18} y={40} width={56} height={44} rx={6} fill={COLORS.track} />
          <Rect x={18} y={106} width={56} height={18} rx={9} fill={COLORS.brand} stroke={COLORS.ink} strokeWidth={4} />
        </Svg>
      </Animated.View>
      <View>
        <Text style={styles.title}>لفّ جوالك</Text>
        <Text style={styles.line}>اللعبة تنلعب والجوال واقف</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFill, zIndex: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 54, backgroundColor: COLORS.bg },
  title: { fontFamily: FONTS.display, fontSize: 40, lineHeight: 56, color: COLORS.ink },
  line: { fontFamily: FONTS.text, fontSize: 18, lineHeight: 27, color: COLORS.inkSoft },
});
