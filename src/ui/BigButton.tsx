import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Outlook } from '../engine/run';
import { feel } from './feel';
import { freshGuard } from './fresh';
import { LockIcon } from './icons';
import { AlertIcon, RISK_H, RiskTag } from './Risk';
import { COLORS, FONTS, LINE, SHOP, hardShadow } from './theme';
import { needText } from './words';

export const BIG_BUTTON_H = 56;

/** الضغطة تنقبل بس إذا الزر له لحظة على الشاشة (fresh.ts). */
function useFresh(onPress: () => void, hold?: number): () => void {
  const [allow] = useState(() => freshGuard(Date.now(), hold));
  return () => {
    if (allow(Date.now())) onPress();
  };
}

/** لافتة الخطر على حافة الزر السفلى: آخر شي تشوفه قبل ما تضغط. */
function Warning({ look, testID }: { look: Outlook; testID: string }) {
  return (
    <View style={styles.warning}>
      <RiskTag look={look} testID={testID} />
    </View>
  );
}

/**
 * الزر الأساسي في كل شاشة (واحد بس): أخضر الدكّان. width = جنبه زر ثاني، فالعرض محسوب.
 * look = وش لازم اللعبة الجاية تسوي: لو فيه خطر يتعلق على الزر نفسه. hold = كم ما ياخذ ضغطات أول ما يطلع (fresh.ts).
 * icon = قدّام الكلام، وmore = معناها لقارئ الشاشة.
 */
export function BigButton({ label, onPress, testID, width, look, hold, icon, more }: { label: string; onPress(): void; testID: string; width?: number; look?: Outlook; hold?: number; icon?: ReactNode; more?: string }) {
  const press = useFresh(() => {
    feel.tap();
    onPress();
  }, hold);
  const need = look && needText(look);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={[label, more, need && `انتبه، ${need}`].filter(Boolean).join('. ')} onPress={press}>
      {({ pressed }) => (
        <View style={[styles.button, width !== undefined && [styles.fixed, { width }], !!need && styles.warned, pressed && styles.pressed]}>
          <View style={styles.labelRow}>
            {icon}
            <Text style={[styles.text, width !== undefined && width < 210 && styles.textSmall, !!need && styles.textWarned]} numberOfLines={1}>
              {label}
            </Text>
          </View>
          {need && <Warning look={look} testID="risk" />}
        </View>
      )}
    </Pressable>
  );
}

/** جهازه جاهز والأخضر له: اللعبة العادية زر أبيض صغير جنبه. look = لو فيه خطر، المثلث على زاويته. */
export function GameButton({ icon, width, look, onPress }: { icon: ReactNode; width: number; look: Outlook; onPress(): void }) {
  const press = useFresh(() => {
    feel.tap();
    onPress();
  });
  const need = needText(look);
  return (
    <Pressable testID="next-project" accessibilityRole="button" accessibilityLabel={['لعبة جديدة', need && `انتبه، ${need}`].filter(Boolean).join('. ')} onPress={press}>
      {({ pressed }) => (
        <View style={[styles.button, styles.fixed, styles.expand, { width }, pressed && styles.pressed]}>
          <View style={styles.gameIcon}>{icon}</View>
          <Text style={styles.gameText}>لعبة</Text>
          {need && (
            <View style={styles.gameRisk}>
              <AlertIcon size={20} />
            </View>
          )}
        </View>
      )}
    </Pressable>
  );
}

/** زر ثانوي: أبيض بحد حبر، بنفس مقاس الأساسي. */
export function PlainButton({ label, onPress, testID }: { label: string; onPress(): void; testID: string }) {
  const press = useFresh(() => {
    feel.tap();
    onPress();
  });
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={press}>
      {({ pressed }) => (
        <View style={[styles.button, styles.expand, pressed && styles.pressed]}>
          <Text style={[styles.text, styles.textSmall, styles.plainText]} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

/**
 * «وسّع»: زر ثانوي (أبيض بحد حبر) بسعره وإيجاره. locked = الرصيد ما يكفي: متقطع وعليه قفل، ويمتلي كل ما قرّبت من السعر.
 * المقفول ينلمس برضو، عشان يقول كم ناقص. look = الحال بعد التوسعة: الخطر يبان قبل ما يدفع.
 */
export function ExpandButton({ price, rent, desks, cash, locked, early, look, width, onPress }: {
  price: number;
  rent: number;
  desks: number;
  cash: number;
  locked: boolean;
  /** ما فتح لسه: السطرين هذولي بدل السعر والإيجار (words.earlyHq). */
  early?: readonly [string, string];
  look: Outlook;
  width: number;
  onPress(): void;
}) {
  const press = useFresh(onPress);
  const need = locked ? null : needText(look);
  return (
    <Pressable
      testID="expand"
      accessibilityRole="button"
      accessibilityLabel={`وسّع: ${desks} مكاتب. السعر ${price} ألف، والإيجار ${rent} ألف في الشهر${early ? `. ${early.join(': ')}` : locked ? '. الرصيد ما يكفي' : need ? `. انتبه، بعدها ${need}` : ''}`}
      onPress={press}
    >
      {({ pressed }) => (
        <View style={[styles.button, styles.fixed, styles.expand, { width }, locked && styles.locked, !!need && styles.warned, pressed && !locked && styles.pressed]}>
          {locked && (
            <View style={styles.savings}>
              <View style={[styles.saved, { width: `${Math.round(Math.min(1, cash / price) * 100)}%` }]} />
            </View>
          )}
          <View style={styles.row}>
            {locked && <LockIcon size={15} color={COLORS.ink} />}
            <Text style={[styles.expandText, locked && styles.lockedPrice, early && styles.earlyText, !!need && styles.expandWarned]}>{early ? early[0] : `وسّع ${price} ألف`}</Text>
          </View>
          <Text style={[styles.rent, locked && styles.lockedText, !!need && styles.rentWarned]}>{early ? early[1] : `إيجاره ${rent} في الشهر`}</Text>
          {need && <Warning look={look} testID="expand-risk" />}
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
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  expandText: { fontFamily: FONTS.display, fontSize: 19, lineHeight: 25, color: COLORS.ink },
  // القفل جنبها ياخذ مكان: سطر واحد على أضيق زر
  lockedPrice: { fontSize: 14, lineHeight: 21 },
  earlyText: { fontSize: 15, lineHeight: 22 },
  rent: { fontFamily: FONTS.text, fontSize: 13, lineHeight: 17, color: COLORS.inkSoft },
  lockedText: { color: COLORS.ink },
  // كم ادّخرت من السعر: يمتلي من اليمين
  savings: { ...StyleSheet.absoluteFill, borderRadius: 26, overflow: 'hidden' },
  saved: { height: '100%', backgroundColor: SHOP.tileDark },
  // اللافتة طرفها برا الزر، والكلام يطلع فوق شوي عشان ما تغطيه. تحت الزر على 320 تسع نقاط بس، وهي تتمايل
  warning: { position: 'absolute', left: -20, right: -20, bottom: -RISK_H * 0.28, alignItems: 'center', pointerEvents: 'none' },
  warned: { paddingBottom: RISK_H * 0.65 },
  textWarned: { lineHeight: 30 },
  expandWarned: { fontSize: 18, lineHeight: 22 },
  rentWarned: { fontSize: 12, lineHeight: 14 },
  gameIcon: { height: 30, justifyContent: 'center', transform: [{ scale: 0.86 }] },
  gameText: { fontFamily: FONTS.text, fontSize: 14, lineHeight: 18, color: COLORS.ink },
  gameRisk: { position: 'absolute', top: -8, left: -4 },
  pressed: { transform: [{ translateY: 3 }], boxShadow: hardShadow(1) },
  text: { fontFamily: FONTS.display, fontSize: 24, lineHeight: 36, color: COLORS.onBrand, paddingTop: 2 },
  textSmall: { fontSize: 21, lineHeight: 32 },
  plainText: { color: COLORS.ink },
});
