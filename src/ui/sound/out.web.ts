/**
 * تشغيل الصوت على الويب: Web Audio مباشرة (يبدأ خلال أجزاء من الألف، والحلقة تلف بدون فجوة).
 * - السياق ما ينخلق إلا مع أول لمسة، فما يطلع صوت ولا تحذير قبلها. وفك الملفات يصير قبلها عشان أول صوت يلحق.
 * - الملفات data: داخل الحزمة وتنفك هنا بدون fetch: الصفحة المعزولة تمنعه.
 * - محدد (limiter) على المخرج: كم صوت عالي مع بعض ما يشوّهون.
 */
import { SOUND_FILES } from './files';
import type { Out, Voice } from './mix';
import { LOOPS, LOOP_PAD, type Track } from './table';

type OfflineCtor = new (channels: number, length: number, rate: number) => OfflineAudioContext;
const g = globalThis as unknown as {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
  OfflineAudioContext?: OfflineCtor;
  webkitOfflineAudioContext?: OfflineCtor;
};

const DECODE_RATE = 44100;
/** لو المتصفح ما صحّى الصوت خلال هذا بعد اللمسة، ما نكدّس أصوات تنفجر مع بعض لما يصحى. */
const RESUME_GRACE_MS = 1000;
const GESTURES = ['pointerup', 'touchend', 'click', 'keydown'] as const;

const uriOf = (asset: unknown): string => (typeof asset === 'string' ? asset : (asset as { uri: string }).uri);

async function bytesOf(uri: string): Promise<ArrayBuffer> {
  if (!uri.startsWith('data:')) return (await fetch(uri)).arrayBuffer(); // خادم التطوير
  const raw = atob(uri.slice(uri.indexOf(',') + 1));
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes.buffer;
}

const SILENT: Out = { supported: false, play: () => null, music() {}, musicLevel() {}, duck() {}, awake() {} };

export function createOut(): Out {
  const Ctx = g.AudioContext ?? g.webkitAudioContext;
  const Offline = g.OfflineAudioContext ?? g.webkitOfflineAudioContext;
  if (!Ctx || !Offline || typeof document === 'undefined') return SILENT;

  const buffers = new Map<string, AudioBuffer>();
  let ctx: AudioContext | null = null;
  let master!: AudioNode;
  let levelNode!: GainNode;
  let duckNode!: GainNode;
  let level = 0;
  let touched = false;
  let wanted = true;
  let resumedAt = -Infinity;
  /** طلبنا النوم. سفاري يغيّر state بعدها بشوي، فما نعتمد عليها لحالها. */
  let asleep = false;
  let sleepTimer: ReturnType<typeof setTimeout> | undefined;

  /** الموسيقى المطلوبة، واللي شغّالة. origin = وقت أول ضربة في الحلقة: كل حلقة تحسب مكانها منه. */
  let want: { track: Track; delay: number } | null = null;
  let on: { track: Track; source: AudioBufferSourceNode; gain: GainNode } | null = null;
  let origin: number | null = null;

  const syncMusic = () => {
    if (!ctx) return;
    const t = ctx.currentTime;
    if (on && on.track !== want?.track) {
      on.gain.gain.setTargetAtTime(0, t, 0.08);
      on.source.stop(t + 0.5);
      on = null;
    }
    if (!want) {
      origin = null;
      return;
    }
    const buffer = buffers.get(want.track);
    if (on) return;
    const fresh = origin === null;
    origin ??= t + want.delay;
    if (!buffer) return;
    const seconds = LOOPS[want.track];
    const start = Math.max(t, origin);
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = LOOP_PAD;
    source.loopEnd = LOOP_PAD + seconds;
    if (!fresh && start > origin) {
      gain.gain.setValueAtTime(0, t);
      gain.gain.setTargetAtTime(1, t, 0.08);
    }
    source.connect(gain).connect(levelNode);
    source.start(start, LOOP_PAD + ((start - origin) % seconds));
    on = { track: want.track, source, gain };
  };

  const resume = () => {
    if (!touched || !wanted) return;
    clearTimeout(sleepTimer);
    if (!ctx) {
      ctx = new Ctx({ latencyHint: 'interactive' });
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -6;
      limiter.knee.value = 3;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.12;
      limiter.connect(ctx.destination);
      master = limiter;
      levelNode = ctx.createGain();
      duckNode = ctx.createGain();
      levelNode.gain.value = level;
      levelNode.connect(duckNode).connect(limiter);
      syncMusic();
    }
    if (asleep || ctx.state !== 'running') {
      asleep = false;
      resumedAt = Date.now();
      ctx.resume().catch(() => {});
    }
  };
  const sleep = () => {
    if (!ctx) return;
    asleep = true;
    ctx.suspend().catch(() => {});
  };

  const guard = <A extends unknown[], R>(fn: (...args: A) => R, fallback: R) => (...args: A): R => {
    try {
      return fn(...args);
    } catch {
      return fallback; // الصوت زينة: أي خطأ ينبلع واللعب يكمّل
    }
  };

  const onGesture = guard(() => {
    touched = true;
    resume();
  }, undefined);
  // تبقى طول الوقت: آيفون يوقف الصوت لو جت مكالمة، وما يرجع إلا مع لمسة
  for (const name of GESTURES) document.addEventListener(name, onGesture, { capture: true, passive: true });

  // نفك واحد واحد، بترتيب الملف: المؤثرات أول، والموسيقى آخر شي
  const decoder = new Offline(1, 1, DECODE_RATE);
  const decodeAll = async () => {
    for (const [name, asset] of Object.entries(SOUND_FILES)) {
      try {
        const bytes = await bytesOf(uriOf(asset));
        buffers.set(name, await new Promise<AudioBuffer>((ok, no) => void decoder.decodeAudioData(bytes, ok, no)?.catch(no)));
        if (name === want?.track) guard(syncMusic, undefined)();
      } catch {
        // هذا الملف ما ينفك هنا: يبقى ساكت
      }
    }
  };
  setTimeout(() => void decodeAll(), 0);

  return {
    supported: true,

    play: guard((file: string): Voice | null => {
      const buffer = buffers.get(file);
      if (!ctx || !buffer || !wanted) return null;
      if (ctx.state !== 'running' && Date.now() - resumedAt > RESUME_GRACE_MS) return null;
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      source.connect(gain).connect(master);
      source.start();
      // ينتظر الصوت يصحى. لو ما صحى (مكالمة مثلاً) ينشال، وإلا كل اللي انلعب وقتها ينفجر مع بعض لما يرجع
      if (ctx.state !== 'running') setTimeout(guard(() => void (ctx!.state !== 'running' && source.stop()), undefined), RESUME_GRACE_MS);
      return {
        stop: guard(() => {
          gain.gain.setTargetAtTime(0, ctx!.currentTime, 0.015);
          source.stop(ctx!.currentTime + 0.08);
        }, undefined),
      };
    }, null),

    music: guard((track: Track | null, delay: number) => {
      want = track && { track, delay };
      if (delay > 0) origin = null; // دخلة جديدة على موعدها: ما تكمّل مكان الأغنية اللي قبلها
      syncMusic();
    }, undefined),

    musicLevel: guard((value: number) => {
      level = value;
      if (ctx) levelNode.gain.setTargetAtTime(value, ctx.currentTime, 0.12);
    }, undefined),

    duck: guard((seconds: number) => {
      if (!ctx) return;
      const t = ctx.currentTime;
      duckNode.gain.cancelScheduledValues(t);
      duckNode.gain.setTargetAtTime(0.35, t, 0.03);
      duckNode.gain.setTargetAtTime(1, t + seconds * 0.8, 0.15);
    }, undefined),

    awake: guard((state: boolean) => {
      wanted = state;
      clearTimeout(sleepTimer);
      if (state) resume();
      else if (document.visibilityState === 'hidden') sleep();
      // مكتوم: نخلي الأصوات تذوب، وبعدها ينام
      else sleepTimer = setTimeout(sleep, 600);
    }, undefined),
  };
}
