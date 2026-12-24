import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, useWindowDimensions, type HostInstance } from 'react-native';
import type { Skill } from '../engine/project';
import { checkSize, costAt, eraAt, eraOfYear, eraSkills, outlook, seatsOf, yearAt, type Cover, type GameSize, type Genre, type Run } from '../engine/run';
import { AwayDesk, Desk, EmptyDesk, workDeskHeight } from './Desk';
import { DragHint, type Point } from './DragHint';
import { feel } from './feel';
import { rectAt } from './finger';
import { Night } from './Night';
import { COVER_ASPECT, coverHeight, coverLabel, GameCover, gameForm } from './GameCover';
import { ShopTop } from './icons';
import { bigPipLayout, pipLayout, type PipLayout } from './pipLayout';
import { Pips } from './Pips';
import { Bag } from './Research';
import { AlertIcon, RiskTag } from './Risk';
import { CoverBurst, Sheen, WANTED, WantedTag } from './Shine';
import { Backdrop, CalendarPage } from './ShopParts';
import { BIG, SizeBag } from './SizeBag';
import { money } from './numbers';
import { calendarBox, deskGrid, DESKS_BOTTOM, gridHeight, HEAD_PEEK, inRows, stageLayout, type Rect } from './stage';
import { COLORS, FONTS, GENRE_NAME, LINE, MIN_TOUCH, MOTION, SHOP, USE_NATIVE_DRIVER, fixture, hardShadow } from './theme';
import { shortText } from './words';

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

/** كيس «كبيرة» جنب العنوان: مقاسه، وبعده عن زر الكتم. */
const BAG = { tight: MIN_TOUCH, wide: 54, gap: 4 };
/** سطر الحال تحت العنوان لحاله إذا الشاشة ضيقة: الكيس جنب العنوان ما يترك له مكان. */
const STATUS_H = 24;
const STATUS_BELOW = 380;
/** اليد الشفافة تعلّم السحب في أول كم لعبة بعد ما ينفتح الكيس. */
const BAG_LESSONS = 2;
const HINT_AFTER = 1400;

/** بطاقة سعر على حافة الرف: وش يروح لو فشلت الكبيرة. */
function LossTag({ cost, left }: { cost: number; left: number }) {
  return (
    <View testID="big-loss" style={[styles.loss, { left, bottom: left ? -14 : -5 }]}>
      <AlertIcon size={14} color={COLORS.card} mark={COLORS.ink} />
      <Text style={styles.lossText} numberOfLines={1}>
        لو فشلت {money(-cost)}
      </Text>
    </View>
  );
}

/** رف عرض واحد: غلاف النوع، وقدّامه مهامه مرصوصة. كله ينلمس. المقفل باهت وعليه لافتة. */
function CoverRow({ cover, bag, cost, last, inviting, wanted, year, hq, width, height, pulse, boxRef, onPick, onPlace }: {
  cover: Cover;
  /** مقاس الكيس إذا هو على هذا الرف (أو فوقه وقت السحب): اللعبة كبيرة. */
  bag: number | null;
  /** تكلفة الكبيرة. */
  cost: number;
  /** ليل الفرصة الأخيرة: الاسم فاتح. */
  last: boolean;
  /** الكيس بيد اللاعب: الرف ينتظره. */
  inviting: boolean;
  /** اللامع: الجمهور يبيه. */
  wanted: boolean;
  year: number;
  /** رقم المقر: لون الخشبة منه (fixture). */
  hq: number;
  width: number;
  height: number;
  pulse: Record<Skill, Animated.Value>;
  boxRef(view: HostInstance | null): void;
  onPick(pick: Pick): void;
  /** لمس الرف والكيس ينتظر: ينحط عليه بدل ما تبدأ. */
  onPlace: (() => void) | null;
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
  const big = bag !== null;
  const size: GameSize = big ? 'big' : 'normal';
  const tasks = big ? [...cover.tasks, ...cover.extra] : cover.tasks;
  /** المربعات الزيادة تطيح مع الكيس. */
  const drop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    drop.setValue(0);
    if (big) Animated.spring(drop, { toValue: 1, speed: 12, bounciness: 14, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [big, drop]);
  const layout = (big ? bigPipLayout : pipLayout)(tasks, width - coverW - SIDE * 2 - 14 - (bag ?? 0), coverHeight(coverW) - nameH);

  const body = (
    <View ref={boxRef} style={{ width, height, justifyContent: 'flex-end' }}>
      {inviting && !cover.locked && <View style={[styles.slot, big && styles.slotOn]} />}
      <View style={[styles.row, { opacity: cover.locked ? 0.35 : 1 }]}>
        <View ref={card}>
          {wanted && <CoverBurst width={coverW} height={coverHeight(coverW)} />}
          <GameCover genre={cover.genre} size={coverW} year={year} />
          {wanted && <Sheen width={coverW} height={coverHeight(coverW)} top={gameForm(year) === 'disc' ? Math.round(coverW * 0.1) : 0} />}
        </View>
        <View style={styles.beside}>
          {!compact && (
            <View style={styles.nameLine}>
              <Text style={[styles.genre, { fontSize: tall ? 26 : nameH * 0.76, lineHeight: nameH }, last && styles.onNight]}>{GENRE_NAME[cover.genre]}</Text>
              {big && <Text style={styles.big}>{BIG}</Text>}
              {wanted && <WantedTag />}
            </View>
          )}
          <Pips tasks={tasks} layout={layout} pulse={cover.locked ? undefined : pulse} boxRef={pips} added={big ? { from: cover.tasks.length, t: drop } : undefined} />
        </View>
      </View>
      <View style={[styles.plank, { height: plankH }, { backgroundColor: fixture(hq) }]}>
        {compact && <Text style={styles.plankText}>{GENRE_NAME[cover.genre]}</Text>}
        {compact && big && <Text style={styles.big}>{BIG}</Text>}
        {compact && wanted && !big && <WantedTag />}
      </View>
      {big && <LossTag cost={cost} left={compact ? 0 : bag + SIDE} />}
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
    if (onPlace) return onPlace();
    card.current?.measureInWindow((x, y, w, h) => {
      pips.current?.measureInWindow((px, py, pw, ph) => {
        feel.choose();
        onPick({ genre: cover.genre, size, card: { x, y, w, h }, pips: { x: px, y: py, w: pw, h: ph }, layout });
      });
    });
  };
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={wanted ? `${coverLabel(cover, size)}. ${WANTED}` : coverLabel(cover, size)} onPress={press} style={big && styles.front}>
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
  /** قبل 1991 كل الألعاب عادية وبدون تكلفة، والفرصة الأخيرة عادية. */
  const fits = checkSize(run, 'big');
  const sized = fits === 'ok' || fits === 'poor';
  const cost = costAt(year, 'big');
  /** الغلاف اللي عليه الكيس. */
  const [loaded, setLoaded] = useState<Genre | null>(null);
  /** الكيس بيد اللاعب: انسحب، أو انلمس وينتظر غلاف. over = الغلاف اللي تحت الإصبع. */
  const [hand, setHand] = useState<'drag' | 'tap' | null>(null);
  const [over, setOver] = useState<Genre | null>(null);
  const [poor, setPoor] = useState(false);
  const big = hand === 'drag' ? over : loaded;
  /** لعبته الأخيرة: ليل، والكلام على الجدار فاتح. */
  const last = run.chance === 'now';
  const look = outlook(run, {}, big ? 'big' : 'normal');
  const tight = screenH < 600;
  const { top, w: calendarW, h: calendarH } = calendarBox(screenH);
  const headerH = tight ? 40 : 52;
  const desksTop = screenH - DESKS_BOTTOM - gridHeight(grid, deskH);
  const inner = W - 2 * pad;
  const below = sized && W < STATUS_BELOW;
  const bag = tight ? BAG.tight : BAG.wide;
  const room = desksTop - peek - top - headerH - (below ? STATUS_H : 0) - (tight ? 10 : 34);
  const locked = run.covers.filter((c) => c.locked).length;
  // قفلين (من 2001): إذا ما فيه مكان لخمسة أرفف، المقفلين شريطين والمفتوحة تكبر
  const strips = locked > 1 && room / run.covers.length < STRIP_BELOW;
  const rowH = Math.floor(Math.min(strips ? (room - locked * (STRIP_H + STRIP_GAP)) / (run.covers.length - locked) : room / run.covers.length, coverHeight(COVER_MAX) + PLANK_H + HEADROOM));

  // ----- الكيس: مكانه جنب العنوان، أو واقف على رف اللعبة -----
  const root = useRef<HostInstance>(null);
  const rows = useRef<Partial<Record<Genre, HostInstance | null>>>({});
  const rects = useRef<{ genre: Genre; rect: Rect }[]>([]);
  const [spot, setSpot] = useState<Point | null>(null);
  const [hint, setHint] = useState<Point | null>(null);
  const home = { x: (width - W) / 2 + pad + MIN_TOUCH + BAG.gap, y: top + (headerH - bag) / 2 - 4 };
  const measureRow = (genre: Genre, then: (row: Rect) => void) =>
    root.current?.measureInWindow((x0, y0) => rows.current[genre]?.measureInWindow((x, y, w, h) => then({ x: x - x0, y: y - y0, w, h })));
  useEffect(() => {
    if (!loaded) return setSpot(null);
    // واقف على الخشبة، في طرف الرف البعيد عن الغلاف
    measureRow(loaded, (row) => setSpot({ x: row.x + SIDE - 4, y: row.y + row.h - (rowH < COMPACT_ROW ? COMPACT_PLANK_H : PLANK_H) - bag + 2 }));
  }, [loaded, rowH, width, height, bag]);
  const place = (genre: Genre) => {
    feel.bagOn();
    setHand(null);
    setLoaded(genre);
  };
  const teachBag = fits === 'ok' && !hand && !loaded && run.shelf.filter((g) => eraOfYear(g.year).big).length < BAG_LESSONS && run.shelf.every((g) => g.size !== 'big');
  const target = run.covers.find((c) => !c.locked)!.genre;
  useEffect(() => {
    if (!teachBag) return setHint(null);
    const t = setTimeout(() => measureRow(target, (row) => setHint({ x: row.x + row.w / 2, y: row.y + row.h / 2 })), HINT_AFTER);
    return () => clearTimeout(t);
  }, [teachBag, target, rowH, width]);

  const title = first ? 'اختر أول لعبة' : last ? 'اختر لعبتك الأخيرة' : hand ? 'حطه على لعبة' : loaded ? 'المسها وابدأ' : 'اختر اللعبة الجاية';
  const line = poor ? shortText(cost - run.cash) : run.shelf.length < TEACH_WANTED ? 'الجمهور يبي اللامع: يبيع مرة ونص' : big ? 'لو ضربت يرجع الكيس' : sized ? `لو فشلت ${money(-costAt(year, 'normal'))}` : 'المربعات مهامها، وفريقك تحت';
  const status = note && !poor ? (
    <Text testID="save-note" style={[styles.sub, styles.note, tight && styles.noteSmall, last && styles.onNight]} numberOfLines={1} adjustsFontSizeToFit>
      {note}
    </Text>
  ) : look.risk === 'none' || poor ? (
    <Text testID="choose-line" style={[styles.sub, poor && styles.note]} numberOfLines={1}>
      {line}
    </Text>
  ) : (
    // الخطر يمشي معك من الدكّان: تختار وأنت تدري وش لازم تبيع
    <View style={styles.risk}>
      <RiskTag look={look} testID="choose-risk" />
    </View>
  );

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
    <View ref={root} style={styles.root} testID="choose">
      <Backdrop hq={run.hq} year={year} floor={Math.round(DESKS_BOTTOM + deskH * 0.55)} dado={Math.round(deskH * 0.45 + HEAD_PEEK + 26)} />
      {last && <Night />}
      <ShopTop hq={run.hq} />
      <View style={[styles.column, { width: W, paddingHorizontal: pad, paddingTop: top }]}>
        <View style={[styles.header, { height: headerH }]}>
          <View style={styles.date}>
            <CalendarPage month={run.month} width={calendarW} height={calendarH} />
          </View>
          <View style={[styles.titles, sized && { paddingLeft: MIN_TOUCH + 2 * BAG.gap + bag }]}>
            <Text style={[styles.ask, sized && styles.askBeside, tight && styles.askSmall, last && styles.onNight]} numberOfLines={1}>
              {title}
            </Text>
            {!below && status}
          </View>
        </View>
        {below && <View style={styles.below}>{status}</View>}

        <Animated.View style={[styles.middle, { paddingBottom: peek, transform: [{ translateY: rise }] }]}>
          {run.covers.map((c) => strips && c.locked ? (
            <LockedStrip key={c.genre} cover={c} width={inner} />
          ) : (
            <CoverRow key={c.genre} cover={c} bag={big === c.genre ? bag : null} cost={cost} last={last} inviting={hand !== null} wanted={c.genre === run.wanted} year={year} hq={run.hq} width={inner} height={rowH} pulse={pulse}
              boxRef={(v) => {
                rows.current[c.genre] = v;
              }}
              onPick={onPick}
              onPlace={hand === 'tap' ? () => place(c.genre) : null}
            />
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
      {hint && <DragHint from={{ x: home.x + bag / 2, y: home.y + bag / 2 }} to={hint} w={bag} h={bag} ghost={<Bag price={cost} size={bag} />} />}
      {sized && (
        <SizeBag
          price={cost}
          size={bag}
          home={home}
          spot={spot}
          short={fits === 'poor'}
          armed={hand === 'tap'}
          onGrab={() => {
            if (fits === 'poor') return setPoor(true);
            feel.pick();
            rects.current = [];
            for (const c of run.covers) if (!c.locked) rows.current[c.genre]?.measureInWindow((x, y, w, h) => rects.current.push({ genre: c.genre, rect: { x, y, w, h } }));
          }}
          onMove={(x, y) => {
            setHand('drag');
            const i = rectAt(rects.current.map((r) => r.rect), x, y, 4);
            setOver(i === null ? null : rects.current[i].genre);
          }}
          onDrop={(x, y, moved) => {
            const i = moved ? rectAt(rects.current.map((r) => r.rect), x, y, 4) : null;
            setOver(null);
            if (i !== null) return place(rects.current[i].genre);
            // لمسة على الكيس: وهو في مكانه ينتظر غلاف، وهو على لعبة يرجع. والسحبة المقطوعة (hand = drag) مو لمسة: يرجع
            setHand(!moved && !loaded && hand === null ? 'tap' : null);
            if (loaded) feel.bagBack();
            setLoaded(null);
          }}
          onHome={() => setLoaded(null)}
        />
      )}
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
  onNight: { color: COLORS.card },
  below: { height: STATUS_H, justifyContent: 'center' },
  askBeside: { fontSize: 22, lineHeight: 28 },
  front: { zIndex: 1 },
  // الرف ينتظر الكيس: خانة متقطعة، وتمتلي لما يصير فوقها
  slot: { ...StyleSheet.absoluteFill, top: 2, borderRadius: 10, borderWidth: 2, borderStyle: 'dashed', borderColor: COLORS.inkSoft },
  slotOn: { borderStyle: 'solid', borderColor: COLORS.ink, backgroundColor: SHOP.tileDark },
  big: { paddingHorizontal: 7, borderRadius: 7, overflow: 'hidden', backgroundColor: COLORS.ink, fontFamily: FONTS.text, fontSize: 14, lineHeight: 19, color: COLORS.card },
  loss: {
    position: 'absolute',
    height: 26,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: COLORS.card,
    backgroundColor: COLORS.ink,
  },
  lossText: { fontFamily: FONTS.text, fontSize: 15, lineHeight: 22, color: COLORS.card },
  strip: { height: STRIP_H, marginVertical: STRIP_GAP / 2, justifyContent: 'center', paddingHorizontal: SIDE, borderRadius: 6, borderWidth: 2, borderStyle: 'dashed', borderColor: COLORS.inkSoft, backgroundColor: SHOP.tile },
  stripText: { fontFamily: FONTS.text, fontSize: 14, lineHeight: 20, color: COLORS.inkSoft },
});
