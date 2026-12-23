/** خلص مشروع الأبحاث: ورقة وحدة. اللمبات، والرواتب تنخصم من الرصيد، وترجع للدكّان. */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { ENGINES } from '../data/balance';
import type { Settlement } from '../engine/run';
import { BIG_BUTTON_H, BigButton } from './BigButton';
import { feel } from './feel';
import { LampIcon, ShopTop } from './icons';
import { countNumber } from './numbers';
import { MachineArrives, MachineFill } from './Research';
import { Backdrop, CalendarPage, Money } from './ShopParts';
import { calendarBox, stageLayout } from './stage';
import { COLORS, FONTS, HQ_NAME, LINE, MOTION, SHOP, USE_NATIVE_DRIVER, hardShadow } from './theme';
import { billText, engineNews } from './words';

interface Props {
  /** المحرك بعد الأبحاث (engineOf). done = كمّلت لمبات مستوى، فكبر. */
  engine: { level: number; have: number; need: number };
  done: boolean;
  settlement: Settlement;
  hq: number;
  year: number;
  month: number;
  /** ارتفاع الشاشة الفعلي (بدون هوامش النوتش). */
  screenH: number;
  onNext(): void;
}

const PER_ROW = 10;
/** اللمبات تنوّر، وبعدها الرواتب. */
const PAY_DELAY = 900;

export function LabScreen({ engine, done, settlement, hq, year, month, screenH, onNext }: Props) {
  const { width, height } = useWindowDimensions();
  const { W, pad } = stageLayout(width, height);
  const inner = W - 2 * pad;
  const tight = screenH < 600;
  const calendar = calendarBox(screenH);
  const need = done ? ENGINES[engine.level - 1].lamps : engine.need;
  const have = done ? need : engine.have;
  const [title, more] = done ? engineNews(engine.level) : [`${have} من ${need}`, 'الباقي ينتظرك'];
  const lamp = Math.floor((inner - 2 * 14 - 2 * LINE) / PER_ROW);
  const machine = tight ? 104 : 140;

  const fullBill = settlement.salaries + settlement.rent;
  const [bill, setBill] = useState(0);
  const [over, setOver] = useState(false);
  const enter = useRef(new Animated.Value(0)).current;
  const lit = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (done) feel.research();
    const show = Animated.parallel([
      Animated.spring(enter, { toValue: 1, speed: 13, bounciness: 10, useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.timing(lit, { toValue: 1, duration: PAY_DELAY - 150, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER }),
    ]);
    show.start();
    let stop = () => {};
    const pay = setTimeout(() => {
      feel.pay();
      stop = countNumber(0, fullBill, MOTION.salariesCount, setBill, () => setOver(true));
    }, PAY_DELAY);
    return () => {
      show.stop();
      clearTimeout(pay);
      stop();
    };
  }, [done, enter, fullBill, lit]);
  /** لمسة وقت العد توصّل للآخر. */
  const skip = () => {
    setBill(fullBill);
    setOver(true);
  };

  return (
    <View testID="lab" style={styles.root} onStartShouldSetResponder={() => !over} onResponderGrant={skip}>
      <Backdrop hq={hq} year={year} floor={BIG_BUTTON_H + 26} dado={tight ? 96 : 128} />
      <ShopTop hq={hq} />
      <View style={[styles.column, { width: W, paddingHorizontal: pad, paddingTop: calendar.top, paddingBottom: tight ? 10 : 18 }]}>
        <CalendarPage month={month} width={calendar.w} height={calendar.h} />
        <Animated.View style={[styles.sheet, { gap: tight ? 8 : 14, paddingVertical: tight ? 12 : 20, transform: [{ scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }] }]}>
          {done ? <MachineArrives level={engine.level} size={machine} /> : <MachineFill level={engine.level + 1} have={have} need={need} size={machine} hole={COLORS.card} />}
          <View style={styles.words}>
            <Text testID="lab-title" style={[styles.title, tight && styles.titleSmall]}>
              {title}
            </Text>
            <Text testID="lab-more" style={styles.more}>
              {more}
            </Text>
          </View>
          <View testID="lab-lamps" accessibilityLabel={`${have} لمبة من ${need}`} style={{ width: lamp * PER_ROW, flexDirection: 'row', flexWrap: 'wrap' }}>
            {Array.from({ length: need }, (_, i) => {
              const at = (i / need) * 0.8;
              return (
                <Animated.View key={i} style={{ transform: [{ scale: i < have ? lit.interpolate({ inputRange: [at, at + 0.1, at + 0.2], outputRange: [0.7, 1.25, 1], extrapolate: 'clamp' }) : 0.8 }] }}>
                  <LampIcon size={lamp} on={i < have} />
                </Animated.View>
              );
            })}
          </View>
        </Animated.View>
        <View style={styles.ledger}>
          <View style={[styles.cell, styles.paper]}>
            <Text style={styles.label}>{billText(settlement)}</Text>
            <Money testID="salaries" value={-bill} size={27} color={COLORS.ink} />
          </View>
          <View style={[styles.cell, styles.register]}>
            <Text style={[styles.label, styles.registerLabel]}>الرصيد</Text>
            <Money testID="cash" value={settlement.cashBefore - bill} size={27} color={COLORS.card} />
          </View>
        </View>
        <View style={styles.next}>{over && <BigButton testID="next" label={`لل${HQ_NAME[hq]}`} onPress={onNext} />}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, alignItems: 'center', backgroundColor: COLORS.bg, overflow: 'hidden' },
  column: { flex: 1, justifyContent: 'space-between' },
  sheet: { alignItems: 'center', borderRadius: 14, borderWidth: LINE, borderColor: COLORS.ink, backgroundColor: COLORS.card, boxShadow: hardShadow() },
  words: { alignItems: 'center' },
  title: { fontFamily: FONTS.display, fontSize: 34, lineHeight: 46, color: COLORS.ink },
  titleSmall: { fontSize: 28, lineHeight: 38 },
  more: { fontFamily: FONTS.text, fontSize: 17, lineHeight: 24, color: COLORS.inkSoft },
  ledger: { flexDirection: 'row', gap: 8 },
  cell: { flex: 1, alignItems: 'center', paddingVertical: 4, borderRadius: 12, borderWidth: LINE, borderColor: COLORS.ink },
  paper: { backgroundColor: COLORS.card },
  register: { backgroundColor: COLORS.ink, boxShadow: hardShadow(3, SHOP.shade) },
  label: { fontFamily: FONTS.text, fontSize: 14, lineHeight: 20, color: COLORS.inkSoft },
  registerLabel: { color: COLORS.track },
  next: { height: BIG_BUTTON_H, alignItems: 'center' },
});
