/** نصوص تتغير حسب الشخص: المذكر والمؤنث والجمع. */
import { FEMALE_NAMES, MALE_NAMES } from '../src/data/names';
import { HQS } from '../src/data/balance';
import { awayHint, bagHint, earlyHq, engineNews, hitsLabel, hitsWord, isFemale, lastDeskText, placeHint, needText, salaryHint, trainHint } from '../src/ui/words';

describe('لوحة الدورة: «يغيب» أو «تغيب» حسب اللي راح', () => {
  test('كل اسم مؤنث بصيغة المؤنث، وكل اسم مذكر بصيغة المذكر', () => {
    for (const n of FEMALE_NAMES) expect([n, isFemale(n), awayHint([n], false)]).toEqual([n, true, 'تغيب المشروع الجاي، وترجع بنجمة']);
    for (const n of MALE_NAMES) expect([n, isFemale(n), awayHint([n], false)]).toEqual([n, false, 'يغيب المشروع الجاي، ويرجع بنجمة']);
  });

  test('قبل آخر لعبة يقول إنه يغيب عنها، بدل ما يوعد بنجمة ما تلحق تفيد', () => {
    expect(trainHint(false)).toBe('يغيب مشروع، ويرجع بنجمة وراتب أعلى');
    expect(trainHint(true)).toBe('يغيب عن آخر لعبة');
  });

  test('اثنين مع بعض: جمع', () => {
    expect(awayHint(['نورة', 'خالد'], false)).toBe('يغيبون مشروع، ويرجعون بنجمة');
  });

  test('اللي راح قبل آخر لعبة: ما نوعده بنجمة، نفس اللي قلناه قبل ما يروح', () => {
    expect([['خالد'], ['نورة'], ['نورة', 'خالد']].map((names) => awayHint(names, true))).toEqual(['يغيب عن آخر لعبة', 'تغيب عن آخر لعبة', 'يغيبون عن آخر لعبة']);
  });
});

describe('المرشّح بيدك: راتبه ومكانه', () => {
  test('بصيغة المذكر والمؤنث', () => {
    expect([salaryHint('خالد', 60), placeHint('خالد')]).toEqual(['راتبه 60 كل لعبة', 'حطّه على مكتب فاضي']);
    expect([salaryHint('نورة', 30), placeHint('نورة')]).toEqual(['راتبها 30 كل لعبة', 'حطّها على مكتب فاضي']);
  });
});

describe('نصوص 3أ من الوثيقة بالحرف', () => {
  test('تحذير آخر مكتب', () => {
    expect([
      lastDeskText({ skill: 'sound', year: 1993 }),
      lastDeskText({ skill: 'story', year: 2001 }),
      lastDeskText({ skill: 'sound', year: null }),
      lastDeskText({ skill: 'story', year: null }),
    ]).toEqual(['آخر مكتب، والصوت جاي في 1993', 'آخر مكتب، والقصة جاية في 2001', 'آخر مكتب، وما عندك صوت', 'آخر مكتب، وما عندك قصة']);
  });

  test('زر التوسعة قبل وقته', () => {
    expect(earlyHq(HQS[2]).join(': ')).toBe('دور في عمارة: يفتح في 2001');
  });
});

describe('نصوص 3ب من الوثيقة بالحرف', () => {
  test('كم باقي للمحرك وأنت شايل الكيس', () => {
    expect([1, 2, 3, 10, 11, 20].map(bagHint)).toEqual([
      'باقي لمبة للمحرك', 'باقي لمبتين للمحرك', 'باقي 3 لمبات للمحرك', 'باقي 10 لمبات للمحرك', 'باقي 11 لمبة للمحرك', 'باقي 20 لمبة للمحرك',
    ]);
  });

  test('خبر المحرك', () => {
    expect([1, 2, 3].map(engineNews)).toEqual([
      'المحرك صار عندك! يخلّص مهمة كل لعبة', 'المحرك كبر! يخلّص مهمتين كل لعبة', 'المحرك كبر! يخلّص 3 مهام كل لعبة',
    ]);
  });

  test('الخطر ما يقول «ضربة» إلا لما ما يكفي شي', () => {
    const say = (risk: Parameters<typeof needText>[0]['risk']) => needText({ risk, need: 320, cash: 0, bill: 320, score: null });
    expect((['none', 'sell', 'risky', 'hit', 'wanted', 'short'] as const).map(say)).toEqual([
      null, 'لازم تبيع 320', 'لازم تبيع 320', 'لازم تبيع 320', 'ما يكفي إلا اللامع', 'ما تكفي ضربة',
    ]);
  });
});

describe('عدد الضربات: ضربة، ضربتين، ضربات', () => {
  test('الكلمة جنب الرقم الكبير', () => {
    expect([0, 1, 2, 3, 7, 8].map(hitsWord)).toEqual(['ضربات', 'ضربة', 'ضربتين', 'ضربات', 'ضربات', 'ضربات']);
    expect([10, 11, 12].map(hitsWord)).toEqual(['ضربات', 'ضربة', 'ضربة']); // الجولة صارت 12 لعبة
  });

  test('الجملة كاملة لقارئ الشاشة', () => {
    expect([0, 1, 2, 3, 8].map((n) => hitsLabel(n, 8))).toEqual(['ولا ضربة من 8', 'ضربة من 8', 'ضربتين من 8', '3 ضربات من 8', '8 ضربات من 8']);
  });
});
