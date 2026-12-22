// موسيقى 1993، حلقتين. كل ذيل يلف لأول الحلقة، فما لها فصلة:
// - full: 16 مازورة (≈36 ثانية) فيها لحن الدكّان. للدكّان والاختيار.
// - backing: أول 8 مازورات منها بدون اللحن (≈18 ثانية). وقت الصناعة يد اللاعب هي اللي تعزف اللحن فوقها.
// الثنتين على نفس الضربات ونفس الأكوردات، فالتبديل بينهم وهي ماشية ما يكسر الإيقاع.
import { BARS, BEAT, SCALE, TUNE, midi } from './notes.mjs';
import { Track } from './synth.mjs';

export const RATE = 32000;
export const BACKING_BARS = 8;
export const loopSeconds = (bars) => bars * 4 * BEAT;
/**
 * زيادة قبل الحلقة وبعدها، منسوخة من الطرف الثاني. فكّ الـMP3 يزحزح الصوت شوي (يختلف من متصفح لمتصفح)،
 * ولأن الملف دوري داخل الزيادة، أي نافذة بطول الحلقة تبدأ قريب من PAD تلف بدون قفزة.
 */
export const PAD = 0.1;
export const MUSIC_LOUD = -31;

/** أكوردات المازورات: الباس (MIDI) ثم النوتات. */
const D = [50, 62, 66, 69], G = [43, 62, 67, 71], Bm = [47, 62, 66, 71], A = [45, 61, 64, 69], Em = [52, 64, 67, 71], As = [45, 62, 64, 69];
const CHORDS = [D, G, Bm, As, D, Em, G, A, Em, G, D, Bm, G, D, Em, A];

/** مواعيد النوتات الأربع في المازورة (بالضربات)، تتبدل عشان اللحن ما يمشي مثل المسطرة. */
const RHYTHM = [[0, 0.75, 1.5, 2.5], [0, 1, 1.5, 2.5], [0, 0.5, 1.5, 3]];

/** اللحن: [المازورة، الضربة، الدرجة في SCALE، القوة]. */
export function melody() {
  const out = [];
  const bar = (b, notes, r, amp = 1) => notes.forEach((n, i) => n !== null && out.push([b, RHYTHM[r][i], n, amp]));
  const t = (i) => TUNE.slice(i * 4, i * 4 + 4);
  // أ: اللحن كامل، نفس اللي عزفته يد اللاعب من 1985
  bar(0, t(0), 0); bar(1, t(1), 1); bar(2, t(2), 0); bar(3, t(3), 1);
  // أ2: أوله، وبعده جواب جديد
  bar(4, t(0), 0); bar(5, [3, 1, 3, 4], 2); bar(6, [6, 5, 4, null], 1); bar(7, [3, null, 5, 3], 0);
  // ب: هدوء. نوتتين في المازورة، والباقي طبلة وباس
  bar(8, [1, null, 3, null], 1, 0.7); bar(9, [null, null, 2, null], 1, 0.7); bar(10, [4, null, 3, null], 1, 0.7); bar(11, [null, null, 1, null], 1, 0.7);
  // ج: يطلع لأعلى نوتة ويرجع للبداية
  bar(12, [2, 3, 4, 6], 2); bar(13, [7, 5, 4, null], 0); bar(14, [3, 4, 3, 1], 1); bar(15, [0, null, 3, null], 1);
  return out;
}

export function musicLoop({ bars = BARS, lead = true } = {}) {
  const t = new Track('music-1993', loopSeconds(bars), RATE, { wrap: true });
  const at = (bar, beat) => (bar * 4 + beat) * BEAT;
  for (const [bar, beat, n, amp] of lead ? melody() : []) {
    const f = SCALE[n][1];
    // نفس لسان البلاستيك حق الإفلات، ومعه جسم أورغ خفيف: الصوت «دخل» اللعبة
    t.tone(at(bar, beat), { freq: f, amp: 0.36 * amp, attack: 0.003, decay: 0.2, partials: [[1, 1, 1], [2, 0.22, 0.6], [3.93, 0.12, 0.2]] });
    t.tone(at(bar, beat), { freq: f / 2, amp: 0.13 * amp, attack: 0.008, hold: 0.1, decay: 0.12, partials: [[1, 1, 1], [3, 0.3, 0.8], [5, 0.12, 0.6]] });
  }
  CHORDS.slice(0, bars).forEach(([bass, ...notes], bar) => {
    const calm = bar >= 8 && bar < 12;
    // الأورغ: ضربات قصيرة بين الضربات
    for (const beat of calm ? [1.5] : [1.5, 3.5])
      for (const m of notes) t.tone(at(bar, beat), { freq: midi(m), amp: 0.075, attack: 0.006, hold: 0.06, decay: 0.05, partials: [[1, 1, 1], [2, 0.5, 1], [3, 0.3, 1], [4, 0.12, 1]] });
    // الباس: فيه نغمات فوق 300 هرتز عشان ينسمع من سماعة الجوال
    for (const [beat, step] of [[0, 0], [1.5, 12], [2, 0], [3.25, 7]])
      t.tone(at(bar, beat), { freq: midi(bass + step), amp: 0.26, attack: 0.004, hold: 0.05, decay: 0.12, partials: [[1, 1, 1], [2, 0.55, 0.8], [3, 0.35, 0.6], [5, 0.1, 0.4]] });
    // الطبلة، بالأثمان: دُم تَك . تَك دُم . تَك .
    for (const beat of [0, 2])
      t.tone(at(bar, beat), { freq: 105, from: 190, glide: 0.04, amp: 0.4, attack: 0.001, decay: 0.07, partials: [[1, 1, 1], [2, 0.35, 0.5], [3.1, 0.2, 0.3]] });
    for (const beat of [0.5, 1.5, 3]) {
      const amp = beat === 1.5 ? 0.3 : 0.42;
      t.noise(at(bar, beat), { amp, decay: 0.014, band: 1900, q: 1.1 });
      t.tone(at(bar, beat), { freq: 430, amp: amp * 0.25, attack: 0.001, decay: 0.02 });
    }
    // خشخشة خفيفة
    if (!calm) for (let i = 0; i < 8; i++) t.noise(at(bar, i / 2), { amp: i % 2 ? 0.07 : 0.035, attack: 0.004, decay: 0.014, high: 6000 });
  });
  return t.x;
}

/** الحلقة مع زيادتها من الطرفين. */
export function padded(loop, rate = RATE) {
  const pad = Math.round(PAD * rate);
  const n = loop.length;
  return Float64Array.from({ length: n + 2 * pad }, (_, i) => loop[(i - pad + n) % n]);
}
