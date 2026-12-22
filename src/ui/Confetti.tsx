import { Animated, Easing, StyleSheet, View } from 'react-native';
import { COLORS, PALETTE } from './theme';

/** قصاصات احتفال بألوان الفريق، تطلع من نقطة وتطيح. t من 0 إلى 1. */
const PIECES = Array.from({ length: 18 }, (_, i) => {
  const a = -Math.PI / 2 + ((i / 18) * 2 - 1) * 1.35 + ((i * 37) % 7) * 0.03;
  const d = 70 + ((i * 53) % 5) * 18;
  return {
    dx: Math.cos(a) * d,
    dy: Math.sin(a) * d,
    spin: (i % 2 ? 1 : -1) * (180 + ((i * 29) % 4) * 90),
    color: [PALETTE.cobalt, PALETTE.sunflower, PALETTE.white, PALETTE.shutter][i % 4],
    w: i % 3 === 0 ? 7 : 10,
    h: i % 3 === 0 ? 14 : 10,
  };
});

export function Confetti({ t, spread = 1.5, fall = 120 }: { t: Animated.Value; spread?: number; fall?: number }) {
  return (
    <View style={styles.origin}>
      {PIECES.map((c, i) => (
        <Animated.View
          key={i}
          style={[
            styles.piece,
            {
              width: c.w,
              height: c.h,
              backgroundColor: c.color,
              opacity: t.interpolate({ inputRange: [0, 0.05, 0.75, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, c.dx * spread], easing: Easing.out(Easing.cubic) }) },
                // تطلع وبعدها تطيح (جاذبية)
                { translateY: t.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, c.dy, c.dy + fall] }) },
                { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${c.spin}deg`] }) },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  origin: { width: 0, height: 0, alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' },
  piece: { position: 'absolute', borderWidth: 1.5, borderColor: COLORS.ink, borderRadius: 2 },
});
