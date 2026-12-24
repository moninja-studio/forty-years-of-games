/** اللي يعرضه الفنان من المحرك: الخطر قبل القرار، وكلام الحساب والنهاية. */
import { ERAS, HQS, RESEARCH, RUN, SIZES, STUDIO } from '../src/data/balance';
import { playProject, randomPolicy, smartPolicy } from '../src/engine/bots';
import { advance, salesFor, step, wantedSales } from '../src/engine/project';
import { nextFloat, pick } from '../src/engine/rng';
import {
  billOf, buyCentre, checkSize, chooseGenre, costAt, createRun, emptyDesks, eraAt, expand, hire, incomeOf, monthAt, nextGame, outlook, salaryOf, sendToCentre, settle, sizeOf, train, yearAt, type GameSize, type Run,
} from '../src/engine/run';
import { endLine, needText, recordText, verdictText } from '../src/ui/words';
import { afterGames, openOf, plainCover, range, shelfGame, shopWhen } from './play';

const [PIXEL, MUSIC] = ERAS;

/** دكّان في هذي السنة بفريق البداية وبدون ألعاب تبيع، والرصيد cash. */
function shopIn(year: number, cash: number, seed = 4): Run {
  const run = shopWhen(seed, afterGames(1), cash);
  const month = Math.max(monthAt(year), 40);
  return { ...run, month, shelf: run.shelf.map((g) => ({ ...g, released: 11, hit: false })) };
}
/** مصاريف لعبة كاملة بالمهلة. */
const fullPay = (run: Run, size: GameSize = 'normal') => Math.round(sizeOf(eraAt(run.month), size).months * billOf(run));

/** كل نهاية ممكنة للعبة بهذا الحجم في هذي السنة: كل متوسط نقاد، بغلاف عادي ولامع، ومعها التكلفة إذا ما ضربت. */
function endings(year: number, size: GameSize) {
  const era = eraAt(monthAt(year));
  return range(STUDIO.CRITICS * STUDIO.SCORE_MIN, STUDIO.CRITICS * STUDIO.SCORE_MAX).map((sum) => {
    const average = sum / STUDIO.CRITICS;
    const plain = salesFor(average, sizeOf(era, size).taskCount, era.salesMult, SIZES[size].hitMult);
    return { plain, glow: wantedSales(plain), cost: average >= STUDIO.HIT_AVERAGE ? 0 : costAt(year, size) };
  });
}

describe('وش لازم اللعبة الجاية تسوي عشان ما يفلس الاستوديو', () => {
  const PAY = fullPay(shopIn(1988, 0));

  test('الرصيد يغطي مصاريف المهلة كاملة = ما فيه خطر، ولا كلمة', () => {
    const look = outlook(shopIn(1988, PAY));
    expect(look).toMatchObject({ cash: PAY, bill: 3 * RUN.SALARY_PER_STAR, need: 0, risk: 'none' });
    expect(needText(look)).toBeNull();
  });

  test('ناقص أقل من مبيعات أسوأ لعبة = برضو ما فيه خطر', () => {
    const worst = salesFor(STUDIO.SCORE_MIN, PIXEL.taskCount, PIXEL.salesMult);
    expect(outlook(shopIn(1988, PAY - worst))).toMatchObject({ need: worst, risk: 'none' });
    expect(outlook(shopIn(1988, PAY - worst - 1)).risk).toBe('sell');
  });

  test('الدرجات بالترتيب: يبيع، ثم خطر، ثم ضربة، ثم اللامع بس، ثم ما تكفي ضربة', () => {
    const at = (need: number) => outlook(shopIn(1988, 0), { cash: PAY - need });
    expect(needText(at(40))).toBe('لازم تبيع 40 ألف');
    expect(at(40).risk).toBe('sell');
    expect(at(salesFor(RUN.RISKY_SCORE, 10, 1)).risk).toBe('sell');
    expect(at(salesFor(RUN.RISKY_SCORE, 10, 1) + 1).risk).toBe('risky');
    expect(at(salesFor(23 / 3, 10, 1)).risk).toBe('risky'); // 7.7: آخر درجة بدون ختم
    const pastRisky = salesFor(23 / 3, 10, 1) + 1;
    expect(at(pastRisky).risk).toBe('hit');
    expect(needText(at(pastRisky))).toBe(`لازم تبيع ${pastRisky} ألف`); // مو «لازم ضربة»: لامعة بدون ضربة ممكن تكفي
    expect(needText(at(218))).toBe('لازم تبيع 218 ألف');
    expect(needText(at(240))).toBe('لازم تبيع 320 ألف'); // ولا فاشلة توصلها: الرقم أقل ضربة
    const best = salesFor(STUDIO.SCORE_MAX, 10, 1);
    expect(at(best).risk).toBe('hit');
    expect(at(best + 1)).toMatchObject({ risk: 'wanted', score: null });
    expect(needText(at(best + 1))).toBe('ما يكفي إلا اللامع');
    expect(at(wantedSales(best)).risk).toBe('wanted');
    expect(at(wantedSales(best) + 1)).toMatchObject({ risk: 'short', score: null });
    expect(needText(at(wantedSales(best) + 1))).toBe('ما تكفي ضربة');
  });

  test('يحسب على حجم اللعبة وسنتها: من 1991 التكلفة على اللي ما ضربت بس، والكبيرة بمهامها ومهلتها وكيسها', () => {
    const short = 120;
    for (const [year, size] of [[1990, 'normal'], [1991, 'normal'], [1991, 'big'], [2004, 'normal'], [2004, 'big']] as const) {
      const empty = shopIn(year, 0);
      const look = outlook(empty, { cash: fullPay(empty, size) - short }, size);
      const first = endings(year, size).findIndex((e) => e.plain - e.cost >= short);
      expect([year, size, look.score]).toEqual([year, size, (STUDIO.CRITICS * STUDIO.SCORE_MIN + first) / STUDIO.CRITICS]);
    }
    expect(outlook(shopIn(1990, 0), { cash: fullPay(shopIn(1990, 0)) - short })).toMatchObject({ need: 120, score: 6 });
    expect(outlook(shopIn(1993, 0), { cash: fullPay(shopIn(1993, 0)) - short })).toMatchObject({ need: 200, score: 8, risk: 'hit' }); // 120 + 80 لو فشلت
    // وفي الاختيار (اللعبة صارت الحالية) نفس الجواب
    const run = shopIn(1991, 60);
    const before = [outlook(run), outlook(run, {}, 'big')];
    nextGame(run);
    expect([outlook(run), outlook(run, {}, 'big')]).toEqual(before);
  });

  test('الفرصة الأخيرة: ما فيه رقم، تضرب أو تفلس', () => {
    const run: Run = { ...shopIn(1995, 5000), chance: 'now' };
    expect(outlook(run)).toMatchObject({ risk: 'last', score: STUDIO.HIT_AVERAGE });
    expect(needText(outlook(run))).toBe('تضرب أو تفلس');
  });

  test('المعيار 13: على كل شهر من المهلة. كل نهاية تبيع «لازم تبيع س» تعيش، وكل وحدة تحتها ما تعيش، وبدون تحذير ولا إفلاس. عادية وكبيرة', () => {
    const texts = new Set<string>();
    let tested = 0;
    const rng = { rngState: 77 };
    for (const year of [1986, 1990, 1991, 2000, 2001, 2006]) {
      for (let k = 0; k < 40; k++) {
        const now = monthAt(year) + (k % 12);
        const base = shopIn(year, 0);
        // ألعاب تبيع في وسطها: دخل يطيح في نص المهلة، وشهور متأخرة أغلى من بدري والعكس
        const shelf = [30, 20, 9, 3, 1].slice(0, k % 4).map((ago, i) => shelfGame('racing', Math.max(1, now - ago), { hit: (k + i) % 2 === 0, sales: 60 + Math.floor(nextFloat(rng) * 700) }));
        const run: Run = { ...base, month: now, shelf, cash: Math.floor(nextFloat(rng) * 90) };
        for (const size of year < SIZES.OPENS ? (['normal'] as const) : (['normal', 'big'] as const)) {
          const { months } = sizeOf(eraAt(now), size);
          const look = outlook(run, {}, size);
          texts.add(needText(look)?.replace(/\d+/, '#') ?? 'null');
          /** يعيش في كل نهاية ممكنة: بعد شهر، شهرين ... لين المهلة. */
          const survives = (sales: number, cost: number) => range(1, months).every((m) => run.cash + incomeOf(shelf, now, now + m) + sales - cost - Math.round(m * billOf(run)) >= 0);
          if (look.risk !== 'none') tested++;
          for (const { plain, glow, cost } of endings(yearAt(now), size)) {
            for (const sales of [plain, glow]) {
              const says = look.risk === 'none' || sales >= look.need;
              if (says !== survives(sales, cost)) throw new Error(`${size} شهر ${now}: لازم ${look.need}، باعت ${sales}، والتكلفة ${cost}`);
            }
          }
        }
      }
    }
    expect(tested).toBeGreaterThan(60);
    expect(texts.size).toBeGreaterThan(1);
  });

  test('والمحرك نفسه يقول نفس الشي: نوقف اللعبة على كل شهر، ونبيع س ثم س−1', () => {
    for (const month of range(1, PIXEL.months)) {
      for (const [less, dead] of [[0, false], [1, true]] as const) {
        const run = shopIn(1988, 0);
        run.month = 36;
        run.shelf = [shelfGame('puzzle', 30, { hit: true, sales: 300 })];
        run.wanted = 'racing';
        run.chance = 'used'; // والفرصة راحت: تحت الصفر = إفلاس
        const pay = Math.round(month * billOf(run)) - incomeOf(run.shelf, 36, 36 + month);
        nextGame(run);
        run.cash = 0;
        chooseGenre(run, 'racing');
        const p = run.current!.project;
        while (p.tick < month * 40 - 1) step(p);
        if (month < PIXEL.months) p.tasks.forEach((t) => (t.status = 'done'));
        step(p);
        expect(p.over).toBe(true);
        p.review!.sales = p.review!.baseSales = pay - less;
        settle(run);
        expect([month, run.outcome === 'bankrupt', run.cash]).toEqual([month, dead, 0 - less]);
      }
    }
  });

  test('المعاينة = اللي يصير فعلاً بعد التوسعة والمركز والتوظيف والتدريب، وما تغيّر الجولة', () => {
    const run = shopWhen(4, afterGames(3), 700);
    run.month = Math.max(run.month, monthAt(1987));
    const frozen = JSON.stringify(run);
    const bigger = HQS[1];
    const afterExpand = outlook(run, { cash: -bigger.price, bill: bigger.rent });
    const afterCentre = outlook(run, { cash: -RESEARCH.PRICE });
    expect(JSON.stringify(run)).toBe(frozen);
    const copy: Run = JSON.parse(frozen);
    expect(buyCentre(copy)).toBe('ok');
    expect(outlook(copy)).toEqual(afterCentre);
    expand(run);
    expect(outlook(run)).toEqual(afterExpand);
    const [c] = run.candidates;
    const afterHire = outlook(run, { bill: salaryOf(c) });
    hire(run, c.id, 3);
    expect(outlook(run)).toEqual(afterHire);
    const afterTrain = outlook(run, { cash: -RUN.TRAIN_COST });
    train(run, 0);
    expect(outlook(run)).toEqual(afterTrain);
  });

  test('ما يكذب أبداً: كل ناقص ممكن مع كل متوسط نقاد ممكن، لامع أو عادي، في العصور الثلاثة، عادية وكبيرة', () => {
    const texts = new Set<string>();
    for (const [year, size] of [[1988, 'normal'], [1991, 'normal'], [1991, 'big'], [2001, 'normal'], [2001, 'big'], [2020, 'big']] as const) {
      const run = shopIn(year, 0);
      const bill = fullPay(run, size);
      const cases = endings(year, size);
      for (let need = -30; need <= 2100; need++) {
        const look = outlook(run, { cash: bill - need }, size);
        const text = needText(look);
        const word = text?.replace(/[\d.]+/, '#') ?? null;
        texts.add(String(word?.replace('مليون', 'ألف') ?? null));
        if (word === 'ما يكفي إلا اللامع') {
          // ولا غلاف عادي يعيش بأي درجة، واللامع يعيش بأعلى درجة على الأقل
          expect([cases.some((e) => e.plain - e.cost >= need), cases.some((e) => e.glow - e.cost >= need)]).toEqual([false, true]);
          continue;
        }
        for (const { plain, glow, cost } of cases) {
          for (const sales of [plain, glow]) {
            const says = word === null || (word !== 'ما تكفي ضربة' && sales >= look.need);
            const lives = look.cash + sales - cost - bill >= 0;
            if (says !== lives) throw new Error(`${year} ${size}، ناقص ${need}، مبيعات ${sales}: «${text}» والحقيقة ${lives ? 'يعيش' : 'يفلس'}`);
          }
        }
      }
    }
    expect([...texts].sort()).toEqual(['null', 'لازم تبيع # ألف', 'ما يكفي إلا اللامع', 'ما تكفي ضربة'].sort());
  });

  test('التحذير قبل كل لعبة يصدق بعدها: 600 جولة، بحجم وتوظيف وتدريب وتوسعة ومركز وناس تنرسل له عشوائي، لين يفلس. والإرسال ما يغيّر التحذير', () => {
    const seen: Record<string, number> = {};
    let broke = 0;
    let sent = 0;
    let covered = 0;
    for (let seed = 1; seed <= 600; seed++) {
      const run = createRun(seed);
      const rng = { rngState: seed * 7 };
      for (;;) {
        const size: GameSize = checkSize(run, 'big') === 'ok' && nextFloat(rng) < 0.4 ? 'big' : 'normal';
        const look = outlook(run, {}, size);
        const text = needText(look);
        const genre = pick(rng, openOf(run));
        // نص اللاعبين شاطرين، والباقي يوزّعون عشوائي أو يوقفون في النص
        expect(chooseGenre(run, genre, size)).toBe('ok');
        const p = run.current!.project;
        if (seed % 2) playProject(p, smartPolicy, rng, () => 24, 24);
        else {
          playProject(p, seed % 4 ? randomPolicy : () => null, rng, () => 24, 24);
        }
        const { hit, sales } = p.review!;
        const { months } = sizeOf(eraAt(run.month), size);
        const { bank, ...s } = settle(run);
        const alive = run.outcome === null && bank === 0;
        seen[look.risk] = (seen[look.risk] ?? 0) + 1;
        if (look.risk === 'none') expect(alive).toBe(true);
        else if (look.risk === 'last') expect([run.outcome, run.chance]).toEqual([hit ? null : 'bankrupt', 'used']);
        else {
          // اللي يخلّص بدري يدفع أقل: التحذير على أسوأ شهر في المهلة، فاللي باع قده ما يفلس أبداً
          if (sales >= look.need) expect(alive).toBe(true);
          else if (s.months === months && look.need === Math.round(months * look.bill) - s.income - look.cash + s.cost) expect(alive).toBe(false);
          else covered++;
          if (text !== 'ما يكفي إلا اللامع' && text !== 'ما تكفي ضربة') expect(text).toBe(`لازم تبيع ${look.need} ألف`);
        }
        if (run.outcome) {
          broke++;
          break;
        }
        if (yearAt(run.month) >= 2015) break;
        if (seed % 3 === 0) run.cash = 3000; // ثلث الجولات يكبر فريقها ثم يفضى صندوقها: بدونها الناقص الكبير نادر
        if (nextFloat(rng) < 0.7) expand(run);
        for (const c of run.candidates.slice()) if (nextFloat(rng) < 0.7) hire(run, c.id, pick(rng, emptyDesks(run)));
        for (const m of run.team) if (nextFloat(rng) < 0.5) train(run, m.id);
        if (nextFloat(rng) < 0.5) buyCentre(run);
        if (seed % 3 === 0) Object.assign(run, { cash: 0, chance: 'ready' }); // والبنك يرجع له كل مرة، عشان يوصل السنين الغالية
        const shop = outlook(run);
        if (nextFloat(rng) < 0.4 && sendToCentre(run, pick(rng, run.team).id) === 'ok') sent++;
        nextGame(run);
        expect(outlook(run)).toEqual(shop); // اللي على الزر في الدكّان = اللي في الاختيار
      }
    }
    expect(broke).toBeGreaterThan(50);
    expect([sent > 100, covered > 0]).toEqual([true, true]);
    for (const risk of ['none', 'sell', 'risky', 'hit', 'last']) expect(seen[risk]).toBeGreaterThan(30);
    expect(seen.wanted).toBeGreaterThan(0); // نادرة. و«ما تكفي ضربة» صارت أندر (لازم ولا اللامع يكفي)، وكل حالاتها في الاختبار اللي فوق
  });

  test('أقل مبيعات يقولها صادقة: بها يعيش بالضبط، وبأقل منها بألف ينزل تحت الصفر ويتدخل البنك', () => {
    // أسوأ لعبة تبيع 20 بالضبط: رصيد يخلي الناقص 20 يعيش، و21 يفلس
    for (const [need, chance] of [[20, 'ready'], [21, 'now']] as const) {
      const run = shopIn(1988, PAY - need);
      run.wanted = 'racing';
      nextGame(run);
      expect(outlook(run)).toMatchObject({ need, bill: billOf(run) });
      chooseGenre(run, plainCover(run));
      advance(run.current!.project, run.current!.project.totalTicks);
      settle(run);
      expect([run.chance, run.cash, run.settlement!.bank]).toEqual([chance, 0, need - 20]);
    }
  });
});

describe('كلام الحساب والنهاية', () => {
  const none = { unfinished: 0, offSkill: 0 };

  test('سطر النتيجة: ربّحتك، أو خسّرتك ومعها السبب بالعدد', () => {
    expect(verdictText({ net: 260, cause: null }, none)).toBe('ربّحتك 260 ألف مع اللي بيجيك');
    expect(verdictText({ net: 12, cause: 'critics' }, none)).toBe('ربّحتك 12 ألف، ما ضربت: النقاد ما اتفقوا عليها'); // ربّحت بدون ضربة: يعرف وش كان ناقصه
    expect(verdictText({ net: -90, cause: 'late' }, { unfinished: 3, offSkill: 1 })).toBe('خسّرتك 90 ألف: ما لحقت 3 مهام');
    expect(verdictText({ net: -90, cause: 'offSkill' }, { unfinished: 0, offSkill: 2 })).toBe('خسّرتك 90 ألف: مهمتين من غير أهلها');
    expect(verdictText({ net: -90, cause: 'critics' }, none)).toBe('خسّرتك 90 ألف: النقاد ما اتفقوا عليها');
  });

  test('النهاية: الضربات والجهاز، والرقم', () => {
    const shelf = (hits: number) => range(1, 5).map((i) => shelfGame('racing', i * 10, { hit: i <= hits }));
    const device = { console: true, year: 2003, released: 220, average: 9, hit: true, sales: 900 } as const;
    expect([0, 1, 2, 3].map((n) => endLine({ shelf: shelf(n), device: null, parts: n }))).toEqual([
      'ولا ضربة، وباقي 4 قطع على جهازك', 'ضربة، وباقي 3 قطع على جهازك', 'ضربتين، وباقي قطعتين على جهازك', '3 ضربات، وباقي قطعة على جهازك',
    ]);
    expect(endLine({ shelf: shelf(3), device: null, parts: 4 })).toBe('3 ضربات، وجهازك ينتظر تصنعه');
    expect(endLine({ shelf: shelf(3), device, parts: 4 })).toBe('4 ضربات، وصنعت جهازك'); // ضربة الجهاز معهم
    expect([recordText(25, 0), recordText(25, 24), recordText(25, 25), recordText(8, 25)]).toEqual(['رقم جديد!', 'رقم جديد!', 'أحسن رقم لك 25 سنة', 'أحسن رقم لك 25 سنة']);
  });
});
