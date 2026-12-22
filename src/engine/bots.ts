/**
 * بوتات تلعب «صناعة لعبة» بدون شاشة، عشان نقيس التوازن.
 * البوت عنده يد وحدة: كل سحبة تاخذ STUDIO.BOT_DRAG_SECONDS قبل ما توصل (مثل الإنسان).
 */
import { RUN, STUDIO } from '../data/balance';
import {
  assign, createProject, isFree, secondsToTicks, SKILLS, step, taskTicks, type Project, type ProjectSetup, type Skill,
} from './project';
import { pick, randInt, seedToState, type RngHolder } from './rng';
import { chooseGenre, createRun, nextProject, settle, type Genre, type Run } from './run';

export interface Move {
  taskId: number;
  employeeId: number;
}

/** يقرر السحبة الجاية، أو null إذا ينتظر. */
export type Policy = (p: Project, rng: RngHolder, dragTicks: number) => Move | null;

/** عشوائي: يعطي أي موظف فاضي أي مهمة. */
export const randomPolicy: Policy = (p, rng) => {
  const free = p.employees.filter(isFree);
  const waiting = p.tasks.filter((t) => t.status === 'waiting');
  if (!free.length || !waiting.length) return null;
  return { employeeId: pick(rng, free).id, taskId: pick(rng, waiting).id };
};

/**
 * متى يخلّص أهل التخصص كل المهام الباقية من هذا اللون لو انتظرناهم؟
 * (بالخطوات من الحين، مع تأخير اليد في كل سحبة.) Infinity إذا ما فيه أحد من التخصص.
 */
export function specialistsFinishTicks(p: Project, skill: Skill, count: number, dragTicks: number): number {
  const specialists = p.employees.filter((e) => e.skill === skill);
  if (!specialists.length) return Infinity;
  const freeAt = specialists.map((e) => (isFree(e) ? 0 : e.workNeeded - e.workDone));
  let hand = 0;
  let end = 0;
  for (let k = 0; k < count; k++) {
    let i = 0;
    for (let j = 1; j < freeAt.length; j++) if (freeAt[j] < freeAt[i]) i = j;
    const start = Math.max(freeAt[i], hand) + dragTicks;
    hand = start;
    freeAt[i] = start + taskTicks(specialists[i], skill);
    end = Math.max(end, freeAt[i]);
  }
  return end;
}

/**
 * ذكي: يعطي اللي من التخصص، وما يعطي من غير التخصص إلا إذا الوقت الباقي
 * ما يكفي ينتظر أهل التخصص (وبشرط إن الغريب يلحق يخلّصها).
 */
export const smartPolicy: Policy = (p, _rng, dragTicks) => {
  const free = p.employees.filter(isFree);
  const waiting = p.tasks.filter((t) => t.status === 'waiting');
  if (!free.length || !waiting.length) return null;

  for (const e of free) {
    const t = waiting.find((w) => w.skill === e.skill);
    if (t) return { employeeId: e.id, taskId: t.id };
  }

  const left = p.totalTicks - p.tick;
  for (const e of free) {
    for (const skill of SKILLS) {
      if (skill === e.skill) continue;
      const tasks = waiting.filter((w) => w.skill === skill);
      if (!tasks.length) continue;
      if (specialistsFinishTicks(p, skill, tasks.length, dragTicks) <= left) continue; // ننتظر أهلها
      if (dragTicks + taskTicks(e, skill) > left) continue; // ما يلحق حتى لو أخذها
      return { employeeId: e.id, taskId: tasks[0].id };
    }
  }
  return null;
};

export interface BotOptions {
  dragSeconds?: number;
  setup?: ProjectSetup;
}

/**
 * يلعب مشروع جاهز لين ينتهي. nextDrag = كم خطوة تاخذ السحبة الجاية،
 * وplanDrag = الوقت اللي يحسب عليه البوت قراره (ما يدري كم بتاخذ سحبته بالضبط).
 */
export function playProject(p: Project, policy: Policy, rng: RngHolder, nextDrag: () => number, planDrag: number): void {
  let pending: (Move & { at: number }) | null = null;
  while (!p.review) {
    for (;;) {
      if (pending) {
        if (p.tick < pending.at) break;
        const res = assign(p, pending.taskId, pending.employeeId);
        pending = null;
        if (res !== 'ok') break;
      }
      const move = policy(p, rng, planDrag);
      if (!move) break;
      pending = { ...move, at: p.tick + nextDrag() };
    }
    step(p);
  }
}

/** يلعب مشروع كامل ببوت ويرجّع المشروع بعد التقييم. */
export function runBot(seed: number, policy: Policy, opts: BotOptions = {}): Project {
  const p = createProject(seed, opts.setup);
  const rng: RngHolder = { rngState: seedToState(seed ^ 0x5bd1e995) };
  const dragTicks = Math.round((opts.dragSeconds ?? STUDIO.BOT_DRAG_SECONDS) * STUDIO.TICKS_PER_SECOND);
  playProject(p, policy, rng, () => dragTicks, dragTicks);
  return p;
}

export interface BotStats {
  /** متوسط درجات النقاد على كل البذور. */
  meanAverage: number;
  /** متوسط الدرجة الأساسية (قبل عشوائية النقاد). */
  meanScore: number;
  hitRate: number;
  meanOffSkill: number;
  meanUnfinished: number;
}

export function botStats(policy: Policy, seeds: readonly number[], opts: BotOptions = {}): BotStats {
  let avg = 0, score = 0, hits = 0, off = 0, unfinished = 0;
  for (const s of seeds) {
    const r = runBot(s, policy, opts).review!;
    avg += r.average;
    score += r.score;
    hits += r.hit ? 1 : 0;
    off += r.offSkill;
    unfinished += r.unfinished;
  }
  const n = seeds.length;
  return { meanAverage: avg / n, meanScore: score / n, hitRate: hits / n, meanOffSkill: off / n, meanUnfinished: unfinished / n };
}

// ----- بوتات الجولة (المرحلة 2أ) -----

/** يختار نوع من الأغلفة المفتوحة. */
export type GenrePolicy = (run: Run, rng: RngHolder) => Genre;

function openGenres(run: Run): Genre[] {
  return run.covers.filter((c) => !c.locked).map((c) => c.genre);
}

/** عشوائي: غلاف عشوائي من المتاح. */
export const randomGenre: GenrePolicy = (run, rng) => pick(rng, openGenres(run));

/** الأنسب: يجرب كل غلاف متاح على نسخة من الجولة، ويختار اللي يطلع له أعلى درجة (التعادل: بالقرعة). */
export const bestGenre: GenrePolicy = (run, rng) => {
  let best: Genre[] = [];
  let bestScore = -1;
  for (const genre of openGenres(run)) {
    const copy: Run = JSON.parse(JSON.stringify(run));
    makeByHand(copy, genre, { rngState: rng.rngState });
    const { score } = copy.current!.project.review!;
    if (score > bestScore) {
      best = [];
      bestScore = score;
    }
    if (score === bestScore) best.push(genre);
  }
  return pick(rng, best);
};

/** يختار النوع ويوزّع مهامه بالبوت الذكي بسرعة الإنسان. */
export function makeByHand(run: Run, genre: Genre, rng: RngHolder): void {
  const min = secondsToTicks(RUN.BOT_DRAG_SECONDS_MIN);
  const max = secondsToTicks(RUN.BOT_DRAG_SECONDS_MAX);
  if (chooseGenre(run, genre) !== 'ok') throw new Error(`النوع ${genre} ما ينختار`);
  playProject(run.current!.project, smartPolicy, rng, () => randInt(rng, min, max), Math.round((min + max) / 2));
}

/** جولة كاملة: يختار بـ genrePolicy، ويوزّع بالذكي بسرعة الإنسان. inShop يدير الدكّان بين المشاريع. */
export function playRun(seed: number, genrePolicy: GenrePolicy, inShop?: (run: Run) => void): Run {
  const run = createRun(seed);
  const rng: RngHolder = { rngState: seedToState(seed ^ 0x5bd1e995) };
  while (!run.outcome) {
    makeByHand(run, genrePolicy(run, rng), rng);
    settle(run);
    if (run.outcome) break;
    inShop?.(run);
    nextProject(run);
  }
  return run;
}

/** نسبة الضربات من كل المشاريع على كل البذور. */
export function runHitRate(runs: readonly Run[]): number {
  const games = runs.flatMap((r) => r.shelf);
  return games.filter((g) => g.hit).length / games.length;
}
