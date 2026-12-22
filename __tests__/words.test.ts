/** نصوص تتغير حسب الشخص: المذكر والمؤنث والجمع. */
import { FEMALE_NAMES, MALE_NAMES } from '../src/data/names';
import { awayHint, hitsLabel, hitsWord, isFemale, placeHint, salaryHint, trainHint } from '../src/ui/words';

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

describe('عدد الضربات: ضربة، ضربتين، ضربات', () => {
  test('الكلمة جنب الرقم الكبير', () => {
    expect([0, 1, 2, 3, 7, 8].map(hitsWord)).toEqual(['ضربات', 'ضربة', 'ضربتين', 'ضربات', 'ضربات', 'ضربات']);
  });

  test('الجملة كاملة لقارئ الشاشة', () => {
    expect([0, 1, 2, 3, 8].map((n) => hitsLabel(n, 8))).toEqual(['ولا ضربة من 8', 'ضربة من 8', 'ضربتين من 8', '3 ضربات من 8', '8 ضربات من 8']);
  });
});
