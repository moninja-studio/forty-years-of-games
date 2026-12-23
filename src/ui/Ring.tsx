import { memo } from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

interface Props {
  size: number;
  stroke: number;
  /** 0..1: كم من الحلقة ممتلي. */
  fraction: number;
  color: string;
  track: string;
  /** تنقسم لهذا العدد من القطع: خطوط بين القطع بلون cutColor. */
  cuts?: number;
  cutColor?: string;
}

/** خطوط قصيرة من الداخل للخارج عند كل قطعة. */
function spokes(mid: number, from: number, to: number, n: number): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const [x, y] = [Math.sin((i * 2 * Math.PI) / n), -Math.cos((i * 2 * Math.PI) / n)];
    d += `M${(mid + from * x).toFixed(1)} ${(mid + from * y).toFixed(1)}L${(mid + to * x).toFixed(1)} ${(mid + to * y).toFixed(1)}`;
  }
  return d;
}

/** حلقة تقدّم بسيطة تبدأ من فوق وتمشي مع عقارب الساعة. */
function RingBase({ size, stroke, fraction, color, track, cuts = 0, cutColor }: Props) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, fraction));
  const mid = size / 2;
  return (
    <Svg width={size} height={size} pointerEvents="none">
      <Circle cx={mid} cy={mid} r={r} stroke={track} strokeWidth={stroke} fill="none" />
      {f > 0 && (
        <Circle
          cx={mid}
          cy={mid}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap={cuts ? 'butt' : 'round'}
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - f)}
          transform={`rotate(-90 ${mid} ${mid})`}
        />
      )}
      {cuts > 0 && <Path d={spokes(mid, r - stroke / 2 - 1, r + stroke / 2 + 1, cuts)} stroke={cutColor} strokeWidth={Math.max(2, size * 0.014)} />}
    </Svg>
  );
}

export const Ring = memo(RingBase);
