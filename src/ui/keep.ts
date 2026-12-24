/**
 * تخزين الجولة على الجهاز. منطق نقي (التخزين ينعطى له) عشان ينختبر في Jest.
 * التخزين ممكن يكون مو موجود، أو يرمي خطأ، أو يقبل وما يحفظ (إطار معزول، تصفح خاص، مساحة مليانة):
 * كل شي مغلّف، واللعبة تمشي كاملة بدونه.
 */
import type { Run } from '../engine/run';
import { packRun, unpackRun, type Loaded } from '../engine/save';

export type Storage = { getItem(key: string): string | null; setItem(key: string, value: string): void };
export const RUN_KEY = 'studio-run';

export function runStore(storage: () => Storage | null | undefined) {
  return {
    load(): Loaded {
      try {
        return unpackRun(storage()?.getItem(RUN_KEY));
      } catch {
        return 'none';
      }
    },
    /** true = انحفظت فعلاً: نقراها بعد ما نكتبها، لأن عدم الخطأ ما يكفي. */
    save(run: Run): boolean {
      try {
        const store = storage();
        const text = packRun(run);
        store?.setItem(RUN_KEY, text);
        return store?.getItem(RUN_KEY) === text;
      } catch {
        return false;
      }
    },
  };
}

export const BEST_KEY = 'studio-best';
/** الرقم اللي كان قبل آخر جولة: اللي أعاد التحميل على شاشة الإفلاس يقارن به، مو برقم نفس الجولة. */
const BEFORE_KEY = 'studio-best-before';

/** أحسن رقم: كم سنة صمد في أطول جولة. لحاله، فما يضيع إذا تغيّرت نسخة الجولة. وبدون تخزين يبقى لين تنقفل الصفحة. */
export function bestStore(storage: () => Storage | null | undefined) {
  const kept: Record<string, number> = {};
  const read = (key: string): number | null => {
    let text: string | null | undefined;
    try {
      text = storage()?.getItem(key);
    } catch {
      // بدون تخزين: اللي في الذاكرة
    }
    if (text === null || text === undefined) return kept[key] ?? null;
    const years = Number(text);
    return text !== '' && Number.isInteger(years) && years >= 0 ? years : null;
  };
  const write = (key: string, years: number) => {
    kept[key] = years;
    try {
      storage()?.setItem(key, String(years));
    } catch {
      // بدون تخزين: يبقى في الذاكرة
    }
  };
  const load = (): number => read(BEST_KEY) ?? 0;
  return {
    load,
    /** أحسن رقم قبل آخر جولة خلصت. */
    before: (): number => read(BEFORE_KEY) ?? load(),
    /** جولة خلصت أو انتركت: يحفظ سنينها إذا هي الأحسن، ويرجّع الرقم اللي قبلها. */
    beat(years: number): number {
      const before = load();
      write(BEFORE_KEY, before);
      if (years > before) write(BEST_KEY, years);
      return before;
    },
  };
}
