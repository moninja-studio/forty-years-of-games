/**
 * سحبة تنتهي والإصبع لسه يتحرك بسرعة يعتبرها المتصفح «رمية» تمرير، فياكل الضغطة اللي بعدها
 * (QA.md، ص-6). نقول له إن حركة هذا الإصبع لنا.
 * على الشي المسحوب بس: لو منعناها عن كل الصفحة ممكن تضيع ضغطات الأزرار في سفاري.
 */
const ours = (e: Event) => {
  if (e.cancelable) e.preventDefault();
};

// المتصفح يقرر وقت بداية اللمسة هل ينتظر ردنا على الحركة. لازم يكون فيه مستمع غير passive من قبلها.
if (typeof document !== 'undefined') document.addEventListener('touchmove', () => {}, { passive: false });

/** يمسك حركة الإصبع اللي بدا على هذا العنصر. المستمع يبقى مع العنصر وينشال معه، وتكراره ما يزيد. */
export function holdTouch(target: unknown): void {
  (target as Partial<EventTarget> | null)?.addEventListener?.('touchmove', ours, { passive: false });
}
