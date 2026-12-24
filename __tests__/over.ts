/**
 * معايير خطوة 3 «إلين ما أفلس» (GDD، البند 10)، كل واحد على بذرتين منفصلتين وكل مجموعة في ملفها عشان تمشي بالتوازي.
 * `test.failing` = معيار ما ينوصل بأرقام خيار «أ» اللي اعتمده المدير، برقمه على البذرتين (الجدول في GDD، البند 14). لو تحقق، الاختبار يطيح ويقول شيل العلامة.
 */
import {
  alwaysBig, alwaysNormal, balancedGenre, balancedSize, eyeGenre, eyeSize, fullManager, GIVE_UP, learnerHand, playRun, spendAllManager, timelyResearch,
  type GenrePolicy, type RunOptions, type SizePolicy,
} from '../src/engine/bots';
import { consoleSales, salesFor } from '../src/engine/project';
import { billOf, costAt, eraAt, incomeOf, productsOf, sizeOf, verdictOf, yearAt, type GameSize, type MissCause, type Product, type Run } from '../src/engine/run';

interface Shot {
  year: number;
  hit: boolean;
  cause: MissCause | null;
  console: boolean;
}
interface Life {
  bankrupt: boolean;
  /** سنة إفلاسه، أو GIVE_UP إذا ما أفلس. */
  year: number;
  minutes: number;
  shots: Shot[];
  /** ضربات خسّرت: لازم صفر. */
  losingHits: number;
  device: boolean;
  /** قبل كل لعبة كبيرة من 2001: هل فاشلة وحدة تنزّله تحت الصفر؟ وثلاث ورا بعض؟ */
  one: boolean[];
  three: boolean[];
}

/** يفشل بمتوسط 6 والمهلة كاملة كذا مرة ورا بعض (كبيرة ما دام الكيس معه): هل ينزل تحت الصفر؟ */
function misses(run: Run): boolean[] {
  let { cash, month } = run;
  const products: Product[] = [...productsOf(run)];
  return [1, 2, 3].map(() => {
    const size: GameSize = cash >= costAt(yearAt(month), 'big') ? 'big' : 'normal';
    const era = eraAt(month);
    const { taskCount, months } = sizeOf(era, size);
    const sales = consoleSales(salesFor(6, taskCount, era.salesMult), run.parts);
    cash += incomeOf(products, month, month + months) + sales - Math.round(months * billOf(run)) - costAt(yearAt(month), size);
    month += months;
    products.push({ hit: false, sales, released: month });
    return cash < 0;
  });
}

/** ثواني خارج الطاولة لكل شغلة (اختيار ونقاد ودكّان): GDD تحسب طول الجولة بها. */
const TALK_SECONDS = 20.5;

function live(seed: number, genre: GenrePolicy, size: SizePolicy, options: RunOptions): Life {
  const life: Life = { bankrupt: false, year: GIVE_UP, minutes: 0, shots: [], losingHits: 0, device: false, one: [], three: [] };
  const run = playRun(seed, genre, {
    manager: fullManager(), research: timelyResearch, ...options,
    size: (r, cover, rng, hand) => {
      const chosen = size(r, cover, rng, hand);
      if (chosen === 'big' && yearAt(r.month) >= 2001) {
        const down = misses(r);
        life.one.push(down[0]);
        life.three.push(down.includes(true));
      }
      return chosen;
    },
    onSettle: (r) => {
      const { net, cause } = verdictOf(r.current!, r.settlement!);
      const { hit } = r.current!.project.review!;
      life.shots.push({ year: yearAt(r.month - r.settlement!.months), hit, cause, console: r.current!.genre === null });
      if (hit && net < 0) life.losingHits++;
    },
  });
  return { ...life, bankrupt: run.outcome === 'bankrupt', year: yearAt(run.month), minutes: (run.month * 2 + run.jobs * TALK_SECONDS) / 60, device: run.device !== null };
}

const median = (xs: number[]) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const share = (xs: readonly boolean[]) => xs.filter(Boolean).length / xs.length;
const yearOf = (lives: Life[]) => median(lives.map((l) => l.year));
const brokeBefore = (lives: Life[], year: number) => share(lives.map((l) => l.bankrupt && l.year < year));

type Player = [name: string, genre: GenrePolicy, size: SizePolicy, options: RunOptions];
const team = (hand: RunOptions['hand'], genre: GenrePolicy, size: SizePolicy): Player[] => [
  ['يلعب كامل', genre, size, { hand }],
  ['دايم كبيرة', genre, alwaysBig, { hand }],
  ['دايم عادية', genre, alwaysNormal, { hand }],
  ['يبقى في المحل', genre, size, { hand, manager: fullManager({ maxHq: 1 }) }],
  ['ما يكبّر', genre, size, { hand, manager: () => {}, research: undefined }],
];
const play = (players: Player[], seeds: number[]) => new Map(players.map(([name, genre, size, options]) => [name, seeds.map((s) => live(s, genre, size, options))]));

/** 3 و4 و11: على كل اللاعبين في المجموعة. */
function checkAll(lives: Map<string, Life[]>, careful: readonly string[]): void {
  test('3: الكل يفلس قبل 2040 في 95٪ أو أكثر، بكل يد وسياسة', () => {
    for (const l of lives.values()) expect(brokeBefore(l, 2040)).toBeGreaterThanOrEqual(0.95);
  });
  test('4: البداية آمنة، «يلعب كامل» يفلس قبل 1995 في 5٪ أو أقل', () => {
    for (const name of careful) expect(brokeBefore(lives.get(name)!, 1995)).toBeLessThanOrEqual(0.05);
  });
  test('11: الضربة ما تخسّر أبداً، بكل الأيدي والسياسات', () => {
    for (const [name, l] of lives) {
      expect([name, l.reduce((n, x) => n + x.losingHits, 0)]).toEqual([name, 0]);
      expect(l.flatMap((x) => x.shots).filter((s) => s.hit).length).toBeGreaterThan(l.length);
    }
  });
}

/** 6 و10: الحجم قرار، والتكبير يطوّل العمر. */
function checkChoices(lives: Map<string, Life[]>, byEye = false): void {
  const year = (name: string) => yearOf(lives.get(name)!);
  test(`6: ${byEye ? '«مثل المدير»' : '«يوازن»'} يصمد أطول من «دايم كبيرة»`, () => {
    expect(year('يلعب كامل')).toBeGreaterThan(year('دايم كبيرة'));
  });
  // اللي يختار الحجم بالعين: 2020 مقابل 2021، و2021 مقابل 2021. و«يوازن» (يجرّب قبل ما يختار) أطول بـ2 إلى 3 سنين
  (byEye ? test.failing : test)(`6: ${byEye ? '«مثل المدير» (نفس السنة أو أقل بسنة)' : '«يوازن»'} يصمد أطول من «دايم عادية»`, () => {
    expect(year('يلعب كامل')).toBeGreaterThan(year('دايم عادية'));
  });
  test('10: «يلعب كامل» يصمد أطول من «يبقى في المحل» و«ما يكبّر»', () => {
    expect(year('يلعب كامل')).toBeGreaterThan(Math.max(year('يبقى في المحل'), year('ما يكبّر')));
  });
}

/** oneYearLate = البذور الثانية: وسيط إفلاسه 2021، بعد الحد بسنة. */
export function checkOverBoss(label: string, seeds: number[], oneYearLate = false): void {
  describe(`إلين ما أفلس، «مثل المدير»: ${label}`, () => {
    const lives = play(team(learnerHand, eyeGenre, eyeSize), seeds);
    const boss = lives.get('يلعب كامل')!;
    const games = boss.flatMap((l) => l.shots).filter((s) => !s.console);
    const missed = games.filter((s) => s.cause !== null);

    test('1: ضرباته من 1993 لين يفلس 60 إلى 70٪', () => {
      const rate = share(games.filter((s) => s.year >= 1993).map((s) => s.hit));
      expect(rate).toBeGreaterThanOrEqual(0.6);
      expect(rate).toBeLessThanOrEqual(0.7);
    });
    (oneYearLate ? test.failing : test)(`2: وسيط سنة الإفلاس 2010 إلى 2020${oneYearLate ? ' (طلع 2021)' : ''}`, () => {
      expect(yearOf(boss)).toBeGreaterThanOrEqual(2010);
      expect(yearOf(boss)).toBeLessThanOrEqual(2020);
    });
    test('كل جولة لها آخر: يفلس فيها كلها لو ما فيه حد لسنين القياس', () => {
      for (const l of play(team(learnerHand, eyeGenre, eyeSize).slice(0, 1).map(([n, g, z, o]) => [n, g, z, { ...o, until: 2100 }]), seeds).get('يلعب كامل')!) expect(l.bankrupt).toBe(true);
    });
    test('7: فاشلة كبيرة وحدة من 2001 تنزّله تحت الصفر في 10٪ أو أقل', () => {
      expect(share(boss.flatMap((l) => l.one))).toBeLessThanOrEqual(0.1);
    });
    test.failing('7 (35 و36٪، والحد 40): وثلاث ورا بعض في 40٪ أو أكثر', () => {
      expect(share(boss.flatMap((l) => l.three))).toBeGreaterThanOrEqual(0.4);
    });
    test.failing('8 (21 و22٪، والحد 15): الفاشلة بسبب النقاد بس', () => {
      expect(share(missed.map((s) => s.cause === 'critics'))).toBeLessThanOrEqual(0.15);
    });
    test.failing('9 (94٪، والحد 40 إلى 75): يصنع جهازه', () => {
      const rate = share(boss.map((l) => l.device));
      expect(rate).toBeGreaterThanOrEqual(0.4);
      expect(rate).toBeLessThanOrEqual(0.75);
    });
    checkChoices(lives, true);
    checkAll(lives, ['يلعب كامل']);
  });
}

export function checkOverMid(label: string, seeds: number[]): void {
  describe(`إلين ما أفلس، اليد المتوسطة: ${label}`, () => {
    const hand = [1, 2] as const;
    const lives = play([...team(hand, balancedGenre, balancedSize), ['يصرف كل شي', balancedGenre, balancedSize, { hand, manager: spendAllManager }]], seeds);
    checkChoices(lives);
    checkAll(lives, ['يلعب كامل']);
  });
}

export function checkOverHands(label: string, seeds: number[]): void {
  describe(`إلين ما أفلس، السريعة والبطيئة: ${label}`, () => {
    const lives = play([
      ['سريعة', balancedGenre, balancedSize, { hand: [0.8, 1.6] }],
      ['بطيئة', balancedGenre, balancedSize, { hand: [1.5, 2.5] }],
      ['بطيئة + 0.3', balancedGenre, balancedSize, { hand: [1.8, 2.8] }],
      ['بطيئة + 0.3 على العادية', balancedGenre, alwaysNormal, { hand: [1.8, 2.8] }],
    ], seeds);
    test.failing('5 (14.5 و18.5٪، والحد 10، والمدير يعرف): البطيئة + 0.3 ث على العادية تفلس قبل 2005', () => {
      expect(brokeBefore(lives.get('بطيئة + 0.3 على العادية')!, 2005)).toBeLessThanOrEqual(0.1);
    });
    checkAll(lives, ['سريعة', 'بطيئة', 'بطيئة + 0.3']);
  });
}
