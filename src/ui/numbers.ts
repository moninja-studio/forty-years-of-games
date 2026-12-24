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

/** الفلوس رقم ووحدته (وحدة المحرك ألف): «412» و«ألف»، ومن المليون «1.03» و«مليون»، مقصوصة لتحت: ما نقول مليون قبل ما يوصله. */
export function moneyParts(n: number, plus = false): [string, string] {
  const big = Math.abs(n) >= 1000;
  const shown = big ? (Math.sign(n) * Math.floor(Math.abs(n) / 10)) / 100 : n;
  return [signed(shown, plus), big ? 'مليون' : 'ألف'];
}

/** «412 ألف»، «1.03 مليون». */
export const money = (n: number, plus = false): string => moneyParts(n, plus).join(' ');

/**
 * أكبر مقاس خط يدخّل كل هالمبالغ في room (رسمة Money في ShopParts): «‎−12.19 مليون» أطول من «412 ألف».
 * ينحسب من آخر الأرقام مو من اللي يركض، عشان المقاس ما ينط وسط العد. النسب مقاسة من الخطين.
 */
export function fitMoney(values: readonly number[], room: number, most: number, plus = false): number {
  const width = (n: number, size: number) => {
    const [digits, unit] = moneyParts(n, plus);
    return digits.replace(LRM, '').length * size * 0.47 + unit.length * Math.max(11, size * 0.58) * 0.5 + size * 0.22;
  };
  let size = most;
  while (size > 12 && values.some((n) => width(n, size) > room)) size--;
  return size;
}

/** لحد لازم يوصله، أو ناقصه: من المليون الرقم خانتين ويتقرّب لفوق، وإلا يجمعه كله وباقي ناقصه كم ألف. */
export const moneyUp = (n: number): string => money(n < 1000 ? n : Math.ceil(n / 10) * 10);

/** متوسط الدرجات: «8.3» أو «8». خانة عشرية عشان 7.7 ما تبان 8 بدون ختم. */
export function averageText(average: number): string {
  return String(Math.round(average * 10) / 10);
}
