/**
 * حارس الضغطة المزدوجة. الزر يبان في نفس مكان زر الشاشة اللي قبله، فالضغطة الثانية كانت تعدّي الدكّان كامل.
 * أول FRESH_MS بعد ما يطلع ما ياخذ ضغطات، وكل ضغطة ممنوعة تمدّد المنع: اللي يدق على «وسّع» بسرعة
 * ما يتعدّى المحل والتوظيف، ولازم يوقف لحظة قبل ما ينقبل منه.
 * منطق نقي بدون React Native عشان ينختبر في Jest.
 */
export const FRESH_MS = 450;

/** born = متى طلع الزر، وhold = كم ينتظر أول مرة. ترجع دالة تقول هل ينقبل الضغط الحين. */
export function freshGuard(born: number, hold: number = FRESH_MS): (now: number) => boolean {
  let quiet = born;
  return (now) => {
    if (now - born >= hold && now - quiet >= FRESH_MS) return true;
    quiet = now;
    return false;
  };
}

/** أول مرة يصير الشي بس: ترجع true مرة وحدة، وبعدها false دايماً. on = false: ولا مرة. */
export function firstTime(on: boolean): (happened: boolean) => boolean {
  let waiting = on;
  return (happened) => {
    if (!waiting || !happened) return false;
    waiting = false;
    return true;
  };
}
