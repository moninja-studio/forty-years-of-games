/**
 * وأنت تنتظر على الطاولة: المهمة الجاية تنط مكانها، ونقط تمشي منها للي بيفضى أول، وعلى مكتبه كم ثانية باقي.
 * رسم وبس: ما يسحب شي لحاله، وما ياخذ لمسات.
 */
import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import type { Skill } from '../engine/project';
import { feel } from './feel';
import { useFrameValue, type ProjectRunner } from './runner';
import { TaskSquare } from './TaskTile';
import { COLORS, FONTS, LINE, USE_NATIVE_DRIVER, hardShadow } from './theme';
import { secondsLeft } from './waiting';
import type { Rect } from './stage';

const BADGE = 32;
const DOT = 13;
const DOTS = 4;
/** نقطة تطلع من المهمة لين المكتب. */
const TRIP_MS = 1500;
/** لحظة قبل ما يطلع: وقفة أقصر من كذا ما تستاهل. */
const AFTER_MS = 260;

export function WaitHint({ runner, employeeId, skill, tile, desk }: {
  runner: ProjectRunner;
  employeeId: number;
  skill: Skill;
  tile: Rect;
  desk: Rect;
}) {
  const seconds = useFrameValue(runner, (r) => Math.ceil(secondsLeft(r.project.employees[employeeId], r.alpha)));
  const show = useRef(new Animated.Value(0)).current;
  const walk = useRef(new Animated.Value(0)).current;
  const hop = useRef(new Animated.Value(0)).current;
  const beat = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const enter = Animated.timing(show, { toValue: 1, duration: 160, delay: AFTER_MS, useNativeDriver: USE_NATIVE_DRIVER });
    const go = Animated.loop(Animated.timing(walk, { toValue: 1, duration: TRIP_MS, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER }));
    const jump = (toValue: number, easing: (n: number) => number) => Animated.timing(hop, { toValue, duration: 170, easing, useNativeDriver: USE_NATIVE_DRIVER });
    const jumps = Animated.loop(Animated.sequence([jump(1, Easing.out(Easing.quad)), jump(0, Easing.in(Easing.quad)), Animated.delay(420)]));
    enter.start();
    go.start();
    jumps.start();
    return () => {
      enter.stop();
      go.stop();
      jumps.stop();
      // فضى المكتب، وعشان كذا راح التلميح: نبضة في اليد
      if (!runner.project.over && runner.project.employees[employeeId].taskId === null) feel.deskFree();
    };
  }, [employeeId, hop, runner, show, walk]);
  // كل ثانية دقة
  useEffect(() => {
    beat.setValue(1.3);
    Animated.spring(beat, { toValue: 1, speed: 20, bounciness: 10, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [beat, seconds]);

  const from = { x: tile.x + tile.w / 2, y: tile.y + tile.h / 2 };
  const to = { x: desk.x + desk.w / 2, y: desk.y - 2 };
  return (
    <View testID="wait-hint" accessibilityLabel={`باقي ${seconds} ويفضى`} style={styles.layer}>
      <Animated.View style={[styles.layer, { opacity: show }]}>
      {Array.from({ length: DOTS }, (_, i) => {
        // نقط على مسافات ثابتة، وكلها تتقدم خطوة مع الحركة
        const [a, b] = [i / DOTS, (i + 1) / DOTS];
        const at = (k: number) => ({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k });
        return (
          <Animated.View
            key={i}
            style={[
              styles.dot,
              {
                opacity: i === 0 ? walk : i === DOTS - 1 ? walk.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) : 1,
                transform: [
                  { translateX: walk.interpolate({ inputRange: [0, 1], outputRange: [at(a).x, at(b).x] }) },
                  { translateY: walk.interpolate({ inputRange: [0, 1], outputRange: [at(a).y, at(b).y] }) },
                ],
              },
            ]}
          />
        );
      })}
      </Animated.View>
      {/* بدون تلاشي: هي مكان المهمة الأصلية، فما ترمش */}
      <Animated.View style={{ position: 'absolute', left: tile.x, top: tile.y, transform: [{ translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -9] }) }] }}>
        <TaskSquare skill={skill} size={tile.w} />
      </Animated.View>
      <Animated.View style={[styles.badge, { left: desk.x + desk.w - BADGE * 0.7, top: desk.y - BADGE * 0.4, opacity: show, transform: [{ scale: beat }] }]}>
        <Text testID="wait-seconds" style={styles.seconds}>
          {Math.max(1, seconds)}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  dot: { position: 'absolute', left: -DOT / 2, top: -DOT / 2, width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 2, borderColor: COLORS.card, backgroundColor: COLORS.ink },
  badge: { position: 'absolute', width: BADGE, height: BADGE, borderRadius: BADGE / 2, borderWidth: LINE, borderColor: COLORS.card, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.ink, boxShadow: hardShadow(2) },
  seconds: { fontFamily: FONTS.display, fontSize: 21, lineHeight: 28, color: COLORS.card },
});
