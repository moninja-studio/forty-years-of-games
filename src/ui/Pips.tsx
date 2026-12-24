/**
 * مهام النوع قدّام غلافه: قطع صغيرة مرصوصة فوق بعض على الرف، كل لون كومة لحاله.
 * نفس شكل المهام على الطاولة ونفس لون وأيقونة الموظفين، فالمقارنة بالعين بس.
 * الكومة الأطول = شغل أكثر من هذا اللون.
 */
import type { Ref } from 'react';
import { Animated, View, type HostInstance } from 'react-native';
import type { Skill } from '../engine/project';
import type { PipLayout } from './pipLayout';
import { TaskSquare } from './TaskTile';

interface Props {
  tasks: readonly Skill[];
  layout: PipLayout;
  /** نبضة كل لون (مقياس)، مشتركة مع مكاتب نفس اللون. */
  pulse?: Record<Skill, Animated.Value>;
  boxRef?: Ref<HostInstance>;
  /** مهام الكيس: من رقم from وفوق تطيح مكانها مع t (0 إلى 1). */
  added?: { from: number; t: Animated.Value };
}

export function Pips({ tasks, layout, pulse, boxRef, added }: Props) {
  return (
    <View ref={boxRef} style={{ width: layout.w, height: layout.h, direction: 'ltr' }}>
      {tasks.map((skill, id) => (
        <Animated.View
          key={id}
          style={{ position: 'absolute', left: layout.at[id].x, top: layout.at[id].y, transform: [...(pulse ? [{ scale: pulse[skill] }] : []), ...(added && id >= added.from ? [{ scale: added.t }] : [])] }}
        >
          <TaskSquare skill={skill} size={layout.pip} />
        </Animated.View>
      ))}
    </View>
  );
}
