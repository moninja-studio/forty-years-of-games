import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { STUDIO } from '../data/balance';
import type { Project, Task } from '../engine/project';
import { feel } from './feel';
import { Box } from './GameBox';
import { Awning } from './icons';
import { AWNING_H, COLORS, FONTS, HARD_SHADOW, LINE, MIN_TOUCH, MOTION, PALETTE, USE_NATIVE_DRIVER, hardShadow } from './theme';

interface Props {
  project: Project;
  done: readonly Task[];
  onAgain(): void;
}

/** ورقة ناقد (جريدة في 1985): مقلوبة تتمايل «المسني»، تلمسها فتنقلب وتبان درجته من 10. */
function CriticCard({ index, score, width, onFlip }: { index: number; score: number; width: number; onFlip(i: number): void }) {
  const [open, setOpen] = useState(false);
  const flip = useRef(new Animated.Value(1)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const wobble = useRef(new Animated.Value(0)).current;
  const busy = useRef(false);

  // الأوراق المقلوبة تتمايل وحدة ورا الثانية: «هذي تنلمس»
  useEffect(() => {
    if (open) {
      wobble.stopAnimation();
      wobble.setValue(0);
      return;
    }
    const swing = (to: number, d: number) =>
      Animated.timing(wobble, { toValue: to, duration: d, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER });
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(250 + index * 260),
        swing(1, 110),
        swing(-1, 160),
        swing(0, 110),
        Animated.delay(900 - index * 260),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [open, index, wobble]);

  const press = () => {
    if (open || busy.current) return;
    busy.current = true;
    Animated.parallel([
      Animated.timing(flip, { toValue: 0, duration: MOTION.flipHalf, easing: Easing.in(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.timing(lift, { toValue: -10, duration: MOTION.flipHalf, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
    ]).start(() => {
      setOpen(true);
      onFlip(index);
      feel.flip();
      Animated.parallel([
        Animated.timing(flip, { toValue: 1, duration: MOTION.flipHalf, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.spring(lift, { toValue: 0, speed: 20, bounciness: 10, useNativeDriver: USE_NATIVE_DRIVER }),
      ]).start(() => {
        busy.current = false;
      });
      pop.setValue(1.1);
      Animated.spring(pop, { toValue: 1, speed: 18, bounciness: 12, useNativeDriver: USE_NATIVE_DRIVER }).start();
    });
  };

  const h = Math.round(width * 1.35);
  const rotate = wobble.interpolate({ inputRange: [-1, 1], outputRange: ['-4deg', '4deg'] });
  const good = score >= STUDIO.HIT_AVERAGE;
  return (
    // تنقلب أول ما يلمسها الإصبع (نظام اللمس مباشرة، بدون تأخير): أسرع إحساساً، وما تعتمد
    // على «click» اللي متصفح الجوال أحياناً ما يرسله لو كان الإصبع يسحب لحظة انتهاء الوقت.
    <View
      testID={`critic-${index}`}
      accessibilityRole="button"
      accessibilityLabel={open ? `ناقد: ${score} من ${STUDIO.SCORE_MAX}` : 'ورقة ناقد مقلوبة'}
      onStartShouldSetResponder={() => true}
      onResponderGrant={press}
    >
      <Animated.View
        style={[
          styles.card,
          { width, height: h },
          open ? styles.cardOpen : styles.cardClosed,
          { transform: [{ translateY: lift }, { rotate }, { scaleX: flip }, { scale: pop }] },
        ]}
      >
        {open ? (
          <>
            {/* رأس الجريدة: أخضر إذا الدرجة عالية */}
            <View style={[styles.masthead, { height: h * 0.16, backgroundColor: good ? COLORS.brand : COLORS.ink }]}>
              <View style={[styles.mastLine, { width: width * 0.42 }]} />
            </View>
            <View style={styles.cardBody}>
              <Text style={[styles.score, { fontSize: Math.round(width * 0.58), lineHeight: Math.round(width * 0.78) }]}>{score}</Text>
              <Text style={styles.outOf}>من {STUDIO.SCORE_MAX}</Text>
            </View>
          </>
        ) : (
          <View style={styles.back}>
            <Text style={[styles.backMark, { fontSize: Math.round(width * 0.5), lineHeight: Math.round(width * 0.7) }]}>؟</Text>
          </View>
        )}
      </Animated.View>
    </View>
  );
}

/** قصاصات احتفال بألوان الفريق، تطلع من الختم وتطيح. */
const CONFETTI = Array.from({ length: 18 }, (_, i) => {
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

function Confetti({ t }: { t: Animated.Value }) {
  return (
    <View style={styles.confetti}>
      {CONFETTI.map((c, i) => (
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
                { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, c.dx * 1.5], easing: Easing.out(Easing.cubic) }) },
                // تطلع وبعدها تطيح (جاذبية)
                { translateY: t.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, c.dy, c.dy + 120] }) },
                { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${c.spin}deg`] }) },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

export function ReviewScreen({ project, done, onAgain }: Props) {
  const review = project.review!;
  const { width, height } = useWindowDimensions();
  const W = Math.min(width, 480);
  const pad = W < 360 ? 12 : 16;
  const cardW = Math.floor((W - 2 * pad - 2 * 12) / 3);
  const boxSize = Math.round(Math.min(W * 0.38, height * 0.2, 160));
  const small = height < 640;

  const [flipped, setFlipped] = useState<boolean[]>(() => review.critics.map(() => false));
  const allOpen = flipped.every(Boolean);
  const [sales, setSales] = useState(0);
  const [salesDone, setSalesDone] = useState(false);

  // عداد المبيعات يركض بعد ما تنقلب كل الأوراق
  useEffect(() => {
    if (!allOpen) return;
    let raf = 0;
    const start = Date.now();
    const tick = () => {
      const k = Math.min(1, (Date.now() - start) / MOTION.salesCount);
      const eased = 1 - (1 - k) * (1 - k);
      setSales(Math.round(review.sales * eased));
      if (k < 1) raf = requestAnimationFrame(tick);
      else setSalesDone(true);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [allOpen, review.sales]);

  // نهاية العداد: نبضة للرقم، وإذا ضربة: ختم ينضرب على الشريط + قصاصات + هزة
  const salesPop = useRef(new Animated.Value(1)).current;
  const stamp = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const quake = useRef(new Animated.Value(0)).current;
  const button = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!salesDone) return;
    salesPop.setValue(1.18);
    Animated.spring(salesPop, { toValue: 1, speed: 16, bounciness: 12, useNativeDriver: USE_NATIVE_DRIVER }).start();
    const showButton = Animated.spring(button, { toValue: 1, speed: 14, bounciness: 8, useNativeDriver: USE_NATIVE_DRIVER });
    if (!review.hit) {
      showButton.start();
      return;
    }
    const step = (to: number) => Animated.timing(quake, { toValue: to, duration: 45, useNativeDriver: USE_NATIVE_DRIVER });
    Animated.sequence([
      Animated.delay(150),
      Animated.timing(stamp, { toValue: 1, duration: MOTION.stamp, easing: Easing.in(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }),
    ]).start(() => {
      feel.hit();
      Animated.timing(burst, { toValue: 1, duration: 1100, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER }).start();
      Animated.sequence([step(7), step(-6), step(4), step(-2), step(0)]).start();
      showButton.start();
    });
  }, [salesDone, review.hit, salesPop, stamp, burst, quake, button]);

  const onFlip = (i: number) => setFlipped((f) => f.map((v, j) => (j === i ? true : v)));

  return (
    <View style={styles.root}>
      <View style={styles.awning}>
        <Awning width={width} height={AWNING_H} />
      </View>
      <Animated.View
        style={[
          styles.column,
          { width: W, paddingHorizontal: pad, paddingTop: AWNING_H + (small ? 8 : 16), gap: small ? 10 : 24 },
          { transform: [{ translateX: quake }] },
        ]}
      >
        <View style={[styles.top, { height: boxSize + (small ? 8 : 16) }]}>
          <Box done={done} total={project.tasks.length} size={boxSize} stagger />
          {review.hit && (
            <View style={styles.stampWrap}>
              <Confetti t={burst} />
              <Animated.View
                testID={salesDone ? 'hit' : undefined}
                style={[
                  styles.stamp,
                  {
                    opacity: stamp.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
                    transform: [
                      { rotate: '-9deg' },
                      { scale: stamp.interpolate({ inputRange: [0, 1], outputRange: [2.6, 1] }) },
                    ],
                  },
                ]}
              >
                <Text style={styles.stampText}>ضربة!</Text>
              </Animated.View>
            </View>
          )}
        </View>

        <View style={styles.cards}>
          {review.critics.map((c, i) => (
            <CriticCard key={i} index={i} score={c} width={cardW} onFlip={onFlip} />
          ))}
        </View>

        <View style={[styles.bottom, { gap: small ? 10 : 20 }]}>
          <View style={[styles.salesBox, { opacity: allOpen ? 1 : 0 }]} testID={allOpen ? 'sales' : undefined}>
            <Text style={styles.salesLabel}>المبيعات</Text>
            <Animated.Text style={[styles.salesValue, { transform: [{ scale: salesPop }] }]}>{sales}</Animated.Text>
          </View>
          {/* الزر مكانه محجوز من البداية عشان ما تنط الشاشة لما يطلع */}
          <Animated.View
            style={{
              opacity: button,
              transform: [{ translateY: button.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
              pointerEvents: salesDone ? 'auto' : 'none',
            }}
          >
            {salesDone ? (
              <Pressable testID="again" accessibilityRole="button" onPress={onAgain}>
                {({ pressed }) => (
                  <View style={[styles.again, pressed && styles.againPressed]}>
                    <Text style={styles.againText}>مرة ثانية</Text>
                  </View>
                )}
              </Pressable>
            ) : (
              <View style={styles.again} />
            )}
          </Animated.View>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // القصاصات تطير برا الشاشة: نقصّها عشان الصفحة ما تتمدد وتنزاح
  root: { flex: 1, alignItems: 'center', backgroundColor: COLORS.bg, overflow: 'hidden' },
  awning: { position: 'absolute', top: 0, left: 0, right: 0, height: AWNING_H, pointerEvents: 'none' },
  column: { flex: 1, paddingBottom: 20, justifyContent: 'center' },
  top: { alignItems: 'center', justifyContent: 'center' },
  stampWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' },
  stamp: {
    backgroundColor: COLORS.brand,
    borderWidth: LINE + 0.5,
    borderColor: COLORS.ink,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingTop: 2,
    boxShadow: hardShadow(HARD_SHADOW + 1),
  },
  stampText: { fontFamily: FONTS.display, fontSize: 40, lineHeight: 58, color: COLORS.onBrand },
  confetti: { position: 'absolute', width: 0, height: 0, alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' },
  piece: { position: 'absolute', borderWidth: 1.5, borderColor: COLORS.ink, borderRadius: 2 },
  cards: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  card: {
    borderRadius: 14,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    overflow: 'hidden',
    minHeight: MIN_TOUCH,
    boxShadow: hardShadow(),
  },
  cardClosed: { backgroundColor: COLORS.brand },
  cardOpen: { backgroundColor: COLORS.card },
  back: {
    flex: 1,
    margin: 6,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backMark: { fontFamily: FONTS.display, color: COLORS.onBrand },
  masthead: { alignItems: 'center', justifyContent: 'center' },
  mastLine: { height: 3, borderRadius: 2, backgroundColor: COLORS.card },
  cardBody: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 6 },
  score: { fontFamily: FONTS.display, color: COLORS.ink },
  outOf: { fontFamily: FONTS.text, fontSize: 14, lineHeight: 20, color: COLORS.inkSoft, marginTop: -6 },
  bottom: { alignItems: 'center' },
  salesBox: { alignItems: 'center' },
  salesLabel: { fontFamily: FONTS.text, fontSize: 17, lineHeight: 26, color: COLORS.inkSoft },
  salesValue: { fontFamily: FONTS.display, fontSize: 50, lineHeight: 66, color: COLORS.ink },
  again: {
    minHeight: 56,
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
  againPressed: { transform: [{ translateY: 3 }], boxShadow: hardShadow(1) },
  againText: { fontFamily: FONTS.display, fontSize: 24, lineHeight: 36, color: COLORS.onBrand, paddingTop: 2 },
});
