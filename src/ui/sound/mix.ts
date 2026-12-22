/**
 * عقل الصوت: أي نسخة تنعزف، ومين ينشال إذا زحمت، ومتى الموسيقى تشتغل، والكتم.
 * منطق نقي بدون React Native ولا متصفح، عشان ينختبر في Jest. التشغيل الفعلي في out.ts وout.web.ts.
 * المرجع: docs/studio/AUDIO.md
 */
import { ERA_MUSIC_AT, SCALE_STEPS, SOUNDS, TUNE, type SoundEvent, type Track } from './table';

/** كم مؤثر مع بعض. */
export const MAX_VOICES = 6;
/** نفس الحدث ما ينعاد خلال هذا (ملّي ثانية). */
export const REPEAT_MS = 40;

/** 1 = ما ينشال إلا إذا كل الباقين مثله، و3 = أول واحد ينشال إذا زحمت. */
export const PRIORITY: Record<SoundEvent, 1 | 2 | 3> = {
  match: 1, off: 1, reject: 1, timeup: 1, done: 1, hit: 1, broke: 1, train: 1, hire: 1, walls: 1, sign: 1, era: 1,
  'win-legend': 1, 'win-success': 1, 'win-survived': 1, shutter: 1,
  tick: 2, pour: 2, flip: 2, sales: 2, pay: 2, plain: 2, shelve: 2, graduate: 2, risk: 2,
  pick: 3, land: 3, year: 3,
};

/** علو الموسيقى (0..1) في كل مكان. */
export const MUSIC_LEVEL = { shop: 0.8, choose: 0.8, make: 0.8, review: 0.4, urgent: 0.4, after: 0.5 } as const;
/** الموسيقى تنخفض تحت هذي الأصوات. */
const DUCKS: ReadonlySet<SoundEvent> = new Set<SoundEvent>(['hit', 'sign']);
/** أصوات شاشة النهاية الطويلة: «جولة جديدة» تقطعها، وما يصفّق السوق فوق 1985. */
const FINALE: ReadonlySet<SoundEvent> = new Set<SoundEvent>(['win-legend', 'win-success', 'win-survived', 'shutter']);

export interface Scene {
  screen: 'choose' | 'make' | 'review' | 'shop' | 'over';
  /** العصر الحالي فيه موسيقى؟ (من 1993) */
  music: boolean;
  /** أول لعبة في الجولة: اللحن يبدأ من أوله. */
  first: boolean;
}

/** وش صار داخل المشهد نفسه. */
export interface Twist {
  /** لافتة 1993 نزلت، والموسيقى داخلة. */
  entered?: boolean;
  /** إفلاس: سكوت. */
  silent?: boolean;
  /** بعد لحن الفوز. */
  outro?: boolean;
  /** آخر جزء من الوقت. */
  urgent?: boolean;
}

/** أي موسيقى، وكم علوها. الصناعة والتقييم بدون اللحن: يد اللاعب تعزفه. */
export function musicFor(scene: Scene, twist: Twist): { track: Track | null; level: number } {
  if (twist.silent) return { track: null, level: 0 };
  if (scene.screen === 'over') return twist.outro ? { track: 'music-full', level: MUSIC_LEVEL.after } : { track: null, level: 0 };
  if (!scene.music && !twist.entered) return { track: null, level: 0 };
  if (scene.screen === 'make') return { track: 'music-backing', level: twist.urgent ? MUSIC_LEVEL.urgent : MUSIC_LEVEL.make };
  if (scene.screen === 'review') return { track: 'music-backing', level: MUSIC_LEVEL.review };
  return { track: 'music-full', level: MUSIC_LEVEL[scene.screen] };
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
  let at = 0;
  return {
    next(event: SoundEvent, step?: number): string {
      const files: readonly string[] = SOUNDS[event].files;
      if (step !== undefined) return files[Math.max(1, Math.min(step, SCALE_STEPS, files.length)) - 1];
      if (event === 'match') return files[TUNE[at++ % TUNE.length]];
      const i = turn[event] ?? 0;
      turn[event] = (i + 1) % files.length;
      return files[i];
    },
    /** اللحن يرجع لأوله. */
    rewind() {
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
  if (muted) out.awake(false);

  return {
    supported: out.supported,

    play(event: SoundEvent, step?: number): void {
      const file = picker.next(event, step); // اللحن يمشي حتى لو مكتوم
      if (!muted && !hidden) {
        const t = now();
        const place = admit(live, event, t);
        if (place) {
          const voice = out.play(file);
          if (voice) {
            place.drop?.voice.stop();
            live = live.filter((v) => v.end > t && v !== place.drop);
            live.push({ event, start: t, end: t + SOUNDS[event].seconds * 1000, voice });
            if (DUCKS.has(event)) out.duck(SOUNDS[event].seconds);
          }
        }
      }
      // أصوات تغيّر الموسيقى
      if (event === 'era') change({ entered: true }, ERA_MUSIC_AT);
      else if (event === 'broke' || event === 'shutter') change({ silent: true });
      else if (event === 'win-legend' || event === 'win-success' || event === 'win-survived') change({ outro: true }, SOUNDS[event].seconds);
    },

    /** يقطع صوت طويل (عداد المبيعات لما اللاعب يختصره). */
    stop(event: SoundEvent): void {
      cut((e) => e === event);
    },

    scene(next: Scene): void {
      if (next.first && next.screen === 'choose') picker.rewind();
      if (scene?.screen === 'over' && next.screen !== 'over') cut((e) => FINALE.has(e));
      scene = next;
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
    },

    subscribe(fn: () => void): () => void {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
