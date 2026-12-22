/**
 * بوتات تلعب اللعبة بدون شاشة، عشان نقيس التوازن.
 * البوت عنده يد وحدة: كل سحبة تاخذ STUDIO.BOT_DRAG_SECONDS قبل ما توصل (مثل الإنسان).
 */
import { ERAS, RUN, STUDIO } from '../data/balance';
import {
  assign, createProject, isFree, secondsToTicks, SKILLS, step, taskTicks, type Project, type ProjectSetup, type Skill,
} from './project';
import { pick, randInt, seedToState, type RngHolder } from './rng';
import {
  billOf, checkTrain, chooseGenre, createRun, emptyDesks, eraSkills, expand, hire, nextHq, nextProject, presentTeam, RUN_PROJECTS,
  salariesOf, salaryOf, settle, train, type Genre, type Run,
} from './run';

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

// ----- بوتات الجولة -----

/** حدود وقت السحبة بالثواني: كل سحبة تاخذ وقت عشوائي بينهم. */
export type HandSpeed = readonly [min: number, max: number];
/** سرعة الإنسان في معايير الوثيقة. */
export const HUMAN_HAND: HandSpeed = [RUN.BOT_DRAG_SECONDS_MIN, RUN.BOT_DRAG_SECONDS_MAX];

/** يختار نوع من الأغلفة المفتوحة. */
export type GenrePolicy = (run: Run, rng: RngHolder, hand: HandSpeed) => Genre;
/** يدير الدكّان بين مشروعين: توسعة وتوظيف وتدريب. */
export type Manager = (run: Run, rng: RngHolder) => void;

function openGenres(run: Run): Genre[] {
  return run.covers.filter((c) => !c.locked).map((c) => c.genre);
}

/** عشوائي: غلاف عشوائي من المتاح. */
export const randomGenre: GenrePolicy = (run, rng) => pick(rng, openGenres(run));

/** الأنسب: يجرب كل غلاف متاح على نسخة من الجولة، ويختار اللي يطلع له أعلى درجة (التعادل: بالقرعة). */
export const bestGenre: GenrePolicy = (run, rng, hand) => {
  let best: Genre[] = [];
  let bestScore = -1;
  for (const genre of openGenres(run)) {
    const copy: Run = JSON.parse(JSON.stringify(run));
    makeByHand(copy, genre, { rngState: rng.rngState }, hand);
    const { score } = copy.current!.project.review!;
    if (score > bestScore) {
      best = [];
      bestScore = score;
    }
    if (score === bestScore) best.push(genre);
  }
  return pick(rng, best);
};

/** يختار النوع ويوزّع مهامه بالبوت الذكي بسرعة اليد. */
export function makeByHand(run: Run, genre: Genre, rng: RngHolder, hand: HandSpeed = HUMAN_HAND): void {
  const [min, max] = hand.map(secondsToTicks);
  if (chooseGenre(run, genre) !== 'ok') throw new Error(`النوع ${genre} ما ينختار`);
  playProject(run.current!.project, smartPolicy, rng, () => randInt(rng, min, max), Math.round((min + max) / 2));
}

/**
 * يدير زين: يوسّع أول ما يقدر ويبقى له احتياطي، ويملأ المكاتب بس يترك آخر مكتب للتخصص الناقص (الصوت)،
 * ويدرّب بس لما تمتلي المكاتب ويبقى احتياطي، واحد له زميل حاضر من تخصصه عشان ما يفضى لون كامل.
 * only = ما يوظف إلا هذا التخصص (بوت «يوظف تخصص واحد بس»).
 */
export const goodManager = (only?: Skill): Manager => (run) => {
  const lastSkills = eraSkills(ERAS[ERAS.length - 1]);
  const missing = (skill: Skill) => !run.team.some((m) => m.skill === skill);
  const canPay = (cost: number, bill: number, reserve: number = RUN.BOT_RESERVE) => run.cash - cost >= bill * reserve;

  const next = nextHq(run);
  if (next && canPay(next.price, salariesOf(run) + next.rent)) expand(run);

  // الناقص أول، وبعده تخصصات العصر حسب ترتيبهم عند الباب
  run.candidates
    .slice()
    .sort((a, b) => Number(missing(b.skill)) - Number(missing(a.skill)))
    .forEach((c) => {
      const empty = emptyDesks(run);
      const keepDesk = !only && empty.length === 1 && !missing(c.skill) && lastSkills.some(missing);
      if (!empty.length || keepDesk || (only && c.skill !== only)) return;
      if (canPay(0, billOf(run) + salaryOf(c))) hire(run, c.id, empty[0]);
    });

  // قبل المحل يدّخر له، وقبل ما تمتلي المكاتب يخلي الفلوس للرواتب
  if (nextHq(run) || emptyDesks(run).length || !canPay(RUN.TRAIN_COST, billOf(run), RUN.BOT_TRAIN_RESERVE)) return;
  const [pupil] = run.team
    .filter((m) => checkTrain(run, m.id) === 'ok' && presentTeam(run).some((o) => o !== m && o.skill === m.skill))
    .sort((a, b) => a.stars - b.stars);
  if (pupil) train(run, pupil.id);
};

/** يصرف كل شي أول ما يقدر، بدون احتياطي: يوسّع، ويوظف أي أحد، ويدرّب كل اللي يقدر عليهم. */
export const spendManager: Manager = (run) => {
  expand(run);
  run.candidates.slice().forEach((c) => hire(run, c.id, emptyDesks(run)[0] ?? -1));
  run.team.forEach((m) => train(run, m.id));
};

export interface RunOptions {
  manager?: Manager;
  hand?: HandSpeed;
  /** يوقف بعد هذا العدد من المشاريع (بدونه: الجولة كاملة). */
  projects?: number;
}

/** جولة: يختار بـ genrePolicy، ويوزّع بالذكي بسرعة اليد، وmanager يدير الدكّان بين المشاريع. */
export function playRun(seed: number, genrePolicy: GenrePolicy, { manager, hand = HUMAN_HAND, projects = RUN_PROJECTS }: RunOptions = {}): Run {
  const run = createRun(seed);
  const rng: RngHolder = { rngState: seedToState(seed ^ 0x5bd1e995) };
  for (;;) {
    makeByHand(run, genrePolicy(run, rng, hand), rng, hand);
    settle(run);
    if (run.outcome || run.shelf.length >= projects) return run;
    manager?.(run, rng);
    nextProject(run);
  }
}

/** نسبة الضربات من كل المشاريع على كل البذور. from = من أي مشروع نعد (العصر الثاني يبدأ من 4). */
export function runHitRate(runs: readonly Run[], from = 0): number {
  const games = runs.flatMap((r) => r.shelf.slice(from));
  return games.filter((g) => g.hit).length / games.length;
}
