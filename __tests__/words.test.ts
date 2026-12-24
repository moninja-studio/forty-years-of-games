/** نصوص تتغير حسب الشخص: المذكر والمؤنث والجمع. */
import { FEMALE_NAMES, MALE_NAMES } from '../src/data/names';
import { HQS } from '../src/data/balance';
import { awayHint, billText, earlyHq, engineNews, hitsWord, isFemale, lastDeskText, placeHint, needText, salaryHint, shortSaid, trainHint } from '../src/ui/words';
import { money, moneyUp } from '../src/ui/numbers';

describe('لوحة الدورة: «يغيب» أو «تغيب» حسب اللي راح', () => {
  test('كل اسم مؤنث بصيغة المؤنث، وكل اسم مذكر بصيغة المذكر', () => {
    for (const n of FEMALE_NAMES) expect([n, isFemale(n), awayHint([n])]).toEqual([n, true, 'تغيب اللعبة الجاية، وترجع بنجمة']);
    for (const n of MALE_NAMES) expect([n, isFemale(n), awayHint([n])]).toEqual([n, false, 'يغيب اللعبة الجاية، ويرجع بنجمة']);
  });

  test('قبل ما يروح: وش يصير له وراتبه', () => {
    expect(trainHint()).toBe('يغيب لعبة، ويرجع بنجمة وراتب أعلى');
  });

  test('اثنين مع بعض: جمع', () => {
    expect(awayHint(['نورة', 'خالد'])).toBe('يغيبون لعبة، ويرجعون بنجمة');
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
    expect([billText({ rent: 0, months: 11, cost: 0 }), billText({ rent: 28, months: 14, cost: 0 }), billText({ rent: 0, months: 3, cost: 0 }), billText({ rent: 28, months: 14, cost: 380 })]).toEqual(['رواتب 11 شهر', 'رواتب وإيجار 14 شهر', 'رواتب 3 شهور', 'المصاريف والتكلفة']);
  });

  test('خبر المحرك', () => {
    expect([2, 3].map(engineNews)).toEqual([['المحرك كبر!', 'يخلّص مهمتين كل لعبة'], ['المحرك كبر!', 'يخلّص 3 مهام كل لعبة']]);
  });

  test('الفلوس بالألف والمليون: رقمين بعد الفاصلة بالكثير، مقطوعة مو مقرّبة', () => {
    expect([0, 7, 412, 999, 1000, 1039, 1999, 12345, -40].map((n) => money(n).replace('\u200E', ''))).toEqual([
      '0 ألف', '7 ألف', '412 ألف', '999 ألف', '1 مليون', '1.03 مليون', '1.99 مليون', '12.34 مليون', '−40 ألف',
    ]);
    expect(money(363, true).replace('\u200E', '')).toBe('+363 ألف');
    // «لازم» و«ناقصك» لفوق: اللي يوصل الرقم المكتوب لازم يكفيه
    expect([744, 999, 1000, 1203, 1210].map(moneyUp)).toEqual(['744 ألف', '999 ألف', '1 مليون', '1.21 مليون', '1.21 مليون']);
  });

  test('الخطر ما يقول «ضربة» إلا لما ما يكفي شي', () => {
    const say = (risk: Parameters<typeof needText>[0]['risk']) => needText({ risk, need: 320, cash: 0, bill: 320, score: null });
    expect((['none', 'sell', 'risky', 'hit', 'wanted', 'short'] as const).map(say)).toEqual([
      null, 'لازم تبيع 320 ألف', 'لازم تبيع 320 ألف', 'لازم تبيع 320 ألف', 'ما يكفي إلا اللامع', 'ما تكفي ضربة',
    ]);
  });
});

test('«لازم تبيع» من المليون بالمليون، ومقرّب لفوق: اللي يبيع المكتوب يعدّي', () => {
  const say = (need: number) => needText({ risk: 'sell', need, cash: 0, bill: 1, score: 5 });
  expect([999, 1000, 1203, 14213].map(say)).toEqual(['لازم تبيع 999 ألف', 'لازم تبيع 1 مليون', 'لازم تبيع 1.21 مليون', 'لازم تبيع 14.22 مليون']);
});

describe('عدد الضربات: ضربة، ضربتين، ضربات', () => {
  test('الكلمة جنب الرقم الكبير', () => {
    expect([0, 1, 2, 3, 7, 8].map(hitsWord)).toEqual(['ضربات', 'ضربة', 'ضربتين', 'ضربات', 'ضربات', 'ضربات']);
    expect([10, 11, 25].map(hitsWord)).toEqual(['ضربات', 'ضربة', 'ضربة']); // الجولة حول 25 لعبة
  });
});

test('أكثر من واحد راجع في صف: كلامهم بدون الفعل، وإلا ركب على بعضه', () => {
  expect(shortSaid('رجعت بنجمة', false)).toBe('رجعت بنجمة');
  expect(shortSaid('رجعت بنجمة', true)).toBe('بنجمة');
  expect(shortSaid('جاب 4 لمبات', true)).toBe('4 لمبات');
});
