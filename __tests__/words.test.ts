/** نصوص تتغير حسب الشخص: المذكر والمؤنث والجمع. */
import { FEMALE_NAMES, MALE_NAMES } from '../src/data/names';
import { HQS } from '../src/data/balance';
import { awayHint, billText, earlyHq, engineNews, hitsLabel, hitsWord, isFemale, lastDeskText, placeHint, needText, salaryHint, trainHint } from '../src/ui/words';
import { money } from '../src/ui/numbers';

describe('لوحة الدورة: «يغيب» أو «تغيب» حسب اللي راح', () => {
  test('كل اسم مؤنث بصيغة المؤنث، وكل اسم مذكر بصيغة المذكر', () => {
    for (const n of FEMALE_NAMES) expect([n, isFemale(n), awayHint([n], false)]).toEqual([n, true, 'تغيب الشغلة الجاية، وترجع بنجمة']);
    for (const n of MALE_NAMES) expect([n, isFemale(n), awayHint([n], false)]).toEqual([n, false, 'يغيب الشغلة الجاية، ويرجع بنجمة']);
  });

  test('قبل آخر لعبة يقول إنه يغيب عنها، بدل ما يوعد بنجمة ما تلحق تفيد', () => {
    expect(trainHint(false)).toBe('يغيب شغلة وحدة، ويرجع بنجمة وراتب أعلى');
    expect(trainHint(true)).toBe('يغيب عن آخر لعبة');
  });

  test('اثنين مع بعض: جمع', () => {
    expect(awayHint(['نورة', 'خالد'], false)).toBe('يغيبون شغلة وحدة، ويرجعون بنجمة');
  });

  test('اللي راح قبل آخر لعبة: ما نوعده بنجمة، نفس اللي قلناه قبل ما يروح', () => {
    expect([['خالد'], ['نورة'], ['نورة', 'خالد']].map((names) => awayHint(names, true))).toEqual(['يغيب عن آخر لعبة', 'تغيب عن آخر لعبة', 'يغيبون عن آخر لعبة']);
  });
});

describe('المرشّح بيدك: راتبه ومكانه', () => {
  test('بصيغة المذكر والمؤنث', () => {
    expect([salaryHint('خالد', 4), placeHint('خالد')]).toEqual(['راتبه 4 ألف في الشهر', 'حطّه على مكتب فاضي']);
    expect([salaryHint('نورة', 2), placeHint('نورة')]).toEqual(['راتبها 2 ألف في الشهر', 'حطّها على مكتب فاضي']);
  });
});

describe('نصوص 3أ من الوثيقة بالحرف', () => {
  test('تحذير آخر مكتب', () => {
    expect([
      lastDeskText({ skill: 'sound', year: 1991 }),
      lastDeskText({ skill: 'story', year: 2001 }),
      lastDeskText({ skill: 'sound', year: null }),
      lastDeskText({ skill: 'story', year: null }),
    ]).toEqual(['آخر مكتب، والصوت جاي في 1991', 'آخر مكتب، والقصة جاية في 2001', 'آخر مكتب، وما عندك صوت', 'آخر مكتب، وما عندك قصة']);
  });

  test('زر التوسعة قبل وقته', () => {
    expect(earlyHq(HQS[2]).join(': ')).toBe('دور في عمارة: يفتح في 2001');
  });
});

describe('نصوص 3ب من الوثيقة بالحرف', () => {
  test('خانة الحساب بشهور الشغلة، والإيجار إذا فيه', () => {
    expect([billText({ rent: 0, months: 11 }), billText({ rent: 28, months: 14 }), billText({ rent: 0, months: 3 })]).toEqual(['رواتب 11 شهر', 'رواتب وإيجار 14 شهر', 'رواتب 3 شهور']);
  });

  test('خبر المحرك', () => {
    expect([2, 3].map(engineNews)).toEqual([['المحرك كبر!', 'يخلّص مهمتين كل لعبة'], ['المحرك كبر!', 'يخلّص 3 مهام كل لعبة']]);
  });

  test('الفلوس بالألف والمليون: رقمين بعد الفاصلة بالكثير، مقطوعة مو مقرّبة', () => {
    expect([0, 7, 412, 999, 1000, 1039, 1999, 12345, -40].map((n) => money(n).replace('\u200E', ''))).toEqual([
      '0 ألف', '7 ألف', '412 ألف', '999 ألف', '1 مليون', '1.03 مليون', '1.99 مليون', '12.34 مليون', '−40 ألف',
    ]);
    expect(money(363, true).replace('\u200E', '')).toBe('+363 ألف');
  });

  test('الخطر ما يقول «ضربة» إلا لما ما يكفي شي', () => {
    const say = (risk: Parameters<typeof needText>[0]['risk']) => needText({ risk, need: 320, cash: 0, bill: 320, score: null });
    expect((['none', 'sell', 'risky', 'hit', 'wanted', 'short'] as const).map(say)).toEqual([
      null, 'لازم تبيع 320 ألف', 'لازم تبيع 320 ألف', 'لازم تبيع 320 ألف', 'ما يكفي إلا اللامع', 'ما تكفي ضربة',
    ]);
  });
});

describe('عدد الضربات: ضربة، ضربتين، ضربات', () => {
  test('الكلمة جنب الرقم الكبير', () => {
    expect([0, 1, 2, 3, 7, 8].map(hitsWord)).toEqual(['ضربات', 'ضربة', 'ضربتين', 'ضربات', 'ضربات', 'ضربات']);
    expect([10, 11, 25].map(hitsWord)).toEqual(['ضربات', 'ضربة', 'ضربة']); // الجولة حول 25 لعبة
  });

  test('الجملة كاملة لقارئ الشاشة', () => {
    expect([0, 1, 2, 3, 8].map((n) => hitsLabel(n, 8))).toEqual(['ولا ضربة من 8', 'ضربة من 8', 'ضربتين من 8', '3 ضربات من 8', '8 ضربات من 8']);
  });
});
