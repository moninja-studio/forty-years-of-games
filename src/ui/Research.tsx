/**
 * قطع الأبحاث (3ب): المحرك جنب حلقة الوقت، والكيس ونص المركز من اللوحة في الدكّان: فاضي، وفيه موظف، ووقت ما تختار بينه وبين الدورة.
 * المحرك له فم مفتوح فوق، واللمبة مدوّرة على قرص حبر: ولا واحد منهم مربع، فما ينقرون «مهمة».
 */
import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, Text, View, type HostInstance, type ViewStyle } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { Skill } from '../engine/project';
import type { Member } from '../engine/run';
import { LampIcon, Stars } from './icons';
import { Figure } from './People';
import { TaskSquare } from './TaskTile';
import { COLORS, FONTS, LINE, SHOP, USE_NATIVE_DRIVER, hardShadow } from './theme';
import { money, moneyParts } from './numbers';
import { useFingerDrag } from './useFingerDrag';
import { gapText, lampsText, researchVerb, SEND_INVITE } from './words';

/** لمبة منوّرة على قرصها: تطلع من مكتب اللي رجع من المركز وتطير للمحرك. */
export function LampDisc({ size }: { size: number }) {
  return (
    <View style={[styles.lamp, { width: size, height: size, borderRadius: size / 2 }]}>
      <LampIcon size={size * 0.68} />
    </View>
  );
}

// ----- المحرك -----

/** مقاس رسمة المحرك، ومعها ظلها الصلب. وأكبر عرض له على الشاشة. */
const MACHINE = { w: 72, h: 80 };
const ENGINE_MAX = 78;
const ENGINE_MIN = 52;
const machineHeight = (width: number) => Math.round((width * MACHINE.h) / MACHINE.w);
/** نوافذ الشحنات من اليمين، لكل مستوى: مكانها وحجمها. الشحنات تنقص من اليسار. */
const WINDOWS: readonly { x: readonly number[]; r: number }[] = [
  { x: [36], r: 11 },
  { x: [49, 23], r: 10 },
  { x: [55, 36, 17], r: 8 },
];
/** القمع: حافة عريضة، وتحتها يضيق. والفم الأسود داخلها هو «ارمِ هنا». */
const FUNNEL = 'M12 10H60L46 33H26z';
const RIM = 'M8.5 7H63.5';
const BODY = { x: 5, y: 32, w: 62, h: 39, r: 9 };
const GEAR = { x: 60, y: 27 };
/** ترس بثمان أسنان، وهو نفس الدورة كل 45 درجة. */
const TEETH = Array.from({ length: 4 }, (_, i) => {
  const a = (i * Math.PI) / 4;
  const [x, y] = [9.6 * Math.sin(a), 9.6 * Math.cos(a)];
  return `M${(GEAR.x - x).toFixed(1)} ${(GEAR.y - y).toFixed(1)}L${(GEAR.x + x).toFixed(1)} ${(GEAR.y + y).toFixed(1)}`;
}).join('');
const CHIMNEY = 'M8.5 34V20H17.5V34';

/**
 * المحرك: ماكينة الاستوديو. قمع فوق ترمي فيه، ونافذة لكل شحنة. كل مستوى نافذة زيادة وقطعة زيادة:
 * الثاني ترس، والثالث مدخنة. charges = كم نافذة منوّرة، وصفر = القمع عليه غطا.
 */
export const Machine = memo(function Machine({ level, charges, size, open = false }: { level: number; charges: number; size: number; open?: boolean }) {
  const { x, r } = WINDOWS[level - 1];
  const ink = { stroke: COLORS.ink, strokeWidth: 3, strokeLinejoin: 'round' as const };
  const paint = charges > 0 ? COLORS.brand : COLORS.track;
  return (
    <Svg width={size} height={machineHeight(size)} viewBox={`0 0 ${MACHINE.w} ${MACHINE.h}`} pointerEvents="none">
      {level > 2 && (
        <>
          <Path d={CHIMNEY} fill={COLORS.card} {...ink} />
          <Path d="M6.5 20H19.5" stroke={COLORS.ink} strokeWidth={5} strokeLinecap="round" />
        </>
      )}
      {level > 1 && (
        <>
          <Path d={TEETH} stroke={COLORS.ink} strokeWidth={5.4} />
          <Circle cx={GEAR.x} cy={GEAR.y} r={7.4} fill={COLORS.card} {...ink} />
          <Circle cx={GEAR.x} cy={GEAR.y} r={1.9} fill={COLORS.ink} />
        </>
      )}
      <Rect x={BODY.x} y={BODY.y + 4} width={BODY.w} height={BODY.h} rx={BODY.r} fill={COLORS.ink} {...ink} />
      <Path d={FUNNEL} fill={charges > 0 ? COLORS.card : COLORS.track} {...ink} />
{/* الفم: فاضي ينتظر (حبر)، ومنوّر وأنت شايل مهمة، ومقفول بغطا إذا خلصت الشحنات */}
      <Path d={charges > 0 ? 'M18.5 12H53.5L48 21H24z' : 'M13 10H59'} fill={open ? COLORS.glow : COLORS.ink} stroke={COLORS.ink} strokeWidth={2} strokeLinejoin="round" />
      <Path d={RIM} stroke={COLORS.ink} strokeWidth={charges > 0 ? 8 : 11} strokeLinecap="round" />
      {charges > 0 && <Path d={RIM} stroke={open ? COLORS.glow : COLORS.card} strokeWidth={3} strokeLinecap="round" />}
      <Rect x={BODY.x} y={BODY.y} width={BODY.w} height={BODY.h} rx={BODY.r} fill={paint} {...ink} />
      {x.map((cx, i) => (
        <Circle key={cx} cx={cx} cy={BODY.y + BODY.h / 2} r={r} fill={i < charges ? COLORS.glow : COLORS.ink} {...ink} />
      ))}
      {x.map((cx, i) => i < charges && <Path key={cx} d={`M${cx + 1.6} ${BODY.y + BODY.h / 2 - 5.4}l-4.4 6h4l-2 5`} fill="none" stroke={COLORS.ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />)}
    </Svg>
  );
});

/** ظل محرك المستوى: قطعة وحدة بلون واحد، ونوافذه مفرّغة. */
export const MachineShade = memo(function MachineShade({ level, size, color, hole }: { level: number; size: number; color: string; hole: string }) {
  const { x, r } = WINDOWS[level - 1];
  return (
    <Svg width={size} height={machineHeight(size)} viewBox={`0 0 ${MACHINE.w} ${MACHINE.h}`} pointerEvents="none">
      {level > 2 && <Path d={`${CHIMNEY}zM5 18H21V23H5z`} fill={color} stroke={color} strokeWidth={3} strokeLinejoin="round" />}
      {level > 1 && (
        <>
          <Path d={TEETH} stroke={color} strokeWidth={5.4} />
          <Circle cx={GEAR.x} cy={GEAR.y} r={8.4} fill={color} />
        </>
      )}
      <Path d={RIM} stroke={color} strokeWidth={8} strokeLinecap="round" />
      <Path d={FUNNEL} fill={color} stroke={color} strokeWidth={3} strokeLinejoin="round" />
      <Rect x={BODY.x - 1.5} y={BODY.y} width={BODY.w + 3} height={BODY.h + 4} rx={BODY.r} fill={color} />
      {x.map((cx) => (
        <Circle key={cx} cx={cx} cy={BODY.y + BODY.h / 2} r={r} fill={hole} />
      ))}
    </Svg>
  );
});

/** أكبر عرض للمحرك بدون ما يلمس حلقة الوقت: تحت، الحلقة تبعد عنه، فياخذ من مكانها. */
export function engineWidth(side: number, ring: number, bottom: number): number {
  const R = ring / 2;
  for (let w = ENGINE_MAX; w > ENGINE_MIN; w -= 2) {
    // حافة القمع هي أبعد نقطة لليمين فوق
    const top = bottom + machineHeight(w);
    if (Math.hypot(side + R - w * 0.95, R - top) >= R + 2) return w;
  }
  return ENGINE_MIN;
}

/** المحرك يسار الحلقة، ونوافذه شحناته: المنوّرة باقية. ripple = رميت عليه مهمة وخلصت (0..1). */
export const EngineSpot = memo(function EngineSpot({ width, charges, total, dragging, hovered, shake, pop, ripple, onView }: {
  width: number;
  charges: number;
  total: number;
  /** مهمة تنسحب الحين. */
  dragging: boolean;
  hovered: boolean;
  shake: Animated.Value;
  pop: Animated.Value;
  ripple: Animated.Value;
  onView(view: HostInstance | null): void;
}) {
  const ref = useRef<HostInstance>(null);
  const ready = dragging && charges > 0;
  const refuses = dragging && charges === 0;
  const h = machineHeight(width);
  const lift = useRef(new Animated.Value(0)).current;
  const grow = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.spring(lift, { toValue: ready ? -5 : 0, speed: 30, bounciness: 8, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [lift, ready]);
  useEffect(() => {
    Animated.spring(grow, { toValue: hovered && ready ? 1.08 : 1, speed: 40, bounciness: 6, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [grow, hovered, ready]);
  return (
    <Animated.View
      ref={ref}
      testID="engine"
      accessibilityLabel={`المحرك: باقي ${charges} من ${total}. اسحب عليه أي مهمة`}
      onLayout={() => onView(ref.current)}
      style={{ width, height: h, transform: [{ translateX: shake }, { translateY: lift }, { scale: grow }] }}
    >
      <Animated.View
        style={[
          styles.puff,
          {
            width,
            height: width,
            borderRadius: width / 2,
            top: (h - width) / 2,
            opacity: ripple.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 1, 0] }),
            transform: [{ scale: ripple.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.5] }) }],
          },
        ]}
      />
      {/* يبلع: ينضغط ويعرض، ويرجع */}
      <Animated.View style={{ opacity: refuses ? 0.45 : 1, transformOrigin: 'bottom', transform: [{ scaleY: pop }, { scaleX: pop.interpolate({ inputRange: [0.8, 1, 1.2], outputRange: [1.14, 1, 0.9] }) }] }}>
        <Machine level={total} charges={charges} size={width} open={ready} />
      </Animated.View>
    </Animated.View>
  );
});

// ----- الدكّان -----

const SACK = 'M21 17C9 24 4.5 36 6 46.5C7 54 14 56.5 30 56.5S53 54 54 46.5C55.5 36 51 24 39 17z';
/** فم الكيس مفتوح ومشدود بحبل. */
const MOUTH = 'M18.5 4.5C22 8 26 5 30 8C34 5 38 8 41.5 4.5L39 17H21z';

/** كيس الفلوس وسعره عليه (بدون سعر: الطرف الطالع من الصندوق). short = الرصيد ما يكفيه: باهت. */
export function Bag({ price, size, lifted = false, short = false }: { price?: number; size: number; lifted?: boolean; short?: boolean }) {
  const fill = short ? COLORS.track : COLORS.card;
  const line = { stroke: COLORS.ink, strokeWidth: 3, strokeLinejoin: 'round' as const };
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 60 60" style={styles.bagArt} pointerEvents="none">
        <Path d={SACK} transform={lifted ? 'translate(0 11)' : 'translate(0 4)'} fill={lifted ? SHOP.shade : COLORS.ink} />
        <Path d={MOUTH} fill={fill} {...line} />
        <Path d={SACK} fill={fill} {...line} />
        <Path d="M19.5 17.5H40.5" stroke={COLORS.ink} strokeWidth={7} strokeLinecap="round" />
        <Path d="M19.5 17.5H40.5" stroke={short ? COLORS.track : COLORS.brand} strokeWidth={2.8} strokeLinecap="round" />
      </Svg>
      {price !== undefined && (
        <View style={[styles.bagPrice, { top: size * 0.33, height: size * 0.6 }]}>
          {price < 1000 ? (
            <Text style={[styles.bagText, { fontSize: size * 0.4, lineHeight: size * 0.56 }]}>{price}</Text>
          ) : (
            // «مليون» ما تدخل جنب الرقم على الكيس: تحته صغيرة
            <>
              <Text style={[styles.bagText, { fontSize: size * (price < 10000 ? 0.36 : 0.29), lineHeight: size * 0.38 }]}>{moneyParts(price)[0]}</Text>
              <Text style={[styles.bagUnit, { fontSize: size * 0.21, lineHeight: size * 0.23 }]}>{moneyParts(price)[1]}</Text>
            </>
          )}
        </View>
      )}
    </View>
  );
}

/** الكيس وهو يطلع من صندوق الرصيد: يكبر من مكانه. */
export function BagRise({ price, size, short }: { price: number; size: number; short: boolean }) {
  const pop = useRef(new Animated.Value(0.35)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, speed: 26, bounciness: 14, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [pop]);
  return (
    <Animated.View style={{ transform: [{ scale: pop }] }}>
      <Bag price={price} size={size} lifted short={short} />
    </Animated.View>
  );
}

/** لوح منوّر ورا المحرك: على لوحة الحبر حدوده تضيع بدونه. */
const Plate = ({ children }: { children: ReactNode }) => <View style={styles.plate}>{children}</View>;

/** ظل المستوى الجاي يتعبى ضو من تحت، على قد لمباته: هو نفسه شريط التقدم. */
export function MachineFill({ level, have, need, size, hole = COLORS.ink }: { level: number; have: number; need: number; size: number; hole?: string }) {
  const h = machineHeight(size);
  return (
    <View style={{ width: size, height: h }}>
      <MachineShade level={level} size={size} color={SHOP.steel} hole={hole} />
      <View style={[styles.fill, { height: (h * have) / need }]}>
        <View style={styles.fillArt}>
          <MachineShade level={level} size={size} color={COLORS.glow} hole={hole} />
        </View>
      </View>
    </View>
  );
}

/** نطة صغيرة كل ما وصلت لمبة. */
function useLampPop(have: number, from: number): Animated.Value {
  const pop = useRef(new Animated.Value(1)).current;
  const [seen] = useState(() => ({ have }));
  useEffect(() => {
    if (seen.have === have) return;
    seen.have = have;
    pop.setValue(from);
    Animated.spring(pop, { toValue: 1, speed: 14, bounciness: 18, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [from, have, pop, seen]);
  return pop;
}

/** نص اللوحة قبل الشراء: المركز وسعره. ينسحب عليه كيس الفلوس. */
export function CentreHalf({ price, tight }: { price: number; tight: boolean }) {
  return (
    <View testID="research" accessibilityLabel={`مركز الأبحاث، ${money(price)}. اسحب عليه كيس الفلوس من الرصيد`} style={[styles.half, styles.halfStack]}>
      <View style={styles.halfWords}>
        <Text style={[styles.halfTitle, tight && styles.halfTitleTight]}>مركز الأبحاث</Text>
        <Text testID="centre-price" style={[styles.count, tight && styles.countTight]} numberOfLines={1}>
          {money(price)}
        </Text>
      </View>
      {!tight && <MachineShade level={1} size={30} color={SHOP.steel} hole={COLORS.ink} />}
    </View>
  );
}

/** نص اللوحة بعد الشراء: كم لمبة وصلت من كم. need صفر = المحرك كامل. invite = «اسحب موظف» ينبض، قبل أول مرة. */
export function ResearchHalf({ level, have, need, tight, invite, onMachine }: { level: number; have: number; need: number; tight: boolean; invite: boolean; onMachine(view: HostInstance | null): void }) {
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!invite) return;
    const to = (toValue: number) => Animated.timing(pulse, { toValue, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER });
    const loop = Animated.loop(Animated.sequence([to(1.06), to(1)]));
    loop.start();
    return () => {
      loop.stop();
      pulse.setValue(1);
    };
  }, [invite, pulse]);
  const pop = useLampPop(have, 1.18);
  const size = tight ? 32 : 42;
  if (!need)
    return (
      <View testID="research" accessibilityLabel="المحرك كامل" style={[styles.half, tight && styles.halfTight]}>
        <Text style={[styles.halfWords, styles.halfTitle, styles.finished, tight && styles.finishedTight]}>المحرك كامل</Text>
        <Plate>
          <Machine level={level} charges={level} size={tight ? 26 : size} />
        </Plate>
      </View>
    );
  return (
    <Animated.View testID="research" accessibilityLabel={`الأبحاث: ${have} من ${need}. اسحب موظف هنا`} style={[styles.half, tight && styles.halfTight, { transform: [{ scale: pulse }] }, invite && styles.halfInvite, invite && styles.halfStack]}>
      {invite && <Text style={[styles.halfTitle, tight && styles.halfTitleTight]}>{SEND_INVITE}</Text>}
      <View style={invite ? styles.gap : styles.halfWords}>
        {!invite && <Text style={[styles.halfTitle, tight && styles.halfTitleTight]}>الأبحاث</Text>}
        <Text testID="lamps" style={[styles.count, tight && styles.countTight]} numberOfLines={1}>
          {have} من {need}
        </Text>
        {invite && <MachineFill level={level + 1} have={have} need={need} size={tight ? 24 : 32} />}
      </View>
      {!invite && (
        <Animated.View ref={onMachine} collapsable={false} style={{ transform: [{ scale: pop }] }}>
          <MachineFill level={level + 1} have={have} need={need} size={size} />
        </Animated.View>
      )}
    </Animated.View>
  );
}

/** «‎+4 لمبات»، أو اللون اللي ما يبقى له أحد: «بدون رسم»، ومعه مربعه لما ما يكون صاحبه جنب الكلام (tile). */
function Brings({ lamps, gap, tight, onGlow = false, tile = false }: { lamps: number; gap: Skill | null; tight: boolean; onGlow?: boolean; tile?: boolean }) {
  const text = [styles.brings, tight && styles.bringsTight, onGlow && styles.onGlow];
  if (!gap) return <Text testID="brings" style={text} numberOfLines={1}>{lampsText(lamps)}</Text>;
  return (
    <View testID="gap" style={styles.gap}>
      {tile && <TaskSquare skill={gap} size={tight ? 16 : 20} />}
      <Text style={[...text, styles.gapText, tight && styles.gapTextTight]} numberOfLines={1}>
        {gapText(gap)}
      </Text>
    </View>
  );
}

/** نص المركز وفيه موظف: وجهه، ووش يرجع به. ينسحب منه برا اللوحة ويرجع لمكتبه. ما ينشال وقت السحب، وإلا تضيع حركة الإصبع. */
export function ResearcherHalf({ person, lamps, gap, tight, lifted, onGrab, onMove, onDrop }: {
  person: Member;
  lamps: number;
  gap: Skill | null;
  tight: boolean;
  lifted: boolean;
  onGrab(view: HostInstance | null): void;
  onMove(dx: number, dy: number, x: number, y: number): void;
  onDrop(x: number, y: number, moved: boolean): void;
}) {
  const ref = useRef<HostInstance>(null);
  const pan = useFingerDrag({ onGrab: () => onGrab(ref.current), onMove, onDrop });
  const verb = researchVerb(person.name);
  return (
    <View testID="researcher" accessibilityLabel={`${person.name} ${verb} في المركز. اسحبه برا اللوحة يرجع لمكتبه`} style={[styles.half, tight && styles.halfTight, styles.halfBusy]} {...pan}>
      {/* وجهه بطول النص: ينعرف مين اللي هنا بدون ما تقرا. ولون تخصصه عليه، فالتحذير جنبه ما يحتاج مربع */}
      <View ref={ref} style={lifted && styles.gone}>
        <Figure name={person.name} skill={person.skill} size={tight ? 34 : 42} />
      </View>
      <View style={styles.halfWords}>
        <Text style={[styles.halfTitle, tight && styles.halfTitleTight]}>{verb}</Text>
        <Brings lamps={lamps} gap={gap} tight={tight} />
      </View>
    </View>
  );
}

/** يدخل الغرفة: ينط شوي أول ما يوصل. */
function StepIn({ children }: { children: ReactNode }) {
  const pop = useRef(new Animated.Value(0.7)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, speed: 30, bounciness: 12, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [pop]);
  return <Animated.View style={{ transformOrigin: 'bottom', transform: [{ scale: pop }] }}>{children}</Animated.View>;
}

/**
 * نصين متساويين وأنت شايل موظف. فوق واحد منهم: الموظف يدخله، وكلامه يطلع لافتة فوق اللوحة، فلا وجهه ولا إصبعك يغطيه، والثاني يبهت.
 * no = ما يقبله: باهت من لحظة المسك، ولافتته تقول ليش.
 */
function Choice({ testID, over, other, no, style, edge, guest, sign, children }: {
  testID: string;
  over: boolean;
  other: boolean;
  no?: string;
  style: ViewStyle;
  /** النص اللي على طرف الشاشة: لافتته تميل للداخل. */
  edge?: boolean;
  guest: ReactNode;
  sign: ReactNode;
  children: ReactNode;
}) {
  const grow = useRef(new Animated.Value(1)).current;
  const big = over && !no;
  useEffect(() => {
    Animated.spring(grow, { toValue: big ? 1.06 : 1, speed: 40, bounciness: 8, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [big, grow]);
  return (
    <View style={styles.choiceSpot}>
      <Animated.View testID={testID} style={[styles.choice, style, big && styles.choiceOver, { opacity: no ? 0.4 : other ? 0.6 : 1, transform: [{ scale: grow }] }]}>
        {over ? <StepIn>{guest}</StepIn> : children}
      </Animated.View>
      {over && (
        <View style={[styles.signSpot, edge && styles.signEdge]}>
          <StepIn>
            <View testID="choice-sign" style={[styles.sign, no ? styles.signNo : style]}>
              {no ? <Text style={[styles.signText, styles.onGreen]}>{no}</Text> : sign}
            </View>
          </StepIn>
        </View>
      )}
    </View>
  );
}

/** الدورة يمين (نجمة، أخضر) والمركز يسار (لمبة، ليموني). الأول في الصف هو اليمين. */
export function SendOrTrain({ who, cost, lamps, gap, over, noTrain, noSend, height, circle, tight }: {
  who: Member;
  /** سعر الدورة. */
  cost: number;
  lamps: number;
  gap: Skill | null;
  over: 'train' | 'centre' | null;
  /** ليش ما ينقبل، أو بدون = ينقبل. */
  noTrain?: string;
  noSend?: string;
  /** ارتفاع اللوحة، ودائرة الموظف بيدك: داخل الغرفة بنفس قدّه، أو على قدّها. */
  height: number;
  circle: number;
  tight: boolean;
}) {
  const icon = tight ? 19 : 28;
  const guest = <Figure name={who.name} skill={who.skill} size={Math.min(circle, Math.floor((height - 10) / 1.54))} />;
  const word = [styles.halfTitle, tight && styles.halfTitleTight];
  return (
    <>
      <Choice
        testID="train-choice"
        over={over === 'train'}
        other={over === 'centre'}
        no={noTrain}
        style={styles.choiceTrain}
        edge
        guest={guest}
        sign={
          <>
            <Text style={[styles.signText, styles.onGreen]}>دورة</Text>
            <Text style={[styles.signValue, styles.onGreen]}>{money(cost)}</Text>
          </>
        }
      >
        {/* الكلام فوق والرسمة تحت: راس اللي بيدك يجي من تحت، فيغطي الرسمة أول */}
        <Text style={[...word, styles.onGreen]}>دورة</Text>
        <Text style={[styles.brings, tight && styles.bringsTight, styles.onGreen]} numberOfLines={1}>{money(cost)}</Text>
        <Stars stars={1} max={1} size={icon} color={COLORS.card} />
      </Choice>
      <Choice
        testID="centre-choice"
        over={over === 'centre'}
        other={over === 'train'}
        no={noSend}
        style={styles.choiceCentre}
        guest={guest}
        sign={
          <>
            <Text style={styles.signText}>{researchVerb(who.name)}</Text>
            <Brings lamps={lamps} gap={gap} tight={tight} onGlow tile />
          </>
        }
      >
        <Text style={[...word, styles.onGlow]}>{researchVerb(who.name)}</Text>
        <Brings lamps={lamps} gap={gap} tight={tight} onGlow tile />
        <LampIcon size={icon} />
      </Choice>
    </>
  );
}

/** المحرك وهو يوصل (أو يكبر): ينزل على اللوحة وترجّه، ووراه موجة ضو. */
export function MachineArrives({ level, size }: { level: number; size: number }) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, speed: 9, bounciness: 20, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [pop]);
  return (
    <Animated.View testID="machine-arrives" style={{ transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }, { rotate: pop.interpolate({ inputRange: [0, 1], outputRange: ['-24deg', '0deg'] }) }] }}>
      <Plate>
        <Machine level={level} charges={level} size={size} />
      </Plate>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  lamp: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: COLORS.glow, backgroundColor: COLORS.ink, boxShadow: `0px 0px 0px 2px ${COLORS.ink}` },
  puff: { position: 'absolute', borderWidth: 6, borderColor: COLORS.glow, boxShadow: `0px 0px 0px 2px ${COLORS.ink}`, pointerEvents: 'none' },
  bagArt: { overflow: 'visible' },
  bagPrice: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  bagUnit: { fontFamily: FONTS.text, color: COLORS.ink },
  bagText: { fontFamily: FONTS.display, color: COLORS.ink },
  half: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 12, borderWidth: LINE, borderColor: COLORS.ink, backgroundColor: COLORS.ink, boxShadow: hardShadow(4, SHOP.shade) },
  halfTight: { gap: 4 },
  halfWords: { alignItems: 'center' },
  halfTitle: { fontFamily: FONTS.text, fontSize: 15, lineHeight: 21, color: COLORS.card, textAlign: 'center' },
  halfTitleTight: { fontSize: 13, lineHeight: 18 },
  finished: { flexShrink: 1, fontSize: 12, lineHeight: 16 },
  finishedTight: { fontSize: 11.5, lineHeight: 16 },
  count: { fontFamily: FONTS.display, fontSize: 18, lineHeight: 27, color: COLORS.card },
  halfInvite: { borderColor: COLORS.glow },
  halfStack: { flexDirection: 'column', gap: 1 },
  choiceSpot: { flex: 1, minWidth: 0 },
  // فوق اللوحة، على خشبة الرف: ما يوصلها الإصبع
  signSpot: { position: 'absolute', bottom: '100%', left: -40, right: -40, marginBottom: 5, alignItems: 'center', pointerEvents: 'none', zIndex: 2 },
  signEdge: { left: -90, right: 0, alignItems: 'flex-start' },
  sign: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 30, paddingHorizontal: 10, borderRadius: 9, borderWidth: LINE, borderColor: COLORS.ink, boxShadow: hardShadow(3) },
  signNo: { backgroundColor: COLORS.ink },
  signText: { fontFamily: FONTS.text, fontSize: 15, lineHeight: 21, color: COLORS.ink },
  signValue: { fontFamily: FONTS.display, fontSize: 17, lineHeight: 24, color: COLORS.ink },
  halfBusy: { borderColor: COLORS.glow },
  gone: { opacity: 0 },
  brings: { fontFamily: FONTS.display, fontSize: 16, lineHeight: 24, color: COLORS.card },
  bringsTight: { fontSize: 14, lineHeight: 20 },
  gap: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  gapText: { fontSize: 14 },
  gapTextTight: { fontSize: 11.5 },
  choice: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: LINE, borderColor: COLORS.ink, boxShadow: hardShadow(4, SHOP.shade) },
  choiceTrain: { backgroundColor: COLORS.brand },
  choiceCentre: { backgroundColor: COLORS.glow },
  choiceOver: { borderColor: COLORS.card, boxShadow: `0px 0px 0px 2px ${COLORS.ink}`, zIndex: 1 },
  onGreen: { color: COLORS.onBrand },
  onGlow: { color: COLORS.ink },
  countTight: { fontSize: 14, lineHeight: 22 },
  plate: { flexShrink: 0, paddingHorizontal: 4, paddingTop: 3, paddingBottom: 1, borderRadius: 9, backgroundColor: COLORS.glow },
  fill: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  fillArt: { position: 'absolute', left: 0, bottom: 0 },
});
