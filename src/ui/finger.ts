/**
 * السحب يتبع الإصبع اللي مسك المهمة بس.
 *
 * PanResponder يعطي مكان «متوسط كل الأصابع» (centroid)، فلو لمس إصبع ثاني الشاشة
 * وأنت تسحب، الشبح ينط للنص والمهمة تنفلت على مكتب ما قصدته. هنا نحفظ رقم الإصبع
 * من أول لمسة ونقرا مكانه هو من قائمة اللمسات في كل حدث.
 * منطق نقي بدون React Native عشان ينختبر في Jest.
 */

/** نقطة لمس مثل ما يعطيها نظام اللمس (الجوال أو الويب). */
export interface TouchPoint {
  identifier?: number;
  pageX: number;
  pageY: number;
}

/** الحدث الأصلي (nativeEvent): اللمسة اللي تغيّرت، وكل اللمسات على الشاشة. */
export interface TouchLike extends TouchPoint {
  touches?: readonly TouchPoint[];
  changedTouches?: readonly TouchPoint[];
}

export interface Finger {
  id: number | undefined;
  startX: number;
  startY: number;
  /** آخر مكان معروف للإصبع (إحداثيات الصفحة). */
  x: number;
  y: number;
}

/** أقل حركة (dx + dy) عشان تنحسب سحبة مو لمسة. */
export const DRAG_SLOP = 4;

export function startFinger(e: TouchLike): Finger {
  return { id: e.identifier, startX: e.pageX, startY: e.pageY, x: e.pageX, y: e.pageY };
}

/** يحدّث مكان الإصبع من الحدث إذا كان فيه. أصابع ثانية ما تأثر. */
export function trackFinger(f: Finger, e: TouchLike): void {
  const lists = [e.touches, e.changedTouches].filter((l): l is readonly TouchPoint[] => !!l && l.length > 0);
  if (!lists.length) {
    // بدون قوائم لمس (ماوس): الحدث نفسه هو الإصبع
    f.x = e.pageX;
    f.y = e.pageY;
    return;
  }
  for (const list of lists) {
    const t = list.find((p) => p.identifier === f.id);
    if (t) {
      f.x = t.pageX;
      f.y = t.pageY;
      return;
    }
  }
  // الإصبع مو في هذا الحدث (ارتفع وباقي غيره): نخلي آخر مكان له
}

/**
 * وش تحت الإصبع: رقم المستطيل، أو null. فيه تسامح (slop) من كل جهة، والمكاتب متلاصقة (ومن 2001 في صفين)
 * فالتسامح يتداخل من الجنب ومن فوق ومن تحت: ناخذ أقرب مستطيل للإصبع، ولو تساووا اللي نصه أقرب. مو أول واحد في القائمة.
 */
export function rectAt(rects: readonly ({ x: number; y: number; w: number; h: number } | undefined)[], x: number, y: number, slop: number): number | null {
  let best: number | null = null;
  let near = Infinity;
  let nearMid = Infinity;
  rects.forEach((r, i) => {
    if (!r || x < r.x - slop || x > r.x + r.w + slop || y < r.y - slop || y > r.y + r.h + slop) return;
    const d = Math.hypot(Math.max(r.x - x, 0, x - r.x - r.w), Math.max(r.y - y, 0, y - r.y - r.h));
    const mid = Math.hypot(r.x + r.w / 2 - x, r.y + r.h / 2 - y);
    if (d > near || (d === near && mid >= nearMid)) return;
    near = d;
    nearMid = mid;
    best = i;
  });
  return best;
}

export function fingerMoved(f: Finger): boolean {
  return Math.abs(f.x - f.startX) + Math.abs(f.y - f.startY) > DRAG_SLOP;
}
