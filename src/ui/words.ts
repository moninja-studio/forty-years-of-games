/** نصوص تتغير حسب الشخص (مذكر، مؤنث، جمع). منطق نقي بدون React Native عشان ينختبر في Jest. */
import { ENGINES } from '../data/balance';
import { FEMALE_NAMES } from '../data/names';
import type { Hq } from '../data/balance';
import { gradeOf, nextGradeHits, type LastDeskWarning, type Outlook } from '../engine/run';

export function isFemale(name: string): boolean {
  return FEMALE_NAMES.includes(name);
}

/**
 * سطر لوحة الدورة قبل ما تسحب أحد. lastGame = ما باقي إلا لعبة وحدة: اللي يروح الحين يغيب عنها،
 * ونجمته ما تلحق تفيد في هذي الجولة. نقولها بدل ما يدفع 60 ويكتشفها. ومثلها الراتب: كل نجمة تزيده لين آخر الجولة.
 */
export function trainHint(lastGame: boolean): string {
  return lastGame ? 'يغيب عن آخر لعبة' : 'يغيب مشروع، ويرجع بنجمة وراتب أعلى';
}

/** وأنت شايل مرشّح: وش يزيد عليك كل لعبة لو وظّفته. */
export function salaryHint(name: string, salary: number): string {
  return `${isFemale(name) ? 'راتبها' : 'راتبه'} ${salary} كل لعبة`;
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
  if (names.length > 1) return 'يغيبون مشروع، ويرجعون بنجمة';
  return `${verb} المشروع الجاي، و${isFemale(names[0]) ? 'ترجع' : 'يرجع'} بنجمة`;
}

/**
 * الخطر بكلمتين: وش لازم اللعبة الجاية تسوي عشان ما يفلس الاستوديو. null = المصاريف مغطّاة.
 * دقيقة عن قصد: المبيعات تدخل قبل ما تنخصم المصاريف، فما نقول «بتفلس» إلا إذا ولا درجة تكفي.
 */
export function needText({ risk, need }: Outlook): string | null {
  if (risk === 'none') return null;
  if (risk === 'short') return 'ما تكفي ضربة';
  // ما نقول «لازم ضربة»: لعبة لامعة بدون ضربة ممكن تكفي
  return risk === 'wanted' ? 'ما يكفي إلا اللامع' : `لازم تبيع ${need}`;
}

/** لمبة، لمبتين، 3 إلى 10 لمبات، ومن 11 ترجع مفرد. */
const lampsWord = (n: number): string => (n === 1 ? 'لمبة' : n === 2 ? 'لمبتين' : `${n} ${n <= 10 ? 'لمبات' : 'لمبة'}`);

/** تحت سعر الكيس وهو بيدك: كم باقي للمحرك، قبل هذا الكيس. */
export const bagHint = (left: number): string => `باقي ${lampsWord(left)} للمحرك`;

/** وصل المحرك (level 1)، أو كبر. */
export function engineNews(level: number): string {
  const { charges } = ENGINES[level - 1];
  const tasks = charges === 1 ? 'مهمة' : charges === 2 ? 'مهمتين' : `${charges} مهام`;
  return `${level === 1 ? 'المحرك صار عندك!' : 'المحرك كبر!'} يخلّص ${tasks} كل لعبة`;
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
