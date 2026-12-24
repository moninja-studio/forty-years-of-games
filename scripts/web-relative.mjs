// يجهّز dist-web/ للنشر بعد `expo export`: أربع ملفات بس (index.html و game.js و favicon.ico وفيديو الانترو intro.mp4).
//
// - الحزمة تطلع باسم game.js جنب index.html: الاستضافة ترفض أي مسار يبدأ بـ«_» (مثل _expo/).
// - كل الروابط نسبية، فالمجلد يشتغل من أي مسار (مثلاً مجلد فرعي في استضافة ثابتة).
// - الخطوط والأصوات وفيديو الانترو تندمج داخل الحزمة كـ data: بدل ملفات: الصفحة ممكن تنعرض في إطار معزول (sandbox)
//   أصله «null»، وهناك طلب ملف الخط يحتاج ترويسة CORS من الخادم، ولو ما كانت موجودة ينحجب الخط.
//
// - intro.mp4 يبقى جنب الصفحة كمان: احتياط لو المتصفح رفض يشغّل الفيديو من الذاكرة (IntroVideo.web.tsx).
//
// لو تغيّر شي في ناتج Expo (حزمتين، أو ملف جديد تحتاجه اللعبة) يوقف بخطأ، بدل ما يطلّع نسخة ناقصة.
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const KEEP = ['index.html', 'game.js', 'favicon.ico', 'intro.mp4'];
const MIME = { ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2', mp3: 'audio/mpeg', wav: 'audio/wav', mp4: 'video/mp4', jpg: 'image/jpeg' };

const dir = process.argv[2] ?? 'dist-web';
const fail = (why) => {
  console.error(`web-relative: ${why}`);
  process.exit(1);
};

const page = join(dir, 'index.html');
const html = readFileSync(page, 'utf8');
const bundles = [...html.matchAll(/<script\b[^>]*\bsrc="\/([^"]+\.js)"/g)].map((m) => m[1]);
if (bundles.length !== 1) fail(`توقعت حزمة JS وحدة في index.html، ولقيت ${bundles.length}`);

const packed = { font: 0, audio: 0, video: 0, image: 0 };
const asset = new RegExp(`(["'])/assets/([^"']+\\.(${Object.keys(MIME).join('|')}))\\1`, 'g');
const js = readFileSync(join(dir, bundles[0]), 'utf8').replace(asset, (_, q, rel, ext) => {
  packed[MIME[ext].split('/')[0]]++;
  return `${q}data:${MIME[ext]};base64,${readFileSync(join(dir, 'assets', rel)).toString('base64')}${q}`;
});
const orphan = js.match(/["']\/(?:assets|_expo)\/[^"']+["']/);
if (orphan) fail(`الحزمة تطلب ملف ما ينشر: ${orphan[0]}`);

writeFileSync(join(dir, 'game.js'), js);
writeFileSync(page, html.replace(`"/${bundles[0]}"`, '"./game.js"').replace(/(src|href)="\/(?!\/)/g, '$1="./'));
for (const name of readdirSync(dir)) if (!KEEP.includes(name)) rmSync(join(dir, name), { recursive: true });
for (const name of KEEP) if (!readdirSync(dir).includes(name)) fail(`ناقص ${name}`);

console.log(`${dir}: جاهز للنشر (${KEEP.join('، ')})، و${packed.font} خط و${packed.audio} صوت و${packed.video} فيديو و${packed.image} صورة داخل الحزمة`);
