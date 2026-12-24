/** يمين الحلقة وقت الشغل: التاريخ يمشي، والرصيد يزيد، وغلافين من ألعابك تبيع. ما ياخذ لمسات. */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { monthsOf } from '../engine/project';
import { incomeOf, sellingGames, type Product, type ShelfGame } from '../engine/run';
import { coverHeight, GameCover } from './GameCover';
import { feel } from './feel';
import { firstTime } from './fresh';
import { moneyParts, useCountTo } from './numbers';
import { useRunnerVersion, type ProjectRunner } from './runner';
import { CalendarPage } from './ShopParts';
import type { workColumn } from './stage';
import { COLORS, FONTS, LINE, MOTION, SHOP, USE_NATIVE_DRIVER, hardShadow } from './theme';

/** كم غلاف يبان بالكثير. الدخل كله ينحسب حتى لو أكثر. */
const SHOWN = 2;
const COIN = 13;
/** العملة توصل الرصيد عند هذا من حركتها. */
const COIN_LANDS = 0.75;
/** السطر اللي يقال مرة وحدة يقعد كذا بعد أول عملة. */
const LINE_MS = 7000;
/** ثلاث سطور بإطارها، آخرها عند آخر الحلقة: هناك الدائرة أبعد. */
const LINE_H = 59;

export function WorkColumn({ runner, start, cash, shelf, products, layout, pad, lesson }: {
  runner: ProjectRunner;
  /** شهر بداية الشغلة، والرصيد وقتها. */
  start: number;
  cash: number;
  shelf: readonly ShelfGame[];
  /** الرف ومعه جهازك: كلهم يبيعون. */
  products: readonly Product[];
  layout: ReturnType<typeof workColumn>;
  pad: number;
  /** أول لعبة تبيع: «ألعابك تبيع وأنت تشتغل». */
  lesson: boolean;
}) {
  useRunnerVersion(runner);
  const month = start + monthsOf(runner.project);
  const { calendar, cash: box, covers } = layout;
  const selling = covers ? sellingGames(shelf, month).slice(0, SHOWN) : [];
  const earned = incomeOf(products, start, month);
  const shown = useCountTo(cash + earned, MOTION.income);
  const [value, unit] = moneyParts(shown);

  /** كل شهر فيه دخل: عملة من كل غلاف. */
  const coin = useRef(new Animated.Value(1)).current;
  const [teaching, setTeaching] = useState(false);
  /** أول شهر فيه دخل بس: السطر والصوت مرة وحدة، مو مع كل شهر. */
  const [first] = useState(() => firstTime(lesson));
  useEffect(() => {
    if (!first(earned > 0)) return;
    setTeaching(true);
    const t = setTimeout(feel.firstIncome, MOTION.income * COIN_LANDS);
    return () => clearTimeout(t);
  }, [earned, first]);
  useEffect(() => {
    if (!earned) return;
    coin.setValue(0);
    Animated.timing(coin, { toValue: 1, duration: MOTION.income, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [coin, earned]);
  useEffect(() => {
    if (!teaching) return;
    const t = setTimeout(() => setTeaching(false), LINE_MS);
    return () => clearTimeout(t);
  }, [teaching]);

  return (
    <View style={[styles.layer, { right: pad }]}>
      <View style={[styles.at, { top: calendar.top }]}>
        <CalendarPage month={month} width={calendar.w} height={calendar.h} />
      </View>
      <Animated.View
        testID="work-cash"
        accessibilityLabel={`الرصيد ${value} ${unit}`}
        style={[styles.at, styles.cash, { top: box.top, width: box.w, height: box.h, transform: [{ scale: coin.interpolate({ inputRange: [0, COIN_LANDS, 0.85, 1], outputRange: [1, 1, 1.1, 1] }) }] }]}
      >
        <Text style={styles.value}>{value}</Text>
        <Text style={styles.unit}>{unit}</Text>
      </Animated.View>
      {covers &&
        selling.map((game, i) => {
          const right = i * (covers.w + covers.gap);
          return (
            <View key={game.name} testID={`selling-${i}`} style={[styles.at, { top: covers.top, right }]}>
              <GameCover genre={game.genre} year={game.year} size={covers.w} />
              <Animated.View
                style={[
                  styles.coin,
                  {
                    left: (covers.w - COIN) / 2,
                    opacity: coin.interpolate({ inputRange: [0, 0.04, 0.72, 0.8], outputRange: [0, 1, 1, 0], extrapolate: 'clamp' }),
                    transform: [
                      { translateX: coin.interpolate({ inputRange: [0, 0.8], outputRange: [0, right + covers.w / 2 - box.w / 2], extrapolate: 'clamp' }) },
                      // تنط فوق الرصيد، وتطيح فيه
                      { translateY: coin.interpolate({ inputRange: [0, 0.45, 0.8], outputRange: [4, box.top - covers.top - 10, box.top - covers.top + 8], extrapolate: 'clamp', easing: Easing.inOut(Easing.quad) }) },
                    ],
                  },
                ]}
              >
                <View style={styles.coinHole} />
              </Animated.View>
            </View>
          );
        })}
      {teaching && covers && (
        <View testID="selling-line" style={[styles.at, styles.lesson, { top: Math.max(covers.top + coverHeight(covers.w) + 9, layout.bottom - LINE_H), width: box.w }]}>
          <Text style={styles.lessonText}>ألعابك تبيع وأنت تشتغل</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, direction: 'ltr', pointerEvents: 'none', zIndex: 1 },
  at: { position: 'absolute', right: 0 },
  cash: { alignItems: 'center', justifyContent: 'center', borderRadius: 8, borderWidth: LINE, borderColor: COLORS.ink, backgroundColor: COLORS.ink, boxShadow: hardShadow(3, SHOP.shade) },
  value: { fontFamily: FONTS.display, fontSize: 18, lineHeight: 18, height: 16, color: COLORS.card },
  unit: { fontFamily: FONTS.text, fontSize: 11, lineHeight: 13, color: COLORS.card },
  coin: { position: 'absolute', top: 0, width: COIN, height: COIN, borderRadius: COIN / 2, borderWidth: 2, borderColor: COLORS.ink, backgroundColor: COLORS.card, alignItems: 'center', justifyContent: 'center' },
  coinHole: { width: 4, height: 4, borderRadius: 2, backgroundColor: COLORS.brand },
  // بعرض خانة الرصيد: زاوية الحلقة تحتها فاضية
  lesson: { paddingHorizontal: 2, paddingVertical: 2, borderRadius: 8, borderWidth: 2, borderColor: COLORS.ink, backgroundColor: COLORS.card },
  lessonText: { fontFamily: FONTS.text, fontSize: 12.5, lineHeight: 17, color: COLORS.ink, textAlign: 'center' },
});
