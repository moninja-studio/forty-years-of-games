import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import { feel } from './feel';
import { LOGO } from './studioLogo';
import { FONTS, USE_NATIVE_DRIVER } from './theme';

/** النينجا ينزل وعيونه مقفلة، قبل اللمسة. */
const DROP = 420;
/** أوقات الانترو بالمللي ثانية، من اللمسة. الكلام والمؤثرات ملف واحد على نفس المواعيد: INTRO_AT في scripts/sounds/intro.mjs. */
const OPEN = 60;
const NAME = 320;
const SUB = 1180;
const WINK = 2030;
const LEAVE = 2450;
const FADE = 300;

/** المتصفح ما يسمح بصوت قبل أول لمسة، فننتظرها. في التطبيق الأصلي يبدأ لحاله. */
const waitsForTouch = Platform.OS === 'web';

interface Props {
  /** بدا يختفي: اللعبة تنركب تحته. */
  onLeave(): void;
  /** اختفى كله. */
  onDone(): void;
}

const to = (value: Animated.Value, toValue: number, duration: number, delay: number, easing = Easing.out(Easing.cubic)) =>
  Animated.timing(value, { toValue, duration, delay, easing, useNativeDriver: USE_NATIVE_DRIVER });

/** لون الصفحة حول اللعبة (هوامش النوتش) يصير بلون الانترو، ويرجع معه. */
export function usePageColor(on: boolean, background: string = LOGO.ink) {
  useEffect(() => {
    if (Platform.OS !== 'web' || !on) return;
    const doc = (globalThis as { document?: { body: { style: { background: string } }; documentElement: { style: { background: string } } } }).document;
    if (!doc) return;
    const styles = [doc.body.style, doc.documentElement.style];
    const before = styles.map((s) => s.background);
    styles.forEach((s) => (s.background = background));
    return () => styles.forEach((s, i) => (s.background = before[i]!));
  }, [background, on]);
}

/**
 * انترو الاستوديو أول ما تفتح اللعبة: النينجا ينزل نايم، تلمسه فتنفتح عيونه، وينقال الاسم وهو يطلع، يغمز، وتبدأ اللعبة.
 * اللمسة الثانية تتخطاه.
 */
export function Intro({ onLeave, onDone }: Props) {
  const { width, height } = useWindowDimensions();
  const [v] = useState(() => ({
    drop: new Animated.Value(0),
    eyes: new Animated.Value(0.12),
    wink: new Animated.Value(1),
    name: new Animated.Value(0),
    sub: new Animated.Value(0),
    ask: new Animated.Value(0),
    beat: new Animated.Value(0),
    all: new Animated.Value(1),
  }));
  const [playing, setPlaying] = useState(!waitsForTouch);
  const [leaving, setLeaving] = useState(false);
  const left = useRef(false);
  usePageColor(!leaving);

  const leave = useCallback(() => {
    if (left.current) return;
    left.current = true;
    setLeaving(true);
    onLeave();
    // يبقى فوق اللعبة شوي بعد ما يختفي: اللي يلمس بسرعة ما يختار لعبة بالغلط
    Animated.sequence([Animated.timing(v.all, { toValue: 0, duration: FADE, useNativeDriver: USE_NATIVE_DRIVER }), Animated.delay(300)]).start(onDone);
  }, [onDone, onLeave, v]);

  useEffect(() => {
    const drop = to(v.drop, 1, DROP, 0, Easing.out(Easing.back(1.6)));
    drop.start();
    return () => drop.stop();
  }, [v]);

  // «المس الشاشة» تنبض لين يلمس
  useEffect(() => {
    if (playing) return;
    const ask = Animated.sequence([
      to(v.ask, 1, 300, DROP + 200),
      // الحلقة ترجع لأول قيمة كل لفة، فلها قيمتها لحالها
      Animated.loop(Animated.sequence([to(v.beat, 1, 700, 300, Easing.inOut(Easing.quad)), to(v.beat, 0, 700, 0, Easing.inOut(Easing.quad))])),
    ]);
    ask.start();
    return () => ask.stop();
  }, [playing, v]);

  useEffect(() => {
    if (!playing) return;
    const show = Animated.parallel([
      to(v.ask, 0, 120, 0),
      to(v.eyes, 1, 160, OPEN),
      to(v.name, 1, 380, NAME),
      to(v.sub, 1, 260, SUB),
      Animated.sequence([to(v.wink, 0.1, 90, WINK), to(v.wink, 1, 130, 70)]),
    ]);
    show.start();
    const timer = setTimeout(leave, LEAVE);
    return () => {
      clearTimeout(timer);
      show.stop();
    };
  }, [leave, playing, v]);

  // التطبيق الأصلي ما ينتظر لمسة، فصوته يبدأ مع العرض
  useEffect(() => {
    if (!waitsForTouch) feel.intro();
  }, []);

  const onPress = () => {
    if (playing) {
      feel.introCut();
      return leave();
    }
    feel.intro();
    setPlaying(true);
  };

  const wordW = Math.min(width * 0.78, 340, height * 0.6);
  const wordH = (wordW * LOGO.wordH) / LOGO.wordW;
  const face = Math.min(wordW * 0.72, height * 0.34);
  const subW = wordW * 0.42;
  // العيون: كل وحدة طبقة لحالها عشان تنغلق حول وسطها. الأرقام من لوحة 512
  const eye = (cx: number, r: number) => ({ position: 'absolute' as const, left: ((cx - r) / 512) * face, top: ((305 - r) / 512) * face, width: ((2 * r) / 512) * face, height: ((2 * r) / 512) * face });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity: v.all }]} testID="intro">
      <Pressable style={styles.fill} onPress={onPress} accessibilityRole="button" accessibilityLabel={playing ? 'MoNinja Studio' : 'MoNinja Studio، المس الشاشة'} testID="intro-skip">
        <Animated.View
          style={{
            width: face,
            height: face,
            direction: 'ltr',
            opacity: v.drop.interpolate({ inputRange: [0, 0.3], outputRange: [0, 1], extrapolate: 'clamp' }),
            transform: [{ translateX: -face * 0.02 }, { translateY: v.drop.interpolate({ inputRange: [0, 1], outputRange: [-height * 0.3, 0] }) }],
          }}
        >
          <Svg width={face} height={face} viewBox="0 0 512 512">
            <Defs>
              <ClipPath id="intro-head">
                <Path d={LOGO.head} />
              </ClipPath>
            </Defs>
            <Path d={LOGO.head} fill={LOGO.red} />
            <G clipPath="url(#intro-head)">
              <Path d={LOGO.band} fill={LOGO.bone} />
            </G>
            <Path d={LOGO.tail} fill={LOGO.bone} />
            <Path d={LOGO.face} fill={LOGO.bone} stroke={LOGO.bone} strokeWidth={28} strokeLinejoin="round" />
          </Svg>
          <Animated.View style={[eye(181, 35), { transform: [{ scaleY: v.eyes }] }]}>
            <Svg width="100%" height="100%" viewBox="0 0 70 70">
              <Rect x={0} y={23} width={70} height={24} rx={5} fill={LOGO.ink} />
              <Rect x={23} y={0} width={24} height={70} rx={5} fill={LOGO.ink} />
            </Svg>
          </Animated.View>
          <Animated.View style={[eye(331, 32), { transform: [{ scaleY: Animated.multiply(v.eyes, v.wink) }] }]}>
            <Svg width="100%" height="100%" viewBox="0 0 64 64">
              <Circle cx={32} cy={32} r={32} fill={LOGO.ink} />
            </Svg>
          </Animated.View>
        </Animated.View>
        {/* الاسم ينكشف من اليسار لليمين: النافذة تمشي، والحروف واقفة مكانها */}
        <Animated.View style={[styles.window, { width: wordW, height: wordH, marginTop: face * 0.02, transform: [{ translateX: v.name.interpolate({ inputRange: [0, 1], outputRange: [-wordW, 0] }) }] }]}>
          <Animated.View style={{ transform: [{ translateX: v.name.interpolate({ inputRange: [0, 1], outputRange: [wordW, 0] }) }] }}>
            <Svg width={wordW} height={wordH} viewBox={`0 0 ${LOGO.wordW} ${LOGO.wordH}`}>
              <Path d={LOGO.word} fill={LOGO.bone} />
            </Svg>
          </Animated.View>
        </Animated.View>
        <Animated.View style={{ marginTop: wordH * 0.12, opacity: v.sub }}>
          <Svg width={subW} height={(subW * LOGO.subH) / LOGO.subW} viewBox={`0 0 ${LOGO.subW} ${LOGO.subH}`}>
            <Path d={LOGO.sub} fill={LOGO.bone} />
          </Svg>
        </Animated.View>
        <Animated.Text style={[styles.ask, { bottom: height * 0.12, opacity: Animated.multiply(v.ask, v.beat.interpolate({ inputRange: [0, 1], outputRange: [1, 0.45] })) }]}>المس الشاشة</Animated.Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: LOGO.ink, zIndex: 10 },
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  ask: { position: 'absolute', fontFamily: FONTS.display, fontSize: 20, lineHeight: 32, color: LOGO.bone },
  window: { overflow: 'hidden' },
});
