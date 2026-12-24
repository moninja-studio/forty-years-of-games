// انترو الاستوديو: «MoNinja? Studio.» بصوت، وتحته دخلة من كودنا. ملف واحد مخلوط على أوقات src/ui/Intro.tsx.
//
// الصوت هو الشي الوحيد في اللعبة اللي ما يطلع من كود: voice/moninja-studio.flac (24 كيلوهرتز).
// كلام مولّد، مو تسجيل إنسان: نموذج Chatterbox من Resemble AI (رخصة MIT)، بصوته الجاهز وعيّنته منزّلة 2.5 نصف نغمة، على هذا الجهاز.
//   النص «Mo Ninja... Studio.»، exaggeration ‏0.6، temperature ‏0.65، البذرة 1.
// المدير اختاره بأذنه، والنسخة الأولى كانت فيها ذبذبة من المعالجة: فما نغيّر نبرته ولا نضغطه ولا نحط عليه صدى.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const INTRO_RATE = 24000;
/** مواعيد الكلمتين والغمزة بالثواني من اللمسة. تتبعها NAME وSUB وWINK في Intro.tsx. */
export const INTRO_AT = { moninja: 0.3, studio: 1.2, wink: 2.1 };
export const INTRO_SECONDS = 2.25;

const RAW = join(dirname(fileURLToPath(import.meta.url)), 'voice', 'moninja-studio.flac');
function raw() {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', RAW, '-f', 's16le', 'pipe:1'], { maxBuffer: 1 << 24 });
  if (r.error || r.status !== 0) throw new Error(`ffmpeg لازم لقراءة صوت الانترو: ${r.error?.message ?? r.stderr}`);
  return Float64Array.from({ length: r.stdout.length >> 1 }, (_, i) => r.stdout.readInt16LE(i * 2) / 32768);
}

export function intro(t) {
  // العيون تنفتح: هبّة قماش تعدّي من تحت لفوق، ولمعة حد
  [[0, 700], [0.035, 1150], [0.07, 1900], [0.1, 3100]].forEach(([at, band], i) => t.noise(at, { amp: 0.12 + i * 0.012, attack: 0.055, decay: 0.026, band, q: 0.9 }));
  t.tone(0.15, { freq: 2960, from: 2600, glide: 0.05, amp: 0.03, attack: 0.012, decay: 0.05, partials: [[1, 1, 1], [1.41, 0.7, 0.8], [1.93, 0.5, 0.6]] });
  // الجملة كاملة مثل ما انقالت: «Studio» فيها بعد 0.9 ثانية
  t.mix(INTRO_AT.moninja, raw());
  // STUDIO: ضربة وحدة عميقة مع السين، وتذوب قبل ما يجي الحرف الصايت. نغماتها العالية عشان تنسمع من الجوال
  t.tone(INTRO_AT.studio, { freq: 73.4, from: 170, glide: 0.05, amp: 0.22, attack: 0.002, decay: 0.11, partials: [[1, 1, 1], [2, 0.55, 0.7], [3, 0.35, 0.5], [5, 0.16, 0.3]] });
  t.noise(INTRO_AT.studio, { amp: 0.15, decay: 0.006, band: 1500, q: 0.8 });
  // الغمزة: عينه زر، والزر ينضغط
  t.noise(INTRO_AT.wink, { amp: 0.3, decay: 0.004, band: 2800, q: 0.9 });
  t.tone(INTRO_AT.wink, { freq: 1480, amp: 0.06, attack: 0.0008, decay: 0.009 });
}
