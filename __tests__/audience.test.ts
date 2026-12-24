/** قواعد الجمهور (3ب): من يلمع، وكم يبيع، وإن الباقي ما تغيّر عن 3أ. */
import { AUDIENCE, ERAS, STUDIO } from '../src/data/balance';
import { fullManager, makeByHand, playRun, randomGenre } from '../src/engine/bots';
import {
  chooseGenre, createRun, drawWanted, emptyDesks, eraAt, expand, hire, longedGenres, nextGame, openGenres, recall, sendToCentre, settle, train, type Genre, type Run,
} from '../src/engine/run';
import { openOf, shelfGame } from './play';

const seeds = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const [PIXEL, MUSIC, DEPTH] = ERAS;

/** يلعب ويمر على كل اختيار قبل ما ينلعب. */
function eachChoice(seed: number, look: (run: Run) => void): Run {
  return playRun(seed, (run, rng, hand) => {
    look(run);
    return randomGenre(run, rng, hand);
  }, { manager: fullManager() });
}

describe('من يلمع', () => {
  test('واحد من المفتوحة في كل اختيار من 1985، ولا مرة مقفل: 300 جولة', () => {
    let games = 0;
    for (const seed of seeds(300)) {
      eachChoice(seed, (run) => {
        games++;
        expect(openOf(run)).toContain(run.wanted);
        expect(openOf(run)).toEqual(openGenres(run.shelf, eraAt(run.month)));
      });
    }
    expect(games).toBeGreaterThan(3000);
  });

  test('ينسحب وقت الحساب: اللي على زر «لعبة جديدة» هو اللي يلمع في الاختيار، وفي النهاية ما فيه', () => {
    for (const seed of seeds(20)) {
      const run = createRun(seed);
      for (;;) {
        makeByHand(run, openOf(run)[0], { rngState: seed });
        settle(run);
        if (run.outcome) break;
        const told = run.wanted;
        fullManager()(run, { rngState: 1 });
        nextGame(run);
        expect([run.wanted, openOf(run).includes(told!)]).toEqual([told, true]);
      }
      expect(run.wanted).toBeNull();
    }
  });

  test('اللي ينرسل للمركز (أو يرجع منه) ما يبدّل اللامع ولا الأغلفة: ما أحد يبحث عشان يغيّر حظه', () => {
    let same = 0;
    for (const seed of seeds(40)) {
      playRun(seed, randomGenre, {
        manager: (run, rng) => {
          fullManager()(run, rng);
          run.cash += 500;
          const now: Run = JSON.parse(JSON.stringify(run));
          nextGame(now);
          for (const back of [false, true]) {
            const sent: Run = JSON.parse(JSON.stringify(run));
            if (sendToCentre(sent, 0) !== 'ok') return;
            if (back) recall(sent);
            nextGame(sent);
            expect(sent).toEqual({ ...now, researcher: back ? null : 0 });
          }
          same++;
        },
      });
    }
    expect(same).toBeGreaterThan(300);
  });

  test('الاشتياق: 60 إلى 70٪ من المرات اللي فيها واحد مشتاق له لحاله', () => {
    let longed = 0;
    let all = 0;
    for (const seed of seeds(400)) {
      eachChoice(seed, (run) => {
        const oldest = longedGenres(run.shelf, eraAt(run.month));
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
    const shelf = (...genres: Genre[]) => genres.map((genre, i) => shelfGame(genre, i + 1));
    expect(longedGenres([], PIXEL)).toEqual(['racing', 'adventure', 'puzzle']);
    expect(longedGenres(shelf('racing', 'adventure'), PIXEL)).toEqual(['puzzle']);
    expect(longedGenres(shelf('racing', 'adventure', 'puzzle'), PIXEL)).toEqual(['racing']);
    expect(longedGenres(shelf('racing', 'racing', 'racing'), PIXEL)).toEqual(['adventure', 'puzzle']);
    const four = shelf('racing', 'adventure', 'puzzle', 'racing');
    expect([longedGenres(four, PIXEL), longedGenres(four, MUSIC)]).toEqual([['adventure'], ['rhythm']]); // دخل في 1991
    const at2001 = shelf('racing', 'adventure', 'puzzle', 'racing', 'puzzle', 'adventure', 'racing', 'rhythm');
    expect(openGenres(at2001, DEPTH)).not.toEqual(expect.arrayContaining(['racing'])); // آخر نوعين مقفلين من 2001
    expect(longedGenres(at2001, DEPTH)).toEqual(['rpg']);
  });

  test('عشوائيته من البذرة والرف بس: نفس الجواب لو انسأل ألف مرة، وما يحرّك الجولة', () => {
    const run = createRun(9);
    const frozen = JSON.stringify(run);
    for (let i = 0; i < 1000; i++) expect(drawWanted(run.seed, run.shelf, eraAt(run.month))).toBe(run.wanted);
    expect(JSON.stringify(run)).toBe(frozen);
  });
});

describe('كم يبيع', () => {
  test('مرة ونص بالضبط، ضرب أو ما ضرب، وفوقها 3٪ لكل قطعة من جهازه، والدرجة والنقاد ما يتغيرون', () => {
    expect(AUDIENCE.SALES_MULT).toBe(1.5);
    const seen = { hit: 0, miss: 0 };
    const owned = [0, 0, 0, 0, 0];
    for (const seed of seeds(60)) {
      eachChoice(seed, (run) => {
        // بأرقام مكتوبة هنا مو من الكود: القطع بعد نطة الجمهور
        const withParts = (sales: number) => Math.round(sales * (1 + 0.03 * run.parts));
        const play = (glow: boolean) => {
          const copy: Run = JSON.parse(JSON.stringify(run));
          const genre = run.wanted!;
          if (!glow) copy.wanted = openOf(copy).find((g) => g !== genre)!;
          makeByHand(copy, genre, { rngState: seed }, seed % 2 ? [0.8, 1.6] : [2.5, 4]);
          const review = copy.current!.project.review!;
          return { review, settlement: settle(copy) };
        };
        const [plain, glow] = [play(false), play(true)];
        const { baseSales } = plain.review;
        expect(plain.review.sales).toBe(withParts(baseSales));
        expect(glow.review.sales).toBe(withParts(Math.round(baseSales * 1.5)));
        expect({ ...glow.review, sales: 0 }).toEqual({ ...plain.review, sales: 0 });
        expect([glow.settlement.sales, glow.settlement.baseSales]).toEqual([glow.review.sales, baseSales]);
        expect([plain.settlement.sales, plain.settlement.baseSales]).toEqual([plain.review.sales, baseSales]);
        owned[run.parts]++;
        seen[glow.review.average >= STUDIO.HIT_AVERAGE ? 'hit' : 'miss']++;
      });
    }
    expect(Math.min(seen.hit, seen.miss)).toBeGreaterThan(50);
    // بدون جهاز، وبكل عدد من قطعه
    expect(Math.min(...owned)).toBeGreaterThan(10);
  });

  test('اللي يتركه ما يتعاقب: غلاف ثاني يبيع على الجدول', () => {
    const run = createRun(3);
    const other = openOf(run).find((g) => g !== run.wanted)!;
    chooseGenre(run, other);
    expect(run.current!.project.wanted).toBe(false);
  });
});

test('بذور ثابتة: نفس اللعب يطلع نفس الأغلفة والأسماء والمرشّحين والنقاد بالحرف', () => {
  let hash = 0x811c9dc5;
  const eat = (text: string) => {
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  };
  for (const seed of seeds(60)) {
    const run = createRun(seed);
    for (;;) {
      eat(JSON.stringify(run.covers));
      const open = openOf(run);
      makeByHand(run, open[(seed + run.jobs) % open.length], { rngState: seed });
      eat(run.current!.name);
      run.cash = 9000;
      settle(run);
      eat(JSON.stringify(run.shelf.at(-1)));
      if (run.outcome || run.month >= 276) break;
      expand(run);
      eat(JSON.stringify(run.candidates));
      for (const c of run.candidates.slice()) {
        const [desk] = emptyDesks(run);
        if (desk !== undefined) hire(run, c.id, desk);
      }
      train(run, run.jobs % run.team.length);
      nextGame(run);
    }
  }
  // البصمة القديمة (234982944) كانت على 12 لعبة بسنينها. مع الساعة تغيّر عدد الألعاب ومجرى الأغلفة، فانحسبت من جديد في 3ب.
  // تتغير بس إذا تغيّرت العشوائية أو الأنواع أو الأسماء أو المهلات بقصد
  // 646784560 لين خطوة 3: العادية 10 مهام في كل العصور، ومعها extra للكبيرة، وsize على الرف، والضربة × 2. وبعدها أرقام خيار «أ»
  expect(hash).toBe(1298717599);
  expect(ERAS).toHaveLength(3);
});
