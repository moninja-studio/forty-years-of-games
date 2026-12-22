/** مقاس قطع المهام على رف الاختيار. */
import type { Skill } from '../src/engine/project';
import { pipLayout } from '../src/ui/pipLayout';

const TASKS: Skill[] = ['code', 'code', 'code', 'art', 'art', 'art', 'sound', 'sound', 'sound', 'story', 'story', 'story'];

it('الجوال بالعرض ما يترك للصف مكان: القطع ما يطلع مقاسها سالب', () => {
  for (const [w, h] of [[600, 0], [600, -40], [20, 60], [-10, -10]]) {
    const { pip, h: boxH } = pipLayout(TASKS, w, h);
    expect(pip).toBeGreaterThan(0);
    expect(boxH).toBeGreaterThan(0);
  }
});

it('بالطول القطع تدخل في مكانها', () => {
  const box = pipLayout(TASKS, 200, 60);
  expect(box.w).toBeLessThanOrEqual(200);
  expect(box.h).toBeLessThanOrEqual(60);
});
