import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View, useWindowDimensions, type HostInstance } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { AUDIENCE, CONSOLE, STUDIO } from '../data/balance';
import type { Project, Task } from '../engine/project';
import { costAt, verdictOf, type Run, type Seat, type Settlement } from '../engine/run';
import { BIG_BUTTON_H, BigButton } from './BigButton';
import { ConsoleArt } from './Console';
import { Confetti } from './Confetti';
import { feel } from './feel';
import { coverHeight, GameCover, gameForm, type GameForm } from './GameCover';
import { ShopTop } from './icons';
import { countNumber, fitMoney, moneyUp } from './numbers';
import { Night } from './Night';
import { Head } from './People';
import { AlertIcon, CheckIcon } from './Risk';
import { BagFate, ResultPlate } from './Result';
import { HitStamp, stampSpot } from './Shelf';
import { CoverBurst, PartsLine, WantedLine } from './Shine';
import { Backdrop, CalendarPage, Money } from './ShopParts';
import { calendarBox, type Rect } from './stage';
import { AWNING_H, COLORS, COVER_TONES, FONTS, GENRE_NAME, HQ_NAME, LINE, MIN_TOUCH, MOTION, SHOP, USE_NATIVE_DRIVER, hardShadow } from './theme';
import { billText, HIT_RULE } from './words';

interface Props {
  project: Project;
  /** اللعبة نفسها. genre = null: جهازك. */
  current: NonNullable<Run['current']>;
  /** سنة بدايتها، والتاريخ الحين (نزلت فيه). */
  year: number;
  month: number;
  /** رقم المقر، ومكاتبه وقت المشروع (null = فاضي). كل الفريق ياخذ راتبه، حتى اللي في دورة. */
  hq: number;
  seats: readonly (Seat | null)[];
  /** ارتفاع الشاشة الفعلي (بدون هوامش النوتش). */
  screenH: number;
  done: readonly Task[];
  settlement: Settlement;
  /** لعبته الأخيرة: ليل، ولو ضرب يرجع النور. */
  final: boolean;
  /** ما ضرب ولا مرة قبلها: نقول له وش هي الضربة. */
  teach: boolean;
  /** أفلس: الزر يودّي للنهاية بدل الدكّان. */
  last: boolean;
  /** cover = مكان الغلاف على الشاشة، منه يطير للرف. */
  onNext(cover: Rect | null): void;
}

/** خطوات الشاشة بعد قلب الأوراق: المبيعات تنزل، وبعدها المصاريف (رواتب وإيجار) تنخصم، وبعدها الزر. */
type Step = 'cards' | 'sales' | 'bill' | 'done';

/** غلاف كل مجلة بلون: ألوان الأغلفة، ولا وحدة منها لون تخصص. */
const MAGAZINE = [COVER_TONES.racing[0].far, COVER_TONES.adventure[0].ground, COVER_TONES.puzzle[1].sky];

/** ناقد 2001: تلفزيون. جسمه بلاستيك فاتح، وشاشته قبل ما تلمسها أشرطة اختبار البث. كلها من ألوان الأغلفة. */
const TV_SET = [COVER_TONES.racing[0].sky, COVER_TONES.adventure[0].sky, COVER_TONES.puzzle[0].sky];
const TV_BARS = [COVER_TONES.rpg[0].light, COVER_TONES.rhythm[2].far, COVER_TONES.adventure[2].light, COVER_TONES.puzzle[2].ground, COVER_TONES.racing[0].sky, COVER_TONES.rpg[0].far];

/** الناقد يتغير مع الزمن: جريدة 1985، ومجلة 1993، وبرنامج تلفزيون 2001. */
type Critic = 'paper' | 'magazine' | 'tv';
const CRITIC: Record<GameForm, Critic> = { cartridge: 'paper', floppy: 'magazine', disc: 'tv' };

/** شاشة التلفزيون: تنطفي لخط وتفتح على الدرجة (نفس مدة قلبة الورقة)، وتحتها شريط البرنامج أخضر إذا الدرجة عالية. */
function TvFace({ open, score, width, height: h, flip }: { open: boolean; score: number; width: number; height: number; flip: Animated.Value }) {
  const foot = Math.round(h * 0.13);
  const screen = { w: width - 2 * LINE - 12, h: h - 2 * LINE - 10 - foot };
  const band = Math.max(20, Math.round(screen.h * 0.25));
  return (
    <View style={styles.tv}>
      <View style={[styles.tvGlass, { width: screen.w, height: screen.h }]}>
        <Animated.View style={[styles.tvPicture, { transform: [{ scaleY: flip.interpolate({ inputRange: [0, 1], outputRange: [0.04, 1] }) }] }]}>
          {open ? (
            <>
              <View style={styles.tvScore}>
                <Text style={[styles.score, { fontSize: Math.round(width * 0.55), lineHeight: Math.round(width * 0.64) }]}>{score}</Text>
              </View>
              <View style={[styles.tvBand, { height: band }, score >= STUDIO.HIT_AVERAGE && styles.tvBandGood]}>
                <Text style={styles.tvBandText}>من {STUDIO.SCORE_MAX}</Text>
              </View>
            </>
          ) : (
            <>
              <View style={styles.tvBars}>
                {TV_BARS.map((color) => (
                  <View key={color} style={{ flex: 1, backgroundColor: color }} />
                ))}
              </View>
              <View style={[styles.tvDisc, { width: screen.h * 0.74, height: screen.h * 0.74, borderRadius: screen.h }]}>
                <Text style={[styles.backMark, { fontSize: Math.round(screen.h * 0.5), lineHeight: Math.round(screen.h * 0.7) }]}>؟</Text>
              </View>
            </>
          )}
        </Animated.View>
      </View>
      <View style={[styles.tvFoot, { height: foot }]}>
        <View style={styles.tvKnob} />
        <View style={styles.tvKnob} />
        <View style={styles.tvSpeaker}>
          <View style={styles.tvSlit} />
          <View style={styles.tvSlit} />
        </View>
      </View>
    </View>
  );
}

/** باركود المجلة. */
function Barcode({ h }: { h: number }) {
  return (
    <Svg width={26} height={h} viewBox="0 0 26 12" preserveAspectRatio="none" pointerEvents="none">
      <Path d="M1 0v12M4.5 0v12M7 0v12M11 0v12M13.5 0v12M18 0v12M20.5 0v12M24.5 0v12" stroke={COLORS.ink} strokeWidth={1.7} />
    </Svg>
  );
}

/**
 * ورقة ناقد: مقلوبة تتمايل «المسني»، تلمسها فتنقلب وتبان درجته من 10.
 * جريدة في 1985، ومن 1993 مجلة ملوّنة لها كعب وعنوان وباركود، ومن 2001 تلفزيون: شاشته هي اللي تنقلب، والجهاز ثابت.
 */
function CriticCard({ index, score, width, height: h, kind, onFlip }: { index: number; score: number; width: number; height: number; kind: Critic; onFlip(i: number): void }) {
  const magazine = kind === 'magazine';
  const tv = kind === 'tv';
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
    feel.turn(tv);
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

  const rotate = wobble.interpolate({ inputRange: [-1, 1], outputRange: ['-4deg', '4deg'] });
  const good = score >= STUDIO.HIT_AVERAGE;
  return (
    // تنقلب أول ما يلمسها الإصبع (نظام اللمس مباشرة، بدون تأخير): أسرع إحساساً، وما تعتمد
    // على «click» اللي متصفح الجوال أحياناً ما يرسله لو كان الإصبع يسحب لحظة انتهاء الوقت.
    <View
      testID={`critic-${index}`}
      accessibilityRole="button"
      accessibilityLabel={open ? `ناقد: ${score} من ${STUDIO.SCORE_MAX}` : tv ? 'تلفزيون ناقد ما انفتح' : 'ورقة ناقد مقلوبة'}
      // المفتوحة تعدّي اللمسة للشاشة: وقت العد، اللمسة تختصره من أي مكان
      onStartShouldSetResponder={() => !open}
      onResponderGrant={press}
    >
      <Animated.View
        style={[
          styles.card,
          // اللمسة على الورقة نفسها مو على «؟»: القلبة تشيل «؟» وهو تحت الإصبع، فتضيع رفعة الإصبع واللمسة اللي بعدها
          { width, height: h, pointerEvents: 'none' },
          open ? styles.cardOpen : styles.cardClosed,
          magazine && styles.magazine,
          magazine && !open && { backgroundColor: MAGAZINE[index % MAGAZINE.length] },
          tv && [styles.tvSet, { backgroundColor: TV_SET[index % TV_SET.length] }],
          { transform: [{ translateY: lift }, { rotate }, { scaleX: tv ? 1 : flip }, { scale: pop }] },
        ]}
      >
        {tv ? (
          <TvFace open={open} score={score} width={width} height={h} flip={flip} />
        ) : open ? (
          <>
            {/* راس الجريدة أو المجلة: أخضر إذا الدرجة عالية */}
            <View style={[styles.masthead, { height: h * (magazine ? 0.22 : 0.16), backgroundColor: good ? COLORS.brand : COLORS.ink }]}>
              {magazine ? <View style={[styles.mastBlock, { width: width * 0.56, height: h * 0.09 }]} /> : <View style={[styles.mastLine, { width: width * 0.42 }]} />}
            </View>
            <View style={styles.cardBody}>
              <Text style={[styles.score, { fontSize: Math.round(width * 0.58), lineHeight: Math.round(width * (magazine ? 0.68 : 0.78)) }]}>{score}</Text>
              {magazine ? (
                <View style={styles.magFoot}>
                  <Text style={[styles.outOf, styles.outOfMag]}>من {STUDIO.SCORE_MAX}</Text>
                  <Barcode h={12} />
                </View>
              ) : (
                <Text style={styles.outOf}>من {STUDIO.SCORE_MAX}</Text>
              )}
            </View>
          </>
        ) : magazine ? (
          <View style={styles.magCover}>
            <View style={[styles.magTitle, { height: h * 0.15 }]}>
              <View style={[styles.mastBlock, styles.magInk, { width: width * 0.5, height: h * 0.055 }]} />
            </View>
            <View style={[styles.magBurst, { width: width * 0.62, height: width * 0.62, borderRadius: width }]}>
              <Text style={[styles.magMark, { fontSize: Math.round(width * 0.44), lineHeight: Math.round(width * 0.6) }]}>؟</Text>
            </View>
            <View style={[styles.magLines, { width: width * 0.6 }]}>
              <View style={styles.magLine} />
              <View style={[styles.magLine, { width: '64%' }]} />
            </View>
          </View>
        ) : (
          <View style={styles.back}>
            <Text style={[styles.backMark, { fontSize: Math.round(width * 0.5), lineHeight: Math.round(width * 0.7) }]}>؟</Text>
          </View>
        )}
        {/* كعب المجلة على اليمين (عربي) */}
        {magazine && <View style={[styles.spine, open && styles.spineOpen]} />}
      </Animated.View>
    </View>
  );
}

/** عملة تطير من خانة لخانة في الحساب، بقوس. at = متى تطلع ومتى توصل (0..1). */
const COIN = 16;
const COIN_FLIGHT = 0.3;
const coinArrival = (i: number, n: number) => COIN_FLIGHT + (i / Math.max(1, n - 1)) * (0.97 - COIN_FLIGHT);

function Coins({ t, n, fromX, toX }: { t: Animated.Value; n: number; fromX: number; toX: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const end = coinArrival(i, n);
        const start = end - COIN_FLIGHT;
        const mid = (start + end) / 2;
        return (
          <Animated.View
            key={i}
            style={[
              styles.coin,
              {
                left: toX - COIN / 2,
                opacity: t.interpolate({ inputRange: [start, start + 0.02, end - 0.02, end], outputRange: [0, 1, 1, 0], extrapolate: 'clamp' }),
                transform: [
                  { translateX: t.interpolate({ inputRange: [start, end], outputRange: [fromX - toX, 0], extrapolate: 'clamp' }) },
                  { translateY: t.interpolate({ inputRange: [start, mid, end], outputRange: [6, -30, 6], extrapolate: 'clamp' }) },
                ],
              },
            ]}
          >
            <View style={styles.coinHole} />
          </Animated.View>
        );
      })}
    </>
  );
}

/** نبضة صغيرة مع وصول كل عملة. from = القيمة الساكنة، to = القمة. */
function beats(t: Animated.Value, n: number, from: number, to: number) {
  const inputRange = [0];
  const outputRange = [from];
  for (let i = 0; i < n; i++) {
    const at = coinArrival(i, n) * 0.96;
    inputRange.push(at - 0.01, at, at + 0.035);
    outputRange.push(from, to, from);
  }
  return t.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
}

/** نغمة الإفلاس تنتظر ختم «خسّرتك» يوصل ويهدا، فما تنعزف فوقه. */
const AFTER_LOSS_MS = 450;
const SALES_COINS = 7;
const LEDGER_GAP = 8;

export function ReviewScreen({ project, current, year, month, hq, seats, screenH, done, settlement, last, final, teach, onNext }: Props) {
  const review = project.review!;
  const { genre, name } = current;
  const { width } = useWindowDimensions();
  const W = Math.min(width, 480);
  const pad = W < 360 ? 12 : 16;
  const inner = W - 2 * pad;
  const tight = screenH < 600;
  const small = screenH < 720;
  const calendar = calendarBox(screenH);
  const cardW = Math.floor((inner - 2 * 12) / 3);
  const cardH = Math.round(cardW * (tight ? 1.12 : small ? 1.15 : 1.35));
  const coverSize = screenH < 560 ? 92 : tight ? 102 : small ? 118 : Math.min(190, Math.round(screenH * 0.215));

  const [flipped, setFlipped] = useState<boolean[]>(() => review.critics.map(() => false));
  const allOpen = flipped.every(Boolean);
  const [step, setStep] = useState<Step>('cards');
  const [sales, setSales] = useState(0);
  /** الجمهور كان يبيها، أو جهازك يزيد المبيعات: فيه نطة بعد العد. */
  const lifted = project.wanted || project.parts > 0;
  /** النطة صارت. */
  const [boosted, setBoosted] = useState(false);
  const [bill, setBill] = useState(0);
  const over = step === 'done';
  /** في الأخير البنك يرجّعه لصفر إذا أنقذه. */
  const cash = settlement.cashBefore + sales - bill + (over ? settlement.bank : 0);
  const fullBill = settlement.salaries + settlement.rent + settlement.cost;
  const people = seats.filter((s) => s !== null);
  const paidPeople = people.length;
  /** كان لازم تبيع هذا عشان تغطي المصاريف (null = الرصيد كان يغطيها): على خانة المبيعات، وتصير صح لما تتعدّاه. */
  const target = settlement.bank > 0 && review.hit ? null : last && settlement.cashAfter >= 0 ? null : fullBill > settlement.cashBefore ? fullBill - settlement.cashBefore : null;

  useEffect(() => {
    if (allOpen) setStep('sales');
  }, [allOpen]);

  const enter = useRef(new Animated.Value(0)).current;
  const stamp = useRef(new Animated.Value(0)).current;
  const stamped = useRef(false);
  const burst = useRef(new Animated.Value(0)).current;
  /** نجمة الجمهور تطلع ورا الغلاف مع نطة المبيعات. */
  const shine = useRef(new Animated.Value(0)).current;
  const quake = useRef(new Animated.Value(0)).current;
  const button = useRef(new Animated.Value(0)).current;
  const income = useRef(new Animated.Value(0)).current;
  const payday = useRef(new Animated.Value(0)).current;
  const broke = useRef(new Animated.Value(0)).current;

  // اللعبة طلعت من الطاولة بغلافها: نطة
  useEffect(() => {
    Animated.spring(enter, { toValue: 1, speed: 13, bounciness: 13, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [enter]);

  /** الختم نزل على الغلاف: قصاصات + هزة. */
  const celebrate = useCallback(
    (then?: () => void) => {
      if (stamped.current) return;
      stamped.current = true;
      if (then || !final) feel.hit(); // اختصر العد في فرصته الأخيرة: «نجوت!» بنفس اللحظة، وصوتها يكفي
      const shift = (to: number) => Animated.timing(quake, { toValue: to, duration: 45, useNativeDriver: USE_NATIVE_DRIVER });
      Animated.timing(burst, { toValue: 1, duration: 1100, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER }).start();
      Animated.sequence([shift(7), shift(-6), shift(4), shift(-2), shift(0)]).start(then);
    },
    [burst, final, quake],
  );

  // المبيعات تدخل الصندوق عملة عملة. وإذا ضربة: ختم ينضرب على الغلاف، وبعدها المصاريف
  useEffect(() => {
    if (step !== 'sales') return;
    const toBill = () => setStep((s) => (s === 'sales' ? 'bill' : s));
    const coins = Animated.timing(income, { toValue: 1, duration: MOTION.salesCount, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER });
    coins.start();
    feel.sales();
    const counted = () => {
      if (!review.hit) {
        toBill();
        return;
      }
      Animated.timing(stamp, { toValue: 1, duration: MOTION.stamp, easing: Easing.in(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }).start(({ finished }) => {
        if (finished) celebrate(toBill);
      });
    };
    // اللامعة، أو عندك قطع من جهازك: العداد يوقف على المبيعات العادية لحظة، وبعدها ينط
    let stop = countNumber(0, settlement.baseSales, MOTION.salesCount, setSales, () => {
      if (!lifted) {
        counted();
        return;
      }
      const pause = setTimeout(() => {
        setBoosted(true);
        feel.wanted();
        stop = countNumber(settlement.baseSales, settlement.sales, MOTION.wantedJump, setSales, counted);
      }, MOTION.wantedPause);
      stop = () => clearTimeout(pause);
    });
    return () => {
      stop();
      coins.stop();
    };
  }, [step, settlement.baseSales, settlement.sales, lifted, review.hit, stamp, income, celebrate]);

  // الرواتب تطلع من الصندوق للموظفين واحد واحد
  useEffect(() => {
    if (step !== 'bill') return;
    let stop = () => {};
    const t = setTimeout(() => {
      const pay = Animated.timing(payday, { toValue: 1, duration: MOTION.salariesCount, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER });
      pay.start();
      const arrivals = Array.from({ length: paidPeople }, (_, i) => setTimeout(feel.pay, coinArrival(i, paidPeople) * MOTION.salariesCount));
      const stopCount = countNumber(0, fullBill, MOTION.salariesCount, setBill, () => setStep('done'));
      stop = () => {
        stopCount();
        pay.stop();
        arrivals.forEach(clearTimeout);
      };
    }, 200);
    return () => {
      clearTimeout(t);
      stop();
    };
  }, [step, fullBill, payday, paidPeople]);

  useEffect(() => {
    if (boosted) Animated.spring(shine, { toValue: 1, speed: 16, bounciness: 18, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [boosted, shine]);

  const verdict = verdictOf(current, settlement);
  /** البنك أنقذه أول مرة: لعبة أخيرة قدّامه. */
  const rescued = settlement.bank > 0 && !review.hit;
  const bankrupt = last || rescued;
  const { net } = verdict;
  useEffect(() => {
    if (!over) return;
    Animated.spring(button, { toValue: 1, speed: 14, bounciness: 8, useNativeDriver: USE_NATIVE_DRIVER }).start();
    if (net < 0) {
      const shift = (to: number) => Animated.timing(quake, { toValue: to, duration: 50, useNativeDriver: USE_NATIVE_DRIVER });
      Animated.sequence([Animated.delay(170), ...[9, -8, 6, -4, 0].map(shift)]).start();
    }
    if (bankrupt) {
      Animated.timing(broke, { toValue: 1, duration: 420, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER }).start();
      const t = setTimeout(feel.broke, net < 0 ? AFTER_LOSS_MS : 0);
      return () => clearTimeout(t);
    }
    if (final) feel.saved();
    else if (!review.hit && net >= 0) feel.plain(); // الخسارة لها ختمها
  }, [over, bankrupt, button, broke, review.hit, net, quake, final]);

  /** لمسة وقت العد = وصّلني للآخر. اللي ما وده ينتظر ما ينتظر. */
  const counting = step === 'sales' || step === 'bill';
  const skip = () => {
    feel.salesCut();
    setSales(settlement.sales);
    setBoosted(lifted);
    setBill(fullBill);
    if (review.hit) {
      stamp.stopAnimation();
      stamp.setValue(1);
      celebrate();
    }
    setStep('done');
  };

  const onFlip = (i: number) => setFlipped((f) => f.map((v, j) => (j === i ? true : v)));

  const coverRef = useRef<HostInstance>(null);
  const next = () => {
    if (!coverRef.current) onNext(null);
    else coverRef.current.measureInWindow((x, y, w, h) => onNext({ x, y, w, h }));
  };

  const paid = step === 'bill' || over;
  const headSize = 30;
  // خانات الحساب من اليمين: المبيعات، المصاريف، الصندوق. المصاريف أوسع: «رواتب وإيجار 14 شهر»
  const billW = Math.round((inner - 2 * LEDGER_GAP) * 0.39);
  const sideW = (inner - 2 * LEDGER_GAP - billW) / 2;
  /** نص كل خانة (من اليسار). */
  const cellX = [inner - sideW / 2, inner / 2, sideW / 2];
  const digits = W < 360 ? 23 : 27;
  const cellRoom = (cell: number) => cell - 2 * LINE - 6;
  const coverH = coverHeight(coverSize);
  /** اللوحة مكان الاسم وسطره، وتنزل على الفراغ اللي فوق النقاد. الاسم مكتوب على الغلاف نفسه. */
  const plateH = screenH < 560 ? 70 : tight ? 76 : 88;
  const bagSize = Math.min(66, Math.floor((inner - coverSize) / 2) - 14);
  return (
    <View style={styles.root} testID="review" onStartShouldSetResponder={() => counting} onResponderGrant={skip}>
      <Backdrop hq={hq} year={year} floor={BIG_BUTTON_H + 26} dado={tight ? 96 : 128} />
      {final && <Night lift={over && review.hit} />}
      <ShopTop hq={hq} />
      <Animated.View
        style={[
          styles.column,
          { width: W, paddingHorizontal: pad, paddingTop: AWNING_H + (tight ? 9 : 22), paddingBottom: tight ? 10 : 18 },
          { transform: [{ translateX: quake }] },
        ]}
      >
        <View style={{ position: 'absolute', top: calendar.top, right: pad }}>
          <CalendarPage month={month} width={calendar.w} height={calendar.h} />
        </View>
        <View style={styles.top}>
          <Animated.View style={{ transform: [{ scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) }] }}>
            {genre && current.size === 'big' && (
              // الكيس واقف جنب الغلاف: يا يرجع مع الختم، يا يروح
              <View style={{ position: 'absolute', left: -bagSize - 14, bottom: 4 }}>
                <BagFate price={costAt(year, 'big')} size={bagSize} fate={!paid ? 'waits' : review.hit ? 'back' : 'gone'} quiet={over} />
              </View>
            )}
            <View ref={coverRef} style={{ width: coverSize, height: coverHeight(coverSize) }}>
              {project.wanted && <CoverBurst width={coverSize} height={coverHeight(coverSize)} t={shine} />}
              {genre ? <GameCover genre={genre} name={name} year={year} size={coverSize} work={{ done, total: project.tasks.length }} /> : <ConsoleArt parts={CONSOLE.PARTS.length} size={coverSize} />}
            </View>
          </Animated.View>
          {review.hit && (
            // الختم على زاوية الغلاف (نفس مكانه على الرف): ما يغطي الرسمة ولا الاسم ولا الخانات
            <View style={[styles.stampWrap, { width: coverSize, height: coverHeight(coverSize) }]}>
              <View style={styles.burst}>
                <Confetti t={burst} />
              </View>
              <Animated.View
                testID={paid ? 'hit' : undefined}
                style={[
                  stampSpot(coverSize),
                  {
                    opacity: stamp.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
                    transform: [{ scale: stamp.interpolate({ inputRange: [0, 1], outputRange: [2.6, 1] }) }],
                  },
                ]}
              >
                <HitStamp cover={coverSize} />
              </Animated.View>
            </View>
          )}
          <Text testID="game-name" style={[styles.gameName, tight && styles.gameNameSmall, final && styles.onNight, over && styles.hidden]} numberOfLines={1}>
            {name}
          </Text>
          {/* مكان سطر النوع: الشاشة ما تطول */}
          <View style={styles.under}>
            {boosted && !over && project.wanted ? (
              <WantedLine mult={AUDIENCE.SALES_MULT} t={shine} />
            ) : final ? (
              <Text style={[styles.finalText, over && styles.hidden]}>لازم ضربة</Text>
            ) : (
              <Text style={[styles.gameGenre, over && styles.hidden]}>
                {teach ? HIT_RULE : `${genre ? `${GENRE_NAME[genre]}، ` : ''}${year}`}
              </Text>
            )}
            {!over && boosted && project.parts > 0 && <PartsLine parts={project.parts} t={shine} />}
          </View>
          {over && (
            <View style={[styles.plate, { top: coverH + (tight ? 3 : 10) }]}>
              <ResultPlate saved={final && review.hit} verdict={verdict} review={review} project={project} width={inner} height={plateH} />
            </View>
          )}
        </View>

        <View style={styles.cards}>
          {review.critics.map((c, i) => (
            <CriticCard key={i} index={i} score={c} width={cardW} height={cardH} kind={CRITIC[gameForm(year)]} onFlip={onFlip} />
          ))}
        </View>

        {/* الحساب: الصندوق ظاهر من البداية، والمبيعات تدخله والرواتب تطلع منه قدّامك */}
        <View style={[styles.ledger, { marginTop: headSize - 14 }]}>
          <Animated.View style={[{ width: sideW, opacity: step === 'cards' ? 0 : 1, transform: [{ scale: shine.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1, 1.12, 1], extrapolate: 'clamp' }) }] }]}>
            <View style={[styles.face, styles.paper, boosted && styles.boosted]}>
              <Text style={styles.cellLabel}>المبيعات</Text>
              <Money testID="sales" value={sales} size={fitMoney([settlement.sales], cellRoom(sideW), digits, true)} color={COLORS.ink} plus />
            </View>
            {target !== null && (
              <View testID="sales-target" style={[styles.target, W < 375 && styles.targetSmall, sales >= target && styles.targetMet]}>
                {sales >= target ? <CheckIcon size={W < 375 ? 11 : 13} color={COLORS.onBrand} /> : <AlertIcon size={W < 375 ? 11 : 13} />}
                <Text numberOfLines={1} style={[styles.targetText, W < 375 && styles.targetTextSmall, sales >= target && styles.targetTextMet]}>لازم {moneyUp(target)}</Text>
              </View>
            )}
          </Animated.View>
          <View style={{ width: billW, opacity: paid ? 1 : 0 }}>
            {/* الفريق يستلم: كل واحد ينط لما توصله عملته */}
            <View style={[styles.payees, { top: -headSize * 0.68 }]}>
              {people.map((m, i) => (
                <Animated.View
                  key={m.id}
                  style={{
                    marginHorizontal: -Math.max(0, (people.length * headSize - billW) / (2 * people.length)),
                    transform: [
                      {
                        translateY: payday.interpolate({
                          inputRange: [0, coinArrival(i, people.length) * 0.95, coinArrival(i, people.length) * 0.95 + 0.02, 1.1],
                          outputRange: [0, 0, -8, 0],
                          extrapolate: 'clamp',
                        }),
                      },
                    ],
                  }}
                >
                  <Head name={m.name} size={headSize} writer={m.skill === 'story'} />
                </Animated.View>
              ))}
            </View>
            <View style={[styles.face, styles.paper]}>
              <Text style={[styles.cellLabel, W < 375 && styles.cellLabelSmall]} numberOfLines={1}>
                {billText(settlement)}
              </Text>
              <Money testID="salaries" value={-bill} size={fitMoney([-fullBill], cellRoom(billW), digits)} color={COLORS.ink} />
            </View>
          </View>
          <Animated.View
            style={[
              {
                width: sideW,
                transform: [
                  { translateX: broke.interpolate({ inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1], outputRange: [0, 7, -7, 5, -5, 0] }) },
                  { scale: beats(income, SALES_COINS, 1, 1.06) },
                ],
              },
            ]}
          >
            <View style={[styles.face, styles.register]}>
              <Text style={[styles.cellLabel, styles.registerLabel]}>الرصيد</Text>
              <Money testID="cash" value={cash} size={fitMoney([settlement.cashBefore, settlement.cashBefore + settlement.sales, settlement.cashAfter - settlement.bank], cellRoom(sideW), digits)} color={COLORS.card} />
            </View>
            {bankrupt && (
              <Animated.View style={[styles.brokeSign, { opacity: broke.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 1, 1] }) }]}>
                <Text style={styles.brokeText}>{rescued ? 'البنك سدّدها' : settlement.cashAfter < 0 ? 'تحت الصفر' : 'ما ضربت'}</Text>
              </Animated.View>
            )}
          </Animated.View>
          <View style={styles.coins}>
            {step === 'sales' && <Coins t={income} n={SALES_COINS} fromX={cellX[0]} toX={cellX[2]} />}
            {step === 'bill' && <Coins t={payday} n={people.length} fromX={cellX[2]} toX={cellX[1]} />}
          </View>
        </View>

        {/* الزر مكانه محجوز من البداية عشان ما تنط الشاشة لما يطلع */}
        <Animated.View
          style={[
            styles.next,
            { opacity: button, transform: [{ translateY: button.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] },
          ]}
        >
          {over && <BigButton testID="next" label={last ? 'أفلست' : `لل${HQ_NAME[hq]}`} onPress={next} />}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // القصاصات تطير برا الشاشة: نقصّها عشان الصفحة ما تتمدد وتنزاح
  root: { flex: 1, alignItems: 'center', backgroundColor: COLORS.bg, overflow: 'hidden' },
  column: { flex: 1, justifyContent: 'space-between' },
  top: { alignItems: 'center' },
  gameName: { marginTop: 7, fontFamily: FONTS.display, fontSize: 28, lineHeight: 38, color: COLORS.ink },
  gameNameSmall: { marginTop: 5, fontSize: 23, lineHeight: 30 },
  under: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hidden: { opacity: 0 },
  onNight: { color: COLORS.card },
  finalText: { fontFamily: FONTS.text, fontSize: 16, lineHeight: 22, color: COLORS.card },
  plate: { position: 'absolute', zIndex: 1 },
  gameGenre: { marginTop: -3, fontFamily: FONTS.text, fontSize: 14, lineHeight: 19, color: COLORS.inkSoft },
  stampWrap: { position: 'absolute', top: 0, pointerEvents: 'none' },
  burst: { position: 'absolute', top: 24, left: 34 },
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
  // المجلة: زوايا مربعة، وكعب، وغلاف ملوّن
  magazine: { borderRadius: 5 },
  spine: { position: 'absolute', top: 0, bottom: 0, right: 0, width: 7, borderLeftWidth: 2, borderLeftColor: COLORS.ink, backgroundColor: 'rgba(255, 255, 255, 0.35)' },
  spineOpen: { backgroundColor: COLORS.slot },
  magCover: { flex: 1, alignItems: 'center', justifyContent: 'space-between', paddingRight: 7, paddingBottom: 7 },
  magTitle: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.card, borderBottomWidth: 2, borderBottomColor: COLORS.ink },
  magInk: { backgroundColor: COLORS.ink },
  magBurst: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: COLORS.ink, backgroundColor: COLORS.card },
  magMark: { fontFamily: FONTS.display, color: COLORS.ink },
  magLines: { gap: 3 },
  magLine: { height: 3, borderRadius: 2, backgroundColor: 'rgba(255, 255, 255, 0.8)' },
  magFoot: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  outOfMag: { marginTop: 0, fontSize: 13, lineHeight: 17 },
  tvSet: { borderRadius: 12 },
  tv: { flex: 1, alignItems: 'center', paddingTop: 5 },
  tvGlass: { borderRadius: 9, borderWidth: 2, borderColor: COLORS.ink, backgroundColor: COLORS.ink, overflow: 'hidden' },
  tvPicture: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.card },
  tvBars: { ...StyleSheet.absoluteFill, flexDirection: 'row' },
  tvDisc: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: COLORS.card, backgroundColor: COLORS.ink },
  tvScore: { flex: 1, justifyContent: 'center' },
  tvBand: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.ink },
  tvBandGood: { backgroundColor: COLORS.brand },
  tvBandText: { fontFamily: FONTS.text, fontSize: 14, lineHeight: 20, color: COLORS.card },
  tvFoot: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, marginTop: 1 },
  tvKnob: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.ink },
  tvSpeaker: { flex: 1, gap: 2, marginStart: 4 },
  tvSlit: { height: 2, borderRadius: 1, backgroundColor: COLORS.ink },
  mastBlock: { borderRadius: 2, backgroundColor: COLORS.card },
  masthead: { alignItems: 'center', justifyContent: 'center' },
  mastLine: { height: 3, borderRadius: 2, backgroundColor: COLORS.card },
  cardBody: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 6 },
  score: { fontFamily: FONTS.display, color: COLORS.ink },
  outOf: { fontFamily: FONTS.text, fontSize: 14, lineHeight: 20, color: COLORS.inkSoft, marginTop: -6 },
  ledger: { flexDirection: 'row', gap: LEDGER_GAP },
  face: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 4, borderRadius: 12, borderWidth: LINE, borderColor: COLORS.ink },
  paper: { backgroundColor: COLORS.card },
  boosted: { backgroundColor: COLORS.glow },
  cellLabel: { fontFamily: FONTS.text, fontSize: 14, lineHeight: 20, color: COLORS.inkSoft },
  cellLabelSmall: { fontSize: 11 },
  // على حافة الخانة: وش كان لازم تبيع. أسفلها فوق راس كلمة «المبيعات»
  target: {
    position: 'absolute',
    alignSelf: 'center',
    top: -17,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
  },
  // «لازم 744 ألف» سطر واحد في خانة 320 و360
  targetSmall: { gap: 2, paddingHorizontal: 4 },
  targetTextSmall: { fontSize: 11 },
  targetMet: { backgroundColor: COLORS.brand },
  targetText: { fontFamily: FONTS.text, fontSize: 13, lineHeight: 18, color: COLORS.ink },
  targetTextMet: { color: COLORS.onBrand },
  payees: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center' },
  register: { backgroundColor: COLORS.ink, boxShadow: hardShadow(3, SHOP.shade) },
  registerLabel: { color: COLORS.track },
  brokeSign: {
    position: 'absolute',
    alignSelf: 'center',
    top: -17,
    paddingHorizontal: 7,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    transform: [{ rotate: '-6deg' }],
  },
  brokeText: { fontFamily: FONTS.text, fontSize: 13, lineHeight: 19, color: COLORS.ink },
  coins: { ...StyleSheet.absoluteFill, direction: 'ltr', pointerEvents: 'none' },
  coin: {
    position: 'absolute',
    top: 18,
    width: COIN,
    height: COIN,
    borderRadius: COIN / 2,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coinHole: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.brand },
  next: { height: BIG_BUTTON_H, alignItems: 'center' },
});
