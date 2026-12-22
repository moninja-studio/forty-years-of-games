import { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, FONTS, LINE, hardShadow } from './theme';

export const BIG_BUTTON_H = 56;

/**
 * الزر يبان في نفس مكان زر الشاشة اللي قبله، فالضغطة المزدوجة كانت تعدّي الدكّان أو النهاية كاملة.
 * أول لحظة بعد ما يطلع ما ياخذ ضغطات.
 */
const FRESH_MS = 450;

/** الزر الأساسي في كل شاشة (واحد بس): أخضر الدكّان. */
export function BigButton({ label, onPress, testID }: { label: string; onPress(): void; testID: string }) {
  const born = useRef(Date.now()).current;
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={() => Date.now() - born >= FRESH_MS && onPress()}>
      {({ pressed }) => (
        <View style={[styles.button, pressed && styles.pressed]}>
          <Text style={styles.text}>{label}</Text>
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
  pressed: { transform: [{ translateY: 3 }], boxShadow: hardShadow(1) },
  text: { fontFamily: FONTS.display, fontSize: 24, lineHeight: 36, color: COLORS.onBrand, paddingTop: 2 },
});
