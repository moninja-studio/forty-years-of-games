/**
 * ليل الفرصة الأخيرة: نفس الدكّان وأنواره مطفية، وشريط تحذير تحت اللافتة، وأطراف الشاشة تنبض مثل القلب.
 * ينحط فوق الجدار وتحت كل شي ينلمس. lift = ضربت ونجوت: النور يرجع.
 */
import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Tape } from './Risk';
import { AWNING_H, COLORS, SHOP, USE_NATIVE_DRIVER } from './theme';

/** الشاشة القصيرة عنوانها لازق تحت اللافتة. */
const tapeHeight = (screen: number) => (screen < 600 ? 4 : 7);

export function Night({ lift = false }: { lift?: boolean }) {
  const { width, height } = useWindowDimensions();
  const heart = useRef(new Animated.Value(0)).current;
  const dark = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!lift) return;
    Animated.timing(dark, { toValue: 0, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [dark, lift]);
  useEffect(() => {
    const to = (toValue: number, duration: number) => Animated.timing(heart, { toValue, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER });
    // دقتين وراحة
    const loop = Animated.loop(Animated.sequence([to(1, 110), to(0.25, 150), to(0.8, 110), to(0, 330), Animated.delay(560)]));
    loop.start();
    return () => loop.stop();
  }, [heart]);
  return (
    <Animated.View testID="night" style={[styles.fill, { opacity: dark }]}>
      <View style={[styles.fill, styles.dark]} />
      <Animated.View style={[styles.fill, styles.edge, { opacity: heart }]} />
      <View style={styles.tape}>
        <Tape width={width} height={tapeHeight(height)} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  dark: { backgroundColor: SHOP.night, opacity: 0.93 },
  edge: { borderWidth: 9, borderColor: COLORS.track },
  tape: { position: 'absolute', top: AWNING_H, left: 0 },
});
