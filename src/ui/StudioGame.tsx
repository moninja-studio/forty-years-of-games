import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions, type ViewStyle } from 'react-native';
import type { Loaded } from '../engine/save';
import { STUDIO } from '../data/balance';
import { chooseGenre, createRun, engineOf, eraAt, eraOfYear, nextGame, seatsOf, settle, startConsole, yearAt, yearsOf, type Run, type Seat } from '../engine/run';
import { ChooseScreen, type Pick } from './ChooseScreen';
import { feel } from './feel';
import { bestStore, runStore } from './keep';
import { MakeScreen } from './MakeScreen';
import { MuteButton } from './MuteButton';
import { OverScreen } from './OverScreen';
import { ReviewScreen } from './ReviewScreen';
import { ProjectRunner } from './runner';
import { ShopScreen } from './ShopScreen';
import { StartScreen } from './StartScreen';
import type { Rect } from './stage';
import { isSideways, TurnPhone } from './TurnPhone';
import { COLORS } from './theme';

/** وقفة قصيرة بعد آخر مهمة أو آخر ثانية قبل التقييم. */
const OVER_PAUSE_MS = 700;

/** شغلة على الشاشة: من لمسة الغلاف لين الخروج من حسابها. */
interface Making {
  runner: ProjectRunner;
  seats: (Seat | null)[];
  /** سنة بدايتها: منها شكل العصر. */
  year: number;
  /** null = جهازك. */
  pick: Pick | null;
  /** ترتيب وصول المهام للشريط. */
  order: number[];
  /** شحنات المحرك أول اللعبة. */
  engine: number;
  /** أول لعبة والقديمة تبيع. */
  lesson: boolean;
  /** لعبته الأخيرة: يضرب أو يفلس. */
  final: boolean;
}

type Screen = 'start' | 'choose' | 'make' | 'review' | 'shop' | 'over';

const disk = () => (globalThis as { localStorage?: globalThis.Storage }).localStorage;
const store = runStore(disk);
const best = bestStore(disk);
const UNSAVED = 'جولتك ما تنحفظ هنا. لا تقفل الصفحة';
const UPDATED = 'اللعبة تحدّثت، فبدينا جولة جديدة';

/**
 * من وين نبدأ: اللي خلّص جولته يرجع لنهايته على طول، واللي ما صنع شي لسه يكمّل اختياره بدون سؤال،
 * والباقي يسأله «كمّل / جولة جديدة». ومحفوظ ما ينقرا = جولة جديدة.
 */
function openGame(loaded: Loaded): { run: Run; screen: Screen; updated: boolean } {
  if (typeof loaded === 'string') return { run: createRun((Date.now() % 2147483647) | 0), screen: 'choose', updated: loaded === 'outdated' };
  const { run } = loaded;
  const untouched = run.phase === 'choose' && run.jobs === 0;
  return { run, screen: run.phase === 'over' ? 'over' : untouched ? 'choose' : 'start', updated: false };
}

/** الجولة: اختيار ← صناعة ← تقييم وحساب ← الدكّان ← اختيار ... ← النهاية. المنطق كله في run.ts. */
export function StudioGame() {
  const [opened] = useState(() => openGame(store.load()));
  const [run, setRun] = useState<Run>(opened.run);
  const [screen, setScreen] = useState<Screen>(opened.screen);
  /** خبر الحفظ في الاختيار الحالي. */
  const [note, setNote] = useState<string | null>(opened.updated ? UPDATED : null);
  const trouble = useRef<'none' | 'new' | 'told'>('none');
  const [making, setMaking] = useState<Making | null>(null);
  /** أحسن رقم قبل هذي الجولة: «رقم جديد!» يقارن به. */
  const [record, setRecord] = useState(() => (opened.screen === 'over' ? best.before() : best.load()));
  const [flyFrom, setFlyFrom] = useState<Rect | null>(null);
  /** حافة المكاتب في الدكّان: منها تنزل لمكانها في الاختيار. */
  const [desksFrom, setDesksFrom] = useState<number | null>(null);
  const hintNeeded = useRef(run.jobs === 0); // اليد المتحركة في أول لعبة بس
  const hireHintNeeded = useRef(run.team.length === STUDIO.START_TEAM.length); // ومثلها لين أول توظيف

  const engineHintNeeded = useRef(engineOf(run).level <= 1); // لين أول مهمة على المحرك
  /** اليد المتحركة تسحب الكيس مرة للمركز، ومرة لأول قطعة من الجهاز. */
  const bagHintNeeded = useRef({ centre: !run.centre, part: run.parts === 0 });
  const sendHintNeeded = useRef(run.lamps === 0 && run.researcher === null); // تسحب موظف للمركز، مرة وحدة بعد ما يشتريه

  // الارتفاع الفعلي للشاشة: على الجوالات اللي فيها نوتش أقصر من ارتفاع النافذة
  const { width: windowW, height: windowH } = useWindowDimensions();
  /** جوال بالعرض في المتصفح: «لفّ جوالك»، والساعة واقفة لين يرجع. */
  const sideways = isSideways(windowW, windowH);
  useEffect(() => {
    if (making) making.runner.held = sideways;
  }, [making, sideways]);
  const [measuredH, setMeasuredH] = useState<number | null>(null);
  const screenH = measuredH ?? windowH;

  /**
   * الحفظ وقت الفعل نفسه، مو وقت الإقفال: الرجوع والتحديث وتبديل التطبيق ما يعطون خبر مضمون.
   * ما ينحفظ شي وقت الصناعة، فاللي قفل وسطها يرجع لاختيارها.
   */
  const keep = useCallback((r: Run) => {
    if (!store.save(r) && trouble.current === 'none') trouble.current = 'new';
  }, []);
  /** التخزين ما اشتغل: نقولها مرة وحدة، في أول اختيار بعدها. */
  const tell = useCallback(() => {
    const fresh = trouble.current === 'new';
    if (fresh) trouble.current = 'told';
    setNote(fresh ? UNSAVED : null);
  }, []);
  const onShopChange = useCallback(() => keep(run), [keep, run]);
  // جولة جديدة من البداية تنحفظ على طول، فالتخزين الخربان ينعرف قبل أول لعبة
  useEffect(() => {
    if (opened.screen !== 'choose') return;
    keep(opened.run);
    if (trouble.current === 'new') tell();
  }, [keep, opened, tell]);

  const open = useCallback((r: Run, pick: Pick | null, seats: (Seat | null)[]) => {
    const { project } = r.current!;
    setMaking({ runner: new ProjectRunner(project), seats, year: yearAt(r.month), pick, order: [], engine: project.charges, lesson: r.shelf.length === 1, final: r.chance === 'now' });
    setScreen('make');
  }, []);

  const onPick = useCallback(
    (pick: Pick) => {
      const seats = seatsOf(run);
      if (chooseGenre(run, pick.genre, pick.size) !== 'ok') return;
      open(run, pick, seats);
    },
    [open, run],
  );

  const onMakeConsole = useCallback(() => {
    const seats = seatsOf(run);
    if (startConsole(run)) open(run, null, seats);
  }, [open, run]);

  const onFirstAssign = useCallback(() => {
    hintNeeded.current = false;
  }, []);

  const onFirstEngine = useCallback(() => {
    engineHintNeeded.current = false;
  }, []);

  const onBagHint = useCallback((to: 'centre' | 'part') => {
    bagHintNeeded.current = { ...bagHintNeeded.current, [to]: false };
  }, []);

  const onSendHint = useCallback(() => {
    sendHintNeeded.current = false;
  }, []);

  const onFirstHire = useCallback(() => {
    hireHintNeeded.current = false;
  }, []);

  // الموسيقى تتبع الشاشة والعصر: أول أغنية من 1993، وقبلها مؤثرات بس
  useEffect(() => {
    // في الدكّان: أغنية الشغلة اللي خلصت، والجديدة تدخل مع لافتة عصرها
    const era = making ? eraOfYear(making.year) : eraAt(run.month - (run.settlement?.months ?? 0));
    feel.scene({ screen: screen === 'start' ? 'choose' : screen, era: era.id, first: run.jobs === 0, final: making ? making.final : run.chance === 'now' });
  }, [screen, run, making]);

  const [finished, setFinished] = useState<Making | null>(null);
  const onOver = useCallback(() => setFinished(making), [making]);
  useEffect(() => {
    if (!finished) return;
    const t = setTimeout(() => {
      settle(run);
      if (run.outcome) setRecord(best.beat(yearsOf(run)));
      keep(run);
      setFinished(null);
      setScreen('review');
    }, OVER_PAUSE_MS);
    return () => clearTimeout(t);
  }, [finished, keep, run]);

  const leaveReview = useCallback(
    (cover: Rect | null) => {
      setFlyFrom(cover);
      setMaking(null);
      setScreen(run.outcome ? 'over' : 'shop');
    },
    [run],
  );

  const onNextGame = useCallback(
    (desksTop: number | null) => {
      if (!nextGame(run)) return;
      keep(run);
      tell();
      setDesksFrom(desksTop);
      setScreen('choose');
    },
    [keep, run, tell],
  );

  const onNewRun = useCallback(() => {
    // اللي ترك جولته وهو ما أفلس، سنينه تنحسب في رقمه
    if (!run.outcome) best.beat(yearsOf(run));
    const next = createRun(run.seed + 1);
    keep(next);
    tell();
    setRun(next);
    setFlyFrom(null);
    setDesksFrom(null);
    setScreen('choose');
  }, [keep, run, tell]);

  const onContinue = useCallback(() => setScreen(run.phase === 'shop' ? 'shop' : 'choose'), [run]);

  return (
    <View style={[styles.root, WEB_NO_GESTURES]} onLayout={(e) => setMeasuredH(Math.round(e.nativeEvent.layout.height))}>
      {screen === 'start' && <StartScreen run={run} screenH={screenH} onContinue={onContinue} onNewRun={onNewRun} />}
      {screen === 'choose' && (
        <ChooseScreen key={`${run.seed}-${run.jobs}`} run={run} screenH={screenH} desksFrom={desksFrom} note={note} onPick={onPick} />
      )}
      {/*
        شاشة الصناعة تبقى تحت التقييم ما تنشال: لو إصبع اللاعب كان على الشاشة لحظة
        النهاية، المتصفح يرسل «رفع الإصبع» للعنصر اللي لمسه، ولو انشال العنصر تضيع
        الرفعة وأول لمسة على ورقة ناقد ما تنحسب.
      */}
      {making && (
        <MakeScreen
          runner={making.runner}
          run={run}
          seats={making.seats}
          screenH={screenH}
          pick={making.pick}
          order={making.order}
          showHint={hintNeeded.current}
          onFirstAssign={onFirstAssign}
          lesson={making.lesson}
          engine={making.engine}
          showEngineHint={engineHintNeeded.current}
          onFirstEngine={onFirstEngine}
          onOver={onOver}
        />
      )}
      {making && screen === 'review' && (
        <View style={StyleSheet.absoluteFill}>
          <ReviewScreen
            project={making.runner.project}
            current={run.current!}
            year={making.year}
            month={run.month}
            hq={run.hq}
            seats={making.seats}
            screenH={screenH}
            done={making.order.map((id) => making.runner.project.tasks[id])}
            settlement={run.settlement!}
            last={run.outcome !== null}
            final={making.final}
            teach={run.shelf.slice(0, -1).every((g) => !g.hit)}
            onNext={leaveReview}
          />
        </View>
      )}
      {screen === 'shop' && (
        <ShopScreen
          run={run}
          screenH={screenH}
          flyFrom={flyFrom}
          showHint={hireHintNeeded.current}
          onFirstHire={onFirstHire}
          showBagHint={bagHintNeeded.current}
          onBagHint={onBagHint}
          showSendHint={sendHintNeeded.current}
          onSendHint={onSendHint}
          onChange={onShopChange}
          onNext={onNextGame}
          onMakeConsole={onMakeConsole}
        />
      )}
      {screen === 'over' && <OverScreen run={run} screenH={screenH} flyFrom={flyFrom} record={record} onNewRun={onNewRun} />}
      {(screen === 'start' || screen === 'choose' || screen === 'shop') && <MuteButton />}
      {sideways && <TurnPhone />}
    </View>
  );
}

/** على الويب: لا تمرير ولا تكبير ولا تحديد نص وقت السحب. */
const WEB_NO_GESTURES = (Platform.OS === 'web'
  ? { touchAction: 'none', userSelect: 'none', cursor: 'default' }
  : {}) as unknown as ViewStyle;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg, direction: 'rtl', overflow: 'hidden' },
});
