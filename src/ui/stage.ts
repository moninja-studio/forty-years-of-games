import { MIN_TOUCH } from './theme';

/** مستطيل بإحداثيات النافذة (من measureInWindow). */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const TASK_COLS = 5;
export const DESK_GAP = 10;

/**
 * قياسات شاشة الصناعة (وضع الاختيار واللعب لازم يتطابقون عشان المكاتب ما تنط)،
 * والدكّان ياخذ منها عرض المكاتب والهوامش. أصغر شاشة 320×568.
 */
export function stageLayout(width: number, height: number) {
  const W = Math.min(width, 480);
  const pad = W < 360 ? 12 : 16;
  const gap = W < 360 ? 8 : 10;
  const ringSize = Math.round(Math.min(W * 0.64, height * 0.32, 260));
  return {
    W,
    pad,
    gap,
    ringSize,
    boxSize: Math.round(ringSize * 0.6),
    tile: Math.max(MIN_TOUCH + 2, Math.min(64, Math.floor((W - 2 * pad - gap * (TASK_COLS - 1)) / TASK_COLS))),
  };
}

/** عرض المكتب إذا كلهم في صف واحد. */
export function deskWidth(W: number, pad: number, desks: number): number {
  return Math.floor((W - 2 * pad - (desks - 1) * DESK_GAP) / desks);
}
