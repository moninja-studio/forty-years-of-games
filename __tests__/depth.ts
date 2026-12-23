/**
 * معايير 3أ ببوتات الإدارة (جولة كاملة، 12 مشروع). الشروط هنا مرة وحدة، والملفات depth-*.test.ts يقسمون البذور والأيدي بينهم
 * عشان jest يشغّلهم مع بعض. معايير 2ب على أول 8 مشاريع في managers.ts.
 */
import { ERAS, HQS } from '../src/data/balance';
import { bestGenre, fillManager, goodManager, playRun, runHitRate, type HandSpeed, type Manager } from '../src/engine/bots';
import { yearOf, type Run } from '../src/engine/run';
import { mean, pct } from './managers';

const DEPTH = 8;
export const FAST: HandSpeed = [0.8, 1.6];
export const SLOW: HandSpeed = [1.5, 2.5];

interface Played {
  runs: Run[];
  /** نسبة الإفلاس. */
  broke: number;
  /** ضربات 2001–2007. */
  hits: number;
  /** الدور انشرى في الزيارة اللي بعد المشروع رقم كذا (null = ما انشرى). */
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
    const note = (run: Run) => {
      if (bought === null || run.index > bought + 2) return;
      const { sales, salaries, rent } = run.settlement!;
      (run.shelf[run.index].hit ? hitNets : missNets).push(sales - salaries - rent);
    };
    const run = playRun(s, bestGenre, {
      hand,
      manager: (r, rng) => {
        note(r);
        manager?.(r, rng);
        if (r.hq === 2) bought ??= r.index;
      },
    });
    if (run.shelf.length > (bought ?? Infinity) + 1) note(run);
    floorAt.push(bought);
    return run;
  });
  return { runs, broke: runs.filter((r) => r.outcome === 'bankrupt').length / runs.length, hits: runHitRate(runs, DEPTH), floorAt, hitNets, missNets };
}

function report(title: string, { runs, broke, hits, floorAt, hitNets, missNets }: Played): string {
  const games = runs.flatMap((r) => r.shelf.slice(DEPTH));
  const share = ERAS[2].genres.map(({ genre }) => {
    const g = games.filter((x) => x.genre === genre);
    return `${genre} ${pct(g.length / games.length)}/${pct(g.filter((x) => x.hit).length / (g.length || 1))}`;
  });
  const bought = floorAt.filter((i) => i !== null).length;
  return (
    `${title}: إفلاس ${pct(broke)}، ضربات 2001–2007 ${pct(hits)}، كل سنة ${[8, 9, 10, 11].map((i) => pct(runHitRate(runs, i, i + 1))).join(' ')}` +
    `\n  الدور ${pct(bought / runs.length)}، صافي أول لعبتين: ضربة ${mean(hitNets).toFixed(0)} (${hitNets.length})، بدونها ${mean(missNets).toFixed(0)} (${missNets.length})` +
    `\n  اختياره/ضرباته: ${share.join('، ')}`
  );
}

/** المعايير 4 و5 و6 و7 و11أ، بيد الوثيقة. */
export function checkFast(title: string, seeds: readonly number[]): void {
  describe(`معايير 3أ على ${title}، سحبة كل 0.8–1.6 ث`, () => {
    const good = playAll(seeds, FAST, goodManager());

    test('4: «يدير زين» يوصل 2007 في 85٪ أو أكثر، وضرباته من 2001 بين 65 و92٪', () => {
      console.log(report(`يدير زين، ${title}`, good));
      expect(1 - good.broke).toBeGreaterThanOrEqual(0.85);
      expect(good.hits).toBeGreaterThanOrEqual(0.65);
      expect(good.hits).toBeLessThanOrEqual(0.92);
    });

    test('5: «ما يكبّر» 10٪ أو أقل', () => {
      expect(playAll(seeds, FAST).hits).toBeLessThanOrEqual(0.1);
    });

    test('6 و11أ: «يبقى في المحل» (عنده صوت، وبدون قصة ولا دور) أقل بـ10 نقاط أو أكثر، وما ينحبس: 40٪ أو أكثر، وإفلاسه 10٪ أو أقل', () => {
      const shop = playAll(seeds, FAST, goodManager({ maxHq: 1 }));
      console.log(report(`يبقى في المحل، ${title}`, shop));
      expect(good.hits - shop.hits).toBeGreaterThanOrEqual(0.1);
      expect(shop.hits).toBeGreaterThanOrEqual(0.4);
      expect(shop.broke).toBeLessThanOrEqual(0.1);
    });

    test('7: أول لعبتين بعد الدور: صافي الضربة +80 أو أكثر، وبدونها −90 أو أحسن', () => {
      expect(mean(good.hitNets)).toBeGreaterThanOrEqual(80);
      expect(mean(good.missNets)).toBeGreaterThanOrEqual(-90);
    });
  });
}

/** المعيارين 4 و11ب باليد البطيئة. */
export function checkSlow(title: string, seeds: readonly number[]): void {
  describe(`معايير 3أ على ${title}، سحبة كل 1.5–2.5 ث`, () => {
    test('4: «يدير زين» ضرباته من 2001 40٪ أو أكثر، ويوصل في 85٪ أو أكثر', () => {
      const good = playAll(seeds, SLOW, goodManager());
      console.log(report(`يدير زين بيد بطيئة، ${title}`, good));
      expect(good.hits).toBeGreaterThanOrEqual(0.4);
      expect(1 - good.broke).toBeGreaterThanOrEqual(0.85);
    });

    test('11ب: ملأ المحل بدون صوت ويدّخر: الدور في يده قبل مشروع 2005 في نص الجولات أو أكثر، وإفلاسه 10٪ أو أقل', () => {
      const stuck = playAll(seeds, SLOW, fillManager({ skip: ['sound', 'story'], saver: true }));
      const inTime = stuck.floorAt.filter((i) => i !== null && yearOf(i + 1) <= 2005).length / seeds.length;
      console.log(`${report(`ملأ المحل بدون صوت، ${title}`, stuck)}\n  الدور بـ${HQS[2].price} قبل مشروع 2005: ${pct(inTime)}`);
      expect(inTime).toBeGreaterThanOrEqual(0.5);
      expect(stuck.broke).toBeLessThanOrEqual(0.1);
    });
  });
}
