/** قواعد مركز الأبحاث (3ب): اللمبة، والمحرك، والكيس، وخبر اللوحة. */
import { ENGINES, RESEARCH, STUDIO } from '../src/data/balance';
import { fullManager, goodManager, makeByHand, playRun, randomGenre } from '../src/engine/bots';
import {
  advance, assign, assignLamp, createProject, dropLamp, feedEngine, grabLamp, isFree, lampOn, lampTicks, secondsToTicks, taskTicks, type Project, type ProjectSetup, type Skill,
} from '../src/engine/project';
import {
  bagPrice, billOf, buyBag, checkBag, chooseGenre, createRun, engineCharges, engineOf, LAMPS_MAX, nextProject, outlook, researchNews, researchOpen, settle, yearOf, type Run,
} from '../src/engine/run';

const seeds = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const LONG: ProjectSetup = { lampsWanted: 9, charges: 2, tasks: Array<Skill>(14).fill('sound') };
/** مشروع واللمبة رقم n توّها نوّرت. */
function atLamp(n = 0, setup: ProjectSetup = LONG, seed = 5): Project {
  const p = createProject(seed, setup);
  advance(p, p.lamps.at[n]);
  return p;
}

/** في الدكّان بعد المشروع رقم index. */
function shopAfter(index: number, cash = 500, seed = 4): Run {
  const run = createRun(seed);
  for (;;) {
    makeByHand(run, run.covers.find((c) => !c.locked)!.genre, { rngState: seed });
    settle(run);
    if (run.index === index) break;
    run.cash = 500;
    nextProject(run);
  }
  run.cash = cash;
  return run;
}

describe('اللمبة', () => {
  test('3 مرات عند 20 و45 و70٪ (± نص ثانية)، وتبقى 4.5 ثانية بالضبط، وما تتداخل', () => {
    const shift = new Set<number>();
    for (const seed of seeds(200)) {
      const p = createProject(seed, LONG);
      expect(p.lamps.at).toHaveLength(3);
      p.lamps.at.forEach((at, i) => {
        const off = at - RESEARCH.LAMP_AT[i] * p.totalTicks;
        shift.add(Math.round(off));
        expect(Math.abs(off)).toBeLessThanOrEqual(secondsToTicks(0.5) + 0.5);
      });
      const on: number[] = [];
      while (!p.review) {
        if (lampOn(p)) on.push(p.tick);
        advance(p, 1);
      }
      expect(on).toEqual(p.lamps.at.flatMap((at) => Array.from({ length: secondsToTicks(4.5) }, (_, k) => at + k)));
      expect(p.lamps.caught).toBe(0);
    }
    expect(shift.size).toBeGreaterThan(10); // مو نفس اللحظة كل لعبة
  });

  test('أي موظف فاضي، أي لون، وتاخذ منه وقت مهمة من تخصصه. وتنحسب أول ما ياخذها', () => {
    for (const stars of [1, 2, 3]) {
      for (const skill of ['code', 'art', 'sound', 'story'] as const) {
        const p = atLamp(0, { ...LONG, team: [{ skill, stars }], taskLength: 1.5 });
        expect(assignLamp(p, 0)).toBe('ok');
        expect(p.lamps.caught).toBe(1);
        expect(lampOn(p)).toBe(false);
        const need = lampTicks(p.employees[0], 1.5);
        expect(need).toBe(taskTicks({ skill, stars }, skill, 1.5));
        advance(p, need - 1);
        expect([isFree(p.employees[0]), assign(p, 0, 0)]).toEqual([false, 'busy']);
        advance(p, 1);
        expect([isFree(p.employees[0]), assign(p, 0, 0)]).toEqual([true, 'ok']);
      }
    }
  });

  test('المشغول يرفضها وتبقى منوّرة، والمطفية ما تنعطى', () => {
    const p = atLamp();
    assign(p, 0, 0);
    expect(grabLamp(p)).toBe(true);
    expect(assignLamp(p, 0)).toBe('busy');
    dropLamp(p);
    expect([lampOn(p), p.lamps.caught]).toEqual([true, 0]);
    expect(assignLamp(p, 99)).toBe('invalid');
    advance(p, secondsToTicks(4.5));
    expect([lampOn(p), grabLamp(p), assignLamp(p, 1)]).toEqual([false, false, 'off']);
  });

  test('بيده وقت ما تطفي: تبقى معه لين يفلتها. على موظف تنحسب، وبرا تطفي', () => {
    const hold = () => {
      const p = atLamp();
      grabLamp(p);
      advance(p, secondsToTicks(5));
      expect(lampOn(p)).toBe(true);
      return p;
    };
    const given = hold();
    expect([assignLamp(given, 1), given.lamps.caught]).toEqual(['ok', 1]);
    const out = hold();
    dropLamp(out);
    expect([lampOn(out), out.lamps.caught]).toEqual([false, 0]);
    advance(out, out.lamps.at[1] - out.tick);
    expect(lampOn(out)).toBe(true); // الجاية تجي في وقتها
  });

  test('خلصت اللعبة وهو ما خلّصها: ما تضيع، وما تأخّر النهاية، ولا تدخل في الدرجة', () => {
    const setup: ProjectSetup = { lampsWanted: 9, team: [{ skill: 'code', stars: 3 }, { skill: 'art', stars: 1 }], tasks: ['code', 'code'] };
    const p = createProject(1, setup);
    advance(p, p.lamps.at[0]);
    expect(assignLamp(p, 1)).toBe('ok');
    assign(p, 0, 0);
    advance(p, taskTicks(p.employees[0], 'code', 1));
    assign(p, 1, 0);
    p.employees[1].workNeeded = 1e6;
    advance(p, taskTicks(p.employees[0], 'code', 1));
    expect(p.review).toMatchObject({ score: 10, onSkill: 2, offSkill: 0, unfinished: 0 });
    expect(p.lamps.caught).toBe(1);
    expect(p.employees.every(isFree)).toBe(true);
  });

  test('من مشروع 1989 مو قبله، وتوقف لما تكمل الاختراعات', () => {
    for (const [index, lamps, count] of [[1, 0, 0], [2, 0, 3], [2, LAMPS_MAX - 2, 2], [2, LAMPS_MAX, 0]]) {
      const run = shopAfter(index - 1);
      run.lamps = lamps;
      nextProject(run);
      expect(yearOf(run.index)).toBe(1985 + index * 2);
      chooseGenre(run, run.covers.find((c) => !c.locked)!.genre);
      expect(run.current!.project.lamps.at).toHaveLength(count);
    }
  });

  test('الحساب يجمعها: 200 جولة باللمبات، والمجموع = لمبات الألعاب + الأكياس', () => {
    for (const seed of seeds(200)) {
      let sum = 0;
      const run = playRun(seed, randomGenre, {
        lamp: seed % 2 ? 'all' : 'balanced',
        manager: (r, rng) => {
          sum += r.settlement!.lamps;
          expect(r.lamps).toBe(sum);
          fullManager(r, rng);
          sum += r.bags;
        },
      });
      expect(run.lamps).toBe(Math.min(LAMPS_MAX, sum + run.settlement!.lamps));
    }
  });
});

describe('المحرك', () => {
  test('المستويات بالترتيب: 4 / 12 / 20 لمبة، و1 / 2 / 3 شحنات', () => {
    expect(ENGINES).toEqual([{ lamps: 4, charges: 1 }, { lamps: 12, charges: 2 }, { lamps: 20, charges: 3 }]);
    expect([0, 3, 4, 15, 16, 35, 36].map((n) => [engineOf(n).level, engineOf(n).have, engineOf(n).need, engineCharges(n)])).toEqual([
      [0, 0, 4, 0], [0, 3, 4, 0], [1, 0, 12, 1], [1, 11, 12, 1], [2, 0, 20, 2], [2, 19, 20, 2], [3, 0, 0, 3],
    ]);
  });

  test('أي لون يخلص بنفس اللحظة متقن، وتنقص شحنة، وبدون شحنة يرفض وما يتغير شي', () => {
    const p = createProject(1, { charges: 2, tasks: ['story', 'code', 'sound', 'art'] });
    expect(feedEngine(p, 0)).toBe('ok');
    expect(p.tasks[0]).toMatchObject({ status: 'done', onSkill: true });
    expect(p.tick).toBe(0);
    assign(p, 1, 0);
    expect([feedEngine(p, 0), feedEngine(p, 1), feedEngine(p, 77), p.charges]).toEqual(['taken', 'taken', 'invalid', 1]);
    expect(feedEngine(p, 2)).toBe('ok');
    const frozen = JSON.stringify(p);
    expect(feedEngine(p, 3)).toBe('empty');
    expect(JSON.stringify(p)).toBe(frozen);
    advance(p, p.totalTicks);
    expect(p.review).toMatchObject({ onSkill: 3, unfinished: 1 });
    expect(feedEngine(p, 3)).toBe('over');
  });

  test('يخلّص آخر مهمة: اللعبة تخلص في الخطوة الجاية', () => {
    const p = createProject(1, { charges: 1, tasks: ['story'] });
    feedEngine(p, 0);
    advance(p, 1);
    expect(p.review?.score).toBe(STUDIO.SCORE_MAX);
  });

  test('الشحنات ترجع كاملة كل لعبة، ويبدأ من اللعبة اللي بعد ما تمتلي اللوحة', () => {
    const run = shopAfter(3);
    run.lamps = 3;
    nextProject(run);
    const open = () => run.covers.find((c) => !c.locked)!.genre;
    chooseGenre(run, open());
    const p = run.current!.project;
    advance(p, p.lamps.at[0]);
    expect([assignLamp(p, 0), p.charges]).toEqual(['ok', 0]); // امتلت وسط الصناعة: ينتظر
    advance(p, p.totalTicks);
    settle(run);
    expect([run.lamps, researchNews(run)]).toEqual([4, 1]);
    run.cash = 500;
    for (let game = 0; game < 2; game++) {
      nextProject(run);
      chooseGenre(run, open());
      const q = run.current!.project;
      expect(q.charges).toBe(1);
      feedEngine(q, 0);
      expect(q.charges).toBe(0);
      advance(q, q.totalTicks);
      settle(run);
      run.cash = 500;
    }
  });
});

describe('الكيس', () => {
  test('60 ثم 120 ثم 240 في نفس الزيارة، ويرجع 60 الزيارة الجاية', () => {
    const run = shopAfter(1, 420);
    for (const [price, cash] of [[60, 360], [120, 240], [240, 0]]) {
      expect([bagPrice(run), buyBag(run), run.cash]).toEqual([price, 'ok', cash]);
    }
    expect([run.bags, run.lamps, checkBag(run)]).toEqual([3, 3, 'poor']);
    run.cash = 500;
    nextProject(run);
    makeByHand(run, run.covers[0].locked ? run.covers[1].genre : run.covers[0].genre, { rngState: 1 });
    settle(run);
    expect([run.bags, bagPrice(run)]).toEqual([0, 60]);
  });

  test('59 مقفل وما يتغير شي، و60 بالضبط تمشي. والمعاينة = اللي يصير', () => {
    const run = shopAfter(1, 59);
    const frozen = JSON.stringify(run);
    expect([checkBag(run), buyBag(run)]).toEqual(['poor', 'poor']);
    expect(JSON.stringify(run)).toBe(frozen);
    run.cash = 60;
    const look = outlook(run, { cash: -bagPrice(run) });
    expect(buyBag(run)).toBe('ok');
    expect(outlook(run)).toEqual(look);
    expect([run.cash, billOf(run)]).toEqual([0, look.bill]);
  });

  test('ما ينباع قبل ما يفتح المركز، ولا برا الدكّان، ولا بعد ما تكمل الاختراعات', () => {
    const early = shopAfter(0);
    expect([researchOpen(early), buyBag(early)]).toEqual([false, 'early']);
    const run = shopAfter(1);
    expect(researchOpen(run)).toBe(true);
    run.lamps = LAMPS_MAX - 1;
    expect([buyBag(run), buyBag(run), run.lamps]).toEqual(['ok', 'max', LAMPS_MAX]);
    nextProject(run);
    expect(buyBag(run)).toBe('invalid');
  });

  test('خبر اللوحة: أول ما تفتح مرة وحدة، ووصول المحرك وكبره، والكيس ما يعيد خبر قديم', () => {
    const run = shopAfter(0);
    expect(researchNews(run)).toBeNull();
    nextProject(run);
    makeByHand(run, run.covers.find((c) => !c.locked)!.genre, { rngState: 1 });
    settle(run);
    expect(researchNews(run)).toBe('open');
    nextProject(run);
    makeByHand(run, run.covers.find((c) => !c.locked)!.genre, { rngState: 1 }, undefined, 'all');
    settle(run);
    expect(run.settlement!.lamps).toBeGreaterThan(0);
    expect(researchNews(run)).toBeNull();
    for (const [lamps, news] of [[4, 1], [16, 2], [36, 3], [5, run.settlement!.lamps > 1 ? 1 : null], [12, null]] as const) {
      expect(researchNews({ ...run, lamps })).toBe(news);
      expect(researchNews({ ...run, lamps: Math.min(LAMPS_MAX, lamps) + 1, bags: 1 })).toBe(news);
    }
  });
});

test('بوت بدون لمبة ولا كيس ما يلمس الأبحاث: «القديم» يبقى هو القديم', () => {
  for (const seed of seeds(30)) {
    const run = playRun(seed, randomGenre, { manager: goodManager() });
    expect([run.lamps, run.bags]).toEqual([0, 0]);
  }
});
