/** نصوص تتغير حسب الشخص (مذكر، مؤنث، جمع). منطق نقي بدون React Native عشان ينختبر في Jest. */
import { CONSOLE, ENGINES, type ConsolePart } from '../data/balance';
import { FEMALE_NAMES } from '../data/names';
import type { Hq } from '../data/balance';
import type { Skill } from '../engine/project';
import { gradeOf, nextGradeHits, nextPart, yearAt, type LastDeskWarning, type Outlook, type Run, type Settlement } from '../engine/run';
import { money, signed } from './numbers';

export function isFemale(name: string): boolean {
  return FEMALE_NAMES.includes(name);
}

/**
 * سطر لوحة الدورة قبل ما تسحب أحد. lastGame = ما باقي إلا لعبة وحدة: اللي يروح الحين يغيب عنها،
 * ونجمته ما تلحق تفيد في هذي الجولة. نقولها بدل ما يدفع 60 ويكتشفها. ومثلها الراتب: كل نجمة تزيده لين آخر الجولة.
 */
export function trainHint(lastGame: boolean): string {
  return lastGame ? 'يغيب عن آخر لعبة' : 'يغيب لعبة، ويرجع بنجمة وراتب أعلى';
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

/** سطر لوحة الدورة عن اللي راحوا لها. قبل آخر لعبة ما نوعد بنجمة: ما تلحق تفيد (مثل trainHint). */
export function awayHint(names: readonly string[], lastGame: boolean): string {
  const verb = names.length > 1 ? 'يغيبون' : isFemale(names[0]) ? 'تغيب' : 'يغيب';
  if (lastGame) return `${verb} عن آخر لعبة`;
  if (names.length > 1) return 'يغيبون لعبة، ويرجعون بنجمة';
  return `${verb} اللعبة الجاية، و${isFemale(names[0]) ? 'ترجع' : 'يرجع'} بنجمة`;
}

/**
 * الخطر بكلمتين: وش لازم اللعبة الجاية تسوي عشان ما يفلس الاستوديو. null = المصاريف مغطّاة.
 * دقيقة عن قصد: المبيعات تدخل قبل ما تنخصم المصاريف، فما نقول «بتفلس» إلا إذا ولا درجة تكفي.
 */
export function needText({ risk, need }: Outlook): string | null {
  if (risk === 'none') return null;
  if (risk === 'short') return 'ما تكفي ضربة';
  // ما نقول «لازم ضربة»: لعبة لامعة بدون ضربة ممكن تكفي
  return risk === 'wanted' ? 'ما يكفي إلا اللامع' : `لازم تبيع ${need} ألف`;
}

/** أسماء الشهور على التقويم. */
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'] as const;
export const monthName = (month: number): string => MONTHS[month % 12];
/** «مارس 1987». month = كم شهر من يناير 1985. */
export const dateText = (month: number): string => `${monthName(month)} ${yearAt(month)}`;

/** شهر، شهرين، 3 إلى 10 شهور، ومن 11 ترجع مفرد. */
export const monthsText = (n: number): string => (n === 1 ? 'شهر' : n === 2 ? 'شهرين' : `${n} ${n <= 10 ? 'شهور' : 'شهر'}`);

/** «رواتب 11 شهر»، «رواتب وإيجار 14 شهر»: خانة الحساب، على شهور الشغلة. */
export const billText = ({ rent, months }: Pick<Settlement, 'rent' | 'months'>): string => `${rent > 0 ? 'رواتب وإيجار' : 'رواتب'} ${monthsText(months)}`;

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
export function consoleLabel(run: Pick<Run, 'centre' | 'parts' | 'month'>): string {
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
/** من المليون الرقم خانتين: النقص يتقرّب لفوق، وإلا يجمعه كله وباقي ناقصه كم ألف. */
export const shortText = (short: number): string => `ناقصك ${money(short < 1000 ? short : Math.ceil(short / 10) * 10)}`;
/** «ليد التحكم»: سطر لحاله تحت النقص، وإلا ينكسر على 320. */
export const partFor = (part: ConsolePart): string => PART_NAME[part.id].to;

/** بعد الشراء. parts = كم صار عنده. */
export const partDone = (parts: number): string => (parts >= PARTS ? 'جهازك جاهز!' : `ركّبت ${PART_NAME[CONSOLE.PARTS[parts - 1].id].name}! ${parts} من ${PARTS}`);

/** لافتة النهاية: وين وصل، ووش صار بجهازه. الجهاز هو الهدف، فالنهاية لازم تجاوب عنه. */
export function endLine({ month, parts }: Pick<Run, 'month' | 'parts'>): string {
  const left = PARTS - parts;
  const mine = left <= 0 ? 'وصنعت جهازك' : `وباقي ${left === 1 ? 'قطعة' : left === 2 ? 'قطعتين' : `${left} قطع`} على جهازك`;
  return `وصلت ${yearAt(month)}، ${mine}`;
}

/** الضربة وعددها: ضربة، ضربتين، 3 إلى 10 ضربات، ومن 11 ترجع مفرد («12 ضربة»). الرقم نفسه مكتوب كبير جنبها. */
export function hitsWord(hits: number): string {
  return hits === 1 || hits > 10 ? 'ضربة' : hits === 2 ? 'ضربتين' : 'ضربات';
}

/** نفسها جملة كاملة لقارئ الشاشة: «ضربتين من 8». */
export function hitsLabel(hits: number, games: number): string {
  const count = hits === 0 ? 'ولا ضربة' : hits <= 2 ? hitsWord(hits) : `${hits} ${hitsWord(hits)}`;
  return `${count} من ${games}`;
}

const GRADE_TITLE = { legend: 'استوديو أسطوري!', success: 'استوديوك نجح!', survived: 'استوديوك صمد!' } as const;

/** عنوان نهاية اللي كمّل الجولة. */
export function gradeTitle(hits: number): string {
  return GRADE_TITLE[gradeOf(hits)];
}

/** تحت الضربات: وش يوصّلك للعنوان اللي فوق. */
export function goalText(hits: number, games: number): string {
  const next = nextGradeHits(hits);
  if (next !== null) return gradeOf(next) === 'legend' ? `بـ${next} يصير أسطوري` : `بـ${next} ينجح`;
  return hits >= games ? 'كل ألعابك ضربات!' : `بـ${games} تصير كاملة`;
}
