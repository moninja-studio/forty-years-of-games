/** المرحلة 2ب، الشركة: المرشّحين والتوظيف، والتوسعة والإيجار، وعصر 1993، وبوتات الإدارة. */
import { ERAS, HQS, RUN } from '../src/data/balance';
import { bestGenre, goodManager, makeByHand, playRun, runHitRate, spendManager, type HandSpeed, type Manager } from '../src/engine/bots';
import { SKILLS, type Skill } from '../src/engine/project';
import {
  billOf, checkExpand, chooseGenre, createRun, emptyDesks, eraOf, eraOfYear, eraSkills, expand, hire, hqOf, mixCounts, nextHq, nextProject, presentTeam, salariesOf,
  RUN_PROJECTS, seatsOf, settle, train, yearOf, type Run,
} from '../src/engine/run';

const [PIXEL, MUSIC] = ERAS;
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
  test('دكّان 3 مكاتب ببلاش ← محل 5 مكاتب بـ250 وإيجار 30، ومرة وحدة', () => {
    expect(HQS).toEqual([{ desks: 3, rent: 0, price: 0 }, { desks: 5, rent: 30, price: 250 }]);
    const run = shopAfter(3, 0, 600);
    const bill = billOf(run);
    expect(emptyDesks(run)).toEqual([]);
    expect(expand(run)).toBe('ok');
    expect(run.cash).toBe(350);
    expect(hqOf(run)).toBe(HQS[1]);
    expect(emptyDesks(run)).toEqual([3, 4]);
    expect(billOf(run)).toBe(bill + 30);
    expect(nextHq(run)).toBeNull();
    expect(expand(run)).toBe('max');
    expect(run.cash).toBe(350);
  });

  test('الرصيد لازم يكفي: 249 مقفل وما يتغير شي، و250 بالضبط تمشي', () => {
    const run = shopAfter(3, 0, 249);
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
    expect([...seen.late].sort()).toEqual(['art', 'code', 'sound']);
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
    expect(ERAS.map((e) => e.projects)).toEqual([4, 4]);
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
    expect(run.covers.filter((c) => c.locked).map((c) => c.genre)).toEqual([run.lastGenre]);
  });

  test('كل سنة على الرف تعرف عصرها (شكل الغلاف منه): كارتردج لين 1991، وفلوبي من 1993', () => {
    for (let i = 0; i < RUN_PROJECTS; i++) expect(eraOfYear(yearOf(i))).toBe(eraOf(i));
    expect([1991, 1993].map((y) => eraOfYear(y).id)).toEqual(['pixel', 'music']);
  });

  test('خلطة كل نوع = نسبها المقرّبة، وبعدها مهمة وحدة انتقلت من لونه الأساسي أو إليه (الألغاز بين البرمجة والرسم)', () => {
    const main: Record<string, Skill[]> = { racing: ['code'], adventure: ['art'], puzzle: ['code', 'art'], rhythm: ['sound'] };
    const seen: Record<string, Set<string>> = {};
    for (const seed of range(1, 300)) {
      const run = shopAfter(seed, 3);
      nextProject(run);
      for (const cover of run.covers) {
        const base = mixCounts(MUSIC.genres.find((g) => g.genre === cover.genre)!.mix, MUSIC.taskCount);
        const diff = SKILLS.map((s) => cover.tasks.filter((t) => t === s).length - base.get(s)!);
        expect(cover.tasks).toHaveLength(14);
        expect(diff.slice().sort()).toEqual([-1, 0, 1]);
        const moved = SKILLS.filter((_, i) => diff[i] !== 0);
        expect(moved.some((s) => main[cover.genre].includes(s))).toBe(true);
        if (cover.genre === 'puzzle') expect(moved).toEqual(['code', 'art']);
        (seen[cover.genre] ??= new Set()).add(diff.join('/'));
      }
    }
    expect(Object.values(seen).map((s) => s.size)).toEqual([4, 4, 2, 4]);
  }, 20000);
});

// ----- معيار الفريق 2 -----

/** يد الإنسان في الوثيقة، ويد أبطأ (للقياس، ومعاييرها نفسها). */
const HANDS: [string, HandSpeed][] = [
  ['0.8–1.6 ث', [0.8, 1.6]],
  ['1–2 ث', [1, 2]],
];
const pct = (n: number) => `${(n * 100).toFixed(1)}٪`;
const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

const MANAGERS: [string, Manager | undefined][] = [
  ['يدير زين', goodManager()],
  ['ما يكبّر', undefined],
  ['يصرف كل شي', spendManager],
  ['يوظف برمجة بس', goodManager('code')],
  ['يوظف رسم بس', goodManager('art')],
  ['يوظف صوت بس', goodManager('sound')],
];

describe.each([
  ['بذور المعيار 1–200', SEEDS],
  ['بذور ثانية 20001–20400', range(20001, 20400)],
])('المعيار 2 (2ب) على %s', (title, seeds) => {
  test.each(HANDS)('سحبة كل %s', (handName, hand) => {
    const lines: string[] = [];
    const stats = Object.fromEntries(
      MANAGERS.map(([name, manager]) => {
        const runs = seeds.map((s) => playRun(s, bestGenre, { manager, hand }));
        const share = [0, 4].map((from) => {
          const games = runs.flatMap((r) => r.shelf.slice(from, from + 4));
          return MUSIC.genres.map((g) => pct(games.filter((x) => x.genre === g.genre).length / games.length)).join(' ');
        });
        const s = { broke: runs.filter((r) => r.outcome === 'bankrupt').length / runs.length, late: runHitRate(runs, 4), cash: mean(runs.map((r) => r.cash)) };
        lines.push(
          `  ${name}: إفلاس ${pct(s.broke)}، ضربات العصر الثاني ${pct(s.late)}، الرصيد آخر الجولة ${s.cash.toFixed(0)}` +
            `\n    سباق/مغامرة/ألغاز/إيقاع: البكسل ${share[0]}، 1993 ${share[1]}. أول لعبة سباق ${pct(runs.filter((r) => r.shelf[0].genre === 'racing').length / runs.length)}`,
        );
        return [name, s];
      }),
    );
    console.log(`بوتات الإدارة، ${title}، سحبة كل ${handName}:\n${lines.join('\n')}`);

    const good = stats['يدير زين'];
    expect(1 - good.broke).toBeGreaterThanOrEqual(0.9);
    expect(good.late).toBeGreaterThanOrEqual(0.5);
    expect(stats['ما يكبّر'].late).toBeLessThanOrEqual(0.2);
    expect(stats['يصرف كل شي'].broke).toBeGreaterThanOrEqual(0.2);
    // الصوت مستثنى ومطبوع فوق: فريق البداية برمجة ورسم، فاللي يوظف صوت بس يطلع فريقه من ثلاث تخصصات، مو رهان على واحد
    for (const only of ['يوظف برمجة بس', 'يوظف رسم بس']) expect(good.late - stats[only].late).toBeGreaterThanOrEqual(0.25);
  }, 60000);
});

test('التدريب بدل الادخار يضيّع المحل: اللي يدرّب من أول دكّان ضرباته أقل من اللي يدّخر', () => {
  const manage = goodManager();
  const save = SEEDS.map((s) => playRun(s, bestGenre, { manager: manage }));
  const early = SEEDS.map((s) => playRun(s, bestGenre, { manager: (run, rng) => (run.index === 0 ? train(run, 2) : manage(run, rng)) }));
  const [a, b] = [runHitRate(save), runHitRate(early)];
  console.log(`ادّخر للمحل أول: ضربات ${pct(a)}. درّب الرسّام بعد أول لعبة: ${pct(b)}`);
  expect(a).toBeGreaterThan(b);
}, 30000);
