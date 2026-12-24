/** جهازك أنت (3ب، خطوة 2): القطع الأربع وشراها، وزيادة المبيعات، والدخل اللي يتبعها، والبوت. */
import { CONSOLE, RESEARCH, STUDIO, TAIL } from '../src/data/balance';
import { balancedGenre, fullManager, playRun, spendAllManager, timelyResearch } from '../src/engine/bots';
import { consoleSales, salesFor, wantedSales } from '../src/engine/project';
import { billOf, buyCentre, buyPart, checkPart, chooseGenre, createRun, END_MONTH, eraAt, incomeOf, monthAt, nextGame, nextPart, outlook, yearAt, type Run } from '../src/engine/run';
import { bonusText, CONSOLE_GOAL, consoleLabel, endLine, PART_GIVES, partDone, partFor, partTitle, shortText } from '../src/ui/words';
import { fromYear, plainCover, play, range, shopWhen } from './play';

/** في الدكّان من سنة معيّنة ومعه المركز وكذا قطعة. */
function owner(parts: number, cash: number, year = 1988, seed = 4): Run {
  const run = shopWhen(seed, fromYear(year), RESEARCH.PRICE);
  expect(buyCentre(run)).toBe('ok');
  Object.assign(run, { parts, cash });
  return run;
}
const copyOf = (run: Run): Run => JSON.parse(JSON.stringify(run));

describe('شراء القطع', () => {
  test('أربع بترتيب ثابت وألوان مختلفة، وأسعار الوثيقة', () => {
    expect(CONSOLE.PARTS.map((p) => [p.id, p.skill, p.price])).toEqual([
      ['chip', 'code', 250], ['screen', 'art', 500], ['speaker', 'sound', 1000], ['pad', 'story', 2500],
    ]);
    expect(CONSOLE.PARTS[3].opens).toBe(2001);
  });

  test('وحدة وحدة، وكل وحدة تنقص سعرها بس، وبعد الرابعة ما بقى شي', () => {
    const run = owner(0, 5000, 2001);
    for (const [i, part] of CONSOLE.PARTS.entries()) {
      const before = copyOf(run);
      expect(nextPart(run)).toBe(part);
      expect(buyPart(run)).toBe('ok');
      expect(run).toEqual({ ...before, parts: i + 1, cash: before.cash - part.price });
    }
    expect([nextPart(run), checkPart(run), buyPart(run), run.cash]).toEqual([null, 'done', 'done', 750]);
  });

  test('ما تنشرى: بدون مركز، أو ناقصه ألف، أو الرابعة قبل 2001، أو برا الدكّان. ولا شي يتغير', () => {
    const bare = shopWhen(4, fromYear(1988), 9000);
    const choosing = owner(0, 9000);
    nextGame(choosing);
    for (const [run, why] of [[bare, 'none'], [owner(1, 499), 'poor'], [owner(3, 9000, 1999), 'early'], [choosing, 'invalid'], [createRun(1), 'invalid']] as const) {
      const frozen = JSON.stringify(run);
      expect([checkPart(run), buyPart(run)]).toEqual([why, why]);
      expect(JSON.stringify(run)).toBe(frozen);
    }
    const exact = owner(1, 500);
    expect([buyPart(exact), exact.cash]).toEqual(['ok', 0]);
  });
});

describe('ألعابك تبيع أكثر', () => {
  test('3٪ لكل قطعة على مبيعات النزول، بعد نطة الجمهور، والدخل اللي بعدها يتبعها. والدرجات ما تتأثر', () => {
    for (const wanted of [false, true]) {
      const runs = range(0, 4).map((parts) => {
        const run = owner(parts, 900, 2001);
        nextGame(run);
        const { shelf } = run;
        const genre = plainCover(run);
        if (wanted) run.wanted = genre;
        play(run, genre);
        return { run, game: shelf.at(-1)!, bill: run.settlement! };
      });
      const [{ game: plain, bill }] = runs;
      expect(plain.sales).toBe(wanted ? wantedSales(bill.baseSales) : bill.baseSales);
      runs.forEach(({ run, game, bill: b }, parts) => {
        expect([game.average, game.hit, b.baseSales]).toEqual([plain.average, plain.hit, bill.baseSales]);
        expect([game.sales, b.sales]).toEqual(Array(2).fill(Math.round(plain.sales * (1 + 0.03 * parts))));
        const { share, months } = game.hit ? TAIL.hit : TAIL.plain;
        expect(incomeOf([game], run.month, run.month + months)).toBe(Math.round(game.sales * share));
      });
    }
  });

  test('القطعة اللي تشتريها الحين تنفع من اللعبة الجاية، والمشروع ياخذ عددها وقت ما يبدأ', () => {
    const run = owner(0, 900);
    buyPart(run);
    nextGame(run);
    chooseGenre(run, plainCover(run));
    expect(run.current!.project.parts).toBe(1);
  });

  test('الخطر وأنت شايل الكيس هو نفسه بعد الشراء: ينقص السعر، وتزيد المبيعات', () => {
    for (const seed of range(1, 30)) {
      const run = owner(seed % 3, 1100, 1990 + (seed % 12), seed);
      const { price } = nextPart(run)!;
      const frozen = JSON.stringify(run);
      const before = outlook(run, { cash: -price, parts: 1 });
      expect(JSON.stringify(run)).toBe(frozen);
      expect(buyPart(run)).toBe('ok');
      expect(outlook(run)).toEqual(before);
    }
  });

  test('«لازم تبيع»: أقل درجة تكفي تنزل مع القطع، وما تكذب', () => {
    const { taskCount, salesMult } = eraAt(monthAt(2001));
    const runs = [0, 4].map((parts) => {
      const run = owner(parts, 0, 2001);
      run.shelf.length = 0;
      return run;
    });
    let easier = 0;
    for (const cash of range(0, 60).map((k) => -10 * k)) {
      const [none, all] = runs.map((run) => outlook(run, { cash }));
      expect(all.need).toBe(none.need);
      if (none.score === null || all.score === null) continue;
      expect(all.score).toBeLessThanOrEqual(none.score);
      easier += Number(all.score < none.score);
      for (const [{ score, need }, parts] of [[none, 0], [all, 4]] as const) {
        const sells = (average: number) => consoleSales(salesFor(average, taskCount, salesMult), parts);
        expect(sells(score!)).toBeGreaterThanOrEqual(need);
        if (score! > STUDIO.SCORE_MIN) expect(sells(score! - 1 / STUDIO.CRITICS)).toBeLessThan(need);
      }
    }
    expect(easier).toBeGreaterThan(5);
  });
});

describe('البوت', () => {
  test('يشتري القطعة إذا بقى له بعدها مصاريف 11 شهر، ومن 2000 وهو في المحل يخلي سعر الدور', () => {
    let bought = 0;
    for (const seed of range(1, 40)) {
      playRun(seed, balancedGenre, {
        research: timelyResearch,
        manager: (run, rng) => {
          const had = run.parts;
          fullManager()(run, rng);
          if (run.parts === had) return;
          bought++;
          expect(run.cash).toBeGreaterThanOrEqual(RESEARCH.SPARE_MONTHS * billOf(run) + (run.hq === 1 && run.month >= monthAt(2000) ? 500 : 0));
        },
      });
    }
    expect(bought).toBeGreaterThan(100);
  });

  test('«يصرف كل شي» ياخذ كل قطعة أول ما يقدر، وnoConsole ما ياخذ ولا وحدة', () => {
    playRun(5, balancedGenre, {
      manager: (run, rng) => {
        spendAllManager(run, rng);
        expect(checkPart(run)).not.toBe('ok');
      },
    });
    expect(playRun(5, balancedGenre, { manager: fullManager({ noConsole: true }), research: timelyResearch }).parts).toBe(0);
  });
});

describe('نصوص الوثيقة بالحرف', () => {
  test('تحت الجهاز على الرف', () => {
    const label = (centre: boolean, parts: number, year: number) => consoleLabel({ centre, parts, month: monthAt(year) });
    expect([label(false, 0, 1985), label(true, 0, 1988), label(true, 1, 1990), label(true, 2, 1995), label(true, 3, 2000), label(true, 3, 2001), label(true, 4, 2002)]).toEqual([
      '0 من 4', '250 ألف', '500 ألف', '1 مليون', 'في 2001', '2.5 مليون', 'جهازك جاهز',
    ]);
    expect(yearAt(monthAt(2001))).toBe(2001);
  });

  test('الهدف، وأنت شايل الكيس، وبعد الشراء', () => {
    const [chip, screen, speaker, pad] = CONSOLE.PARTS;
    expect([CONSOLE_GOAL, partTitle(screen), PART_GIVES]).toEqual(['اجمع 4 قطع، واصنع جهازك', 'الشاشة لجهازك', 'ألعابك تبيع 3٪ أكثر']);
    const partShort = (part: typeof screen, short: number) => `${shortText(short)} ${partFor(part)}`; // السطرين مثل ما ينقرون على اللوحة
    expect([partShort(screen, 120), partShort(chip, 5), partShort(speaker, 1250), partShort(pad, 1255), partShort(pad, 90)]).toEqual([
      'ناقصك 120 ألف للشاشة', 'ناقصك 5 ألف للمعالج', 'ناقصك 1.25 مليون للسماعة', 'ناقصك 1.26 مليون ليد التحكم', 'ناقصك 90 ألف ليد التحكم',
    ]);
    expect([1, 2, 3, 4].map(partDone)).toEqual(['ركّبت المعالج! 1 من 4', 'ركّبت الشاشة! 2 من 4', 'ركّبت السماعة! 3 من 4', 'جهازك جاهز!']);
    expect([1, 2, 4].map((n) => bonusText(n).replace(/[‎‏]/g, ''))).toEqual(['+3٪ جهازك', '+6٪ جهازك', '+12٪ جهازك']);
    expect(consoleSales(200, 2)).toBe(212);
  });
});

test('لافتة النهاية تجاوب عن الهدف: صنعت جهازك، أو كم باقي', () => {
  const at = (parts: number) => endLine({ month: END_MONTH, parts });
  expect([4, 3, 2, 1, 0].map(at)).toEqual([
    'وصلت 2008، وصنعت جهازك',
    'وصلت 2008، وباقي قطعة على جهازك',
    'وصلت 2008، وباقي قطعتين على جهازك',
    'وصلت 2008، وباقي 3 قطع على جهازك',
    'وصلت 2008، وباقي 4 قطع على جهازك',
  ]);
});
