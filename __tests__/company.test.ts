/** الشركة (2ب و3أ): المرشّحين والتوظيف وتحذير آخر مكتب، والتوسعة والإيجار، وعصرا 1991 و2001. بوتات الإدارة في managers*.test.ts. */
import { ERAS, HQS, RUN } from '../src/data/balance';
import { SKILLS, type Skill } from '../src/engine/project';
import {
  billOf, checkExpand, chooseGenre, createRun, emptyDesks, eraAt, eraOfYear, eraSkills, expand, hire, hqOf, lastDeskWarning, mixCounts, monthAt, nextGame, nextHq, presentTeam, salariesOf, salaryOf,
  seatsOf, train, yearAt, type Run,
} from '../src/engine/run';
import { afterGames, fromYear, idle, play, range, shopWhen } from './play';

const [PIXEL, MUSIC, DEPTH] = ERAS;
const SEEDS = range(1, 200);
/** يلعب المشروع الحالي، وفلوسه ما تنقص عن cash. */
const playRich = (run: Run, cash: number) => play(run, undefined, cash);
/** الدكّان بعد أول لعبة. */
const firstShop = (seed: number, cash = 500) => shopWhen(seed, afterGames(1), cash);

describe('التوسعة', () => {
  test('دكّان 3 مكاتب ببلاش ← محل 5 مكاتب بـ250 وإيجار 2 في الشهر، ومرة وحدة', () => {
    expect(HQS.slice(0, 2)).toEqual([{ desks: 3, rent: 0, price: 0, opens: 1985 }, { desks: 5, rent: 2, price: 250, opens: 1985 }]);
    const run = firstShop(3, 600);
    const bill = billOf(run);
    expect(emptyDesks(run)).toEqual([]);
    expect(expand(run)).toBe('ok');
    expect(run.cash).toBe(350);
    expect(hqOf(run)).toBe(HQS[1]);
    expect(emptyDesks(run)).toEqual([3, 4]);
    expect(billOf(run)).toBe(bill + 2);
    expect(expand(run)).toBe('early'); // الدور يفتح في 2001
    expect(run.cash).toBe(350);
  });

  test('الدور: 7 مكاتب وإيجار 4 في الشهر بـ500، ويفتح في أول دكّان في 2001 مو قبله، وبعده ما فيه أكبر', () => {
    expect(HQS[2]).toEqual({ desks: 7, rent: 4, price: 500, opens: 2001 });
    const { price } = HQS[2];
    for (const seed of range(1, 20)) {
      const run = firstShop(seed, 9000);
      expand(run);
      for (; yearAt(run.month) < 2001; playRich(run, 9000)) {
        expect(nextHq(run)).toBe(HQS[2]);
        const before = JSON.stringify(run);
        expect(expand(run)).toBe('early');
        expect(JSON.stringify(run)).toBe(before);
        nextGame(run);
      }
      const bill = billOf(run);
      run.cash = price - 1;
      expect(expand(run)).toBe('poor');
      run.cash = price;
      expect(expand(run)).toBe('ok');
      expect([run.cash, billOf(run), hqOf(run).desks]).toEqual([0, bill + 2, 7]);
      expect(emptyDesks(run).slice(-2)).toEqual([5, 6]);
      expect(run.candidates).toHaveLength(RUN.CANDIDATES);
      expect([nextHq(run), expand(run)]).toEqual([null, 'max']);
    }
  });

  test('الرصيد لازم يكفي: 249 مقفل وما يتغير شي، و250 بالضبط تمشي', () => {
    const run = firstShop(3, 249);
    const before = JSON.stringify(run);
    expect(checkExpand(run)).toBe('poor');
    expect(expand(run)).toBe('poor');
    expect(JSON.stringify(run)).toBe(before);
    run.cash = 250;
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

  test('الإيجار ينخصم مع الرواتب على شهور الشغلة، من أول لعبة بعد التوسعة', () => {
    const run = firstShop(3, 600);
    expect(run.settlement!.rent).toBe(0);
    expand(run);
    nextGame(run);
    const cash = run.cash;
    play(run);
    const { sales, salaries, rent, months, income } = run.settlement!;
    expect([salaries, rent]).toEqual([Math.round(months * salariesOf(run)), 2 * months]);
    expect(run.cash).toBe(cash + income + sales - salaries - rent);
  });
});

describe('المرشّحين عند الباب', () => {
  test('ما يجي أحد والمكاتب مليانة، ويجون اثنين أول ما تتوسع، ويروحون إذا بدت اللعبة الجاية', () => {
    const run = firstShop(3, 600);
    expect(run.candidates).toEqual([]);
    expand(run);
    expect(run.candidates).toHaveLength(RUN.CANDIDATES);
    nextGame(run);
    expect(run.candidates).toEqual([]);
    playRich(run, 600);
    expect(run.candidates).toHaveLength(RUN.CANDIDATES);
  });

  test('تخصصهم من عصر تاريخ الدكّان، ومختلفين، ونجمة أو نجمتين، وأسماؤهم مو في الفريق', () => {
    const seen = { early: new Set<Skill>(), late: new Set<Skill>(), stars: new Set<number>() };
    for (const seed of range(1, 300)) {
      const run = firstShop(seed, 9000);
      expand(run);
      for (;;) {
        const allowed = eraSkills(eraAt(run.month));
        const [a, b] = run.candidates;
        expect(a.skill).not.toBe(b.skill);
        for (const c of [a, b]) {
          expect(allowed).toContain(c.skill);
          (yearAt(run.month) < 1991 ? seen.early : seen.late).add(c.skill);
          seen.stars.add(c.stars);
          expect(run.team.map((m) => m.name)).not.toContain(c.name);
        }
        expect(a.name).not.toBe(b.name);
        nextGame(run);
        run.cash = 9000;
        idle(run);
        if (run.outcome) break;
      }
    }
    expect([...seen.early].sort()).toEqual(['art', 'code']);
    expect([...seen.late].sort()).toEqual(['art', 'code', 'sound', 'story']);
    expect([...seen.stars].sort()).toEqual([1, 2]);
  }, 20000);

  test('التخصص اللي ما عندك له أحد عند الباب دايماً: الصوت يجي من أول دكّان في 1991', () => {
    for (const seed of SEEDS) {
      const run = shopWhen(seed, fromYear(1991), 600);
      expect(run.candidates).toEqual([]);
      expand(run);
      expect(run.candidates.map((c) => c.skill)).toContain('sound');
    }
  });
});

describe('القصة عند الباب', () => {
  test('ما تجي قبل 2001، ومنه تجي دايماً للي ما عنده كاتب. واللي ناقصه صوت وقصة يجونه الاثنين مع بعض', () => {
    for (const seed of SEEDS.slice(0, 60)) {
      const run = firstShop(seed, 600);
      expand(run);
      for (; yearAt(run.month) < 2001; playRich(run, 600)) {
        expect(run.candidates.map((c) => c.skill)).not.toContain('story');
        nextGame(run);
      }
      expect(run.candidates.map((c) => c.skill).sort()).toEqual(['sound', 'story']);
    }
  });
});

/**
 * التحذير (GDD 3أ، البند 3) على كل الحالات: أول شهر وآخر شهر في كل عصر، ومن 0 إلى 4 مكاتب فاضية، وكل مجموعة تخصصات ناقصة،
 * وكل واحد من الموجودين حاضر أو في دورة، وكل تخصص للمرشّح. الجواب الصح محسوب هنا من نص الوثيقة، مو من المحرك.
 */
describe('تحذير آخر مكتب', () => {
  const NEEDS: readonly Skill[][] = [['code', 'art'], ['code', 'art', 'sound'], ['code', 'art', 'sound', 'story']];

  test('يطلع في كل حالة لازم يطلع فيها، وما يطلع في غيرها', () => {
    let warned = 0;
    let quiet = 0;
    for (const [month, era] of [[1, 0], [monthAt(1991) - 1, 0], [monthAt(1991), 1], [monthAt(2001) - 1, 1], [monthAt(2001), 2], [monthAt(2007), 2]]) {
      for (let mask = 0; mask < 16; mask++) {
        const have = SKILLS.filter((_, i) => mask & (1 << i));
        for (const away of [false, true]) {
          for (let hq = 0; hq < HQS.length; hq++) {
            for (let empty = 0; empty <= 4; empty++) {
              const people = HQS[hq].desks - empty;
              if (people < have.length || (people > 0 && !have.length)) continue;
              const run = shell(month, hq, have, people, away);
              for (const skill of SKILLS) {
                const nextLacks = NEEDS[era].filter((s) => !have.includes(s));
                const laterLacks = (NEEDS[era + 1] ?? []).filter((s) => !have.includes(s));
                const lacks = nextLacks.concat(laterLacks);
                const expected =
                  empty !== 1 || !lacks.length || lacks.includes(skill) ? null
                  : nextLacks.length ? { skill: nextLacks[0], year: null }
                  : { skill: laterLacks[0], year: [1991, 2001][era] };
                expect({ month, have, away, empty, skill, warn: lastDeskWarning(run, { skill }) }).toEqual({ month, have, away, empty, skill, warn: expected });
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
    const run = firstShop(5, 600);
    expand(run);
    hire(run, run.candidates[0].id, 3);
    const [c] = run.candidates;
    expect(lastDeskWarning(run, c)).toEqual({ skill: 'sound', year: 1991 });
    expect(hire(run, c.id, 4)).toBe('ok');
    expect(run.team).toHaveLength(5);
  });

  /** دكّان فيه people موظف، تخصصاتهم من have كلها، والباقي مكاتب فاضية. */
  function shell(month: number, hq: number, have: readonly Skill[], people: number, away: boolean): Run {
    const run = createRun(1);
    const team = Array.from({ length: people }, (_, i) => ({ id: i, name: `م${i}`, skill: have[i % have.length], stars: 1, desk: i, training: away && i > 0 }));
    return { ...run, phase: 'shop', month, hq, team };
  }
});

describe('التوظيف', () => {
  function withDoor(seed = 5): Run {
    const run = firstShop(seed, 600);
    expand(run);
    return run;
  }

  test('يقعد على المكتب اللي انسحب له، وما ينخصم شي الحين، وراتبه يدخل في المصاريف من الشغلة الجاية', () => {
    const run = withDoor();
    const [a, b] = run.candidates;
    const { cash } = run;
    const bill = billOf(run);
    expect(hire(run, a.id, 4)).toBe('ok');
    expect(run.cash).toBe(cash);
    expect(billOf(run)).toBe(bill + salaryOf(a));
    expect(run.team[3]).toEqual({ id: 3, name: a.name, skill: a.skill, stars: a.stars, desk: 4, training: false });
    expect(run.candidates).toEqual([b]);
    expect(seatsOf(run).map((s) => s?.name ?? null)).toEqual([...run.team.slice(0, 3).map((m) => m.name), null, a.name]);

    nextGame(run);
    const pay = salariesOf(run);
    play(run);
    expect(run.settlement!.salaries).toBe(Math.round(pay * run.settlement!.months));
    // يشتغل في اللعبة، ورقمه داخل المشروع هو اللي على مكتبه
    expect(run.current!.project.employees[seatsOf(run)[4]!.employeeId!].name).toBe(a.name);
  });

  test('لما تمتلي المكاتب يروح الباقي وما يجي غيرهم', () => {
    const run = withDoor();
    hire(run, run.candidates[0].id, 3);
    hire(run, run.candidates[0].id, 4);
    expect(emptyDesks(run)).toEqual([]);
    expect(run.candidates).toEqual([]);
    nextGame(run);
    playRich(run, 600);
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
    nextGame(run);
    expect(hire(run, 0, 4)).toBe('invalid');
  });

  test('الموظف الجديد يتدرب مثل غيره: يغيب ومكتبه محجوز، ويرجع بنجمة', () => {
    const run = withDoor();
    const { id, name, stars } = run.candidates[0];
    hire(run, id, 3);
    expect(train(run, 3)).toBe('ok');
    expect(emptyDesks(run)).toEqual([4]);
    nextGame(run);
    expect(presentTeam(run).map((m) => m.name)).not.toContain(name);
    expect(seatsOf(run)[3]).toMatchObject({ name, employeeId: null });
    play(run);
    expect(run.team[3]).toMatchObject({ name, stars: stars + 1, desk: 3, training: false });
  });
});

describe('عصر 1991', () => {
  test('من 1991: العادية 10 مهام و11 شهر، والكبيرة 14 و14 شهر (28 ث)، وصوت في كل الأنواع، والإيقاع يدخل', () => {
    expect([MUSIC.from, MUSIC.taskCount, MUSIC.months, MUSIC.big]).toEqual([1991, 10, 11, { taskCount: 14, months: 14 }]);
    expect(eraSkills(PIXEL)).toEqual(['code', 'art']);
    expect(eraSkills(MUSIC)).toEqual(['code', 'art', 'sound']);
    expect(MUSIC.genres.map((g) => g.genre)).toEqual(['racing', 'adventure', 'puzzle', 'rhythm']);
    for (const g of MUSIC.genres) {
      expect(g.mix.sound).toBeGreaterThan(0);
      expect(SKILLS.reduce((n, s) => n + (g.mix[s] ?? 0), 0)).toBe(100);
    }
    const run = shopWhen(9, fromYear(1991));
    nextGame(run);
    expect(eraAt(run.month)).toBe(MUSIC);
    expect(run.covers.map((c) => c.genre)).toEqual(['racing', 'adventure', 'puzzle', 'rhythm']);
    expect(run.covers.filter((c) => c.locked).map((c) => c.genre)).toEqual([run.shelf.at(-1)!.genre]);
  });

  test('كل سنة على الرف تعرف عصرها (شكل الغلاف منه): كارتردج لين 1990، وفلوبي من 1991، وقرص من 2001', () => {
    expect([1985, 1990, 1991, 2000, 2001, 2007].map((y) => eraOfYear(y).id)).toEqual(['pixel', 'pixel', 'music', 'music', 'depth', 'depth']);
  });

  test('خلطة كل نوع = نسبها المقرّبة، وبعدها مهمة وحدة انتقلت من لونه الأساسي أو إليه (الألغاز بين البرمجة والرسم)', () => {
    const main: Record<string, Skill[]> = { racing: ['code'], adventure: ['art'], puzzle: ['code', 'art'], rhythm: ['sound'] };
    const seen: Record<string, Set<string>> = {};
    for (const seed of range(1, 300)) {
      const run = shopWhen(seed, fromYear(1991));
      nextGame(run);
      for (const cover of run.covers) {
        const base = mixCounts(MUSIC.genres.find((g) => g.genre === cover.genre)!.mix, MUSIC.taskCount);
        const diff = eraSkills(MUSIC).map((s) => cover.tasks.filter((t) => t === s).length - base.get(s)!);
        expect(cover.tasks).toHaveLength(10);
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
  test('من 2001: العادية 10 مهام و11 شهر مثل قبل، والكبيرة 15 و16 شهر (32 ث)، وقفل على نوعين، وقصة في كل الأنواع، والأدوار تدخل', () => {
    expect(DEPTH).toMatchObject({ from: 2001, taskCount: 10, months: 11, big: { taskCount: 15, months: 16 }, salesMult: 1.75, locks: 2 });
    expect([PIXEL, MUSIC].map((e) => [e.big, e.locks])).toEqual([[null, 1], [{ taskCount: 14, months: 14 }, 1]]);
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
