import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View, type HostInstance } from 'react-native';
import { RUN_PROJECTS, type ShelfGame } from '../engine/run';
import { feel } from './feel';
import { gameLabel, GameCover } from './GameCover';
import { averageText } from './numbers';
import type { Rect } from './stage';
import { COLORS, FONTS, LINE, MOTION, USE_NATIVE_DRIVER, hardShadow } from './theme';

const PER_ROW = 4;
const GAP = 8;
const PLANK_H = 20;
const COVER_MAX = 84;

interface Props {
  games: readonly ShelfGame[];
  width: number;
  /** من وين يطير آخر غلاف (مكانه في التقييم). بدونه الرف ثابت. */
  flyFrom?: Rect | null;
}

/** غلاف على الرف. آخر واحد يطير من التقييم ويستقر في مكانه. */
function ShelfItem({ game, size, flyFrom }: { game: ShelfGame; size: number; flyFrom?: Rect | null }) {
  const ref = useRef<HostInstance>(null);
  const t = useRef(new Animated.Value(flyFrom ? 0 : 1)).current;
  const [from, setFrom] = useState<{ dx: number; dy: number; scale: number } | null>(null);
  const measure = useCallback(() => {
    if (!flyFrom || from) return;
    ref.current?.measureInWindow((x, y, w, h) => {
      setFrom({ dx: flyFrom.x + flyFrom.w / 2 - (x + w / 2), dy: flyFrom.y + flyFrom.h / 2 - (y + h / 2), scale: flyFrom.w / w });
    });
  }, [flyFrom, from]);
  useEffect(() => {
    if (!from) return;
    Animated.timing(t, { toValue: 1, duration: MOTION.shelve, easing: Easing.inOut(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }).start(({ finished }) => {
      if (finished) feel.land();
    });
  }, [from, t]);

  const moving = flyFrom && from;
  return (
    <View ref={ref} onLayout={measure} style={{ width: size, height: size }}>
      <Animated.View
        style={{
          opacity: flyFrom && !from ? 0 : 1,
          transform: moving
            ? [
                { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [from.dx, 0] }) },
                { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [from.dy, 0] }) },
                { scale: t.interpolate({ inputRange: [0, 1], outputRange: [from.scale, 1] }) },
              ]
            : [],
        }}
      >
        <GameCover genre={game.genre} name={game.name} size={size} />
        {game.hit && (
          <View style={styles.stamp}>
            <Text style={styles.stampText}>ضربة!</Text>
          </View>
        )}
      </Animated.View>
    </View>
  );
}

/**
 * رف الدكّان: مكان لكل لعبة في الجولة، يمتلي لعبة لعبة. درجة كل لعبة على حافة الرف تحتها.
 * للفخر بس: ما له أثر في الأرقام.
 */
export function Shelf({ games, width, flyFrom }: Props) {
  const inner = width - 2 * GAP;
  const size = Math.min(COVER_MAX, Math.floor((inner - (PER_ROW - 1) * GAP) / PER_ROW));
  const rows = Math.ceil(RUN_PROJECTS / PER_ROW);
  return (
    <View testID="shelf" style={{ width }}>
      {Array.from({ length: rows }, (_, r) => {
        const slots = Array.from({ length: PER_ROW }, (_, c) => r * PER_ROW + c).filter((i) => i < RUN_PROJECTS);
        return (
          <View key={r} style={{ zIndex: rows - r }}>
            <View style={styles.row}>
              {slots.map((i) => {
                const game = games[i];
                const last = i === games.length - 1;
                return game ? (
                  <View key={i} testID={`shelf-${i}`} accessibilityLabel={gameLabel(game)} style={{ zIndex: last ? 1 : 0 }}>
                    <ShelfItem game={game} size={size} flyFrom={last ? flyFrom : null} />
                  </View>
                ) : (
                  <View key={i} style={[styles.empty, { width: size - 8, height: size - 4 }]} />
                );
              })}
            </View>
            <View style={styles.plank}>
              {slots.map((i) => (
                <View key={i} style={[styles.priceWrap, { width: size }]}>
                  {games[i] && (
                    <View style={[styles.price, games[i].hit && styles.priceHit]}>
                      <Text style={[styles.priceText, games[i].hit && styles.priceTextHit]}>{averageText(games[i].average)}</Text>
                    </View>
                  )}
                </View>
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: GAP, justifyContent: 'center', alignItems: 'flex-end', zIndex: 1 },
  empty: {
    marginHorizontal: 4,
    borderRadius: 8,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: COLORS.track,
  },
  plank: {
    height: PLANK_H,
    flexDirection: 'row',
    gap: GAP,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 5,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.brand,
    boxShadow: hardShadow(3, 'rgba(20, 48, 42, 0.25)'),
  },
  priceWrap: { alignItems: 'center' },
  price: {
    minWidth: 34,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderRadius: 5,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
  },
  priceHit: { backgroundColor: COLORS.ink },
  priceText: { fontFamily: FONTS.display, fontSize: 15, lineHeight: 20, color: COLORS.ink },
  priceTextHit: { color: COLORS.card },
  stamp: {
    position: 'absolute',
    top: -5,
    left: -4,
    paddingHorizontal: 5,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.brand,
    transform: [{ rotate: '-12deg' }],
  },
  stampText: { fontFamily: FONTS.display, fontSize: 13, lineHeight: 19, color: COLORS.onBrand },
});
