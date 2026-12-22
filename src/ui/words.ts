/** نصوص تتغير حسب الشخص (مذكر، مؤنث، جمع). منطق نقي بدون React Native عشان ينختبر في Jest. */
import { FEMALE_NAMES } from '../data/names';

export function isFemale(name: string): boolean {
  return FEMALE_NAMES.includes(name);
}

/** سطر لوحة الدورة عن اللي راحوا لها. */
export function awayHint(names: readonly string[]): string {
  if (names.length > 1) return 'يغيبون مشروع، ويرجعون بنجمة';
  return isFemale(names[0]) ? 'تغيب المشروع الجاي، وترجع بنجمة' : 'يغيب المشروع الجاي، ويرجع بنجمة';
}
