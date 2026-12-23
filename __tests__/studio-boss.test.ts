/** لاعب مثل المدير: أول 4 ألعاب بيد بطيئة ثم وسط (مضبوط على جولته في 3أ). للقياس: رصيده شهر بشهر، وكم شهر عنده شي يقدر يشتريه. */
import { HQS, RESEARCH, RUN } from '../src/data/balance';
import { balancedGenre, fullManager, learnerHand, playRun, runHitRate, timelyResearch } from '../src/engine/bots';
import { checkTrain, hitsOf, incomeOf, yearAt, type Run } from '../src/engine/run';
import { mean, pct } from './managers';
import { range } from './play';

/** أغلى شي مفتوح في هذا التاريخ وما اشتراه: المحل، ثم المركز، ثم الدور. null = ما بقى شي كبير. */
function nextBig(run: Pick<Run, 'hq' | 'centre'>, year: number): number | null {
  const open = [HQS[run.hq + 1] && year >= HQS[run.hq + 1].opens ? HQS[run.hq + 1].price : 0, !run.centre && year >= RESEARCH.OPENS ? RESEARCH.PRICE : 0].filter(Boolean);
  return open.length ? Math.min(...open) : null;
}

test('بوت المدير: يكمّل بدون إفلاس، ورصيده وش يقدر يشتري', () => {
  const cash: Record<number, number[]> = {};
  const months = { all: 0, big: 0, train: 0, nothing: 0 };
  const runs = range(1, 200).map((seed) => {
    let from = 0;
    let after: Pick<Run, 'hq' | 'centre' | 'cash' | 'shelf'> & { canTrain: boolean } = { hq: 0, centre: false, cash: RUN.START_CASH, shelf: [], canTrain: false };
    const run = playRun(seed, balancedGenre, {
      hand: learnerHand,
      research: timelyResearch,
      onSettle: (r) => {
        for (let m = from; m < r.month; m++) {
          const year = yearAt(m);
          const now = after.cash + incomeOf(after.shelf, from, m);
          (cash[year] ??= []).push(now);
          months.all++;
          const big = nextBig(after, year);
          if (big !== null && now >= big) months.big++;
          else if (after.canTrain && now >= RUN.TRAIN_COST) months.train++;
          else if (big === null && !after.canTrain) months.nothing++;
        }
        from = r.month;
      },
      manager: (r, rng) => {
        fullManager()(r, rng);
        after = { hq: r.hq, centre: r.centre, cash: r.cash, shelf: r.shelf.slice(), canTrain: r.team.some((m) => checkTrain(r, m.id) === 'ok') };
      },
    });
    return run;
  });
  const share = (n: number) => pct(n / months.all);
  console.log(
    `بوت المدير: ${mean(runs.map((r) => r.jobs)).toFixed(1)} شغلة، منها قبل 1993 ${mean(runs.map((r) => r.shelf.filter((g) => g.year < 1993).length)).toFixed(1)} لعبة، ` +
      `وضربات ${mean(runs.map(hitsOf)).toFixed(1)} من ${mean(runs.map((r) => r.shelf.length)).toFixed(1)} (أول 4 ألعاب ${pct(mean(runs.flatMap((r) => r.shelf.slice(0, 4).map((g) => Number(g.hit)))))}، من 2001 ${pct(runHitRate(runs, 2001))})\n` +
      `رصيده في متوسط كل سنة: ${Object.entries(cash).map(([y, xs]) => `${y}: ${mean(xs).toFixed(0)}`).join('، ')}. النهاية ${mean(runs.map((r) => r.cash)).toFixed(0)}\n` +
      `من شهور الجولة: يقدر يشتري شي كبير وما اشتراه ${share(months.big)}، ويقدر يدرّب بس ${share(months.train)}، وما بقى شي ينشرى ${share(months.nothing)}`,
  );
  expect(runs.filter((r) => r.outcome === 'bankrupt').length / runs.length).toBeLessThanOrEqual(0.1);
});
