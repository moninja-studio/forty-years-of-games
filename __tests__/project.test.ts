import { STUDIO } from '../src/data/balance';
import { FEMALE_NAMES, MALE_NAMES } from '../src/data/names';
import { botStats, eyeGenre, eyeSize, fullManager, playProject, playRun, randomPolicy, runBot, smartPolicy, studioPolicy, timelyResearch } from '../src/engine/bots';
import {
  advance, assign, createProject, isFree, salesFor, scoreTasks, secondsToTicks, step, taskTicks,
  type Assignment, type Project, type Skill, type Task,
} from '../src/engine/project';
import { gameProject } from '../src/engine/run';

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);

/** يعيد نفس السحبات في نفس الخطوات على مشروع جديد بنفس البذرة. */
function replay(seed: number, log: readonly Assignment[], before?: (p: Project, a: Assignment) => void): Project {
  const p = createProject(seed);
  let i = 0;
  while (!p.review) {
    while (i < log.length && log[i].tick === p.tick) {
      before?.(p, log[i]);
      expect(assign(p, log[i].taskId, log[i].employeeId!)).toBe('ok');
      i++;
    }
    step(p);
  }
  return p;
}

/** يمشي لين تخلص مهمة الموظف، ويرجّع كم خطوة أخذت. */
function ticksUntilFree(p: Project, employeeId: number): number {
  let n = 0;
  while (p.employees[employeeId].taskId !== null && !p.review) {
    step(p);
    n++;
  }
  return n;
}

describe('إعداد المرحلة 1', () => {
  test('3 موظفين (مبرمجين ورسّام، كلهم نجمة)، و10 مهام بلونين، و25 ثانية', () => {
    const p = createProject(1);
    expect(p.employees.map((e) => [e.skill, e.stars])).toEqual([['code', 1], ['code', 1], ['art', 1]]);
    expect(p.tasks).toHaveLength(10);
    expect(new Set(p.tasks.map((t) => t.skill))).toEqual(new Set<Skill>(['code', 'art']));
    expect(p.totalTicks).toBe(secondsToTicks(25));
    expect(p.tasks.every((t) => t.status === 'waiting')).toBe(true);
    expect(p.review).toBeNull();
  });

  test('الأسماء من names.ts وما تتكرر في المشروع', () => {
    const all = new Set([...MALE_NAMES, ...FEMALE_NAMES]);
    for (const s of SEEDS) {
      const names = createProject(s).employees.map((e) => e.name);
      expect(names.every((n) => all.has(n))).toBe(true);
      expect(new Set(names).size).toBe(names.length);
    }
  });

  test('خلطة الألوان حسب balance', () => {
    for (const s of SEEDS) {
      const art = createProject(s).tasks.filter((t) => t.skill === 'art').length;
      expect(art).toBeGreaterThanOrEqual(STUDIO.ART_TASKS_MIN);
      expect(art).toBeLessThanOrEqual(STUDIO.ART_TASKS_MAX);
    }
  });
});

describe('المعيار 2: نفس البذرة ونفس الحركات = نفس الدرجة', () => {
  test('نفس البذرة تعطي نفس المشروع', () => {
    expect(JSON.stringify(createProject(42))).toBe(JSON.stringify(createProject(42)));
  });

  test('البوت مرتين على نفس البذرة = نفس النتيجة بالضبط', () => {
    for (const s of [1, 7, 99]) {
      expect(JSON.stringify(runBot(s, randomPolicy))).toBe(JSON.stringify(runBot(s, randomPolicy)));
      expect(JSON.stringify(runBot(s, smartPolicy))).toBe(JSON.stringify(runBot(s, smartPolicy)));
    }
  });

  test('إعادة نفس السحبات في نفس الخطوات تطلع نفس الدرجة ونفس النقاد', () => {
    for (const s of [3, 50, 123]) {
      const played = runBot(s, randomPolicy);
      const again = replay(s, played.log);
      expect(again.review).toEqual(played.review);
      expect(JSON.stringify(again)).toBe(JSON.stringify(played));
    }
  });
});

describe('القاعدة 1: المشغول ما ياخذ', () => {
  test('موظف مشغول يرفض، والمهمة تبقى تنتظر', () => {
    const p = createProject(1, { tasks: ['code', 'code'], team: [{ skill: 'code', stars: 1 }] });
    expect(assign(p, 0, 0)).toBe('ok');
    expect(assign(p, 1, 0)).toBe('busy');
    expect(p.tasks[1].status).toBe('waiting');
    expect(p.tasks[1].employeeId).toBeNull();
    expect(p.employees[0].taskId).toBe(0);
    expect(p.log).toHaveLength(1);
  });

  test('أول ما يخلّص يرجع فاضي وياخذ اللي بعدها', () => {
    const p = createProject(1, { tasks: ['code', 'code'], team: [{ skill: 'code', stars: 1 }] });
    assign(p, 0, 0);
    ticksUntilFree(p, 0);
    expect(p.tasks[0].status).toBe('done');
    expect(assign(p, 1, 0)).toBe('ok');
  });

  test('المهمة المأخوذة ما تنعطى مرة ثانية، وبعد النهاية ما فيه سحب', () => {
    const p = createProject(1, { tasks: ['code', 'code'], team: [{ skill: 'code', stars: 1 }, { skill: 'code', stars: 1 }] });
    assign(p, 0, 0);
    expect(assign(p, 0, 1)).toBe('taken');
    advance(p, p.totalTicks);
    expect(p.review).not.toBeNull();
    expect(assign(p, 1, 1)).toBe('over');
    expect(assign(p, 99, 0)).toBe('over');
  });

  test('سحبة لمهمة أو موظف غير موجود ترجع invalid', () => {
    const p = createProject(1);
    expect(assign(p, 99, 0)).toBe('invalid');
    expect(assign(p, 0, 99)).toBe('invalid');
  });
});

describe('القاعدة 2: السرعة حسب التخصص والنجوم', () => {
  function measure(stars: number, own: Skill, task: Skill): number {
    const p = createProject(1, { tasks: [task, task], team: [{ skill: own, stars }], seconds: 60 });
    expect(assign(p, 0, 0)).toBe('ok');
    return ticksUntilFree(p, 0);
  }

  test('من التخصص: نجمة 4 ث، نجمتين 2.5 ث، 3 نجوم 2 ث (حسب balance)', () => {
    for (const stars of [1, 2, 3]) {
      const sec = STUDIO.TASK_SECONDS_BY_STARS[stars - 1];
      expect(measure(stars, 'code', 'code')).toBe(secondsToTicks(sec));
      expect(measure(stars, 'art', 'art')).toBe(secondsToTicks(sec));
    }
    expect(STUDIO.TASK_SECONDS_BY_STARS).toEqual([4, 2.5, 2]);
  });

  test('النجوم الأكثر أسرع دائماً', () => {
    expect(measure(2, 'code', 'code')).toBeLessThan(measure(1, 'code', 'code'));
    expect(measure(3, 'code', 'code')).toBeLessThan(measure(2, 'code', 'code'));
    expect(measure(3, 'art', 'code')).toBeLessThan(measure(1, 'art', 'code'));
  });

  test('من غير التخصص أبطأ بمضاعف balance', () => {
    for (const stars of [1, 2, 3]) {
      const own = measure(stars, 'code', 'code');
      const off = measure(stars, 'art', 'code');
      expect(off).toBeGreaterThan(own);
      expect(off).toBe(secondsToTicks(STUDIO.TASK_SECONDS_BY_STARS[stars - 1] * STUDIO.OFF_SKILL_TIME_MULT));
    }
  });

  test('taskTicks تطابق اللي يصير فعلاً، والنجوم تنحصر بين 1 و3', () => {
    expect(taskTicks({ skill: 'art', stars: 1 }, 'art', 1)).toBe(measure(1, 'art', 'art'));
    expect(taskTicks({ skill: 'art', stars: 9 }, 'art', 1)).toBe(taskTicks({ skill: 'art', stars: 3 }, 'art', 1));
    expect(taskTicks({ skill: 'art', stars: 0 }, 'art', 1)).toBe(taskTicks({ skill: 'art', stars: 1 }, 'art', 1));
  });

  test('طول المهمة (من 2001) يضرب الوقت كله: من التخصص ومن غيره', () => {
    for (const [stars, own, off] of [[1, 6, 18], [2, 3.75, 11.25], [3, 3, 9]] as const) {
      expect(taskTicks({ skill: 'art', stars }, 'art', 1.5)).toBe(secondsToTicks(own));
      expect(taskTicks({ skill: 'art', stars }, 'code', 1.5)).toBe(secondsToTicks(off));
    }
    const p = createProject(1, { tasks: ['code'], team: [{ skill: 'code', stars: 1 }], taskLength: 1.5 });
    assign(p, 0, 0);
    let n = 0;
    while (p.tasks[0].status !== 'done') n++, step(p);
    expect(n).toBe(taskTicks({ skill: 'code', stars: 1 }, 'code', 1.5));
  });
});

describe('القاعدة 3: الدرجة حسب المتقن والعادي واللي ما خلص', () => {
  const t = (onSkill: boolean, status: Task['status']): Task => ({ id: 0, skill: 'code', status, employeeId: 0, onSkill });

  test('المتقن نقطة، والعادي نص نقطة، واللي ما خلص صفر', () => {
    expect(scoreTasks([t(true, 'done'), t(true, 'done')])).toEqual({ points: 2, score: 10 });
    expect(scoreTasks([t(false, 'done'), t(false, 'done')])).toEqual({ points: 1, score: 5 });
    expect(scoreTasks([t(true, 'working'), t(false, 'waiting')])).toEqual({ points: 0, score: 0 });
    // 1 + 0.5 + 0 + 0 = 1.5 من 4 ← تقريب(3.75) = 4
    expect(scoreTasks([t(true, 'done'), t(false, 'done'), t(true, 'working'), t(false, 'waiting')])).toEqual({ points: 1.5, score: 4 });
  });

  test('في مشروع حقيقي: متقنة وعادية ونص شغل وما انعطت', () => {
    const p = createProject(5, {
      tasks: ['code', 'art', 'code', 'code'],
      team: [{ skill: 'code', stars: 1 }, { skill: 'code', stars: 1 }, { skill: 'code', stars: 1 }],
      seconds: 15,
    });
    assign(p, 0, 0); // متقنة: 4 ث
    assign(p, 1, 1); // عادية: من غير التخصص
    advance(p, secondsToTicks(15) - secondsToTicks(1)); // باقي ثانية
    assign(p, 2, 2); // ما تلحق تخلص
    // المهمة 3 ما انعطت أبداً
    advance(p, p.totalTicks);
    const r = p.review!;
    expect(p.tasks.map((x) => x.status)).toEqual(['done', 'done', 'working', 'waiting']);
    expect(r.points).toBe(1.5);
    expect(r.score).toBe(4);
    expect(r).toMatchObject({ onSkill: 1, offSkill: 1, unfinished: 2 });
    expect(p.employees.every((e) => e.taskId === null)).toBe(true);
  });

  test('النقاد: كل واحد الدرجة ± 1 بين 1 و10، والضربة والمبيعات حسب الوثيقة', () => {
    for (const s of SEEDS) {
      const r = runBot(s, randomPolicy).review!;
      expect(r.critics).toHaveLength(STUDIO.CRITICS);
      const clamp = (n: number) => Math.max(1, Math.min(10, n));
      for (const c of r.critics) {
        expect(Number.isInteger(c)).toBe(true);
        expect(c).toBeGreaterThanOrEqual(clamp(r.score - STUDIO.CRITIC_SPREAD));
        expect(c).toBeLessThanOrEqual(clamp(r.score + STUDIO.CRITIC_SPREAD));
      }
      const avg = r.critics.reduce((a, b) => a + b, 0) / r.critics.length;
      expect(r.average).toBeCloseTo(avg, 10);
      expect(r.hit).toBe(avg >= 8);
      expect(r.sales).toBe(Math.round(avg * 10 * 2 * 1 * (avg >= 8 ? 2 : 1)));
    }
  });
});

describe('النهاية', () => {
  test('تخلص لما يخلص الوقت بالضبط', () => {
    const p = createProject(1);
    advance(p, p.totalTicks - 1);
    expect(p.review).toBeNull();
    step(p);
    expect(p.review).not.toBeNull();
    expect(p.review!.unfinished).toBe(10);
    expect(p.review!.score).toBe(0);
    expect(p.review!.critics.every((c) => c >= 1)).toBe(true);
  });

  test('تخلص بدري إذا خلصت كل المهام', () => {
    const p = createProject(1, { tasks: ['code'], team: [{ skill: 'code', stars: 1 }] });
    assign(p, 0, 0);
    ticksUntilFree(p, 0);
    expect(p.review).not.toBeNull();
    expect(p.tick).toBe(secondsToTicks(4));
    expect(p.review!.score).toBe(10);
  });

  test('مهمة تخلص في آخر خطوة تنحسب', () => {
    const p = createProject(1, { tasks: ['code', 'code'], team: [{ skill: 'code', stars: 1 }], seconds: 6 });
    advance(p, secondsToTicks(2));
    assign(p, 0, 0); // تخلص عند 6 ث بالضبط
    advance(p, p.totalTicks);
    expect(p.tasks[0].status).toBe('done');
    expect(p.review!.points).toBe(1);
  });

  test('step بعد النهاية ما يغيّر شي', () => {
    const p = runBot(9, smartPolicy);
    const before = JSON.stringify(p);
    step(p);
    advance(p, 100);
    expect(JSON.stringify(p)).toBe(before);
  });
});

describe('المعيار 4: البوتات على 200 بذرة، تأخير 0.7 ثانية لكل سحبة', () => {
  test('التأخير في balance = 0.7', () => {
    expect(STUDIO.BOT_DRAG_SECONDS).toBe(0.7);
  });

  test('البوت يحترم التأخير: ما فيه سحبتين أقرب من 0.7 ثانية، وأول سحبة بعد 0.7', () => {
    const gap = secondsToTicks(STUDIO.BOT_DRAG_SECONDS);
    for (const s of [1, 2, 3]) {
      for (const policy of [randomPolicy, smartPolicy]) {
        const log = runBot(s, policy).log;
        expect(log[0].tick).toBe(gap);
        for (let i = 1; i < log.length; i++) expect(log[i].tick - log[i - 1].tick).toBeGreaterThanOrEqual(gap);
      }
    }
  });

  test('الذكي ما يعطي أحد من غير تخصصه وفيه مهمة تنتظر من تخصصه', () => {
    let offSkill = 0;
    for (const s of SEEDS) {
      const played = runBot(s, smartPolicy);
      replay(s, played.log, (p, a) => {
        if (a.onSkill) return;
        offSkill++;
        const emp = p.employees[a.employeeId!];
        expect(p.tasks.some((t) => t.status === 'waiting' && t.skill === emp.skill)).toBe(false);
      });
    }
    expect(offSkill).toBeGreaterThan(0); // فيه قرار «أنتظر ولا أعطي غيره» فعلاً
  });

  // playProject يقفز الانتظار بهذا الشرط. بوت جديد يغيّر رايه مع الوقت لحاله لازم يشيل القفزة أول
  test('اللي قال «أنتظر» يبقى عليها لين يفضى موظف: كل العصور والحجمين، ومع المحرك وبدونه', () => {
    let waited = 0;
    for (const policy of [smartPolicy, studioPolicy]) {
      for (const seed of [1, 2, 3, 4]) {
        playRun(seed, (run, rng, hand) => {
          for (const size of ['normal', 'big'] as const) {
            playProject(gameProject(run, run.covers[0], seed, size), (p, r, drag) => {
              const move = policy(p, r, drag);
              if (move) return move;
              const later = structuredClone(p);
              const busy = () => later.employees.filter((e) => !isFree(e)).length;
              const before = busy();
              for (step(later); !later.over && busy() === before; step(later)) if (policy(later, r, drag)) throw new Error(`غيّر رايه بعد ${++waited} خطوة`);
              waited += later.tick - p.tick;
              return null;
            }, rng, () => 45, 45);
          }
          return eyeGenre(run, rng, hand);
        }, { manager: fullManager(), research: timelyResearch, size: eyeSize });
      }
    }
    expect(waited).toBeGreaterThan(10_000); // فيه انتظار فعلاً (21,584 خطوة)
  });

  test('العشوائي متوسطه 6 أو أقل، والذكي 8 أو أكثر', () => {
    const random = botStats(randomPolicy, SEEDS);
    const smart = botStats(smartPolicy, SEEDS);
    console.log(
      'بوتات المرحلة 1 (200 بذرة، 0.7 ث لكل سحبة):\n'
      + `  عشوائي: متوسط النقاد ${random.meanAverage.toFixed(2)}، الدرجة ${random.meanScore.toFixed(2)}، `
      + `ضربات ${(random.hitRate * 100).toFixed(0)}٪، من غير التخصص ${random.meanOffSkill.toFixed(1)}، ما خلصت ${random.meanUnfinished.toFixed(1)}\n`
      + `  ذكي: متوسط النقاد ${smart.meanAverage.toFixed(2)}، الدرجة ${smart.meanScore.toFixed(2)}، `
      + `ضربات ${(smart.hitRate * 100).toFixed(0)}٪، من غير التخصص ${smart.meanOffSkill.toFixed(1)}، ما خلصت ${smart.meanUnfinished.toFixed(1)}`,
    );
    expect(random.meanAverage).toBeLessThanOrEqual(6);
    expect(smart.meanAverage).toBeGreaterThanOrEqual(8);
  });
});

test('الضربة تنحس في الفلوس: 8 يبيع 320 و7.7 يبيع 153، والمكافأة ما تلمس اللي ما ضربت، وأي ضرب ثاني ينحسب مثله', () => {
  expect([8, 23 / 3, 6, 1].map((avg) => salesFor(avg, 10, 1))).toEqual([320, 153, 120, 20]);
  expect([8, 23 / 3].map((avg) => salesFor(avg, 14, 1.2, 2.5))).toEqual([672, 258]);
});
