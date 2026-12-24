// صفحة وحدة تسمع منها كل صوت لحاله، بدون لعب: ملف HTML فيه كل الأصوات داخله، ينفتح بدون نت.
//   node scripts/sounds-page.mjs [المسار = sounds.html في مجلد الجهاز المؤقت]
// تقرأ assets/sounds/ والجداول المولّدة، فأي صوت جديد يدخلها لحاله.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EFFECTS } from './sounds/effects.mjs';
import { BACKING_BARS, PAD, loopSeconds } from './sounds/music.mjs';
import { BARS, BEAT, TUNE, TUNE_2001 } from './sounds/notes.mjs';

const OUT = process.argv[2] ?? join(tmpdir(), 'sounds.html');
const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'sounds');

/** أسماء الأحداث بالعربي. الجديد أول، والباقي بترتيب ملفه. */
const NAMES = {
  bagOn: 'الكيس قعد على اللعبة (كبيرة)', bagBack: 'الكيس رجع مكانه', bagWon: 'ضربت: الكيس رجع لك', bagLost: 'فشلت: الكيس راح', lost: 'لوحة «خسّرتك»',
  lastChance: '«آخر فرصة»: الأنوار تنطفي ودقتين قلب', saved: '«نجوت!»: الأنوار ترجع', deskFree: 'خلص الانتظار: فضى مكتب',
  part: 'قطعة تركب على جهازك (الأولى، الثانية، الثالثة)', ready: '«جهازك جاهز!»', dock: 'الجهاز يرجع للرف', centre: 'شراء مركز الأبحاث', send: 'موظف راح للمركز', home: 'رجع من المركز',
  lamp: 'اللمبات توصل المحرك', engine: 'ترس المحرك (تحت نوتة اللحن)', level: 'المحرك كبر',
  intro: 'انترو الاستوديو: «MoNinja? Studio.»',
  tv: 'تلفزيون ناقد 2001', floor: '«الدور لك!»: جرس المصعد', 'era-2001': 'لافتة 2001: علبة القرص وصفحة القصة وأول اللحن', tally: 'عد الضربات فوق الثمان',
  pick: 'مسك', match: 'إفلات صحيح', off: 'إفلات مقبول', reject: 'رفض', land: 'المهمة ركبت', tick: 'آخر الوقت', timeup: 'خلص الوقت', done: 'خلصت كلها',
  pour: 'تختار لعبة', flip: 'ورقة ناقد', sales: 'عداد المبيعات', pay: 'راتب', hit: 'ضربة!', plain: 'مو ضربة', broke: 'الرصيد تحت الصفر',
  shelve: 'الغلاف على الرف', year: 'السنة تمشي', train: 'راح للدورة', graduate: 'رجع بنجمة', hire: 'توظيف', risk: 'خطر الإفلاس', walls: 'التوسعة', sign: '«المحل لك!»',
  era: 'لافتة عصر الموسيقى (1991)', 'win-success': '«رقم جديد!»', shutter: 'إفلاس: الشبّاك',
};
const STAGE_OVER = ['bagOn', 'bagBack', 'lost', 'bagWon', 'bagLost', 'lastChance', 'saved', 'deskFree'];
const STAGE_3B = ['ready', 'part', 'dock', 'centre', 'send', 'home', 'lamp', 'engine', 'level'];
const STAGE_3A = ['tv', 'floor', 'era-2001', 'tally'];
const files = {};
for (const f of readdirSync(DIR)) if (/\.(mp3|wav)$/.test(f)) files[f.replace(/\.\w+$/, '')] = `data:audio/${f.endsWith('mp3') ? 'mpeg' : 'wav'};base64,${readFileSync(join(DIR, f)).toString('base64')}`;
const events = {};
for (const e of EFFECTS) (events[e.event] ??= []).push(e.name);
for (const e of Object.keys(events)) if (!NAMES[e]) throw new Error(`سمّ الصوت «${e}» في NAMES`);

const button = (label, act) => `<button data-act='${JSON.stringify(act)}'>${label}</button>`;
const row = (e) => `<li><span>${NAMES[e]}</span><div>${events[e].map((f, i) => button(events[e].length > 1 ? i + 1 : 'شغّل', { play: [[f, 0]] })).join('')}</div></li>`;
const loop = (label, name, bars) => `<li><span>${label}</span><div>${button('شغّل', { loop: name, seconds: loopSeconds(bars) })}</div></li>`;
/** قروش الرواتب على لحظات coinArrival في ReviewScreen.tsx. */
const salaries = (n, from) => Array.from({ length: n }, (_, i) => [`pay-${(i % 2) + 1}`, +(from + 0.8 * (0.3 + (i / (n - 1)) * 0.67)).toFixed(3)]);
/** اليد تعزف اللحن: إفلات كل 1.1 ثانية تقريباً، بدون ما يمشي على الضربة. */
const hand = (tune, from = 1) => tune.map((n, i) => [`match-${n + 1}`, from + i * 1.13]);
const scene = (label, act) => `<li><span>${label}</span><div>${button('شغّل', act)}</div></li>`;

const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>أصوات أربعين سنة ألعاب</title>
<style>
body{margin:0 auto;max-width:640px;padding:16px;background:#E0EDE6;color:#12352B;font:17px/1.6 system-ui,sans-serif}
h1{font-size:24px;margin:8px 0}h2{font-size:19px;margin:28px 0 8px}p{margin:4px 0}
ul{list-style:none;margin:0;padding:0}li{display:flex;gap:12px;align-items:center;justify-content:space-between;background:#fff;border:2px solid #12352B;border-radius:10px;padding:8px 12px;margin:8px 0}
li div{display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end}
button{min-width:48px;min-height:48px;padding:0 14px;border:2px solid #12352B;border-radius:10px;background:#1B7A57;color:#fff;font:inherit}
#stop{position:sticky;top:8px;width:100%;background:#12352B}
</style>
<h1>أصوات «أربعين سنة ألعاب»</h1><p>ارفع صوت الجوال. الأحسن تسمع مرة من السماعة ومرة من سماعات الأذن.</p><button id="stop">وقّف الكل</button>
<h2>جديد «إلين ما أفلس»</h2><ul>${STAGE_OVER.map(row).join('')}
${scene('كبيرة فشلت: الكيس يروح، والرواتب، ثم «خسّرتك»', { play: [['bagLost', 0], ...salaries(5, 0.2), ['lost', 1]] })}
${scene('كبيرة ضربت: الختم، والكيس يرجع، والرواتب', { play: [['hit', 0], ['bagWon', 0.23], ...salaries(5, 0.43)] })}
${scene('خسارة تفلّس: «خسّرتك» ثم نغمة الإفلاس', { play: [['lost', 0], ['broke', 0.45]] })}
${scene('ليل الفرصة الأخيرة: الغلاف يوصل الرف، واللافتة تنزل', { play: [['shelve', 0], ['lastChance', 0.03]] })}
${scene('ضربة في الفرصة الأخيرة، ثم «نجوت!»', { play: [['hit', 0], ['pay-1', 0.7], ['pay-2', 0.95], ['pay-1', 1.2], ['saved', 1.23]] })}
${scene('عشر خسارات ورا بعض: يزعج؟', { play: Array.from({ length: 10 }, (_, i) => ['lost', i * 1.5]) })}
${scene('عشرين انتظار ورا بعض فوق موسيقى الصناعة: يزعج؟', { loop: 'music-backing-2001', seconds: loopSeconds(BACKING_BARS), play: Array.from({ length: 20 }, (_, i) => [`deskFree-${(i % 2) + 1}`, 1 + i * 0.9]) })}
</ul>
<h2>جديد المرحلة 3ب</h2><ul>${STAGE_3B.map(row).join('')}
${scene('القطع الأربع ورا بعض، والجهاز يكتمل ويرجع', { play: [['part-1', 0], ['part-2', 1.2], ['part-3', 2.4], ['ready', 3.6], ['dock', 6.98]] })}
${scene('الموظف رجع بأربع لمبات، والمحرك كبر', { play: [['home', 0], ['lamp-1', 0.5], ['lamp-2', 0.63], ['lamp-3', 0.76], ['lamp-4', 0.89], ['level', 1.26]] })}
${scene('مهمة على المحرك: الترس مع نوتة اللحن', { play: [['engine', 0], ['match-3', 0], ['engine', 1.2], ['match-2', 1.2]] })}
</ul>
<h2>جديد المرحلة 3أ</h2><ul>${STAGE_3A.map(row).join('')}</ul>
<h2>مثل ما تنسمع في اللعبة</h2><ul>
${scene('من 1999 إلى 2001 (أغنية 1993، ثم اللافتة، ثم أغنية 2001)', { enter: true })}
${scene('ثلاثة نقاد 2001', { play: [['tv-1', 0], ['tv-2', 0.6], ['tv-1', 1.2]] })}
${scene('شراء الدور', { play: [['walls', 0], ['floor', 0.49]] })}
${scene('12 ضربة في النهاية', { play: Array.from({ length: 12 }, (_, i) => [i < 8 ? `match-${i + 1}` : `tally-${i - 7}`, i * 0.17]) })}
${scene('1985: يدك تعزف لحن الدكّان', { play: hand(TUNE, 0) })}
${scene('صناعة 1993: يدك فوق الطبلة', { loop: 'music-backing', seconds: loopSeconds(BACKING_BARS), play: hand(TUNE) })}
${scene('صناعة 2001: يدك فوق الطبلة', { loop: 'music-backing-2001', seconds: loopSeconds(BACKING_BARS), play: hand(TUNE_2001) })}
</ul>
<h2>الموسيقى</h2><ul>${loop('1993 كاملة', 'music-full', BARS)}${loop('1993 وقت الصناعة', 'music-backing', BACKING_BARS)}${loop('2001 كاملة', 'music-full-2001', BARS)}${loop('2001 وقت الصناعة', 'music-backing-2001', BACKING_BARS)}</ul>
<h2>كل المؤثرات</h2><ul>${Object.keys(events).filter((e) => ![...STAGE_3A, ...STAGE_3B, ...STAGE_OVER].includes(e)).map(row).join('')}</ul>
<script>
const FILES=${JSON.stringify(files)},LEVEL=0.8;let ctx,live=[];const cache={};
const get=async n=>cache[n]??=await ctx.decodeAudioData(Uint8Array.from(atob(FILES[n].split(',')[1]),c=>c.charCodeAt(0)).buffer);
const stop=()=>{live.forEach(s=>{try{s.stop()}catch{}});live=[]};
async function play(n,at,{seconds,end}={}){const b=await get(n),s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;s.connect(g).connect(ctx.destination);
if(seconds){g.gain.value=LEVEL;s.loop=true;s.loopStart=${PAD};s.loopEnd=${PAD}+seconds;s.start(at,${PAD})}else s.start(at);if(end){g.gain.setTargetAtTime(0,end,0.08);s.stop(end+0.5)}live.push(s)}
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;stop();if(b.id==='stop')return;ctx??=new AudioContext();await ctx.resume();const a=JSON.parse(b.dataset.act);
const names=[...(a.play??[]).map(p=>p[0]),...(a.loop?[a.loop]:[]),...(a.enter?['music-full','era-2001','music-full-2001']:[])];await Promise.all(names.map(get));const t=ctx.currentTime+0.05;
if(a.loop)play(a.loop,t,{seconds:a.seconds});for(const [n,at] of a.play??[])play(n,t+at);
if(a.enter){play('music-full',t,{seconds:${loopSeconds(BARS)},end:t+6});play('era-2001',t+6);play('music-full-2001',t+6+${BEAT * 5},{seconds:${loopSeconds(BARS)}})}});
</script></html>`;
writeFileSync(OUT, html);
console.log(`${OUT}: ${Object.keys(files).length} صوت، ${(html.length / 1024).toFixed(0)} ك.ب`);
