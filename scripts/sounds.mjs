// يولّد كل أصوات اللعبة في assets/sounds/ من كود، بدون حزمة. العيّنة الوحيدة كلام الانترو (scripts/sounds/intro.mjs). الشرح في docs/studio/AUDIO.md.
// ويكتب معها جدولها في src/ui/sound/ (table.ts وfiles*.ts): تغيير نوتة أو مدة أو عدد نسخ ما يحتاج لمس كود الربط.
//
//   node scripts/sounds.mjs           يكتب الملفات
//   node scripts/sounds.mjs --check   ما يكتب شي: يتأكد إن الملفات المحفوظة هي نفسها اللي تطلع من الكود
//
// المؤثرات القصيرة WAV من هنا مباشرة. والطويلة والموسيقى MP3 عبر ffmpeg (libmp3lame) إذا كان موجود على الجهاز.
// نفس الكود = نفس الملفات بالبايت. والـMP3 يحتاج نفس نسخة ffmpeg (المستعملة: 6.1.1).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EFFECTS } from './sounds/effects.mjs';
import { BACKING_BARS, MUSIC_LOUD, PAD, RATE, loopSeconds, musicLoop, padded } from './sounds/music.mjs';
import { RATE_2001, musicLoop2001 } from './sounds/music2001.mjs';
import { BARS, BEAT, SCALE, TUNE, TUNE_2001 } from './sounds/notes.mjs';
import { gainFor, scale, wav } from './sounds/synth.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets', 'sounds');
const CODE = join(ROOT, 'src', 'ui', 'sound');
const check = process.argv.includes('--check');

/** يمر على ملف مؤقت مو أنبوب: ffmpeg يرجع لأول الملف يكتب كم عيّنة زيادة أضافها المرمّز، والمتصفح يشيلها بالضبط. */
function mp3(buffer, kbps) {
  const tmp = mkdtempSync(join(tmpdir(), 'sounds-'));
  try {
    const out = join(tmp, 'out.mp3');
    const args = ['-v', 'error', '-f', 'wav', '-i', 'pipe:0', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', `${kbps}k`, '-id3v2_version', '0', '-fflags', '+bitexact', '-flags:a', '+bitexact', out];
    const r = spawnSync('ffmpeg', args, { input: buffer });
    if (r.error || r.status !== 0) throw new Error(`ffmpeg مع libmp3lame لازم لملفات MP3: ${r.error?.message ?? r.stderr}`);
    return readFileSync(out);
  } finally {
    rmSync(tmp, { recursive: true });
  }
}

const files = new Map();
for (const e of EFFECTS) {
  const x = e.samples();
  const data = wav(scale(x, gainFor(x, e.rate, e.loud)), e.rate);
  files.set(`${e.name}.${e.mp3 ? 'mp3' : 'wav'}`, e.mp3 ? mp3(data, e.kbps) : data);
}
// كل أغنية حلقتين: كاملة، وبدون اللحن لوقت الصناعة. تنقاس بنافذة طويلة: علوها العام، مو علو ضربة وحدة
const SONGS = [
  { suffix: '', loop: musicLoop, rate: RATE, kbps: 40, loud: MUSIC_LOUD },
  { suffix: '-2001', loop: musicLoop2001, rate: RATE_2001, kbps: 32, loud: MUSIC_LOUD - 1 }, // آلاتها أكثر، فأهدأ شوي عشان ما تغطي أصوات اليد
];
const lengths = {};
for (const { suffix, loop, rate, kbps, loud } of SONGS) {
  const full = loop();
  const gain = gainFor(full, rate, loud, 3);
  for (const [name, x, bars] of [[`music-full${suffix}`, full, BARS], [`music-backing${suffix}`, loop({ bars: BACKING_BARS, lead: false }), BACKING_BARS]]) {
    lengths[name] = loopSeconds(bars);
    files.set(`${name}.mp3`, mp3(wav(padded(scale(x, gain), rate), rate), kbps));
    // التطبيق الأصلي يلف الملف كامل، فياخذ نسخة بدون الزيادة. ما تدخل حزمة الويب
    files.set(`app/${name}.mp3`, mp3(wav(scale(x, gain), rate), kbps));
  }
}

// ----- الجدول اللي يقراه الكود -----
const HEAD = '// ملف مولّد من scripts/sounds.mjs. لا تعدّله بيدك.\n';
const events = {};
for (const e of EFFECTS) (events[e.event] ??= { files: [], seconds: e.seconds }).files.push(e.name);
const table = `${HEAD}
/** كل حدث: ملفاته (نسخ تتبدل) ومدته بالثواني. */
export const SOUNDS = {
${Object.entries(events).map(([k, v]) => `  '${k}': { files: [${v.files.map((f) => `'${f}'`).join(', ')}], seconds: ${v.seconds} },`).join('\n')}
} as const;
export type SoundEvent = keyof typeof SOUNDS;

/** لحن كل أغنية: ترتيب نسخ «match». كل إفلات صحيح يعزف اللي بعدها. لحن 1993 تعزفه اليد من 1985. */
export const TUNES = { '1993': [${TUNE.join(', ')}], '2001': [${TUNE_2001.join(', ')}] } as const;
export type Song = keyof typeof TUNES;
/** كم درجة في السلم (نسخ «match» من الأوطى للأعلى). */
export const SCALE_STEPS = ${SCALE.length};

/** الموسيقى: طول كل حلقة، والزيادة قبلها في ملف الويب. */
export const LOOPS = { ${Object.entries(lengths).map(([k, v]) => `'${k}': ${v}`).join(', ')} } as const;
export type Track = keyof typeof LOOPS;
export const LOOP_PAD = ${PAD};
/** الموسيقى تدخل بعد بداية صوت لافتة العصر بهذا (ثواني): على الضربة اللي بعد النوتة الرابعة. */
export const ERA_MUSIC_AT = ${+(BEAT * 5).toFixed(3)};
`;
const names = [...files.keys()].filter((f) => !f.startsWith('app/'));
const requires = (pathOf) => `${HEAD}
export const SOUND_FILES: Record<string, unknown> = {
${names.map((f) => `  '${f.replace(/\.\w+$/, '')}': require('../../../assets/sounds/${pathOf(f)}'),`).join('\n')}
};
`;
const code = { 'table.ts': table, 'files.web.ts': requires((f) => f), 'files.ts': requires((f) => (f.startsWith('music-') ? `app/${f}` : f)) };

let bytes = 0;
let bad = 0;
mkdirSync(join(OUT, 'app'), { recursive: true });
mkdirSync(CODE, { recursive: true });
for (const [name, text] of Object.entries(code)) {
  const path = join(CODE, name);
  if (!check) writeFileSync(path, text);
  else if (!existsSync(path) || readFileSync(path, 'utf8') !== text) {
    bad++;
    console.error(`مختلف: src/ui/sound/${name}`);
  }
}
for (const [name, data] of files) {
  if (!name.startsWith('app/')) bytes += data.length;
  const path = join(OUT, name);
  if (!check) writeFileSync(path, data);
  else if (!existsSync(path) || !readFileSync(path).equals(data)) {
    bad++;
    console.error(`مختلف: ${name}`);
  }
}
for (const name of readdirSync(OUT)) {
  if (name === 'app' || files.has(name)) continue;
  if (check) {
    bad++;
    console.error(`زايد: ${name}`);
  } else rmSync(join(OUT, name));
}
console.log(`${names.length} ملف للويب، ${(bytes / 1024).toFixed(0)} ك.ب (${((bytes * 4) / 3 / 1024).toFixed(0)} بعد base64)${check ? (bad ? `، و${bad} مختلف` : '، وكلها مطابقة') : ''}`);
if (bad) process.exit(1);
