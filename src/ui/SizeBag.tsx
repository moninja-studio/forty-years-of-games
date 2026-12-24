/**
 * كيس «كبيرة» في الاختيار: ينسحب من مكانه جنب العنوان على أي غلاف، أو ينلمس وبعده الغلاف.
 * عنصر واحد يتحرك بين مكانه والرف، وما ينشال أبداً: الإصبع ماسكه وقت السحب.
 */
import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { feel } from './feel';
import { DRAG_SLOP } from './finger';
import { money } from './numbers';
import { Bag } from './Research';
import { useShake } from './useShake';
import { COLORS, FONTS, LINE, SHOP, USE_NATIVE_DRIVER } from './theme';
import { useFingerDrag } from './useFingerDrag';
import type { Point } from './DragHint';

export const BIG = 'كبيرة';
/** الكيس يطلع فوق الإصبع كذا، عشان سعره يبقى باين. */
const LIFT = 26;

interface Props {
  /** تكلفة الكبيرة: هي اللي تروح لو فشلت. */
  price: number;
  size: number;
  home: Point;
  /** مكانه على الرف جنب اللعبة. null = في مكانه. */
  spot: Point | null;
  /** الرصيد ما يكفيه. */
  short: boolean;
  /** انلمس، وينتظر غلاف. */
  armed: boolean;
  onGrab(): void;
  /** وين الإصبع (في النافذة). */
  onMove(x: number, y: number): void;
  /** أفلته. moved = false: لمسة. */
  onDrop(x: number, y: number, moved: boolean): void;
  /** لمس مكانه الفاضي: يرجع. */
  onHome(): void;
}

export function SizeBag({ price, size, home, spot, short, armed, onGrab, onMove, onDrop, onHome }: Props) {
  const at = spot ?? home;
  const pos = useRef(new Animated.ValueXY(at)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const { shake, refuse } = useShake();
  const held = useRef(false);
  const settle = () => Animated.spring(pos, { toValue: at, speed: 18, bounciness: 7, useNativeDriver: USE_NATIVE_DRIVER }).start();
  useEffect(() => {
    if (!held.current) settle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at.x, at.y]);
  const raise = (toValue: number) => Animated.spring(lift, { toValue, speed: 30, bounciness: 10, useNativeDriver: USE_NATIVE_DRIVER }).start();
  useEffect(() => {
    if (!held.current) raise(armed ? 0.5 : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [armed]);

  const drag = useFingerDrag({
    onGrab: () => {
      onGrab();
      if (short) return refuse();
      held.current = true;
      raise(1);
    },
    onMove: (dx, dy, x, y) => {
      if (short) return;
      pos.setValue({ x: at.x + dx, y: at.y + dy });
      if (Math.abs(dx) + Math.abs(dy) > DRAG_SLOP) onMove(x, y); // رجفة الإصبع في اللمسة مو سحب
    },
    onDrop: (x, y, moved) => {
      if (short) return;
      held.current = false;
      raise(0);
      settle();
      onDrop(x, y, moved);
    },
  });

  return (
    <View style={styles.layer}>
      {/* مكانه يبقى مرسوم لما يروح: يرجع بلمسة */}
      <Pressable
        testID="size-normal"
        accessibilityRole="button"
        accessibilityLabel="رجّع الكيس: لعبة عادية"
        disabled={!spot}
        onPress={() => {
          feel.bagBack();
          onHome();
        }}
        style={[styles.home, { left: home.x, top: home.y, width: size, height: size, borderRadius: size / 2, opacity: spot ? 1 : 0 }]}
      />
      <Animated.View
        testID="size-big"
        accessibilityRole="button"
        accessibilityLabel={`كيس اللعبة الكبيرة، ${money(price)}. ${short ? 'الرصيد ما يكفي' : 'اسحبه على لعبة. لو فشلت راح، ولو ضربت يرجع'}`}
        aria-disabled={short}
        aria-selected={!!spot}
        {...drag}
        style={[
          styles.bag,
          {
            width: size,
            height: size,
            transform: [
              { translateX: pos.x },
              { translateY: pos.y },
              { translateX: shake },
              { translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -LIFT] }) },
              { scale: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.14] }) },
            ],
          },
        ]}
      >
        <Bag price={price} size={size} short={short} lifted={armed} />
        {!spot && (
          <View style={styles.tagWrap}>
            <Text style={styles.tag} numberOfLines={1}>
              {BIG}
            </Text>
          </View>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, direction: 'ltr', pointerEvents: 'box-none' },
  home: { position: 'absolute', borderWidth: LINE, borderStyle: 'dashed', borderColor: COLORS.inkSoft, backgroundColor: SHOP.tile },
  bag: { position: 'absolute', left: 0, top: 0 },
  tagWrap: { position: 'absolute', left: -10, right: -10, top: '97%', alignItems: 'center', pointerEvents: 'none' },
  tag: { paddingHorizontal: 7, borderRadius: 7, overflow: 'hidden', backgroundColor: COLORS.ink, fontFamily: FONTS.text, fontSize: 13, lineHeight: 17, color: COLORS.card },
});
