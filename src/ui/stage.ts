import { AWNING_H, MIN_TOUCH } from './theme';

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

/** تحت المكاتب في الاختيار والصناعة. */
export const DESKS_BOTTOM = 18;

/**
 * قياسات الدكّان: كل شي ارتفاعه معروف، والرف ياخذ اللي يبقى. أصغر شاشة 320×568 وعليها رف 8 ألعاب.
 * deskH = ارتفاع المكتب بدون الدائرة، وpeek = طلعة الراس فوقه، وbutton = الزر الأخضر.
 */
export function shopLayout(W: number, H: number, pad: number, desks: number, deskH: (circle: number) => number, peek: number, button: number) {
  const tight = H < 600;
  const small = H < 720;
  const deskW = deskWidth(W, pad, desks);
  const circle = Math.min(tight ? 52 : 64, deskW - 16);
  const top = AWNING_H + (tight ? 4 : 12);
  const header = tight ? 36 : 46;
  const board = tight ? 66 : small ? 92 : 112;
  const gap = tight ? 6 : 12;
  const bottom = tight ? 9 : 16;
  const desk = deskH(circle);
  return {
    tight,
    deskW,
    circle,
    top,
    header,
    board,
    gap,
    bottom,
    desk,
    /** اللوحة ثلثين الجدار تقريباً، والباقي للشبّاك (وفي 2ب للباب). */
    boardW: Math.round((W - 2 * pad - DESK_GAP) * 0.65),
    shelfMax: H - top - header - board - peek - desk - button - bottom - 4 * gap,
  };
}
