/**
 * أيقونات مرسومة (SVG) بدل الصور والإيموجي. كل تخصص له شكل يختلف حتى بالأبيض والأسود:
 * البرمجة «</>» زوايا متناظرة، والرسم فرشاة مايلة.
 */
import { memo } from 'react';
import Svg, { Path, Polygon, Rect } from 'react-native-svg';
import type { Skill } from '../engine/project';
import { COLORS } from './theme';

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

/** نجوم الموظف: الممتلية حبر، والباقي حدود خفيفة (يبان إنه يقدر يكبر). */
export function Stars({ stars, max = 3, size = 14 }: { stars: number; max?: number; size?: number }) {
  const gap = size * 0.25;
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
            fill={on ? COLORS.ink : 'none'}
            stroke={on ? COLORS.ink : COLORS.track}
            strokeWidth={on ? 1 : 1.5}
            strokeLinejoin="round"
          />
        );
      })}
    </Svg>
  );
}

/** مظلّة الدكّان: خطوط خضراء وبيضاء بحافة مقوّسة. تتغير مع المقر في المرحلة 2. */
export function Awning({ width, height }: { width: number; height: number }) {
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
