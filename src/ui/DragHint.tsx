import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import type { Skill } from '../engine/project';
import { TaskSquare } from './TaskTile';
import { COLORS, LINE, USE_NATIVE_DRIVER, hardShadow } from './theme';

export interface Point {
  x: number;
  y: number;
}

interface Props {
  from: Point;
  to: Point;
  skill: Skill;
  tile: number;
}

const HAND_W = 40;

/**
 * يد متحركة تسحب أول مهمة لموظف من نفس لونها (أول لعبة بس، بدون نص).
 * الإحداثيات بالنسبة لطبقة التراكب (يسار/فوق).
 */
export function DragHint({ from, to, skill, tile }: Props) {
  const t = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    t.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: 1900, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.delay(500),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [t, from.x, from.y, to.x, to.y]);

  const tx = t.interpolate({ inputRange: [0, 0.2, 0.75, 1], outputRange: [0, 0, to.x - from.x, to.x - from.x] });
  const ty = t.interpolate({ inputRange: [0, 0.2, 0.75, 1], outputRange: [0, 0, to.y - from.y, to.y - from.y] });
  const opacity = t.interpolate({ inputRange: [0, 0.1, 0.85, 1], outputRange: [0, 1, 1, 0] });
  const press = t.interpolate({ inputRange: [0, 0.12, 0.2, 0.75, 0.85, 1], outputRange: [1, 1, 0.85, 0.85, 1, 1] });

  const small = tile * 0.8;
  return (
    <Animated.View
      style={[
        styles.wrap,
        { left: from.x, top: from.y, opacity, transform: [{ translateX: tx }, { translateY: ty }] },
      ]}
    >
      <View style={{ position: 'absolute', left: -small / 2, top: -small / 2, opacity: 0.7 }}>
        <TaskSquare skill={skill} size={small} />
      </View>
      <Animated.View style={[styles.hand, { transform: [{ scale: press }] }]}>
        <View style={styles.finger} />
        <View style={styles.palm} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', width: 0, height: 0, pointerEvents: 'none' },
  // رأس الإصبع على النقطة نفسها
  hand: { position: 'absolute', left: -HAND_W / 2, top: -4, width: HAND_W, alignItems: 'center' },
  finger: {
    width: 16,
    height: 30,
    borderRadius: 8,
    backgroundColor: COLORS.card,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    marginBottom: -8,
    zIndex: 1,
  },
  palm: {
    width: HAND_W,
    height: 32,
    borderRadius: 12,
    backgroundColor: COLORS.card,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    boxShadow: hardShadow(3),
  },
});
