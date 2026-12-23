/**
 * معايير 3ب ببوتات اللامع واللمبة والأكياس (جولة كاملة). الشروط هنا مرة وحدة، والملفات studio-*.test.ts يقسمون البذور والأيدي.
 * اللي ما تحقق مكتوب test.failing برقم الوثيقة نفسه: لو تحقق بعد ضبط قادم، الاختبار ينبّه ونشيل العلامة. الأرقام في GDD 3ب.
 */
import { RUN } from '../src/data/balance';
import {
  balancedGenre, bestGenre, fullManager, goodManager, playRun, runHitRate, spendAllManager, wantedGenre, type GenrePolicy, type HandSpeed, type LampStyle, type Manager,
} from '../src/engine/bots';
import { engineOf, type Run } from '../src/engine/run';
import { FAST, SLOW } from './depth';
import { mean, pct } from './managers';

const MID: HandSpeed = [1, 2];
export const HANDS_3B = { fast: FAST, mid: MID, slow: SLOW };

interface Played {
  runs: Run[];
  /** لكل جولة: في كل لعبة، هل أخذ اللامع؟ وكم لمبة من اللعب، ومستوى المحرك فيها؟ */
  glow: boolean[][];
  lamps: number[][];
  levels: number[][];
  bags: number[];
  /** كل مقر انشرى في الزيارة اللي بعد المشروع رقم كذا. */
  boughtAt: [shop: number[], floor: number[]];
}

function play(seeds: readonly number[], hand: HandSpeed, genre: GenrePolicy, lamp: LampStyle = 'none', manager: Manager = goodManager(), projects?: number): Played {
  const all: Played = { runs: [], glow: [], lamps: [], levels: [], bags: [], boughtAt: [[], []] };
  for (const seed of seeds) {
    const glow: boolean[] = [];
    const lamps: number[] = [];
    const levels: number[] = [];
    let bags = 0;
    const run = playRun(
      seed,
      (r, rng, h, l) => {
        const g = genre(r, rng, h, l);
        glow.push(g === r.wanted);
        levels.push(engineOf(r.lamps).level);
        return g;
      },
      {
        hand,
        lamp,
        projects,
        manager: (r, rng) => {
          lamps.push(r.settlement!.lamps);
          const before = r.hq;
          manager(r, rng);
          for (let hq = before; hq < r.hq; hq++) all.boughtAt[hq].push(r.index);
          bags += r.bags;
        },
      },
    );
    lamps.push(run.settlement!.lamps);
    all.runs.push(run);
    all.glow.push(glow);
    all.lamps.push(lamps);
    all.levels.push(levels);
    all.bags.push(bags);
  }
  return all;
}

const share = (rows: boolean[][], from: number, to: number) => mean(rows.flatMap((r) => r.slice(from, to)).map(Number));
const broke = ({ runs }: Played) => runs.filter((r) => r.outcome === 'bankrupt').length / runs.length;
const hits = ({ runs }: Played, from: number, to?: number) => runHitRate(runs, from, to);
const cash = ({ runs }: Played) => mean(runs.map((r) => r.cash));

type HandName = keyof typeof HANDS_3B;
const LABEL: Record<HandName, string> = { fast: 'سريعة', mid: 'وسط', slow: 'بطيئة' };

/** «يوازن» في 2001–2007 ياخذ اللامع أكثر من 75٪ باليد السريعة، والاشتياق 75 و85٪ ما نفعوا: يرجع للمدير. */
const GLOW_MAX = 0.75;

export function checkStudio(title: string, seeds: readonly number[], name: HandName): void {
  const hand = HANDS_3B[name];
  describe(`معايير 3ب على ${title}، يد ${LABEL[name]}`, () => {
    const full = play(seeds, hand, balancedGenre, 'balanced', fullManager);
    const balanced = play(seeds, hand, balancedGenre);

    if (name !== 'slow') {
      const old = play(seeds, hand, bestGenre);
      const wanted = play(seeds, hand, wantedGenre);
      const taken = [[0, 4], [4, 8], [8, 12]].map(([a, b]) => share(balanced.glow, a, b));

      test('3: «دايم اللامع» ضرباته أقل من «الأنسب» بـ12 نقطة أو أكثر، في 1985–1991 وفي 2001–2007', () => {
        const line = ([[0, 4], [4, 8], [8, 12]] as const).map(([a, b]) => `${pct(hits(old, a, b))} مقابل ${pct(hits(wanted, a, b))}`).join('، ');
        console.log(`${title}، ${LABEL[name]}: الأنسب مقابل دايم اللامع ${line}. رصيد النهاية ${cash(old).toFixed(0)} مقابل ${cash(wanted).toFixed(0)}`);
        for (const [a, b] of [[0, 4], [8, 12]]) expect(hits(old, a, b) - hits(wanted, a, b)).toBeGreaterThanOrEqual(0.12);
      });

      test('3: «يوازن» ياخذ اللامع في 35 إلى 75٪ في 1985–1991', () => {
        console.log(`${title}، ${LABEL[name]}: «يوازن» ياخذ اللامع ${taken.map(pct).join(' ثم ')}، و«يلعب كامل» ${pct(share(full.glow, 0, 4))} و${pct(share(full.glow, 8, 12))}`);
        expect(taken[0]).toBeGreaterThanOrEqual(0.35);
        expect(taken[0]).toBeLessThanOrEqual(GLOW_MAX);
      });

      const late = '3: «يوازن» ياخذ اللامع في 35 إلى 75٪ في 2001–2007';
      const checkLate = () => {
        expect(taken[2]).toBeGreaterThanOrEqual(0.35);
        expect(taken[2]).toBeLessThanOrEqual(GLOW_MAX);
      };
      if (name === 'fast') test.failing(`ما تحقق ${late}`, checkLate);
      else test(late, checkLate);
    }

    test('4: في 1989–1991 «كل لمبة» ضرباته أقل من «بدون» بـ8 نقاط أو أكثر، و«يوازن» ياخذ 1 إلى 2.2 لمبة', () => {
      const [none, all, some] = (['none', 'all', 'balanced'] as const).map((lamp) => play(seeds, hand, bestGenre, lamp, goodManager(), 4));
      const caught = mean(some.lamps.flatMap((l) => l.slice(2)));
      console.log(`${title}، ${LABEL[name]}: ضربات 1989–1991 بدون لمبة ${pct(hits(none, 2, 4))}، كل لمبة ${pct(hits(all, 2, 4))}، يوازن ${pct(hits(some, 2, 4))} (${caught.toFixed(2)} لمبة)`);
      expect(hits(none, 2, 4) - hits(all, 2, 4)).toBeGreaterThanOrEqual(0.08);
      expect(caught).toBeGreaterThanOrEqual(1);
      expect(caught).toBeLessThanOrEqual(2.2);
    });

    const gain = hits(full, 8) - hits(balanced, 8);
    if (name !== 'fast') {
      const least = name === 'mid' ? 0.05 : 0.04;
      test.failing(`ما تحقق 4: الأبحاث ترجّع ثمنها في 2001–2007 بـ${least * 100} نقاط أو أكثر`, () => {
        console.log(`${title}، ${LABEL[name]}: «يلعب كامل» ${pct(hits(full, 8))}، ونفسه بدون أبحاث ${pct(hits(balanced, 8))}`);
        expect(gain).toBeGreaterThanOrEqual(least);
      });
    }

    if (name === 'slow') {
      test('5: «يلعب كامل» في 2001–2007 46٪ أو أكثر', () => {
        expect(hits(full, 8)).toBeGreaterThanOrEqual(0.46);
      });
      return;
    }
    if (name !== 'fast') return;

    test('5: «يلعب كامل» في 2001–2007 بين 65 و92٪', () => {
      expect(hits(full, 8)).toBeGreaterThanOrEqual(0.65);
      expect(hits(full, 8)).toBeLessThanOrEqual(0.92);
    });

    test('6: المحل والدور بتوقيت 3أ (± لعبة)، و6 أكياس أو أكثر، وإفلاسه 10٪ أو أقل، و«يصرف كل شي» 20٪ أو أكثر', () => {
      const [shop, floor] = full.boughtAt.map(mean);
      const bags = mean(full.bags);
      const spend = play(seeds, hand, balancedGenre, 'balanced', spendAllManager);
      console.log(
        `${title}: «يلعب كامل» ضربات 2001–2007 ${pct(hits(full, 8))}، المحل بعد المشروع ${(shop + 1).toFixed(2)} والدور ${(floor + 1).toFixed(2)}، أكياس ${bags.toFixed(1)}، ` +
          `رصيد النهاية ${cash(full).toFixed(0)}، إفلاس ${pct(broke(full))}، و«يصرف كل شي» ${pct(broke(spend))}`,
      );
      // توقيت «يدير زين» في 3أ (250 و500): المحل بعد المشروع 2.4، والدور بعد 8.4 (مقاس قبل تغيير الأسعار)
      expect(Math.abs(shop + 1 - 2.42)).toBeLessThanOrEqual(1);
      expect(Math.abs(floor + 1 - 8.45)).toBeLessThanOrEqual(1);
      expect(bags).toBeGreaterThanOrEqual(6);
      expect(broke(full)).toBeLessThanOrEqual(0.1);
      expect(broke(spend)).toBeGreaterThanOrEqual(0.2);
      expect(cash(full)).toBeGreaterThanOrEqual(200);
    });

    test.failing('ما تحقق 6: رصيد النهاية 900 أو أقل', () => {
      expect(cash(full)).toBeLessThanOrEqual(900);
    });

    test('7: الأدوار 12 إلى 25٪ من ألعاب 2001–2007', () => {
      const late = full.runs.flatMap((r) => r.shelf.slice(8));
      const rpg = late.filter((g) => g.genre === 'rpg').length / late.length;
      console.log(`${title}: الأدوار ${pct(rpg)}`);
      expect(rpg).toBeGreaterThanOrEqual(0.12);
      expect(rpg).toBeLessThanOrEqual(0.25);
    });

    test('8: المحرك 1 قبل مشروع 1997 في 80٪ أو أكثر، والمحرك 3 قبل النهاية في 20 إلى 60٪', () => {
      const first = mean(full.levels.map((l) => Number(l[(1997 - RUN.START_YEAR) / RUN.YEARS_PER_PROJECT] >= 1)));
      const third = mean(full.runs.map((r) => Number(engineOf(r.lamps).level === 3)));
      // لمبات آخر لعبة تنحسب في اللوحة وما تفيد: هذا اللي لحق يشتغل فعلاً في 2007 (للعلم، بدون حد)
      const used = mean(full.levels.map((l) => Number(l[11] === 3)));
      console.log(`${title}: المحرك 1 قبل 1997 ${pct(first)}، والمحرك 3 في النهاية ${pct(third)}، ويشتغل في 2007 ${pct(used)}`);
      expect(first).toBeGreaterThanOrEqual(0.8);
      expect(third).toBeGreaterThanOrEqual(0.2);
      expect(third).toBeLessThanOrEqual(0.6);
    });
  });
}
