import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Task } from '../engine/project';
import { Ring } from './Ring';
import { useFrameValue, type ProjectRunner } from './runner';
import { COLORS, SKILL_COLOR } from './theme';

const COLS = 2;

interface BoxProps {
  /** المهام اللي وصلت للعبة بترتيب وصولها. */
  done: readonly Task[];
  total: number;
  size: number;
}

/**
 * صندوق اللعبة: يمتلي من تحت لفوق مع كل مهمة توصل.
 * المتقنة تعبّي خانتها كاملة، واللي من غير التخصص تعبّي نصها (نص نقطة).
 */
function BoxBase({ done, total, size }: BoxProps) {
  const rows = Math.ceil(total / COLS);
  const gap = Math.max(3, size * 0.03);
  const slotW = (size - gap * (COLS + 1)) / COLS;
  const slotH = (size - gap * (rows + 1)) / rows;
  const rowViews = [];
  for (let r = 0; r < rows; r++) {
    const cells = [];
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      if (i >= total) continue;
      const t = done[i];
      cells.push(
        <View key={c} style={{ width: slotW, height: slotH, borderRadius: 4, backgroundColor: COLORS.slot, overflow: 'hidden', justifyContent: 'flex-end' }}>
          {t && <View style={{ height: t.onSkill ? '100%' : '50%', backgroundColor: SKILL_COLOR[t.skill] }} />}
        </View>,
      );
    }
    rowViews.push(
      <View key={r} style={{ flexDirection: 'row', gap }}>
        {cells}
      </View>,
    );
  }
  return (
    <View testID="game-box" style={[styles.box, { width: size, height: size, padding: gap, gap }]}>
      {rowViews}
    </View>
  );
}

export const Box = memo(BoxBase);

/** حلقة الوقت: تنقص لين يخلص الوقت. */
function TimeRing({ runner, size }: { runner: ProjectRunner; size: number }) {
  const left = useFrameValue(runner, (r) => {
    const p = r.project;
    if (p.review) return 0;
    return Math.max(0, 1 - (p.tick + r.alpha) / p.totalTicks);
  });
  return <Ring size={size} stroke={Math.max(8, size * 0.05)} fraction={left} color={COLORS.ink} track={COLORS.track} />;
}

interface Props extends BoxProps {
  runner: ProjectRunner;
  ringSize: number;
}

export function GameBoxWithTime({ runner, ringSize, done, total, size }: Props) {
  return (
    <View style={{ width: ringSize, height: ringSize, alignItems: 'center', justifyContent: 'center' }}>
      <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
        <TimeRing runner={runner} size={ringSize} />
      </View>
      <Box done={done} total={total} size={size} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: COLORS.card,
    borderRadius: 10,
    flexDirection: 'column-reverse', // أول صف تحت
  },
});
