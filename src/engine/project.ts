/**
 * «أربعين سنة ألعاب»: صناعة لعبة واحدة.
 *
 * منطق نقي بدون React. الوقت يمشي بخطوات ثابتة (STUDIO.TICKS_PER_SECOND)،
 * فالواجهة تنادي step() من حلقة الإطارات، والبوتات تنادينها في حلقة عادية بدون شاشة.
 * العشوائية كلها من rng.ts ببذرة: نفس البذرة ونفس الحركات = نفس النتيجة.
 */
import { AUDIENCE, RESEARCH, STUDIO } from '../data/balance';
import { FEMALE_NAMES, MALE_NAMES } from '../data/names';
import { nextFloat, randInt, seedToState, shuffle, streamOf, type RngHolder } from './rng';

export type Skill = 'code' | 'art' | 'sound' | 'story';
/** بترتيب دخولهم اللعبة. */
export const SKILLS: readonly Skill[] = ['code', 'art', 'sound', 'story'];

export interface Employee {
  id: number;
  name: string;
  skill: Skill;
  stars: number; // 1..3
  /** المهمة اللي يشتغل عليها الحين، أو null إذا فاضي أو معه لمبة. */
  taskId: number | null;
  /** يشتغل على لمبة أبحاث. */
  onLamp: boolean;
  /** خطوات الشغل اللي خلّصها في المهمة (أو اللمبة) الحالية. */
  workDone: number;
  /** خطوات الشغل اللي تحتاجها المهمة (أو اللمبة) الحالية. */
  workNeeded: number;
}

export type TaskStatus = 'waiting' | 'working' | 'done';

export interface Task {
  id: number;
  skill: Skill;
  status: TaskStatus;
  /** مين أخذها. null = تنتظر، أو خلّصها المحرك. */
  employeeId: number | null;
  /** متقنة: أخذها موظف من تخصصها، أو المحرك. له معنى بعد ما تنعطى. */
  onSkill: boolean;
}

/** سحبة مقبولة: مين أخذ وش ومتى. */
export interface Assignment {
  tick: number;
  taskId: number;
  employeeId: number;
  onSkill: boolean;
}

export interface Review {
  /** الدرجة = تقريب(10 × النقاط ÷ عدد المهام). */
  score: number;
  points: number;
  critics: number[];
  /** متوسط درجات النقاد (بدون تقريب). */
  average: number;
  hit: boolean;
  /** المبيعات العادية، قبل نطة الجمهور. */
  baseSales: number;
  sales: number;
  onSkill: number;
  offSkill: number;
  unfinished: number;
}

/** لمبات الأبحاث في لعبة وحدة. وحدة بالكثير منوّرة في نفس الوقت. */
export interface Lamps {
  /** متى تنوّر كل وحدة (بالخطوات)، بالترتيب. */
  at: readonly number[];
  /** المنوّرة الحين، أو الجاية. */
  next: number;
  /** بيد اللاعب: ما تطفي لين يفلتها. */
  held: boolean;
  /** كم لمبة أخذها الفريق. تنحسب أول ما ياخذها الموظف. */
  caught: number;
}

export interface Project extends RngHolder {
  seed: number;
  tick: number;
  totalTicks: number;
  /** مضاعف المبيعات حسب العصر. */
  salesMult: number;
  /** الجمهور يبيها (الغلاف اللامع): المبيعات × AUDIENCE.SALES_MULT. */
  wanted: boolean;
  /** طول المهمة حسب العصر: ينضرب في مدة كل مهمة. */
  taskLength: number;
  employees: Employee[];
  tasks: Task[];
  lamps: Lamps;
  /** شحنات المحرك الباقية: كل وحدة تخلّص مهمة. */
  charges: number;
  log: Assignment[];
  /** null أثناء الصناعة؛ تنحسب أول ما تخلص المهام أو يخلص الوقت. */
  review: Review | null;
}

export interface TeamMember {
  skill: Skill;
  stars: number;
  name?: string;
}

export interface ProjectSetup {
  seconds?: number;
  /** مضاعف المبيعات (بدونه 1). */
  salesMult?: number;
  wanted?: boolean;
  /** طول المهمة (بدونه 1). */
  taskLength?: number;
  /** كم لمبة ناقصة للأبحاث: ما ينوّر أكثر منها بعد ما تنمسك. بدونها ما تنوّر ولا وحدة. */
  lampsWanted?: number;
  /** شحنات المحرك (بدونها صفر). */
  charges?: number;
  team?: readonly TeamMember[];
  /** قائمة مهام محددة (للاختبارات). بدونها: خلطة عشوائية من balance. */
  tasks?: readonly Skill[];
}

export type AssignResult = 'ok' | 'busy' | 'taken' | 'over' | 'invalid';
/** off = اللمبة مو منوّرة. */
export type LampResult = 'ok' | 'busy' | 'off' | 'over' | 'invalid';
/** empty = ما بقى فيه شحنة (أو ما فيه محرك). */
export type EngineResult = 'ok' | 'empty' | 'taken' | 'over' | 'invalid';

/** البوتات تناديها ملايين المرات، وjest يقرا Math من برا ببطء: ثلث وقت الاختبارات كان هنا. */
const { max, min, round } = Math;

export function secondsToTicks(seconds: number): number {
  return round(seconds * STUDIO.TICKS_PER_SECOND);
}

function clampStars(stars: number): number {
  return max(STUDIO.STARS_MIN, min(STUDIO.STARS_MAX, round(stars)));
}

/** كم خطوة يحتاج هذا الموظف عشان يخلّص مهمة من هذا اللون. length = طول المهمة في هذا العصر. */
export function taskTicks(emp: Pick<Employee, 'skill' | 'stars'>, skill: Skill, length: number): number {
  const base = STUDIO.TASK_SECONDS_BY_STARS[clampStars(emp.stars) - 1];
  const mult = emp.skill === skill ? 1 : STUDIO.OFF_SKILL_TIME_MULT;
  return secondsToTicks(base * mult * length);
}

/** اللمبة تاخذ من الموظف وقت مهمة من تخصصه، مهما كان لونه. */
export function lampTicks(emp: Pick<Employee, 'skill' | 'stars'>, length: number): number {
  return round(taskTicks(emp, emp.skill, length) * RESEARCH.LAMP_LENGTH);
}

const LAMP_ON = secondsToTicks(RESEARCH.LAMP_SECONDS);

/** مواعيد اللمبات. من مجرى لحاله، فالنقاد والأسماء ما يتغيرون معها. */
function lampTimes(seed: number, totalTicks: number, count: number): number[] {
  const rng = streamOf(seed, 0, 2);
  return RESEARCH.LAMP_AT.slice(0, count).map((at) => round(at * totalTicks + secondsToTicks(RESEARCH.LAMP_JITTER) * (nextFloat(rng) * 2 - 1)));
}

export function createProject(seed: number, setup: ProjectSetup = {}): Project {
  const rng: RngHolder = { rngState: seedToState(seed) };

  let skills: Skill[];
  if (setup.tasks) {
    skills = setup.tasks.slice();
  } else {
    const art = randInt(rng, STUDIO.ART_TASKS_MIN, STUDIO.ART_TASKS_MAX);
    const list: Skill[] = [];
    for (let i = 0; i < STUDIO.TASK_COUNT; i++) list.push(i < art ? 'art' : 'code');
    skills = shuffle(rng, list);
  }

  const team: readonly TeamMember[] = setup.team ?? STUDIO.START_TEAM;
  const names = shuffle(rng, [...MALE_NAMES, ...FEMALE_NAMES]);
  const totalTicks = secondsToTicks(setup.seconds ?? STUDIO.PROJECT_SECONDS);

  return {
    seed,
    rngState: rng.rngState,
    tick: 0,
    totalTicks,
    salesMult: setup.salesMult ?? 1,
    wanted: setup.wanted ?? false,
    taskLength: setup.taskLength ?? 1,
    employees: team.map((m, i) => ({
      id: i,
      name: m.name ?? names[i % names.length],
      skill: m.skill,
      stars: clampStars(m.stars),
      taskId: null,
      onLamp: false,
      workDone: 0,
      workNeeded: 0,
    })),
    tasks: skills.map((skill, i) => ({ id: i, skill, status: 'waiting', employeeId: null, onSkill: false })),
    lamps: { at: lampTimes(seed, totalTicks, setup.lampsWanted ?? 0), next: 0, held: false, caught: 0 },
    charges: setup.charges ?? 0,
    log: [],
    review: null,
  };
}

export function isFree(e: Employee): boolean {
  return e.taskId === null && !e.onLamp;
}

/** هل تنقبل هذي السحبة؟ (بدون ما تغيّر شي) */
export function checkAssign(p: Project, taskId: number, employeeId: number): AssignResult {
  if (p.review) return 'over';
  const task = p.tasks[taskId];
  const emp = p.employees[employeeId];
  if (!task || !emp) return 'invalid';
  if (task.status !== 'waiting') return 'taken';
  if (!isFree(emp)) return 'busy';
  return 'ok';
}

/** القاعدة 1: المشغول ما ياخذ. ترجع 'ok' إذا انقبلت، وإلا السبب والمهمة ترجع مكانها. */
export function assign(p: Project, taskId: number, employeeId: number): AssignResult {
  const res = checkAssign(p, taskId, employeeId);
  if (res !== 'ok') return res;
  const task = p.tasks[taskId];
  const emp = p.employees[employeeId];
  task.status = 'working';
  task.employeeId = emp.id;
  task.onSkill = task.skill === emp.skill;
  emp.taskId = task.id;
  emp.workDone = 0;
  emp.workNeeded = taskTicks(emp, task.skill, p.taskLength);
  p.log.push({ tick: p.tick, taskId: task.id, employeeId: emp.id, onSkill: task.onSkill });
  return 'ok';
}

/** هل فيه لمبة منوّرة الحين (على الشاشة أو بيد اللاعب)؟ */
export function lampOn(p: Project): boolean {
  const { at, next, held } = p.lamps;
  return !p.review && next < at.length && p.tick >= at[next] && (held || p.tick < at[next] + LAMP_ON);
}

/** مسك اللمبة: ما تطفي وهي بيده. */
export function grabLamp(p: Project): boolean {
  if (!lampOn(p)) return false;
  p.lamps.held = true;
  return true;
}

/** أفلتها بدون ما ياخذها أحد: ترجع مكانها لو باقي من وقتها، وإلا تطفي. */
export function dropLamp(p: Project): void {
  p.lamps.held = false;
  expireLamps(p);
}

function expireLamps({ lamps, tick }: Project): void {
  while (!lamps.held && lamps.next < lamps.at.length && tick >= lamps.at[lamps.next] + LAMP_ON) lamps.next++;
}

/** اللمبة لأي موظف فاضي، أي لون. تنحسب من لحظتها، ويبقى مشغول لين يخلّصها. المشغول يرفضها وتبقى بيد اللاعب لين dropLamp. */
export function assignLamp(p: Project, employeeId: number): LampResult {
  if (p.review) return 'over';
  const emp = p.employees[employeeId];
  if (!emp) return 'invalid';
  if (!lampOn(p)) return 'off';
  if (!isFree(emp)) return 'busy';
  emp.onLamp = true;
  emp.workDone = 0;
  emp.workNeeded = lampTicks(emp, p.taskLength);
  p.lamps.caught++;
  p.lamps.held = false;
  p.lamps.next++;
  return 'ok';
}

/** المحرك يخلّص أي مهمة تنتظر بنفس اللحظة، متقنة، وتنقص شحنة. */
export function feedEngine(p: Project, taskId: number): EngineResult {
  if (p.review) return 'over';
  const task = p.tasks[taskId];
  if (!task) return 'invalid';
  if (task.status !== 'waiting') return 'taken';
  if (p.charges <= 0) return 'empty';
  p.charges--;
  task.status = 'done';
  task.onSkill = true;
  return 'ok';
}

function rest(emp: Employee): void {
  emp.taskId = null;
  emp.onLamp = false;
  emp.workDone = 0;
  emp.workNeeded = 0;
}

/** خطوة وقت وحدة: الموظفين يشتغلون، والمخلّص يطير للعبة، وبعدها نشيك على النهاية. */
export function step(p: Project): void {
  if (p.review) return;
  for (const emp of p.employees) {
    if (isFree(emp)) continue;
    emp.workDone++;
    if (emp.workDone >= emp.workNeeded) {
      if (emp.taskId !== null) p.tasks[emp.taskId].status = 'done';
      rest(emp);
    }
  }
  p.tick++;
  expireLamps(p);
  if (p.tick >= p.totalTicks || p.tasks.every((t) => t.status === 'done')) finish(p);
}

export function advance(p: Project, ticks: number): void {
  for (let i = 0; i < ticks && !p.review; i++) step(p);
}

/** القاعدة 3: المتقن نقطة، والعادي نص نقطة، واللي ما خلص صفر. */
export function scoreTasks(tasks: readonly Task[]): { points: number; score: number } {
  let points = 0;
  for (const t of tasks) {
    if (t.status !== 'done') continue;
    points += t.onSkill ? STUDIO.ON_SKILL_POINTS : STUDIO.OFF_SKILL_POINTS;
  }
  const score = tasks.length ? Math.round((10 * points) / tasks.length) : 0;
  return { points, score };
}

function clampScore(n: number): number {
  return Math.max(STUDIO.SCORE_MIN, Math.min(STUDIO.SCORE_MAX, n));
}

/** مبيعات لعبة متوسط نقادها average، والجمهور ما طلبها. */
export function salesFor(average: number, tasks: number, salesMult: number): number {
  const bonus = average >= STUDIO.HIT_AVERAGE ? STUDIO.HIT_SALES_MULT : 1;
  return Math.round(average * tasks * STUDIO.SALES_PER_TASK * salesMult * bonus);
}

/** اللامعة تبيع مرة ونص من الرقم اللي يشوفه اللاعب (المقرّب)، ضربت أو ما ضربت. */
export const wantedSales = (sales: number): number => Math.round(sales * AUDIENCE.SALES_MULT);

function finish(p: Project): void {
  // اللي ما خلصت تنحسب صفر، والموظفين يوقفون.
  p.employees.forEach(rest);
  const { points, score } = scoreTasks(p.tasks);
  const critics: number[] = [];
  for (let i = 0; i < STUDIO.CRITICS; i++) {
    critics.push(clampScore(score + randInt(p, -STUDIO.CRITIC_SPREAD, STUDIO.CRITIC_SPREAD)));
  }
  const average = critics.reduce((a, b) => a + b, 0) / critics.length;
  const done = p.tasks.filter((t) => t.status === 'done');
  const baseSales = salesFor(average, p.tasks.length, p.salesMult);
  p.review = {
    score,
    points,
    critics,
    average,
    hit: average >= STUDIO.HIT_AVERAGE,
    baseSales,
    sales: p.wanted ? wantedSales(baseSales) : baseSales,
    onSkill: done.filter((t) => t.onSkill).length,
    offSkill: done.filter((t) => !t.onSkill).length,
    unfinished: p.tasks.length - done.length,
  };
}
