import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { Project, Task } from '../engine/project';
import { Box } from './GameBox';
import { COLORS, MIN_TOUCH, USE_NATIVE_DRIVER } from './theme';

const SALES_COUNT_MS = 1400;

interface Props {
  project: Project;
  done: readonly Task[];
  onAgain(): void;
}

/** ورقة ناقد مقلوبة: تلمسها فتنقلب وتبان درجته من 10. */
function CriticCard({ index, score, width, onFlip }: { index: number; score: number; width: number; onFlip(i: number): void }) {
  const [open, setOpen] = useState(false);
  const flip = useRef(new Animated.Value(1)).current;
  const busy = useRef(false);

  const press = () => {
    if (open || busy.current) return;
    busy.current = true;
    Animated.timing(flip, { toValue: 0, duration: 140, easing: Easing.in(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }).start(() => {
      setOpen(true);
      onFlip(index);
      Animated.timing(flip, { toValue: 1, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }).start(() => {
        busy.current = false;
      });
    });
  };

  return (
    // تنقلب أول ما يلمسها الإصبع (نظام اللمس مباشرة، بدون تأخير): أسرع إحساساً، وما تعتمد
    // على «click» اللي متصفح الجوال أحياناً ما يرسله لو كان الإصبع يسحب لحظة انتهاء الوقت.
    <View
      testID={`critic-${index}`}
      accessibilityRole="button"
      accessibilityLabel={open ? `ناقد: ${score} من 10` : 'ورقة ناقد مقلوبة'}
      onStartShouldSetResponder={() => true}
      onResponderGrant={press}
    >
      <Animated.View style={[styles.card, { width, height: width * 1.35 }, open ? styles.cardOpen : styles.cardClosed, { transform: [{ scaleX: flip }] }]}>
        {open ? (
          <>
            <Text style={styles.score}>{score}</Text>
            <Text style={styles.outOf}>من 10</Text>
          </>
        ) : (
          <Text style={styles.back}>؟</Text>
        )}
      </Animated.View>
    </View>
  );
}

export function ReviewScreen({ project, done, onAgain }: Props) {
  const review = project.review!;
  const { width, height } = useWindowDimensions();
  const W = Math.min(width, 480);
  const cardW = Math.floor((W - 32 - 2 * 12) / 3);
  const boxSize = Math.round(Math.min(W * 0.36, height * 0.2, 150));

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
      const k = Math.min(1, (Date.now() - start) / SALES_COUNT_MS);
      const eased = 1 - (1 - k) * (1 - k);
      setSales(Math.round(review.sales * eased));
      if (k < 1) raf = requestAnimationFrame(tick);
      else setSalesDone(true);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [allOpen, review.sales]);

  const onFlip = (i: number) => setFlipped((f) => f.map((v, j) => (j === i ? true : v)));

  return (
    <View style={styles.root}>
      <View style={[styles.column, { width: W }]}>
        <View style={styles.top}>
          <Box done={done} total={project.tasks.length} size={boxSize} />
        </View>

        <View style={styles.cards}>
          {review.critics.map((c, i) => (
            <CriticCard key={i} index={i} score={c} width={cardW} onFlip={onFlip} />
          ))}
        </View>

        <View style={styles.bottom}>
          <View style={[styles.salesBox, { opacity: allOpen ? 1 : 0 }]} testID={allOpen ? 'sales' : undefined}>
            <Text style={styles.salesLabel}>المبيعات</Text>
            <Text style={styles.salesValue}>{sales}</Text>
            <Text style={[styles.hit, { opacity: salesDone && review.hit ? 1 : 0 }]}>ضربة!</Text>
          </View>
          {/* الزر مكانه محجوز من البداية عشان ما تنط الشاشة لما يطلع */}
          <View style={{ opacity: salesDone ? 1 : 0, pointerEvents: salesDone ? 'auto' : 'none' }}>
            {salesDone && (
              <Pressable testID="again" accessibilityRole="button" onPress={onAgain} style={({ pressed }) => [styles.again, pressed && { opacity: 0.8 }]}>
                <Text style={styles.againText}>مرة ثانية</Text>
              </Pressable>
            )}
            {!salesDone && <View style={styles.again} />}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', backgroundColor: COLORS.bg },
  column: { flex: 1, paddingHorizontal: 16, paddingTop: 28, paddingBottom: 24 },
  top: { alignItems: 'center', paddingVertical: 12 },
  cards: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginTop: 12 },
  card: { borderRadius: 14, alignItems: 'center', justifyContent: 'center', minHeight: MIN_TOUCH },
  cardClosed: { backgroundColor: COLORS.ink },
  cardOpen: { backgroundColor: COLORS.card, borderWidth: 3, borderColor: COLORS.ink },
  back: { color: COLORS.card, fontSize: 44, fontWeight: '800' },
  score: { color: COLORS.ink, fontSize: 52, fontWeight: '800' },
  outOf: { color: COLORS.inkSoft, fontSize: 16, fontWeight: '600' },
  bottom: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20 },
  salesBox: { alignItems: 'center' },
  salesLabel: { fontSize: 18, color: COLORS.inkSoft, fontWeight: '700' },
  salesValue: { fontSize: 48, color: COLORS.ink, fontWeight: '800' },
  hit: { fontSize: 22, color: COLORS.danger, fontWeight: '800', marginTop: 4 },
  again: {
    minHeight: 56,
    minWidth: 220,
    paddingHorizontal: 24,
    borderRadius: 28,
    backgroundColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  againText: { color: COLORS.card, fontSize: 20, fontWeight: '800' },
});
