/** رصيف الإفلاس: 3ب صارت لين 25 لعبة، وصف الـ8 كان يطلع من شاشة 320 من الجهتين. */
import { WALK_TAG, walkGap } from '../src/ui/walkGap';

it.each([[296, 8, 26], [296, 6, 32], [328, 8, 30], [358, 8, 32], [358, 6, 45], [296, 2, 120]])('عرض %i، %i ألعاب في الصف، غلاف %i: الصف يدخل كله', (width, cols, cover) => {
  const gap = walkGap(width, cols, cover);
  expect(gap).toBeGreaterThanOrEqual(0);
  expect(gap).toBeLessThanOrEqual(12);
  expect(cols * Math.max(cover, WALK_TAG) + (cols - 1) * gap).toBeLessThanOrEqual(width);
});
