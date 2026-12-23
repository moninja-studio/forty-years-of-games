/** الساعة والدخل (3ب): الشهر 40 خطوة، والتقويم، والعصور والنهاية من التاريخ، والألعاب اللي تكمّل تبيع. */
import { CLOCK, ERAS, HQS, RESEARCH, RUN, STUDIO, TAIL } from '../src/data/balance';
import { balancedGenre, fullManager, playRun, randomGenre, timelyResearch } from '../src/engine/bots';
import { advance, assign, createProject, deadlineOf, MONTH_TICKS, monthsOf, step } from '../src/engine/project';
import { chooseGenre, createRun, END_MONTH, eraAt, incomeOf, isLastGame, monthAt, sellingGames, settle, yearAt, type ShelfGame } from '../src/engine/run';
import { dateText, monthName, monthsText } from '../src/ui/words';
import { openOf, play, range, shelfGame } from './play';

describe('المعيار 2: الشهر', () => {
  test('40 خطوة بالضبط، والورقة تنقلب مع آخر خطوة منه لين المهلة', () => {
    expect([MONTH_TICKS, CLOCK.MONTH_SECONDS * STUDIO.TICKS_PER_SECOND]).toEqual([40, 40]);
    for (const era of ERAS) {
      const p = createProject(1, { seconds: era.months * CLOCK.MONTH_SECONDS });
      expect(deadlineOf(p)).toBe(era.months);
      for (let tick = 1; tick <= p.totalTicks; tick++) {
        step(p);
        expect([tick, monthsOf(p)]).toEqual([tick, Math.floor(tick / 40)]);
      }
      expect([p.over, monthsOf(p)]).toEqual([true, era.months]);
    }
    expect(ERAS.map((e) => [e.from, e.months])).toEqual([[1985, 11], [1991, 14], [2001, 16]]);
    expect(RESEARCH.MONTHS).toBe(10);
  });

  test('اللي يخلّص بدري: شهره اللي بدا ينحسب كامل، والساعة توقف، ويدفع شهوره بس', () => {
    // مهمة وحدة من تخصصه = 80 خطوة. نبدأها متأخر خطوة خطوة، فتخلص في كل مكان من الشهر
    for (let wait = 0; wait <= 80; wait++) {
      const p = createProject(1, { seconds: 22, team: [{ skill: 'code', stars: 1 }], tasks: ['code'] });
      advance(p, wait);
      assign(p, 0, 0);
      advance(p, 1000);
      expect([p.over, p.tick, monthsOf(p)]).toEqual([true, wait + 80, Math.ceil((wait + 80) / 40)]);
    }
    const run = createRun(5);
    chooseGenre(run, openOf(run)[0]);
    const p = run.current!.project;
    advance(p, 100); // 2.5 شهر
    for (const t of p.tasks) t.status = 'done';
    step(p);
    const s = settle(run);
    expect([s.months, run.month, s.salaries, s.rent]).toEqual([3, 3, Math.round(3 * run.team.length * RUN.SALARY_PER_STAR), HQS[0].rent]);
  });
});

describe('التقويم', () => {
  test('من يناير 1985، والأسماء من الوثيقة', () => {
    expect([0, 11, 12, 26, 275].map(dateText)).toEqual(['يناير 1985', 'ديسمبر 1985', 'يناير 1986', 'مارس 1987', 'ديسمبر 2007']);
    expect(range(0, 11).map(monthName)).toEqual(['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']);
    expect([1, 2, 3, 10, 11, 14].map(monthsText)).toEqual(['شهر', 'شهرين', '3 شهور', '10 شهور', '11 شهر', '14 شهر']);
    for (const year of range(1985, 2008)) expect([yearAt(monthAt(year) - 1), yearAt(monthAt(year)), yearAt(monthAt(year) + 11)]).toEqual([year - 1, year, year]);
    expect(END_MONTH).toBe(276);
  });

  test('عصر اللعبة = سنة بدايتها: ديسمبر 1990 بكسل، ويناير 1991 موسيقى', () => {
    expect([1985, 1991, 2001].map((y) => [y > 1985 ? eraAt(monthAt(y) - 1).id : '-', eraAt(monthAt(y)).id])).toEqual([['-', 'pixel'], ['pixel', 'music'], ['music', 'depth']]);
  });

  test('آخر لعبة: اللي ما تلحق مهلتها قبل يناير 2008', () => {
    const at = (month: number) => isLastGame({ ...createRun(1), month });
    expect([at(259), at(260)]).toEqual([false, true]); // 276 − 16
  });
});

describe('الدخل اللي يمشي', () => {
  const HIT = shelfGame('racing', 10, { hit: true, average: 9, sales: 225 });
  const PLAIN = shelfGame('puzzle', 10, { sales: 143 });

  test('الضربة 40٪ على 24 شهر، والباقي 10٪ على 12، بالضبط، وبعدها توقف', () => {
    expect(TAIL).toEqual({ hit: { share: 0.4, months: 24 }, plain: { share: 0.1, months: 12 } });
    expect([incomeOf([HIT], 10, 34), incomeOf([HIT], 10, 999), incomeOf([HIT], 34, 999)]).toEqual([90, 90, 0]);
    expect([incomeOf([PLAIN], 10, 22), incomeOf([PLAIN], 0, 999), incomeOf([PLAIN], 22, 999)]).toEqual([14, 14, 0]);
    // كل شهر رقم صحيح، والشهور قريبة من بعض
    const monthly = range(10, 33).map((m) => incomeOf([HIT], m, m + 1));
    expect(monthly.every((n) => n === 3 || n === 4)).toBe(true);
  });

  test('ما يفرق كيف تقسّم الشهور: مجموعها واحد', () => {
    for (let cut = 0; cut <= 60; cut++) expect(incomeOf([HIT, PLAIN], 0, cut) + incomeOf([HIT, PLAIN], cut, 60)).toBe(90 + 14);
  });

  test('اللي تبيع الحين: الأحدث أول، وتطلع من القائمة مع آخر دخلها', () => {
    const later: ShelfGame = shelfGame('adventure', 20, { hit: true, average: 8, sales: 200 });
    const names = (month: number) => sellingGames([HIT, PLAIN, later], month).map((g) => g.genre);
    expect(names(20)).toEqual(['adventure', 'puzzle', 'racing']);
    expect(names(22)).toEqual(['adventure', 'racing']);
    expect(names(34)).toEqual(['adventure']);
    expect(names(44)).toEqual([]);
  });

  test('اللي يبان وهو يشتغل (شهر شهر) = اللي ينحسب في النهاية، في كل شغلة من 60 جولة', () => {
    let research = 0;
    for (const seed of range(1, 60)) {
      let before = { cash: 100, month: 0, shelf: [] as ShelfGame[] };
      playRun(seed, randomGenre, {
        research: timelyResearch,
        onSettle: (run) => {
          const s = run.settlement!;
          let cash = before.cash;
          for (let m = before.month; m < run.month; m++) cash += incomeOf(before.shelf, m, m + 1);
          expect([cash, cash - before.cash, run.month - before.month]).toEqual([s.cashBefore, s.income, s.months]);
          research += Number(s.research);
        },
        manager: (run, rng) => {
          fullManager()(run, rng);
          before = { cash: run.cash, month: run.month, shelf: run.shelf.slice() };
        },
      });
    }
    expect(research).toBeGreaterThan(20);
  });

  test('ما يدخل دخل على لعبة وهي تنصنع: أول لعبة رصيدها ثابت', () => {
    const run = createRun(3);
    play(run);
    expect(run.settlement!.income).toBe(0);
  });
});

test('المعيار 2: نفس البذرة = نفس الجولة بالحرف، بالساعة والمركز والأبحاث', () => {
  for (const seed of [3, 8, 21]) {
    const once = () => JSON.stringify(playRun(seed, balancedGenre, { manager: fullManager(), research: timelyResearch }));
    expect(once()).toBe(once());
  }
});
