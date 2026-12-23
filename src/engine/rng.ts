/**
 * مولد عشوائي ببذرة (mulberry32). الحالة رقم 32-بت داخل GameState.rngState
 * فيصير الحفظ والاستعادة وإعادة اللعب بنفس النتيجة ممكنين.
 */
export interface RngHolder {
  rngState: number;
}

/** مثل project.ts: jest يقرا Math من برا ببطء، والبوتات تسحب ملايين الأرقام. */
const { floor, imul } = Math;

export function nextFloat(s: RngHolder): number {
  s.rngState = (s.rngState + 0x6d2b79f5) | 0;
  let t = s.rngState;
  t = imul(t ^ (t >>> 15), t | 1);
  t ^= t + imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** عدد صحيح بين min و max شاملاً. */
export function randInt(s: RngHolder, min: number, max: number): number {
  return min + floor(nextFloat(s) * (max - min + 1));
}

export function chance(s: RngHolder, p: number): boolean {
  return nextFloat(s) < p;
}

export function pick<T>(s: RngHolder, arr: readonly T[]): T {
  return arr[floor(nextFloat(s) * arr.length)];
}

export function shuffle<T>(s: RngHolder, arr: readonly T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = floor(nextFloat(s) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function seedToState(seed: number): number {
  return seed | 0;
}

/**
 * مجرى عشوائي لحاله، مشتق من البذرة ورقم المشروع: السحب منه ما يغيّر حالة الجولة، وما يحتاج ينحفظ.
 * salt = وش ينسحب منه، عشان مجريين لنفس المشروع ما يتشابهون.
 */
export function streamOf(seed: number, index: number, salt: number): RngHolder {
  const s: RngHolder = { rngState: seedToState(imul(seed ^ 0x3b3b3b3b, 0x9e3779b1) ^ imul(index + 1, 0x85ebca6b) ^ imul(salt, 0xc2b2ae35)) };
  nextFloat(s); // بذور متقاربة تعطي أول رقم متقارب بدون هذي
  return s;
}
