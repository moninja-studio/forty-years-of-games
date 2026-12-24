/** الأزرار تطلع في نفس المكان من شاشة لشاشة: الدق السريع ما لازم يعدّي شاشة. */
import { firstTime, FRESH_MS, freshGuard } from '../src/ui/fresh';

/** ضغطات كل gap من لحظة ما طلع الزر: كم وحدة انقبلت. */
const mash = (gap: number, presses: number) => {
  const allow = freshGuard(1000);
  return Array.from({ length: presses }, (_, i) => allow(1000 + gap * (i + 1))).filter(Boolean).length;
};

test('الضغطة المزدوجة ما تنقبل، وضغطة بعد لحظة تنقبل', () => {
  const allow = freshGuard(0);
  expect(allow(200)).toBe(false);
  expect(allow(200 + FRESH_MS)).toBe(true);
  expect(freshGuard(0)(FRESH_MS)).toBe(true);
});

test('الدق السريع مهما طال ما يعدّي: كان بعد نص ثانية يعدّي المحل وتروح فرصة التوظيف', () => {
  expect([90, 180, 250, 300, 400].map((gap) => mash(gap, 12))).toEqual([0, 0, 0, 0, 0]);
});

test('hold: بعد التوسعة الزر ينتظر أطول، حتى لو الضغطة اللي قبلها ما جات عليه', () => {
  const allow = freshGuard(0, 1200);
  expect([300, 990].map(allow)).toEqual([false, false]); // بينهم 690
  expect(allow(1300)).toBe(false);
  expect(allow(1300 + FRESH_MS)).toBe(true);
  expect(freshGuard(0, 1200)(1200)).toBe(true);
});

test('firstTime: «ألعابك تبيع وأنت تشتغل» مع أول شهر فيه دخل، وما ترجع مع الشهور اللي بعده', () => {
  const months = [0, 0, 4, 8, 12, 16]; // الدخل اللي تجمّع لين كل شهر
  const lesson = firstTime(true);
  expect(months.map((earned) => lesson(earned > 0))).toEqual([false, false, true, false, false, false]);
  const later = firstTime(false);
  expect(months.some((earned) => later(earned > 0))).toBe(false);
});
