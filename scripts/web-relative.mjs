// يجهّز dist-web/ للنشر بعد `expo export`: ثلاث ملفات بس (index.html و game.js و favicon.ico).
//
// - الحزمة تطلع باسم game.js جنب index.html: الاستضافة ترفض أي مسار يبدأ بـ«_» (مثل _expo/).
// - كل الروابط نسبية، فالمجلد يشتغل من أي مسار (مثلاً مجلد فرعي في استضافة ثابتة).
// - الخطوط تندمج داخل الحزمة كـ data: بدل ملفات: الصفحة ممكن تنعرض في إطار معزول (sandbox)
//   أصله «null»، وهناك طلب ملف الخط يحتاج ترويسة CORS من الخادم، ولو ما كانت موجودة ينحجب الخط.
//
// لو تغيّر شي في ناتج Expo (حزمتين، أو ملف جديد تحتاجه اللعبة) يوقف بخطأ، بدل ما يطلّع نسخة ناقصة.
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const KEEP = ['index.html', 'game.js', 'favicon.ico'];
const FONT_MIME = { ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2' };

const dir = process.argv[2] ?? 'dist-web';
const fail = (why) => {
  console.error(`web-relative: ${why}`);
  process.exit(1);
};

const page = join(dir, 'index.html');
const html = readFileSync(page, 'utf8');
const bundles = [...html.matchAll(/<script\b[^>]*\bsrc="\/([^"]+\.js)"/g)].map((m) => m[1]);
if (bundles.length !== 1) fail(`توقعت حزمة JS وحدة في index.html، ولقيت ${bundles.length}`);

let fonts = 0;
const js = readFileSync(join(dir, bundles[0]), 'utf8').replace(/(["'])\/assets\/([^"']+\.(ttf|otf|woff2?))\1/g, (_, q, rel, ext) => {
  fonts++;
  return `${q}data:${FONT_MIME[ext]};base64,${readFileSync(join(dir, 'assets', rel)).toString('base64')}${q}`;
});
const orphan = js.match(/["']\/(?:assets|_expo)\/[^"']+["']/);
if (orphan) fail(`الحزمة تطلب ملف ما ينشر: ${orphan[0]}`);

writeFileSync(join(dir, 'game.js'), js);
writeFileSync(page, html.replace(`"/${bundles[0]}"`, '"./game.js"').replace(/(src|href)="\/(?!\/)/g, '$1="./'));
for (const name of readdirSync(dir)) if (!KEEP.includes(name)) rmSync(join(dir, name), { recursive: true });
for (const name of KEEP) if (!readdirSync(dir).includes(name)) fail(`ناقص ${name}`);

console.log(`${dir}: جاهز للنشر (${KEEP.join('، ')})، و${fonts} خط داخل الحزمة`);
