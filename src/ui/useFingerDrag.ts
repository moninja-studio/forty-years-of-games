import { useRef } from 'react';
import { PanResponder, type GestureResponderHandlers } from 'react-native';
import { fingerMoved, startFinger, trackFinger, type Finger } from './finger';
import { holdTouch } from './holdTouch';

export interface FingerDrag {
  onGrab(): void;
  /** dx,dy = الإزاحة من نقطة البداية. x,y = مكان الإصبع في النافذة. */
  onMove(dx: number, dy: number, x: number, y: number): void;
  /** x,y = مكان الإصبع في النافذة. moved = هل تحرك فعلاً (وإلا لمسة، أو انقطع السحب). */
  onDrop(x: number, y: number, moved: boolean): void;
}

/**
 * سحب شي بالإصبع اللي مسكه بس (finger.ts): إصبع ثاني على الشاشة ما يحرّكه.
 * تستخدمه المهام في الصناعة، والموظفين في الدكّان.
 */
export function useFingerDrag(handlers: FingerDrag): GestureResponderHandlers {
  const latest = useRef(handlers);
  latest.current = handlers;
  const finger = useRef<Finger | null>(null);

  return useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: (e) => {
        holdTouch(e.nativeEvent.target);
        finger.current = startFinger(e.nativeEvent);
        latest.current.onGrab();
      },
      onPanResponderMove: (e) => {
        const f = finger.current;
        if (!f) return;
        trackFinger(f, e.nativeEvent);
        latest.current.onMove(f.x - f.startX, f.y - f.startY, f.x, f.y);
      },
      onPanResponderRelease: (e) => {
        const f = finger.current;
        finger.current = null;
        if (!f) return;
        trackFinger(f, e.nativeEvent);
        latest.current.onDrop(f.x, f.y, fingerMoved(f));
      },
      onPanResponderTerminate: () => {
        finger.current = null;
        latest.current.onDrop(0, 0, false);
      },
    }).panHandlers,
  ).current;
}
