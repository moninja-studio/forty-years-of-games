/**
 * QA (المرحلة 1، وتحتها 2أ): بوتات إضافية تفحص «هل فيه طريقة سهلة تفوز بدون تفكير؟».
 * الأرقام هنا للقراءة (docs/studio/QA.md)، وما نغيّر بها التوازن: تغيير الأرقام قرار تصميم.
 * الشرط الوحيد: ما فيه طريقة أبسط تتفوق على الذكي (لو صار، معناه قرار «أنتظر ولا أعطي غيره» ما له قيمة).
 */
import { bestGenre, botStats, playRun, randomGenre, randomPolicy, runHitRate, smartPolicy, type GenrePolicy, type Manager, type Policy } from '../src/engine/bots';
import { isFree } from '../src/engine/project';
import { train, type Genre, type Run, type ShelfGame } from '../src/engine/run';

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);

/** «أعطِ أي شي لأي فاضي بسرعة»: أول مهمة لأول موظف فاضي، بدون نظر للون. */
const greedyAny: Policy = (p) => {
  const e = p.employees.find(isFree);
  const t = p.tasks.find((w) => w.status === 'waiting');
  return e && t ? { employeeId: e.id, taskId: t.id } : null;
};

/** «طابق اللون، وإذا ما فيه أعطِ أي فاضي فوراً»: بدون تفكير بالانتظار. */
const greedyMatchFirst: Policy = (p) => {
  const free = p.employees.filter(isFree);
  const waiting = p.tasks.filter((t) => t.status === 'waiting');
  if (!free.length || !waiting.length) return null;
  for (const e of free) {
    const t = waiting.find((w) => w.skill === e.skill);
    if (t) return { employeeId: e.id, taskId: t.id };
  }
  return { employeeId: free[0].id, taskId: waiting[0].id };
};

/** «طابق اللون بس»: ما يعطي أحد من غير تخصصه أبداً. */
const matchOnly: Policy = (p) => {
  const waiting = p.tasks.filter((t) => t.status === 'waiting');
  for (const e of p.employees.filter(isFree)) {
    const t = waiting.find((w) => w.skill === e.skill);
    if (t) return { employeeId: e.id, taskId: t.id };
  }
  return null;
};

const POLICIES: [string, Policy][] = [
  ['عشوائي', randomPolicy],
  ['أي شي لأي فاضي', greedyAny],
  ['طابق اللون بس', matchOnly],
  ['طابق وإلا أي فاضي', greedyMatchFirst],
  ['ذكي', smartPolicy],
];

test('بوتات QA: ولا طريقة أبسط تتفوق على الذكي (0.7 و1.0 ث لكل سحبة)', () => {
  const lines: string[] = [];
  for (const drag of [0.7, 1.0]) {
    const stats = POLICIES.map(([name, policy]) => [name, botStats(policy, SEEDS, { dragSeconds: drag })] as const);
    const smart = stats[stats.length - 1][1];
    lines.push(`سحبة ${drag} ث:`);
    for (const [name, s] of stats) {
      lines.push(`  ${name}: متوسط النقاد ${s.meanAverage.toFixed(2)}، ضربات ${(s.hitRate * 100).toFixed(0)}٪، من غير التخصص ${s.meanOffSkill.toFixed(1)}، ما خلصت ${s.meanUnfinished.toFixed(1)}`);
      expect(s.meanScore).toBeLessThanOrEqual(smart.meanScore + 1e-9);
    }
  }
  console.log(lines.join('\n'));
});

// ----- المرحلة 2أ: هل اختيار النوع قرار فعلاً؟ (ألعاب 1985–1990 بفريق البداية) -----

/** الجواب المحفوظ بدون ما يطالع المربعات: سباق، وإذا مقفل نفس النوع الثاني دايماً. */
const memorized = (second: Genre): GenrePolicy => (run) => (run.shelf.at(-1)?.genre === 'racing' ? second : 'racing');

describe('QA 2أ: اختيار النوع على بذور غير بذور المعيار (10001–10400)', () => {
  const seeds = SEEDS.concat(SEEDS.map((s) => s + 200)).map((s) => s + 10000);
  const play = (policy: GenrePolicy, manager?: Manager) => seeds.map((s) => playRun(s, policy, { manager, until: 1991 }));
  const hits = (games: readonly ShelfGame[]) => games.filter((g) => g.hit).length / games.length;
  const of = (runs: readonly Run[], genre: Genre, from = 0) => runs.flatMap((r) => r.shelf.slice(from)).filter((g) => g.genre === genre);
  const pct = (n: number) => `${(n * 100).toFixed(1)}٪`;

  const best = play(bestGenre);
  const trained = play(bestGenre, (run) => {
    if (run.jobs === 1) train(run, 2); // الرسّام، ويرجع من اللعبة الثالثة
  });

  test('المعيار 4 يصمد: الأنسب 50–80٪، وأعلى من العشوائي بـ15 نقطة', () => {
    const rate = runHitRate(best);
    expect(rate).toBeGreaterThanOrEqual(0.5);
    expect(rate).toBeLessThanOrEqual(0.8);
    expect(rate - runHitRate(play(randomGenre))).toBeGreaterThanOrEqual(0.15);
  });

  test('المغامرة تنختار أحياناً، وبعد تدريب الرسّام تصير خيار قوي', () => {
    const share = of(best, 'adventure').length / best.flatMap((r) => r.shelf).length;
    const before = hits(of(best, 'adventure', 2));
    const after = hits(of(trained, 'adventure', 2));
    console.log(`المغامرة: الأنسب اختارها ${pct(share)}، وضربت ${pct(before)}، وبعد تدريب الرسّام ${pct(after)}`);
    expect(share).toBeGreaterThanOrEqual(0.1);
    expect(share).toBeLessThanOrEqual(0.4);
    expect(after).toBeGreaterThanOrEqual(before + 0.2);
  });

  const [puzzle, adventure] = [runHitRate(play(memorized('puzzle'))), runHitRate(play(memorized('adventure')))];
  test('الجواب المحفوظ (سباق ثم ألغاز، أو سباق ثم مغامرة) أضعف من اللي يطالع المربعات', () => {
    console.log(
      `الأنسب ${pct(runHitRate(best))}، ومحفوظ سباق ثم ألغاز ${pct(puzzle)}، وسباق ثم مغامرة ${pct(adventure)}، ` +
        `ومع تدريب الرسّام بعد أول لعبة ${pct(runHitRate(trained))}`,
    );
    expect(runHitRate(best) - Math.max(puzzle, adventure)).toBeGreaterThanOrEqual(0.05);
  });

  // مع الساعة صارت ألعاب البكسل 8–9 بدل 4، والفرق 7.3 نقطة. مع المدير
  test.failing('ما تحقق مع الساعة: الفرق 8 نقاط أو أكثر', () => {
    expect(runHitRate(best) - Math.max(puzzle, adventure)).toBeGreaterThanOrEqual(0.08);
  });
});
