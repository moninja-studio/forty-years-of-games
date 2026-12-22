import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Animated, Easing, I18nManager, StyleSheet, Text, View, useWindowDimensions, type HostInstance } from 'react-native';
import { RUN } from '../data/balance';
import { checkTrain, presentTeam, projectsLeft, train, yearOf, type Member, type Run, type TrainResult } from '../engine/run';
import { BIG_BUTTON_H, BigButton } from './BigButton';
import { AwayDesk, deskHeight, HEAD_PEEK, personLabel, ShopDesk } from './Desk';
import { feel } from './feel';
import { ShopAwning, Stars } from './icons';
import { Avatar, Figure, figureHeight } from './People';
import { Shelf, shelfLayout } from './Shelf';
import { Backdrop, CashBox, ShopWindow, YearPage } from './ShopParts';
import { DESK_GAP, shopLayout, stageLayout, type Rect } from './stage';
import { COLORS, FONTS, LINE, MOTION, SHOP, USE_NATIVE_DRIVER, hardShadow } from './theme';
import { useFingerDrag } from './useFingerDrag';
import { awayHint, isFemale, trainHint } from './words';

interface Props {
  run: Run;
  /** ارتفاع الشاشة الفعلي (بدون هوامش النوتش). */
  screenH: number;
  /** مكان الغلاف الجديد في التقييم: منه يطير للرف. */
  flyFrom: Rect | null;
  /** desksTop = وين حافة المكاتب الحين، ومنه تنزل لمكانها في الاختيار. */
  onNext(desksTop: number | null): void;
}

/** ليش ما انقبل في الدورة. */
const REFUSAL: Partial<Record<TrainResult, string>> = {
  max: '3 نجوم هي الأعلى',
  poor: 'الرصيد ما يكفي',
  last: 'لازم يبقى أحد في الدكّان',
};
const REFUSAL_MS = 1600;
const DROP_SLOP = 10;
/** المتدرب يبدأ يرجع والغلاف لسه يطير: اللحظتين تتداخلون وما تطول. */
const COME_BACK_DELAY = 420;
const BUBBLE_MS = 3200;

/**
 * المتدرب الثاني يركب على الأول. مو marginStart: الويب يحسب «البداية» يسار (الاتجاه عندنا من CSS)،
 * فكانت الدائرة تطلع برا اللوحة بدل ما تتراكب.
 */
const overlap = (by: number) => (I18nManager.isRTL ? { marginStart: -by } : { marginRight: -by });

interface Lift {
  member: Member;
  /** نص المكتب وحافته العليا، داخل الشاشة نفسها. */
  x: number;
  y: number;
}

/** متدرب راجع: من مقعد الدورة لمكتبه. */
interface Return {
  member: Member;
  from: { x: number; y: number };
  to: { x: number; y: number };
  t: Animated.Value;
}

interface DeskDrag {
  onGrab(member: Member, view: HostInstance | null): void;
  onMove(dx: number, dy: number, x: number, y: number): void;
  onDrop(member: Member, x: number, y: number, moved: boolean): void;
}

interface DeskAnims {
  shake: Animated.Value;
  hop: Animated.Value;
  star: Animated.Value;
}

/** مكتب تسحب منه الموظف. */
function DraggableDesk({ member, width, circle, empty, bubble, graduate, anims, drag, onView }: {
  member: Member;
  width: number;
  circle: number;
  empty: boolean;
  bubble: boolean;
  graduate: boolean;
  anims: DeskAnims;
  drag: DeskDrag;
  onView(id: number, view: HostInstance | null): void;
}) {
  const ref = useRef<HostInstance>(null);
  const panHandlers = useFingerDrag({
    onGrab: () => drag.onGrab(member, ref.current),
    onMove: drag.onMove,
    onDrop: (x, y, moved) => drag.onDrop(member, x, y, moved),
  });
  return (
    <Animated.View style={{ transform: [{ translateX: anims.shake }] }}>
      <View
        ref={ref}
        testID={`shop-desk-${member.id}`}
        accessibilityLabel={personLabel(member)}
        onLayout={() => onView(member.id, ref.current)}
        {...panHandlers}
      >
        <ShopDesk person={member} width={width} circle={circle} empty={empty} hop={anims.hop} newStar={graduate ? anims.star : undefined}>
          {bubble && (
            <View style={styles.bubbleWrap}>
              <View style={styles.bubble}>
                <Text style={styles.bubbleText}>{isFemale(member.name) ? 'رجعت بنجمة' : 'رجع بنجمة'}</Text>
              </View>
            </View>
          )}
        </ShopDesk>
      </View>
    </Animated.View>
  );
}

/** الدكّان بين مشروعين: الرف، ولوحة التدريب، والمكاتب بموظفينك، والرصيد والسنة الجاية. */
export function ShopScreen({ run, screenH, flyFrom, onNext }: Props) {
  const { width, height } = useWindowDimensions();
  const { W, pad } = stageLayout(width, height);
  const L = shopLayout(W, screenH, pad, run.team.length, deskHeight, HEAD_PEEK, BIG_BUTTON_H);
  const inner = W - 2 * pad;
  const shelf = shelfLayout(inner, L.shelfMax);
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const graduates = run.settlement?.graduates ?? [];
  const lastGame = projectsLeft(run) === 1;

  const rootRef = useRef<HostInstance>(null);
  const boardRef = useRef<HostInstance>(null);
  const seatRef = useRef<HostInstance>(null);
  const deskViews = useRef<Record<number, HostInstance | null>>({});
  const root = useRef({ x: 0, y: 0 });
  const board = useRef<Rect | null>(null);

  const pan = useRef(new Animated.ValueXY()).current;
  const grabbed = useRef<number | null>(null);
  const [lift, setLift] = useState<Lift | null>(null);
  const [over, setOver] = useState(false);
  const overRef = useRef(false);
  const boardPop = useRef(new Animated.Value(1)).current;
  const seatPulse = useRef(new Animated.Value(1)).current;
  const anims = useRef<DeskAnims[]>(
    run.team.map(() => ({ shake: new Animated.Value(0), hop: new Animated.Value(1), star: new Animated.Value(0) })),
  ).current;
  const [refusal, setRefusal] = useState<string | null>(null);
  const [spent, setSpent] = useState<{ id: number; amount: number } | null>(null);

  useEffect(() => {
    if (refusal === null) return;
    const t = setTimeout(() => setRefusal(null), REFUSAL_MS);
    return () => clearTimeout(t);
  }, [refusal]);

  // ----- رجعة المتدرب: ينط من لوحة الدورة لمكتبه، وبعدها نجمته الجديدة تنط -----
  const [away, setAway] = useState<readonly number[]>(graduates);
  const awayRef = useRef(away);
  const [bubbles, setBubbles] = useState<readonly number[]>([]);
  const [returns, setReturns] = useState<Return[]>([]);
  const arrive = useCallback(
    (id: number) => {
      if (!awayRef.current.includes(id)) return;
      awayRef.current = awayRef.current.filter((x) => x !== id);
      setAway(awayRef.current);
      setReturns((rs) => rs.filter((r) => r.member.id !== id));
      setBubbles((b) => [...b, id]);
      feel.land();
      const { hop, star } = anims[id];
      hop.setValue(0.82);
      Animated.spring(hop, { toValue: 1, speed: 18, bounciness: 16, useNativeDriver: USE_NATIVE_DRIVER }).start();
      Animated.timing(star, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }).start();
    },
    [anims],
  );
  useEffect(() => {
    if (!graduates.length) return;
    const running: Animated.CompositeAnimation[] = [];
    const start = setTimeout(() => {
      rootRef.current?.measureInWindow((ox, oy) => {
        seatRef.current?.measureInWindow((sx, sy, sw, sh) => {
          graduates.forEach((id, k) => {
            deskViews.current[id]?.measureInWindow((x, y, w) => {
              if (!awayRef.current.includes(id)) return;
              const t = new Animated.Value(0);
              setReturns((rs) => [
                ...rs,
                {
                  member: run.team[id],
                  from: { x: sx + sw / 2 - ox, y: sy + sh / 2 - oy },
                  to: { x: x + w / 2 - ox, y: y - oy },
                  t,
                },
              ]);
              const fly = Animated.timing(t, { toValue: 1, delay: k * 160, duration: MOTION.comeBack, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER });
              running.push(fly);
              fly.start(({ finished }) => finished && arrive(id));
            });
          });
        });
      });
    }, COME_BACK_DELAY);
    // لو ما قدرنا نقيس، يوصل على أي حال
    const late = setTimeout(() => [...awayRef.current].forEach(arrive), COME_BACK_DELAY + MOTION.comeBack + 900);
    return () => {
      clearTimeout(start);
      clearTimeout(late);
      running.forEach((a) => a.stop());
    };
    // مرة وحدة أول ما ينفتح الدكّان
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!bubbles.length) return;
    const t = setTimeout(() => setBubbles([]), BUBBLE_MS);
    return () => clearTimeout(t);
  }, [bubbles]);

  // ----- السحب للدورة -----
  const hoverBoard = useCallback((on: boolean) => {
    if (overRef.current === on) return;
    overRef.current = on;
    setOver(on);
  }, []);

  const onBoard = (x: number, y: number): boolean => {
    const r = board.current;
    return !!r && x >= r.x - DROP_SLOP && x <= r.x + r.w + DROP_SLOP && y >= r.y - DROP_SLOP && y <= r.y + r.h + DROP_SLOP;
  };

  const drag: DeskDrag = {
    onGrab(member, view) {
      arrive(member.id); // لو مسكته وهو راجع، يوصل فوراً
      pan.stopAnimation();
      pan.setValue({ x: 0, y: 0 });
      grabbed.current = member.id;
      hoverBoard(false);
      setRefusal(null);
      feel.pick();
      rootRef.current?.measureInWindow((x, y) => {
        root.current = { x, y };
      });
      boardRef.current?.measureInWindow((x, y, w, h) => {
        board.current = { x, y, w, h };
      });
      view?.measureInWindow((x, y, w) => {
        if (grabbed.current !== member.id) return; // انفلت قبل القياس
        setLift({ member, x: x - root.current.x + w / 2, y: y - root.current.y });
      });
    },
    onMove(dx, dy, x, y) {
      pan.setValue({ x: dx, y: dy });
      if (grabbed.current !== null) hoverBoard(onBoard(x, y));
    },
    onDrop(member, x, y, moved) {
      if (grabbed.current !== member.id) return;
      grabbed.current = null;
      hoverBoard(false);
      if (moved && onBoard(x, y)) {
        const res = train(run, member.id);
        if (res === 'ok') {
          pan.setValue({ x: 0, y: 0 });
          setLift(null);
          feel.match();
          setSpent((s) => ({ id: (s?.id ?? 0) + 1, amount: -RUN.TRAIN_COST }));
          boardPop.setValue(0.94);
          Animated.spring(boardPop, { toValue: 1, speed: 24, bounciness: 14, useNativeDriver: USE_NATIVE_DRIVER }).start();
          refresh();
          return;
        }
        feel.reject();
        setRefusal(REFUSAL[res] ?? null);
        const step = (to: number) => Animated.timing(anims[member.id].shake, { toValue: to, duration: 50, useNativeDriver: USE_NATIVE_DRIVER });
        Animated.sequence([step(8), step(-8), step(6), step(-6), step(0)]).start();
      }
      // يرجع لمكتبه
      Animated.spring(pan, { toValue: { x: 0, y: 0 }, speed: 24, bounciness: 4, useNativeDriver: false }).start(({ finished }) => {
        if (finished && grabbed.current === null) setLift(null);
      });
    },
  };

  const canTrain = lift !== null && checkTrain(run, lift.member.id) === 'ok';
  const dimBoard = lift !== null && !canTrain && refusal === null;
  const trainees = run.team.filter((m) => m.training);
  const seatFree = presentTeam(run).length > 1;

  // المقعد ينبض وأنت شايل الموظف: «هنا»
  useEffect(() => {
    if (!canTrain) {
      seatPulse.setValue(1);
      return;
    }
    const to = (toValue: number) => Animated.timing(seatPulse, { toValue, duration: 260, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER });
    const loop = Animated.loop(Animated.sequence([to(1.12), to(1)]));
    loop.start();
    return () => loop.stop();
  }, [canTrain, seatPulse]);

  const next = () => {
    const view = deskViews.current[run.team[0].id];
    if (!view || !rootRef.current) onNext(null);
    else rootRef.current.measureInWindow((_, oy) => view.measureInWindow((__, y) => onNext(y - oy)));
  };

  const seat = L.tight ? 42 : 56;
  const floor = Math.round(L.bottom + BIG_BUTTON_H + L.gap + L.desk * 0.55);
  const figureTop = (deskTop: number) => deskTop + 10 + L.circle - figureHeight(L.circle);

  return (
    <View ref={rootRef} style={styles.root} testID="shop">
      <Backdrop floor={floor} dado={Math.round(L.desk * 0.45 + HEAD_PEEK + L.gap + L.board * 0.42)} />
      <ShopAwning />
      <View style={[styles.column, { width: W, paddingHorizontal: pad, paddingTop: L.top, paddingBottom: L.bottom }]}>
        <View style={styles.header}>
          <YearPage testID="shop-year" year={yearOf(run.index + 1)} from={yearOf(run.index)} height={L.header} label={`السنة الجاية ${yearOf(run.index + 1)}`} />
          <CashBox testID="shop-cash" value={run.cash} height={L.header} delta={spent} />
        </View>

        <View style={styles.shelf}>
          <Shelf games={run.shelf} width={inner} layout={shelf} flyFrom={flyFrom} />
        </View>

        <View style={[styles.wall, { height: L.board }]}>
          <Animated.View
            ref={boardRef}
            testID="training"
            accessibilityLabel={`لوحة التدريب: اسحب موظف هنا. السعر ${RUN.TRAIN_COST}. ${trainHint(lastGame)}`}
            style={[
              styles.board,
              { width: L.boardW, height: L.board, opacity: dimBoard ? 0.5 : 1, transform: [{ scale: boardPop }] },
              canTrain && styles.boardReady,
              canTrain && over && styles.boardOver,
            ]}
          >
            <View style={styles.boardText}>
              <Text style={[styles.boardTitle, L.tight && styles.boardTitleSmall]}>
                {refusal ?? (trainees.length && !lift ? 'في الدورة' : L.tight ? 'اسحب موظف هنا' : 'اسحب موظف للدورة')}
              </Text>
              {refusal === null && (
                <Text style={[styles.boardHint, L.tight && styles.boardHintSmall]}>
                  {trainees.length && !lift ? awayHint(trainees.map((m) => m.name)) : trainHint(lastGame)}
                </Text>
              )}
            </View>
            <View ref={seatRef} style={styles.seats}>
              {trainees.map((m, k) => (
                <View key={m.id} style={k > 0 && overlap(seat * 0.35)}>
                  <Avatar skill={m.skill} size={seat} />
                </View>
              ))}
              {seatFree && !(L.tight && trainees.length > 0) && (
                <Animated.View
                  style={[
                    styles.seat,
                    { width: seat, height: seat, borderRadius: seat / 2, transform: [{ scale: seatPulse }] },
                    trainees.length > 0 && { marginStart: -seat * 0.2 },
                    over && canTrain && styles.seatOver,
                  ]}
                >
                  <Stars stars={1} max={1} size={seat * 0.42} color={COLORS.card} />
                </Animated.View>
              )}
            </View>
            <View style={styles.price}>
              <Text style={styles.priceText}>{RUN.TRAIN_COST}</Text>
            </View>
          </Animated.View>
          <ShopWindow width={inner - DESK_GAP - L.boardW} height={L.board} day={run.index} />
        </View>

        <View style={[styles.desks, { marginTop: HEAD_PEEK }]}>
          {run.team.map((m) =>
            m.training ? (
              <AwayDesk key={m.id} person={m} width={L.deskW} inside={L.circle} />
            ) : (
              <DraggableDesk
                key={m.id}
                member={m}
                width={L.deskW}
                circle={L.circle}
                empty={lift?.member.id === m.id || away.includes(m.id)}
                bubble={bubbles.includes(m.id) && lift === null}
                graduate={graduates.includes(m.id)}
                anims={anims[m.id]}
                drag={drag}
                onView={(id, view) => {
                  deskViews.current[id] = view;
                }}
              />
            ),
          )}
        </View>

        <View style={styles.next}>
          <BigButton testID="next-project" label={lastGame ? 'المشروع الأخير' : 'المشروع الجاي'} onPress={next} />
        </View>
      </View>

      {/* إحداثيات يسار/فوق ثابتة: الراجع من الدورة، والموظف تحت إصبعك */}
      <View style={[StyleSheet.absoluteFill, styles.overlay]}>
        {returns.map(({ member, from, to, t }) => (
          <Animated.View
            key={member.id}
            style={{
              position: 'absolute',
              left: to.x - L.circle / 2,
              top: figureTop(to.y),
              transform: [
                { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [from.x - to.x, 0] }) },
                {
                  translateY: t.interpolate({
                    inputRange: [0, 0.35, 1],
                    outputRange: [from.y - figureTop(to.y) - figureHeight(L.circle) / 2, from.y - figureTop(to.y) - figureHeight(L.circle) / 2 - 34, 0],
                    easing: Easing.inOut(Easing.quad),
                  }),
                },
                { scale: t.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.4, 1.08, 1] }) },
                { rotate: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['0deg', '-10deg', '0deg'] }) },
              ],
            }}
          >
            <Figure name={member.name} skill={member.skill} size={L.circle} />
          </Animated.View>
        ))}
        {lift && (
          <Animated.View
            style={{
              position: 'absolute',
              left: lift.x - L.circle / 2,
              top: figureTop(lift.y),
              transform: [...pan.getTranslateTransform(), { scale: 1.1 }],
            }}
          >
            <Figure name={lift.member.name} skill={lift.member.skill} size={L.circle} lifted />
          </Animated.View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', backgroundColor: COLORS.bg, overflow: 'hidden' },
  column: { flex: 1, justifyContent: 'space-between' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', zIndex: 1 },
  shelf: { zIndex: 2 },
  wall: { flexDirection: 'row', justifyContent: 'space-between' },
  board: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    gap: 8,
    borderRadius: 12,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.ink,
    boxShadow: hardShadow(4, SHOP.shade),
  },
  boardReady: { backgroundColor: COLORS.brand },
  boardOver: { borderColor: COLORS.card },
  boardText: { flex: 1 },
  boardTitle: { fontFamily: FONTS.display, fontSize: 20, lineHeight: 27, color: COLORS.card },
  boardTitleSmall: { fontSize: 16, lineHeight: 21 },
  // أبيض: اللوحة تصير خضراء وقت السحب، والجص فوق الأخضر أقل من 4.5:1
  boardHint: { fontFamily: FONTS.text, fontSize: 12.5, lineHeight: 17, color: COLORS.card },
  boardHintSmall: { fontSize: 12, lineHeight: 15 },
  seats: { flexDirection: 'row', alignItems: 'center' },
  seat: { alignItems: 'center', justifyContent: 'center', borderWidth: LINE, borderStyle: 'dashed', borderColor: COLORS.card, backgroundColor: 'rgba(255, 255, 255, 0.12)' },
  seatOver: { backgroundColor: 'rgba(255, 255, 255, 0.4)' },
  price: {
    position: 'absolute',
    top: -9,
    left: -5,
    minWidth: 40,
    paddingHorizontal: 7,
    alignItems: 'center',
    borderRadius: 6,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    transform: [{ rotate: '-7deg' }],
  },
  priceText: { fontFamily: FONTS.display, fontSize: 18, lineHeight: 25, color: COLORS.ink },
  desks: { flexDirection: 'row', justifyContent: 'space-between', gap: DESK_GAP },
  bubbleWrap: { position: 'absolute', top: -HEAD_PEEK - 18, left: -20, right: -20, alignItems: 'center', pointerEvents: 'none' },
  bubble: { paddingHorizontal: 8, borderRadius: 9, borderWidth: 2, borderColor: COLORS.ink, backgroundColor: COLORS.brand },
  bubbleText: { fontFamily: FONTS.text, fontSize: 13, lineHeight: 20, color: COLORS.onBrand },
  next: { alignItems: 'center' },
  overlay: { direction: 'ltr', pointerEvents: 'none' },
});
