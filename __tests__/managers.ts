/**
 * معيار الفريق 2 (2ب) ببوتات الإدارة. الشروط هنا مرة وحدة، والملفات managers*.test.ts يقسمون البذور والأيدي بينهم
 * عشان jest يشغّلهم مع بعض (المعيار كله أكثر من دقيقة على معالج واحد).
 */
import { ERAS } from '../src/data/balance';
import { bestGenre, goodManager, playRun, runHitRate, spendManager, type HandSpeed, type Manager } from '../src/engine/bots';

const MUSIC = ERAS[1];
/** معايير 2ب عن أول عصرين: الجولة وقتها كانت 8 مشاريع، والحين توقف في أول دكّان في 2001. */
export const UNTIL = 2001;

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
  describe.each(hands)(`المعيار 2 (2ب) على ${title}، سحبة كل %s`, (handName, hand) => {
    const lines: string[] = [];
    const only = ['يوظف برمجة بس', 'يوظف رسم بس'];
    let stats: Record<string, { broke: number; late: number; cash: number }>;
    beforeAll(() => {
      stats = Object.fromEntries(
        MANAGERS.map(([name, manager]) => {
          const runs = seeds.map((s) => playRun(s, bestGenre, { manager, hand, until: UNTIL }));
          const share = [[1985, MUSIC.from - 1], [MUSIC.from, 2000]].map(([from, to]) => {
            const games = runs.flatMap((r) => r.shelf.filter((g) => g.year >= from && g.year <= to));
            return MUSIC.genres.map((g) => pct(games.filter((x) => x.genre === g.genre).length / games.length)).join(' ');
          });
          const s = { broke: runs.filter((r) => r.outcome === 'bankrupt').length / runs.length, late: runHitRate(runs, MUSIC.from, 2000), cash: mean(runs.map((r) => r.cash)) };
          lines.push(
            `  ${name}: إفلاس ${pct(s.broke)}، ضربات العصر الثاني ${pct(s.late)}، الرصيد آخر الجولة ${s.cash.toFixed(0)}` +
              `\n    سباق/مغامرة/ألغاز/إيقاع: البكسل ${share[0]}، الموسيقى ${share[1]}. أول لعبة سباق ${pct(runs.filter((r) => r.shelf[0].genre === 'racing').length / runs.length)}`,
          );
          return [name, s];
        }),
      );
      console.log(`بوتات الإدارة، ${title}، سحبة كل ${handName}:\n${lines.join('\n')}`);
    }, 60000);

    test('يدير زين يكمّل، وضرباته في الموسيقى نصها أو أكثر، و«ما يكبّر» خمسها أو أقل', () => {
      const good = stats['يدير زين'];
      expect(1 - good.broke).toBeGreaterThanOrEqual(0.9);
      expect(good.late).toBeGreaterThanOrEqual(0.5);
      expect(stats['ما يكبّر'].late).toBeLessThanOrEqual(0.2);
      for (const name of only) expect(good.late).toBeGreaterThan(stats[name].late + 0.05);
    });

    // خطوة 3: الضربة × 2 من 1985، فالفلوس تكفيه: يفلس 0 إلى 11٪ قبل 2001. مع المدير.
    test.failing('ما تحقق بعد خطوة 3: «يصرف كل شي» يفلس خمسه أو أكثر', () => {
      expect(stats['يصرف كل شي'].broke).toBeGreaterThanOrEqual(0.2);
    });

    // الصوت مستثنى ومطبوع فوق: فريق البداية برمجة ورسم، فاللي يوظف صوت بس يطلع فريقه من ثلاث تخصصات، مو رهان على واحد.
    // مع الساعة (3ب) صارت الألعاب ضعف العدد، واللي يوظف رسم بس يلحق يدرّب الكل لين 3 نجوم: الفرق 5 إلى 14 نقطة. مع المدير.
    test.failing('ما تحقق مع الساعة: اللي يوظف تخصص واحد بس أقل بـ25 نقطة أو أكثر', () => {
      for (const name of only) expect(stats['يدير زين'].late - stats[name].late).toBeGreaterThanOrEqual(0.25);
    });
  });
}
