import { balancedGenre, bestGenre, fullManager, goodManager, makeByHand, playRun, randomGenre, spendAllManager, spendManager, type LampStyle, type Manager } from '../src/engine/bots';
import { ERAS } from '../src/data/balance';
import { salesFor, wantedSales } from '../src/engine/project';
import { seedToState, type RngHolder } from '../src/engine/rng';
import { createRun, LAMPS_MAX, nextProject, settle, type Run } from '../src/engine/run';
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
function playReopening(seed: number, manager: Manager, onStop: (run: Run) => void = () => {}, lamp: LampStyle = 'none', genre = randomGenre): Run {
  let run = createRun(seed);
  const rng: RngHolder = { rngState: seedToState(seed ^ 0x5bd1e995) };
  const stop = () => {
    onStop(run);
    run = reopen(run);
  };
  for (;;) {
    stop();
    makeByHand(run, genre(run, rng, [0.8, 1.6], lamp), rng, [0.8, 1.6], lamp);
    settle(run);
    stop();
    if (run.outcome) return run;
    manager(run, rng);
    stop();
    nextProject(run);
  }
}

const saved = (run: Run) => ({ ...run, current: null });

/** جولة في كل حالة تنحفظ: اختيار، ودكّان، وفوز، وإفلاس. */
const stops: Run[] = [];
const keepStop = (r: Run) => void stops.push(JSON.parse(JSON.stringify(saved(r))));
for (const seed of [1, 2, 3, 4, 5, 6]) playReopening(seed, seed % 2 ? goodManager() : spendManager, keepStop);
// ومعهم اللمبات والأكياس
for (const seed of [7, 8, 9, 10]) playReopening(seed, seed % 2 ? fullManager : spendAllManager, keepStop, 'balanced');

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

  test('ومثلها باللمبات والأكياس والمحرك واللامع', () => {
    for (const seed of seeds.slice(0, 20)) {
      const plain = playRun(seed, balancedGenre, { manager: fullManager, lamp: 'balanced' });
      expect(plain.lamps).toBeGreaterThan(5);
      expect(playReopening(seed, fullManager, () => {}, 'balanced', balancedGenre)).toEqual(saved(plain));
    }
  });

  test('العينة فيها كل الحالات', () => {
    expect(stops.some((r) => r.phase === 'shop' && r.bags > 0 && r.settlement!.lamps > 0)).toBe(true);
    expect(stops.some((r) => r.phase === 'over' && r.lamps > 0)).toBe(true);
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

describe('محفوظ من قبل ما تنضبط أرقام 2001 (ألغاز 4/9/1/1، ومبيعات × 1.5): يكمّل وما يضيع شي', () => {
  const DEPTH = ERAS[2];
  const OLD_SALES = 1.5;
  /** أول اختيار في 2001 والألغاز مفتوحة، بغلافها القديم. */
  const oldChoice = (): Run => {
    const run = stops.find((r) => r.phase === 'choose' && r.index >= 8 && !r.covers[2].locked)!;
    const copy: Run = JSON.parse(JSON.stringify(run));
    copy.covers[2].tasks = [...Array(4).fill('code'), ...Array(9).fill('art'), 'sound', 'story'];
    return copy;
  };
  const sold = (run: Run, mult: number) => salesFor(run.shelf[run.shelf.length - 1].average, DEPTH.taskCount, mult);
  /** اللي دخل فعلاً: مرة ونص إذا كانت الألغاز هي اللامعة وقت الاختيار. */
  const paid = (base: number) => (oldChoice().wanted === 'puzzle' ? wantedSales(base) : base);

  test('في الاختيار: نفس الغلاف ومهامه على الطاولة، ومبيعاتها على المضاعف الجديد، وتوصل للنهاية', () => {
    const old = oldChoice();
    const run = reopen(old);
    expect(run).toEqual(old);
    const rng = { rngState: 5 };
    makeByHand(run, 'puzzle', rng);
    expect(run.current!.project.tasks.map((t) => t.skill).sort()).toEqual(old.covers[2].tasks.slice().sort());
    expect(settle(run).sales).toBe(paid(sold(run, DEPTH.salesMult)));
    while (!run.outcome) {
      goodManager()(run, rng);
      nextProject(run);
      makeByHand(run, randomGenre(run, rng, [0.8, 1.6]), rng);
      settle(run);
    }
    expect(run.outcome === 'bankrupt' || run.shelf.length === 12).toBe(true);
  });

  test('بعد التقييم وفي الدكّان: اللعبة اللي انباعت على المضاعف القديم تبقى برصيدها', () => {
    const run = oldChoice();
    makeByHand(run, 'puzzle', { rngState: 5 });
    const s = settle(run);
    const baseSales = sold(run, OLD_SALES);
    const sales = paid(baseSales);
    run.cash += sales - s.sales;
    run.settlement = { ...s, sales, baseSales, cashAfter: run.cash };
    expect(run.phase).toBe('shop');
    expect(reopen(run)).toEqual(saved(run));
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
          if (typeof value === 'number' && bad === -1e9 && /seed|rngState|cash/i.test(key)) continue; // رقم مسموح في مكانه
          if (value === null && Number.isNaN(bad)) continue; // تنكتب null
          node[key] = bad;
          expect([at, bad, unpackRun(JSON.stringify(root))]).toEqual([at, bad, 'broken']);
        }
        node[key] = value;
        if (typeof value === 'object' && value !== null) visit(root, value as Record<string, unknown>, at);
      }
    };
    const kinds = new Map(stops.map((r) => [`${r.outcome ?? r.phase}${r.lamps > 0 ? ' بلمبات' : ''}${r.bags > 0 ? ' وأكياس' : ''}`, r]));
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
      expect(unpackRun(JSON.stringify({ v: SAVE_VERSION, run: copy }))).toBe('broken');
    };
    const early = stops.find((r) => r.phase === 'choose' && r.index === 0)!;
    refuse(early, (r) => (r.wanted = 'rhythm')); // ما دخل إلا في 1993
    refuse(early, (r) => (r.wanted = null));
    refuse(early, (r) => (r.lamps = 1)); // الأبحاث ما فتحت
    const depth = stops.find((r) => r.phase === 'choose' && r.covers.some((c) => c.locked))!;
    refuse(depth, (r) => (r.wanted = r.covers.find((c) => c.locked)!.genre));
    const shop = stops.find((r) => r.phase === 'shop' && r.bags > 0 && r.settlement!.lamps > 0)!;
    refuse(shop, (r) => (r.bags = r.lamps - r.settlement!.lamps + 1)); // أكياس أكثر من اللمبات
    refuse(shop, (r) => (r.lamps = r.settlement!.lamps - 1));
    refuse(shop, (r) => (r.lamps = LAMPS_MAX + 1));
    refuse(shop, (r) => (r.lamps += 0.5));
    refuse(shop, (r) => (r.settlement!.lamps = 4)); // ما ينوّر إلا 3 في اللعبة
    refuse(shop, (r) => (r.settlement!.sales += 1)); // لا هي العادية ولا مرة ونص
    const choose = stops.find((r) => r.phase === 'choose' && r.lamps > 0)!;
    refuse(choose, (r) => (r.bags = 1)); // العداد يصفّر أول ما يطلع من الدكّان
    refuse(stops.find((r) => r.phase === 'over')!, (r) => (r.wanted = 'racing'));
  });

  test('جولة من 3أ (إصدار 2، بدون الحقول الجديدة): قديمة، مو خربانة', () => {
    const { wanted, lamps, bags, ...old } = stops.find((r) => r.phase === 'choose' && r.index > 3)!;
    expect([wanted !== null, lamps >= 0, bags]).toEqual([true, true, 0]);
    expect(unpackRun(JSON.stringify({ v: 2, run: old }))).toBe('outdated');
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
      (r) => (r.index += 1), // الرف أقصر من المشاريع
      (r) => r.shelf.pop(),
      (r) => (r.phase = 'over'),
      (r) => (r.phase = 'making'),
      (r) => (r.outcome = 'finished'),
      (r) => r.covers.forEach((c) => (c.locked = true)),
      (r) => r.covers[0].tasks.pop(),
    ];
    for (const spoil of broken) {
      const copy: Run = JSON.parse(JSON.stringify(shop));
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
