import { AWNING_H, LINE, MIN_TOUCH } from './theme';

/** مستطيل بإحداثيات النافذة (من measureInWindow). */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const TASK_COLS = 5;
/** بين المكاتب: من 4 في الصف وفوق المسافة أضيق. */
const deskGap = (inRow: number) => (inRow > 3 ? 5 : 10);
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

/** قد إيش الراس يطلع فوق حافة المكتب. الشاشات تترك هذا المكان فاضي. */
export const HEAD_PEEK = 32;
/** أكثر من كذا في الصف، وعرض المكتب على 320 ينزل عن 48. */
const ROW_MAX = 5;
/** تحت هذا الارتفاع، المكاتب في صفين تصير بطاقات قصيرة بدون روس، عشان الحلقة والمهام والرف يبقى لهم مكان. */
const TALL = 780;
/** بين الصفين. الروس فوق الصف الثاني لها مكانها (HEAD_PEEK) زيادة على هذا. */
const ROW_GAP = 6;

/** قياس مكاتب المقر: كم صف، وعرض المكتب. نفسه في الاختيار والصناعة والدكّان. */
export interface DeskGrid {
  /** كم مكتب في كل صف، من فوق: دور في عمارة 4 ثم 3. */
  rows: number[];
  width: number;
  gap: number;
  /** بطاقة قصيرة بدون راس. */
  compact: boolean;
  /** الراس فوق كل مكتب. */
  peek: number;
  /** من أسفل صف لراس المكتب اللي تحته. */
  rowGap: number;
}

export function deskGrid(W: number, pad: number, desks: number, H: number): DeskGrid {
  const rows = desks <= ROW_MAX ? [desks] : [Math.ceil(desks / 2), Math.floor(desks / 2)];
  const compact = rows.length > 1 && H < TALL;
  const gap = deskGap(rows[0]);
  return { rows, gap, compact, width: Math.floor((W - 2 * pad - (rows[0] - 1) * gap) / rows[0]), peek: compact ? 0 : HEAD_PEEK, rowGap: ROW_GAP };
}

/** ارتفاع كل الصفوف من حافة أول مكتب لتحت آخر واحد (بدون الراس فوق الصف الأول). */
export const gridHeight = (grid: DeskGrid, desk: number) => grid.rows.length * desk + (grid.rows.length - 1) * (grid.peek + grid.rowGap);

/** المكاتب مقسومة على صفوفها. */
export function inRows<T>(grid: DeskGrid, desks: readonly T[]): { desk: number; item: T }[][] {
  let from = 0;
  return grid.rows.map((n) => desks.slice(from, (from += n)).map((item, i) => ({ desk: from - n + i, item })));
}

/** حلقة الشغل في البطاقة القصيرة. */
const COMPACT_RING = 50;

/**
 * قياس المكتب من عرضه: حلقة الشغل، والدائرة داخلها، وخط الاسم. من 92 وفوق (3 مكاتب) بالحجم الكامل،
 * وفي المحل على 320 العرض 55: أهداف اللمس تبقى 48 أو أكثر، والاسم الطويل (عبدالعزيز) ينقرا كامل.
 */
export function deskParts(width: number, compact = false) {
  const ring = compact ? COMPACT_RING : Math.min(84, width - 9);
  return { ring, circle: Math.round((ring * 64) / 84), name: width >= 80 ? 15 : width >= 62 ? 13.5 : 12 };
}

/** تحت المكاتب في الاختيار والصناعة. */
export const DESKS_BOTTOM = 18;

/** حواف شاشة الصناعة: فوق وتحت الحلقة، وحول المهام على الطاولة. */
export const MAKE = { top: AWNING_H + 6, ringPad: 6, tablePad: 12 } as const;

/** ورقة التقويم: أول شي فوق على اليمين، بنفس المكان والمقاس في كل الشاشات. */
export const calendarBox = (H: number) => (H < 600 ? { top: AWNING_H + 4, w: 62, h: 36 } : { top: AWNING_H + 12, w: 76, h: 46 });

/** بين التقويم والرصيد والأغلفة وقت الشغل، وبينهم وبين الحلقة. */
const COLUMN_GAP = 6;
const RING_CLEAR = 3;
/** الرصيد وقت الشغل: الرقم فوق والوحدة تحته. */
const WORK_CASH = { w: 62, h: 32 };
/** الأغلفة الصغار اللي تبيع: عرضها بالكثير، وأقل عرض تنعرف فيه. تحته تنشال، والتقويم والرصيد ما ينشالون. */
const MINI = { max: 26, min: 20, gap: 3 };

/**
 * يمين الحلقة وقت الشغل: التقويم، وتحته الرصيد، وتحته غلافين من ألعابك اللي تبيع. الحلقة دايرة، فالمكان عند طرفها فوق أوسع من نصها.
 * كلها من فوق الشاشة. covers = null إذا ما بقى لهم مكان. free = كم نقطة فاضية يمين الحلقة بين ارتفاعين.
 */
export function workColumn(W: number, pad: number, H: number, ringSize: number) {
  const R = ringSize / 2;
  const middle = MAKE.top + MAKE.ringPad + R;
  const free = (from: number, to: number) => {
    const dy = Math.max(0, from - middle, middle - to);
    return Math.floor((W - 2 * pad) / 2 - Math.sqrt(Math.max(0, R * R - dy * dy)) - RING_CLEAR);
  };
  const calendar = calendarBox(H);
  const cashTop = calendar.top + calendar.h + COLUMN_GAP;
  const cash = { top: cashTop, h: WORK_CASH.h, w: Math.min(WORK_CASH.w, free(cashTop, cashTop + WORK_CASH.h)) };
  const top = cash.top + cash.h + COLUMN_GAP;
  const bottom = middle + R + MAKE.ringPad;
  const width = Math.min(MINI.max, Math.floor((bottom - top) / 1.28), Math.floor((free(top, bottom) - MINI.gap) / 2));
  return { calendar, cash, covers: width >= MINI.min ? { top, w: width, gap: MINI.gap } : null, bottom, free };
}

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
 * قياسات الدكّان: كل شي ارتفاعه معروف، والرف ياخذ اللي يبقى. أصغر شاشة 320×568 وعليها رف العصر وكعوب اللي قبله.
 * deskH = ارتفاع المكتب من دائرته، وbutton = الزر الأخضر.
 */
export function shopLayout(W: number, H: number, pad: number, desks: number, deskH: (circle: number, compact: boolean) => number, button: number) {
  const tight = H < 600;
  const small = H < 720;
  const grid = deskGrid(W, pad, desks, H);
  const circle = grid.compact ? COMPACT_RING : Math.min(tight ? 52 : 64, grid.width - 16);
  const { top, h: header } = calendarBox(H);
  const board = tight ? 66 : small ? 92 : 112;
  const gap = tight ? 6 : 12;
  const bottom = tight ? 9 : 16;
  const desk = deskH(circle, grid.compact);
  const allDesks = gridHeight(grid, desk);
  const wall = W - 2 * pad - WALL_GAP;
  return {
    tight,
    grid,
    deskW: grid.width,
    circle,
    top,
    header,
    board,
    gap,
    bottom,
    desk,
    allDesks,
    /** الشبّاك (أو الباب إذا فيه مكتب فاضي) عرضه ثابت، والباقي للوحة: ما تنط لما ينفتح الباب أو يتقفل. */
    boardW: wall - (tight ? DOOR_W.tight : DOOR_W.roomy),
    shelfMax: H - top - header - board - grid.peek - allDesks - button - bottom - 4 * gap,
  };
}
