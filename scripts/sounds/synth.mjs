// أدوات توليد الصوت: موجات وضجيج ببذرة وفلاتر، وملف WAV. حساب نقي بدون أي حزمة.
// هوية الصوت (docs/studio/AUDIO.md): حد حبر = نقرة، ولون مسطح = نغمة صافية بدون صدى، وظل صلب = دقة قصيرة تحتها.

/** عشوائية ببذرة من اسم الصوت: نفس الاسم = نفس الملف دايماً. */
export function rngOf(name) {
  let h = 2166136261;
  for (const c of name) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** فلتر من الدرجة الثانية (RBJ). */
export function filter(x, rate, type, freq, q = 0.707) {
  const w = (2 * Math.PI * Math.min(freq, rate * 0.45)) / rate;
  const alpha = Math.sin(w) / (2 * q);
  const c = Math.cos(w);
  const b = { low: [(1 - c) / 2, 1 - c, (1 - c) / 2], high: [(1 + c) / 2, -(1 + c), (1 + c) / 2], band: [alpha, 0, -alpha] }[type];
  const a0 = 1 + alpha;
  const [b0, b1, b2] = b.map((v) => v / a0);
  const a1 = (-2 * c) / a0;
  const a2 = (1 - alpha) / a0;
  const y = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v;
    y[i] = v;
  }
  return y;
}

/** لوح صوت أحادي. wrap: الذيول تلف لأول الملف (للحلقة اللي ما لها بداية ولا نهاية). */
export class Track {
  constructor(name, seconds, rate, { wrap = false } = {}) {
    this.rate = rate;
    this.wrap = wrap;
    this.rand = rngOf(name);
    this.x = new Float64Array(Math.round(seconds * rate));
  }

  mix(at, samples) {
    const n = this.x.length;
    const start = Math.round(at * this.rate);
    for (let i = 0; i < samples.length; i++) {
      const k = start + i;
      if (this.wrap) this.x[((k % n) + n) % n] += samples[i];
      else if (k < n) this.x[k] += samples[i];
    }
    return this;
  }

  /**
   * نغمة. decay = الزمن اللي تنزل فيه للنص الأول من e. from/glide: تنزلق من نغمة لنغمة.
   * partials: [النسبة، القوة، نسبة التلاشي]. hold: تبقى ثابتة قبل ما تتلاشى.
   */
  tone(at, { freq, from = freq, glide = 0.02, amp = 1, attack = 0.0015, hold = 0, decay = 0.1, partials = [[1, 1, 1]] }) {
    const { rate } = this;
    const n = Math.round((attack + hold + decay * 7) * rate);
    const out = new Float64Array(n);
    for (const [ratio, gain, fast] of partials) {
      if (Math.max(freq, from) * ratio > rate * 0.44) continue;
      let phase = 0;
      for (let i = 0; i < n; i++) {
        const t = i / rate;
        const f = from + (freq - from) * (glide ? 1 - Math.exp((-3 * t) / glide) : 1);
        phase += (2 * Math.PI * f * ratio) / rate;
        const env = t < attack ? t / attack : Math.exp(-Math.max(0, t - attack - hold) / (decay * fast));
        out[i] += Math.sin(phase) * env * gain * amp;
      }
    }
    fadeOut(out, Math.round(0.01 * rate));
    return this.mix(at, out);
  }

  /** ضجيج مفلتر يتلاشى: نقرة، أو ورقة، أو تصفيقة. */
  noise(at, { amp = 1, attack = 0.0005, hold = 0, decay = 0.01, band, q = 1, low, high }) {
    const { rate } = this;
    const n = Math.round((attack + hold + decay * 7) * rate);
    let s = new Float64Array(n);
    for (let i = 0; i < n; i++) s[i] = this.rand() * 2 - 1;
    if (band) s = filter(s, rate, 'band', band, q);
    if (high) s = filter(s, rate, 'high', high);
    if (low) s = filter(s, rate, 'low', low);
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      s[i] *= amp * (t < attack ? t / attack : Math.exp(-Math.max(0, t - attack - hold) / decay));
    }
    fadeOut(s, Math.min(n >> 2, Math.round(0.01 * rate)));
    return this.mix(at, s);
  }
}

function fadeOut(x, n) {
  for (let i = 0; i < n; i++) x[x.length - 1 - i] *= i / n;
}

const dB = (v) => 20 * Math.log10(Math.max(v, 1e-9));

/**
 * العلو على سماعة جوال: السماعة الصغيرة ما تطلع تقريباً شي تحت 400 هرتز، فنقيس بعد ما نشيله.
 * الرقم = أعلى RMS لنافذة 50 جزء من الألف (dBFS).
 */
export function loudness(x, rate, window = 0.05) {
  const y = filter(filter(x, rate, 'high', 400), rate, 'low', 9000);
  const n = Math.min(y.length, Math.round(window * rate));
  let sum = 0;
  let top = 0;
  for (let i = 0; i < y.length; i++) {
    sum += y[i] * y[i];
    if (i >= n) sum -= y[i - n] * y[i - n];
    top = Math.max(top, sum / n);
  }
  return dB(Math.sqrt(top));
}

export const peak = (x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

/** يرفع أو ينزّل الملف كله لين يوصل العلو المطلوب، والقمة ما تعدي PEAK_MAX. */
export const PEAK_MAX = 0.6; // −4.4 dBFS
export const gainFor = (x, rate, target, window) => Math.min(10 ** ((target - loudness(x, rate, window)) / 20), PEAK_MAX / peak(x));
export const scale = (x, gain) => x.map((v) => v * gain);

/** WAV أحادي 16 بت. */
export function wav(x, rate) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), 44 + i * 2);
  return b;
}
