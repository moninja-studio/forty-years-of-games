/**
 * يشغّل مشروع المحرك مع إطارات الشاشة: يجمع الوقت الحقيقي وينادي step() بخطوات ثابتة.
 * React ما يعيد الرسم كل إطار: بس لما يصير حدث (سحبة، مهمة خلصت، النهاية).
 * الحلقات (الوقت والشغل) تشترك في إشعار الإطار وتتحدث لحالها.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { STUDIO } from '../data/balance';
import { assign, assignLamp, dropLamp, feedEngine, grabLamp, lampOn, step, type AssignResult, type EngineResult, type LampResult, type Project } from '../engine/project';

/** إذا تأخر إطار أكثر من هذا (التطبيق راح للخلفية مثلاً) ما نقفز بالوقت: كأنه توقف. */
const MAX_FRAME_SECONDS = 0.1;
const TICK_SECONDS = 1 / STUDIO.TICKS_PER_SECOND;

type Listener = () => void;

export class ProjectRunner {
  /** يزيد مع كل حدث يغيّر الشاشة. */
  version = 0;
  /** كسر الخطوة الحالية (0..1) عشان الحلقات تتحرك بنعومة بين الخطوات. */
  alpha = 0;

  private acc = 0;
  private last = -1;
  private raf: number | null = null;
  private readonly onEvent = new Set<Listener>();
  private readonly onFrame = new Set<Listener>();

  constructor(readonly project: Project) {}

  start(): void {
    if (this.raf !== null || this.project.review) return;
    this.last = -1;
    this.raf = requestAnimationFrame(this.loop);
  }

  stop(): void {
    if (this.raf !== null) cancelAnimationFrame(this.raf);
    this.raf = null;
  }

  assign(taskId: number, employeeId: number): AssignResult {
    const res = assign(this.project, taskId, employeeId);
    if (res === 'ok') this.emitEvent();
    return res;
  }

  grabLamp(): boolean {
    return grabLamp(this.project);
  }

  /** اللمبة انفلتت بدون ما ياخذها أحد. */
  dropLamp(): void {
    dropLamp(this.project);
    this.emitEvent();
  }

  assignLamp(employeeId: number): LampResult {
    const res = assignLamp(this.project, employeeId);
    if (res === 'ok') this.emitEvent();
    return res;
  }

  feedEngine(taskId: number): EngineResult {
    const res = feedEngine(this.project, taskId);
    if (res === 'ok') this.emitEvent();
    return res;
  }

  subscribeEvent = (fn: Listener): (() => void) => {
    this.onEvent.add(fn);
    return () => this.onEvent.delete(fn);
  };

  subscribeFrame = (fn: Listener): (() => void) => {
    this.onFrame.add(fn);
    return () => this.onFrame.delete(fn);
  };

  getVersion = (): number => this.version;

  private emitEvent(): void {
    this.version++;
    this.onEvent.forEach((fn) => fn());
  }

  private loop = (now: number): void => {
    const p = this.project;
    const dt = this.last < 0 ? 0 : Math.min(MAX_FRAME_SECONDS, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.acc += dt;

    const before = screenKey(p);
    while (this.acc >= TICK_SECONDS && !p.review) {
      this.acc -= TICK_SECONDS;
      step(p); // المنطق كله في المحرك
    }
    this.alpha = p.review ? 0 : this.acc / TICK_SECONDS;
    if (screenKey(p) !== before || p.review) this.emitEvent();
    this.onFrame.forEach((fn) => fn());

    this.raf = p.review ? null : requestAnimationFrame(this.loop);
  };
}

/** اللي يغيّر الشاشة لحاله مع الوقت: مهمة خلصت، أو لمبة نوّرت أو طفت أو خلّصها موظف. */
function screenKey(p: Project): number {
  let n = lampOn(p) ? 1 : 0;
  for (const e of p.employees) if (e.onLamp) n += 2;
  for (const t of p.tasks) if (t.status === 'done') n += 100;
  return n;
}

/** يعيد رسم المكوّن مع كل حدث في المشروع. */
export function useRunnerVersion(runner: ProjectRunner): number {
  return useSyncExternalStore(runner.subscribeEvent, runner.getVersion, runner.getVersion);
}

/**
 * قيمة تتغير كل إطار (مثل امتلاء الحلقة). ما يعيد الرسم إلا إذا تغيرت فعلاً.
 */
export function useFrameValue(runner: ProjectRunner, read: (r: ProjectRunner) => number, epsilon = 0.002): number {
  const [value, setValue] = useState(() => read(runner));
  useEffect(() => {
    let current = read(runner);
    setValue(current);
    return runner.subscribeFrame(() => {
      const next = read(runner);
      if (Math.abs(next - current) >= epsilon || (next !== current && (next === 0 || next === 1))) {
        current = next;
        setValue(next);
      }
    });
    // read ثابتة لكل مكوّن؛ نعيد الاشتراك إذا تغيّر المشغّل.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runner]);
  return value;
}
