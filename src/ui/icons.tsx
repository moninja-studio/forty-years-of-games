/**
 * أيقونات مرسومة (SVG) بدل الصور والإيموجي. كل تخصص له شكل يختلف حتى بالأبيض والأسود:
 * البرمجة «</>» زوايا متناظرة، والرسم فرشاة مايلة.
 */
import { memo } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path, Polygon, Rect } from 'react-native-svg';
import type { Skill } from '../engine/project';
import type { Genre } from '../engine/run';
import { AWNING_H, COLORS } from './theme';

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
  // فرشاة: مقبض مايل وطرف مدوّر
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <Path d="M20.9 3.1c-.8-.8-2-.8-2.8 0l-8.2 8.4 2.6 2.6 8.4-8.2c.8-.8.8-2 0-2.8z" fill={color} />
      <Path d="M8.6 12.9c-2 0-3.6 1.6-3.6 3.6 0 1.5-1 2.4-2.4 2.6 1.1 1.4 2.9 2.1 4.7 2.1 2.6 0 4.6-2 4.6-4.6 0-.6-.1-1.1-.3-1.5l-3-2.2z" fill={color} />
    </Svg>
  );
}

export const SkillIcon = memo(SkillIconBase);

/** أيقونة النوع: سيارة، أو خريطة، أو قطعة ألغاز. مليانة عشان تختلف عن أيقونات التخصص المرسومة بخط. */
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

/** مظلّة الدكّان: خطوط خضراء وبيضاء بحافة مقوّسة. تتغير مع المقر. */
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

/** المظلة ثابتة فوق كل شاشة: كل شي يصير في نفس الدكّان. */
export function ShopAwning() {
  const { width } = useWindowDimensions();
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: AWNING_H, pointerEvents: 'none' }}>
      <Awning width={width} height={AWNING_H} />
    </View>
  );
}
