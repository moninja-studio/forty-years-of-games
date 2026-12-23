/** لاعب مثل المدير: أول 4 ألعاب بيد بطيئة ثم وسط (مضبوط على جولته في 3أ). للقياس: رصيده شهر بشهر، وكم شهر عنده شي يقدر يشتريه. */
import { CONSOLE, HQS, RESEARCH, RUN, TAIL } from '../src/data/balance';
import { balancedGenre, eyeGenre, fullManager, learnerHand, playRun, runHitRate, timelyResearch, type GenrePolicy, type HandSpeed } from '../src/engine/bots';
import { wantedSales } from '../src/engine/project';
import { checkTrain, engineOf, hitsOf, incomeOf, monthAt, yearAt, type Run } from '../src/engine/run';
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

/** معايير «الموظف في المركز» 5 و6، ومعايير قطع الجهاز 1 إلى 5. «مثل المدير» يختار غلافه بالعين (GDD «كيف نقيس أصدق»). */
describe.each([['بذور المعيار 1–200', range(1, 200)], ['بذور ثانية 30001–30200', range(30001, 30200)]] as const)('المحرك والجهاز على %s', (title, seeds) => {
  const never = Infinity;
  interface Dates { parts: number[]; engine: number[]; floor: number }
  /** متى ركّب كل قطعة، ومتى كبر المحرك، وكم رجّعت القطع من ثمنها. */
  const measure = (hand: HandSpeed | ((run: Run) => HandSpeed), genre: GenrePolicy) =>
    seeds.map((seed) => {
      const at: Dates = { parts: Array(4).fill(never), engine: Array(4).fill(never), floor: never };
      let extra = 0;
      const see = (r: Run) => {
        for (let k = 0; k < r.parts; k++) at.parts[k] = Math.min(at.parts[k], r.month);
        for (let k = 1; k <= engineOf(r).level; k++) at.engine[k] = Math.min(at.engine[k], r.month);
        if (r.hq > 1) at.floor = Math.min(at.floor, r.month);
      };
      const run = playRun(seed, genre, {
        hand,
        research: timelyResearch,
        manager: (r, rng) => {
          fullManager()(r, rng);
          see(r);
        },
        onSettle: (r) => {
          see(r);
          const { sales, baseSales } = r.settlement!;
          const plain = r.current!.project.wanted ? wantedSales(baseSales) : baseSales;
          extra += (sales - plain) * (1 + (r.shelf.at(-1)!.hit ? TAIL.hit : TAIL.plain).share);
        },
      });
      const spent = CONSOLE.PARTS.slice(0, run.parts).reduce((n, p) => n + p.price, 0);
      return { run, at, spent, back: extra / spent };
    });
  const boss = measure(learnerHand, eyeGenre);
  const share = (yes: (x: (typeof boss)[number]) => boolean, all = boss) => all.filter(yes).length / all.length;
  const all4 = (x: (typeof boss)[number]) => x.run.parts === 4;
  const spentShare = mean(boss.map(({ run, spent }) => spent / (run.cash + spent)));

  test('المحرك ينوصل: الثاني قبل 1992 في 80٪، والثالث قبل 1999 في 70٪', () => {
    const [two, three] = [share((x) => x.at.engine[2] < monthAt(1992)), share((x) => x.at.engine[3] < monthAt(1999))];
    console.log(`${title}: المحرك الثاني قبل 1992 ${pct(two)}، والثالث قبل 1999 ${pct(three)}`);
    expect(two).toBeGreaterThanOrEqual(0.8);
    expect(three).toBeGreaterThanOrEqual(0.7);
  });

  test('الجهاز 1: يكمّل الأربع في 40 إلى 75٪، ووسيط الرابعة 2005 إلى 2007. والبطيئة 10٪ أو أكثر', () => {
    const last = boss.filter(all4).map((x) => x.at.parts[3]).sort((a, b) => a - b);
    const middle = yearAt(last[Math.floor(last.length / 2)]);
    const slow = share(all4, measure([1.5, 2.5], balancedGenre));
    console.log(`${title}: الأربع ${pct(share(all4))}، ووسيط الرابعة ${middle}. البطيئة ${pct(slow)}`);
    expect(share(all4)).toBeGreaterThanOrEqual(0.4);
    expect(share(all4)).toBeLessThanOrEqual(0.75);
    expect(middle).toBeGreaterThanOrEqual(2005);
    expect(middle).toBeLessThanOrEqual(2007);
    expect(slow).toBeGreaterThanOrEqual(0.1);
  });

  test('الجهاز 2: الأولى قبل 1992 في 80٪، واثنتين قبل 1998 في 80٪', () => {
    const [one, two] = [share((x) => x.at.parts[0] < monthAt(1992)), share((x) => x.at.parts[1] < monthAt(1998))];
    console.log(`${title}: الأولى قبل 1992 ${pct(one)}، واثنتين قبل 1998 ${pct(two)}`);
    expect(one).toBeGreaterThanOrEqual(0.8);
    expect(two).toBeGreaterThanOrEqual(0.8);
  });

  // الحد الأعلى ناجح، والأدنى ناقصه نقطة. الوثيقة: إذا 1 و3 تعارضوا، 1 يفوز
  test.failing('ما تحقق الجهاز 3: القطع 60 إلى 80٪ من رصيد النهاية وثمنها', () => {
    console.log(`${title}: القطع ${pct(spentShare)} من الفلوس`);
    expect(spentShare).toBeLessThanOrEqual(0.8);
    expect(spentShare).toBeGreaterThanOrEqual(0.6);
  });

  test('الجهاز 4: زيادة المبيعات 40٪ أو أقل من ثمن القطع', () => {
    const back = mean(boss.filter((x) => x.spent > 0).map((x) => x.back));
    console.log(`${title}: القطع رجّعت ${pct(back)} من ثمنها`);
    expect(back).toBeLessThanOrEqual(0.4);
  });

  test('الجهاز 5: الدور قبل 2003 في 80٪، وإفلاسه 10٪ أو أقل', () => {
    expect(share((x) => x.at.floor < monthAt(2003))).toBeGreaterThanOrEqual(0.8);
    expect(share((x) => x.run.outcome === 'bankrupt')).toBeLessThanOrEqual(0.1);
  });
});
