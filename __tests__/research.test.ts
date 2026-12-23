/** مركز الأبحاث (3ب، التصميم المعتمد): شراه، والموظف اللي يغيب فيه لعبة ويرجع بلمبات، والمحرك. */
import { ENGINES, HQS, RESEARCH, STUDIO } from '../src/data/balance';
import { alwaysResearch, fullManager, lateResearch, playRun, randomGenre, timelyResearch } from '../src/engine/bots';
import { advance, assign, createProject, feedEngine, taskTicks, type ProjectSetup, type Skill } from '../src/engine/project';
import {
  billOf, buyCentre, centreOpen, checkCentre, checkSend, checkTrain, chooseGenre, createRun, END_MONTH, engineOf, expand, hire, isLastGame, LAMPS_MAX, lampsToBring, monthAt, nextGame, outlook, presentTeam,
  recall, salariesOf, seatsOf, sendToCentre, settle, skillGap, train, yearAt, type Run,
} from '../src/engine/run';
import { broughtText, gapText, lampsText, researchVerb, SEND_INVITE } from '../src/ui/words';
import { fromYear, idle, plainCover, play, range, shopWhen } from './play';

/** في الدكّان من 1988 ومعه المركز. */
function owner(seed = 4, cash = 900, year = 1988): Run {
  const run = shopWhen(seed, fromYear(year), cash + RESEARCH.PRICE);
  expect(buyCentre(run)).toBe('ok');
  return run;
}
const copyOf = (run: Run): Run => JSON.parse(JSON.stringify(run));

describe('شراء المركز', () => {
  test('بـ150 مرة وحدة، ومن أول دكّان في 1987 مو قبله، وما فيه غيره يتغير', () => {
    expect(RESEARCH).toEqual({ PRICE: 150, OPENS: 1987, SPARE_MONTHS: 11, LAMPS: 4 });
    for (const seed of range(1, 40)) {
      const run = shopWhen(seed, () => true, 900);
      for (; yearAt(run.month) < 1987; play(run, undefined, 900)) {
        const frozen = JSON.stringify(run);
        expect([checkCentre(run), buyCentre(run)]).toEqual(['early', 'early']);
        expect(JSON.stringify(run)).toBe(frozen);
        nextGame(run);
      }
      const before: Run = JSON.parse(JSON.stringify(run));
      expect(buyCentre(run)).toBe('ok');
      expect(run).toEqual({ ...before, cash: before.cash - 150, centre: true });
      expect([checkCentre(run), buyCentre(run)]).toEqual(['own', 'own']);
      expect(run.cash).toBe(before.cash - 150);
    }
  });

  test('149 مقفل وما يتغير شي، و150 بالضبط تمشي. وما ينباع برا الدكّان', () => {
    const run = shopWhen(4, fromYear(1988), 149);
    const frozen = JSON.stringify(run);
    expect([checkCentre(run), buyCentre(run)]).toEqual(['poor', 'poor']);
    expect(JSON.stringify(run)).toBe(frozen);
    run.cash = 150;
    expect([buyCentre(run), run.cash]).toEqual(['ok', 0]);
    const choosing = shopWhen(4, fromYear(1988), 900);
    nextGame(choosing);
    expect(buyCentre(choosing)).toBe('invalid');
    expect(buyCentre(createRun(1))).toBe('invalid');
  });

  test('المحرك يجي معه: مهمة في كل لعبة من اللعبة الجاية، ومعه ما تزيد المصاريف', () => {
    const run = shopWhen(4, fromYear(1988), 900);
    const bill = billOf(run);
    expect(engineOf(run)).toEqual({ level: 0, have: 0, need: 0 });
    buyCentre(run);
    expect([engineOf(run).level, billOf(run)]).toEqual([1, bill]);
    for (let game = 0; game < 2; game++) {
      nextGame(run);
      chooseGenre(run, plainCover(run));
      const p = run.current!.project;
      expect(p.charges).toBe(1); // ترجع كاملة كل لعبة
      expect([feedEngine(p, 0), feedEngine(p, 1)]).toEqual(['ok', 'empty']);
      advance(p, p.totalTicks);
      settle(run);
      run.cash = 900;
    }
  });
});

describe('الموظف في المركز', () => {
  test('يغيب لعبة وحدة ويرجع لحاله بـ4 لمبات: أي موظف، خلّص الفريق أو ما خلّص، وراتبه يمشي وما ينخصم شي', () => {
    for (const worked of [false, true]) {
      for (const id of [0, 1, 2]) {
        const run = owner(7);
        const before = copyOf(run);
        expect(sendToCentre(run, id)).toBe('ok');
        expect(run).toEqual({ ...before, researcher: id }); // ولا ريال
        expect(outlook(run)).toEqual(outlook(before));
        nextGame(run);
        expect(run.researcher).toBe(id);
        expect(presentTeam(run).map((m) => m.id)).toEqual([0, 1, 2].filter((x) => x !== id));
        const seats = seatsOf(run);
        expect(seats.map((x) => [x!.where, x!.employeeId === null])).toEqual([0, 1, 2].map((x) => (x === id ? ['centre', true] : ['here', false])));
        const pay = salariesOf(run);
        if (worked) play(run, plainCover(run));
        else idle(run);
        expect(run.current!.project.employees).toHaveLength(2);
        const s = run.settlement!;
        expect(s).toMatchObject({ researcher: id, lamps: 4, graduates: [], salaries: Math.round(s.months * pay) });
        expect([run.researcher, run.lamps, presentTeam(run).length]).toEqual([null, 4, 3]);
        expect(run.team[id].stars).toBe(before.team[id].stars);
        expect(seats[id]!.where).toBe('centre'); // نسخة: ما تتغير لما يرجع
        nextGame(run);
        idle(run);
        expect([run.settlement!.researcher, run.settlement!.lamps, run.lamps]).toEqual([null, 0, 4]); // ما أحد ينتسى هناك
      }
    }
  });

  test('ست غيبات تكمّل المحرك: لعبتين للثاني، وأربع للثالث، والأخيرة تجيب الباقي بس، وبعدها «كامل»', () => {
    expect(ENGINES.map((e) => [e.lamps, e.charges])).toEqual([[0, 1], [8, 2], [15, 3]]);
    const run = owner(5, 5000);
    const steps: [lamps: number, level: number][] = [];
    while (checkSend(run, 1) === 'ok') {
      expect(lampsToBring(run)).toBe(steps.length < 5 ? 4 : 3);
      sendToCentre(run, 1);
      nextGame(run);
      play(run, undefined, 5000);
      steps.push([run.settlement!.lamps, engineOf(run).level]);
    }
    expect(steps).toEqual([[4, 1], [4, 2], [4, 2], [4, 2], [4, 2], [3, 3]]);
    expect([run.lamps, LAMPS_MAX, checkSend(run, 1), sendToCentre(run, 1), centreOpen(run), run.researcher]).toEqual([23, 23, 'max', 'max', false, null]);
    nextGame(run);
    chooseGenre(run, plainCover(run));
    expect(run.current!.project.charges).toBe(3);
  });

  test('اللي يرسل ويرجّع قبل اللعبة = كأنه ما أرسل، بالحرف. وبعد «لعبة جديدة» ما يرجع', () => {
    for (const seed of range(1, 30)) {
      const run = owner(seed);
      const plain = copyOf(run);
      for (const id of [0, 2, 1]) {
        expect([sendToCentre(run, id), recall(run), recall(run)]).toEqual(['ok', true, false]);
      }
      expect(run).toEqual(plain);
      for (const r of [run, plain]) {
        nextGame(r);
        play(r, plainCover(r));
      }
      expect(JSON.stringify(run)).toBe(JSON.stringify(plain));
    }
    const run = owner();
    sendToCentre(run, 0);
    nextGame(run);
    expect([recall(run), run.researcher]).toEqual([false, 0]);
    chooseGenre(run, plainCover(run));
    expect([recall(run), run.researcher]).toEqual([false, 0]);
  });

  test('كل رفض له سببه وما يغيّر شي: بدون مركز، والكرسي مشغول، وفي دورة، وآخر حاضر، وآخر لعبة، وبرا الدكّان', () => {
    const none = shopWhen(4, fromYear(1988), 900);
    const taken = owner();
    sendToCentre(taken, 0);
    const away = owner();
    train(away, 1);
    const alone = owner();
    train(alone, 0);
    train(alone, 1);
    const last = { ...owner(), month: END_MONTH - 16 };
    expect(isLastGame(last)).toBe(true);
    const notYet = { ...owner(), month: END_MONTH - 17 };
    expect(checkSend(notYet, 0)).toBe('ok');
    const choosing = owner();
    nextGame(choosing);
    for (const [run, id, why, open] of [[none, 0, 'none', false], [taken, 1, 'taken', false], [taken, 0, 'taken', false], [away, 1, 'away', true], [alone, 2, 'last', true], [last, 0, 'late', false], [choosing, 0, 'invalid', false], [owner(), 9, 'invalid', true]] as const) {
      const frozen = JSON.stringify(run);
      expect([checkSend(run, id), sendToCentre(run, id), centreOpen(run)]).toEqual([why, why, open]);
      expect(JSON.stringify(run)).toBe(frozen);
    }
  });

  test('المركز والدورة مع بعض: اللي في المركز ما ينقبل في الدورة، ولازم يبقى واحد حاضر، ويرجعون مع بعض', () => {
    const run = owner();
    sendToCentre(run, 0);
    expect([checkTrain(run, 0), train(run, 0), train(run, 2), train(run, 1)]).toEqual(['away', 'away', 'ok', 'last']);
    expect(presentTeam(run).map((m) => m.id)).toEqual([1]);
    nextGame(run);
    expect(seatsOf(run).map((x) => x!.where)).toEqual(['centre', 'here', 'training']);
    idle(run);
    expect(run.settlement).toMatchObject({ researcher: 0, lamps: 4, graduates: [2] });
    expect(presentTeam(run)).toHaveLength(3);
  });

  test('3 نجوم ينقبل في المركز وما ينقبل في الدورة. وبدون رصيد مثله', () => {
    const run = owner(4, 0);
    run.team[1].stars = STUDIO.STARS_MAX;
    expect([checkTrain(run, 1), checkTrain(run, 0), checkSend(run, 1), checkSend(run, 0)]).toEqual(['max', 'poor', 'ok', 'ok']);
  });

  test('اللون الناقص: بس لون الموظف نفسه، وبس إذا عصر اللعبة يطلبه وما بقى له أحد حاضر', () => {
    const run = owner();
    expect([0, 1, 2].map((id) => skillGap(run, id))).toEqual([null, null, 'art']);
    train(run, 1); // اللي في الدورة ينحسب غايب
    expect(skillGap(run, 0)).toBe('code');
    sendToCentre(run, 0);
    expect([skillGap(run, 0), skillGap(run, 99)]).toEqual(['code', null]); // ويبقى بعد الإفلات
    const early = owner();
    early.team[1].skill = 'sound';
    expect([skillGap(early, 1), skillGap({ ...early, month: monthAt(1991) }, 1)]).toEqual([null, 'sound']); // البكسل ما يطلب صوت
  });

  test('التوسعة والتوظيف وهو في المركز: مكتبه محجوز', () => {
    const run = owner(4, 2000);
    sendToCentre(run, 1);
    expand(run);
    expect(run.team.some((m) => m.desk === 1)).toBe(true);
    expect(hire(run, run.candidates[0].id, 1)).toBe('taken');
    expect(hire(run, run.candidates[0].id, 3)).toBe('ok');
    nextGame(run);
    expect(seatsOf(run)).toHaveLength(HQS[1].desks);
    expect(seatsOf(run)[1]).toMatchObject({ where: 'centre', employeeId: null });
  });

  test('نصوص الوثيقة بالحرف', () => {
    expect([SEND_INVITE, lampsText(4), lampsText(3)].map((t) => t.replace(/[\u200E\u200F]/g, ''))).toEqual(['اسحب موظف', '+4 لمبات', '+3 لمبات']);
    expect([researchVerb('خالد'), researchVerb('نورة'), broughtText('خالد', 4), broughtText('نورة', 4), broughtText('خالد', 3)]).toEqual(['يبحث', 'تبحث', 'جاب 4 لمبات', 'جابت 4 لمبات', 'جاب 3 لمبات']);
    expect((['art', 'code', 'sound', 'story'] as const).map(gapText)).toEqual(['بدون رسم', 'بدون برمجة', 'بدون صوت', 'بدون قصة']);
  });
});

describe('المحرك على الطاولة', () => {
  const LONG: ProjectSetup = { charges: 2, tasks: Array<Skill>(14).fill('sound') };

  test('المستويات: 1 مع المركز، ثم كل مستوى بلمباته', () => {
    const [, two, three] = ENGINES.map((e) => e.lamps);
    const at = (lamps: number, centre = true) => Object.values(engineOf({ centre, lamps }));
    expect(ENGINES[0]).toEqual({ lamps: 0, charges: 1 });
    expect(at(0, false)).toEqual([0, 0, 0]);
    expect([0, two - 1, two, two + three - 1, two + three].map((n) => at(n))).toEqual([[1, 0, two], [1, two - 1, two], [2, 0, three], [2, three - 1, three], [3, 0, 0]]);
  });

  test('أي لون يخلص بنفس اللحظة متقن، وتنقص شحنة، وبدون شحنة يرفض وما يتغير شي', () => {
    const p = createProject(1, { charges: 2, tasks: ['story', 'code', 'sound', 'art'] });
    expect(feedEngine(p, 0)).toBe('ok');
    expect(p.tasks[0]).toMatchObject({ status: 'done', onSkill: true, employeeId: null });
    expect(p.tick).toBe(0);
    assign(p, 1, 0);
    expect([feedEngine(p, 0), feedEngine(p, 1), feedEngine(p, 77), p.charges]).toEqual(['taken', 'taken', 'invalid', 1]);
    expect(feedEngine(p, 2)).toBe('ok');
    const frozen = JSON.stringify(p);
    expect(feedEngine(p, 3)).toBe('empty');
    expect(JSON.stringify(p)).toBe(frozen);
    advance(p, p.totalTicks);
    expect(p.review).toMatchObject({ onSkill: 3, unfinished: 1 });
    expect(feedEngine(p, 3)).toBe('over');
  });

  test('يخلّص آخر مهمة: اللعبة تخلص في الخطوة الجاية. وما يشغل أحد', () => {
    const p = createProject(1, { charges: 1, tasks: ['story'] });
    feedEngine(p, 0);
    advance(p, 1);
    expect(p.review?.score).toBe(STUDIO.SCORE_MAX);
    const q = createProject(5, LONG);
    assign(q, 0, 0);
    const need = taskTicks(q.employees[0], 'sound', 1);
    feedEngine(q, 1);
    advance(q, need - 1);
    expect(q.tasks[0].status).toBe('working');
    advance(q, 1);
    expect(q.tasks[0].status).toBe('done');
  });
});

test('200 جولة ترسل كل ما تقدر: اللمبات = مجموع الرجعات، وما تزيد عن الكل، والغايب في المشروع ناقص دايماً', () => {
  let sent = 0;
  for (const seed of range(1, 200)) {
    let sum = 0;
    let away: number | null = null;
    const run = playRun(seed, randomGenre, {
      manager: (r, rng) => {
        fullManager()(r, rng);
        buyCentre(r);
      },
      research: (r) => {
        alwaysResearch(r);
        away = r.researcher;
        sent += Number(away !== null);
      },
      onSettle: (r) => {
        sum += r.settlement!.lamps;
        expect([r.lamps, r.settlement!.researcher, r.researcher]).toEqual([sum, away, null]);
        if (away !== null) expect(r.current!.project.employees.length).toBeLessThan(r.team.length);
        away = null;
      },
    });
    expect(run.lamps).toBeLessThanOrEqual(LAMPS_MAX);
  }
  expect(sent).toBeGreaterThan(200 * 5);
});

test('البوت: «يلعب كامل» يرسل أقل واحد نجوم له زميل حاضر من لونه، ومع الدورة بس إذا بقى 3. و«متأخر» من 2004', () => {
  let both = 0;
  for (const seed of range(1, 60)) {
    playRun(seed, randomGenre, {
      manager: fullManager(),
      research: (run) => {
        timelyResearch(run);
        if (run.researcher === null) return;
        const who = run.team[run.researcher];
        const here = presentTeam(run);
        expect(skillGap(run, who.id)).toBeNull();
        for (const m of here) if (here.some((o) => o !== m && o.skill === m.skill)) expect(m.stars).toBeGreaterThanOrEqual(who.stars);
        if (!run.team.some((m) => m.training)) return;
        both++;
        expect(here.length).toBeGreaterThanOrEqual(3);
      },
    });
    const late = playRun(seed, randomGenre, { manager: fullManager(), research: (run) => {
      lateResearch(run);
      if (run.researcher !== null) expect(yearAt(run.month)).toBeGreaterThanOrEqual(2004);
    } });
    expect(late.lamps).toBeLessThan(LAMPS_MAX);
  }
  expect(both).toBeGreaterThan(20);
});

test('اللي ما يشتري المركز ما يتغير عليه شي: لا لمبة ولا محرك ولا أحد ينرسل', () => {
  for (const seed of range(1, 20)) {
    const run = createRun(seed);
    for (;;) {
      idle(run);
      if (run.outcome) break;
      expect([run.centre, run.lamps, engineOf(run).level, checkSend(run, 0), centreOpen(run)]).toEqual([false, 0, 0, 'none', false]);
      run.cash = 500;
      nextGame(run);
    }
  }
});
