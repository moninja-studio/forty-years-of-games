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
import type { Era } from '../data/balance';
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
  /** طماطمي: الصوت، من 1993 (بين الاثنين، L* ≈ 62). */
  tomato: '#F2703C',
  /** عنّابي جلد الكتب: القصة، من 2001 (أغمق الأربعة، L* ≈ 21). بالأبيض والأسود الأربعة: 21، 37، 62، 84. */
  story: '#66100F',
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
  /** الضو: ليموني فاتح (L* 97). معناه واحد في كل اللعبة: «مكسب زيادة» (اللامع، واللمبة، وشحنة المحرك). دايم معه حد حبر، ΔE2000 عن أصفر الرسم 20. */
  glow: '#F3FF9E',
} as const;

/** الدكّان نفسه: ألوان المكان. كلها درجات من الجص والأخضر، عشان المكان يبقى ورا والقطع قدّام. */
export const SHOP = {
  /** نص الجدار التحتي المدهون (وزرة)، مثل دكاكين أول. نص ثانوي فوقه 5.3:1. */
  dado: '#CBE0D5',
  /** بلاط الأرضية: فاتح وغامق. */
  tile: '#D7E6DE',
  tileDark: '#B7D0C3',
  /** ظهر الرف ورا الأغلفة. */
  shelfBack: '#C2D8CC',
  /** واجهة المكتب (مكان الاسم والنجوم). */
  deskFront: '#EAF3EE',
  /** خشب المحل (بعد التوسعة): اللافتة، والرف، والحافة. أبيض فوقه 7.4:1. */
  wood: '#7A4A34',
  /** أرضية المحل: ألواح طويلة بدل البلاط. حبر فوقها 9.9:1 و8.1:1. النص الثانوي على الغامق 4.2:1، فممنوع. */
  plank: '#CBDCD2',
  plankDark: '#AFCABD',
  /** ورق جدار 1993: أشكال ملوّنة فاتحة جداً، عشان الكلام فوقها ينقرا (نص ثانوي 5.1:1 أو أكثر). */
  mural: ['#F2D6DE', '#C6E3DF', '#DDD2EE', '#DCE6BC'],
  /** دور في عمارة (بعد التوسعة الثانية): حديد مدهون بدل الخشب. أبيض فوقه 6.6:1. */
  steel: '#46606B',
  /** زجاج البرج، والمدينة تحته بدرجتين فاتحة جداً: الكلام يمر فوقها (نص ثانوي 5:1 أو أكثر). */
  glass: '#DAEAEF',
  city: '#C9DDE4',
  cityFar: '#D1E3E9',
  /** سجاد البرج: مربعات كبيرة قريبة من بعض. حبر فوقها 9:1 أو أكثر. */
  carpet: '#C6D7D8',
  carpetDark: '#B9CDCF',
  /** ليل الإفلاس: الجدار من برا، والرصيف أفتح منه عشان الأغلفة والشعر (حبر) يبانون عليه. */
  night: '#23443C',
  pavement: '#436057',
  /** خطوط الشبّاك الحديد. */
  shutterLine: '#155F42',
  /** ظل خفيف فوق الأسطح الفاتحة. */
  shade: 'rgba(20, 48, 42, 0.25)',
} as const;

/** ألوان مشهد غلاف: السما، والبعيد، والأرض، والغامق، والفاتح، والبارز. */
export interface CoverTone {
  sky: string;
  far: string;
  ground: string;
  deep: string;
  light: string;
  pop: string;
}

/**
 * لكل نوع عائلة لون وحدة (توتي للسباق، فيروزي للمغامرة، بنفسجي فاتح للألغاز، زيتوني للإيقاع، فضي مزرق للأدوار) بثلاث درجات
 * تختلف من لعبة للعبة.
 * كلها بعيدة عن الكوبالت والأصفر والطماطمي (ألوان التخصصات): الغلاف ما ينقرا «برمجة» أو «رسم» أو «صوت».
 */
export const COVER_TONES: Record<Genre, readonly [CoverTone, CoverTone, CoverTone]> = {
  racing: [
    { sky: '#F3A9BE', far: '#B23A66', ground: '#D85C86', deep: '#8C2A55', light: '#FBE3EA', pop: '#FFFFFF' },
    { sky: '#5E1B3D', far: '#3A0F27', ground: '#8C2A55', deep: '#3A0F27', light: '#F3A9BE', pop: '#FBE3EA' },
    { sky: '#FBE3EA', far: '#E58CA8', ground: '#C23A68', deep: '#8C2A55', light: '#FFFFFF', pop: '#D64577' },
  ],
  adventure: [
    { sky: '#BDE6E1', far: '#6FB9B6', ground: '#1F6F74', deep: '#0E3F46', light: '#F2FBFA', pop: '#FFFFFF' },
    { sky: '#57A8A8', far: '#2C7C80', ground: '#124D55', deep: '#0A2830', light: '#DDF3F0', pop: '#BDE6E1' },
    { sky: '#123F4A', far: '#1F6470', ground: '#0A2830', deep: '#0A2830', light: '#9AD5D0', pop: '#DDF3F0' },
  ],
  puzzle: [
    { sky: '#D9C8F0', far: '#C9B2EA', ground: '#B07FC0', deep: '#4A2A5E', light: '#FFFFFF', pop: '#EFE7F8' },
    { sky: '#4A2A5E', far: '#3E2352', ground: '#A36BB0', deep: '#2A1538', light: '#E6D8F6', pop: '#C4A8E4' },
    { sky: '#EFE7F8', far: '#E0D1F3', ground: '#C4A8E4', deep: '#54305F', light: '#FFFFFF', pop: '#B07FC0' },
  ],
  rhythm: [
    { sky: '#DCE7B8', far: '#A9BD6B', ground: '#7F9440', deep: '#33401A', light: '#F4F8E2', pop: '#FFFFFF' },
    { sky: '#33401A', far: '#5E7030', ground: '#7F9440', deep: '#1E2610', light: '#C5D48E', pop: '#F4F8E2' },
    { sky: '#F4F8E2', far: '#C5D48E', ground: '#8FA64E', deep: '#4A5A24', light: '#FFFFFF', pop: '#A9BD6B' },
  ],
  // فضي الدروع المزرق، ومعه ضو فانوس خوخي فاتح. تشبّعه قليل عن قصد، فما يقرب من الكوبالت
  rpg: [
    { sky: '#BCCFE0', far: '#8EA7BE', ground: '#667C8D', deep: '#2E3B48', light: '#EEF4F9', pop: '#FFE2CF' },
    { sky: '#33424F', far: '#566B7B', ground: '#74899A', deep: '#1E2730', light: '#A9BFD2', pop: '#FFE2CF' },
    { sky: '#FBEBE0', far: '#B3C6D7', ground: '#7F97AA', deep: '#3C4C5B', light: '#FFFFFF', pop: '#D5E1EC' },
  ],
};

/** وجوه الموظفين: بشرة، وحجاب. الشعر حبر والغترة بيضاء. */
export const FOLK = {
  skin: ['#F2CDA9', '#DDAA82', '#B98560'],
  scarf: ['#8C2A55', '#1F6F74', '#14302A', '#B98BC9'],
} as const;

export const SKILL_COLOR: Record<Skill, string> = {
  code: PALETTE.cobalt,
  art: PALETTE.sunflower,
  sound: PALETTE.tomato,
  story: PALETTE.story,
};

/** خلفية مكتب الموظف المناسب وقت السحب (نسخة فاتحة من لون التخصص). */
export const SKILL_TINT: Record<Skill, string> = {
  code: '#DCE3FB',
  art: '#FFEEC0',
  sound: '#FCDCCB',
  story: '#F0D5D6',
};

/** لون الأيقونة فوق لون التخصص: أبيض على الكوبالت (7.3:1) والعنّابي (12.7:1)، وحبر على الأصفر (9.2:1) والطماطمي (4.8:1). */
export const SKILL_INK: Record<Skill, string> = {
  code: PALETTE.white,
  art: PALETTE.ink,
  sound: PALETTE.ink,
  story: PALETTE.white,
};

export const SKILL_NAME: Record<Skill, { task: string; person: string; personF: string }> = {
  code: { task: 'برمجة', person: 'مبرمج', personF: 'مبرمجة' },
  art: { task: 'رسم', person: 'رسّام', personF: 'رسّامة' },
  sound: { task: 'صوت', person: 'مصمم صوت', personF: 'مصممة صوت' },
  story: { task: 'قصة', person: 'كاتب', personF: 'كاتبة' },
};

export const GENRE_NAME: Record<Genre, string> = {
  racing: 'سباق',
  adventure: 'مغامرة',
  puzzle: 'ألغاز',
  rhythm: 'إيقاع',
  rpg: 'أدوار',
};

/** المقرّات بترتيب HQS: «للمحل»، «الدور لك!». */
export const HQ_NAME = ['دكّان', 'محل', 'دور'] as const;

/** لون الرف والطاولة وحافة الجدار حسب المقر: مدهون أخضر، ثم خشب، ثم حديد. */
export const fixture = (hq: number): string => [COLORS.brand, SHOP.wood, SHOP.steel][Math.min(hq, 2)];

export const ERA_NAME: Record<Era['id'], string> = {
  pixel: 'عصر البكسل',
  music: 'عصر الألوان والموسيقى',
  depth: 'عصر الأبعاد',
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

/** ارتفاع مظلة الدكّان (أو لافتة المحل) فوق الشاشة. */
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
  /** عداد المبيعات (لمسة على الشاشة تختصره). */
  salesCount: 1100,
  /** العداد يوقف على المبيعات العادية هالوقت، وبعدها ينط لمرة ونص. */
  wantedPause: 400,
  wantedJump: 320,
  /** اللمعة تمر على الغلاف اللامع. */
  sheen: 700,
  /** ختم «ضربة!». */
  stamp: 260,
  /** الغلاف المختار يطلع ومهامه تنكب على الطاولة (والوقت يبدأ بعدها). */
  pour: 620,
  /** عداد الرواتب وهي تنخصم، موظف موظف. */
  salariesCount: 800,
  /** الغلاف يطير من التقييم للرف. */
  shelve: 620,
  /** المتدرب يرجع من لوحة الدورة لمكتبه. */
  comeBack: 560,
  /** ورقة التقويم تنقلب للشهر الجاي. */
  page: 260,
  /** عملة من غلاف يبيع للرصيد وقت الشغل. */
  income: 620,
  /** المكاتب تنزل من مكانها في الدكّان لمكانها في الصناعة. */
  settleDesks: 320,
  /** شبّاك الدكّان ينزل (إفلاس). */
  shutter: 620,
  /** سعر الدورة أو التوسعة ينخصم من الرصيد. */
  spend: 450,
  /** لافتة العصر الجديد تنزل فوق الرف، وتقعد لين تنقرا. */
  eraDelay: 900,
  eraStay: 3600,
  /** «آخر فرصة» تقعد لين تنقرا. */
  lastStay: 2600,
  /** النهاية: السنين تنعد وحدة وحدة. */
  yearsCount: 1100,
  /** التوسعة: الجدران تنفتح من النص، وبعدها المكاتب الجديدة تنزل، واللافتة تقعد لين تنقرا. */
  openWalls: 620,
  dealStay: 2100,
  /** النهاية: لعبة لعبة على الرف، والعداد يزيد مع كل ضربة. */
  tally: 170,
} as const;

/** آخر جزء من الوقت (0..1) تنبض فيه حلقة الوقت. */
export const URGENT_FRACTION = 0.2;

export const USE_NATIVE_DRIVER = Platform.OS !== 'web';
