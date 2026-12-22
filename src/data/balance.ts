import type { Skill } from '../engine/project';
import type { Genre } from '../engine/run';
import type { StatKey, TraitId } from '../engine/types';

/** كل أرقام التوازن في مكان واحد. */
export const BALANCE = {
  STAT_MIN: 1,
  STAT_MAX: 10,
  STAT_MUTATION: 2, // ± عند الوراثة

  LOYALTY_MIN: 0,
  LOYALTY_MAX: 100,
  LOYALTY_BASE: 50, // ولاء المولود الجديد قبل أثر الصفات

  TRAIT_MAX: 2,
  TRAIT_INHERIT_CHANCE: 0.5,
  TRAIT_NEW_CHANCE: 0.1,

  ADULT_AGE: 16, // يقدر يقود وحدة
  MARRIAGE_AGE: 18,
  FERTILE_MIN_AGE: 18,
  FERTILE_MAX_AGE: 40,
  BIRTH_CHANCE: 0.2, // لكل زوجين في السنة

  DEATH_BASE_CHANCE: 0.003,
  DEATH_START_AGE: 50,
  DEATH_STEP_PER_YEAR: 0.012, // يزيد كل سنة بعد 50
  DEATH_MAX_CHANCE: 0.95,

  SPOUSE_AGE_MIN: 18,
  SPOUSE_AGE_MAX: 24,
} as const;

export interface TraitEffect {
  /** تعديل على قدرة الوحدة (يُطبّق على القدرة الفعلية). */
  stats?: Partial<Record<StatKey, number>>;
  /** تعديل على الولاء الابتدائي. */
  loyalty?: number;
}

export const TRAIT_EFFECTS: Record<TraitId, TraitEffect> = {
  shuja: { stats: { furusiya: 1 } },
  jaban: { stats: { furusiya: -1 } },
  kareem: { stats: { karam: 1 } },
  bakheel: { stats: { karam: -1 } },
  wafi: { loyalty: 10 },
  ghaddar: { loyalty: -10 },
  mutahawwir: { stats: { furusiya: 1, hikma: -1 } },
  sabur: { stats: { hikma: 1 } },
  tamuh: { stats: { dahaa: 1 }, loyalty: -5 },
  qani: { loyalty: 5 },
  hakim: { stats: { hikma: 1, dahaa: 1 } },
  ahmaq: { stats: { hikma: -1, dahaa: -1 } },
};

/** أرقام النموذج القابل للعب (بطاقات المعضلات). */
export const PLAY = {
  METER_START: 50, // الهيبة والرزق
  METER_MIN: 0,
  YEARS_PER_TURN: 2, // كل بطاقة = سنتين
  YEARLY_RIZQ: 2, // دخل الحلال كل سنة
  YEARLY_HAIBA: -1, // الناس تنسى أمجادك
  METER_MAX: 100,
  WIN_YEARS: 100, // تصمد السلالة 100 سنة = فوز
  REBEL_LOYALTY: 20, // تحت هذا الولاء يتمرد البالغ
  REGENCY_HAIBA_LOSS: 20, // شيخ قاصر
  PASSED_OVER_LOYALTY: -25, // من حُرم من المشيخة
  RECENT_CARDS: 3, // لا تتكرر البطاقة خلال آخر 3 أدوار
  // فرصة النجاح من قدرة 1..10: 0.15 + 0.075 * القدرة
  SKILL_BASE: 0.15,
  SKILL_STEP: 0.075,
} as const;

/**
 * «أربعين سنة ألعاب»، المرحلة 1: صناعة لعبة واحدة.
 * الوقت بالثواني، والمحرك يحوّله لخطوات ثابتة (TICKS_PER_SECOND).
 */
export const STUDIO = {
  TICKS_PER_SECOND: 20, // خطوة المحرك = 0.05 ثانية

  PROJECT_SECONDS: 25,
  TASK_COUNT: 10,
  /**
   * مهام الرسم في المشروع (الباقي برمجة)، بين الحدين شاملاً.
   * رسّام واحد ما يلحق على الرسم في أغلب المشاريع، فيجي قرار «أنتظر الرسّام ولا أعطيها للمبرمج؟»
   * (GDD القسم 7، الخطر 1). المراجعة وسّعت المدى من 6–7 إلى 5–8: بـ6–7 كان الجواب على سرعة
   * الإنسان (سحبة كل ثانية) دايماً «أعطِ المبرمج الفاضي»، يعني ما فيه قرار. بـ5–8 يختلف الجواب
   * من مشروع لمشروع (بـ5 رسم الانتظار أحسن، وبـ8 أعطِ بدري)، والمشاريع تختلف بالشكل.
   */
  ART_TASKS_MIN: 5,
  ART_TASKS_MAX: 8,
  /** الفريق في المرحلة 1: مبرمجين ورسّام، كلهم نجمة. */
  START_TEAM: [
    { skill: 'code', stars: 1 },
    { skill: 'code', stars: 1 },
    { skill: 'art', stars: 1 },
  ],

  STARS_MIN: 1,
  STARS_MAX: 3,
  /**
   * وقت المهمة من التخصص حسب النجوم: [نجمة، نجمتين، 3 نجوم].
   * النجمتين كانت 3 ث، وتدريب الرسّام في جولة 4 مشاريع يخسّر 4 إلى 11 نقطة ضربات حسب سرعة اليد.
   * بـ2.5 نزلت الخسارة للنص، والنجمة تنحس. وما فيه رقم يخليها صفر: مشروع الغياب نفسه شبه مضمون ما يضرب (REVIEW.md).
   */
  TASK_SECONDS_BY_STARS: [4, 2.5, 2],
  /**
   * من غير التخصص: الوقت × هذا الرقم.
   * الوثيقة بدأت بالضعف (2)، لكن البوت العشوائي طلع متوسطه 7.1 (المعيار 6 أو أقل)
   * لأنه يلحق يخلّص كل شي تقريباً. بـ3 صار ≈ 5.4 والذكي ≈ 9.3.
   */
  OFF_SKILL_TIME_MULT: 3,

  ON_SKILL_POINTS: 1,
  OFF_SKILL_POINTS: 0.5,

  CRITICS: 3,
  CRITIC_SPREAD: 1, // كل ناقد = الدرجة ± هذا الرقم
  SCORE_MIN: 1,
  SCORE_MAX: 10,
  HIT_AVERAGE: 8, // ضربة = متوسط النقاد 8 أو أكثر

  /** المبيعات = متوسط الدرجات × عدد المهام × هذا × مضاعف العصر (ERAS)، وإذا ضربة × HIT_SALES_MULT. */
  SALES_PER_TASK: 2,
  /**
   * مكافأة الضربة على المبيعات. المدير لعب وقال «المبالغ ضعيفة مقارنة بالرواتب»: متوسط 8 كان يبيع 160 و7.7 يبيع 153،
   * فالضربة ما تنحس. بـ1.25 صارت 200 مقابل 153. وبـ1.3 وفوق رصيد «يدير زين» يرجع يتكدس (753 فأكثر، وبـ1.25 ≈ 690)،
   * وبـ1.5 «يوظف رسم بس» يقرب منه أقل من 25 نقطة. الأرقام في QA.md.
   */
  HIT_SALES_MULT: 1.25,

  /** تأخير البوت في كل سحبة (مثل الإنسان). */
  BOT_DRAG_SECONDS: 0.7,
} as const;

/** الجولة: الفلوس والرواتب والتدريب والتوظيف والسنة. */
export const RUN = {
  START_YEAR: 1985,
  YEARS_PER_PROJECT: 2,
  START_CASH: 100,
  /** الراتب لكل مشروع = هذا × نجوم الموظف. */
  SALARY_PER_STAR: 30,
  /** سعر الدورة: يغيب مشروع واحد ويرجع بنجمة زيادة. */
  TRAIN_COST: 60,
  /** كم مرشّح عند الباب إذا فيه مكتب فاضي، ونجومهم بين الحدين. التوظيف نفسه ببلاش: الثمن راتبه كل مشروع. */
  CANDIDATES: 2,
  CANDIDATE_STARS_MIN: 1,
  CANDIDATE_STARS_MAX: 2,

  /**
   * للعرض بس (ما يغيّر الحساب): إذا اللعبة الجاية لازم تجيب متوسط أعلى من هذا عشان ما يفلس الاستوديو، التحذير يقوى.
   * مقاس على 600 جولة: «يدير زين» ما احتاج فوق 5 ولا مرة. و«يصرف كل شي» لما يحتاج فوق 5 يفلس 14٪ من المرات.
   */
  RISKY_SCORE: 5,

  /** بوتات الجولة: كل سحبة بين الحدين عشوائياً (سرعة الإنسان). */
  BOT_DRAG_SECONDS_MIN: 0.8,
  BOT_DRAG_SECONDS_MAX: 1.6,
  /** بوت «يدير زين» ما يصرف إلا إذا بقى عنده هذي النسبة من مصاريف اللعبة الجاية. التدريب آخر أولوياته: تبقى المصاريف كلها. */
  BOT_RESERVE: 0.5,
  BOT_TRAIN_RESERVE: 1,
} as const;

export interface Hq {
  desks: number;
  /** الإيجار لكل مشروع. */
  rent: number;
  /** سعر التوسعة من المقر اللي قبله. */
  price: number;
  /** سنة أول لعبة تنصنع فيه: يفتح في الزيارة اللي قبلها. الزر يبان قبلها ويمتلي، فالادخار له هدف. */
  opens: number;
}

/**
 * المقرّات بالترتيب: دكّان، ثم محل، ثم دور في عمارة.
 * الدور يفتح مع عصره عشان إيجاره ينزل مع مبيعات العصر الجديد، وما تصير بينهم فترة ضيقة.
 * سعره كان 600: اللي ملأ محله بدون صوت ويده بطيئة ما يلحق عليه قبل مشروع 2005 إلا في 42–46٪ من الجولات (المطلوب نصها). بـ500: 64–70٪.
 */
export const HQS: readonly Hq[] = [
  { desks: 3, rent: 0, price: 0, opens: 1985 },
  { desks: 5, rent: 30, price: 250, opens: 1985 },
  { desks: 7, rent: 60, price: 500, opens: 2001 },
];

/**
 * عنوان النهاية لمن وصل آخر الجولة (2007)، حسب ضرباته (hits = أقل عدد) من 12 لعبة. الفوز نفسه: يوصل بدون إفلاس.
 */
export const GRADES = [
  { id: 'legend', hits: 10 },
  { id: 'success', hits: 7 },
  { id: 'survived', hits: 0 },
] as const;

export interface GenreMix {
  genre: Genre;
  /** نسبة كل تخصص من مهام المشروع (المجموع 100). أعلى نسبة = لون النوع الأساسي. */
  mix: Partial<Record<Skill, number>>;
}

export interface Era {
  id: 'pixel' | 'music' | 'depth';
  projects: number;
  taskCount: number;
  seconds: number;
  /** مضاعف المبيعات. */
  salesMult: number;
  /**
   * طول المهمة: ينضرب في مدة كل مهمة. هو مفتاح الصعوبة في العصور الأخيرة بدل عدد المهام، لأن اليد ما تلحق أكثر من 15
   * والموظفين الزايدين يتفرجون. الخطوة 0.25، والحد 3 (فوقها مهمة غير التخصص بنجمة ما تخلص أبداً).
   */
  taskLength: number;
  /** كم غلاف مقفل: آخر غلاف، ومن 2001 آخر غلافين (وإلا فريق المحل يبدّل بين نوعين لين آخر الجولة). */
  locks: number;
  /** الأنواع المعروضة بترتيبها على الشاشة. تخصصات العصر = كل اللي في خلطاتها. */
  genres: readonly GenreMix[];
}

/** العصور بالترتيب. */
export const ERAS: readonly Era[] = [
  {
    // البكسل (1985–1991)
    id: 'pixel',
    projects: 4,
    taskCount: 10,
    /**
     * الوثيقة بدأت بـ25 ث (وقت المرحلة 1)، وفيها بوت «الأنسب» يضرب 100٪ (السقف 80٪): أي نوع من نوعين يكفي.
     * بـ22 ث ≈ 77٪ والعشوائي ≈ 53٪ (2000 بذرة). وتحت 22 تتعب السباق نفسه.
     */
    seconds: 22,
    salesMult: 1,
    taskLength: 1,
    locks: 1,
    /**
     * المغامرة كانت 30/70: رسّام واحد ما يلحق عليها أبداً (ضرباتها 2٪)، فالجواب المحفوظ «سباق ثم ألغاز» يكفي.
     * بـ40/60 تطلع 3 أو 5 برمجة، والألغاز 4 أو 6: مرة هذي أنسب ومرة هذي، فلازم تطالع المربعات.
     * السباق ما قرّبناه (60/40): يطلع أحياناً نصه رسم، ويضيع معنى غلافه.
     */
    genres: [
      { genre: 'racing', mix: { code: 70, art: 30 } },
      { genre: 'adventure', mix: { code: 40, art: 60 } },
      { genre: 'puzzle', mix: { code: 50, art: 50 } },
    ],
  },
  {
    // الألوان والموسيقى (1993–1999)
    id: 'music',
    projects: 4,
    taskCount: 14,
    /**
     * الوثيقة بدأت بـ30 ث وصوت 20٪، وفيها «ما يكبّر» يضرب 60٪ في هذا العصر (السقف 20٪): الصوت 3 مهام،
     * والفريق القديم يخلّصها بالزور. بصوت 30–35٪ و28 ث صار 12٪، وبـ29 ث يرجع 21٪.
     * وتحت 28 تتعب اليد البطيئة: بسحبة كل 1.5–2.5 ث، المدير الزين يضرب 61٪ بـ28 ث و34٪ بـ26 ث.
     */
    seconds: 28,
    /**
     * كان 1.5، والفلوس تتكدس: كل لعبة ضاربة تزيد المدير الزين 140 فوق المصاريف، حتى اللي ما ضربت تربح.
     * بـ1.2 الضربة تزيد ≈ 60، واللي ما تضرب تنقّص، فالفريق الكبير لازم يضرب عشان يعيش.
     */
    salesMult: 1.2,
    taskLength: 1,
    locks: 1,
    genres: [
      { genre: 'racing', mix: { code: 50, art: 15, sound: 35 } },
      { genre: 'adventure', mix: { code: 15, art: 50, sound: 35 } },
      { genre: 'puzzle', mix: { code: 35, art: 35, sound: 30 } },
      { genre: 'rhythm', mix: { code: 20, art: 20, sound: 60 } },
    ],
  },
  {
    // الأبعاد (2001–2007)
    id: 'depth',
    projects: 4,
    /** أكثر عدد يدخل في 3 صفوف على 320 بمهمة 52 نقطة. */
    taskCount: 15,
    seconds: 32,
    salesMult: 1.5,
    taskLength: 1.5,
    locks: 2,
    /**
     * الوثيقة بدأت بخلطات موزّعة (أعلى لون 45–50٪)، وفيها «يدير زين» يضرب 96٪ بيد سريعة و34٪ بيد بطيئة (الحدود 90 و40).
     * طول المهمة لحاله ما يصلّح الاثنين: 1.25 = 99/47، و1.75 = 94/24. خلطات مركّزة على لون النوع تصلّحهم مع بعض:
     * اليد البطيئة تلقى لونها أسرع، والفريق السريع ينقصه أهل التخصص. بهذي ≈ 88/41 على 800 بذرة.
     * الألغاز رسمها زاد (كان بـ5/8 يطلع فوق 90): قربت من المغامرة، وهذا ثمنها.
     */
    genres: [
      { genre: 'racing', mix: { code: 67, art: 13, sound: 13, story: 7 } },
      { genre: 'adventure', mix: { code: 20, art: 67, sound: 7, story: 6 } },
      { genre: 'puzzle', mix: { code: 27, art: 60, sound: 7, story: 6 } },
      { genre: 'rhythm', mix: { code: 7, art: 6, sound: 74, story: 13 } },
      { genre: 'rpg', mix: { code: 13, art: 13, sound: 14, story: 60 } },
    ],
  },
];
