import { memo } from 'react';
import Svg, { Circle } from 'react-native-svg';

interface Props {
  size: number;
  stroke: number;
  /** 0..1: كم من الحلقة ممتلي. */
  fraction: number;
  color: string;
  track: string;
}

/** حلقة تقدّم بسيطة تبدأ من فوق وتمشي مع عقارب الساعة. */
function RingBase({ size, stroke, fraction, color, track }: Props) {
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
          strokeLinecap="round"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - f)}
          transform={`rotate(-90 ${mid} ${mid})`}
        />
      )}
    </Svg>
  );
}

export const Ring = memo(RingBase);
