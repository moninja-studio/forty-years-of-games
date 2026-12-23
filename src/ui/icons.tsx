/**
 * أيقونات مرسومة (SVG) بدل الصور والإيموجي. كل تخصص له شكل يختلف حتى بالأبيض والأسود:
 * البرمجة «</>» زوايا متناظرة، والرسم فرشاة مايلة، والصوت نوتة، والقصة كتاب مفتوح.
 */
import { memo } from 'react';
import { Animated, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Polygon, Rect } from 'react-native-svg';
import type { Skill } from '../engine/project';
import type { Genre } from '../engine/run';
import { AWNING_H, COLORS, FONTS, LINE, SHOP } from './theme';

interface IconProps {
  skill: Skill;
  size: number;
  color: string;
}

function SkillIconBase({ skill, size, color }: IconProps) {
  if (skill === 'code') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
        <Path
          d="M8 6.5 2.8 12 8 17.5M16 6.5l5.2 5.5-5.2 5.5M13.6 4.2l-3.2 15.6"
          stroke={color}
          strokeWidth={2.9}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </Svg>
    );
  }
  // نوتة: راسين وعمودين بينهم خط
  if (skill === 'sound') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
        <Path d="M8.7 17.6V5.4l11-2.2v12.2" stroke={color} strokeWidth={2.7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Path d="M8.7 5.4l11-2.2v3.9l-11 2.2z" fill={color} />
        <Ellipse cx={6} cy={18} rx={4} ry={3.2} fill={color} />
        <Ellipse cx={17} cy={15.8} rx={4} ry={3.2} fill={color} />
      </Svg>
    );
  }
  // كتاب مفتوح: صفحتين مليانة، وبينهم فراغ
  if (skill === 'story') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
        <Path d="M10.9 7.2C8.6 5.2 5.4 4.7 2.2 5.2V18c3.2-.5 6.4 0 8.7 2zM13.1 7.2c2.3-2 5.5-2.5 8.7-2V18c-3.2-.5-6.4 0-8.7 2z" fill={color} />
      </Svg>
    );
  }
  // فرشاة: مقبض مايل وطرف مدوّر
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <Path d="M20.9 3.1c-.8-.8-2-.8-2.8 0l-8.2 8.4 2.6 2.6 8.4-8.2c.8-.8.8-2 0-2.8z" fill={color} />
      <Path d="M8.6 12.9c-2 0-3.6 1.6-3.6 3.6 0 1.5-1 2.4-2.4 2.6 1.1 1.4 2.9 2.1 4.7 2.1 2.6 0 4.6-2 4.6-4.6 0-.6-.1-1.1-.3-1.5l-3-2.2z" fill={color} />
    </Svg>
  );
}

export const SkillIcon = memo(SkillIconBase);

/** أيقونة النوع: سيارة، أو خريطة، أو قطعة ألغاز، أو طبلة، أو درع. مليانة عشان تختلف عن أيقونات التخصص المرسومة بخط. */
function GenreIconBase({ genre, size, color = COLORS.ink, hole = COLORS.card }: { genre: Genre; size: number; color?: string; hole?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      {genre === 'racing' && (
        <>
          <Path
            d="M1.6 15.6v-2.9c0-.9.6-1.7 1.5-1.9l3.2-.7 2.9-3.5c.4-.5 1-.8 1.7-.8h4.2c.7 0 1.3.3 1.7.9l2.3 3.5 1.9.5c.9.2 1.5 1 1.5 1.9v3c0 .7-.5 1.2-1.2 1.2H2.8c-.7 0-1.2-.5-1.2-1.2z"
            fill={color}
          />
          <Path d="M9 10.1 11 7.6h1.6v2.5zM14.1 7.6h1.1l1.6 2.5h-2.7z" fill={hole} />
          <Circle cx={6.6} cy={16.6} r={3} fill={color} stroke={hole} strokeWidth={1.2} />
          <Circle cx={17.4} cy={16.6} r={3} fill={color} stroke={hole} strokeWidth={1.2} />
        </>
      )}
      {genre === 'adventure' && (
        <>
          <Path d="M2.4 6.6 9 4l6 2.6L21.6 4v13.4L15 20l-6-2.6L2.4 20z" fill={color} stroke={color} strokeWidth={1.4} strokeLinejoin="round" />
          <Path d="M9 5.2v11.2M15 7.6v11.2" stroke={hole} strokeWidth={1.1} />
          <Path d="m17 9.4 2.8 2.8M19.8 9.4 17 12.2M4.8 14.6l1.6-1.4M10.6 12.2l2.4.8" stroke={hole} strokeWidth={1.5} strokeLinecap="round" />
        </>
      )}
      {genre === 'puzzle' && (
        <Path
          d="M3 8.6c0-.7.5-1.2 1.2-1.2h3.6c.5 0 .7-.5.5-.9a2.9 2.9 0 1 1 5.2 0c-.2.4 0 .9.5.9h3c.7 0 1.2.5 1.2 1.2v2.8c0 .5.5.7.9.5a2.9 2.9 0 1 1 0 5.2c-.4-.2-.9 0-.9.5v2.6c0 .7-.5 1.2-1.2 1.2H4.2c-.7 0-1.2-.5-1.2-1.2z"
          fill={color}
        />
      )}
      {genre === 'rpg' && (
        <>
          <Path d="M12 1.6 21 4.4v7.8c0 5-3.6 8.4-9 10.2-5.4-1.8-9-5.2-9-10.2V4.4z" fill={color} />
          <Path d="M12 5.8 16.6 12 12 18.2 7.4 12z" fill={hole} />
        </>
      )}
      {genre === 'rhythm' && (
        <>
          <Path d="M3 1.8 10 7.4M21 1.8 14 7.4" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
          <Path d="M2.6 10.4v7.4c0 2.2 4.2 4 9.4 4s9.4-1.8 9.4-4v-7.4z" fill={color} />
          <Ellipse cx={12} cy={10.4} rx={9.4} ry={3.8} fill={hole} stroke={color} strokeWidth={1.8} />
          <Path d="M4.6 14.4 8.4 20.2 12 15.4 15.6 20.2 19.4 14.4" stroke={hole} strokeWidth={1.4} strokeLinejoin="round" fill="none" />
        </>
      )}
    </Svg>
  );
}

export const GenreIcon = memo(GenreIconBase);

/** المسافة من نجمة للنجمة اللي بعدها. */
export const starStep = (size: number) => size * 1.25;

/** نجوم الموظف: الممتلية حبر، والباقي حدود خفيفة (يبان إنه يقدر يكبر). */
export function Stars({ stars, max = 3, size = 14, color = COLORS.ink, empty = COLORS.track }: { stars: number; max?: number; size?: number; color?: string; empty?: string }) {
  const gap = starStep(size) - size;
  const w = max * size + (max - 1) * gap;
  const pts = (x: number) => {
    const c = size / 2;
    const r1 = size / 2;
    const r2 = r1 * 0.45;
    const out: string[] = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? r1 : r2;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      out.push(`${(x + c + r * Math.cos(a)).toFixed(2)},${(c + r * Math.sin(a) + size * 0.04).toFixed(2)}`);
    }
    return out.join(' ');
  };
  return (
    <Svg width={w} height={size} pointerEvents="none">
      {Array.from({ length: max }, (_, i) => {
        // يبدأ من اليمين (عربي)
        const x = w - size - i * (size + gap);
        const on = i < stars;
        return (
          <Polygon
            key={i}
            points={pts(x)}
            fill={on ? color : 'none'}
            stroke={on ? color : empty}
            strokeWidth={on ? 1 : 1.5}
            strokeLinejoin="round"
          />
        );
      })}
    </Svg>
  );
}

/** لمبة الأبحاث. on = منوّرة. */
export function LampIcon({ size, on = true }: { size: number; on?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <Path d="M12 1.8a7.4 7.4 0 0 0-4.3 13.4c.7.6 1.1 1.2 1.1 2h6.4c0-.8.4-1.4 1.1-2A7.4 7.4 0 0 0 12 1.8z" fill={on ? COLORS.glow : COLORS.slot} stroke={COLORS.ink} strokeWidth={1.9} strokeLinejoin="round" />
      <Path d="M9.4 19.6h5.2M10.4 22.2h3.2" stroke={COLORS.ink} strokeWidth={2} strokeLinecap="round" />
      {on && <Path d="M9.4 9.4l2.6 2 2.6-2M12 11.4v5" stroke={COLORS.ink} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />}
    </Svg>
  );
}

/** المحرك: ترس وفيه صاعقة. */
export function EngineIcon({ size, color = COLORS.ink, hole = COLORS.card }: { size: number; color?: string; hole?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <Path d="M12 1.6v20.8M1.6 12h20.8M4.7 4.7l14.6 14.6M19.3 4.7 4.7 19.3" stroke={color} strokeWidth={4.2} />
      <Circle cx={12} cy={12} r={7.8} fill={color} />
      <Path d="M13.2 6.8 8.6 13h3l-1 4.4 4.8-6.4h-3z" fill={hole} />
    </Svg>
  );
}

/** قفل: الشي مقفول الحين. */
export function LockIcon({ size, color = COLORS.ink }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <Path d="M7 11V7.5a5 5 0 0 1 10 0V11" stroke={color} strokeWidth={2.8} fill="none" />
      <Rect x={4} y={10.5} width={16} height={11} rx={2.4} fill={color} />
    </Svg>
  );
}

/** مظلّة الدكّان: خطوط خضراء وبيضاء بحافة مقوّسة. */
function Awning({ width, height }: { width: number; height: number }) {
  const stripe = 26;
  const band = height * 0.62;
  const r = Math.min(stripe / 2, height - band);
  const n = Math.ceil(width / stripe) + 1;
  // نبدأ من النص عشان تكون متناظرة
  const start = width / 2 - (Math.ceil(n / 2) * stripe);
  const items = [];
  for (let i = 0; i < n; i++) {
    const x = start + i * stripe;
    const fill = i % 2 === 0 ? COLORS.brand : COLORS.card;
    items.push(<Rect key={`b${i}`} x={x} y={0} width={stripe} height={band} fill={fill} />);
    items.push(
      <Path
        key={`s${i}`}
        d={`M${x} ${band} a${stripe / 2} ${r} 0 0 0 ${stripe} 0z`}
        fill={fill}
        stroke={COLORS.ink}
        strokeWidth={1.5}
      />,
    );
  }
  return (
    <Svg width={width} height={height} pointerEvents="none">
      {items}
      <Rect x={0} y={band - 0.75} width={width} height={1.5} fill={COLORS.ink} />
    </Svg>
  );
}

/** لافتة المحل: خشب عريض بإطار. اللي فوق راسك تغيّر، يعني المكان تغيّر. */
function ShopSign() {
  return (
    <View style={styles.sign}>
      <Text style={styles.signText}>استوديو الألعاب</Text>
    </View>
  );
}

/** لمبات الأدوار على اليمين: دورك هو المنوّر. */
const FLOORS = 5;
const YOUR_FLOOR = 3;

/** لافتة الدور: حديد فوقها لوحة بيضاء مثبّتة، ولمبات المصعد جنبها (اليسار لزر الكتم). */
function TowerSign() {
  return (
    <View style={[styles.sign, styles.steel]}>
      <View style={styles.plate}>
        <Text style={[styles.signText, styles.plateText]}>استوديو الألعاب</Text>
      </View>
      <View style={styles.lift}>
        <Svg width={46} height={12} viewBox="0 0 46 12" pointerEvents="none">
          {Array.from({ length: FLOORS }, (_, i) => (
            <Circle key={i} cx={5 + i * 9} cy={6} r={i === YOUR_FLOOR ? 4 : 2.6} fill={i === YOUR_FLOOR ? COLORS.card : COLORS.ink} stroke={COLORS.ink} strokeWidth={i === YOUR_FLOOR ? 1.6 : 0} />
          ))}
        </Svg>
      </View>
    </View>
  );
}

const SignOf = ({ hq }: { hq: number }) => (hq > 1 ? <TowerSign /> : <ShopSign />);

/** اللي فوق كل شاشة: مظلة الدكّان، وبعد التوسعة لافتة المحل، وبعدها لوحة الدور. hq = رقم المقر. drop (0..1) = توّه وسّع: اللي قبله ينشال واللافتة تنزل مكانها. */
export function ShopTop({ hq, drop }: { hq: number; drop?: Animated.Value | null }) {
  const { width } = useWindowDimensions();
  const slide = (outputRange: number[]) => drop && { transform: [{ translateY: drop.interpolate({ inputRange: [0, 0.35, 1], outputRange }) }] };
  return (
    <View testID={`hq-${hq}`} style={styles.top}>
      {(hq === 0 || drop) && (
        <Animated.View style={[styles.fill, slide([0, -AWNING_H - 12, -AWNING_H - 12])]}>
          {hq > 1 ? <SignOf hq={hq - 1} /> : <Awning width={width} height={AWNING_H} />}
        </Animated.View>
      )}
      {hq > 0 && (
        <Animated.View style={[styles.fill, slide([-AWNING_H - 12, -AWNING_H - 12, 0])]}>
          <SignOf hq={hq} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0, height: AWNING_H, pointerEvents: 'none' },
  fill: { ...StyleSheet.absoluteFill },
  sign: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: LINE,
    borderTopWidth: 0,
    borderColor: COLORS.ink,
    backgroundColor: SHOP.wood,
  },
  steel: { backgroundColor: SHOP.steel },
  plate: { height: 19, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 4, borderWidth: 2, borderColor: COLORS.ink, backgroundColor: COLORS.card },
  plateText: { fontSize: 14, lineHeight: 19, color: COLORS.ink },
  lift: { position: 'absolute', right: 12, top: 0, bottom: 0, justifyContent: 'center' },
  signText: { fontFamily: FONTS.display, fontSize: 15, lineHeight: 20, color: COLORS.card },
});
