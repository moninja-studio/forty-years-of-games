/**
 * معيار الفريق 2 (2ب) ببوتات الإدارة. الشروط هنا مرة وحدة، والملفات managers*.test.ts يقسمون البذور والأيدي بينهم
 * عشان jest يشغّلهم مع بعض (المعيار كله أكثر من دقيقة على معالج واحد).
 */
import { ERAS } from '../src/data/balance';
import { bestGenre, goodManager, playRun, runHitRate, spendManager, type HandSpeed, type Manager } from '../src/engine/bots';

const MUSIC = ERAS[1];
/** معايير 2ب عن أول عصرين: الجولة وقتها 8 مشاريع. */
export const PROJECTS = 8;
export const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** يد الإنسان في الوثيقة، ويد أبطأ (للقياس، ومعاييرها نفسها). */
export const HANDS: [string, HandSpeed][] = [
  ['0.8–1.6 ث', [0.8, 1.6]],
  ['1–2 ث', [1, 2]],
];
export const pct = (n: number) => `${(n * 100).toFixed(1)}٪`;
export const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

const MANAGERS: [string, Manager | undefined][] = [
  ['يدير زين', goodManager()],
  ['ما يكبّر', undefined],
  ['يصرف كل شي', spendManager],
  ['يوظف برمجة بس', goodManager({ only: 'code' })],
  ['يوظف رسم بس', goodManager({ only: 'art' })],
  ['يوظف صوت بس', goodManager({ only: 'sound' })],
];

export function checkManagers(title: string, seeds: readonly number[], hands: typeof HANDS): void {
  describe(`المعيار 2 (2ب) على ${title}`, () => {
    test.each(hands)('سحبة كل %s', (handName, hand) => {
      const lines: string[] = [];
      const stats = Object.fromEntries(
        MANAGERS.map(([name, manager]) => {
          const runs = seeds.map((s) => playRun(s, bestGenre, { manager, hand, projects: PROJECTS }));
          const share = [0, 4].map((from) => {
            const games = runs.flatMap((r) => r.shelf.slice(from, from + 4));
            return MUSIC.genres.map((g) => pct(games.filter((x) => x.genre === g.genre).length / games.length)).join(' ');
          });
          const s = { broke: runs.filter((r) => r.outcome === 'bankrupt').length / runs.length, late: runHitRate(runs, 4), cash: mean(runs.map((r) => r.cash)) };
          lines.push(
            `  ${name}: إفلاس ${pct(s.broke)}، ضربات العصر الثاني ${pct(s.late)}، الرصيد آخر الجولة ${s.cash.toFixed(0)}` +
              `\n    سباق/مغامرة/ألغاز/إيقاع: البكسل ${share[0]}، 1993 ${share[1]}. أول لعبة سباق ${pct(runs.filter((r) => r.shelf[0].genre === 'racing').length / runs.length)}`,
          );
          return [name, s];
        }),
      );
      console.log(`بوتات الإدارة، ${title}، سحبة كل ${handName}:\n${lines.join('\n')}`);
  
      const good = stats['يدير زين'];
      expect(1 - good.broke).toBeGreaterThanOrEqual(0.9);
      expect(good.late).toBeGreaterThanOrEqual(0.5);
      expect(stats['ما يكبّر'].late).toBeLessThanOrEqual(0.2);
      expect(stats['يصرف كل شي'].broke).toBeGreaterThanOrEqual(0.2);
      // الصوت مستثنى ومطبوع فوق: فريق البداية برمجة ورسم، فاللي يوظف صوت بس يطلع فريقه من ثلاث تخصصات، مو رهان على واحد
      for (const only of ['يوظف برمجة بس', 'يوظف رسم بس']) expect(good.late - stats[only].late).toBeGreaterThanOrEqual(0.25);
    }, 60000);
  });
}
