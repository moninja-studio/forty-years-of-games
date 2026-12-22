/**
 * «أربعين سنة ألعاب»: الجولة (المرحلة 2أ). سلسلة مشاريع بنفس الموظفين ونفس الفلوس ونفس الرف.
 *
 * منطق نقي فوق project.ts. ترتيب المشروع الواحد:
 *   choose (تلمس غلاف) ← making (المشروع يمشي بـ step) ← settle (المبيعات والرواتب والرف)
 *   ← shop (تدريب) ← nextProject ← choose ...  وآخرها over (إفلاس أو نهاية العصر).
 *
 * العشوائية كلها من حالة الجولة ببذرة: نفس البذرة ونفس الاختيارات والحركات = نفس الجولة بالحرف.
 */
import { ERAS, RUN, STUDIO, type Era, type GenreMix } from '../data/balance';
import { GAME_NAMES } from '../data/gameNames';
import { FEMALE_NAMES, MALE_NAMES } from '../data/names';
import { createProject, SKILLS, type Project, type Skill } from './project';
import { pick, randInt, seedToState, shuffle, type RngHolder } from './rng';

export type Genre = 'racing' | 'adventure' | 'puzzle';

/** موظف دائم: نفس الشخص على نفس المكتب في كل مشروع. */
export interface Member {
  id: number;
  name: string;
  skill: Skill;
  stars: number;
  /** في دورة: يغيب المشروع الجاي، ويرجع بنجمة زيادة. */
  training: boolean;
}

/** غلاف معروض قبل الصناعة. tasks هي نفسها اللي تنكب على الطاولة. */
export interface Cover {
  genre: Genre;
  tasks: Skill[];
  /** نوع آخر مشروع: ما ينختار. */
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
  team: Member[];
  lastGenre: Genre | null;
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

export function yearOf(index: number): number {
  return RUN.START_YEAR + index * RUN.YEARS_PER_PROJECT;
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
 * ما تطابق ولا خلطة من taken (الأغلفة اللي جنبه): لو اتجاه يطابق، تروح في الثاني.
 */
function dealMix(rng: RngHolder, { mix }: GenreMix, total: number, taken: readonly Map<Skill, number>[]): Map<Skill, number> {
  const base = mixCounts(mix, total);
  const skills = [...base.keys()];
  const main = skills.reduce((a, b) => (mix[b]! > mix[a]! ? b : a));
  const moves = skills
    .filter((s) => s !== main)
    .flatMap((other) => [[main, other], [other, main]])
    .map(([from, to]) => new Map(base).set(from, base.get(from)! - 1).set(to, base.get(to)! + 1));
  const same = (a: Map<Skill, number>, b: Map<Skill, number>) => SKILLS.every((s) => (a.get(s) ?? 0) === (b.get(s) ?? 0));
  const free = moves.filter((m) => !taken.some((t) => same(m, t)));
  return pick(rng, free.length ? free : moves);
}

/** أغلفة المشروع الحالي بترتيبها على الشاشة. ولا غلافين بنفس الخلطة، وإلا الاختيار بينهم بلا معنى. */
function dealCovers(run: Run): Cover[] {
  const era = eraOf(run.index);
  const dealt: Map<Skill, number>[] = [];
  return era.genres.map((g) => {
    const counts = dealMix(run, g, era.taskCount, dealt);
    dealt.push(counts);
    return {
      genre: g.genre,
      tasks: shuffle(run, [...counts].flatMap(([skill, n]) => Array<Skill>(n).fill(skill))),
      locked: g.genre === run.lastGenre,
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
    team: [],
    lastGenre: null,
    shelf: [],
    covers: [],
    current: null,
    settlement: null,
    outcome: null,
  };
  const names = shuffle(run, [...MALE_NAMES, ...FEMALE_NAMES]);
  run.team = STUDIO.START_TEAM.map((m, id) => ({ id, name: names[id], skill: m.skill, stars: m.stars, training: false }));
  run.covers = dealCovers(run);
  return run;
}

/** اللي في الدكّان هذا المشروع (الباقي في دورة). ترتيبهم = رقم الموظف داخل Project. */
export function presentTeam(run: Run): Member[] {
  return run.team.filter((m) => !m.training);
}

/** مكتب في مشروع: صاحبه، ورقمه داخل Project (أو null إذا مكتبه فاضي وهو في دورة). */
export interface Seat extends Member {
  employeeId: number | null;
}

/** المكاتب بترتيبها الثابت. نسخة: ما تتغير لما يرجع المتدرب بعد الحساب. */
export function seatsOf(run: Run): Seat[] {
  const present = presentTeam(run);
  return run.team.map((m) => ({ ...m, employeeId: m.training ? null : present.indexOf(m) }));
}

export function chooseGenre(run: Run, genre: Genre): ChooseResult {
  if (run.phase !== 'choose') return 'invalid';
  const cover = run.covers.find((c) => c.genre === genre);
  if (!cover) return 'invalid';
  if (cover.locked) return 'locked';
  const name = dealName(run, genre);
  const project = createProject(randInt(run, 1, 0x7fffffff), {
    seconds: eraOf(run.index).seconds,
    team: presentTeam(run),
    tasks: cover.tasks,
  });
  run.current = { genre, name, project };
  run.phase = 'making';
  return 'ok';
}

export function salariesOf(run: Run): number {
  return run.team.reduce((sum, m) => sum + RUN.SALARY_PER_STAR * m.stars, 0);
}

/**
 * بعد تقييم المشروع: المبيعات تدخل، والرواتب تطلع (على نجوم وقت المشروع، حتى اللي في دورة)،
 * واللعبة تنصف على الرف، والمتدرب يرجع بنجمة. تحت الصفر = إفلاس.
 */
export function settle(run: Run): Settlement {
  const review = run.current?.project.review;
  if (run.phase !== 'making' || !run.current || !review) throw new Error('settle قبل ما يخلص المشروع');
  const { genre, name } = run.current;
  const cashBefore = run.cash;
  const salaries = salariesOf(run);
  run.cash = cashBefore + review.sales - salaries;
  run.shelf.push({ genre, name, year: yearOf(run.index), average: review.average, hit: review.hit });
  run.lastGenre = genre;

  const graduates: number[] = [];
  for (const m of run.team) {
    if (!m.training) continue;
    m.training = false;
    m.stars = Math.min(STUDIO.STARS_MAX, m.stars + 1);
    graduates.push(m.id);
  }

  run.settlement = { sales: review.sales, salaries, cashBefore, cashAfter: run.cash, graduates };
  if (run.cash < 0) run.outcome = 'bankrupt';
  else if (projectsLeft(run) <= 0) run.outcome = 'finished';
  run.phase = run.outcome ? 'over' : 'shop';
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

/** «المشروع الجاي»: السنة تزيد، والطاولة تبدأ من جديد بأغلفة جديدة. */
export function nextProject(run: Run): boolean {
  if (run.phase !== 'shop') return false;
  run.index++;
  run.current = null;
  run.settlement = null;
  run.covers = dealCovers(run);
  run.phase = 'choose';
  return true;
}

export function hitsOf(run: Run): number {
  return run.shelf.filter((g) => g.hit).length;
}
