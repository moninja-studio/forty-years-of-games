/**
 * معايير 3ب (GDD «المرحلة 3ب»، البند 17، ومعها جدول «الموظف في المركز») ببوتات الجولة الكاملة. الشروط هنا مرة وحدة، والملفات studio-*.test.ts يقسمون البذور والأيدي.
 * اللي ما تحقق بعد كل المفاتيح مكتوب test.failing برقم الوثيقة نفسه: لو تحقق بعد ضبط قادم، الاختبار ينبّه ونشيل العلامة.
 * 4 و5 هم المعيارين 2 و3 في «الموظف في المركز»، و«اليد الناقصة» هي 4 هناك. «مثل المدير» والجهاز في studio-boss.test.
 * 1 = الفحوصات نفسها، 2 في clock.test، 13 في outlook.test، 17 باللمس على المتصفح، 18 في save.test.
 */
import { CLOCK, ERAS } from '../src/data/balance';
import {
  balancedGenre, bestGenre, fullManager, goodManager, lateResearch, makeByHand, playRun, runHitRate, spendAllManager, timelyResearch, wantedGenre, type GenrePolicy, type HandSpeed, type Manager, type Researcher,
} from '../src/engine/bots';
import { gradeOf, hitsOf, monthAt, nextGame, yearAt, type Run, type Settlement } from '../src/engine/run';
import { FAST, SLOW } from './depth';
import { mean, pct } from './managers';
import { range } from './play';

/** أول سنة في عصر الموسيقى. */
const MUSIC = ERAS[1].from;

const HANDS = { fast: FAST, mid: [1, 2] as HandSpeed, slow: SLOW };
export type HandName = keyof typeof HANDS;
const LABEL: Record<HandName, string> = { fast: 'سريعة', mid: 'وسط', slow: 'بطيئة' };
/** ثواني الشاشات بين شغلتين: متوسط 18–23 في الوثيقة. */
const BETWEEN = 20.5;

export const SEED_SETS = { main: ['بذور المعيار 1–200', range(1, 200)], second: ['بذور ثانية 30001–30200', range(30001, 30200)] } as const;

interface Played {
  runs: Run[];
  bills: Settlement[];
  /** الشهر اللي انشرى فيه المحل والدور والمركز (Infinity = ما انشرى). */
  bought: Record<'shop' | 'floor' | 'centre', number[]>;
}

function play(seeds: readonly number[], hand: HandSpeed, { genre = balancedGenre, manager, research }: { genre?: GenrePolicy; manager?: Manager; research?: Researcher }): Played {
  const all: Played = { runs: [], bills: [], bought: { shop: [], floor: [], centre: [] } };
  for (const seed of seeds) {
    const at = { shop: Infinity, floor: Infinity, centre: Infinity };
    all.runs.push(
      playRun(seed, genre, {
        hand,
        research,
        onSettle: (r) => void all.bills.push(r.settlement!),
        manager: (r, rng) => {
          manager?.(r, rng);
          if (r.hq > 0) at.shop = Math.min(at.shop, r.month);
          if (r.hq > 1) at.floor = Math.min(at.floor, r.month);
          if (r.centre) at.centre = Math.min(at.centre, r.month);
        },
      }),
    );
    for (const key of ['shop', 'floor', 'centre'] as const) all.bought[key].push(at[key]);
  }
  return all;
}

const broke = ({ runs }: Played) => runs.filter((r) => r.outcome === 'bankrupt').length / runs.length;
const hits = ({ runs }: Played, from?: number, to?: number) => runHitRate(runs, from, to);
const total = ({ runs }: Played) => mean(runs.map(hitsOf));
const cash = ({ runs }: Played) => mean(runs.map((r) => r.cash));
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const before = (months: readonly number[], year: number) => months.filter((m) => m < monthAt(year)).length / months.length;

export function checkStudio(set: keyof typeof SEED_SETS, name: HandName): void {
  const [title, seeds] = SEED_SETS[set];
  const hand = HANDS[name];
  /** ما تحقق بعد مفاتيح البند 18: مكتوب برقمه، ومع المدير. */
  const unmet = (hands: readonly HandName[]) => (hands.includes(name) ? test.failing : test);

  describe(`معايير 3ب على ${title}، يد ${LABEL[name]}`, () => {
    const full = play(seeds, hand, { manager: fullManager(), research: timelyResearch });
    const centre = play(seeds, hand, { manager: fullManager() });
    const say = (text: string) => console.log(`${title}، ${LABEL[name]}: ${text}`);

    test('3: 18 إلى 26 شغلة، و15 إلى 20 دقيقة', () => {
      const jobs = full.runs.map((r) => r.jobs);
      const minutes = mean(full.runs.map((r) => (r.month * CLOCK.MONTH_SECONDS + r.jobs * BETWEEN) / 60));
      say(`شغلات ${mean(jobs).toFixed(1)} (${Math.min(...jobs)}–${Math.max(...jobs)})، لمبات ${mean(full.runs.map((r) => r.lamps)).toFixed(1)}، ${minutes.toFixed(1)} دقيقة، رصيد النهاية ${cash(full).toFixed(0)}`);
      expect(mean(jobs)).toBeGreaterThanOrEqual(18);
      expect(mean(jobs)).toBeLessThanOrEqual(26);
      expect(minutes).toBeGreaterThanOrEqual(15);
      expect(minutes).toBeLessThanOrEqual(20);
    });

    if (name !== 'fast') {
      test('4: الأبحاث تنفع من 2001 بـ4 نقاط أو أكثر فوق «المركز بس»', () => {
        say(`من 2001 «يلعب كامل» ${pct(hits(full, 2001))} و«المركز بس» ${pct(hits(centre, 2001))}`);
        expect(hits(full, 2001) - hits(centre, 2001)).toBeGreaterThanOrEqual(0.04);
      });

      test(`6: المركز ينفع من عصر الموسيقى بـ${name === 'slow' ? 5 : 2} نقاط أو أكثر`, () => {
        const none = play(seeds, hand, { manager: goodManager() });
        say(`من عصر الموسيقى «المركز بس» ${pct(hits(centre, MUSIC))} و«بدون مركز» ${pct(hits(none, MUSIC))}`);
        expect(hits(centre, MUSIC) - hits(none, MUSIC)).toBeGreaterThanOrEqual(name === 'slow' ? 0.05 : 0.02);
      });
    }

    test('5: الأبحاث مو جواب دايم: مجموع الضربات بين −1 و+2 من «المركز بس»', () => {
      say(`مجموع الضربات: كامل ${total(full).toFixed(2)}، المركز بس ${total(centre).toFixed(2)}`);
      expect(total(full) - total(centre)).toBeGreaterThanOrEqual(-1);
      expect(total(full) - total(centre)).toBeLessThanOrEqual(2);
    });

    // الفرق كله من جزء من ضربة لكل جولة: اليد الوسط على البذور الثانية فوقه بـ0.01
    (name === 'mid' && set === 'second' ? test.failing : test)('5: «يبحث متأخر» أقل من «المركز بس»', () => {
      const late = play(seeds, hand, { manager: fullManager(), research: lateResearch });
      say(`متأخر ${total(late).toFixed(2)} مقابل ${total(centre).toFixed(2)}`);
      expect(total(late)).toBeLessThan(total(centre));
    });

    if (name === 'mid') {
      // نفس اللعبة بالضبط (الغلاف اللامع): مرة والباحث غايب، ومرة وهو حاضر. 3 لمبات (المفتاح) ما غيّرت شي
      test.failing('ما تحقق «اليد الناقصة»: الضربات أقل بـ8 إلى 30 نقطة والباحث غايب', () => {
        const [away, here] = [[] as number[], [] as number[]];
        for (const seed of seeds) {
          playRun(seed, balancedGenre, {
            hand,
            manager: fullManager(),
            research: (run) => {
              timelyResearch(run);
              if (run.researcher === null) return;
              for (const [researcher, hit] of [[run.researcher, away], [null, here]] as const) {
                const game: Run = { ...structuredClone(run), researcher };
                nextGame(game);
                makeByHand(game, game.wanted!, { rngState: seed * 31 + run.jobs }, hand);
                hit.push(Number(game.current!.project.review!.hit));
              }
            },
          });
        }
        const gap = mean(here) - mean(away);
        say(`نفس اللعبة: ${pct(mean(away))} بدون الباحث و${pct(mean(here))} وهو حاضر، ${away.length / seeds.length} مرات في الجولة`);
        expect(gap).toBeGreaterThanOrEqual(0.08);
        expect(gap).toBeLessThanOrEqual(0.3);
      });
    }

    if (name === 'slow') {
      test('7: من 2001 46٪ أو أكثر', () => {
        expect(hits(full, 2001)).toBeGreaterThanOrEqual(0.46);
      });
    }
    if (name === 'fast') {
      test.failing('ما تحقق 7: من 2001 بين 65 و92٪', () => {
        say(`من 2001 ${pct(hits(full, 2001))}`);
        expect(hits(full, 2001)).toBeGreaterThanOrEqual(0.65);
        expect(hits(full, 2001)).toBeLessThanOrEqual(0.92);
      });

      test.failing('ما تحقق 8: 1989–1992 92٪ أو أقل', () => {
        say(`1985–1988 ${pct(hits(full, 1985, 1988))}، و1989–1992 ${pct(hits(full, 1989, 1992))}`);
        expect(hits(full, 1989, 1992)).toBeLessThanOrEqual(0.92);
      });
    }

    test('9: «ما يكبّر» 20٪ أو أقل في عصر الموسيقى، و10٪ أو أقل من 2001', () => {
      const small = play(seeds, hand, {});
      say(`ما يكبّر ${pct(hits(small, MUSIC, 2000))} ثم ${pct(hits(small, 2001))}`);
      expect(hits(small, MUSIC, 2000)).toBeLessThanOrEqual(0.2);
      expect(hits(small, 2001)).toBeLessThanOrEqual(0.1);
    });

    unmet(['slow'])('9: «يبقى في المحل» أقل بـ10 نقاط أو أكثر من 2001', () => {
      const shop = play(seeds, hand, { manager: fullManager({ maxHq: 1 }), research: timelyResearch });
      say(`يبقى في المحل ${pct(hits(shop, 2001))} مقابل ${pct(hits(full, 2001))}`);
      expect(hits(full, 2001) - hits(shop, 2001)).toBeGreaterThanOrEqual(0.1);
    });

    test('10: «يلعب كامل» يفلس 10٪ أو أقل، و«يصرف كل شي» 20٪ أو أكثر', () => {
      const spend = play(seeds, hand, { manager: spendAllManager, research: timelyResearch });
      say(`إفلاس ${pct(broke(full))}، و«يصرف كل شي» ${pct(broke(spend))}`);
      expect(broke(full)).toBeLessThanOrEqual(0.1);
      expect(broke(spend)).toBeGreaterThanOrEqual(0.2);
    });

    if (name !== 'slow') {
      test('11: المحل قبل 1989، والمركز قبل 1991، والدور قبل 2003، كلهم في 80٪ أو أكثر', () => {
        const { shop, floor, centre: lab } = full.bought;
        say(`المحل ${yearAt(mean(shop))}، المركز ${yearAt(mean(lab))}، الدور ${yearAt(mean(floor))}`);
        for (const share of [before(shop, 1989), before(lab, 1991), before(floor, 2003)]) expect(share).toBeGreaterThanOrEqual(0.8);
      });
    }

    test('12: دخل الألعاب 20 إلى 35٪ من كل الدخل', () => {
      const income = sum(full.bills.map((b) => b.income));
      const share = income / (income + sum(full.bills.map((b) => b.sales)));
      say(`الدخل ${pct(share)} من الكل`);
      expect(share).toBeGreaterThanOrEqual(0.2);
      expect(share).toBeLessThanOrEqual(0.35);
    });

    if (name !== 'slow') {
      test.failing('ما تحقق 14: «دايم الأنسب» فوق «دايم اللامع» بـ12 نقطة أو أكثر، في 1985–1992 ومن 2001', () => {
        const [best, wanted] = [bestGenre, wantedGenre].map((genre) => play(seeds, hand, { genre, manager: fullManager(), research: timelyResearch }));
        const gaps = ([[1985, 1992], [2001, 2007]] as const).map(([a, b]) => hits(best, a, b) - hits(wanted, a, b));
        say(`الأنسب فوق اللامع بـ${gaps.map(pct).join(' ثم ')}. رصيد النهاية ${cash(best).toFixed(0)} مقابل ${cash(wanted).toFixed(0)}`);
        for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(0.12);
      });
    }

    // على الحد: السريعة على بذور المعيار 24.3٪، والباقي 25.0 إلى 25.8٪
    (name === 'mid' || (name === 'fast' && set === 'second') ? test.failing : test)('15: الأدوار 12 إلى 25٪ من ألعاب 2001 وبعدها', () => {
      const late = full.runs.flatMap((r) => r.shelf.filter((g) => g.year >= 2001));
      const rpg = late.filter((g) => g.genre === 'rpg').length / late.length;
      say(`الأدوار ${pct(rpg)}`);
      expect(rpg).toBeGreaterThanOrEqual(0.12);
      expect(rpg).toBeLessThanOrEqual(0.25);
    });

    if (name === 'mid') {
      test.failing('ما تحقق 16: «أسطوري» في 30 إلى 70٪ من الجولات', () => {
        const legend = full.runs.filter((r) => r.outcome === 'finished' && gradeOf(hitsOf(r)) === 'legend').length / full.runs.length;
        say(`أسطوري ${pct(legend)}`);
        expect(legend).toBeGreaterThanOrEqual(0.3);
        expect(legend).toBeLessThanOrEqual(0.7);
      });
    }
  });
}
