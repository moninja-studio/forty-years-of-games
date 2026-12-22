// موسيقى 2001، حلقتين بنفس نظام 1993 (نفس الضربة والطول، فالتبديل بينهم وهي ماشية ما يكسر الإيقاع).
// أغنى: وتر يعزف اللحن بدل لسان البلاستيك (القصة دخلت)، وتحته بساط طويل من أربع نغمات، وباس يمشي، وطبلة وصنج.
// ولسه بدون صدى: كل نغمة تخلص بنفسها.
import { BARS, BEAT, SCALE, TUNE_2001, midi } from './notes.mjs';
import { Track } from './synth.mjs';
import { loopSeconds } from './music.mjs';

/** 24 كيلوهرتز: كل اللي في الموسيقى تحت 10 آلاف هرتز، والملف أصغر بنفس النقاء. */
export const RATE_2001 = 24000;

/** وتر منقور من خُمسه: التوافقيات العالية تطفي أول، والعقدة عند الخامسة. نسختين بفرق بسيط = وترين مع بعض. */
export const STRING = Array.from({ length: 9 }, (_, i) => i + 1).map((n) => [n * (1 + 0.00012 * n * n), (Math.abs(Math.sin((n * Math.PI) / 5.2)) / n ** 1.65) * 1.9, 1 / (1 + 0.55 * (n - 1))]);
export function pluck(t, at, freq, amp, decay = 0.2) {
  t.noise(at, { amp: amp * 0.2, decay: 0.003, band: 2200, q: 0.9 });
  t.tone(at, { freq, amp: amp * 0.6, attack: 0.0015, decay, partials: STRING });
  t.tone(at + 0.004, { freq: freq * 1.0022, amp: amp * 0.4, attack: 0.0015, decay: decay * 0.9, partials: STRING });
}
/** بساط: نغمة طويلة تدخل وتطلع بنعومة. */
const SOFT = [[1, 1, 1], [2, 0.42, 1], [3, 0.24, 1], [4, 0.12, 1], [5, 0.07, 1]];
export function pad(t, at, seconds, notes, amp) {
  for (const m of notes) for (const cents of [-5, 5]) t.tone(at, { freq: midi(m) * 2 ** (cents / 1200), amp, attack: 0.16, hold: seconds - 0.3, decay: 0.09, partials: SOFT });
}

/** الأكوردات: الباس (MIDI) ثم أربع نغمات. تبدأ من سي الصغير، والمقطع الهادي على مي. */
const Bm = [47, 57, 62, 66, 71], G = [43, 59, 62, 67, 69], D = [50, 57, 62, 66, 69], A = [45, 57, 61, 64, 71], Fm = [42, 57, 61, 64, 66], Em = [40, 59, 62, 64, 67];
const CHORDS = [Bm, G, D, A, Bm, Fm, G, A, Em, G, Bm, Fm, G, A, Bm, Fm];

/** مواعيد النوتات بالضربات: مكسورة على أنصاف الأثمان، مو مثل 1993. */
const RHYTHM = [[0, 0.75, 1.75, 2.5], [0.5, 1.25, 2, 3], [0, 0.75, 1.5, 3.25]];

/** اللحن: [المازورة، الضربة، الدرجة في SCALE، القوة]. */
export function melody2001() {
  const out = [];
  const bar = (b, notes, r, amp = 1) => notes.forEach((n, i) => n !== null && out.push([b, RHYTHM[r][i], n, amp]));
  const t = (i) => TUNE_2001.slice(i * 4, i * 4 + 4);
  // أ: اللحن كامل
  bar(0, t(0), 0); bar(1, t(1), 0); bar(2, t(2), 1); bar(3, t(3), 0);
  // أ2: أوله، وبعده جواب ينزل
  bar(4, t(0), 0); bar(5, [4, 0, 3, null], 2); bar(6, [6, 2, 5, 4], 1); bar(7, [3, null, 1, 0], 0);
  // ب: هدوء، الحكواتي ياخذ نَفَس. نوتة أو نوتتين
  bar(8, [null, 3, null, 6], 1, 0.75); bar(9, [null, null, 5, null], 1, 0.75); bar(10, [null, 1, null, 4], 1, 0.75); bar(11, [null, null, 3, null], 1, 0.75);
  // ج: يطلع لفوق وينزل على درجته
  bar(12, [2, 6, 5, 7], 2); bar(13, [6, 3, 5, null], 0); bar(14, [4, 7, 5, 6], 2); bar(15, [4, null, 0, null], 0);
  return out;
}

/** لحن ثاني طويل ورا الأول: [المازورة، الضربة، الطول، MIDI]. */
const SECOND = [[4, 0, 3.6, 66], [5, 0, 3.6, 64], [6, 0, 1.8, 62], [6, 2, 1.8, 67], [7, 0, 3.6, 64], [12, 0, 3.6, 71], [13, 0, 3.6, 69], [14, 0, 1.8, 66], [14, 2, 1.8, 69], [15, 0, 3.4, 66]];

export function musicLoop2001({ bars = BARS, lead = true } = {}) {
  const t = new Track('music-2001', loopSeconds(bars), RATE_2001, { wrap: true });
  const at = (bar, beat) => (bar * 4 + beat) * BEAT;
  if (lead) {
    for (const [bar, beat, n, amp] of melody2001()) pluck(t, at(bar, beat), SCALE[n][1], 0.4 * amp);
    for (const [bar, beat, beats, m] of SECOND) t.tone(at(bar, beat), { freq: midi(m), amp: 0.075, attack: 0.07, hold: beats * BEAT - 0.2, decay: 0.05, partials: [[1, 1, 1], [2, 0.3, 1], [3, 0.16, 1]] });
  }
  CHORDS.slice(0, bars).forEach(([bass, ...notes], bar) => {
    const calm = bar >= 8 && bar < 12;
    const fill = bar % 4 === 3;
    pad(t, at(bar, 0), 4 * BEAT, notes, calm ? 0.022 : 0.016);
    // وتر خفيف يفرّق الأكورد: أثمان، وفي الهدوء أنصاف أثمان تطلع وتنزل
    const run = [0, 1, 2, 3, 2, 1, 3, 2];
    if (calm) for (let i = 0; i < 16; i++) pluck(t, at(bar, i / 4), midi(notes[run[i % 8]] + (i >= 8 ? 12 : 0)), i % 4 ? 0.055 : 0.085, 0.085);
    else for (const [i, beat] of [0.5, 1.5, 2.25, 3.5].entries()) pluck(t, at(bar, beat), midi(notes[[1, 3, 2, 3][i]]), 0.06, 0.08);
    // الباس يمشي: فيه نغمات فوق 300 هرتز عشان ينسمع من سماعة الجوال
    const steps = calm ? [[0, 0, 0.5], [2.5, 7, 0.3]] : [[0, 0, 0.22], [0.75, 0, 0.08], [1.75, 12, 0.08], [2.5, 7, 0.2], [3.5, 10, 0.08]];
    for (const [beat, step, hold] of steps)
      t.tone(at(bar, beat), { freq: midi(bass + step), amp: 0.22, attack: 0.004, hold, decay: 0.08, partials: [[1, 1, 1], [2, 0.6, 0.8], [3, 0.42, 0.7], [4, 0.2, 0.5], [6, 0.08, 0.4]] });
    // الطبلة: دُم على الأولى وقبل الثالثة، وتَك على الثانية والرابعة، وفي آخر كل أربع تعبئة
    const kick = (beat, amp) => t.tone(at(bar, beat), { freq: 92, from: 210, glide: 0.035, amp, attack: 0.001, decay: 0.08, partials: [[1, 1, 1], [2, 0.35, 0.5], [3.1, 0.2, 0.3]] });
    const tak = (beat, amp) => {
      t.noise(at(bar, beat), { amp, decay: 0.022, band: 1500, q: 1 });
      t.noise(at(bar, beat), { amp: amp * 0.13, decay: 0.04, high: 3500 });
      t.tone(at(bar, beat), { freq: 330, from: 420, amp: amp * 0.4, attack: 0.001, decay: 0.024 });
    };
    kick(0, 0.42);
    if (!calm) kick(1.75, 0.28);
    kick(2.5, 0.36);
    if (calm) tak(3, 0.22);
    else for (const beat of [1, 3]) tak(beat, 0.34);
    if (fill) for (const [beat, amp] of [[3.25, 0.16], [3.5, 0.24], [3.75, 0.32]]) tak(beat, amp);
    // صنج خفيف على أنصاف الأثمان
    for (let i = 0; i < 16; i++) if (!calm || i % 2 === 0) t.noise(at(bar, i / 4), { amp: [0.026, 0.012, 0.045, 0.016][i % 4], attack: 0.001, decay: i % 4 === 2 ? 0.022 : 0.009, high: 6500 });
  });
  return t.x;
}
