/** نصوص لوحة النتيجة والإفلاس، ومقاس المبالغ الطويلة على 320. */
import { fitMoney } from '../src/ui/numbers';
import { pipLayout, bigPipLayout } from '../src/ui/pipLayout';
import type { Skill } from '../src/engine/project';
import { causeText, chaseText, chooseLine, plateText, verdictText } from '../src/ui/words';

test('السبب تحت المبلغ', () => {
  const review = { unfinished: 15, offSkill: 2 };
  expect(causeText('late', review)).toBe('ما لحقت 15 مهمة');
  expect(causeText('offSkill', review)).toBe('مهمتين من غير أهلها');
  expect(causeText('critics', review)).toBe('النقاد ما اتفقوا عليها');
});

test('ضربة خسّرته: ما نلوم النقاد ولا الطاولة', () => {
  const review = { unfinished: 0, offSkill: 0 };
  expect(verdictText({ net: -20, cause: null }, review)).toBe('خسّرتك 20 ألف مع اللي بيجيك');
});

test('ربّحت بدون ضربة: يقول وش كان ناقصها', () => {
  expect(plateText({ net: 160, cause: 'late' }, { unfinished: 2, offSkill: 0 })).toBe('ما ضربت: ما لحقت مهمتين');
  expect(plateText({ net: 365, cause: null }, { unfinished: 0, offSkill: 0 })).toBe('مع اللي بيجيك');
});

test('أول اختيار يشرح المربعات، وبعده اللامع، وبعده التكلفة', () => {
  const line = (games: number, costs: string | null = null, big = false) => chooseLine({ games, big, costs });
  expect(line(0)).toBe('المربعات مهامها، وفريقك تحت');
  expect([line(1), line(2)]).toEqual(Array(2).fill('الجمهور يبي اللامع: يبيع مرة ونص'));
  expect(line(3)).toBe(line(0));
  expect(line(9, '−60 ألف')).toBe('لو فشلت −60 ألف');
  expect(line(9, '−60 ألف', true)).toBe('لو ضربت يرجع الكيس');
});

test('كم باقي على رقمه', () => {
  expect(chaseText(29, 31)).toBe('باقي سنتين على رقمك');
  expect(chaseText(31, 31)).toBe('نفس رقمك بالضبط');
  expect(chaseText(32, 31)).toBe('رقم جديد!');
});

test('الأطول ياخذ خط أصغر، والقصير ما يتغير، وما ينزل تحت 12', () => {
  expect(fitMoney([412], 98, 23)).toBe(23);
  const long = fitMoney([-12190], 80, 23);
  expect(long).toBeLessThan(23);
  expect(long).toBeGreaterThanOrEqual(14);
  expect(fitMoney([412, -12190], 80, 23)).toBe(long); // المقاس من أطول رقم بيمر، فما ينط
  expect(fitMoney([-123456789], 10, 23)).toBe(12);
});

test('مربعات الكبيرة تدخل مكانها، وما تصغر عن صفين', () => {
  const tasks = (['code', 'art', 'sound', 'story'] as Skill[]).flatMap((s, i) => Array.from({ length: i + 3 }, () => s));
  for (const [w, h] of [[176, 45], [190, 80], [230, 100]]) {
    const big = bigPipLayout(tasks, w, h);
    expect(big.pip).toBeGreaterThanOrEqual(pipLayout(tasks, w, h).pip);
    expect(big.w).toBeLessThanOrEqual(w);
    expect(big.h).toBeLessThanOrEqual(h);
    expect(new Set(big.at.map((a) => `${a.x},${a.y}`)).size).toBe(tasks.length);
    expect(Math.min(...big.at.flatMap((a) => [a.x, a.y]))).toBeGreaterThanOrEqual(0);
  }
});
