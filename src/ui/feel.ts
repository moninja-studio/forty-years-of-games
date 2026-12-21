/**
 * إحساس اللعب: اهتزاز لمسي (haptics) آمن على كل المنصات.
 * على الويب expo-haptics يستعمل navigator.vibrate (أو حيلة iOS)، وإذا ما كان متاح ما يصير شي.
 * أي خطأ ينبلع: الاهتزاز زينة، وما يوقف اللعب أبداً.
 */
import * as Haptics from 'expo-haptics';

function safe(run: () => Promise<void>): void {
  try {
    run().catch(() => {});
  } catch {
    // غير متاح على هذا الجهاز
  }
}

export const feel = {
  /** مسكت مهمة. */
  pick: () => safe(() => Haptics.selectionAsync()),
  /** إفلات صحيح على موظف من نفس التخصص. */
  match: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  /** إفلات مقبول على موظف من غير تخصصه. */
  offMatch: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** الموظف مشغول: رفض. */
  reject: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  /** مهمة وصلت للعبة. */
  land: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft)),
  /** ورقة ناقد انقلبت. */
  flip: () => safe(() => Haptics.selectionAsync()),
  /** ضربة! */
  hit: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
};
