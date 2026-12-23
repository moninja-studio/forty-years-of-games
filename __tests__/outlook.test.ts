/** اللي يعرضه الفنان من المحرك: الخطر قبل القرار، وعنوان النهاية حسب الضربات. */
import { ERAS, GRADES, HQS, RESEARCH, RUN, STUDIO, TAIL } from '../src/data/balance';
import { playProject, randomPolicy, smartPolicy } from '../src/engine/bots';
import { advance, salesFor, step, wantedSales } from '../src/engine/project';
import { nextFloat, pick } from '../src/engine/rng';
import {
  billOf, buyCentre, checkResearch, chooseGenre, createRun, emptyDesks, eraAt, expand, gradeOf, hire, incomeOf, monthAt, nextGame, nextGradeHits, outlook, researchGap, salaryOf, settle, settleResearch,
  startResearch, train, yearAt, type Run,
} from '../src/engine/run';
import { goalText, gradeTitle, needText } from '../src/ui/words';
import { afterGames, openOf, plainCover, range, shelfGame, shopWhen } from './play';

const [PIXEL, MUSIC] = ERAS;

/** دكّان في هذي السنة بفريق البداية وبدون ألعاب تبيع، والرصيد cash. */
function shopIn(year: number, cash: number, seed = 4): Run {
  const run = shopWhen(seed, afterGames(1), cash);
  const month = Math.max(monthAt(year), 40);
  return { ...run, month, shelf: run.shelf.map((g) => ({ ...g, released: 11, hit: false })) };
}
/** مصاريف لعبة كاملة بالمهلة. */
const fullPay = (run: Run, bill = billOf(run)) => Math.round(eraAt(run.month).months * bill);

describe('وش لازم اللعبة الجاية تسوي عشان ما يفلس الاستوديو', () => {
  const PAY = fullPay(shopIn(1988, 0));

  test('الرصيد يغطي مصاريف المهلة كاملة = ما فيه خطر، ولا كلمة', () => {
    const look = outlook(shopIn(1988, PAY));
    expect(look).toMatchObject({ cash: PAY, bill: 3 * RUN.SALARY_PER_STAR, need: 0, risk: 'none' });
    expect(needText(look)).toBeNull();
  });

  test('ناقص أقل من مبيعات أسوأ لعبة = برضو ما فيه خطر', () => {
    const worst = salesFor(STUDIO.SCORE_MIN, PIXEL.taskCount, PIXEL.salesMult);
    expect(outlook(shopIn(1988, PAY - worst))).toMatchObject({ need: worst, risk: 'none' });
    expect(outlook(shopIn(1988, PAY - worst - 1)).risk).toBe('sell');
  });

  test('الدرجات بالترتيب: يبيع، ثم خطر، ثم ضربة، ثم اللامع بس، ثم ما تكفي ضربة', () => {
    const at = (need: number) => outlook(shopIn(1988, 0), { cash: PAY - need });
    expect(needText(at(40))).toBe('لازم تبيع 40 ألف');
    expect(at(40).risk).toBe('sell');
    expect(at(salesFor(RUN.RISKY_SCORE, 10, 1)).risk).toBe('sell');
    expect(at(salesFor(RUN.RISKY_SCORE, 10, 1) + 1).risk).toBe('risky');
    expect(at(salesFor(23 / 3, 10, 1)).risk).toBe('risky'); // 7.7: آخر درجة بدون ختم
    const pastRisky = salesFor(23 / 3, 10, 1) + 1;
    expect(at(pastRisky).risk).toBe('hit');
    expect(needText(at(pastRisky))).toBe(`لازم تبيع ${pastRisky} ألف`); // مو «لازم ضربة»: لامعة بدون ضربة ممكن تكفي
    expect(needText(at(218))).toBe('لازم تبيع 218 ألف');
    const best = salesFor(STUDIO.SCORE_MAX, 10, 1);
    expect(at(best).risk).toBe('hit');
    expect(at(best + 1)).toMatchObject({ risk: 'wanted', score: null });
    expect(needText(at(best + 1))).toBe('ما يكفي إلا اللامع');
    expect(at(wantedSales(best)).risk).toBe('wanted');
    expect(at(wantedSales(best) + 1)).toMatchObject({ risk: 'short', score: null });
    expect(needText(at(wantedSales(best) + 1))).toBe('ما تكفي ضربة');
  });

  test('يحسب على حجم اللعبة الجاية ومهلتها: نفس الناقص أهون في 1991', () => {
    const need = 120;
    const at = (year: number) => outlook(shopIn(year, fullPay(shopIn(year, 0)) - need));
    const [pixel, music] = [at(1990), at(1991)];
    expect([pixel.need, music.need]).toEqual([need, need]);
    expect(pixel.score!).toBeGreaterThan(music.score!);
    expect(music.score).toBe(Array.from({ length: 28 }, (_, i) => (i + 3) / 3).find((a) => salesFor(a, MUSIC.taskCount, MUSIC.salesMult) >= need));
    // وفي الاختيار (اللعبة صارت الحالية) نفس الجواب
    const run = shopIn(1991, 60);
    const before = outlook(run);
    nextGame(run);
    expect(outlook(run)).toEqual(before);
  });

  test('المعيار 13: على كل شهر من المهلة. «لازم تبيع س» تنجح بـ س وتفلس بـ س−1، وبدون تحذير ولا إفلاس', () => {
    const texts = new Set<string>();
    let tested = 0;
    const rng = { rngState: 77 };
    for (const year of [1986, 1990, 1991, 2000, 2001, 2006]) {
      for (let k = 0; k < 40; k++) {
        const now = monthAt(year) + (k % 12);
        const base = shopIn(year, 0);
        // ألعاب تبيع في وسطها: دخل يطيح في نص المهلة، وشهور متأخرة أغلى من بدري والعكس
        const shelf = [30, 20, 9, 3, 1].slice(0, k % 4).map((ago, i) => shelfGame('racing', Math.max(1, now - ago), { hit: (k + i) % 2 === 0, sales: 60 + Math.floor(nextFloat(rng) * 700) }));
        const run: Run = { ...base, month: now, shelf, cash: Math.floor(nextFloat(rng) * 90) };
        const { months } = eraAt(now);
        const look = outlook(run);
        const text = needText(look);
        texts.add(text?.replace(/\d+/, '#') ?? 'null');
        const worst = salesFor(STUDIO.SCORE_MIN, eraAt(now).taskCount, eraAt(now).salesMult);
        /** يعيش في كل نهاية ممكنة: بعد شهر، شهرين ... لين المهلة. */
        const survives = (sales: number) => range(1, months).every((m) => run.cash + incomeOf(shelf, now, now + m) + sales - Math.round(m * billOf(run)) >= 0);
        if (look.risk === 'none') expect(survives(worst)).toBe(true);
        else {
          tested++;
          expect([survives(look.need), survives(look.need - 1)]).toEqual([true, false]);
        }
      }
    }
    expect(tested).toBeGreaterThan(60);
    expect(texts.size).toBeGreaterThan(1);
  });

  test('والمحرك نفسه يقول نفس الشي: نوقف اللعبة على كل شهر، ونبيع س ثم س−1', () => {
    for (const month of range(1, PIXEL.months)) {
      for (const [less, dead] of [[0, false], [1, true]] as const) {
        const run = shopIn(1988, 0);
        run.month = 36;
        run.shelf = [shelfGame('puzzle', 30, { hit: true, sales: 300 })];
        run.wanted = 'racing';
        const pay = Math.round(month * billOf(run)) - incomeOf(run.shelf, 36, 36 + month);
        nextGame(run);
        run.cash = 0;
        chooseGenre(run, 'racing');
        const p = run.current!.project;
        while (p.tick < month * 40 - 1) step(p);
        if (month < PIXEL.months) p.tasks.forEach((t) => (t.status = 'done'));
        step(p);
        expect(p.over).toBe(true);
        p.review!.sales = p.review!.baseSales = pay - less;
        settle(run);
        expect([month, run.outcome === 'bankrupt', run.cash]).toEqual([month, dead, 0 - less]);
      }
    }
  });

  test('المعاينة = اللي يصير فعلاً بعد التوسعة والمركز والتوظيف والتدريب، وما تغيّر الجولة', () => {
    const run = shopWhen(4, afterGames(3), 700);
    run.month = Math.max(run.month, monthAt(1987));
    const frozen = JSON.stringify(run);
    const bigger = HQS[1];
    const afterExpand = outlook(run, { cash: -bigger.price, bill: bigger.rent });
    const afterCentre = outlook(run, { cash: -RESEARCH.PRICE });
    expect(JSON.stringify(run)).toBe(frozen);
    const copy: Run = JSON.parse(frozen);
    expect(buyCentre(copy)).toBe('ok');
    expect(outlook(copy)).toEqual(afterCentre);
    expand(run);
    expect(outlook(run)).toEqual(afterExpand);
    const [c] = run.candidates;
    const afterHire = outlook(run, { bill: salaryOf(c) });
    hire(run, c.id, 3);
    expect(outlook(run)).toEqual(afterHire);
    const afterTrain = outlook(run, { cash: -RUN.TRAIN_COST });
    train(run, 0);
    expect(outlook(run)).toEqual(afterTrain);
  });

  test('ما يكذب أبداً: كل ناقص ممكن مع كل متوسط نقاد ممكن، لامع أو عادي، في العصور الثلاثة', () => {
    const averages = Array.from({ length: STUDIO.CRITICS * (STUDIO.SCORE_MAX - STUDIO.SCORE_MIN) + 1 }, (_, i) => (STUDIO.CRITICS * STUDIO.SCORE_MIN + i) / STUDIO.CRITICS);
    const texts = new Set<string>();
    for (const year of [1988, 1991, 2001]) {
      const run = shopIn(year, 0);
      const era = eraAt(run.month);
      const bill = fullPay(run);
      for (let need = -30; need <= 1000; need++) {
        const look = outlook(run, { cash: bill - need });
        const text = needText(look);
        /** يعيش بغلاف عادي، ويعيش باللامع. */
        const sells = (average: number) => {
          const plain = salesFor(average, era.taskCount, era.salesMult);
          return [plain, wantedSales(plain)];
        };
        const word = text?.replace(/[\d.]+/, '#') ?? null;
        texts.add(String(word));
        const number = Number(text?.match(/[\d.]+/)?.[0]);
        const cases = averages.map(sells);
        if (word === 'ما يكفي إلا اللامع') {
          // ولا غلاف عادي يعيش بأي درجة، واللامع يعيش بأعلى درجة على الأقل
          expect([cases.some(([plain]) => plain >= need), cases.some(([, glow]) => glow >= need)]).toEqual([false, true]);
          continue;
        }
        for (const sales of cases.flat()) {
          const says = word === null ? true : word === 'لازم تبيع # ألف' ? sales >= number : false; // ما تكفي ضربة
          const lives = look.cash + sales - bill >= 0;
          if (says !== lives) throw new Error(`عصر ${era.id}، ناقص ${need}، مبيعات ${sales}: «${text}» والحقيقة ${lives ? 'يعيش' : 'يفلس'}`);
        }
      }
    }
    expect([...texts].sort()).toEqual(['null', 'لازم تبيع # ألف', 'ما يكفي إلا اللامع', 'ما تكفي ضربة'].sort());
  });

  test('التحذير قبل كل لعبة يصدق بعدها: 600 جولة، بتوظيف وتدريب وتوسعة ومركز وأبحاث عشوائية. وولا إفلاس من الأبحاث', () => {
    const seen: Record<string, number> = {};
    let broke = 0;
    let labs = 0;
    let covered = 0;
    for (let seed = 1; seed <= 600; seed++) {
      const run = createRun(seed);
      const rng = { rngState: seed * 7 };
      for (;;) {
        const look = outlook(run);
        const text = needText(look);
        const genre = pick(rng, openOf(run));
        // نص اللاعبين شاطرين، والباقي يوزّعون عشوائي أو يوقفون في النص
        chooseGenre(run, genre);
        const p = run.current!.project;
        if (seed % 2) playProject(p, smartPolicy, rng, () => 24, 24);
        else {
          playProject(p, seed % 4 ? randomPolicy : () => null, rng, () => 24, 24);
        }
        const { average, sales } = p.review!;
        const { months } = eraAt(run.month);
        settle(run);
        const alive = run.outcome !== 'bankrupt';
        seen[look.risk] = (seen[look.risk] ?? 0) + 1;
        if (look.risk === 'none') expect(alive).toBe(true);
        else {
          // اللي يخلّص بدري يدفع أقل: التحذير على أسوأ شهر في المهلة، فاللي باع قده ما يفلس أبداً
          if (sales >= look.need) expect(alive).toBe(true);
          else if (run.settlement!.months === months && look.need === Math.round(months * look.bill) - run.settlement!.income - look.cash) expect(alive).toBe(false);
          else covered++;
          if (text !== 'ما يكفي إلا اللامع') expect(text).toBe(`لازم تبيع ${look.need} ألف`);
          void average;
        }
        if (run.outcome) {
          broke += alive ? 0 : 1;
          break;
        }
        if (nextFloat(rng) < 0.7) expand(run);
        for (const c of run.candidates.slice()) if (nextFloat(rng) < 0.7) hire(run, c.id, pick(rng, emptyDesks(run)));
        for (const m of run.team) if (nextFloat(rng) < 0.5) train(run, m.id);
        if (nextFloat(rng) < 0.5) buyCentre(run);
        if (checkResearch(run) === 'ok' && nextFloat(rng) < 0.4) {
          startResearch(run);
          playProject(run.lab!, seed % 3 ? smartPolicy : () => null, rng, () => 24, 24);
          settleResearch(run);
          expect(run.cash).toBeGreaterThanOrEqual(0);
          labs++;
        }
        if (seed % 3 === 0) run.cash = 0; // «ما تكفي ضربة» نادرة: نصفّر الصندوق في ثلث الجولات عشان تنفحص
        const shop = outlook(run);
        nextGame(run);
        expect(outlook(run)).toEqual(shop); // اللي على الزر في الدكّان = اللي في الاختيار
      }
    }
    expect(broke).toBeGreaterThan(50);
    expect([labs > 100, covered > 0]).toEqual([true, true]);
    for (const risk of ['none', 'sell', 'risky', 'hit']) expect(seen[risk]).toBeGreaterThan(30);
    expect(seen.wanted).toBeGreaterThan(0); // نادرة. و«ما تكفي ضربة» صارت أندر (لازم ولا اللامع يكفي)، وكل حالاتها في الاختبار اللي فوق
  });

  test('الأبحاث: «ناقصك س لرواتبها» صادقة. بـ س تنفتح وما تفلّس حتى لو ما خلّص ولا مهمة، وبأقل منها بألف مقفلة', () => {
    for (const seed of range(1, 30)) {
      const run = shopWhen(seed, (r) => yearAt(r.month) >= 1988, 500);
      buyCentre(run);
      if (seed % 2) run.shelf = [];
      run.cash = 0;
      const gap = researchGap(run);
      if (!gap) {
        expect(checkResearch(run)).toBe('ok');
        continue;
      }
      run.cash = gap - 1;
      expect([researchGap(run), checkResearch(run), startResearch(run), run.phase]).toEqual([1, 'poor', 'poor', 'shop']);
      run.cash = gap;
      expect(startResearch(run)).toBe('ok');
      advance(run.lab!, 1e4);
      settleResearch(run);
      expect(run.cash).toBeGreaterThanOrEqual(0);
      if (seed % 2) expect(run.cash).toBe(0);
      expect(run.outcome).toBeNull();
    }
    expect(TAIL.hit.months).toBeGreaterThan(RESEARCH.MONTHS);
  });

  test('أقل مبيعات يقولها صادقة: بها يعيش بالضبط، وبأقل منها بألف يفلس', () => {
    // أسوأ لعبة تبيع 20 بالضبط: رصيد يخلي الناقص 20 يعيش، و21 يفلس
    for (const [need, outcome] of [[20, null], [21, 'bankrupt']] as const) {
      const run = shopIn(1988, PAY - need);
      run.wanted = 'racing';
      nextGame(run);
      expect(outlook(run)).toMatchObject({ need, bill: billOf(run) });
      chooseGenre(run, plainCover(run));
      advance(run.current!.project, run.current!.project.totalTicks);
      settle(run);
      expect(run.outcome).toBe(outcome);
    }
  });
});

describe('عنوان النهاية يتبع الضربات', () => {
  test('كل عدد ضربات له عنوان، وما ينزل لما تزيد', () => {
    const titles = range(0, 25).map(gradeOf);
    expect(titles).toEqual([...Array(9).fill('survived'), ...Array(6).fill('success'), ...Array(11).fill('legend')]);
    expect(GRADES.map((g) => g.hits)).toEqual([...GRADES.map((g) => g.hits)].sort((a, b) => b - a));
    expect(GRADES[GRADES.length - 1].hits).toBe(0);
  });

  test('الكلام على الشاشة: العنوان، واللي يوصّلك للي فوقه', () => {
    expect([8, 9, 15, 24].map(gradeTitle)).toEqual(['استوديوك صمد!', 'استوديوك نجح!', 'استوديو أسطوري!', 'استوديو أسطوري!']);
    expect([0, 8, 9, 14, 15, 24].map((h) => goalText(h, 24))).toEqual([
      'بـ9 ينجح', 'بـ9 ينجح', 'بـ15 يصير أسطوري', 'بـ15 يصير أسطوري', 'بـ24 تصير كاملة', 'كل ألعابك ضربات!',
    ]);
    expect([nextGradeHits(0), nextGradeHits(9), nextGradeHits(15)]).toEqual([9, 15, null]);
  });
});
