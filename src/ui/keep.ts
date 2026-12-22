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
