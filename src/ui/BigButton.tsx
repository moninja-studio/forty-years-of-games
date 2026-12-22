import { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LockIcon } from './icons';
import { COLORS, FONTS, LINE, SHOP, hardShadow } from './theme';

export const BIG_BUTTON_H = 56;

/**
 * الزر يبان في نفس مكان زر الشاشة اللي قبله، فالضغطة المزدوجة كانت تعدّي الدكّان أو النهاية كاملة.
 * أول لحظة بعد ما يطلع ما ياخذ ضغطات.
 */
const FRESH_MS = 450;
function useFresh(onPress: () => void): () => void {
  const born = useRef(Date.now()).current;
  return () => {
    if (Date.now() - born >= FRESH_MS) onPress();
  };
}

/** الزر الأساسي في كل شاشة (واحد بس): أخضر الدكّان. width = جنبه زر ثاني، فالعرض محسوب. */
export function BigButton({ label, onPress, testID, width }: { label: string; onPress(): void; testID: string; width?: number }) {
  const press = useFresh(onPress);
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={press}>
      {({ pressed }) => (
        <View style={[styles.button, width !== undefined && [styles.fixed, { width }], pressed && styles.pressed]}>
          <Text style={[styles.text, width !== undefined && width < 210 && styles.textSmall]} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

/**
 * «وسّع»: زر ثانوي (أبيض بحد حبر) بسعره وإيجاره. locked = الرصيد ما يكفي: متقطع وعليه قفل.
 * المقفول ينلمس برضو، عشان يقول كم ناقص.
 */
export function ExpandButton({ price, rent, desks, locked, width, onPress }: { price: number; rent: number; desks: number; locked: boolean; width: number; onPress(): void }) {
  const press = useFresh(onPress);
  return (
    <Pressable
      testID="expand"
      accessibilityRole="button"
      accessibilityLabel={`وسّع لمحل فيه ${desks} مكاتب. السعر ${price}، والإيجار ${rent} كل لعبة${locked ? '. الرصيد ما يكفي' : ''}`}
      onPress={press}
    >
      {({ pressed }) => (
        <View style={[styles.button, styles.fixed, styles.expand, { width }, locked && styles.locked, pressed && !locked && styles.pressed]}>
          <View style={styles.row}>
            {locked && <LockIcon size={15} color={COLORS.inkSoft} />}
            <Text style={[styles.expandText, locked && styles.lockedText]}>وسّع {price}</Text>
          </View>
          <Text style={[styles.rent, locked && styles.lockedText]}>وإيجار {rent}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: BIG_BUTTON_H,
    minWidth: 220,
    paddingHorizontal: 28,
    borderRadius: 28,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.brand,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: hardShadow(),
  },
  fixed: { minWidth: 0, paddingHorizontal: 6 },
  expand: { backgroundColor: COLORS.card },
  locked: { backgroundColor: SHOP.tile, borderStyle: 'dashed', borderColor: COLORS.inkSoft, boxShadow: 'none' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  expandText: { fontFamily: FONTS.display, fontSize: 19, lineHeight: 25, color: COLORS.ink },
  rent: { fontFamily: FONTS.text, fontSize: 13, lineHeight: 17, color: COLORS.inkSoft },
  lockedText: { color: COLORS.inkSoft },
  pressed: { transform: [{ translateY: 3 }], boxShadow: hardShadow(1) },
  text: { fontFamily: FONTS.display, fontSize: 24, lineHeight: 36, color: COLORS.onBrand, paddingTop: 2 },
  textSmall: { fontSize: 21, lineHeight: 32 },
});
