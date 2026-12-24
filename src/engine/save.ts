/**
 * حفظ الجولة: نص واحد فيه رقم إصدار وحالة الجولة، واسترجاعها بعد ما تنفحص حقل حقل.
 * منطق نقي بدون تخزين ولا متصفح (التخزين نفسه في src/ui/keep.ts).
 *
 * ما ننحفظ إلا بين الألعاب: اختيار، أو دكّان، أو النهاية. اللعبة الجارية ما تنحفظ، واللي قفل وسطها يرجع لاختياره بنفس
 * الأغلفة والتاريخ والرصيد، واللي في المركز يبقى فيه. العشوائية كلها من rngState المحفوظ، فالباقي يطلع بالحرف.
 */
import { CONSOLE, ERAS, HQS, RESEARCH, SIZES, STUDIO } from '../data/balance';
import { consoleSales, SKILLS, wantedSales, type Skill } from './project';
import { costAt, eraAt, LAMPS_MAX, monthAt, presentTeam, openGenres, sizeOf, yearAt, type GameSize, type Genre, type Run } from './run';

/** يزيد كل ما تغيّر شكل Run، أو طالت الجولة: الجولة القديمة ما تنفهم على القواعد الجديدة. */
export const SAVE_VERSION = 6;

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

const isSize = (x: unknown): x is GameSize => x === 'normal' || x === 'big';

/**
 * اللي نزل بترتيبه (الرف، وجهازه في مكانه بينهم): كل واحد بدا بعد ما نزل اللي قبله، وأخذ من شهر لين مهلة حجمه في عصره.
 * today = التاريخ. ما فيه سقف للسنين: الجولة تمشي إلين يفلس.
 */
function isShelf(shelf: unknown, device: unknown, today: number): boolean {
  let before = 0;
  if (!Array.isArray(shelf) || (device !== null && !(isObject(device) && device.console === true && isInt(device.released)))) return false;
  const at = device === null ? -1 : shelf.filter((g) => isObject(g) && (g.released as number) < ((device as Fields).released as number)).length;
  const all = device === null ? shelf : [...shelf.slice(0, at), device, ...shelf.slice(at)];
  return isList(all, (g, i) => {
    if (!isObject(g) || !isInt(g.year) || !isInt(g.released, before + 1, today) || !isInt(g.sales, 0)) return false;
    if (i === at ? g.year < CONSOLE.PARTS[CONSOLE.PARTS.length - 1].opens : !isGenre(g.genre) || !isText(g.name) || !isSize(g.size) || (g.size === 'big' && g.year < SIZES.OPENS)) return false;
    const size = i === at ? 'big' : (g.size as GameSize);
    if (typeof g.average !== 'number' || g.average < STUDIO.SCORE_MIN || g.average > STUDIO.SCORE_MAX || g.hit !== g.average >= STUDIO.HIT_AVERAGE) return false;
    // شهر البداية ما ينحفظ، بس سنته تنحفظ: لازم يكون فيها شهر ينفع
    const from = Math.max(before, monthAt(g.year));
    const to = Math.min(g.released - 1, monthAt(g.year + 1) - 1);
    before = g.released;
    return from <= to && g.released - to <= sizeOf(eraAt(from), size).months;
  });
}

/** أغلفة الاختيار: نفس أنواع عصره بترتيبها، وعدد مهامه، وفيها واحد مفتوح على الأقل. */
function areCovers(x: unknown, month: number): boolean {
  const era = eraAt(month);
  return (
    isList(x, (c, i) => isObject(c) && c.genre === era.genres[i]?.genre && isList(c.tasks, isSkill) && c.tasks.length === era.taskCount && isList(c.extra, isSkill) && c.extra.length === (era.big ? era.big.taskCount - era.taskCount : 0) && isFlag(c.locked)) &&
    x.length === era.genres.length &&
    x.some((c) => !(c as Fields).locked)
  );
}

/** اللي في المركز: موجود ومو في دورة، ومعه مركز ومحرك ناقص، وفيه غيره حاضر. */
function isResearcher(run: Run): boolean {
  const { researcher, centre, lamps, team, phase } = run;
  if (researcher === null) return true;
  if (!isInt(researcher, 0, team.length - 1) || team[researcher].training) return false;
  return centre && lamps < LAMPS_MAX && phase !== 'over' && presentTeam(run).length > 0;
}

/** المركز واللمبات والقطع واللامع. اللمبات ما تجي إلا من موظف غاب لعبة، واللامع لازم يكون مفتوح في اللعبة الجاية. */
function isStudio(run: Run): boolean {
  const { wanted, centre, lamps, parts, jobs, shelf, device, chance, settlement, month, phase } = run;
  if (jobs !== shelf.length + Number(device !== null) || (device && parts < CONSOLE.PARTS.length) || !isFlag(centre) || !isInt(lamps, 0, Math.min(LAMPS_MAX, jobs * RESEARCH.LAMPS)) || (lamps > 0 && !centre) || !isResearcher(run)) return false;
  if (centre && yearAt(month) < RESEARCH.OPENS) return false;
  if (parts > 0 && (!centre || yearAt(month) < CONSOLE.PARTS[parts - 1].opens)) return false;
  if (month !== Math.max(0, shelf.at(-1)?.released ?? 0, device?.released ?? 0)) return false; // التاريخ ما يمشي إلا باللعب
  // البنك يدفع مرتين بالكثير: يوم الفرصة الأخيرة (وتصير now)، ويوم ضربتها
  if (!['ready', 'now', 'used'].includes(chance) || (settlement && settlement.bank > 0 && chance === 'ready')) return false;
  if (settlement && chance === 'now' && settlement.bank === 0) return false;
  return phase === 'over' ? wanted === null : isGenre(wanted) && openGenres(shelf, eraAt(month)).includes(wanted);
}

function isSettlement(x: unknown, run: Fields, crew: number): boolean {
  if (!isObject(x) || !isInt(x.months, 1, run.month as number)) return false;
  if (![x.income, x.sales, x.baseSales, x.salaries, x.rent, x.cost, x.bank].every((n) => isInt(n, 0)) || !isInt(x.cashBefore, 0) || !isInt(x.cashAfter) || !isInt(run.cash)) return false;
  // القطع اللي انشرت بعد الحساب ما زادت مبيعاته: أي عدد لين اللي عنده
  const base = x.baseSales as number;
  if (!Array.from({ length: (run.parts as number) + 1 }, (_, k) => k).some((k) => x.sales === consoleSales(base, k) || x.sales === consoleSales(wantedSales(base), k))) return false;
  if (x.cashAfter !== (x.cashBefore as number) + (x.sales as number) - (x.salaries as number) - (x.rent as number) - (x.cost as number) + (x.bank as number)) return false;
  if ((x.bank as number) > 0 && x.cashAfter !== 0) return false; // البنك يرجّعه لصفر بالضبط
  // كل رجعة من المركز بلمباتها كاملة، إلا اللي كمّلت المحرك
  if (x.researcher === null ? x.lamps !== 0 : !isInt(x.researcher, 0, crew - 1) || !isInt(x.lamps, 1, Math.min(RESEARCH.LAMPS, run.lamps as number)) || (x.lamps < RESEARCH.LAMPS && run.lamps !== LAMPS_MAX)) return false;
  return isList(x.graduates, (id) => isInt(id, 0, crew - 1));
}

/** هل هذي حالة ممكن توصلها الجولة فعلاً؟ الحقول وحدها ما تكفي: رف من المستقبل أو مكتب برا المقر يعطّل الشاشة بعدين. */
function isRun(x: unknown): x is Run {
  if (!isObject(x)) return false;
  const { phase, month, hq, team, outcome, shelf, device, settlement } = x;
  if (!isInt(x.rngState) || !isInt(x.seed) || !isInt(x.jobs, 0) || !isInt(month, 0) || !isInt(hq, 0, HQS.length - 1) || !isInt(x.parts, 0, CONSOLE.PARTS.length) || x.current !== null) return false;
  if (!isTeam(team, HQS[hq].desks) || !isShelf(shelf, device, month)) return false;
  const crew = (team as unknown[]).length;
  if (!isList(x.candidates, (c) => isPerson(c)) || !unique((x.candidates as Fields[]).map((c) => c.id))) return false;
  if (phase === 'choose') return isInt(x.cash, 0) && outcome === null && settlement === null && x.candidates.length === 0 && areCovers(x.covers, month);
  // الدكّان والنهاية: الأغلفة ما انعرضت لسه، وآخر شغلة محسوبة، وهي آخر شي نزل
  if (!isList(x.covers, () => false) || !isSettlement(settlement, x, crew)) return false;
  const last = [...(shelf as Fields[]), ...(device ? [device as Fields] : [])].find((g) => g.released === month);
  if (!last || last.sales !== (settlement as Fields).sales) return false;
  const fee = last.console || last.hit ? 0 : costAt(last.year as number, last.size as GameSize);
  if ((settlement as Fields).cost !== fee && !((settlement as Fields).cost === 0 && x.chance === 'used')) return false; // لعبة الفرصة الأخيرة ببلاش
  if (phase === 'shop') return isInt(x.cash, 0) && outcome === null && (x.candidates.length === 0 || crew < HQS[hq].desks);
  if (phase !== 'over' || x.candidates.length > 0) return false;
  // تحت الصفر بعد ما راحت الفرصة، أو ما ضرب فيها
  return outcome === 'bankrupt' && x.chance === 'used' && (isInt(x.cash, -Infinity, -1) || !last.hit);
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
