/**
 * QA (المرحلة 1): بوتات إضافية تفحص «هل فيه طريقة سهلة تفوز بدون تفكير؟».
 * الأرقام هنا للقراءة (docs/studio/QA.md)، وما نغيّر بها التوازن: تغيير الأرقام قرار تصميم.
 * الشرط الوحيد: ما فيه طريقة أبسط تتفوق على الذكي (لو صار، معناه قرار «أنتظر ولا أعطي غيره» ما له قيمة).
 */
import { botStats, randomPolicy, smartPolicy, type Policy } from '../src/engine/bots';
import { isFree } from '../src/engine/project';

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
