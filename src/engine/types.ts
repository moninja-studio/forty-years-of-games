export type Gender = 'male' | 'female';

export type StatKey = 'furusiya' | 'hikma' | 'karam' | 'dahaa';
export type Stats = Record<StatKey, number>; // كل قدرة من 1 إلى 10

export type TraitId =
  | 'shuja' | 'jaban'
  | 'kareem' | 'bakheel'
  | 'wafi' | 'ghaddar'
  | 'mutahawwir' | 'sabur'
  | 'tamuh' | 'qani'
  | 'hakim' | 'ahmaq';

/** حدث يؤثر على الولاء ويبقى في ذاكرة الشخص. */
export interface MemoryEvent {
  type: string;
  value: number; // موجب يرفع الولاء، سالب يخفضه
  year: number;
}

export interface Person {
  id: string;
  name: string; // الاسم الأول فقط؛ العرض الكامل عبر displayName
  gender: Gender;
  age: number;
  alive: boolean;
  tribeId: string;
  fatherId: string | null;
  motherId: string | null;
  spouseId: string | null;
  stats: Stats;
  traits: TraitId[]; // حد أقصى صفتين
  loyalty: number; // 0..100
  memory: MemoryEvent[];
}

export interface GameState {
  year: number;
  rngState: number; // حالة المولد العشوائي (mulberry32)
  nextId: number;
  tribeId: string;
  chiefId: string;
  people: Record<string, Person>;
}
