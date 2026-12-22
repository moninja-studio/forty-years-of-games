import { useEffect, useRef, useState } from 'react';

/** يركّض رقم من from إلى to خلال ms. يرجّع دالة توقفه. */
export function countNumber(from: number, to: number, ms: number, onStep: (n: number) => void, onDone?: () => void): () => void {
  let raf = 0;
  const start = Date.now();
  const tick = () => {
    const k = Math.min(1, (Date.now() - start) / ms);
    const eased = 1 - (1 - k) * (1 - k);
    onStep(Math.round(from + (to - from) * eased));
    if (k < 1) raf = requestAnimationFrame(tick);
    else onDone?.();
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}

/** الرقم المعروض يركض لين يوصل القيمة الجديدة كل ما تغيّرت. */
export function useCountTo(value: number, ms: number): number {
  const [shown, setShown] = useState(value);
  const at = useRef(value);
  useEffect(() => {
    if (at.current === value) return;
    return countNumber(at.current, value, ms, (n) => {
      at.current = n;
      setShown(n);
    });
  }, [value, ms]);
  return shown;
}

/** علامة اتجاه تخلي الإشارة على يسار الرقم داخل نص عربي. */
const LRM = '\u200E';

/** رقم بإشارته: «+170» أو «−90». الرصيد: بدون «+» إذا موجب. */
export function signed(n: number, plus = false): string {
  if (n < 0) return `${LRM}−${-n}`;
  return plus ? `${LRM}+${n}` : `${n}`;
}

/** متوسط الدرجات: «8.3» أو «8». خانة عشرية عشان 7.7 ما تبان 8 بدون ختم. */
export function averageText(average: number): string {
  return String(Math.round(average * 10) / 10);
}
