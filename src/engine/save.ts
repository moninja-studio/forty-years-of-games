/**
 * حفظ الجولة: نص واحد فيه رقم إصدار وحالة الجولة، واسترجاعها بعد ما تنفحص حقل حقل.
 * منطق نقي بدون تخزين ولا متصفح (التخزين نفسه في src/ui/keep.ts).
 *
 * ما ننحفظ إلا بين الألعاب: اختيار، أو دكّان، أو النهاية. اللعبة الجارية ما تنحفظ، واللي قفل وسطها يرجع لاختياره بنفس
 * الأغلفة والتاريخ والرصيد، واللي في المركز يبقى فيه. العشوائية كلها من rngState المحفوظ، فالباقي يطلع بالحرف.
 */
import { CONSOLE, ERAS, HQS, RESEARCH, STUDIO } from '../data/balance';
import { consoleSales, SKILLS, wantedSales, type Skill } from './project';
import { END_MONTH, eraAt, isLastGame, LAMPS_MAX, monthAt, presentTeam, openGenres, yearAt, type Genre, type Run } from './run';

/** يزيد كل ما تغيّر شكل Run، أو طالت الجولة: الجولة القديمة ما تنفهم على القواعد الجديدة. */
export const SAVE_VERSION = 5;

/** آخر شهر توصله جولة: آخر لعبة تبدأ في ديسمبر 2007 وتاخذ مهلتها. */
const LAST_MONTH = END_MONTH - 1 + ERAS[ERAS.length - 1].months;

/** outdated = محفوظة من إصدار ثاني، broken = الملف خربان. الاثنين يعني جولة جديدة. */
export type Loaded = { run: Run } | 'none' | 'outdated' | 'broken';

export function packRun(run: Run): string {
  if (run.phase === 'making') throw new Error('الشغلة الجارية ما تنحفظ');
  return JSON.stringify({ v: SAVE_VERSION, run: { ...run, current: null } });
}

type Fields = Record<string, unknown>;
const isObject = (x: unknown): x is Fields => typeof x === 'object' && x !== null && !Array.isArray(x);
const isInt = (x: unknown, min = -Infinity, max = Infinity): x is number => Number.isSafeInteger(x) && (x as number) >= min && (x as number) <= max;
const isText = (x: unknown): x is string => typeof x === 'string' && x.length > 0;
const isFlag = (x: unknown): x is boolean => typeof x === 'boolean';
const isSkill = (x: unknown): x is Skill => SKILLS.includes(x as Skill);
const isList = (x: unknown, ok: (item: unknown, i: number) => boolean): x is unknown[] => Array.isArray(x) && x.every(ok);
const unique = (xs: readonly unknown[]) => new Set(xs).size === xs.length;

const GENRES = new Set<unknown>(ERAS.flatMap((e) => e.genres.map((g) => g.genre)));
const isGenre = (x: unknown): x is Genre => GENRES.has(x);

const isPerson = (x: unknown): x is Fields => isObject(x) && isInt(x.id, 0) && isText(x.name) && isSkill(x.skill) && isInt(x.stars, STUDIO.STARS_MIN, STUDIO.STARS_MAX);

function isTeam(x: unknown, desks: number): boolean {
  // رقم الموظف = مكانه في القائمة: الدكّان يعتمد عليه
  if (!isList(x, (m, i) => isPerson(m) && m.id === i && isInt(m.desk, 0, desks - 1) && isFlag(m.training))) return false;
  const team = x as unknown as Fields[];
  return team.length > 0 && unique(team.map((m) => m.desk)) && team.some((m) => !m.training);
}

/** الرف بترتيب نزوله: كل لعبة بدت بعد ما نزلت اللي قبلها، وأخذت من شهر لين مهلة عصرها. today = التاريخ. */
function isShelf(x: unknown, today: number): boolean {
  let before = 0;
  return isList(x, (g) => {
    if (!isObject(g) || !isGenre(g.genre) || !isText(g.name) || !isInt(g.year) || !isInt(g.released, before + 1, today) || !isInt(g.sales, 0)) return false;
    if (typeof g.average !== 'number' || g.average < STUDIO.SCORE_MIN || g.average > STUDIO.SCORE_MAX || g.hit !== g.average >= STUDIO.HIT_AVERAGE) return false;
    // شهر البداية ما ينحفظ، بس سنته تنحفظ: لازم يكون فيها شهر ينفع
    const from = Math.max(before, monthAt(g.year));
    const to = Math.min(g.released - 1, monthAt(g.year + 1) - 1);
    before = g.released;
    return from <= to && g.released - to <= eraAt(from).months;
  });
}

/** أغلفة الاختيار: نفس أنواع عصره بترتيبها، وعدد مهامه، وفيها واحد مفتوح على الأقل. */
function areCovers(x: unknown, month: number): boolean {
  const era = eraAt(month);
  return (
    isList(x, (c, i) => isObject(c) && c.genre === era.genres[i]?.genre && isList(c.tasks, isSkill) && c.tasks.length === era.taskCount && isFlag(c.locked)) &&
    x.length === era.genres.length &&
    x.some((c) => !(c as Fields).locked)
  );
}

/** اللي في المركز: موجود ومو في دورة، ومعه مركز ومحرك ناقص، وفيه غيره حاضر، والجاية مو آخر لعبة. */
function isResearcher(run: Run): boolean {
  const { researcher, centre, lamps, team, phase } = run;
  if (researcher === null) return true;
  if (!isInt(researcher, 0, team.length - 1) || team[researcher].training) return false;
  return centre && lamps < LAMPS_MAX && phase !== 'over' && !isLastGame(run) && presentTeam(run).length > 0;
}

/** المركز واللمبات والقطع واللامع. اللمبات ما تجي إلا من موظف غاب لعبة، واللامع لازم يكون مفتوح في اللعبة الجاية. */
function isStudio(run: Run): boolean {
  const { wanted, centre, lamps, parts, jobs, shelf, month, phase } = run;
  if (jobs !== shelf.length || !isFlag(centre) || !isInt(lamps, 0, Math.min(LAMPS_MAX, jobs * RESEARCH.LAMPS)) || (lamps > 0 && !centre) || !isResearcher(run)) return false;
  if (centre && yearAt(month) < RESEARCH.OPENS) return false;
  if (parts > 0 && (!centre || yearAt(month) < CONSOLE.PARTS[parts - 1].opens)) return false;
  if (month !== (shelf.at(-1)?.released ?? 0)) return false; // التاريخ ما يمشي إلا باللعب
  return phase === 'over' ? wanted === null : isGenre(wanted) && openGenres(shelf, eraAt(month)).includes(wanted);
}

function isSettlement(x: unknown, run: Fields, crew: number): boolean {
  if (!isObject(x) || !isInt(x.months, 1, run.month as number)) return false;
  if (![x.income, x.sales, x.baseSales, x.salaries, x.rent].every((n) => isInt(n, 0)) || !isInt(x.cashBefore, 0) || !isInt(x.cashAfter) || !isInt(run.cash)) return false;
  // القطع اللي انشرت بعد الحساب ما زادت مبيعاته: أي عدد لين اللي عنده
  const base = x.baseSales as number;
  if (!Array.from({ length: (run.parts as number) + 1 }, (_, k) => k).some((k) => x.sales === consoleSales(base, k) || x.sales === consoleSales(wantedSales(base), k))) return false;
  if (x.cashAfter !== (x.cashBefore as number) + (x.sales as number) - (x.salaries as number) - (x.rent as number)) return false;
  // كل رجعة من المركز بلمباتها كاملة، إلا اللي كمّلت المحرك
  if (x.researcher === null ? x.lamps !== 0 : !isInt(x.researcher, 0, crew - 1) || !isInt(x.lamps, 1, Math.min(RESEARCH.LAMPS, run.lamps as number)) || (x.lamps < RESEARCH.LAMPS && run.lamps !== LAMPS_MAX)) return false;
  return isList(x.graduates, (id) => isInt(id, 0, crew - 1));
}

/** هل هذي حالة ممكن توصلها الجولة فعلاً؟ الحقول وحدها ما تكفي: رف من المستقبل أو مكتب برا المقر يعطّل الشاشة بعدين. */
function isRun(x: unknown): x is Run {
  if (!isObject(x)) return false;
  const { phase, month, hq, team, outcome, shelf, settlement } = x;
  if (!isInt(x.rngState) || !isInt(x.seed) || !isInt(x.jobs, 0) || !isInt(month, 0, LAST_MONTH) || !isInt(hq, 0, HQS.length - 1) || !isInt(x.parts, 0, CONSOLE.PARTS.length) || x.current !== null) return false;
  if (!isTeam(team, HQS[hq].desks) || !isShelf(shelf, month)) return false;
  const crew = (team as unknown[]).length;
  if (!isList(x.candidates, (c) => isPerson(c)) || !unique((x.candidates as Fields[]).map((c) => c.id))) return false;
  if (phase === 'choose') return isInt(x.cash, 0) && outcome === null && settlement === null && x.candidates.length === 0 && month < END_MONTH && areCovers(x.covers, month);
  // الدكّان والنهاية: الأغلفة ما انعرضت لسه، وآخر لعبة محسوبة، وهي آخر الرف
  if (!isList(x.covers, () => false) || !isSettlement(settlement, x, crew)) return false;
  const last = (shelf as Fields[]).at(-1);
  if (last?.sales !== (settlement as Fields).sales) return false;
  if (phase === 'shop') return isInt(x.cash, 0) && outcome === null && month < END_MONTH && (x.candidates.length === 0 || crew < HQS[hq].desks);
  if (phase !== 'over' || x.candidates.length > 0) return false;
  return outcome === 'bankrupt' ? isInt(x.cash, -Infinity, -1) : outcome === 'finished' && isInt(x.cash, 0);
}

export function unpackRun(text: string | null | undefined): Loaded {
  if (text === null || text === undefined || text === '') return 'none';
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return 'broken';
  }
  if (!isObject(data) || !isInt(data.v)) return 'broken';
  if (data.v !== SAVE_VERSION) return 'outdated';
  return isRun(data.run) && isStudio(data.run) ? { run: data.run } : 'broken';
}
