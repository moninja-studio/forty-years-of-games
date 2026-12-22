/** باب المرشّحين: مكان الشبّاك في الدكّان لما يكون فيه مكتب فاضي. تسحب واحد لمكتب فاضي فيتوظف. */
import { useRef } from 'react';
import { StyleSheet, Text, View, type HostInstance } from 'react-native';
import { RUN } from '../data/balance';
import { salaryOf, type Candidate } from '../engine/run';
import { personLabel } from './Desk';
import { Stars } from './icons';
import { Figure } from './People';
import { DOOR_FRAME } from './stage';
import { COLORS, COVER_TONES, FONTS, LINE } from './theme';
import { useFingerDrag } from './useFingerDrag';

export interface CandidateDrag {
  /** foot = وين توقف رجله داخل المستطيل (من فوق). */
  onGrab(candidate: Candidate, view: HostInstance | null, foot: number): void;
  onMove(dx: number, dy: number, x: number, y: number): void;
  onDrop(candidate: Candidate, x: number, y: number, moved: boolean): void;
}

const STAR = 12;

function DraggableCandidate({ candidate, width, height, lifted, drag }: {
  candidate: Candidate;
  width: number;
  height: number;
  /** تحت إصبعك الحين: مكانه في الباب فاضي (بالشفافية، عشان ما يضيع السحب). */
  lifted: boolean;
  drag: CandidateDrag;
}) {
  const ref = useRef<HostInstance>(null);
  const tag = height < 80 ? 17 : 24;
  const size = Math.floor(Math.min(width - STAR - 6, (height - tag - 3) / 1.54));
  const panHandlers = useFingerDrag({
    onGrab: () => drag.onGrab(candidate, ref.current, height - tag),
    onMove: drag.onMove,
    onDrop: (x, y, moved) => drag.onDrop(candidate, x, y, moved),
  });
  const salary = salaryOf(candidate);
  return (
    <View
      ref={ref}
      testID={`candidate-${candidate.id}`}
      accessibilityLabel={`${personLabel(candidate)}، النجوم ${candidate.stars}، الراتب ${salary} كل لعبة. اسحب لمكتب فاضي`}
      style={{ width, height, justifyContent: 'flex-end' }}
      {...panHandlers}
    >
      <View style={[styles.person, { opacity: lifted ? 0 : 1 }]}>
        <View style={{ width: STAR }}>
          {Array.from({ length: candidate.stars }, (_, i) => (
            <Stars key={i} stars={1} max={1} size={STAR} />
          ))}
        </View>
        <Figure name={candidate.name} skill={candidate.skill} size={size} />
      </View>
      <View style={[styles.tag, { height: tag }]}>
        <Text style={[styles.salary, tag > 20 && styles.salaryBig]} numberOfLines={1}>
          راتب {salary}
        </Text>
      </View>
    </View>
  );
}

export function CandidateDoor({ candidates, width, height, liftedId, drag }: {
  candidates: readonly Candidate[];
  width: number;
  height: number;
  liftedId: number | null;
  drag: CandidateDrag;
}) {
  const inner = { w: width - 2 * (LINE + DOOR_FRAME), h: height - 2 * LINE - DOOR_FRAME };
  const cell = Math.floor(inner.w / RUN.CANDIDATES);
  return (
    <View testID="door" style={[styles.door, { width, height }]}>
      <View style={[styles.out, { width: inner.w, height: inner.h, backgroundColor: COVER_TONES.adventure[0].sky }]}>
        {candidates.map((c) => (
          <DraggableCandidate key={`${c.id}-${c.name}`} candidate={c} width={cell} height={inner.h} lifted={liftedId === c.id} drag={drag} />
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
  tag: { alignItems: 'center', justifyContent: 'center', borderTopWidth: 2, borderTopColor: COLORS.ink, backgroundColor: COLORS.card },
  salary: { fontFamily: FONTS.text, fontSize: 12, lineHeight: 15, color: COLORS.ink },
  salaryBig: { fontSize: 14, lineHeight: 20 },
});
