import { useRef } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions, type HostInstance } from 'react-native';
import { yearOf, type Cover, type Genre, type Run } from '../engine/run';
import { AwayDesk, Desk } from './Desk';
import { feel } from './feel';
import { coverLabel, GenreCard } from './GameCover';
import { ShopAwning } from './icons';
import { Ring } from './Ring';
import { deskWidth, DESK_GAP, stageLayout, type Rect } from './stage';
import { AWNING_H, COLORS, FONTS, LINE } from './theme';

/** الغلاف اللي انلمس: من مكانه يطلع لفوق، ومن مربعاته تنكب المهام. */
export interface Pick {
  genre: Genre;
  card: Rect;
  pips: Rect;
}

interface Props {
  run: Run;
  onPick(pick: Pick): void;
}

const CARD_GAP = 10;

/** غلاف مفتوح ينلمس، أو مقفل ما يسوي شي. */
function CoverButton({ cover, width, onPick }: { cover: Cover; width: number; onPick(pick: Pick): void }) {
  const card = useRef<HostInstance>(null);
  const pips = useRef<HostInstance>(null);
  const testID = `cover-${cover.genre}`;
  if (cover.locked) {
    return (
      <View testID={testID} accessibilityLabel={coverLabel(cover)} aria-disabled>
        <GenreCard cover={cover} width={width} />
      </View>
    );
  }
  const press = () => {
    card.current?.measureInWindow((x, y, w, h) => {
      pips.current?.measureInWindow((px, py, pw, ph) => {
        feel.match();
        onPick({ genre: cover.genre, card: { x, y, w, h }, pips: { x: px, y: py, w: pw, h: ph } });
      });
    });
  };
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={coverLabel(cover)} onPress={press}>
      {({ pressed }) => (
        <View ref={card} style={pressed && styles.pressed}>
          <GenreCard cover={cover} width={width} pipsRef={pips} />
        </View>
      )}
    </Pressable>
  );
}

/**
 * وضع الاختيار: نفس شاشة الصناعة قبل ما يبدأ الوقت. الأغلفة مكان المهام، وفريقك تحت
 * على نفس مكاتبه، فتقارن ألوان الغلاف بألوانهم.
 */
export function ChooseScreen({ run, onPick }: Props) {
  const { width, height } = useWindowDimensions();
  const { W, pad, ringSize, boxSize } = stageLayout(width, height);
  const deskW = deskWidth(W, pad, run.team.length);
  const n = run.covers.length;
  const cardW = Math.min(124, Math.floor((W - 2 * pad - (n - 1) * CARD_GAP) / n));

  return (
    <View style={styles.root} testID="choose">
      <ShopAwning />
      <View style={[styles.column, { width: W, paddingHorizontal: pad }]}>
        <View style={styles.top}>
          <View style={{ width: ringSize, height: ringSize, alignItems: 'center', justifyContent: 'center' }}>
            <View style={StyleSheet.absoluteFill}>
              <Ring size={ringSize} stroke={Math.max(9, ringSize * 0.055)} fraction={1} color={COLORS.track} track={COLORS.track} />
            </View>
            {/* مكان الشريط فاضي: هنا يطلع الغلاف اللي تختاره */}
            <View style={[styles.slot, { width: boxSize, height: boxSize, borderRadius: boxSize * 0.07 }]}>
              <Text testID="year" style={[styles.year, { fontSize: boxSize * 0.36, lineHeight: boxSize * 0.48 }]}>
                {yearOf(run.index)}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.middle}>
          <Text style={styles.ask}>{run.index === 0 ? 'اختر أول لعبة' : 'اختر اللعبة الجاية'}</Text>
          <View style={[styles.covers, { gap: CARD_GAP }]}>
            {run.covers.map((c) => (
              <CoverButton key={c.genre} cover={c} width={cardW} onPick={onPick} />
            ))}
          </View>
        </View>

        <View style={styles.desks}>
          {run.team.map((m) =>
            m.training ? <AwayDesk key={m.id} person={m} width={deskW} /> : <Desk key={m.id} runner={null} employee={m} width={deskW} />,
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', backgroundColor: COLORS.bg, overflow: 'hidden' },
  column: { flex: 1, paddingTop: AWNING_H + 6, paddingBottom: 18 },
  top: { alignItems: 'center', justifyContent: 'center', paddingVertical: 6 },
  slot: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: LINE,
    borderStyle: 'dashed',
    borderColor: COLORS.inkSoft,
  },
  year: { fontFamily: FONTS.display, color: COLORS.ink },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 6 },
  ask: { fontFamily: FONTS.text, fontSize: 17, lineHeight: 26, color: COLORS.inkSoft },
  covers: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ translateY: 3 }] },
  desks: { flexDirection: 'row', justifyContent: 'space-between', gap: DESK_GAP },
});
