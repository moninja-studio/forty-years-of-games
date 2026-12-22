/**
 * الأغلفة: كل اسم ممكن يطلع في الجولة له رسمة تخصه (coverSpec.ts).
 * لو انضافت كلمة في gameNames.ts بدون رسمة، هذا الاختبار يفشل بدل ما يطلع غلاف عام بصمت.
 */
import { GAME_NAMES } from '../src/data/gameNames';
import type { Genre } from '../src/engine/run';
import { BEAT_EXTRA, BEAT_VIEW, coverSpec, PUZZLE_EXTRA, PUZZLE_VIEW, QUEST_EXTRA, QUEST_VIEW, RACE_EXTRA, RACE_VIEW, ROLE_EXTRA, ROLE_VIEW } from '../src/ui/coverSpec';

const MAPS: Record<Genre, { first: Record<string, string>; second: Record<string, string> }> = {
  racing: { first: RACE_EXTRA, second: RACE_VIEW },
  adventure: { first: QUEST_EXTRA, second: QUEST_VIEW },
  puzzle: { first: PUZZLE_VIEW, second: PUZZLE_EXTRA },
  rhythm: { first: BEAT_EXTRA, second: BEAT_VIEW },
  rpg: { first: ROLE_EXTRA, second: ROLE_VIEW },
};
const genres = Object.keys(GAME_NAMES) as Genre[];
const namesOf = (g: Genre) => GAME_NAMES[g].first.flatMap((a) => GAME_NAMES[g].second.map((b) => `${a} ${b}`));

describe('أغلفة الألعاب', () => {
  test.each(genres)('%s: كل كلمة في الأسماء لها رسمة', (g) => {
    expect(GAME_NAMES[g].first.filter((w) => !MAPS[g].first[w])).toEqual([]);
    expect(GAME_NAMES[g].second.filter((w) => !MAPS[g].second[w])).toEqual([]);
  });

  test.each(genres)('%s: كل اسم له رسمة تختلف عن الباقي', (g) => {
    const looks = namesOf(g).map((n) => {
      const { view, extra } = coverSpec(g, n, 1985);
      return `${view}+${extra}`;
    });
    expect(new Set(looks).size).toBe(looks.length);
  });

  test('نفس الاسم ونفس السنة = نفس الغلاف بالحرف', () => {
    for (const g of genres) for (const n of namesOf(g)) expect(coverSpec(g, n, 1989)).toEqual(coverSpec(g, n, 1989));
  });

  test('السنة تغيّر الشكل، والدرجات الثلاث كلها تطلع', () => {
    for (const g of genres) {
      const names = namesOf(g);
      const changed = names.filter((n) => JSON.stringify(coverSpec(g, n, 1985)) !== JSON.stringify(coverSpec(g, n, 1987)));
      expect(changed.length).toBeGreaterThan(names.length * 0.9);
      expect(new Set(names.map((n) => coverSpec(g, n, 1985).tone)).size).toBe(3);
    }
  });

  test('بدون اسم (الاختيار): غلاف النوع ثابت', () => {
    for (const g of genres) expect(coverSpec(g)).toBe(coverSpec(g));
  });
});
