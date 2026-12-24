import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View, type HostInstance } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { ERAS, type Era } from '../data/balance';
import { eraAt, eraSkills, yearAt, type ShelfGame } from '../engine/run';
import { ConsoleSlot, ConsoleTag, type ConsoleSlotView } from './Console';
import { feel } from './feel';
import { COVER_ASPECT, coverHeight, gameLabel, GameCover, gameForm, type GameForm } from './GameCover';
import { coverSpec } from './coverSpec';
import { GenreIcon } from './icons';
import { averageText, signed } from './numbers';
import type { Rect } from './stage';
import { TaskSquare } from './TaskTile';
import { COLORS, COVER_TONES, FONTS, LINE, MOTION, SHOP, SKILL_NAME, USE_NATIVE_DRIVER, fixture, hardShadow } from './theme';
import { walkGap } from './walkGap';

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

/** كم خانة على الرف. في الدكّان: آخر 3 ألعاب، والرابعة (أقصى اليسار) جهازك. وفي النهاية أحسن 4. والباقي كعوب، بالكثير كذا في الصف. */
const COVERS = 4;
const SHOP_COVERS = COVERS - 1;
const SPINES = 12;

/** صف الكعوب، وسطر العصر الجاي. */
const SPINE_H = 42;
const SPINE_PLANK = 7;
const COMING_H = 28;
/** «2001 قصة» جنب الكعوب تحتاج هذا العرض، وإلا تنزل تحت الرف. */
const COMING_W = 100;
const SPINE_GAP = 3;
/** عرض الكعب: ما يتمدد إذا الألعاب قليلة، وتحت الأدنى الدرجة ما تنقرا. */
const SPINE_MAX = 28;
/** «+6»: ألعاب أقدم ما لها مكان. */
const MORE_W = 26;

export interface ShelfLayout {
  /** أرقام الألعاب على الرف: أغلفة كاملة، وكعوب صف صف، وكم لعبة أقدم ما بانت. */
  covers: readonly number[];
  spines: readonly (readonly number[])[];
  more: number;
  cols: number;
  rows: number;
  cover: number;
  /** العصر الجاي («1993 صوت»)، عشان تعرف من بدري وتجهز له: سطر تحت الرف، أو جنب الكعوب في الفراغ بدون ما ياخذ من الأغلفة. */
  coming: { era: Era; from: Era; at: 'below' | 'beside' } | null;
  /** عرض الكعب. */
  spine: number;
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

/** صفوف الكعوب ومقاسها، وفوقها الأغلفة تاخذ اللي يبقى. */
function build(width: number, maxHeight: number, covers: number[], old: number[], rows: number, next: { era: Era; from: Era } | null): ShelfLayout {
  const inner = width - 2 * (POST + LINE) - 4;
  const room = rows * SPINES;
  const more = Math.max(0, old.length - room);
  const shown = old.slice(more);
  const spines = Array.from({ length: Math.ceil(shown.length / SPINES) }, (_, r) => shown.slice(r * SPINES, (r + 1) * SPINES));
  const spine = Math.min(SPINE_MAX, Math.floor((inner - (more ? MORE_W : 0)) / Math.max(8, Math.min(SPINES, shown.length))) - SPINE_GAP);
  const free = inner - shown.length * (spine + SPINE_GAP) - (more ? MORE_W : 0);
  const at = shown.length > 0 && free >= COMING_W ? 'beside' : 'below';
  const extra = spines.length * (SPINE_H + SPINE_PLANK) + (next && at === 'below' ? COMING_H : 0);
  const full = fitCovers(width, maxHeight - extra, COVERS, [4, 2]);
  return { ...full, covers, spines, more, coming: next && { ...next, at }, spine, height: full.height + extra };
}

/**
 * رف الدكّان: آخر 3 ألعاب أغلفة كاملة، والخانة الرابعة لجهازك (صف أو صفين حسب الجوال)، واللي قبلها صف كعوب فوقها، والأقدم «+6». والعصر الجاي سطر.
 * month = التاريخ.
 */
export function shelfLayout(width: number, maxHeight: number, games: readonly ShelfGame[], month: number): ShelfLayout {
  const all = games.map((_, i) => i);
  const from = eraAt(month);
  const era = ERAS[ERAS.indexOf(from) + 1];
  return build(width, maxHeight, all.slice(-SHOP_COVERS), all.slice(0, -SHOP_COVERS), 1, era ? { era, from } : null);
}

/** رف النهاية: أحسن 4 ألعاب أغلفة، والباقي كله كعوب في صفوف. */
export function finalLayout(width: number, maxHeight: number, games: readonly ShelfGame[]): ShelfLayout {
  const best = games
    .map((_, i) => i)
    .sort((a, b) => games[b].average - games[a].average || games[b].sales - games[a].sales)
    .slice(0, COVERS)
    .sort((a, b) => a - b);
  const rest = games.map((_, i) => i).filter((i) => !best.includes(i));
  return build(width, maxHeight, best, rest, Math.ceil(rest.length / SPINES), null);
}

/** الرصيف بعد الإفلاس: كل الألعاب، وما فيه أماكن فاضية. */
export const sidewalkLayout = (width: number, maxHeight: number, count: number) => fitCovers(width, maxHeight, Math.max(count, 2), [8, 6, 4, 2]);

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
  /** رقم المقر: لون الرف منه (fixture). */
  hq: number;
  /** من وين يطير آخر غلاف (مكانه في التقييم). بدونه الرف ثابت. */
  flyFrom?: Rect | null;
  /** في النهاية: الأغلفة تنط وحدة ورا الثانية. */
  cheer?: readonly Animated.Value[];
  /** جهازك في الخانة الأخيرة (الدكّان وشاشة «كمّل»). بدونه: الرف كله ألعاب. */
  console?: ConsoleSlotView;
}

/** راس الكعب حبر، وتحته لون الغلاف: هذا اللي يقول أي عصر. والقرص علبة طويلة ورفيعة، فكعبها أطول. */
const SPINE_CAP: Record<GameForm, number> = { cartridge: 7, floppy: 8, disc: 4 };
const SPINE_TALL: Record<GameForm, number> = { cartridge: 37, floppy: 37, disc: 40 };

/** كعب لعبة من عصر فات: راسه بشكل عصرها، ولون غلافها وأيقونة نوعها، وتحته درجتها (حبر = ضربة). */
export function Spine({ game, width: w, cheer }: { game: ShelfGame; width: number; cheer?: Animated.Value }) {
  const tone = COVER_TONES[game.genre][coverSpec(game.genre, game.name, game.year).tone];
  const form = gameForm(game.year);
  const h = SPINE_TALL[form];
  const cap = SPINE_CAP[form];
  const icon = Math.min(17, w - 4);
  const r = form === 'disc' ? 1.5 : 5;
  return (
    <Animated.View style={[styles.spine, { width: w, height: h, transform: [{ translateY: cheer ? cheer.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -7, 0] }) : 0 }] }]}>
      <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
        {/* كارتردج: كتوف مدوّرة ومحززات. فلوبي: زاوية مقصوصة وغطا معدن. قرص: علبة بشريطين */}
        <Path d={form === 'floppy' ? `M0 ${h}V2q0-2 2-2H${w - 7}L${w} 7V${h}z` : `M0 ${h}V${r}q0-${r} ${r}-${r}H${w - r}q${r} 0 ${r} ${r}V${h}z`} fill={COLORS.ink} />
        <Path d={`M2 ${cap}H${w - 2}V${h - 15}H2z`} fill={tone.ground} />
        {form === 'cartridge' && <Path d={`M${w / 2 - 5} 2v3.4M${w / 2} 2v3.4M${w / 2 + 5} 2v3.4`} stroke={COLORS.track} strokeWidth={2} strokeLinecap="round" />}
        {form === 'floppy' && <Path d={`M${w * 0.26} 0h${w * 0.4}v5.6h-${w * 0.4}z`} fill={COLORS.track} />}
        {form === 'disc' && <Path d={`M2 ${cap}H${w - 2}v3H2z`} fill={COLORS.card} />}
      </Svg>
      <View style={[styles.spineIcon, { paddingTop: cap + (form === 'disc' ? 3 : 0) }]}>
        <GenreIcon genre={game.genre} size={icon} color={COLORS.card} hole={tone.ground} />
      </View>
      <View style={[styles.spineScore, game.hit && styles.priceHit]}>
        <Text style={[styles.spineText, w < 24 && styles.spineTextNarrow, game.hit && styles.priceTextHit]}>{averageText(game.average)}</Text>
      </View>
    </Animated.View>
  );
}

/** العصر الجاي: سنته، والتخصص اللي يدخل معه. تحت الرف، أو في فراغ صف الكعوب. */
function Coming({ coming: { era, from, at }, paint }: { coming: NonNullable<ShelfLayout['coming']>; paint: object }) {
  return (
    <View testID="coming" style={[styles.coming, at === 'beside' && styles.comingBeside, paint]}>
      <Text style={styles.comingText}>{era.from}</Text>
      {eraSkills(era)
        .filter((s) => !eraSkills(from).includes(s))
        .map((s) => (
          <View key={s} testID={`needs-${s}`} style={styles.comingItem}>
            <TaskSquare skill={s} size={18} />
            <Text style={styles.comingText}>{SKILL_NAME[s].task}</Text>
          </View>
        ))}
    </View>
  );
}

/** مكان لعبة ما انصنعت لسه: خط متقطع بشكل كارتردج (الأماكن الفاضية ما تطلع إلا في أول الجولة). */
function EmptySlot({ cover }: { cover: number }) {
  const w = Math.round(cover * 0.92);
  const h = Math.round(coverHeight(cover) * 0.95);
  const r = 5;
  return (
    <Svg width={w} height={h} style={styles.outline} pointerEvents="none">
      <Path d={`M2 ${h}V${2 + r}q0 ${-r} ${r} ${-r}H${w - 2 - r}q${r} 0 ${r} ${r}V${h}`} stroke={COLORS.inkSoft} strokeWidth={2} strokeDasharray="6 5" fill="none" />
    </Svg>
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
 * الرف: خزانة خضراء على الجدار (خشب في المحل، وحديد في الدور). الأغلفة وسنة نزول كل وحدة تحتها ودرجتها، والكعوب فوقها.
 * للفخر بس: ما له أثر في الأرقام.
 */
export function Shelf({ games, width, layout, hq, flyFrom, cheer, console: mine }: ShelfProps) {
  const { covers, spines, more, cols, rows, cover, coming, spine } = layout;
  const { tag, dip, land, last } = useLanding(games.length, !!flyFrom && covers.includes(games.length - 1));
  const slotW = (width - 2 * (POST + LINE)) / cols;
  const paint = { backgroundColor: fixture(hq) };
  return (
    <View testID="shelf" style={[styles.cabinet, { width, height: layout.height }]}>
      <View style={[styles.beam, paint]} />
      {spines.map((row, r) => (
        <View key={r} style={[styles.inner, paint]}>
          <View style={styles.spines}>
            {r === 0 && more > 0 && (
              <Text testID="older" accessibilityLabel={`و${more} ألعاب أقدم`} style={styles.more}>
                {signed(more, true)}
              </Text>
            )}
            {row.map((i) => (
              <View key={i} testID={`shelf-${i}`} accessibilityLabel={gameLabel(games[i])}>
                <Spine game={games[i]} width={spine} cheer={cheer?.[i]} />
              </View>
            ))}
            {r === 0 && coming?.at === 'beside' && <Coming coming={coming} paint={paint} />}
          </View>
          <View style={[styles.spinePlank, paint]} />
        </View>
      ))}
      {Array.from({ length: rows }, (_, r) => {
        const slots = Array.from({ length: cols }, (_, c) => covers[r * cols + c] as number | undefined);
        const landingRow = slots.includes(last);
        const isMine = (c: number) => mine !== undefined && r * cols + c === COVERS - 1;
        return (
          // الصف اللي يستقبل الغلاف الطاير فوق الباقي
          <View key={r} style={{ zIndex: landingRow ? 2 : 1 }}>
            <View style={[styles.inner, paint]}>
              <View style={[styles.row, { height: coverHeight(cover) + headroom(cover) }]}>
                {slots.map((i, c) => (
                  <View key={i ?? `empty-${c}`} style={[styles.slot, { width: slotW, zIndex: i === last ? 1 : 0 }]}>
                    {isMine(c) ? (
                      <ConsoleSlot view={mine!} cover={cover} />
                    ) : i === undefined ? (
                      <EmptySlot cover={cover} />
                    ) : (
                      <View testID={`shelf-${i}`} accessibilityLabel={gameLabel(games[i])}>
                        <ShelfItem game={games[i]} size={cover} flyFrom={i === last ? flyFrom : null} onLand={land} cheer={cheer?.[i]} />
                      </View>
                    )}
                  </View>
                ))}
              </View>
            </View>
            <Animated.View style={[styles.plank, paint, { transform: [{ translateY: landingRow ? dip : 0 }] }]}>
              {slots.map((i, c) => (
                <View key={i ?? `empty-${c}`} style={[styles.under, { width: slotW }]}>
                  {isMine(c) && <ConsoleTag label={mine!.label} payable={mine!.payable} small={cover < 70} />}
                  {i !== undefined && (
                    <>
                      <Text style={styles.year}>{yearAt(games[i].released)}</Text>
                      <ScoreTag game={games[i]} pop={i === last ? tag : undefined} />
                    </>
                  )}
                </View>
              ))}
            </Animated.View>
          </View>
        );
      })}
      {coming?.at === 'below' && <Coming coming={coming} paint={paint} />}
    </View>
  );
}

/** بعد الإفلاس: نفس الألعاب مصفوفة على الرصيف قدّام الدكّان المقفول، مايلة، بدون رف. */
export function Sidewalk({ games, width, layout, flyFrom }: { games: readonly ShelfGame[]; width: number; layout: { cols: number; cover: number }; flyFrom?: Rect | null }) {
  const { cols, cover } = layout;
  const { tag, land, last } = useLanding(games.length, !!flyFrom);
  const rows = Math.ceil(games.length / cols);
  const gap = walkGap(width, cols, cover);
  return (
    <View testID="shelf" style={{ width, gap: 6 }}>
      {Array.from({ length: rows }, (_, r) => (
        <View key={r} style={[styles.walkRow, { gap, zIndex: last >= r * cols && last < (r + 1) * cols ? 1 : 0 }]}>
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
  row: { flexDirection: 'row', alignItems: 'flex-end', backgroundColor: SHOP.shelfBack, boxShadow: 'inset 0px 6px 0px rgba(20, 48, 42, 0.18)' },
  slot: { alignItems: 'center', justifyContent: 'flex-end' },
  spines: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'flex-start', height: SPINE_H, gap: SPINE_GAP, paddingHorizontal: 2, backgroundColor: SHOP.shelfBack, boxShadow: 'inset 0px 6px 0px rgba(20, 48, 42, 0.18)' },
  spinePlank: { height: SPINE_PLANK, borderTopWidth: LINE, borderColor: COLORS.ink, backgroundColor: COLORS.brand },
  more: { width: MORE_W - SPINE_GAP, alignSelf: 'center', marginTop: 5, fontFamily: FONTS.text, fontSize: 14, lineHeight: 20, color: COLORS.ink, textAlign: 'center' },
  spine: { alignItems: 'center', justifyContent: 'space-between' },
  spineIcon: { flex: 1, justifyContent: 'center' },
  spineScore: { alignSelf: 'stretch', marginHorizontal: 2, alignItems: 'center', backgroundColor: COLORS.card },
  spineTextNarrow: { fontSize: 11, marginHorizontal: -2 },
  spineText: { fontFamily: FONTS.text, fontSize: 12, lineHeight: 15, color: COLORS.ink },
  coming: { height: COMING_H, marginHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderWidth: LINE, borderTopWidth: 0, borderColor: COLORS.ink, borderBottomLeftRadius: 9, borderBottomRightRadius: 9, backgroundColor: COLORS.brand },
  comingBeside: { flex: 1, alignSelf: 'center', marginHorizontal: 5, marginTop: 5, gap: 7, borderTopWidth: LINE, borderRadius: 7 },
  comingItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  comingText: { fontFamily: FONTS.text, fontSize: 13, lineHeight: 18, color: COLORS.onBrand },
  outline: { opacity: 0.55 },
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
  under: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  year: { fontFamily: FONTS.text, fontSize: 12, lineHeight: 17, color: COLORS.onBrand },
  price: {
    minWidth: 28,
    paddingHorizontal: 4,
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
  walkRow: { flexDirection: 'row', justifyContent: 'center' },
  walkTag: { marginTop: -2 },
});
