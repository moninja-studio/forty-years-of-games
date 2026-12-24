import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, useWindowDimensions, type HostInstance } from 'react-native';
import type { Skill } from '../engine/project';
import { checkSize, costAt, eraAt, eraSkills, outlook, seatsOf, yearAt, type Cover, type GameSize, type Genre, type Run } from '../engine/run';
import { AwayDesk, Desk, EmptyDesk, workDeskHeight } from './Desk';
import { feel } from './feel';
import { COVER_ASPECT, coverHeight, coverLabel, GameCover, gameForm } from './GameCover';
import { ShopTop } from './icons';
import { pipLayout, type PipLayout } from './pipLayout';
import { Pips } from './Pips';
import { RiskTag } from './Risk';
import { CoverBurst, Sheen, WANTED, WantedTag } from './Shine';
import { Backdrop, CalendarPage } from './ShopParts';
import { money } from './numbers';
import { calendarBox, deskGrid, DESKS_BOTTOM, gridHeight, HEAD_PEEK, inRows, stageLayout, type Rect } from './stage';
import { AWNING_H, COLORS, FONTS, GENRE_NAME, LINE, MIN_TOUCH, MOTION, SHOP, USE_NATIVE_DRIVER, fixture, hardShadow } from './theme';

/** الغلاف اللي انلمس: من مكانه يطلع لفوق، ومن قطعه تنكب المهام. */
export interface Pick {
  genre: Genre;
  size: GameSize;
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
  /** خبر عن الحفظ يطلع مرة وحدة، مكان السطر الصغير تحت العنوان. */
  note?: string | null;
  onPick(pick: Pick): void;
}

const PLANK_H = 12;
/** 4 أغلفة على جوال قصير (1993): الاسم ينزل على الخشبة، عشان القطع تبقى كبيرة وتنعد بالعين. */
const COMPACT_ROW = 90;
const COMPACT_PLANK_H = 23;
const HEADROOM = 7;
const SIDE = 10;
const COVER_MAX = 112;
/** نفس حد الأرفف (Shelf): الجوال بالعرض ما يترك للصف مكان، والمقاس السالب يرمي أخطاء. */
const COVER_MIN = 24;
/** المقفل شريط رفيع إذا الأرفف كلها كاملة ما تترك للواحد هذا الارتفاع: المكان للي يقدر يختاره. */
const STRIP_BELOW = 88;
const STRIP_H = 26;
const STRIP_GAP = 4;

/** سطر «الجمهور يبي اللامع» في أول كم اختيار. */
const TEACH_WANTED = 2;

const SIZE_GAP = 6;
const SIZE_NAME: Record<GameSize, string> = { normal: 'عادية', big: 'كبيرة' };

/** حجم اللعبة: زرين وتكلفة كل واحد (تنخصم لو فشلت). شكل مؤقت لين الفنان: الخطة كيس ينسحب على الغلاف. */
function SizeSwitch({ run, size, onSize }: { run: Run; size: GameSize; onSize(size: GameSize): void }) {
  return (
    <View style={styles.sizes}>
      {(['normal', 'big'] as const).map((s) => {
        const on = s === size;
        const open = checkSize(run, s) === 'ok';
        const cost = run.chance === 'now' ? (s === 'big' ? 'مقفلة' : 'بدون تكلفة') : money(costAt(yearAt(run.month), s));
        return (
          <Pressable
            key={s}
            testID={`size-${s}`}
            accessibilityRole="button"
            accessibilityLabel={`لعبة ${SIZE_NAME[s]}، تكلفتها ${cost} لو فشلت`}
            aria-selected={on}
            aria-disabled={!open}
            disabled={!open}
            onPress={() => {
              feel.tap();
              onSize(s);
            }}
            style={[styles.size, on && styles.sizeOn, !open && styles.sizeShut]}
          >
            <Text style={[styles.sizeText, on && styles.sizeTextOn]} numberOfLines={1}>
              {SIZE_NAME[s]}: {cost}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** رف عرض واحد: غلاف النوع، وقدّامه مهامه مرصوصة. كله ينلمس. المقفل باهت وعليه لافتة. */
function CoverRow({ cover, size, wanted, year, hq, width, height, pulse, onPick }: {
  cover: Cover;
  size: GameSize;
  /** اللامع: الجمهور يبيه. */
  wanted: boolean;
  year: number;
  /** رقم المقر: لون الخشبة منه (fixture). */
  hq: number;
  width: number;
  height: number;
  pulse: Record<Skill, Animated.Value>;
  onPick(pick: Pick): void;
}) {
  const card = useRef<HostInstance>(null);
  const pips = useRef<HostInstance>(null);
  const testID = `cover-${cover.genre}`;
  const compact = height < COMPACT_ROW;
  const plankH = compact ? COMPACT_PLANK_H : PLANK_H;
  const roomH = height - plankH - HEADROOM;
  const coverW = Math.max(COVER_MIN, Math.floor(Math.min(COVER_MAX, roomH / COVER_ASPECT)));
  const tall = height >= 128;
  const nameH = compact ? 0 : tall ? 36 : Math.min(28, height * 0.27);
  const tasks = size === 'big' ? [...cover.tasks, ...cover.extra] : cover.tasks;
  const layout = pipLayout(tasks, width - coverW - SIDE * 2 - 14, coverHeight(coverW) - nameH);

  const body = (
    <View style={{ width, height, justifyContent: 'flex-end' }}>
      <View style={[styles.row, { opacity: cover.locked ? 0.35 : 1 }]}>
        <View ref={card}>
          {wanted && <CoverBurst width={coverW} height={coverHeight(coverW)} />}
          <GameCover genre={cover.genre} size={coverW} year={year} />
          {wanted && <Sheen width={coverW} height={coverHeight(coverW)} top={gameForm(year) === 'disc' ? Math.round(coverW * 0.1) : 0} />}
        </View>
        <View style={styles.beside}>
          {!compact && (
            <View style={styles.nameLine}>
              <Text style={[styles.genre, { fontSize: tall ? 26 : nameH * 0.76, lineHeight: nameH }]}>{GENRE_NAME[cover.genre]}</Text>
              {wanted && <WantedTag />}
            </View>
          )}
          <Pips tasks={tasks} layout={layout} pulse={cover.locked ? undefined : pulse} boxRef={pips} />
        </View>
      </View>
      <View style={[styles.plank, { height: plankH }, { backgroundColor: fixture(hq) }]}>
        {compact && <Text style={styles.plankText}>{GENRE_NAME[cover.genre]}</Text>}
        {compact && wanted && <WantedTag />}
      </View>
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
        feel.choose();
        onPick({ genre: cover.genre, size, card: { x, y, w, h }, pips: { x: px, y: py, w: pw, h: ph }, layout });
      });
    });
  };
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={wanted ? `${coverLabel(cover, size)}. ${WANTED}` : coverLabel(cover, size)} onPress={press}>
      {({ pressed }) => <View style={pressed && styles.pressed}>{body}</View>}
    </Pressable>
  );
}

/** مقفل في شاشة قصيرة: سطر واحد، وما ينلمس. */
function LockedStrip({ cover, width }: { cover: Cover; width: number }) {
  return (
    <View testID={`cover-${cover.genre}`} accessibilityLabel={coverLabel(cover)} aria-disabled style={[styles.strip, { width }]}>
      <Text style={styles.stripText} numberOfLines={1}>
        {GENRE_NAME[cover.genre]}: توّك سويتها
      </Text>
    </View>
  );
}

/**
 * وضع الاختيار: أرفف عرض، على كل واحد غلاف نوع وقدّامه مهامه، وفريقك تحت على نفس مكاتبه.
 * القطع ودوائر الموظفين من نفس اللون ينبضون مع بعض: «الأزرق هذا لذولي».
 */
export function ChooseScreen({ run, screenH, desksFrom, note, onPick }: Props) {
  const { width, height } = useWindowDimensions();
  const { W, pad } = stageLayout(width, height);
  const seats = seatsOf(run);
  const grid = deskGrid(W, pad, seats.length, screenH);
  const { width: deskW, compact, peek } = grid;
  const deskH = workDeskHeight(deskW, compact);
  const first = run.shelf.length === 0;
  const year = yearAt(run.month);
  const [size, setSize] = useState<GameSize>('normal');
  /** قبل 1991 كل الألعاب عادية وبدون تكلفة. */
  const sized = checkSize(run, 'big') !== 'early';
  const look = outlook(run, {}, size);
  const tight = screenH < 600;
  const { top, w: calendarW, h: calendarH } = calendarBox(screenH);
  const headerH = tight ? 40 : 52;
  const desksTop = screenH - DESKS_BOTTOM - gridHeight(grid, deskH);
  const inner = W - 2 * pad;
  const room = desksTop - peek - top - headerH - (sized ? MIN_TOUCH + SIZE_GAP : 0) - (tight ? 10 : 34);
  const locked = run.covers.filter((c) => c.locked).length;
  // قفلين (من 2001): إذا ما فيه مكان لخمسة أرفف، المقفلين شريطين والمفتوحة تكبر
  const strips = locked > 1 && room / run.covers.length < STRIP_BELOW;
  const rowH = Math.floor(Math.min(strips ? (room - locked * (STRIP_H + STRIP_GAP)) / (run.covers.length - locked) : room / run.covers.length, coverHeight(COVER_MAX) + PLANK_H + HEADROOM));

  // ----- اللون ينبض على الأغلفة وعند موظفينه بنفس اللحظة. أول لعبة: يتكرر لين تختار -----
  const pulse = useRef<Record<Skill, Animated.Value>>({ code: new Animated.Value(1), art: new Animated.Value(1), sound: new Animated.Value(1), story: new Animated.Value(1) }).current;
  useEffect(() => {
    const beat = (skill: Skill) =>
      Animated.sequence([
        Animated.timing(pulse[skill], { toValue: 1.13, duration: 170, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.spring(pulse[skill], { toValue: 1, speed: 16, bounciness: 10, useNativeDriver: USE_NATIVE_DRIVER }),
      ]);
    const lesson = Animated.sequence([
      Animated.delay(550),
      ...eraSkills(eraAt(run.month)).flatMap((skill) => [beat(skill), Animated.delay(120)]),
      Animated.delay(780),
    ]);
    const anim = first ? Animated.loop(lesson) : lesson;
    anim.start();
    return () => anim.stop();
  }, [first, pulse, run]);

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
      <Backdrop hq={run.hq} year={year} floor={Math.round(DESKS_BOTTOM + deskH * 0.55)} dado={Math.round(deskH * 0.45 + HEAD_PEEK + 26)} />
      <ShopTop hq={run.hq} />
      <View style={[styles.column, { width: W, paddingHorizontal: pad, paddingTop: top }]}>
        <View style={[styles.header, { height: headerH }]}>
          <View style={styles.date}>
            <CalendarPage month={run.month} width={calendarW} height={calendarH} />
          </View>
          <View style={styles.titles}>
            <Text style={[styles.ask, tight && styles.askSmall]}>{first ? 'اختر أول لعبة' : run.chance === 'now' ? 'اختر لعبتك الأخيرة' : 'اختر اللعبة الجاية'}</Text>
            {note ? (
              <Text testID="save-note" style={[styles.sub, styles.note, tight && styles.noteSmall]} numberOfLines={1} adjustsFontSizeToFit>
                {note}
              </Text>
            ) : look.risk === 'none' ? (
              <Text style={styles.sub} numberOfLines={1}>
                {run.shelf.length < TEACH_WANTED ? 'الجمهور يبي اللامع: يبيع مرة ونص' : sized ? 'التكلفة تروح لو فشلت، وترجع لو ضربت' : 'المربعات مهامها، وفريقك تحت'}
              </Text>
            ) : (
              // الخطر يمشي معك من الدكّان: تختار وأنت تدري وش لازم تبيع
              <View style={styles.risk}>
                <RiskTag look={look} testID="choose-risk" />
              </View>
            )}
          </View>
        </View>

        {sized && <SizeSwitch run={run} size={size} onSize={setSize} />}

        <Animated.View style={[styles.middle, { paddingBottom: peek, transform: [{ translateY: rise }] }]}>
          {run.covers.map((c) => strips && c.locked ? (
            <LockedStrip key={c.genre} cover={c} width={inner} />
          ) : (
            <CoverRow key={c.genre} cover={c} size={size} wanted={c.genre === run.wanted} year={year} hq={run.hq} width={inner} height={rowH} pulse={pulse} onPick={onPick} />
          ))}
        </Animated.View>

        <Animated.View style={{ gap: grid.rowGap + peek, transform: [{ translateY: desksShift }] }}>
          {inRows(grid, seats).map((row, r) => (
            <View key={r} style={[styles.desks, { gap: grid.gap }]}>
              {row.map(({ item: m, desk }) =>
                !m ? (
                  <EmptyDesk key={`empty-${desk}`} desk={desk} width={deskW} compact={compact} />
                ) : m.where !== 'here' ? (
                  <AwayDesk key={m.id} person={m} where={m.where} width={deskW} compact={compact} />
                ) : (
                  <Desk key={m.id} runner={null} employee={m} width={deskW} compact={compact} pop={pulse[m.skill]} />
                ),
              )}
            </View>
          ))}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', backgroundColor: COLORS.bg, overflow: 'hidden' },
  column: { flex: 1, paddingBottom: DESKS_BOTTOM },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  // فوق سطرها: نفس مكان التقويم في كل الشاشات
  date: { alignSelf: 'flex-start' },
  titles: { flex: 1 },
  ask: { fontFamily: FONTS.display, fontSize: 25, lineHeight: 31, color: COLORS.ink },
  askSmall: { fontSize: 20, lineHeight: 24 },
  sub: { fontFamily: FONTS.text, fontSize: 14, lineHeight: 19, color: COLORS.inkSoft },
  note: { color: COLORS.ink },
  noteSmall: { fontSize: 13 },
  risk: { flexDirection: 'row' },
  middle: { flex: 1, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 14, paddingHorizontal: SIDE },
  beside: { flex: 1, alignItems: 'flex-start' },
  genre: { fontFamily: FONTS.display, color: COLORS.ink },
  plank: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: SIDE,
    borderRadius: 4,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.brand,
    boxShadow: hardShadow(3, SHOP.shade),
  },
  // الخط يطلع فوق نص سطره: ننزّله شوي عشان ما يلزق في حافة الرف
  plankText: { fontFamily: FONTS.text, fontSize: 14, lineHeight: 22, marginVertical: -3, top: 1.5, color: COLORS.onBrand },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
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
  desks: { flexDirection: 'row', justifyContent: 'center' },
  sizes: { flexDirection: 'row', gap: 8, height: MIN_TOUCH, marginTop: SIZE_GAP },
  size: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 8, borderWidth: LINE, borderColor: COLORS.ink, backgroundColor: COLORS.card },
  sizeOn: { backgroundColor: COLORS.ink },
  sizeShut: { opacity: 0.4 },
  sizeText: { fontFamily: FONTS.text, fontSize: 15, lineHeight: 21, color: COLORS.ink },
  sizeTextOn: { color: COLORS.card },
  strip: { height: STRIP_H, marginVertical: STRIP_GAP / 2, justifyContent: 'center', paddingHorizontal: SIDE, borderRadius: 6, borderWidth: 2, borderStyle: 'dashed', borderColor: COLORS.inkSoft, backgroundColor: SHOP.tile },
  stripText: { fontFamily: FONTS.text, fontSize: 14, lineHeight: 20, color: COLORS.inkSoft },
});
