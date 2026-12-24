/**
 * بوتات تلعب اللعبة بدون شاشة، عشان نقيس التوازن.
 * البوت عنده يد وحدة: كل سحبة تاخذ STUDIO.BOT_DRAG_SECONDS قبل ما توصل (مثل الإنسان).
 */
import { CLOCK, ERAS, HQS, RESEARCH, RUN, STUDIO } from '../data/balance';
import {
  advance, assign, createProject, feedEngine, isFree, secondsToTicks, SKILLS, step, taskTicks, type Project, type ProjectSetup, type Skill,
} from './project';
import { pick, randInt, seedToState, type RngHolder } from './rng';
import {
  billOf, buyCentre, buyPart, checkPart, checkSend, checkSize, checkTrain, chooseGenre, createRun, emptyDesks, eraAt, eraOfYear, eraSkills, expand, gameProject, hire, nextGame, nextHq, nextPart, presentTeam,
  salariesOf, salaryOf, sendToCentre, settle, startConsole, train, yearAt, type Cover, type GameSize, type Genre, type Member, type Run,
} from './run';

/** سحبة: مهمة لموظف، أو مهمة للمحرك. */
export type Move = { taskId: number; employeeId: number | 'engine' };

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
  const { employees, tasks } = p;
  let free = false;
  for (const e of employees) {
    if (!isFree(e)) continue;
    free = true;
    const t = tasks.find((w) => w.status === 'waiting' && w.skill === e.skill);
    if (t) return { employeeId: e.id, taskId: t.id };
  }
  if (!free) return null; // ينادى كل خطوة: أغلب الوقت كلهم مشغولين

  const left = p.totalTicks - p.tick;
  for (const e of employees) {
    if (!isFree(e)) continue;
    for (const skill of SKILLS) {
      if (skill === e.skill) continue;
      const first = tasks.find((w) => w.status === 'waiting' && w.skill === skill);
      if (!first || dragTicks + taskTicks(e, skill, p.taskLength) > left) continue; // ما يلحق حتى لو أخذها
      const count = tasks.reduce((n, w) => n + Number(w.status === 'waiting' && w.skill === skill), 0);
      if (specialistsFinishTicks(p, skill, count, dragTicks) <= left) continue; // ننتظر أهلها
      return { employeeId: e.id, taskId: first.id };
    }
  }
  return null;
};

/** الذكي ومعه المحرك: ياخذ اللون اللي ما عندك له أحد قبل أي شي، وبعده اللون اللي أهله يتأخرون عليه أكثر. */
export const studioPolicy: Policy = (p, rng, dragTicks) => {
  if (p.charges <= 0) return smartPolicy(p, rng, dragTicks);
  const waiting = p.tasks.filter((t) => t.status === 'waiting');
  const missing = waiting.find((t) => !p.employees.some((e) => e.skill === t.skill));
  if (missing) return { taskId: missing.id, employeeId: 'engine' };
  if (!waiting.length || p.employees.some((e) => isFree(e) && waiting.some((t) => t.skill === e.skill))) return smartPolicy(p, rng, dragTicks);
  let task = waiting[0];
  let latest = -1;
  for (const skill of SKILLS) {
    const tasks = waiting.filter((t) => t.skill === skill);
    const end = tasks.length ? specialistsFinishTicks(p, skill, tasks.length, dragTicks) : -1;
    if (end > latest) [task, latest] = [tasks[0], end];
  }
  return { taskId: task.id, employeeId: 'engine' };
};

export interface BotOptions {
  dragSeconds?: number;
  setup?: ProjectSetup;
}

/** بعد كم خطوة يخلّص أول مشغول. Infinity = كلهم فاضين. */
const nextFreeTicks = (p: Project): number => p.employees.reduce((soonest, e) => (isFree(e) ? soonest : Math.min(soonest, e.workNeeded - e.workDone)), Infinity);

/**
 * يلعب مشروع جاهز لين ينتهي. nextDrag = كم خطوة تاخذ السحبة الجاية،
 * وplanDrag = الوقت اللي يحسب عليه البوت قراره (ما يدري كم بتاخذ سحبته بالضبط).
 * البوت اللي يرد null ما ينسأل ثاني لين يفضى موظف: قراره من حالة الطاولة، والوقت لحاله ما يفتح له سحبة
 * (انتظار أهل التخصص والوقت الباقي ينقصون سوا). ثلثين الأسئلة كانت كذا، والقياس صار أسرع والنتايج نفسها بالحرف.
 */
export function playProject(p: Project, policy: Policy, rng: RngHolder, nextDrag: () => number, planDrag: number): void {
  let pending: (Move & { at: number }) | null = null;
  while (!p.over) {
    for (;;) {
      if (pending) {
        if (p.tick < pending.at) break;
        const { taskId, employeeId } = pending;
        const res = employeeId === 'engine' ? feedEngine(p, taskId) : assign(p, taskId, employeeId);
        pending = null;
        if (res !== 'ok') break;
      }
      const move = policy(p, rng, planDrag);
      if (!move) {
        advance(p, nextFreeTicks(p) - 1); // والخطوة الأخيرة تحت، مثل غيرها
        break;
      }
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

/**
 * لاعب مثل المدير: أول 4 ألعاب يتعلم بيد بطيئة، وبعدها يد وسط. مضبوط على جولته الحقيقية في 3أ (ضرب 8 من 12 وخلّص بـ607):
 * نفس اليد في 3أ تضرب 7.8 من 12، منها 1.2 في أول 4، وتخلّص بـ724.
 */
export const learnerHand = (run: Run): HandSpeed => (run.shelf.length < 4 ? [1.7, 2.7] : [1, 2]);

/** يختار نوع من الأغلفة المفتوحة. */
export type GenrePolicy = (run: Run, rng: RngHolder, hand: HandSpeed) => Genre;
/** يدير الدكّان بين شغلتين: توسعة وتوظيف وتدريب ومركز. */
export type Manager = (run: Run, rng: RngHolder) => void;

function openCovers(run: Run): Genre[] {
  return run.covers.filter((c) => !c.locked).map((c) => c.genre);
}

/** عشوائي: غلاف عشوائي من المتاح. */
export const randomGenre: GenrePolicy = (run, rng) => pick(rng, openCovers(run));

/** يجرب غلاف على مشروع لحاله (الجولة ما تتغير)، ويرجّع درجته. */
function tryGenre(run: Run, genre: Genre, rng: RngHolder, hand: HandSpeed, size: GameSize = 'normal'): number {
  const project = gameProject(run, run.covers.find((c) => c.genre === genre)!, 1, size);
  playByHand(project, { rngState: rng.rngState }, hand);
  return project.review!.score;
}

/** الأنسب: يجرب كل غلاف متاح، ويختار اللي يطلع له أعلى درجة (التعادل: بالقرعة). ما يشوف اللامع. */
export const bestGenre: GenrePolicy = (run, rng, hand) => {
  let best: Genre[] = [];
  let bestScore = -1;
  for (const genre of openCovers(run)) {
    const score = tryGenre(run, genre, rng, hand);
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
export const balancedGenre: GenrePolicy = (run, rng, hand) => (tryGenre(run, run.wanted!, rng, hand) >= STUDIO.HIT_AVERAGE ? run.wanted! : bestGenre(run, rng, hand));

/** يناسب فريقه بالعين: كل ألوان هذي المهام لها أحد حاضر، وأكثر لون فيها له اثنين. */
function fitsByEye(run: Run, tasks: readonly Skill[]): boolean {
  const heads = (skill: Skill) => presentTeam(run).filter((m) => m.skill === skill).length;
  const counts = SKILLS.map((s) => tasks.filter((t) => t === s).length);
  const most = Math.max(...counts);
  return SKILLS.every((s, i) => !counts[i] || (heads(s) > 0 && (counts[i] < most || heads(s) > 1)));
}

/** يختار حجم اللعبة بعد ما اختار غلافها. */
export type SizePolicy = (run: Run, cover: Cover, rng: RngHolder, hand: HandSpeed) => GameSize;
export const alwaysNormal: SizePolicy = () => 'normal';
/** دايم كبيرة، إذا الكيس معه. */
export const alwaysBig: SizePolicy = (run) => (checkSize(run, 'big') === 'ok' ? 'big' : 'normal');
/** مثل المدير: كبيرة إذا الغلاف (بمربعاته الزيادة) يناسب فريقه بالعين. */
export const eyeSize: SizePolicy = (run, { tasks, extra }) => (checkSize(run, 'big') === 'ok' && fitsByEye(run, [...tasks, ...extra]) ? 'big' : 'normal');
/** يوازن: كبيرة إذا درجتها في التجربة ضربة. */
export const balancedSize: SizePolicy = (run, { genre }, rng, hand) => (checkSize(run, 'big') === 'ok' && tryGenre(run, genre, rng, hand, 'big') >= STUDIO.HIT_AVERAGE ? 'big' : 'normal');

/**
 * بالعين: ما يجرّب شي، يطالع مربعات الغلاف ووجوه فريقه. اللامع إذا كل ألوانه لها أحد حاضر وأكثر لون فيه له اثنين،
 * وإلا الغلاف اللي ألوانه أقرب لألوان الفريق (التعادل: بالقرعة).
 */
export const eyeGenre: GenrePolicy = (run, rng) => {
  const team = presentTeam(run);
  const heads = (skill: Skill) => team.filter((m) => m.skill === skill).length;
  const open = run.covers.filter((c) => !c.locked);
  const count = (tasks: readonly Skill[], skill: Skill) => tasks.filter((t) => t === skill).length;
  const wanted = open.find((c) => c.genre === run.wanted);
  if (wanted && fitsByEye(run, wanted.tasks)) return wanted.genre;
  /** كم تبعد نسب ألوان الغلاف عن نسب ألوان الفريق. */
  const far = (tasks: readonly Skill[]) => SKILLS.reduce((sum, s) => sum + Math.abs(count(tasks, s) / tasks.length - heads(s) / team.length), 0);
  const nearest = Math.min(...open.map((c) => far(c.tasks)));
  return pick(rng, open.filter((c) => far(c.tasks) - nearest < 1e-9)).genre;
};

/** يوزّع مهام المشروع بالبوت الذكي بسرعة اليد. */
export function playByHand(project: Project, rng: RngHolder, hand: HandSpeed): void {
  const [min, max] = hand.map(secondsToTicks);
  playProject(project, studioPolicy, rng, () => randInt(rng, min, max), Math.round((min + max) / 2));
}

/** يختار النوع ويصنعه. */
export function makeByHand(run: Run, genre: Genre, rng: RngHolder, hand: HandSpeed = HUMAN_HAND, size: GameSize = 'normal'): void {
  if (chooseGenre(run, genre, size) !== 'ok') throw new Error(`النوع ${genre} ما ينختار`);
  playByHand(run.current!.project, rng, hand);
}

/** مصاريف أطول لعبة (الكبيرة إذا فتحت) بهذي المصاريف في الشهر، لو بدت الحين. */
export const gameBill = (run: Run, bill = billOf(run)): number => (eraAt(run.month).big ?? eraAt(run.month)).months * bill;

export interface ManagerStyle {
  /** ما يوظف إلا هذا التخصص (بوت «يوظف تخصص واحد بس»). */
  only?: Skill;
  /** أكبر مقر يشتريه (بوت «يبقى في المحل» = 1). بدونه: كلهم. */
  maxHq?: number;
  /** ما يشتري ولا قطعة من جهازه. */
  noConsole?: boolean;
}

/**
 * يدير زين: يوسّع أول ما يقدر ويبقى له احتياطي، ويملأ المكاتب بس يترك آخر مكتب للتخصص الناقص اللي يجي قبل المقر الجاي،
 * ويدرّب بس لما تمتلي المكاتب ويبقى احتياطي، واحد له زميل حاضر من تخصصه عشان ما يفضى لون كامل.
 * وإذا المقر الجاي فاتح وما يقدر عليه، يدّخر له بدل ما يدرّب.
 */
export const goodManager = ({ only, maxHq = HQS.length - 1 }: ManagerStyle = {}): Manager => (run) => {
  const target = () => (run.hq < maxHq ? nextHq(run) : null);
  const missing = (skill: Skill) => !run.team.some((m) => m.skill === skill);
  const canPay = (cost: number, bill: number, reserve: number = RUN.BOT_RESERVE) => run.cash - cost >= gameBill(run, bill) * reserve;

  const next = target();
  if (next && canPay(next.price, salariesOf(run) + next.rent)) expand(run);

  const bigger = target();
  const needed = eraSkills(bigger ? eraOfYear(bigger.opens - 1) : ERAS[ERAS.length - 1]);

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
  if ((bigger && bigger.opens <= yearAt(run.month)) || emptyDesks(run).length || !canPay(RUN.TRAIN_COST, billOf(run), RUN.BOT_TRAIN_RESERVE)) return;
  const [pupil] = run.team
    .filter((m) => checkTrain(run, m.id) === 'ok' && presentTeam(run).some((o) => o !== m && o.skill === m.skill))
    .sort((a, b) => a.stars - b.stars);
  if (pupil) train(run, pupil.id);
};

/**
 * يدير زين ومعه المركز وقطع جهازه: يشتري إذا بقى له بعدها مصاريف 11 شهر.
 * والدور قبل القطع: من 2000 وهو في المحل يخلي سعره.
 */
export const fullManager = (style: ManagerStyle = {}): Manager => (run, rng) => {
  goodManager(style)(run, rng);
  const spare = (price: number) => run.cash - price >= RESEARCH.SPARE_MONTHS * billOf(run);
  if (spare(RESEARCH.PRICE)) buyCentre(run);
  const bigger = run.hq < (style.maxHq ?? HQS.length) && yearAt(run.month) >= RUN.BOT_FLOOR_YEAR ? nextHq(run) : null;
  while (!style.noConsole && checkPart(run) === 'ok' && spare(nextPart(run)!.price + (bigger?.price ?? 0))) buyPart(run);
};

/** يصرف كل شي ومعه المركز والقطع. */
export const spendAllManager: Manager = (run, rng) => {
  spendManager(run, rng);
  buyCentre(run);
  while (buyPart(run) === 'ok');
};

/** يرسل موظف للمركز (أو ما يرسل)، بعد ما خلّص المدير دكّانه. */
export type Researcher = (run: Run) => void;

/** أقل الحاضرين نجوم اللي ينقبلون في المركز، من اللي بقوا بعد الشرط. */
function sendWeakest(run: Run, may: (m: Member) => boolean = () => true): void {
  const [who] = run.team.filter((m) => checkSend(run, m.id) === 'ok' && may(m)).sort((a, b) => a.stars - b.stars);
  if (who) sendToCentre(run, who.id);
}

/** أقل واحد نجوم له زميل حاضر من لونه. وإذا أرسل أحد للدورة في نفس الزيارة، بس إذا بقى 3 حاضرين. */
export const timelyResearch: Researcher = (run) => {
  if (run.team.some((m) => m.training) && presentTeam(run).length <= RUN.BOT_KEEP_PRESENT) return;
  sendWeakest(run, (m) => presentTeam(run).some((o) => o !== m && o.skill === m.skill));
};
/** كل مرة، ولو نقص لون. */
export const alwaysResearch: Researcher = (run) => sendWeakest(run);
/** مثل «يلعب كامل»، بس من 2004. */
export const lateResearch: Researcher = (run) => {
  if (yearAt(run.month) >= 2004) timelyResearch(run);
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
  if (run.hq === 0 && run.cash - shop.price >= gameBill(run, salariesOf(run) + shop.rent) * reserve) expand(run);
  if (run.hq === 1) {
    if (saver) expand(run);
    if (run.hq === 1) {
      for (const c of run.candidates.slice()) {
        const [desk] = emptyDesks(run);
        if (desk !== undefined && !skip.includes(c.skill) && run.cash >= gameBill(run, billOf(run) + salaryOf(c)) * reserve) hire(run, c.id, desk);
      }
    }
  }
  if (run.hq === 2 || (run.hq === 1 && !saver && !emptyDesks(run).length)) goodManager()(run, rng);
};

/** «ما أفلس» بعد هذي السنة: القياس يوقف هنا، والجولة تنحسب ما أفلست. */
export const GIVE_UP = 2060;

export interface RunOptions {
  manager?: Manager;
  /** حجم كل لعبة (بدونه: عادية). */
  size?: SizePolicy;
  /** مين يرسل للمركز (بدونه: ما يرسل أحد). */
  research?: Researcher;
  /** سرعة اليد، ثابتة أو تتغير مع الجولة. */
  hand?: HandSpeed | ((run: Run) => HandSpeed);
  /** يوقف قبل الشغلة اللي تبدأ في هذي السنة أو بعدها (بدونه: إلين يفلس، أو GIVE_UP). */
  until?: number;
  /** يشوف الجولة بعد كل حساب، قبل ما يتصرف في الدكّان. */
  onSettle?(run: Run): void;
}

/** جولة: يختار بـ genrePolicy وsize، ويوزّع بالذكي بسرعة اليد، وmanager يدير الدكّان، وresearch يرسل للمركز. وجهازه يصنعه أول ما يكمّل قطعه. */
export function playRun(seed: number, genrePolicy: GenrePolicy, { manager, size = alwaysNormal, research, hand = HUMAN_HAND, until = GIVE_UP, onSettle }: RunOptions = {}): Run {
  const run = createRun(seed);
  const rng: RngHolder = { rngState: seedToState(seed ^ 0x5bd1e995) };
  const speed = () => (typeof hand === 'function' ? hand(run) : hand);
  for (;;) {
    if (run.phase === 'making') playByHand(run.current!.project, rng, speed());
    else {
      const genre = genrePolicy(run, rng, speed());
      makeByHand(run, genre, rng, speed(), size(run, run.covers.find((c) => c.genre === genre)!, rng, speed()));
    }
    settle(run);
    onSettle?.(run);
    if (run.outcome || yearAt(run.month) >= until) return run;
    manager?.(run, rng);
    research?.(run);
    if (!startConsole(run)) nextGame(run);
  }
}

/** نسبة الضربات من كل الألعاب على كل البذور. from وto = سنين بداية اللعبة، شاملة. */
export function runHitRate(runs: readonly Run[], from: number = CLOCK.START_YEAR, to: number = Infinity): number {
  const games = runs.flatMap((r) => r.shelf.filter((g) => g.year >= from && g.year <= to));
  return games.filter((g) => g.hit).length / games.length;
}
