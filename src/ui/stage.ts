import { AWNING_H, LINE, MIN_TOUCH } from './theme';

/** مستطيل بإحداثيات النافذة (من measureInWindow). */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const TASK_COLS = 5;
/** بين المكاتب. في المحل 5 مكاتب بصف واحد، فالمسافة أضيق. */
export const deskGap = (desks: number) => (desks > 3 ? 5 : 10);
/** بين لوحة الدورة والشبّاك (أو الباب). */
export const WALL_GAP = 10;
/** برواز الباب، وعرضه: مرشّحين اثنين، وكل واحد وجه وتخصص ونجوم وراتب ينقرون (وهدف لمسه 48 أو أكثر). */
export const DOOR_FRAME = 3;
const DOOR_W = { tight: 2 * (MIN_TOUCH + 7 + DOOR_FRAME + LINE), roomy: 146 };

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
    tile: Math.max(MIN_TOUCH + 2, Math.min(64, Math.floor((W - 2 * pad - gap * (TASK_COLS - 1)) / TASK_COLS))),
  };
}

/** عرض المكتب إذا كلهم في صف واحد. */
export function deskWidth(W: number, pad: number, desks: number): number {
  return Math.floor((W - 2 * pad - (desks - 1) * deskGap(desks)) / desks);
}

/**
 * قياس المكتب من عرضه: حلقة الشغل، والدائرة داخلها، وخط الاسم. من 92 وفوق (3 مكاتب) بالحجم الكامل،
 * وفي المحل على 320 العرض 55: أهداف اللمس تبقى 48 أو أكثر، والاسم الطويل (عبدالعزيز) ينقرا كامل.
 */
export function deskParts(width: number) {
  const ring = Math.min(84, width - 9);
  return { ring, circle: Math.round((ring * 64) / 84), name: width >= 80 ? 15 : width >= 62 ? 13.5 : 12 };
}

/** تحت المكاتب في الاختيار والصناعة. */
export const DESKS_BOTTOM = 18;

/** حواف شاشة الصناعة: فوق وتحت الحلقة، وحول المهام على الطاولة. */
export const MAKE = { top: AWNING_H + 6, ringPad: 6, tablePad: 12 } as const;

/**
 * حلقة الوقت تصغر إذا المهام والمكاتب ما تركوا لها مكان: 14 مهمة = 3 صفوف، وعلى 320×568 لازم كل شي
 * يبان بدون تمرير. below = المكاتب وروسها واللي تحتها.
 */
export function ringFor(stage: ReturnType<typeof stageLayout>, H: number, tasks: number, below: number): number {
  const rows = Math.ceil(tasks / TASK_COLS);
  const table = rows * stage.tile + (rows - 1) * stage.gap + 2 * MAKE.tablePad;
  return Math.max(96, Math.min(stage.ringSize, H - MAKE.top - 2 * MAKE.ringPad - table - below));
}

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
  const wall = W - 2 * pad - WALL_GAP;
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
    /** الشبّاك (أو الباب إذا فيه مكتب فاضي) عرضه ثابت، والباقي للوحة: ما تنط لما ينفتح الباب أو يتقفل. */
    boardW: wall - (tight ? DOOR_W.tight : DOOR_W.roomy),
    shelfMax: H - top - header - board - peek - desk - button - bottom - 4 * gap,
  };
}
