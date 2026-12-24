/**
 * عقل الصوت: أي نسخة تنعزف، ومين ينشال إذا زحمت، ومتى الموسيقى تشتغل، والكتم.
 * منطق نقي بدون React Native ولا متصفح، عشان ينختبر في Jest. التشغيل الفعلي في out.ts وout.web.ts.
 * المرجع: docs/studio/AUDIO.md
 */
import type { Era } from '../../data/balance';
import { ERA_MUSIC_AT, SCALE_STEPS, SOUNDS, TUNES, type Song, type SoundEvent, type Track } from './table';

/** كم مؤثر مع بعض. */
export const MAX_VOICES = 6;
/** نفس الحدث ما ينعاد خلال هذا (ملّي ثانية). */
export const REPEAT_MS = 40;

/** 1 = ما ينشال إلا إذا كل الباقين مثله، و3 = أول واحد ينشال إذا زحمت. */
export const PRIORITY: Record<SoundEvent, 1 | 2 | 3> = {
  intro: 1,
  match: 1, off: 1, reject: 1, timeup: 1, done: 1, hit: 1, broke: 1, train: 1, hire: 1, walls: 1, sign: 1, floor: 1, era: 1, 'era-2001': 1, tally: 1,
  centre: 1, send: 1, home: 1, engine: 1, level: 1, part: 1, ready: 1,
  'win-success': 1, shutter: 1, bagOn: 1, lost: 1, bagLost: 1, lastChance: 1, saved: 1,
  tick: 2, pour: 2, flip: 2, tv: 2, sales: 2, pay: 2, plain: 2, shelve: 2, graduate: 2, risk: 2, lamp: 2, dock: 2, bagBack: 2, bagWon: 2,
  pick: 3, land: 3, year: 3, deskFree: 3,
};

/** كل عصر: أغنيته (null = مؤثرات بس)، وصوت لافتته لما تنزل. عصر جديد بدون سطر هنا = خطأ في tsc. */
export const ERA_SOUND: Record<Era['id'], { song: Song | null; arrive: SoundEvent | null }> = {
  pixel: { song: null, arrive: null },
  music: { song: '1993', arrive: 'era' },
  depth: { song: '2001', arrive: 'era-2001' },
};
/** حلقتين كل أغنية: كاملة، وبدون اللحن. */
const TRACKS: Record<Song, { full: Track; backing: Track }> = {
  '1993': { full: 'music-full', backing: 'music-backing' },
  '2001': { full: 'music-full-2001', backing: 'music-backing-2001' },
};
/** اللافتة اللي تدخّل أغنية جديدة. */
const ENTRANCE: Partial<Record<SoundEvent, Song>> = Object.fromEntries(Object.values(ERA_SOUND).flatMap((e) => (e.arrive && e.song ? [[e.arrive, e.song]] : [])));

/** علو الموسيقى (0..1) في كل مكان. */
export const MUSIC_LEVEL = { shop: 0.8, choose: 0.8, make: 0.8, review: 0.4, urgent: 0.4, after: 0.5 } as const;
/** الموسيقى تنخفض تحت هذي الأصوات. */
const DUCKS: ReadonlySet<SoundEvent> = new Set<SoundEvent>(['hit', 'sign', 'floor', 'ready']);
/** أصوات شاشة النهاية الطويلة: «جولة جديدة» تقطعها، وما يصفّق السوق فوق 1985. */
const FINALE: ReadonlySet<SoundEvent> = new Set<SoundEvent>(['win-success', 'shutter']);

export interface Scene {
  screen: 'choose' | 'make' | 'review' | 'shop' | 'over';
  /** عصر اللعبة الحالية: منه الأغنية واللحن اللي في يد اللاعب. */
  era: Era['id'];
  /** أول لعبة في الجولة: اللحن يبدأ من أوله. */
  first: boolean;
  /** الفرصة الأخيرة، من الدكّان لين النقاد. */
  final?: boolean;
}

/** وش صار داخل المشهد نفسه. */
export interface Twist {
  /** لافتة العصر الجاي نزلت، وأغنيته داخلة. */
  entered?: Song;
  /** إفلاس: سكوت. */
  silent?: boolean;
  /** بعد لحن الفوز. */
  outro?: boolean;
  /** نجا في فرصته الأخيرة: الموسيقى ترجع مع النور. */
  saved?: boolean;
  /** آخر جزء من الوقت. */
  urgent?: boolean;
}

/** أي موسيقى، وكم علوها. الصناعة والتقييم بدون اللحن: يد اللاعب تعزفه. */
export function musicFor(scene: Scene, twist: Twist): { track: Track | null; level: number } {
  if (twist.silent) return { track: null, level: 0 };
  const { song } = ERA_SOUND[scene.era];
  if (scene.screen === 'over') return twist.outro ? { track: TRACKS[song ?? '1993'].full, level: MUSIC_LEVEL.after } : { track: null, level: 0 };
  const now = twist.entered ?? song;
  if (!now) return { track: null, level: 0 };
  const { full, backing } = TRACKS[now];
  // ليل الفرصة الأخيرة: سكوت، وعلى الطاولة طبلة وباس بعيدة من أول الوقت مو من آخره
  if (scene.final && !twist.saved) return scene.screen === 'make' ? { track: backing, level: MUSIC_LEVEL.urgent } : { track: null, level: 0 };
  if (scene.screen === 'make') return { track: backing, level: twist.urgent ? MUSIC_LEVEL.urgent : MUSIC_LEVEL.make };
  if (scene.screen === 'review') return { track: backing, level: MUSIC_LEVEL.review };
  return { track: full, level: MUSIC_LEVEL[scene.screen] };
}

/** صوت شغّال الحين. */
export interface Live {
  event: SoundEvent;
  start: number;
  end: number;
}

/**
 * هل يدخل الصوت الجديد؟ null = لا. وإلا، drop = اللي ينشال عشانه (أو undefined إذا فيه مكان).
 * ينشال الأقل أهمية، وبينهم الأقدم.
 */
export function admit<T extends Live>(live: readonly T[], event: SoundEvent, now: number): { drop?: T } | null {
  const on = live.filter((v) => v.end > now);
  if (live.some((v) => v.event === event && now - v.start < REPEAT_MS)) return null;
  if (on.length < MAX_VOICES) return {};
  const drop = on.reduce((a, b) => (PRIORITY[b.event] > PRIORITY[a.event] || (PRIORITY[b.event] === PRIORITY[a.event] && b.start < a.start) ? b : a));
  return PRIORITY[drop.event] < PRIORITY[event] ? null : { drop };
}

/** يختار الملف: النسخ تدور بالترتيب، و«match» يمشي على اللحن، أو على درجة محددة (عدّ الضربات). */
export function createPicker() {
  const turn: Partial<Record<SoundEvent, number>> = {};
  let tune: readonly number[] = TUNES['1993'];
  let at = 0;
  return {
    next(event: SoundEvent, step?: number): string {
      const files: readonly string[] = SOUNDS[event].files;
      if (step !== undefined) return files[Math.max(1, Math.min(step, SCALE_STEPS, files.length)) - 1];
      if (event === 'match') return files[tune[at++ % tune.length]];
      const i = turn[event] ?? 0;
      turn[event] = (i + 1) % files.length;
      return files[i];
    },
    /** لحن العصر. يبدأ من أوله إذا تغيّر، أو مع جولة جديدة. قبل 1993 اليد تعزف لحن 1993. */
    tune(song: Song | null, restart: boolean) {
      const next = TUNES[song ?? '1993'];
      if (next === tune && !restart) return;
      tune = next;
      at = 0;
    },
  };
}

type Storage = { getItem(key: string): string | null; setItem(key: string, value: string): void };
const MUTE_KEY = 'sound-muted';

/** اختيار الكتم. التخزين ممكن يكون ممنوع أو مو موجود: نكمّل بدونه. */
export function muteStore(storage: () => Storage | null | undefined) {
  return {
    load(): boolean {
      try {
        return storage()?.getItem(MUTE_KEY) === '1';
      } catch {
        return false;
      }
    },
    save(muted: boolean): void {
      try {
        storage()?.setItem(MUTE_KEY, muted ? '1' : '0');
      } catch {
        // ما ينحفظ، والكتم يشتغل لين تتقفل الصفحة
      }
    },
  };
}

export interface Voice {
  stop(): void;
}

/** اللي يشغّل الصوت فعلاً على الجهاز. */
export interface Out {
  /** هل الجهاز يقدر يشغّل صوت أصلاً. */
  readonly supported: boolean;
  /** null = ما اشتغل (ما انلمست الشاشة لسه، أو الملف ما جهز). */
  play(file: string): Voice | null;
  /** يبدّل الموسيقى بدون ما يكسر الإيقاع. delay = بعد كم ثانية تدخل. */
  music(track: Track | null, delay: number): void;
  musicLevel(level: number): void;
  /** يخفض الموسيقى مؤقتاً تحت صوت طوله seconds. */
  duck(seconds: number): void;
  /** false = يوقف كل شي مكانه (كتم، أو الصفحة انخفت). */
  awake(on: boolean): void;
}

export function createMixer(out: Out, now: () => number, store: ReturnType<typeof muteStore>) {
  const picker = createPicker();
  const listeners = new Set<() => void>();
  let live: (Live & { voice: Voice })[] = [];
  let scene: Scene | null = null;
  let twist: Twist = {};
  let track: Track | null = null;
  let muted = store.load();
  let hidden = false;
  /** لافتة عصر نزلت والصفحة منخفية: أغنيتها تنتظر الرجوع (وقت الصوت واقف)، فصوتها يطلع معها مو يضيع (QA.md، ص-4). */
  let missed: SoundEvent | null = null;

  const applyMusic = (delay = 0) => {
    const want = scene && !muted ? musicFor(scene, twist) : { track: null, level: 0 };
    if (want.track) out.musicLevel(want.level);
    if (want.track === track) return;
    track = want.track;
    out.music(track, delay);
  };
  const change = (next: Twist, delay = 0) => {
    twist = { ...twist, ...next };
    applyMusic(delay);
  };
  const cut = (which: (event: SoundEvent) => boolean) => {
    live = live.filter((v) => {
      if (!which(v.event)) return true;
      if (v.end > now()) v.voice.stop();
      return false;
    });
  };
  const start = (event: SoundEvent, file: string) => {
    const t = now();
    const place = admit(live, event, t);
    const voice = place && out.play(file);
    if (!place || !voice) return;
    place.drop?.voice.stop();
    live = live.filter((v) => v.end > t && v !== place.drop);
    live.push({ event, start: t, end: t + SOUNDS[event].seconds * 1000, voice });
    if (DUCKS.has(event)) out.duck(SOUNDS[event].seconds);
  };
  if (muted) out.awake(false);

  return {
    supported: out.supported,

    play(event: SoundEvent, step?: number): void {
      const file = picker.next(event, step); // اللحن يمشي حتى لو مكتوم
      if (!muted && !hidden) start(event, file);
      // أصوات تغيّر الموسيقى
      const entering = ENTRANCE[event];
      if (entering && hidden) missed = event;
      if (entering) change({ entered: entering }, ERA_MUSIC_AT);
      else if (event === 'broke' || event === 'shutter') change({ silent: true });
      else if (event === 'win-success') change({ outro: true }, SOUNDS[event].seconds);
      else if (event === 'saved') change({ saved: true }, SOUNDS[event].seconds);
    },

    /** يقطع صوت طويل (عداد المبيعات لما اللاعب يختصره). */
    stop(event: SoundEvent): void {
      cut((e) => e === event);
    },

    scene(next: Scene): void {
      picker.tune(ERA_SOUND[next.era].song, next.first && next.screen === 'choose');
      if (scene?.screen === 'over' && next.screen !== 'over') cut((e) => FINALE.has(e));
      if (scene?.screen === 'shop' && next.screen !== 'shop') cut((e) => e === 'ready'); // طلع وسط «جهازك جاهز!»: الاحتفال راح، وصوته معه
      scene = next;
      missed = null;
      twist = {};
      applyMusic();
    },

    urgent(on: boolean): void {
      if (scene?.screen === 'make') change({ urgent: on });
    },

    muted: () => muted,

    setMuted(on: boolean): void {
      if (on === muted) return;
      muted = on;
      store.save(on);
      if (on) {
        cut(() => true);
        applyMusic();
        out.awake(false);
      } else {
        out.awake(!hidden);
        applyMusic();
      }
      listeners.forEach((fn) => fn());
    },

    /** الصفحة انخفت أو التطبيق راح للخلفية: كل شي يوقف مكانه، ويكمّل لما ترجع. */
    setHidden(on: boolean): void {
      if (on === hidden) return;
      hidden = on;
      out.awake(!hidden && !muted);
      if (hidden || !missed) return;
      if (!muted) start(missed, picker.next(missed));
      missed = null;
    },

    subscribe(fn: () => void): () => void {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
