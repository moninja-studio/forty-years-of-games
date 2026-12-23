import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions, type HostInstance } from 'react-native';
import { isFree, lampOn, type Skill, type Task } from '../engine/project';
import type { Seat } from '../engine/run';
import type { Pick } from './ChooseScreen';
import { AwayDesk, Desk, deskPadTop, EmptyDesk, heldSize, workDeskHeight } from './Desk';
import { DragHint, type Point } from './DragHint';
import { feel } from './feel';
import { rectAt } from './finger';
import { GameBoxWithTime } from './GameBox';
import { GameCover, gameForm } from './GameCover';
import { ShopTop } from './icons';
import { EngineSpot, engineWidth, HeldLamp, LAMP, LampDone, LampSpot } from './Research';
import { Backdrop } from './ShopParts';
import { useRunnerVersion, type ProjectRunner } from './runner';
import { deskGrid, deskParts, DESKS_BOTTOM, gridHeight, HEAD_PEEK, inRows, MAKE, ringFor, stageLayout, TASK_COLS, type Rect } from './stage';
import { TaskSquare, TaskTile } from './TaskTile';
import { COLORS, LINE, MOTION, SHOP, SKILL_COLOR, USE_NATIVE_DRIVER, fixture, hardShadow } from './theme';

interface Drag {
  /** رقم المهمة، أو لمبة. */
  what: number | 'lamp';
  skill: Skill | null;
  /** مكان المربع الأصلي داخل طبقة التراكب. */
  x: number;
  y: number;
  size: number;
}

/** مهمة خلصت وتطير من الموظف لخانتها في الشريط. */
interface Flight {
  taskId: number;
  skill: Skill;
  from: Point;
  to: Rect;
  t: Animated.Value;
}

/** الغلاف المختار يطلع فوق ويصير الشريط، ومربعاته تنكب مهام في الوسط. */
interface Pour {
  t: Animated.Value;
  card: Rect;
  box: Rect;
  tiles: { skill: Skill; from: Rect; to: Rect }[];
}

interface Props {
  runner: ProjectRunner;
  /** رقم المقر، ومكاتبه بترتيبها. employeeId = null: صاحبه في دورة، وnull: مكتب ما له صاحب. */
  hq: number;
  seats: readonly (Seat | null)[];
  /** ارتفاع الشاشة الفعلي (بدون هوامش النوتش). */
  screenH: number;
  year: number;
  /** الغلاف اللي انلمس ومكانه على الشاشة. */
  pick: Pick;
  /** ترتيب وصول المهام للصندوق (يتعبى هنا، والتقييم يقراه). */
  order: number[];
  /** أول لعبة: تظهر اليد المتحركة لين أول سحبة صحيحة. */
  showHint: boolean;
  onFirstAssign(): void;
  /** كم شحنة في المحرك أول اللعبة. صفر = ما فيه محرك. */
  engine: number;
  /** اليد المتحركة لأول لمبة، ولأول لعبة فيها محرك. */
  showLampHint: boolean;
  showEngineHint: boolean;
  onFirstEngine(): void;
  onOver(): void;
}

const DROP_SLOP = 8;
const TABLE_EDGE = 11;
/** حافة الطاولة تنزل ورا الروس شوي. */
const EDGE_OVERLAP = 4;
/** لو القياسات تأخرت، الوقت يبدأ على أي حال بعد هذا (ملّي ثانية). */
const POUR_TIMEOUT = MOTION.pour + 600;

export function MakeScreen({ runner, hq, seats, screenH, year, pick, order, showHint, onFirstAssign, engine, showLampHint, showEngineHint, onFirstEngine, onOver }: Props) {
  const version = useRunnerVersion(runner);
  const p = runner.project;
  const { width, height } = useWindowDimensions();
  const stage = stageLayout(width, height);
  const { W, pad, gap, tile } = stage;
  const grid = deskGrid(W, pad, seats.length, screenH);
  const { width: deskW, compact, peek } = grid;
  const deskH = workDeskHeight(deskW, compact);
  const { ring: deskRing, circle } = deskParts(deskW, compact);
  const padTop = deskPadTop(compact);
  /** تحت الطاولة: حافتها، وروس الصف الأول. */
  const underTable = compact ? TABLE_EDGE + 4 : peek + TABLE_EDGE - EDGE_OVERLAP;
  const ringSize = ringFor(stage, screenH, p.tasks.length, DESKS_BOTTOM + gridHeight(grid, deskH) + underTable);
  const boxSize = Math.round(ringSize * 0.6);
  /** الفراغ على كل جهة من الحلقة: اللمبة يمين والمحرك يسار. */
  const side = (W - 2 * pad - ringSize) / 2;
  /** اللمبة والمحرك تحت، مو في نص الحلقة: هناك الدائرة تبعد عنهم، والإصبع أقرب. */
  const sidesUp = Math.round(Math.max(2, Math.min(14, (ringSize - 66) / 2)));
  const lit = lampOn(p);

  // ترتيب وصول المهام للصندوق
  for (const t of p.tasks) if (t.status === 'done' && !order.includes(t.id)) order.push(t.id);

  // ----- القياسات (إحداثيات النافذة) -----
  const [layoutRev, setLayoutRev] = useState(0);
  const rootRef = useRef<HostInstance>(null);
  const rootPos = useRef<Point>({ x: 0, y: 0 });
  const deskViews = useRef<(HostInstance | null)[]>([]);
  const deskRects = useRef<(Rect | undefined)[]>([]);
  const tileViews = useRef<(HostInstance | null)[]>([]);
  const tileRects = useRef<(Rect | undefined)[]>([]);
  const slotViews = useRef<(HostInstance | null)[]>([]);
  const topRef = useRef<HostInstance>(null);

  /** يحفظ القياس، ويعيد الرسم إذا تغيّر (عشان اليد المتحركة تلقى مكانها). */
  const store = useCallback((list: (Rect | undefined)[], id: number, r: Rect) => {
    const old = list[id];
    if (old && old.x === r.x && old.y === r.y && old.w === r.w && old.h === r.h) return;
    list[id] = r;
    setLayoutRev((n) => n + 1);
  }, []);
  const measureRoot = useCallback(() => {
    rootRef.current?.measureInWindow((x, y) => {
      if (rootPos.current.x === x && rootPos.current.y === y) return;
      rootPos.current = { x, y };
      setLayoutRev((n) => n + 1);
    });
  }, []);
  const measureDesk = useCallback(
    (id: number) => {
      deskViews.current[id]?.measureInWindow((x, y, w, h) => store(deskRects.current, id, { x, y, w, h }));
    },
    [store],
  );
  const onDeskView = useCallback(
    (id: number, view: HostInstance | null) => {
      deskViews.current[id] = view;
      measureDesk(id);
    },
    [measureDesk],
  );
  const onTileView = useCallback(
    (id: number, view: HostInstance | null) => {
      tileViews.current[id] = view;
      view?.measureInWindow((x, y, w, h) => store(tileRects.current, id, { x, y, w, h }));
    },
    [store],
  );
  const onSlotView = useCallback((index: number, view: HostInstance | null) => {
    slotViews.current[index] = view;
  }, []);

  // ----- ردود فعل الموظفين (هز، نبضة، موجة). المحرك بعدهم: رقمه = عددهم -----
  const n = p.employees.length;
  const lampView = useRef<HostInstance>(null);
  const lampRect = useRef<Rect | undefined>(undefined);
  const engineView = useRef<HostInstance>(null);
  const engineRect = useRef<Rect | undefined>(undefined);
  const measureSides = useCallback(() => {
    lampView.current?.measureInWindow((x, y, w, h) => {
      lampRect.current = { x, y, w, h };
    });
    engineView.current?.measureInWindow((x, y, w, h) => {
      engineRect.current = { x, y, w, h };
      setLayoutRev((r) => r + 1);
    });
  }, []);
  const onLampView = useCallback((view: HostInstance | null) => {
    lampView.current = view;
    measureSides();
  }, [measureSides]);
  const onEngineView = useCallback((view: HostInstance | null) => {
    engineView.current = view;
    measureSides();
  }, [measureSides]);
  const shakes = useRef(Array.from({ length: n + 1 }, () => new Animated.Value(0))).current;
  const pops = useRef(Array.from({ length: n + 1 }, () => new Animated.Value(1))).current;
  const ripples = useRef(Array.from({ length: n + 1 }, () => new Animated.Value(0))).current;

  const shake = useCallback(
    (id: number) => {
      const v = shakes[id];
      const step = (to: number) => Animated.timing(v, { toValue: to, duration: 50, useNativeDriver: USE_NATIVE_DRIVER });
      Animated.sequence([step(8), step(-8), step(6), step(-6), step(0)]).start();
    },
    [shakes],
  );

  /** قبول السحبة: المطابق ينضغط ويطلع موجة بلونه، وغير المطابق نبضة صغيرة بس. */
  const accept = useCallback(
    (id: number, match: boolean) => {
      pops[id].setValue(match ? 0.82 : 0.92);
      Animated.spring(pops[id], { toValue: 1, speed: 28, bounciness: match ? 16 : 6, useNativeDriver: USE_NATIVE_DRIVER }).start();
      if (match) {
        ripples[id].setValue(0);
        Animated.timing(ripples[id], { toValue: 1, duration: MOTION.accept, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }).start();
      }
    },
    [pops, ripples],
  );

  /** الموظف سلّم المهمة: نطة صغيرة «خلصت!». */
  const hop = useCallback(
    (id: number) => {
      Animated.sequence([
        Animated.timing(pops[id], { toValue: 1.12, duration: 90, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.spring(pops[id], { toValue: 1, speed: 24, bounciness: 10, useNativeDriver: USE_NATIVE_DRIVER }),
      ]).start();
    },
    [pops],
  );

  // ----- الغلاف يطلع ومهامه تنكب، وبعدها الوقت يبدأ -----
  /** الحلقة والطاولة تطلع مكان أرفف العرض. */
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: MOTION.pour * 0.6, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [enter]);
  const boxOpacity = useRef(enter.interpolate({ inputRange: [0, 0.96, 1], outputRange: [0, 0, 1] })).current;
  const [pour, setPour] = useState<Pour | null>(null);
  const [poured, setPoured] = useState(false);
  const pouredRef = useRef(false);
  const pourStarted = useRef(false);
  const begin = useCallback(() => {
    if (pouredRef.current) return;
    pouredRef.current = true;
    setPoured(true);
    setPour(null);
    runner.start();
  }, [runner]);

  useEffect(() => {
    if (pourStarted.current || pouredRef.current || p.tasks.some((t) => !tileRects.current[t.id])) return;
    pourStarted.current = true;
    topRef.current?.measureInWindow((x, y, w, h) => {
      const o = rootPos.current;
      const local = (r: Rect): Rect => ({ ...r, x: r.x - o.x, y: r.y - o.y });
      const pips = local(pick.pips);
      const { pip, at } = pick.layout;
      const t = new Animated.Value(0);
      setPour({
        t,
        card: local(pick.card),
        box: local({ x: x + (w - boxSize) / 2, y: y + (h - boxSize) / 2, w: boxSize, h: boxSize }),
        tiles: p.tasks.map(({ id, skill }) => ({
          skill,
          from: { x: pips.x + at[id].x, y: pips.y + at[id].y, w: pip, h: pip },
          to: local(tileRects.current[id]!),
        })),
      });
      Animated.timing(t, { toValue: 1, duration: MOTION.pour, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER }).start(begin);
    });
    // layoutRev: نعيد المحاولة بعد كل قياس لين تكتمل
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutRev]);
  useEffect(() => {
    const t = setTimeout(begin, POUR_TIMEOUT);
    return () => {
      clearTimeout(t);
      runner.stop();
    };
  }, [begin, runner]);

  // ----- السحب -----
  const pan = useRef(new Animated.ValueXY()).current;
  const [drag, setDrag] = useState<Drag | null>(null);
  /** المهمة أو اللمبة اللي تحت الإصبع الحين (أو null). */
  const grabbed = useRef<Drag['what'] | null>(null);
  const hintOn = useRef(showHint);
  const [hintVisible, setHintVisible] = useState(showHint);
  const [hover, setHover] = useState<number | null>(null);
  const hoverRef = useRef<number | null>(null);

  const setHovered = useCallback((desk: number | null) => {
    if (hoverRef.current === desk) return;
    hoverRef.current = desk;
    setHover(desk);
  }, []);

  const onGrab = useCallback(
    (taskId: Drag['what'], view: HostInstance | null) => {
      if (runner.project.review || !pouredRef.current) return;
      if (taskId === 'lamp' && !runner.grabLamp()) return;
      pan.stopAnimation(); // لو مربع سابق راجع لمكانه، يوصل فوراً
      grabbed.current = taskId;
      pan.setValue({ x: 0, y: 0 });
      setHovered(null);
      measureRoot();
      runner.project.employees.forEach((e) => measureDesk(e.id));
      measureSides();
      const skill = taskId === 'lamp' ? null : runner.project.tasks[taskId].skill;
      if (!view) {
        setDrag(null);
        return;
      }
      feel.pick();
      view.measureInWindow((x, y, w) => {
        if (grabbed.current !== taskId) return; // انفلت قبل القياس
        setDrag({ what: taskId, skill, x: x - rootPos.current.x, y: y - rootPos.current.y, size: w });
      });
    },
    [measureDesk, measureRoot, measureSides, pan, runner, setHovered],
  );

  // راس الموظف فوق المكتب جزء منه: الإفلات عليه يُحسب. ومعهم المحرك (رقمه n)
  const deskAt = useCallback(
    (x: number, y: number) => rectAt([...Array.from({ length: n }, (_, i) => deskRects.current[i]).map((r) => r && { ...r, y: r.y - peek, h: r.h + peek }), engineRect.current], x, y, DROP_SLOP),
    [n, peek],
  );

  const onMove = useCallback(
    (dx: number, dy: number, x: number, y: number) => {
      pan.setValue({ x: dx, y: dy });
      if (grabbed.current !== null) setHovered(deskAt(x, y));
    },
    [deskAt, pan, setHovered],
  );

  /** اللي بيدك يرجع مكانه. */
  const goBack = useCallback(() => {
    Animated.spring(pan, { toValue: { x: 0, y: 0 }, speed: 24, bounciness: 4, useNativeDriver: false }).start(({ finished }) => {
      if (finished && grabbed.current === null) setDrag(null);
    });
  }, [pan]);
  const [engineHint, setEngineHint] = useState(showEngineHint);

  const onDrop = useCallback(
    (taskId: number, x: number, y: number, moved: boolean) => {
      if (grabbed.current !== taskId) return;
      grabbed.current = null;
      setHovered(null);
      const desk = moved ? deskAt(x, y) : null;
      if (desk === n) {
        const res = runner.feedEngine(taskId);
        if (res === 'ok') {
          pan.setValue({ x: 0, y: 0 });
          setDrag(null);
          accept(n, true);
          feel.engine();
          setEngineHint(false);
          onFirstEngine();
          return;
        }
        if (res === 'empty') {
          shake(n);
          feel.reject();
        }
      } else if (desk !== null) {
        const res = runner.assign(taskId, desk);
        if (res === 'ok') {
          const match = runner.project.tasks[taskId].onSkill;
          pan.setValue({ x: 0, y: 0 });
          setDrag(null);
          accept(desk, match);
          if (match) feel.match();
          else feel.offMatch();
          if (hintOn.current) {
            hintOn.current = false;
            setHintVisible(false);
            onFirstAssign();
          }
          return;
        }
        if (res === 'busy') {
          shake(desk);
          feel.reject();
        }
      }
      goBack();
    },
    [accept, deskAt, goBack, n, onFirstAssign, onFirstEngine, pan, runner, setHovered, shake],
  );

  const onGrabLamp = useCallback((view: HostInstance | null) => onGrab('lamp', view), [onGrab]);
  const onDropLamp = useCallback(
    (x: number, y: number, moved: boolean) => {
      // إصبع ثاني مسك مهمة بعدها: اللمبة ما تبقى معلّقة
      if (grabbed.current !== 'lamp') {
        runner.dropLamp();
        return;
      }
      grabbed.current = null;
      setHovered(null);
      const desk = moved ? deskAt(x, y) : null;
      if (desk !== null && desk !== n && runner.assignLamp(desk) === 'ok') {
        pan.setValue({ x: 0, y: 0 });
        setDrag(null);
        accept(desk, false);
        feel.lamp();
        return;
      }
      if (desk !== null && !runner.project.review) {
        shake(desk); // مشغول، أو المحرك: ما ياخذ لمبات
        feel.reject();
      }
      runner.dropLamp();
      goBack();
    },
    [accept, deskAt, goBack, n, pan, runner, setHovered, shake],
  );

  // ----- المهمة تطير للشريط -----
  const [flights, setFlights] = useState<Flight[]>([]);
  const [landed, setLanded] = useState<ReadonlySet<number>>(() => new Set());
  const launched = useRef(0);

  const land = useCallback((taskId: number) => {
    setLanded((s) => new Set(s).add(taskId));
    feel.land();
  }, []);

  useEffect(() => {
    while (launched.current < order.length) {
      const index = launched.current++;
      const task = p.tasks[order[index]];
      const empId = task.employeeId;
      if (empId !== null) hop(empId);
      const desk = empId === null ? engineRect.current : deskRects.current[empId]; // null = خلّصها المحرك
      const slot = slotViews.current[index];
      if (!desk || !slot) {
        land(task.id);
        continue;
      }
      slot.measureInWindow((x, y, w, h) => {
        const o = rootPos.current;
        const from = { x: desk.x + desk.w / 2 - o.x, y: desk.y + (empId === null ? desk.h * 0.2 : padTop + deskRing / 2) - o.y };
        // من غير التخصص تعبّي نص الخانة (تحت)
        const to = task.onSkill ? { x: x - o.x, y: y - o.y, w, h } : { x: x - o.x, y: y - o.y + h / 2, w, h: h / 2 };
        const f: Flight = { taskId: task.id, skill: task.skill, from, to, t: new Animated.Value(0) };
        setFlights((fs) => [...fs, f]);
        Animated.timing(f.t, { toValue: 1, duration: MOTION.flight, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER }).start(() => {
          setFlights((fs) => fs.filter((g) => g !== f));
          land(task.id);
        });
      });
    }
    // version: نشيك بعد كل حدث
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  // ----- خلّص بحث: لمبته تطلع من مكتبه -----
  const [lampsDone, setLampsDone] = useState<{ key: number; at: Point }[]>([]);
  const searching = useRef<ReadonlySet<number>>(new Set());
  useEffect(() => {
    const now = new Set(p.employees.filter((e) => e.onLamp).map((e) => e.id));
    for (const id of searching.current) {
      const desk = deskRects.current[id];
      if (now.has(id) || !desk) continue;
      hop(id);
      const o = rootPos.current;
      setLampsDone((ls) => [...ls, { key: p.tick * 10 + id, at: { x: desk.x + desk.w / 2 - o.x, y: desk.y + padTop + deskRing / 2 - o.y } }]);
    }
    searching.current = now;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  const shownDone = order.map((id) => (landed.has(id) ? p.tasks[id] : undefined));

  // ----- النهاية -----
  const over = p.review !== null;
  const allDone = over && p.tasks.every((t) => t.status === 'done');
  useEffect(() => {
    if (over) onOver();
  }, [over, onOver]);
  useEffect(() => {
    if (over && !allDone) feel.timeUp();
  }, [over, allDone]);
  // آخر مهمة توصل للشريط بعد ما يوقف الوقت بشوي
  const boxFull = allDone && landed.size === p.tasks.length;
  useEffect(() => {
    if (boxFull) feel.allDone();
  }, [boxFull]);

  // ----- اليد المتحركة -----
  const hint = useMemo(() => {
    if (!hintVisible || drag || !poured) return null;
    const task = p.tasks.find((t) => t.status === 'waiting' && p.employees.some((e) => isFree(e) && e.skill === t.skill));
    if (!task) return null;
    const emp = p.employees.find((e) => isFree(e) && e.skill === task.skill)!;
    const a = tileRects.current[task.id];
    const b = deskRects.current[emp.id];
    if (!a || !b) return null;
    const o = rootPos.current;
    return {
      skill: task.skill,
      from: { x: a.x + a.w / 2 - o.x, y: a.y + a.h / 2 - o.y },
      to: { x: b.x + b.w / 2 - o.x, y: b.y + padTop + deskRing / 2 - o.y },
    };
    // layoutRev: نعيد الحساب بعد القياسات
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hintVisible, drag, poured, layoutRev, runner.version]);

  // أول لمبة، وأول لعبة بمحرك: نفس اليد، مرة وحدة
  const lampHintAt = useRef<number | null>(null);
  const sideHint = useMemo(() => {
    if (drag || !poured || over || hintVisible) return null;
    const o = rootPos.current;
    const mid = (r: Rect): Point => ({ x: r.x + r.w / 2 - o.x, y: r.y + r.h / 2 - o.y });
    if (engineHint && p.charges > 0 && engineRect.current) {
      const waiting = p.tasks.filter((t) => t.status === 'waiting');
      const task = waiting.find((t) => !p.employees.some((e) => e.skill === t.skill)) ?? waiting[waiting.length - 1];
      const from = task && tileRects.current[task.id];
      return from ? { skill: task.skill, from: mid(from), to: mid(engineRect.current) } : null;
    }
    if (!showLampHint || !lit || !lampRect.current || (lampHintAt.current ?? p.lamps.next) !== p.lamps.next) return null;
    const free = p.employees.find(isFree);
    const to = free && deskRects.current[free.id];
    if (!to) return null;
    lampHintAt.current = p.lamps.next;
    return { skill: null, from: mid(lampRect.current), to: { x: mid(to).x, y: to.y + padTop + deskRing / 2 - o.y } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drag, poured, over, hintVisible, engineHint, showLampHint, lit, layoutRev, version]);

  const dragSkill = drag?.skill ?? null;

  return (
    <View ref={rootRef} style={styles.root} onLayout={measureRoot}>
      <Backdrop hq={hq} year={year} floor={Math.round(DESKS_BOTTOM + deskH * 0.55)} dado={Math.round(deskH * 0.45 + HEAD_PEEK + 26)} />
      <ShopTop hq={hq} />
      <View style={[styles.column, { width: W, paddingHorizontal: pad }]}>
        <Animated.View ref={topRef} style={[styles.top, { opacity: enter }]}>
          <GameBoxWithTime
            runner={runner}
            genre={pick.genre}
            form={gameForm(year)}
            ringSize={ringSize}
            size={boxSize}
            done={shownDone}
            total={p.tasks.length}
            onSlotView={onSlotView}
            bump={landed.size}
            boxOpacity={boxOpacity}
          />
          {/* إحداثيات يسار/يمين ثابتة: المحرك يسار الحلقة، واللمبة يمينها */}
          <View style={[styles.sides, { paddingBottom: MAKE.ringPad + sidesUp }]}>
            <View style={styles.side}>
              {engine > 0 && (
                <EngineSpot
                  width={engineWidth(side, ringSize, sidesUp)}
                  charges={p.charges}
                  total={engine}
                  dragging={dragSkill !== null}
                  lampDrag={drag?.what === 'lamp'}
                  hovered={hover === n}
                  shake={shakes[n]}
                  pop={pops[n]}
                  ripple={ripples[n]}
                  onView={onEngineView}
                />
              )}
            </View>
            <View style={styles.side}>
              {p.lamps.at.length > 0 && <LampSpot runner={runner} lit={lit} hidden={drag?.what === 'lamp'} onGrab={onGrabLamp} onMove={onMove} onDrop={onDropLamp} onView={onLampView} />}
            </View>
          </View>
        </Animated.View>

        <View style={[styles.middle, { paddingBottom: underTable }]}>
          {/* طاولة الشغل: بعرض الدكّان كله، والمهام عليها */}
          <View style={styles.bench}>
            <Animated.View style={[styles.table, { opacity: enter }]}>
              <View style={[styles.tableEdge, { backgroundColor: fixture(hq) }]} />
            </Animated.View>
            <View style={[styles.taskGrid, { width: tile * TASK_COLS + gap * (TASK_COLS - 1), gap }]}>
              {p.tasks.map((t: Task) =>
                t.status === 'waiting' ? (
                  <TaskTile
                    key={t.id}
                    taskId={t.id}
                    skill={t.skill}
                    size={tile}
                    hidden={!poured || drag?.what === t.id}
                    dim={over}
                    onGrab={onGrab}
                    onMove={onMove}
                    onDrop={onDrop}
                    onLayoutView={onTileView}
                  />
                ) : (
                  <View key={t.id} style={{ width: tile, height: tile }} />
                ),
              )}
            </View>
          </View>
        </View>

        <View style={{ gap: grid.rowGap + peek }}>
          {inRows(grid, seats).map((row, r) => (
            <View key={r} style={[styles.desks, { gap: grid.gap }]}>
              {row.map(({ item: seat, desk }) => {
                if (!seat) return <EmptyDesk key={`empty-${desk}`} desk={desk} width={deskW} compact={compact} />;
                if (seat.employeeId === null) return <AwayDesk key={seat.id} person={seat} width={deskW} compact={compact} />;
                const e = p.employees[seat.employeeId];
                return (
                  <Desk
                    key={seat.id}
                    runner={runner}
                    employee={e}
                    workingOn={e.onLamp ? 'lamp' : e.taskId === null ? null : p.tasks[e.taskId].skill}
                    width={deskW}
                    compact={compact}
                    shake={shakes[e.id]}
                    pop={pops[e.id]}
                    ripple={ripples[e.id]}
                    dragSkill={dragSkill}
                    lampDrag={drag?.what === 'lamp'}
                    hovered={hover === e.id}
                    onView={onDeskView}
                  />
                );
              })}
            </View>
          ))}
        </View>
      </View>

      {/* طبقة التراكب: إحداثيات يسار/فوق ثابتة بغض النظر عن اتجاه الواجهة */}
      <View style={[StyleSheet.absoluteFill, styles.overlay]}>
        {flights.map((f) => (
          <FlyingTask key={f.taskId} flight={f} held={heldSize(circle)} />
        ))}
        {lampsDone.map(({ key, at }) => (
          <LampDone key={key} at={at} size={Math.round(circle * 0.76)} onEnd={() => setLampsDone((ls) => ls.filter((l) => l.key !== key))} />
        ))}
        {pour && <PouringCover pour={pour} pick={pick} year={year} />}
        {hint && <DragHint from={hint.from} to={hint.to} w={tile * 0.8} h={tile * 0.8} ghost={<TaskSquare skill={hint.skill} size={tile * 0.8} />} />}
        {sideHint && (
          <DragHint
            key={sideHint.skill ?? 'lamp'}
            from={sideHint.from}
            to={sideHint.to}
            w={sideHint.skill ? tile * 0.8 : LAMP * 0.8}
            h={sideHint.skill ? tile * 0.8 : LAMP * 0.8}
            ghost={sideHint.skill ? <TaskSquare skill={sideHint.skill} size={tile * 0.8} /> : <HeldLamp size={LAMP * 0.8} />}
          />
        )}
        {drag && (
          <Animated.View
            style={[styles.ghost, { left: drag.x, top: drag.y, transform: [...pan.getTranslateTransform(), { scale: 1.1 }] }]}
          >
            {drag.skill ? <TaskSquare skill={drag.skill} size={drag.size} lifted /> : <HeldLamp size={drag.size} lifted />}
          </Animated.View>
        )}
      </View>
    </View>
  );
}

/** الغلاف وهو يطلع لمكان الشريط، ومربعاته وحدة ورا الثانية تنزل على الطاولة. */
function PouringCover({ pour, pick, year }: { pour: Pour; pick: Pick; year: number }) {
  const { t, card, box, tiles } = pour;
  const cx = box.x + box.w / 2 - (card.x + card.w / 2);
  const cy = box.y + box.h / 2 - (card.y + card.h / 2);
  const rise = { inputRange: [0, 0.6, 1], easing: Easing.out(Easing.cubic) };
  return (
    <>
      <Animated.View
        style={{
          position: 'absolute',
          left: card.x,
          top: card.y,
          opacity: t.interpolate({ inputRange: [0, 0.6, 0.85, 1], outputRange: [1, 1, 0, 0] }),
          transform: [
            { translateX: t.interpolate({ ...rise, outputRange: [0, cx, cx] }) },
            { translateY: t.interpolate({ ...rise, outputRange: [0, cy, cy] }) },
            { scale: t.interpolate({ ...rise, outputRange: [1, box.w / card.w, box.w / card.w] }) },
          ],
        }}
      >
        <GameCover genre={pick.genre} size={card.w} year={year} />
      </Animated.View>
      {tiles.map(({ skill, from, to }, k) => {
        const start = (k / tiles.length) * 0.4;
        const fall = { inputRange: [start, start + 0.6], extrapolate: 'clamp' as const, easing: Easing.out(Easing.cubic) };
        return (
          <Animated.View
            key={k}
            style={{
              position: 'absolute',
              left: to.x,
              top: to.y,
              transform: [
                { translateX: t.interpolate({ ...fall, outputRange: [from.x + from.w / 2 - (to.x + to.w / 2), 0] }) },
                { translateY: t.interpolate({ ...fall, outputRange: [from.y + from.h / 2 - (to.y + to.h / 2), 0] }) },
                { scale: t.interpolate({ ...fall, outputRange: [from.w / to.w, 1] }) },
              ],
            }}
          >
            <TaskSquare skill={skill} size={to.w} />
          </Animated.View>
        );
      })}
    </>
  );
}

/** المهمة الطايرة: تطلع من دائرة الموظف (بحجمها هناك، held) بقوس وتكبر لين تصير بحجم خانتها. */
function FlyingTask({ flight, held }: { flight: Flight; held: number }) {
  const { from, to, t, skill } = flight;
  const cx = to.x + to.w / 2;
  const cy = to.y + to.h / 2;
  // X وY بتسارع مختلف = مسار مقوّس (تطلع لفوق أول وبعدها تميل للخانة)
  const tx = t.interpolate({ inputRange: [0, 1], outputRange: [from.x - cx, 0], easing: Easing.inOut(Easing.quad) });
  const ty = t.interpolate({ inputRange: [0, 1], outputRange: [from.y - cy, 0], easing: Easing.out(Easing.cubic) });
  const sx = t.interpolate({ inputRange: [0, 1], outputRange: [held / to.w, 1] });
  const sy = t.interpolate({ inputRange: [0, 1], outputRange: [held / to.h, 1] });
  return (
    <Animated.View
      testID="flying"
      style={[
        styles.flying,
        {
          left: to.x,
          top: to.y,
          width: to.w,
          height: to.h,
          backgroundColor: SKILL_COLOR[skill],
          transform: [{ translateX: tx }, { translateY: ty }, { scaleX: sx }, { scaleY: sy }],
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', backgroundColor: COLORS.bg, overflow: 'hidden' },
  column: { flex: 1, paddingTop: MAKE.top, paddingBottom: DESKS_BOTTOM },
  top: { alignItems: 'center', justifyContent: 'center', paddingVertical: MAKE.ringPad },
  sides: { ...StyleSheet.absoluteFill, direction: 'ltr', flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', pointerEvents: 'box-none' },
  side: { pointerEvents: 'box-none' },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bench: { paddingVertical: MAKE.tablePad },
  table: {
    position: 'absolute',
    left: -500,
    right: -500,
    top: 0,
    bottom: 0,
    backgroundColor: SHOP.shelfBack,
    borderTopWidth: LINE,
    borderColor: COLORS.ink,
  },
  tableEdge: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '100%',
    height: TABLE_EDGE,
    backgroundColor: COLORS.brand,
    borderTopWidth: LINE,
    borderBottomWidth: LINE,
    borderColor: COLORS.ink,
    boxShadow: hardShadow(4, SHOP.shade),
  },
  taskGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  desks: { flexDirection: 'row', justifyContent: 'center' },
  overlay: { direction: 'ltr', pointerEvents: 'none' },
  ghost: { position: 'absolute' },
  flying: {
    position: 'absolute',
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: COLORS.ink,
  },
});
