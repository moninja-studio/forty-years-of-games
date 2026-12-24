/** نصوص تتغير حسب الشخص (مذكر، مؤنث، جمع). منطق نقي بدون React Native عشان ينختبر في Jest. */
import { CONSOLE, ENGINES, STUDIO, type ConsolePart } from '../data/balance';
import { FEMALE_NAMES } from '../data/names';
import type { Hq } from '../data/balance';
import type { Review, Skill } from '../engine/project';
import { hitsOf, nextPart, yearAt, type LastDeskWarning, type MissCause, type Outlook, type Run, type Settlement, type Verdict } from '../engine/run';
import { money, moneyUp, signed } from './numbers';

export function isFemale(name: string): boolean {
  return FEMALE_NAMES.includes(name);
}

/**
 * سطر لوحة الدورة قبل ما تسحب أحد. والراتب معه: كل نجمة تزيده لين آخر الجولة.
 */
export function trainHint(): string {
  return 'يغيب لعبة، ويرجع بنجمة وراتب أعلى';
}

/** وأنت شايل مرشّح: وش يزيد عليك كل شهر لو وظّفته. */
export function salaryHint(name: string, salary: number): string {
  return `${isFemale(name) ? 'راتبها' : 'راتبه'} ${salary} ألف في الشهر`;
}

/** «الصوت جاي»، «القصة جاية»: ما يطلع التحذير إلا عن تخصص دخل بعد البداية، والباقي احتياط. */
const LATE_SKILL = {
  code: { known: 'البرمجة جاية', bare: 'برمجة' },
  art: { known: 'الرسم جاي', bare: 'رسم' },
  sound: { known: 'الصوت جاي', bare: 'صوت' },
  story: { known: 'القصة جاية', bare: 'قصة' },
} as const;

/** شايل مرشّح لآخر مكتب، وفيه تخصص ناقص (lastDeskWarning). تحذير بس، ما يمنع. */
export function lastDeskText({ skill, year }: LastDeskWarning): string {
  const { known, bare } = LATE_SKILL[skill];
  return year === null ? `آخر مكتب، وما عندك ${bare}` : `آخر مكتب، و${known} في ${year}`;
}

/** زر المقر اللي ما فتح لسه، بسطرين على الزر وبسطر واحد على اللوحة. */
export const earlyHq = ({ opens }: Pick<Hq, 'opens'>) => ['دور في عمارة', `يفتح في ${opens}`] as const;

/** أفلت المرشّح في مكان ما ينفع. */
export function placeHint(name: string): string {
  return `${isFemale(name) ? 'حطّها' : 'حطّه'} على مكتب فاضي`;
}

/** سطر لوحة الدورة عن اللي راحوا لها. */
export function awayHint(names: readonly string[]): string {
  if (names.length > 1) return 'يغيبون لعبة، ويرجعون بنجمة';
  return `${isFemale(names[0]) ? 'تغيب' : 'يغيب'} اللعبة الجاية، و${isFemale(names[0]) ? 'ترجع' : 'يرجع'} بنجمة`;
}

/**
 * الخطر بكلمتين: وش لازم اللعبة الجاية تسوي عشان ما يفلس الاستوديو. null = المصاريف مغطّاة.
 * دقيقة عن قصد: المبيعات تدخل قبل ما تنخصم المصاريف، فما نقول «بتفلس» إلا إذا ولا درجة تكفي.
 */
export function needText({ risk, need }: Outlook): string | null {
  if (risk === 'none') return null;
  if (risk === 'last') return 'تضرب أو تفلس';
  if (risk === 'short') return 'ما تكفي ضربة';
  // ما نقول «لازم ضربة»: لعبة لامعة بدون ضربة ممكن تكفي
  return risk === 'wanted' ? 'ما يكفي إلا اللامع' : `لازم تبيع ${moneyUp(need)}`;
}

/** أسماء الشهور على التقويم. */
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'] as const;
export const monthName = (month: number): string => MONTHS[month % 12];
/** «مارس 1987». month = كم شهر من يناير 1985. */
export const dateText = (month: number): string => `${monthName(month)} ${yearAt(month)}`;

/** شهر، شهرين، 3 إلى 10 شهور، ومن 11 ترجع مفرد. */
export const monthsText = (n: number): string => (n === 1 ? 'شهر' : n === 2 ? 'شهرين' : `${n} ${n <= 10 ? 'شهور' : 'شهر'}`);

/** «رواتب 11 شهر»، «رواتب وإيجار 14 شهر»: خانة الحساب، على شهور الشغلة. والفاشلة معها تكلفتها. */
export const billText = ({ rent, months, cost }: Pick<Settlement, 'rent' | 'months' | 'cost'>): string => cost > 0 ? 'المصاريف والتكلفة' : `${rent > 0 ? 'رواتب وإيجار' : 'رواتب'} ${monthsText(months)}`;

// ----- الموظف في المركز -----

/** نص المركز أول مرة بعد الشراء. */
export const SEND_INVITE = 'اسحب موظف';
/** «+4 لمبات»: وش يرجع به. العلامة الأولى تخلي السطر من اليمين، وإلا الإشارة تقلبه. */
export const lampsText = (n: number): string => `\u200F${signed(n, true)} لمبات`;
/** على نص المركز ولافتة مكتبه. */
export const researchVerb = (name: string): string => (isFemale(name) ? 'تبحث' : 'يبحث');
/** فوق مكتبه لما يرجع. */
export const broughtText = (name: string, n: number): string => `${isFemale(name) ? 'جابت' : 'جاب'} ${n} لمبات`;
/** لون ما يبقى له أحد في اللعبة الجاية. */
export const gapText = (skill: Skill): string => `بدون ${LATE_SKILL[skill].bare}`;

/** المحرك كبر بعد الأبحاث: عنوان، وسطر تحته. */
export function engineNews(level: number): readonly [string, string] {
  const { charges } = ENGINES[level - 1];
  return ['المحرك كبر!', `يخلّص ${charges === 1 ? 'مهمة' : charges === 2 ? 'مهمتين' : `${charges} مهام`} كل لعبة`];
}

// ----- جهازك -----

/** اسم القطعة، ومعه «لل...»: «ناقصك 120 ألف للشاشة». */
const PART_NAME: Record<ConsolePart['id'], { name: string; to: string }> = {
  chip: { name: 'المعالج', to: 'للمعالج' },
  screen: { name: 'الشاشة', to: 'للشاشة' },
  speaker: { name: 'السماعة', to: 'للسماعة' },
  pad: { name: 'يد التحكم', to: 'ليد التحكم' },
};
const PARTS = CONSOLE.PARTS.length;

/** أول ما يتعرف على الجهاز: ثاني زيارة للدكّان. */
export const CONSOLE_GOAL = `اجمع ${PARTS} قطع، واصنع جهازك`;

/** تحت الجهاز على الرف: «0 من 4» قبل المركز، وبعده سعر القطعة الجاية أو متى تفتح. */
export function consoleLabel(run: Pick<Run, 'centre' | 'parts' | 'month' | 'device'>): string {
  if (run.device) return `نزل في ${yearAt(run.device.released)}`;
  const part = nextPart(run);
  if (!run.centre) return `${run.parts} من ${PARTS}`;
  if (!part) return 'جهازك جاهز';
  return yearAt(run.month) < part.opens ? `في ${part.opens}` : money(part.price);
}

/** «‎+10٪ جهازك»: كم تزيد القطع على المبيعات. العلامة الأولى تخلي السطر من اليمين، وإلا الإشارة تقلبه. */
export const bonusText = (parts: number): string => `\u200F${signed(Math.round(parts * CONSOLE.SALES_BONUS * 100), true)}٪ جهازك`;

/** وأنت شايل الكيس للجهاز: وش القطعة، ووش تعطيك (أو كم ينقصك). */
export const partTitle = (part: ConsolePart): string => `${PART_NAME[part.id].name} لجهازك`;
export const PART_GIVES = `ألعابك تبيع ${Math.round(CONSOLE.SALES_BONUS * 100)}٪ أكثر`;
export const shortText = (short: number): string => `ناقصك ${moneyUp(short)}`;
/** «ليد التحكم»: سطر لحاله تحت النقص، وإلا ينكسر على 320. */
export const partFor = (part: ConsolePart): string => PART_NAME[part.id].to;

/** بعد الشراء. parts = كم صار عنده. */
export const partDone = (parts: number): string => (parts >= PARTS ? 'جهازك جاهز!' : `ركّبت ${PART_NAME[CONSOLE.PARTS[parts - 1].id].name}! ${parts} من ${PARTS}`);

/** الضربة وعددها: ضربة، ضربتين، 3 إلى 10 ضربات، ومن 11 ترجع مفرد («12 ضربة»). الرقم نفسه مكتوب كبير جنبها. */
export function hitsWord(hits: number): string {
  return hits === 1 || hits > 10 ? 'ضربة' : hits === 2 ? 'ضربتين' : 'ضربات';
}

// ----- نتيجة اللعبة، والنهاية -----

/** مهمة، مهمتين، 3 إلى 10 مهام، ومن 11 مفرد. */
export const tasksText = (n: number): string => (n === 1 ? 'مهمة' : n === 2 ? 'مهمتين' : `${n} ${n <= 10 ? 'مهام' : 'مهمة'}`);
/** سنة، سنتين، 3 إلى 10 سنين، ومن 11 مفرد. */
export const yearsText = (n: number): string => (n === 1 ? 'سنة' : n === 2 ? 'سنتين' : `${n} ${yearsWord(n)}`);
/** الكلمة لحالها جنب الرقم الكبير. */
export const yearsWord = (n: number): string => (n >= 3 && n <= 10 ? 'سنين' : 'سنة');

/** ليش ما ضربت: تحت المبلغ على اللوحة، وقبله رسمته. */
export function causeText(cause: MissCause, { unfinished, offSkill }: Pick<Review, 'unfinished' | 'offSkill'>): string {
  if (cause === 'late') return `ما لحقت ${tasksText(unfinished)}`;
  return cause === 'offSkill' ? `${tasksText(offSkill)} من غير أهلها` : 'النقاد ما اتفقوا عليها';
}
/** الربح محسوب معه دخلها في الشهور الجاية. */
const LATER_TEXT = 'مع اللي بيجيك';

/** السطر اللي تحت المبلغ: الفاشلة سببها، حتى لو ربّحت (وإلا ما يدري وش كان ناقصه). والضربة ما لها سبب. */
export function plateText({ net, cause }: Verdict, review: Pick<Review, 'unfinished' | 'offSkill'>): string {
  if (!cause) return LATER_TEXT;
  return `${net < 0 ? '' : 'ما ضربت: '}${causeText(cause, review)}`;
}

/** تحت الاسم لين أول ضربة: وش يخليها ضربة، قبل ما يقلب الأوراق. */
export const HIT_RULE = `ضربة إذا المتوسط ${STUDIO.HIT_AVERAGE} وفوق`;

/** كم اختيار يقول إن اللامع يبيع أكثر، بعد أول لعبة. */
const TEACH_WANTED = 2;

/** سطر الاختيار. أول لعبة: وش المربعات، لأنه يختار عليها. وبعدها كم مرة اللامع. */
export function chooseLine({ games, big, costs }: { games: number; big: boolean; costs: string | null }): string {
  if (games > 0 && games <= TEACH_WANTED) return 'الجمهور يبي اللامع: يبيع مرة ونص';
  if (big) return 'لو ضربت يرجع الكيس';
  return costs === null ? 'المربعات مهامها، وفريقك تحت' : `لو فشلت ${costs}`;
}

/** اللوحة كلها بجملة وحدة، لقارئ الشاشة. */
export function verdictText(verdict: Verdict, review: Pick<Review, 'unfinished' | 'offSkill'>): string {
  const { net, cause } = verdict;
  return `${net < 0 ? 'خسّرتك' : 'ربّحتك'} ${money(Math.abs(net))}${cause ? (net < 0 ? ':' : '،') : ''} ${plateText(verdict, review)}`;
}

/** تحت السنين في الإفلاس: «19 ضربة، وصنعت جهازك» أو «باقي قطعتين على جهازك». */
export function endLine(run: Pick<Run, 'shelf' | 'device' | 'parts'>): string {
  const hits = hitsOf(run);
  const count = hits === 0 ? 'ولا ضربة' : hits <= 2 ? hitsWord(hits) : `${hits} ${hitsWord(hits)}`;
  const left = PARTS - run.parts;
  const mine = run.device ? 'وصنعت جهازك' : left <= 0 ? 'وجهازك ينتظر تصنعه' : `وباقي ${left === 1 ? 'قطعة' : left === 2 ? 'قطعتين' : `${left} قطع`} على جهازك`;
  return `${count}، ${mine}`;
}

/** رقمك: record = أحسن سنين قبل هذي الجولة. */
export const recordText = (years: number, record: number): string => (years > record ? 'رقم جديد!' : `أحسن رقم لك ${yearsText(record)}`);

/** على لوحة الإفلاس: كم كان باقي على رقمه. هذا اللي يخليه يبدأ جولة ثانية. */
export const chaseText = (years: number, record: number): string => (years > record ? 'رقم جديد!' : years === record ? 'نفس رقمك بالضبط' : `باقي ${yearsText(record - years)} على رقمك`);

/** تحت أحسن 4 على الرصيف: «و25 لعبة». */
export const restText = (n: number): string => `و${n === 1 ? 'لعبة' : n === 2 ? 'لعبتين' : `${n} ${n <= 10 ? 'ألعاب' : 'لعبة'}`}`;

/** كلام الراجعين فوق مكاتبهم. اثنين أو أكثر في صف واحد: بدون الفعل («بنجمة»، «4 لمبات»)، وإلا غطى واحد الثاني. */
export function shortSaid(said: string, crowded: boolean): string {
  return crowded ? said.slice(said.indexOf(' ') + 1) : said;
}
