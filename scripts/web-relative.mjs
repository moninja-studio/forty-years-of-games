// يخلي روابط index.html نسبية (./_expo بدل /_expo) عشان المجلد يشتغل من أي مسار،
// مثلاً لو انرفع داخل مجلد فرعي في استضافة ثابتة.
// والخطوط تندمج داخل حزمة JS كـ data: بدل ملفات: الصفحة ممكن تنعرض في إطار معزول (sandbox)
// أصله «null»، وهناك طلب ملف الخط يحتاج ترويسة CORS من الخادم، ولو ما كانت موجودة ينحجب الخط
// ويطلع خط النظام بداله. data: ما تحتاج طلب أصلاً، فتشتغل من أي مسار وفي أي إطار.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] ?? 'dist-web';
const file = join(dir, 'index.html');
const html = readFileSync(file, 'utf8');
const out = html.replace(/(src|href)="\/(?!\/)/g, '$1="./');
writeFileSync(file, out);
console.log(`${file}: روابط نسبية`);

const FONT_MIME = { ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2' };

const jsDir = join(dir, '_expo', 'static', 'js', 'web');
for (const name of readdirSync(jsDir)) {
  if (!name.endsWith('.js')) continue;
  const path = join(jsDir, name);
  const js = readFileSync(path, 'utf8');
  let fonts = 0;
  const fixed = js
    // خط: «/assets/...ttf» ← data:font/ttf;base64,...
    .replace(/(["'])\/assets\/([^"']+\.(ttf|otf|woff2?))\1/g, (whole, q, rel, ext) => {
      const fontFile = join(dir, 'assets', rel);
      if (!existsSync(fontFile)) return `${q}./assets/${rel}${q}`;
      fonts++;
      return `${q}data:${FONT_MIME[ext]};base64,${readFileSync(fontFile).toString('base64')}${q}`;
    })
    // أي ملف ثاني: رابط نسبي
    .replace(/(["'])\/assets\//g, '$1./assets/');
  if (fixed !== js) {
    writeFileSync(path, fixed);
    console.log(`${path}: ${fonts} خط مدمج، وباقي الملفات روابط نسبية`);
  }
}
