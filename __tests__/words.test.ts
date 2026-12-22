/** نصوص تتغير حسب الشخص: المذكر والمؤنث والجمع. */
import { FEMALE_NAMES, MALE_NAMES } from '../src/data/names';
import { awayHint, isFemale, placeHint, salaryHint, trainHint } from '../src/ui/words';

describe('لوحة الدورة: «يغيب» أو «تغيب» حسب اللي راح', () => {
  test('كل اسم مؤنث بصيغة المؤنث، وكل اسم مذكر بصيغة المذكر', () => {
    for (const n of FEMALE_NAMES) expect([n, isFemale(n), awayHint([n])]).toEqual([n, true, 'تغيب المشروع الجاي، وترجع بنجمة']);
    for (const n of MALE_NAMES) expect([n, isFemale(n), awayHint([n])]).toEqual([n, false, 'يغيب المشروع الجاي، ويرجع بنجمة']);
  });

  test('قبل آخر لعبة يقول إنه يغيب عنها، بدل ما يوعد بنجمة ما تلحق تفيد', () => {
    expect(trainHint(false)).toBe('يغيب مشروع، ويرجع بنجمة زيادة');
    expect(trainHint(true)).toBe('يغيب عن آخر لعبة');
  });

  test('اثنين مع بعض: جمع', () => {
    expect(awayHint(['نورة', 'خالد'])).toBe('يغيبون مشروع، ويرجعون بنجمة');
  });
});

describe('المرشّح بيدك: راتبه ومكانه', () => {
  test('بصيغة المذكر والمؤنث', () => {
    expect([salaryHint('خالد', 60), placeHint('خالد')]).toEqual(['راتبه 60 كل لعبة', 'حطّه على مكتب فاضي']);
    expect([salaryHint('نورة', 30), placeHint('نورة')]).toEqual(['راتبها 30 كل لعبة', 'حطّها على مكتب فاضي']);
  });
});
