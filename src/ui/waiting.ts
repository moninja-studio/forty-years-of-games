/**
 * الانتظار على الطاولة: الكل مشغول وباقي مهام. مين يخلّص أول من أهلها، وأي مهمة تنتظره.
 * يقرا المشروع وبس، وما يغيّر فيه شي. منطق نقي بدون React Native عشان ينختبر في Jest.
 */
import { STUDIO } from '../data/balance';
import type { Employee, Project, Skill } from '../engine/project';

export interface NextUp {
  employeeId: number;
  /** لون المهمة اللي تنتظره. */
  skill: Skill;
}

const left = (e: Employee) => e.workNeeded - e.workDone;

/** كم ثانية باقي على الموظف (0 = فاضي). alpha = كسر الخطوة الحالية. */
export const secondsLeft = (e: Employee, alpha = 0): number => (e.taskId === null ? 0 : Math.max(0, left(e) - alpha) / STUDIO.TICKS_PER_SECOND);

/** null = فيه سحبة صحيحة الحين (موظف فاضي من لون مهمة، أو المحرك)، أو ما بقى شي ينسحب. */
export function nextUp(p: Project): NextUp | null {
  if (p.over || p.charges > 0) return null;
  const waiting = p.tasks.filter((t) => t.status === 'waiting');
  if (!waiting.length || p.employees.some((e) => e.taskId === null && waiting.some((t) => t.skill === e.skill))) return null;
  const busy = p.employees.filter((e) => e.taskId !== null).sort((a, b) => left(a) - left(b));
  const own = busy.find((e) => waiting.some((t) => t.skill === e.skill));
  // ولا مهمة باقية لها أهل مشغولين: لو فيه فاضي من غير لونها يقدر ياخذها الحين
  const who = own ?? (p.employees.some((e) => e.taskId === null) ? undefined : busy[0]);
  if (!who) return null;
  return { employeeId: who.id, skill: own ? own.skill : waiting[0].skill };
}
