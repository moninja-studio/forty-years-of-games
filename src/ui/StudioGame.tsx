import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import { MakeScreen } from './MakeScreen';
import { ReviewScreen } from './ReviewScreen';
import { ProjectRunner } from './runner';
import { COLORS } from './theme';

/** وقفة قصيرة بعد آخر مهمة أو آخر ثانية قبل التقييم. */
const OVER_PAUSE_MS = 700;

interface Game {
  n: number;
  runner: ProjectRunner;
  order: number[];
}

function newGame(n: number, seed: number): Game {
  return { n, runner: new ProjectRunner(seed), order: [] };
}

/** المرحلة 1: مشروع واحد ← التقييم ← «مرة ثانية». */
export function StudioGame() {
  const firstSeed = useRef((Date.now() % 2147483647) | 0).current;
  const [game, setGame] = useState(() => newGame(1, firstSeed));
  const [phase, setPhase] = useState<'make' | 'review'>('make');
  const hintNeeded = useRef(true); // اليد المتحركة في أول لعبة بس

  const onFirstAssign = useCallback(() => {
    hintNeeded.current = false;
  }, []);

  const [overAt, setOverAt] = useState<number | null>(null);
  const onOver = useCallback(() => setOverAt(game.n), [game.n]);
  useEffect(() => {
    if (overAt !== game.n) return;
    const t = setTimeout(() => setPhase('review'), OVER_PAUSE_MS);
    return () => clearTimeout(t);
  }, [overAt, game.n]);

  const again = useCallback(() => {
    setGame((g) => newGame(g.n + 1, firstSeed + g.n));
    setPhase('make');
  }, [firstSeed]);

  return (
    <View style={[styles.root, WEB_NO_GESTURES]}>
      {/*
        شاشة الصناعة تبقى تحت التقييم ما تنشال: لو إصبع اللاعب كان على الشاشة لحظة
        النهاية، المتصفح يرسل «رفع الإصبع» للعنصر اللي لمسه، ولو انشال العنصر تضيع
        الرفعة وأول لمسة على ورقة ناقد ما تنحسب.
      */}
      <MakeScreen
        key={game.n}
        runner={game.runner}
        order={game.order}
        showHint={hintNeeded.current}
        onFirstAssign={onFirstAssign}
        onOver={onOver}
      />
      {phase === 'review' && (
        <View style={StyleSheet.absoluteFill}>
          <ReviewScreen
            key={game.n}
            project={game.runner.project}
            done={game.order.map((id) => game.runner.project.tasks[id])}
            onAgain={again}
          />
        </View>
      )}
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
