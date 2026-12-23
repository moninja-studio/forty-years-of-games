/**
 * بوتات تلعب اللعبة بدون شاشة، عشان نقيس التوازن.
 * البوت عنده يد وحدة: كل سحبة تاخذ STUDIO.BOT_DRAG_SECONDS قبل ما توصل (مثل الإنسان).
 */
import { ERAS, HQS, RUN, STUDIO } from '../data/balance';
import {
  assign, assignLamp, createProject, grabLamp, isFree, lampOn, secondsToTicks, SKILLS, step, taskTicks, feedEngine, type Project, type ProjectSetup, type Skill,
} from './project';
import { pick, randInt, seedToState, type RngHolder } from './rng';
import {
  bagPrice, billOf, buyBag, checkBag, checkTrain, chooseGenre, createRun, emptyDesks, eraOfYear, eraSkills, expand, hire, nextHq, nextProject, presentTeam, RUN_PROJECTS,
  salariesOf, salaryOf, settle, train, yearOf, type Genre, type Run,
} from './run';

/** سحبة: مهمة لموظف، أو مهمة للمحرك، أو اللمبة لموظف. */
export type Move = { taskId: number; employeeId: number } | { taskId: number; employeeId: 'engine' } | { taskId: 'lamp'; employeeId: number };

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
  const work = specialists.map((e) => taskTicks(e, skill, p.taskLength));
  let hand = 0;
  let end = 0;
  for (let k = 0; k < count; k++) {
    let i = 0;
    for (let j = 1; j < freeAt.length; j++) if (freeAt[j] < freeAt[i]) i = j;
    const start = (freeAt[i] > hand ? freeAt[i] : hand) + dragTicks;
    hand = start;
    freeAt[i] = start + work[i];
    if (freeAt[i] > end) end = freeAt[i];
  }
  return end;
}

/**
 * ذكي: يعطي اللي من التخصص، وما يعطي من غير التخصص إلا إذا الوقت الباقي
 * ما يكفي ينتظر أهل التخصص (وبشرط إن الغريب يلحق يخلّصها).
 */
export const smartPolicy: Policy = (p, _rng, dragTicks) => {
  if (!p.employees.some(isFree)) return null; // ينادى كل خطوة: أغلب الوقت كلهم مشغولين
  const waiting = p.tasks.filter((t) => t.status === 'waiting');
  if (!waiting.length) return null;
  const free = p.employees.filter(isFree);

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
      if (dragTicks + taskTicks(e, skill, p.taskLength) > left) continue; // ما يلحق حتى لو أخذها
      return { employeeId: e.id, taskId: tasks[0].id };
    }
  }
  return null;
};

/** اللمبة: يتركها، أو كل لمبة لأول موظف فاضي، أو بس إذا الموظف الفاضي ما له مهمة تنتظر من لونه. */
export type LampStyle = 'none' | 'all' | 'balanced';

/** الذكي ومعه اللمبة والمحرك. المحرك ياخذ اللون اللي ما عندك له أحد قبل أي شي، وبعده اللون اللي أهله يتأخرون عليه أكثر. */
export const studioPolicy = (style: LampStyle): Policy => (p, rng, dragTicks) => {
  const lamp = style !== 'none' && lampOn(p);
  if (!lamp && p.charges <= 0) return smartPolicy(p, rng, dragTicks);
  const free = p.employees.filter(isFree);
  if (lamp && style === 'all' && free.length) return { taskId: 'lamp', employeeId: free[0].id };
  const waiting = p.tasks.filter((t) => t.status === 'waiting');
  const missing = p.charges > 0 && waiting.find((t) => !p.employees.some((e) => e.skill === t.skill));
  if (missing) return { taskId: missing.id, employeeId: 'engine' };
  if (free.some((e) => waiting.some((t) => t.skill === e.skill))) return smartPolicy(p, rng, dragTicks);
  if (lamp && free.length) return { taskId: 'lamp', employeeId: free[0].id };
  if (p.charges > 0 && waiting.length) {
    let task = waiting[0];
    let latest = -1;
    for (const skill of SKILLS) {
      const tasks = waiting.filter((t) => t.skill === skill);
      const end = tasks.length ? specialistsFinishTicks(p, skill, tasks.length, dragTicks) : -1;
      if (end > latest) [task, latest] = [tasks[0], end];
    }
    return { taskId: task.id, employeeId: 'engine' };
  }
  return smartPolicy(p, rng, dragTicks);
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
        const { taskId, employeeId } = pending;
        const res = taskId === 'lamp' ? assignLamp(p, employeeId) : employeeId === 'engine' ? feedEngine(p, taskId) : assign(p, taskId, employeeId);
        pending = null;
        if (res !== 'ok') break;
      }
      const move = policy(p, rng, planDrag);
      if (!move) break;
      if (move.taskId === 'lamp') grabLamp(p);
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
export type GenrePolicy = (run: Run, rng: RngHolder, hand: HandSpeed, lamp?: LampStyle) => Genre;
/** يدير الدكّان بين مشروعين: توسعة وتوظيف وتدريب. */
export type Manager = (run: Run, rng: RngHolder) => void;

function openCovers(run: Run): Genre[] {
  return run.covers.filter((c) => !c.locked).map((c) => c.genre);
}

/** عشوائي: غلاف عشوائي من المتاح. */
export const randomGenre: GenrePolicy = (run, rng) => pick(rng, openCovers(run));

/** يجرب غلاف على نسخة من الجولة، ويرجّع درجته. */
function tryGenre(run: Run, genre: Genre, rng: RngHolder, hand: HandSpeed, lamp?: LampStyle): number {
  const copy: Run = JSON.parse(JSON.stringify(run));
  makeByHand(copy, genre, { rngState: rng.rngState }, hand, lamp);
  return copy.current!.project.review!.score;
}

/** الأنسب: يجرب كل غلاف متاح، ويختار اللي يطلع له أعلى درجة (التعادل: بالقرعة). ما يشوف اللامع. */
export const bestGenre: GenrePolicy = (run, rng, hand, lamp) => {
  let best: Genre[] = [];
  let bestScore = -1;
  for (const genre of openCovers(run)) {
    const score = tryGenre(run, genre, rng, hand, lamp);
    if (score > bestScore) {
      best = [];
      bestScore = score;
    }
    if (score === bestScore) best.push(genre);
  }
  return pick(rng, best);
};

/** دايم اللامع: ما يطالع فريقه. */
export const wantedGenre: GenrePolicy = (run) => run.wanted!;

/** يوازن: اللامع إذا درجته في التجربة ضربة، وإلا الأنسب. */
export const balancedGenre: GenrePolicy = (run, rng, hand, lamp) =>
  tryGenre(run, run.wanted!, rng, hand, lamp) >= STUDIO.HIT_AVERAGE ? run.wanted! : bestGenre(run, rng, hand, lamp);

/** يختار النوع ويوزّع مهامه بالبوت الذكي بسرعة اليد. */
export function makeByHand(run: Run, genre: Genre, rng: RngHolder, hand: HandSpeed = HUMAN_HAND, lamp: LampStyle = 'none'): void {
  const [min, max] = hand.map(secondsToTicks);
  if (chooseGenre(run, genre) !== 'ok') throw new Error(`النوع ${genre} ما ينختار`);
  playProject(run.current!.project, studioPolicy(lamp), rng, () => randInt(rng, min, max), Math.round((min + max) / 2));
}

export interface ManagerStyle {
  /** ما يوظف إلا هذا التخصص (بوت «يوظف تخصص واحد بس»). */
  only?: Skill;
  /** أكبر مقر يشتريه (بوت «يبقى في المحل» = 1). بدونه: كلهم. */
  maxHq?: number;
}

/**
 * يدير زين: يوسّع أول ما يقدر ويبقى له احتياطي، ويملأ المكاتب بس يترك آخر مكتب للتخصص الناقص اللي يجي قبل المقر الجاي،
 * ويدرّب بس لما تمتلي المكاتب ويبقى احتياطي، واحد له زميل حاضر من تخصصه عشان ما يفضى لون كامل.
 * وإذا المقر الجاي فاتح وما يقدر عليه، يدّخر له بدل ما يدرّب.
 */
export const goodManager = ({ only, maxHq = HQS.length - 1 }: ManagerStyle = {}): Manager => (run) => {
  const target = () => (run.hq < maxHq ? nextHq(run) : null);
  const missing = (skill: Skill) => !run.team.some((m) => m.skill === skill);
  const canPay = (cost: number, bill: number, reserve: number = RUN.BOT_RESERVE) => run.cash - cost >= bill * reserve;

  const next = target();
  if (next && canPay(next.price, salariesOf(run) + next.rent)) expand(run);

  const bigger = target();
  const needed = eraSkills(bigger ? eraOfYear(bigger.opens - RUN.YEARS_PER_PROJECT) : ERAS[ERAS.length - 1]);

  // الناقص أول، وبعده تخصصات العصر حسب ترتيبهم عند الباب
  run.candidates
    .slice()
    .sort((a, b) => Number(missing(b.skill)) - Number(missing(a.skill)))
    .forEach((c) => {
      const empty = emptyDesks(run);
      const keepDesk = !only && empty.length === 1 && !missing(c.skill) && needed.some(missing);
      if (!empty.length || keepDesk || (only && c.skill !== only)) return;
      if (canPay(0, billOf(run) + salaryOf(c))) hire(run, c.id, empty[0]);
    });

  // قبل ما تمتلي المكاتب يخلي الفلوس للرواتب
  if ((bigger && bigger.opens <= yearOf(run.index + 1)) || emptyDesks(run).length || !canPay(RUN.TRAIN_COST, billOf(run), RUN.BOT_TRAIN_RESERVE)) return;
  const [pupil] = run.team
    .filter((m) => checkTrain(run, m.id) === 'ok' && presentTeam(run).some((o) => o !== m && o.skill === m.skill))
    .sort((a, b) => a.stars - b.stars);
  if (pupil) train(run, pupil.id);
};

/** يدير زين ويشتري أكياس: كل ما بقى له بعد الكيس مصاريف لعبة كاملة، وما هو يدّخر لمقر فاتح. */
export const fullManager: Manager = (run, rng) => {
  goodManager()(run, rng);
  const next = nextHq(run);
  if (next && next.opens <= yearOf(run.index + 1)) return;
  while (checkBag(run) === 'ok' && run.cash - bagPrice(run) >= billOf(run)) buyBag(run);
};

/** يصرف كل شي وبعده الأكياس كلها. */
export const spendAllManager: Manager = (run, rng) => {
  spendManager(run, rng);
  while (buyBag(run) === 'ok');
};

/** يصرف كل شي أول ما يقدر، بدون احتياطي: يوسّع، ويوظف أي أحد، ويدرّب كل اللي يقدر عليهم. */
export const spendManager: Manager = (run) => {
  expand(run);
  run.candidates.slice().forEach((c) => hire(run, c.id, emptyDesks(run)[0] ?? -1));
  run.team.forEach((m) => train(run, m.id));
};

export interface FillStyle {
  /** يخلي هذي التخصصات عند الباب ما دام في المحل. */
  skip?: readonly Skill[];
  /** يخلي عنده مصاريف لعبة كاملة قبل ما يصرف، وما يدرّب، ويشتري الدور أول ما يجمع سعره. */
  saver?: boolean;
}

/**
 * يملأ المحل بأول ناس عند الباب بدون ما يترك مكتب لأحد: اللي ما همّه تحذير آخر مكتب.
 * بعد ما يمتلي (أو بعد الدور) يدير زين.
 */
export const fillManager = ({ skip = [], saver = false }: FillStyle = {}): Manager => (run, rng) => {
  const reserve = saver ? 1 : RUN.BOT_RESERVE;
  const shop = HQS[1];
  if (run.hq === 0 && run.cash - shop.price >= (salariesOf(run) + shop.rent) * reserve) expand(run);
  if (run.hq === 1) {
    if (saver) expand(run);
    if (run.hq === 1) {
      for (const c of run.candidates.slice()) {
        const [desk] = emptyDesks(run);
        if (desk !== undefined && !skip.includes(c.skill) && run.cash >= (billOf(run) + salaryOf(c)) * reserve) hire(run, c.id, desk);
      }
    }
  }
  if (run.hq === 2 || (run.hq === 1 && !saver && !emptyDesks(run).length)) goodManager()(run, rng);
};

export interface RunOptions {
  manager?: Manager;
  hand?: HandSpeed;
  lamp?: LampStyle;
  /** يوقف بعد هذا العدد من المشاريع (بدونه: الجولة كاملة). */
  projects?: number;
}

/** جولة: يختار بـ genrePolicy، ويوزّع بالذكي بسرعة اليد، وmanager يدير الدكّان بين المشاريع. */
export function playRun(seed: number, genrePolicy: GenrePolicy, { manager, hand = HUMAN_HAND, lamp = 'none', projects = RUN_PROJECTS }: RunOptions = {}): Run {
  const run = createRun(seed);
  const rng: RngHolder = { rngState: seedToState(seed ^ 0x5bd1e995) };
  for (;;) {
    makeByHand(run, genrePolicy(run, rng, hand, lamp), rng, hand, lamp);
    settle(run);
    if (run.outcome || run.shelf.length >= projects) return run;
    manager?.(run, rng);
    nextProject(run);
  }
}

/** نسبة الضربات من كل المشاريع على كل البذور. from = من أي مشروع نعد (1993 تبدأ من 4، و2001 من 8)، وto = لين أي واحد. */
export function runHitRate(runs: readonly Run[], from = 0, to = RUN_PROJECTS): number {
  const games = runs.flatMap((r) => r.shelf.slice(from, to));
  return games.filter((g) => g.hit).length / games.length;
}
