/** نصوص تتغير حسب الشخص (مذكر، مؤنث، جمع). منطق نقي بدون React Native عشان ينختبر في Jest. */
import { FEMALE_NAMES } from '../data/names';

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
