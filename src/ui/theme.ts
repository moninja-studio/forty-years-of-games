/**
 * هوية «أربعين سنة ألعاب»: كل الألوان والخطوط والأحجام والحركة في ملف واحد.
 * المرجع: docs/studio/ART.md
 *
 * الفكرة: دكّان ألعاب في سوق سنة 1985 بأبوابه الخضراء المطلية، والقطع ألعاب بلاستيك
 * مقصوصة بحبر غامق وظل صلب (بدون تمويه)، كأنك تلمسها بيدك.
 */
import { Platform } from 'react-native';
import { Lalezar_400Regular } from '@expo-google-fonts/lalezar/400Regular';
import { BalooBhaijaan2_700Bold } from '@expo-google-fonts/baloo-bhaijaan-2/700Bold';
import type { Skill } from '../engine/project';
import type { Genre } from '../engine/run';

/** اللوحة الأساسية (5 ألوان) + الأبيض. التباين محسوب في ART.md. */
export const PALETTE = {
  /** حبر الدكّان: كل النصوص والحدود والظلال وحلقة الوقت. */
  ink: '#14302A',
  /** جص الجدار: الخلفية. */
  plaster: '#E0EDE6',
  /** أخضر الشبّاك: لون الدكّان (المظلة، الأزرار، ختم «ضربة!»). */
  shutter: '#1D7A55',
  /** كوبالت: البرمجة (غامق، L* ≈ 37). */
  cobalt: '#2445D6',
  /** عبّاد الشمس: الرسم (فاتح، L* ≈ 84). */
  sunflower: '#FFC93A',
  white: '#FFFFFF',
} as const;

export const COLORS = {
  bg: PALETTE.plaster,
  card: PALETTE.white,
  ink: PALETTE.ink,
  /** نص ثانوي: 7.3:1 على الأبيض و6.1:1 على الخلفية. */
  inkSoft: '#3F5C52',
  /** مسار الحلقات الفاضي. */
  track: '#B9CEC4',
  /** خانة فاضية في الشريط. */
  slot: '#D3E2DA',
  brand: PALETTE.shutter,
  onBrand: PALETTE.white,
} as const;

export const SKILL_COLOR: Record<Skill, string> = {
  code: PALETTE.cobalt,
  art: PALETTE.sunflower,
};

/** خلفية مكتب الموظف المناسب وقت السحب (نسخة فاتحة من لون التخصص). */
export const SKILL_TINT: Record<Skill, string> = {
  code: '#DCE3FB',
  art: '#FFEEC0',
};

/** لون الأيقونة فوق لون التخصص: أبيض على الكوبالت (7.3:1)، وحبر على الأصفر (9.2:1). */
export const SKILL_INK: Record<Skill, string> = {
  code: PALETTE.white,
  art: PALETTE.ink,
};

export const SKILL_NAME: Record<Skill, { task: string; person: string; personF: string }> = {
  code: { task: 'برمجة', person: 'مبرمج', personF: 'مبرمجة' },
  art: { task: 'رسم', person: 'رسّام', personF: 'رسّامة' },
};

export const GENRE_NAME: Record<Genre, string> = {
  racing: 'سباق',
  adventure: 'مغامرة',
  puzzle: 'ألغاز',
};

/**
 * الخطوط: ملفات محلية داخل التطبيق (ما تنحمّل من رابط وقت التشغيل).
 * - Lalezar: خط لافتات عريض، للأرقام الكبيرة والختم والأزرار.
 * - Baloo Bhaijaan 2 (Bold): مدوّر وواضح بالأحجام الصغيرة، للأسماء والعناوين.
 */
export const FONT_FILES = {
  Lalezar_400Regular,
  BalooBhaijaan2_700Bold,
};

export const FONTS = {
  display: 'Lalezar_400Regular',
  text: 'BalooBhaijaan2_700Bold',
} as const;

/** خط الحدود (حبر) والظل الصلب تحت القطع. */
export const LINE = 2.5;
export const HARD_SHADOW = 4;
export const hardShadow = (dy: number = HARD_SHADOW, color: string = PALETTE.ink) => `0px ${dy}px 0px ${color}`;

/** ارتفاع مظلة الدكّان فوق الشاشة. */
export const AWNING_H = 24;

/** أقل هدف لمس (نقطة). */
export const MIN_TOUCH = 48;

/** مدد الحركة (ملّي ثانية). */
export const MOTION = {
  /** المهمة تطير من الموظف للشريط. */
  flight: 480,
  /** نبضة القبول على الموظف. */
  accept: 380,
  /** نص قلبة ورقة الناقد. */
  flipHalf: 150,
  /** عداد المبيعات. */
  salesCount: 1400,
  /** ختم «ضربة!». */
  stamp: 260,
  /** الغلاف المختار يطلع ومهامه تنكب على الطاولة (والوقت يبدأ بعدها). */
  pour: 620,
  /** عداد الرواتب وهي تنخصم. */
  salariesCount: 1000,
  /** الغلاف يطير من التقييم للرف. */
  shelve: 620,
  /** سعر الدورة ينخصم من الرصيد. */
  spend: 450,
} as const;

/** آخر جزء من الوقت (0..1) تنبض فيه حلقة الوقت. */
export const URGENT_FRACTION = 0.2;

export const USE_NATIVE_DRIVER = Platform.OS !== 'web';
