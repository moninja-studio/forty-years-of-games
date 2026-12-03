/**
 * مولد عشوائي ببذرة (mulberry32). الحالة رقم 32-بت داخل GameState.rngState
 * فيصير الحفظ والاستعادة وإعادة اللعب بنفس النتيجة ممكنين.
 */
export interface RngHolder {
  rngState: number;
}

export function nextFloat(s: RngHolder): number {
  s.rngState = (s.rngState + 0x6d2b79f5) | 0;
  let t = s.rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** عدد صحيح بين min و max شاملاً. */
export function randInt(s: RngHolder, min: number, max: number): number {
  return min + Math.floor(nextFloat(s) * (max - min + 1));
}

export function chance(s: RngHolder, p: number): boolean {
  return nextFloat(s) < p;
}

export function pick<T>(s: RngHolder, arr: readonly T[]): T {
  return arr[Math.floor(nextFloat(s) * arr.length)];
}

export function shuffle<T>(s: RngHolder, arr: readonly T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(nextFloat(s) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function seedToState(seed: number): number {
  return seed | 0;
}
