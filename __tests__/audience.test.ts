/** قواعد الجمهور (3ب): من يلمع، وكم يبيع، وإن الباقي ما تغيّر عن 3أ. */
import { AUDIENCE, ERAS, STUDIO } from '../src/data/balance';
import { fullManager, makeByHand, playRun, randomGenre } from '../src/engine/bots';
import { wantedSales } from '../src/engine/project';
import { chooseGenre, createRun, drawWanted, emptyDesks, expand, hire, longedGenres, nextProject, openGenres, settle, train, type Genre, type Run } from '../src/engine/run';

const seeds = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const openOf = (run: Run): Genre[] => run.covers.filter((c) => !c.locked).map((c) => c.genre);

/** يلعب ويمر على كل اختيار قبل ما ينلعب. */
function eachChoice(seed: number, look: (run: Run) => void): Run {
  return playRun(seed, (run, rng, hand) => {
    look(run);
    return randomGenre(run, rng, hand);
  }, { manager: fullManager });
}

describe('من يلمع', () => {
  test('واحد من المفتوحة في كل اختيار من 1985، ولا مرة مقفل: 300 جولة', () => {
    let games = 0;
    for (const seed of seeds(300)) {
      eachChoice(seed, (run) => {
        games++;
        expect(openOf(run)).toContain(run.wanted);
        expect(openOf(run)).toEqual(openGenres(run.shelf));
      });
    }
    expect(games).toBeGreaterThan(3000);
  });

  test('ينسحب وقت الحساب: اللي على زر «المشروع الجاي» هو اللي يلمع في الاختيار، وفي النهاية ما فيه', () => {
    for (const seed of seeds(20)) {
      const run = createRun(seed);
      for (;;) {
        makeByHand(run, openOf(run)[0], { rngState: seed });
        settle(run);
        if (run.outcome) break;
        const told = run.wanted;
        fullManager(run, { rngState: 1 });
        nextProject(run);
        expect([run.wanted, openOf(run).includes(told!)]).toEqual([told, true]);
      }
      expect(run.wanted).toBeNull();
    }
  });

  test('الاشتياق: 60 إلى 70٪ من المرات اللي فيها واحد مشتاق له لحاله', () => {
    let longed = 0;
    let all = 0;
    for (const seed of seeds(400)) {
      eachChoice(seed, (run) => {
        const oldest = longedGenres(run.shelf);
        if (oldest.length !== 1) return; // متساوين: بالقرعة بينهم
        all++;
        longed += Number(run.wanted === oldest[0]);
      });
    }
    console.log(`الجمهور يشتاق: ${((longed / all) * 100).toFixed(1)}٪ من ${all} اختيار`);
    expect(longed / all).toBeGreaterThanOrEqual(0.6);
    expect(longed / all).toBeLessThanOrEqual(0.7);
  });

  test('المشتاق له = المفتوح اللي ما انصنع أبداً، وإلا الأقدم، والمقفل ما يدخل', () => {
    const shelf = (...genres: Genre[]) => genres.map((genre, i) => ({ genre, name: `${i}`, year: 1985 + i * 2, average: 7, hit: false }));
    expect(longedGenres([])).toEqual(['racing', 'adventure', 'puzzle']);
    expect(longedGenres(shelf('racing', 'adventure'))).toEqual(['puzzle']);
    expect(longedGenres(shelf('racing', 'adventure', 'puzzle'))).toEqual(['racing']);
    expect(longedGenres(shelf('racing', 'racing', 'racing'))).toEqual(['adventure', 'puzzle']);
    expect(longedGenres(shelf('racing', 'adventure', 'puzzle', 'racing'))).toEqual(['rhythm']); // دخل في 1993
    const at2001 = shelf('racing', 'adventure', 'puzzle', 'racing', 'puzzle', 'adventure', 'racing', 'rhythm');
    expect(openGenres(at2001)).not.toEqual(expect.arrayContaining(['racing'])); // آخر نوعين مقفلين من 2001
    expect(longedGenres(at2001)).toEqual(['rpg']);
  });

  test('عشوائيته من البذرة والرف بس: نفس الجواب لو انسأل ألف مرة، وما يحرّك الجولة', () => {
    const run = createRun(9);
    const frozen = JSON.stringify(run);
    for (let i = 0; i < 1000; i++) expect(drawWanted(run.seed, run.shelf)).toBe(run.wanted);
    expect(JSON.stringify(run)).toBe(frozen);
  });
});

describe('كم يبيع', () => {
  test('مرة ونص بالضبط، ضرب أو ما ضرب، والدرجة والنقاد ما يتغيرون', () => {
    expect(AUDIENCE.SALES_MULT).toBe(1.5);
    const seen = { hit: 0, miss: 0 };
    for (const seed of seeds(60)) {
      eachChoice(seed, (run) => {
        const play = (glow: boolean) => {
          const copy: Run = JSON.parse(JSON.stringify(run));
          const genre = run.wanted!;
          if (!glow) copy.wanted = openOf(copy).find((g) => g !== genre)!;
          makeByHand(copy, genre, { rngState: seed }, seed % 2 ? [0.8, 1.6] : [2.5, 4]);
          const review = copy.current!.project.review!;
          return { review, settlement: settle(copy) };
        };
        const [plain, glow] = [play(false), play(true)];
        expect(plain.review.sales).toBe(plain.review.baseSales);
        expect(glow.review.sales).toBe(Math.round(plain.review.sales * 1.5));
        expect({ ...glow.review, sales: 0 }).toEqual({ ...plain.review, sales: 0 });
        expect([glow.settlement.sales, glow.settlement.baseSales]).toEqual([wantedSales(plain.review.sales), plain.review.sales]);
        seen[glow.review.average >= STUDIO.HIT_AVERAGE ? 'hit' : 'miss']++;
      });
    }
    expect(Math.min(seen.hit, seen.miss)).toBeGreaterThan(50);
  });

  test('اللي يتركه ما يتعاقب: غلاف ثاني يبيع على الجدول', () => {
    const run = createRun(3);
    const other = openOf(run).find((g) => g !== run.wanted)!;
    chooseGenre(run, other);
    expect(run.current!.project.wanted).toBe(false);
  });
});

test('نفس اللعب يطلع نفس أغلفة 3أ وأسماءها ومرشّحينها ونقادها بالحرف', () => {
  let hash = 0x811c9dc5;
  const eat = (text: string) => {
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  };
  for (const seed of seeds(60)) {
    const run = createRun(seed);
    for (;;) {
      eat(JSON.stringify(run.covers));
      const open = openOf(run);
      makeByHand(run, open[(seed + run.index) % open.length], { rngState: seed });
      eat(run.current!.name);
      run.cash = 9000;
      settle(run);
      eat(JSON.stringify(run.shelf[run.index]));
      if (run.outcome) break;
      expand(run);
      eat(JSON.stringify(run.candidates));
      for (const c of run.candidates.slice()) {
        const [desk] = emptyDesks(run);
        if (desk !== undefined) hire(run, c.id, desk);
      }
      train(run, run.index % run.team.length);
      nextProject(run);
    }
  }
  // انحسب من محرك 3أ قبل ما ينلمس (نفس اللعب بالحرف). يتغير بس إذا تغيّرت أنواع العصور أو الأسماء بقصد
  expect(hash).toBe(234982944);
  expect(ERAS).toHaveLength(3);
});
