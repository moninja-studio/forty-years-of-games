/** حساب مكان قطع المهام ومقاسها على رف الاختيار (نقي، ينختبر لحاله). الرسم في Pips.tsx. */
import { SKILLS, type Skill } from '../engine/project';

/** عمودين فوق بعض. الكبيرة مهامها أكثر: ثلاثة إذا تكبّر القطعة. */
const ROWS = 2;
const BIG_ROWS = 3;
const GAP = 4;
/** ظل القطعة الصلب ياخذ من المسافة تحتها. */
const SHADOW = 2;
/** مسافة بين كومة لون وكومة اللون اللي بعده. */
const GROUP_GAP = 12;
const PIP_MAX = 38;
/** الجوال بالعرض ما يترك للصف مكان: بدون حد أدنى يطلع المقاس سالب والمتصفح يرمي أخطاء. */
const PIP_MIN = 6;

export interface PipLayout {
  pip: number;
  w: number;
  h: number;
  /** مكان كل مهمة داخل الصندوق (يسار/فوق)، بترتيب أرقام المهام. */
  at: { x: number; y: number }[];
  /** عمود كل لون: بدايته من اليمين وعرضه. */
  groups: { skill: Skill; ids: number[] }[];
}

/** اللعبة الكبيرة: صفين أو ثلاثة، اللي قطعته أكبر. */
export function bigPipLayout(tasks: readonly Skill[], maxW: number, maxH: number): PipLayout {
  const [two, three] = [ROWS, BIG_ROWS].map((rows) => pipLayout(tasks, maxW, maxH, rows));
  return three.pip > two.pip ? three : two;
}

/** يرص المهام: من اليمين، وصفوف فوق بعض، واللي يزيد تحت. */
export function pipLayout(tasks: readonly Skill[], maxW: number, maxH: number, rows = ROWS): PipLayout {
  const groups = SKILLS.map((skill) => ({ skill, ids: tasks.map((_, id) => id).filter((id) => tasks[id] === skill) })).filter((g) => g.ids.length > 0);
  const cols = groups.reduce((n, g) => n + Math.ceil(g.ids.length / rows), 0);
  const gaps = (cols - groups.length) * GAP + (groups.length - 1) * GROUP_GAP;
  const pip = Math.max(PIP_MIN, Math.floor(Math.min(PIP_MAX, (maxW - gaps) / cols, (maxH - (rows - 1) * GAP) / rows - SHADOW)));
  const w = cols * pip + gaps;
  const h = rows * (pip + SHADOW) + (rows - 1) * GAP;
  const at: PipLayout['at'] = [];
  let right = w;
  for (const g of groups) {
    g.ids.forEach((id, k) => {
      at[id] = { x: right - pip - Math.floor(k / rows) * (pip + GAP), y: h - pip - SHADOW - (k % rows) * (pip + SHADOW + GAP) };
    });
    right -= Math.ceil(g.ids.length / rows) * (pip + GAP) - GAP + GROUP_GAP;
  }
  return { pip, w, h, at, groups };
}
