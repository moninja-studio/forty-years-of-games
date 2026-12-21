import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, StyleSheet, View, useWindowDimensions, type HostInstance } from 'react-native';
import { isFree, type Skill, type Task } from '../engine/project';
import { Desk } from './Desk';
import { DragHint, type Point } from './DragHint';
import { GameBoxWithTime } from './GameBox';
import { useRunnerVersion, type ProjectRunner } from './runner';
import { TaskSquare, TaskTile } from './TaskTile';
import { COLORS, MIN_TOUCH, USE_NATIVE_DRIVER } from './theme';

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Drag {
  taskId: number;
  skill: Skill;
  /** مكان المربع الأصلي داخل طبقة التراكب. */
  x: number;
  y: number;
  size: number;
}

interface Props {
  runner: ProjectRunner;
  /** ترتيب وصول المهام للصندوق (يتعبى هنا، والتقييم يقراه). */
  order: number[];
  /** أول لعبة: تظهر اليد المتحركة لين أول سحبة صحيحة. */
  showHint: boolean;
  onFirstAssign(): void;
  onOver(): void;
}

const DROP_SLOP = 8;
const TASK_COLS = 5;

export function MakeScreen({ runner, order, showHint, onFirstAssign, onOver }: Props) {
  useRunnerVersion(runner);
  const p = runner.project;
  const { width, height } = useWindowDimensions();
  const W = Math.min(width, 480);

  // أحجام بسيطة تتكيف مع الشاشة
  const ringSize = Math.round(Math.min(W * 0.56, height * 0.3, 230));
  const boxSize = Math.round(ringSize * 0.6);
  const tile = Math.max(MIN_TOUCH + 4, Math.min(64, Math.floor((W - 32 - 10 * (TASK_COLS - 1)) / TASK_COLS)));
  const deskW = Math.floor((W - 32 - 2 * 10) / 3);

  // ترتيب وصول المهام للصندوق
  for (const t of p.tasks) if (t.status === 'done' && !order.includes(t.id)) order.push(t.id);
  const done = order.map((id) => p.tasks[id]);

  // ----- القياسات (إحداثيات النافذة) -----
  const [layoutRev, setLayoutRev] = useState(0);
  const rootRef = useRef<HostInstance>(null);
  const rootPos = useRef<Point>({ x: 0, y: 0 });
  const deskViews = useRef<(HostInstance | null)[]>([]);
  const deskRects = useRef<(Rect | undefined)[]>([]);
  const tileViews = useRef<(HostInstance | null)[]>([]);
  const tileRects = useRef<(Rect | undefined)[]>([]);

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

  // ----- السحب -----
  const pan = useRef(new Animated.ValueXY()).current;
  const [drag, setDrag] = useState<Drag | null>(null);
  /** المهمة اللي تحت الإصبع الحين (أو null). */
  const grabbed = useRef<number | null>(null);
  const shakes = useRef(p.employees.map(() => new Animated.Value(0))).current;
  const hintOn = useRef(showHint);
  const [hintVisible, setHintVisible] = useState(showHint);

  const shake = useCallback(
    (id: number) => {
      const v = shakes[id];
      const step = (to: number) => Animated.timing(v, { toValue: to, duration: 50, useNativeDriver: USE_NATIVE_DRIVER });
      Animated.sequence([step(8), step(-8), step(6), step(-6), step(0)]).start();
    },
    [shakes],
  );

  const onGrab = useCallback(
    (taskId: number, view: HostInstance | null) => {
      if (runner.project.review) return;
      pan.stopAnimation(); // لو مربع سابق راجع لمكانه، يوصل فوراً
      grabbed.current = taskId;
      pan.setValue({ x: 0, y: 0 });
      measureRoot();
      runner.project.employees.forEach((e) => measureDesk(e.id));
      const skill = runner.project.tasks[taskId].skill;
      if (!view) {
        setDrag(null);
        return;
      }
      view.measureInWindow((x, y, w) => {
        if (grabbed.current !== taskId) return; // انفلت قبل القياس
        setDrag({ taskId, skill, x: x - rootPos.current.x, y: y - rootPos.current.y, size: w });
      });
    },
    [measureDesk, measureRoot, pan, runner],
  );

  const onMove = useCallback((dx: number, dy: number) => pan.setValue({ x: dx, y: dy }), [pan]);

  const deskAt = useCallback((x: number, y: number): number | null => {
    for (let i = 0; i < deskRects.current.length; i++) {
      const r = deskRects.current[i];
      if (!r) continue;
      if (x >= r.x - DROP_SLOP && x <= r.x + r.w + DROP_SLOP && y >= r.y - DROP_SLOP && y <= r.y + r.h + DROP_SLOP) return i;
    }
    return null;
  }, []);

  const onDrop = useCallback(
    (taskId: number, x: number, y: number, moved: boolean) => {
      if (grabbed.current !== taskId) return;
      grabbed.current = null;
      const desk = moved ? deskAt(x, y) : null;
      if (desk !== null) {
        const res = runner.assign(taskId, desk);
        if (res === 'ok') {
          pan.setValue({ x: 0, y: 0 });
          setDrag(null);
          if (hintOn.current) {
            hintOn.current = false;
            setHintVisible(false);
            onFirstAssign();
          }
          return;
        }
        if (res === 'busy') shake(desk);
      }
      // ترجع مكانها
      Animated.spring(pan, { toValue: { x: 0, y: 0 }, speed: 24, bounciness: 4, useNativeDriver: false }).start(({ finished }) => {
        if (finished && grabbed.current === null) setDrag(null);
      });
    },
    [deskAt, onFirstAssign, pan, runner, shake],
  );

  // ----- البداية والنهاية -----
  useEffect(() => {
    runner.start();
    return () => runner.stop();
  }, [runner]);

  const over = p.review !== null;
  useEffect(() => {
    if (over) onOver();
  }, [over, onOver]);

  // ----- اليد المتحركة -----
  const hint = useMemo(() => {
    if (!hintVisible || drag) return null;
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
      to: { x: b.x + b.w / 2 - o.x, y: b.y + b.h * 0.35 - o.y },
    };
    // layoutRev: نعيد الحساب بعد القياسات
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hintVisible, drag, layoutRev, runner.version]);

  return (
    <View ref={rootRef} style={styles.root} onLayout={measureRoot}>
      <View style={[styles.column, { width: W }]}>
        <View style={styles.top}>
          <GameBoxWithTime runner={runner} ringSize={ringSize} size={boxSize} done={done} total={p.tasks.length} />
        </View>

        <View style={styles.middle}>
          <View style={[styles.taskGrid, { width: tile * TASK_COLS + 10 * (TASK_COLS - 1) }]}>
            {p.tasks.map((t: Task) =>
              t.status === 'waiting' ? (
                <TaskTile
                  key={t.id}
                  taskId={t.id}
                  skill={t.skill}
                  size={tile}
                  hidden={drag?.taskId === t.id}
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

        <View style={styles.desks}>
          {p.employees.map((e) => (
            <Desk
              key={e.id}
              runner={runner}
              employee={e}
              workingOn={e.taskId === null ? null : p.tasks[e.taskId].skill}
              width={deskW}
              shake={shakes[e.id]}
              onView={onDeskView}
            />
          ))}
        </View>
      </View>

      {/* طبقة التراكب: إحداثيات يسار/فوق ثابتة بغض النظر عن اتجاه الواجهة */}
      <View style={[StyleSheet.absoluteFill, styles.overlay]}>
        {hint && <DragHint from={hint.from} to={hint.to} skill={hint.skill} tile={tile} />}
        {drag && (
          <Animated.View
            style={[styles.ghost, { left: drag.x, top: drag.y, transform: pan.getTranslateTransform() }]}
          >
            <TaskSquare skill={drag.skill} size={drag.size} />
          </Animated.View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', backgroundColor: COLORS.bg },
  column: { flex: 1, paddingHorizontal: 16, paddingTop: 28, paddingBottom: 20 },
  top: { alignItems: 'center', justifyContent: 'center', paddingVertical: 8 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  taskGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  desks: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  overlay: { direction: 'ltr', pointerEvents: 'none' },
  ghost: {
    position: 'absolute',
    borderRadius: 12,
    boxShadow: '0px 6px 14px rgba(0, 0, 0, 0.3)',
  },
});
