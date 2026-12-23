import {
  alwaysResearch, balancedGenre, bestGenre, fullManager, goodManager, makeByHand, playProject, playRun, randomGenre, spendAllManager, spendManager, studioPolicy, type GenrePolicy, type Manager, type Researcher,
} from '../src/engine/bots';
import { step } from '../src/engine/project';
import { randInt, seedToState, type RngHolder } from '../src/engine/rng';
import { checkResearch, createRun, eraAt, LAMPS_MAX, monthAt, nextGame, settle, settleResearch, startResearch, yearAt, type Run } from '../src/engine/run';
import { packRun, SAVE_VERSION, unpackRun } from '../src/engine/save';
import { RUN_KEY, runStore, type Storage } from '../src/ui/keep';

const seeds = Array.from({ length: 40 }, (_, i) => i + 1);

/** يحفظ ويسترجع مثل اللي يقفل الصفحة: ما يبقى إلا النص. */
function reopen(run: Run): Run {
  const loaded = unpackRun(packRun(run));
  if (typeof loaded === 'string') throw new Error(`المحفوظ ${loaded}: ${packRun(run)}`);
  return loaded.run;
}

/** نفس playRun، بس الجولة تنقفل وتنفتح في كل وقفة: الاختيار، وبعد الحساب، وبعد أفعال الدكّان. */
function playReopening(seed: number, manager: Manager, { genre = randomGenre, research }: { genre?: GenrePolicy; research?: Researcher } = {}, onStop: (run: Run) => void = () => {}): Run {
  let run = createRun(seed);
  const rng: RngHolder = { rngState: seedToState(seed ^ 0x5bd1e995) };
  const stop = () => {
    onStop(run);
    run = reopen(run);
  };
  for (;;) {
    stop();
    if (run.phase === 'choose') {
      makeByHand(run, genre(run, rng, [0.8, 1.6]), rng, [0.8, 1.6]);
      settle(run);
    } else {
      // قفل وسط البحث: يرجع لدكّانه، ويبدأ نفس المشروع من جديد
      const text = packRun(run);
      startResearch(run);
      for (let i = 0; i < 90; i++) step(run.lab!);
      expect(() => packRun(run)).toThrow();
      run = (unpackRun(text) as { run: Run }).run;
      startResearch(run);
      playProject(run.lab!, studioPolicy, rng, () => randInt(rng, 16, 32), 24);
      settleResearch(run);
    }
    stop();
    if (run.outcome) return run;
    manager(run, rng);
    stop();
    if (!(checkResearch(run) === 'ok' && research?.(run))) nextGame(run);
  }
}

const saved = (run: Run) => ({ ...run, current: null, lab: null });

/** جولة في كل حالة تنحفظ: اختيار، ودكّان، وفوز، وإفلاس. */
const stops: Run[] = [];
const keepStop = (r: Run) => void stops.push(JSON.parse(JSON.stringify(saved(r))));
for (const seed of [1, 2, 3, 4, 5, 6]) playReopening(seed, seed % 2 ? goodManager() : spendManager, {}, keepStop);
// ومعهم المركز والأبحاث
for (const seed of [7, 8, 9, 10]) playReopening(seed, seed % 2 ? fullManager() : spendAllManager, { research: alwaysResearch }, keepStop);

describe('الحفظ والاسترجاع', () => {
  test.each<[string, Manager]>([
    ['يدير زين', goodManager()],
    ['يصرف كل شي', spendManager],
    ['ما يكبّر', () => {}],
  ])('«%s»: جولة تنقفل وتنفتح في كل وقفة تطابق جولة بدون حفظ بالحرف', (_name, manager) => {
    for (const seed of seeds) {
      const plain = playRun(seed, randomGenre, { manager });
      expect(playReopening(seed, manager)).toEqual(saved(plain));
    }
  });

  test('ومثلها بالمركز والأبحاث والمحرك واللامع، ويقفل وسط كل مشروع أبحاث بعد', () => {
    for (const seed of seeds.slice(0, 20)) {
      const plain = playRun(seed, balancedGenre, { manager: fullManager(), research: alwaysResearch });
      expect(plain.lamps).toBeGreaterThan(5);
      expect(playReopening(seed, fullManager(), { genre: balancedGenre, research: alwaysResearch })).toEqual(saved(plain));
    }
  });

  test('العينة فيها كل الحالات', () => {
    expect(stops.some((r) => r.phase === 'shop' && r.settlement!.research && r.settlement!.lamps > 0)).toBe(true);
    expect(stops.some((r) => r.phase === 'shop' && r.centre && r.lamps === 0)).toBe(true);
    expect(stops.some((r) => r.phase === 'over' && r.lamps > 0)).toBe(true);
    expect(new Set(stops.map((r) => r.parts))).toEqual(new Set([0, 1, 2, 3, 4]));
    expect(new Set(stops.map((r) => r.outcome ?? r.phase))).toEqual(new Set(['choose', 'shop', 'finished', 'bankrupt']));
  });

  test('اللي قفل وسط المشروع يرجع لاختياره بنفس الأغلفة، ونفس الاختيار يعطي نفس اللعبة', () => {
    const run = createRun(9);
    const text = packRun(run);
    const rng = () => ({ rngState: 77 });
    makeByHand(run, bestGenre(run, rng(), [1, 2]), rng());
    expect(() => packRun(run)).toThrow(); // الشغّال ما ينحفظ
    const again = (unpackRun(text) as { run: Run }).run;
    makeByHand(again, bestGenre(again, rng(), [1, 2]), rng());
    settle(run);
    settle(again);
    expect(again).toEqual(run);
  });
});

describe('محفوظ ما ينقرا = جولة جديدة بدون عطل', () => {
  const text = packRun(stops[stops.length - 2]);

  test('ما فيه محفوظ', () => {
    for (const none of [null, undefined, '']) expect(unpackRun(none)).toBe('none');
  });

  test('إصدار ثاني', () => {
    for (const v of [SAVE_VERSION - 1, SAVE_VERSION + 1]) expect(unpackRun(JSON.stringify({ ...JSON.parse(text), v }))).toBe('outdated');
  });

  test('مقطوع من أي حرف', () => {
    for (let n = 1; n < text.length; n++) expect(unpackRun(text.slice(0, n))).toBe('broken');
  });

  test('كلام مو لنا', () => {
    for (const junk of ['null', '[]', '5', '"x"', '{}', '{"v":"1"}', `{"v":${SAVE_VERSION}}`, `{"v":${SAVE_VERSION},"run":null}`, `{"v":${SAVE_VERSION},"run":[]}`, '<html>'])
      expect(unpackRun(junk)).toBe('broken');
  });

  test('كل حقل ناقص أو نوعه غلط ينرفض، في كل حالة وعلى كل عمق', () => {
    /** يمر على كل حقل، ويحذفه أو يبدله، ويرجعه. */
    const visit = (root: unknown, node: Record<string, unknown>, path: string) => {
      for (const key of Object.keys(node)) {
        const value = node[key];
        const at = `${path}.${key}`;
        for (const bad of [undefined, {}, 'zz', -1e9, NaN]) {
          if (typeof value === 'string' && bad === 'zz' && key === 'name') continue; // اسم غير، بس اسم
          if (typeof value === 'number' && bad === -1e9 && /seed|rngState|cash/i.test(key) && !/Before/.test(key)) continue; // رقم مسموح في مكانه
          if (value === null && Number.isNaN(bad)) continue; // تنكتب null
          node[key] = bad;
          expect([at, bad, unpackRun(JSON.stringify(root))]).toEqual([at, bad, 'broken']);
        }
        node[key] = value;
        if (typeof value === 'object' && value !== null) visit(root, value as Record<string, unknown>, at);
      }
    };
    const kinds = new Map(stops.map((r) => [`${r.outcome ?? r.phase}${r.lamps > 0 ? ' بلمبات' : ''}${r.settlement?.research ? ' بعد أبحاث' : ''}`, r]));
    expect(kinds.size).toBeGreaterThan(6);
    for (const run of kinds.values()) {
      const root = JSON.parse(packRun(run));
      visit(root, root.run, '');
      expect(unpackRun(JSON.stringify(root))).toEqual({ run });
    }
  });

  test('الحقول الجديدة: قيمة ما توصلها الجولة تنرفض', () => {
    const refuse = (run: Run, spoil: (r: Run) => void) => {
      const copy: Run = JSON.parse(JSON.stringify(run));
      expect(unpackRun(JSON.stringify({ v: SAVE_VERSION, run: copy }))).toEqual({ run });
      spoil(copy);
      expect([String(spoil), unpackRun(JSON.stringify({ v: SAVE_VERSION, run: copy }))]).toEqual([String(spoil), 'broken']);
    };
    const early = stops.find((r) => r.phase === 'choose' && r.month === 0)!;
    refuse(early, (r) => (r.wanted = 'rhythm')); // ما دخل إلا في 1991
    refuse(early, (r) => (r.wanted = null));
    refuse(early, (r) => (r.centre = true)); // المركز ما فتح
    refuse(early, (r) => (r.lamps = 1));
    refuse(early, (r) => (r.month = 1)); // ما خلصت ولا شغلة، والتاريخ مشى
    refuse(early, (r) => (r.jobs = 1.5));
    const depth = stops.find((r) => r.phase === 'choose' && r.covers.some((c) => c.locked))!;
    refuse(depth, (r) => (r.wanted = r.covers.find((c) => c.locked)!.genre));
    const lab = stops.find((r) => r.phase === 'shop' && r.settlement!.research && r.settlement!.lamps > 0)!;
    refuse(lab, (r) => (r.centre = false)); // أبحاث بدون مركز
    refuse(lab, (r) => (r.lamps = r.settlement!.lamps - 1));
    refuse(lab, (r) => (r.lamps = LAMPS_MAX + 1));
    refuse(lab, (r) => (r.lamps += 0.5));
    refuse(lab, (r) => (r.lamps = 10 * (r.jobs - r.shelf.length) + 1)); // أكثر من اللي تعطيه مشاريعه
    refuse(lab, (r) => (r.jobs = r.shelf.length)); // لمبات بدون ولا مشروع
    refuse(lab, (r) => (r.settlement!.lamps = 11));
    refuse(lab, (r) => (r.settlement!.sales = 40)); // الأبحاث ما تبيع
    refuse(lab, (r) => (r.settlement!.research = false));
    const shop = stops.find((r) => r.phase === 'shop' && !r.settlement!.research)!;
    refuse(shop, (r) => (r.settlement!.sales += 1)); // لا هي العادية ولا مرة ونص
    refuse(shop, (r) => (r.settlement!.lamps = 1)); // اللعبة ما تعطي لمبات
    refuse(shop, (r) => (r.settlement!.months = r.month + 1));
    refuse(shop, (r) => (r.month += 1)); // آخر لعبة نزلت اليوم
    refuse(shop, (r) => (r.month = monthAt(2008)));
    refuse(shop, (r) => (r.shelf.at(-1)!.sales += 1));
    refuse(shop, (r) => (r.shelf.at(-1)!.year += 2));
    const many = stops.find((r) => r.phase === 'shop' && r.shelf.length > 4)!;
    refuse(many, (r) => ([r.shelf[1], r.shelf[2]] = [r.shelf[2], r.shelf[1]])); // الرف بترتيب نزوله
    refuse(many, (r) => (r.shelf[1].released = r.shelf[0].released)); // لعبتين بنفس الشهر
    refuse(stops.find((r) => r.phase === 'over')!, (r) => (r.wanted = 'racing'));
    refuse(early, (r) => (r.parts = 1)); // قطعة بدون مركز
    const owner = stops.find((r) => r.phase === 'shop' && !r.settlement!.research && r.parts === 1 && r.month < monthAt(2001))!;
    refuse(owner, (r) => (r.parts = 4)); // الرابعة قبل 2001
    refuse(owner, (r) => (r.parts = 5));
    refuse(owner, (r) => (r.parts = 0.5));
    refuse(owner, (r) => (r.settlement!.sales = r.shelf.at(-1)!.sales = Math.round(r.settlement!.baseSales * 1.1))); // زيادة قطعتين ومعه وحدة
  });

  test('كل لعبة محفوظة أخذت من شهر لين مهلة عصرها، والتاريخ يطابق سنتها', () => {
    for (const run of stops) {
      let before = 0;
      for (const g of run.shelf) {
        expect(g.released).toBeGreaterThan(before);
        expect(g.released - monthAt(g.year)).toBeLessThanOrEqual(11 + eraAt(monthAt(g.year)).months);
        expect(yearAt(g.released - 1)).toBeGreaterThanOrEqual(g.year);
        before = g.released;
      }
    }
  });

  test('جولة من قبل الساعة (إصدار 3): قديمة، مو خربانة', () => {
    const { month, jobs, centre, ...old } = stops.find((r) => r.phase === 'choose' && r.month > 60)!;
    expect([month > 60, jobs > 0, typeof centre]).toEqual([true, true, 'boolean']);
    expect(unpackRun(JSON.stringify({ v: 3, run: { ...old, index: 4, bags: 0 } }))).toBe('outdated');
    expect(unpackRun(JSON.stringify({ v: SAVE_VERSION, run: old }))).toBe('broken');
  });

  test('حالة ما توصلها الجولة تنرفض', () => {
    const shop = stops.find((r) => r.phase === 'shop' && r.team.length > 3)!;
    const broken: ((r: Run) => void)[] = [
      (r) => (r.team[1].desk = r.team[0].desk), // اثنين على مكتب
      (r) => (r.team[1].desk = 99),
      (r) => (r.team[1].id = 7),
      (r) => r.team.forEach((m) => (m.training = true)), // ما بقى أحد يشتغل
      (r) => (r.hq = 9),
      (r) => (r.jobs = r.shelf.length - 1), // الرف أطول من الشغلات
      (r) => r.shelf.pop(),
      (r) => (r.phase = 'over'),
      (r) => (r.phase = 'making'),
      (r) => (r.phase = 'research'),
      (r) => (r.outcome = 'finished'),
      (r) => (r.phase = 'choose'), // بدون أغلفة
    ];
    for (const spoil of broken) {
      const copy: Run = JSON.parse(JSON.stringify(shop));
      spoil(copy);
      expect(unpackRun(JSON.stringify({ v: SAVE_VERSION, run: copy }))).toBe('broken');
    }
    const choose = stops.find((r) => r.phase === 'choose' && r.month > 100)!;
    for (const spoil of [(r: Run) => r.covers.forEach((c) => (c.locked = true)), (r: Run) => r.covers[0].tasks.pop(), (r: Run) => r.covers.pop(), (r: Run) => (r.month = 0)]) {
      const copy: Run = JSON.parse(JSON.stringify(choose));
      spoil(copy);
      expect(unpackRun(JSON.stringify({ v: SAVE_VERSION, run: copy }))).toBe('broken');
    }
  });
});

describe('التخزين', () => {
  const memory = (): Storage & { data: Map<string, string> } => {
    const data = new Map<string, string>();
    return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
  };
  const boom = () => {
    throw new Error('ممنوع');
  };

  test('يحفظ ويرجع نفس الجولة، والنهاية مثلها', () => {
    const store = runStore(memory);
    expect(store.load()).toBe('none');
    const box = memory();
    const kept = runStore(() => box);
    for (const run of stops) {
      expect(kept.save(run)).toBe(true);
      expect(kept.load()).toEqual({ run });
    }
  });

  test.each<[string, () => Storage | null | undefined]>([
    ['مو موجود', () => undefined],
    ['فاضي', () => null],
    ['يرمي خطأ من أول ما نطلبه', boom],
    ['يرمي خطأ في كل نداء', () => ({ getItem: boom, setItem: boom })],
    ['مليان: يقرا وما يكتب', () => ({ getItem: () => null, setItem: boom })],
    ['يقبل بدون خطأ وما يحفظ', () => ({ getItem: () => null, setItem: () => {} })],
  ])('%s: ما ينكسر شي، ونعرف إنه ما انحفظ', (_name, storage) => {
    const store = runStore(storage);
    expect(store.load()).toBe('none');
    expect(store.save(createRun(1))).toBe(false);
  });

  test('المحفوظ خربان في التخزين', () => {
    const box = memory();
    box.setItem(RUN_KEY, packRun(createRun(1)).slice(0, 50));
    expect(runStore(() => box).load()).toBe('broken');
  });
});
