/**
 * «أربعين سنة ألعاب»: الجولة. شغلة ورا شغلة بنفس الموظفين ونفس الفلوس ونفس الرف، والتاريخ يمشي معهم من عصر لعصر.
 *
 * منطق نقي فوق project.ts. الدورة:
 *   choose (تلمس غلاف) ← making (المشروع يمشي بـ step) ← settle (الدخل والمبيعات والمصاريف والرف)
 *   ← shop (تدريب وتوظيف وتوسعة ومركز وموظف يبحث فيه وقطع جهازه) ← nextGame ← choose ...
 *   وآخرها over: تلعب إلين ما تفلس (خطوة 3). أول مرة تنزل تحت الصفر، البنك يعطيك لعبة أخيرة.
 *   ومشروع «اصنع جهازك» يروح من shop لـ making على طول (startConsole).
 *
 * التاريخ (Run.month) = كم شهر من يناير 1985. ما يتحرك إلا بالشغل: كل شغلة تزيده بشهورها (monthsOf).
 * والعصور والمقرّات وكبر الألعاب كلها من التاريخ، مو من عدد الشغلات.
 *
 * العشوائية كلها من حالة الجولة ببذرة: نفس البذرة ونفس الاختيارات والحركات = نفس الجولة بالحرف.
 */
import { AUDIENCE, CLOCK, CONSOLE, ENGINES, ERAS, GROWTH, HQS, RESEARCH, RUN, SIZES, STUDIO, TAIL, type ConsolePart, type Era, type GenreMix, type Hq } from '../data/balance';
import { GAME_NAMES } from '../data/gameNames';
import { FEMALE_NAMES, MALE_NAMES } from '../data/names';
import { consoleSales, createProject, monthsOf, salesFor, SKILLS, wantedSales, type Project, type Skill } from './project';
import { chance, pick, randInt, seedToState, shuffle, streamOf, type RngHolder } from './rng';

/** عادية، أو كبيرة: كيس فلوس على الغلاف. */
export type GameSize = 'normal' | 'big';

export type Genre = 'racing' | 'adventure' | 'puzzle' | 'rhythm' | 'rpg';

/** موظف دائم: نفس الشخص على نفس المكتب في كل مشروع. */
export interface Member {
  id: number;
  name: string;
  skill: Skill;
  stars: number;
  /** رقم مكتبه (من صفر). */
  desk: number;
  /** في دورة: يغيب الشغلة الجاية، ويرجع بنجمة زيادة. */
  training: boolean;
}

/** مرشّح واقف عند الباب. ينتظر لين تبدأ اللعبة الجاية، وبعدها يروح. */
export interface Candidate {
  id: number;
  name: string;
  skill: Skill;
  stars: number;
}

/** غلاف معروض قبل الصناعة. tasks هي نفسها اللي تنكب على الطاولة، ومعها extra إذا حط الكيس. */
export interface Cover {
  genre: Genre;
  tasks: Skill[];
  /** المهام الزيادة لو صارت كبيرة. فاضية قبل ما تفتح الكبيرة. */
  extra: Skill[];
  /** توّك سويتها (آخر غلاف، ومن 2001 آخر غلافين): ما ينختار. */
  locked: boolean;
}

/** لعبة خلصت، على الرف. */
export interface ShelfGame {
  genre: Genre;
  name: string;
  /** سنة بدايتها: منها عصرها وشكل غلافها. */
  year: number;
  /** شهر نزولها (من يناير 1985). منه تبدأ تبيع كل شهر. */
  released: number;
  /** متوسط درجات النقاد. */
  average: number;
  hit: boolean;
  /** مبيعات النزول. الدخل اللي بعدها ينحسب منها وما ينحفظ. */
  sales: number;
  size: GameSize;
}

/** جهازك وهو نازل: مثل اللعبة بدون نوع. */
export interface Device extends Pick<ShelfGame, 'year' | 'released' | 'average' | 'hit' | 'sales'> {
  console: true;
}

/** أي شي نزل ويبيع كل شهر: لعبة أو جهازك. */
export type Product = Pick<ShelfGame, 'released' | 'hit' | 'sales'> & { console?: true };

/** حساب آخر لعبة. */
export interface Settlement {
  /** كم شهر أخذت. */
  months: number;
  /** دخل الألعاب القديمة في شهورها. دخل الرصيد وأنت تشتغل، فهو داخل في cashBefore. */
  income: number;
  sales: number;
  /** المبيعات قبل نطة الجمهور وزيادة جهازك. */
  baseSales: number;
  salaries: number;
  rent: number;
  /** تكلفة الإنتاج (وفي الكبيرة الكيس). صفر إذا ضربت. */
  cost: number;
  cashBefore: number;
  /** البنك رجّع الرصيد لصفر بكذا: يوم أعطاك الفرصة الأخيرة، أو يوم ضربت فيها. */
  bank: number;
  cashAfter: number;
  /** موظفين رجعوا من الدورة بنجمة زيادة. */
  graduates: number[];
  /** الموظف اللي رجع من مركز الأبحاث، أو null. */
  researcher: number | null;
  /** اللمبات اللي رجع بها. */
  lamps: number;
}

export type RunPhase = 'choose' | 'making' | 'shop' | 'over';
/** كيف انتهت. حقل مو صح وغلط: الشركات بعدين تضيف نهاية ثانية. */
export type RunOutcome = 'bankrupt';
/** الفرصة الأخيرة: ما جت، أو اللعبة الجاية هي، أو راحت. */
export type LastChance = 'ready' | 'now' | 'used';

export interface Run extends RngHolder {
  seed: number;
  phase: RunPhase;
  /** التاريخ: كم شهر من يناير 1985. وقت الشغلة = شهر بدايتها، ويزيد لما تنحسب. */
  month: number;
  /** كم لعبة خلصت. */
  jobs: number;
  cash: number;
  /** رقم المقر في HQS: دكّان، ثم محل، ثم دور. */
  hq: number;
  team: Member[];
  /** عند الباب الحين. فاضية إذا كل المكاتب مليانة، أو برا الدكّان. */
  candidates: Candidate[];
  shelf: ShelfGame[];
  /** أغلفة الاختيار. فاضية برا الاختيار والصناعة. */
  covers: Cover[];
  /** النوع اللي يبيه الجمهور (الغلاف اللامع): في الاختيار للعبة الحالية، وفي الدكّان للجاية. null = أفلس. */
  wanted: Genre | null;
  /** اللعبة الحالية من لمسة الغلاف لين اللي بعدها. genre = null: جهازك. */
  current: { genre: Genre | null; name: string; size: GameSize; project: Project } | null;
  settlement: Settlement | null;
  /** اشترى مركز الأبحاث (ومعه المحرك). */
  centre: boolean;
  /** رقم الموظف اللي في المركز: يغيب اللعبة الجاية، ويرجع بلمبات. رقم واحد، فالكرسي واحد. */
  researcher: number | null;
  /** كل لمبات الجولة. مستوى المحرك منها (engineOf). */
  lamps: number;
  /** كم قطعة من جهازك اشترى. الترتيب ثابت، فالعدد يكفي. */
  parts: number;
  /** جهازك بعد ما صنعته. */
  device: Device | null;
  chance: LastChance;
  outcome: RunOutcome | null;
}

/** early = الكبيرة ما فتحت، poor = سعر الكيس مو معه، last = الفرصة الأخيرة لعبة عادية. */
export type ChooseResult = 'ok' | 'locked' | 'early' | 'poor' | 'last' | 'invalid';
/** max = وصل أعلى نجوم، poor = الرصيد ما يكفي، away = في دورة أو في المركز، last = آخر واحد باقي في الدكّان. */
export type TrainResult = 'ok' | 'max' | 'poor' | 'away' | 'last' | 'invalid';
/** taken = المكتب مو فاضي. */
export type HireResult = 'ok' | 'taken' | 'invalid';
/** max = ما فيه مقر أكبر، early = ما فتح لسه (Hq.opens)، poor = الرصيد ما يكفي. */
export type ExpandResult = 'ok' | 'max' | 'early' | 'poor' | 'invalid';
/** own = عنده، early = ما ينعرض لسه، poor = الرصيد ما يكفي. */
export type CentreResult = 'ok' | 'own' | 'early' | 'poor' | 'invalid';
/** none = ما عنده مركز، max = المحرك كامل، taken = الكرسي مشغول، away = في دورة، last = آخر واحد حاضر. */
export type SendResult = 'ok' | 'none' | 'max' | 'taken' | 'away' | 'last' | 'invalid';

/** none = ما عنده مركز، done = كل القطع معه، early = ما فتحت لسه (ConsolePart.opens)، poor = الرصيد ما يكفي. */
export type PartResult = 'ok' | 'none' | 'done' | 'early' | 'poor' | 'invalid';

/** أول شهر في السنة، بالعد من يناير 1985. */
export const monthAt = (year: number): number => (year - CLOCK.START_YEAR) * 12;
export const yearAt = (month: number): number => CLOCK.START_YEAR + Math.floor(month / 12);

export function eraOfYear(year: number): Era {
  return ERAS.findLast((era) => year >= era.from) ?? ERAS[0];
}

/** العصر في هذا التاريخ: عصر اللعبة اللي تبدأ فيه. */
export const eraAt = (month: number): Era => eraOfYear(yearAt(month));

/** كم مرة كبرت الألعاب لين هذي السنة (أولها GROWTH.FIRST). */
export const growthAt = (year: number): number => (year < GROWTH.FIRST ? 0 : 1 + Math.floor((year - GROWTH.FIRST) / GROWTH.EVERY));

/** طول المهمة في لعبة تبدأ هذي السنة. */
export const taskLengthAt = (year: number): number => 1 + GROWTH.LENGTH * growthAt(year);

/** تكلفة إنتاج لعبة بهذا الحجم تبدأ هذي السنة. */
export const costAt = (year: number, size: GameSize): number => (year < SIZES.OPENS ? 0 : Math.round((SIZES[size].cost * GROWTH.COST_MULT ** growthAt(year)) / 10) * 10);

/** عدد مهام اللعبة ومهلتها حسب حجمها في هذا العصر. */
export const sizeOf = (era: Era, size: GameSize): { taskCount: number; months: number } => (size === 'big' && era.big) || era;

/** تخصصات العصر: كل اللي تطلبه أنواعه. */
export function eraSkills(era: Era): Skill[] {
  return SKILLS.filter((s) => era.genres.some((g) => g.mix[s] !== undefined));
}

/** عدد مهام كل تخصص حسب النسب، مقرّب بحيث المجموع يساوي total. */
export function mixCounts(mix: GenreMix['mix'], total: number): Map<Skill, number> {
  const parts = SKILLS.filter((s) => mix[s] !== undefined).map((skill) => {
    const exact = (mix[skill]! * total) / 100;
    return { skill, count: Math.floor(exact), rest: exact - Math.floor(exact) };
  });
  let missing = total - parts.reduce((n, p) => n + p.count, 0);
  for (const p of parts.slice().sort((a, b) => b.rest - a.rest)) {
    if (missing <= 0) break;
    p.count++;
    missing--;
  }
  return new Map(parts.map((p) => [p.skill, p.count]));
}

/**
 * خلطة غلاف: نسب النوع، وبعدها مهمة وحدة تنتقل من لون النوع الأساسي أو إليه.
 * نوع لونين أساسيين فيه متساويين (الألغاز): تنتقل بينهم بس.
 * ما تطابق ولا خلطة من taken (الأغلفة اللي جنبه): لو اتجاه يطابق، تروح في غيره.
 */
function dealMix(rng: RngHolder, { mix }: GenreMix, total: number, taken: readonly Map<Skill, number>[]): Map<Skill, number> {
  const base = mixCounts(mix, total);
  const skills = [...base.keys()];
  const top = Math.max(...skills.map((s) => mix[s]!));
  const [main, ...twins] = skills.filter((s) => mix[s] === top);
  const others = twins.length ? twins : skills.filter((s) => s !== main);
  const moves = others
    .flatMap((other) => [[main, other], [other, main]])
    .filter(([from]) => base.get(from)! > 0)
    .map(([from, to]) => new Map(base).set(from, base.get(from)! - 1).set(to, base.get(to)! + 1));
  const same = (a: Map<Skill, number>, b: Map<Skill, number>) => SKILLS.every((s) => (a.get(s) ?? 0) === (b.get(s) ?? 0));
  const free = moves.filter((m) => !taken.some((t) => same(m, t)));
  return pick(rng, free.length ? free : moves);
}

/**
 * المهام اللي تنضاف على الغلاف لما تصير كبيرة: كل وحدة من اللون اللي أبعد عن نسبته، فالخلطة تقرب من نوعها وتبقى ميلتها.
 * ولو طلعت مثل كبيرة جنبها، آخر مهمة تنتقل للون ثاني.
 */
function dealExtra({ mix }: GenreMix, counts: Map<Skill, number>, total: number, taken: Map<Skill, number>[]): Skill[] {
  const now = new Map(counts);
  const extra: Skill[] = [];
  const skills = [...counts.keys()];
  const lack = (s: Skill) => (mix[s]! * total) / 100 - now.get(s)!;
  const same = (m: Map<Skill, number>) => SKILLS.every((s) => (now.get(s) ?? 0) === (m.get(s) ?? 0));
  for (let left = total - [...counts.values()].reduce((a, b) => a + b, 0); left > 0; left--) {
    const [first, ...rest] = skills.slice().sort((a, b) => lack(b) - lack(a));
    let skill = first;
    now.set(first, now.get(first)! + 1);
    for (const other of left === 1 ? rest : []) {
      if (!taken.some(same)) break;
      now.set(skill, now.get(skill)! - 1);
      now.set(other, now.get(other)! + 1);
      skill = other;
    }
    extra.push(skill);
  }
  taken.push(now);
  return extra;
}

/** الأنواع المقفلة: آخر غلاف على الرف، ومن 2001 آخر غلافين. */
const lockedGenres = (shelf: readonly ShelfGame[], era: Era): Genre[] => shelf.slice(-era.locks).map((g) => g.genre);

/** الأنواع المفتوحة للعبة الجاية على الرف، لو بدت في هذا العصر. */
export function openGenres(shelf: readonly ShelfGame[], era: Era): Genre[] {
  const locked = lockedGenres(shelf, era);
  return era.genres.map((g) => g.genre).filter((g) => !locked.includes(g));
}

/** المفتوحة اللي الجمهور مشتاق لها: ما انصنعت أبداً، وإلا أقدم وحدة. أكثر من وحدة = متساوين. */
export function longedGenres(shelf: readonly ShelfGame[], era: Era): Genre[] {
  const open = openGenres(shelf, era);
  const last = (genre: Genre) => shelf.findLastIndex((g) => g.genre === genre);
  const oldest = Math.min(...open.map(last));
  return open.filter((g) => last(g) === oldest);
}

/**
 * النوع اللي يلمع في اللعبة الجاية على الرف. عشوائيته من البذرة وعدد الألعاب بس، بعيد عن حالة الجولة:
 * نفس الرف ونفس العصر = نفس الجواب.
 */
export function drawWanted(seed: number, shelf: readonly ShelfGame[], era: Era): Genre {
  const rng = streamOf(seed, shelf.length, 1);
  const longed = pick(rng, longedGenres(shelf, era));
  const others = openGenres(shelf, era).filter((g) => g !== longed);
  return chance(rng, AUDIENCE.LONGING) || !others.length ? longed : pick(rng, others);
}

/**
 * أغلفة اللعبة الجاية بترتيبها على الشاشة. ولا غلافين بنفس الخلطة، وإلا الاختيار بينهم بلا معنى.
 * مثل اللامع، من البذرة والرف والعصر بس: تنتظرك مثل ما هي، وما يبدّلها أي شي في الدكّان.
 */
function dealCovers({ seed, shelf, month }: Run): Cover[] {
  const rng = streamOf(seed, shelf.length, 2);
  const era = eraAt(month);
  const locked = lockedGenres(shelf, era);
  const dealt: Map<Skill, number>[] = [];
  const bigs: Map<Skill, number>[] = [];
  return era.genres.map((g) => {
    const counts = dealMix(rng, g, era.taskCount, dealt);
    dealt.push(counts);
    return {
      genre: g.genre,
      tasks: shuffle(rng, [...counts].flatMap(([skill, n]) => Array<Skill>(n).fill(skill))),
      extra: era.big ? shuffle(rng, dealExtra(g, counts, era.big.taskCount, bigs)) : [],
      locked: locked.includes(g.genre),
    };
  });
}

/** اسم من قائمتين النوع، ما طلع قبل في هذي الجولة. وإذا خلصت، ينعاد اسم قديم ومعه سنته: «برق الصحراء 2031». */
function dealName(run: Run, genre: Genre): string {
  const { first, second } = GAME_NAMES[genre];
  const used = new Set(run.shelf.map((g) => g.name));
  const all = first.flatMap((a) => second.map((b) => `${a} ${b}`));
  const free = all.filter((n) => !used.has(n));
  return pick(run, free.length ? free : all.map((n) => `${n} ${yearAt(run.month)}`).filter((n) => !used.has(n)));
}

export function createRun(seed: number): Run {
  const run: Run = {
    rngState: seedToState(seed),
    seed,
    phase: 'choose',
    month: 0,
    jobs: 0,
    cash: RUN.START_CASH,
    hq: 0,
    team: [],
    candidates: [],
    shelf: [],
    covers: [],
    wanted: drawWanted(seed, [], ERAS[0]),
    current: null,
    settlement: null,
    centre: false,
    researcher: null,
    lamps: 0,
    parts: 0,
    device: null,
    chance: 'ready',
    outcome: null,
  };
  const names = shuffle(run, [...MALE_NAMES, ...FEMALE_NAMES]);
  run.team = STUDIO.START_TEAM.map((m, id) => ({ id, name: names[id], skill: m.skill, stars: m.stars, desk: id, training: false }));
  run.covers = dealCovers(run);
  return run;
}

/** وين الموظف اللعبة الجاية: حاضر، أو في دورة، أو يبحث في المركز. */
export type Whereabouts = 'here' | 'training' | 'centre';
export const whereIs = (run: Pick<Run, 'researcher'>, m: Pick<Member, 'id' | 'training'>): Whereabouts => (m.training ? 'training' : run.researcher === m.id ? 'centre' : 'here');

/** الحاضرين في هذي الشغلة (الباقي في دورة أو في المركز). ترتيبهم = رقم الموظف داخل Project. */
export function presentTeam(run: Run): Member[] {
  return run.team.filter((m) => whereIs(run, m) === 'here');
}

export function hqOf(run: Run): Hq {
  return HQS[run.hq];
}

/** أرقام المكاتب الفاضية (ما لها صاحب). مكتب الغايب محجوز له. */
export function emptyDesks(run: Run): number[] {
  return Array.from({ length: hqOf(run).desks }, (_, i) => i).filter((i) => !run.team.some((m) => m.desk === i));
}

/** مكتب له صاحب في مشروع، ورقمه داخل Project (أو null إذا هو غايب، وwhere تقول وين). */
export interface Seat extends Member {
  where: Whereabouts;
  employeeId: number | null;
}

/** كل مكاتب المقر بترتيبها الثابت، وnull = مكتب فاضي. نسخة: ما تتغير لما يرجع الغايب بعد الحساب. */
export function seatsOf(run: Run): (Seat | null)[] {
  const present = presentTeam(run);
  return Array.from({ length: hqOf(run).desks }, (_, desk) => {
    const m = run.team.find((x) => x.desk === desk);
    if (!m) return null;
    const where = whereIs(run, m);
    return { ...m, where, employeeId: where === 'here' ? present.indexOf(m) : null };
  });
}

/** كل اللمبات اللي تنفع: بعدها المحرك كامل. */
export const LAMPS_MAX = ENGINES.reduce((n, e) => n + e.lamps, 0);

/** المحرك: مستواه (صفر = ما اشترى المركز)، وكم لمبة وصلت للمستوى الجاي من كم. need صفر = ما فيه مستوى بعده. */
export function engineOf({ centre, lamps }: Pick<Run, 'centre' | 'lamps'>): { level: number; have: number; need: number } {
  if (!centre) return { level: 0, have: 0, need: 0 };
  let have = lamps;
  for (let level = 0; level < ENGINES.length; level++) {
    const need = ENGINES[level].lamps;
    if (have < need) return { level, have, need };
    have -= need;
  }
  return { level: ENGINES.length, have: 0, need: 0 };
}

/** طاولة بحجمها في هذا التاريخ، ومعها فريقك الحاضر وشحنات محركك. */
function projectOf(run: Run, size: GameSize, tasks: readonly Skill[], wanted: boolean, seed: number): Project {
  const era = eraAt(run.month);
  return createProject(seed, {
    seconds: sizeOf(era, size).months * CLOCK.MONTH_SECONDS,
    salesMult: era.salesMult,
    hitMult: SIZES[size].hitMult,
    wanted,
    parts: run.parts,
    taskLength: taskLengthAt(yearAt(run.month)),
    charges: ENGINES[engineOf(run).level - 1]?.charges,
    team: presentTeam(run),
    tasks,
  });
}

/** مشروع الغلاف بحجمه. ما يغيّر الجولة (البوت يجرب به). */
export const gameProject = (run: Run, { genre, tasks, extra }: Cover, seed: number, size: GameSize = 'normal'): Project =>
  projectOf(run, size, size === 'big' ? [...tasks, ...extra] : tasks, genre === run.wanted, seed);

/** هل تنقبل لعبة بهذا الحجم الحين؟ (بدون ما تغيّر شي) الكيس لازم يكون معه، بس ما ينخصم إلا إذا فشلت. */
export function checkSize(run: Run, size: GameSize): ChooseResult {
  if (run.phase !== 'choose') return 'invalid';
  if (size === 'normal') return 'ok';
  if (!eraAt(run.month).big) return 'early';
  if (run.chance === 'now') return 'last';
  return run.cash < costAt(yearAt(run.month), size) ? 'poor' : 'ok';
}

export function chooseGenre(run: Run, genre: Genre, size: GameSize = 'normal'): ChooseResult {
  if (run.phase !== 'choose') return 'invalid';
  const cover = run.covers.find((c) => c.genre === genre);
  if (!cover) return 'invalid';
  if (cover.locked) return 'locked';
  const fits = checkSize(run, size);
  if (fits !== 'ok') return fits;
  const name = dealName(run, genre);
  run.current = { genre, name, size, project: gameProject(run, cover, randInt(run, 1, 0x7fffffff), size) };
  run.phase = 'making';
  return 'ok';
}

// ----- الفلوس: رواتب بالشهر، ودخل يمشي -----

/** راتبه في الشهر. */
export function salaryOf(who: Pick<Member, 'stars'>): number {
  return RUN.SALARY_PER_STAR * who.stars;
}

export function salariesOf(run: Run): number {
  return run.team.reduce((sum, m) => sum + salaryOf(m), 0);
}

/** المصاريف في الشهر: الرواتب والإيجار. تنخصم مرة وحدة لما تخلص الشغلة، على شهورها. */
export function billOf(run: Run): number {
  return salariesOf(run) + hqOf(run).rent;
}

/** مثل project.ts: التحذير يمر على كل شهر وكل لعبة، وjest يقرا Math من برا ببطء. */
const { floor, max, min, round } = Math;

/** رواتب (أو مصاريف) كذا شهر بالألف الصحيح: الراتب فيه نص. */
const payFor = (months: number, bill: number): number => round(months * bill);

/** ذيله: كم يبيع بعد نزوله، وكم شهر. */
const tailOf = (p: Pick<Product, 'hit' | 'console'>) => (p.console ? TAIL.console : p.hit ? TAIL.hit : TAIL.plain);

/** كل اللي بيبيعه بعد نزوله. معروف من يوم ينزل. */
export const laterSales = (p: Omit<Product, 'released'>): number => round(p.sales * tailOf(p).share);

/** كل اللي نزل ويبيع: ألعابه وجهازه. */
export const productsOf = ({ shelf, device }: Pick<Run, 'shelf' | 'device'>): readonly Product[] => (device ? [...shelf, device] : shelf);

/** كم دخل من اللعبة بعد نزولها لين أول هذا الشهر. أرقام صحيحة، ومجموعها بالضبط النسبة من مبيعات النزول. */
function soldAfter(product: Product, month: number): number {
  const { sales, released } = product;
  if (month <= released) return 0;
  const { share, months } = tailOf(product);
  return floor((round(sales * share) * min(months, month - released)) / months);
}

/** دخل كل اللي نزل من أول شهر from لين أول شهر to. معروف من يوم تنزل اللعبة. */
export const incomeOf = (shelf: readonly Product[], from: number, to: number): number => shelf.reduce((sum, g) => sum + soldAfter(g, to) - soldAfter(g, from), 0);

/** الألعاب اللي لسه تبيع في هذا الشهر، الأحدث أول. */
export const sellingGames = (shelf: readonly ShelfGame[], month: number): ShelfGame[] =>
  shelf.filter((g) => month - g.released < tailOf(g).months).reverse();

/** أسوأ نقص في الرصيد لو الشغلة أخذت أي عدد شهور لين المهلة، بدون مبيعاتها، إذا ضربت وإذا ما ضربت (عليها التكلفة). صفر = مغطّاة. */
function shortfall(run: Run, cash: number, bill: number, months: number, cost: number): { hit: number; miss: number } {
  let worst = -Infinity;
  const products = productsOf(run);
  for (let k = 1; k <= months; k++) worst = max(worst, payFor(k, bill) - incomeOf(products, run.month, run.month + k) - cash);
  return { hit: max(0, worst), miss: max(0, worst + cost) };
}

/**
 * وش لازم اللعبة الجاية تسوي عشان ما يفلس الاستوديو (المبيعات تدخل قبل ما تنخصم المصاريف):
 * none = أي مبيعات تكفي، sell = لازم تبيع need، risky = لازم تبيع كثير، hit = غلاف عادي ما يكفي إلا لو ضرب،
 * wanted = ما يكفي إلا الغلاف اللامع، short = ولا اللامع بأعلى درجة يكفي، last = الفرصة الأخيرة: تضرب أو تفلس.
 */
export type Risk = 'last' | 'none' | 'sell' | 'risky' | 'hit' | 'wanted' | 'short';

export interface Outlook {
  cash: number;
  /** المصاريف في الشهر. */
  bill: number;
  /** أقل مبيعات تمنع النزول تحت الصفر، والتكلفة محسوبة إذا ما ضربت، لو خلصت في أي شهر من مهلتها. صفر = الرصيد ودخل ألعابك يغطون. */
  need: number;
  /** أقل متوسط نقاد يجيب need بغلاف عادي، أو null إذا ولا أعلى درجة تكفي. */
  score: number | null;
  risk: Risk;
}

/**
 * نظرة على حساب اللعبة الجاية بحجمها. change = لو صرفت الحين، أو زادت المصاريف في الشهر، أو ركّبت قطعة (parts: 1):
 * يعرف الخطر قبل ما يقرر. ما تغيّر شي.
 */
export function outlook(run: Run, change: { cash?: number; bill?: number; parts?: number } = {}, size: GameSize = 'normal'): Outlook {
  const cash = run.cash + (change.cash ?? 0);
  const bill = billOf(run) + (change.bill ?? 0);
  const era = eraAt(run.month);
  const { taskCount, months } = sizeOf(era, size);
  const parts = run.parts + (change.parts ?? 0);
  const last = run.chance === 'now';
  const cost = last ? 0 : costAt(yearAt(run.month), size);
  const short = shortfall(run, cash, bill, months, cost);
  const sells = (sum: number, wanted = false) => {
    const plain = salesFor(sum / STUDIO.CRITICS, taskCount, era.salesMult, SIZES[size].hitMult);
    return consoleSales(wanted ? wantedSales(plain) : plain, parts);
  };
  // متوسط النقاد = مجموعهم على عددهم
  const [worst, top, hit] = [STUDIO.SCORE_MIN, STUDIO.SCORE_MAX, STUDIO.HIT_AVERAGE].map((n) => n * STUDIO.CRITICS);
  const lives = (sum: number, wanted = false) => sells(sum, wanted) >= (sum >= hit ? short.hit : short.miss);
  // أي ضربة تبيع أكثر من أي لعبة ما ضربت، حتى اللامعة: لو ولا فاشلة تكفي، الحد هو أقل ضربة
  const need = short.miss <= sells(hit - 1, true) ? short.miss : max(short.hit, sells(hit));
  let sum = worst;
  while (sum <= top && !lives(sum)) sum++;
  if (last) return { cash, bill, need, score: STUDIO.HIT_AVERAGE, risk: 'last' };
  if (sum > top) return { cash, bill, need, score: null, risk: lives(top, true) ? 'wanted' : 'short' };
  const score = sum / STUDIO.CRITICS;
  const risk: Risk = score <= STUDIO.SCORE_MIN ? 'none' : score >= STUDIO.HIT_AVERAGE ? 'hit' : score > RUN.RISKY_SCORE ? 'risky' : 'sell';
  return { cash, bill, need, score, risk };
}

/**
 * مرشّحين عند الباب إذا فيه مكتب فاضي. تخصصاتهم من عصر اللعبة الجاية (تاريخ الدكّان: من عصر الموسيقى يجي الصوت)،
 * وكل واحد تخصص غير الثاني، وإلا الاختيار بينهم ما يفرق. والتخصص اللي ما عندك له أحد يجي أول:
 * بدونها ثلث الجولات ما يجيها الصوت في وقته، وضربات العصر الثاني تصير حظ الباب مو قرار اللاعب.
 */
function dealCandidates(run: Run): Candidate[] {
  if (!emptyDesks(run).length) return [];
  const has = (skill: Skill) => run.team.some((m) => m.skill === skill);
  const pool = shuffle(run, eraSkills(eraAt(run.month)));
  const skills = [...pool.filter((s) => !has(s)), ...pool.filter(has)].slice(0, RUN.CANDIDATES);
  const taken = new Set(run.team.map((m) => m.name));
  const names = shuffle(run, [...MALE_NAMES, ...FEMALE_NAMES].filter((n) => !taken.has(n)));
  const people = skills.map((skill, id) => ({
    id,
    name: names[id],
    skill,
    stars: randInt(run, RUN.CANDIDATE_STARS_MIN, RUN.CANDIDATE_STARS_MAX),
  }));
  return shuffle(run, people); // عشان الناقص ما يوقف دايماً في نفس الجهة
}

/**
 * الشغلة خلصت: التاريخ يمشي بشهورها، ودخل اللي نزل قبل فيها ثم مبيعاتها يدخلون، وبعدها تنخصم الرواتب (على نجوم وقتها،
 * حتى الغايب) والإيجار مرة وحدة، والتكلفة إذا ما ضربت، والمتدرب يرجع بنجمة، والباحث بلمباته.
 */
function close(run: Run, project: Project, cost: number): Settlement {
  const { sales, baseSales, hit } = project.review!;
  const months = monthsOf(project);
  const income = incomeOf(productsOf(run), run.month, run.month + months);
  const cashBefore = run.cash + income;
  const salaries = payFor(months, salariesOf(run));
  const rent = months * hqOf(run).rent;
  run.cash = cashBefore + sales - salaries - rent - cost;
  // أول مرة تحت الصفر: البنك يرجّعه لصفر ومعه لعبة أخيرة. وفيها الضربة ما تفلّس، وغيرها يفلّس مهما بقى معه
  const saved = run.chance === 'ready' || (run.chance === 'now' && hit);
  const bank = saved ? max(0, -run.cash) : 0;
  run.cash += bank;
  if (run.chance === 'now' ? !hit : run.cash < 0) run.outcome = 'bankrupt';
  if (run.chance === 'now') run.chance = 'used';
  else if (bank > 0) run.chance = 'now';
  run.month += months;
  run.jobs++;
  const graduates: number[] = [];
  for (const m of run.team) {
    if (!m.training) continue;
    m.training = false;
    m.stars = Math.min(STUDIO.STARS_MAX, m.stars + 1);
    graduates.push(m.id);
  }
  const { researcher } = run;
  const lamps = researcher === null ? 0 : lampsToBring(run);
  run.researcher = null;
  run.lamps += lamps;
  run.covers = [];
  run.settlement = { months, income, sales, baseSales, salaries, rent, cost, cashBefore, bank, cashAfter: run.cash, graduates, researcher, lamps };
  return run.settlement;
}

/** يدخل الدكّان: المرشّحين عند الباب، والجمهور يطلب، حسب تاريخ اليوم. */
function openShop(run: Run): void {
  run.phase = 'shop';
  run.wanted = drawWanted(run.seed, run.shelf, eraAt(run.month));
  run.candidates = dealCandidates(run);
}

/** بعد تقييم اللعبة: الحساب، واللعبة تنصف على الرف (وجهازك في مكانه)، والدكّان يفتح، أو أفلس. */
export function settle(run: Run): Settlement {
  const review = run.current?.project.review;
  if (run.phase !== 'making' || !run.current || !review) throw new Error('settle قبل ما تخلص اللعبة');
  const { genre, name, size, project } = run.current;
  const year = yearAt(run.month);
  const { average, hit, sales } = review;
  // القطع هي ثمن الجهاز، والفرصة الأخيرة على البنك
  const settlement = close(run, project, hit || genre === null || run.chance === 'now' ? 0 : costAt(year, size));
  if (genre === null) run.device = { console: true, year, released: run.month, average, hit, sales };
  else run.shelf.push({ genre, name, year, released: run.month, average, hit, sales, size });
  if (run.outcome) {
    run.phase = 'over';
    run.wanted = null;
  } else openShop(run);
  return settlement;
}

/** ليش ما ضربت: مهام ما لحقت، أو من غير أهلها، أو الدرجة 8 والنقاد نزّلوها. */
export type MissCause = 'late' | 'offSkill' | 'critics';

/** وش سوّت اللعبة للاستوديو: صافيها مع دخلها اللي بيجي، وليش ما ضربت (null = ضربت). */
export interface Verdict {
  net: number;
  cause: MissCause | null;
}

export function verdictOf({ genre, project }: NonNullable<Run['current']>, { sales, salaries, rent, cost }: Settlement): Verdict {
  const { hit, score, unfinished, offSkill } = project.review!;
  const net = sales + laterSales({ sales, hit, console: genre === null ? true : undefined }) - salaries - rent - cost;
  if (hit) return { net, cause: null };
  if (score >= STUDIO.HIT_AVERAGE) return { net, cause: 'critics' };
  const lost = offSkill * (STUDIO.ON_SKILL_POINTS - STUDIO.OFF_SKILL_POINTS);
  return { net, cause: unfinished * STUDIO.ON_SKILL_POINTS >= lost ? 'late' : 'offSkill' };
}

/** هل ينقبل في الدورة؟ (بدون ما تغيّر شي) */
export function checkTrain(run: Run, memberId: number): TrainResult {
  const m = run.team.find((x) => x.id === memberId);
  if (run.phase !== 'shop' || !m) return 'invalid';
  if (whereIs(run, m) !== 'here') return 'away';
  if (m.stars >= STUDIO.STARS_MAX) return 'max';
  if (run.cash < RUN.TRAIN_COST) return 'poor';
  if (presentTeam(run).length <= 1) return 'last'; // لازم يبقى أحد يصنع اللعبة الجاية
  return 'ok';
}

export function train(run: Run, memberId: number): TrainResult {
  const res = checkTrain(run, memberId);
  if (res !== 'ok') return res;
  run.cash -= RUN.TRAIN_COST;
  run.team.find((m) => m.id === memberId)!.training = true;
  return 'ok';
}

/** تخصص ناقص وأنت شايل مرشّح لآخر مكتب. year = السنة اللي يدخل فيها، أو null إذا اللعبة الجاية نفسها تحتاجه. */
export interface LastDeskWarning {
  skill: Skill;
  year: number | null;
}

/**
 * تحذير آخر مكتب: باقي مكتب فاضي واحد، وفيه تخصص من عصر اللعبة الجاية أو اللي بعده ما عندك له أحد (الغايب موجود)،
 * والمرشّح نفسه مو من تخصص ناقص. إذا الناقص أكثر من واحد يقول الأقرب. تحذير بس: التوظيف ينقبل مثل ما هو (قرار المدير، GDD 3أ).
 */
export function lastDeskWarning(run: Run, candidate: Pick<Candidate, 'skill'>): LastDeskWarning | null {
  if (run.phase !== 'shop' || emptyDesks(run).length !== 1) return null;
  const now = eraAt(run.month);
  const after = ERAS[ERAS.indexOf(now) + 1];
  const missing = (era: Era) => eraSkills(era).filter((s) => !run.team.some((m) => m.skill === s));
  const [soon, later] = [missing(now), after ? missing(after) : []];
  if (soon.includes(candidate.skill) || later.includes(candidate.skill)) return null;
  if (soon.length) return { skill: soon[0], year: null };
  if (!later.length) return null;
  return { skill: later[0], year: after.from };
}

/** مرشّح يقعد على مكتب فاضي. ما ينخصم شي الحين: راتبه يدخل في مصاريف كل شهر. */
export function hire(run: Run, candidateId: number, desk: number): HireResult {
  const c = run.candidates.find((x) => x.id === candidateId);
  if (run.phase !== 'shop' || !c || desk < 0 || desk >= hqOf(run).desks) return 'invalid';
  if (!emptyDesks(run).includes(desk)) return 'taken';
  run.team.push({ id: run.team.length, name: c.name, skill: c.skill, stars: c.stars, desk, training: false });
  run.candidates = emptyDesks(run).length ? run.candidates.filter((x) => x !== c) : [];
  return 'ok';
}

// ----- مركز الأبحاث -----

/** هل ينشرى المركز؟ (بدون ما تغيّر شي) */
export function checkCentre(run: Run): CentreResult {
  if (run.phase !== 'shop') return 'invalid';
  if (run.centre) return 'own';
  if (yearAt(run.month) < RESEARCH.OPENS) return 'early';
  return run.cash < RESEARCH.PRICE ? 'poor' : 'ok';
}

/** كيس الفلوس على المركز: صار لك، ومعه المحرك من اللعبة الجاية. */
export function buyCentre(run: Run): CentreResult {
  const res = checkCentre(run);
  if (res !== 'ok') return res;
  run.cash -= RESEARCH.PRICE;
  run.centre = true;
  return 'ok';
}

/** كم لمبة يرجع بها اللي ينرسل الحين: الباقي على المحرك الكامل إذا كان أقل. */
export const lampsToBring = (run: Pick<Run, 'lamps'>): number => Math.min(RESEARCH.LAMPS, LAMPS_MAX - run.lamps);

/** هل المركز ينتظر أحد؟ عنده مركز، والكرسي فاضي، والمحرك ناقص. */
export const centreOpen = (run: Run): boolean => run.phase === 'shop' && run.centre && run.researcher === null && run.lamps < LAMPS_MAX;

/** هل ينقبل في المركز؟ (بدون ما تغيّر شي) */
export function checkSend(run: Run, memberId: number): SendResult {
  const m = run.team.find((x) => x.id === memberId);
  if (run.phase !== 'shop' || !m) return 'invalid';
  if (!run.centre) return 'none';
  if (run.lamps >= LAMPS_MAX) return 'max';
  if (run.researcher !== null) return 'taken';
  if (m.training) return 'away';
  if (presentTeam(run).length <= 1) return 'last'; // لازم يبقى أحد يصنع اللعبة الجاية
  return 'ok';
}

/** يغيب اللعبة الجاية ويرجع بلمبات. ما له سعر: الثمن يده الناقصة، وراتبه يمشي. */
export function sendToCentre(run: Run, memberId: number): SendResult {
  const res = checkSend(run, memberId);
  if (res === 'ok') run.researcher = memberId;
  return res;
}

/** يرجع لمكتبه قبل «لعبة جديدة»: كأنه ما انرسل. */
export function recall(run: Run): boolean {
  if (run.phase !== 'shop' || run.researcher === null) return false;
  run.researcher = null;
  return true;
}

/** لون هذا الموظف إذا ما يبقى له أحد حاضر في اللعبة الجاية بدونه (وعصرها يطلبه)، وإلا null. تحذير بس، ما يمنع. */
export function skillGap(run: Run, memberId: number): Skill | null {
  const m = run.team.find((x) => x.id === memberId);
  if (!m || !eraSkills(eraAt(run.month)).includes(m.skill)) return null;
  return presentTeam(run).some((o) => o !== m && o.skill === m.skill) ? null : m.skill;
}

// ----- جهازك -----

/** القطعة المعروضة: وحدة كل مرة بترتيبها. null = كلهم معه. */
export const nextPart = (run: Pick<Run, 'parts'>): ConsolePart | null => CONSOLE.PARTS[run.parts] ?? null;

/** هل تنشرى القطعة الجاية؟ (بدون ما تغيّر شي) */
export function checkPart(run: Run): PartResult {
  if (run.phase !== 'shop') return 'invalid';
  if (!run.centre) return 'none';
  const part = nextPart(run);
  if (!part) return 'done';
  if (yearAt(run.month) < part.opens) return 'early';
  return run.cash < part.price ? 'poor' : 'ok';
}

/** كيس الفلوس على الجهاز: القطعة تتركب، وألعابك من بعدها تبيع أكثر. */
export function buyPart(run: Run): PartResult {
  const res = checkPart(run);
  if (res !== 'ok') return res;
  run.cash -= nextPart(run)!.price;
  run.parts++;
  return 'ok';
}

/** هل يقدر يصنع جهازه الحين؟ معه الأربع وما صنعه، ومو في الفرصة الأخيرة (لعبتها عادية). */
export const canMakeConsole = (run: Run): boolean => run.phase === 'shop' && run.device === null && run.parts === CONSOLE.PARTS.length && run.chance !== 'now';

/** «اصنع جهازك»: من الدكّان للطاولة على طول بدون أغلفة. كبيرة بدون كيس: القطع هي ثمنه. واللي عند الباب يروح. */
export function startConsole(run: Run): boolean {
  if (!canMakeConsole(run)) return false;
  const tasks = shuffle(run, SKILLS.flatMap((skill) => Array<Skill>(CONSOLE.TASKS[skill]).fill(skill)));
  run.settlement = null;
  run.candidates = [];
  run.wanted = null;
  run.current = { genre: null, name: 'جهازك', size: 'big', project: projectOf(run, 'big', tasks, false, randInt(run, 1, 0x7fffffff)) };
  run.phase = 'making';
  return true;
}

/** المقر الجاي، أو null إذا هذا أكبر واحد. */
export function nextHq(run: Run): Hq | null {
  return HQS[run.hq + 1] ?? null;
}

/** هل يقدر يوسّع؟ (بدون ما تغيّر شي) */
export function checkExpand(run: Run): ExpandResult {
  if (run.phase !== 'shop') return 'invalid';
  const next = nextHq(run);
  if (!next) return 'max';
  if (yearAt(run.month) < next.opens) return 'early';
  return run.cash < next.price ? 'poor' : 'ok';
}

/** ينتقل للمقر الجاي: مكاتب زيادة فاضية، ومرشّحين عند الباب على طول، والإيجار من الشغلة الجاية. */
export function expand(run: Run): ExpandResult {
  const res = checkExpand(run);
  if (res !== 'ok') return res;
  run.hq++;
  run.cash -= hqOf(run).price;
  run.candidates = dealCandidates(run);
  return 'ok';
}

/** «لعبة جديدة»: الأغلفة تنعرض، والطاولة من جديد، واللي عند الباب يروح. التاريخ ما يتحرك. */
export function nextGame(run: Run): boolean {
  if (run.phase !== 'shop') return false;
  run.current = null;
  run.settlement = null;
  run.candidates = [];
  run.covers = dealCovers(run);
  run.phase = 'choose';
  return true;
}

/** ضربات الجولة، وجهازك منها. */
export function hitsOf(run: Pick<Run, 'shelf' | 'device'>): number {
  return run.shelf.filter((g) => g.hit).length + Number(run.device?.hit ?? false);
}

/** كم سنة صمد: النتيجة. */
export const yearsOf = ({ month }: Pick<Run, 'month'>): number => Math.floor(month / 12);
