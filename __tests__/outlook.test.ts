/** اللي يعرضه الفنان من المحرك: الخطر قبل القرار، وعنوان النهاية حسب الضربات. */
import { ERAS, GRADES, HQS, RUN, STUDIO } from '../src/data/balance';
import { makeByHand, playProject, randomPolicy, smartPolicy } from '../src/engine/bots';
import { advance, salesFor, wantedSales } from '../src/engine/project';
import { nextFloat, pick } from '../src/engine/rng';
import {
  billOf, chooseGenre, createRun, emptyDesks, expand, gradeOf, hire, nextGradeHits, nextProject, outlook, RUN_PROJECTS, salaryOf, settle, train,
  type Run,
} from '../src/engine/run';
import { goalText, gradeTitle, needText } from '../src/ui/words';

const [PIXEL, MUSIC, DEPTH] = ERAS;

/** في الدكّان بعد المشروع رقم index، والرصيد cash. */
function shopAfter(index: number, cash: number, seed = 4): Run {
  const run = createRun(seed);
  for (;;) {
    makeByHand(run, run.covers.find((c) => !c.locked)!.genre, { rngState: seed });
    settle(run);
    if (run.index === index) break;
    run.cash = Math.max(run.cash, 300);
    nextProject(run);
  }
  run.cash = cash;
  return run;
}

describe('وش لازم اللعبة الجاية تسوي عشان ما يفلس الاستوديو', () => {
  test('الرصيد يغطي المصاريف = ما فيه خطر، ولا كلمة', () => {
    const look = outlook(shopAfter(0, 90));
    expect(look).toMatchObject({ cash: 90, bill: 90, need: 0, risk: 'none' });
    expect(needText(look)).toBeNull();
  });

  test('ناقص أقل من مبيعات أسوأ لعبة = برضو ما فيه خطر', () => {
    const worst = salesFor(STUDIO.SCORE_MIN, PIXEL.taskCount, PIXEL.salesMult);
    expect(outlook(shopAfter(0, 90 - worst))).toMatchObject({ need: worst, risk: 'none' });
    expect(outlook(shopAfter(0, 90 - worst - 1)).risk).toBe('sell');
  });

  test('الدرجات بالترتيب: يبيع، ثم خطر، ثم ضربة، ثم اللامع بس، ثم ما تكفي ضربة', () => {
    const at = (cash: number) => outlook(shopAfter(0, 90), { cash: cash - 90 });
    expect(needText(at(50))).toBe('لازم تبيع 40');
    expect(at(50).risk).toBe('sell');
    expect(at(90 - salesFor(RUN.RISKY_SCORE, 10, 1)).risk).toBe('sell');
    expect(at(90 - salesFor(RUN.RISKY_SCORE, 10, 1) - 1).risk).toBe('risky');
    expect(at(90 - salesFor(23 / 3, 10, 1)).risk).toBe('risky'); // 7.7: آخر درجة بدون ختم
    const pastRisky = salesFor(23 / 3, 10, 1) + 1;
    expect(at(90 - pastRisky).risk).toBe('hit');
    expect(needText(at(90 - pastRisky))).toBe(`لازم تبيع ${pastRisky}`); // مو «لازم ضربة»: لامعة بدون ضربة ممكن تكفي
    expect(needText(at(90 - 218))).toBe('لازم تبيع 218');
    expect(at(90 - salesFor(STUDIO.SCORE_MAX, 10, 1)).risk).toBe('hit');
    const best = salesFor(STUDIO.SCORE_MAX, 10, 1);
    expect(at(90 - best - 1)).toMatchObject({ risk: 'wanted', score: null });
    expect(needText(at(90 - best - 1))).toBe('ما يكفي إلا اللامع');
    expect(at(90 - wantedSales(best)).risk).toBe('wanted');
    expect(at(90 - wantedSales(best) - 1)).toMatchObject({ risk: 'short', score: null });
    expect(needText(at(90 - wantedSales(best) - 1))).toBe('ما تكفي ضربة');
  });

  test('يحسب على حجم اللعبة الجاية: نفس الناقص أهون في 1993', () => {
    const pixel = outlook(shopAfter(2, 0), { bill: 60 });
    const music = outlook(shopAfter(3, 0), { bill: 60 });
    expect(pixel.need).toBe(music.need);
    expect(pixel.score!).toBeGreaterThan(music.score!);
    // وفي الاختيار (اللعبة صارت الحالية) نفس الجواب
    const run = shopAfter(3, 0);
    const before = outlook(run);
    nextProject(run);
    expect(outlook(run)).toEqual(before);
    expect(before.score).toBe(Array.from({ length: 28 }, (_, i) => (i + 3) / 3).find((a) => salesFor(a, MUSIC.taskCount, MUSIC.salesMult) >= before.need));
  });

  test('المعاينة = اللي يصير فعلاً بعد التوسعة والتوظيف والتدريب، وما تغيّر الجولة', () => {
    const run = shopAfter(2, 500);
    const frozen = JSON.stringify(run);
    const bigger = HQS[1];
    const afterExpand = outlook(run, { cash: -bigger.price, bill: bigger.rent });
    expect(JSON.stringify(run)).toBe(frozen);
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
    for (const [index, era] of [[0, PIXEL], [3, MUSIC], [7, DEPTH]] as const) {
      const run = shopAfter(index, 0);
      const bill = billOf(run);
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
          const says = word === null ? true : word === 'لازم تبيع #' ? sales >= number : false; // ما تكفي ضربة
          const lives = look.cash + sales - bill >= 0;
          if (says !== lives) throw new Error(`عصر ${era.id}، ناقص ${need}، مبيعات ${sales}: «${text}» والحقيقة ${lives ? 'يعيش' : 'يفلس'}`);
        }
      }
    }
    expect([...texts].sort()).toEqual(['null', 'لازم تبيع #', 'ما يكفي إلا اللامع', 'ما تكفي ضربة'].sort());
  });

  test('التحذير قبل كل لعبة يطابق اللي صار بعدها: 600 جولة، بتوظيف وتدريب وتوسعة عشوائية', () => {
    const seen: Record<string, number> = {};
    let broke = 0;
    for (let seed = 1; seed <= 600; seed++) {
      const run = createRun(seed);
      const rng = { rngState: seed * 7 };
      for (;;) {
        const look = outlook(run);
        const text = needText(look);
        const { genre } = pick(rng, run.covers.filter((c) => !c.locked));
        // نص اللاعبين شاطرين، والباقي يوزّعون عشوائي أو يوقفون في النص
        chooseGenre(run, genre);
        const p = run.current!.project;
        if (seed % 2) playProject(p, smartPolicy, rng, () => 24, 24);
        else {
          playProject(p, seed % 4 ? randomPolicy : () => null, rng, () => 24, 24);
        }
        const { average, sales } = p.review!;
        settle(run);
        const alive = run.outcome !== 'bankrupt';
        seen[look.risk] = (seen[look.risk] ?? 0) + 1;
        if (look.risk === 'none') expect(alive).toBe(true);
        else if (look.risk === 'short') expect(alive).toBe(false);
        else {
          expect(alive).toBe(sales >= look.need);
          if (text !== 'ما يكفي إلا اللامع') expect(text).toBe(`لازم تبيع ${look.need}`);
          if (!p.wanted && (look.risk === 'wanted' || (look.risk === 'hit' && average < STUDIO.HIT_AVERAGE))) expect(alive).toBe(false);
        }
        if (run.outcome) {
          broke += alive ? 0 : 1;
          break;
        }
        if (nextFloat(rng) < 0.7) expand(run);
        for (const c of run.candidates.slice()) if (nextFloat(rng) < 0.7) hire(run, c.id, pick(rng, emptyDesks(run)));
        for (const m of run.team) if (nextFloat(rng) < 0.5) train(run, m.id);
        if (seed % 3 === 0) run.cash = 0; // «ما تكفي ضربة» نادرة: نصفّر الصندوق في ثلث الجولات عشان تنفحص
        const shop = outlook(run);
        nextProject(run);
        expect(outlook(run)).toEqual(shop); // اللي على الزر في الدكّان = اللي في الاختيار
      }
    }
    expect(broke).toBeGreaterThan(50);
    for (const risk of ['none', 'sell', 'risky', 'hit']) expect(seen[risk]).toBeGreaterThan(100);
    expect(seen.wanted).toBeGreaterThan(0); // نادرة. و«ما تكفي ضربة» صارت أندر (لازم ولا اللامع يكفي)، وكل حالاتها في الاختبار اللي فوق
  });

  test('أقل مبيعات يقولها صادقة: بها يعيش بالضبط، وبأقل منها بقرش يفلس', () => {
    // أسوأ لعبة تبيع 20 بالضبط: رصيد يخلي الناقص 20 يعيش، و21 يفلس
    for (const [need, outcome] of [[20, null], [21, 'bankrupt']] as const) {
      const run = shopAfter(0, 90 - need);
      nextProject(run);
      expect(outlook(run)).toMatchObject({ need, bill: billOf(run) });
      chooseGenre(run, run.covers.find((c) => !c.locked && c.genre !== run.wanted)!.genre);
      advance(run.current!.project, run.current!.project.totalTicks);
      settle(run);
      expect(run.outcome).toBe(outcome);
    }
  });
});

describe('عنوان النهاية يتبع الضربات', () => {
  test('كل عدد ضربات له عنوان، وما ينزل لما تزيد', () => {
    const titles = Array.from({ length: RUN_PROJECTS + 1 }, (_, hits) => gradeOf(hits));
    expect(titles).toEqual([...Array(7).fill('survived'), ...Array(3).fill('success'), ...Array(3).fill('legend')]);
    expect(GRADES.map((g) => g.hits)).toEqual([...GRADES.map((g) => g.hits)].sort((a, b) => b - a));
    expect(GRADES[GRADES.length - 1].hits).toBe(0);
  });

  test('الكلام على الشاشة: العنوان، واللي يوصّلك للي فوقه', () => {
    expect([6, 7, 10, 12].map(gradeTitle)).toEqual(['استوديوك صمد!', 'استوديوك نجح!', 'استوديو أسطوري!', 'استوديو أسطوري!']);
    expect([0, 6, 7, 9, 10, 12].map((h) => goalText(h, RUN_PROJECTS))).toEqual([
      'بـ7 ينجح', 'بـ7 ينجح', 'بـ10 يصير أسطوري', 'بـ10 يصير أسطوري', 'بـ12 تصير كاملة', 'كل ألعابك ضربات!',
    ]);
    expect([nextGradeHits(0), nextGradeHits(7), nextGradeHits(10)]).toEqual([7, 10, null]);
  });
});
