/**
 * ألوان وأحجام مؤقتة للمرحلة 1. الفنان يستبدلها (docs/studio/ART.md).
 * لونا التخصص يختلفان في الإضاءة، مو بس في اللون: أزرق غامق وأصفر فاتح.
 */
import { Platform } from 'react-native';
import type { Skill } from '../engine/project';

export const COLORS = {
  bg: '#ECEEF1',
  card: '#FFFFFF',
  ink: '#16181D',
  inkSoft: '#5B616E',
  track: '#D3D7DE',
  slot: '#C9CED6',
  danger: '#C62828',
} as const;

export const SKILL_COLOR: Record<Skill, string> = {
  code: '#1F4FD1',
  art: '#F2C200',
};

/** لون الأيقونة فوق لون التخصص (تباين واضح). */
export const SKILL_INK: Record<Skill, string> = {
  code: '#FFFFFF',
  art: '#16181D',
};

/** أقل هدف لمس (نقطة). */
export const MIN_TOUCH = 48;

export const USE_NATIVE_DRIVER = Platform.OS !== 'web';
