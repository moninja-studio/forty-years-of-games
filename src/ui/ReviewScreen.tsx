import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View, useWindowDimensions, type HostInstance } from 'react-native';
import { STUDIO } from '../data/balance';
import type { Project, Task } from '../engine/project';
import type { Genre, Settlement } from '../engine/run';
import { BIG_BUTTON_H, BigButton } from './BigButton';
import { feel } from './feel';
import { GameCover } from './GameCover';
import { ShopAwning } from './icons';
import { countNumber, signed } from './numbers';
import type { Rect } from './stage';
import { AWNING_H, COLORS, FONTS, GENRE_NAME, HARD_SHADOW, LINE, MIN_TOUCH, MOTION, PALETTE, USE_NATIVE_DRIVER, hardShadow } from './theme';

interface Props {
  project: Project;
  genre: Genre;
  name: string;
  done: readonly Task[];
  settlement: Settlement;
  /** آخر مشروع في الجولة أو إفلاس: الزر يودّي للنهاية بدل الدكّان. */
  last: boolean;
  /** cover = مكان الغلاف على الشاشة، منه يطير للرف. */
  onNext(cover: Rect | null): void;
}

/** خطوات الشاشة بعد قلب الأوراق: المبيعات تنزل، وبعدها الرواتب تنخصم، وبعدها الزر. */
type Step = 'cards' | 'sales' | 'salaries' | 'done';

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

/** خانة في الحساب: عنوان ورقم. مكانها محجوز وتطلع لما يجي دورها. */
function LedgerItem({ label, value, shown = true, big = false, testID }: { label: string; value: string; shown?: boolean; big?: boolean; testID: string }) {
  return (
    <View style={[styles.ledgerItem, big && styles.ledgerBig, { opacity: shown ? 1 : 0 }]}>
      <Text style={styles.ledgerLabel}>{label}</Text>
      <Text testID={testID} style={styles.ledgerValue}>
        {value}
      </Text>
    </View>
  );
}

export function ReviewScreen({ project, genre, name, done, settlement, last, onNext }: Props) {
  const review = project.review!;
  const { width, height } = useWindowDimensions();
  const W = Math.min(width, 480);
  const pad = W < 360 ? 12 : 16;
  const cardW = Math.floor((W - 2 * pad - 2 * 12) / 3);
  const coverSize = Math.round(Math.min(W * 0.38, height * 0.2, 160));
  const small = height < 640;

  const [flipped, setFlipped] = useState<boolean[]>(() => review.critics.map(() => false));
  const allOpen = flipped.every(Boolean);
  const [step, setStep] = useState<Step>('cards');
  const [sales, setSales] = useState(0);
  const [salaries, setSalaries] = useState(0);
  const cash = settlement.cashBefore + sales - salaries;

  useEffect(() => {
    if (allOpen) setStep('sales');
  }, [allOpen]);

  const stamp = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const quake = useRef(new Animated.Value(0)).current;
  const button = useRef(new Animated.Value(0)).current;

  // المبيعات تدخل الرصيد. وإذا ضربة: ختم ينضرب على الغلاف + قصاصات + هزة، وبعدها الرواتب
  useEffect(() => {
    if (step !== 'sales') return;
    return countNumber(0, settlement.sales, MOTION.salesCount, setSales, () => {
      if (!review.hit) {
        setStep('salaries');
        return;
      }
      const shift = (to: number) => Animated.timing(quake, { toValue: to, duration: 45, useNativeDriver: USE_NATIVE_DRIVER });
      Animated.timing(stamp, { toValue: 1, duration: MOTION.stamp, easing: Easing.in(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }).start(() => {
        feel.hit();
        Animated.timing(burst, { toValue: 1, duration: 1100, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER }).start();
        Animated.sequence([shift(7), shift(-6), shift(4), shift(-2), shift(0)]).start(() => setStep('salaries'));
      });
    });
  }, [step, settlement.sales, review.hit, stamp, burst, quake]);

  // الرواتب تنخصم من الرصيد
  useEffect(() => {
    if (step !== 'salaries') return;
    let stop = () => {};
    const t = setTimeout(() => {
      stop = countNumber(0, settlement.salaries, MOTION.salariesCount, setSalaries, () => {
        if (settlement.cashAfter < 0) feel.reject();
        setStep('done');
      });
    }, 250);
    return () => {
      clearTimeout(t);
      stop();
    };
  }, [step, settlement.salaries, settlement.cashAfter]);

  const over = step === 'done';
  useEffect(() => {
    if (over) Animated.spring(button, { toValue: 1, speed: 14, bounciness: 8, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [over, button]);

  const onFlip = (i: number) => setFlipped((f) => f.map((v, j) => (j === i ? true : v)));

  const coverRef = useRef<HostInstance>(null);
  const next = () => {
    if (!coverRef.current) onNext(null);
    else coverRef.current.measureInWindow((x, y, w, h) => onNext({ x, y, w, h }));
  };

  return (
    <View style={styles.root} testID="review">
      <ShopAwning />
      <Animated.View
        style={[
          styles.column,
          { width: W, paddingHorizontal: pad, paddingTop: AWNING_H + (small ? 8 : 16), gap: small ? 10 : 24 },
          { transform: [{ translateX: quake }] },
        ]}
      >
        <View style={styles.top}>
          <View ref={coverRef} style={{ width: coverSize, height: coverSize }}>
            <GameCover genre={genre} size={coverSize} work={{ done, total: project.tasks.length }} />
          </View>
          <Text testID="game-name" style={styles.gameName} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.gameGenre}>{GENRE_NAME[genre]}</Text>
          {review.hit && (
            <View style={[styles.stampWrap, { height: coverSize }]}>
              <Confetti t={burst} />
              <Animated.View
                testID={step === 'salaries' || over ? 'hit' : undefined}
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

        {/* الحساب: الرصيد القديم ظاهر من البداية، والمبيعات تزيده والرواتب تنقصه قدّامك */}
        <View style={styles.ledger}>
          <LedgerItem testID="sales" label="المبيعات" value={signed(sales, true)} shown={step !== 'cards'} />
          <LedgerItem testID="salaries" label="الرواتب" value={signed(-salaries)} shown={step === 'salaries' || over} />
          <LedgerItem testID="cash" label="الرصيد" value={signed(cash)} big />
        </View>

        {/* الزر مكانه محجوز من البداية عشان ما تنط الشاشة لما يطلع */}
        <Animated.View
          style={[
            styles.next,
            { opacity: button, transform: [{ translateY: button.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] },
          ]}
        >
          {over && <BigButton testID="next" label={last ? 'النهاية' : 'للدكّان'} onPress={next} />}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // القصاصات تطير برا الشاشة: نقصّها عشان الصفحة ما تتمدد وتنزاح
  root: { flex: 1, alignItems: 'center', backgroundColor: COLORS.bg, overflow: 'hidden' },
  column: { flex: 1, paddingBottom: 20, justifyContent: 'center' },
  top: { alignItems: 'center', justifyContent: 'center' },
  gameName: { marginTop: 6, fontFamily: FONTS.display, fontSize: 26, lineHeight: 36, color: COLORS.ink },
  gameGenre: { marginTop: -4, fontFamily: FONTS.text, fontSize: 14, lineHeight: 20, color: COLORS.inkSoft },
  stampWrap: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' },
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
  ledger: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  ledgerItem: { flex: 1, alignItems: 'center', paddingVertical: 4 },
  ledgerBig: { borderRadius: 14, borderWidth: LINE, borderColor: COLORS.ink, backgroundColor: COLORS.card, paddingVertical: 4 - LINE },
  ledgerLabel: { fontFamily: FONTS.text, fontSize: 14, lineHeight: 20, color: COLORS.inkSoft },
  ledgerValue: { fontFamily: FONTS.display, fontSize: 30, lineHeight: 40, color: COLORS.ink },
  next: { height: BIG_BUTTON_H, alignItems: 'center' },
});
