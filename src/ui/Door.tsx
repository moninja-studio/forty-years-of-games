/** باب المرشّحين: مكان الشبّاك في الدكّان لما يكون فيه مكتب فاضي. تسحب واحد لمكتب فاضي فيتوظف. */
import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View, type HostInstance } from 'react-native';
import { RUN } from '../data/balance';
import { salaryOf, type Candidate } from '../engine/run';
import { personLabel } from './Desk';
import { Stars } from './icons';
import { Avatar, Figure, Head } from './People';
import { DOOR_FRAME } from './stage';
import { COLORS, COVER_TONES, FONTS, LINE, USE_NATIVE_DRIVER } from './theme';
import { useFingerDrag } from './useFingerDrag';

export interface CandidateDrag {
  /** foot = وين توقف رجله داخل المستطيل (من فوق). */
  onGrab(candidate: Candidate, view: HostInstance | null, foot: number): void;
  onMove(dx: number, dy: number, x: number, y: number): void;
  onDrop(candidate: Candidate, x: number, y: number, moved: boolean): void;
}

const STAR = 12;

/** الباب القصير (320×568) ترتيبه غير. */
const isLow = (height: number) => height < 80;
/** ارتفاع سطر الراتب. */
const tagHeight = (height: number) => (isLow(height) ? 17 : 24);

/** المرشّح ينط على مهله، والثاني بعده: «أنا هنا، خذني». */
function useNudge(order: number, still: boolean): Animated.Value {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) {
      v.setValue(0);
      return;
    }
    const hop = (toValue: number, duration: number) => Animated.timing(v, { toValue, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER });
    const loop = Animated.loop(Animated.sequence([Animated.delay(700 + order * 420), hop(1, 130), hop(0, 150), hop(0.5, 90), hop(0, 110), Animated.delay(1500 - order * 420)]));
    loop.start();
    return () => loop.stop();
  }, [order, still, v]);
  return v;
}

function DraggableCandidate({ candidate, order, width, height, liftedId, drag, onView }: {
  candidate: Candidate;
  order: number;
  width: number;
  height: number;
  /** اللي تحت إصبعك الحين: مكانه في الباب فاضي (بالشفافية، عشان ما يضيع السحب)، والثاني يوقف مكانه. */
  liftedId: number | null;
  drag: CandidateDrag;
  onView(id: number, view: HostInstance | null): void;
}) {
  const ref = useRef<HostInstance>(null);
  const low = isLow(height);
  const tag = tagHeight(height);
  const room = height - tag;
  // الباب القصير (320×568): الوجه كبير والتخصص دائرة قدّامه، بدل ما يصغرون الاثنين فوق بعض
  const size = low ? 27 : Math.floor(Math.min(width - STAR - 8, (room - 5) / 1.54));
  const nudge = useNudge(order, liftedId !== null);
  const panHandlers = useFingerDrag({
    onGrab: () => drag.onGrab(candidate, ref.current, room),
    onMove: drag.onMove,
    onDrop: (x, y, moved) => drag.onDrop(candidate, x, y, moved),
  });
  const salary = salaryOf(candidate);
  const stars = Array.from({ length: candidate.stars }, (_, i) => <Stars key={i} stars={1} max={1} size={STAR} />);
  return (
    <View
      ref={ref}
      testID={`candidate-${candidate.id}`}
      accessibilityLabel={`${personLabel(candidate)}، النجوم ${candidate.stars}، الراتب ${salary} ألف في الشهر. اسحب لمكتب فاضي`}
      onLayout={() => onView(candidate.id, ref.current)}
      style={{ width, height, justifyContent: 'flex-end' }}
      {...panHandlers}
    >
      <Animated.View
        style={[
          low ? { height: room } : styles.person,
          { opacity: liftedId === candidate.id ? 0 : 1, transform: [{ translateY: nudge.interpolate({ inputRange: [0, 1], outputRange: [0, low ? -4 : -7] }) }] },
        ]}
      >
        {low ? (
          <>
            <View style={styles.face}>
              <Head name={candidate.name} size={38} writer={candidate.skill === 'story'} />
            </View>
            <View style={styles.badge}>
              <Avatar skill={candidate.skill} size={size} />
            </View>
            <View style={styles.starsRow}>{stars}</View>
          </>
        ) : (
          <>
            <View style={{ width: STAR }}>{stars}</View>
            <Figure name={candidate.name} skill={candidate.skill} size={size} />
          </>
        )}
      </Animated.View>
      <View style={[styles.tag, { height: tag }]}>
        <Text style={[styles.salary, !low && styles.salaryBig]} numberOfLines={1}>
          راتب {salary}
        </Text>
      </View>
    </View>
  );
}

export function CandidateDoor({ candidates, width, height, liftedId, drag, onView }: {
  candidates: readonly Candidate[];
  width: number;
  height: number;
  liftedId: number | null;
  drag: CandidateDrag;
  onView(id: number, view: HostInstance | null): void;
}) {
  const inner = { w: width - 2 * (LINE + DOOR_FRAME), h: height - 2 * LINE - DOOR_FRAME };
  const cell = Math.floor(inner.w / RUN.CANDIDATES);
  return (
    <View testID="door" style={[styles.door, { width, height }]}>
      <View style={[styles.out, { width: inner.w, height: inner.h, backgroundColor: COVER_TONES.adventure[0].sky }]}>
        {/* عتبة الباب: الرواتب مكتوبة عليها، وتبقى كاملة لو بقى واحد */}
        <View style={[styles.sill, { height: tagHeight(inner.h) }]} />
        {candidates.map((c, i) => (
          <DraggableCandidate key={`${c.id}-${c.name}`} candidate={c} order={i} width={cell} height={inner.h} liftedId={liftedId} drag={drag} onView={onView} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  door: {
    alignItems: 'center',
    paddingTop: DOOR_FRAME,
    borderRadius: 8,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.brand,
    overflow: 'hidden',
  },
  out: { flexDirection: 'row', justifyContent: 'space-evenly' },
  person: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 1 },
  face: { position: 'absolute', right: 0, bottom: 0 },
  badge: { position: 'absolute', left: 2, bottom: 2 },
  starsRow: { position: 'absolute', left: 2, top: 2, flexDirection: 'row' },
  sill: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: 2, borderTopColor: COLORS.ink, backgroundColor: COLORS.card },
  tag: { alignItems: 'center', justifyContent: 'center', paddingTop: 2 },
  salary: { fontFamily: FONTS.text, fontSize: 12, lineHeight: 15, color: COLORS.ink },
  salaryBig: { fontSize: 14, lineHeight: 20 },
});
