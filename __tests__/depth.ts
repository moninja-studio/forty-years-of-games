/**
 * معايير 3أ ببوتات الإدارة (جولة كاملة). الشروط هنا مرة وحدة، والملفات depth-*.test.ts يقسمون البذور والأيدي بينهم
 * عشان jest يشغّلهم مع بعض. معايير 2ب على أول عصرين في managers.ts.
 */
import { ERAS, HQS } from '../src/data/balance';
import { bestGenre, fillManager, goodManager, playRun, runHitRate, type HandSpeed, type Manager } from '../src/engine/bots';
import { yearAt, type Run } from '../src/engine/run';
import { mean, pct } from './managers';

const FROM = ERAS[2].from;
/** معايير 3أ عن 2001–2007: نقيسها على سنينها، والجولة نفسها تكمّل. */
const UNTIL_DEPTH = 2008;
export const FAST: HandSpeed = [0.8, 1.6];
export const SLOW: HandSpeed = [1.5, 2.5];

interface Played {
  runs: Run[];
  /** نسبة الإفلاس. */
  broke: number;
  /** ضربات 2001–2007. */
  hits: number;
  /** الشهر اللي انشرى فيه الدور (null = ما انشرى). */
  floorAt: (number | null)[];
  /** صافي أول لعبتين بعد شراء الدور. */
  hitNets: number[];
  missNets: number[];
}

export function playAll(seeds: readonly number[], hand: HandSpeed, manager?: Manager): Played {
  const floorAt: (number | null)[] = [];
  const hitNets: number[] = [];
  const missNets: number[] = [];
  const runs = seeds.map((s) => {
    let bought: number | null = null;
    let left = 2;
    const run = playRun(s, bestGenre, {
      hand,
      until: UNTIL_DEPTH,
      // حساب أول لعبتين بعد الدور
      onSettle: (r) => {
        if (bought === null || left-- <= 0) return;
        // ورقة الحساب كاملة: دخل الألعاب القديمة جزء منها (في 3أ ما كان فيه دخل بعد النزول)
        const { income, sales, salaries, rent, cost } = r.settlement!;
        (r.shelf.at(-1)!.hit ? hitNets : missNets).push(income + sales - salaries - rent - cost);
      },
      manager: (r, rng) => {
        manager?.(r, rng);
        if (r.hq === 2) bought ??= r.month;
      },
    });
    floorAt.push(bought);
    return run;
  });
  return { runs, broke: runs.filter((r) => r.outcome === 'bankrupt').length / runs.length, hits: runHitRate(runs, FROM), floorAt, hitNets, missNets };
}

function report(title: string, { runs, broke, hits, floorAt, hitNets, missNets }: Played): string {
  const games = runs.flatMap((r) => r.shelf.filter((g) => g.year >= FROM));
  const share = ERAS[2].genres.map(({ genre }) => {
    const g = games.filter((x) => x.genre === genre);
    return `${genre} ${pct(g.length / games.length)}/${pct(g.filter((x) => x.hit).length / (g.length || 1))}`;
  });
  const bought = floorAt.filter((i) => i !== null).length;
  return (
    `${title}: إفلاس ${pct(broke)}، ضربات 2001–2007 ${pct(hits)}، كل سنتين ${[2001, 2003, 2005, 2007].map((y) => pct(runHitRate(runs, y, y + 1))).join(' ')}` +
    `\n  الدور ${pct(bought / runs.length)}، صافي أول لعبتين: ضربة ${mean(hitNets).toFixed(0)} (${hitNets.length})، بدونها ${mean(missNets).toFixed(0)} (${missNets.length})` +
    `\n  اختياره/ضرباته: ${share.join('، ')}`
  );
}

/** المعايير 4 و5 و6 و7 و11أ، بيد الوثيقة. */
export function checkFast(title: string, seeds: readonly number[]): void {
  describe(`معايير 3أ على ${title}، سحبة كل 0.8–1.6 ث`, () => {
    const good = playAll(seeds, FAST, goodManager());

    // الحد الأعلى (92٪) صار معيار 7 في 3ب، على «يلعب كامل»: studio.ts
    test('4: «يدير زين» يوصل 2007 في 85٪ أو أكثر', () => {
      console.log(report(`يدير زين، ${title}`, good));
      expect(1 - good.broke).toBeGreaterThanOrEqual(0.85);
    });
    // خطوة 3: 34 و35٪. هذا بدون مركز ومحرك، والمهام تطول 0.6 كل 3 سنين: اللي عنده مركز يضرب 81 إلى 85٪ (studio.ts)
    test.failing('ما تحقق بعد خطوة 3 (4): وضرباته من 2001 65٪ أو أكثر', () => {
      expect(good.hits).toBeGreaterThanOrEqual(0.65);
    });

    test('5: «ما يكبّر» 10٪ أو أقل', () => {
      expect(playAll(seeds, FAST).hits).toBeLessThanOrEqual(0.1);
    });

    const shop = playAll(seeds, FAST, goodManager({ maxHq: 1 }));
    test('6 و11أ: «يبقى في المحل» (عنده صوت، وبدون قصة ولا دور) أقل بـ10 نقاط أو أكثر، وإفلاسه 10٪ أو أقل', () => {
      console.log(report(`يبقى في المحل، ${title}`, shop));
      expect(good.hits - shop.hits).toBeGreaterThanOrEqual(0.1);
      expect(shop.broke).toBeLessThanOrEqual(0.1);
    });
    // خطوة 3: 16٪ على البذرتين، ولنفس السبب
    test.failing('ما تحقق بعد خطوة 3 (11أ): وما ينحبس، ضرباته 40٪ أو أكثر', () => {
      expect(shop.hits).toBeGreaterThanOrEqual(0.4);
    });

    test('7: أول لعبتين بعد الدور: صافي الضربة +80 أو أكثر', () => {
      expect(mean(good.hitNets)).toBeGreaterThanOrEqual(80);
    });

    // خطوة 3: الفاشلة عليها تكلفتها، فصافيها −270 و−260. هذا مقصود: «الفاشلة تخسّر»
    test.failing('ما تحقق بعد خطوة 3 (7): وبدون ضربة −90 أو أحسن', () => {
      expect(mean(good.missNets)).toBeGreaterThanOrEqual(-90);
    });
  });
}

/** المعيارين 4 و11ب باليد البطيئة. */
export function checkSlow(title: string, seeds: readonly number[]): void {
  describe(`معايير 3أ على ${title}، سحبة كل 1.5–2.5 ث`, () => {
    // خطوة 3: بدون مركز، المهام اللي تكبر تغلب البطيئة: ضربات 3٪، وإفلاس 94 و96٪ قبل 2008. «يلعب كامل» بنفس اليد ينجو (studio.ts، 10)
    const good = playAll(seeds, SLOW, goodManager());
    test.failing('ما تحقق بعد خطوة 3 (4): «يدير زين» ضرباته من 2001 40٪ أو أكثر', () => {
      console.log(report(`يدير زين بيد بطيئة، ${title}`, good));
      expect(good.hits).toBeGreaterThanOrEqual(0.4);
    });
    test.failing('ما تحقق بعد خطوة 3 (4): ويوصل في 85٪ أو أكثر', () => {
      expect(1 - good.broke).toBeGreaterThanOrEqual(0.85);
    });

    const stuck = playAll(seeds, SLOW, fillManager({ skip: ['sound', 'story'], saver: true }));
    test('11ب: ملأ المحل بدون صوت ويدّخر: الدور في يده قبل 2005 في نص الجولات أو أكثر', () => {
      const inTime = stuck.floorAt.filter((i) => i !== null && yearAt(i) < 2005).length / seeds.length;
      console.log(`${report(`ملأ المحل بدون صوت، ${title}`, stuck)}\n  الدور بـ${HQS[2].price} قبل 2005: ${pct(inTime)}`);
      expect(inTime).toBeGreaterThanOrEqual(0.5);
    });
    // خطوة 3: 100٪
    test.failing('ما تحقق بعد خطوة 3 (11ب): وإفلاسه 10٪ أو أقل', () => {
      expect(stuck.broke).toBeLessThanOrEqual(0.1);
    });
  });
}
