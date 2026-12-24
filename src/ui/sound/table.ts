// ملف مولّد من scripts/sounds.mjs. لا تعدّله بيدك.

/** كل حدث: ملفاته (نسخ تتبدل) ومدته بالثواني. */
export const SOUNDS = {
  'intro': { files: ['intro'], seconds: 2.25 },
  'pick': { files: ['pick-1', 'pick-2', 'pick-3'], seconds: 0.05 },
  'match': { files: ['match-1', 'match-2', 'match-3', 'match-4', 'match-5', 'match-6', 'match-7', 'match-8'], seconds: 0.3 },
  'off': { files: ['off-1', 'off-2', 'off-3'], seconds: 0.11 },
  'reject': { files: ['reject-1', 'reject-2'], seconds: 0.25 },
  'land': { files: ['land-1', 'land-2', 'land-3'], seconds: 0.08 },
  'tick': { files: ['tick-1', 'tick-2'], seconds: 0.09 },
  'timeup': { files: ['timeup'], seconds: 0.75 },
  'done': { files: ['done'], seconds: 0.42 },
  'pour': { files: ['pour'], seconds: 0.66 },
  'flip': { files: ['flip-1', 'flip-2', 'flip-3'], seconds: 0.25 },
  'tv': { files: ['tv-1', 'tv-2'], seconds: 0.26 },
  'sales': { files: ['sales'], seconds: 1.2 },
  'pay': { files: ['pay-1', 'pay-2'], seconds: 0.09 },
  'hit': { files: ['hit'], seconds: 1.3 },
  'plain': { files: ['plain'], seconds: 0.4 },
  'broke': { files: ['broke'], seconds: 0.8 },
  'shelve': { files: ['shelve'], seconds: 0.2 },
  'year': { files: ['year'], seconds: 0.3 },
  'train': { files: ['train'], seconds: 0.34 },
  'graduate': { files: ['graduate'], seconds: 0.6 },
  'hire': { files: ['hire'], seconds: 0.75 },
  'risk': { files: ['risk'], seconds: 0.36 },
  'walls': { files: ['walls'], seconds: 1 },
  'sign': { files: ['sign'], seconds: 1.1 },
  'floor': { files: ['floor'], seconds: 1 },
  'era': { files: ['era'], seconds: 3.2 },
  'era-2001': { files: ['era-2001'], seconds: 3.2 },
  'centre': { files: ['centre'], seconds: 0.8 },
  'send': { files: ['send'], seconds: 0.32 },
  'home': { files: ['home'], seconds: 0.32 },
  'lamp': { files: ['lamp-1', 'lamp-2', 'lamp-3', 'lamp-4'], seconds: 0.17 },
  'engine': { files: ['engine'], seconds: 0.2 },
  'level': { files: ['level'], seconds: 0.88 },
  'part': { files: ['part-1', 'part-2', 'part-3'], seconds: 0.5 },
  'ready': { files: ['ready'], seconds: 2.95 },
  'dock': { files: ['dock'], seconds: 0.2 },
  'tally': { files: ['tally-1', 'tally-2', 'tally-3', 'tally-4'], seconds: 0.3 },
  'win-success': { files: ['win-success'], seconds: 1.9 },
  'shutter': { files: ['shutter'], seconds: 1.15 },
  'bagOn': { files: ['bagOn'], seconds: 0.4 },
  'bagBack': { files: ['bagBack-1', 'bagBack-2'], seconds: 0.22 },
  'lost': { files: ['lost'], seconds: 0.48 },
  'bagWon': { files: ['bagWon'], seconds: 0.55 },
  'bagLost': { files: ['bagLost'], seconds: 0.78 },
  'lastChance': { files: ['lastChance'], seconds: 2.6 },
  'saved': { files: ['saved'], seconds: 1.3 },
  'deskFree': { files: ['deskFree-1', 'deskFree-2'], seconds: 0.05 },
} as const;
export type SoundEvent = keyof typeof SOUNDS;

/** لحن كل أغنية: ترتيب نسخ «match». كل إفلات صحيح يعزف اللي بعدها. لحن 1993 تعزفه اليد من 1985. */
export const TUNES = { '1993': [2, 1, 3, 5, 4, 3, 1, 2, 3, 4, 6, 5, 2, 4, 3, 0], '2001': [1, 4, 2, 3, 2, 6, 4, 5, 7, 5, 6, 4, 2, 3, 0, 1] } as const;
export type Song = keyof typeof TUNES;
/** كم درجة في السلم (نسخ «match» من الأوطى للأعلى). */
export const SCALE_STEPS = 8;

/** الموسيقى: طول كل حلقة، والزيادة قبلها في ملف الويب. */
export const LOOPS = { 'music-full': 35.84, 'music-backing': 17.92, 'music-full-2001': 35.84, 'music-backing-2001': 17.92 } as const;
export type Track = keyof typeof LOOPS;
export const LOOP_PAD = 0.1;
/** الموسيقى تدخل بعد بداية صوت لافتة العصر بهذا (ثواني): على الضربة اللي بعد النوتة الرابعة. */
export const ERA_MUSIC_AT = 2.8;
