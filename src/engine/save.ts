/**
 * حفظ الجولة: نص واحد فيه رقم إصدار وحالة الجولة، واسترجاعها بعد ما تنفحص حقل حقل.
 * منطق نقي بدون تخزين ولا متصفح (التخزين نفسه في src/ui/keep.ts).
 *
 * ما ننحفظ إلا بين المشاريع: اختيار، أو دكّان، أو النهاية. المشروع الشغّال ما ينحفظ، واللي قفل وسطه يرجع لاختياره
 * بنفس الأغلفة (العشوائية كلها من rngState المحفوظ، فالباقي يطلع بالحرف).
 */
import { ERAS, HQS, RESEARCH, STUDIO } from '../data/balance';
import { SKILLS, wantedSales, type Skill } from './project';
import { eraOf, LAMPS_MAX, openGenres, researchOpen, RUN_PROJECTS, yearOf, type Genre, type Run } from './run';

/** يزيد كل ما تغيّر شكل Run، أو طالت الجولة (3ب و3ج): الجولة القديمة ما تنفهم على القواعد الجديدة. */
export const SAVE_VERSION = 3;

/** outdated = محفوظة من إصدار ثاني، broken = الملف خربان. الاثنين يعني جولة جديدة. */
export type Loaded = { run: Run } | 'none' | 'outdated' | 'broken';

export function packRun(run: Run): string {
  if (run.phase === 'making') throw new Error('المشروع الشغّال ما ينحفظ');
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

function isShelf(x: unknown, games: number): boolean {
  return (
    isList(x, (g, i) => isObject(g) && isGenre(g.genre) && isText(g.name) && g.year === yearOf(i) && typeof g.average === 'number' && g.average >= STUDIO.SCORE_MIN && g.average <= STUDIO.SCORE_MAX && g.hit === g.average >= STUDIO.HIT_AVERAGE) &&
    x.length === games
  );
}

/** أغلفة المشروع: نفس أنواع عصره بترتيبها، وعدد مهامه، وفيها واحد مفتوح على الأقل. */
function areCovers(x: unknown, index: number): boolean {
  const era = eraOf(index);
  return (
    isList(x, (c, i) => isObject(c) && c.genre === era.genres[i]?.genre && isList(c.tasks, isSkill) && c.tasks.length === era.taskCount && isFlag(c.locked)) &&
    x.length === era.genres.length &&
    x.some((c) => !(c as Fields).locked)
  );
}

/** الجمهور والأبحاث. اللامع لازم يكون مفتوح في اللعبة الجاية على الرف، واللمبات ما تجي إلا من لعبة أو كيس. */
function isStudio(run: Run): boolean {
  const { wanted, lamps, bags, settlement, phase } = run;
  if (!isInt(lamps, settlement?.lamps ?? 0, LAMPS_MAX) || !isInt(bags, 0, phase === 'shop' ? lamps - settlement!.lamps : 0)) return false;
  if (lamps > 0 && !researchOpen(run)) return false;
  return phase === 'over' ? wanted === null : isGenre(wanted) && openGenres(run.shelf).includes(wanted);
}

function isSettlement(x: unknown, cash: unknown, crew: number): boolean {
  if (!isObject(x) || !isInt(x.baseSales, 0) || (x.sales !== x.baseSales && x.sales !== wantedSales(x.baseSales)) || !isInt(x.lamps, 0, RESEARCH.LAMP_AT.length)) return false;
  return [x.sales, x.salaries, x.rent].every((n) => isInt(n, 0)) && isInt(x.cashBefore) && isInt(x.cashAfter) && isInt(cash) && isList(x.graduates, (id) => isInt(id, 0, crew - 1));
}

/** هل هذي حالة ممكن توصلها الجولة فعلاً؟ الحقول وحدها ما تكفي: رف ناقص أو مكتب برا المقر يعطّل الشاشة بعدين. */
function isRun(x: unknown): x is Run {
  if (!isObject(x)) return false;
  const { phase, index, hq, team, outcome, current } = x;
  if (!isInt(x.rngState) || !isInt(x.seed) || !isInt(index, 0, RUN_PROJECTS - 1) || !isInt(hq, 0, HQS.length - 1) || current !== null) return false;
  if (!isTeam(team, HQS[hq].desks) || !areCovers(x.covers, index)) return false;
  const crew = (team as unknown[]).length;
  if (!isList(x.candidates, (c) => isPerson(c)) || !unique((x.candidates as Fields[]).map((c) => c.id))) return false;
  if (phase === 'choose') return isInt(x.cash, 0) && outcome === null && x.settlement === null && x.candidates.length === 0 && isShelf(x.shelf, index);
  if (!isShelf(x.shelf, index + 1) || !isSettlement(x.settlement, x.cash, crew)) return false;
  if (phase === 'shop') return isInt(x.cash, 0) && outcome === null && index < RUN_PROJECTS - 1 && (x.candidates.length === 0 || crew < HQS[hq].desks);
  if (phase !== 'over' || x.candidates.length > 0) return false;
  return outcome === 'bankrupt' ? isInt(x.cash, -Infinity, -1) : outcome === 'finished' && isInt(x.cash, 0) && index === RUN_PROJECTS - 1;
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
