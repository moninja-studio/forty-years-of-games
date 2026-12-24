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

/** أحسن رقم: كم سنة صمد في أطول جولة. لحاله، فما يضيع إذا تغيّرت نسخة الجولة. */
export function bestStore(storage: () => Storage | null | undefined) {
  const load = (): number => {
    try {
      const years = Number(storage()?.getItem(BEST_KEY));
      return Number.isInteger(years) && years > 0 ? years : 0;
    } catch {
      return 0;
    }
  };
  return {
    load,
    /** جولة خلصت أو انتركت: يحفظ سنينها إذا هي الأحسن، ويرجّع الرقم اللي قبلها. */
    beat(years: number): number {
      const before = load();
      try {
        if (years > before) storage()?.setItem(BEST_KEY, String(years));
      } catch {
        // بدون تخزين: الرقم يضيع، واللعبة تمشي
      }
      return before;
    },
  };
}
