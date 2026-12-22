/**
 * «أربعين سنة ألعاب»: الجولة. سلسلة مشاريع بنفس الموظفين ونفس الفلوس ونفس الرف، من عصر لعصر.
 *
 * منطق نقي فوق project.ts. ترتيب المشروع الواحد:
 *   choose (تلمس غلاف) ← making (المشروع يمشي بـ step) ← settle (المبيعات والمصاريف والرف)
 *   ← shop (تدريب وتوظيف وتوسعة) ← nextProject ← choose ...  وآخرها over (إفلاس، أو كمّل الجولة).
 *
 * العشوائية كلها من حالة الجولة ببذرة: نفس البذرة ونفس الاختيارات والحركات = نفس الجولة بالحرف.
 */
import { ERAS, GRADES, HQS, RUN, STUDIO, type Era, type GenreMix, type Hq } from '../data/balance';
import { GAME_NAMES } from '../data/gameNames';
import { FEMALE_NAMES, MALE_NAMES } from '../data/names';
import { createProject, salesFor, SKILLS, type Project, type Skill } from './project';
import { pick, randInt, seedToState, shuffle, type RngHolder } from './rng';

export type Genre = 'racing' | 'adventure' | 'puzzle' | 'rhythm' | 'rpg';

/** موظف دائم: نفس الشخص على نفس المكتب في كل مشروع. */
export interface Member {
  id: number;
  name: string;
  skill: Skill;
  stars: number;
  /** رقم مكتبه (من صفر). */
  desk: number;
  /** في دورة: يغيب المشروع الجاي، ويرجع بنجمة زيادة. */
  training: boolean;
}

/** مرشّح واقف عند الباب. ينتظر لين تبدأ اللعبة الجاية، وبعدها يروح. */
export interface Candidate {
  id: number;
  name: string;
  skill: Skill;
  stars: number;
}

/** غلاف معروض قبل الصناعة. tasks هي نفسها اللي تنكب على الطاولة. */
export interface Cover {
  genre: Genre;
  tasks: Skill[];
  /** توّك سويتها (آخر غلاف، ومن 2001 آخر غلافين): ما ينختار. */
  locked: boolean;
}

/** لعبة خلصت، على الرف. */
export interface ShelfGame {
  genre: Genre;
  name: string;
  year: number;
  /** متوسط درجات النقاد. */
  average: number;
  hit: boolean;
}

/** حساب آخر مشروع. */
export interface Settlement {
  sales: number;
  salaries: number;
  rent: number;
  cashBefore: number;
  cashAfter: number;
  /** موظفين رجعوا من الدورة بنجمة زيادة. */
  graduates: number[];
}

export type RunPhase = 'choose' | 'making' | 'shop' | 'over';
export type RunOutcome = 'finished' | 'bankrupt';

export interface Run extends RngHolder {
  seed: number;
  phase: RunPhase;
  /** رقم المشروع الحالي (من صفر). في الدكّان: اللي توّه خلص. */
  index: number;
  cash: number;
  /** رقم المقر في HQS: دكّان، ثم محل، ثم دور. */
  hq: number;
  team: Member[];
  /** عند الباب الحين. فاضية إذا كل المكاتب مليانة، أو برا الدكّان. */
  candidates: Candidate[];
  shelf: ShelfGame[];
  covers: Cover[];
  /** المشروع الحالي من لمسة الغلاف لين المشروع الجاي. */
  current: { genre: Genre; name: string; project: Project } | null;
  settlement: Settlement | null;
  outcome: RunOutcome | null;
}

export type ChooseResult = 'ok' | 'locked' | 'invalid';
/** max = وصل أعلى نجوم، poor = الرصيد ما يكفي، away = في دورة أصلاً، last = آخر واحد باقي في الدكّان. */
export type TrainResult = 'ok' | 'max' | 'poor' | 'away' | 'last' | 'invalid';
/** taken = المكتب مو فاضي. */
export type HireResult = 'ok' | 'taken' | 'invalid';
/** max = ما فيه مقر أكبر، early = ما فتح لسه (Hq.opens)، poor = الرصيد ما يكفي. */
export type ExpandResult = 'ok' | 'max' | 'early' | 'poor' | 'invalid';

/** عدد مشاريع الجولة كاملة. */
export const RUN_PROJECTS = ERAS.reduce((n, e) => n + e.projects, 0);

/** كم مشروع باقي في الجولة بعد الحالي. صفر = هذا آخر واحد. */
export function projectsLeft(run: Run): number {
  return RUN_PROJECTS - 1 - run.index;
}

export function eraOf(index: number): Era {
  let left = index;
  for (const era of ERAS) {
    if (left < era.projects) return era;
    left -= era.projects;
  }
  return ERAS[ERAS.length - 1];
}

/** رقم أول مشروع في العصر. */
export const eraStart = (era: Era): number => ERAS.slice(0, ERAS.indexOf(era)).reduce((n, e) => n + e.projects, 0);

/** تخصصات العصر: كل اللي تطلبه أنواعه. */
export function eraSkills(era: Era): Skill[] {
  return SKILLS.filter((s) => era.genres.some((g) => g.mix[s] !== undefined));
}

export function yearOf(index: number): number {
  return RUN.START_YEAR + index * RUN.YEARS_PER_PROJECT;
}

/** عصر لعبة على الرف، من سنتها (شكل غلافها يتغير مع العصر). */
export function eraOfYear(year: number): Era {
  return eraOf((year - RUN.START_YEAR) / RUN.YEARS_PER_PROJECT);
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
    .map(([from, to]) => new Map(base).set(from, base.get(from)! - 1).set(to, base.get(to)! + 1));
  const same = (a: Map<Skill, number>, b: Map<Skill, number>) => SKILLS.every((s) => (a.get(s) ?? 0) === (b.get(s) ?? 0));
  const free = moves.filter((m) => !taken.some((t) => same(m, t)));
  return pick(rng, free.length ? free : moves);
}

/** أغلفة المشروع الحالي بترتيبها على الشاشة. ولا غلافين بنفس الخلطة، وإلا الاختيار بينهم بلا معنى. */
function dealCovers(run: Run): Cover[] {
  const era = eraOf(run.index);
  const recent = run.shelf.slice(-era.locks).map((g) => g.genre);
  const dealt: Map<Skill, number>[] = [];
  return era.genres.map((g) => {
    const counts = dealMix(run, g, era.taskCount, dealt);
    dealt.push(counts);
    return {
      genre: g.genre,
      tasks: shuffle(run, [...counts].flatMap(([skill, n]) => Array<Skill>(n).fill(skill))),
      locked: recent.includes(g.genre),
    };
  });
}

/** اسم من قائمتين النوع، ما طلع قبل في هذي الجولة. */
function dealName(run: Run, genre: Genre): string {
  const { first, second } = GAME_NAMES[genre];
  const used = new Set(run.shelf.map((g) => g.name));
  const free = first.flatMap((a) => second.map((b) => `${a} ${b}`)).filter((n) => !used.has(n));
  return pick(run, free);
}

export function createRun(seed: number): Run {
  const run: Run = {
    rngState: seedToState(seed),
    seed,
    phase: 'choose',
    index: 0,
    cash: RUN.START_CASH,
    hq: 0,
    team: [],
    candidates: [],
    shelf: [],
    covers: [],
    current: null,
    settlement: null,
    outcome: null,
  };
  const names = shuffle(run, [...MALE_NAMES, ...FEMALE_NAMES]);
  run.team = STUDIO.START_TEAM.map((m, id) => ({ id, name: names[id], skill: m.skill, stars: m.stars, desk: id, training: false }));
  run.covers = dealCovers(run);
  return run;
}

/** اللي في الدكّان هذا المشروع (الباقي في دورة). ترتيبهم = رقم الموظف داخل Project. */
export function presentTeam(run: Run): Member[] {
  return run.team.filter((m) => !m.training);
}

export function hqOf(run: Run): Hq {
  return HQS[run.hq];
}

/** أرقام المكاتب الفاضية (ما لها صاحب). مكتب اللي في دورة محجوز له. */
export function emptyDesks(run: Run): number[] {
  return Array.from({ length: hqOf(run).desks }, (_, i) => i).filter((i) => !run.team.some((m) => m.desk === i));
}

/** مكتب له صاحب في مشروع، ورقمه داخل Project (أو null إذا هو في دورة). */
export interface Seat extends Member {
  employeeId: number | null;
}

/** كل مكاتب المقر بترتيبها الثابت، وnull = مكتب فاضي. نسخة: ما تتغير لما يرجع المتدرب بعد الحساب. */
export function seatsOf(run: Run): (Seat | null)[] {
  const present = presentTeam(run);
  return Array.from({ length: hqOf(run).desks }, (_, desk) => {
    const m = run.team.find((x) => x.desk === desk);
    return m ? { ...m, employeeId: m.training ? null : present.indexOf(m) } : null;
  });
}

export function chooseGenre(run: Run, genre: Genre): ChooseResult {
  if (run.phase !== 'choose') return 'invalid';
  const cover = run.covers.find((c) => c.genre === genre);
  if (!cover) return 'invalid';
  if (cover.locked) return 'locked';
  const name = dealName(run, genre);
  const era = eraOf(run.index);
  const project = createProject(randInt(run, 1, 0x7fffffff), {
    seconds: era.seconds,
    salesMult: era.salesMult,
    taskLength: era.taskLength,
    team: presentTeam(run),
    tasks: cover.tasks,
  });
  run.current = { genre, name, project };
  run.phase = 'making';
  return 'ok';
}

export function salaryOf(who: Pick<Member, 'stars'>): number {
  return RUN.SALARY_PER_STAR * who.stars;
}

export function salariesOf(run: Run): number {
  return run.team.reduce((sum, m) => sum + salaryOf(m), 0);
}

/** اللي ينخصم بعد كل لعبة: الرواتب والإيجار. */
export function billOf(run: Run): number {
  return salariesOf(run) + hqOf(run).rent;
}

/**
 * وش لازم اللعبة الجاية تسوي عشان ما يفلس الاستوديو (المبيعات تدخل قبل ما تنخصم المصاريف):
 * none = أي مبيعات تكفي، sell = لازم تبيع need، risky = لازم تبيع كثير، hit = ما يكفي إلا ضربة، short = ولا أعلى درجة تكفي.
 */
export type Risk = 'none' | 'sell' | 'risky' | 'hit' | 'short';

export interface Outlook {
  cash: number;
  bill: number;
  /** أقل مبيعات تمنع الإفلاس. صفر = الرصيد يغطي المصاريف. */
  need: number;
  /** أقل متوسط نقاد يجيب need، أو null إذا ولا أعلى درجة تكفي. */
  score: number | null;
  risk: Risk;
}

/** نظرة على حساب اللعبة الجاية. change = لو صرفت الحين أو زادت المصاريف: يعرف الخطر قبل ما يقرر. ما تغيّر شي. */
export function outlook(run: Run, change: { cash?: number; bill?: number } = {}): Outlook {
  const cash = run.cash + (change.cash ?? 0);
  const bill = billOf(run) + (change.bill ?? 0);
  const need = Math.max(0, bill - cash);
  const era = eraOf(run.phase === 'shop' ? run.index + 1 : run.index);
  const top = STUDIO.CRITICS * STUDIO.SCORE_MAX;
  let sum = STUDIO.CRITICS * STUDIO.SCORE_MIN; // متوسط النقاد = مجموعهم على عددهم
  while (sum <= top && salesFor(sum / STUDIO.CRITICS, era.taskCount, era.salesMult) < need) sum++;
  if (sum > top) return { cash, bill, need, score: null, risk: 'short' };
  const score = sum / STUDIO.CRITICS;
  const risk: Risk = score <= STUDIO.SCORE_MIN ? 'none' : score >= STUDIO.HIT_AVERAGE ? 'hit' : score > RUN.RISKY_SCORE ? 'risky' : 'sell';
  return { cash, bill, need, score, risk };
}

/**
 * مرشّحين عند الباب إذا فيه مكتب فاضي. تخصصاتهم من عصر اللعبة الجاية (في دكّان 1993 يجي الصوت)،
 * وكل واحد تخصص غير الثاني، وإلا الاختيار بينهم ما يفرق. والتخصص اللي ما عندك له أحد يجي أول:
 * بدونها ثلث الجولات ما يجيها الصوت في وقته، وضربات العصر الثاني تصير حظ الباب مو قرار اللاعب.
 */
function dealCandidates(run: Run): Candidate[] {
  if (!emptyDesks(run).length) return [];
  const has = (skill: Skill) => run.team.some((m) => m.skill === skill);
  const pool = shuffle(run, eraSkills(eraOf(run.index + 1)));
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
 * بعد تقييم المشروع: المبيعات تدخل، والرواتب (على نجوم وقت المشروع، حتى اللي في دورة) والإيجار تطلع،
 * واللعبة تنصف على الرف، والمتدرب يرجع بنجمة، والمرشّحين يجون للباب. تحت الصفر = إفلاس.
 */
export function settle(run: Run): Settlement {
  const review = run.current?.project.review;
  if (run.phase !== 'making' || !run.current || !review) throw new Error('settle قبل ما يخلص المشروع');
  const { genre, name } = run.current;
  const cashBefore = run.cash;
  const salaries = salariesOf(run);
  const { rent } = hqOf(run);
  run.cash = cashBefore + review.sales - salaries - rent;
  run.shelf.push({ genre, name, year: yearOf(run.index), average: review.average, hit: review.hit });

  const graduates: number[] = [];
  for (const m of run.team) {
    if (!m.training) continue;
    m.training = false;
    m.stars = Math.min(STUDIO.STARS_MAX, m.stars + 1);
    graduates.push(m.id);
  }

  run.settlement = { sales: review.sales, salaries, rent, cashBefore, cashAfter: run.cash, graduates };
  if (run.cash < 0) run.outcome = 'bankrupt';
  else if (projectsLeft(run) <= 0) run.outcome = 'finished';
  run.phase = run.outcome ? 'over' : 'shop';
  if (run.phase === 'shop') run.candidates = dealCandidates(run);
  return run.settlement;
}

/** هل ينقبل في الدورة؟ (بدون ما تغيّر شي) */
export function checkTrain(run: Run, memberId: number): TrainResult {
  const m = run.team.find((x) => x.id === memberId);
  if (run.phase !== 'shop' || !m) return 'invalid';
  if (m.training) return 'away';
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
 * تحذير آخر مكتب: باقي مكتب فاضي واحد، وفيه تخصص من عصر اللعبة الجاية أو اللي بعده ما عندك له أحد (اللي في دورة موجود)،
 * والمرشّح نفسه مو من تخصص ناقص. إذا الناقص أكثر من واحد يقول الأقرب. تحذير بس: التوظيف ينقبل مثل ما هو (قرار المدير، GDD 3أ).
 */
export function lastDeskWarning(run: Run, candidate: Pick<Candidate, 'skill'>): LastDeskWarning | null {
  if (run.phase !== 'shop' || emptyDesks(run).length !== 1) return null;
  const index = run.index + 1;
  const now = eraOf(index);
  const after = ERAS[ERAS.indexOf(now) + 1];
  const missing = (era: Era) => eraSkills(era).filter((s) => !run.team.some((m) => m.skill === s));
  const [soon, later] = [missing(now), after ? missing(after) : []];
  if (soon.includes(candidate.skill) || later.includes(candidate.skill)) return null;
  if (soon.length) return { skill: soon[0], year: null };
  if (!later.length) return null;
  return { skill: later[0], year: yearOf(eraStart(after)) };
}

/** مرشّح يقعد على مكتب فاضي. ما ينخصم شي الحين: راتبه يدخل في مصاريف كل لعبة. */
export function hire(run: Run, candidateId: number, desk: number): HireResult {
  const c = run.candidates.find((x) => x.id === candidateId);
  if (run.phase !== 'shop' || !c || desk < 0 || desk >= hqOf(run).desks) return 'invalid';
  if (!emptyDesks(run).includes(desk)) return 'taken';
  run.team.push({ id: run.team.length, name: c.name, skill: c.skill, stars: c.stars, desk, training: false });
  run.candidates = emptyDesks(run).length ? run.candidates.filter((x) => x !== c) : [];
  return 'ok';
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
  if (yearOf(run.index + 1) < next.opens) return 'early';
  return run.cash < next.price ? 'poor' : 'ok';
}

/** ينتقل للمقر الجاي: مكاتب زيادة فاضية، ومرشّحين عند الباب على طول، والإيجار من اللعبة الجاية. */
export function expand(run: Run): ExpandResult {
  const res = checkExpand(run);
  if (res !== 'ok') return res;
  run.hq++;
  run.cash -= hqOf(run).price;
  run.candidates = dealCandidates(run);
  return 'ok';
}

/** «المشروع الجاي»: السنة تزيد، والطاولة تبدأ من جديد بأغلفة جديدة، واللي عند الباب يروح. */
export function nextProject(run: Run): boolean {
  if (run.phase !== 'shop') return false;
  run.index++;
  run.current = null;
  run.settlement = null;
  run.candidates = [];
  run.covers = dealCovers(run);
  run.phase = 'choose';
  return true;
}

export function hitsOf(run: Run): number {
  return run.shelf.filter((g) => g.hit).length;
}

export type Grade = (typeof GRADES)[number]['id'];

/** عنوان نهاية اللي كمّل الجولة، من عدد ضرباته. */
export function gradeOf(hits: number): Grade {
  return GRADES.find((g) => hits >= g.hits)!.id;
}

/** كم ضربة يحتاج العنوان اللي فوق، أو null إذا هو الأعلى. */
export function nextGradeHits(hits: number): number | null {
  return GRADES.filter((g) => g.hits > hits).pop()?.hits ?? null;
}
