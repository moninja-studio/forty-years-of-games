/**
 * «أربعين سنة ألعاب»: صناعة لعبة واحدة (المرحلة 1).
 *
 * منطق نقي بدون React. الوقت يمشي بخطوات ثابتة (STUDIO.TICKS_PER_SECOND)،
 * فالواجهة تنادي step() من حلقة الإطارات، والبوتات تنادينها في حلقة عادية بدون شاشة.
 * العشوائية كلها من rng.ts ببذرة: نفس البذرة ونفس الحركات = نفس النتيجة.
 */
import { STUDIO } from '../data/balance';
import { FEMALE_NAMES, MALE_NAMES } from '../data/names';
import { randInt, seedToState, shuffle, type RngHolder } from './rng';

export type Skill = 'code' | 'art';
export const SKILLS: readonly Skill[] = ['code', 'art'];

export interface Employee {
  id: number;
  name: string;
  skill: Skill;
  stars: number; // 1..3
  /** المهمة اللي يشتغل عليها الحين، أو null إذا فاضي. */
  taskId: number | null;
  /** خطوات الشغل اللي خلّصها في المهمة الحالية. */
  workDone: number;
  /** خطوات الشغل اللي تحتاجها المهمة الحالية. */
  workNeeded: number;
}

export type TaskStatus = 'waiting' | 'working' | 'done';

export interface Task {
  id: number;
  skill: Skill;
  status: TaskStatus;
  /** مين أخذها (أو null إذا تنتظر). */
  employeeId: number | null;
  /** هل أخذها موظف من تخصصها؟ له معنى بعد ما تنعطى. */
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
  sales: number;
  onSkill: number;
  offSkill: number;
  unfinished: number;
}

export interface Project extends RngHolder {
  seed: number;
  tick: number;
  totalTicks: number;
  employees: Employee[];
  tasks: Task[];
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
  team?: readonly TeamMember[];
  /** قائمة مهام محددة (للاختبارات). بدونها: خلطة عشوائية من balance. */
  tasks?: readonly Skill[];
}

export type AssignResult = 'ok' | 'busy' | 'taken' | 'over' | 'invalid';

export function secondsToTicks(seconds: number): number {
  return Math.round(seconds * STUDIO.TICKS_PER_SECOND);
}

export function ticksToSeconds(ticks: number): number {
  return ticks / STUDIO.TICKS_PER_SECOND;
}

function clampStars(stars: number): number {
  return Math.max(STUDIO.STARS_MIN, Math.min(STUDIO.STARS_MAX, Math.round(stars)));
}

/** كم خطوة يحتاج هذا الموظف عشان يخلّص مهمة من هذا اللون. */
export function taskTicks(emp: Pick<Employee, 'skill' | 'stars'>, skill: Skill): number {
  const base = STUDIO.TASK_SECONDS_BY_STARS[clampStars(emp.stars) - 1];
  const mult = emp.skill === skill ? 1 : STUDIO.OFF_SKILL_TIME_MULT;
  return secondsToTicks(base * mult);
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

  return {
    seed,
    rngState: rng.rngState,
    tick: 0,
    totalTicks: secondsToTicks(setup.seconds ?? STUDIO.PROJECT_SECONDS),
    employees: team.map((m, i) => ({
      id: i,
      name: m.name ?? names[i % names.length],
      skill: m.skill,
      stars: clampStars(m.stars),
      taskId: null,
      workDone: 0,
      workNeeded: 0,
    })),
    tasks: skills.map((skill, i) => ({ id: i, skill, status: 'waiting', employeeId: null, onSkill: false })),
    log: [],
    review: null,
  };
}

export function isOver(p: Project): boolean {
  return p.review !== null;
}

export function isFree(e: Employee): boolean {
  return e.taskId === null;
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
  emp.workNeeded = taskTicks(emp, task.skill);
  p.log.push({ tick: p.tick, taskId: task.id, employeeId: emp.id, onSkill: task.onSkill });
  return 'ok';
}

/** خطوة وقت وحدة: الموظفين يشتغلون، والمخلّص يطير للعبة، وبعدها نشيك على النهاية. */
export function step(p: Project): void {
  if (p.review) return;
  for (const emp of p.employees) {
    if (emp.taskId === null) continue;
    emp.workDone++;
    if (emp.workDone >= emp.workNeeded) {
      p.tasks[emp.taskId].status = 'done';
      emp.taskId = null;
      emp.workDone = 0;
      emp.workNeeded = 0;
    }
  }
  p.tick++;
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

function finish(p: Project): void {
  // اللي ما خلصت تنحسب صفر، والموظفين يوقفون.
  for (const emp of p.employees) {
    emp.taskId = null;
    emp.workDone = 0;
    emp.workNeeded = 0;
  }
  const { points, score } = scoreTasks(p.tasks);
  const critics: number[] = [];
  for (let i = 0; i < STUDIO.CRITICS; i++) {
    critics.push(clampScore(score + randInt(p, -STUDIO.CRITIC_SPREAD, STUDIO.CRITIC_SPREAD)));
  }
  const average = critics.reduce((a, b) => a + b, 0) / critics.length;
  const done = p.tasks.filter((t) => t.status === 'done');
  p.review = {
    score,
    points,
    critics,
    average,
    hit: average >= STUDIO.HIT_AVERAGE,
    sales: Math.round(average * p.tasks.length * STUDIO.SALES_PER_TASK * STUDIO.ERA_SALES_MULT),
    onSkill: done.filter((t) => t.onSkill).length,
    offSkill: done.filter((t) => !t.onSkill).length,
    unfinished: p.tasks.length - done.length,
  };
}

/** كم باقي من الوقت (0..1) لحلقة الوقت. */
export function timeLeftFraction(p: Project): number {
  return Math.max(0, 1 - p.tick / p.totalTicks);
}

/** كم خلّص الموظف من مهمته الحالية (0..1) لحلقة الشغل. */
export function workFraction(e: Employee): number {
  return e.taskId === null || e.workNeeded === 0 ? 0 : Math.min(1, e.workDone / e.workNeeded);
}
