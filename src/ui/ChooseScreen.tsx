import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, useWindowDimensions, type HostInstance } from 'react-native';
import type { Skill } from '../engine/project';
import { projectsLeft, yearOf, type Cover, type Genre, type Run } from '../engine/run';
import { AwayDesk, Desk, DESK_H, HEAD_PEEK } from './Desk';
import { feel } from './feel';
import { COVER_ASPECT, coverHeight, coverLabel, GameCover } from './GameCover';
import { ShopAwning } from './icons';
import { pipLayout, Pips, type PipLayout } from './Pips';
import { Backdrop, YearPage } from './ShopParts';
import { deskWidth, DESK_GAP, DESKS_BOTTOM, stageLayout, type Rect } from './stage';
import { AWNING_H, COLORS, FONTS, GENRE_NAME, LINE, MOTION, SHOP, USE_NATIVE_DRIVER, hardShadow } from './theme';

/** الغلاف اللي انلمس: من مكانه يطلع لفوق، ومن قطعه تنكب المهام. */
export interface Pick {
  genre: Genre;
  card: Rect;
  pips: Rect;
  layout: PipLayout;
}

interface Props {
  run: Run;
  /** ارتفاع الشاشة الفعلي (بدون هوامش النوتش). */
  screenH: number;
  /** وين كانت حافة المكاتب في الدكّان: منها تنزل لمكانها هنا. نفس الناس على نفس المكاتب. */
  desksFrom: number | null;
  onPick(pick: Pick): void;
}

const PLANK_H = 12;
const HEADROOM = 7;
const SIDE = 10;
const COVER_MAX = 112;

/** رف عرض واحد: غلاف النوع، وقدّامه مهامه مرصوصة. كله ينلمس. المقفل باهت وعليه لافتة. */
function CoverRow({ cover, width, height, pulse, onPick }: {
  cover: Cover;
  width: number;
  height: number;
  pulse: Record<Skill, Animated.Value>;
  onPick(pick: Pick): void;
}) {
  const card = useRef<HostInstance>(null);
  const pips = useRef<HostInstance>(null);
  const testID = `cover-${cover.genre}`;
  const roomH = height - PLANK_H - HEADROOM;
  const coverW = Math.floor(Math.min(COVER_MAX, roomH / COVER_ASPECT));
  const tall = height >= 128;
  const nameH = tall ? 36 : Math.min(28, height * 0.27);
  const layout = pipLayout(cover.tasks, width - coverW - SIDE * 2 - 14, coverHeight(coverW) - nameH);

  const body = (
    <View style={{ width, height, justifyContent: 'flex-end' }}>
      <View style={[styles.row, { opacity: cover.locked ? 0.35 : 1 }]}>
        <View ref={card}>
          <GameCover genre={cover.genre} size={coverW} />
        </View>
        <View style={styles.beside}>
          <Text style={[styles.genre, { fontSize: tall ? 26 : nameH * 0.76, lineHeight: nameH }]}>{GENRE_NAME[cover.genre]}</Text>
          <Pips tasks={cover.tasks} layout={layout} pulse={cover.locked ? undefined : pulse} boxRef={pips} />
        </View>
      </View>
      <View style={styles.plank} />
      {cover.locked && (
        <View style={styles.lockWrap}>
          <View style={styles.lock}>
            <Text style={styles.lockText}>توّك سويتها</Text>
          </View>
        </View>
      )}
    </View>
  );

  if (cover.locked) {
    return (
      <View testID={testID} accessibilityLabel={coverLabel(cover)} aria-disabled>
        {body}
      </View>
    );
  }
  const press = () => {
    card.current?.measureInWindow((x, y, w, h) => {
      pips.current?.measureInWindow((px, py, pw, ph) => {
        feel.match();
        onPick({ genre: cover.genre, card: { x, y, w, h }, pips: { x: px, y: py, w: pw, h: ph }, layout });
      });
    });
  };
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={coverLabel(cover)} onPress={press}>
      {({ pressed }) => <View style={pressed && styles.pressed}>{body}</View>}
    </Pressable>
  );
}

/**
 * وضع الاختيار: أرفف عرض، على كل واحد غلاف نوع وقدّامه مهامه، وفريقك تحت على نفس مكاتبه.
 * القطع ودوائر الموظفين من نفس اللون ينبضون مع بعض: «الأزرق هذا لذولي».
 */
export function ChooseScreen({ run, screenH, desksFrom, onPick }: Props) {
  const { width, height } = useWindowDimensions();
  const { W, pad } = stageLayout(width, height);
  const deskW = deskWidth(W, pad, run.team.length);
  const first = run.index === 0;
  const tight = screenH < 600;
  const headerH = tight ? 38 : 50;
  const top = AWNING_H + (tight ? 6 : 14);
  const desksTop = screenH - DESKS_BOTTOM - DESK_H;
  const inner = W - 2 * pad;
  const room = desksTop - HEAD_PEEK - top - headerH - (tight ? 10 : 34);
  const rowH = Math.floor(Math.min(room / run.covers.length, coverHeight(COVER_MAX) + PLANK_H + HEADROOM));

  // ----- اللون ينبض على الأغلفة وعند موظفينه بنفس اللحظة. أول لعبة: يتكرر لين تختار -----
  const pulse = useRef<Record<Skill, Animated.Value>>({ code: new Animated.Value(1), art: new Animated.Value(1) }).current;
  useEffect(() => {
    const beat = (skill: Skill) =>
      Animated.sequence([
        Animated.timing(pulse[skill], { toValue: 1.13, duration: 170, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.spring(pulse[skill], { toValue: 1, speed: 16, bounciness: 10, useNativeDriver: USE_NATIVE_DRIVER }),
      ]);
    const lesson = Animated.sequence([Animated.delay(550), beat('code'), Animated.delay(120), beat('art'), Animated.delay(900)]);
    const anim = first ? Animated.loop(lesson) : lesson;
    anim.start();
    return () => anim.stop();
  }, [first, pulse]);

  // ----- المكاتب تنزل من مكانها في الدكّان -----
  const slide = useRef(new Animated.Value(desksFrom === null ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(slide, { toValue: 1, duration: MOTION.settleDesks, easing: Easing.inOut(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [slide]);
  const desksShift = slide.interpolate({ inputRange: [0, 1], outputRange: [desksFrom === null ? 0 : desksFrom - desksTop, 0] });
  // الأرفف تطلع من تحت شوي، وتنلمس من أول لحظة
  const rise = slide.interpolate({ inputRange: [0, 1], outputRange: [14, 0] });

  return (
    <View style={styles.root} testID="choose">
      <Backdrop floor={Math.round(DESKS_BOTTOM + DESK_H * 0.55)} dado={Math.round(DESK_H * 0.45 + HEAD_PEEK + 26)} />
      <ShopAwning />
      <View style={[styles.column, { width: W, paddingHorizontal: pad, paddingTop: top }]}>
        <View style={[styles.header, { height: headerH }]}>
          <YearPage testID="year" year={yearOf(run.index)} height={headerH} />
          <View style={styles.titles}>
            <Text style={[styles.ask, tight && styles.askSmall]}>{first ? 'اختر أول لعبة' : projectsLeft(run) === 0 ? 'اختر آخر لعبة' : 'اختر اللعبة الجاية'}</Text>
            <Text style={styles.sub} numberOfLines={1}>
              المربعات مهامها، وفريقك تحت
            </Text>
          </View>
        </View>

        <Animated.View style={[styles.middle, { transform: [{ translateY: rise }] }]}>
          {run.covers.map((c) => (
            <CoverRow key={c.genre} cover={c} width={inner} height={rowH} pulse={pulse} onPick={onPick} />
          ))}
        </Animated.View>

        <Animated.View style={[styles.desks, { transform: [{ translateY: desksShift }] }]}>
          {run.team.map((m) =>
            m.training ? (
              <AwayDesk key={m.id} person={m} width={deskW} />
            ) : (
              <Desk key={m.id} runner={null} employee={m} width={deskW} pop={pulse[m.skill]} />
            ),
          )}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', backgroundColor: COLORS.bg, overflow: 'hidden' },
  column: { flex: 1, paddingBottom: DESKS_BOTTOM },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titles: { flex: 1 },
  ask: { fontFamily: FONTS.display, fontSize: 25, lineHeight: 31, color: COLORS.ink },
  askSmall: { fontSize: 20, lineHeight: 24 },
  sub: { fontFamily: FONTS.text, fontSize: 14, lineHeight: 19, color: COLORS.inkSoft },
  middle: { flex: 1, justifyContent: 'center', paddingBottom: HEAD_PEEK },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 14, paddingHorizontal: SIDE },
  beside: { flex: 1, alignItems: 'flex-start' },
  genre: { fontFamily: FONTS.display, color: COLORS.ink },
  plank: {
    height: PLANK_H,
    borderRadius: 4,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.brand,
    boxShadow: hardShadow(3, SHOP.shade),
  },
  pressed: { transform: [{ translateY: 3 }] },
  lockWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' },
  lock: {
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    transform: [{ rotate: '-5deg' }],
  },
  lockText: { fontFamily: FONTS.text, fontSize: 15, lineHeight: 22, color: COLORS.ink },
  desks: { flexDirection: 'row', justifyContent: 'space-between', gap: DESK_GAP },
});
