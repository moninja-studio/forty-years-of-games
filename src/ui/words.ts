/** نصوص تتغير حسب الشخص (مذكر، مؤنث، جمع). منطق نقي بدون React Native عشان ينختبر في Jest. */
import { STUDIO } from '../data/balance';
import { FEMALE_NAMES } from '../data/names';
import { gradeOf, nextGradeHits, type Outlook } from '../engine/run';
import { averageText } from './numbers';

export function isFemale(name: string): boolean {
  return FEMALE_NAMES.includes(name);
}

/**
 * سطر لوحة الدورة قبل ما تسحب أحد. lastGame = ما باقي إلا لعبة وحدة: اللي يروح الحين يغيب عنها،
 * ونجمته ما تلحق تفيد في هذي الجولة. نقولها بدل ما يدفع 60 ويكتشفها.
 */
export function trainHint(lastGame: boolean): string {
  return lastGame ? 'يغيب عن آخر لعبة' : 'يغيب مشروع، ويرجع بنجمة زيادة';
}

/** وأنت شايل مرشّح: وش يزيد عليك كل لعبة لو وظّفته. */
export function salaryHint(name: string, salary: number): string {
  return `${isFemale(name) ? 'راتبها' : 'راتبه'} ${salary} كل لعبة`;
}

/** أفلت المرشّح في مكان ما ينفع. */
export function placeHint(name: string): string {
  return `${isFemale(name) ? 'حطّها' : 'حطّه'} على مكتب فاضي`;
}

/** سطر لوحة الدورة عن اللي راحوا لها. */
export function awayHint(names: readonly string[]): string {
  if (names.length > 1) return 'يغيبون مشروع، ويرجعون بنجمة';
  return isFemale(names[0]) ? 'تغيب المشروع الجاي، وترجع بنجمة' : 'يغيب المشروع الجاي، ويرجع بنجمة';
}

/**
 * الخطر بكلمتين: وش لازم اللعبة الجاية تسوي عشان ما يفلس الاستوديو. null = المصاريف مغطّاة.
 * دقيقة عن قصد: المبيعات تدخل قبل ما تنخصم المصاريف، فما نقول «بتفلس» إلا إذا ولا درجة تكفي.
 */
export function needText({ risk, need, score }: Outlook): string | null {
  if (risk === 'none') return null;
  if (risk === 'short') return 'ما تكفي ضربة';
  if (risk === 'hit') return score! > STUDIO.HIT_AVERAGE ? `لازم ضربة ${averageText(score!)}` : 'لازم ضربة';
  return `لازم تبيع ${need}`;
}

const GRADE_TITLE = { legend: 'استوديو أسطوري!', success: 'استوديوك نجح!', survived: 'استوديوك صمد!' } as const;

/** عنوان نهاية اللي وصل 1999. */
export function gradeTitle(hits: number): string {
  return GRADE_TITLE[gradeOf(hits)];
}

/** تحت الضربات: وش يوصّلك للعنوان اللي فوق. */
export function goalText(hits: number, games: number): string {
  const next = nextGradeHits(hits);
  if (next !== null) return gradeOf(next) === 'legend' ? `بـ${next} يصير أسطوري` : `بـ${next} ينجح`;
  return hits >= games ? 'كل ألعابك ضربات!' : `بـ${games} تصير كاملة`;
}
