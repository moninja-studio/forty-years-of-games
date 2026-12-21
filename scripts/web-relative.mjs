// يخلي روابط index.html نسبية (./_expo بدل /_expo) عشان المجلد يشتغل من أي مسار،
// مثلاً لو انرفع داخل مجلد فرعي في استضافة ثابتة.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] ?? 'dist-web';
const file = join(dir, 'index.html');
const html = readFileSync(file, 'utf8');
const out = html.replace(/(src|href)="\/(?!\/)/g, '$1="./');
writeFileSync(file, out);
console.log(`${file}: روابط نسبية`);
