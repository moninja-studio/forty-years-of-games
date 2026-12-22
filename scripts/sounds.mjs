// يولّد كل أصوات اللعبة في assets/sounds/ من كود، بدون أي عينة ولا حزمة. الشرح في docs/studio/AUDIO.md.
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
import { BACKING_BARS, MUSIC_LOUD, RATE, musicLoop, padded } from './sounds/music.mjs';
import { gainFor, scale, wav } from './sounds/synth.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'sounds');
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
  files.set(`${e.name}.${e.mp3 ? 'mp3' : 'wav'}`, e.mp3 ? mp3(data, 64) : data);
}
// الموسيقى تنقاس بنافذة طويلة: علوها العام، مو علو ضربة وحدة
const full = musicLoop();
const gain = gainFor(full, RATE, MUSIC_LOUD, 3);
const loops = { 'music-full': full, 'music-backing': musicLoop({ bars: BACKING_BARS, lead: false }) };
for (const [name, x] of Object.entries(loops)) files.set(`${name}.mp3`, mp3(wav(padded(scale(x, gain)), RATE), 48));

let bytes = 0;
let bad = 0;
mkdirSync(OUT, { recursive: true });
for (const [name, data] of files) {
  bytes += data.length;
  const path = join(OUT, name);
  if (!check) writeFileSync(path, data);
  else if (!existsSync(path) || !readFileSync(path).equals(data)) {
    bad++;
    console.error(`مختلف: ${name}`);
  }
}
for (const name of readdirSync(OUT)) {
  if (files.has(name)) continue;
  if (check) {
    bad++;
    console.error(`زايد: ${name}`);
  } else rmSync(join(OUT, name));
}
console.log(`${files.size} ملف، ${(bytes / 1024).toFixed(0)} ك.ب (${((bytes * 4) / 3 / 1024).toFixed(0)} بعد base64)${check ? (bad ? `، و${bad} مختلف` : '، وكلها مطابقة') : ''}`);
if (bad) process.exit(1);
