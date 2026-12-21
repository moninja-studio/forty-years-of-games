// يخلي روابط index.html نسبية (./_expo بدل /_expo) عشان المجلد يشتغل من أي مسار،
// مثلاً لو انرفع داخل مجلد فرعي في استضافة ثابتة.
// ونفس الشي لملفات الخطوط داخل حزمة JS (/assets/ ← ./assets/): بدونها الخط يرجع 404
// إذا انفتحت اللعبة من مجلد فرعي، ويطلع خط النظام بداله.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] ?? 'dist-web';
const file = join(dir, 'index.html');
const html = readFileSync(file, 'utf8');
const out = html.replace(/(src|href)="\/(?!\/)/g, '$1="./');
writeFileSync(file, out);
console.log(`${file}: روابط نسبية`);

const jsDir = join(dir, '_expo', 'static', 'js', 'web');
for (const name of readdirSync(jsDir)) {
  if (!name.endsWith('.js')) continue;
  const path = join(jsDir, name);
  const js = readFileSync(path, 'utf8');
  const fixed = js.replace(/(["'])\/assets\//g, '$1./assets/');
  if (fixed !== js) {
    writeFileSync(path, fixed);
    console.log(`${path}: روابط الملفات (الخطوط) نسبية`);
  }
}
