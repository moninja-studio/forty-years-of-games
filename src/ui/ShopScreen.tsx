import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Animated, Easing, I18nManager, Pressable, StyleSheet, Text, View, useWindowDimensions, type HostInstance } from 'react-native';
import { CONSOLE, RESEARCH, RUN } from '../data/balance';
import {
  billOf, buyCentre, buyPart, checkCentre, checkExpand, checkPart, checkResearch, checkTrain, emptyDesks, engineOf, eraAt, expand, hire, hqOf, isLastGame, lastDeskWarning, nextHq, nextPart, outlook, presentTeam,
  researchGap, salaryOf, train, yearAt,
  type Candidate, type Member, type Run, type TrainResult,
} from '../engine/run';
import { BIG_BUTTON_H, BigButton, ExpandButton } from './BigButton';
import { AwayDesk, deskHeight, deskPadTop, EmptyDesk, personLabel, ShopDesk } from './Desk';
import { CandidateDoor, type CandidateDrag } from './Door';
import { PartIcon, type DropPoint } from './Console';
import { DragHint, type Point } from './DragHint';
import { feel } from './feel';
import { rectAt } from './finger';
import { ShopTop, Stars } from './icons';
import { EraBanner, MoveInSign, OpeningWalls } from './Moments';
import { Avatar, Figure, figureHeight } from './People';
import { Bag, BagRise, CentreHalf, MachineArrives, MachineShade, ResearchHalf } from './Research';
import { isGrave, RiskTag } from './Risk';
import { Shelf, shelfLayout } from './Shelf';
import { WantedIcon } from './Shine';
import { Backdrop, BillTag, CalendarPage, CashBox, ShopWindow } from './ShopParts';
import { calendarBox, HEAD_PEEK, inRows, shopLayout, stageLayout, WALL_GAP, type Rect } from './stage';
import { TaskSquare } from './TaskTile';
import { COLORS, FONTS, GENRE_NAME, HQ_NAME, LINE, MIN_TOUCH, MOTION, SHOP, USE_NATIVE_DRIVER, hardShadow } from './theme';
import { useFingerDrag } from './useFingerDrag';
import { awayHint, CONSOLE_GOAL, consoleLabel, earlyHq, isFemale, lastDeskText, monthsText, PART_GIVES, partDone, partShort, partTitle, placeHint, salaryHint, trainHint } from './words';

interface Props {
  run: Run;
  /** ارتفاع الشاشة الفعلي (بدون هوامش النوتش). */
  screenH: number;
  /** مكان الغلاف الجديد في التقييم: منه يطير للرف. */
  flyFrom: Rect | null;
  /** ما وظّف أحد لسه: يد متحركة تسحب مرشّح لمكتب فاضي، لين أول توظيف. */
  showHint: boolean;
  onFirstHire(): void;
  /** اليد المتحركة تسحب الكيس: مرة للمركز، ومرة لأول قطعة من الجهاز. */
  showBagHint: { centre: boolean; part: boolean };
  onBagHint(to: 'centre' | 'part'): void;
  /** تغيّرت الجولة (توظيف، دورة، توسعة، مركز، قطعة): تنحفظ بنفس اللحظة. */
  onChange(): void;
  /** desksTop = وين حافة المكاتب الحين، ومنه تنزل لمكانها في الاختيار. */
  onNext(desksTop: number | null): void;
  /** «ابدأ» أبحاث. */
  onResearch(): void;
}

/** ليش ما انقبل في الدورة. */
const REFUSAL: Partial<Record<TrainResult, string>> = {
  max: '3 نجوم هي الأعلى',
  poor: 'الرصيد ما يكفي',
  last: 'لازم يبقى أحد يشتغل',
};
const NOTICE_MS = 1800;
/** بعد التوسعة يتغير نص الشاشة: الخبر يقعد أطول. */
const EXPANDED_MS = 3600;
/** و«لعبة جديدة» ما ينقبل لين توصل المكاتب: الشاشة تهتز، واللي يدق على «وسّع» كان يعدّي التوظيف. */
const OPENING_HOLD_MS = 1200;
const DROP_SLOP = 10;
/** بين «لعبة جديدة» و«وسّع». */
const BUTTON_GAP = 8;
/** المتدرب يبدأ يرجع والغلاف لسه يطير: اللحظتين تتداخلون وما تطول. */
const COME_BACK_DELAY = 420;
const BUBBLE_MS = 3200;
/** اليد المتحركة تنتظر اللاعب شوي، وتطلع بعد ما تهدى الشاشة. */
const HINT_DELAY = 1300;
const HINT_FIGURE = 34;
const HINT_BAG = 40;
/** «المركز لك!»: يقعد أطول من الرفض. */
const NEWS_MS = 3400;
/** مكان مسك الكيس ينزل عن الصندوق كذا: 36 + 12 = 48 على أصغر شاشة. ما تحته شي ينلمس. */
const GRAB_BELOW = 12;
const BAG = 58;
/** ما بين نصّين اللوحة. */
const HALF_GAP = 6;

/**
 * المتدرب الثاني يركب على الأول. مو marginStart: الويب يحسب «البداية» يسار (الاتجاه عندنا من CSS)،
 * فكانت الدائرة تطلع برا اللوحة بدل ما تتراكب.
 */
const overlap = (by: number) => (I18nManager.isRTL ? { marginStart: -by } : { marginRight: -by });

/** اللي تحت إصبعك: موظف (لوحة الدورة)، أو مرشّح (لمكتب فاضي)، أو كيس فلوس (المركز، وبعده الجهاز). */
type Lift = ({ kind: 'member'; person: Member } | { kind: 'candidate'; person: Candidate } | { kind: 'bag' }) & {
  /** نص الشكل، وتحت رجوله (أو نص الكيس)، داخل الشاشة نفسها. */
  x: number;
  foot: number;
};

type Over = 'board' | 'console' | number | null;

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
function DraggableDesk({ member, width, compact, circle, empty, bubble, graduate, anims, drag, onView }: {
  member: Member;
  width: number;
  compact: boolean;
  circle: number;
  empty: boolean;
  /** «رجعت بنجمة» فوقه. طرف الصف: الكلام يميل للداخل عشان ما ينقص على حافة الشاشة. */
  bubble: 'first' | 'last' | 'middle' | null;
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
        <ShopDesk person={member} width={width} compact={compact} circle={circle} empty={empty} hop={anims.hop} newStar={graduate ? anims.star : undefined}>
          {bubble && (
            <View style={[styles.bubbleWrap, bubble === 'first' && styles.bubbleFirst, bubble === 'last' && styles.bubbleLast]}>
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

/** مكان مسك الكيس فوق صندوق الرصيد. ما ينشال وقت السحب، وإلا تضيع حركة الإصبع. */
function CashGrab({ onGrab, onMove, onDrop }: { onGrab(view: HostInstance | null): void; onMove(dx: number, dy: number, x: number, y: number): void; onDrop(x: number, y: number, moved: boolean): void }) {
  const ref = useRef<HostInstance>(null);
  const pan = useFingerDrag({ onGrab: () => onGrab(ref.current), onMove, onDrop });
  return <View ref={ref} testID="bag" accessibilityLabel="الرصيد: اسحب منه كيس فلوس" style={styles.cashGrab} {...pan} />;
}

/** الدكّان (أو المحل) بين شغلتين: التاريخ والرصيد والمصاريف، والرف، ولوحة الدورة والأبحاث، والباب، والمكاتب بموظفينك. */
export function ShopScreen({ run, screenH, flyFrom, showHint, onFirstHire, showBagHint, onBagHint, onChange, onNext, onResearch }: Props) {
  const { width, height } = useWindowDimensions();
  const { W, pad } = stageLayout(width, height);
  const L = shopLayout(W, screenH, pad, hqOf(run).desks, deskHeight, BIG_BUTTON_H);
  const { compact, peek } = L.grid;
  const padTop = deskPadTop(compact);
  const inner = W - 2 * pad;
  const shelf = shelfLayout(inner, L.shelfMax, run.shelf, run.month);
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const refresh = () => {
    onChange();
    redraw();
  };
  const graduates = run.settlement?.graduates ?? [];
  const lastGame = isLastGame(run);
  const bigger = nextHq(run);
  const desks = Array.from({ length: hqOf(run).desks }, (_, desk) => run.team.find((m) => m.desk === desk) ?? null);
  const calendar = calendarBox(screenH);
  /** عصر الشغلة اللي خلصت، وعصر اليوم: لو اختلفوا نزلت لافتة العصر الجديد. */
  const eraNow = eraAt(run.month);
  const eraBefore = run.settlement ? eraAt(run.month - run.settlement.months) : eraNow;

  const rootRef = useRef<HostInstance>(null);
  const boardRef = useRef<HostInstance>(null);
  const cashRef = useRef<HostInstance>(null);
  const seatRef = useRef<HostInstance>(null);
  const deskViews = useRef<Record<number, HostInstance | null>>({});
  const root = useRef({ x: 0, y: 0 });
  const board = useRef<Rect | null>(null);
  const consoleRef = useRef<HostInstance>(null);
  const consoleSpot = useRef<Rect | null>(null);
  /** وين انفلت الكيس على الجهاز: منه تطير القطعة لمكانها. */
  const partFrom = useRef<DropPoint | null>(null);
  /**
   * مكان كل مكتب في صفّه، وأماكن الفاضية لحظة مسك المرشّح. نقيس المكان مو المكتب نفسه: بعد التوسعة المكاتب
   * الجديدة تنزل من فوق، واللي يمسك مرشّح قبل ما توصل كان يفلته على مكتب فاضي وما ينقبل.
   */
  const deskSlots = useRef<Record<number, HostInstance | null>>({});
  const spots = useRef<(Rect | undefined)[]>([]);
  const candidateViews = useRef<Record<number, HostInstance | null>>({});

  const pan = useRef(new Animated.ValueXY()).current;
  const grabbed = useRef<Member | Candidate | 'bag' | null>(null);
  const [lift, setLift] = useState<Lift | null>(null);
  /** فوق وش الإصبع الحين: اللوحة، أو الجهاز، أو رقم مكتب فاضي. */
  const [over, setOver] = useState<Over>(null);
  const overRef = useRef(over);
  const boardPop = useRef(new Animated.Value(1)).current;
  const seatPulse = useRef(new Animated.Value(1)).current;
  const allAnims = useRef<Record<number, DeskAnims>>({}).current;
  /** الموظف الجديد حركاته تنخلق لما يقعد. */
  const animsOf = useCallback(
    (id: number) => (allAnims[id] ??= { shake: new Animated.Value(0), hop: new Animated.Value(1), star: new Animated.Value(0) }),
    [allAnims],
  );
  /** توّه وسّع: الجدران تنفتح، واللافتة تنزل، والمكاتب الجديدة توصل. */
  const [opening, setOpening] = useState<{ walls: Animated.Value; sign: Animated.Value; desks: number } | null>(null);
  const [opened, setOpened] = useState(false);
  const moveIn = useRef(Array.from({ length: 9 }, () => new Animated.Value(1))).current;
  const quake = useRef(new Animated.Value(0)).current;
  const shakeAll = useCallback(() => {
    const step = (to: number) => Animated.timing(quake, { toValue: to, duration: 45, useNativeDriver: USE_NATIVE_DRIVER });
    Animated.sequence([step(6), step(-5), step(3), step(-2), step(0)]).start();
  }, [quake]);
  /** كلام قصير على اللوحة: ليش ما انقبل، أو وش صار بعد التوسعة. */
  const [notice, setNotice] = useState<{ text: string; more?: string; ms: number; engine?: number } | null>(() =>
    // أول زيارة للتوظيف، والثانية تعرّفه بهدفه
    run.jobs === 2 && run.parts === 0 ? { text: CONSOLE_GOAL, ms: NEWS_MS } : null,
  );
  /** لمست نص الأبحاث: اللوحة كلها له، «ابدأ» وثمنه. لمسة برا ترجّعها. */
  const [labOpen, setLabOpen] = useState(false);
  const [spent, setSpent] = useState<{ id: number; amount: number } | null>(null);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), notice.ms);
    return () => clearTimeout(t);
  }, [notice]);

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
      feel.graduate();
      const { hop, star } = animsOf(id);
      hop.setValue(0.82);
      Animated.spring(hop, { toValue: 1, speed: 18, bounciness: 16, useNativeDriver: USE_NATIVE_DRIVER }).start();
      Animated.timing(star, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }).start();
    },
    [animsOf],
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
                  to: { x: x + w / 2 - ox, y: y - oy + padTop + L.circle },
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

  // ----- السحب: موظف للدورة، ومرشّح لمكتب فاضي -----
  const hover = useCallback((on: Over) => {
    if (overRef.current === on) return;
    overRef.current = on;
    setOver(on);
  }, []);

  const spend = (amount: number) => setSpent((s) => ({ id: (s?.id ?? 0) + 1, amount: -amount }));
  const onBoard = (x: number, y: number) => board.current !== null && rectAt([board.current], x, y, DROP_SLOP) !== null;
  const onConsole = (x: number, y: number) => consoleSpot.current !== null && rectAt([consoleSpot.current], x, y, DROP_SLOP) !== null;
  /** المكتب الفاضي تحت الإصبع. */
  const deskAt = (x: number, y: number) => rectAt(spots.current, x, y, DROP_SLOP);

  const grab = (who: Member | Candidate | 'bag') => {
    pan.stopAnimation();
    pan.setValue({ x: 0, y: 0 });
    grabbed.current = who;
    hover(null);
    setNotice(null);
    setLabOpen(false);
    feel.pick();
    rootRef.current?.measureInWindow((x, y) => {
      root.current = { x, y };
    });
  };
  const release = () => {
    grabbed.current = null;
    hover(null);
  };
  const goBack = () => {
    Animated.spring(pan, { toValue: { x: 0, y: 0 }, speed: 24, bounciness: 4, useNativeDriver: false }).start(({ finished }) => {
      if (finished && grabbed.current === null) setLift(null);
    });
  };

  const measureBoard = () => {
    boardRef.current?.measureInWindow((x, y, w, h) => {
      board.current = { x, y, w, h };
    });
  };
  const popBoard = () => {
    boardPop.setValue(0.94);
    Animated.spring(boardPop, { toValue: 1, speed: 24, bounciness: 14, useNativeDriver: USE_NATIVE_DRIVER }).start();
  };

  /** وش يشتري الكيس الحين: المركز (part = null)، وبعده القطعة الجاية من الجهاز. null = ما فيه شي ينعرض. */
  const [centre, partOffer] = [checkCentre(run), checkPart(run)];
  const part = partOffer === 'ok' || partOffer === 'poor' ? nextPart(run) : null;
  const goods = part ? { part, price: part.price, payable: partOffer === 'ok' } : centre === 'ok' || centre === 'poor' ? { part: null, price: RESEARCH.PRICE, payable: centre === 'ok' } : null;

  const drag: DeskDrag = {
    onGrab(member, view) {
      arrive(member.id); // لو مسكته وهو راجع، يوصل فوراً
      grab(member);
      measureBoard();
      view?.measureInWindow((x, y, w) => {
        if (grabbed.current !== member) return; // انفلت قبل القياس
        setLift({ kind: 'member', person: member, x: x - root.current.x + w / 2, foot: y - root.current.y + padTop + L.circle });
      });
    },
    onMove(dx, dy, x, y) {
      pan.setValue({ x: dx, y: dy });
      if (grabbed.current !== null) hover(onBoard(x, y) ? 'board' : null);
    },
    onDrop(member, x, y, moved) {
      if (grabbed.current !== member) return;
      release();
      if (moved && onBoard(x, y)) {
        const res = train(run, member.id);
        if (res === 'ok') {
          pan.setValue({ x: 0, y: 0 });
          setLift(null);
          feel.train();
          spend(RUN.TRAIN_COST);
          popBoard();
          refresh();
          return;
        }
        feel.reject();
        const text = REFUSAL[res];
        setNotice(text ? { text, ms: NOTICE_MS } : null);
        const step = (to: number) => Animated.timing(animsOf(member.id).shake, { toValue: to, duration: 50, useNativeDriver: USE_NATIVE_DRIVER });
        Animated.sequence([step(8), step(-8), step(6), step(-6), step(0)]).start();
      }
      goBack();
    },
  };

  const hireDrag: CandidateDrag = {
    onGrab(candidate, view, foot) {
      grab(candidate);
      spots.current = [];
      for (const desk of emptyDesks(run)) {
        deskSlots.current[desk]?.measureInWindow((x, y, w, h) => {
          spots.current[desk] = { x, y: y - peek, w, h: h + peek };
        });
      }
      view?.measureInWindow((x, y, w) => {
        if (grabbed.current !== candidate) return;
        setLift({ kind: 'candidate', person: candidate, x: x - root.current.x + w / 2, foot: y - root.current.y + foot });
      });
    },
    onMove(dx, dy, x, y) {
      pan.setValue({ x: dx, y: dy });
      if (grabbed.current !== null) hover(deskAt(x, y));
    },
    onDrop(candidate, x, y, moved) {
      if (grabbed.current !== candidate) return;
      release();
      const desk = moved ? deskAt(x, y) : null;
      if (desk !== null && hire(run, candidate.id, desk) === 'ok') {
        pan.setValue({ x: 0, y: 0 });
        setLift(null);
        feel.hire();
        const { hop } = animsOf(run.team[run.team.length - 1].id);
        hop.setValue(0.82);
        Animated.spring(hop, { toValue: 1, speed: 18, bounciness: 16, useNativeDriver: USE_NATIVE_DRIVER }).start();
        setHinting(false);
        onFirstHire();
        refresh();
        return;
      }
      if (moved) {
        feel.reject();
        setNotice({ text: placeHint(candidate.name), ms: NOTICE_MS });
      }
      goBack();
    },
  };

  // ----- الكيس: من صندوق الرصيد لمركز الأبحاث، وبعد ما يشتريه للجهاز. له مكان واحد دايماً -----
  const bagDrag = {
    onGrab(view: HostInstance | null) {
      grab('bag');
      measureBoard();
      consoleRef.current?.measureInWindow((x, y, w, h) => {
        consoleSpot.current = { x, y, w, h };
      });
      view?.measureInWindow((x, y, w, h) => {
        if (grabbed.current !== 'bag') return;
        setLift({ kind: 'bag', x: x - root.current.x + w / 2, foot: y - root.current.y + (h - GRAB_BELOW) / 2 });
      });
    },
    onMove(dx: number, dy: number, x: number, y: number) {
      pan.setValue({ x: dx, y: dy });
      if (grabbed.current !== null) hover(!goods ? null : goods.part ? (onConsole(x, y) ? 'console' : null) : onBoard(x, y) ? 'board' : null);
    },
    onDrop(x: number, y: number, moved: boolean) {
      if (grabbed.current !== 'bag') return;
      release();
      if (moved && goods?.part && onConsole(x, y)) {
        const res = buyPart(run);
        if (res === 'ok') {
          const spot = consoleSpot.current!;
          partFrom.current = { dx: x - spot.x - spot.w / 2, dy: y - spot.y - spot.h };
          pan.setValue({ x: 0, y: 0 });
          setLift(null);
          spend(goods.price);
          if (run.parts === CONSOLE.PARTS.length) feel.consoleDone();
          else feel.part();
          setNotice({ text: partDone(run.parts), more: PART_GIVES, ms: NEWS_MS });
          refresh();
          return;
        }
        feel.reject();
        setNotice({ text: partShort(goods.part, goods.price - run.cash), ms: NOTICE_MS });
      } else if (moved && goods && !goods.part && onBoard(x, y)) {
        const res = buyCentre(run);
        if (res === 'ok') {
          pan.setValue({ x: 0, y: 0 });
          setLift(null);
          spend(RESEARCH.PRICE);
          popBoard();
          feel.research();
          setNotice({ text: 'مركز الأبحاث لك!', more: 'والمحرك معه', ms: NEWS_MS, engine: 1 });
          refresh();
          return;
        }
        feel.reject();
        setNotice({ text: `ناقصك ${RESEARCH.PRICE - run.cash} ألف`, ms: NOTICE_MS });
      }
      goBack();
    },
  };

  // ----- التوسعة -----
  const onExpand = () => {
    if (!bigger) return;
    const can = checkExpand(run);
    if (can === 'poor' || can === 'early') {
      feel.reject();
      const text = can === 'early' ? `${earlyHq(bigger).join(': ')}، بـ${bigger.price} ألف` : `ناقصك ${bigger.price - run.cash} ألف لل${HQ_NAME[run.hq + 1]}، وفيه ${bigger.desks} مكاتب`;
      setNotice({ text, ms: NOTICE_MS });
      return;
    }
    const had = hqOf(run).desks;
    if (expand(run) !== 'ok') return;
    feel.walls();
    shakeAll();
    spend(bigger.price);
    setNotice({ text: 'اسحب أحد من الباب لمكتب', ms: EXPANDED_MS });
    // الجدران تنفتح من النص، والمكاتب القديمة تتقارب، وبعدها الجديدة تنزل وحدة ورا الثانية
    const walls = new Animated.Value(0);
    const sign = new Animated.Value(0);
    setOpening({ walls, sign, desks: had });
    Animated.timing(walls, { toValue: 1, duration: MOTION.openWalls, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }).start(({ finished }) => finished && setOpened(true));
    Animated.timing(sign, { toValue: 1, duration: MOTION.openWalls, easing: Easing.out(Easing.back(1.6)), useNativeDriver: USE_NATIVE_DRIVER }).start();
    moveIn.forEach((v, i) => v.setValue(i < had ? 0.8 : 0));
    refresh();
  };
  // بعد الرسم مو قبله: المكتب اللي ينزل للصف الثاني ينشال وينركب من جديد، وهذا يوقف حركته ويبقى مصغّر
  useEffect(() => {
    if (!opening) return;
    const had = opening.desks;
    moveIn.forEach((v, i) => {
      const settle = Animated.spring(v, { toValue: 1, speed: 15, bounciness: i < had ? 10 : 16, useNativeDriver: USE_NATIVE_DRIVER });
      if (i < had) settle.start();
      else Animated.sequence([Animated.delay(260 + (i - had) * 150), settle]).start();
    });
  }, [opening, moveIn]);

  const canTrain = lift?.kind === 'member' && checkTrain(run, lift.person.id) === 'ok';
  const dimBoard = lift?.kind === 'member' && !canTrain && notice === null;
  /** المرشّح اللي بيدك: اسمه وراتبه على اللوحة، والمصاريف الجديدة فوق. */
  const hiring = lift?.kind === 'candidate' ? lift.person : null;
  /** آخر مكتب وفيه تخصص ناقص: يبان من لحظة المسك لين الإفلات، وما يمنع شي. */
  const warn = hiring && lastDeskWarning(run, hiring);
  /** الحساب بعد اللعبة الجاية، على اللي بيدك لو أفلته (توظيف أو دورة). الخطر يبان قبل القرار مو بعده. */
  const bagging = lift?.kind === 'bag';
  /** المركز معروض للبيع (من 1987)، أو عندك وباقي وقت لأبحاث. */
  const offered = centre === 'ok' || centre === 'poor';
  const canBag = bagging && !!goods?.payable;
  const buying = bagging ? goods : null;
  const lab = checkResearch(run);
  const research = offered || (run.centre && lab !== 'late');
  const engine = engineOf(run);
  /** أول زيارة بعد ما اشتراه وما بحث لسه: «ابدأ أبحاث» ينبض. */
  const [hadCentre] = useState(run.centre);
  const invite = hadCentre && run.lamps === 0 && lab === 'ok';
  /** اللوحة نصين (دورة وأبحاث) لما ما بيدك شي وما فيه خبر. إذا مسكت شي، كلها تصير له. */
  const split = research && lift === null && notice === null && !labOpen;
  const ready = canTrain || canBag;
  const boardTarget = canTrain || (canBag && !goods?.part);
  const look = outlook(run, hiring ? { bill: salaryOf(hiring) } : canTrain ? { cash: -RUN.TRAIN_COST } : buying?.payable ? { cash: -buying.price, parts: Number(!!buying.part) } : {});
  const holding = hiring !== null || ready;
  const grave = holding && isGrave(look);
  useEffect(() => {
    if (grave) feel.risk();
  }, [grave]);
  const afterExpand = bigger && outlook(run, { cash: -bigger.price, bill: bigger.rent });
  const newsMore = notice?.more;
  const trainees = run.team.filter((m) => m.training);
  const seatFree = presentTeam(run).length > 1;
  const boardTitle = () => {
    if (notice) return notice.text;
    if (warn) return lastDeskText(warn);
    if (hiring) return personLabel(hiring);
    // على الضيق السعر مكتوب على الكيس نفسه جنبها
    if (buying?.part) return partTitle(buying.part);
    if (bagging) return L.tight ? 'مركز الأبحاث' : `${RESEARCH.PRICE} ألف = مركز أبحاث`;
    if (trainees.length && !lift) return 'في الدورة';
    return L.tight ? 'اسحب موظف هنا' : 'اسحب موظف للدورة';
  };
  const boardHint = () => {
    if (notice) return notice.more;
    if (hiring) return salaryHint(hiring.name, salaryOf(hiring));
    if (buying?.part) return canBag ? PART_GIVES : partShort(buying.part, buying.price - run.cash);
    if (bagging) return canBag ? 'معه محرك يخلّص عنك مهمة' : `ناقصك ${RESEARCH.PRICE - run.cash} ألف`;
    return trainees.length && !lift ? awayHint(trainees.map((m) => m.name), lastGame) : trainHint(lastGame);
  };

  // ----- أول توظيف: يد تسحب مرشّح لمكتب فاضي. التخصص الناقص أول -----
  const [hinting, setHinting] = useState(showHint);
  const [hint, setHint] = useState<{ from: Point; to: Point; who: Candidate } | null>(null);
  const canHint = hinting && lift === null && run.candidates.length > 0 && emptyDesks(run).length > 0;
  useEffect(() => {
    setHint(null);
    if (!canHint) return;
    const timer = setTimeout(() => {
      const who = run.candidates.find((c) => !run.team.some((m) => m.skill === c.skill)) ?? run.candidates[0];
      rootRef.current?.measureInWindow((ox, oy) => {
        candidateViews.current[who.id]?.measureInWindow((x, y, w, h) => {
          deskSlots.current[emptyDesks(run)[0]]?.measureInWindow((dx, dy, dw) => {
            setHint({ who, from: { x: x + w / 2 - ox, y: y + h * 0.45 - oy }, to: { x: dx + dw / 2 - ox, y: dy + padTop + L.circle / 2 - oy } });
          });
        });
      });
    }, HINT_DELAY);
    return () => clearTimeout(timer);
  }, [canHint, run, run.hq, L.circle, padTop]);

  // ----- المركز (أو أول قطعة) انعرض والرصيد مرتاح: يد تسحب الكيس عليه، زيارة وحدة لكل واحد -----
  const [bagHinting] = useState(showBagHint);
  const [bagPath, setBagPath] = useState<{ from: Point; to: Point } | null>(null);
  const bagTo = goods?.part ? 'part' : 'centre';
  const canBagHint =
    !!goods?.payable && bagHinting[bagTo] && run.parts === 0 && !canHint && lift === null && notice === null && !labOpen && run.cash - goods.price >= RESEARCH.SPARE_MONTHS * billOf(run);
  useEffect(() => {
    setBagPath(null);
    if (!canBagHint) return;
    const timer = setTimeout(() => {
      rootRef.current?.measureInWindow((ox, oy) => {
        cashRef.current?.measureInWindow((x, y, w, h) => {
          (bagTo === 'part' ? consoleRef : boardRef).current?.measureInWindow((bx, by, bw, bh) => {
            onBagHint(bagTo);
            // الجهاز كله، أو نص الأبحاث على يسار اللوحة
            setBagPath({ from: { x: x + w / 2 - ox, y: y + h / 2 - oy }, to: { x: bx + bw / (bagTo === 'part' ? 2 : 4) - ox, y: by + bh / 2 - oy } });
          });
        });
      });
    }, HINT_DELAY);
    return () => clearTimeout(timer);
  }, [canBagHint, bagTo, onBagHint]);

  // المقعد ينبض وأنت شايل الموظف: «هنا»
  useEffect(() => {
    if (!ready) {
      seatPulse.setValue(1);
      return;
    }
    const to = (toValue: number) => Animated.timing(seatPulse, { toValue, duration: 260, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER });
    const loop = Animated.loop(Animated.sequence([to(1.12), to(1)]));
    loop.start();
    return () => loop.stop();
  }, [ready, seatPulse]);

  const next = () => {
    const view = deskViews.current[run.team[0].id];
    if (!view || !rootRef.current) onNext(null);
    else rootRef.current.measureInWindow((_, oy) => view.measureInWindow((__, y) => onNext(y - oy)));
  };

  const seat = L.tight ? 36 : trainees.length > 1 ? 46 : 56;
  const halfSeat = L.tight ? 32 : 46;
  const bagSpot = L.tight ? 44 : 62;
  const expandW = L.tight ? 108 : 124;
  /** المقعد وسعره مع بعض: السعر سعر الدورة، فما يبان لما اللوحة تتكلم عن شي ثاني. */
  const showSeats = !hiring && !notice && !bagging;
  /** المقاعد فيها اللي في الدورة، أو المقعد الفاضي لما تمسك موظف ثاني. مو الاثنين مع بعض: الكلام يضيق وينقص. */
  const freeSeat = seatFree && (trainees.length === 0 || canTrain);
  const floor = Math.round(L.bottom + BIG_BUTTON_H + L.gap + L.allDesks - L.desk * 0.45);
  const room = { year: yearAt(run.month), floor, dado: Math.round(L.desk * 0.45 + peek + L.gap + L.board * 0.42) };
  const figureTop = (foot: number) => foot - figureHeight(L.circle);

  return (
    <View
      ref={rootRef}
      style={styles.root}
      testID="shop"
      onStartShouldSetResponderCapture={({ nativeEvent: { pageX, pageY } }) => {
        if (labOpen && board.current && rectAt([board.current], pageX, pageY, 0) === null) setLabOpen(false);
        return false; // ما ناخذ اللمسة: تكمّل للي تحتها
      }}
    >
      <Backdrop {...room} hq={opening && !opened ? run.hq - 1 : run.hq} />
      {opening && !opened && (
        <OpeningWalls t={opening.walls}>
          <Backdrop {...room} hq={run.hq} />
        </OpeningWalls>
      )}
      <ShopTop hq={run.hq} drop={opening?.sign} />
      <Animated.View style={[styles.column, { width: W, paddingHorizontal: pad, paddingTop: L.top, paddingBottom: L.bottom, transform: [{ translateX: quake }] }]}>
        <View style={styles.header}>
          <CalendarPage month={run.month} width={calendar.w} height={calendar.h} />
          {/* الرصيد في النص مو على الطرف: زر الكتم معلّق فوق الزاوية اليسار، وكان ياخذ مسكة الكيس */}
          <View ref={cashRef}>
            <CashBox testID="shop-cash" value={run.cash} height={L.header} delta={spent} preview={ready ? look.cash : undefined} />
            {/* طرف كيس طالع من الصندوق: «من هنا ينسحب»، إذا الرصيد يكفي */}
            {goods?.payable && !bagging && (
              <View style={styles.bagTip}>
                <Bag size={22} />
              </View>
            )}
            {goods && <CashGrab {...bagDrag} />}
          </View>
          <BillTag look={look} preview={hiring !== null} height={L.header} />
        </View>

        <View style={styles.shelf}>
          <Shelf
            games={run.shelf}
            width={inner}
            layout={shelf}
            hq={run.hq}
            flyFrom={flyFrom}
            console={{
              parts: run.parts,
              label: consoleLabel(run),
              payable: !!goods?.part && goods.payable,
              target: canBag && !!goods?.part,
              over: over === 'console',
              hello: notice?.text === CONSOLE_GOAL,
              from: partFrom.current,
              onView: (view) => {
                consoleRef.current = view;
              },
            }}
          />
          {eraBefore !== eraNow && !opening && <EraBanner from={eraBefore} era={eraNow} year={yearAt(run.month)} width={inner} room={shelf.height} onLand={shakeAll} />}
          {opening && <MoveInSign hq={run.hq} before={opening.desks} after={desks.length} width={inner} room={shelf.height} onLand={shakeAll} />}
        </View>

        <View style={[styles.wall, { height: L.board }]}>
          <Animated.View
            ref={boardRef}
            testID="training"
            accessibilityLabel={`لوحة التدريب: اسحب موظف هنا. السعر ${RUN.TRAIN_COST} ألف. ${trainHint(lastGame)}`}
            style={[
              styles.board,
              L.tight && styles.boardTight,
              L.tight && (bagging || !!notice?.engine) && styles.boardSnug,
              { width: L.boardW, height: L.board, opacity: dimBoard ? 0.5 : 1, transform: [{ scale: boardPop }] },
              boardTarget && styles.boardReady,
              boardTarget && over === 'board' && styles.boardOver,
              split && styles.boardSplit,
            ]}
          >
            {split ? (
              <>
                <View testID="train-half" style={styles.trainHalf}>
                  <View ref={seatRef} style={styles.seats}>
                    {trainees.map((m, k) => (
                      <View key={m.id} style={k > 0 && overlap(halfSeat * 0.35)}>
                        <Avatar skill={m.skill} size={halfSeat} />
                      </View>
                    ))}
                    {seatFree && trainees.length === 0 && (
                      <View style={[styles.seat, { width: halfSeat, height: halfSeat, borderRadius: halfSeat / 2 }]}>
                        <Stars stars={1} max={1} size={halfSeat * 0.42} color={COLORS.card} />
                      </View>
                    )}
                  </View>
                  <Text style={[styles.halfText, L.tight && styles.halfTextTight]} numberOfLines={1}>
                    {trainees.length ? 'في الدورة' : 'الدورة'}
                  </Text>
                  {seatFree && trainees.length === 0 && (
                    <View testID="train-price" style={[styles.price, styles.priceOut]}>
                      <Text style={[styles.priceText, L.tight && styles.priceTextTight]}>{RUN.TRAIN_COST} ألف</Text>
                    </View>
                  )}
                </View>
                {offered ? (
                  <CentreHalf price={RESEARCH.PRICE} tight={L.tight} />
                ) : (
                  <Pressable
                    testID="open-lab"
                    accessibilityRole="button"
                    accessibilityLabel={engine.need ? `الأبحاث: ${engine.have} من ${engine.need}. اضغط تشوف ثمن مشروع أبحاث` : 'المحرك كامل'}
                    disabled={engine.need === 0}
                    style={styles.researchHalf}
                    onPress={() => {
                      feel.tap();
                      measureBoard();
                      setLabOpen(true);
                    }}
                  >
                    <ResearchHalf level={engine.level} have={engine.have} need={engine.need} tight={L.tight} invite={invite} />
                  </Pressable>
                )}
              </>
            ) : labOpen ? (
              <>
                <View testID="lab-offer" style={styles.boardText}>
                  <Text style={[styles.boardTitle, L.tight && styles.boardNewsSmall]}>{monthsText(RESEARCH.MONTHS)} بالكثير</Text>
                  <Text testID="lab-cost" style={[styles.boardHint, L.tight && styles.boardHintSmall]}>
                    {lab === 'poor' ? `ناقصك ${researchGap(run)} ألف لرواتبها` : `رواتبها ${billOf(run) * RESEARCH.MONTHS} ألف`}
                  </Text>
                </View>
                {lab === 'ok' && (
                  <Pressable testID="start-research" accessibilityRole="button" accessibilityLabel="ابدأ الأبحاث" onPress={onResearch}>
                    {({ pressed }) => (
                      <View style={[styles.start, pressed && styles.startPressed]}>
                        <Text style={styles.startText}>ابدأ</Text>
                      </View>
                    )}
                  </Pressable>
                )}
              </>
            ) : (
              <>
            <View style={styles.boardText}>
              <Text testID={warn ? 'last-desk' : undefined} style={[styles.boardTitle, L.tight && styles.boardTitleSmall, !!newsMore && styles.boardNews, L.tight && !!newsMore && styles.boardNewsSmall, warn && styles.boardWarn, warn && L.tight && styles.boardWarnSmall]} numberOfLines={warn ? 2 : hiring ? 1 : undefined}>
                {boardTitle()}
              </Text>
              {/* وأنت شايل موظف للدورة، الخطر ياخذ مكان الشرح. إلا «يغيب عن آخر لعبة»: هذا يبقى */}
              {(notice === null || !!newsMore) && !(ready && look.risk !== 'none' && !(canTrain && lastGame)) && !(warn && look.risk !== 'none') && (
                <Text style={[styles.boardHint, L.tight && styles.boardHintSmall]}>
                  {boardHint()}
                </Text>
              )}
              {holding && notice === null && look.risk !== 'none' && (
                <View style={styles.boardRisk}>
                  <RiskTag look={look} testID="hold-risk" big={!L.tight && !bagging} />
                </View>
              )}
            </View>
            {/* مكان الكيس: المحرك ينتظر، ولما توصل فوق اللوحة الكيس يقعد فيه بدل ما يغطي الكلام */}
            {buying?.part && <PartIcon part={buying.part} size={L.tight ? 34 : 46} />}
            {bagging && !buying?.part && (
              <Animated.View style={[styles.bagSpot, { width: bagSpot, height: bagSpot, borderRadius: bagSpot / 2, transform: [{ scale: seatPulse }] }, over === 'board' && styles.bagSpotOver]}>
                {over === 'board' ? <Bag price={RESEARCH.PRICE} size={bagSpot} short={!canBag} /> : <MachineShade level={1} size={bagSpot * 0.56} color={canBag ? COLORS.glow : SHOP.steel} hole={COLORS.ink} />}
              </Animated.View>
            )}
            {notice?.engine && <MachineArrives level={notice.engine} size={L.tight ? 34 : 46} />}
            {/* آخر مكتب: التخصص الناقص نفسه اللي على المكتب، عشان الكلام والمكان ينربطون */}
            {warn && <TaskSquare skill={warn.skill} size={L.tight ? 30 : 36} />}
            <View ref={seatRef} style={[styles.seats, !showSeats && styles.hidden, warn && styles.gone]}>
              {(canTrain ? [] : trainees).map((m, k) => (
                <View key={m.id} style={k > 0 && overlap(seat * 0.35)}>
                  <Avatar skill={m.skill} size={seat} />
                </View>
              ))}
              {freeSeat && (
                <Animated.View
                  style={[
                    styles.seat,
                    { width: seat, height: seat, borderRadius: seat / 2, transform: [{ scale: seatPulse }] },
                    over === 'board' && canTrain && styles.seatOver,
                  ]}
                >
                  <Stars stars={1} max={1} size={seat * 0.42} color={COLORS.card} />
                </Animated.View>
              )}
            </View>
            {showSeats && freeSeat && (
              <View testID="train-price" style={[styles.price, L.tight && styles.priceLow]}>
                <Text style={[styles.priceText, L.tight && styles.priceTextTight]}>{RUN.TRAIN_COST} ألف</Text>
              </View>
            )}
              </>
            )}
          </Animated.View>
          {run.candidates.length > 0 ? (
            <CandidateDoor
              candidates={run.candidates}
              width={inner - WALL_GAP - L.boardW}
              height={L.board}
              liftedId={hiring?.id ?? null}
              drag={hireDrag}
              onView={(id, view) => {
                candidateViews.current[id] = view;
              }}
            />
          ) : (
            <ShopWindow width={inner - WALL_GAP - L.boardW} height={L.board} day={run.jobs} hq={run.hq} />
          )}
        </View>

        <View style={{ marginTop: peek, gap: L.grid.rowGap + peek }}>
          {inRows(L.grid, desks).map((row, r) => (
            <View key={r} style={[styles.desks, { gap: L.grid.gap }]}>
              {row.map(({ item: m, desk }) => (
                <View
                  key={m ? m.id : `empty-${desk}`}
                  collapsable={false}
                  ref={(view) => {
                    deskSlots.current[desk] = view;
                  }}
                >
                  <Animated.View
                    style={{
                      // المكتب الفاضي ما ياخذ لمسات: وهو نازل بعد التوسعة يمر قدّام الباب، وكان يبلع أول مسكة للمرشّح
                      pointerEvents: m ? 'auto' : 'none',
                      opacity: moveIn[desk].interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 1, 1] }),
                      transform: [
                        { translateY: moveIn[desk].interpolate({ inputRange: [0, 0.8, 1], outputRange: [-150, 0, 0] }) },
                        { scale: moveIn[desk].interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 0.88, 1] }) },
                      ],
                    }}
                  >
                    {m === null ? (
                      <EmptyDesk desk={desk} width={L.deskW} inside={L.circle} target={hiring !== null} hovered={over === desk} compact={compact} warn={warn?.skill} />
                    ) : m.training ? (
                      <AwayDesk person={m} width={L.deskW} compact={compact} inside={L.circle} />
                    ) : (
                      <DraggableDesk
                        member={m}
                        width={L.deskW}
                        compact={compact}
                        circle={L.circle}
                        empty={(lift?.kind === 'member' && lift.person.id === m.id) || away.includes(m.id)}
                        bubble={!bubbles.includes(m.id) || lift ? null : desk === row[0].desk ? 'first' : desk === row[row.length - 1].desk ? 'last' : 'middle'}
                        graduate={graduates.includes(m.id)}
                        anims={animsOf(m.id)}
                        drag={drag}
                        onView={(id, view) => {
                          deskViews.current[id] = view;
                        }}
                      />
                    )}
                  </Animated.View>
                </View>
              ))}
            </View>
          ))}
        </View>

        {/* key: بعد التوسعة الزر الأخضر يعرض ويجي تحت الإصبع، فالضغطة المزدوجة على «وسّع» ما لازم تعدّي المحل */}
        <View key={run.hq} style={[styles.next, bigger && styles.nextRow]}>
          <BigButton
            testID="next-project"
            label={lastGame ? 'آخر لعبة' : 'لعبة جديدة'}
            onPress={next}
            width={bigger ? inner - BUTTON_GAP - expandW : undefined}
            look={look}
            icon={run.wanted && <WantedIcon genre={run.wanted} />}
            more={run.wanted ? `الجمهور يبي ${GENRE_NAME[run.wanted]}` : undefined}
            hold={opening ? OPENING_HOLD_MS : undefined}
          />
          {bigger && afterExpand && (
            <ExpandButton
              price={bigger.price}
              rent={bigger.rent}
              desks={bigger.desks}
              cash={run.cash}
              locked={checkExpand(run) !== 'ok'}
              early={checkExpand(run) === 'early' ? earlyHq(bigger) : undefined}
              look={afterExpand}
              width={expandW}
              onPress={onExpand}
            />
          )}
        </View>
      </Animated.View>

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
        {hint && canHint && (
          <DragHint from={hint.from} to={hint.to} w={HINT_FIGURE} h={figureHeight(HINT_FIGURE)} ghost={<Figure name={hint.who.name} skill={hint.who.skill} size={HINT_FIGURE} />} />
        )}
        {bagPath && canBagHint && <DragHint from={bagPath.from} to={bagPath.to} w={HINT_BAG} h={HINT_BAG} ghost={<Bag price={goods?.price} size={HINT_BAG} />} />}
        {lift?.kind === 'bag' && (
          <Animated.View testID="held-bag" style={{ position: 'absolute', left: lift.x - BAG / 2, top: lift.foot - BAG / 2, transform: pan.getTranslateTransform() }}>
            <View style={over === 'board' && styles.faded}>
              <BagRise price={goods?.price ?? 0} size={BAG} short={!canBag} />
            </View>
          </Animated.View>
        )}
        {lift && lift.kind !== 'bag' && (
          <Animated.View
            style={{
              position: 'absolute',
              left: lift.x - L.circle / 2,
              top: figureTop(lift.foot),
              transform: [...pan.getTranslateTransform(), { scale: 1.1 }],
            }}
          >
            <Figure name={lift.person.name} skill={lift.person.skill} size={L.circle} lifted />
          </Animated.View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', backgroundColor: COLORS.bg, overflow: 'hidden' },
  column: { flex: 1, justifyContent: 'space-between' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', zIndex: 3 }, // خصم الصندوق ينزل قدّام الرف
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
  // نصين: كل نص لوحة لحاله، والمكان نفسه
  boardSplit: { paddingHorizontal: 0, gap: HALF_GAP, alignItems: 'stretch', borderWidth: 0, backgroundColor: 'transparent', boxShadow: 'none' },
  trainHalf: { width: '40%', alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: 12, borderWidth: LINE, borderColor: COLORS.ink, backgroundColor: COLORS.ink, boxShadow: hardShadow(4, SHOP.shade) },
  researchHalf: { flex: 1 },
  start: { minWidth: 58, minHeight: MIN_TOUCH, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: LINE, borderColor: COLORS.card, backgroundColor: COLORS.brand },
  startPressed: { transform: [{ translateY: 2 }] },
  startText: { fontFamily: FONTS.display, fontSize: 21, lineHeight: 30, color: COLORS.onBrand },
  halfText: { fontFamily: FONTS.text, fontSize: 15, lineHeight: 21, color: COLORS.card },
  halfTextTight: { fontSize: 13, lineHeight: 17 },
  bagTip: { position: 'absolute', left: 7, bottom: -11, pointerEvents: 'none', transform: [{ rotate: '-8deg' }] },
  cashGrab: { position: 'absolute', top: 0, bottom: -GRAB_BELOW, left: 0, right: 0 },
  bagSpot: { alignItems: 'center', justifyContent: 'center', borderWidth: LINE, borderStyle: 'dashed', borderColor: COLORS.card, backgroundColor: COLORS.ink },
  bagSpotOver: { borderColor: 'transparent', backgroundColor: 'transparent' },
  faded: { opacity: 0 },
  boardTight: { paddingHorizontal: 9, gap: 5 },
  // المحرك أو الكيس جنب الكلام: الهوامش تعطيه مكانها
  boardSnug: { paddingHorizontal: 6, gap: 4 },
  boardRisk: { flexDirection: 'row', marginTop: 3 },
  boardReady: { backgroundColor: COLORS.brand },
  boardOver: { borderColor: COLORS.card },
  boardText: { flex: 1 },
  boardTitle: { fontFamily: FONTS.display, fontSize: 20, lineHeight: 27, color: COLORS.card },
  // تحذير آخر مكتب: سطرين، وأيقونة الناقص مكان المقعد. الهامشين تحت يلغون بعض: نفس المكان، بس نقط «جاي في» ما تنقص
  boardWarn: { fontSize: 17.5, lineHeight: 23, paddingBottom: 3, marginBottom: -3 },
  boardWarnSmall: { fontSize: 15.5, lineHeight: 18 },
  gone: { display: 'none' },
  boardTitleSmall: { fontSize: 15, lineHeight: 19 },
  // سطر واحد: المحرك جنبها ياخذ مكان
  boardNews: { fontSize: 16, lineHeight: 23 },
  boardNewsSmall: { fontSize: 15, lineHeight: 20 },
  // أبيض: اللوحة تصير خضراء وقت السحب، والجص فوق الأخضر أقل من 4.5:1
  boardHint: { fontFamily: FONTS.text, fontSize: 12.5, lineHeight: 17, color: COLORS.card },
  boardHintSmall: { fontSize: 11.5, lineHeight: 14 },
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
  // النصين: السعر على الطرف البعيد عن الأبحاث، فما يغطي كلامها
  priceOut: { left: 'auto', right: -6, minWidth: 0, transform: [{ rotate: '7deg' }] },
  // الضيق: تحت الدائرة، فما يغطي العنوان
  priceLow: { top: 'auto', bottom: -13, left: -7, minWidth: 0, paddingHorizontal: 5 },
  priceText: { fontFamily: FONTS.display, fontSize: 18, lineHeight: 25, color: COLORS.ink },
  priceTextTight: { fontSize: 15, lineHeight: 20 },
  hidden: { display: 'none' },
  desks: { flexDirection: 'row', justifyContent: 'center' },
  bubbleWrap: { position: 'absolute', top: -HEAD_PEEK - 18, left: -20, right: -20, alignItems: 'center', pointerEvents: 'none' },
  bubbleFirst: { right: -4, left: -40, alignItems: 'flex-start' },
  bubbleLast: { left: -4, right: -40, alignItems: 'flex-end' },
  bubble: { paddingHorizontal: 8, borderRadius: 9, borderWidth: 2, borderColor: COLORS.ink, backgroundColor: COLORS.brand },
  bubbleText: { fontFamily: FONTS.text, fontSize: 13, lineHeight: 20, color: COLORS.onBrand },
  next: { alignItems: 'center' },
  nextRow: { flexDirection: 'row', justifyContent: 'space-between' },
  overlay: { direction: 'ltr', pointerEvents: 'none' },
});
