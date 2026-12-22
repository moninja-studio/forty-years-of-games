/**
 * تشغيل الصوت في التطبيق الأصلي (iOS وأندرويد): expo-audio، مشغّل جاهز لكل ملف.
 * زر الجوال الصامت يسكت اللعبة، وموسيقى اللاعب (لو مشغّل شي) ما تنقطع.
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer, type AudioSource } from 'expo-audio';
import { SOUND_FILES } from './files';
import type { Out, Voice } from './mix';
import type { Track } from './table';

const DUCKED = 0.35;

export function createOut(): Out {
  const players = new Map<string, AudioPlayer>();
  let on: AudioPlayer | null = null;
  let level = 0;
  let ducked = false;
  let awake = true;
  let entrance: ReturnType<typeof setTimeout> | undefined;
  let duckTimer: ReturnType<typeof setTimeout> | undefined;

  const guard = <A extends unknown[], R>(fn: (...args: A) => R, fallback: R) => (...args: A): R => {
    try {
      return fn(...args);
    } catch {
      return fallback; // الصوت زينة: أي خطأ ينبلع واللعب يكمّل
    }
  };
  const playerOf = (file: string) => {
    let p = players.get(file);
    if (!p) players.set(file, (p = createAudioPlayer(SOUND_FILES[file] as AudioSource, { keepAudioSessionActive: true })));
    return p;
  };
  const setVolume = () => {
    if (on) on.volume = level * (ducked ? DUCKED : 1);
  };

  guard(() => {
    setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false }).catch(() => {});
  }, undefined)();
  setTimeout(() => Object.keys(SOUND_FILES).forEach(guard((file: string) => void playerOf(file), undefined)), 0);

  return {
    supported: true,

    play: guard((file: string): Voice | null => {
      if (!awake) return null;
      const p = playerOf(file);
      p.seekTo(0).catch(() => {});
      p.play();
      return { stop: guard(() => p.pause(), undefined) };
    }, null),

    music: guard((track: Track | null, delay: number) => {
      clearTimeout(entrance);
      on?.pause();
      on = null;
      if (!track) return;
      const start = guard(() => {
        const p = playerOf(track);
        p.loop = true;
        p.seekTo(0).catch(() => {});
        on = p;
        setVolume();
        if (awake) p.play();
      }, undefined);
      if (delay > 0) entrance = setTimeout(start, delay * 1000);
      else start();
    }, undefined),

    musicLevel: guard((value: number) => {
      level = value;
      setVolume();
    }, undefined),

    duck: guard((seconds: number) => {
      clearTimeout(duckTimer);
      ducked = true;
      setVolume();
      duckTimer = setTimeout(guard(() => {
        ducked = false;
        setVolume();
      }, undefined), seconds * 800);
    }, undefined),

    awake: guard((state: boolean) => {
      awake = state;
      if (state) on?.play();
      else players.forEach((p) => p.playing && p.pause());
    }, undefined),
  };
}
