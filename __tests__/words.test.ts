/** نصوص تتغير حسب الشخص: المذكر والمؤنث والجمع. */
import { FEMALE_NAMES, MALE_NAMES } from '../src/data/names';
import { awayHint, isFemale } from '../src/ui/words';

describe('لوحة الدورة: «يغيب» أو «تغيب» حسب اللي راح', () => {
  test('كل اسم مؤنث بصيغة المؤنث، وكل اسم مذكر بصيغة المذكر', () => {
    for (const n of FEMALE_NAMES) expect([n, isFemale(n), awayHint([n])]).toEqual([n, true, 'تغيب المشروع الجاي، وترجع بنجمة']);
    for (const n of MALE_NAMES) expect([n, isFemale(n), awayHint([n])]).toEqual([n, false, 'يغيب المشروع الجاي، ويرجع بنجمة']);
  });

  test('اثنين مع بعض: جمع', () => {
    expect(awayHint(['نورة', 'خالد'])).toBe('يغيبون مشروع، ويرجعون بنجمة');
  });
});
