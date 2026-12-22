/**
 * وش ينرسم على غلاف كل لعبة. الغلاف يرسم اسمه: «برق الصحراء» = صاعقة وكثبان وصبّار.
 * الكلمة الثانية هي المكان، والأولى هي التفصيل (في الألغاز بالعكس: الأولى هي اللغز).
 * والدرجة والاتجاه والرقم من الاسم والسنة، فنفس الاسم في جولة ثانية يطلع بغلاف ثاني.
 *
 * منطق نقي بدون React Native عشان ينختبر في Jest (كل كلمة في gameNames.ts لازم لها رسمة).
 */
import type { Genre } from '../engine/run';

export type RaceView = 'desert' | 'night' | 'dunes' | 'mountain' | 'coast' | 'valley' | 'storm' | 'dawn';
export type RaceExtra = 'bolt' | 'flag' | 'dust' | 'wheel' | 'wind' | 'sign' | 'rally' | 'turn';
export type QuestView = 'castle' | 'island' | 'oasis' | 'cave' | 'tower' | 'ship' | 'ruins' | 'forest';
export type QuestExtra = 'keyhole' | 'chest' | 'shield' | 'walker' | 'trail' | 'steps' | 'gate' | 'sparks';
export type PuzzleView = 'piece' | 'maze' | 'cubes' | 'key' | 'box' | 'rings' | 'sort' | 'threads' | 'doors';
export type PuzzleExtra = 'mirror' | 'dots' | 'digits' | 'shadow' | 'stars' | 'clocks' | 'letters' | 'glass' | 'none';
export type BeatView = 'rain' | 'wave' | 'moon' | 'train' | 'clouds' | 'birds' | 'alley' | 'planets';
export type BeatExtra = 'note' | 'melody' | 'bars' | 'echo' | 'drums' | 'strings' | 'taps' | 'hum';
export type RoleView = 'fog' | 'hills' | 'palms' | 'sunset' | 'springs' | 'haze' | 'valleys' | 'gems';
export type RoleExtra = 'knight' | 'tale' | 'heir' | 'crown' | 'path' | 'scroll' | 'sage' | 'friends';

interface Look {
  /** درجة اللون داخل عائلة النوع. */
  tone: 0 | 1 | 2;
  flip: boolean;
  /** مكان الشمس أو السيارة: يمين، أو نص، أو يسار. */
  shift: -1 | 0 | 1;
  /** رقم من 11 إلى 99: لوحة السيارة، وأرقام الألغاز. */
  number: number;
}
export type CoverSpec = Look &
  (
    | { genre: 'racing'; view: RaceView; extra: RaceExtra }
    | { genre: 'adventure'; view: QuestView; extra: QuestExtra }
    | { genre: 'puzzle'; view: PuzzleView; extra: PuzzleExtra }
    | { genre: 'rhythm'; view: BeatView; extra: BeatExtra }
    | { genre: 'rpg'; view: RoleView; extra: RoleExtra }
  );

export const RACE_VIEW: Record<string, RaceView> = {
  الصحراء: 'desert', الليل: 'night', الكثبان: 'dunes', الجبل: 'mountain',
  الساحل: 'coast', الوادي: 'valley', العاصفة: 'storm', الفجر: 'dawn',
};
export const RACE_EXTRA: Record<string, RaceExtra> = {
  برق: 'bolt', سباق: 'flag', غبار: 'dust', عجلات: 'wheel',
  ريح: 'wind', طريق: 'sign', رالي: 'rally', منعطف: 'turn',
};
export const QUEST_VIEW: Record<string, QuestView> = {
  القلعة: 'castle', الجزيرة: 'island', الواحة: 'oasis', المغارة: 'cave',
  البرج: 'tower', البحار: 'ship', الأطلال: 'ruins', الغابة: 'forest',
};
export const QUEST_EXTRA: Record<string, QuestExtra> = {
  سر: 'keyhole', كنز: 'chest', حارس: 'shield', رحلة: 'walker',
  خريطة: 'trail', أثر: 'steps', بوابة: 'gate', أسطورة: 'sparks',
};
export const PUZZLE_VIEW: Record<string, PuzzleView> = {
  متاهة: 'maze', مكعبات: 'cubes', مفاتيح: 'key', صندوق: 'box',
  دوائر: 'rings', ترتيب: 'sort', خيوط: 'threads', أبواب: 'doors',
};
export const PUZZLE_EXTRA: Record<string, PuzzleExtra> = {
  المرايا: 'mirror', الألوان: 'dots', الأرقام: 'digits', الظلال: 'shadow',
  النجوم: 'stars', الساعات: 'clocks', الحروف: 'letters', الزجاج: 'glass',
};
export const BEAT_VIEW: Record<string, BeatView> = {
  المطر: 'rain', الموج: 'wave', القمر: 'moon', القطار: 'train',
  الغيوم: 'clouds', العصافير: 'birds', الحارة: 'alley', الكواكب: 'planets',
};
export const BEAT_EXTRA: Record<string, BeatExtra> = {
  نغمة: 'note', لحن: 'melody', إيقاع: 'bars', صدى: 'echo',
  طبول: 'drums', أوتار: 'strings', نقرات: 'taps', دندنة: 'hum',
};

export const ROLE_VIEW: Record<string, RoleView> = {
  الضباب: 'fog', التلال: 'hills', النخيل: 'palms', الغروب: 'sunset',
  الينابيع: 'springs', الغمام: 'haze', الوديان: 'valleys', الفيروز: 'gems',
};
export const ROLE_EXTRA: Record<string, RoleExtra> = {
  فارس: 'knight', حكاية: 'tale', وريث: 'heir', تاج: 'crown',
  درب: 'path', وصية: 'scroll', حكيم: 'sage', رفاق: 'friends',
};

/** FNV-1a: رقم ثابت من نص. */
export function hashText(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  h ^= h >>> 15;
  return h >>> 0;
}

/** غلاف النوع قبل ما يصير له اسم (وضع الاختيار): نفسه دايماً، عشان ينحفظ. */
const BLANK: Record<Genre, CoverSpec> = {
  racing: { genre: 'racing', view: 'mountain', extra: 'flag', tone: 0, flip: false, shift: 0, number: 85 },
  adventure: { genre: 'adventure', view: 'castle', extra: 'trail', tone: 0, flip: false, shift: 1, number: 85 },
  puzzle: { genre: 'puzzle', view: 'piece', extra: 'none', tone: 0, flip: false, shift: 0, number: 85 },
  rhythm: { genre: 'rhythm', view: 'clouds', extra: 'melody', tone: 0, flip: false, shift: 0, number: 85 },
  rpg: { genre: 'rpg', view: 'hills', extra: 'knight', tone: 0, flip: false, shift: 0, number: 85 },
};

export function coverSpec(genre: Genre, name?: string, year = 0): CoverSpec {
  if (name === undefined) return BLANK[genre];
  const h = hashText(`${name}|${year}`);
  const [first = '', second = ''] = name.split(' ');
  const look: Look = {
    tone: (h % 3) as Look['tone'],
    flip: ((h >>> 4) & 1) === 1,
    shift: (((h >>> 6) % 3) - 1) as Look['shift'],
    number: 11 + ((h >>> 9) % 89),
  };
  if (genre === 'racing') {
    const view = RACE_VIEW[second] ?? 'mountain';
    // الليل ليل، والفجر وردي: الباقي بأي درجة
    const tone = view === 'night' ? 1 : view === 'dawn' ? 0 : look.tone;
    return { ...look, tone, genre, view, extra: RACE_EXTRA[first] ?? 'flag' };
  }
  if (genre === 'adventure') return { ...look, genre, view: QUEST_VIEW[second] ?? 'castle', extra: QUEST_EXTRA[first] ?? 'trail' };
  if (genre === 'rhythm') return { ...look, genre, view: BEAT_VIEW[second] ?? 'clouds', extra: BEAT_EXTRA[first] ?? 'melody' };
  if (genre === 'rpg') return { ...look, genre, view: ROLE_VIEW[second] ?? 'hills', extra: ROLE_EXTRA[first] ?? 'knight' };
  return { ...look, genre, view: PUZZLE_VIEW[first] ?? 'piece', extra: PUZZLE_EXTRA[second] ?? 'none' };
}
