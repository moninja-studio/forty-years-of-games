/** قواعد خطوة 3 «إلين ما أفلس»: الألعاب تكبر، والحجم، والضربة ما تخسّر، والفرصة الأخيرة، ومشروع الجهاز، والأسماء. */
import { CONSOLE, ERAS, HQS, SIZES, STUDIO } from '../src/data/balance';
import { alwaysBig, balancedGenre, balancedSize, playRun, randomGenre, spendAllManager, type SizePolicy } from '../src/engine/bots';
import { advance, salesFor, SKILLS, type Skill } from '../src/engine/project';
import { pick } from '../src/engine/rng';
import {
  canMakeConsole, checkSize, chooseGenre, costAt, createRun, eraOfYear, growthAt, hitsOf, incomeOf, laterSales, monthAt, nextGame, productsOf, salaryOf, settle, sizeOf, startConsole,
  taskLengthAt, verdictOf, yearAt, type GameSize, type Run,
} from '../src/engine/run';
import { packRun, unpackRun } from '../src/engine/save';
import { afterGames, fromYear, idle, openOf, plainCover, range, shelfGame, shopWhen, work } from './play';

/** دور كامل بنجوم كاملة، من كل لون: تقدر تضرب. */
function hireAll(run: Run): void {
  run.hq = 2;
  run.team = range(0, 6).map((id) => ({ ...run.team[0], id, desk: id, name: `موظف ${id}`, skill: SKILLS[id % SKILLS.length], stars: STUDIO.STARS_MAX, training: false }));
  run.candidates = [];
}
/** في الاختيار في هذي السنة تقريباً، ومعه رصيد. الغني فريقه كامل. */
function chooseIn(year: number, cash: number, seed = 5): Run {
  const run = shopWhen(seed, fromYear(year), cash);
  if (cash >= 5000) hireAll(run);
  nextGame(run);
  return run;
}
const reopen = (run: Run): Run => (unpackRun(packRun(run)) as { run: Run }).run;

describe('الألعاب تكبر', () => {
  test('أرقام المدير (خيار «أ»): من 1993 كل 3 سنين، المهمة أطول بـ0.6، والتكلفة × 1.25 من 60 و500، بدون سقف', () => {
    expect([1985, 1992, 1993, 1995, 1996, 2002, 2005, 2029].map(growthAt)).toEqual([0, 0, 1, 1, 2, 4, 5, 13]);
    expect([1992, 1993, 1996, 2002, 2005, 2029].map((y) => taskLengthAt(y).toFixed(1))).toEqual(['1.0', '1.6', '2.2', '3.4', '4.0', '8.8']);
    expect([1990, 1991, 1993, 1996, 2005].map((y) => [costAt(y, 'normal'), costAt(y, 'big')])).toEqual([[0, 0], [60, 500], [80, 630], [90, 780], [180, 1530]]);
    for (const year of range(1985, 2100)) {
      for (const size of ['normal', 'big'] as const) expect(costAt(year + 1, size)).toBeGreaterThanOrEqual(costAt(year, size));
      expect(taskLengthAt(year + 1)).toBeGreaterThanOrEqual(taskLengthAt(year));
    }
  });

  test('المشروع نفسه يبدأ بطول سنته', () => {
    const run = chooseIn(1994, 500);
    chooseGenre(run, plainCover(run));
    expect(run.current!.project.taskLength).toBe(taskLengthAt(yearAt(run.month)));
  });
});

describe('عادية ولا كبيرة', () => {
  const count = (tasks: readonly Skill[]) => SKILLS.map((s) => tasks.filter((t) => t === s).length).join();

  test('الكبيرة = مهام الغلاف نفسها وزيادة، بعدد عصرها، وما تتشابه كبيرتين', () => {
    for (const seed of range(1, 60)) {
      for (const year of [1991, 2001]) {
        const { covers, month } = chooseIn(year, 500, seed);
        const era = eraOfYear(yearAt(month));
        for (const c of covers) {
          expect([c.tasks.length, c.tasks.length + c.extra.length]).toEqual([era.taskCount, era.big!.taskCount]);
          const mix = era.genres.find((g) => g.genre === c.genre)!.mix;
          expect(c.extra.every((s) => mix[s] !== undefined)).toBe(true);
        }
        expect(new Set(covers.map((c) => count([...c.tasks, ...c.extra]))).size).toBe(covers.length);
      }
    }
    expect(createRun(1).covers.every((c) => c.extra.length === 0)).toBe(true);
  });

  test('ما تنقبل قبل 1991، ولا بدون فلوس الكيس، ولا في الفرصة الأخيرة. والرفض ما يغيّر شي', () => {
    const old = createRun(3);
    const late = chooseIn(1992, 5000);
    const price = costAt(yearAt(late.month), 'big');
    for (const [run, result] of [[old, 'early'], [{ ...late, cash: price - 1 }, 'poor'], [{ ...late, chance: 'now' }, 'last'], [{ ...late, cash: price }, 'ok']] as [Run, string][]) {
      const before = JSON.stringify(run);
      expect([checkSize(run, 'big'), checkSize(run, 'normal')]).toEqual([result, 'ok']);
      if (result !== 'ok') {
        expect(chooseGenre(run, plainCover(run), 'big')).toBe(result);
        expect(JSON.stringify(run)).toBe(before);
      }
    }
    expect(checkSize(shopWhen(5, fromYear(1992)), 'big')).toBe('invalid');
  });

  test('الكيس ما ينخصم لما تختار، ويروح إذا فشلت بس، والمهلة والضرب حسب الحجم', () => {
    for (const size of ['normal', 'big'] as const) {
      for (const hit of [true, false]) {
        const run = chooseIn(1996, 5000);
        run.wanted = null;
        const cost = costAt(yearAt(run.month), size);
        const { months, taskCount } = sizeOf(eraOfYear(yearAt(run.month)), size);
        expect(chooseGenre(run, openOf(run)[0], size)).toBe('ok');
        expect(run.cash).toBe(5000);
        const p = run.current!.project;
        expect([p.tasks.length, p.totalTicks, p.hitMult]).toEqual([taskCount, months * 40, SIZES[size].hitMult]);
        if (hit) work(p);
        else advance(p, p.totalTicks);
        expect(p.review!.hit).toBe(hit);
        const s = settle(run);
        expect(s.cost).toBe(hit ? 0 : cost);
        expect(run.cash).toBe(s.cashBefore + s.sales - s.salaries - s.rent - s.cost);
        expect(run.shelf.at(-1)).toMatchObject({ size, hit });
      }
    }
  });
});

describe('الضربة ما تخسّر أبداً', () => {
  test('أضعف ضربة ممكنة: 8 بالضبط، والفريق كامل، والمهلة كلها. نفس أرقام الوثيقة (البند 14)', () => {
    /** صافي ضربة 8 لفريق نجومه stars في هذا المقر. */
    const net = (year: number, hq: number, size: GameSize) => {
      const era = eraOfYear(year);
      const { taskCount, months } = sizeOf(era, size);
      const sales = salesFor(STUDIO.HIT_AVERAGE, taskCount, era.salesMult, SIZES[size].hitMult);
      return sales + laterSales({ sales, hit: true }) - Math.round(months * salaryOf({ stars: HQS[hq].desks * STUDIO.STARS_MAX })) - months * HQS[hq].rent;
    };
    expect([net(1985, 1, 'normal'), net(1991, 1, 'normal'), net(1991, 1, 'big'), net(2001, 2, 'normal'), net(2001, 2, 'big')]).toEqual([13, 103, 200, 162, 272]);
    for (const era of ERAS) {
      HQS.forEach((q, hq) => {
        if (q.opens > (ERAS[ERAS.indexOf(era) + 1]?.from ?? Infinity) - 1) return; // ما ينفتح في هذا العصر
        for (const size of era.big ? (['normal', 'big'] as const) : (['normal'] as const)) expect([era.id, hq, size, net(era.from, hq, size) >= 0]).toEqual([era.id, hq, size, true]);
      });
    }
  });

  test('في الجولات نفسها: كل ضربة صافيها صفر أو أكثر، بأيدي وسياسات مختلفة (وأكثر منها في over)', () => {
    let hits = 0;
    let losses = 0;
    const anySize: SizePolicy = (run, _cover, rng) => (checkSize(run, 'big') === 'ok' ? pick(rng, ['normal', 'big'] as const) : 'normal');
    for (const seed of range(501, 700)) {
      for (const [genre, size] of [[randomGenre, anySize], [balancedGenre, balancedSize], [randomGenre, alwaysBig]] as const) {
        playRun(seed, genre, {
          size, manager: spendAllManager, hand: seed % 2 ? [0.8, 1.6] : [1.5, 2.5], until: 2030,
          onSettle: (run) => {
            const { net, cause } = verdictOf(run.current!, run.settlement!);
            if (cause === null) {
              hits++;
              if (net < 0) throw new Error(`بذرة ${seed}، ${yearAt(run.month)}: ضربة خسّرت ${net}`);
            } else if (net < 0) losses++;
          },
        });
      }
    }
    expect(hits).toBeGreaterThan(5000);
    expect(losses).toBeGreaterThan(1000); // والفاشلة تخسّر
  });

  test('سبب الفشل: مهام ما لحقت، أو من غير أهلها، أو النقاد', () => {
    const run = chooseIn(1996, 5000);
    chooseGenre(run, plainCover(run));
    const { project } = run.current!;
    advance(project, project.totalTicks);
    const s = settle(run);
    const cause = (more: object) => verdictOf({ ...run.current!, project: { ...project, review: { ...project.review!, hit: false, ...more } } }, s).cause;
    expect(cause({ score: 3, unfinished: 5, offSkill: 1 })).toBe('late');
    expect(cause({ score: 6, unfinished: 0, offSkill: 5 })).toBe('offSkill');
    expect(cause({ score: 8, unfinished: 1, offSkill: 1 })).toBe('critics');
    expect(cause({ score: 9, hit: true })).toBeNull();
  });
});

describe('الفرصة الأخيرة', () => {
  /** دكّان بعد ما نزل تحت الصفر أول مرة. */
  const rescued = (): Run => {
    const run = chooseIn(1996, 0);
    run.shelf.forEach((g) => (g.sales = 0));
    idle(run);
    return run;
  };

  test('البنك يرجّعه لصفر، واللعبة الجاية عادية وبدون تكلفة، وتنحفظ', () => {
    const run = rescued();
    expect([run.cash, run.chance, run.phase]).toEqual([0, 'now', 'shop']);
    const { cashBefore, sales, salaries, rent, cost, bank } = run.settlement!;
    expect(bank).toBe(salaries + rent + cost - cashBefore - sales);
    nextGame(run);
    expect(reopen(run)).toEqual({ ...run, current: null });
    run.cash = 9999;
    expect(chooseGenre(run, plainCover(run), 'big')).toBe('last');
  });

  test('ضرب = نجا ولو مبيعاته ما تغطي، وما ضرب = أفلس ولو معه فلوس. ومرة وحدة', () => {
    const won = rescued();
    hireAll(won);
    nextGame(won);
    chooseGenre(won, openOf(won)[0]);
    work(won.current!.project);
    const { review } = won.current!.project;
    expect(review!.hit).toBe(true);
    review!.sales = review!.baseSales = 1; // البنك يسد الناقص
    settle(won);
    expect(won).toMatchObject({ cash: 0, chance: 'used', outcome: null, phase: 'shop' });
    expect(won.settlement!.bank).toBeGreaterThan(0);
    nextGame(won);
    idle(won);
    expect(won).toMatchObject({ outcome: 'bankrupt', phase: 'over' });
    expect(won.settlement).toMatchObject({ bank: 0 });
    expect(won.settlement!.cost).toBeGreaterThan(0); // رجعت التكلفة مثل العادة

    const lost = rescued();
    nextGame(lost);
    lost.cash = 9000;
    idle(lost);
    expect(lost).toMatchObject({ outcome: 'bankrupt', phase: 'over', chance: 'used' });
    expect([lost.cash > 0, lost.settlement!.cost, lost.settlement!.bank]).toEqual([true, 0, 0]);
    expect(reopen(lost)).toEqual({ ...lost, current: null });
  });
});

describe('مشروع «اصنع جهازك»', () => {
  const owner = (): Run => Object.assign(shopWhen(6, fromYear(2002), 5000), { centre: true, parts: CONSOLE.PARTS.length });

  test('من الدكّان للطاولة على طول: 15 مهمة، وطاولة كبيرة بدون كيس. ومرة وحدة، وبكل القطع بس', () => {
    expect(canMakeConsole({ ...owner(), parts: 3 })).toBe(false);
    expect(canMakeConsole({ ...owner(), chance: 'now' })).toBe(false);
    const run = owner();
    expect(startConsole(run)).toBe(true);
    const p = run.current!.project;
    expect([run.phase, run.current!.genre, p.totalTicks, p.wanted, p.hitMult]).toEqual(['making', null, 16 * 40, false, SIZES.big.hitMult]);
    expect(SKILLS.map((s) => p.tasks.filter((t) => t.skill === s).length)).toEqual([4, 4, 4, 3]);
    advance(p, p.totalTicks); // فشل: ولا تكلفة
    const games = run.shelf.length;
    settle(run);
    expect(run.settlement!.cost).toBe(0);
    expect([run.shelf.length, run.device!.released, run.device!.hit]).toEqual([games, run.month, false]);
    expect([canMakeConsole(run), startConsole(run)]).toEqual([false, false]);
    expect(reopen(run)).toEqual({ ...run, current: null });
  });

  test('يبيع كل شهر 4 سنين، ومجموعها كبر مبيعات نزوله، وضربته تنحسب', () => {
    const run = owner();
    const hits = hitsOf(run);
    startConsole(run);
    work(run.current!.project, [0.5, 0.5]);
    settle(run);
    const { sales, released, hit } = run.device!;
    expect(hitsOf(run) - hits).toBe(Number(hit));
    const only = productsOf({ shelf: [], device: run.device });
    expect(incomeOf(only, released, released + 48)).toBe(sales);
    expect(incomeOf(only, released + 48, released + 200)).toBe(0);
    for (const m of range(released, released + 47)) expect(incomeOf(only, m, m + 1)).toBeGreaterThan(0);
  });
});

test('الأسماء: بعد الـ64 ينعاد اسم قديم ومعه سنته، وما يتكرر اسم ولو طالت الجولة', () => {
  const run = shopWhen(7, afterGames(2), 5000);
  const known = (name: string) => shelfGame('racing', 1, { name });
  const names = new Set<string>();
  // نصنع سباق ورا سباق: نفتح القفل كل مرة
  for (let i = 0; i < 150; i++) {
    const again: Run = { ...run, shelf: [...[...names].map(known), shelfGame('puzzle', run.month - 1), shelfGame('adventure', run.month)], month: Math.max(monthAt(2030), run.month) + i };
    nextGame(again);
    expect(chooseGenre(again, 'racing')).toBe('ok');
    const { name } = again.current!;
    expect(names.has(name)).toBe(false);
    if (i < 64) expect(name).not.toMatch(/\d/);
    else expect(name).toMatch(new RegExp(`^\\S+ \\S+ ${yearAt(again.month)}$`));
    names.add(name);
  }
  expect(names.size).toBe(150);
});
