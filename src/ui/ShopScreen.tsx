import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Animated, Easing, I18nManager, StyleSheet, Text, View, useWindowDimensions, type HostInstance } from 'react-native';
import { CONSOLE, RESEARCH, RUN } from '../data/balance';
import {
  billOf, buyCentre, buyPart, canMakeConsole, centreOpen, checkCentre, checkExpand, checkPart, checkSend, checkTrain, emptyDesks, engineOf, eraAt, expand, hire, growthAt, hqOf, lampsToBring, lastDeskWarning, nextHq, nextPart, outlook, presentTeam,
  recall, salaryOf, sendToCentre, skillGap, train, whereIs, yearAt,
  type Candidate, type Member, type Run, type SendResult, type TrainResult,
} from '../engine/run';
import { BIG_BUTTON_H, BigButton, ExpandButton, GameButton } from './BigButton';
import { AwayDesk, deskHeight, deskPadTop, EmptyDesk, personLabel, ShopDesk } from './Desk';
import { CandidateDoor, type CandidateDrag } from './Door';
import { ConsoleArt, ConsoleHero, PartIcon, type DropPoint, type HeroPath } from './Console';
import { DragHint, type Point } from './DragHint';
import { feel } from './feel';
import { rectAt } from './finger';
import { ShopTop, Stars } from './icons';
import { EraBanner, LastSign, MoveInSign, OpeningWalls } from './Moments';
import { Night } from './Night';
import { Avatar, Figure, figureHeight } from './People';
import { Bag, BagRise, CentreHalf, LampDisc, MachineArrives, MachineShade, ResearcherHalf, ResearchHalf, SendOrTrain } from './Research';
import { isGrave, RiskTag } from './Risk';
import { Shelf, shelfLayout } from './Shelf';
import { WantedIcon } from './Shine';
import { Backdrop, BillTag, CalendarPage, CashBox, ShopWindow } from './ShopParts';
import { calendarBox, HEAD_PEEK, inRows, shopLayout, stageLayout, WALL_GAP, type Rect } from './stage';
import { TaskSquare } from './TaskTile';
import { money } from './numbers';
import { COLORS, FONTS, GENRE_NAME, HQ_NAME, LINE, MOTION, SHOP, USE_NATIVE_DRIVER, hardShadow } from './theme';
import { useFingerDrag } from './useFingerDrag';
import { awayHint, broughtText, CONSOLE_GOAL, consoleLabel, earlyHq, engineNews, gapText, isFemale, lastDeskText, PART_GIVES, partDone, partFor, partTitle, placeHint, salaryHint, shortSaid, shortText, trainHint } from './words';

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
  /** اشترى المركز وما أرسل أحد لسه: يد متحركة تسحب موظف له، مرة وحدة. */
  showSendHint: boolean;
  onSendHint(): void;
  /** تغيّرت الجولة (توظيف، دورة، إرسال للمركز، توسعة، مركز، قطعة): تنحفظ بنفس اللحظة. */
  onChange(): void;
  /** desksTop = وين حافة المكاتب الحين، ومنه تنزل لمكانها في الاختيار. */
  onNext(desksTop: number | null): void;
  /** «اصنع جهازك»: للطاولة على طول. */
  onMakeConsole(): void;
}

/** ليش ما انقبل في الدورة أو المركز. */
const REFUSAL: Partial<Record<TrainResult | SendResult, string>> = {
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
/** زر اللعبة العادية جنب «اصنع جهازك». */
const GAME_W = 64;
/** المتدرب يبدأ يرجع والغلاف لسه يطير: اللحظتين تتداخلون وما تطول. */
const COME_BACK_DELAY = 420;
const BUBBLE_MS = 3200;
/** رجع معه متدربين؟ اللي في المركز بعدهم، لين تنقرا نجومهم. */
const AFTER_STARS = 1000;
/** اليد المتحركة تنتظر اللاعب شوي، وتطلع بعد ما تهدى الشاشة. */
const HINT_DELAY = 1300;
const HINT_FIGURE = 34;
const HINT_BAG = 40;
/** أكبر عرض للجهاز وهو يحتفل. */
const HERO_MAX = 156;
/** «المركز لك!»: يقعد أطول من الرفض. */
const NEWS_MS = 3400;
/** هدف الجولة ينقال مرة وحدة، والغلاف يطير معه: ياخذ وقته لين ينقرا. */
const GOAL_MS = 6000;
/** خبر البنك: أهم سطر في الجولة. */
const LAST_MS = 6000;
/** مكان مسك الكيس ينزل عن الصندوق كذا: 36 + 12 = 48 على أصغر شاشة. ما تحته شي ينلمس. */
const GRAB_BELOW = 12;
/** أقل عرض للوحة يوسع عنوانها الكبير وجنبه المقعد. */
const BOARD_ROOMY = 180;
const BAG = 58;
/** كل لمبة ورا الثانية، ومدة طيرانها، وحجمها. */
const LAMP_GAP_MS = 130;
const LAMP_FLY_MS = 480;
const LAMP = 24;
/** خبر المحرك بعد آخر لمبة بشوي. */
const NEWS_DELAY = 350;
/** ما بين نصّين اللوحة. */
const HALF_GAP = 6;

/**
 * المتدرب الثاني يركب على الأول. مو marginStart: الويب يحسب «البداية» يسار (الاتجاه عندنا من CSS)،
 * فكانت الدائرة تطلع برا اللوحة بدل ما تتراكب.
 */
const overlap = (by: number) => (I18nManager.isRTL ? { marginStart: -by } : { marginRight: -by });

/** اللي تحت إصبعك: موظف (الدورة أو المركز)، أو اللي في المركز (يرجع)، أو مرشّح (لمكتب فاضي)، أو كيس فلوس (المركز، وبعده الجهاز). */
type Lift = ({ kind: 'member' | 'researcher'; person: Member } | { kind: 'candidate'; person: Candidate } | { kind: 'bag' }) & {
  /** نص الشكل، وتحت رجوله (أو نص الكيس)، داخل الشاشة نفسها. */
  x: number;
  foot: number;
};

/** 'board' = اللوحة كلها، أو نص الدورة لما تنقسم. */
type Over = 'board' | 'centre' | 'console' | number | null;

/** راجع لمكتبه: من مقعد الدورة، أو من نص المركز. */
interface Return {
  member: Member;
  from: { x: number; y: number };
  to: { x: number; y: number };
  t: Animated.Value;
}

/** لمبة تطير من مكتب اللي جابها للمحرك على اللوحة. */
interface LampFlight {
  k: number;
  from: Point;
  to: Point;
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
function DraggableDesk({ member, width, compact, circle, empty, bubble, said, graduate, anims, drag, onView }: {
  member: Member;
  width: number;
  compact: boolean;
  circle: number;
  empty: boolean;
  /** «رجعت بنجمة» أو «جابت 4 لمبات» فوقه (said). طرف الصف: الكلام يميل للداخل عشان ما ينقص على حافة الشاشة. */
  bubble: 'first' | 'last' | 'middle' | null;
  said: string;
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
                <Text style={styles.bubbleText}>{said}</Text>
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

/** الدكّان (أو المحل) بين شغلتين: التاريخ والرصيد والمصاريف، والرف، ولوحة الدورة والمركز، والباب، والمكاتب بموظفينك. */
export function ShopScreen({ run, screenH, flyFrom, showHint, onFirstHire, showBagHint, onBagHint, showSendHint, onSendHint, onChange, onNext, onMakeConsole }: Props) {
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
  /** البنك أنقذه: لعبة وحدة، تضرب أو يفلس. */
  const lastGame = run.chance === 'now';
  /** معه الأربع: الزر الأخضر يصنع جهازه، واللعبة العادية زر أبيض جنبه. */
  const consoleReady = canMakeConsole(run);
  /** اللي جاب لمبات من المركز بآخر لعبة. إذا انرسل من جديد وانفتحت الجولة بعدها، ما تنعاد رجعته. */
  const [back] = useState(() => {
    const id = run.settlement?.researcher ?? null;
    return id !== null && whereIs(run, run.team[id]) === 'here' ? { id, lamps: run.settlement!.lamps } : null;
  });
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
  const centreRef = useRef<HostInstance>(null);
  /** رسمة المحرك على نص المركز: اللمبات توصلها هي، مو الكلام اللي جنبها. */
  const machineRef = useRef<HostInstance>(null);
  const shelfRef = useRef<HostInstance>(null);
  const shelfSpot = useRef<Rect | null>(null);
  /** «جهازك جاهز!»: القطعة الأخيرة ركبت، والجهاز يطلع من الرف ويرجع. */
  const [hero, setHero] = useState<{ path: HeroPath; out: boolean } | null>(null);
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
    run.chance === 'now' ? { text: 'أفلست! البنك يعطيك لعبة أخيرة', more: 'تضرب فتنجو، ما تضرب تفلس', ms: LAST_MS }
    : run.settlement && growthAt(yearAt(run.month)) > growthAt(yearAt(run.month - run.settlement.months)) ? { text: 'الألعاب كبرت', more: 'مهام أطول وتكلفة أعلى', ms: GOAL_MS }
    : run.jobs === 2 && run.parts === 0 ? { text: CONSOLE_GOAL, ms: GOAL_MS } : null,
  );
  const [spent, setSpent] = useState<{ id: number; amount: number } | null>(null);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), notice.ms);
    return () => clearTimeout(t);
  }, [notice]);

  // ----- اللمبات: تطلع من مكتب اللي جابها، والمحرك على اللوحة يتعبى وحدة وحدة -----
  /** لمبات محسوبة في الجولة وما وصلت المحرك على الشاشة لسه. */
  const [pending, setPending] = useState(back?.lamps ?? 0);
  const [lampFlights, setLampFlights] = useState<LampFlight[]>([]);
  const lampSpot = useRef<Point | null>(null);
  const lampRuns = useRef<Animated.CompositeAnimation[]>([]);
  useEffect(() => () => lampRuns.current.forEach((a) => a.stop()), []);
  const sendLamps = useCallback(() => {
    const to = lampSpot.current;
    const desk = back && deskSlots.current[run.team[back.id].desk];
    if (!back || !to || !desk || !rootRef.current) {
      setPending(0);
      return;
    }
    rootRef.current.measureInWindow((ox, oy) => {
      desk.measureInWindow((x, y, w) => {
        const from = { x: x + w / 2 - ox, y: y - oy + padTop };
        const flights = Array.from({ length: back.lamps }, (_, k): LampFlight => ({ k, from, to, t: new Animated.Value(0) }));
        setLampFlights(flights);
        lampRuns.current = flights.map(({ k, t }) => {
          const fly = Animated.timing(t, { toValue: 1, delay: k * LAMP_GAP_MS, duration: LAMP_FLY_MS, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER });
          fly.start(({ finished }) => {
            if (!finished) return;
            setLampFlights((fs) => fs.filter((f) => f.k !== k));
            setPending((n) => Math.max(0, n - 1));
            feel.lampOn(k + 1);
          });
          return fly;
        });
      });
    });
  }, [back, padTop, run]);

  // ----- رجعة الغايب: ينط من اللوحة لمكتبه، وبعدها نجمته الجديدة تنط، أو لمباته تطير -----
  const [away, setAway] = useState<readonly number[]>(() => [...graduates.filter((id) => whereIs(run, run.team[id]) === 'here'), ...(back ? [back.id] : [])]);
  const awayRef = useRef(away);
  const [bubbles, setBubbles] = useState<readonly number[]>([]);
  const [returns, setReturns] = useState<Return[]>([]);
  const arrive = useCallback(
    (id: number) => {
      if (!awayRef.current.includes(id)) return;
      awayRef.current = awayRef.current.filter((x) => x !== id);
      setAway(awayRef.current);
      setReturns((rs) => rs.filter((r) => r.member.id !== id));
      setBubbles((b) => (id === back?.id ? [id] : [...b, id])); // كلام الراجع من المركز لحاله: مكاتبهم ممكن تكون جنب بعض
      if (id === back?.id) sendLamps();
      if (id === back?.id) feel.comeHome();
      else feel.graduate();
      const { hop, star } = animsOf(id);
      hop.setValue(0.82);
      Animated.spring(hop, { toValue: 1, speed: 18, bounciness: 16, useNativeDriver: USE_NATIVE_DRIVER }).start();
      Animated.timing(star, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }).start();
    },
    [animsOf, back, sendLamps],
  );
  useEffect(() => {
    if (!away.length) return;
    const running: Animated.CompositeAnimation[] = [];
    const start = setTimeout(() => {
      rootRef.current?.measureInWindow((ox, oy) => {
        (machineRef.current ?? centreRef.current)?.measureInWindow((x, y, w, h) => {
          lampSpot.current = { x: x + w / 2 - ox, y: y + h / 2 - oy };
        });
        away.forEach((id, k) => {
          (id === back?.id ? centreRef : seatRef).current?.measureInWindow((sx, sy, sw, sh) => {
            deskViews.current[id]?.measureInWindow((x, y, w) => {
              if (!awayRef.current.includes(id)) return;
              const t = new Animated.Value(0);
              setReturns((rs) => [
                ...rs,
                {
                  member: run.team[id],
                  // من تحت حافة اللوحة: لو طلع من نصها غطّى «0 من 8»
                  from: { x: sx + sw / 2 - ox, y: sy + sh + (id === back?.id ? 0 : 14) - oy },
                  to: { x: x + w / 2 - ox, y: y - oy + padTop + L.circle },
                  t,
                },
              ]);
              const fly = Animated.timing(t, { toValue: 1, delay: k * 160 + (id === back?.id && k > 0 ? AFTER_STARS : 0), duration: MOTION.comeBack, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER });
              running.push(fly);
              fly.start(({ finished }) => finished && arrive(id));
            });
          });
        });
      });
    }, COME_BACK_DELAY);
    // لو ما قدرنا نقيس، يوصل على أي حال
    const late = setTimeout(() => [...awayRef.current].forEach(arrive), COME_BACK_DELAY + MOTION.comeBack + 900 + (back && away.length > 1 ? AFTER_STARS : 0));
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

  // المحرك كمّل مستوى: خبره على اللوحة بعد آخر لمبة، ولما تكون يدك فاضية
  const [news, setNews] = useState(() => back !== null && engineOf({ ...run, lamps: run.lamps - back.lamps }).level < engineOf(run).level);
  const tellNews = news && pending === 0 && lift === null && notice === null;
  useEffect(() => {
    if (!tellNews) return;
    const t = setTimeout(() => {
      const { level } = engineOf(run);
      const [text, more] = engineNews(level);
      setNews(false);
      setNotice({ text, more, ms: NEWS_MS, engine: level });
      feel.engineUp();
    }, NEWS_DELAY);
    return () => clearTimeout(t);
  }, [run, tellNews]);

  // ----- السحب: موظف للدورة أو المركز، واللي في المركز لبرا، ومرشّح لمكتب فاضي -----
  const hover = useCallback((on: Over) => {
    if (overRef.current === on) return;
    overRef.current = on;
    setOver(on);
  }, []);

  const spend = (amount: number) => setSpent((s) => ({ id: (s?.id ?? 0) + 1, amount: -amount }));
  const onBoard = (x: number, y: number) => board.current !== null && rectAt([board.current], x, y, DROP_SLOP) !== null;
  /** اللوحة نصين وأنت شايل موظف: الدورة يمين، والمركز يسار. */
  const boardSide = (x: number, y: number): 'board' | 'centre' | null => {
    if (!board.current) return null;
    if (!centreOpen(run)) return onBoard(x, y) ? 'board' : null;
    const b = board.current;
    const w = (b.w - HALF_GAP) / 2;
    const half = rectAt([{ ...b, w, x: b.x + w + HALF_GAP }, { ...b, w }], x, y, DROP_SLOP);
    return half === null ? null : half === 0 ? 'board' : 'centre';
  };
  const onConsole = (x: number, y: number) => consoleSpot.current !== null && rectAt([consoleSpot.current], x, y, DROP_SLOP) !== null;
  /** المكتب الفاضي تحت الإصبع. */
  const deskAt = (x: number, y: number) => rectAt(spots.current, x, y, DROP_SLOP);

  const grab = (who: Member | Candidate | 'bag') => {
    pan.stopAnimation();
    pan.setValue({ x: 0, y: 0 });
    grabbed.current = who;
    hover(null);
    setNotice(null);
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
      if (grabbed.current !== null) hover(boardSide(x, y));
    },
    onDrop(member, x, y, moved) {
      if (grabbed.current !== member) return;
      release();
      const side = moved ? boardSide(x, y) : null;
      if (side) {
        const res = side === 'centre' ? sendToCentre(run, member.id) : train(run, member.id);
        if (res === 'ok') {
          pan.setValue({ x: 0, y: 0 });
          setLift(null);
          if (side === 'board') {
            feel.train();
            spend(RUN.TRAIN_COST);
          } else {
            feel.send();
            setSendHinting(false);
          }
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

  /** من المركز لبرا اللوحة = يرجع لمكتبه. على اللوحة نفسها يبقى: ما يروح للدورة بالغلط. */
  const recallDrag = {
    onGrab(view: HostInstance | null) {
      const who = run.team[run.researcher!];
      grab(who);
      measureBoard();
      view?.measureInWindow((x, y, w, h) => {
        if (grabbed.current !== who) return;
        setLift({ kind: 'researcher', person: who, x: x - root.current.x + w / 2, foot: y - root.current.y + h });
      });
    },
    onMove(dx: number, dy: number) {
      pan.setValue({ x: dx, y: dy });
    },
    onDrop(x: number, y: number, moved: boolean) {
      const who = grabbed.current;
      if (who === null || run.researcher === null || who !== run.team[run.researcher]) return;
      release();
      const inside = board.current === null || rectAt([board.current], x, y, 0) !== null;
      if (!moved || inside || !recall(run)) {
        goBack();
        return;
      }
      pan.setValue({ x: 0, y: 0 });
      setLift(null);
      feel.comeHome();
      const { hop } = animsOf(run.team.indexOf(who as Member));
      hop.setValue(0.82);
      Animated.spring(hop, { toValue: 1, speed: 18, bounciness: 16, useNativeDriver: USE_NATIVE_DRIVER }).start();
      refresh();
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
      shelfRef.current?.measureInWindow((x, y, w, h) => {
        shelfSpot.current = { x, y, w, h };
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
          if (run.parts === CONSOLE.PARTS.length) {
            feel.consoleDone();
            const room = shelfSpot.current ?? spot;
            const at = root.current;
            setHero({
              out: false,
              path: {
                small: shelf.cover,
                big: Math.min(HERO_MAX, Math.round(room.w * 0.42)),
                from: { x: spot.x + spot.w / 2 - at.x, y: spot.y + spot.h - at.y },
                to: { x: room.x + room.w / 2 - at.x, y: room.y + room.h / 2 - at.y },
              },
            });
          } else feel.part(run.parts);
          setNotice({ text: partDone(run.parts), more: PART_GIVES, ms: NEWS_MS });
          refresh();
          return;
        }
        feel.reject();
        setNotice({ text: shortText(goods.price - run.cash), more: partFor(goods.part), ms: NOTICE_MS });
      } else if (moved && goods && !goods.part && onBoard(x, y)) {
        const res = buyCentre(run);
        if (res === 'ok') {
          pan.setValue({ x: 0, y: 0 });
          setLift(null);
          spend(RESEARCH.PRICE);
          popBoard();
          feel.centre();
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
    setHero(null); // لافتة المقر تنزل نفس المكان: الجهاز يرجع للرف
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

  const lifted = lift?.kind === 'member' ? lift.person : null;
  /** دورة ولا مركز؟ اللوحة نصين من لحظة المسك، والرصيد ما ينزل إلا فوق نص الدورة. */
  const choice = lifted !== null && centreOpen(run);
  /** سبب الرفض ياخذ اللوحة كلها والموظف راجع لمكتبه. */
  const choosing = choice && notice === null;
  const canTrain = lifted !== null && checkTrain(run, lifted.id) === 'ok' && (!choice || over === 'board');
  const dimBoard = lifted !== null && !choice && !canTrain && notice === null;
  /** المرشّح اللي بيدك: اسمه وراتبه على اللوحة، والمصاريف الجديدة فوق. */
  const hiring = lift?.kind === 'candidate' ? lift.person : null;
  /** آخر مكتب وفيه تخصص ناقص: يبان من لحظة المسك لين الإفلات، وما يمنع شي. */
  const warn = hiring && lastDeskWarning(run, hiring);
  /** الحساب بعد اللعبة الجاية، على اللي بيدك لو أفلته (توظيف أو دورة). الخطر يبان قبل القرار مو بعده. */
  const bagging = lift?.kind === 'bag';
  /** المركز معروض للبيع (من 1987)، أو عندك. */
  const offered = centre === 'ok' || centre === 'poor';
  /** فوق نص من الاثنين (حتى لو ما يقبله، عشان راسه ما يغطي السبب)، أو فوق لوحة الدورة: يدخلها، والرسمة اللي تحت الإصبع تختفي. نفس الكيس على اللوحة. */
  const inside = lifted !== null && notice === null && (choice ? over !== null : over === 'board' && canTrain);
  const canBag = bagging && !!goods?.payable;
  const buying = bagging ? goods : null;
  const research = offered || run.centre;
  const researcher = run.researcher === null ? null : run.team[run.researcher];
  const engine = engineOf({ ...run, lamps: run.lamps - pending });
  /** اشتراه وما أرسل أحد لسه: «اسحب موظف» ينبض. */
  const invite = run.lamps === 0 && centreOpen(run);
  /** اللوحة نصين (دورة ومركز) لما ما بيدك شي وما فيه خبر، أو بيدك اللي في المركز: مكان مسكته ما ينشال. */
  const split = research && notice === null && (lift === null || lift.kind === 'researcher');
  /** المركز مشغول وسحبت للدورة آخر واحد من لونه. */
  const gap = lifted && !choice && canTrain && run.researcher !== null ? skillGap(run, lifted.id) : null;
  const ready = canTrain || canBag;
  const boardTarget = (canTrain && !choice) || (canBag && !goods?.part);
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
    if (gap && look.risk !== 'none') return gapText(gap); // الخطر ياخذ السطر الثاني
    if (canTrain && !choice) return `دورة ${money(RUN.TRAIN_COST)}`; // هو بيدك: السعر أهم من «اسحب»
    if (trainees.length && !lift) return 'في الدورة';
    return 'اسحب موظف هنا';
  };
  const boardHint = () => {
    if (notice) return notice.more;
    if (hiring) return salaryHint(hiring.name, salaryOf(hiring));
    if (buying?.part) return canBag ? PART_GIVES : shortText(buying.price - run.cash); // اسم القطعة في العنوان فوقه
    if (bagging) return canBag ? 'معه محرك يخلّص عنك مهمة' : `ناقصك ${RESEARCH.PRICE - run.cash} ألف`;
    if (gap) return gapText(gap);
    return trainees.length && !lift ? awayHint(trainees.map((m) => m.name)) : trainHint();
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

  // ----- أول إرسال للمركز: يد تسحب أقل واحد نجوم له زميل حاضر من لونه -----
  const [sendHinting, setSendHinting] = useState(showSendHint);
  const [sendPath, setSendPath] = useState<{ from: Point; to: Point; who: Member } | null>(null);
  const here = presentTeam(run);
  const spare = here.filter((m) => here.some((o) => o !== m && o.skill === m.skill)).reduce<Member | null>((a, m) => (a && a.stars <= m.stars ? a : m), null);
  const canSendHint = sendHinting && invite && spare !== null && !canHint && lift === null && notice === null;
  useEffect(() => {
    setSendPath(null);
    if (!canSendHint || !spare) return;
    const timer = setTimeout(() => {
      rootRef.current?.measureInWindow((ox, oy) => {
        deskSlots.current[spare.desk]?.measureInWindow((x, y, w) => {
          centreRef.current?.measureInWindow((cx, cy, cw, ch) => {
            onSendHint();
            // على حافة اللوحة من تحت: «اسحب موظف» فوق اليد وما يتغطى
            setSendPath({ who: spare, from: { x: x + w / 2 - ox, y: y + padTop + L.circle / 2 - oy }, to: { x: cx + cw / 2 - ox, y: cy + ch - oy } });
          });
        });
      });
    }, HINT_DELAY);
    return () => clearTimeout(timer);
  }, [canSendHint, spare, onSendHint, L.circle, padTop]);

  // ----- المركز (أو أول قطعة) انعرض والرصيد مرتاح: يد تسحب الكيس عليه، زيارة وحدة لكل واحد -----
  const [bagHinting] = useState(showBagHint);
  const [bagPath, setBagPath] = useState<{ from: Point; to: Point } | null>(null);
  const bagTo = goods?.part ? 'part' : 'centre';
  const canBagHint =
    !!goods?.payable && bagHinting[bagTo] && run.parts === 0 && !canHint && !canSendHint && lift === null && notice === null && run.cash - goods.price >= RESEARCH.SPARE_MONTHS * billOf(run);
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
    const view = deskSlots.current[run.team[0].desk]; // مكان المكتب مو الموظف: ممكن يكون غايب
    if (!view || !rootRef.current) onNext(null);
    else rootRef.current.measureInWindow((_, oy) => view.measureInWindow((__, y) => onNext(y - oy)));
  };

  const seat = L.tight ? 36 : trainees.length > 1 ? 46 : 56;
  /** اللوحة قصيرة، أو ضيقة (360): كلامها بالمقاس الصغير، وإلا يطلع من حدودها. */
  const cramped = L.tight || L.boardW < BOARD_ROOMY;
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
    >
      <Backdrop {...room} hq={opening && !opened ? run.hq - 1 : run.hq} />
      {opening && !opened && (
        <OpeningWalls t={opening.walls}>
          <Backdrop {...room} hq={run.hq} />
        </OpeningWalls>
      )}
      {lastGame && <Night />}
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

        <View ref={shelfRef} collapsable={false} style={styles.shelf}>
          <Shelf
            games={run.shelf}
            width={inner}
            layout={shelf}
            hq={run.hq}
            flyFrom={flyFrom}
            console={{
              parts: run.parts,
              label: consoleReady ? 'اصنعه!' : consoleLabel(run),
              payable: consoleReady || (!!goods?.part && goods.payable),
              target: canBag && !!goods?.part,
              over: over === 'console',
              hello: consoleReady || notice?.text === CONSOLE_GOAL,
              from: partFrom.current,
              moment: hero && (hero.out ? 'out' : 'asleep'),
              onView: (view) => {
                consoleRef.current = view;
              },
              onPress: consoleReady && !hero ? onMakeConsole : undefined,
            }}
          />
          {lastGame && !opening && <LastSign width={inner} room={shelf.height} leave={hero !== null} onLand={shakeAll} />}
          {eraBefore !== eraNow && !opening && !lastGame && <EraBanner from={eraBefore} era={eraNow} year={yearAt(run.month)} width={inner} room={shelf.height} short={consoleReady || !!goods?.part} leave={hero !== null} onLand={shakeAll} />}
          {opening && <MoveInSign hq={run.hq} before={opening.desks} after={desks.length} width={inner} room={shelf.height} leave={hero !== null} onLand={shakeAll} />}
        </View>

        <View style={[styles.wall, { height: L.board }, choosing && styles.wallUp]}>
          <Animated.View
            ref={boardRef}
            testID="training"
            accessibilityLabel={`لوحة التدريب: اسحب موظف هنا. السعر ${RUN.TRAIN_COST} ألف. ${trainHint()}`}
            style={[
              styles.board,
              L.tight && styles.boardTight,
              ((L.tight && bagging) || !!notice?.engine) && styles.boardSnug,
              { width: L.boardW, height: L.board, opacity: dimBoard ? 0.5 : 1, transform: [{ scale: boardPop }] },
              boardTarget && styles.boardReady,
              boardTarget && over === 'board' && styles.boardOver,
              (split || choosing) && styles.boardSplit,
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
                <View ref={centreRef} testID="centre-half" collapsable={false} style={styles.researchHalf}>
                  {offered ? (
                    <CentreHalf price={RESEARCH.PRICE} tight={L.tight} />
                  ) : researcher ? (
                    <ResearcherHalf person={researcher} lamps={lampsToBring(run)} gap={skillGap(run, researcher.id)} tight={L.tight} lifted={lift?.kind === 'researcher'} {...recallDrag} />
                  ) : (
                    <ResearchHalf
                      level={engine.level}
                      have={engine.have}
                      need={engine.need}
                      tight={L.tight}
                      invite={invite}
                      onMachine={(view) => {
                        machineRef.current = view;
                      }}
                    />
                  )}
                </View>
              </>
            ) : choosing && lifted ? (
              <SendOrTrain
                who={lifted}
                cost={RUN.TRAIN_COST}
                lamps={lampsToBring(run)}
                gap={skillGap(run, lifted.id)}
                over={over === 'board' ? 'train' : over === 'centre' ? 'centre' : null}
                noTrain={REFUSAL[checkTrain(run, lifted.id)]}
                noSend={REFUSAL[checkSend(run, lifted.id)]}
                height={L.board}
                circle={L.circle}
                tight={L.tight}
              />
            ) : (
              <>
            <View style={styles.boardText}>
              <Text testID={warn ? 'last-desk' : undefined} style={[styles.boardTitle, cramped && styles.boardTitleSmall, !!newsMore && styles.boardNews, L.tight && !!newsMore && styles.boardNewsSmall, hero && styles.boardHero, (buying?.part || lifted || (hiring && W < 390)) && !L.tight && styles.boardPart, warn && styles.boardWarn, warn && L.tight && styles.boardWarnSmall]} numberOfLines={warn ? 2 : hiring ? 1 : undefined}>
                {boardTitle()}
              </Text>
              {/* وأنت شايل موظف للدورة، الخطر ياخذ مكان الشرح */}
              {(notice === null || !!newsMore) && !(ready && look.risk !== 'none') && !(warn && look.risk !== 'none') && (
                <Text style={[styles.boardHint, cramped && styles.boardHintSmall]}>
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
            {notice?.engine && <MachineArrives level={notice.engine} size={L.tight || W < 370 ? 28 : W < 390 ? 34 : 46} />}
            {/* آخر مكتب: التخصص الناقص نفسه اللي على المكتب، عشان الكلام والمكان ينربطون */}
            {warn && <TaskSquare skill={warn.skill} size={L.tight ? 30 : 36} />}
            <View ref={seatRef} style={[styles.seats, !showSeats && styles.hidden, warn && styles.gone]}>
              {(canTrain ? [] : trainees).map((m, k) => (
                <View key={m.id} style={k > 0 && overlap(seat * 0.35)}>
                  <Avatar skill={m.skill} size={seat} />
                </View>
              ))}
              {inside && lifted && <Figure name={lifted.name} skill={lifted.skill} size={L.tight ? 36 : 60} />}
              {freeSeat && !inside && (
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
            {showSeats && freeSeat && !(canTrain && !choice && !(gap && look.risk !== 'none')) && (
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
                    ) : whereIs(run, m) !== 'here' ? (
                      <AwayDesk person={m} where={whereIs(run, m)} width={L.deskW} compact={compact} inside={L.circle} />
                    ) : (
                      <DraggableDesk
                        member={m}
                        width={L.deskW}
                        compact={compact}
                        circle={L.circle}
                        empty={(lift?.kind === 'member' && lift.person.id === m.id) || away.includes(m.id)}
                        bubble={!bubbles.includes(m.id) || lift ? null : desk === row[0].desk ? 'first' : desk === row[row.length - 1].desk ? 'last' : 'middle'}
                        said={shortSaid(m.id === back?.id ? broughtText(m.name, back.lamps) : isFemale(m.name) ? 'رجعت بنجمة' : 'رجع بنجمة', row.filter((d) => d.item && bubbles.includes(d.item.id)).length > 1)}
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
        <View key={run.hq} style={[styles.next, (bigger || consoleReady) && styles.nextRow]}>
          {consoleReady ? (
            <>
              <BigButton
                testID="make-console"
                label="اصنع جهازك"
                onPress={onMakeConsole}
                width={inner - BUTTON_GAP - GAME_W - (bigger ? BUTTON_GAP + expandW : 0)}
                icon={!bigger && <ConsoleArt parts={run.parts} size={32} />}
              />
              <GameButton icon={run.wanted && <WantedIcon genre={run.wanted} />} width={GAME_W} look={look} onPress={next} />
            </>
          ) : (
            <BigButton
              testID="next-project"
              label={lastGame ? 'لعبتك الأخيرة' : 'لعبة جديدة'}
              onPress={next}
              width={bigger ? inner - BUTTON_GAP - expandW : undefined}
              look={look}
              icon={run.wanted && <WantedIcon genre={run.wanted} />}
              more={run.wanted ? `الجمهور يبي ${GENRE_NAME[run.wanted]}` : undefined}
              hold={opening ? OPENING_HOLD_MS : undefined}
            />
          )}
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

      {/* إحداثيات يسار/فوق ثابتة: الراجع لمكتبه ولمباته، والموظف تحت إصبعك */}
      <View style={[StyleSheet.absoluteFill, styles.overlay]}>
        {returns.map(({ member, from, to, t }) => (
          <Animated.View
            key={member.id}
            style={{
              position: 'absolute',
              left: to.x - L.circle / 2,
              top: figureTop(to.y),
              opacity: t.interpolate({ inputRange: [0, 0.03, 1], outputRange: [0, 1, 1] }), // ينتظر دوره وما يغطي كلام النص
              transform: [
                { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [from.x - to.x, 0] }) },
                {
                  translateY: t.interpolate({
                    inputRange: [0, 0.35, 1],
                    outputRange: [from.y - figureTop(to.y) - figureHeight(L.circle) / 2, from.y - figureTop(to.y) - figureHeight(L.circle) / 2, 0],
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
        {lampFlights.map(({ k, from, to, t }) => (
          <Animated.View
            key={`lamp-${k}`}
            testID="lamp"
            style={{
              position: 'absolute',
              left: to.x - LAMP / 2,
              top: to.y - LAMP / 2,
              opacity: t.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 1, 1] }),
              transform: [
                { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [from.x - to.x, 0], easing: Easing.out(Easing.cubic) }) },
                // تمشي تحت اللوحة وبعدها تطلع للمحرك: ما تمر على الكلام
                { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [from.y - to.y, 0], easing: Easing.in(Easing.cubic) }) },
              ],
            }}
          >
            <LampDisc size={LAMP} />
          </Animated.View>
        ))}
        {sendPath && canSendHint && (
          <DragHint from={sendPath.from} to={sendPath.to} w={HINT_FIGURE} h={figureHeight(HINT_FIGURE)} ghost={<Figure name={sendPath.who.name} skill={sendPath.who.skill} size={HINT_FIGURE} />} />
        )}
        {hint && canHint && (
          <DragHint from={hint.from} to={hint.to} w={HINT_FIGURE} h={figureHeight(HINT_FIGURE)} ghost={<Figure name={hint.who.name} skill={hint.who.skill} size={HINT_FIGURE} />} />
        )}
        {bagPath && canBagHint && <DragHint from={bagPath.from} to={bagPath.to} w={HINT_BAG} h={HINT_BAG} ghost={<Bag price={goods?.price} size={HINT_BAG} />} />}
        {hero && <ConsoleHero path={hero.path} onOut={() => setHero((h) => h && { ...h, out: true })} onBack={() => {
          feel.dock();
          setHero(null);
        }} />}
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
              opacity: inside ? 0 : 1,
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
  // لافتة النص تطلع فوق الرف
  wallUp: { zIndex: 3 },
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
  // أخضر غامق: الدورة غرفة والمركز (حبر) غرفة، ينعرفون قبل ما تقرا. ومو أخضر الأزرار
  trainHalf: { width: '40%', alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: 12, borderWidth: LINE, borderColor: COLORS.ink, backgroundColor: SHOP.shutterLine, boxShadow: hardShadow(4, SHOP.shade) },
  researchHalf: { flex: 1 },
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
  // «جهازك جاهز!»
  boardHero: { fontSize: 25, lineHeight: 34 },
  // «يد التحكم لجهازك» جنب رسمتها: سطر واحد
  boardPart: { fontSize: 16, lineHeight: 23 },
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
