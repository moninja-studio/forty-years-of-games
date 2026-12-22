import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View, type HostInstance } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { ERAS } from '../data/balance';
import { eraOf, eraSkills, eraStart, RUN_PROJECTS, yearOf, type ShelfGame } from '../engine/run';
import { feel } from './feel';
import { COVER_ASPECT, coverHeight, gameLabel, GameCover, gameForm } from './GameCover';
import { coverSpec } from './coverSpec';
import { GenreIcon } from './icons';
import { averageText } from './numbers';
import type { Rect } from './stage';
import { TaskSquare } from './TaskTile';
import { COLORS, COVER_TONES, FONTS, LINE, MOTION, SHOP, SKILL_NAME, USE_NATIVE_DRIVER, hardShadow } from './theme';

const GAP = 7;
const POST = 9;
const BEAM = 9;
/** الفراغ فوق الغلاف: الأغلفة الكبيرة ختمها أكبر، ولازم ما يغطي درجات الصف اللي فوقه. */
const headroom = (cover: number) => (cover >= 100 ? 18 : 10);
const PLANK_H = 22;
const COVER_MAX = 132;
/** أصغر غلاف نرسمه. ما نوصله على جوال واقف. */
const MIN_COVER = 24;

/** تحت هذا (رصيف 320) الختم يغطي رسمة الغلاف كلها، فالضربة تنعرف من درجتها الحبر بس. */
const STAMP_MIN = 48;

/** صف كعوب العصور اللي قبله (كل العصور في صف واحد)، وسطر العصر الجاي. */
const SPINE_H = 42;
const SPINE_PLANK = 7;
const COMING_H = 28;
/** أصغر غلاف ينقرا اسمه: تحته النهاية ترجع لكعوب بدل ما ترسم كل الألعاب كاملة. */
const READABLE = 54;

export interface ShelfLayout {
  /** أول لعبة تنرسم غلافها كامل، وكم مكان بعدها. اللي قبلها كعوب. */
  first: number;
  count: number;
  cols: number;
  rows: number;
  cover: number;
  /** تحت الرف: وش يجيب العصر الجاي («صوت 1993»)، عشان تعرف من بدري وتجهز له. */
  coming: boolean;
  height: number;
}

/** أغلفة كاملة: كم غلاف في الصف (من cols)، اللي يطلع الأغلفة أكبر في المساحة المتاحة. */
function fitCovers(width: number, maxHeight: number, count: number, options: readonly number[]) {
  const inner = width - 2 * (POST + LINE);
  let best: { cols: number; rows: number; cover: number; height: number } | null = null;
  for (const cols of options) {
    const rows = Math.ceil(count / cols);
    const rowH = (maxHeight - BEAM - LINE) / rows;
    const fit = (room: number) => Math.floor(Math.min(COVER_MAX, inner / cols - GAP, (rowH - PLANK_H - room) / COVER_ASPECT));
    // الجوال بالعرض: ما فيه مكان للرف، فالغلاف يصير سالب والأيقونات تطلّع أخطاء في الكونسول
    const cover = Math.max(MIN_COVER, fit(headroom(fit(headroom(0)))));
    if (!best || cover > best.cover) best = { cols, rows, cover, height: BEAM + LINE + rows * (coverHeight(cover) + headroom(cover) + PLANK_H) };
  }
  return best!;
}

/**
 * الرف بالعصور: عصر المشروع index أغلفة كاملة (4 أماكن، صف أو صفين حسب الجوال)، واللي قبله صف كعوب رفيع فوقه،
 * والعصر الجاي سطر تحته. all = في النهاية: كل الألعاب أغلفة كاملة إذا أسماءها تنقرا.
 */
export function shelfLayout(width: number, maxHeight: number, index: number, all = false): ShelfLayout {
  if (all) {
    const full = fitCovers(width, maxHeight, RUN_PROJECTS, [4]);
    if (full.cover >= READABLE) return { ...full, first: 0, count: RUN_PROJECTS, coming: false };
  }
  const era = eraOf(index);
  const first = eraStart(era);
  const coming = !all && first + era.projects < RUN_PROJECTS;
  const extra = (first > 0 ? SPINE_H + SPINE_PLANK : 0) + (coming ? COMING_H : 0);
  const full = fitCovers(width, maxHeight - extra, era.projects, [4, 2]);
  return { ...full, first, count: era.projects, coming, height: full.height + extra };
}

/** الرصيف بعد الإفلاس: كل الألعاب، وما فيه أماكن فاضية. */
export const sidewalkLayout = (width: number, maxHeight: number, count: number) => fitCovers(width, maxHeight, Math.max(count, 2), [6, 4, 2]);

/** ختم «ضربة!» على زاوية الغلاف: نفس مكانه في التقييم وعلى الرف. ما يغطي الرسمة ولا الاسم ولا الخانات. */
export function HitStamp({ cover }: { cover: number }) {
  const font = Math.max(13, cover * 0.2);
  return (
    <View style={[styles.stamp, { borderRadius: font * 0.42, paddingHorizontal: font * 0.42 }]}>
      <Text style={[styles.stampText, { fontSize: font, lineHeight: font * 1.42 }]}>ضربة!</Text>
    </View>
  );
}

/** مكان الختم: نصه برا الزاوية العليا اليسار. */
export const stampSpot = (cover: number) => ({ position: 'absolute' as const, top: -cover * 0.09, left: -cover * 0.12 });

/** غلاف على الرف. آخر واحد يطير من التقييم بقوس ويستقر في مكانه. cheer = يحتفل (النهاية). */
function ShelfItem({ game, size, flyFrom, onLand, cheer }: { game: ShelfGame; size: number; flyFrom?: Rect | null; onLand(): void; cheer?: Animated.Value }) {
  const ref = useRef<HostInstance>(null);
  const t = useRef(new Animated.Value(flyFrom ? 0 : 1)).current;
  const squash = useRef(new Animated.Value(0)).current;
  const [from, setFrom] = useState<{ dx: number; dy: number; scale: number } | null>(null);
  const measure = useCallback(() => {
    if (!flyFrom || from) return;
    ref.current?.measureInWindow((x, y, w, h) => {
      // التكبير من القاعدة، فنطابق القاعدتين
      setFrom({ dx: flyFrom.x + flyFrom.w / 2 - (x + w / 2), dy: flyFrom.y + flyFrom.h - (y + h), scale: flyFrom.w / w });
    });
  }, [flyFrom, from]);
  const landed = useRef(onLand);
  landed.current = onLand;
  useEffect(() => {
    if (!from) return;
    const fly = Animated.timing(t, { toValue: 1, duration: MOTION.shelve, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER });
    fly.start(({ finished }) => {
      if (!finished) return;
      feel.shelve();
      landed.current();
      squash.setValue(1);
      Animated.spring(squash, { toValue: 0, speed: 22, bounciness: 16, useNativeDriver: USE_NATIVE_DRIVER }).start();
    });
    return () => fly.stop();
  }, [from, t, squash]);

  const moving = flyFrom && from;
  // X بهدوء وY يتسارع آخر شي: يطلع شوي وبعدها ينزل على الرف
  return (
    <View ref={ref} onLayout={measure} style={{ width: size, height: coverHeight(size) }}>
      <Animated.View
        style={{
          transformOrigin: 'bottom',
          opacity: flyFrom && !from ? 0 : 1,
          transform: [
            ...(moving
              ? [
                  { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [from.dx, 0], easing: Easing.inOut(Easing.quad) }) },
                  { translateY: t.interpolate({ inputRange: [0, 0.25, 1], outputRange: [from.dy, from.dy - 26, 0], easing: Easing.in(Easing.quad) }) },
                  { rotate: t.interpolate({ inputRange: [0, 0.4, 1], outputRange: ['0deg', from.dx > 0 ? '-9deg' : '9deg', '0deg'] }) },
                  { scale: t.interpolate({ inputRange: [0, 0.25, 1], outputRange: [from.scale, from.scale * 1.06, 1], easing: Easing.inOut(Easing.quad) }) },
                ]
              : []),
            { scaleY: squash.interpolate({ inputRange: [0, 1], outputRange: [1, 0.9] }) },
            { translateY: cheer ? cheer.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -9, 0] }) : 0 },
          ],
        }}
      >
        <GameCover genre={game.genre} name={game.name} year={game.year} size={size} />
        {game.hit && size >= STAMP_MIN && (
          <View style={stampSpot(size)}>
            <HitStamp cover={size} />
          </View>
        )}
      </Animated.View>
    </View>
  );
}

interface ShelfProps {
  games: readonly ShelfGame[];
  width: number;
  layout: ShelfLayout;
  /** رقم المقر: رف الدكّان مدهون أخضر، ورف المحل خشب. */
  hq: number;
  /** من وين يطير آخر غلاف (مكانه في التقييم). بدونه الرف ثابت. */
  flyFrom?: Rect | null;
  /** في النهاية: الأغلفة تنط وحدة ورا الثانية. */
  cheer?: readonly Animated.Value[];
}

/** كعب لعبة من عصر فات: لون غلافها وأيقونة نوعها، وتحته درجتها (حبر = ضربة). */
function Spine({ game, width, cheer }: { game: ShelfGame; width: number; cheer?: Animated.Value }) {
  const tone = COVER_TONES[game.genre][coverSpec(game.genre, game.name, game.year).tone];
  return (
    <Animated.View style={[styles.spine, { width, backgroundColor: tone.ground, transform: [{ translateY: cheer ? cheer.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -7, 0] }) : 0 }] }]}>
      <View style={styles.spineIcon}>
        <GenreIcon genre={game.genre} size={17} color={COLORS.card} hole={tone.ground} />
      </View>
      <View style={[styles.spineScore, game.hit && styles.priceHit]}>
        <Text style={[styles.spineText, game.hit && styles.priceTextHit]}>{averageText(game.average)}</Text>
      </View>
    </Animated.View>
  );
}

/** العصر الجاي تحت الرف: سنته، والتخصص اللي يدخل معه. */
function Coming({ index, paint }: { index: number; paint: object | false }) {
  return (
    <View testID="coming" style={[styles.coming, paint]}>
      <Text style={styles.comingText}>{yearOf(index)}</Text>
      {newSkills(index).map((s) => (
        <View key={s} testID={`needs-${s}`} style={styles.comingItem}>
          <TaskSquare skill={s} size={18} />
          <Text style={styles.comingText}>{SKILL_NAME[s].task}</Text>
        </View>
      ))}
    </View>
  );
}

/** أول لعبة في عصر تخصصه جديد: على مكانها الفاضي «♪ صوت». */
const newSkills = (index: number) => {
  const era = eraOf(index);
  const before = index > 0 ? eraOf(index - 1) : era;
  return era === before ? [] : eraSkills(era).filter((s) => !eraSkills(before).includes(s));
};

/** مكان لعبة ما انصنعت: خط متقطع بشكل اللعبة في عصرها (كارتردج، أو فلوبي بزاويته المقصوصة). */
function EmptySlot({ index, cover }: { index: number; cover: number }) {
  const w = Math.round(cover * 0.92);
  const h = Math.round(coverHeight(cover) * 0.95);
  const skills = newSkills(index);
  const floppy = gameForm(yearOf(index)) === 'floppy';
  const cut = w * 0.17;
  const r = 5;
  const outline = floppy ? `M2 ${h}V${2 + r}q0 ${-r} ${r} ${-r}H${w - 2 - cut}L${w - 2} ${2 + cut}V${h}` : `M2 ${h}V${2 + r}q0 ${-r} ${r} ${-r}H${w - 2 - r}q${r} 0 ${r} ${r}V${h}`;
  return (
    <View style={{ width: w, height: h, alignItems: 'center', justifyContent: 'center', paddingTop: skills.length ? h * 0.1 : 0 }}>
      <Svg width={w} height={h} style={styles.outline} pointerEvents="none">
        <Path d={outline} stroke={COLORS.inkSoft} strokeWidth={2} strokeDasharray="6 5" fill="none" />
        {floppy && <Path d={`M${w * 0.28} 3v${h * 0.13}h${w * 0.42}v${-h * 0.13}`} stroke={COLORS.inkSoft} strokeWidth={2} strokeDasharray="4 4" fill="none" />}
      </Svg>
      {skills.map((s) => (
        <View key={s} testID={`needs-${s}`} style={styles.needs}>
          <TaskSquare skill={s} size={Math.round(cover * 0.46)} />
          <Text style={styles.needsText}>{SKILL_NAME[s].task}</Text>
        </View>
      ))}
    </View>
  );
}

/** لحظة استقرار الغلاف: الخشبة تنزل تحته وترجع، وبعدها تطلع درجته. */
function useLanding(count: number, flying: boolean) {
  /** درجة اللعبة الجديدة تطلع بعد ما تستقر. */
  const tag = useRef(new Animated.Value(flying ? 0 : 1)).current;
  const dip = useRef(new Animated.Value(0)).current;
  const land = useCallback(() => {
    Animated.spring(tag, { toValue: 1, speed: 16, bounciness: 14, useNativeDriver: USE_NATIVE_DRIVER }).start();
    dip.setValue(4);
    Animated.spring(dip, { toValue: 0, speed: 20, bounciness: 14, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [tag, dip]);
  // لو القياس ما وصل لأي سبب، الدرجة تطلع على أي حال
  useEffect(() => {
    if (!flying) return;
    const timer = setTimeout(() => tag.setValue(1), MOTION.shelve + 1200);
    return () => clearTimeout(timer);
  }, [flying, tag]);
  return { tag, dip, land, last: count - 1 };
}

/** بطاقة الدرجة على حافة الرف: بيضاء، أو حبر إذا ضربة. */
function ScoreTag({ game, pop }: { game: ShelfGame; pop?: Animated.Value }) {
  return (
    <Animated.View style={[styles.price, game.hit && styles.priceHit, pop && { opacity: pop.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }), transform: [{ scale: pop }] }]}>
      <Text style={[styles.priceText, game.hit && styles.priceTextHit]}>{averageText(game.average)}</Text>
    </Animated.View>
  );
}

/**
 * رف الدكّان: خزانة خضراء على الجدار (خشب في المحل). عصرك مكان لكل لعبة وسنتها على الخشبة، تمتلي لعبة لعبة،
 * والعصور اللي قبله كعوب فوقها. للفخر بس: ما له أثر في الأرقام.
 */
export function Shelf({ games, width, layout, hq, flyFrom, cheer }: ShelfProps) {
  const { first, count, cols, rows, cover, coming } = layout;
  const { tag, dip, land, last } = useLanding(games.length, !!flyFrom);
  const slotW = (width - 2 * (POST + LINE)) / cols;
  const roomy = slotW >= 120;
  const paint = hq > 0 && styles.wood;
  const spineGap = 3;
  // الكعوب بعرض ثابت لين عصرين، فما تتمدد لما يكون فوق 4 بس
  const spineW = Math.floor((width - 2 * (POST + LINE)) / Math.max(first, 8)) - spineGap;
  return (
    <View testID="shelf" style={[styles.cabinet, { width, height: layout.height }]}>
      <View style={[styles.beam, paint]} />
      {first > 0 && (
        <View style={[styles.inner, paint]}>
          <View style={[styles.spines, { gap: spineGap }]}>
            {games.slice(0, first).map((game, i) => (
              <View key={i} testID={`shelf-${i}`} accessibilityLabel={gameLabel(game)}>
                <Spine game={game} width={spineW} cheer={cheer?.[i]} />
              </View>
            ))}
          </View>
          <View style={[styles.spinePlank, paint]} />
        </View>
      )}
      {Array.from({ length: rows }, (_, r) => {
        const slots = Array.from({ length: cols }, (_, c) => first + r * cols + c);
        const landingRow = slots.includes(last);
        return (
          // الصف اللي يستقبل الغلاف الطاير فوق الباقي
          <View key={r} style={{ zIndex: landingRow ? 2 : 1 }}>
            <View style={[styles.inner, paint]}>
              <View style={[styles.row, { height: coverHeight(cover) + headroom(cover) }]}>
                {slots.map((i) => {
                  const game = games[i];
                  return (
                    <View key={i} style={[styles.slot, { width: slotW, zIndex: i === last ? 1 : 0 }]}>
                      {game ? (
                        <View testID={`shelf-${i}`} accessibilityLabel={gameLabel(game)}>
                          <ShelfItem game={game} size={cover} flyFrom={i === last ? flyFrom : null} onLand={land} cheer={cheer?.[i]} />
                        </View>
                      ) : (
                        i < first + count && <EmptySlot index={i} cover={cover} />
                      )}
                    </View>
                  );
                })}
              </View>
            </View>
            <Animated.View style={[styles.plank, paint, { transform: [{ translateY: landingRow ? dip : 0 }] }]}>
              {slots.map((i) => (
                <View key={i} style={[styles.under, { width: slotW }]}>
                  {i < first + count && (!games[i] || roomy) && <Text style={styles.year}>{yearOf(i)}</Text>}
                  {games[i] && <ScoreTag game={games[i]} pop={i === last ? tag : undefined} />}
                </View>
              ))}
            </Animated.View>
          </View>
        );
      })}
      {coming && <Coming index={first + count} paint={paint} />}
    </View>
  );
}

/** بعد الإفلاس: نفس الألعاب مصفوفة على الرصيف قدّام الدكّان المقفول، مايلة، بدون رف. */
export function Sidewalk({ games, width, layout, flyFrom }: { games: readonly ShelfGame[]; width: number; layout: { cols: number; cover: number }; flyFrom?: Rect | null }) {
  const { cols, cover } = layout;
  const { tag, land, last } = useLanding(games.length, !!flyFrom);
  const rows = Math.ceil(games.length / cols);
  return (
    <View testID="shelf" style={{ width, gap: 6 }}>
      {Array.from({ length: rows }, (_, r) => (
        <View key={r} style={[styles.walkRow, { zIndex: last >= r * cols && last < (r + 1) * cols ? 1 : 0 }]}>
          {games.slice(r * cols, (r + 1) * cols).map((game, c) => {
            const i = r * cols + c;
            return (
              <View key={i} style={{ alignItems: 'center', zIndex: i === last ? 1 : 0 }}>
                <View testID={`shelf-${i}`} accessibilityLabel={gameLabel(game)} style={{ transform: [{ rotate: `${[-5, 4, -3, 6][i % 4]}deg` }] }}>
                  <ShelfItem game={game} size={cover} flyFrom={i === last ? flyFrom : null} onLand={land} />
                </View>
                <View style={styles.walkTag}>
                  <ScoreTag game={game} pop={i === last ? tag : undefined} />
                </View>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  cabinet: {
    borderRadius: 8,
    boxShadow: hardShadow(5, SHOP.shade),
    zIndex: 1,
  },
  beam: {
    height: BEAM + LINE,
    borderWidth: LINE,
    borderBottomWidth: 0,
    borderColor: COLORS.ink,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    backgroundColor: COLORS.brand,
  },
  inner: {
    paddingHorizontal: POST,
    borderLeftWidth: LINE,
    borderRightWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.brand,
    zIndex: 1,
  },
  wood: { backgroundColor: SHOP.wood },
  row: { flexDirection: 'row', alignItems: 'flex-end', backgroundColor: SHOP.shelfBack, boxShadow: 'inset 0px 6px 0px rgba(20, 48, 42, 0.18)' },
  slot: { alignItems: 'center', justifyContent: 'flex-end' },
  spines: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'flex-start', height: SPINE_H, paddingHorizontal: 1, backgroundColor: SHOP.shelfBack, boxShadow: 'inset 0px 6px 0px rgba(20, 48, 42, 0.18)' },
  spinePlank: { height: SPINE_PLANK, borderTopWidth: LINE, borderColor: COLORS.ink, backgroundColor: COLORS.brand },
  spine: { height: SPINE_H - 5, alignItems: 'center', justifyContent: 'space-between', borderWidth: 2, borderBottomWidth: 0, borderColor: COLORS.ink, borderTopLeftRadius: 3, borderTopRightRadius: 3, overflow: 'hidden' },
  spineIcon: { flex: 1, justifyContent: 'center' },
  spineScore: { alignSelf: 'stretch', alignItems: 'center', backgroundColor: COLORS.card },
  spineText: { fontFamily: FONTS.text, fontSize: 12, lineHeight: 15, color: COLORS.ink },
  coming: { height: COMING_H, marginHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderWidth: LINE, borderTopWidth: 0, borderColor: COLORS.ink, borderBottomLeftRadius: 9, borderBottomRightRadius: 9, backgroundColor: COLORS.brand },
  comingItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  comingText: { fontFamily: FONTS.text, fontSize: 13, lineHeight: 18, color: COLORS.onBrand },
  outline: { position: 'absolute', opacity: 0.55, bottom: 0 },
  needs: { alignItems: 'center', gap: 2 },
  needsText: { fontFamily: FONTS.text, fontSize: 13, lineHeight: 16, color: COLORS.ink },
  plank: {
    height: PLANK_H,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 3,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.brand,
  },
  under: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  year: { fontFamily: FONTS.text, fontSize: 13, lineHeight: 17, color: COLORS.onBrand },
  price: {
    minWidth: 34,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderRadius: 5,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
  },
  priceHit: { backgroundColor: COLORS.ink },
  priceText: { fontFamily: FONTS.display, fontSize: 15, lineHeight: 20, color: COLORS.ink },
  priceTextHit: { color: COLORS.card },
  stamp: {
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.brand,
    transform: [{ rotate: '-12deg' }],
    boxShadow: hardShadow(2),
  },
  stampText: { fontFamily: FONTS.display, color: COLORS.onBrand },
  walkRow: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  walkTag: { marginTop: -2 },
});
