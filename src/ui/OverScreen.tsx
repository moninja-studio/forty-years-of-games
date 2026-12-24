import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { CLOCK } from '../data/balance';
import { yearAt, yearsOf, type Run } from '../engine/run';
import { BIG_BUTTON_H, BigButton } from './BigButton';
import { Confetti } from './Confetti';
import { personLabel } from './Desk';
import { feel } from './feel';
import { ShopTop, Stars } from './icons';
import { Figure, figureHeight } from './People';
import { bestGames, Sidewalk, sidewalkLayout } from './Shelf';
import { stageLayout, type Rect } from './stage';
import { AWNING_H, COLORS, FONTS, LINE, MOTION, SHOP, USE_NATIVE_DRIVER, hardShadow } from './theme';
import { endLine, recordText, restText, yearsText, yearsWord } from './words';

interface Props {
  run: Run;
  /** ارتفاع الشاشة الفعلي (بدون هوامش النوتش). */
  screenH: number;
  flyFrom: Rect | null;
  /** أحسن رقم قبل هذي الجولة. */
  record: number;
  onNewRun(): void;
}

/** اسم الموظف ونجومه تحت دائرته. */
const NAME_H = 19 + 13 + 4;
/** سطر «و25 لعبة». */
const REST_H = 24;

function layoutOf(W: number, H: number, pad: number, crew: number) {
  const tight = H < 600;
  const small = H < 720;
  // 7 موظفين في صف واحد: الدوائر ما تتلاصق
  const figure = Math.min(tight ? 38 : small ? 46 : 58, Math.floor((W - 2 * pad) / crew) - 5);
  return {
    tight,
    inner: W - 2 * pad,
    figure,
    crew: figureHeight(figure) + NAME_H,
    /** لوحة السنين. */
    hits: tight ? 60 : small ? 84 : 112,
    bottom: tight ? 10 : 18,
    gap: tight ? 7 : 14,
  };
}

/** الفريق واقف مع بعض: هم اللي سوّوا الألعاب. */
function Crew({ run, size }: { run: Run; size: number }) {
  const crowd = run.team.length > 5;
  return (
    <View style={styles.crew}>
      {run.team.map((m) => (
        <View key={m.id} accessibilityLabel={personLabel(m)} style={styles.crewMember}>
          <Figure name={m.name} skill={m.skill} size={size} mood="sad" />
          <Text style={[styles.crewName, crowd && styles.crewNameSmall]} numberOfLines={1}>
            {m.name}
          </Text>
          <Stars stars={m.stars} size={crowd ? 10 : 13} color={COLORS.card} empty={COLORS.track} />
        </View>
      ))}
    </View>
  );
}

/** كم سنة صمد: رقم كبير، وجنبه ضرباته وجهازه، ورقمه القياسي. */
function Years({ run, record, height, width }: { run: Run; record: number; height: number; width: number }) {
  const years = yearsOf(run);
  const digit = Math.round(Math.min(height * 0.98, 150, width * 0.31));
  const low = height < 80;
  return (
    <View testID="years" accessibilityLabel={`صمدت ${yearsText(years)}. ${endLine(run)}. ${recordText(years, record)}`} style={[styles.hits, low && styles.hitsLow, { height, width }]}>
      <Text style={[styles.hitsLabel, low && styles.hitsLabelLow]}>صمدت</Text>
      {/* الأرقام في خط العناوين تطلع فوق نص سطرها، فننزّلها لنص اللوحة */}
      <Text style={[styles.hitsValue, { fontSize: digit, lineHeight: Math.round(digit * 1.1), marginTop: Math.round(digit * 0.17), minWidth: digit * 0.56 }]}>{years}</Text>
      <View style={styles.hitsSide}>
        <View style={styles.hitsFoot}>
          <Text style={[styles.hitsLabel, low && styles.hitsLabelLow]}>{yearsWord(years)}</Text>
          <Text testID="record" style={[styles.goal, low && styles.goalLow]}>
            {recordText(years, record)}
          </Text>
        </View>
        <Text testID="end-line" style={[styles.cash, low && styles.cashLow]}>
          {endLine(run)}
        </Text>
      </View>
    </View>
  );
}

const SLAT = 15;

/** الشبّاك الحديد: خطوط أفقية، ومقبض تحت. */
function Shutter({ width, height }: { width: number; height: number }) {
  let d = '';
  for (let y = SLAT; y < height - 12; y += SLAT) d += `M0 ${y}H${width}`;
  return (
    <View style={[styles.shutter, { width, height }]}>
      <Svg width={width} height={height} pointerEvents="none">
        <Path d={d} stroke={SHOP.shutterLine} strokeWidth={3} />
      </Svg>
      <View style={styles.shutterFoot}>
        <View style={styles.handle} />
      </View>
    </View>
  );
}

/** أفلس الاستوديو: من برا وبالليل، والشبّاك ينزل، وألعابك وفريقك على الرصيف. */
export function OverScreen({ run, screenH, flyFrom, record, onNewRun }: Props) {
  const { width, height } = useWindowDimensions();
  const { W, pad } = stageLayout(width, height);
  const L = layoutOf(W, screenH, pad, run.team.length);
  const hitsH = L.hits - 8;
  const below = L.crew + hitsH + BIG_BUTTON_H + L.bottom + L.gap * 4;
  const shutterH = Math.round((screenH - AWNING_H - below) * (L.tight ? 0.36 : 0.44));
  // الأغلفة تتراكب مع أسفل الشبّاك: مسنودة عليه
  const best = bestGames(run.shelf);
  const rest = run.shelf.length - best.length;
  const layout = sidewalkLayout(L.inner - 20, screenH - AWNING_H - shutterH - below - (rest ? REST_H : 0), best.length + Number(!!run.device));
  const newBest = yearsOf(run) > record;
  const paper = useRef(new Animated.Value(0)).current;
  const drop = useRef(new Animated.Value(0)).current;
  const sign = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const fall = Animated.timing(drop, { toValue: 1, duration: MOTION.shutter, easing: Easing.bounce, useNativeDriver: USE_NATIVE_DRIVER });
    feel.shutter();
    fall.start(({ finished }) => {
      if (!finished) return;
      feel.shut();
      Animated.spring(sign, { toValue: 1, speed: 12, bounciness: 14, useNativeDriver: USE_NATIVE_DRIVER }).start();
      if (!newBest) return;
      feel.win('success');
      Animated.timing(paper, { toValue: 1, duration: 1600, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER }).start();
    });
    return () => fall.stop();
  }, [drop, newBest, paper, sign]);

  return (
    <View style={[styles.root, styles.night]} testID="bankrupt">
      <View style={[styles.street, { top: AWNING_H + shutterH }]}>
        <View style={styles.curb} />
      </View>
      {/* داخل الدكّان المنوّر، لين يغطيه الشبّاك */}
      <View style={[styles.front, { top: AWNING_H - 8, width: L.inner, height: shutterH + 8 }]}>
        <Animated.View style={{ transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-shutterH - 8, 0] }) }] }}>
          <Shutter width={L.inner - 2 * LINE} height={shutterH + 8 - LINE} />
        </Animated.View>
      </View>
      <ShopTop hq={run.hq} />
      <View style={[styles.column, { width: W, paddingHorizontal: pad, paddingTop: AWNING_H, paddingBottom: L.bottom }]}>
        <View style={[styles.center, { height: shutterH, justifyContent: 'center' }]}>
          <Animated.View
            style={[
              styles.notice,
              {
                opacity: sign.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }),
                transform: [{ rotate: sign.interpolate({ inputRange: [0, 1], outputRange: ['9deg', '-3deg'] }) }, { scale: sign.interpolate({ inputRange: [0, 1], outputRange: [1.3, 1] }) }],
              },
            ]}
          >
            <Text style={[styles.noticeTitle, L.tight && styles.noticeSmall]}>أفلس الاستوديو</Text>
            <Text style={styles.noticeYears}>
              من {CLOCK.START_YEAR} إلى {yearAt(run.month)}
            </Text>
          </Animated.View>
        </View>
        <View style={styles.hero}>
          <Sidewalk games={best} device={run.device !== null} width={L.inner} layout={layout} flyFrom={best.at(-1) === run.shelf.at(-1) && run.current?.genre ? flyFrom : null} />
          {rest > 0 && <Text testID="rest" style={styles.rest}>{restText(rest)}</Text>}
        </View>
        <Crew run={run} size={L.figure} />
        <View style={styles.center}>
          <Years run={run} record={record} width={L.inner} height={hitsH} />
        </View>
        <View style={styles.center}>
          <BigButton testID="new-run" label="جولة جديدة" onPress={onNewRun} />
        </View>
        {newBest && (
          <View style={[styles.burst, { top: AWNING_H + shutterH }]}>
            <Confetti t={paper} spread={2.4} fall={Math.round(screenH * 0.45)} />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', backgroundColor: COLORS.bg, overflow: 'hidden' },
  column: { flex: 1, justifyContent: 'space-between' },
  center: { alignItems: 'center' },
  hero: { zIndex: 2 },

  burst: { position: 'absolute', left: '50%', zIndex: 3, pointerEvents: 'none' },
  rest: { height: REST_H, marginTop: 2, fontFamily: FONTS.text, fontSize: 15, lineHeight: 22, color: COLORS.card, textAlign: 'center' },

  crew: { flexDirection: 'row', justifyContent: 'space-evenly' },
  crewMember: { flex: 1, maxWidth: 96, alignItems: 'center', gap: 2 },
  crewName: { fontFamily: FONTS.text, fontSize: 14, lineHeight: 19, color: COLORS.card },
  /** 7 على 320: لكل واحد 42 نقطة، وأطول اسم (عبدالعزيز) ياخذ شوي من جيرانه عشان يبقى كامل. */
  crewNameSmall: { fontSize: 11.5, maxWidth: 56, marginHorizontal: -7 },

  hits: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingHorizontal: 8,
    borderRadius: 14,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    boxShadow: hardShadow(4),
  },
  /** أطول سطر «31 ضربة، وباقي قطعتين على جهازك» يبقى سطر واحد على 320 و360: ما فيه مكان لاثنين. */
  hitsLow: { gap: 7, paddingHorizontal: 4 },
  // على الويب النص ينضغط قبل الخانة اللي جنبه: «12» كانت تنكسر على سطرين. الرقم ثابت، والهدف والرصيد هم اللي ينزلون تحت بعض
  hitsValue: { flexShrink: 0, fontFamily: FONTS.display, color: COLORS.brand, textAlign: 'center' },
  hitsSide: { flexShrink: 1, alignItems: 'flex-start', gap: 2 },
  hitsLabel: { fontFamily: FONTS.display, fontSize: 25, lineHeight: 30, color: COLORS.ink },
  hitsLabelLow: { fontSize: 20, lineHeight: 25 },
  hitsFoot: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 9 },
  goal: { paddingHorizontal: 8, borderRadius: 7, overflow: 'hidden', fontFamily: FONTS.text, fontSize: 15, lineHeight: 24, color: COLORS.card, backgroundColor: COLORS.ink },
  goalLow: { fontSize: 13, lineHeight: 19 },
  cash: { fontFamily: FONTS.text, fontSize: 15, lineHeight: 20, color: COLORS.inkSoft },
  cashLow: { fontSize: 11.5, lineHeight: 19 },

  night: { backgroundColor: SHOP.night },
  street: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: SHOP.pavement },
  curb: { height: 8, backgroundColor: COLORS.track, borderBottomWidth: LINE, borderTopWidth: LINE, borderColor: COLORS.ink },
  front: {
    position: 'absolute',
    borderWidth: LINE,
    borderTopWidth: 0,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.bg,
    overflow: 'hidden',
  },
  shutter: { backgroundColor: COLORS.brand },
  shutterFoot: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 12,
    alignItems: 'center',
    borderTopWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.brand,
  },
  handle: { width: 44, height: 5, marginTop: 2, borderRadius: 3, backgroundColor: COLORS.ink },
  notice: {
    alignItems: 'center',
    paddingHorizontal: 20,
    borderRadius: 8,
    borderWidth: LINE,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    boxShadow: hardShadow(4),
  },
  noticeTitle: { fontFamily: FONTS.display, fontSize: 34, lineHeight: 46, color: COLORS.ink },
  noticeSmall: { fontSize: 25, lineHeight: 33 },
  noticeYears: { marginTop: -3, marginBottom: 5, fontFamily: FONTS.text, fontSize: 14, lineHeight: 20, color: COLORS.inkSoft },
});
