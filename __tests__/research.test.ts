/** مركز الأبحاث (3ب، التصميم المعتمد): شراه، ومشروع الأبحاث، واللمبات، والمحرك. */
import { ENGINES, RESEARCH, STUDIO } from '../src/data/balance';
import { alwaysResearch, fullManager, playRun, randomGenre } from '../src/engine/bots';
import { advance, assign, createProject, feedEngine, monthsOf, taskTicks, type ProjectSetup, type Skill } from '../src/engine/project';
import {
  billOf, buyCentre, checkCentre, checkResearch, chooseGenre, createRun, END_MONTH, engineOf, eraAt, expand, hire, LAMPS_MAX, nextGame, researchGap, salariesOf, settle, settleResearch, startResearch, train,
  yearAt, type Run,
} from '../src/engine/run';
import { fromYear, idle, plainCover, play, range, shopWhen, work } from './play';

/** في الدكّان من 1988 ومعه المركز. */
function owner(seed = 4, cash = 900, year = 1988): Run {
  const run = shopWhen(seed, fromYear(year), cash + RESEARCH.PRICE);
  expect(buyCentre(run)).toBe('ok');
  return run;
}

/** يبحث مشروع كامل بالبوت الذكي ويرجع للدكّان. */
function research(run: Run): void {
  expect(startResearch(run)).toBe('ok');
  work(run.lab!);
  settleResearch(run);
}

describe('شراء المركز', () => {
  test('بـ150 مرة وحدة، ومن أول دكّان في 1987 مو قبله، وما فيه غيره يتغير', () => {
    expect(RESEARCH).toMatchObject({ PRICE: 150, OPENS: 1987, MONTHS: 10, TASKS: 10 });
    for (const seed of range(1, 40)) {
      const run = shopWhen(seed, () => true, 900);
      for (; yearAt(run.month) < 1987; play(run, undefined, 900)) {
        const frozen = JSON.stringify(run);
        expect([checkCentre(run), buyCentre(run)]).toEqual(['early', 'early']);
        expect(JSON.stringify(run)).toBe(frozen);
        nextGame(run);
      }
      const before: Run = JSON.parse(JSON.stringify(run));
      expect(buyCentre(run)).toBe('ok');
      expect(run).toEqual({ ...before, cash: before.cash - 150, centre: true });
      expect([checkCentre(run), buyCentre(run)]).toEqual(['own', 'own']);
      expect(run.cash).toBe(before.cash - 150);
    }
  });

  test('149 مقفل وما يتغير شي، و150 بالضبط تمشي. وما ينباع برا الدكّان', () => {
    const run = shopWhen(4, fromYear(1988), 149);
    const frozen = JSON.stringify(run);
    expect([checkCentre(run), buyCentre(run)]).toEqual(['poor', 'poor']);
    expect(JSON.stringify(run)).toBe(frozen);
    run.cash = 150;
    expect([buyCentre(run), run.cash]).toEqual(['ok', 0]);
    const choosing = shopWhen(4, fromYear(1988), 900);
    nextGame(choosing);
    expect(buyCentre(choosing)).toBe('invalid');
    expect(buyCentre(createRun(1))).toBe('invalid');
  });

  test('المحرك يجي معه: مهمة في كل لعبة من اللعبة الجاية، ومعه ما تزيد المصاريف', () => {
    const run = shopWhen(4, fromYear(1988), 900);
    const bill = billOf(run);
    expect(engineOf(run)).toEqual({ level: 0, have: 0, need: 0 });
    buyCentre(run);
    expect([engineOf(run).level, billOf(run)]).toEqual([1, bill]);
    for (let game = 0; game < 2; game++) {
      nextGame(run);
      chooseGenre(run, plainCover(run));
      const p = run.current!.project;
      expect(p.charges).toBe(1); // ترجع كاملة كل لعبة
      expect([feedEngine(p, 0), feedEngine(p, 1)]).toEqual(['ok', 'empty']);
      advance(p, p.totalTicks);
      settle(run);
      run.cash = 900;
    }
  });
});

describe('مشروع الأبحاث', () => {
  test('10 مهام في 10 شهور، بألوان ناسك الحاضرين بالتساوي، وبدون شحنات', () => {
    for (const seed of range(1, 60)) {
      const run = owner(seed, 900, seed % 2 ? 1988 : 1994);
      run.lamps = ENGINES[1].lamps; // المستوى الثالث يحتاج فوق 10
      if (seed % 3 === 0) {
        expand(run);
        run.candidates.slice().forEach((c, i) => hire(run, c.id, 3 + i));
      }
      if (seed % 4 === 0) train(run, 2);
      const era = eraAt(run.month);
      expect(startResearch(run)).toBe('ok');
      const p = run.lab!;
      const team = run.team.filter((m) => !m.training);
      expect([run.phase, run.current, run.settlement, run.candidates]).toEqual(['research', null, null, []]);
      expect([p.tasks.length, p.totalTicks / STUDIO.TICKS_PER_SECOND, p.taskLength, p.charges, p.research]).toEqual([10, 20, era.taskLength, 0, true]);
      expect(p.employees.map((e) => e.name)).toEqual(team.map((m) => m.name));
      // كل موظف له نصيبه: الفرق بينهم مهمة وحدة بالكثير
      const colours = [...new Set(team.map((m) => m.skill))];
      for (const skill of colours) {
        const people = team.filter((m) => m.skill === skill).length;
        const count = p.tasks.filter((t) => t.skill === skill).length;
        expect(count).toBeGreaterThanOrEqual(people * Math.floor(10 / team.length));
        expect(count).toBeLessThanOrEqual(people * Math.ceil(10 / team.length));
      }
      expect(p.tasks.every((t) => colours.includes(t.skill))).toBe(true);
    }
  });

  test('كل مهمة خلصت لمبة، متقنة أو لا، واللي ما خلصت ما تنحسب. وما فيه نقاد ولا مبيعات ولا لعبة على الرف', () => {
    for (const done of [0, 1, 2]) {
      const run = owner();
      const games = run.shelf.length;
      startResearch(run);
      const p = run.lab!;
      for (let i = 0; i < done; i++) {
        const other = p.tasks.find((t) => t.status === 'waiting' && t.skill !== p.employees[i].skill)!;
        expect(assign(p, other.id, i)).toBe('ok');
      }
      advance(p, p.totalTicks);
      expect([p.over, p.review]).toEqual([true, null]);
      const s = settleResearch(run);
      expect(s).toMatchObject({ research: true, months: 10, sales: 0, baseSales: 0, lamps: done });
      expect([run.lamps, run.shelf.length, run.phase]).toEqual([done, games, 'shop']);
    }
  });

  test('التاريخ يمشي والرواتب تنخصم على شهورها، واللي يخلّص بدري يدفع أقل، ودخل ألعابه يمشي، والمتدرب يرجع', () => {
    for (const early of [false, true]) {
      const run = owner(7, 900);
      run.lamps = LAMPS_MAX - 5; // باقي 5 مهام بس
      train(run, 2);
      const { cash, month, jobs } = run;
      const stars = run.team[2].stars;
      const pay = salariesOf(run);
      startResearch(run);
      if (early) work(run.lab!);
      else advance(run.lab!, 1e4);
      const months = monthsOf(run.lab!);
      const s = settleResearch(run);
      if (early) expect(months).toBeLessThan(10);
      else expect(months).toBe(10);
      expect(s.income).toBeGreaterThan(0);
      expect([run.month, run.jobs, s.salaries]).toEqual([month + months, jobs + 1, Math.round(months * pay)]);
      expect(run.cash).toBe(cash + s.income - s.salaries - s.rent);
      expect(run.team[2]).toMatchObject({ training: false, stars: stars + 1 });
      expect(s.graduates).toEqual([2]);
    }
  });

  test('أكثر من مشروع ورا بعض، والمحرك يكبر، ثم «كمل» وما فيه أبحاث', () => {
    expect(ENGINES.map((e) => e.charges)).toEqual([1, 2, 3]);
    const run = owner(5, 5000, 1988);
    const levels: number[] = [];
    const counts: number[] = [];
    while (checkResearch(run) === 'ok') {
      const { have, need } = engineOf(run);
      startResearch(run);
      expect(run.lab!.tasks).toHaveLength(Math.min(10, need - have)); // ما ينزل أكثر من اللي ينقصه
      counts.push(run.lab!.tasks.length);
      run.lab!.tasks.forEach((t) => (t.status = 'done'));
      advance(run.lab!, 1);
      settleResearch(run);
      levels.push(engineOf(run).level);
    }
    const [, two, three] = ENGINES.map((e) => e.lamps);
    expect(counts).toEqual([two, 10, three - 10]);
    expect(levels).toEqual([2, 2, 3]);
    expect([run.lamps, LAMPS_MAX, checkResearch(run), startResearch(run)]).toEqual([two + three, two + three, 'max', 'max']);
    nextGame(run);
    chooseGenre(run, plainCover(run));
    expect(run.current!.project.charges).toBe(3);
  });

  test('بدون مركز، ولا برا الدكّان، ولا إذا ما بقى وقت لعبة بعده: ما يبدأ وما يتغير شي', () => {
    const none = shopWhen(4, fromYear(1988), 900);
    expect([checkResearch(none), startResearch(none)]).toEqual(['none', 'none']);
    const run = owner();
    for (const [month, answer] of [[END_MONTH - 11, 'ok'], [END_MONTH - 10, 'late'], [END_MONTH - 1, 'late']] as const) {
      const late: Run = { ...run, month, shelf: [], cash: 9000 };
      const frozen = JSON.stringify(late);
      expect(checkResearch(late)).toBe(answer);
      if (answer === 'late') expect([startResearch(late), JSON.stringify(late)]).toEqual(['late', frozen]);
    }
    nextGame(run);
    expect([checkResearch(run), startResearch(run)]).toEqual(['invalid', 'invalid']);
  });

  test('ما يغطي الرواتب = مقفل، ودخل ألعابك ينحسب معك', () => {
    const run = owner(4, 0);
    run.shelf = [];
    run.cash = 0;
    expect([checkResearch(run), researchGap(run)]).toEqual(['poor', Math.round(10 * billOf(run))]);
    const earning = owner(4, 0);
    expect(researchGap(earning)).toBeLessThan(Math.round(10 * billOf(earning)));
  });

  test('نفس البذرة = نفس المشروع بالحرف', () => {
    const lab = () => {
      const run = owner(11);
      research(run);
      return JSON.stringify(run);
    };
    expect(lab()).toBe(lab());
  });
});

describe('المحرك على الطاولة', () => {
  const LONG: ProjectSetup = { charges: 2, tasks: Array<Skill>(14).fill('sound') };

  test('المستويات: 1 مع المركز، ثم كل مستوى بلمباته', () => {
    const [, two, three] = ENGINES.map((e) => e.lamps);
    const at = (lamps: number, centre = true) => Object.values(engineOf({ centre, lamps }));
    expect(ENGINES[0]).toEqual({ lamps: 0, charges: 1 });
    expect(at(0, false)).toEqual([0, 0, 0]);
    expect([0, two - 1, two, two + three - 1, two + three].map((n) => at(n))).toEqual([[1, 0, two], [1, two - 1, two], [2, 0, three], [2, three - 1, three], [3, 0, 0]]);
  });

  test('أي لون يخلص بنفس اللحظة متقن، وتنقص شحنة، وبدون شحنة يرفض وما يتغير شي', () => {
    const p = createProject(1, { charges: 2, tasks: ['story', 'code', 'sound', 'art'] });
    expect(feedEngine(p, 0)).toBe('ok');
    expect(p.tasks[0]).toMatchObject({ status: 'done', onSkill: true, employeeId: null });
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

  test('يخلّص آخر مهمة: اللعبة تخلص في الخطوة الجاية. وما يشغل أحد', () => {
    const p = createProject(1, { charges: 1, tasks: ['story'] });
    feedEngine(p, 0);
    advance(p, 1);
    expect(p.review?.score).toBe(STUDIO.SCORE_MAX);
    const q = createProject(5, LONG);
    assign(q, 0, 0);
    const need = taskTicks(q.employees[0], 'sound', 1);
    feedEngine(q, 1);
    advance(q, need - 1);
    expect(q.tasks[0].status).toBe('working');
    advance(q, 1);
    expect(q.tasks[0].status).toBe('done');
  });
});

test('200 جولة تبحث كل ما تقدر: اللمبات = مجموع المشاريع، وما تزيد عن الكل، ولا إفلاس من مشروع أبحاث', () => {
  for (const seed of range(1, 200)) {
    let sum = 0;
    const run = playRun(seed, randomGenre, {
      manager: (r, rng) => {
        fullManager()(r, rng);
        buyCentre(r);
      },
      research: alwaysResearch,
      onSettle: (r) => {
        sum += r.settlement!.lamps;
        expect(r.lamps).toBe(sum);
        if (!r.settlement!.research) return;
        expect(r.cash).toBeGreaterThanOrEqual(0);
        expect(r.outcome).toBeNull();
      },
    });
    expect(run.lamps).toBeLessThanOrEqual(LAMPS_MAX);
  }
});

test('اللي ما يشتري المركز ما يتغير عليه شي: لا لمبة ولا محرك ولا أبحاث', () => {
  for (const seed of range(1, 20)) {
    const run = createRun(seed);
    for (;;) {
      idle(run);
      if (run.outcome) break;
      expect([run.centre, run.lamps, engineOf(run).level, checkResearch(run)]).toEqual([false, 0, 0, 'none']);
      run.cash = 500;
      nextGame(run);
    }
  }
});
