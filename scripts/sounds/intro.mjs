// انترو الاستوديو: «MoNinja? Studio.» بصوت، وتحته دخلة من كودنا. ملف واحد مخلوط على أوقات src/ui/Intro.tsx.
//
// الصوت هو الشي الوحيد في اللعبة اللي ما يطلع من كود: voice/moninja-studio.flac (24 كيلوهرتز، خام بدون معالجة).
// كلام مولّد، مو تسجيل إنسان: نموذج Kokoro-82M (رخصة Apache 2.0)، صوته الجاهز am_onyx، على هذا الجهاز وبدون نت.
//   الفونيمات «mˌoʊnˈɪnʤə? stˈudiˌoʊ.»، السرعة 0.9، صف النبرة 200 من ملف الصوت (سينه أوضح من الصف الأصلي بـ9 ديسيبل).
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { filter } from './synth.mjs';

export const INTRO_RATE = 24000;
/** مواعيد الكلمتين والغمزة بالثواني من اللمسة. تتبعها NAME وSUB وWINK في Intro.tsx. */
export const INTRO_AT = { moninja: 0.3, studio: 1.32, wink: 2.3 };
export const INTRO_SECONDS = 2.45;

const RAW = join(dirname(fileURLToPath(import.meta.url)), 'voice', 'moninja-studio.flac');
/** الكلمتين داخل الخام (ثواني)، ومقطع «ja» اللي نرفع نبرته. */
const MONINJA = [0.02, 0.795];
const JA = [0.578, 0.765];
const STUDIO = [0.795, 1.62];

function raw() {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', RAW, '-f', 's16le', 'pipe:1'], { maxBuffer: 1 << 24 });
  if (r.error || r.status !== 0) throw new Error(`ffmpeg لازم لقراءة صوت الانترو: ${r.error?.message ?? r.stderr}`);
  return Float64Array.from({ length: r.stdout.length >> 1 }, (_, i) => r.stdout.readInt16LE(i * 2) / 32768);
}

/**
 * يغيّر النبرة بدون السرعة ولا طبيعة الصوت (PSOLA): يقص الموجة دورة دورة، ويرصّها أقرب لبعض.
 * ratio(0..1) = كم ضعف النبرة على طول المقطع.
 */
function bend(x, rate, [from, to], ratio) {
  const at = (i) => x[i] ?? 0;
  const like = (a, b, n) => { // تشابه نافذتين
    let ab = 0, aa = 1e-9, bb = 1e-9;
    for (let i = -n; i < n; i++) { ab += at(a + i) * at(b + i); aa += at(a + i) ** 2; bb += at(b + i) ** 2; }
    return ab / Math.sqrt(aa * bb);
  };
  const best = (m, lo, hi, n) => {
    let top = lo;
    for (let p = lo; p <= hi; p++) if (like(m, m + p, n) > like(m, m + top, n) + 1e-6) top = p;
    return top;
  };
  let m = Math.round(from * rate);
  for (let i = m; i < m + rate / 90; i++) if (at(i) > at(m)) m = i;
  const marks = [m];
  let p = best(m, Math.round(rate / 130), Math.round(rate / 70), Math.round(rate / 110));
  while (m + p < to * rate) {
    marks.push((m += p));
    p = best(m, Math.round(p * 0.88), Math.round(p * 1.12), p >> 1);
  }
  const first = marks[0], last = marks[marks.length - 1];
  const sum = new Float64Array(x.length), weight = new Float64Array(x.length);
  const lay = (mark, t, half) => {
    for (let i = -half; i <= half; i++) {
      const w = 0.5 + 0.5 * Math.cos((Math.PI * i) / half);
      const k = Math.round(t) + i;
      if (k >= first && k < x.length) { sum[k] += at(mark + i) * w; weight[k] += w; }
    }
  };
  for (let t = first, k = 0; t < last; ) {
    while (k < marks.length - 2 && Math.abs(marks[k + 1] - t) < Math.abs(marks[k] - t)) k++;
    const period = marks[k + 1] - marks[k];
    lay(marks[k], t, period);
    t += period / ratio((t - first) / (last - first));
  }
  // بعد المقطع يرجع الأصل، يدخل خلال 5ms
  const back = Math.round(to * rate);
  return x.map((v, i) => (i < first ? v : (weight[i] > 0.05 ? (sum[i] / weight[i]) * Math.min(1, weight[i] * 2) : 0) + (i < back ? 0 : v * Math.min(1, (i - back) / (0.005 * rate)))));
}

/** ضاغط خفيف: يقرّب آخر الكلمة من أولها، فما تضيع «دِيو» الهادية على سماعة الجوال. */
function squeeze(x, rate, threshold, ratio) {
  let env = 0;
  const up = Math.exp(-1 / (0.004 * rate)), down = Math.exp(-1 / (0.09 * rate));
  return x.map((v) => {
    const a = Math.abs(v);
    env = a > env ? a + (env - a) * up : a + (env - a) * down;
    return env > threshold ? v * (env / threshold) ** (1 / ratio - 1) : v;
  });
}

const cut = (x, rate, [from, to], fadeIn, fadeOut) => {
  const y = x.slice(Math.round(from * rate), Math.round(to * rate));
  const a = Math.round(fadeIn * rate), b = Math.round(fadeOut * rate);
  return y.map((v, i) => v * Math.min(1, i / a, (y.length - 1 - i) / b));
};

/** الكلمتين بعد المعالجة، كل وحدة لحالها. */
export function introVoice() {
  const rate = INTRO_RATE;
  // «ja» تطلع بدل ما تنزل: سؤال خفيف. و«Studio» مثل ما نطقها: تنزل من 94 إلى 72 هرتز
  let x = bend(raw(), rate, JA, (t) => 1.14 + 0.36 * t);
  x = filter(x, rate, 'high', 75);
  const clear = filter(x, rate, 'band', 2500, 0.55);
  x = x.map((v, i) => v + clear[i] * 1.8); // حضور: السماعة الصغيرة تاكل عمق الصوت وتترك هذا
  x = squeeze(x, rate, 0.09, 2.6);
  return { moninja: cut(x, rate, MONINJA, 0.015, 0.03), studio: cut(x, rate, STUDIO, 0.012, 0.13) };
}

const mixIn = (t, at, samples, amp) => t.mix(at, samples.map((v) => v * amp));

export function intro(t) {
  // العيون تنفتح: هبّة قماش تعدّي من تحت لفوق، ولمعة حد
  [[0, 700], [0.035, 1150], [0.07, 1900], [0.1, 3100]].forEach(([at, band], i) => t.noise(at, { amp: 0.2 + i * 0.02, attack: 0.055, decay: 0.026, band, q: 0.9 }));
  t.tone(0.15, { freq: 2960, from: 2600, glide: 0.05, amp: 0.03, attack: 0.012, decay: 0.05, partials: [[1, 1, 1], [1.41, 0.7, 0.8], [1.93, 0.5, 0.6]] });
  const { moninja, studio } = introVoice();
  mixIn(t, INTRO_AT.moninja, moninja, 2);
  // STUDIO: ضربة وحدة عميقة مع السين، وتذوب قبل ما يجي الحرف الصايت. نغماتها العالية عشان تنسمع من الجوال
  t.tone(INTRO_AT.studio, { freq: 73.4, from: 170, glide: 0.05, amp: 0.4, attack: 0.002, decay: 0.11, partials: [[1, 1, 1], [2, 0.55, 0.7], [3, 0.35, 0.5], [5, 0.16, 0.3]] });
  t.noise(INTRO_AT.studio, { amp: 0.4, decay: 0.006, band: 1500, q: 0.8 });
  // السين طلعت قوية بعد الحضور، والحروف بعدها هادية: نقرّبهم من بعض
  mixIn(t, INTRO_AT.studio, studio.map((v, i) => v * (0.62 + 0.38 * Math.min(1, Math.max(0, i / t.rate - 0.2) / 0.03))), 3);
  // الغمزة: عينه زر، والزر ينضغط
  t.noise(INTRO_AT.wink, { amp: 0.3, decay: 0.004, band: 2800, q: 0.9 });
  t.tone(INTRO_AT.wink, { freq: 1480, amp: 0.06, attack: 0.0008, decay: 0.009 });
}
