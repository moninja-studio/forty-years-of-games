/** الجولة: اختيار النوع، والحساب، والتدريب، والرف، والنهاية، وبوتات اختيار النوع (المرحلة 2أ). الشركة في company.test.ts. */
import { ERAS, RUN, STUDIO } from '../src/data/balance';
import { GAME_NAMES } from '../src/data/gameNames';
import { bestGenre, goodManager, HUMAN_HAND, makeByHand, playRun, randomGenre, runHitRate, type GenrePolicy } from '../src/engine/bots';
import { pick } from '../src/engine/rng';
import { advance, assign, secondsToTicks, SKILLS, step } from '../src/engine/project';
import {
  checkTrain, chooseGenre, createRun, eraOf, expand, hire, hitsOf, mixCounts, nextProject, presentTeam, projectsLeft, RUN_PROJECTS, salariesOf, seatsOf,
  settle, train, yearOf,
  type Genre, type Run,
} from '../src/engine/run';

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);
const PIXEL = ERAS[0];
/** أول مشروع في 2001. */
const DEPTH = 8;

/** يخلّص المشروع الحالي بدون ولا سحبة (أسوأ لعبة ممكنة) ويحاسب. */
/** أول غلاف مفتوح وما يلمع: مبيعاته على الجدول بدون «مرة ونص». */
const plainCover = (run: Run): Genre => run.covers.find((c) => !c.locked && c.genre !== run.wanted)!.genre;

function idle(run: Run, genre?: Genre): void {
  const g = genre ?? plainCover(run);
  expect(chooseGenre(run, g)).toBe('ok');
  advance(run.current!.project, run.current!.project.totalTicks);
  settle(run);
}

/** يخلّص المشروع الحالي بالبوت الذكي ويحاسب. */
function play(run: Run, genre?: Genre): void {
  const g = genre ?? run.covers.find((c) => !c.locked)!.genre;
  makeByHand(run, g, { rngState: run.seed });
  settle(run);
}

describe('بداية الجولة', () => {
  test('1985، والرصيد 100، ونفس فريق المرحلة 1، وكل الأنواع مفتوحة', () => {
    const run = createRun(1);
    expect(yearOf(run.index)).toBe(1985);
    expect(run.cash).toBe(100);
    expect(run.team.map((m) => [m.skill, m.stars])).toEqual([['code', 1], ['code', 1], ['art', 1]]);
    expect(new Set(run.team.map((m) => m.name)).size).toBe(3);
    expect(run.covers.map((c) => [c.genre, c.locked])).toEqual([['racing', false], ['adventure', false], ['puzzle', false]]);
    expect(run.shelf).toEqual([]);
    expect(run.hq).toBe(0);
    expect(run.candidates).toEqual([]);
    expect(RUN_PROJECTS).toBe(12);
  });
});

describe('المعيار 2: نفس البذرة ونفس الاختيارات والحركات = نفس الجولة بالحرف', () => {
  test('إعادة الجولة كاملة من سجل الاختيارات والسحبات والتوسعة والتوظيف والتدريب', () => {
    let hired = 0;
    let floors = 0;
    for (const seed of [1, 7, 42, 99, 1234]) {
      const choices: Genre[] = [];
      const logs: { tick: number; taskId: number; employeeId: number }[][] = [];
      const shops: { expanded: boolean; hired: [name: string, desk: number][]; trained: number[] }[] = [];
      const spy: GenrePolicy = (run, rng, hand) => {
        const g = randomGenre(run, rng, hand);
        choices.push(g);
        return g;
      };
      const manage = goodManager();
      const played = playRun(seed, spy, {
        manager: (run, rng) => {
          logs.push(run.current!.project.log);
          const { hq, team } = run;
          const before = team.length;
          manage(run, rng);
          shops.push({
            expanded: run.hq > hq,
            hired: run.team.slice(before).map((m) => [m.name, m.desk]),
            trained: run.team.filter((m) => m.training).map((m) => m.id),
          });
        },
      });
      logs.push(played.current!.project.log);

      const again = createRun(seed);
      choices.forEach((genre, i) => {
        expect(chooseGenre(again, genre)).toBe('ok');
        const p = again.current!.project;
        let k = 0;
        while (!p.review) {
          while (k < logs[i].length && logs[i][k].tick === p.tick) {
            expect(assign(p, logs[i][k].taskId, logs[i][k].employeeId)).toBe('ok');
            k++;
          }
          step(p);
        }
        settle(again);
        if (again.outcome) return;
        if (shops[i].expanded) expect(expand(again)).toBe('ok');
        for (const [name, desk] of shops[i].hired) {
          expect(hire(again, again.candidates.find((c) => c.name === name)!.id, desk)).toBe('ok');
          hired++;
        }
        for (const id of shops[i].trained) expect(train(again, id)).toBe('ok');
        nextProject(again);
      });
      expect(again.outcome).toBe('finished');
      expect(JSON.stringify(again)).toBe(JSON.stringify(played));
      floors += again.hq === 2 ? 1 : 0;
    }
    // المحل باثنين في كل جولة، والدور في بعضها
    expect(hired).toBeGreaterThan(5 * 2);
    expect(floors).toBeGreaterThan(0);
  });

  test('بذرة ثانية تطلع جولة ثانية', () => {
    expect(JSON.stringify(playRun(1, bestGenre).shelf)).not.toBe(JSON.stringify(playRun(2, bestGenre).shelf));
  });
});

describe('الأغلفة: الخلطة والقفل', () => {
  test('عصر البكسل: خلطة كل نوع تطابق نسبها بفرق مهمة وحدة، ومهمة وحدة تنتقل في الاتجاهين', () => {
    for (const { genre, mix } of PIXEL.genres) {
      const seen = new Set<number>();
      for (const s of SEEDS) {
        const cover = createRun(s).covers.find((c) => c.genre === genre)!;
        expect(cover.tasks).toHaveLength(PIXEL.taskCount);
        for (const skill of ['code', 'art'] as const) {
          const n = cover.tasks.filter((t) => t === skill).length;
          expect(Math.abs(n - (mix[skill]! * PIXEL.taskCount) / 100)).toBeLessThanOrEqual(1);
          if (skill === 'code') seen.add(n);
        }
      }
      const base = (mix.code! * PIXEL.taskCount) / 100;
      expect([...seen].sort()).toEqual([base - 1, base + 1]);
    }
  });

  test('ولا غلافين معروضين مع بعض بنفس الخلطة (وإلا الاختيار بينهم بلا معنى)', () => {
    const recipe = (tasks: readonly string[]) => SKILLS.map((s) => tasks.filter((t) => t === s).length).join('/');
    let same = 0;
    let shown = 0;
    for (let s = 1; s <= 1000; s++) {
      const run = createRun(s);
      for (;;) {
        shown++;
        if (new Set(run.covers.map((c) => recipe(c.tasks))).size < run.covers.length) same++;
        idle(run);
        if (run.outcome) break;
        run.cash = 100; // ما نبي إفلاس: نبي نشوف الأغلفة في كل المشاريع، ومنها أربعة أنواع في 1993 وخمسة في 2001
        nextProject(run);
      }
    }
    expect(shown).toBe(1000 * RUN_PROJECTS);
    expect(same).toBe(0);
  });

  test('التقريب يجمع دايماً لعدد المهام', () => {
    for (const total of [7, 10, 13, 14, 15]) {
      for (const mix of [{ code: 70, art: 30 }, { code: 50, art: 50 }, { code: 35, art: 65 }]) {
        expect([...mixCounts(mix, total).values()].reduce((a, b) => a + b, 0)).toBe(total);
      }
    }
  });

  test('مهام الغلاف هي نفسها اللي تنكب على الطاولة، بعددها ولونها', () => {
    for (const s of SEEDS) {
      const run = createRun(s);
      const cover = run.covers[s % 3];
      chooseGenre(run, cover.genre);
      expect(run.current!.project.tasks.map((t) => t.skill)).toEqual(cover.tasks);
    }
  });

  test('النوع الأخير مقفل، والمحرك يرفضه وما يتغير شي، ويرجع بعد مشروع', () => {
    const run = createRun(3);
    play(run, 'racing');
    nextProject(run);
    expect(run.covers.map((c) => c.locked)).toEqual([true, false, false]);
    const before = JSON.stringify(run);
    expect(chooseGenre(run, 'racing')).toBe('locked');
    expect(JSON.stringify(run)).toBe(before);
    play(run, 'puzzle');
    nextProject(run);
    expect(run.covers.map((c) => c.locked)).toEqual([false, false, true]);
    expect(chooseGenre(run, 'racing')).toBe('ok');
  });

  test('من 2001 آخر نوعين مقفلين: دايماً ثلاثة مفتوحة، والاثنين هم آخر لعبتين على الرف', () => {
    for (const s of SEEDS.slice(0, 40)) {
      const run = createRun(s);
      const rng = { rngState: s };
      for (;;) {
        const locked = run.covers.filter((c) => c.locked).map((c) => c.genre);
        const recent = run.shelf.slice(run.index < DEPTH ? -1 : -2).map((g) => g.genre);
        expect(new Set(locked)).toEqual(new Set(recent));
        if (run.index >= DEPTH) {
          expect(locked).toHaveLength(2);
          for (const g of locked) expect(chooseGenre(run, g)).toBe('locked');
        }
        idle(run, pick(rng, run.covers.filter((c) => !c.locked)).genre);
        if (run.outcome === 'finished') break;
        Object.assign(run, { cash: 100, outcome: null, phase: 'shop' });
        nextProject(run);
      }
    }
  });

  test('ما ينختار نوع ثاني وسط الصناعة', () => {
    const run = createRun(3);
    chooseGenre(run, 'racing');
    expect(chooseGenre(run, 'puzzle')).toBe('invalid');
    expect(run.current!.genre).toBe('racing');
  });
});

describe('الحساب', () => {
  test('الرصيد = اللي قبله + المبيعات − الرواتب (30 × النجوم)، وينتقل للمشروع الجاي', () => {
    const run = createRun(5);
    for (;;) {
      expect(eraOf(run.index).salesMult).toBe(run.index < 4 ? 1 : run.index < 8 ? 1.2 : 1.75);
      const cashBefore = run.cash;
      const stars = run.team.reduce((n, m) => n + m.stars, 0);
      play(run);
      const s = run.settlement!;
      expect(s).toMatchObject({ cashBefore, salaries: 30 * stars, rent: 0, sales: run.current!.project.review!.sales });
      expect(run.cash).toBe(cashBefore + s.sales - 30 * stars);
      expect(s.cashAfter).toBe(run.cash);
      if (run.outcome) break;
      const cash = run.cash;
      nextProject(run);
      expect(run.cash).toBe(cash);
    }
  });

  test('ما ينحسب المشروع قبل ما يخلص، ولا مرتين', () => {
    const run = createRun(5);
    expect(() => settle(run)).toThrow();
    chooseGenre(run, 'racing');
    expect(() => settle(run)).toThrow();
    advance(run.current!.project, 9999);
    settle(run);
    expect(() => settle(run)).toThrow();
    expect(run.shelf).toHaveLength(1);
  });
});

describe('الربط: اللي ينتقل واللي يبدأ من جديد', () => {
  test('الرصيد والموظفين ونجومهم والرف والسنة تنتقل، والمهام والوقت تبدأ من جديد', () => {
    for (const seed of SEEDS.slice(0, 40)) {
      const run = createRun(seed);
      const people = run.team.map((m) => [m.id, m.name, m.skill]);
      for (let i = 0; ; i++) {
        expect(yearOf(run.index)).toBe(1985 + 2 * i);
        expect(projectsLeft(run)).toBe(RUN_PROJECTS - 1 - i);
        expect(run.shelf).toHaveLength(i);
        play(run);
        const { genre, name, project } = run.current!;
        const review = project.review!;
        expect(run.shelf[i]).toEqual({ genre, name, year: 1985 + 2 * i, average: review.average, hit: review.hit });
        // نفس الأشخاص على نفس المكاتب، والمشروع نفسه يشتغل بهم
        expect(run.team.map((m) => [m.id, m.name, m.skill])).toEqual(people);
        expect(project.employees.map((e) => [e.name, e.skill])).toEqual(people.map((x) => x.slice(1)));
        if (run.outcome) break;
        const kept = JSON.stringify([run.cash, run.team, run.shelf]);
        nextProject(run);
        expect(JSON.stringify([run.cash, run.team, run.shelf])).toBe(kept);
        // الطاولة من جديد
        expect(run.current).toBeNull();
        const copy: Run = JSON.parse(JSON.stringify(run));
        chooseGenre(copy, copy.covers.find((c) => !c.locked)!.genre);
        const next = copy.current!.project;
        expect(next.tick).toBe(0);
        expect(next.totalTicks).toBe(secondsToTicks(eraOf(run.index).seconds));
        expect(next.log).toEqual([]);
        expect(next.tasks.every((t) => t.status === 'waiting')).toBe(true);
        expect(next.employees.every((e) => e.taskId === null)).toBe(true);
      }
      expect(run.shelf).toHaveLength(RUN_PROJECTS);
    }
  });
});

describe('التدريب', () => {
  test('يكلّف 60، ويغيب مشروع واحد بالضبط، ويرجع بنجمة، وراتبه يزيد بعدها', () => {
    const run = createRun(8);
    play(run);
    const cash = run.cash;
    expect(train(run, 2)).toBe('ok');
    expect(run.cash).toBe(cash - RUN.TRAIN_COST);
    expect(RUN.TRAIN_COST).toBe(60);
    expect(train(run, 2)).toBe('away');
    expect(run.cash).toBe(cash - RUN.TRAIN_COST);

    nextProject(run);
    expect(run.team[2]).toMatchObject({ training: true, stars: 1 });
    expect(presentTeam(run).map((m) => m.id)).toEqual([0, 1]);
    // مكتبه فاضي، والباقي على مكاتبهم بأرقامهم داخل المشروع. النسخة ما تتغير لما يرجع.
    const seats = seatsOf(run);
    expect(seats.map((x) => x!.employeeId)).toEqual([0, 1, null]);
    play(run);
    // غاب عن المشروع، وراتبه انحسب على نجمته القديمة
    expect(run.current!.project.employees.map((e) => e.name)).toEqual([run.team[0].name, run.team[1].name]);
    expect(run.settlement!.salaries).toBe(90);
    expect(run.settlement!.graduates).toEqual([2]);
    expect(seats[2]).toMatchObject({ training: true, stars: 1 });
    expect(run.team[2]).toMatchObject({ training: false, stars: 2 });
    expect(salariesOf(run)).toBe(120);

    nextProject(run);
    play(run);
    expect(run.current!.project.employees.map((e) => e.stars)).toEqual([1, 1, 2]);
    expect(run.settlement!.graduates).toEqual([]);
  });

  test('المتدرب مو آخر واحد في الترتيب: كل مكتب يشير لصاحبه الصح داخل المشروع', () => {
    const run = createRun(8);
    play(run);
    train(run, 0);
    nextProject(run);
    const seats = seatsOf(run);
    expect(seats.map((x) => x!.employeeId)).toEqual([null, 0, 1]);
    chooseGenre(run, run.covers.find((c) => !c.locked)!.genre);
    for (const s of seats) if (s!.employeeId !== null) expect(run.current!.project.employees[s!.employeeId].name).toBe(s!.name);
  });

  test('ما ينقبل: 3 نجوم، أو الرصيد ما يكفي، أو آخر واحد في الدكّان، أو برا الدكّان', () => {
    const run = createRun(8);
    expect(train(run, 0)).toBe('invalid'); // لسه في الاختيار
    play(run);
    run.team[0].stars = STUDIO.STARS_MAX;
    expect(train(run, 0)).toBe('max');
    run.cash = RUN.TRAIN_COST - 1;
    expect(train(run, 1)).toBe('poor');
    run.cash = RUN.TRAIN_COST * 3;
    expect(train(run, 1)).toBe('ok');
    expect(train(run, 2)).toBe('ok');
    run.team[0].stars = 1;
    expect(checkTrain(run, 0)).toBe('last');
    expect(train(run, 0)).toBe('last');
    expect(train(run, 9)).toBe('invalid');
    expect(run.cash).toBe(RUN.TRAIN_COST);
  });

  test('النجوم ما تعدّي 3 حتى مع التدريب كل مرة', () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const run = playRun(seed, bestGenre, {
        manager: (r) => {
          r.cash += 1000;
          for (const m of r.team) train(r, m.id);
        },
      });
      for (const m of run.team) expect(m.stars).toBeLessThanOrEqual(STUDIO.STARS_MAX);
      expect(Math.max(...run.team.map((m) => m.stars))).toBeGreaterThan(1);
    }
  });
});

describe('الأسماء والرف', () => {
  test('الاسم كلمتين من قائمتين نوعه، وما يتكرر في الجولة', () => {
    for (const s of SEEDS) {
      const run = playRun(s, randomGenre);
      expect(new Set(run.shelf.map((g) => g.name)).size).toBe(run.shelf.length);
      for (const g of run.shelf) {
        const { first, second } = GAME_NAMES[g.genre];
        expect(first.some((a) => second.some((b) => `${a} ${b}` === g.name))).toBe(true);
      }
    }
  });

  test('حتى لو كل الأسماء طلعت إلا واحد، ياخذ الباقي', () => {
    const run = createRun(1);
    const { first, second } = GAME_NAMES.racing;
    const all = first.flatMap((a) => second.map((b) => `${a} ${b}`));
    run.shelf = all.slice(1).map((name) => ({ genre: 'racing', name, year: 1985, average: 5, hit: false }));
    chooseGenre(run, 'racing');
    expect(run.current!.name).toBe(all[0]);
  });
});

describe('النهاية', () => {
  test('12 مشروع بدون إفلاس (1985–2007) = فوز، وما فيه مشروع بعدها', () => {
    const run = playRun(4, bestGenre);
    expect(run.outcome).toBe('finished');
    expect(run.phase).toBe('over');
    expect(run.shelf.map((g) => g.year)).toEqual([1985, 1987, 1989, 1991, 1993, 1995, 1997, 1999, 2001, 2003, 2005, 2007]);
    expect(hitsOf(run)).toBe(run.shelf.filter((g) => g.average >= STUDIO.HIT_AVERAGE).length);
    expect(nextProject(run)).toBe(false);
    expect(train(run, 0)).toBe('invalid');
    expect(expand(run)).toBe('invalid');
    expect(run.candidates).toEqual([]);
  });

  test('اللي ما يشتغل يفلس: الرصيد تحت الصفر بعد الرواتب يوقف الجولة', () => {
    const run = createRun(4);
    idle(run); // 100 + 20 − 90 = 30
    expect(run.cash).toBe(30);
    expect(run.outcome).toBeNull();
    nextProject(run);
    idle(run); // 30 + 20 − 90 = −40
    expect(run.cash).toBe(-40);
    expect(run.outcome).toBe('bankrupt');
    expect(run.phase).toBe('over');
    expect(run.shelf).toHaveLength(2);
    expect(nextProject(run)).toBe(false);
  });

  test('الصفر بالضبط ما هو إفلاس', () => {
    const run = createRun(4);
    run.cash = 70; // 70 + 20 − 90 = 0
    idle(run);
    expect(run.cash).toBe(0);
    expect(run.outcome).toBeNull();
  });
});

/** معايير 2أ عن عصر البكسل بنفس الفريق: أول 4 مشاريع بدون توظيف ولا تدريب ولا توسعة. */
const PIXEL_ONLY = { projects: PIXEL.projects };

describe('المعيار 4 (2أ): بوتات اختيار النوع على 200 بذرة، أول 4 مشاريع، سحبة كل 0.8–1.6 ث', () => {
  test('بوت الأنسب ما يغيّر الجولة وهو يجرب، وما يختار المقفل', () => {
    const run = createRun(11);
    play(run, 'racing');
    nextProject(run);
    const before = JSON.stringify(run);
    expect(bestGenre(run, { rngState: 1 }, HUMAN_HAND)).not.toBe('racing');
    expect(JSON.stringify(run)).toBe(before);
  });

  test('الأنسب أعلى من العشوائي بـ15 نقطة أو أكثر، وضرباته بين 50٪ و80٪', () => {
    expect([RUN.BOT_DRAG_SECONDS_MIN, RUN.BOT_DRAG_SECONDS_MAX]).toEqual([0.8, 1.6]);
    const best = SEEDS.map((s) => playRun(s, bestGenre, PIXEL_ONLY));
    const random = SEEDS.map((s) => playRun(s, randomGenre, PIXEL_ONLY));
    const pct = (n: number) => `${(n * 100).toFixed(1)}٪`;
    const line = (name: string, runs: Run[]) => {
      const games = runs.flatMap((r) => r.shelf);
      const byGenre = PIXEL.genres.map(({ genre }) => {
        const g = games.filter((x) => x.genre === genre);
        return `${genre} اختاره ${pct(g.length / games.length)} وضرب ${pct(g.filter((x) => x.hit).length / (g.length || 1))}`;
      });
      const cash = runs.reduce((n, r) => n + r.cash, 0) / runs.length;
      const broke = runs.filter((r) => r.outcome === 'bankrupt').length / runs.length;
      return `  ${name}: ضربات ${pct(runHitRate(runs))}، الرصيد آخر الجولة ${cash.toFixed(0)}، إفلاس ${pct(broke)}\n    ${byGenre.join('، ')}`;
    };
    const diff = runHitRate(best) - runHitRate(random);
    console.log(`بوتات اختيار النوع (200 جولة × 4 مشاريع):\n${line('الأنسب', best)}\n${line('عشوائي', random)}\n  الفرق: ${(diff * 100).toFixed(1)} نقطة`);
    expect(best.every((r) => r.shelf.length === 4)).toBe(true);
    expect(diff).toBeGreaterThanOrEqual(0.15);
    expect(runHitRate(best)).toBeGreaterThanOrEqual(0.5);
    expect(runHitRate(best)).toBeLessThanOrEqual(0.8);
  });
});
