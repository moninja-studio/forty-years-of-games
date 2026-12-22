import { memo, useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View, type HostInstance } from 'react-native';
import type { Task } from '../engine/project';
import type { Genre } from '../engine/run';
import { GenreIcon } from './icons';
import { Ring } from './Ring';
import { useFrameValue, type ProjectRunner } from './runner';
import { COLORS, HARD_SHADOW, SKILL_COLOR, URGENT_FRACTION, USE_NATIVE_DRIVER, hardShadow } from './theme';

const COLS = 2;

interface BoxProps {
  /** المهام اللي وصلت للعبة بترتيب وصولها (undefined = لسه تطير). */
  done: readonly (Task | undefined)[];
  total: number;
  size: number;
  /** أيقونة النوع على رأس الشريط. */
  genre: Genre;
  /** يسجّل خانة الشريط عشان المهمة الطايرة تعرف وين تنزل. */
  onSlotView?(index: number, view: HostInstance | null): void;
  /** يتغير مع كل مهمة توصل: الشريط ينط نطة صغيرة. */
  bump?: number;
}

interface SlotProps {
  task: Task | undefined;
  w: number;
  h: number;
  index: number;
  /** في التقييم: الخانات تنبض وحدة وحدة لما تطلع الشاشة. */
  stagger?: boolean;
  onSlotView?: BoxProps['onSlotView'];
}

/** خانة مهمة في ملصق الشريط. تنبض لما تتعبى. */
export function Slot({ task, w, h, index, stagger = false, onSlotView }: SlotProps) {
  const ref = useRef<HostInstance>(null);
  const pop = useRef(new Animated.Value(1)).current;
  const filled = task !== undefined;
  useEffect(() => {
    if (!filled) return;
    const settle = Animated.spring(pop, { toValue: 1, speed: 26, bounciness: 14, useNativeDriver: USE_NATIVE_DRIVER });
    // في التقييم: كل خانة تنتظر دورها بحجمها العادي، وبعدها تنبض (موجة على الشريط)
    pop.setValue(stagger ? 1 : 1.35);
    const anim = stagger
      ? Animated.sequence([
          Animated.delay(120 + index * 45),
          Animated.timing(pop, { toValue: 1.3, duration: 70, useNativeDriver: USE_NATIVE_DRIVER }),
          settle,
        ])
      : settle;
    anim.start();
    return () => anim.stop();
  }, [filled, pop, index, stagger]);

  return (
    <Animated.View
      ref={ref}
      onLayout={() => onSlotView?.(index, ref.current)}
      style={[styles.slot, { width: w, height: h, borderRadius: Math.min(5, h * 0.25), transform: [{ scale: pop }] }]}
    >
      {task && (
        <View
          style={[
            styles.fill,
            { height: task.onSkill ? '100%' : '50%', backgroundColor: SKILL_COLOR[task.skill] },
            !task.onSkill && styles.fillHalf,
          ]}
        />
      )}
    </Animated.View>
  );
}

/**
 * صندوق اللعبة على شكل شريط ألعاب (كارتردج 1985): جسم حبر، وأيقونة النوع فوق، وملصق أبيض
 * يمتلي من تحت لفوق مع كل مهمة توصل.
 * المتقنة تعبّي خانتها كاملة، واللي من غير التخصص تعبّي نصها (نص نقطة).
 */
function BoxBase({ done, total, size, genre, onSlotView, bump = 0 }: BoxProps) {
  const rows = Math.ceil(total / COLS);
  const side = Math.round(size * 0.075);
  const top = Math.round(size * 0.17);
  const labelW = size - side * 2;
  const labelH = size - top - side;
  const gap = Math.max(3, Math.round(size * 0.028));
  const slotW = (labelW - gap * (COLS + 1)) / COLS;
  const slotH = (labelH - gap * (rows + 1)) / rows;

  const bumpV = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    bumpV.setValue(1.05);
    Animated.spring(bumpV, { toValue: 1, speed: 30, bounciness: 12, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [bump, bumpV]);

  const rowViews = [];
  for (let r = 0; r < rows; r++) {
    const cells = [];
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      if (i >= total) continue;
      cells.push(<Slot key={c} index={i} task={done[i]} w={slotW} h={slotH} onSlotView={onSlotView} />);
    }
    rowViews.push(
      <View key={r} style={{ flexDirection: 'row', gap }}>
        {cells}
      </View>,
    );
  }

  return (
    <Animated.View
      testID="game-box"
      style={[styles.body, { width: size, height: size, borderRadius: size * 0.07, transform: [{ scale: bumpV }] }]}
    >
      <View style={[styles.head, { height: top }]}>
        <GenreIcon genre={genre} size={top * 0.86} color={COLORS.card} hole={COLORS.ink} />
      </View>
      <View style={[styles.label, { width: labelW, height: labelH, padding: gap, gap, borderRadius: size * 0.04 }]}>{rowViews}</View>
    </Animated.View>
  );
}

export const Box = memo(BoxBase);

/** حلقة الوقت: تنقص لين يخلص الوقت، وتنبض في آخره. */
function TimeRing({ runner, size }: { runner: ProjectRunner; size: number }) {
  const left = useFrameValue(runner, (r) => {
    const p = r.project;
    if (p.review) return 0;
    return Math.max(0, 1 - (p.tick + r.alpha) / p.totalTicks);
  });
  const urgent = left > 0 && left < URGENT_FRACTION;
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!urgent) {
      pulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.035, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(pulse, { toValue: 1, duration: 280, easing: Easing.in(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [urgent, pulse]);
  const stroke = Math.max(9, size * 0.055);
  return (
    <Animated.View style={{ transform: [{ scale: pulse }] }}>
      <Ring size={size} stroke={urgent ? stroke + 3 : stroke} fraction={left} color={COLORS.ink} track={COLORS.track} />
    </Animated.View>
  );
}

interface Props extends BoxProps {
  runner: ProjectRunner;
  ringSize: number;
  /** الشريط يبان لما يوصل الغلاف لمكانه. */
  boxOpacity?: Animated.AnimatedInterpolation<number>;
}

export function GameBoxWithTime({ runner, ringSize, boxOpacity, ...box }: Props) {
  return (
    <View style={{ width: ringSize, height: ringSize, alignItems: 'center', justifyContent: 'center' }}>
      <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
        <TimeRing runner={runner} size={ringSize} />
      </View>
      <Animated.View style={boxOpacity && { opacity: boxOpacity }}>
        <Box {...box} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    backgroundColor: COLORS.ink,
    alignItems: 'center',
    boxShadow: hardShadow(HARD_SHADOW, 'rgba(20, 48, 42, 0.25)'),
  },
  head: { alignItems: 'center', justifyContent: 'center' },
  label: {
    backgroundColor: COLORS.card,
    flexDirection: 'column-reverse', // أول صف تحت
  },
  slot: { backgroundColor: COLORS.slot, overflow: 'hidden', justifyContent: 'flex-end' },
  fill: { width: '100%' },
  /** نص خانة (من غير التخصص): خط حبر فوقها يوضح إنها ناقصة. */
  fillHalf: { borderTopWidth: 1.5, borderTopColor: COLORS.ink },
});
