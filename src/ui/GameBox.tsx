import { memo, useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View, type HostInstance } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { deadlineOf, type Task } from '../engine/project';
import type { Genre } from '../engine/run';
import { feel } from './feel';
import type { GameForm } from './GameCover';
import { GenreIcon } from './icons';
import { Ring } from './Ring';
import { useFrameValue, type ProjectRunner } from './runner';
import { COLORS, COVER_TONES, HARD_SHADOW, SKILL_COLOR, URGENT_FRACTION, USE_NATIVE_DRIVER, hardShadow } from './theme';

/** أعمدة الخانات: لعبة 14 مهمة بعمودين تطلع خاناتها خيوط. */
const colsFor = (total: number) => (total > 10 ? 3 : 2);

interface BoxProps {
  /** المهام اللي وصلت للعبة بترتيب وصولها (undefined = لسه تطير). */
  done: readonly (Task | undefined)[];
  total: number;
  size: number;
  /** أيقونة النوع على رأس الشريط. null = جهازك. */
  genre: Genre | null;
  /** شكل اللعبة في عصرها. */
  form: GameForm;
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

/** خانة مهمة في ملصق اللعبة. تنبض لما تتعبى. */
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

/** جسم الفلوبي: زاوية مقصوصة فوق، وغطا معدن بفتحته. الكارتردج جسمه مستطيل بس. */
export function FloppyBody({ w, h, plate }: { w: number; h: number; plate: number }) {
  const r = Math.max(4, w * 0.05);
  const cut = w * 0.12;
  const plateW = w * 0.56;
  const x = (w - plateW) / 2;
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Path d={`M${r} 0H${w - cut}L${w} ${cut}V${h - r}Q${w} ${h} ${w - r} ${h}H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0z`} fill={COLORS.ink} />
      <Rect x={x} y={0} width={plateW} height={plate} rx={2} fill={COLORS.track} />
      <Rect x={x + plateW * 0.68} y={plate * 0.2} width={plateW * 0.17} height={plate * 0.62} fill={COLORS.ink} />
    </Svg>
  );
}

/** كعب العلبة على اليمين (عربي)، من عرضها. */
export const DISC_SPINE = 0.07;

/** قطاع من القرص: لمعة مسطحة. من زاوية لزاوية (بالدرجات، وصفر = فوق). */
function shine(cx: number, cy: number, r: number, from: number, to: number): string {
  const at = (deg: number) => `${(cx + r * Math.sin((deg * Math.PI) / 180)).toFixed(1)} ${(cy - r * Math.cos((deg * Math.PI) / 180)).toFixed(1)}`;
  return `M${cx.toFixed(1)} ${cy.toFixed(1)}L${at(from)}A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${at(to)}z`;
}

/**
 * علبة القرص: زوايا شبه حادة، وكعب على اليمين بقفلين، والقرص نفسه طالع من فوقها (peek): هو اللي يقول «قرص» من بعيد.
 * h فيها القرص، والعلبة تبدأ من peek. القرص مايل يمين عشان ختم «ضربة!» على اليسار ما يغطيه.
 */
export function DiscCase({ w, h, peek }: { w: number; h: number; peek: number }) {
  const spine = w * DISC_SPINE;
  const line = Math.max(1.5, w * 0.018);
  const r = w * 0.38;
  const [cx, cy] = [w * 0.54, r + line / 2];
  const x = w - spine - line;
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Circle cx={cx} cy={cy} r={r} fill={COLORS.card} />
      <Path d={shine(cx, cy, r, -40, -16)} fill={COVER_TONES.racing[0].sky} />
      <Path d={shine(cx, cy, r, 12, 38)} fill={COVER_TONES.adventure[2].light} />
      <Circle cx={cx} cy={cy} r={r} fill="none" stroke={COLORS.ink} strokeWidth={line} />
      <Rect y={peek} width={w} height={h - peek} rx={Math.max(2, w * 0.035)} fill={COLORS.ink} />
      <Rect x={x} y={peek + line} width={spine} height={h - peek - line * 2} rx={line} fill={COLORS.track} />
      <Path d={`M${x} ${peek + (h - peek) * 0.2}h${spine}M${x} ${peek + (h - peek) * 0.8}h${spine}`} stroke={COLORS.ink} strokeWidth={line * 1.6} />
    </Svg>
  );
}

/**
 * صندوق اللعبة بشكل عصرها (كارتردج 1985، أو فلوبي 1993، أو علبة قرص 2001): جسم حبر، وأيقونة النوع فوق، وملصق أبيض
 * يمتلي من تحت لفوق مع كل مهمة توصل.
 * المتقنة تعبّي خانتها كاملة، واللي من غير التخصص تعبّي نصها (نص نقطة).
 */
function BoxBase({ done, total, size, genre, form, onSlotView, bump = 0 }: BoxProps) {
  const floppy = form === 'floppy';
  const cols = colsFor(total);
  const rows = Math.ceil(total / cols);
  const side = Math.round(size * (form === 'disc' ? 0.085 : 0.075));
  /** القرص طالع فوق العلبة، برا المربع: العلبة نفسها بحجم الأشكال الثانية. */
  const peek = Math.round(size * 0.1);
  const top = Math.round(size * 0.17);
  const labelW = size - side * 2;
  const labelH = size - top - side;
  const gap = Math.max(3, Math.round(size * 0.028));
  const slotW = (labelW - gap * (cols + 1)) / cols;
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
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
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
      style={[styles.body, form !== 'cartridge' && styles.floppy, { width: size, height: size, borderRadius: size * 0.07, transform: [{ scale: bumpV }] }]}
    >
      {floppy && <FloppyBody w={size} h={size} plate={top * 0.92} />}
      {form === 'disc' && (
        <View style={{ position: 'absolute', left: 0, top: -peek, width: size, height: size + peek }}>
          <DiscCase w={size} h={size + peek} peek={peek} />
        </View>
      )}
      <View style={[styles.head, { height: top }]}>
        {genre && <GenreIcon genre={genre} size={top * 0.86} color={floppy ? COLORS.ink : COLORS.card} hole={floppy ? COLORS.track : COLORS.ink} />}
      </View>
      <View style={[styles.label, { width: labelW, height: labelH, padding: gap, gap, borderRadius: size * 0.04 }]}>{rowViews}</View>
    </Animated.View>
  );
}

export const Box = memo(BoxBase);

/** حلقة الوقت هي المهلة: قطعة لكل شهر، وكل ما انقلب التقويم راحت قطعة. وتنبض في آخره. */
function TimeRing({ runner, size }: { runner: ProjectRunner; size: number }) {
  const left = useFrameValue(runner, (r) => {
    const p = r.project;
    if (p.over) return 0;
    return Math.max(0, 1 - (p.tick + r.alpha) / p.totalTicks);
  });
  const urgent = left > 0 && left < URGENT_FRACTION;
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!urgent) return;
    const beat = Animated.sequence([
      Animated.timing(pulse, { toValue: 1.035, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.timing(pulse, { toValue: 1, duration: 280, easing: Easing.in(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
    ]);
    // نبضة نبضة مو Animated.loop: كل وحدة معها تكّتها
    const next = () => {
      feel.tick();
      beat.reset();
      beat.start(({ finished }) => finished && next());
    };
    feel.urgent(true);
    next();
    return () => {
      beat.stop();
      pulse.setValue(1);
      feel.urgent(false);
    };
  }, [urgent, pulse]);
  const stroke = Math.max(9, size * 0.055);
  return (
    <Animated.View style={{ transform: [{ scale: pulse }] }}>
      <Ring size={size} stroke={urgent ? stroke + 3 : stroke} fraction={left} color={COLORS.ink} track={COLORS.track} cuts={deadlineOf(runner.project)} cutColor={COLORS.bg} />
    </Animated.View>
  );
}

/** حلقة الوقت، ووسطها صندوق اللعبة وهو ينبني. opacity = يبان لما يوصل الغلاف لمكانه. */
export function TimeFrame({ runner, size, opacity, children }: { runner: ProjectRunner; size: number; opacity?: Animated.AnimatedInterpolation<number>; children: ReactNode }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
        <TimeRing runner={runner} size={size} />
      </View>
      <Animated.View style={opacity && { opacity }}>{children}</Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    backgroundColor: COLORS.ink,
    alignItems: 'center',
    boxShadow: hardShadow(HARD_SHADOW, 'rgba(20, 48, 42, 0.25)'),
  },
  floppy: { backgroundColor: 'transparent' },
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
