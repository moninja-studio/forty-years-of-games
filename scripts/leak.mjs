/**
 * فحص تسريب الذاكرة على نسخة الويب: يلعب جولات كاملة ورا بعض بدون إعادة تحميل، ويقيس بعد كل لعبة. ويرسل موظف للمركز كل ما يقدر.
 *   npm run web:build && npm run web:serve
 *   node scripts/leak.mjs http://localhost:8080/ [عدد الجولات = 3]
 * يحتاج Playwright مركّب على الجهاز (مو من حزم المشروع). يطلع بخطأ (1) إذا فيه تسريب.
 *
 * مهم: ما نستخدم waitForSelector ولا page.$ ولا locator.elementHandle هنا. كل وحدة ترجّع مقبض يمسك
 * عنصرها، والعنصر يمسك شاشته كلها بعد ما تنشال، فيطلع «تسريب» من أداة القياس مو من اللعبة (QA.md، ص-5).
 */
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const [url = 'http://localhost:8080/', count = '3'] = process.argv.slice(2);
const rounds = Number(count);
/** عناصر منفصلة مسموحة، وزيادة المستمعين والذاكرة من أول جولة لآخر جولة. */
const MAX_DETACHED = 50;
const MAX_LISTENERS = 5;
const MAX_HEAP_MB = 1.5;
/** معيار 3أ رقم 9: عناصر الصفحة بعد آخر جولة ما تزيد عن أول جولة بأكثر من 5٪. */
const MAX_ATTACHED_GROWTH = 0.05;

const require = createRequire(`${execSync('npm root -g').toString().trim()}/`);
const { chromium } = require('playwright');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ar' });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const cdp = await context.newCDPSession(page);

/** يرجّع قيمة مو مقبض. */
const ev = (fn, ...args) => page.evaluate(fn, ...args);
const has = (id) => ev((i) => !!document.querySelector(`[data-testid="${i}"]`), id);
const wait = async (...ids) => {
  for (const t = Date.now(); Date.now() - t < 60000; await sleep(50)) for (const id of ids) if (await has(id)) return id;
  throw new Error(`ما طلع: ${ids}`);
};
const gone = async (id) => {
  for (const t = Date.now(); await has(id); await sleep(50)) if (Date.now() - t > 60000) throw new Error(`ما راح: ${id}`);
};
const spot = (selector) =>
  ev((s) => {
    const r = document.querySelector(s)?.getBoundingClientRect();
    return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
  }, selector);
const touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ ...p, id: 1 }] : [] });
const drag = async (from, to) => {
  if (!from || !to) return;
  await touch('touchStart', from);
  await sleep(25);
  for (let i = 1; i <= 5; i++) {
    await touch('touchMove', { x: from.x + ((to.x - from.x) * i) / 5, y: from.y + ((to.y - from.y) * i) / 5 });
    await sleep(12);
  }
  await touch('touchEnd');
};
const tap = async (selector) => {
  const p = await spot(selector);
  if (!p) throw new Error(`ما فيه: ${selector}`);
  await touch('touchStart', p);
  await sleep(40);
  await touch('touchEnd');
};
const id = (name) => `[data-testid="${name}"]`;
/** يوصل لحالة الجولة من داخل React: رصيد يكفي، وsoon يقدّم الوقت لقرب نهاية الشغلة (عشان الفحص ما يطول). */
const boost = (soon = false) =>
  ev((near) => {
    const el = document.querySelector('[data-testid="choose"],[data-testid="shop"],[data-testid="review"],[data-testid^="desk-"]');
    let f = el[Object.keys(el).find((k) => k.startsWith('__reactFiber$'))];
    for (; f; f = f.return)
      for (let h = f.memoizedState; h && typeof h === 'object' && 'next' in h; h = h.next) {
        const r = h.memoizedState;
        if (!r || typeof r !== 'object' || !('rngState' in r && 'covers' in r)) continue;
        r.cash = 3000;
        if (r.phase === 'making' && r.month >= 276) r.chance = 'now'; // الجولة ما تنتهي إلا بالإفلاس: من 2008 أول لعبة ما تضرب تقفلها
        const p = r.current?.project;
        if (near) p.tick = p.totalTicks - 30;
        return;
      }
    throw new Error('ما لقينا حالة الجولة');
  }, soon);

/** سحبات على الموظفين والمحرك، ثم يقدّم الوقت. */
async function work() {
  await sleep(1000);
  for (let k = 0; k < 4; k++) {
    await drag(await spot(id(`task-${k}`)), await spot(id(`desk-${k % 3}`))); // آخر وحدة على موظف مشغول: ترجع مكانها
    await sleep(150);
  }
  if (await has('engine')) await drag(await spot(id('task-5')), await spot(id('engine')));
  await sleep(300);
  await boost(true);
}

async function measure(at) {
  for (let i = 0; i < 4; i++) {
    await cdp.send('HeapProfiler.collectGarbage');
    await sleep(60);
  }
  const { nodes, jsEventListeners } = await cdp.send('Memory.getDOMCounters');
  const { usedSize } = await cdp.send('Runtime.getHeapUsage');
  const attached = await ev(() => {
    const walk = document.createTreeWalker(document, NodeFilter.SHOW_ALL);
    let n = 1;
    while (walk.nextNode()) n++;
    return n;
  });
  const row = { at, attached, detached: nodes - attached, listeners: jsEventListeners, heapMB: +(usedSize / 1048576).toFixed(2) };
  console.log(JSON.stringify(row));
  return row;
}

await page.goto(url);
// الانترو فيديو: يهبط وينام، ولمسة تشغّله، والثانية تتخطاه. الاختيار تحته، فما نلمس شي لين يختفي
await wait('intro');
await sleep(2000);
await tap(id('intro'));
await sleep(500);
await tap(id('intro'));
await gone('intro');
await wait('choose');
await sleep(800);
const all = [await measure('البداية')];
const ends = [];
for (let r = 1; r <= rounds; r++) {
  for (let i = 1; ; i++) {
    await sleep(700);
    await tap('[data-testid^="cover-"]:not([aria-disabled="true"])');
    await wait('task-0');
    await work();
    await wait('review');
    await sleep(300);
    for (const c of [0, 1, 2]) {
      await tap(id(`critic-${c}`));
      await sleep(330);
    }
    await wait('next');
    await sleep(700);
    await tap(id('next'));
    if ((await wait('shop', 'bankrupt')) !== 'shop') break;
    await sleep(2000);
    await boost();
    if (await has('expand')) {
      await tap(id('expand'));
      await sleep(1800);
    }
    if (await has('candidate-0')) await drag(await spot(id('candidate-0')), await spot('[data-testid^="empty-desk-"]'));
    else if (i % 3 !== 0) await drag(await spot(id('shop-desk-1')), await spot(id('training')));
    await sleep(400);
    if (await has('bag')) {
      await drag(await spot(id('bag')), await spot(id('training')));
      await sleep(3200);
    }
    if (await has('lamps')) {
      const half = await ev(() => {
        const r = document.querySelector('[data-testid="training"]').getBoundingClientRect();
        return { x: r.left + r.width / 4, y: r.top + r.height / 2 };
      });
      await drag(await spot('[data-testid^="shop-desk-"]'), half); // الدورة يمين، والمركز يسار
      await sleep(400);
    }
    await tap(id('next-project'));
    await wait('choose');
    await sleep(800);
    all.push(await measure(`جولة ${r}، بعد لعبة ${i}`));
  }
  await sleep(3000);
  await tap(id('new-run'));
  await wait('choose');
  await sleep(1500);
  ends.push(await measure(`بعد الجولة ${r}`));
}
await browser.close();

const [first, last] = [ends[0], ends[ends.length - 1]];
const bad = [
  ...[...all, ...ends].filter((m) => m.detached > MAX_DETACHED).map((m) => `${m.at}: ${m.detached} عنصر منفصل`),
  last.attached > first.attached * (1 + MAX_ATTACHED_GROWTH) && `عناصر الصفحة زادت من ${first.attached} إلى ${last.attached}`,
  last.listeners - first.listeners > MAX_LISTENERS && `المستمعين زادوا ${last.listeners - first.listeners}`,
  last.heapMB - first.heapMB > MAX_HEAP_MB && `الذاكرة زادت ${(last.heapMB - first.heapMB).toFixed(2)} م.ب`,
  ...errors.map((e) => `كونسول: ${e}`),
].filter(Boolean);
console.log(bad.length ? `تسريب:\n${bad.join('\n')}` : 'ما فيه تسريب');
process.exit(bad.length ? 1 : 0);
