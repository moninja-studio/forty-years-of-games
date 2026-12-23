/** الشركة (2ب و3أ): المرشّحين والتوظيف وتحذير آخر مكتب، والتوسعة والإيجار، وعصرا 1993 و2001. بوتات الإدارة في managers*.test.ts. */
import { ERAS, HQS, RUN } from '../src/data/balance';
import { makeByHand } from '../src/engine/bots';
import { SKILLS, type Skill } from '../src/engine/project';
import {
  billOf, checkExpand, chooseGenre, createRun, emptyDesks, eraOf, eraOfYear, eraSkills, eraStart, expand, hire, hqOf, lastDeskWarning, mixCounts, nextHq, nextProject, presentTeam, salariesOf,
  RUN_PROJECTS, seatsOf, settle, train, yearOf, type Run,
} from '../src/engine/run';

const [PIXEL, MUSIC, DEPTH] = ERAS;
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const SEEDS = range(1, 200);

/** يلعب المشروع الحالي بالبوت الذكي، وفلوسه ما تنقص عن cash (إلا إذا خلصت الجولة). */
function play(run: Run, cash = 0): void {
  makeByHand(run, run.covers.find((c) => !c.locked)!.genre, { rngState: run.seed });
  settle(run);
  if (!run.outcome) run.cash = Math.max(run.cash, cash);
}

/** في الدكّان بعد المشروع رقم index، ومعه رصيد. */
function shopAfter(seed: number, index: number, cash = 500): Run {
  const run = createRun(seed);
  for (;;) {
    play(run, cash);
    if (run.index === index) {
      run.cash = cash;
      return run;
    }
    nextProject(run);
  }
}

describe('التوسعة', () => {
  test('دكّان 3 مكاتب ببلاش ← محل 5 مكاتب بـ350 وإيجار 30، ومرة وحدة', () => {
    expect(HQS.slice(0, 2)).toEqual([{ desks: 3, rent: 0, price: 0, opens: 1985 }, { desks: 5, rent: 30, price: 350, opens: 1985 }]);
    const run = shopAfter(3, 0, 600);
    const bill = billOf(run);
    expect(emptyDesks(run)).toEqual([]);
    expect(expand(run)).toBe('ok');
    expect(run.cash).toBe(250);
    expect(hqOf(run)).toBe(HQS[1]);
    expect(emptyDesks(run)).toEqual([3, 4]);
    expect(billOf(run)).toBe(bill + 30);
    expect(expand(run)).toBe('early'); // الدور يفتح في 2001
    expect(run.cash).toBe(250);
  });

  test('الدور: 7 مكاتب وإيجار 60، ويفتح في الزيارة اللي قبل مشروع 2001 مو قبلها، وبعده ما فيه أكبر', () => {
    expect(HQS[2]).toMatchObject({ desks: 7, rent: 60, opens: 2001 });
    const { price } = HQS[2];
    for (const seed of range(1, 20)) {
      const run = shopAfter(seed, 0, 9000);
      expand(run);
      for (; run.index < 7; play(run, 9000)) {
        expect(nextHq(run)).toBe(HQS[2]);
        const before = JSON.stringify(run);
        expect(expand(run)).toBe('early');
        expect(JSON.stringify(run)).toBe(before);
        nextProject(run);
      }
      const bill = billOf(run);
      run.cash = price - 1;
      expect(expand(run)).toBe('poor');
      run.cash = price;
      expect(expand(run)).toBe('ok');
      expect([run.cash, billOf(run), hqOf(run).desks]).toEqual([0, bill + 30, 7]);
      expect(emptyDesks(run).slice(-2)).toEqual([5, 6]);
      expect(run.candidates).toHaveLength(RUN.CANDIDATES);
      expect([nextHq(run), expand(run)]).toEqual([null, 'max']);
    }
  });

  test('الرصيد لازم يكفي: 349 مقفل وما يتغير شي، و350 بالضبط تمشي', () => {
    const run = shopAfter(3, 0, 349);
    const before = JSON.stringify(run);
    expect(checkExpand(run)).toBe('poor');
    expect(expand(run)).toBe('poor');
    expect(JSON.stringify(run)).toBe(before);
    run.cash = 350;
    expect(expand(run)).toBe('ok');
    expect(run.cash).toBe(0);
  });

  test('ما يوسّع وهو يختار أو يصنع', () => {
    const run = createRun(3);
    run.cash = 999;
    expect(expand(run)).toBe('invalid');
    chooseGenre(run, 'racing');
    expect(expand(run)).toBe('invalid');
    expect(run.hq).toBe(0);
  });

  test('الإيجار ينخصم بعد كل لعبة مع الرواتب، من أول لعبة بعد التوسعة', () => {
    const run = shopAfter(3, 0, 600);
    expect(run.settlement!.rent).toBe(0);
    expand(run);
    nextProject(run);
    const cash = run.cash;
    play(run);
    const { sales, salaries, rent } = run.settlement!;
    expect([salaries, rent]).toEqual([90, 30]);
    expect(run.cash).toBe(cash + sales - 90 - 30);
  });
});

describe('المرشّحين عند الباب', () => {
  test('ما يجي أحد والمكاتب مليانة، ويجون اثنين أول ما تتوسع، ويروحون إذا بدت اللعبة الجاية', () => {
    const run = shopAfter(3, 0, 600);
    expect(run.candidates).toEqual([]);
    expand(run);
    expect(run.candidates).toHaveLength(RUN.CANDIDATES);
    nextProject(run);
    expect(run.candidates).toEqual([]);
    play(run, 600);
    expect(run.candidates).toHaveLength(RUN.CANDIDATES);
  });

  test('تخصصهم من عصر اللعبة الجاية، ومختلفين، ونجمة أو نجمتين، وأسماؤهم مو في الفريق', () => {
    const seen = { early: new Set<Skill>(), late: new Set<Skill>(), stars: new Set<number>() };
    for (const seed of range(1, 300)) {
      const run = shopAfter(seed, 0, 600);
      expand(run);
      for (;;) {
        const allowed = eraSkills(eraOf(run.index + 1));
        const [a, b] = run.candidates;
        expect(a.skill).not.toBe(b.skill);
        for (const c of [a, b]) {
          expect(allowed).toContain(c.skill);
          (run.index < 3 ? seen.early : seen.late).add(c.skill);
          seen.stars.add(c.stars);
          expect(run.team.map((m) => m.name)).not.toContain(c.name);
        }
        expect(a.name).not.toBe(b.name);
        nextProject(run);
        play(run, 600);
        if (run.outcome) break;
      }
    }
    expect([...seen.early].sort()).toEqual(['art', 'code']);
    expect([...seen.late].sort()).toEqual(['art', 'code', 'sound', 'story']);
    expect([...seen.stars].sort()).toEqual([1, 2]);
  }, 20000);

  test('التخصص اللي ما عندك له أحد عند الباب دايماً: الصوت يجي من دكّان 1993', () => {
    for (const seed of SEEDS) {
      const run = shopAfter(seed, 3, 600);
      expect(run.candidates).toEqual([]);
      expand(run);
      expect(run.candidates.map((c) => c.skill)).toContain('sound');
    }
  });
});

describe('القصة عند الباب', () => {
  test('ما تجي قبل دكّان 2001، ومنه تجي دايماً للي ما عنده كاتب. واللي ناقصه صوت وقصة يجونه الاثنين مع بعض', () => {
    for (const seed of SEEDS.slice(0, 60)) {
      const run = shopAfter(seed, 0, 600);
      expand(run);
      for (; run.index < 7; play(run, 600)) {
        expect(run.candidates.map((c) => c.skill)).not.toContain('story');
        nextProject(run);
      }
      expect(run.candidates.map((c) => c.skill).sort()).toEqual(['sound', 'story']);
    }
  });
});

/**
 * التحذير (GDD 3أ، البند 3) على كل الحالات: كل زيارة في كل عصر، ومن 0 إلى 4 مكاتب فاضية، وكل مجموعة تخصصات ناقصة،
 * وكل واحد من الموجودين حاضر أو في دورة، وكل تخصص للمرشّح. الجواب الصح محسوب هنا من نص الوثيقة، مو من المحرك.
 */
describe('تحذير آخر مكتب', () => {
  const NEEDS: readonly Skill[][] = [['code', 'art'], ['code', 'art', 'sound'], ['code', 'art', 'sound', 'story']];

  test('يطلع في كل حالة لازم يطلع فيها، وما يطلع في غيرها', () => {
    let warned = 0;
    let quiet = 0;
    for (let index = 0; index < RUN_PROJECTS - 1; index++) {
      const era = Math.floor((index + 1) / 4); // عصر اللعبة الجاية
      for (let mask = 0; mask < 16; mask++) {
        const have = SKILLS.filter((_, i) => mask & (1 << i));
        for (const away of [false, true]) {
          for (let hq = 0; hq < HQS.length; hq++) {
            for (let empty = 0; empty <= 4; empty++) {
              const people = HQS[hq].desks - empty;
              if (people < have.length || (people > 0 && !have.length)) continue;
              const run = shell(index, hq, have, people, away);
              for (const skill of SKILLS) {
                const nextLacks = NEEDS[era].filter((s) => !have.includes(s));
                const laterLacks = (NEEDS[era + 1] ?? []).filter((s) => !have.includes(s));
                const lacks = nextLacks.concat(laterLacks);
                const expected =
                  empty !== 1 || !lacks.length || lacks.includes(skill) ? null
                  : nextLacks.length ? { skill: nextLacks[0], year: null }
                  : { skill: laterLacks[0], year: [1993, 2001][era] };
                expect({ index, have, away, empty, skill, warn: lastDeskWarning(run, { skill }) }).toEqual({ index, have, away, empty, skill, warn: expected });
                if (expected) warned++;
                else quiet++;
              }
            }
          }
        }
      }
    }
    expect(warned).toBeGreaterThan(100);
    expect(quiet).toBeGreaterThan(1000);
  });

  test('تحذير بس: التوظيف ينقبل من أول مرة، ونفس اللي يصير بدون تحذير', () => {
    const run = shopAfter(5, 0, 600);
    expand(run);
    hire(run, run.candidates[0].id, 3);
    const [c] = run.candidates;
    expect(lastDeskWarning(run, c)).toEqual({ skill: 'sound', year: 1993 });
    expect(hire(run, c.id, 4)).toBe('ok');
    expect(run.team).toHaveLength(5);
  });

  /** دكّان فيه people موظف، تخصصاتهم من have كلها، والباقي مكاتب فاضية. */
  function shell(index: number, hq: number, have: readonly Skill[], people: number, away: boolean): Run {
    const run = createRun(1);
    const team = Array.from({ length: people }, (_, i) => ({ id: i, name: `م${i}`, skill: have[i % have.length], stars: 1, desk: i, training: away && i > 0 }));
    return { ...run, phase: 'shop', index, hq, team };
  }
});

describe('التوظيف', () => {
  function withDoor(seed = 5): Run {
    const run = shopAfter(seed, 0, 600);
    expand(run);
    return run;
  }

  test('يقعد على المكتب اللي انسحب له، وما ينخصم شي الحين، وراتبه يدخل في المصاريف من اللعبة الجاية', () => {
    const run = withDoor();
    const [a, b] = run.candidates;
    const { cash } = run;
    const bill = billOf(run);
    expect(hire(run, a.id, 4)).toBe('ok');
    expect(run.cash).toBe(cash);
    expect(billOf(run)).toBe(bill + 30 * a.stars);
    expect(run.team[3]).toEqual({ id: 3, name: a.name, skill: a.skill, stars: a.stars, desk: 4, training: false });
    expect(run.candidates).toEqual([b]);
    expect(seatsOf(run).map((s) => s?.name ?? null)).toEqual([...run.team.slice(0, 3).map((m) => m.name), null, a.name]);

    nextProject(run);
    const pay = salariesOf(run);
    play(run);
    expect(run.settlement!.salaries).toBe(pay);
    // يشتغل في اللعبة، ورقمه داخل المشروع هو اللي على مكتبه
    expect(run.current!.project.employees[seatsOf(run)[4]!.employeeId!].name).toBe(a.name);
  });

  test('لما تمتلي المكاتب يروح الباقي وما يجي غيرهم', () => {
    const run = withDoor();
    hire(run, run.candidates[0].id, 3);
    hire(run, run.candidates[0].id, 4);
    expect(emptyDesks(run)).toEqual([]);
    expect(run.candidates).toEqual([]);
    nextProject(run);
    play(run, 600);
    expect(run.candidates).toEqual([]);
    expect(run.team).toHaveLength(5);
  });

  test('ما ينقبل على مكتب له صاحب (حتى لو صاحبه في دورة)، ولا مكتب ما هو موجود، ولا مرشّح راح', () => {
    const run = withDoor();
    train(run, 1);
    const before = JSON.stringify(run);
    const { id } = run.candidates[0];
    expect(hire(run, id, 0)).toBe('taken');
    expect(hire(run, id, 1)).toBe('taken');
    expect(hire(run, id, 5)).toBe('invalid');
    expect(hire(run, id, -1)).toBe('invalid');
    expect(hire(run, 99, 3)).toBe('invalid');
    expect(JSON.stringify(run)).toBe(before);
    hire(run, id, 3);
    expect(hire(run, id, 4)).toBe('invalid');
    nextProject(run);
    expect(hire(run, 0, 4)).toBe('invalid');
  });

  test('الموظف الجديد يتدرب مثل غيره: يغيب ومكتبه محجوز، ويرجع بنجمة', () => {
    const run = withDoor();
    const { id, name, stars } = run.candidates[0];
    hire(run, id, 3);
    expect(train(run, 3)).toBe('ok');
    expect(emptyDesks(run)).toEqual([4]);
    nextProject(run);
    expect(presentTeam(run).map((m) => m.name)).not.toContain(name);
    expect(seatsOf(run)[3]).toMatchObject({ name, employeeId: null });
    play(run);
    expect(run.team[3]).toMatchObject({ name, stars: stars + 1, desk: 3, training: false });
  });
});

describe('عصر 1993', () => {
  test('المشاريع 5–8: 14 مهمة، و28 ث، وصوت في كل الأنواع، والإيقاع يدخل', () => {
    expect(ERAS.map((e) => e.projects)).toEqual([4, 4, 4]);
    expect([MUSIC.taskCount, MUSIC.seconds]).toEqual([14, 28]);
    expect(eraSkills(PIXEL)).toEqual(['code', 'art']);
    expect(eraSkills(MUSIC)).toEqual(['code', 'art', 'sound']);
    expect(MUSIC.genres.map((g) => g.genre)).toEqual(['racing', 'adventure', 'puzzle', 'rhythm']);
    for (const g of MUSIC.genres) {
      expect(g.mix.sound).toBeGreaterThan(0);
      expect(SKILLS.reduce((n, s) => n + (g.mix[s] ?? 0), 0)).toBe(100);
    }
    const run = shopAfter(9, 3);
    nextProject(run);
    expect(eraOf(run.index)).toBe(MUSIC);
    expect(run.covers.map((c) => c.genre)).toEqual(['racing', 'adventure', 'puzzle', 'rhythm']);
    expect(run.covers.filter((c) => c.locked).map((c) => c.genre)).toEqual([run.shelf[3].genre]);
  });

  test('كل سنة على الرف تعرف عصرها (شكل الغلاف منه): كارتردج لين 1991، وفلوبي من 1993، وقرص من 2001', () => {
    for (let i = 0; i < RUN_PROJECTS; i++) expect(eraOfYear(yearOf(i))).toBe(eraOf(i));
    expect([1991, 1993, 1999, 2001].map((y) => eraOfYear(y).id)).toEqual(['pixel', 'music', 'music', 'depth']);
    expect(ERAS.map(eraStart).map(yearOf)).toEqual([1985, 1993, 2001]);
  });

  test('خلطة كل نوع = نسبها المقرّبة، وبعدها مهمة وحدة انتقلت من لونه الأساسي أو إليه (الألغاز بين البرمجة والرسم)', () => {
    const main: Record<string, Skill[]> = { racing: ['code'], adventure: ['art'], puzzle: ['code', 'art'], rhythm: ['sound'] };
    const seen: Record<string, Set<string>> = {};
    for (const seed of range(1, 300)) {
      const run = shopAfter(seed, 3);
      nextProject(run);
      for (const cover of run.covers) {
        const base = mixCounts(MUSIC.genres.find((g) => g.genre === cover.genre)!.mix, MUSIC.taskCount);
        const diff = eraSkills(MUSIC).map((s) => cover.tasks.filter((t) => t === s).length - base.get(s)!);
        expect(cover.tasks).toHaveLength(14);
        expect(diff.slice().sort()).toEqual([-1, 0, 1]);
        const moved = eraSkills(MUSIC).filter((_, i) => diff[i] !== 0);
        expect(moved.some((s) => main[cover.genre].includes(s))).toBe(true);
        if (cover.genre === 'puzzle') expect(moved).toEqual(['code', 'art']);
        (seen[cover.genre] ??= new Set()).add(diff.join('/'));
      }
    }
    expect(Object.values(seen).map((s) => s.size)).toEqual([4, 4, 2, 4]);
  }, 20000);
});

describe('عصر 2001', () => {
  test('المشاريع 9–12: 15 مهمة، و32 ث، ومهمة أطول بمرة ونص، وقفل على نوعين، وقصة في كل الأنواع، والأدوار تدخل', () => {
    expect(DEPTH).toMatchObject({ projects: 4, taskCount: 15, seconds: 32, taskLength: 1.5, salesMult: 1.75, locks: 2 });
    expect([PIXEL, MUSIC].map((e) => [e.taskLength, e.locks])).toEqual([[1, 1], [1, 1]]);
    expect(eraSkills(DEPTH)).toEqual(['code', 'art', 'sound', 'story']);
    expect(DEPTH.genres.map((g) => g.genre)).toEqual(['racing', 'adventure', 'puzzle', 'rhythm', 'rpg']);
    const main: Partial<Record<string, Skill>> = { racing: 'code', adventure: 'art', rhythm: 'sound', rpg: 'story' };
    for (const { genre, mix } of DEPTH.genres) {
      const counts = mixCounts(mix, 15);
      expect(SKILLS.reduce((n, s) => n + mix[s]!, 0)).toBe(100);
      expect(Math.min(...counts.values())).toBeGreaterThanOrEqual(1);
      // كل نوع له لونه: أكثر مهمة فيه، والألغاز لونين (برمجة ورسم)
      const order = [...counts].sort((a, b) => b[1] - a[1]).map(([s]) => s);
      if (main[genre]) expect(order[0]).toBe(main[genre]);
      else expect(order.slice(0, 2).sort()).toEqual(['art', 'code']);
    }
  });
});
