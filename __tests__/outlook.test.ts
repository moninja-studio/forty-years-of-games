/** اللي يعرضه الفنان من المحرك: الخطر قبل القرار، وعنوان النهاية حسب الضربات. */
import { ERAS, GRADES, HQS, RUN, STUDIO } from '../src/data/balance';
import { makeByHand } from '../src/engine/bots';
import { advance, salesFor } from '../src/engine/project';
import {
  billOf, chooseGenre, createRun, expand, gradeOf, hire, nextGradeHits, nextProject, outlook, RUN_PROJECTS, salaryOf, settle, train,
  type Run,
} from '../src/engine/run';
import { goalText, gradeTitle, needText } from '../src/ui/words';

const [PIXEL, MUSIC] = ERAS;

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

  test('الدرجات بالترتيب: يبيع، ثم خطر، ثم ضربة، ثم ما تكفي ضربة', () => {
    const at = (cash: number) => outlook(shopAfter(0, 90), { cash: cash - 90 });
    expect(needText(at(50))).toBe('لازم تبيع 40');
    expect(at(50).risk).toBe('sell');
    expect(at(90 - salesFor(RUN.RISKY_SCORE, 10, 1)).risk).toBe('sell');
    expect(at(90 - salesFor(RUN.RISKY_SCORE, 10, 1) - 1).risk).toBe('risky');
    expect(at(90 - salesFor(23 / 3, 10, 1)).risk).toBe('risky'); // 7.7: آخر درجة بدون ختم
    expect(needText(at(90 - salesFor(23 / 3, 10, 1) - 1))).toBe('لازم ضربة');
    expect(needText(at(90 - 175))).toBe('لازم ضربة 9'); // ضربة بـ8.7 تبيع 173 وما تكفي
    expect(at(90 - salesFor(STUDIO.SCORE_MAX, 10, 1)).risk).toBe('hit');
    expect(at(90 - salesFor(STUDIO.SCORE_MAX, 10, 1) - 1)).toMatchObject({ risk: 'short', score: null });
    expect(needText(at(-200))).toBe('ما تكفي ضربة');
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
    const run = shopAfter(2, 400);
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

  test('أقل مبيعات يقولها صادقة: بها يعيش بالضبط، وبأقل منها بقرش يفلس', () => {
    // أسوأ لعبة تبيع 20 بالضبط: رصيد يخلي الناقص 20 يعيش، و21 يفلس
    for (const [need, outcome] of [[20, null], [21, 'bankrupt']] as const) {
      const run = shopAfter(0, 90 - need);
      nextProject(run);
      expect(outlook(run)).toMatchObject({ need, bill: billOf(run) });
      chooseGenre(run, run.covers.find((c) => !c.locked)!.genre);
      advance(run.current!.project, run.current!.project.totalTicks);
      settle(run);
      expect(run.outcome).toBe(outcome);
    }
  });
});

describe('عنوان النهاية يتبع الضربات', () => {
  test('كل عدد ضربات له عنوان، وما ينزل لما تزيد', () => {
    const titles = Array.from({ length: RUN_PROJECTS + 1 }, (_, hits) => gradeOf(hits));
    expect(titles).toEqual(['survived', 'survived', 'survived', 'survived', 'survived', 'success', 'success', 'legend', 'legend']);
    expect(GRADES.map((g) => g.hits)).toEqual([...GRADES.map((g) => g.hits)].sort((a, b) => b - a));
    expect(GRADES[GRADES.length - 1].hits).toBe(0);
  });

  test('الكلام على الشاشة: العنوان، واللي يوصّلك للي فوقه', () => {
    expect([3, 5, 7, 8].map(gradeTitle)).toEqual(['استوديوك صمد!', 'استوديوك نجح!', 'استوديو أسطوري!', 'استوديو أسطوري!']);
    expect([0, 4, 5, 6, 7, 8].map((h) => goalText(h, RUN_PROJECTS))).toEqual([
      'بـ5 ينجح', 'بـ5 ينجح', 'بـ7 يصير أسطوري', 'بـ7 يصير أسطوري', 'بـ8 تصير كاملة', 'كل ألعابك ضربات!',
    ]);
    expect([nextGradeHits(0), nextGradeHits(5), nextGradeHits(7)]).toEqual([5, 7, null]);
  });
});
