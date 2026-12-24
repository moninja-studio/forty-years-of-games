import { useCallback, useEffect, useRef, useState } from 'react';
import { Intro } from './Intro';
import { sound } from './sound';
import { FONTS } from './theme';

/** النينجا هبط ونايم: هنا الفيديو يوقف ينتظر اللمسة (ثواني). */
const ASLEEP = 1.3;
/** لو الفيديو ما جهز خلال هذا، نعرض الانترو المرسوم بداله. */
const GIVE_UP_MS = 5000;
/** بعد اللمسة: لو علّق الفيديو ما نحبس اللاعب. */
const LONGEST_MS = 8000;
const FADE_MS = 350;
/** تكمل اللوحة فوقه شوي بعد ما تختفي: اللمسة الزايدة ما تختار لعبة. */
const GUARD_MS = 300;
const TOP = '#22222F';
const BOTTOM = '#1B1C27';
const RATIO = 9 / 16;

interface Props {
  onLeave(): void;
  onDone(): void;
}

/**
 * انترو الاستوديو (فيديو المدير، 2026-12-24): النينجا يهبط نايم بدون صوت، ويوقف لين تلمسه، وبعدها يكمّل بصوته.
 * اللمسة الثانية تتخطاه. والكتم المحفوظ يسكته.
 */
export function IntroVideo({ onLeave, onDone }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<'loading' | 'drop' | 'asleep' | 'playing' | 'leaving' | 'drawn'>('loading');
  const now = useRef(state);
  const go = useCallback((next: typeof state) => {
    now.current = next;
    setState(next);
  }, []);

  const leave = useCallback(() => {
    if (now.current === 'leaving') return;
    go('leaving');
    onLeave();
    const v = video.current;
    if (v) v.muted = true;
    setTimeout(() => {
      v?.pause();
      onDone();
    }, FADE_MS + GUARD_MS);
  }, [go, onDone, onLeave]);

  useEffect(() => {
    const t = setTimeout(() => now.current === 'loading' && go('drawn'), GIVE_UP_MS);
    return () => clearTimeout(t);
  }, [go]);

  // يوقف على النوم. timeupdate كل ربع ثانية ويفوّت، فنراقب كل إطار
  useEffect(() => {
    if (state !== 'drop') return;
    let frame = 0;
    const watch = () => {
      const v = video.current;
      if (v && now.current === 'drop' && v.currentTime >= ASLEEP) {
        v.pause();
        go('asleep');
        return;
      }
      frame = requestAnimationFrame(watch);
    };
    watch();
    return () => cancelAnimationFrame(frame);
  }, [go, state]);

  useEffect(() => {
    if (state !== 'playing') return;
    const t = setTimeout(leave, LONGEST_MS);
    return () => clearTimeout(t);
  }, [leave, state]);

  // حواف الصفحة (النوتش) بلون الفيديو، وترجع مع اللعبة
  const dark = state !== 'leaving' && state !== 'drawn';
  useEffect(() => {
    if (!dark) return;
    const styles = [document.body.style, document.documentElement.style];
    const before = styles.map((s) => s.background);
    styles.forEach((s) => (s.background = `linear-gradient(${TOP}, ${BOTTOM})`));
    return () => styles.forEach((s, i) => (s.background = before[i]!));
  }, [dark]);

  if (state === 'drawn') return <Intro onLeave={onLeave} onDone={onDone} />;

  const ready = () => {
    if (now.current !== 'loading') return;
    go('drop');
    // توفير البطارية في آيفون يمنع التشغيل لحاله: نروح للنوم على طول، واللمسة تشغّله
    video.current?.play().catch(() => {
      if (now.current !== 'drop' || !video.current) return;
      video.current.currentTime = ASLEEP;
      go('asleep');
    });
  };

  const press = () => {
    const v = video.current;
    if (!v || now.current === 'loading' || now.current === 'leaving') return;
    if (now.current === 'playing') return leave();
    go('playing');
    v.muted = sound.muted();
    v.play().catch(leave);
  };

  const wide = window.innerWidth / window.innerHeight > RATIO;
  const fade = `linear-gradient(${wide ? 'to right' : 'to bottom'}, transparent, #000 12%, #000 88%, transparent)`;
  const exact = Math.abs(window.innerWidth / window.innerHeight - RATIO) < 0.01;
  return (
    <div
      data-testid="intro"
      role="button"
      aria-label={state === 'playing' ? 'MoNinja Studio' : 'MoNinja Studio، المس الشاشة'}
      onClick={press}
      style={{
        position: 'absolute', inset: 0, zIndex: 10, overflow: 'hidden', cursor: 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: `linear-gradient(${TOP}, ${BOTTOM})`,
        opacity: state === 'leaving' ? 0 : 1, transition: `opacity ${FADE_MS}ms ease-out`,
      }}
    >
      <video
        ref={video}
        src="./intro.mp4"
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        onCanPlay={ready}
        onEnded={leave}
        onError={() => now.current === 'loading' && go('drawn')}
        style={{
          width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none',
          opacity: state === 'loading' ? 0 : 1,
          transform: state === 'leaving' ? 'scale(1.12)' : 'none', transition: `transform ${FADE_MS}ms ease-in, opacity 200ms`,
          ...(wide ? { width: 'auto' } : { height: 'auto' }),
          ...(exact ? {} : { maskImage: fade, WebkitMaskImage: fade }),
        }}
      />
      <span
        style={{
          position: 'absolute', bottom: '12%', fontFamily: FONTS.display, fontSize: 20, lineHeight: '32px', color: '#F6F1E7', pointerEvents: 'none',
          opacity: state === 'asleep' ? 1 : 0, transition: 'opacity 250ms',
        }}
      >
        المس الشاشة
      </span>
    </div>
  );
}
