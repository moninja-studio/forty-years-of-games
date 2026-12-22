/**
 * مهام النوع قدّام غلافه: قطع صغيرة مرصوصة فوق بعض على الرف، كل لون كومة لحاله.
 * نفس شكل المهام على الطاولة ونفس لون وأيقونة الموظفين، فالمقارنة بالعين بس.
 * الكومة الأطول = شغل أكثر من هذا اللون.
 */
import type { Ref } from 'react';
import { Animated, View, type HostInstance } from 'react-native';
import { SKILLS, type Skill } from '../engine/project';
import { TaskSquare } from './TaskTile';

const ROWS = 2;
const GAP = 4;
/** ظل القطعة الصلب ياخذ من المسافة تحتها. */
const SHADOW = 2;
/** مسافة بين كومة لون وكومة اللون اللي بعده. */
const GROUP_GAP = 12;
const PIP_MAX = 38;

export interface PipLayout {
  pip: number;
  w: number;
  h: number;
  /** مكان كل مهمة داخل الصندوق (يسار/فوق)، بترتيب أرقام المهام. */
  at: { x: number; y: number }[];
  /** عمود كل لون: بدايته من اليمين وعرضه. */
  groups: { skill: Skill; ids: number[] }[];
}

/** يرص المهام: من اليمين، وعمودين فوق بعض، واللي يزيد تحت. */
export function pipLayout(tasks: readonly Skill[], maxW: number, maxH: number): PipLayout {
  const groups = SKILLS.map((skill) => ({ skill, ids: tasks.map((_, id) => id).filter((id) => tasks[id] === skill) })).filter((g) => g.ids.length > 0);
  const cols = groups.reduce((n, g) => n + Math.ceil(g.ids.length / ROWS), 0);
  const gaps = (cols - groups.length) * GAP + (groups.length - 1) * GROUP_GAP;
  const pip = Math.floor(Math.min(PIP_MAX, (maxW - gaps) / cols, (maxH - (ROWS - 1) * GAP) / ROWS - SHADOW));
  const w = cols * pip + gaps;
  const h = ROWS * (pip + SHADOW) + (ROWS - 1) * GAP;
  const at: PipLayout['at'] = [];
  let right = w;
  for (const g of groups) {
    g.ids.forEach((id, k) => {
      at[id] = { x: right - pip - Math.floor(k / ROWS) * (pip + GAP), y: k % ROWS === 0 ? h - pip - SHADOW : h - 2 * (pip + SHADOW) - GAP };
    });
    right -= Math.ceil(g.ids.length / ROWS) * (pip + GAP) - GAP + GROUP_GAP;
  }
  return { pip, w, h, at, groups };
}

interface Props {
  tasks: readonly Skill[];
  layout: PipLayout;
  /** نبضة كل لون (مقياس)، مشتركة مع مكاتب نفس اللون. */
  pulse?: Record<Skill, Animated.Value>;
  boxRef?: Ref<HostInstance>;
}

export function Pips({ tasks, layout, pulse, boxRef }: Props) {
  return (
    <View ref={boxRef} style={{ width: layout.w, height: layout.h, direction: 'ltr' }}>
      {tasks.map((skill, id) => (
        <Animated.View
          key={id}
          style={{ position: 'absolute', left: layout.at[id].x, top: layout.at[id].y, transform: pulse ? [{ scale: pulse[skill] }] : [] }}
        >
          <TaskSquare skill={skill} size={layout.pip} />
        </Animated.View>
      ))}
    </View>
  );
}
