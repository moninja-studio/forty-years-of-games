/** معيار الفريق 2 على بذور المعيار، والادخار مقابل التدريب. */
import { bestGenre, goodManager, playRun, runHitRate } from '../src/engine/bots';
import { train } from '../src/engine/run';
import { checkManagers, HANDS, pct, PROJECTS, range } from './managers';

const SEEDS = range(1, 200);

checkManagers('بذور المعيار 1–200', SEEDS, HANDS);

test('التدريب بدل الادخار يضيّع المحل: اللي يدرّب من أول دكّان ضرباته أقل من اللي يدّخر', () => {
  const manage = goodManager();
  const save = SEEDS.map((s) => playRun(s, bestGenre, { manager: manage, projects: PROJECTS }));
  const early = SEEDS.map((s) => playRun(s, bestGenre, { manager: (run, rng) => (run.index === 0 ? train(run, 2) : manage(run, rng)), projects: PROJECTS }));
  const [a, b] = [runHitRate(save), runHitRate(early)];
  console.log(`ادّخر للمحل أول: ضربات ${pct(a)}. درّب الرسّام بعد أول لعبة: ${pct(b)}`);
  expect(a).toBeGreaterThan(b);
}, 30000);
