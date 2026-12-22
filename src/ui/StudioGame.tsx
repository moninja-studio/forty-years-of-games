import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { chooseGenre, createRun, eraOf, eraSkills, nextProject, seatsOf, settle, yearOf, type Run, type Seat } from '../engine/run';
import { ChooseScreen, type Pick } from './ChooseScreen';
import { feel } from './feel';
import { MakeScreen } from './MakeScreen';
import { MuteButton } from './MuteButton';
import { OverScreen } from './OverScreen';
import { ReviewScreen } from './ReviewScreen';
import { ProjectRunner } from './runner';
import { ShopScreen } from './ShopScreen';
import type { Rect } from './stage';
import { COLORS } from './theme';

/** وقفة قصيرة بعد آخر مهمة أو آخر ثانية قبل التقييم. */
const OVER_PAUSE_MS = 700;

/** مشروع شغّال على الشاشة: من لمسة الغلاف لين الخروج من التقييم. */
interface Making {
  runner: ProjectRunner;
  seats: (Seat | null)[];
  pick: Pick;
  /** ترتيب وصول المهام للشريط. */
  order: number[];
}

type Screen = 'choose' | 'make' | 'review' | 'shop' | 'over';

/** الجولة: اختيار ← صناعة ← تقييم وحساب ← الدكّان ← اختيار ... ← النهاية. المنطق كله في run.ts. */
export function StudioGame() {
  const firstSeed = useRef((Date.now() % 2147483647) | 0).current;
  const [run, setRun] = useState<Run>(() => createRun(firstSeed));
  const [screen, setScreen] = useState<Screen>('choose');
  const [making, setMaking] = useState<Making | null>(null);
  const [flyFrom, setFlyFrom] = useState<Rect | null>(null);
  /** حافة المكاتب في الدكّان: منها تنزل لمكانها في الاختيار. */
  const [desksFrom, setDesksFrom] = useState<number | null>(null);
  const hintNeeded = useRef(true); // اليد المتحركة في أول لعبة بس
  const hireHintNeeded = useRef(true); // ومثلها لين أول توظيف

  // الارتفاع الفعلي للشاشة: على الجوالات اللي فيها نوتش أقصر من ارتفاع النافذة
  const windowH = useWindowDimensions().height;
  const [measuredH, setMeasuredH] = useState<number | null>(null);
  const screenH = measuredH ?? windowH;

  const onPick = useCallback(
    (pick: Pick) => {
      const seats = seatsOf(run);
      if (chooseGenre(run, pick.genre) !== 'ok') return;
      setMaking({ runner: new ProjectRunner(run.current!.project), seats, pick, order: [] });
      setScreen('make');
    },
    [run],
  );

  const onFirstAssign = useCallback(() => {
    hintNeeded.current = false;
  }, []);

  const onFirstHire = useCallback(() => {
    hireHintNeeded.current = false;
  }, []);

  // الموسيقى تتبع الشاشة. من العصر اللي دخله الصوت (1993)، وقبله مؤثرات بس
  useEffect(() => {
    feel.scene({ screen, music: eraSkills(eraOf(run.index)).includes('sound'), first: run.index === 0 });
  }, [screen, run, run.index]);

  const [finished, setFinished] = useState<Making | null>(null);
  const onOver = useCallback(() => setFinished(making), [making]);
  useEffect(() => {
    if (!finished) return;
    const t = setTimeout(() => {
      settle(run);
      setFinished(null);
      setScreen('review');
    }, OVER_PAUSE_MS);
    return () => clearTimeout(t);
  }, [finished, run]);

  const leaveReview = useCallback(
    (cover: Rect | null) => {
      setFlyFrom(cover);
      setMaking(null);
      setScreen(run.outcome ? 'over' : 'shop');
    },
    [run],
  );

  const onNextProject = useCallback(
    (desksTop: number | null) => {
      if (!nextProject(run)) return;
      setDesksFrom(desksTop);
      setScreen('choose');
    },
    [run],
  );

  const onNewRun = useCallback(() => {
    setRun((r) => createRun(r.seed + 1));
    setDesksFrom(null);
    setScreen('choose');
  }, []);

  return (
    <View style={[styles.root, WEB_NO_GESTURES]} onLayout={(e) => setMeasuredH(Math.round(e.nativeEvent.layout.height))}>
      {screen === 'choose' && (
        <ChooseScreen key={`${run.seed}-${run.index}`} run={run} screenH={screenH} desksFrom={desksFrom} onPick={onPick} />
      )}
      {/*
        شاشة الصناعة تبقى تحت التقييم ما تنشال: لو إصبع اللاعب كان على الشاشة لحظة
        النهاية، المتصفح يرسل «رفع الإصبع» للعنصر اللي لمسه، ولو انشال العنصر تضيع
        الرفعة وأول لمسة على ورقة ناقد ما تنحسب.
      */}
      {making && (
        <MakeScreen
          runner={making.runner}
          hq={run.hq}
          seats={making.seats}
          screenH={screenH}
          year={yearOf(run.index)}
          pick={making.pick}
          order={making.order}
          showHint={hintNeeded.current}
          onFirstAssign={onFirstAssign}
          onOver={onOver}
        />
      )}
      {making && screen === 'review' && (
        <View style={StyleSheet.absoluteFill}>
          <ReviewScreen
            project={making.runner.project}
            genre={run.current!.genre}
            name={run.current!.name}
            year={yearOf(run.index)}
            hq={run.hq}
            seats={making.seats}
            screenH={screenH}
            done={making.order.map((id) => making.runner.project.tasks[id])}
            settlement={run.settlement!}
            last={run.outcome !== null}
            onNext={leaveReview}
          />
        </View>
      )}
      {screen === 'shop' && <ShopScreen run={run} screenH={screenH} flyFrom={flyFrom} showHint={hireHintNeeded.current} onFirstHire={onFirstHire} onNext={onNextProject} />}
      {screen === 'over' && <OverScreen run={run} screenH={screenH} flyFrom={flyFrom} onNewRun={onNewRun} />}
      {(screen === 'choose' || screen === 'shop') && <MuteButton />}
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
