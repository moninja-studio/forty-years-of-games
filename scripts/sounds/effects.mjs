// المؤثرات: كل صوت دالة ترسم على لوح. المدد مأخوذة من MOTION في src/ui/theme.ts.
import { INTRO_RATE, INTRO_SECONDS, intro } from './intro.mjs';
import { pad, pluck } from './music2001.mjs';
import { BEAT, HIGH, SCALE, TUNE, TUNE_2001 } from './notes.mjs';
import { Track } from './synth.mjs';

/** قصير ومتكرر: WAV (يبدأ فوراً، بدون فراغ المرمّز). طويل ونادر: MP3. */
const WAV = 22050;
const MP3 = 32000;

/** لسان بلاستيك: نغمة صافية، ونقرة خشبية فوقها تختفي بسرعة. */
const TINE = [[1, 1, 1], [2, 0.22, 0.6], [3.93, 0.2, 0.22]];
/** جرس صغير. */
const BELL = [[1, 1, 1], [2.01, 0.55, 0.7], [2.76, 0.4, 0.5], [4.1, 0.22, 0.3], [5.43, 0.12, 0.2]];
const WOOD = [[1, 1, 1], [2.42, 0.5, 0.5], [4.6, 0.2, 0.25]];

const clack = (t, at, amp, band = 3200) => t.noise(at, { amp: amp * 2.4, decay: 0.0035, band, q: 0.9 });
const thud = (t, at, amp, freq = 190, decay = 0.03) => t.tone(at, { freq, from: freq * 1.7, glide: 0.02, amp, attack: 0.001, decay, partials: [[1, 1, 1], [2, 0.5, 0.7], [3, 0.25, 0.5]] });
const coin = (t, at, amp, freq) => {
  t.tone(at, { freq, amp, attack: 0.0006, decay: 0.03, partials: [[1, 1, 1], [1.48, 0.7, 0.8], [2.3, 0.3, 0.4]] });
  clack(t, at, amp * 0.5, 5200);
};
/** تصفيقة = كومة نقرات قريبة من بعض، مو ضربة وحدة. */
const claps = (t, at, seconds, count, amp) => {
  for (let i = 0; i < count; i++) {
    const when = at + seconds * t.rand() ** 1.25;
    const fade = 1 - ((when - at) / seconds) * 0.75;
    t.noise(when, { amp: amp * fade * (0.5 + t.rand() * 0.5), decay: 0.007 + t.rand() * 0.006, band: 1100 + t.rand() * 900, q: 1.4 });
  }
};
const paper = (t, at, seconds, amp, band) => {
  t.noise(at, { amp: amp * 0.8, attack: seconds * 0.55, decay: seconds * 0.09, band, q: 0.6, high: 900 });
  for (let i = 0; i < 9; i++) t.noise(at + seconds * (0.1 + 0.6 * t.rand()), { amp: amp * 0.5 * t.rand(), decay: 0.003, band: band * 1.3, q: 0.8 });
  t.noise(at + seconds * 0.62, { amp: amp * 1.2, decay: 0.012, band: band * 0.7, q: 0.8 });
};
const note = (t, at, i, amp, decay = 0.09) => t.tone(at, { freq: SCALE[i][1], amp, decay, partials: TINE });

/**
 * اسم، وثواني، وعلو (dB على سماعة جوال)، ورسم. variants = نسخ تتبدل عشان التكرار ما يزهق.
 * kbps: النغمات الصافية يكفيها 40 أو 48 (خطأ الترميز تحت الصوت بـ30 ديسيبل أو أكثر)، والضجيج والتصفيق والكلام 64.
 */
const list = [];
const add = (name, seconds, loud, draw, { variants = 1, mp3 = false, kbps = 64, rate = mp3 ? MP3 : WAV } = {}) => {
  for (let v = 0; v < variants; v++) {
    const file = variants > 1 ? `${name}-${v + 1}` : name;
    list.push({ name: file, event: name, seconds, loud, mp3, kbps, rate, render(t) { draw(t, v); } });
  }
};

// ----- الانترو: لازم يبقى أول صوت في القائمة. ترتيبها = ترتيب الفك في out.web.ts، واللمسة ممكن تجي بسرعة -----
add('intro', INTRO_SECONDS, -16, (t) => intro(t), { mp3: true, rate: INTRO_RATE });

// ----- اليد: تتكرر مئة مرة في الجولة -----
add('pick', 0.05, -33, (t, v) => {
  clack(t, 0, 0.6, [2700, 3100, 2450][v]);
  t.tone(0, { freq: [1480, 1620, 1360][v], amp: 0.3, attack: 0.0008, decay: 0.007 });
}, { variants: 3 });
// صحيح: نقرة (حد الحبر) + دقة تحتها (الظل) + نوتة تطلع لمكانها (اللون). 8 درجات، واللحن يمشي عليها
add('match', 0.3, -21, (t, v) => {
  const f = SCALE[v][1];
  clack(t, 0, 0.5);
  thud(t, 0, 0.35);
  t.tone(0.004, { freq: f, from: f * 0.84, glide: 0.028, amp: 0.8, attack: 0.002, decay: 0.062, partials: TINE });
}, { variants: 8 });
// مقبول: قطعة على خشب، باهتة وبدون نوتة (ضجيج مو نغمة، عشان ما تلتبس مع أوطى نوتة صحيحة)
add('off', 0.11, -26, (t, v) => {
  t.noise(0, { amp: 1.6, attack: 0.001, decay: 0.012, band: [820, 740, 900][v], q: 1.1 });
  t.tone(0, { freq: [300, 285, 315][v], amp: 0.3, attack: 0.001, decay: 0.014 });
}, { variants: 3 });
// رفض: دقتين مكتومات تنزل، على هزة المكتب (250ms)
add('reject', 0.25, -24, (t, v) => {
  const f = [262, 248][v];
  const soft = [[1, 1, 1], [2, 0.75, 0.9], [3, 0.35, 0.7]];
  t.tone(0, { freq: f, from: f * 1.15, amp: 0.8, attack: 0.004, decay: 0.026, partials: soft });
  t.tone(0.1, { freq: f * 0.79, from: f * 0.95, amp: 1, attack: 0.004, decay: 0.034, partials: soft });
}, { variants: 2 });
// المهمة تركب في الشريط: «شِك» من نقرتين
add('land', 0.08, -33, (t, v) => {
  t.noise(0, { amp: 0.6, decay: 0.006, band: [1900, 2150, 1750][v], q: 0.9 });
  clack(t, 0.026, 0.9, [3600, 3900, 3300][v]);
  thud(t, 0.026, 0.12, 260, 0.01);
}, { variants: 3 });

// ----- الوقت -----
add('tick', 0.09, -31, (t, v) => t.tone(0, { freq: [784, 622][v], amp: 0.8, attack: 0.001, decay: 0.012, partials: WOOD }), { variants: 2 });
add('timeup', 0.75, -23, (t) => {
  t.tone(0, { freq: 1396, amp: 0.7, attack: 0.001, decay: 0.12, partials: BELL });
  clack(t, 0, 0.2);
}, { mp3: true, kbps: 48 });
// خلصت كل المهام قبل الوقت: ثلاث نقرات تقفل الشريط
add('done', 0.42, -23, (t) => [2, 4, 7].forEach((n, i) => { clack(t, i * 0.085, 0.25); note(t, i * 0.085, n, 0.7, 0.045); }), { mp3: true });

// ----- الاختيار والتقييم -----
add('pour', 0.66, -26, (t) => {
  clack(t, 0, 0.5, 2300);
  thud(t, 0, 0.3, 210);
  for (let i = 0; i < 12; i++) {
    const at = 0.17 + 0.42 * (i / 11) ** 0.85 + t.rand() * 0.014;
    clack(t, at, 0.35 + t.rand() * 0.3, 2300 + t.rand() * 1400);
    t.tone(at, { freq: 700 + t.rand() * 700, amp: 0.22, attack: 0.001, decay: 0.011, partials: WOOD });
  }
}, { mp3: true });
// الورقة ترتفع 150ms وتنفتح: الخشخشة وقت الرفع، و«طق» الفتح على 150ms
add('flip', 0.25, -27, (t, v) => paper(t, 0, [0.242, 0.236, 0.248][v], 1, [2600, 2900, 2350][v]), { variants: 3 });
// تلفزيون ناقد 2001: زر ينضغط، والصورة تنكمش لخط، و«طُق» والشاشة تفتح على 150ms (MOTION.flipHalf)
add('tv', 0.26, -26, (t, v) => {
  const [pitch, snap] = [[640, 2500], [570, 2200]][v];
  clack(t, 0, 0.16, 2300);
  t.tone(0.012, { freq: 150, from: pitch, glide: 0.13, amp: 0.22, attack: 0.02, hold: 0.09, decay: 0.008, partials: [[1, 1, 1], [2, 0.5, 1], [3, 0.3, 1]] });
  t.noise(0.15, { amp: 1.7, decay: 0.007, band: snap, q: 0.8 });
  thud(t, 0.15, 0.26, 250, 0.014);
  t.tone(0.151, { freq: SCALE[v ? 4 : 5][1], from: 420, glide: 0.03, amp: 0.3, attack: 0.003, decay: 0.02, partials: [[1, 1, 1], [2, 0.3, 0.7]] });
  t.noise(0.152, { amp: 0.34, attack: 0.004, decay: 0.018, high: 3800 });
}, { variants: 2 });
// عداد المبيعات (1.1 ث): 7 قروش توصل على نفس لحظات coinArrival في ReviewScreen.tsx
add('sales', 1.2, -26, (t) => {
  for (let i = 0; i < 7; i++) coin(t, 1.1 * (0.3 + (i / 6) * 0.67), 0.55 + i * 0.05, 1860 * 2 ** (i / 12));
}, { mp3: true });
add('pay', 0.09, -29, (t, v) => { coin(t, 0, 0.45, [1310, 1240][v]); thud(t, 0, 0.35, 230, 0.014); }, { variants: 2 });
// ضربة: دقة الختم، وثلاث نوتات تطلع، وتصفيق سوق قصير
add('hit', 1.3, -15, (t) => {
  thud(t, 0, 0.62, 170, 0.045);
  clack(t, 0, 0.75, 1800);
  [2, 4, 5, 7].forEach((n, i) => note(t, 0.1 + i * 0.075, n, 0.5, i === 3 ? 0.17 : 0.07));
  [2, 4].forEach((n) => note(t, 0.325, n, 0.22, 0.16));
  claps(t, 0.16, 0.85, 60, 0.8);
}, { mp3: true });
add('plain', 0.4, -28, (t) => { note(t, 0, 3, 0.6, 0.06); note(t, 0.12, 2, 0.6, 0.075); }, { mp3: true, kbps: 48 });
add('broke', 0.8, -23, (t) => [330, 294, 220].forEach((f, i) => t.tone(i * 0.17, { freq: f, amp: 0.7, attack: 0.006, decay: i === 2 ? 0.1 : 0.06, partials: [[1, 1, 1], [2, 0.7, 0.8], [3, 0.3, 0.6]] })), { mp3: true, kbps: 48 });

// ----- الدكّان -----
add('shelve', 0.2, -24, (t) => {
  t.tone(0, { freq: 236, from: 300, glide: 0.02, amp: 1, attack: 0.001, decay: 0.028, partials: WOOD });
  t.noise(0, { amp: 0.5, decay: 0.006, low: 1800 });
  t.tone(0.085, { freq: 270, amp: 0.25, attack: 0.001, decay: 0.014, partials: WOOD });
});
add('year', 0.3, -29, (t) => { paper(t, 0, 0.25, 1, 2000); }, { mp3: true });
add('train', 0.34, -23, (t) => {
  clack(t, 0, 0.6);
  thud(t, 0, 0.4);
  [0.09, 0.15, 0.21].forEach((at, i) => coin(t, at, 0.4 - i * 0.05, 1760 / 2 ** (i / 8)));
}, { mp3: true });
add('graduate', 0.6, -22, (t) => [2, 4, 7].forEach((n, i) => note(t, i * 0.11, n, 0.7, i === 2 ? 0.1 : 0.06)), { mp3: true, kbps: 48 });
add('hire', 0.75, -22, (t) => {
  clack(t, 0, 0.6);
  thud(t, 0, 0.5);
  [[0.06, 1760], [0.2, 1319]].forEach(([at, freq]) => t.tone(at, { freq, amp: 0.5, attack: 0.001, decay: 0.085, partials: BELL }));
}, { mp3: true });
// الخطر وأنت شايل: نغمتين تنزل، بنعومة. تحذير مو عقاب
add('risk', 0.36, -26, (t) => [[0, 392], [0.12, 311]].forEach(([at, freq]) => t.tone(at, { freq, amp: 0.8, attack: 0.008, hold: 0.02, decay: 0.036, partials: [[1, 1, 1], [2, 0.6, 1], [3, 0.3, 0.8]] })), { mp3: true, kbps: 48 });
// التوسعة: الجدار الخشب ينزلق 620ms ويوقف، والمكاتب تطيح
add('walls', 1.0, -21, (t) => {
  t.noise(0, { amp: 0.7, attack: 0.18, hold: 0.24, decay: 0.05, band: 620, q: 0.7 });
  for (let i = 0; i < 13; i++) t.tone(0.05 + i * 0.043, { freq: 300 + i * 9, amp: 0.2, attack: 0.001, decay: 0.012, partials: WOOD });
  thud(t, 0.62, 0.6, 180, 0.045);
  clack(t, 0.62, 0.6, 1500);
}, { mp3: true });
add('sign', 1.1, -18, (t) => {
  thud(t, 0, 0.6, 180, 0.04);
  clack(t, 0, 0.6, 1700);
  [2, 5, 7].forEach((n, i) => note(t, 0.09 + i * 0.09, n, 0.5, i === 2 ? 0.16 : 0.07));
  claps(t, 0.2, 0.7, 34, 0.55);
}, { mp3: true });

// «الدور لك!»: لوحة حديد تنزل، وجرس مصعد واحد يرن فوقها، وتصفيق أخف من المحل
add('floor', 1.0, -18, (t) => {
  thud(t, 0, 0.5, 190, 0.03);
  t.tone(0, { freq: 437, amp: 0.16, attack: 0.001, decay: 0.03, partials: [[1, 1, 1], [1.53, 0.8, 0.8], [2.27, 0.6, 0.6]] });
  clack(t, 0, 0.35, 1900);
  t.tone(0.07, { freq: SCALE[7][1], amp: 0.62, attack: 0.002, hold: 0.03, decay: 0.17, partials: [[1, 1, 1], [2, 0.3, 0.7], [3.01, 0.2, 0.5], [5.2, 0.06, 0.15]] });
  t.tone(0.07, { freq: SCALE[4][1], amp: 0.2, attack: 0.002, decay: 0.12 });
  claps(t, 0.3, 0.55, 26, 0.4);
}, { mp3: true, kbps: 48 });

// ----- 1993: الفلوبي يطيح، وأول 4 نوتات من اللحن، والموسيقى تدخل بعدها على الضربة -----
add('era', 3.2, -17, (t) => {
  thud(t, 0, 0.5, 170, 0.05);
  clack(t, 0, 0.45, 1600);
  TUNE.slice(0, 4).forEach((n, i) => {
    const at = BEAT * (1 + i);
    note(t, at, n, 0.55 + i * 0.05, i === 3 ? 0.3 : 0.17);
    t.tone(at, { freq: SCALE[n][1] / 2, amp: 0.12 + i * 0.05, attack: 0.004, decay: 0.2, partials: [[1, 1, 1], [3, 0.3, 0.7], [5, 0.12, 0.5]] });
  });
}, { mp3: true, kbps: 40 });

// ----- 2001: علبة القرص تنزل وينطبق غطاها، وصفحة كتاب تنقلب (القصة)، والوتر يعزف أول 4 نوتات من اللحن الجديد -----
add('era-2001', 3.2, -17, (t) => {
  thud(t, 0, 0.5, 200, 0.04);
  clack(t, 0, 0.5, 2200);
  clack(t, 0.075, 0.32, 3400);
  paper(t, 0.17, 0.3, 0.5, 2300);
  pad(t, BEAT, 3.5 * BEAT, [47, 62, 66], 0.035);
  TUNE_2001.slice(0, 4).forEach((n, i) => pluck(t, BEAT * (1 + i), SCALE[n][1], 0.62 + i * 0.05, i === 3 ? 0.34 : 0.22));
}, { mp3: true, kbps: 48 });

// ----- 3ب: مركز الأبحاث والمحرك -----
/** خطوة على خشب. */
const step = (t, at, amp, freq) => { t.tone(at, { freq, from: freq * 1.25, glide: 0.015, amp, attack: 0.001, decay: 0.016, partials: WOOD }); clack(t, at, amp * 0.6, 1900); };
/** ترس: سنونه تطق ورا بعض. */
const gear = (t, at, count, gap, amp, band = 1700) => {
  for (let i = 0; i < count; i++) {
    const when = at + gap * i;
    clack(t, when, amp * (0.7 + (0.3 * i) / count), band * (1 + (0.35 * i) / count));
    t.tone(when, { freq: 520 * (1 + (0.35 * i) / count), amp: amp * 0.3, attack: 0.001, decay: 0.007, partials: WOOD });
  }
};
// دفعت المركز: قرش الكيس، وباب ينفتح، ولمبتين تنوّر. بدون تصفيق: هذا للمحل والجهاز
add('centre', 0.8, -20, (t) => {
  coin(t, 0, 0.3, 1480);
  thud(t, 0, 0.5);
  thud(t, 0.1, 0.35, 240, 0.025);
  clack(t, 0.1, 0.4, 1700);
  [[0.2, 2], [0.3, 4], [0.42, 6]].forEach(([at, n], i) => { clack(t, at, 0.14, 3400); note(t, at, n, 0.55, i === 2 ? 0.11 : 0.06); });
}, { mp3: true, kbps: 48 });
// راح للمركز: خطوتين وباب ينقفل وراه. بدون قروش: ما يكلّف شي (الدورة قروشها تنزل)
add('send', 0.32, -23, (t) => {
  step(t, 0, 0.6, 470);
  step(t, 0.085, 0.5, 410);
  thud(t, 0.18, 0.3, 230, 0.022);
  clack(t, 0.18, 0.6, 1500);
}, { mp3: true, kbps: 48 });
// رجع لمكتبه (لحاله أو بيدك): خطوتين تطلع، ونوتة وحدة قصيرة. أهدى من نجمة الدورة: لمباته جاية وراه
add('home', 0.32, -24, (t) => {
  step(t, 0, 0.5, 410);
  step(t, 0.085, 0.6, 470);
  note(t, 0.17, 3, 0.4, 0.035);
}, { mp3: true, kbps: 48 });
// لمبة وصلت المحرك: زجاج صغير، وكل وحدة أعلى من اللي قبلها (4 بالكثير، بينهم 130ms)
add('lamp', 0.17, -25, (t, v) => {
  clack(t, 0, 0.2, 4200);
  t.tone(0, { freq: [SCALE[5][1], SCALE[7][1], HIGH[0], HIGH[2]][v], amp: 0.6, attack: 0.001, decay: 0.035, partials: [[1, 1, 1], [2, 0.2, 0.5], [3, 0.06, 0.3]] });
}, { variants: 4, mp3: true, kbps: 48 });
// المحرك خلّص مهمة: ترس يدور لفة قصيرة. فوقه نوتة اللحن من «match»، لأن شغله متقن (feel.ts)
add('engine', 0.2, -26, (t) => gear(t, 0, 4, 0.032, 0.6), { mp3: true, kbps: 48 });
// المحرك كبر: الترس يدور أطول، ويقفل على نوتتين
add('level', 0.88, -19, (t) => {
  gear(t, 0, 7, 0.045, 0.5, 1500);
  thud(t, 0.34, 0.55, 185, 0.035);
  clack(t, 0.34, 0.5, 1700);
  note(t, 0.35, 3, 0.55, 0.07);
  note(t, 0.35, 0, 0.25, 0.07);
  note(t, 0.49, 6, 0.6, 0.11);
  note(t, 0.49, 3, 0.25, 0.1);
}, { mp3: true, kbps: 48 });

// ----- 3ب: جهازك. القطعة تطير من إصبعك وتركب بعد 160ms (PART_FLY) -----
const PART_FLY = 0.16;
/** قطعة تركب: «طق-طق» قفل بلاستيك. */
const snap = (t, at, amp) => {
  clack(t, at, amp * 0.8, 2300);
  thud(t, at, amp * 0.8, 215, 0.024);
  clack(t, at + 0.042, amp * 0.6, 3300);
};
// القطعة الأولى والثانية والثالثة: كل وحدة نوتتها أعلى، والرابعة تكمّلهم (ready)
add('part', 0.5, -20, (t, v) => {
  coin(t, 0, 0.28, 1480);
  snap(t, PART_FLY, 0.75);
  note(t, PART_FLY + 0.045, [2, 3, 4][v], 0.6, 0.066);
  t.tone(PART_FLY + 0.045, { freq: SCALE[[2, 3, 4][v]][1] / 2, amp: 0.2, attack: 0.004, decay: 0.06 });
}, { variants: 3, mp3: true, kbps: 48 });
// «جهازك جاهز!»: ملف واحد على أوقات HERO في Console.tsx من لحظة الإفلات.
// تركب 0.16، يطلع من الرف 0.62، المظلة تنفرد 1.06، ووجهه يصحى مع ثلاث نوتات، وينط مرتين وينزل على 1.80 و2.18
add('ready', 2.95, -15, (t) => {
  coin(t, 0, 0.2, 1480);
  snap(t, PART_FLY, 0.45);
  note(t, PART_FLY + 0.045, 5, 0.4, 0.07);
  t.noise(0.62, { amp: 0.16, attack: 0.3, decay: 0.035, band: 900, q: 0.8 });
  t.noise(0.78, { amp: 0.14, attack: 0.22, decay: 0.03, band: 1700, q: 0.8 });
  // قماش المظلة: هبّة وطقّة في آخرها
  t.noise(1.06, { amp: 0.4, attack: 0.1, decay: 0.03, band: 1500, q: 0.6 });
  clack(t, 1.19, 0.4, 1500);
  [[1.19, 2], [1.31, 4], [1.44, 5]].forEach(([at, n], i) => {
    note(t, at, n, 0.5, i === 2 ? 0.13 : 0.07);
    t.tone(at, { freq: SCALE[n][1] / 2, amp: 0.14, attack: 0.004, decay: 0.07 });
  });
  // نغمات متباعدة بس (خامسة وأوكتاف): الجارتين (لا وسي) تطلع بينهم رجّة
  const chord = (at, notes, amp, decay) => notes.forEach((n) => note(t, at, n, amp, decay));
  thud(t, 1.8, 0.26, 180, 0.035);
  chord(1.8, [3, 6], 0.42, 0.1);
  thud(t, 2.18, 0.36, 165, 0.045);
  chord(2.18, [2, 5, 7], 0.4, 0.17);
  t.tone(2.18, { freq: SCALE[2][1] / 2, amp: 0.22, attack: 0.004, decay: 0.15, partials: [[1, 1, 1], [3, 0.2, 0.6]] });
  claps(t, 1.5, 1.3, 85, 0.5);
}, { mp3: true, kbps: 48 });
// رجع لمكانه على الرف: خبطة خفيفة، بلاستيك على خشب
add('dock', 0.2, -26, (t) => {
  t.tone(0, { freq: 262, from: 320, glide: 0.02, amp: 0.8, attack: 0.001, decay: 0.024, partials: WOOD });
  clack(t, 0, 0.35, 2100);
}, { mp3: true, kbps: 48 });

// ----- النهاية -----
// الضربة التاسعة وفوق: نفس نوتة الإفلات الصحيح، وتكمّل طلوع بدون دقة
add('tally', 0.3, -21, (t, v) => {
  clack(t, 0, 0.4);
  t.tone(0.004, { freq: HIGH[v], from: HIGH[v] * 0.84, glide: 0.028, amp: 0.8, attack: 0.002, decay: 0.062, partials: TINE });
}, { variants: 4, mp3: true, kbps: 48 });
const chord = (t, at, notes, amp, decay) => notes.forEach((n) => note(t, at, n, amp, decay));
add('win-survived', 0.95, -22, (t) => { note(t, 0, 2, 0.6, 0.08); note(t, 0.16, 3, 0.6, 0.08); chord(t, 0.32, [2, 4], 0.45, 0.13); }, { mp3: true, kbps: 48 });
add('win-success', 1.9, -17, (t) => {
  [2, 3, 4, 5].forEach((n, i) => note(t, i * 0.12, n, 0.6, 0.08));
  chord(t, 0.52, [2, 4, 7], 0.42, 0.24);
  claps(t, 0.55, 1.1, 75, 0.6);
}, { mp3: true });
add('win-legend', 3.2, -15, (t) => {
  thud(t, 0, 0.9, 150, 0.05);
  [2, 3, 4, 5, 4, 5, 6].forEach((n, i) => note(t, i * 0.12, n, 0.6, 0.08));
  chord(t, 0.88, [2, 4, 7], 0.42, 0.14);
  chord(t, 1.2, [3, 5, 6], 0.4, 0.12);
  chord(t, 1.52, [2, 4, 5, 7], 0.42, 0.32);
  claps(t, 0.9, 2.1, 170, 0.62);
}, { mp3: true });
// الشبّاك ينزل 620ms ويرتد على لحظات Easing.bounce
add('shutter', 1.15, -18, (t) => {
  for (let i = 0; i < 17; i++) t.noise(0.225 * (i / 17) ** 0.6, { amp: 0.35 + i * 0.02, decay: 0.008, band: 1500 + t.rand() * 900, q: 2 });
  [[0.225, 1], [0.451, 0.55], [0.564, 0.35], [0.62, 0.5]].forEach(([at, amp]) => {
    thud(t, at, amp * 0.55, 180, 0.045);
    t.tone(at, { freq: 412, amp: amp * 0.35, attack: 0.001, decay: 0.07, partials: [[1, 1, 1], [1.53, 0.8, 0.8], [2.27, 0.6, 0.6], [3.61, 0.4, 0.4]] });
    t.noise(at, { amp: amp * 0.6, decay: 0.03, band: 1900, q: 0.6 });
  });
}, { mp3: true });

export const EFFECTS = list.map((e) => ({
  ...e,
  samples() {
    const t = new Track(e.name, e.seconds, e.rate);
    e.render(t);
    const n = Math.round(0.012 * e.rate);
    for (let i = 0; i < n; i++) t.x[t.x.length - 1 - i] *= i / n;
    return t.x;
  },
}));
